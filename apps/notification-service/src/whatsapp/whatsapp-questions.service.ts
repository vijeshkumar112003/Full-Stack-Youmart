import type { NotificationJob } from '@youmart/notifications-client';
import type { WhatsappOrderAction } from '@youmart/service-client';
import { prisma } from '../db';
import { config } from '../config';
import { logger } from '../logger';
import { orderClient } from '../serviceClients';
import { fetchWithTimeout } from '../providers/http.util';
import { createTicket } from '../support/ticket.service';

// WhatsApp questions with reply buttons (Flipkart style): "Confirm your Cash on Delivery order",
// "Packed - deliver it?", "We missed you - deliver tomorrow?", "How was your order?". Each sent
// question is stored; when the customer taps a button, MSG91 posts it to our inbound webhook and
// it is matched to that phone number's newest open question. Matching uses the phone and the
// button's text, so it works whatever button payload MSG91 passes along.

export type QuestionKind =
  'COD_CONFIRM' | 'ORDER_CONFIRM_DATE' | 'READY_TO_SHIP' | 'DELIVERY_FAILED' | 'ORDER_FEEDBACK';
const KINDS = new Set<string>([
  'COD_CONFIRM',
  'ORDER_CONFIRM_DATE',
  'READY_TO_SHIP',
  'DELIVERY_FAILED',
  'ORDER_FEEDBACK',
]);

/** A tap is matched to questions sent in the last this-many days. */
const ANSWER_WITHIN_DAYS = 7;

/** 10-digit Indian numbers get 91 in front; everything is digits only. */
export function phoneDigits(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
}

export function isQuestion(templateKey: string): templateKey is QuestionKind {
  return KINDS.has(templateKey);
}

/** Questions an admin may send again (a new delivery date replaces the earlier one). */
const RESENDABLE = new Set<string>(['ORDER_CONFIRM_DATE']);

/** True when this question was already sent for this order (each is asked once per order). */
export async function alreadyAsked(payload: NotificationJob): Promise<boolean> {
  const orderId = payload.data.orderId;
  if (!isQuestion(payload.templateKey) || typeof orderId !== 'string') return false;
  if (RESENDABLE.has(payload.templateKey)) return false;
  const found = await prisma.whatsappQuestion.findFirst({
    where: { kind: payload.templateKey, orderId },
    select: { id: true },
  });
  return found !== null;
}

/** Remember a question that went out, so the customer's tap can be matched to it. */
export async function recordQuestion(payload: NotificationJob): Promise<void> {
  if (!isQuestion(payload.templateKey)) return;
  const { orderId, orderNumber } = payload.data;
  // Sent again with a new date: the earlier question (and a half-answered "pick a date" /
  // "why cancel?") no longer counts.
  if (RESENDABLE.has(payload.templateKey) && typeof orderId === 'string') {
    await prisma.whatsappQuestion.updateMany({
      where: {
        orderId,
        status: 'OPEN',
        kind: { in: [payload.templateKey, 'DELIVERY_DATE', 'CANCEL_REASON'] },
      },
      data: { status: 'ANSWERED', answer: 'replaced by a newer message', answeredAt: new Date() },
    });
  }
  await prisma.whatsappQuestion.create({
    data: {
      phone: phoneDigits(payload.to),
      kind: payload.templateKey,
      userId: payload.userId ?? null,
      orderId: typeof orderId === 'string' ? orderId : null,
      orderNumber: typeof orderNumber === 'string' ? orderNumber : null,
    },
  });
}

// ---------------------------------------------------------------------------------------------
// Inbound webhook: find the phone number and the tapped button's text in MSG91's payload.

type Json = unknown;

/** MSG91 sends some fields as JSON inside a string - open those up. */
function parseMaybeJson(value: Json): Json {
  if (typeof value !== 'string') return value;
  const t = value.trim();
  if (!(t.startsWith('{') || t.startsWith('['))) return value;
  try {
    return JSON.parse(t) as Json;
  } catch {
    return value;
  }
}

const PHONE_KEYS = [
  'customernumber',
  'customer_number',
  'from',
  'mobile',
  'sender',
  'wa_id',
  'waid',
  'mobilenumber',
  'mobile_number',
];
const TEXT_KEYS = ['title', 'text', 'body', 'payload'];

/** Walks the payload: phone candidates (not our own number) and the button / text reply. */
export function readInbound(body: Json): {
  phone: string | null;
  reply: string | null;
  isButton: boolean;
} {
  const ours = phoneDigits(config.msg91IntegratedNumber);
  let phone: string | null = null;
  let button: string | null = null;
  let text: string | null = null;
  const seen = new Set<unknown>();

  const walk = (node: Json, parentKey: string) => {
    const value = parseMaybeJson(node);
    if (value === null || typeof value !== 'object') {
      if (typeof value !== 'string' && typeof value !== 'number') return;
      const s = String(value).trim();
      const key = parentKey.toLowerCase();
      if (!phone && PHONE_KEYS.includes(key)) {
        const d = phoneDigits(s);
        if (d.length >= 11 && d.length <= 15 && d !== ours) phone = d;
      }
      return;
    }
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach((v) => walk(v, parentKey));
      return;
    }
    for (const [k, v] of Object.entries(value as Record<string, Json>)) {
      const key = k.toLowerCase();
      const inner = parseMaybeJson(v);
      // A button / interactive reply: { text | title | payload }.
      if (
        (key === 'button' || key === 'button_reply' || key === 'buttonreply') &&
        inner &&
        typeof inner === 'object'
      ) {
        const b = inner as Record<string, Json>;
        const label = [b.text, b.title, b.payload].find((x) => typeof x === 'string' && x.trim());
        if (typeof label === 'string' && !button) button = label.trim();
      } else if (key === 'button' && typeof inner === 'string' && inner.trim() && !button) {
        button = inner.trim();
      } else if (TEXT_KEYS.includes(key) && typeof inner === 'string' && inner.trim() && !text) {
        text = inner.trim();
      }
      walk(v, k);
    }
  };
  walk(body, '');
  return { phone, reply: button ?? text, isButton: button !== null };
}

// ---------------------------------------------------------------------------------------------
// What a tap means for each question. Buttons are matched by their exact text (as created in
// MSG91), so a typed "ok" never confirms or cancels anything by accident.

/** The reply buttons of each template, lower-case. */
const BUTTONS: Record<QuestionKind, Record<string, Answer>> = {
  COD_CONFIRM: {
    'confirm order': { kind: 'order', action: 'CONFIRM' },
    'cancel order': { kind: 'cancel' },
  },
  ORDER_CONFIRM_DATE: {
    'confirm order': { kind: 'order', action: 'CONFIRM' },
    'change date': { kind: 'date' },
    'change delivery date': { kind: 'date' },
    'cancel order': { kind: 'cancel' },
  },
  READY_TO_SHIP: {
    'deliver this order': { kind: 'order', action: 'CONFIRM' },
    'cancel order': { kind: 'cancel' },
  },
  DELIVERY_FAILED: {
    'deliver tomorrow': { kind: 'order', action: 'RETRY_DELIVERY' },
    'cancel order': { kind: 'cancel' },
  },
  ORDER_FEEDBACK: {
    'loved it': { kind: 'feedback', good: true },
    'had a problem': { kind: 'feedback', good: false },
  },
};

type Answer =
  | { kind: 'order'; action: 'CONFIRM' | 'RETRY_DELIVERY' }
  | { kind: 'cancel' }
  | { kind: 'date' }
  | { kind: 'feedback'; good: boolean };

export function answerFor(kind: QuestionKind, reply: string): Answer | null {
  const key = reply
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return BUTTONS[kind][key] ?? null;
}

/** Why the customer is cancelling: they reply 1-5 (5 = type your own). */
export const CANCEL_REASONS = [
  'Ordered by mistake',
  'Found a better price elsewhere',
  "The delivery date doesn't suit me",
  'Delivery is taking too long',
  'Changed my mind',
] as const;

const REASON_PROMPT = (orderNumber: string) =>
  [
    `Sorry to see you go 😔 Why do you want to cancel order ${orderNumber}?`,
    '',
    'Reply with a number:',
    ...CANCEL_REASONS.map((r, i) => `${i + 1}. ${r}`),
    `${CANCEL_REASONS.length + 1}. Other (type your reason)`,
    '',
    'Your order is cancelled as soon as you reply.',
  ].join('\n');

/** The cancel reason from the customer's reply: a number, or their own words. `null` = they
 * picked "Other" without saying why yet. */
export function reasonFrom(reply: string): string | null | 'invalid' {
  const t = reply.trim();
  const n = /^\s*(\d)\s*[.)]?\s*$/.exec(t)?.[1];
  if (n) {
    const i = Number(n) - 1;
    if (i >= 0 && i < CANCEL_REASONS.length) return CANCEL_REASONS[i] ?? null;
    if (i === CANCEL_REASONS.length) return null;
    return 'invalid';
  }
  if (/^other$/i.test(t)) return null;
  if (t.length < 3) return 'invalid';
  return t.replace(/\s+/g, ' ').slice(0, 150);
}

// "Change date": the customer picks one of the days after the date we gave (never earlier).
const DAY_MS = 86_400_000;
const dayToDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
/** "Wed, 24 Dec". */
const prettyDay = (iso: string) =>
  dayToDate(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
/** The 5 days after `iso` (must match order-service's laterDays). */
export function laterDays(iso: string, count = 5): string[] {
  const start = dayToDate(iso).getTime();
  return Array.from({ length: count }, (_, i) =>
    new Date(start + (i + 1) * DAY_MS).toISOString().slice(0, 10),
  );
}

const DATE_PROMPT = (orderNumber: string, current: string) =>
  [
    `📅 Your order ${orderNumber} is planned for ${prettyDay(current)}. Which day suits you better?`,
    '',
    'Reply with a number:',
    ...laterDays(current).map((d, i) => `${i + 1}. ${prettyDay(d)}`),
  ].join('\n');

/** The picked day from a reply "1".."5" (null = not understood). */
export function pickedDay(reply: string, current: string): string | null {
  const n = /^\s*(\d)\s*[.)]?\s*$/.exec(reply)?.[1];
  if (!n) return null;
  return laterDays(current)[Number(n) - 1] ?? null;
}

/** A plain text reply in the chat (allowed for 24 hours after the customer's own message). */
async function replyText(phone: string, text: string): Promise<void> {
  if (!config.notificationsEnabled) {
    logger.warn({ text }, 'whatsapp reply simulated (NOTIFICATIONS_ENABLED=false)');
    return;
  }
  try {
    const res = await fetchWithTimeout(
      'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/',
      {
        method: 'POST',
        headers: { authkey: config.msg91AuthKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integrated_number: config.msg91IntegratedNumber,
          recipient_number: phone,
          content_type: 'text',
          text,
        }),
      },
    );
    if (!res.ok) logger.warn({ status: res.status }, 'whatsapp reply: MSG91 refused the text');
  } catch (err) {
    logger.warn({ err }, 'whatsapp reply: could not send');
  }
}

const SITE = () => config.storefrontUrl;
const orderLink = (orderNumber: string) =>
  `${SITE()}/account/orders/${encodeURIComponent(orderNumber)}`;

type QuestionRow = NonNullable<Awaited<ReturnType<typeof prisma.whatsappQuestion.findFirst>>>;

/** Claims an open question (a double tap acts once). */
async function claim(question: QuestionRow, reply: string): Promise<boolean> {
  const claimed = await prisma.whatsappQuestion.updateMany({
    where: { id: question.id, status: 'OPEN' },
    data: { status: 'ANSWERED', answer: reply.slice(0, 150), answeredAt: new Date() },
  });
  return claimed.count > 0;
}

/** Runs the order action and tells the customer the result. */
async function actOnOrder(
  question: QuestionRow,
  phone: string,
  action: WhatsappOrderAction,
  reason?: string,
  date?: string,
): Promise<string> {
  const orderNumber = question.orderNumber ?? '';
  if (!question.orderId) return 'ignored: question has no order';
  const result = await orderClient.whatsappAnswer(question.orderId, action, reason, date);
  const on = result.deliveryDate
    ? ` It will be delivered on ${prettyDay(result.deliveryDate)}.`
    : '';
  const messages: Record<typeof result.outcome, string> = {
    CONFIRMED: `✅ Thank you! Your order ${orderNumber} is confirmed.${on} We'll message you when it ships.`,
    DATE_CHANGED: `✅ Done! Your order ${orderNumber} is confirmed and will be delivered on ${
      result.deliveryDate ? prettyDay(result.deliveryDate) : 'the day you picked'
    }. We'll message you when it ships.`,
    DATES: '',
    // A direct cancellation sends the "order cancelled" WhatsApp on its own.
    CANCELLED: '',
    CANCEL_REQUESTED: `We've received your request to cancel order ${orderNumber}. Our team will confirm it shortly and the refund follows.`,
    NOTED: `👍 Got it! We'll try delivering your order ${orderNumber} again tomorrow. Please keep your phone reachable.`,
    TOO_LATE: `Sorry, order ${orderNumber} can't be changed now. For help, open ${orderLink(orderNumber)}`,
  };
  if (messages[result.outcome]) await replyText(phone, messages[result.outcome]);
  return `${question.kind}: ${action} -> ${result.outcome}`;
}

/** Handles one inbound webhook call. Returns what happened (for the log). */
export async function handleInbound(body: Json): Promise<string> {
  const { phone, reply, isButton } = readInbound(body);
  if (!phone || !reply) return 'ignored: no phone or reply';

  const since = new Date(Date.now() - ANSWER_WITHIN_DAYS * 86_400_000);
  const open = await prisma.whatsappQuestion.findMany({
    where: { phone, status: 'OPEN', createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  // A typed message answers a pending "why cancel?"; a button tap answers the newest question
  // that has that button (the customer may have questions open for several orders).
  const typedAnswer = (q: { kind: string }) =>
    q.kind === 'CANCEL_REASON' || q.kind === 'DELIVERY_DATE';
  const question =
    (!isButton ? open.find(typedAnswer) : undefined) ??
    open.find((q) => KINDS.has(q.kind) && answerFor(q.kind as QuestionKind, reply) !== null) ??
    (isButton ? open.find(typedAnswer) : undefined);
  if (!question) return `ignored: "${reply.slice(0, 40)}" answers no open question for this number`;
  const orderNumber = question.orderNumber ?? '';

  // Waiting for the cancel reason (typed, or a number from the list).
  if (question.kind === 'CANCEL_REASON') {
    if (isButton) {
      await replyText(phone, REASON_PROMPT(orderNumber));
      return 'cancel reason: asked again';
    }
    const reason = reasonFrom(reply);
    if (reason === 'invalid') {
      await replyText(
        phone,
        `Please reply with a number from 1 to ${CANCEL_REASONS.length + 1}, or type your reason.`,
      );
      return 'cancel reason: not understood';
    }
    if (reason === null) {
      await replyText(phone, 'Please type your reason in a few words.');
      return 'cancel reason: waiting for the typed reason';
    }
    if (!(await claim(question, reason))) return 'ignored: already answered';
    return actOnOrder(question, phone, 'CANCEL', reason);
  }

  // Waiting for the new delivery day (a number from the list).
  if (question.kind === 'DELIVERY_DATE') {
    if (!question.orderId) return 'ignored: question has no order';
    const now = await orderClient.whatsappAnswer(question.orderId, 'DATE_OPTIONS');
    if (now.outcome === 'TOO_LATE' || !now.deliveryDate) {
      await claim(question, reply);
      await replyText(
        phone,
        `Sorry, order ${orderNumber} can't be changed now. For help, open ${orderLink(orderNumber)}`,
      );
      return 'delivery date: too late';
    }
    const day = isButton ? null : pickedDay(reply, now.deliveryDate);
    if (!day) {
      await replyText(phone, DATE_PROMPT(orderNumber, now.deliveryDate));
      return 'delivery date: asked again';
    }
    if (!(await claim(question, reply))) return 'ignored: already answered';
    return actOnOrder(question, phone, 'CHANGE_DATE', undefined, day);
  }

  const kind = question.kind as QuestionKind;
  if (!KINDS.has(kind)) return `ignored: unknown question kind ${kind}`;
  const answer = answerFor(kind, reply);
  if (!answer) return `ignored: "${reply.slice(0, 40)}" is not an answer to ${kind}`;
  if (!(await claim(question, reply))) return 'ignored: already answered';

  if (answer.kind === 'cancel') {
    // Ask why first; the order is cancelled once they answer.
    await prisma.whatsappQuestion.create({
      data: {
        phone,
        kind: 'CANCEL_REASON',
        userId: question.userId,
        orderId: question.orderId,
        orderNumber: question.orderNumber,
      },
    });
    await replyText(phone, REASON_PROMPT(orderNumber));
    return `${kind}: cancel -> asked for the reason`;
  }

  if (answer.kind === 'date') {
    if (!question.orderId) return 'ignored: question has no order';
    const now = await orderClient.whatsappAnswer(question.orderId, 'DATE_OPTIONS');
    if (now.outcome === 'TOO_LATE' || !now.deliveryDate) {
      await replyText(
        phone,
        `Sorry, order ${orderNumber} can't be changed now. For help, open ${orderLink(orderNumber)}`,
      );
      return `${kind}: change date -> too late`;
    }
    await prisma.whatsappQuestion.create({
      data: {
        phone,
        kind: 'DELIVERY_DATE',
        userId: question.userId,
        orderId: question.orderId,
        orderNumber: question.orderNumber,
      },
    });
    await replyText(phone, DATE_PROMPT(orderNumber, now.deliveryDate));
    return `${kind}: change date -> asked for the day`;
  }

  if (answer.kind === 'feedback') {
    if (answer.good) {
      await replyText(
        phone,
        `Thank you! 😊 We're so glad you liked it.\n\n⭐ Rate your products and help other shoppers: ${orderLink(orderNumber)}`,
      );
      return 'feedback: good';
    }
    let reference = '';
    if (question.userId) {
      const ticket = await createTicket(question.userId, {
        topic: 'OTHER',
        message: `The customer tapped "Had a problem" on WhatsApp after order ${orderNumber} was delivered. Please call them.`,
        ...(question.orderId ? { orderId: question.orderId } : {}),
      }).catch((err: unknown) => {
        logger.error({ err }, 'whatsapp feedback: could not open a help request');
        return null;
      });
      reference = ticket ? ` (${ticket.reference})` : '';
    }
    await replyText(
      phone,
      `We're sorry about that 🙏 We've opened a help request${reference} for order ${orderNumber}. Our team will contact you within 24 hours.`,
    );
    return 'feedback: problem';
  }

  return actOnOrder(question, phone, answer.action);
}
