'use client';

import { useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock, Send } from 'lucide-react';
import { adminFetch, fmtDateTime, fmtDay, indiaDay, type AdminOrder } from '@/lib/admin';
import { Button, Card, inputClass } from './ui';

/**
 * The delivery date and the WhatsApp "confirm your order". Customers get no WhatsApp when they
 * order: an admin picks the date here and sends it; the customer taps Confirm order, Change date
 * (a later day only) or Cancel order, and the answer shows on this page.
 */
export function DeliveryDateCard({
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
  const current = order.deliveryDate ?? null;
  const [date, setDate] = useState(current ?? indiaDay(3));
  const [busy, setBusy] = useState(false);
  const sentAt = order.deliveryConfirmSentAt ?? null;
  const active = order.status === 'CONFIRMED';
  const quick = [1, 2, 3, 5, 7];

  const send = async () => {
    if (!date || date < indiaDay()) return onError(new Error('Pick today or a later day.'));
    if (
      sentAt &&
      !window.confirm(
        `Send the confirmation again with ${fmtDay(date)}? The customer gets a new WhatsApp message and the earlier one stops working.`,
      )
    )
      return;
    setBusy(true);
    try {
      await adminFetch(`/orders/admin/orders/${order.orderId}/delivery-confirm`, {
        method: 'POST',
        body: { deliveryDate: date },
      });
      await onSent(`Sent on WhatsApp: delivery ${fmtDay(date)}`);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Delivery date">
      <div className="flex flex-col gap-[12px] px-[20px] py-[16px] text-[14px]">
        {current ? (
          <div className="flex items-start gap-[10px] rounded-[12px] bg-[#f3f7ff] px-[12px] py-[10px]">
            <CalendarCheck aria-hidden="true" className="mt-[1px] size-[18px] shrink-0 text-[#0142aa]" />
            <div className="min-w-0">
              <p className="font-semibold text-[#0b1b3f]">{fmtDay(current)}</p>
              <p className="text-[12.5px] text-[#5d6b85]">
                {order.customerConfirmedAt ? (
                  <span className="inline-flex items-center gap-[4px] font-semibold text-[#137a3f]">
                    <CheckCircle2 aria-hidden="true" className="size-[13px]" /> Customer confirmed
                  </span>
                ) : sentAt ? (
                  <span className="inline-flex items-center gap-[4px] font-semibold text-[#9a6200]">
                    <Clock aria-hidden="true" className="size-[13px]" /> Waiting for the customer
                  </span>
                ) : null}
                {sentAt && <> · sent {fmtDateTime(sentAt)}</>}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-[13px] leading-[1.5] text-[#5d6b85]">
            The customer has had no WhatsApp yet. Pick the day you can deliver and send it - they
            can <b>confirm</b>, <b>choose a later day</b> or <b>cancel</b>.
          </p>
        )}

        {active && canSend ? (
          <>
            <label className="flex flex-col gap-[4px]">
              <span className="text-[11.5px] font-semibold text-[#6b7891]">
                {current ? 'Change the date' : 'Delivery date'}
              </span>
              <input
                type="date"
                value={date}
                min={indiaDay()}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </label>
            <div className="flex flex-wrap gap-[6px]">
              {quick.map((d) => {
                const day = indiaDay(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDate(day)}
                    className={`rounded-full px-[10px] py-[4px] text-[12px] font-semibold ring-1 ring-inset ${
                      date === day ? 'bg-[#0142aa] text-white ring-[#0142aa]' : 'bg-white text-[#24324d] ring-[#d7deea] hover:bg-[#f6f8fc]'
                    }`}
                  >
                    {d === 1 ? 'Tomorrow' : `+${d} days`}
                  </button>
                );
              })}
            </div>
            <Button variant="primary" icon={Send} busy={busy} onClick={() => void send()}>
              {sentAt ? 'Send again on WhatsApp' : 'Send confirmation on WhatsApp'}
            </Button>
            <p className="text-[12px] text-[#8a95ab]">
              Message: &ldquo;… will be delivered on {date ? fmtDay(date) : '…'}. Please confirm your
              order&rdquo; with Confirm order · Change date · Cancel order.
            </p>
          </>
        ) : !active ? (
          <p className="text-[12.5px] text-[#8a95ab]">
            {order.status === 'CANCELLED' ? 'This order is cancelled.' : 'Waiting for the online payment.'}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
