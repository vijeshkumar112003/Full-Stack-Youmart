import type { CountryCode } from '@youmart/shared-client';
import { IndiaFlag } from './IndiaFlag';
import { UkFlag } from './UkFlag';

// Drawn flags: Windows browsers don't draw flag emojis (they show "IN"), so the website uses SVGs.
export function CountryFlag({ code, className = '' }: { code: CountryCode; className?: string }) {
  switch (code) {
    case 'IN':
      return <IndiaFlag className={className} />;
    case 'GB':
      return <UkFlag className={className} />;
    case 'AE':
      return (
        <svg viewBox="0 0 30 20" aria-hidden="true" className={className}>
          <rect width="30" height="20" fill="#fff" />
          <rect width="30" height="6.67" fill="#00732f" />
          <rect y="13.33" width="30" height="6.67" fill="#000" />
          <rect width="8" height="20" fill="#ff0000" />
        </svg>
      );
    case 'US':
      return (
        <svg viewBox="0 0 30 20" aria-hidden="true" className={className}>
          <rect width="30" height="20" fill="#fff" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={(i * 20) / 13} width="30" height={20 / 13} fill="#b22234" />
          ))}
          <rect width="12" height={(7 * 20) / 13} fill="#3c3b6e" />
        </svg>
      );
    case 'SG':
      return (
        <svg viewBox="0 0 30 20" aria-hidden="true" className={className}>
          <rect width="30" height="20" fill="#fff" />
          <rect width="30" height="10" fill="#ef3340" />
          <circle cx="6.5" cy="5" r="3.2" fill="#fff" />
          <circle cx="7.7" cy="5" r="3.2" fill="#ef3340" />
        </svg>
      );
    default:
      return null;
  }
}
