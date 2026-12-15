import { Platform } from 'react-native';
import { requireOptionalNativeModule, type EventSubscription } from 'expo';

// JS side of modules/whatsapp-otp (Android). Missing in Expo Go and older app builds - then every
// call is a no-op and the OTP screen keeps its copy / paste filling.

type Native = {
  startHandshake(): boolean;
  takePendingCode(): string | null;
  signatureHashes(): string[];
  addListener(event: 'onCode', cb: (e: { code: string }) => void): EventSubscription;
};

const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<Native>('WhatsappOtp') : null;

/** True when this build can receive WhatsApp codes automatically. */
export const whatsappOtpAvailable = native != null;

/** Call right before asking the server to send a WhatsApp code. */
export function startWhatsappHandshake(): void {
  try {
    native?.startHandshake();
  } catch {
    // ignore - the shopper can still copy / paste the code
  }
}

/** Listens for a code WhatsApp hands to the app; also delivers one that arrived just before. */
export function onWhatsappCode(cb: (code: string) => void): () => void {
  if (!native) return () => undefined;
  const early = native.takePendingCode();
  if (early) setTimeout(() => cb(early), 0);
  const sub = native.addListener('onCode', (e) => {
    native.takePendingCode();
    cb(e.code);
  });
  return () => sub.remove();
}

/** This build's app signature hash(es) for the WhatsApp zero-tap template. */
export function whatsappSignatureHashes(): string[] {
  try {
    return native?.signatureHashes() ?? [];
  } catch {
    return [];
  }
}
