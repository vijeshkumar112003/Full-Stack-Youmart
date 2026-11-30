import type { Metadata } from 'next';
import { Bell, Package } from 'lucide-react';
import { ROUTES, loginHref } from '@youmart/shared-client';
import { SignedInOnly } from '@/components/account/SignedInOnly';
import { InfoCard, InfoShell, SignInCard } from '@/components/info/InfoShell';
import { OrderNotifyForm } from '@/components/info/OrderNotifyForm';

export const metadata: Metadata = { title: 'Delivery updates - You Mart' };

// Per-order delivery updates (WhatsApp / SMS) for the signed-in customer's own orders.
export default function OrderNotifyPage({
  searchParams,
}: {
  searchParams: { order?: string | string[] };
}) {
  const orderNumber = typeof searchParams.order === 'string' ? searchParams.order : undefined;
  return (
    <InfoShell title="Delivery updates" icon={Bell} subtitle="Choose how we tell you about an order - packed, shipped and delivered.">
      <SignedInOnly fallback={<SignInCard href={loginHref(ROUTES.orderNotifications)} text="Log in to choose delivery updates for your orders." />}>
        <InfoCard title="Updates for an order" icon={Package}>
          <OrderNotifyForm orderNumber={orderNumber} />
        </InfoCard>
      </SignedInOnly>
    </InfoShell>
  );
}
