'use client';

import { Grid2X2, Grid3X3 } from 'lucide-react';
import { setGridView, useGridView, type GridView } from '@/lib/grid-view';

const OPTIONS: { view: GridView; label: string; Icon: typeof Grid2X2 }[] = [
  { view: 'two', label: '2×2', Icon: Grid2X2 },
  { view: 'three', label: '3×3', Icon: Grid3X3 },
];

/** The 2×2 / 3×3 switch shown above product grids (and in Account -> View settings). */
export function GridToggle({ withLabels = false, className = '' }: { withLabels?: boolean; className?: string }) {
  const view = useGridView();
  return (
    <div role="radiogroup" aria-label="Products per row" className={`inline-flex gap-[3px] rounded-[10px] border border-brand-popup-border bg-white p-[3px] ${className}`}>
      {OPTIONS.map(({ view: v, label, Icon }) => {
        const on = view === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${label} grid`}
            onClick={() => setGridView(v)}
            className={`flex h-[30px] items-center gap-[5px] rounded-[8px] px-[8px] font-ui text-[12.5px] font-bold transition-colors ${on ? 'bg-brand text-white' : 'text-ink-muted hover:text-brand'}`}
          >
            <Icon aria-hidden="true" className="size-[16px]" />
            {withLabels ? label : null}
          </button>
        );
      })}
    </div>
  );
}

/** The Account -> "View settings" row: which grid product pages use. */
export function GridViewSetting() {
  return (
    <div className="flex items-center gap-[12px]">
      <span className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-[#e8f1ff]">
        <Grid2X2 aria-hidden="true" className="size-[19px] text-brand" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-ui text-[15px] font-semibold text-heading">Product grid</span>
        <span className="block text-[12.5px] text-ink-muted">Products per row on product pages</span>
      </span>
      <GridToggle withLabels />
    </div>
  );
}
