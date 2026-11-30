import Link from 'next/link';
import { Headset, Home, Navigation, SearchX, ShoppingBag } from 'lucide-react';
import { NOT_FOUND_PAGE, ROUTES } from '@youmart/shared-client';
import { SearchBar } from '@/components/layout/SearchBar';

const LINKS = [
  { href: ROUTES.home, label: 'Home', Icon: Home },
  { href: ROUTES.shop, label: 'All products', Icon: ShoppingBag },
  { href: ROUTES.trackOrder, label: 'Track order', Icon: Navigation },
  { href: ROUTES.customerCare, label: 'Customer care', Icon: Headset },
] as const;

// 404 in the app's design: a rounded card with the icon, the message, search and quick links.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-[760px] px-[12px] py-[28px] font-ui lg:py-[64px]">
      <div className="relative overflow-hidden rounded-[24px] border border-brand-popup-border bg-white px-[20px] py-[36px] text-center shadow-rail-card lg:rounded-[28px] lg:px-[40px] lg:py-[48px]">
        <span aria-hidden="true" className="absolute -right-[50px] -top-[60px] size-[200px] rounded-full bg-brand/[0.05]" />
        <span className="relative mx-auto flex size-[84px] items-center justify-center rounded-full bg-brand-popup-bg text-brand shadow-[0_0_0_10px_#f5f8ff]">
          <SearchX aria-hidden="true" className="size-[38px]" />
        </span>
        <p aria-hidden="true" className="relative mt-[16px] text-[14px] font-bold uppercase tracking-[0.16em] text-brand">
          Error 404
        </p>
        <h1 className="relative mt-[6px] text-[24px] font-bold leading-[1.25] text-heading lg:text-[30px]">{NOT_FOUND_PAGE.title}</h1>
        <p className="relative mx-auto mt-[10px] max-w-[480px] text-[14.5px] leading-[1.6] text-ink-muted lg:text-[16px]">{NOT_FOUND_PAGE.text}</p>
        <SearchBar id="search-404" className="relative mx-auto mt-[22px] max-w-[480px] text-left" />
        <nav aria-label="Helpful links" className="relative mt-[22px]">
          <ul className="grid grid-cols-2 gap-[10px] sm:grid-cols-4">
            {LINKS.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex h-full flex-col items-center gap-[8px] rounded-[18px] bg-[#f8faff] px-[10px] py-[14px] text-[13.5px] font-bold text-heading ring-1 ring-brand-popup-border transition-colors hover:bg-brand-popup-bg hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="flex size-[40px] items-center justify-center rounded-[12px] bg-white text-brand shadow-rail-card">
                    <Icon aria-hidden="true" className="size-[19px]" />
                  </span>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
