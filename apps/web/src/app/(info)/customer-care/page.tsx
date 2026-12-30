import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CircleHelp,
  Clock,
  LifeBuoy,
  Sparkles,
  Headset,
  Mail,
  MapPin,
  MessagesSquare,
  Navigation,
  PhoneCall,
  Receipt,
  Undo2,
} from 'lucide-react';
import { BUSINESS, CUSTOMER_CARE_PAGE } from '@youmart/shared-client';
import { FaWhatsapp } from '@/components/ui/FaIcons';
import { RiderIcon } from '@/components/ui/DeliveryRider';
import { AssistantChat } from '@/components/info/AssistantChat';

export const metadata: Metadata = { title: 'Customer Care - You Mart' };

// v1.17 Customer Care: YouMart AI, then WhatsApp / call / email with the real number and address
// shown (the same number as our WhatsApp updates and the address our emails come from), quick
// self-help links and the store address.
const CONTACT = {
  whatsapp: {
    icon: <FaWhatsapp className="size-[24px] text-white" />,
    tint: 'bg-[#25D366]',
    text: 'text-[#128C4B]',
    detail: BUSINESS.whatsapp,
    action: 'Chat on WhatsApp',
    external: true,
  },
  call: {
    icon: <PhoneCall aria-hidden="true" className="size-[22px] text-white" />,
    tint: 'bg-brand',
    text: 'text-brand',
    detail: BUSINESS.phone,
    action: 'Call now',
    external: false,
  },
  email: {
    icon: <Mail aria-hidden="true" className="size-[22px] text-white" />,
    tint: 'bg-[#7c3aed]',
    text: 'text-[#7c3aed]',
    detail: BUSINESS.email,
    action: 'Write an email',
    external: false,
  },
} as const;

const QUICK = [
  { icon: Navigation, label: 'Track an order', href: '/track-order' },
  { icon: Receipt, label: 'My orders', href: '/account/orders' },
  { icon: Undo2, label: 'Returns & refunds', href: '/refund-policy' },
  { icon: RiderIcon, label: 'Delivery charges', href: '/shipping' },
  { icon: MessagesSquare, label: 'Contact form', href: '/contact' },
  { icon: LifeBuoy, label: 'Raise a request', href: '/account/help' },
  { icon: CircleHelp, label: 'FAQs', href: '/faq' },
] as const;

export default function CustomerCarePage() {
  return (
    <div className="mx-auto max-w-[1240px] px-[12px] pb-[20px] pt-[10px] lg:px-[20px] lg:pb-[70px] lg:pt-[20px]">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] bg-[linear-gradient(145deg,#0b1b3f_0%,#0142aa_60%,#3b6fe0_100%)] px-[16px] py-[16px] text-white lg:rounded-[28px] lg:px-[48px] lg:py-[44px]">
        <span
          aria-hidden="true"
          className="absolute -right-[60px] -top-[90px] size-[260px] rounded-full bg-white/[0.07]"
        />
        <div className="lg:flex lg:items-center lg:gap-[40px]">
        <div className="lg:flex-1">
        <span className="hidden size-[52px] items-center justify-center rounded-[16px] border border-white/30 bg-white/15 lg:flex">
          <Headset aria-hidden="true" className="size-[26px]" />
        </span>
        <h1 className="font-ui text-[21px] font-bold leading-[1.2] lg:mt-[16px] lg:text-[36px]">
          {CUSTOMER_CARE_PAGE.title}
        </h1>
        <p className="mt-[6px] max-w-[640px] font-ui text-[13px] leading-[1.5] text-white/80 lg:mt-[10px] lg:text-[16px] lg:leading-[1.6]">
          {CUSTOMER_CARE_PAGE.text}
        </p>
        <div className="mt-[10px] flex flex-wrap gap-[6px] font-ui text-[12px] font-semibold lg:mt-[16px] lg:gap-[8px] lg:text-[12.5px]">
          <span className="rounded-[8px] bg-white/15 px-[12px] py-[5px]">✨ AI help 24×7</span>
          <span className="rounded-[8px] bg-white/15 px-[12px] py-[5px]">
            Real people on WhatsApp, call &amp; email
          </span>
        </div>
        </div>
        <ul className="mt-[24px] hidden w-[340px] shrink-0 space-y-[10px] font-ui lg:block">
          {[
            { Icon: Sparkles, title: 'Instant answers', text: 'Yumo, our AI assistant - any time' },
            { Icon: Clock, title: 'Quick replies on WhatsApp', text: 'Our team picks up your chat' },
            { Icon: LifeBuoy, title: 'Help requests', text: 'Usually answered within 24 hours' },
          ].map(({ Icon, title, text }) => (
            <li key={title} className="flex items-center gap-[12px] rounded-[18px] bg-white/10 px-[14px] py-[12px] ring-1 ring-white/15">
              <span className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-white text-brand">
                <Icon aria-hidden="true" className="size-[19px]" />
              </span>
              <span>
                <span className="block text-[14.5px] font-bold">{title}</span>
                <span className="block text-[12.5px] text-white/75">{text}</span>
              </span>
            </li>
          ))}
        </ul>
        </div>
      </section>

      {/* v1.17 AI help - hides itself when the assistant is switched off. */}
      <AssistantChat />

      {/* Talk to our team */}
      <h2 className="mt-[16px] font-ui text-[12px] font-bold uppercase lg:mt-[40px] lg:text-[13px] tracking-[0.12em] text-[#8a95ab]">
        Talk to our team
      </h2>
      <ul className="mt-[8px] grid gap-[8px] md:grid-cols-3 lg:mt-[14px] lg:gap-[16px]">
        {CUSTOMER_CARE_PAGE.cards.map((card) => {
          const c = CONTACT[card.id];
          return (
            <li key={card.id}>
              <a
                href={card.href}
                target={c.external ? '_blank' : undefined}
                rel={c.external ? 'noopener noreferrer' : undefined}
                className="group flex h-full items-center gap-[12px] rounded-[16px] bg-white px-[12px] py-[10px] shadow-[0_8px_24px_rgba(11,27,63,0.08)] ring-1 ring-[#e6ecf6] transition hover:-translate-y-[2px] hover:shadow-[0_14px_32px_rgba(11,27,63,0.12)] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:flex-col lg:items-stretch lg:gap-0 lg:rounded-[22px] lg:p-[20px]"
              >
                <span
                  className={`flex size-[40px] shrink-0 items-center justify-center rounded-[12px] lg:size-[48px] lg:rounded-[15px] ${c.tint}`}
                >
                  {c.icon}
                </span>
                <span className="flex min-w-0 flex-1 flex-col lg:flex-none">
                  <span className="font-ui text-[15px] font-semibold text-heading lg:mt-[14px] lg:text-[18px]">
                    {card.title}
                  </span>
                  <span
                    className={`font-ui text-[13.5px] font-bold tracking-[0.01em] lg:mt-[4px] lg:text-[16px] ${c.text}`}
                  >
                    {c.detail}
                  </span>
                </span>
                <span className="mt-[8px] hidden flex-1 font-ui text-[14px] leading-[1.6] text-ink-body lg:block">
                  {card.text}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-[6px] font-ui text-[14px] font-bold lg:mt-[14px] ${c.text}`}
                >
                  <span className="hidden lg:inline">{c.action}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-[17px] transition group-hover:translate-x-[3px] lg:size-[15px]"
                  />
                </span>
              </a>
            </li>
          );
        })}
      </ul>

      {/* Quick help */}
      <h2 className="mt-[16px] font-ui text-[12px] font-bold uppercase lg:mt-[40px] lg:text-[13px] tracking-[0.12em] text-[#8a95ab]">
        Quick help
      </h2>
      <ul className="mt-[8px] grid grid-cols-3 gap-[8px] lg:mt-[14px] lg:grid-cols-7 lg:gap-[12px]">
        {QUICK.map(({ icon: Icon, label, href }) => (
          <li key={label}>
            <Link
              href={href}
              className="flex h-full flex-col items-center gap-[6px] rounded-[14px] bg-white px-[6px] py-[10px] text-center lg:gap-[10px] lg:rounded-[18px] lg:px-[10px] lg:py-[18px] ring-1 ring-[#e2e9f6] transition hover:ring-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span className="flex size-[34px] items-center justify-center rounded-[11px] bg-[#eaf1ff] lg:size-[42px] lg:rounded-[14px]">
                <Icon aria-hidden="true" className="size-[20px] text-brand" />
              </span>
              <span className="font-ui text-[12px] font-semibold leading-[1.25] text-heading lg:text-[13.5px]">{label}</span>
            </Link>
          </li>
        ))}
      </ul>

      {/* Visit us */}
      <h2 className="mt-[16px] font-ui text-[12px] font-bold uppercase lg:mt-[40px] lg:text-[13px] tracking-[0.12em] text-[#8a95ab]">
        Visit us
      </h2>
      <div className="mt-[8px] overflow-hidden rounded-[16px] bg-white lg:mt-[14px] ring-1 ring-[#e2e9f6] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:rounded-[28px]">
      <iframe
        title={`Map: ${BUSINESS.address}`}
        src={BUSINESS.mapEmbedSrc}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="hidden h-full min-h-[220px] w-full border-0 lg:order-2 lg:block"
      />
      <div className="flex flex-col gap-[10px] p-[12px] sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-start lg:justify-center lg:gap-[14px] lg:p-[32px]">
        <div className="flex items-center gap-[12px]">
          <span className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#ffe4e6]">
            <MapPin aria-hidden="true" className="size-[22px] text-[#e11d48]" />
          </span>
          <p className="font-ui text-[14.5px] font-medium leading-[1.5] text-heading">
            {BUSINESS.address}
          </p>
        </div>
        <a
          href={BUSINESS.mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-[6px] rounded-[12px] bg-[#eaf1ff] px-[16px] py-[10px] font-ui text-[14px] font-bold text-brand hover:bg-[#dfe9ff]"
        >
          Open in Maps
        </a>
      </div>
      </div>
    </div>
  );
}
