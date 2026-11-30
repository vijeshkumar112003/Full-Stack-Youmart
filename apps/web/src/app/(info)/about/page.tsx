import type { Metadata } from 'next';
import { ArrowRight, BadgeCheck, Eye, Headset, Home, Package, PartyPopper, ShieldCheck, Sparkles, Sprout, Tags, Target, Truck, Wallet } from 'lucide-react';
import Link from 'next/link';
import { ABOUT_PAGE } from '@youmart/shared-client';
import { RichText } from '@/components/info/RichText';

export const metadata: Metadata = { title: 'About - You Mart' };

const EYEBROW = 'font-ui text-[12.5px] font-semibold uppercase leading-[1.25] lg:text-[15px]';
const H2 = 'font-ui text-[21px] font-semibold uppercase leading-[1.3] text-heading lg:text-[34px]';
const BODY = 'font-ui text-[14px] leading-[1.5] lg:text-[16px] lg:leading-[1.6]';

// Live About template: split dark/white hero, image + intro, Mission & Vision band, "Talk to us"
// band. Stock photos are placeholders until YouMart supplies its own.
export default function AboutPage() {
  const { hero, intro, missionVision, cta } = ABOUT_PAGE;
  return (
    <>
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#061a45_0%,#0142aa_55%,#1e88e5_100%)]">
        <span aria-hidden="true" className="absolute -right-[120px] -top-[140px] size-[460px] rounded-full bg-white/[0.06]" />
        <div className="relative mx-auto flex max-w-[1240px] flex-col gap-[16px] px-[16px] py-[20px] lg:flex-row lg:items-center lg:gap-[48px] lg:px-[20px] lg:py-[96px]">
          <div className="lg:w-1/2">
            <p className={`${EYEBROW} text-[#ffd60a]`}>{hero.eyebrow}</p>
            <h1 className="mt-[6px] font-ui text-[28px] font-bold leading-[1.15] text-white lg:mt-[14px] lg:text-[56px]">
              {hero.title}
            </h1>
            <p className="mt-[8px] max-w-[480px] font-ui text-[14px] leading-[1.5] text-white/80 lg:mt-[16px] lg:text-[16px] lg:leading-[1.6]">
              Shop easy, live better - everything for your home, garden, family and celebrations, delivered to your door.
            </p>
          </div>
          <ul className="grid flex-1 grid-cols-4 gap-[6px] lg:grid-cols-2 lg:gap-[14px]">
            {[
              { Icon: Package, value: '5 lakh+', label: 'Products' },
              { Icon: Tags, value: '8,000+', label: 'Brands' },
              { Icon: Truck, value: 'Fast', label: 'Delivery across India' },
              { Icon: ShieldCheck, value: '100%', label: 'Secure payments' },
            ].map(({ Icon, value, label }) => (
              <li key={label} className="rounded-[12px] bg-white/[0.08] px-[6px] py-[8px] text-center text-white ring-1 lg:rounded-[18px] lg:p-[20px] lg:text-left ring-white/15 backdrop-blur-[2px]">
                <Icon aria-hidden="true" className="mx-auto size-[18px] text-[#ffd60a] lg:mx-0 lg:size-[26px]" />
                <p className="mt-[6px] font-ui text-[16px] font-bold leading-none lg:mt-[14px] lg:text-[30px]">{value}</p>
                <p className="mt-[3px] font-ui text-[10.5px] leading-[1.25] text-white/75 lg:mt-[6px] lg:text-[14px]">{label}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto flex max-w-[1240px] flex-col gap-[16px] px-[12px] py-[18px] lg:flex-row lg:px-[20px] lg:items-center lg:gap-[56px] lg:py-[96px]">
        <ul className="grid w-full shrink-0 grid-cols-2 gap-[8px] lg:w-[560px] lg:gap-[14px]">
          {[
            { Icon: Sprout, title: 'Home & garden', text: 'Seeds, plants, fertilisers and tools' },
            { Icon: Sparkles, title: 'Beauty & care', text: 'Cosmetics, skin and hair care' },
            { Icon: PartyPopper, title: 'Celebrations', text: 'Party, gifts and festival decor' },
            { Icon: Home, title: 'Everyday needs', text: 'Kitchen, cleaning and stationery' },
          ].map(({ Icon, title, text }) => (
            <li key={title} className="rounded-[14px] border border-catalog-rule bg-white p-[10px] shadow-rail-card lg:rounded-[24px] lg:p-[20px] lg:border-brand-popup-border">
              <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-[#eef3fc] text-brand lg:size-[46px] lg:rounded-[14px]">
                <Icon aria-hidden="true" className="size-[22px]" />
              </span>
              <p className="mt-[6px] font-ui text-[14px] font-semibold text-heading lg:mt-[12px] lg:text-[16px]">{title}</p>
              <p className="mt-[2px] font-ui text-[12px] leading-[1.35] text-ink-muted lg:text-[13.5px]">{text}</p>
            </li>
          ))}
        </ul>
        <div>
          <p className={`${EYEBROW} text-heading`}>{intro.eyebrow}</p>
          <h2 className={`${H2} mt-[4px] lg:mt-[10px] lg:normal-case lg:font-bold`}>{intro.title}</h2>
          <h3 className="mt-[12px] font-ui text-[14.5px] font-semibold uppercase lg:mt-[30px] leading-[1.2] text-heading lg:text-[17px]">
            {intro.subtitle}
          </h3>
          {intro.paragraphs.map((text) => (
            <p key={text.slice(0, 24)} className={`${BODY} mt-[8px] text-ink-body lg:mt-[10px]`}>
              <RichText text={text} />
            </p>
          ))}
        </div>
      </section>

      {/* Mission & vision as cards. */}
      <section className="bg-[#f3f7fe]">
        <div className="mx-auto max-w-[1240px] px-[12px] py-[18px] lg:px-[20px] lg:py-[80px]">
          <p className={`${EYEBROW} text-center text-brand`}>{missionVision.eyebrow}</p>
          <h2 className="mt-[4px] text-center font-ui text-[21px] font-bold leading-[1.25] text-heading lg:mt-[8px] lg:text-[36px]">{missionVision.title}</h2>
          <div className="mt-[12px] grid gap-[10px] lg:mt-[32px] lg:grid-cols-2 lg:gap-[20px]">
            {missionVision.items.map((item, i) => {
              const Icon = i === 0 ? Target : Eye;
              return (
                <div key={item.title} className="relative overflow-hidden rounded-[18px] border border-brand-popup-border bg-white p-[14px] shadow-rail-card lg:rounded-[28px] lg:p-[36px]">
                  <span aria-hidden="true" className="absolute -right-[40px] -top-[40px] size-[140px] rounded-full bg-brand/[0.05]" />
                  <span className="relative flex size-[38px] items-center justify-center rounded-[12px] bg-[linear-gradient(140deg,#0142aa,#3b82f6)] text-white shadow-[0_10px_20px_rgba(1,66,170,0.28)]">
                    <Icon aria-hidden="true" className="size-[26px]" />
                  </span>
                  <h3 className="relative mt-[8px] font-ui text-[18px] font-bold text-heading lg:mt-[18px] lg:text-[24px]">{item.title}</h3>
                  <p className={`${BODY} relative mt-[8px] text-ink-body`}>
                    <RichText text={item.text} />
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why shop with YouMart. */}
      <section className="mx-auto max-w-[1240px] px-[12px] py-[18px] lg:px-[20px] lg:py-[80px]">
        <p className={`${EYEBROW} text-center text-brand`}>Why YouMart</p>
        <h2 className="mt-[4px] text-center font-ui text-[21px] font-bold leading-[1.25] text-heading lg:mt-[8px] lg:text-[36px]">Shopping made simple</h2>
        <ul className="mt-[12px] grid grid-cols-2 gap-[8px] lg:mt-[32px] lg:grid-cols-4 lg:gap-[16px]">
          {[
            { Icon: BadgeCheck, title: 'Genuine products', text: 'Quality-checked items from trusted brands.' },
            { Icon: Wallet, title: 'Instant refunds', text: 'Refunds land in your YouMart Wallet right away.' },
            { Icon: ShieldCheck, title: 'Secure payments', text: 'UPI, cards and net banking through Razorpay.' },
            { Icon: Headset, title: 'Real help', text: 'AI answers 24×7, and our team on WhatsApp.' },
          ].map(({ Icon, title, text }) => (
            <li key={title} className="rounded-[14px] border border-brand-popup-border bg-white p-[10px] shadow-rail-card transition-shadow lg:rounded-[24px] lg:p-[22px] hover:shadow-product-card">
              <span className="flex size-[34px] items-center justify-center rounded-[10px] bg-brand-popup-bg text-brand lg:size-[48px] lg:rounded-[16px]">
                <Icon aria-hidden="true" className="size-[23px]" />
              </span>
              <p className="mt-[6px] font-ui text-[14px] font-bold text-heading lg:mt-[14px] lg:text-[17px]">{title}</p>
              <p className="mt-[2px] font-ui text-[12px] leading-[1.35] text-ink-muted lg:mt-[4px] lg:text-[14px] lg:leading-[1.55]">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Talk to us. */}
      <section className="mx-auto max-w-[1240px] px-[12px] pb-[18px] lg:px-[20px] lg:pb-[80px]">
        <div className="relative flex flex-col items-center overflow-hidden rounded-[18px] bg-[linear-gradient(120deg,#061a45_0%,#0142aa_60%,#1e88e5_100%)] px-[16px] py-[18px] text-center lg:rounded-[28px] lg:px-[24px] lg:py-[56px]">
          <span aria-hidden="true" className="absolute -right-[60px] -top-[80px] size-[260px] rounded-full bg-white/[0.07]" />
          <span aria-hidden="true" className="absolute -bottom-[90px] -left-[40px] size-[220px] rounded-full bg-white/[0.05]" />
          <h2 className="relative font-ui text-[20px] font-bold leading-[1.3] text-white lg:text-[34px]">{cta.title}</h2>
          <p className="relative mt-[6px] max-w-[640px] font-ui text-[14px] leading-[1.5] lg:mt-[10px] text-white/80 lg:text-[18px]">{cta.text}</p>
          <div className="relative mt-[12px] flex flex-wrap justify-center gap-[8px] lg:mt-[24px] lg:gap-[10px]">
            <Link
              href={cta.href}
              className="inline-flex h-[42px] items-center gap-[8px] rounded-[12px] lg:h-[50px] lg:rounded-[16px] bg-[#ffd60a] px-[18px] font-ui text-[14px] font-bold lg:px-[26px] lg:text-[15px] text-[#1f1300] transition-[filter] hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {cta.button} <ArrowRight aria-hidden="true" className="size-[17px]" />
            </Link>
            <Link
              href="/"
              className="inline-flex h-[42px] items-center gap-[8px] rounded-[12px] lg:h-[50px] lg:rounded-[16px] bg-white/10 px-[18px] font-ui text-[14px] font-bold lg:px-[26px] lg:text-[15px] text-white ring-1 ring-white/30 hover:bg-white/20"
            >
              Start shopping
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
