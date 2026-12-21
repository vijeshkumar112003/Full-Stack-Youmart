import type { Prisma } from '@youmart/db';
import type { Money } from '@youmart/shared-types';
import { AppError } from '@youmart/errors';
import { z } from 'zod';
import { prisma } from '../db';
import { decimalToMoney } from './order.service';
import { dayToDate, isoDay } from './delivery-date';

// The admins' shipping sheet (what they used to keep in Excel), one per order. The order already
// knows the date, number, customer, mobile, products, selling prices, delivery address and order
// value - those are filled in automatically. Admins enter the rest: payment received, supplier,
// the Amazon order, pickup, courier and costs.

const Day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date')
  .nullable()
  .optional();
const Amount = z
  .string()
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/, 'Use an amount like 499 or 499.50')
  .nullable()
  .optional();
const Text = (max: number) => z.string().trim().max(max).nullable().optional();

export const ShippingSheetBody = z.object({
  amountReceivedDate: Day,
  bankName: Text(80),
  supplierName: Text(120),
  supplierPhone: Text(20),
  amazonOrder: Text(60),
  amazonDeliveryDate: Day,
  amazonPrice: Amount,
  pickupAddress: Text(400),
  shippingService: Text(80),
  shippingDate: Day,
  courierAmount: Amount,
  total: Amount,
  notes: Text(1000),
  /** The admin's name, shown as "Saved by" (falls back to their admin id). */
  by: Text(80),
});
export type ShippingSheetBody = z.infer<typeof ShippingSheetBody>;

export interface ShippingSheetFields {
  amountReceivedDate: string | null;
  bankName: string | null;
  supplierName: string | null;
  supplierPhone: string | null;
  amazonOrder: string | null;
  amazonDeliveryDate: string | null;
  amazonPrice: Money | null;
  pickupAddress: string | null;
  shippingService: string | null;
  shippingDate: string | null;
  courierAmount: Money | null;
  total: Money | null;
  notes: string | null;
}

/** What the order itself already knows (read-only on the sheet). */
export interface ShippingSheetAuto {
  orderId: string;
  orderNumber: string;
  date: string;
  status: string;
  customerName: string | null;
  mobile: string | null;
  products: Array<{
    title: string;
    quantity: number;
    unitPrice: Money;
    lineTotal: Money;
    /** The line's status (CANCELLED / RETURNED lines are not money earned). */
    status: string;
  }>;
  /** What the customer pays for the products (after any coupon). */
  sellingPrice: Money;
  orderValue: Money;
  paymentMethod: 'ONLINE' | 'COD';
  deliveryAddress: string | null;
  deliveryDate: string | null;
}

export interface ShippingSheetView {
  auto: ShippingSheetAuto;
  sheet: ShippingSheetFields;
  updatedBy: string | null;
  updatedAt: string | null;
}

const SHEET_INCLUDE = {
  items: {
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' as const },
    select: {
      titleSnapshot: true,
      quantity: true,
      unitPrice: true,
      lineTotal: true,
      discount: true,
      sellerStatus: true,
    },
  },
  shippingSheet: true,
} satisfies Prisma.OrderInclude;
type OrderWithSheet = Prisma.OrderGetPayload<{ include: typeof SHEET_INCLUDE }>;

const day = (d: Date | null | undefined) => (d ? isoDay(d) : null);
const money = (d: Prisma.Decimal | null | undefined): Money | null =>
  d ? decimalToMoney(d) : null;

function toView(order: OrderWithSheet): ShippingSheetView {
  const s = order.shippingSheet;
  const selling = order.items.reduce(
    (sum, i) => sum + Number(i.lineTotal) - Number(i.discount ?? 0),
    0,
  );
  const address = [
    order.shipLine1,
    order.shipLine2,
    order.shipLandmark,
    order.shipCity,
    order.shipState && order.shipPincode
      ? `${order.shipState} - ${order.shipPincode}`
      : (order.shipState ?? order.shipPincode),
  ]
    .filter(Boolean)
    .join(', ');
  return {
    auto: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      date: order.createdAt.toISOString(),
      status: order.status,
      customerName: order.shipFullName,
      mobile: order.shipPhone,
      products: order.items.map((i) => ({
        title: i.titleSnapshot,
        quantity: i.quantity,
        unitPrice: decimalToMoney(i.unitPrice),
        lineTotal: decimalToMoney(i.lineTotal),
        status: i.sellerStatus,
      })),
      sellingPrice: selling.toFixed(2) as Money,
      orderValue: decimalToMoney(order.grandTotal),
      paymentMethod: order.paymentMethod,
      deliveryAddress: address || null,
      deliveryDate: day(order.deliveryDate),
    },
    sheet: {
      amountReceivedDate: day(s?.amountReceivedDate),
      bankName: s?.bankName ?? null,
      supplierName: s?.supplierName ?? null,
      supplierPhone: s?.supplierPhone ?? null,
      amazonOrder: s?.amazonOrder ?? null,
      amazonDeliveryDate: day(s?.amazonDeliveryDate),
      amazonPrice: money(s?.amazonPrice),
      pickupAddress: s?.pickupAddress ?? null,
      shippingService: s?.shippingService ?? null,
      shippingDate: day(s?.shippingDate),
      courierAmount: money(s?.courierAmount),
      total: money(s?.total),
      notes: s?.notes ?? null,
    },
    updatedBy: s?.updatedBy ?? null,
    updatedAt: s?.updatedAt.toISOString() ?? null,
  };
}

export async function getShippingSheet(orderId: string): Promise<ShippingSheetView> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, deletedAt: null },
    include: SHEET_INCLUDE,
  });
  if (!order) throw new AppError('NOT_FOUND', 404, 'Order not found');
  return toView(order);
}

export async function saveShippingSheet(
  orderId: string,
  body: ShippingSheetBody,
  adminName: string | null,
): Promise<ShippingSheetView> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, deletedAt: null },
    select: { id: true },
  });
  if (!order) throw new AppError('NOT_FOUND', 404, 'Order not found');
  const date = (v: string | null | undefined) =>
    v === undefined ? undefined : v ? dayToDate(v) : null;
  const text = (v: string | null | undefined) => (v === undefined ? undefined : v?.trim() || null);
  const data = {
    amountReceivedDate: date(body.amountReceivedDate),
    bankName: text(body.bankName),
    supplierName: text(body.supplierName),
    supplierPhone: text(body.supplierPhone),
    amazonOrder: text(body.amazonOrder),
    amazonDeliveryDate: date(body.amazonDeliveryDate),
    amazonPrice: text(body.amazonPrice),
    pickupAddress: text(body.pickupAddress),
    shippingService: text(body.shippingService),
    shippingDate: date(body.shippingDate),
    courierAmount: text(body.courierAmount),
    total: text(body.total),
    notes: text(body.notes),
    updatedBy: adminName,
  };
  await prisma.orderShippingSheet.upsert({
    where: { orderId },
    create: { orderId, ...data },
    update: data,
  });
  return getShippingSheet(orderId);
}

/** Names the admins typed before (newest first) - the form offers them, and picking a supplier
 * fills in their phone and pickup address. */
export async function shippingSheetSuggestions(): Promise<{
  suppliers: Array<{ name: string; phone: string | null; pickupAddress: string | null }>;
  banks: string[];
  shippingServices: string[];
}> {
  const rows = await prisma.orderShippingSheet.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 500,
    select: {
      supplierName: true,
      supplierPhone: true,
      pickupAddress: true,
      bankName: true,
      shippingService: true,
    },
  });
  const suppliers = new Map<
    string,
    { name: string; phone: string | null; pickupAddress: string | null }
  >();
  const banks = new Set<string>();
  const services = new Set<string>();
  for (const r of rows) {
    if (r.supplierName && !suppliers.has(r.supplierName.toLowerCase())) {
      suppliers.set(r.supplierName.toLowerCase(), {
        name: r.supplierName,
        phone: r.supplierPhone,
        pickupAddress: r.pickupAddress,
      });
    }
    if (r.bankName) banks.add(r.bankName);
    if (r.shippingService) services.add(r.shippingService);
  }
  return {
    suppliers: [...suppliers.values()].slice(0, 50),
    banks: [...banks].slice(0, 30),
    shippingServices: [...services].slice(0, 30),
  };
}

export const ShippingSheetExportQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** Every placed order in a date range (India days) with its sheet - for the Excel download. */
export async function exportShippingSheets(
  query: z.infer<typeof ShippingSheetExportQuery>,
): Promise<{ items: ShippingSheetView[] }> {
  const IST = 330 * 60_000;
  const from = new Date(dayToDate(query.from).getTime() - IST);
  const to = new Date(dayToDate(query.to).getTime() + 86_400_000 - IST);
  if (to.getTime() - from.getTime() > 370 * 86_400_000) {
    throw new AppError('VALIDATION_ERROR', 400, 'Pick at most one year');
  }
  const orders = await prisma.order.findMany({
    where: {
      deletedAt: null,
      status: { not: 'PENDING_PAYMENT' },
      createdAt: { gte: from, lt: to },
    },
    orderBy: { createdAt: 'asc' },
    take: 5000,
    include: SHEET_INCLUDE,
  });
  return { items: orders.map(toView) };
}
