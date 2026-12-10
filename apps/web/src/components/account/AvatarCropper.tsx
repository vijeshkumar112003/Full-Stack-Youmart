'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Loader2, Minus, Move, Plus, X } from 'lucide-react';
import { BTN_PRIMARY, BTN_SECONDARY } from './ui';

/** On-screen size of the square crop area (the circle inside it is the saved photo). */
const VIEW = 280;
const MAX_ZOOM = 4;

type Point = { x: number; y: number };

/**
 * Profile photo cropper: the picked image under a round mask - drag (mouse or finger) to move it,
 * zoom with the slider, the +/- buttons, the mouse wheel or the arrow keys - then save a square
 * JPEG of exactly what is inside the circle. No library; canvas only.
 */
export function AvatarCropper({
  file,
  outSize,
  onCancel,
  onSave,
}: {
  file: File;
  /** Longest side of the saved square, in pixels. */
  outSize: number;
  onCancel: () => void;
  /** Receives the cropped image as a JPEG data URL; throw to show an error and stay open. */
  onSave: (dataUrl: string) => Promise<void>;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [src, setSrc] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState<Point>({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drag = useRef<{ id: number; start: Point; from: Point } | null>(null);

  useEffect(() => {
    let active = true; // a superseded load (new file, or the dialog closed) must not report back
    const url = URL.createObjectURL(file);
    setSrc(url);
    setImg(null);
    setError(null);
    setZoom(1);
    setPos({ x: 0, y: 0 });
    const el = new Image();
    el.onload = () => {
      if (active) setImg(el);
    };
    el.onerror = () => {
      if (active) setError('That file couldn’t be opened. Try a JPG or PNG photo.');
    };
    el.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Lock the page behind the dialog and close on Escape.
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onCancel, saving]);

  // Scale at zoom 1: the shorter side of the photo exactly fills the crop area.
  const base = img ? VIEW / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const scale = base * zoom;

  /** Keeps the photo covering the whole crop area (no empty corners). */
  const clamp = useCallback(
    (p: Point, z: number): Point => {
      if (!img) return p;
      const s = base * z;
      const mx = Math.max(0, (img.naturalWidth * s - VIEW) / 2);
      const my = Math.max(0, (img.naturalHeight * s - VIEW) / 2);
      return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
    },
    [img, base],
  );

  const setZoomClamped = (z: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, z));
    setZoom(next);
    setPos((p) => clamp(p, next));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!img) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, start: { x: e.clientX, y: e.clientY }, from: pos };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    setPos(clamp({ x: d.from.x + e.clientX - d.start.x, y: d.from.y + e.clientY - d.start.y }, zoom));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 10;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: step, y: 0 },
      ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      setPos((p) => clamp({ x: p.x + m.x, y: p.y + m.y }, zoom));
    } else if (e.key === '+' || e.key === '=') {
      setZoomClamped(zoom + 0.1);
    } else if (e.key === '-') {
      setZoomClamped(zoom - 0.1);
    }
  };

  const save = async () => {
    if (!img) return;
    setSaving(true);
    setError(null);
    try {
      // The part of the original photo that sits inside the crop area.
      const srcSide = VIEW / scale;
      const sx = img.naturalWidth / 2 - pos.x / scale - srcSide / 2;
      const sy = img.naturalHeight / 2 - pos.y / scale - srcSide / 2;
      const out = Math.max(64, Math.min(outSize, Math.round(srcSide)));
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = out;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No canvas');
      ctx.fillStyle = '#ffffff'; // transparent PNGs get a white background, not black
      ctx.fillRect(0, 0, out, out);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, srcSide, srcSide, 0, 0, out, out);
      await onSave(canvas.toDataURL('image/jpeg', 0.88));
    } catch (err) {
      setError(err instanceof Error && err.message !== 'No canvas' ? err.message : 'Couldn’t save the photo. Please try again.');
      setSaving(false);
    }
  };

  const width = img ? img.naturalWidth * scale : VIEW;
  const height = img ? img.naturalHeight * scale : VIEW;

  return (
    <div
      className="fixed inset-0 z-[210] flex items-end justify-center bg-[#0f172a]/60 p-[12px] backdrop-blur-[2px] md:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-crop-title"
    >
      <div className="w-full max-w-[380px] overflow-hidden rounded-[20px] bg-white font-ui shadow-[0_30px_80px_rgba(15,23,42,0.35)]">
        <div className="flex items-center justify-between border-b border-catalog-rule px-[18px] py-[14px]">
          <h2 id="avatar-crop-title" className="text-[17px] font-bold text-heading">
            Adjust your photo
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label="Cancel"
            className="flex size-[32px] items-center justify-center rounded-full text-ink-muted hover:bg-brand-popup-bg hover:text-heading"
          >
            <X aria-hidden="true" className="size-[18px]" />
          </button>
        </div>

        <div className="px-[18px] pt-[16px]">
          <div
            role="application"
            aria-label="Photo crop area. Drag or use the arrow keys to move, plus and minus to zoom."
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={(e) => setZoomClamped(zoom - e.deltaY * 0.0015)}
            onKeyDown={onKeyDown}
            className="relative mx-auto cursor-grab touch-none select-none overflow-hidden rounded-[16px] bg-[#e8edf6] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand active:cursor-grabbing"
            style={{ width: VIEW, height: VIEW }}
          >
            {src && img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none"
                style={{ width, height, left: (VIEW - width) / 2 + pos.x, top: (VIEW - height) / 2 + pos.y }}
              />
            ) : !error ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <Loader2 aria-hidden="true" className="size-[24px] animate-spin text-brand" />
              </span>
            ) : null}
            {/* Dims everything outside the circle that becomes the profile photo. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(15,23,42,0.55)] ring-2 ring-white/90"
            />
          </div>
          <p className="mt-[8px] flex items-center justify-center gap-[6px] text-[12.5px] text-ink-muted">
            <Move aria-hidden="true" className="size-[13px]" /> Drag to position, zoom to fit
          </p>

          <div className="mt-[12px] flex items-center gap-[10px]">
            <button
              type="button"
              onClick={() => setZoomClamped(zoom - 0.2)}
              disabled={!img || zoom <= 1}
              aria-label="Zoom out"
              className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-catalog-rule text-heading disabled:opacity-40"
            >
              <Minus aria-hidden="true" className="size-[16px]" />
            </button>
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!img}
              onChange={(e) => setZoomClamped(Number(e.target.value))}
              aria-label="Zoom"
              className="h-[4px] flex-1 cursor-pointer accent-brand"
            />
            <button
              type="button"
              onClick={() => setZoomClamped(zoom + 0.2)}
              disabled={!img || zoom >= MAX_ZOOM}
              aria-label="Zoom in"
              className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-catalog-rule text-heading disabled:opacity-40"
            >
              <Plus aria-hidden="true" className="size-[16px]" />
            </button>
          </div>

          {error ? (
            <p role="alert" className="mt-[10px] rounded-[10px] bg-[#fdecea] px-[12px] py-[8px] text-[13px] text-[#b3261e]">
              {error}
            </p>
          ) : null}
        </div>

        <div className="mt-[16px] flex gap-[10px] border-t border-catalog-rule px-[18px] py-[14px]">
          <button type="button" onClick={onCancel} disabled={saving} className={`${BTN_SECONDARY} flex-1`}>
            Cancel
          </button>
          <button type="button" onClick={() => void save()} disabled={!img || saving} className={`${BTN_PRIMARY} flex-1`}>
            {saving ? <Loader2 aria-hidden="true" className="size-[16px] animate-spin" /> : null}
            Save photo
          </button>
        </div>
      </div>
    </div>
  );
}
