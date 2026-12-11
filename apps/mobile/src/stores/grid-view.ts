import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// How many products per row the shopper likes on product pages: 2 (2×2, bigger cards) or 3 (3×3,
// more at a glance). Kept on this phone; every product grid and Me -> View settings share it.
export type GridColumns = 2 | 3;
const KEY = 'ym.gridColumns.v1';

let columns: GridColumns = 2;
const listeners = new Set<() => void>();

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw === '3') {
      columns = 3;
      listeners.forEach((l) => l());
    }
  })
  .catch(() => {});

export function setGridColumns(next: GridColumns): void {
  if (next === columns) return;
  columns = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, String(next)).catch(() => {});
}

export function useGridColumns(): GridColumns {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => columns,
  );
}
