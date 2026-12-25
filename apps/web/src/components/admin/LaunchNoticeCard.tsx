'use client';

import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { adminFetch, fmtDateTime, indiaDay, type AdminOrder } from '@/lib/admin';
import { Button, Card } from './ui';

/** Opening day: from then on the message no longer applies and the card disappears. */
const LAUNCH_DAY = '2027-01-01';

/** Before the launch: tell a customer who ordered that we can't deliver yet and when to order again. */
export function LaunchNoticeCard({
  order,
  canSend,
  onSent,
  onError,
}: {
  order: AdminOrder;
  canSend: boolean;
  onSent: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const [busy, setBusy] = useState(false);
  const sentAt = order.launchNoticeSentAt ?? null;
  if (indiaDay() >= LAUNCH_DAY || order.status === 'PENDING_PAYMENT') return null;
  if (!canSend && !sentAt) return null;

  const send = async () => {
    if (
      !window.confirm(
        sentAt
          ? `This customer already got this message on ${fmtDateTime(sentAt)}. Send it again?`
          : 'Tell this customer on WhatsApp that the order cannot be delivered because we are still testing?',
      )
    )
      return;
    setBusy(true);
    try {
      await adminFetch(`/orders/admin/orders/${order.orderId}/launch-notice`, { method: 'POST' });
      await onSent('Launch message sent on WhatsApp');
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Not delivering yet (testing)">
      <div className="flex flex-col gap-[10px] px-[20px] py-[16px] text-[13px] leading-[1.5] text-[#5d6b85]">
        <p className="rounded-[12px] bg-[#f3f7ff] px-[12px] py-[10px] text-[#24324d]">
          &ldquo;Unfortunately, we cannot deliver it because our store is still in its testing
          phase. We plan to launch on 1 January 2027, and you can place your order again after
          that.&rdquo;
        </p>
        {sentAt && (
          <p className="inline-flex items-center gap-[5px] font-semibold text-[#137a3f]">
            <CheckCircle2 aria-hidden="true" className="size-[14px]" /> Sent {fmtDateTime(sentAt)}
          </p>
        )}
        {canSend && (
          <Button variant={sentAt ? undefined : 'primary'} icon={Send} busy={busy} onClick={() => void send()}>
            {sentAt ? 'Send again on WhatsApp' : 'Send on WhatsApp'}
          </Button>
        )}
        {order.status === 'CONFIRMED' && (
          <p className="text-[12px] text-[#8a95ab]">
            This only sends the message. Cancel the order separately
            {order.paymentMethod === 'ONLINE' ? ' - it was paid online, so the customer needs a refund' : ''}.
          </p>
        )}
      </div>
    </Card>
  );
}
