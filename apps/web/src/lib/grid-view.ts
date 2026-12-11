'use client';

// How many products per row the shopper likes: 'two' (2×2 - bigger cards) or 'three' (3×3 - more
// at a glance). Kept in this browser; every product grid and Account -> View settings share it.
import { useSyncExternalStore } from 'react';

export type GridView = 'two' | 'three';
const KEY = 'ym.gridView.v1';
const listeners = new Set<() => void>();

function read(): GridView {
  try {
    return window.localStorage.getItem(KEY) === 'three' ? 'three' : 'two';
  } catch {
    return 'two';
  }
}

export function setGridView(view: GridView): void {
  try {
    window.localStorage.setItem(KEY, view);
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

export function useGridView(): GridView {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => 'two',
  );
}

/** Extra columns for 3×3: 3 per row on phones, 4 on tablets, one more than usual on desktop. */
export const THREE_COLUMNS = '!grid-cols-3 !gap-[6px] md:!grid-cols-4 lg:!grid-cols-5 lg:!gap-[12px]';
