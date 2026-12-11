import type { Metadata } from 'next';
import { MyAccountView } from '@/components/account/MyAccountView';

export const metadata: Metadata = { title: 'You - You Mart' };

export default function MyAccountPage({
  searchParams,
}: {
  searchParams: { returnTo?: string | string[] };
}) {
  const returnTo = typeof searchParams.returnTo === 'string' ? searchParams.returnTo : undefined;
  return <MyAccountView returnTo={returnTo} />;
}
