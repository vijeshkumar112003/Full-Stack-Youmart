'use client';

import { useState } from 'react';
import { ClipboardPaste } from 'lucide-react';
import { OTP_LENGTH } from '@youmart/shared-client';
import { otpFromClipboard, useOtpAutofill } from '@/lib/otp-autofill';

// "Paste code" under an OTP box: fills the code copied from WhatsApp / the email. Allowing the
// browser's clipboard prompt once also lets a code copied later fill in by itself.
export function PasteCodeButton({
  onCode,
  active = true,
  source = 'WhatsApp',
}: {
  onCode: (code: string) => void;
  active?: boolean;
  source?: string;
}) {
  const [note, setNote] = useState<string | null>(null);
  useOtpAutofill(onCode, active);

  return (
    <span className="mt-[8px] flex flex-wrap items-center gap-x-[10px] gap-y-[4px] font-ui">
      <button
        type="button"
        onClick={async () => {
          const code = await otpFromClipboard();
          if (code) {
            setNote(null);
            onCode(code);
          } else {
            setNote(`Copy the ${OTP_LENGTH}-digit code from ${source} first, then tap Paste.`);
          }
        }}
        className="inline-flex h-[32px] items-center gap-[6px] rounded-[10px] bg-brand-popup-bg px-[12px] text-[13.5px] font-semibold text-brand hover:bg-[#e3ecfb]"
      >
        <ClipboardPaste aria-hidden="true" className="size-[15px]" /> Paste code
      </button>
      <span className="text-[12.5px] text-ink-muted">
        {note ?? `Tap “Copy code” in ${source}, then come back.`}
      </span>
    </span>
  );
}
