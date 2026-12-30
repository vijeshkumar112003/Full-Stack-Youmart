'use client';

// The signed-in customer's saved addresses (address-service, GET /api/addresses: default first,
// then newest). Scoped to the session's user: switching accounts never shows the previous list.
//
// ONE shared copy for the whole site: the header's "Deliver to" bar, the cart, checkout and the
// address book all read the same list, so adding / editing / deleting an address anywhere updates
// every one of them at once (before, each kept its own copy and the header showed the old address
// until the page was reloaded).
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { defaultCheckoutAddress, type Address } from '@youmart/shared-client';
import { api } from './api';
import { useSession } from './session';

interface AddressState {
  userId: string | null;
  items: Address[] | null;
  failed: boolean;
}

export interface AddressList {
  /** null while loading, when signed out, or after a failed load. */
  addresses: Address[] | null;
  failed: boolean;
  /** Re-reads the list from the server (after a change, or to retry a failed load). */
  reload: () => Promise<void>;
}

let state: AddressState = { userId: null, items: null, failed: false };
const listeners = new Set<() => void>();
// Only the newest request may land (a slow list for a previous account is ignored).
let latest = 0;
let lastLoad: { userId: string; at: number } | null = null;

function emit(next: AddressState) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function fetchList(userId: string): Promise<void> {
  const request = ++latest;
  lastLoad = { userId, at: Date.now() };
  try {
    const { items } = await api.addresses.list();
    if (request === latest) emit({ userId, items, failed: false });
  } catch {
    if (request === latest) emit({ userId, items: null, failed: true });
  }
}

/** Several screens mount together (header + page): one request serves them all. */
const DEDUPE_MS = 3000;

export function useAddresses(): AddressList {
  const session = useSession();
  const userId = session.status === 'authenticated' ? session.user.id : null;
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );

  const reload = useCallback(async () => {
    if (userId) await fetchList(userId);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const recent = lastLoad && lastLoad.userId === userId && Date.now() - lastLoad.at < DEDUPE_MS;
    if (!recent) void fetchList(userId);
  }, [userId]);

  const mine = current.userId === userId ? current : { items: null, failed: false };
  return { addresses: mine.items, failed: mine.failed, reload };
}

// ---------------------------------------------------------------------------------------------
// Which saved address the "Deliver to" bar shows (remembered in this browser, shared by the
// phone and desktop headers).

const CHOICE_KEY = 'ym.deliverTo';
let choice: string | null | undefined; // undefined = not read from storage yet
const choiceListeners = new Set<() => void>();

function readChoice(): string | null {
  if (choice === undefined) {
    try {
      choice = window.localStorage.getItem(CHOICE_KEY);
    } catch {
      choice = null;
    }
  }
  return choice;
}

function subscribeChoice(listener: () => void) {
  choiceListeners.add(listener);
  return () => choiceListeners.delete(listener);
}

/** Show this address in the "Deliver to" bar (null = fall back to the default address). */
export function setDeliveryChoice(id: string | null) {
  choice = id;
  try {
    if (id) window.localStorage.setItem(CHOICE_KEY, id);
    else window.localStorage.removeItem(CHOICE_KEY);
  } catch {
    // private mode etc. - still works for this page
  }
  choiceListeners.forEach((l) => l());
}

/** The address id picked for "Deliver to" (null before the browser has loaded, or none picked). */
export function useDeliveryChoice(): string | null {
  return useSyncExternalStore(subscribeChoice, readChoice, () => null);
}

/** The address orders go to unless another is picked: the "Deliver to" choice, else the default. */
export function deliveryAddress(
  addresses: readonly Address[] | null,
  choiceId: string | null,
): Address | null {
  return addresses?.find((a) => a.id === choiceId) ?? defaultCheckoutAddress(addresses ?? []);
}

/** An address was deleted: if it was the one shown in "Deliver to", fall back to the default. */
export function forgetDeliveryChoice(id: string) {
  if (readChoice() === id) setDeliveryChoice(null);
}
