'use client';

import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Lock, Save } from 'lucide-react';
import { formatMoney, type Money } from '@youmart/shared-client';
import {
  adminFetch,
  fmtDateTime,
  fmtDay,
  type ShippingSheetFields,
  type ShippingSheetSuggestions,
  type ShippingSheetView,
} from '@/lib/admin';
import { Button, Card, ErrorNote, Loading, inputClass } from './ui';

type Draft = Record<keyof ShippingSheetFields, string>;
const KEYS: Array<keyof ShippingSheetFields> = [
  'amountReceivedDate',
  'bankName',
  'supplierName',
  'supplierPhone',
  'amazonOrder',
  'amazonDeliveryDate',
  'amazonPrice',
  'pickupAddress',
  'shippingService',
  'shippingDate',
  'courierAmount',
  'total',
  'notes',
];
const MONEY: Array<keyof ShippingSheetFields> = ['amazonPrice', 'courierAmount', 'total'];

const toDraft = (s: ShippingSheetFields): Draft =>
  Object.fromEntries(
    KEYS.map((k) => [k, s[k] == null ? '' : MONEY.includes(k) ? String(Number(s[k])) : String(s[k])]),
  ) as Draft;

const n = (v: string) => (v.trim() === '' ? null : Number(v.replace(/,/g, '')));
const rupees = (v: number) => formatMoney(v.toFixed(2) as Money);

/**
 * The shipping sheet the admins kept in Excel, on the order. The order fills in the date,
 * number, customer, mobile, products, prices, address and order value; admins type the rest.
 * Picking a supplier they used before fills in that supplier's phone and pickup address.
 */
export function ShippingSheetCard({
  orderId,
  adminName,
  onSaved,
  onError,
}: {
  orderId: string;
  adminName: string;
  onSaved: (message: string, view: ShippingSheetView) => void;
  onError: (error: unknown) => void;
}) {
  const [view, setView] = useState<ShippingSheetView | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [hints, setHints] = useState<ShippingSheetSuggestions | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    adminFetch<ShippingSheetView>(`/orders/admin/orders/${orderId}/shipping-sheet`)
      .then((v) => {
        if (!live) return;
        setView(v);
        setDraft(toDraft(v.sheet));
      })
      .catch((e: unknown) => live && setLoadError(e instanceof Error ? e.message : 'Could not load the sheet'));
    adminFetch<ShippingSheetSuggestions>('/orders/admin/shipping-sheet/suggestions')
      .then((h) => live && setHints(h))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [orderId]);

  const dirty = useMemo(
    () => (view && draft ? KEYS.some((k) => draft[k] !== toDraft(view.sheet)[k]) : false),
    [view, draft],
  );

  if (loadError) {
    return (
      <Card title="Shipping sheet">
        <div className="p-[16px]">
          <ErrorNote message={loadError} />
        </div>
      </Card>
    );
  }
  if (!view || !draft) {
    return (
      <Card title="Shipping sheet">
        <Loading label="Loading the sheet" />
      </Card>
    );
  }

  const a = view.auto;
  const set = (k: keyof ShippingSheetFields, v: string) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const cost = (n(draft.amazonPrice) ?? 0) + (n(draft.courierAmount) ?? 0);
  const total = n(draft.total) ?? (cost > 0 ? cost : null);
  const margin = total != null ? Number(a.orderValue) - total : null;

  const pickSupplier = (name: string) => {
    set('supplierName', name);
    const known = hints?.suppliers.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
    if (known) {
      setDraft((d) =>
        d
          ? {
              ...d,
              supplierName: name,
              supplierPhone: d.supplierPhone || known.phone || '',
              pickupAddress: d.pickupAddress || known.pickupAddress || '',
            }
          : d,
      );
    }
  };

  const save = async () => {
    for (const k of MONEY) {
      if (draft[k].trim() && !/^\d{1,9}(\.\d{1,2})?$/.test(draft[k].trim().replace(/,/g, ''))) {
        return onError(new Error('Amounts must be numbers like 499 or 499.50.'));
      }
    }
    setBusy(true);
    try {
      const body: Record<string, string | null> = { by: adminName };
      for (const k of KEYS) {
        const v = draft[k].trim().replace(MONEY.includes(k) ? /,/g : /$^/, '');
        body[k] = v === '' ? null : v;
      }
      // Total left empty: save supplier price + courier, like the Excel formula.
      if (body.total === null && cost > 0) body.total = cost.toFixed(2);
      const saved = await adminFetch<ShippingSheetView>(`/orders/admin/orders/${orderId}/shipping-sheet`, {
        method: 'PUT',
        body,
      });
      setView(saved);
      setDraft(toDraft(saved.sheet));
      onSaved('Shipping sheet saved', saved);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const field = (
    k: keyof ShippingSheetFields,
    label: string,
    opts: { type?: 'date' | 'money' | 'tel'; list?: string; wide?: boolean; placeholder?: string } = {},
  ) => (
    <label key={k} className={`flex min-w-0 flex-col gap-[3px] ${opts.wide ? 'md:col-span-2' : ''}`}>
      <span className="text-[11.5px] font-semibold text-[#6b7891]">{label}</span>
      <input
        type={opts.type === 'date' ? 'date' : opts.type === 'tel' ? 'tel' : 'text'}
        inputMode={opts.type === 'money' ? 'decimal' : undefined}
        list={opts.list}
        value={draft[k]}
        placeholder={opts.placeholder}
        onChange={(e) => (k === 'supplierName' ? pickSupplier(e.target.value) : set(k, e.target.value))}
        className={inputClass}
      />
    </label>
  );

  const autoRow = (label: string, value: React.ReactNode) => (
    <div className="flex min-w-0 flex-col">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8a95ab]">{label}</dt>
      <dd className="break-words text-[13.5px] text-[#0b1b3f]">{value || '—'}</dd>
    </div>
  );

  return (
    <Card title="Shipping sheet">
      <div className="px-[20px] py-[16px]">
        {/* Filled in from the order */}
        <p className="mb-[8px] flex items-center gap-[6px] text-[12px] font-semibold text-[#5d6b85]">
          <Lock aria-hidden="true" className="size-[12px]" /> From the order (automatic)
        </p>
        <dl className="mb-[16px] grid grid-cols-2 gap-x-[14px] gap-y-[8px] rounded-[12px] bg-[#f6f8fc] p-[12px] md:grid-cols-4">
          {autoRow('Date', fmtDateTime(a.date))}
          {autoRow('Order number', a.orderNumber)}
          {autoRow('Customer', a.customerName)}
          {autoRow('Mobile', a.mobile)}
          <div className="col-span-2 md:col-span-4">
            {autoRow(
              'Products',
              a.products.map((p) => `${p.title}${p.quantity > 1 ? ` × ${p.quantity}` : ''}`).join(' · '),
            )}
          </div>
          {autoRow('Selling price', formatMoney(a.sellingPrice))}
          {autoRow('Order value', formatMoney(a.orderValue))}
          {autoRow('Payment', a.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Paid online')}
          {autoRow('Delivery date', a.deliveryDate ? fmtDay(a.deliveryDate) : 'Not fixed yet')}
          <div className="col-span-2 md:col-span-4">{autoRow('Delivery address', a.deliveryAddress)}</div>
        </dl>

        {/* Typed by the admins */}
        <p className="mb-[8px] flex items-center gap-[6px] text-[12px] font-semibold text-[#5d6b85]">
          <ClipboardList aria-hidden="true" className="size-[12px]" /> Fill in
        </p>
        <div className="grid grid-cols-1 gap-[10px] md:grid-cols-2 lg:grid-cols-3">
          {field('amountReceivedDate', 'Amount received date', { type: 'date' })}
          {field('bankName', 'Bank name', { list: 'ym-banks' })}
          {field('supplierName', 'Supplier name', { list: 'ym-suppliers' })}
          {field('supplierPhone', 'Supplier phone', { type: 'tel' })}
          {field('amazonOrder', 'Supplier order no.', { placeholder: '403-1234567-1234567' })}
          {field('amazonDeliveryDate', 'Supplier delivery date', { type: 'date' })}
          {field('amazonPrice', 'Supplier price ₹', { type: 'money' })}
          {field('shippingService', 'Shipping service', { list: 'ym-services' })}
          {field('shippingDate', 'Shipping date', { type: 'date' })}
          {field('courierAmount', 'Courier amount ₹', { type: 'money' })}
          {field('total', 'Total ₹', {
            type: 'money',
            placeholder: cost > 0 ? `${cost.toFixed(2)} (supplier + courier)` : 'Supplier + courier',
          })}
          {field('pickupAddress', 'Pickup address', { wide: true })}
          <label className="flex min-w-0 flex-col gap-[3px] md:col-span-2 lg:col-span-3">
            <span className="text-[11.5px] font-semibold text-[#6b7891]">Notes</span>
            <textarea
              value={draft.notes}
              onChange={(e) => set('notes', e.target.value)}
              rows={2}
              maxLength={1000}
              className={`${inputClass} !h-auto py-[8px]`}
            />
          </label>
        </div>
        <datalist id="ym-suppliers">
          {hints?.suppliers.map((s) => <option key={s.name} value={s.name} />)}
        </datalist>
        <datalist id="ym-banks">{hints?.banks.map((b) => <option key={b} value={b} />)}</datalist>
        <datalist id="ym-services">
          {hints?.shippingServices.map((b) => <option key={b} value={b} />)}
        </datalist>

        <div className="mt-[14px] flex flex-wrap items-center justify-between gap-[10px] border-t border-[#eef1f6] pt-[12px]">
          <p className="text-[12.5px] text-[#5d6b85]">
            {total != null && (
              <>
                Cost <b className="text-[#0b1b3f]">{rupees(total)}</b> · Order value{' '}
                <b className="text-[#0b1b3f]">{formatMoney(a.orderValue)}</b> ·{' '}
                <b className={margin != null && margin < 0 ? 'text-[#b42318]' : 'text-[#137a3f]'}>
                  {margin != null && margin < 0 ? 'Loss' : 'Margin'} {rupees(Math.abs(margin ?? 0))}
                </b>
              </>
            )}
            {view.updatedAt && (
              <span className="block text-[11.5px] text-[#8a95ab]">
                Saved {fmtDateTime(view.updatedAt)}
                {view.updatedBy ? ` by ${view.updatedBy}` : ''}
              </span>
            )}
          </p>
          <Button variant="primary" icon={Save} busy={busy} disabled={!dirty} onClick={() => void save()}>
            Save sheet
          </Button>
        </div>
      </div>
    </Card>
  );
}
