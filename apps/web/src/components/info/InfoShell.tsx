import Link from 'next/link';
import { LogIn, type LucideIcon } from 'lucide-react';

// Small help pages (Cancel an order, Delivery updates): the app's title card on desktop (phones
// already show the app's back + title bar) and the content in rounded cards.

export function InfoShell({
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[760px] px-[12px] pb-[18px] pt-[10px] font-ui lg:pb-[64px] lg:pt-[32px]">
      <h1 className="sr-only lg:hidden">{title}</h1>
      <header className="relative mb-[18px] hidden items-center gap-[16px] overflow-hidden rounded-[24px] border border-brand-popup-border bg-[linear-gradient(115deg,#ffffff_45%,#eaf1ff_100%)] px-[24px] py-[20px] shadow-rail-card lg:flex">
        <span aria-hidden="true" className="absolute -right-[40px] -top-[60px] size-[180px] rounded-full bg-brand/[0.06]" />
        <span className="relative flex size-[56px] shrink-0 items-center justify-center rounded-[18px] bg-[linear-gradient(140deg,#0142aa,#3b82f6)] text-white shadow-[0_10px_20px_rgba(1,66,170,0.28)]">
          <Icon aria-hidden="true" className="size-[26px]" />
        </span>
        <div className="relative">
          <p className="text-[26px] font-bold leading-[1.2] text-heading" aria-hidden="true">
            {title}
          </p>
          <p className="mt-[2px] text-[14.5px] text-ink-muted">{subtitle}</p>
        </div>
      </header>
      <p className="mb-[10px] text-[13px] text-ink-muted lg:hidden">{subtitle}</p>
      <div className="flex flex-col gap-[10px] lg:gap-[14px]">{children}</div>
    </div>
  );
}

export function InfoCard({ title, icon: Icon, children }: { title?: string; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] border border-brand-popup-border bg-white p-[12px] shadow-rail-card lg:rounded-[24px] lg:p-[22px]">
      {title ? (
        <h2 className="mb-[9px] flex items-center gap-[9px] text-[15px] font-bold text-heading lg:mb-[12px] lg:gap-[10px] lg:text-[18px]">
          {Icon ? (
            <span className="flex size-[30px] items-center justify-center rounded-[10px] bg-brand-popup-bg text-brand lg:size-[34px] lg:rounded-[11px]">
              <Icon aria-hidden="true" className="size-[17px]" />
            </span>
          ) : null}
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

/** "Log in to …" card for signed-out visitors. */
export function SignInCard({ href, text }: { href: string; text: string }) {
  return (
    <section className="flex flex-col items-center rounded-[20px] border border-brand-popup-border bg-white px-[16px] py-[18px] text-center shadow-rail-card lg:rounded-[24px] lg:px-[20px] lg:py-[28px]">
      <span className="flex size-[56px] items-center justify-center rounded-full bg-brand-popup-bg text-brand">
        <LogIn aria-hidden="true" className="size-[24px]" />
      </span>
      <p className="mt-[10px] text-[16px] font-bold text-heading">Log in to continue</p>
      <p className="mt-[2px] max-w-[360px] text-[14px] text-ink-muted">{text}</p>
      <Link href={href} className="mt-[14px] rounded-[14px] bg-brand px-[26px] py-[12px] text-[15px] font-bold text-white shadow-[0_8px_16px_rgba(1,66,170,0.25)] hover:bg-[#013a96]">
        Log in
      </Link>
    </section>
  );
}
