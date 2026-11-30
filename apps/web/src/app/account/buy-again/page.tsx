import type { Metadata } from 'next';
import { AccountShell } from '@/components/account/AccountShell';
import { BuyAgainView } from '@/components/account/BuyAgainView';
import { RequireAuth } from '@/components/account/RequireAuth';

export const metadata: Metadata = { title: 'Buy it again - You Mart' };

export default function BuyAgainPage() {
  return (
    <RequireAuth>
      <AccountShell active="buyagain">
        <BuyAgainView />
      </AccountShell>
    </RequireAuth>
  );
}
