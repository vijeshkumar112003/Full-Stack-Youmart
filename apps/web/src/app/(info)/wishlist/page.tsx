import type { Metadata } from 'next';
import { AppFavourites } from '@/components/wishlist/AppFavourites';

export const metadata: Metadata = { title: 'Wishlist - You Mart' };

// Favourites in the app's design on every screen size. Guests keep a wishlist on the device that merges into the account
// on login - the same pattern as the cart (lib/wishlist.ts).
export default function WishlistPage() {
  return (
    <>
    {/* Phones / tablets: the app's Favourites tab. */}
    <div className="lg:hidden">
      <AppFavourites />
    </div>
    <div className="mx-auto hidden max-w-[1440px] px-[32px] pb-[56px] pt-[28px] lg:block">
      <AppFavourites size="desktop" />
    </div>
    </>
  );
}
