'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import type { CartProduct } from '@youmart/shared-client';
import { buyNowLine, useAddToCart, useCart } from '@/lib/cart';
import { RemindButton } from './RemindButton';
import { FreeDeliveryProgress } from '@/components/cart/FreeDeliveryProgress';
import { TrolleyIcon } from '@/components/ui/Trolley';
import { useTyping } from '@/components/layout/MobileBottomNav';

interface PurchasePanelProps {
  /** The SKU the buttons buy (the product's cheapest); null = the product has none to sell. */
  product: CartProduct | null;
  title: string;
}

const MAX_QTY = 999;

// Live: joined -/qty/+ stepper (30/45/30 x 35) then full-width pill ADD TO CART / BUY NOW.
// Once the product is in the cart, ADD TO CART becomes a brand-blue "Go to Cart" (as in the app).
// Buy Now (signed in) checks out just this product - the rest of the cart stays; a guest adds it
// and goes to checkout, where they sign in.
/** Add / Buy Now for one SKU: shared by the phone panel and the desktop buy box. */
export function usePurchase(product: CartProduct | null) {
  const router = useRouter();
  const addToCart = useAddToCart();
  const { cart, mode } = useCart();
  const inCart = product ? cart?.items.find((line) => line.skuId === product.skuId) : undefined;
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<'add' | 'buy' | null>(null);
  const clamp = (value: number) => Math.min(MAX_QTY, Math.max(1, Math.round(value) || 1));

  const run = async (kind: 'add' | 'buy') => {
    if (!product || busy) return;
    setBusy(kind);
    try {
      if (kind === 'buy' && mode === 'account') {
        const id = await buyNowLine(product);
        if (id) router.push(`/checkout?buy=${id}`);
        return;
      }
      const ok = await addToCart(product, qty);
      if (ok && kind === 'buy') router.push('/checkout');
    } finally {
      setBusy(null);
    }
  };
  return { cart, inCart, qty, setQty, clamp, busy, run, MAX_QTY };
}

export function PurchasePanel({ product }: PurchasePanelProps) {
  const { cart, inCart, busy, run } = usePurchase(product);
  // The keyboard is up (the tabs hide then): hide this bar too rather than leave it floating.
  const typing = useTyping();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void run('add');
  };

  return (
    <form onSubmit={onSubmit}>
      {/* Phones: the app's sticky bar - Add to Cart (or Go to Cart) | Buy Now - just above the
          bottom tabs (57px tall + the phone's safe area). */}
      <div className={`fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-40 ${typing ? 'hidden' : 'flex'} gap-[10px] border-t border-[#e6ecf5] bg-white px-[12px] py-[8px] shadow-[0_-6px_18px_rgba(15,23,42,0.08)] lg:hidden`}>
        {inCart ? (
          <Link
            href="/cart"
            className="flex h-[48px] flex-1 items-center justify-center gap-[6px] rounded-[12px] bg-brand font-ui text-[15px] font-bold text-white"
          >
            <CheckCircle2 aria-hidden="true" className="size-[18px]" /> Go to Cart
          </Link>
        ) : (
          <button
            type="button"
            disabled={!product || busy !== null}
            onClick={() => void run('add')}
            className="flex h-[48px] flex-1 items-center justify-center gap-[6px] rounded-[12px] bg-brand font-ui text-[15px] font-bold text-white disabled:opacity-60"
          >
            <TrolleyIcon aria-hidden="true" className="size-[18px]" />{' '}
            {busy === 'add' ? 'Adding…' : 'Add to Cart'}
          </button>
        )}
        <button
          type="button"
          disabled={!product || busy !== null}
          onClick={() => void run('buy')}
          className="flex h-[48px] flex-1 items-center justify-center gap-[6px] rounded-[12px] bg-[#ffd60a] font-ui text-[15px] font-bold text-[#1f1300] disabled:opacity-60"
        >
          <ShoppingBag aria-hidden="true" className="size-[18px]" /> Buy Now
        </button>
      </div>
      {product ? (
        <div className="mb-[10px]">
          <RemindButton product={product} />
        </div>
      ) : null}
      {cart && cart.items.length > 0 ? (
        <div className="mb-[10px] rounded-[12px] border border-catalog-rule bg-white px-[12px] py-[10px]">
          <FreeDeliveryProgress subtotal={cart.subtotal} />
        </div>
      ) : null}
      {!product && (
        <p className="mb-[10px] font-ui text-[14px] text-woo-error">
          This product is currently unavailable.
        </p>
      )}
    </form>
  );
}
