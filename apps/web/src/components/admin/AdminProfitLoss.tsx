'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Download,
  IndianRupee,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  adminFetch,
  fmtDay,
  indiaDay,
  type BusinessExpense,
  type ProfitLossRow,
} from '@/lib/admin';
import { useAdmin } from './AdminShell';
import { RangePicker, presetRange, type DayRange, type RangePreset } from './RangePicker';
import { csvCell, downloadCsv } from './ShippingSheetExport';
import {
  Button,
  Card,
  ErrorNote,
  Loading,
  PageHeader,
  Tabs,
  inputClass,
  useAdminData,
  useToast,
} from './ui';

// Profit & Loss: what customers paid, minus what each order cost us (from the shipping sheet),
// the payment gateway's fee, and the business's other expenses - for any range of dates.

const EXPENSE_CATEGORIES = [
  'Advertising',
  'Packaging',
  'Salaries',
  'Rent',
  'Electricity & internet',
  'Software & apps',
  'Travel & fuel',
  'Bank charges',
  'Taxes & fees',
  'Other',
];
const FEE_KEY = 'ym-pnl-gateway-fee';
const DEFAULT_FEE = 2.36; // Razorpay 2% + 18% GST

const inr = (v: number) =>
  `${v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
const inrShort = (v: number) => {
  const a = Math.abs(v);
  const s =
    a >= 1e7 ? `${(a / 1e7).toFixed(1)}Cr` : a >= 1e5 ? `${(a / 1e5).toFixed(1)}L` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}k` : a.toFixed(0);
  return `${v < 0 ? '−' : ''}₹${s}`;
};
const pct = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : '—');
const tone = (v: number) => (v < 0 ? 'text-[#b42318]' : 'text-[#137a3f]');

interface OrderCalc {
  row: ProfitLossRow;
  /** Order cost (null = not filled in). */
  cost: number | null;
  fee: number;
  /** sales - cost - fee; null when the cost is missing on an order that sold something. */
  profit: number | null;
}

interface Group {
  key: string;
  orders: number;
  sales: number;
  cost: number;
  profit: number;
  extra?: number;
}

function group<T>(items: T[], keyOf: (t: T) => string, add: (g: Group, t: T) => void): Group[] {
  const map = new Map<string, Group>();
  for (const t of items) {
    const key = keyOf(t);
    const g = map.get(key) ?? { key, orders: 0, sales: 0, cost: 0, profit: 0 };
    add(g, t);
    map.set(key, g);
  }
  return [...map.values()];
}

export function AdminProfitLoss() {
  const { session } = useAdmin();
  const toast = useToast();
  const [preset, setPreset] = useState<RangePreset>('month');
  const [range, setRange] = useState<DayRange>(presetRange('month'));
  const [fee, setFee] = useState(DEFAULT_FEE);
  const [view, setView] = useState<'supplier' | 'product' | 'payment' | 'service' | 'loss'>(
    'supplier',
  );
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    const saved = Number(window.localStorage.getItem(FEE_KEY));
    if (window.localStorage.getItem(FEE_KEY) !== null && Number.isFinite(saved)) setFee(saved);
  }, []);
  const changeFee = (v: string) => {
    const n = Math.min(10, Math.max(0, Number(v) || 0));
    setFee(n);
    window.localStorage.setItem(FEE_KEY, String(n));
  };

  const { data, setData, error, loading } = useAdminData(
    () =>
      adminFetch<{ rows: ProfitLossRow[]; expenses: BusinessExpense[]; truncated: boolean }>(
        `/orders/admin/profit-loss?from=${range.from}&to=${range.to}`,
      ),
    [range.from, range.to],
  );

  const calc = useMemo(() => {
    const rows = data?.rows ?? [];
    const expenses = data?.expenses ?? [];
    const orders: OrderCalc[] = rows.map((row) => {
      const f = row.paymentMethod === 'ONLINE' ? (row.orderValue * fee) / 100 : 0;
      const profit =
        row.cost == null ? (row.sales === 0 ? -f : null) : row.sales - row.cost - f;
      return { row, cost: row.cost, fee: f, profit };
    });
    const sum = (f: (o: OrderCalc) => number) => orders.reduce((s, o) => s + f(o), 0);
    const grossSales = sum((o) => o.row.orderValue);
    const lost = sum((o) => o.row.lostValue);
    const netSales = sum((o) => o.row.sales);
    const amazon = sum((o) => o.row.amazonPrice ?? 0);
    const courier = sum((o) => o.row.courierAmount ?? 0);
    const orderCost = sum((o) => o.cost ?? 0);
    const otherOrderCost = orderCost - amazon - courier;
    const fees = sum((o) => o.fee);
    const grossProfit = netSales - orderCost;
    const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = grossProfit - fees - expenseTotal;
    const live = orders.filter((o) => o.row.status !== 'CANCELLED');
    const noCost = live.filter((o) => o.cost == null && o.row.sales > 0);
    const losses = orders.filter((o) => o.profit != null && o.profit < 0 && o.row.status !== 'CANCELLED');
    const received = live.filter((o) => o.row.amountReceivedDate);
    const toCollect = live.filter((o) => !o.row.amountReceivedDate && o.row.sales > 0);
    const byCategory = group(
      expenses,
      (e) => e.category,
      (g, e) => {
        g.orders += 1;
        g.cost += e.amount;
      },
    ).sort((a, b) => b.cost - a.cost);
    return {
      orders,
      expenses,
      grossSales,
      lost,
      netSales,
      amazon,
      courier,
      otherOrderCost,
      orderCost,
      fees,
      grossProfit,
      expenseTotal,
      netProfit,
      live,
      noCost,
      losses,
      received: received.reduce((s, o) => s + o.row.sales, 0),
      toCollect: toCollect.reduce((s, o) => s + o.row.sales, 0),
      toCollectCount: toCollect.length,
      byCategory,
    };
  }, [data, fee]);

  // --- Trend: by day for up to ~2 months, else by month ---
  const trend = useMemo(() => {
    const days =
      (Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / 86_400_000 + 1;
    const monthly = days > 62;
    const keyOf = (day: string) => (monthly ? day.slice(0, 7) : day);
    const buckets = new Map<string, { sales: number; cost: number; fees: number; expenses: number; orders: number }>();
    // Every period in the range, so empty days show as gaps rather than disappearing.
    for (let t = Date.parse(`${range.from}T00:00:00Z`); t <= Date.parse(`${range.to}T00:00:00Z`); t += 86_400_000) {
      const k = keyOf(new Date(t).toISOString().slice(0, 10));
      if (!buckets.has(k)) buckets.set(k, { sales: 0, cost: 0, fees: 0, expenses: 0, orders: 0 });
    }
    for (const o of calc.orders) {
      const b = buckets.get(keyOf(o.row.day));
      if (!b) continue;
      b.sales += o.row.sales;
      b.cost += o.cost ?? 0;
      b.fees += o.fee;
      if (o.row.status !== 'CANCELLED') b.orders += 1;
    }
    for (const e of calc.expenses) {
      const b = buckets.get(keyOf(e.spentOn));
      if (b) b.expenses += e.amount;
    }
    const points = [...buckets.entries()].map(([key, b]) => ({
      key,
      label: monthly
        ? new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' })
        : new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      ...b,
      profit: b.sales - b.cost - b.fees - b.expenses,
    }));
    return { monthly, points };
  }, [calc, range.from, range.to]);

  // --- Breakdowns ---
  const breakdown = useMemo(() => {
    const live = calc.live;
    const costed = (g: Group, o: OrderCalc) => {
      g.orders += 1;
      g.sales += o.row.sales;
      g.cost += o.cost ?? 0;
      g.profit += o.profit ?? 0;
    };
    const supplier = group(live, (o) => o.row.supplierName || 'Not filled in', costed).sort((a, b) => b.sales - a.sales);
    const payment = group(
      live,
      (o) => (o.row.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Paid online'),
      (g, o) => {
        costed(g, o);
        g.extra = (g.extra ?? 0) + o.fee;
      },
    );
    const service = group(
      live,
      (o) => o.row.shippingService || 'Not filled in',
      (g, o) => {
        costed(g, o);
        g.extra = (g.extra ?? 0) + (o.row.courierAmount ?? 0);
      },
    ).sort((a, b) => b.orders - a.orders);
    // Products: the order's cost and fee are shared over its lines by value.
    const lines = live.flatMap((o) => {
      const kept = o.row.products.filter((p) => p.status !== 'CANCELLED' && p.status !== 'RETURNED');
      const total = kept.reduce((s, p) => s + p.value, 0) || 1;
      return kept.map((p) => ({
        title: p.title,
        quantity: p.quantity,
        sales: (p.value / total) * o.row.sales,
        cost: ((o.cost ?? 0) * p.value) / total,
        profit: o.profit == null ? 0 : (o.profit * p.value) / total,
      }));
    });
    const product = group(
      lines,
      (l) => l.title,
      (g, l) => {
        g.orders += l.quantity;
        g.sales += l.sales;
        g.cost += l.cost;
        g.profit += l.profit;
      },
    )
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 30);
    const loss = [...calc.losses].sort((a, b) => (a.profit ?? 0) - (b.profit ?? 0)).slice(0, 30);
    return { supplier, payment, service, product, loss };
  }, [calc]);

  const changeRange = (p: RangePreset, r: DayRange) => {
    setPreset(p);
    setRange(r);
  };

  const downloadOrders = () => {
    const head = [
      'date',
      'order number',
      'customer',
      'payment',
      'status',
      'order value',
      'cancelled / returned',
      'net sales',
      'supplier price',
      'courier',
      'total cost',
      `gateway fee (${fee}%)`,
      'profit',
      'supplier',
      'shipping service',
      'amount received date',
    ];
    const lines = [
      head.map(csvCell).join(','),
      ...calc.orders.map((o) =>
        [
          o.row.day,
          o.row.orderNumber,
          o.row.customerName ?? '',
          o.row.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Paid online',
          o.row.status === 'CANCELLED' ? 'Cancelled' : 'Placed',
          o.row.orderValue.toFixed(2),
          o.row.lostValue.toFixed(2),
          o.row.sales.toFixed(2),
          o.row.amazonPrice?.toFixed(2) ?? '',
          o.row.courierAmount?.toFixed(2) ?? '',
          o.cost?.toFixed(2) ?? '',
          o.fee.toFixed(2),
          o.profit?.toFixed(2) ?? 'cost not filled in',
          o.row.supplierName ?? '',
          o.row.shippingService ?? '',
          o.row.amountReceivedDate ?? '',
        ]
          .map((v) => csvCell(String(v)))
          .join(','),
      ),
      '',
      ['Other expenses', 'date', 'category', 'amount', 'note', 'added by'].map(csvCell).join(','),
      ...calc.expenses.map((e) =>
        ['', e.spentOn, e.category, e.amount.toFixed(2), e.note ?? '', e.createdBy ?? '']
          .map((v) => csvCell(String(v)))
          .join(','),
      ),
      '',
      ['Summary', 'net sales', calc.netSales.toFixed(2)].map(csvCell).join(','),
      ['', 'order costs', calc.orderCost.toFixed(2)].map(csvCell).join(','),
      ['', 'gateway fees', calc.fees.toFixed(2)].map(csvCell).join(','),
      ['', 'other expenses', calc.expenseTotal.toFixed(2)].map(csvCell).join(','),
      ['', 'net profit', calc.netProfit.toFixed(2)].map(csvCell).join(','),
    ];
    downloadCsv(lines, `youmart-profit-loss-${range.from}-to-${range.to}.csv`);
  };

  const statementLine = (label: string, value: number, opts: { minus?: boolean; strong?: boolean; sub?: string } = {}) => (
    <div
      className={`flex items-baseline justify-between gap-[10px] py-[6px] ${
        opts.strong ? 'border-t border-[#e4e9f2] font-semibold text-[#0b1b3f]' : 'text-[#24324d]'
      }`}
    >
      <span className="text-[13.5px]">
        {opts.minus ? '− ' : ''}
        {label}
        {opts.sub && <span className="ml-[6px] text-[11.5px] font-normal text-[#8a95ab]">{opts.sub}</span>}
      </span>
      <span className={`whitespace-nowrap text-[14px] tabular-nums ${opts.strong ? tone(value) : ''}`}>
        {opts.minus && value ? inr(-value) : inr(value)}
      </span>
    </div>
  );

  const tile = (label: string, value: string, sub?: React.ReactNode, valueTone = 'text-[#0b1b3f]') => (
    <div className="rounded-[14px] border border-[#e4e9f2] bg-white px-[14px] py-[12px]">
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#6b7891]">{label}</p>
      <p className={`mt-[2px] text-[21px] font-semibold tabular-nums ${valueTone}`}>{value}</p>
      {sub && <p className="text-[12px] text-[#5d6b85]">{sub}</p>}
    </div>
  );

  const liveCount = calc.live.length;

  return (
    <div>
      <PageHeader
        title="Profit & Loss"
        subtitle="Sales minus order costs, gateway fees and other expenses."
        actions={
          <Button icon={Download} disabled={!data?.rows.length && !data?.expenses.length} onClick={downloadOrders}>
            Download Excel
          </Button>
        }
      />
      <div className="mb-[12px] flex flex-wrap items-center justify-between gap-[10px]">
        <RangePicker preset={preset} range={range} onChange={changeRange} />
        <label className="flex items-center gap-[6px] text-[12.5px] text-[#5d6b85]">
          Gateway fee on online orders
          <input
            type="number"
            min={0}
            max={10}
            step={0.01}
            value={fee}
            onChange={(e) => changeFee(e.target.value)}
            className={`${inputClass} !h-[32px] !w-[74px] !px-[8px] !text-[13px]`}
          />
          %
        </label>
      </div>

      {error ? (
        <ErrorNote message={error} />
      ) : loading && !data ? (
        <Card>
          <Loading label="Working out the numbers" />
        </Card>
      ) : (
        <div className="flex flex-col gap-[12px]">
          {data?.truncated && (
            <ErrorNote message="Over 5,000 orders in these dates - only the first 5,000 are counted. Pick a shorter range." />
          )}
          {calc.noCost.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-[8px] rounded-[12px] border border-[#f6dfa3] bg-[#fff8e6] px-[14px] py-[10px] text-[13px] text-[#7a4f00]">
              <span className="flex items-center gap-[8px]">
                <AlertTriangle aria-hidden="true" className="size-[16px] shrink-0" />
                <span>
                  <b>{calc.noCost.length}</b> order{calc.noCost.length === 1 ? '' : 's'} (
                  {inr(calc.noCost.reduce((s, o) => s + o.row.sales, 0))} of sales) have no cost on the
                  shipping sheet yet, so the profit below is higher than it really is.
                </span>
              </span>
              <Link href="/admin/shipping-sheet" className="font-semibold text-[#0142aa] hover:underline">
                Fill in the shipping sheet →
              </Link>
            </div>
          )}

          {/* Headline numbers */}
          <div className="grid grid-cols-2 gap-[10px] md:grid-cols-3 lg:grid-cols-6">
            {tile('Net sales', inrShort(calc.netSales), `${liveCount} order${liveCount === 1 ? '' : 's'}`)}
            {tile('Order costs', inrShort(calc.orderCost), `Supplier + courier`)}
            {tile('Gross profit', inrShort(calc.grossProfit), `${pct(calc.grossProfit, calc.netSales)} margin`, tone(calc.grossProfit))}
            {tile(
              calc.netProfit < 0 ? 'Net loss' : 'Net profit',
              inrShort(calc.netProfit),
              `${pct(calc.netProfit, calc.netSales)} of sales`,
              tone(calc.netProfit),
            )}
            {tile(
              'Avg per order',
              liveCount ? inrShort(calc.netSales / liveCount) : '—',
              liveCount ? <>profit {inrShort((calc.grossProfit - calc.fees) / liveCount)}</> : undefined,
            )}
            {tile(
              'To collect',
              inrShort(calc.toCollect),
              `${calc.toCollectCount} order${calc.toCollectCount === 1 ? '' : 's'} not received yet`,
            )}
          </div>

          <div className="grid gap-[12px] lg:grid-cols-[minmax(0,1fr)_380px]">
            {/* Trend */}
            <Card
              title={trend.monthly ? 'Net profit by month' : 'Net profit by day'}
              action={
                <Button variant="ghost" className="!h-[28px] !px-[8px] !text-[12.5px]" onClick={() => setShowTable((v) => !v)}>
                  {showTable ? 'Show chart' : 'Show table'}
                </Button>
              }
            >
              {showTable ? (
                <TrendTable points={trend.points} />
              ) : (
                <ProfitChart points={trend.points} />
              )}
            </Card>

            {/* Statement */}
            <Card title="Statement">
              <div className="px-[18px] py-[10px]">
                {statementLine('Gross sales', calc.grossSales)}
                {statementLine('Cancelled / returned', calc.lost, { minus: true })}
                {statementLine('Net sales', calc.netSales, { strong: true })}
                {statementLine('Product cost (supplier)', calc.amazon, { minus: true })}
                {statementLine('Courier', calc.courier, { minus: true })}
                {Math.abs(calc.otherOrderCost) >= 0.01 &&
                  statementLine('Other order costs', calc.otherOrderCost, { minus: true, sub: 'sheet total − supplier − courier' })}
                {statementLine('Gross profit', calc.grossProfit, { strong: true })}
                {statementLine('Payment gateway fees', calc.fees, { minus: true, sub: `est. ${fee}%` })}
                {calc.byCategory.map((c) => (
                  <div key={c.key}>{statementLine(c.key, c.cost, { minus: true })}</div>
                ))}
                {calc.byCategory.length === 0 && statementLine('Other expenses', 0, { minus: true })}
                {statementLine(calc.netProfit < 0 ? 'Net loss' : 'Net profit', calc.netProfit, { strong: true })}
                <p className="pt-[6px] text-[11.5px] text-[#8a95ab]">
                  Received so far {inr(calc.received)} · still to collect {inr(calc.toCollect)}
                </p>
              </div>
            </Card>
          </div>

          {/* Breakdowns */}
          <Card>
            <div className="border-b border-[#eef1f6] px-[14px] py-[10px]">
              <Tabs
                value={view}
                onChange={setView}
                tabs={[
                  { value: 'supplier', label: 'By supplier' },
                  { value: 'product', label: 'By product' },
                  { value: 'payment', label: 'COD vs online' },
                  { value: 'service', label: 'By courier' },
                  { value: 'loss', label: 'Loss orders', count: calc.losses.length },
                ]}
              />
            </div>
            {view === 'loss' ? (
              <LossTable items={breakdown.loss} />
            ) : (
              <GroupTable
                groups={
                  view === 'supplier'
                    ? breakdown.supplier
                    : view === 'product'
                      ? breakdown.product
                      : view === 'payment'
                        ? breakdown.payment
                        : breakdown.service
                }
                first={view === 'supplier' ? 'Supplier' : view === 'product' ? 'Product' : view === 'payment' ? 'Payment' : 'Courier'}
                countLabel={view === 'product' ? 'Qty' : 'Orders'}
                extraLabel={view === 'payment' ? 'Gateway fees' : view === 'service' ? 'Courier spend' : undefined}
              />
            )}
          </Card>

          <ExpensesCard
            expenses={calc.expenses}
            adminName={session.admin.name}
            onAdded={(e) => {
              toast.ok('Expense added');
              if (e.spentOn >= range.from && e.spentOn <= range.to) {
                setData((d) => (d ? { ...d, expenses: [e, ...d.expenses] } : d));
              }
            }}
            onDeleted={(id) => {
              toast.ok('Expense removed');
              setData((d) => (d ? { ...d, expenses: d.expenses.filter((x) => x.id !== id) } : d));
            }}
            onError={toast.fail}
          />
        </div>
      )}
      {toast.node}
    </div>
  );
}

type Point = {
  key: string;
  label: string;
  sales: number;
  cost: number;
  fees: number;
  expenses: number;
  orders: number;
  profit: number;
};

/** Diverging bars around zero: profit up in blue, loss down in red. Hover a bar for its numbers. */
function ProfitChart({ points }: { points: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.profit));
  const min = Math.min(0, ...points.map((p) => p.profit));
  const span = max - min || 1;
  const H = 200;
  const zero = (max / span) * H;
  const labelEvery = Math.ceil(points.length / 10);
  const h = hover == null ? null : points[hover];
  if (!points.some((p) => p.sales || p.cost || p.expenses)) {
    return <p className="px-[18px] py-[60px] text-center text-[13.5px] text-[#5d6b85]">No sales in these dates.</p>;
  }
  return (
    <div className="relative px-[14px] pb-[10px] pt-[14px]">
      <div className="flex items-center gap-[14px] pb-[6px] text-[11.5px] text-[#5d6b85]">
        <span className="flex items-center gap-[5px]">
          <span className="size-[9px] rounded-[2px] bg-[#257de0]" /> Profit
        </span>
        <span className="flex items-center gap-[5px]">
          <span className="size-[9px] rounded-[2px] bg-[#dc3c3d]" /> Loss
        </span>
        <span className="ml-auto tabular-nums">
          high {inrShort(max)}
          {min < 0 ? ` · low ${inrShort(min)}` : ''}
        </span>
      </div>
      <div className="relative" style={{ height: H }} onMouseLeave={() => setHover(null)}>
        <div className="absolute inset-x-0 border-t border-[#c9d1df]" style={{ top: zero }} />
        <div className="absolute inset-0 flex gap-[2px]">
          {points.map((p, i) => {
            const barH = (Math.abs(p.profit) / span) * H;
            return (
              <button
                key={p.key}
                type="button"
                aria-label={`${p.label}: ${inr(p.profit)}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                className={`relative h-full min-w-0 flex-1 ${hover === i ? 'bg-[#f1f5fc]' : ''}`}
              >
                {p.profit !== 0 && (
                  <span
                    className={`absolute inset-x-[12%] ${
                      p.profit > 0 ? 'rounded-t-[4px] bg-[#257de0]' : 'rounded-b-[4px] bg-[#dc3c3d]'
                    }`}
                    style={
                      p.profit > 0
                        ? { bottom: H - zero, height: Math.max(2, barH) }
                        : { top: zero, height: Math.max(2, barH) }
                    }
                  />
                )}
              </button>
            );
          })}
        </div>
        {h && (
          <div
            className="pointer-events-none absolute top-[4px] z-10 w-[200px] rounded-[10px] border border-[#e4e9f2] bg-white px-[12px] py-[9px] text-[12px] text-[#24324d] shadow-[0_10px_28px_rgba(11,27,63,0.16)]"
            style={{
              left: `clamp(0px, calc(${((hover! + 0.5) / points.length) * 100}% - 100px), calc(100% - 200px))`,
            }}
          >
            <p className="mb-[4px] font-semibold text-[#0b1b3f]">
              {h.label} · {h.orders} order{h.orders === 1 ? '' : 's'}
            </p>
            {(
              [
                ['Net sales', h.sales],
                ['Order costs', -h.cost],
                ['Gateway fees', -h.fees],
                ['Other expenses', -h.expenses],
              ] as const
            ).map(([l, v]) => (
              <p key={l} className="flex justify-between tabular-nums">
                <span className="text-[#5d6b85]">{l}</span>
                {inr(v)}
              </p>
            ))}
            <p className="mt-[3px] flex justify-between border-t border-[#eef1f6] pt-[3px] font-semibold tabular-nums">
              <span>{h.profit < 0 ? 'Loss' : 'Profit'}</span>
              <span className={tone(h.profit)}>{inr(h.profit)}</span>
            </p>
          </div>
        )}
      </div>
      <div className="mt-[4px] flex gap-[2px]">
        {points.map((p, i) => (
          <span key={p.key} className="min-w-0 flex-1 truncate text-center text-[10.5px] text-[#8a95ab]">
            {i % labelEvery === 0 ? p.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

const th = 'whitespace-nowrap px-[14px] py-[9px] text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7891]';
const tdc = 'whitespace-nowrap px-[14px] py-[8px] text-[13px] tabular-nums text-[#24324d]';

function TrendTable({ points }: { points: Point[] }) {
  return (
    <div className="max-h-[300px] overflow-auto">
      <table className="w-full border-collapse">
        <thead className="sticky top-0 bg-[#f8fafd]">
          <tr>
            {['Period', 'Orders', 'Net sales', 'Order costs', 'Fees', 'Expenses', 'Profit'].map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef1f6]">
          {points.map((p) => (
            <tr key={p.key}>
              <td className={tdc}>{p.label}</td>
              <td className={tdc}>{p.orders}</td>
              <td className={tdc}>{inr(p.sales)}</td>
              <td className={tdc}>{inr(p.cost)}</td>
              <td className={tdc}>{inr(p.fees)}</td>
              <td className={tdc}>{inr(p.expenses)}</td>
              <td className={`${tdc} font-semibold ${tone(p.profit)}`}>{inr(p.profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupTable({
  groups,
  first,
  countLabel,
  extraLabel,
}: {
  groups: Group[];
  first: string;
  countLabel: string;
  extraLabel?: string;
}) {
  if (!groups.length) {
    return <p className="px-[18px] py-[30px] text-center text-[13.5px] text-[#5d6b85]">Nothing in these dates.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead className="bg-[#f8fafd]">
          <tr>
            {[first, countLabel, 'Net sales', 'Cost', ...(extraLabel ? [extraLabel] : []), 'Profit', 'Margin'].map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef1f6]">
          {groups.map((g) => (
            <tr key={g.key}>
              <td className={`${tdc} max-w-[320px] truncate font-medium text-[#0b1b3f]`} title={g.key}>
                {g.key}
              </td>
              <td className={tdc}>{g.orders}</td>
              <td className={tdc}>{inr(g.sales)}</td>
              <td className={tdc}>{inr(g.cost)}</td>
              {extraLabel && <td className={tdc}>{inr(g.extra ?? 0)}</td>}
              <td className={`${tdc} font-semibold ${tone(g.profit)}`}>{inr(g.profit)}</td>
              <td className={tdc}>{pct(g.profit, g.sales)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-[14px] py-[8px] text-[11.5px] text-[#8a95ab]">
        Profit here is after order costs and gateway fees, before other expenses.
      </p>
    </div>
  );
}

function LossTable({ items }: { items: OrderCalc[] }) {
  if (!items.length) {
    return (
      <p className="flex items-center justify-center gap-[6px] px-[18px] py-[30px] text-[13.5px] text-[#137a3f]">
        <TrendingUp aria-hidden="true" className="size-[16px]" /> No order lost money in these dates.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead className="bg-[#f8fafd]">
          <tr>
            {['Order', 'Date', 'Customer', 'Net sales', 'Cost', 'Fee', 'Loss', 'Supplier'].map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef1f6]">
          {items.map((o) => (
            <tr key={o.row.orderId}>
              <td className={tdc}>
                <Link href={`/admin/orders/${o.row.orderNumber}`} className="font-semibold text-[#0142aa] hover:underline">
                  {o.row.orderNumber}
                </Link>
              </td>
              <td className={tdc}>{fmtDay(o.row.day).replace(/^\w+, /, '')}</td>
              <td className={tdc}>{o.row.customerName ?? '—'}</td>
              <td className={tdc}>{inr(o.row.sales)}</td>
              <td className={tdc}>{o.cost == null ? '—' : inr(o.cost)}</td>
              <td className={tdc}>{inr(o.fee)}</td>
              <td className={`${tdc} font-semibold text-[#b42318]`}>
                <span className="inline-flex items-center gap-[4px]">
                  <TrendingDown aria-hidden="true" className="size-[13px]" />
                  {inr(o.profit ?? 0)}
                </span>
              </td>
              <td className={tdc}>{o.row.supplierName ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExpensesCard({
  expenses,
  adminName,
  onAdded,
  onDeleted,
  onError,
}: {
  expenses: BusinessExpense[];
  adminName: string;
  onAdded: (e: BusinessExpense) => void;
  onDeleted: (id: string) => void;
  onError: (e: unknown) => void;
}) {
  const [spentOn, setSpentOn] = useState(indiaDay());
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const categories = useMemo(
    () => [...new Set([...EXPENSE_CATEGORIES, ...expenses.map((e) => e.category)])],
    [expenses],
  );
  const total = expenses.reduce((s, e) => s + e.amount, 0);

  const add = async () => {
    const amt = amount.trim().replace(/,/g, '');
    if (!category.trim()) return onError(new Error('Pick a category.'));
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(amt) || Number(amt) <= 0) {
      return onError(new Error('Enter an amount like 499 or 499.50.'));
    }
    setBusy(true);
    try {
      const saved = await adminFetch<BusinessExpense>('/orders/admin/expenses', {
        method: 'POST',
        body: { spentOn, category: category.trim(), amount: amt, note: note.trim() || null, by: adminName },
      });
      onAdded(saved);
      setAmount('');
      setNote('');
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (e: BusinessExpense) => {
    if (!window.confirm(`Remove ${e.category} ${inr(e.amount)} on ${fmtDay(e.spentOn)}?`)) return;
    setRemoving(e.id);
    try {
      await adminFetch(`/orders/admin/expenses/${e.id}`, { method: 'DELETE' });
      onDeleted(e.id);
    } catch (err) {
      onError(err);
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Card
      title="Other expenses"
      action={<span className="text-[13px] font-semibold tabular-nums text-[#0b1b3f]">{inr(total)}</span>}
    >
      <div className="grid grid-cols-2 gap-[8px] border-b border-[#eef1f6] px-[14px] py-[12px] md:grid-cols-[150px_200px_130px_minmax(0,1fr)_auto]">
        <input type="date" aria-label="Date" value={spentOn} max={indiaDay()} onChange={(e) => setSpentOn(e.target.value)} className={inputClass} />
        <input
          aria-label="Category"
          list="ym-expense-categories"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Category"
          maxLength={60}
          className={inputClass}
        />
        <input
          aria-label="Amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount ₹"
          className={inputClass}
        />
        <input
          aria-label="Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void add()}
          placeholder="Note (optional)"
          maxLength={300}
          className={inputClass}
        />
        <Button variant="primary" icon={Plus} busy={busy} onClick={() => void add()} className="col-span-2 md:col-span-1">
          Add
        </Button>
        <datalist id="ym-expense-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
      {expenses.length === 0 ? (
        <p className="flex items-center justify-center gap-[6px] px-[18px] py-[22px] text-[13.5px] text-[#5d6b85]">
          <IndianRupee aria-hidden="true" className="size-[15px]" /> No expenses in these dates. Add rent, packaging,
          salaries and so on to see your real profit.
        </p>
      ) : (
        <div className="max-h-[320px] overflow-auto">
          <table className="w-full border-collapse">
            <tbody className="divide-y divide-[#eef1f6]">
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td className={tdc}>{fmtDay(e.spentOn).replace(/^\w+, /, '')}</td>
                  <td className={`${tdc} font-medium text-[#0b1b3f]`}>{e.category}</td>
                  <td className={`${tdc} font-semibold`}>{inr(e.amount)}</td>
                  <td className={`${tdc} max-w-[320px] truncate text-[#5d6b85]`} title={e.note ?? ''}>
                    {e.note ?? ''}
                  </td>
                  <td className={`${tdc} text-[11.5px] text-[#8a95ab]`}>{e.createdBy ?? ''}</td>
                  <td className="px-[10px] py-[4px] text-right">
                    <button
                      type="button"
                      aria-label={`Remove ${e.category} expense`}
                      disabled={removing === e.id}
                      onClick={() => void remove(e)}
                      className="inline-flex size-[30px] items-center justify-center rounded-full text-[#8a95ab] hover:bg-[#fdf1f0] hover:text-[#b42318] disabled:opacity-50"
                    >
                      <Trash2 aria-hidden="true" className="size-[15px]" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
