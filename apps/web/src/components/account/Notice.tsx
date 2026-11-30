import { CheckCircle2, Info, XCircle } from 'lucide-react';

interface NoticeProps {
  tone: 'info' | 'success' | 'error';
  children: React.ReactNode;
}

const TONES = {
  info: {
    box: 'bg-brand-popup-bg text-[#1e3a8a]',
    icon: <Info aria-hidden="true" className="size-[17px] text-brand" />,
  },
  success: {
    box: 'bg-[#e8f8ee] text-[#14532d]',
    icon: <CheckCircle2 aria-hidden="true" className="size-[17px] text-[#16a34a]" />,
  },
  error: {
    box: 'bg-[#fdf0f0] text-[#991b1b]',
    icon: <XCircle aria-hidden="true" className="size-[17px] text-woo-error" />,
  },
} as const;

/** A message box in the app's style: a soft tinted card with an icon (info / success / error). */
export function Notice({ tone, children }: NoticeProps) {
  const { box, icon } = TONES[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`mb-[16px] flex items-start gap-[10px] rounded-[16px] px-[14px] py-[12px] font-ui text-[14.5px] leading-[1.55] ${box}`}
    >
      <span className="mt-[2px] shrink-0">{icon}</span>
      <div className="min-w-0 flex-1 [&_a]:font-semibold [&_a]:underline">{children}</div>
    </div>
  );
}
