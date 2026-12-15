'use client';

import { useEffect, useRef } from 'react';
import { OTP_LENGTH } from '@youmart/shared-client';

// OTP autofill on the website (same idea as the app's lib/otp-autofill.ts). The login code comes on
// WhatsApp (or email), which browsers can't read by themselves - only SMS (Android Chrome) and
// Mail/Messages (Safari) are offered above the keyboard, via autocomplete="one-time-code". So:
//  - the "Paste code" button fills it from the clipboard (after "Copy code" in WhatsApp / the email);
//  - once the shopper has allowed clipboard access, a code copied while away fills in on return;
//  - an SMS code is still picked up on Android Chrome (WebOTP) if one ever arrives.

const CODE_RX = new RegExp(`(?:^|\\D)(\\d{${OTP_LENGTH}})(?!\\d)`);

/** The OTP inside some text ("Your code is 482913" -> "482913"; "482 913" counts too), or null. */
export function otpIn(text: string | null | undefined): string | null {
  return CODE_RX.exec((text ?? '').replace(/(\d)[\s-](?=\d)/g, '$1'))?.[1] ?? null;
}

/** The code on the clipboard now (asks the browser's permission the first time), or null. */
export async function otpFromClipboard(): Promise<string | null> {
  try {
    return otpIn(await navigator.clipboard.readText());
  } catch {
    return null;
  }
}

async function clipboardAllowed(): Promise<boolean> {
  try {
    const status = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName });
    return status.state === 'granted';
  } catch {
    return false;
  }
}

/** While `active`, fills `onCode` from an SMS (WebOTP) or a code copied while the shopper was away. */
export function useOtpAutofill(onCode: (code: string) => void, active: boolean): void {
  const handler = useRef(onCode);
  handler.current = onCode;

  useEffect(() => {
    if (!active) return;
    let alive = true;
    let baseline: string | null | undefined;
    let used: string | null = null;

    // Android Chrome: an SMS ending "@youmart.in #123456" fills in by itself.
    const abort = new AbortController();
    if ('OTPCredential' in window) {
      navigator.credentials
        .get({ otp: { transport: ['sms'] }, signal: abort.signal } as CredentialRequestOptions)
        .then((cred) => {
          const code = otpIn((cred as { code?: string } | null)?.code);
          if (alive && code) handler.current(code);
        })
        .catch(() => undefined);
    }

    const check = async () => {
      if (document.visibilityState !== 'visible' || !(await clipboardAllowed())) return;
      const code = await otpFromClipboard();
      if (!alive) return;
      if (baseline === undefined) {
        baseline = code; // whatever was copied before the code was sent
        return;
      }
      if (code && code !== baseline && code !== used) {
        used = code;
        handler.current(code);
      }
    };
    void check();
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      alive = false;
      abort.abort();
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [active]);
}
