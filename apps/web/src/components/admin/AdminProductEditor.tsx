'use client';

import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, ImageOff, Minus, Plus, Radio, Trash2 } from 'lucide-react';
import { formatMoney, type Money } from '@youmart/shared-client';
import { api } from '@/lib/api';
import { adminFetch, type AdminProduct, type AdminProductFull, type Tone } from '@/lib/admin';
import { Badge, Button, Drawer, ErrorNote, Loading, inputClass } from './ui';

type Status = AdminProduct['status'];
export const PRODUCT_STATUS: Record<Status, { label: string; tone: Tone; hint: string }> = {
  ACTIVE: { label: 'Live', tone: 'green', hint: 'Shows in the store, app and search' },
  DRAFT: { label: 'Draft', tone: 'grey', hint: 'Not in the store yet' },
  ARCHIVED: { label: 'Hidden', tone: 'red', hint: 'Taken out of the store' },
};
/** What the server lets a product move to (a Live product is hidden, not sent back to Draft). */
const NEXT: Record<Status, Status[]> = { DRAFT: ['ACTIVE'], ACTIVE: ['ARCHIVED'], ARCHIVED: ['ACTIVE'] };
const GST = ['0.00', '5.00', '12.00', '18.00', '28.00'];

type SkuDraft = { id: string; skuCode: string; variant: string; mrp: string; price: string; stock: string };

const num = (v: string) => Number(v.replace(/,/g, ''));
const pctOff = (mrp: string, price: string) =>
  num(mrp) > 0 && num(price) > 0 && num(price) < num(mrp) ? Math.round(((num(mrp) - num(price)) / num(mrp)) * 100) : 0;
const variantOf = (attributes: unknown) =>
  attributes && typeof attributes === 'object'
    ? Object.entries(attributes as Record<string, unknown>)
        .filter(([, v]) => typeof v === 'string' || typeof v === 'number')
        .map(([k, v]) => `${k.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')}: ${String(v)}`)
        .join(' · ')
    : '';

/**
 * The admin product editor. Every save goes straight to the live store: the product page, cart,
 * app and search all read the same catalogue, and search is re-indexed after each change.
 */
export function AdminProductEditor({
  product,
  stock,
  canStock,
  onClose,
  onSaved,
  onError,
}: {
  product: AdminProduct;
  stock: Record<string, number>;
  canStock: boolean;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const [full, setFull] = useState<AdminProductFull | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [title, setTitle] = useState(product.title);
  const [description, setDescription] = useState('');
  const [hsn, setHsn] = useState('');
  const [gst, setGst] = useState('');
  const [status, setStatus] = useState<Status>(product.status);
  const [skus, setSkus] = useState<SkuDraft[]>(() =>
    product.skus.map((s) => ({
      id: s.id,
      skuCode: s.skuCode,
      variant: variantOf(s.attributes),
      mrp: Number(s.mrp).toString(),
      price: Number(s.sellingPrice).toString(),
      stock: String(stock[s.id] ?? 0),
    })),
  );
  const [removed, setRemoved] = useState<string[]>([]);
  const [bulkOff, setBulkOff] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    adminFetch<AdminProductFull>(`/catalog/admin/products/${product.id}`)
      .then(async (p) => {
        if (!live) return;
        // The admin view has no specifications; a live product's store page does.
        if (!p.specifications && p.status === 'ACTIVE') {
          const page = await api.catalog.getProduct(p.slug).catch(() => null);
          if (!live) return;
          p = { ...p, specifications: page?.specifications ?? [] };
        }
        setFull(p);
        setTitle(p.title);
        setDescription(p.description ?? '');
        setHsn(p.hsnCode ?? '');
        setGst(p.gstRatePercent ?? '');
      })
      .catch((e: unknown) => live && setLoadError(e instanceof Error ? e.message : 'Could not load the product'));
    return () => {
      live = false;
    };
  }, [product.id]);

  const photos = (full?.images ?? []).filter((i) => !removed.includes(i.id));

  const changes = useMemo(() => {
    const list: string[] = [];
    if (title.trim() !== product.title) list.push('name');
    if (full && description.trim() !== (full.description ?? '')) list.push('description');
    if (full && (hsn.trim() !== (full.hsnCode ?? '') || gst !== (full.gstRatePercent ?? ''))) list.push('tax');
    if (status !== product.status) list.push('visibility');
    if (removed.length) list.push(`${removed.length} photo${removed.length > 1 ? 's' : ''} removed`);
    const priced = skus.filter((s) => {
      const b = product.skus.find((x) => x.id === s.id);
      return b && (num(s.mrp) !== Number(b.mrp) || num(s.price) !== Number(b.sellingPrice));
    }).length;
    if (priced) list.push(`price of ${priced} variant${priced > 1 ? 's' : ''}`);
    const stocked = canStock ? skus.filter((s) => num(s.stock) !== (stock[s.id] ?? 0)).length : 0;
    if (stocked) list.push(`stock of ${stocked} variant${stocked > 1 ? 's' : ''}`);
    return list;
  }, [title, description, hsn, gst, status, removed, skus, full, product, stock, canStock]);

  const close = () => {
    if (changes.length && !window.confirm('Close without saving your changes?')) return;
    onClose();
  };

  const setSku = (i: number, patch: Partial<SkuDraft>) =>
    setSkus((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const priceForOff = (mrp: string, off: number) => Math.max(1, Math.round(num(mrp) * (1 - off / 100))).toString();

  const save = async () => {
    if (!title.trim()) return onError(new Error('The product needs a name.'));
    for (const s of skus) {
      if (!(num(s.price) > 0) || !(num(s.mrp) > 0) || num(s.price) > num(s.mrp)) {
        return onError(new Error(`${s.skuCode}: the price must be above zero and not more than the MRP.`));
      }
      if (canStock && !(Number.isInteger(num(s.stock)) && num(s.stock) >= 0)) {
        return onError(new Error(`${s.skuCode}: stock must be a whole number.`));
      }
    }
    // Typo guard: a price cut of more than half is usually a missing digit.
    const bigCut = skus.find((s) => {
      const b = product.skus.find((x) => x.id === s.id);
      return b && num(s.price) < Number(b.sellingPrice) * 0.5;
    });
    if (
      bigCut &&
      !window.confirm(
        `${bigCut.skuCode}: the price drops from ${formatMoney(product.skus.find((x) => x.id === bigCut.id)!.sellingPrice)} to ${formatMoney(num(bigCut.price).toFixed(2) as Money)} - more than half off. Customers will see this price straight away. Save it?`,
      )
    )
      return;
    if (status === 'ARCHIVED' && product.status !== 'ARCHIVED' && !window.confirm('Hide this product? It leaves the store, app and search straight away.')) return;

    setBusy(true);
    try {
      const body: Record<string, unknown> = {};
      if (title.trim() !== product.title) body.title = title.trim();
      if (full && description.trim() !== (full.description ?? '')) body.description = description.trim() || null;
      if (full && hsn.trim() !== (full.hsnCode ?? '')) body.hsnCode = hsn.trim() || null;
      if (full && gst !== (full.gstRatePercent ?? '')) body.gstRatePercent = gst || null;
      if (status !== product.status) body.status = status;
      if (Object.keys(body).length) {
        await adminFetch(`/catalog/products/${product.id}`, { method: 'PATCH', body });
      }
      for (const id of removed) {
        await adminFetch(`/catalog/images/${id}`, { method: 'DELETE' });
      }
      for (const s of skus) {
        const before = product.skus.find((x) => x.id === s.id);
        if (before && (num(s.mrp) !== Number(before.mrp) || num(s.price) !== Number(before.sellingPrice))) {
          await adminFetch(`/catalog/skus/${s.id}`, {
            method: 'PATCH',
            body: { mrp: num(s.mrp).toFixed(2), sellingPrice: num(s.price).toFixed(2) },
          });
        }
        if (canStock && num(s.stock) !== (stock[s.id] ?? 0)) {
          await adminFetch(`/inventory/${s.id}/set`, { method: 'POST', body: { available: num(s.stock) } });
        }
      }
      await onSaved(
        status === 'ARCHIVED' && product.status !== 'ARCHIVED'
          ? 'Hidden from the store'
          : `Saved - ${changes.join(', ')} now live in the store`,
      );
    } catch (failure) {
      onError(failure);
      setBusy(false);
    }
  };

  const allowed = [product.status, ...NEXT[product.status]];
  const sectionTitle = 'mb-[10px] text-[12px] font-bold uppercase tracking-[0.07em] text-[#5d6b85]';

  return (
    <Drawer
      open
      wide
      title="Edit product"
      onClose={close}
      footer={
        <div className="flex w-full items-center justify-between gap-[10px]">
          <p className="min-w-0 truncate text-[12.5px] text-[#6b7891]">
            {changes.length ? (
              <>
                <span className="font-semibold text-[#9a6200]">Unsaved:</span> {changes.join(', ')}
              </>
            ) : (
              'No changes yet'
            )}
          </p>
          <div className="flex shrink-0 gap-[8px]">
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" busy={busy} disabled={!changes.length} onClick={() => void save()}>
              Save &amp; publish
            </Button>
          </div>
        </div>
      }
    >
      {/* Header */}
      <div className="mb-[16px] flex items-start gap-[14px]">
        <span className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[#eef1f6] bg-white p-[4px]">
          {photos[0]?.url || product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photos[0]?.url ?? product.imageUrl!} alt="" className="size-full object-contain" />
          ) : (
            <ImageOff aria-hidden="true" className="size-[22px] text-[#cbd5e1]" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] font-semibold leading-[1.35] text-[#0b1b3f]">{title || product.title}</p>
          <p className="mt-[3px] flex flex-wrap items-center gap-x-[10px] gap-y-[4px] text-[12.5px] text-[#6b7891]">
            <Badge tone={PRODUCT_STATUS[product.status].tone}>{PRODUCT_STATUS[product.status].label}</Badge>
            <span>{product.category.name}</span>
            <a
              href={`/product/${product.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-[4px] font-semibold text-[#0142aa] hover:underline"
            >
              View in store <ExternalLink aria-hidden="true" className="size-[12px]" />
            </a>
          </p>
        </div>
      </div>
      <p className="mb-[20px] flex items-center gap-[8px] rounded-[10px] bg-[#eefaf3] px-[12px] py-[9px] text-[12.5px] font-medium text-[#137a3f]">
        <Radio aria-hidden="true" className="size-[15px] shrink-0" />
        Saved changes show on youmart.in, the app and search straight away.
      </p>
      {loadError && <ErrorNote message={loadError} />}

      {/* Visibility */}
      <h3 className={sectionTitle}>Visibility</h3>
      <div className="mb-[22px] grid grid-cols-3 gap-[6px]">
        {(['ACTIVE', 'DRAFT', 'ARCHIVED'] as const).map((s) => {
          const ok = allowed.includes(s);
          return (
            <button
              key={s}
              type="button"
              disabled={!ok}
              onClick={() => setStatus(s)}
              title={ok ? PRODUCT_STATUS[s].hint : `A ${PRODUCT_STATUS[product.status].label.toLowerCase()} product can't go to ${PRODUCT_STATUS[s].label}`}
              className={`flex flex-col items-center justify-center rounded-[10px] px-[6px] py-[8px] ring-1 ring-inset transition disabled:cursor-not-allowed disabled:opacity-40 ${
                status === s ? 'bg-[#0142aa] text-white ring-[#0142aa]' : 'bg-white text-[#24324d] ring-[#d7deea] hover:bg-[#f6f8fc]'
              }`}
            >
              <span className="text-[13.5px] font-semibold">{PRODUCT_STATUS[s].label}</span>
              <span className={`text-[11px] ${status === s ? 'text-white/80' : 'text-[#8a95ab]'}`}>{PRODUCT_STATUS[s].hint}</span>
            </button>
          );
        })}
      </div>

      {/* Prices & stock */}
      <div className="mb-[10px] flex flex-wrap items-end justify-between gap-[8px]">
        <h3 className={`${sectionTitle} mb-0`}>
          Price &amp; stock · {skus.length} variant{skus.length === 1 ? '' : 's'}
        </h3>
        {skus.length > 1 && (
          <div className="flex items-center gap-[6px]">
            <input
              inputMode="numeric"
              value={bulkOff}
              onChange={(e) => setBulkOff(e.target.value.replace(/\D/g, '').slice(0, 2))}
              placeholder="%"
              aria-label="Discount for every variant"
              className={`${inputClass} !h-[32px] !w-[56px] text-center`}
            />
            <Button
              disabled={!bulkOff}
              onClick={() => setSkus((all) => all.map((s) => ({ ...s, price: priceForOff(s.mrp, Number(bulkOff)) })))}
            >
              % off all
            </Button>
          </div>
        )}
      </div>
      <div className="mb-[22px] flex flex-col gap-[10px]">
        {skus.map((s, i) => {
          const before = product.skus.find((x) => x.id === s.id);
          const off = pctOff(s.mrp, s.price);
          const changed = before && num(s.price) !== Number(before.sellingPrice);
          return (
            <div key={s.id} className="rounded-[12px] border border-[#e4e9f2] p-[12px]">
              <p className="mb-[8px] truncate text-[13px] font-semibold text-[#0b1b3f]">
                {s.variant || 'Price'}
                <span className="font-normal text-[#8a95ab]"> · {s.skuCode}</span>
              </p>
              <div className={`grid gap-[8px] ${canStock ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-3'}`}>
                <label className="flex flex-col gap-[3px]">
                  <span className="text-[11.5px] font-semibold text-[#6b7891]">MRP ₹</span>
                  <input inputMode="decimal" value={s.mrp} onChange={(e) => setSku(i, { mrp: e.target.value })} className={inputClass} />
                </label>
                <label className="flex flex-col gap-[3px]">
                  <span className="text-[11.5px] font-semibold text-[#6b7891]">Selling price ₹</span>
                  <input
                    inputMode="decimal"
                    value={s.price}
                    onChange={(e) => setSku(i, { price: e.target.value })}
                    className={`${inputClass} ${num(s.price) > num(s.mrp) ? '!ring-[#f2c4bf] !bg-[#fdf1f0]' : ''}`}
                  />
                </label>
                <label className="flex flex-col gap-[3px]">
                  <span className="text-[11.5px] font-semibold text-[#6b7891]">% off</span>
                  <input
                    inputMode="numeric"
                    value={off ? String(off) : ''}
                    placeholder="0"
                    onChange={(e) => {
                      const v = Number(e.target.value.replace(/\D/g, '').slice(0, 2));
                      setSku(i, { price: v ? priceForOff(s.mrp, v) : s.mrp });
                    }}
                    className={inputClass}
                  />
                </label>
                {canStock && (
                  <div className="flex flex-col gap-[3px]">
                    <span className="text-[11.5px] font-semibold text-[#6b7891]">In stock</span>
                    <div className="flex items-center gap-[4px]">
                      <button
                        type="button"
                        aria-label="One less"
                        onClick={() => setSku(i, { stock: String(Math.max(0, num(s.stock) - 1)) })}
                        className="flex size-[36px] shrink-0 items-center justify-center rounded-[9px] ring-1 ring-inset ring-[#d7deea] hover:bg-[#f6f8fc]"
                      >
                        <Minus aria-hidden="true" className="size-[14px]" />
                      </button>
                      <input
                        inputMode="numeric"
                        value={s.stock}
                        onChange={(e) => setSku(i, { stock: e.target.value.replace(/\D/g, '') })}
                        aria-label="In stock"
                        className={`${inputClass} min-w-0 text-center`}
                      />
                      <button
                        type="button"
                        aria-label="One more"
                        onClick={() => setSku(i, { stock: String(num(s.stock) + 1) })}
                        className="flex size-[36px] shrink-0 items-center justify-center rounded-[9px] ring-1 ring-inset ring-[#d7deea] hover:bg-[#f6f8fc]"
                      >
                        <Plus aria-hidden="true" className="size-[14px]" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <p className="mt-[8px] flex flex-wrap items-center gap-x-[10px] text-[12px]">
                <span className="text-[#6b7891]">Store shows:</span>
                <span className="font-bold text-[#0b1b3f]">{num(s.price) > 0 ? formatMoney(num(s.price).toFixed(2) as Money) : '—'}</span>
                {off > 0 && (
                  <>
                    <span className="text-[#8a95ab] line-through">{formatMoney(num(s.mrp).toFixed(2) as Money)}</span>
                    <span className="font-semibold text-[#137a3f]">{off}% off</span>
                  </>
                )}
                {changed && before && (
                  <span className="text-[#9a6200]">was {formatMoney(before.sellingPrice)}</span>
                )}
                {canStock && num(s.stock) === 0 && <span className="font-semibold text-[#b42318]">Out of stock</span>}
              </p>
            </div>
          );
        })}
      </div>

      {/* Details */}
      <h3 className={sectionTitle}>Details</h3>
      {!full && !loadError ? (
        <Loading label="Loading details" />
      ) : (
        <div className="mb-[22px] flex flex-col gap-[12px]">
          <label className="flex flex-col gap-[4px]">
            <span className="text-[11.5px] font-semibold text-[#6b7891]">Product name</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} className={inputClass} />
          </label>
          <label className="flex flex-col gap-[4px]">
            <span className="flex justify-between text-[11.5px] font-semibold text-[#6b7891]">
              Description <span className="font-normal text-[#a0aabb]">{description.length}/5000</span>
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={5000}
              rows={5}
              className={`${inputClass} !h-auto py-[8px] leading-[1.5]`}
            />
          </label>
          <div className="grid grid-cols-2 gap-[10px]">
            <label className="flex flex-col gap-[4px]">
              <span className="text-[11.5px] font-semibold text-[#6b7891]">HSN code</span>
              <input value={hsn} onChange={(e) => setHsn(e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 20))} className={inputClass} />
            </label>
            <label className="flex flex-col gap-[4px]">
              <span className="text-[11.5px] font-semibold text-[#6b7891]">GST</span>
              <select value={gst} onChange={(e) => setGst(e.target.value)} className={inputClass}>
                <option value="">Category default</option>
                {GST.map((g) => (
                  <option key={g} value={g}>
                    {Number(g)}%
                  </option>
                ))}
                {gst && !GST.includes(gst) && <option value={gst}>{Number(gst)}%</option>}
              </select>
            </label>
          </div>
        </div>
      )}

      {/* Photos */}
      {full && (
        <>
          <h3 className={sectionTitle}>Photos · {photos.length}</h3>
          {photos.length === 0 ? (
            <p className="mb-[22px] text-[13px] text-[#8a95ab]">No photos.</p>
          ) : (
            <div className="mb-[22px] grid grid-cols-4 gap-[8px] md:grid-cols-6">
              {photos.map((img, i) => (
                <div key={img.id} className="group relative aspect-square overflow-hidden rounded-[10px] border border-[#eef1f6] bg-white p-[3px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" loading="lazy" className="size-full object-contain" />
                  {i === 0 && (
                    <span className="absolute left-[4px] top-[4px] rounded-[5px] bg-[#0142aa] px-[5px] py-[1px] text-[10px] font-bold text-white">Main</span>
                  )}
                  {photos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRemoved((r) => [...r, img.id])}
                      aria-label="Remove photo"
                      title="Remove photo"
                      className="absolute right-[4px] top-[4px] flex size-[24px] items-center justify-center rounded-full bg-white/95 text-[#b42318] shadow md:opacity-0 md:group-hover:opacity-100"
                    >
                      <Trash2 aria-hidden="true" className="size-[13px]" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {removed.length > 0 && (
            <button type="button" onClick={() => setRemoved([])} className="-mt-[14px] mb-[22px] text-[12.5px] font-semibold text-[#0142aa] hover:underline">
              Undo photo removal
            </button>
          )}

          {(full.specifications ?? []).length > 0 && (
            <details className="rounded-[12px] border border-[#e4e9f2] px-[14px] py-[10px]">
              <summary className="cursor-pointer text-[13px] font-semibold text-[#24324d]">
                Specifications ({full.specifications?.length})
              </summary>
              <dl className="mt-[8px] grid grid-cols-[minmax(0,40%)_1fr] gap-x-[12px] gap-y-[5px] text-[12.5px]">
                {(full.specifications ?? []).map((sp) => (
                  <div key={sp.key} className="contents">
                    <dt className="text-[#6b7891]">{sp.label}</dt>
                    <dd className="text-[#0b1b3f]">
                      {sp.value}
                      {sp.unit ? ` ${sp.unit}` : ''}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </>
      )}
    </Drawer>
  );
}
