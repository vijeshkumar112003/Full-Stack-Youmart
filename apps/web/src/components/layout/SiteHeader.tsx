'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Bookmark, Headset, MessagesSquare, Package, QrCode, User } from 'lucide-react';
import { ROUTES, authUserLabel } from '@youmart/shared-client';
import { useSession } from '@/lib/session';
import { useAvatar } from '@/lib/avatar';
import { useCartCount } from '@/lib/cart';
import { useWishlistCount } from '@/lib/wishlist';
import { useUnreadCount } from '@/lib/inbox';
import { cartLinkLabel } from '@/components/cart/cartLinkLabel';
import { Logo } from './Logo';
import { MeAvatar } from './MeAvatar';
import { SearchBar } from './SearchBar';
import { DeliveryBar } from './DeliveryBar';
import { LocaleButton } from './LocalePicker';
import { hidesShopHeader } from '@/lib/phone-screens';
import { TrolleyCount } from '@/components/ui/Trolley';

function TwoLineLabel({ lines, className }: { lines: [string, string?]; className: string }) {
  return (
    <span className={className}>
      {lines[0]}
      {lines[1] ? (
        <>
          <br />
          {lines[1]}
        </>
      ) : null}
    </span>
  );
}

/** The app header's quick tile: icon over a 1-2 line 9.5px label, all in brand blue. */
function AppTile({
  href,
  label,
  icon,
  ariaLabel,
}: {
  href: string;
  label: [string, string?];
  icon: React.ReactNode;
  ariaLabel?: string;
}) {
  return (
    <Link href={href} aria-label={ariaLabel} className="flex w-[46px] flex-col items-center gap-[2px] text-brand">
      {icon}
      <TwoLineLabel lines={label} className="text-center font-ui text-[9.5px] font-semibold leading-[11px]" />
    </Link>
  );
}


/** Desktop version of the app's quick tile: brand-blue icon over an 11.5px label, soft hover. */
function DeskTile({
  href,
  label,
  icon,
  ariaLabel,
  badge = 0,
  className = 'flex',
}: {
  href: string;
  label: [string, string?];
  icon: React.ReactNode;
  ariaLabel?: string;
  badge?: number;
  /** Display classes - narrower screens hide the less-used tiles (e.g. "hidden min-[1280px]:flex"). */
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={`${className} min-w-[56px] max-w-[84px] shrink-0 flex-col items-center gap-[3px] rounded-[12px] px-[4px] py-[6px] text-brand transition-colors hover:bg-brand-popup-bg min-[1280px]:min-w-[62px]`}
    >
      <span className="relative">
        {icon}
        {badge > 0 ? (
          <span aria-hidden="true" className="absolute -right-[10px] -top-[6px] flex h-[17px] min-w-[17px] items-center justify-center rounded-[8px] border-[1.5px] border-white bg-[#e11d48] px-[4px] font-ui text-[9.5px] font-bold leading-none text-white">
            {badge > 99 ? '99+' : badge}
          </span>
        ) : null}
      </span>
      <TwoLineLabel lines={label} className="max-w-full truncate text-center font-ui text-[11.5px] font-semibold leading-[13px]" />
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname() ?? '/';
  const fullScreen = hidesShopHeader(pathname);
  const session = useSession();
  const cartCount = useCartCount();
  const wishlistCount = useWishlistCount();
  const unread = useUnreadCount();
  const avatar = useAvatar(session.status === 'authenticated' ? session.user?.id : null);

  return (
    <header className="bg-white">
      {/* Phone + tablet (< 1025px): the app's header - logo, QR Login / Track Order / Alerts /
          Customer Care tiles, "Deliver to" and the search bar (camera + voice). */}
      <div className={`flex-col px-[16px] pb-[12px] pt-[8px] lg:hidden ${fullScreen ? 'hidden' : 'flex'}`}>
        <div className="flex items-center justify-between">
          <Logo variant="mobile" className="w-[132px]" priority />
          <nav aria-label="Quick links" className="ml-auto flex items-start gap-[6px]">
            <AppTile href="/scan" label={['QR', 'Login']} icon={<QrCode aria-hidden="true" className="size-[22px]" strokeWidth={1.8} />} />
            <AppTile href={ROUTES.trackOrder} label={['Track', 'Order']} icon={<Package aria-hidden="true" className="size-[22px]" strokeWidth={1.8} />} />
            <AppTile
              href={ROUTES.notifications}
              label={['Alerts']}
              ariaLabel={unread > 0 ? `Alerts, ${unread} unread` : 'Alerts'}
              icon={
                <span className="relative">
                  <Bell aria-hidden="true" className={`size-[22px] ${unread > 0 ? 'fill-brand' : ''}`} strokeWidth={1.8} />
                  {unread > 0 ? (
                    <span aria-hidden="true" className="absolute -right-[9px] -top-[5px] flex h-[17px] min-w-[17px] items-center justify-center rounded-[8px] border-[1.5px] border-white bg-[#e11d48] px-[4px] font-ui text-[9.5px] font-bold leading-none text-white">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  ) : null}
                </span>
              }
            />
            <AppTile href={ROUTES.customerCare} label={['Customer', 'Care']} icon={<Headset aria-hidden="true" className="size-[22px]" strokeWidth={1.8} />} />
          </nav>
        </div>
        {/* "Deliver to" + the language & country picker (flag) on one line. */}
        <div className="mt-[8px] flex items-center gap-[8px]">
          <DeliveryBar className="!mt-0 min-w-0" />
          <LocaleButton variant="pill" className="ml-auto" />
        </div>
        <SearchBar id="search-mobile" size="app" className="mt-[12px]" />
      </div>

      {/* Desktop (>= 1025px): the app's header laid out wide - logo, "Deliver to", the app search
          (camera + voice), the app's top tiles, then the app's bottom-bar destinations (desktop has
          no bottom bar). Same icons, same brand blue. */}
      <div className="hidden border-b border-[#e6ecf5] shadow-[0_2px_10px_rgba(1,66,170,0.06)] lg:block">
        {/* One row that always fits: as the screen narrows (small laptops, 125-150% display
            scaling) the less-used items step out - QR Login, the language button, the delivery
            bar, then Track Order / Customer Care - so Alerts, Favourites, Ask, My Cart and You
            are never pushed off the edge. */}
        <div className="mx-auto flex h-[84px] max-w-[1440px] items-center gap-[12px] px-[20px] min-[1280px]:gap-[18px] min-[1280px]:px-[32px]">
          <Logo className="w-[118px] shrink-0 min-[1280px]:w-[150px]" priority />
          <div className="hidden min-w-0 max-w-[230px] shrink self-center min-[1280px]:block">
            <DeliveryBar className="!mt-0" />
          </div>
          <LocaleButton variant="pill" className="hidden self-center min-[1360px]:flex" />
          <SearchBar id="search-desktop" size="app" className="min-w-[180px] max-w-[620px] flex-1" />
          <nav aria-label="Quick links" className="ml-auto flex shrink-0 items-center">
            <DeskTile className="hidden min-[1440px]:flex" href="/qr-login" label={['QR', 'Login']} icon={<QrCode aria-hidden="true" className="size-[24px]" strokeWidth={1.8} />} />
            <DeskTile className="hidden min-[1280px]:flex" href={ROUTES.trackOrder} label={['Track', 'Order']} icon={<Package aria-hidden="true" className="size-[24px]" strokeWidth={1.8} />} />
            <DeskTile
              href={ROUTES.notifications}
              label={['Alerts']}
              ariaLabel={unread > 0 ? `Alerts, ${unread} unread` : 'Alerts'}
              icon={<Bell aria-hidden="true" className={`size-[24px] ${unread > 0 ? 'fill-brand' : ''}`} strokeWidth={1.8} />}
              badge={unread}
            />
            <DeskTile className="hidden min-[1280px]:flex" href={ROUTES.customerCare} label={['Customer', 'Care']} icon={<Headset aria-hidden="true" className="size-[24px]" strokeWidth={1.8} />} />
            <span aria-hidden="true" className="mx-[6px] hidden h-[40px] w-px bg-[#e6ecf5] min-[1280px]:block min-[1280px]:mx-[10px]" />
            <DeskTile
              href={ROUTES.wishlist}
              label={['Favourites']}
              ariaLabel={`Favourites, ${wishlistCount} ${wishlistCount === 1 ? 'item' : 'items'}`}
              icon={<Bookmark aria-hidden="true" className="size-[24px]" strokeWidth={1.8} />}
              badge={wishlistCount}
            />
            <DeskTile href="/ask" label={['Ask']} ariaLabel="Ask - Yumo and YouFind Bot" icon={<MessagesSquare aria-hidden="true" className="size-[24px]" strokeWidth={1.8} />} />
            <DeskTile
              href={ROUTES.cart}
              label={['My Cart']}
              ariaLabel={cartLinkLabel(cartCount)}
              icon={
                <span className="flex h-[24px] items-end pb-[2px]">
                  <TrolleyCount count={cartCount} />
                </span>
              }
            />
            <DeskTile
              href={ROUTES.account}
              label={['You']}
              ariaLabel={session.status === 'authenticated' ? 'Me - your account (signed in)' : 'Me - sign in or create an account'}
              icon={
                session.status === 'authenticated' && session.user ? (
                  <MeAvatar avatar={avatar} name={session.user.name?.trim() || authUserLabel(session.user)} size={26} />
                ) : (
                  <User aria-hidden="true" className="size-[24px]" strokeWidth={1.8} />
                )
              }
            />
          </nav>
        </div>
      </div>
    </header>
  );
}
