import type { Metadata } from 'next';
import Link from 'next/link';
import { Ban, ChevronRight, FileText, ShoppingBasket, Undo2, Wallet, XCircle } from 'lucide-react';
import {
  CUSTOMER_CANCELLATION_ENABLED,
  REFUND_POLICY,
  ROUTES,
  loginHref,
} from '@youmart/shared-client';
import { SignedInOnly } from '@/components/account/SignedInOnly';
import { InfoCard, InfoShell, SignInCard } from '@/components/info/InfoShell';
import { OrderCancelForm } from '@/components/info/OrderCancelForm';
import { RichText } from '@/components/info/RichText';

export const metadata: Metadata = { title: 'Cancel an order - You Mart' };

const cancellation = REFUND_POLICY.sections.find((s) => s.heading?.endsWith('Cancellation Policy'));
const ICONS = [Ban, Wallet, Undo2, FileText];

// Live's "Order Cancel" link opens My Account (login only). Same rule here: customers cancel
// their own orders after logging in, so no order can be cancelled by someone who only knows its
// number.
export default function OrderCancelPage({
  searchParams,
}: {
  searchParams: { order?: string | string[] };
}) {
  const orderNumber = typeof searchParams.order === 'string' ? searchParams.order : undefined;
  const paragraphs = (cancellation?.blocks ?? []).flatMap((b) => (b.type === 'p' ? [b.text] : []));
  return (
    <InfoShell title="Cancel an order" icon={XCircle} subtitle="How cancellations work at YouMart, and what to do instead.">
      <InfoCard title="Our cancellation policy" icon={FileText}>
        <ul className="flex flex-col gap-[10px]">
          {paragraphs.map((text, i) => {
            const Icon = ICONS[i % ICONS.length]!;
            return (
              <li key={text.slice(0, 30)} className="flex gap-[12px] rounded-[14px] bg-[#f8faff] p-[12px] text-[14px] leading-[1.6] text-ink-body">
                <Icon aria-hidden="true" className="mt-[3px] size-[17px] shrink-0 text-brand" />
                <span>
                  <RichText text={text} />
                </span>
              </li>
            );
          })}
        </ul>
        <Link href="/refund-policy" className="mt-[12px] inline-flex items-center gap-[4px] text-[14px] font-bold text-brand hover:underline">
          Read the full Refund Policy <ChevronRight aria-hidden="true" className="size-[15px]" />
        </Link>
      </InfoCard>

      {/* v1.18 policy: placed orders can't be cancelled - the form returns with the switch. */}
      {CUSTOMER_CANCELLATION_ENABLED ? (
        <SignedInOnly fallback={<SignInCard href={loginHref(ROUTES.cancelOrder)} text="Log in to cancel one of your orders." />}>
          <InfoCard title="Cancel your order" icon={XCircle}>
            <OrderCancelForm orderNumber={orderNumber} />
          </InfoCard>
        </SignedInOnly>
      ) : (
        <section className="flex flex-col gap-[14px] rounded-[20px] bg-[linear-gradient(135deg,#0142aa,#3b82f6)] p-[18px] text-white shadow-[0_12px_28px_rgba(1,66,170,0.25)] lg:flex-row lg:items-center lg:rounded-[24px] lg:p-[24px]">
          <span className="flex size-[48px] shrink-0 items-center justify-center rounded-[16px] bg-white/15">
            <Undo2 aria-hidden="true" className="size-[24px]" />
          </span>
          <div className="flex-1">
            <p className="text-[17px] font-bold">Don&rsquo;t need it any more?</p>
            <p className="mt-[2px] text-[14px] text-white/85">
              Open the order in My Orders after delivery and choose Return - the refund goes to your YouMart Wallet.
            </p>
          </div>
          <Link href={ROUTES.orders} className="flex items-center justify-center gap-[8px] rounded-[14px] bg-white px-[20px] py-[12px] text-[15px] font-bold text-brand hover:bg-brand-popup-bg">
            <ShoppingBasket aria-hidden="true" className="size-[17px]" /> Go to My Orders
          </Link>
        </section>
      )}
    </InfoShell>
  );
}
