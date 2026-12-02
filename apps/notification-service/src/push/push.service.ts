import { z } from 'zod';
import { prisma } from '../db';
import { config } from '../config';
import { logger } from '../logger';
import { fetchWithTimeout } from '../providers/http.util';

// v1.20 push notifications to the customer's phones, through Expo's push service (it forwards to
// Firebase Cloud Messaging on Android and Apple Push on iOS - their keys live in the Expo project,
// not here). Every in-app inbox message is also pushed, so each event that writes to the inbox
// (order placed / packed / shipped / delivered / cancelled, refunds, returns, back in stock, cart
// reminders, buy reminders, support replies...) reaches the phone without extra code per event.

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_TOKEN = /^(ExponentPushToken|ExpoPushToken)\[[\w-]+\]$/;

export const RegisterDevice = z.object({
  token: z.string().trim().regex(EXPO_TOKEN, 'Not an Expo push token'),
  platform: z.enum(['ios', 'android']),
});
export type RegisterDevice = z.infer<typeof RegisterDevice>;

/** Links a phone to the signed-in customer (moves it from another account if it was there). */
export async function registerDevice(userId: string, input: RegisterDevice): Promise<void> {
  await prisma.pushDevice.upsert({
    where: { token: input.token },
    create: { userId, token: input.token, platform: input.platform },
    update: { userId, platform: input.platform, lastSeenAt: new Date() },
  });
}

/** Sign-out: this phone stops receiving the customer's notifications. */
export async function unregisterDevice(userId: string, token: string): Promise<void> {
  await prisma.pushDevice.deleteMany({ where: { userId, token } });
}

export interface PushContent {
  title: string;
  body: string;
  /** Where tapping it goes in the app ("/order/YM-1042", "/product/<slug>"...). */
  link?: string | null;
  imageUrl?: string | null;
  /** Android channel - 'orders' (high priority) or 'offers'. */
  channel?: 'orders' | 'offers';
}

interface ExpoTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

/**
 * Sends one notification to every phone of the customer. Best-effort: a failure is logged and
 * never breaks the inbox write that triggered it. Phones Expo says are gone are forgotten.
 */
export async function sendPushToUser(userId: string, content: PushContent): Promise<void> {
  if (!config.notificationsEnabled || !config.pushEnabled) return;
  const devices = await prisma.pushDevice.findMany({ where: { userId }, select: { token: true } });
  if (!devices.length) return;

  const messages = devices.map(({ token }) => ({
    to: token,
    title: content.title,
    body: content.body,
    sound: 'default',
    priority: 'high',
    channelId: content.channel ?? 'orders',
    data: { link: content.link ?? null },
    ...(content.imageUrl ? { richContent: { image: content.imageUrl } } : {}),
  }));

  try {
    const res = await fetchWithTimeout(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(config.expoAccessToken ? { Authorization: `Bearer ${config.expoAccessToken}` } : {}),
      },
      body: JSON.stringify(messages),
    });
    if (!res.ok) {
      logger.warn({ status: res.status, userId }, 'push: Expo rejected the request');
      return;
    }
    const { data } = (await res.json()) as { data?: ExpoTicket[] };
    const gone = (data ?? [])
      .map((ticket, i) =>
        ticket.details?.error === 'DeviceNotRegistered' ? devices[i]?.token : null,
      )
      .filter((t): t is string => Boolean(t));
    if (gone.length) await prisma.pushDevice.deleteMany({ where: { token: { in: gone } } });
    const failed = (data ?? []).filter((t) => t.status === 'error').length;
    if (failed)
      logger.warn({ userId, failed, removed: gone.length }, 'push: some phones did not accept it');
  } catch (err) {
    logger.warn({ err, userId }, 'push: could not reach Expo');
  }
}
