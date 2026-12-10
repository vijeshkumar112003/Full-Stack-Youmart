'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { api } from './api';

// The signed-in shopper's profile photo, shared by every screen that shows it (phone account page,
// desktop account dashboard, Edit profile). Loaded once per account and kept in memory; saving or
// removing the photo on Edit profile updates all of them at once - before, only the screens that
// fetched it themselves showed it, and the phone account page never did.

type State = { userId: string | null; avatar: string | null | undefined };

let state: State = { userId: null, avatar: undefined };
let loadedAt = 0;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Re-check the server at most this often (another device may have changed the photo). */
const FRESH_MS = 60_000;

function emit(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function load(userId: string) {
  if (inflight) return;
  inflight = api.auth
    .getAvatar()
    .then((r) => {
      if (state.userId === userId) emit({ userId, avatar: r.avatar });
    })
    .catch(() => {
      if (state.userId === userId && state.avatar === undefined) emit({ userId, avatar: null });
    })
    .finally(() => {
      loadedAt = Date.now();
      inflight = null;
    });
}

/**
 * The photo (image data URL) of the signed-in account: `undefined` while loading, `null` for none.
 * Pass the account's id (or null when signed out).
 */
export function useAvatar(userId: string | null | undefined): string | null | undefined {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );

  useEffect(() => {
    if (!userId) {
      if (state.userId !== null) emit({ userId: null, avatar: undefined });
      return;
    }
    if (state.userId !== userId) {
      // A different account signed in on this tab: forget the previous photo.
      loadedAt = 0;
      emit({ userId, avatar: undefined });
    }
    if (Date.now() - loadedAt > FRESH_MS) load(userId);
  }, [userId]);

  return userId && current.userId === userId ? current.avatar : userId ? undefined : null;
}

/** After Edit profile saves (or removes) the photo: every screen shows the new one right away. */
export function setSharedAvatar(userId: string, avatar: string | null) {
  loadedAt = Date.now();
  emit({ userId, avatar });
}
