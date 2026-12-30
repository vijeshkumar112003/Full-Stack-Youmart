'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, ExternalLink, FileSpreadsheet, Pencil } from 'lucide-react';
import { formatMoney, type Money } from '@youmart/shared-client';
import { adminFetch, fmtDay, type ShippingSheetView } from '@/lib/admin';
import { useAdmin } from './AdminShell';
import { RangePicker, presetRange, type DayRange, type RangePreset } from './RangePicker';
import { ShippingSheetCard } from './ShippingSheetCard';
import { downloadShippingCsv } from './ShippingSheetExport';
import {
  Badge,
  Button,
  Card,
  Drawer,
  Empty,
  ErrorNote,
  Loading,
  PageHeader,
  SearchInput,
  Tabs,
  useAdminData,
  useDebounced,
  useToast,
} from './ui';

// Every order's shipping sheet in one table (the old Excel), with filters for what still needs
// filling in. Tap a row to fill it in; the same sheet is on each order's page too.

type Filter = 'all' | 'todo' | 'unpaid' | 'unshipped' | 'loss' | 'done' | 'cancelled';

const PAGE = 150;
const rupees = (v: number) => formatMoney(v.toFixed(2) as Money);
const num = (m: Money | null) => (m == null ? null : Number(m));

/** What the order cost us: the sheet's total, else supplier price + courier; null = not filled in. */
export function sheetCost(v: ShippingSheetView): number | null {
  const total = num(v.sheet.total);
  if (total != null) return total;
  const a = num(v.sheet.amazonPrice);
  const c = num(v.sheet.courierAmount);
  return a == null && c == null ? null : (a ?? 0) + (c ?? 0);
}

const cancelled = (v: ShippingSheetView) => v.auto.status === 'CANCELLED';
const missing = (v: ShippingSheetView) =>
  !cancelled(v) &&
  (!v.sheet.supplierName || v.sheet.amazonPrice == null || !v.sheet.shippingDate || !v.sheet.amountReceivedDate);

function stage(v: ShippingSheetView): { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'grey' | 'violet' } {
  if (cancelled(v)) return { label: 'Cancelled', tone: 'red' };
  const st = v.auto.products.map((p) => p.status);
  if (st.length && st.every((s) => s === 'RETURNED')) return { label: 'Returned', tone: 'grey' };
  if (st.length && st.every((s) => s === 'DELIVERED' || s === 'RETURNED' || s === 'CANCELLED'))
    return { label: 'Delivered', tone: 'green' };
  if (st.includes('SHIPPED')) return { label: 'Shipped', tone: 'violet' };
  if (st.includes('PACKED')) return { label: 'Packed', tone: 'blue' };
  return { label: 'To pack', tone: 'amber' };
}

export function AdminShippingSheet() {
  const { session } = useAdmin();
  const toast = useToast();
  const [preset, setPreset] = useState<RangePreset>('30d');
  const [range, setRange] = useState<DayRange>(presetRange('30d'));
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim().toLowerCase(), 200);
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState<ShippingSheetView | null>(null);

  const { data, setData, error, loading } = useAdminData(
    () =>
      range.from > range.to
        ? Promise.resolve({ items: [] as ShippingSheetView[] })
        : adminFetch<{ items: ShippingSheetView[] }>(
            `/orders/admin/shipping-sheet?from=${range.from}&to=${range.to}`,
          ),
    [range.from, range.to],
  );
  // Newest first on screen.
  const all = useMemo(() => [...(data?.items ?? [])].reverse(), [data]);

  const tests: Record<Filter, (v: ShippingSheetView) => boolean> = {
    all: () => true,
    todo: missing,
    unpaid: (v) => !cancelled(v) && !v.sheet.amountReceivedDate,
    unshipped: (v) => !cancelled(v) && !v.sheet.shippingDate,
    loss: (v) => {
      const c = sheetCost(v);
      return !cancelled(v) && c != null && c > Number(v.auto.orderValue);
    },
    done: (v) => !cancelled(v) && !missing(v),
    cancelled,
  };

  const searched = useMemo(
    () =>
      q
        ? all.filter((v) =>
            [
              v.auto.orderNumber,
              v.auto.customerName,
              v.auto.mobile,
              v.sheet.supplierName,
              v.sheet.amazonOrder,
              v.sheet.bankName,
              v.sheet.shippingService,
              ...v.auto.products.map((p) => p.title),
            ]
              .filter(Boolean)
              .some((s) => String(s).toLowerCase().includes(q)),
          )
        : all,
    [all, q],
  );
  const rows = searched.filter(tests[filter]);
  const count = (f: Filter) => searched.filter(tests[f]).length;

  const totals = rows.reduce(
    (t, v) => {
      if (cancelled(v)) return t;
      const c = sheetCost(v);
      t.value += Number(v.auto.orderValue);
      if (c != null) {
        t.cost += c;
        t.costed += Number(v.auto.orderValue);
      }
      return t;
    },
    { value: 0, cost: 0, costed: 0 },
  );

  const changeRange = (p: RangePreset, r: DayRange) => {
    setPreset(p);
    setRange(r);
    setShown(PAGE);
  };

  const cellMissing = <span className="text-[#d39b1c]">—</span>;
  const text = (v: string | null | undefined) => (v ? v : cellMissing);
  const day = (v: string | null) => (v ? fmtDay(v).replace(/^\w+, /, '') : cellMissing);
  const money = (v: Money | null) => (v != null ? formatMoney(v) : cellMissing);

  const th =
    'whitespace-nowrap border-b border-[#e4e9f2] bg-[#f8fafd] px-[10px] py-[9px] text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7891]';
  const tdc = 'whitespace-nowrap px-[10px] py-[8px] align-top text-[12.5px] text-[#24324d]';

  return (
    <div>
      <PageHeader
        title="Shipping sheet"
        subtitle="Every order's shipping and cost details. Tap a row to fill it in."
        actions={
          <Button
            icon={FileSpreadsheet}
            disabled={!rows.length}
            onClick={() =>
              downloadShippingCsv([...rows].reverse(), `youmart-shipping-${range.from}-to-${range.to}.csv`)
            }
          >
            Download Excel ({rows.length})
          </Button>
        }
      />

      <div className="mb-[12px] flex flex-wrap items-center justify-between gap-[10px]">
        <RangePicker preset={preset} range={range} onChange={changeRange} />
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v);
            setShown(PAGE);
          }}
          placeholder="Order, customer, mobile, supplier, product…"
        />
      </div>

      <div className="mb-[12px] flex flex-wrap items-center justify-between gap-[10px]">
        <Tabs
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setShown(PAGE);
          }}
          tabs={[
            { value: 'all', label: 'All', count: count('all') },
            { value: 'todo', label: 'Needs details', count: count('todo') },
            { value: 'unpaid', label: 'Payment not received', count: count('unpaid') },
            { value: 'unshipped', label: 'Not shipped', count: count('unshipped') },
            { value: 'loss', label: 'Loss', count: count('loss') },
            { value: 'done', label: 'Complete', count: count('done') },
            { value: 'cancelled', label: 'Cancelled', count: count('cancelled') },
          ]}
        />
        {rows.length > 0 && (
          <p className="text-[12.5px] text-[#5d6b85]">
            Order value <b className="text-[#0b1b3f]">{rupees(totals.value)}</b> · Cost{' '}
            <b className="text-[#0b1b3f]">{rupees(totals.cost)}</b> · Margin on costed orders{' '}
            <b className={totals.costed - totals.cost < 0 ? 'text-[#b42318]' : 'text-[#137a3f]'}>
              {rupees(totals.costed - totals.cost)}
            </b>
          </p>
        )}
      </div>

      <Card>
        {error ? (
          <div className="p-[16px]">
            <ErrorNote message={error} />
          </div>
        ) : loading && !data ? (
          <Loading label="Loading the sheet" />
        ) : rows.length === 0 ? (
          <Empty
            icon={ClipboardList}
            title="No orders here"
            text={filter === 'all' ? 'No orders were placed in these dates.' : 'Nothing matches this filter.'}
          />
        ) : (
          <>
            <div className="max-h-[calc(100vh-290px)] min-h-[300px] overflow-auto rounded-[16px]">
              <table className="w-full border-separate border-spacing-0">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className={`${th} sticky left-0 z-20`}>Order</th>
                    {[
                      'Customer',
                      'Mobile',
                      'Products',
                      'Selling price',
                      'Received on',
                      'Bank',
                      'Supplier',
                      'Supplier phone',
                      'Supplier order',
                      'Supplier delivery',
                      'Supplier price',
                      'Pickup address',
                      'Shipping service',
                      'Shipped on',
                      'Delivery address',
                      'Delivery date',
                      'Courier',
                      'Order value',
                      'Total cost',
                      'Margin',
                      'Status',
                    ].map((h) => (
                      <th key={h} className={th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, shown).map((v) => {
                    const c = sheetCost(v);
                    const margin = c == null ? null : Number(v.auto.orderValue) - c;
                    const st = stage(v);
                    return (
                      <tr
                        key={v.auto.orderId}
                        onClick={() => setEditing(v)}
                        className="group cursor-pointer [&>td]:border-b [&>td]:border-[#eef1f6] hover:[&>td]:bg-[#f6f9ff]"
                      >
                        <td className={`${tdc} sticky left-0 z-[1] bg-white group-hover:bg-[#f6f9ff]`}>
                          <span className="flex items-center gap-[6px] font-semibold text-[#0142aa]">
                            <Pencil aria-hidden="true" className="size-[11px] opacity-60" />
                            {v.auto.orderNumber}
                          </span>
                          <span className="block text-[11px] text-[#8a95ab]">
                            {new Date(v.auto.date).toLocaleDateString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </td>
                        <td className={tdc}>{text(v.auto.customerName)}</td>
                        <td className={tdc}>{text(v.auto.mobile)}</td>
                        <td className={`${tdc} max-w-[240px] !whitespace-normal`}>
                          <span className="line-clamp-2">
                            {v.auto.products
                              .map((p) => `${p.title}${p.quantity > 1 ? ` × ${p.quantity}` : ''}`)
                              .join(' · ')}
                          </span>
                        </td>
                        <td className={tdc}>{formatMoney(v.auto.sellingPrice)}</td>
                        <td className={tdc}>{day(v.sheet.amountReceivedDate)}</td>
                        <td className={tdc}>{text(v.sheet.bankName)}</td>
                        <td className={tdc}>{text(v.sheet.supplierName)}</td>
                        <td className={tdc}>{text(v.sheet.supplierPhone)}</td>
                        <td className={tdc}>{text(v.sheet.amazonOrder)}</td>
                        <td className={tdc}>{day(v.sheet.amazonDeliveryDate)}</td>
                        <td className={tdc}>{money(v.sheet.amazonPrice)}</td>
                        <td className={`${tdc} max-w-[200px] truncate`} title={v.sheet.pickupAddress ?? ''}>
                          {text(v.sheet.pickupAddress)}
                        </td>
                        <td className={tdc}>{text(v.sheet.shippingService)}</td>
                        <td className={tdc}>{day(v.sheet.shippingDate)}</td>
                        <td className={`${tdc} max-w-[220px] truncate`} title={v.auto.deliveryAddress ?? ''}>
                          {text(v.auto.deliveryAddress)}
                        </td>
                        <td className={tdc}>{day(v.auto.deliveryDate)}</td>
                        <td className={tdc}>{money(v.sheet.courierAmount)}</td>
                        <td className={`${tdc} font-semibold`}>{formatMoney(v.auto.orderValue)}</td>
                        <td className={tdc}>{c == null ? cellMissing : rupees(c)}</td>
                        <td
                          className={`${tdc} font-semibold ${
                            margin == null ? '' : margin < 0 ? 'text-[#b42318]' : 'text-[#137a3f]'
                          }`}
                        >
                          {margin == null || cancelled(v) ? cellMissing : rupees(margin)}
                        </td>
                        <td className={tdc}>
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {rows.length > shown && (
              <div className="border-t border-[#eef1f6] p-[10px] text-center">
                <Button variant="ghost" onClick={() => setShown((s) => s + PAGE)}>
                  Show more ({rows.length - shown} left)
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      <Drawer
        open={!!editing}
        wide
        title={editing ? `Shipping sheet · ${editing.auto.orderNumber}` : ''}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <>
            <Link
              href={`/admin/orders/${editing.auto.orderNumber}`}
              className="mb-[10px] inline-flex items-center gap-[5px] text-[13px] font-semibold text-[#0142aa] hover:underline"
            >
              <ExternalLink aria-hidden="true" className="size-[13px]" /> Open the order
            </Link>
            <ShippingSheetCard
              key={editing.auto.orderId}
              orderId={editing.auto.orderId}
              adminName={session.admin.name}
              onSaved={(message, saved) => {
                toast.ok(message);
                setData((d) =>
                  d
                    ? { items: d.items.map((x) => (x.auto.orderId === saved.auto.orderId ? saved : x)) }
                    : d,
                );
              }}
              onError={toast.fail}
            />
          </>
        )}
      </Drawer>
      {toast.node}
    </div>
  );
}
