import { useSyncExternalStore } from 'react';
import type { PeekTarget } from '@/components/ProductGallery';

// The product photo being held on a product card (any grid or rail), shown full screen by the one
// <GlobalImagePeek /> over the whole app - the same peek as holding a photo on the product page.
let current: PeekTarget | null = null;
const listeners = new Set<() => void>();

export function setCardPeek(target: PeekTarget | null): void {
  if (target === current) return;
  current = target;
  listeners.forEach((l) => l());
}

export function useCardPeek(): PeekTarget | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
