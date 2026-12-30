'use client';

import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { adminFetch, indiaDay, type ShippingSheetView } from '@/lib/admin';
import { Button, inputClass } from './ui';

// The same columns, in the same order, as the admins' Excel sheet.
const COLUMNS: Array<[string, (v: ShippingSheetView) => string]> = [
  ['date', (v) => new Date(v.auto.date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })],
  ['order number', (v) => v.auto.orderNumber],
  ['customer name', (v) => v.auto.customerName ?? ''],
  ['mobile number', (v) => v.auto.mobile ?? ''],
  ['products name', (v) => v.auto.products.map((p) => `${p.title}${p.quantity > 1 ? ` x ${p.quantity}` : ''}`).join(' | ')],
  ['selling price', (v) => v.auto.sellingPrice],
  ['amount recived date', (v) => v.sheet.amountReceivedDate ?? ''],
  ['bank name', (v) => v.sheet.bankName ?? ''],
  ['supplier name', (v) => v.sheet.supplierName ?? ''],
  ['phone number', (v) => v.sheet.supplierPhone ?? ''],
  ['supplier order', (v) => v.sheet.amazonOrder ?? ''],
  ['supplier delivery date', (v) => v.sheet.amazonDeliveryDate ?? ''],
  ['supplier price', (v) => v.sheet.amazonPrice ?? ''],
  ['pickup address', (v) => v.sheet.pickupAddress ?? ''],
  ['shipping service', (v) => v.sheet.shippingService ?? ''],
  ['shipping date', (v) => v.sheet.shippingDate ?? ''],
  ['delivery address', (v) => v.auto.deliveryAddress ?? ''],
  ['delivery date', (v) => v.auto.deliveryDate ?? ''],
  ['courier amount', (v) => v.sheet.courierAmount ?? ''],
  ['order value', (v) => v.auto.orderValue],
  ['total', (v) => v.sheet.total ?? ''],
  ['payment', (v) => (v.auto.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Paid online')],
  ['status', (v) => v.auto.status],
  ['notes', (v) => v.sheet.notes ?? ''],
];

const cell = (s: string) => {
  // Excel would run a cell starting with = + - @ as a formula: prefix those with '.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Saves these sheets as a CSV that Excel opens, with the Excel sheet's columns. */
export function downloadShippingCsv(items: ShippingSheetView[], fileName: string) {
  const lines = [
    COLUMNS.map(([h]) => cell(h)).join(','),
    ...items.map((v) => COLUMNS.map(([, get]) => cell(get(v))).join(',')),
  ];
  downloadCsv(lines, fileName);
}

/** Saves CSV lines as a file (with a BOM so Excel reads ₹ and Indian names correctly). */
export function downloadCsv(lines: string[], fileName: string) {
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export { cell as csvCell };

/** Downloads every order's shipping sheet for a date range as a CSV that Excel opens. */
export function ShippingSheetExport({ onError }: { onError: (e: unknown) => void }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(indiaDay(-30));
  const [to, setTo] = useState(indiaDay());
  const [busy, setBusy] = useState(false);

  const download = async () => {
    if (!from || !to || from > to) return onError(new Error('Pick a "from" date before the "to" date.'));
    setBusy(true);
    try {
      const { items } = await adminFetch<{ items: ShippingSheetView[] }>(
        `/orders/admin/shipping-sheet?from=${from}&to=${to}`,
      );
      downloadShippingCsv(items, `youmart-shipping-${from}-to-${to}.csv`);
      setOpen(false);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <Button icon={FileSpreadsheet} onClick={() => setOpen((v) => !v)}>
        Shipping sheet
      </Button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-[280px] rounded-[14px] border border-[#e4e9f2] bg-white p-[14px] shadow-[0_12px_32px_rgba(11,27,63,0.16)]">
          <p className="mb-[10px] text-[13px] font-semibold text-[#0b1b3f]">Download for Excel</p>
          <div className="grid grid-cols-2 gap-[8px]">
            <label className="flex flex-col gap-[3px]">
              <span className="text-[11.5px] font-semibold text-[#6b7891]">From</span>
              <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-[3px]">
              <span className="text-[11.5px] font-semibold text-[#6b7891]">To</span>
              <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={inputClass} />
            </label>
          </div>
          <Button variant="primary" busy={busy} onClick={() => void download()} className="mt-[10px] w-full justify-center">
            Download
          </Button>
        </div>
      )}
    </div>
  );
}
