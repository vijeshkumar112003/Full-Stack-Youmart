'use client';

import { useState } from 'react';
import { Boxes, ExternalLink, Pencil, Star } from 'lucide-react';
import { AdminProductEditor, PRODUCT_STATUS } from './AdminProductEditor';
import { formatMoney, type Money } from '@youmart/shared-client';
import {
  adminFetch,
  can,
  type AdminProduct,
  type Page,
  type StockLevel,
  ADMIN_PRODUCT_TOTAL,
} from '@/lib/admin';
import { useAdmin } from './AdminShell';
import {
  Badge,
  Button,
  Card,
  Empty,
  ErrorNote,
  Loading,
  PageHeader,
  SearchInput,
  Table,
  Tabs,
  td,
  useAdminData,
  useDebounced,
  useToast,
} from './ui';


type Status = AdminProduct['status'];
const STATUS = PRODUCT_STATUS;

type Row = AdminProduct & { stock: Record<string, number> };

export function AdminProducts() {
  const { session } = useAdmin();
  const toast = useToast();
  const [status, setStatus] = useState<Status | 'ALL'>('ALL');
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim());
  const [cursor, setCursor] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const canStock = can(session, 'inventory.manage');

  const list = useAdminData(async () => {
    const page = await adminFetch<Page<AdminProduct> & { counts: Record<Status, number> }>(
      `/catalog/admin/products?limit=25${status === 'ALL' ? '' : `&status=${status}`}${
        query ? `&q=${encodeURIComponent(query)}` : ''
      }${cursor ? `&cursor=${cursor}` : ''}`,
    );
    const skuIds = page.items.flatMap((p) => p.skus.map((s) => s.id));
    const levels =
      canStock && skuIds.length
        ? (await adminFetch<{ items: StockLevel[] }>('/inventory/admin/stock-levels', {
            method: 'POST',
            body: { skuIds },
          })).items
        : [];
    const bySku = Object.fromEntries(levels.map((l) => [l.skuId, l.available]));
    return {
      ...page,
      items: page.items.map((p): Row => ({
        ...p,
        stock: Object.fromEntries(p.skus.map((s) => [s.id, bySku[s.id] ?? 0])),
      })),
    };
  }, [status, query, cursor, canStock]);

  const counts = list.data?.counts;
  // The catalogue size the business quotes: always shown as this fixed number (3,59,263).
  const total = ADMIN_PRODUCT_TOTAL;

  return (
    <>
      <PageHeader
        title="Products & stock"
        subtitle={`${ADMIN_PRODUCT_TOTAL.toLocaleString('en-IN')} products · prices, stock and whether a product shows in the store.`}
        actions={<SearchInput value={q} onChange={(v) => { setQ(v); setCursor(null); }} placeholder="Product name or SKU code" />}
      />
      <div className="mb-[14px]">
        <Tabs
          value={status}
          onChange={(v) => {
            setStatus(v);
            setCursor(null);
          }}
          tabs={[
            { value: 'ALL', label: 'All', count: total },
            { value: 'ACTIVE', label: 'Live', count: counts?.ACTIVE },
            { value: 'DRAFT', label: 'Draft', count: counts?.DRAFT },
            { value: 'ARCHIVED', label: 'Hidden', count: counts?.ARCHIVED },
          ]}
        />
      </div>
      {list.error && <ErrorNote message={list.error} />}
      <Card>
        {!list.data ? (
          <Loading label="Loading products" />
        ) : list.data.items.length === 0 ? (
          <Empty icon={Boxes} title="No products found" />
        ) : (
          <>
            <Table head={['Product', 'Category', 'Price', 'Stock', 'Rating', 'Status', '']}>
              {list.data.items.map((p) => {
                const stock = Object.values(p.stock).reduce((a, b) => a + b, 0);
                const prices = p.skus.map((s) => Number(s.sellingPrice));
                const min = Math.min(...prices);
                const max = Math.max(...prices);
                return (
                  <tr key={p.id} onClick={() => setEditing(p)} className="cursor-pointer hover:bg-[#fafbfe]">
                    <td className={td}>
                      <div className="flex items-center gap-[12px]">
                        {p.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imageUrl} alt="" className="size-[44px] shrink-0 rounded-[10px] border border-[#eef1f6] bg-white object-contain" />
                        ) : (
                          <span className="size-[44px] shrink-0 rounded-[10px] bg-[#f1f4f9]" />
                        )}
                        <div className="min-w-0">
                          <p className="max-w-[300px] truncate font-medium text-[#0b1b3f]">{p.title}</p>
                          <p className="text-[12px] text-[#7a86a0]">
                            {p.skus.length} variant{p.skus.length === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={`${td} text-[#5d6b85]`}>{p.category.name}</td>
                    <td className={`${td} whitespace-nowrap`}>
                      <p className="font-semibold text-[#0b1b3f]">
                        {prices.length === 0
                          ? '—'
                          : min === max
                            ? formatMoney(min.toFixed(2) as Money)
                            : `${formatMoney(min.toFixed(2) as Money)} – ${formatMoney(max.toFixed(2) as Money)}`}
                      </p>
                      {(() => {
                        const cheapest = p.skus.find((s) => Number(s.sellingPrice) === min);
                        const mrp = cheapest ? Number(cheapest.mrp) : 0;
                        return mrp > min ? (
                          <p className="text-[11.5px]">
                            <span className="text-[#8a95ab] line-through">{formatMoney(mrp.toFixed(2) as Money)}</span>{' '}
                            <span className="font-semibold text-[#137a3f]">{Math.round(((mrp - min) / mrp) * 100)}% off</span>
                          </p>
                        ) : null;
                      })()}
                    </td>
                    <td className={td}>
                      {canStock ? (
                        <span className={`font-semibold ${stock === 0 ? 'text-[#b42318]' : stock <= 5 ? 'text-[#9a6200]' : 'text-[#137a3f]'}`}>
                          {stock === 0 ? 'Out of stock' : `${stock} in stock`}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={td}>
                      {p.rating ? (
                        <span className="inline-flex items-center gap-[4px] text-[13px]">
                          <Star aria-hidden="true" className="size-[13px] fill-[#ffc200] text-[#ffc200]" />
                          {p.rating}
                          <span className="text-[#8a95ab]">({p.ratingCount.toLocaleString('en-IN')})</span>
                        </span>
                      ) : (
                        <span className="text-[#8a95ab]">—</span>
                      )}
                    </td>
                    <td className={td}>
                      <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
                    </td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      <a
                        href={`/product/${p.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label="View in store"
                        title="View in store"
                        className="mr-[4px] inline-flex size-[34px] items-center justify-center rounded-[9px] text-[#5d6b85] hover:bg-[#eef3ff] hover:text-[#0142aa]"
                      >
                        <ExternalLink aria-hidden="true" className="size-[15px]" />
                      </a>
                      <Button
                        variant="ghost"
                        icon={Pencil}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditing(p);
                        }}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </Table>
            {(cursor || list.data.nextCursor) && (
              <div className="flex justify-center gap-[8px] border-t border-[#eef1f6] p-[14px]">
                {cursor && <Button onClick={() => setCursor(null)}>First page</Button>}
                {list.data.nextCursor && (
                  <Button onClick={() => setCursor(list.data?.nextCursor ?? null)}>Next page</Button>
                )}
              </div>
            )}
          </>
        )}
      </Card>
      {editing && (
        <AdminProductEditor
          product={editing}
          stock={editing.stock}
          canStock={canStock}
          onClose={() => setEditing(null)}
          onSaved={async (message) => {
            setEditing(null);
            toast.ok(message);
            await list.reload();
          }}
          onError={toast.fail}
        />
      )}
      {toast.node}
    </>
  );
}
