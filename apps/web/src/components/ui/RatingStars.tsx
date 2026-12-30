import { Star } from 'lucide-react';
import { ratingText } from '@youmart/shared-client';

/** Five gold stars with part-filled ones (4.5 = four and a half). Decorative on its own. */
export function Stars({ rating, size = 16 }: { rating: number; size?: number | string }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, rating - i));
        return (
          <span key={i} className="relative size-[10px]" style={{ width: size, height: size }}>
            <Star
              className="absolute inset-0 size-[10px] fill-[#d9dee7] text-[#d9dee7]"
              style={{ width: size, height: size }}
              strokeWidth={1.8}
            />
            <span
              className="absolute inset-y-0 left-0 overflow-hidden"
              style={{ width: `${fill * 100}%` }}
            >
              <Star
                className="size-[10px] max-w-none fill-[#f5a524] text-[#f5a524]"
                style={{ width: size, height: size }}
                strokeWidth={1.8}
              />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Stars with the rating beside them in a green box ("4", "4.5"); grey stars alone when nobody has
 *  rated yet (same height either way, so cards in a row stay level). `fit`: on narrow product cards
 *  the stars shrink so the number box always fits the card. */
export function RatingStars({
  rating,
  size = 14,
  fit = false,
  className = '',
}: {
  rating: number;
  size?: number;
  fit?: boolean;
  className?: string;
}) {
  // 31px = the number box and the gap beside the stars (cqw: the width of the wrapper below).
  const star = fit ? `clamp(7px, (100cqw - 31px) / 5, ${size}px)` : size;
  const stars = (
    <span
      role="img"
      aria-label={rating > 0 ? `Rated ${ratingText(rating)} out of 5` : 'No ratings yet'}
      className={`inline-flex items-center gap-[5px] ${className}`}
      style={{ minHeight: size + 6 }}
    >
      <Stars rating={rating} size={star} />
      {rating > 0 ? (
        <span
          aria-hidden="true"
          className={`inline-flex items-center rounded-[5px] bg-[#15803d] font-ui font-bold leading-none text-white ${fit ? 'px-[4px]' : 'px-[5px]'}`}
          style={{ fontSize: Math.max(11, size * 0.8), height: size + 6 }}
        >
          {ratingText(rating)}
        </span>
      ) : null}
    </span>
  );
  return fit ? (
    <span className="block w-full leading-none [container-type:inline-size]">{stars}</span>
  ) : (
    stars
  );
}
