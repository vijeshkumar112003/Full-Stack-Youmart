import { AppError } from '@youmart/errors';
import { z } from 'zod';
import { prisma } from '../db';
import { dayToDate, isoDay } from './delivery-date';

// Profit & Loss for the admins: every placed order in a range with what the customer paid and
// what it cost us (from the shipping sheet), plus the business's other expenses. The page does
// the grouping (by day, supplier, product...) so it can slice the same rows many ways.

const IST = 330 * 60_000;
const MAX_ORDERS = 5000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const ProfitLossQuery = z.object({
  from: z.string().regex(DAY),
  to: z.string().regex(DAY),
});
type Range = z.infer<typeof ProfitLossQuery>;

export interface ProfitLossRow {
  orderId: string;
  orderNumber: string;
  /** When it was placed (ISO) and that day in India (YYYY-MM-DD). */
  date: string;
  day: string;
  status: string;
  paymentMethod: 'ONLINE' | 'COD';
  customerName: string | null;
  /** What the customer was charged (after coupon, with delivery). */
  orderValue: number;
  /** Money we did not keep: the whole order if cancelled, else cancelled / returned lines. */
  lostValue: number;
  /** orderValue - lostValue: the sale we actually made. */
  sales: number;
  products: Array<{ title: string; quantity: number; value: number; status: string }>;
  supplierName: string | null;
  shippingService: string | null;
  bankName: string | null;
  amazonPrice: number | null;
  courierAmount: number | null;
  /** What the order cost us: the sheet's total, else Amazon + courier; null = not filled in. */
  cost: number | null;
  amountReceivedDate: string | null;
  shippingDate: string | null;
}

export interface BusinessExpenseView {
  id: string;
  spentOn: string;
  category: string;
  amount: number;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

const num = (v: { toString(): string } | null | undefined) => (v == null ? null : Number(v));
const r2 = (v: number) => Math.round(v * 100) / 100;

function rangeDates(range: Range): { from: Date; to: Date } {
  if (range.from > range.to) {
    throw new AppError('VALIDATION_ERROR', 400, 'The "from" date must be before the "to" date');
  }
  const from = new Date(dayToDate(range.from).getTime() - IST);
  const to = new Date(dayToDate(range.to).getTime() + 86_400_000 - IST);
  if (to.getTime() - from.getTime() > 370 * 86_400_000) {
    throw new AppError('VALIDATION_ERROR', 400, 'Pick at most one year');
  }
  return { from, to };
}

export async function profitLoss(range: Range): Promise<{
  rows: ProfitLossRow[];
  expenses: BusinessExpenseView[];
  truncated: boolean;
}> {
  const { from, to } = rangeDates(range);
  const [orders, expenses] = await Promise.all([
    prisma.order.findMany({
      where: {
        deletedAt: null,
        status: { not: 'PENDING_PAYMENT' },
        createdAt: { gte: from, lt: to },
      },
      orderBy: { createdAt: 'asc' },
      take: MAX_ORDERS + 1,
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        status: true,
        paymentMethod: true,
        shipFullName: true,
        grandTotal: true,
        items: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          select: {
            titleSnapshot: true,
            quantity: true,
            lineTotal: true,
            discount: true,
            sellerStatus: true,
          },
        },
        shippingSheet: {
          select: {
            supplierName: true,
            shippingService: true,
            bankName: true,
            amazonPrice: true,
            courierAmount: true,
            total: true,
            amountReceivedDate: true,
            shippingDate: true,
          },
        },
      },
    }),
    listExpenses(range),
  ]);

  const rows = orders.slice(0, MAX_ORDERS).map((o): ProfitLossRow => {
    const products = o.items.map((i) => ({
      title: i.titleSnapshot,
      quantity: i.quantity,
      value: r2(Number(i.lineTotal) - Number(i.discount ?? 0)),
      status: i.sellerStatus,
    }));
    const orderValue = Number(o.grandTotal);
    const lostValue =
      o.status === 'CANCELLED'
        ? orderValue
        : Math.min(
            orderValue,
            products
              .filter((p) => p.status === 'CANCELLED' || p.status === 'RETURNED')
              .reduce((sum, p) => sum + p.value, 0),
          );
    const s = o.shippingSheet;
    const amazonPrice = num(s?.amazonPrice);
    const courierAmount = num(s?.courierAmount);
    const total = num(s?.total);
    const cost =
      total ??
      (amazonPrice != null || courierAmount != null
        ? (amazonPrice ?? 0) + (courierAmount ?? 0)
        : null);
    return {
      orderId: o.id,
      orderNumber: o.orderNumber,
      date: o.createdAt.toISOString(),
      day: new Date(o.createdAt.getTime() + IST).toISOString().slice(0, 10),
      status: o.status,
      paymentMethod: o.paymentMethod,
      customerName: o.shipFullName,
      orderValue: r2(orderValue),
      lostValue: r2(lostValue),
      sales: r2(orderValue - lostValue),
      products,
      supplierName: s?.supplierName ?? null,
      shippingService: s?.shippingService ?? null,
      bankName: s?.bankName ?? null,
      amazonPrice,
      courierAmount,
      cost: cost == null ? null : r2(cost),
      amountReceivedDate: s?.amountReceivedDate ? isoDay(s.amountReceivedDate) : null,
      shippingDate: s?.shippingDate ? isoDay(s.shippingDate) : null,
    };
  });
  return { rows, expenses, truncated: orders.length > MAX_ORDERS };
}

// --- Other expenses ---

export const ExpenseBody = z.object({
  spentOn: z.string().regex(DAY, 'Pick the date'),
  category: z.string().trim().min(1, 'Pick a category').max(60),
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, 'Use an amount like 499 or 499.50')
    .refine((v) => Number(v) > 0, 'The amount must be more than 0'),
  note: z.string().trim().max(300).nullable().optional(),
  by: z.string().trim().max(80).nullable().optional(),
});

const toExpense = (e: {
  id: string;
  spentOn: Date;
  category: string;
  amount: { toString(): string };
  note: string | null;
  createdBy: string | null;
  createdAt: Date;
}): BusinessExpenseView => ({
  id: e.id,
  spentOn: isoDay(e.spentOn),
  category: e.category,
  amount: Number(e.amount),
  note: e.note,
  createdBy: e.createdBy,
  createdAt: e.createdAt.toISOString(),
});

export async function listExpenses(range: Range): Promise<BusinessExpenseView[]> {
  rangeDates(range);
  const rows = await prisma.businessExpense.findMany({
    where: { deletedAt: null, spentOn: { gte: dayToDate(range.from), lte: dayToDate(range.to) } },
    orderBy: [{ spentOn: 'desc' }, { createdAt: 'desc' }],
    take: 2000,
  });
  return rows.map(toExpense);
}

export async function addExpense(
  body: z.infer<typeof ExpenseBody>,
  adminName: string | null,
): Promise<BusinessExpenseView> {
  const row = await prisma.businessExpense.create({
    data: {
      spentOn: dayToDate(body.spentOn),
      category: body.category,
      amount: body.amount,
      note: body.note?.trim() || null,
      createdBy: adminName,
    },
  });
  return toExpense(row);
}

export async function deleteExpense(id: string): Promise<{ ok: true }> {
  const res = await prisma.businessExpense.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  if (res.count === 0) throw new AppError('NOT_FOUND', 404, 'Expense not found');
  return { ok: true };
}
