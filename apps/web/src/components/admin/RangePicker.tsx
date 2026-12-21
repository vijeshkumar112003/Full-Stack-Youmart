'use client';

import { indiaDay } from '@/lib/admin';
import { inputClass } from './ui';

// A date range (India days, "YYYY-MM-DD") with quick picks, for the shipping sheet and P&L pages.

export interface DayRange {
  from: string;
  to: string;
}

export type RangePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'month'
  | 'lastMonth'
  | 'fy'
  | 'custom';

const PRESETS: Array<{ value: Exclude<RangePreset, 'custom'>; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'month', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'fy', label: 'This FY' },
];

export function presetRange(preset: Exclude<RangePreset, 'custom'>): DayRange {
  const today = indiaDay();
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const pad = (v: number) => String(v).padStart(2, '0');
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday':
      return { from: indiaDay(-1), to: indiaDay(-1) };
    case '7d':
      return { from: indiaDay(-6), to: today };
    case '30d':
      return { from: indiaDay(-29), to: today };
    case 'month':
      return { from: `${today.slice(0, 8)}01`, to: today };
    case 'lastMonth': {
      const ly = m === 1 ? y - 1 : y;
      const lm = m === 1 ? 12 : m - 1;
      const last = new Date(Date.UTC(ly, lm, 0)).getUTCDate();
      return { from: `${ly}-${pad(lm)}-01`, to: `${ly}-${pad(lm)}-${pad(last)}` };
    }
    case 'fy':
      // India's financial year runs 1 April - 31 March.
      return { from: `${m >= 4 ? y : y - 1}-04-01`, to: today };
  }
}

export function RangePicker({
  preset,
  range,
  onChange,
}: {
  preset: RangePreset;
  range: DayRange;
  onChange: (preset: RangePreset, range: DayRange) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-[6px]">
      <div className="flex flex-wrap gap-[4px] rounded-[12px] bg-[#eef1f7] p-[4px]">
        {PRESETS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => onChange(p.value, presetRange(p.value))}
            className={`h-[30px] rounded-[9px] px-[10px] text-[12.5px] font-semibold transition ${
              preset === p.value
                ? 'bg-white text-[#0b1b3f] shadow-[0_1px_3px_rgba(11,27,63,0.12)]'
                : 'text-[#5d6b85] hover:text-[#0b1b3f]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-[6px]">
        <input
          type="date"
          aria-label="From"
          value={range.from}
          max={range.to}
          onChange={(e) => e.target.value && onChange('custom', { ...range, from: e.target.value })}
          className={`${inputClass} !h-[36px] !w-[140px] !px-[8px] !text-[13px]`}
        />
        <span className="text-[12px] text-[#8a95ab]">to</span>
        <input
          type="date"
          aria-label="To"
          value={range.to}
          min={range.from}
          onChange={(e) => e.target.value && onChange('custom', { ...range, to: e.target.value })}
          className={`${inputClass} !h-[36px] !w-[140px] !px-[8px] !text-[13px]`}
        />
      </div>
    </div>
  );
}
