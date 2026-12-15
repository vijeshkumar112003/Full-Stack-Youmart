'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';

// Swipe a row left to delete it (phones), like the app's inbox (ReanimatedSwipeable). A short
// swipe springs back; past the threshold the row slides away and `onDelete` runs. Vertical drags
// are left to the page so scrolling still works.
export function SwipeToDelete({
  onDelete,
  children,
  className = '',
  radius = 'rounded-[14px]',
}: {
  onDelete: () => void;
  children: ReactNode;
  className?: string;
  /** Rounding of the red panel behind, to match the row. */
  radius?: string;
}) {
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null);
  const width = useRef(1);
  const moved = useRef(false);

  const end = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    if (-dx > Math.min(120, width.current * 0.35)) {
      setLeaving(true);
      setDx(-width.current);
      setTimeout(onDelete, 180);
    } else {
      setDx(0);
    }
  };

  return (
    <div className={`relative overflow-hidden ${radius} ${className}`}>
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-end bg-[#dc2626] pr-[18px] text-white ${radius} ${dx < 0 ? '' : 'invisible'}`}
      >
        <span className="flex flex-col items-center gap-[2px] text-[11.5px] font-bold">
          <Trash2 className="size-[18px]" /> Delete
        </span>
      </div>
      <div
        style={{
          transform: `translateX(${dx}px)`,
          transition: dragging ? 'none' : 'transform 180ms ease, opacity 180ms ease',
          opacity: leaving ? 0 : 1,
          touchAction: 'pan-y',
        }}
        onPointerDown={(e) => {
          // Finger / pen only: with a mouse the row's own delete button is used instead.
          if (e.pointerType === 'mouse') return;
          start.current = { x: e.clientX, y: e.clientY, axis: null };
          width.current = e.currentTarget.offsetWidth || 1;
          moved.current = false;
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const mx = e.clientX - s.x;
          const my = e.clientY - s.y;
          if (!s.axis) {
            if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
            s.axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
            if (s.axis === 'x') {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragging(true);
            }
          }
          if (s.axis !== 'x') return;
          moved.current = true;
          setDx(Math.min(0, mx));
        }}
        onPointerUp={end}
        onPointerCancel={end}
        // A swipe is not a tap: don't open the row underneath.
        onClickCapture={(e) => {
          if (moved.current) {
            e.preventDefault();
            e.stopPropagation();
            moved.current = false;
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}
