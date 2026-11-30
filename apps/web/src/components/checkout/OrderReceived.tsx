'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Banknote, Check, ImageOff, MapPin, Tag } from 'lucide-react';
import {
  addressLines,
  formatMoney,
  orderHref,
  orderOverview,
  shippingLabel,
  toPaise,
  type OrderView,
} from '@youmart/shared-client';
import { skipImageOptimizer } from '@/lib/images';
import { useLineImages } from './DeskCheckout';
import { InvoiceDownload } from './InvoiceDownload';

interface OrderReceivedProps {
  order: OrderView;
  placedAt: string;
}

// Phones: the app's order-success screen (apps/mobile/src/app/order-success.tsx) - a big green
// tick, the order card, items with photos, the address and View order / Continue shopping at the
// bottom. Shown only once order-service reports the order CONFIRMED (the payment webhook settled
// it). Desktop has DeskOrderReceived.
export function OrderReceived({ order, placedAt }: OrderReceivedProps) {
  const cod = order.paymentMethod === 'COD';
  const images = useLineImages(order.items.map((i) => i.productId));
  const saved = order.discountTotal && toPaise(order.discountTotal) > 0 ? order.discountTotal : null;
  const rows = orderOverview(order, placedAt).filter((r) => r.label !== 'Coupon');

  return (
    <div className="px-[12px] pb-[110px] pt-[10px] font-ui">
      <section role="status" className="flex flex-col items-center text-center">
        <span className="flex size-[84px] items-center justify-center rounded-full bg-[#16a34a] text-white shadow-[0_0_0_10px_#e8f8ee]">
          <Check aria-hidden="true" className="size-[46px]" strokeWidth={3} />
        </span>
        <h1 className="mt-[18px] text-[23px] font-bold text-heading">Order confirmed!</h1>
        <p className="mt-[2px] text-[14px] text-ink-body">Thank you for shopping with YouMart.</p>
        {cod ? (
          <p className="mt-[10px] flex items-center gap-[8px] rounded-[12px] bg-[#e9f8ef] px-[12px] py-[9px] text-left text-[13.5px] font-medium text-heading">
            <Banknote aria-hidden="true" className="size-[18px] shrink-0 text-[#16a34a]" />
            Cash on Delivery - please keep {formatMoney(order.grandTotal)} ready (cash or UPI) when it arrives.
          </p>
        ) : (
          <p className="mt-[10px] rounded-[12px] bg-[#e9f8ef] px-[12px] py-[8px] text-[13.5px] font-medium text-[#14532d]">
            Payment confirmed - we&rsquo;ll let you know when it ships.
          </p>
        )}
      </section>

      <div className="mt-[18px] flex flex-col gap-[12px]">
        <div className="rounded-[20px] bg-white p-[16px] shadow-rail-card ring-1 ring-brand-popup-border">
          <dl className="space-y-[8px] text-[13.5px]">
            {rows.map((row) => (
              <div key={row.label} className="flex justify-between gap-[12px]">
                <dt className="text-ink-body">{row.label}</dt>
                <dd className="text-right font-semibold text-heading">{row.value}</dd>
              </div>
            ))}
          </dl>
          {saved ? (
            <p className="mt-[10px] flex items-center gap-[8px] rounded-[12px] bg-[#e8f8ee] px-[10px] py-[8px] text-[13px] font-bold text-[#15803d]">
              <Tag aria-hidden="true" className="size-[14px]" /> You saved {formatMoney(saved)}
              {order.couponCode ? ` with ${order.couponCode}` : ''}
            </p>
          ) : null}
          <div className="mt-[12px] border-t border-dashed border-brand-popup-border pt-[12px] text-[14px] [&_a]:font-semibold [&_button]:font-semibold">
            <InvoiceDownload orderId={order.orderId} />
          </div>
        </div>

        <section aria-label="Items" className="rounded-[20px] bg-white p-[14px] shadow-rail-card ring-1 ring-brand-popup-border">
          <ul className="flex flex-col divide-y divide-brand-popup-border">
            {order.items.map((item) => {
              const img = images[item.productId];
              return (
                <li key={item.skuId} className="flex items-center gap-[10px] py-[10px] first:pt-0 last:pb-0">
                  <span className="relative flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-cart-line bg-white">
                    {img ? (
                      <Image src={img} alt="" fill sizes="52px" unoptimized={skipImageOptimizer(img)} className="object-contain p-[4px]" />
                    ) : (
                      <ImageOff aria-hidden="true" className="size-[16px] text-card-border" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[13.5px] font-semibold leading-[18px] text-heading">{item.title}</span>
                    <span className="text-[12px] text-ink-muted">Qty {item.quantity}</span>
                  </span>
                  <span className="text-[14px] font-bold text-heading">{formatMoney(item.lineTotal)}</span>
                </li>
              );
            })}
          </ul>
          <dl className="mt-[12px] space-y-[6px] border-t border-dashed border-brand-popup-border pt-[12px] text-[13.5px]">
            <div className="flex justify-between">
              <dt className="text-ink-body">Delivery</dt>
              <dd className={toPaise(order.shippingTotal) === 0 ? 'font-bold text-[#28b463]' : 'font-semibold text-heading'}>
                {toPaise(order.shippingTotal) === 0 ? 'FREE' : (shippingLabel(order.shippingTotal) ?? formatMoney(order.shippingTotal))}
              </dd>
            </div>
            <div className="flex justify-between text-[15.5px]">
              <dt className="font-bold text-heading">{cod ? 'To pay on delivery' : 'Total paid'}</dt>
              <dd className="font-bold text-brand">{formatMoney(order.grandTotal)}</dd>
            </div>
          </dl>
        </section>

        <section aria-label="Delivering to" className="flex gap-[12px] rounded-[20px] bg-white p-[14px] shadow-rail-card ring-1 ring-brand-popup-border">
          <span className="flex size-[36px] shrink-0 items-center justify-center rounded-[10px] bg-brand-popup-bg text-brand">
            <MapPin aria-hidden="true" className="size-[17px]" />
          </span>
          <address className="min-w-0 text-[13.5px] not-italic leading-[1.5] text-ink-body">
            <span className="block text-[12px] font-bold uppercase tracking-[0.06em] text-ink-muted">Delivering to</span>
            {addressLines(order.shippingAddress).map((line, i) => (
              <span key={line} className={`block ${i === 0 ? 'font-bold text-heading' : ''}`}>
                {line}
              </span>
            ))}
          </address>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-[10px] border-t border-[#e6ecf5] bg-white px-[12px] pb-[calc(10px+env(safe-area-inset-bottom))] pt-[10px] shadow-[0_-6px_18px_rgba(15,23,42,0.08)] lg:hidden">
        <Link href={orderHref(order.orderNumber)} className="flex h-[50px] flex-1 items-center justify-center rounded-[16px] text-[15px] font-bold text-brand ring-[1.5px] ring-brand">
          View order
        </Link>
        <Link href="/" className="flex h-[50px] flex-1 items-center justify-center rounded-[16px] bg-brand text-[15px] font-bold text-white">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
