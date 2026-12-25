import { config } from '../config';
import type { RenderedMessage } from '../providers/provider.interface';

export type TemplateKey =
  | 'OTP'
  | 'ORDER_PLACED'
  | 'ORDER_SHIPPED'
  | 'ORDER_DELIVERED'
  | 'REFUND_PROCESSED'
  | 'SUPPORT_MESSAGE'
  | 'SUPPORT_TICKET'
  | 'RESTOCK_AVAILABLE'
  | 'BUY_REMINDER'
  | 'CART_NUDGE'
  | 'INVOICE_READY'
  | 'ORDER_CANCELLED'
  | 'RETURN_UPDATE'
  | 'REVIEW_REQUEST'
  | 'CART_NUDGE_2'
  | 'WELCOME'
  | 'COD_CONFIRM'
  | 'ORDER_CONFIRM_DATE'
  | 'LAUNCH_NOTICE'
  | 'READY_TO_SHIP'
  | 'DELIVERY_FAILED'
  | 'ORDER_FEEDBACK'
  | 'OUT_FOR_DELIVERY'
  | 'PAYMENT_PENDING';

/** W9: the template exists, but this channel can't be sent right now (e.g. its MSG91 template
 * isn't approved/configured yet) - the job is logged SKIPPED, not FAILED or retried. */
export class TemplateUnavailableError extends Error {}
type RenderableChannel = 'SMS' | 'WHATSAPP' | 'EMAIL';

type ChannelRenderer = (data: Record<string, unknown>) => RenderedMessage;

/** For customer-typed text placed into an HTML email. */
function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** For customer-typed text placed into a plain-text header such as the subject. */
function singleLine(value: unknown, max = 80): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, max);
}

/**
 * One entry per notification event; each entry maps the channels IT
 * supports to a pure render function. Adding a new notification later is
 * exactly this: a new `TemplateKey` + one renderer per channel it should
 * go out on - no other code changes needed (the queue worker, provider
 * registry, and logging path are all template-agnostic).
 *
 * Ch6.2c: aligned to the 5 FINAL MSG91 WhatsApp templates Vijesh created
 * (the old single "youmart_order_confirmation" template is DELETED - no
 * code below references it). Every WhatsApp template NAME comes from env
 * (a rename is an env change, never a code change) - see config.ts.
 *
 * Ch6.2b channel decision (still locked): WhatsApp + email only. SMS is
 * DROPPED as an active routing target for every template below -
 * Msg91SmsProvider itself stays registered (providers/registry.ts) for a
 * possible future fallback, but since no renderer here ever produces a
 * `channel: 'SMS'` RenderedMessage, `renderTemplate` can never resolve to
 * it - the safest way to guarantee "nothing routes to SMS".
 *
 * WHATSAPP PARAM ORDER (critical - must exactly match each MSG91 template's
 * {{1}},{{2}},... or the customer sees wrong data in the wrong slot):
 *   OTP ("youmart_login_otp", AUTHENTICATION): {{1}}=code
 *   ORDER_PLACED ("youmart_order_placed", UTILITY): {{1}}=customerName, {{2}}=orderNumber, {{3}}=amount
 *   ORDER_SHIPPED ("youmart_order_shipped", UTILITY): {{1}}=customerName, {{2}}=orderNumber, {{3}}=awb, {{4}}=carrier
 *   ORDER_DELIVERED ("youmart_order_delivered", UTILITY): {{1}}=customerName, {{2}}=orderNumber
 *   REFUND_PROCESSED ("youmart_refund_processed", UTILITY): {{1}}=customerName, {{2}}=amount, {{3}}=orderNumber
 *
 * `amount` is always passed as the bare numeric value (e.g. "999.00") -
 * every template's own approved text already contains the literal "Rs "
 * before {{n}}, so prefixing it here would double it ("Rs Rs 999.00").
 */
const templates: Record<TemplateKey, Partial<Record<RenderableChannel, ChannelRenderer>>> = {
  // AUTHENTICATION category - MSG91/Meta requires a SEPARATE approved
  // template from any UTILITY template; the code is the ONLY body param
  // AND the "copy code" button's payload (Meta requires both to carry the
  // identical value). EMAIL is the login-safety fallback leg only (see
  // notification.service.ts) - never this template's primary channel.
  OTP: {
    WHATSAPP: (data) => ({
      channel: 'WHATSAPP',
      templateName: config.msg91WhatsappOtpTemplate,
      namespace: config.msg91WhatsappOtpNamespace,
      category: 'AUTHENTICATION',
      components: {
        bodyParams: [String(data.code)],
        authButtonCode: String(data.code),
      },
    }),
    EMAIL: (data) => ({
      channel: 'EMAIL',
      // The code leads the subject, so it shows in the phone's notification and iPhone / Mac
      // offer it above the keyboard ("From Mail") - same as an SMS code.
      subject: `${String(data.code)} is your YouMart login code`,
      html: `<p>Your YouMart login code is</p><p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:8px 0">${String(
        data.code,
      )}</p><p>Valid for ${String(
        data.minutes,
      )} minutes. Never share this code with anyone.</p><p>If you didn't request this, you can ignore this email.</p>`,
    }),
  },

  // "youmart_order_placed": "Hi {{1}}, thank you for your order! Your
  // order {{2}} is confirmed. Total: Rs {{3}}. We'll let you know when it
  // ships." - {{1}}=customerName, {{2}}=orderNumber, {{3}}=amount.
  ORDER_PLACED: {
    WHATSAPP: (data) => ({
      channel: 'WHATSAPP',
      templateName: config.msg91WhatsappOrderPlacedTemplate,
      namespace: config.msg91WhatsappNamespace,
      category: 'UTILITY',
      components: {
        bodyParams: [String(data.customerName), String(data.orderNumber), String(data.amount)],
      },
    }),
    EMAIL: (data) => ({
      channel: 'EMAIL',
      subject: `Your YouMart order ${String(data.orderNumber)} is confirmed`,
      html: `<p>Hi ${String(data.customerName)},</p><p>Thank you for your order! Your order <strong>${String(
        data.orderNumber,
      )}</strong> is confirmed. Total: Rs ${String(
        data.amount,
      )}.</p><p>We'll let you know when it ships.</p>`,
    }),
  },

  // "youmart_order_shipped": "Hi {{1}}, your YouMart order {{2}} has
  // shipped! Track it with AWB {{3}} via {{4}}." - {{1}}=customerName,
  // {{2}}=orderNumber, {{3}}=awb, {{4}}=carrier.
  ORDER_SHIPPED: {
    WHATSAPP: (data) => ({
      channel: 'WHATSAPP',
      templateName: config.msg91WhatsappOrderShippedTemplate,
      namespace: config.msg91WhatsappNamespace,
      category: 'UTILITY',
      components: {
        bodyParams: [
          String(data.customerName),
          String(data.orderNumber),
          String(data.awb),
          String(data.carrier),
        ],
      },
    }),
    EMAIL: (data) => ({
      channel: 'EMAIL',
      subject: `Your YouMart order ${String(data.orderNumber)} has shipped`,
      html: `<p>Hi ${String(data.customerName)},</p><p>Your YouMart order <strong>${String(
        data.orderNumber,
      )}</strong> has shipped! Track it with AWB <strong>${String(data.awb)}</strong> via <strong>${String(
        data.carrier,
      )}</strong>.</p>`,
    }),
  },

  // "youmart_order_delivered": "Hi {{1}}, your YouMart order {{2}} has
  // been delivered. Thank you for shopping with us!" - {{1}}=customerName,
  // {{2}}=orderNumber.
  ORDER_DELIVERED: {
    WHATSAPP: (data) => ({
      channel: 'WHATSAPP',
      templateName: config.msg91WhatsappOrderDeliveredTemplate,
      namespace: config.msg91WhatsappNamespace,
      category: 'UTILITY',
      components: {
        bodyParams: [String(data.customerName), String(data.orderNumber)],
      },
    }),
    EMAIL: (data) => ({
      channel: 'EMAIL',
      subject: `Your YouMart order ${String(data.orderNumber)} has been delivered`,
      html: `<p>Hi ${String(data.customerName)},</p><p>Your YouMart order <strong>${String(
        data.orderNumber,
      )}</strong> has been delivered. Thank you for shopping with us!</p>`,
    }),
  },

  // "youmart_refund_processed": "Hi {{1}}, your refund of Rs {{2}} for
  // order {{3}} has been processed. It will reflect in 5-7 business
  // days." - {{1}}=customerName, {{2}}=amount, {{3}}=orderNumber.
  // W9: refunds are credited to the YouMart Wallet. WhatsApp needs a NEW approved template (the
  // old "youmart_refund_processed" text promises "5-7 business days") - see config.ts
  // MSG91_WHATSAPP_WALLET_REFUND_TEMPLATE; until it is set the WhatsApp leg is SKIPPED.
  REFUND_PROCESSED: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappWalletRefundTemplate) {
        throw new TemplateUnavailableError(
          'no wallet-refund WhatsApp template configured (MSG91_WHATSAPP_WALLET_REFUND_TEMPLATE)',
        );
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappWalletRefundTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [String(data.customerName), String(data.amount), String(data.orderNumber)],
        },
      };
    },
    EMAIL: (data) => ({
      channel: 'EMAIL',
      subject: `Refund for order ${singleLine(data.orderNumber)} added to your YouMart Wallet`,
      html: `<p>Hi ${escapeHtml(data.customerName)},</p><p>Your refund of Rs ${escapeHtml(
        data.amount,
      )} for order <strong>${escapeHtml(
        data.orderNumber,
      )}</strong> has been added to your YouMart Wallet. You can use it right away on your next purchase.</p>`,
    }),
  },

  // v1.17 "Back in stock" for a shopper's restock request. WhatsApp: MSG91 template
  // MSG91_WHATSAPP_RESTOCK_TEMPLATE ("youmart_restock_alert", approved by Meta as MARKETING):
  // "Hi {{1}}, good news! {{2}}, which you asked us to restock, is now available on YouMart. Open
  // the YouMart app to view it and place your order." - {{1}}=customerName, {{2}}=label;
  // until it is set the WhatsApp leg is SKIPPED. The email links straight into the app
  // (youmart://...) and to the same page on the website.
  RESTOCK_AVAILABLE: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappRestockTemplate) {
        throw new TemplateUnavailableError(
          'no restock WhatsApp template configured (MSG91_WHATSAPP_RESTOCK_TEMPLATE)',
        );
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappRestockTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'MARKETING',
        components: {
          bodyParams: [String(data.customerName ?? 'there'), singleLine(data.label, 60)],
        },
      };
    },
    EMAIL: (data) => {
      const appLink = typeof data.link === 'string' ? `youmart:/${data.link}` : 'youmart://';
      const webLink = `${config.storefrontUrl}${typeof data.webLink === 'string' ? data.webLink : ''}`;
      return {
        channel: 'EMAIL',
        subject: `Back in stock: ${singleLine(data.label)}`,
        html: `<p>Hi ${escapeHtml(data.customerName ?? 'there')},</p><p>Good news - <strong>${escapeHtml(
          data.label,
        )}</strong> that you asked us for is now available on YouMart.</p><p><a href="${escapeHtml(
          appLink,
        )}" style="display:inline-block;background:#0142aa;color:#ffffff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Open in the YouMart app</a></p><p><a href="${escapeHtml(
          webLink,
        )}">View it on the website</a></p><p>Thanks for telling us what you need!</p>`,
      };
    },
  },

  // v1.18 "Remind me to buy". WhatsApp: MSG91 template MSG91_WHATSAPP_BUY_REMINDER_TEMPLATE
  // (e.g. "youmart_buy_reminder"): "Hi {{1}}, here is the reminder you set on YouMart for {{2}}.
  // {{3}} Open the YouMart app to buy it now." - {{1}}=customerName, {{2}}=title,
  // {{3}}=priceLine (e.g. "It is now Rs 499, Rs 50 less than when you set the reminder.").
  // Until it is set the WhatsApp leg is SKIPPED (the in-app Alert and email still go).
  BUY_REMINDER: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappBuyReminderTemplate) {
        throw new TemplateUnavailableError(
          'no buy-reminder WhatsApp template configured (MSG91_WHATSAPP_BUY_REMINDER_TEMPLATE)',
        );
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappBuyReminderTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'MARKETING',
        components: {
          bodyParams: [
            String(data.customerName ?? 'there'),
            singleLine(data.title, 60),
            singleLine(data.priceLineWa ?? data.priceLine, 120) || 'It is waiting for you.',
          ],
        },
      };
    },
    EMAIL: (data) => {
      const appLink = typeof data.link === 'string' ? `youmart:/${data.link}` : 'youmart://';
      const webLink = `${config.storefrontUrl}${typeof data.webLink === 'string' ? data.webLink : ''}`;
      return {
        channel: 'EMAIL',
        subject: `Reminder: ${singleLine(data.title)}`,
        html: `<p>Hi ${escapeHtml(data.customerName ?? 'there')},</p><p>Here is the reminder you set on YouMart for <strong>${escapeHtml(
          data.title,
        )}</strong>${data.note ? ` - <em>${escapeHtml(data.note)}</em>` : ''}.</p>${
          data.priceLine ? `<p>${escapeHtml(data.priceLine)}</p>` : ''
        }<p><a href="${escapeHtml(
          appLink,
        )}" style="display:inline-block;background:#0142aa;color:#ffffff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Buy it in the YouMart app</a></p><p><a href="${escapeHtml(
          webLink,
        )}">View it on the website</a></p>`,
      };
    },
  },

  // v1.18 "Still in your cart" (like Shapermen's). WhatsApp: MSG91 template
  // MSG91_WHATSAPP_CART_NUDGE_TEMPLATE (e.g. "youmart_cart_reminder", MARKETING) with an IMAGE
  // header (the product photo) and a dynamic "Shop now" URL button https://youmart.in/{{1}} (the
  // cart, or the product for a Buy Now): "Hey {{1}}, your favourite pick is waiting for you! {{2}}
  // is just a tap away at Rs {{3}}. Complete your order on YouMart before it sells out." -
  // {{1}}=customerName, {{2}}=title, {{3}}=price. Unset = WhatsApp leg SKIPPED.
  CART_NUDGE: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappCartNudgeTemplate) {
        throw new TemplateUnavailableError(
          'no cart-nudge WhatsApp template configured (MSG91_WHATSAPP_CART_NUDGE_TEMPLATE)',
        );
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappCartNudgeTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'MARKETING',
        components: {
          ...(typeof data.photoUrl === 'string' && data.photoUrl
            ? { headerImageUrl: data.photoUrl }
            : {}),
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.title, 60),
            String(data.price),
          ],
          urlButtonSuffix: typeof data.urlPath === 'string' ? data.urlPath : 'cart',
        },
      };
    },
    EMAIL: (data) => {
      const more = Number(data.moreItems ?? 0);
      const buyNow = data.buyNow === true;
      const path = typeof data.link === 'string' ? data.link : '/my-cart';
      const photo =
        typeof data.photoUrl === 'string' && data.photoUrl
          ? `<p><img src="${escapeHtml(data.photoUrl)}" alt="" width="220" style="border-radius:12px"></p>`
          : '';
      return {
        channel: 'EMAIL',
        subject: buyNow
          ? `${singleLine(data.title, 50)} is waiting for you`
          : `${singleLine(data.title, 50)} is still in your cart`,
        html: `${photo}<p>Hey ${escapeHtml(
          data.customerName ?? 'there',
        )},</p><p>Your favourite pick is waiting for you! <strong>${escapeHtml(data.title)}</strong>${
          more > 0 ? ` and ${more} more` : ''
        } ${
          buyNow ? 'is just a tap away' : `${more > 0 ? 'are' : 'is'} still in your YouMart cart`
        } at Rs ${escapeHtml(
          data.price,
        )}. Complete your order before it sells out.</p><p><a href="${escapeHtml(
          `youmart:/${path}`,
        )}" style="display:inline-block;background:#0142aa;color:#ffffff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Shop now in the app</a></p><p><a href="${escapeHtml(
          `${config.storefrontUrl}${typeof data.webLink === 'string' ? data.webLink : '/cart'}`,
        )}">View it on the website</a></p>`,
      };
    },
  },

  // v1.20 the GST invoice PDF on WhatsApp. MSG91 template MSG91_WHATSAPP_INVOICE_TEMPLATE (e.g.
  // "youmart_order_invoice", UTILITY) with a DOCUMENT header (the PDF): "Hi {{1}}, here is the
  // invoice for your YouMart order {{2}} (Rs {{3}}). You can also download it anytime from My
  // Orders in the YouMart app." - {{1}}=customerName, {{2}}=orderNumber, {{3}}=amount.
  // Sent by invoice-service when the invoice is generated. Unset = WhatsApp leg SKIPPED.
  INVOICE_READY: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappInvoiceTemplate) {
        throw new TemplateUnavailableError(
          'no invoice WhatsApp template configured (MSG91_WHATSAPP_INVOICE_TEMPLATE)',
        );
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappInvoiceTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          headerDocumentUrl: String(data.documentUrl),
          headerDocumentFilename: typeof data.fileName === 'string' ? data.fileName : 'Invoice.pdf',
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
            String(data.amount),
          ],
        },
      };
    },
  },

  // v1.20 "youmart_order_cancelled" (UTILITY, "View order" URL button https://youmart.in/{{1}}):
  // "Hi {{1}}, your YouMart order {{2}} has been cancelled. {{3}} Thank you for shopping with
  // YouMart." - {{3}} = the payment line (COD: nothing to pay / paid: refund on its way).
  ORDER_CANCELLED: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappOrderCancelledTemplate) {
        throw new TemplateUnavailableError('no order-cancelled WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappOrderCancelledTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
            singleLine(data.paymentLine, 120),
          ],
          urlButtonSuffix: `account/orders/${encodeURIComponent(String(data.orderNumber))}`,
        },
      };
    },
  },

  // v1.20 "youmart_return_update" (UTILITY, "View return" URL button): "Hi {{1}}, here is an
  // update on your return for order {{2}}: {{3}}. Tap below to see the details."
  RETURN_UPDATE: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappReturnUpdateTemplate) {
        throw new TemplateUnavailableError('no return-update WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappReturnUpdateTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
            singleLine(data.status, 120).replace(/[.\s]+$/, ''),
          ],
          urlButtonSuffix: 'account/returns',
        },
      };
    },
  },

  // v1.20 "youmart_review_request" (MARKETING, IMAGE header = the product, "Rate now" URL button
  // to its reviews): "Hi {{1}}, how are you liking your {{2}}? Share a quick rating and help
  // other shoppers choose better." Sent a few days after delivery; notification.service fills in
  // the product (title / photo / slug) and the name before rendering.
  REVIEW_REQUEST: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappReviewRequestTemplate) {
        throw new TemplateUnavailableError('no review-request WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappReviewRequestTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'MARKETING',
        components: {
          ...(typeof data.photoUrl === 'string' && data.photoUrl
            ? { headerImageUrl: data.photoUrl }
            : {}),
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.title, 60),
          ],
          urlButtonSuffix: `product/${String(data.slug)}#reviews`,
        },
      };
    },
  },

  // v1.20 "youmart_cart_reminder_2" (MARKETING, IMAGE header, "Complete order" URL button): the
  // second "still in your cart" a day later - "Hi {{1}}, your cart is about to expire! {{2}} is
  // still waiting for you at Rs {{3}}. Complete your order before it sells out."
  CART_NUDGE_2: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappCartReminder2Template) {
        throw new TemplateUnavailableError('no second cart-reminder WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappCartReminder2Template,
        namespace: config.msg91WhatsappNamespace,
        category: 'MARKETING',
        components: {
          ...(typeof data.photoUrl === 'string' && data.photoUrl
            ? { headerImageUrl: data.photoUrl }
            : {}),
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.title, 60),
            String(data.price),
          ],
          urlButtonSuffix: typeof data.urlPath === 'string' ? data.urlPath : 'cart',
        },
      };
    },
  },

  // v1.20 "youmart_welcome" (MARKETING, IMAGE header = WELCOME_IMAGE_URL, static "Start shopping"
  // button): "Welcome to YouMart, {{1}}! Shop thousands of products with fast delivery, easy
  // returns and secure payments." Sent once, a little after sign-up.
  WELCOME: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappWelcomeTemplate) {
        throw new TemplateUnavailableError('no welcome WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappWelcomeTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'MARKETING',
        components: {
          ...(config.welcomeImageUrl ? { headerImageUrl: config.welcomeImageUrl } : {}),
          bodyParams: [singleLine(data.customerName ?? 'friend', 40) || 'friend'],
        },
      };
    },
  },

  // "youmart_cod_confirm" (UTILITY, quick-reply buttons "Confirm order" / "Cancel order"): "Hi {{1}}, thank you for your YouMart order {{2}} of Rs {{3}} (Cash on Delivery). Please confirm it so we can pack and send it to you."
  // The tap comes back through the inbound webhook (whatsapp/whatsapp-questions.service.ts).
  COD_CONFIRM: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappCodConfirmTemplate) {
        throw new TemplateUnavailableError('no COD_CONFIRM WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappCodConfirmTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
            String(data.amount),
          ],
        },
      };
    },
  },

  // "youmart_order_confirm_date" (UTILITY, quick-reply buttons "Confirm order" / "Change date" /
  // "Cancel order"): "Hi {{1}}, thank you for your YouMart order {{2}} of Rs {{3}} ({{4}}). It will
  // be delivered on {{5}}. Please confirm your order, or choose a later delivery date."
  // Sent by an admin after fixing the delivery date; the tap comes back through the inbound
  // webhook (whatsapp/whatsapp-questions.service.ts).
  ORDER_CONFIRM_DATE: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappOrderConfirmDateTemplate) {
        throw new TemplateUnavailableError('no ORDER_CONFIRM_DATE WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappOrderConfirmDateTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
            String(data.amount),
            singleLine(data.paymentLabel, 30),
            singleLine(data.deliveryDate, 40),
          ],
        },
      };
    },
  },

  // "youmart_launch_notice" (UTILITY, no buttons): "Hi {{1}}, thank you for your YouMart order
  // {{2}}. Unfortunately, we cannot deliver it because our store is still in its testing phase.
  // We plan to launch on {{3}}, and you can place your order again after that. We are sorry for
  // the inconvenience." An admin sends it from the order page.
  LAUNCH_NOTICE: {
    WHATSAPP: (data) => ({
      channel: 'WHATSAPP',
      templateName: config.msg91WhatsappLaunchNoticeTemplate,
      namespace: config.msg91WhatsappNamespace,
      category: 'UTILITY',
      components: {
        bodyParams: [
          singleLine(data.customerName ?? 'there', 40) || 'there',
          singleLine(data.orderNumber, 40),
          singleLine(data.launchDate, 40),
        ],
      },
    }),
  },

  // "youmart_ready_to_ship" (UTILITY, quick-reply buttons "Deliver this order" / "Cancel order"): "Hi {{1}}, your YouMart order {{2}} is packed and ready to ship. Please confirm you would like it delivered."
  // The tap comes back through the inbound webhook (whatsapp/whatsapp-questions.service.ts).
  READY_TO_SHIP: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappReadyToShipTemplate) {
        throw new TemplateUnavailableError('no READY_TO_SHIP WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappReadyToShipTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
          ],
        },
      };
    },
  },

  // "youmart_delivery_missed" (UTILITY, quick-reply buttons "Deliver tomorrow" / "Cancel order"): "Hi {{1}}, we tried to deliver your YouMart order {{2}} but could not reach you. What would you like us to do?"
  // The tap comes back through the inbound webhook (whatsapp/whatsapp-questions.service.ts).
  DELIVERY_FAILED: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappDeliveryFailedTemplate) {
        throw new TemplateUnavailableError('no DELIVERY_FAILED WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappDeliveryFailedTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
          ],
        },
      };
    },
  },

  // "youmart_order_feedback" (UTILITY, quick-reply buttons "Loved it" / "Had a problem"): "Hi {{1}}, your YouMart order {{2}} was delivered. How was your experience with us?"
  // The tap comes back through the inbound webhook (whatsapp/whatsapp-questions.service.ts).
  ORDER_FEEDBACK: {
    WHATSAPP: (data) => {
      if (!config.msg91WhatsappOrderFeedbackTemplate) {
        throw new TemplateUnavailableError('no ORDER_FEEDBACK WhatsApp template configured');
      }
      return {
        channel: 'WHATSAPP',
        templateName: config.msg91WhatsappOrderFeedbackTemplate,
        namespace: config.msg91WhatsappNamespace,
        category: 'UTILITY',
        components: {
          bodyParams: [
            singleLine(data.customerName ?? 'there', 40) || 'there',
            singleLine(data.orderNumber, 40),
          ],
        },
      };
    },
  },

  // "youmart_out_for_delivery" (UTILITY, "Track order" URL button https://youmart.in/{{1}}):
  // "Hi {{1}}, your YouMart order {{2}} is out for delivery today. {{3}} Please keep your phone
  // reachable." - {{3}} = what to pay at the door.
  OUT_FOR_DELIVERY: {
    WHATSAPP: (data) => ({
      channel: 'WHATSAPP',
      templateName: config.msg91WhatsappOutForDeliveryTemplate,
      namespace: config.msg91WhatsappNamespace,
      category: 'UTILITY',
      components: {
        bodyParams: [
          singleLine(data.customerName ?? 'there', 40) || 'there',
          singleLine(data.orderNumber, 40),
          singleLine(data.paymentLine, 120),
        ],
        urlButtonSuffix: `account/orders/${encodeURIComponent(String(data.orderNumber))}`,
      },
    }),
  },

  // "youmart_payment_pending" (UTILITY, "Pay now" URL button): "Hi {{1}}, the payment for your
  // YouMart order {{2}} of Rs {{3}} did not go through. Complete the payment soon to keep your
  // items reserved." Sent 30 minutes after an online order, only if it's still unpaid.
  PAYMENT_PENDING: {
    WHATSAPP: (data) => ({
      channel: 'WHATSAPP',
      templateName: config.msg91WhatsappPaymentPendingTemplate,
      namespace: config.msg91WhatsappNamespace,
      category: 'UTILITY',
      components: {
        bodyParams: [
          singleLine(data.customerName ?? 'there', 40) || 'there',
          singleLine(data.orderNumber, 40),
          String(data.amount),
        ],
        urlButtonSuffix: `account/orders/${encodeURIComponent(String(data.orderNumber))}`,
      },
    }),
  },

  // W1: public contact-form message forwarded to the store's support inbox (EMAIL only). Every
  // field is customer-typed, so all of it is HTML-escaped.
  SUPPORT_MESSAGE: {
    EMAIL: (data) => ({
      channel: 'EMAIL',
      subject: `Contact form ${singleLine(data.reference)} from ${singleLine(data.name)}`,
      html: `<p><strong>Reference:</strong> ${escapeHtml(data.reference)}</p><p><strong>Name:</strong> ${escapeHtml(
        data.name,
      )}<br><strong>Phone:</strong> ${escapeHtml(data.phone)}<br><strong>Email:</strong> ${escapeHtml(
        data.email ?? '-',
      )}</p><p style="white-space:pre-wrap">${escapeHtml(data.message)}</p>`,
    }),
  },

  // W9: a signed-in customer's help request, forwarded to the support inbox (EMAIL only).
  SUPPORT_TICKET: {
    EMAIL: (data) => ({
      channel: 'EMAIL',
      subject: `Help request ${singleLine(data.reference)} - ${singleLine(data.topic)}${
        data.orderNumber ? ` - order ${singleLine(data.orderNumber)}` : ''
      }`,
      html: `<p><strong>Reference:</strong> ${escapeHtml(data.reference)}<br><strong>Topic:</strong> ${escapeHtml(
        data.topic,
      )}<br><strong>Order:</strong> ${escapeHtml(data.orderNumber ?? '-')}</p><p><strong>Customer:</strong> ${escapeHtml(
        data.customerName ?? '-',
      )}<br><strong>Phone:</strong> ${escapeHtml(data.phone ?? '-')}<br><strong>Email:</strong> ${escapeHtml(
        data.email ?? '-',
      )}</p><p style="white-space:pre-wrap">${escapeHtml(data.message)}</p>${
        data.chatTranscript
          ? `<hr><p><strong>AI help chat before this request:</strong></p><p style="white-space:pre-wrap;color:#475569">${escapeHtml(
              data.chatTranscript,
            )}</p>`
          : ''
      }`,
    }),
  },
};

export function renderTemplate(
  templateKey: string,
  channel: string,
  data: Record<string, unknown>,
): RenderedMessage {
  const def = templates[templateKey as TemplateKey];
  if (!def) {
    throw new Error(`Unknown notification template "${templateKey}"`);
  }
  const renderer = def[channel as RenderableChannel];
  if (!renderer) {
    throw new Error(`Template "${templateKey}" has no renderer for channel "${channel}"`);
  }
  return renderer(data);
}
