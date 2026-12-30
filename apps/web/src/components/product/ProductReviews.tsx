'use client';

import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ApiError,
  loginHref,
  productHref,
  type MyReview,
  breakdownAverage,
  type ListedReview,
  type Review,
  type ReviewPage,
} from '@youmart/shared-client';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { RatingStars } from '@/components/ui/RatingStars';
import { ReviewSocial } from './ReviewSocial';

const PER_PAGE = 10;

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

export interface ProductReviewsState {
  reviews: ListedReview[];
  total: number;
  /** Reviews per star ("1".."5") over all of them; null until loaded. */
  breakdown: ReviewPage['breakdown'] | null;
  hasMore: boolean;
  failed: boolean;
  loadMore: () => void;
  refresh: () => void;
}

/** GET /api/catalog/products/:slug/reviews (published reviews, newest first). */
export function useProductReviews(slug: string): ProductReviewsState {
  const session = useSession();
  const userId = session.status === 'authenticated' ? session.user.id : null;
  const [pages, setPages] = useState<ReviewPage[]>([]);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(
    async (page: number) => {
      try {
        const result = await api.catalog.listReviews(slug, { page, limit: PER_PAGE });
        setPages((current) => (page === 1 ? [result] : [...current, result]));
        setFailed(false);
      } catch {
        setFailed(true);
      }
    },
    [slug],
  );

  useEffect(() => {
    void load(1);
    // Again once signed in (or out): each review then carries the shopper's own like / dislike.
  }, [load, version, userId]);

  const last = pages[pages.length - 1];
  const reviews = pages.flatMap((page) => page.items);
  return {
    reviews,
    total: last?.total ?? 0,
    breakdown: last?.breakdown ?? null,
    hasMore: last ? reviews.length < last.total : false,
    failed,
    loadMore: () => last && void load(last.page + 1),
    refresh: () => setVersion((v) => v + 1),
  };
}

export function ReviewList({ state, slug }: { state: ProductReviewsState; slug: string }) {
  if (state.failed && state.reviews.length === 0) {
    return (
      <p className="mb-[16px] lg:mb-[32px] font-ui text-[16px] text-ink-body">
        We could not load the reviews.{' '}
        <button type="button" onClick={state.refresh} className="text-brand hover:underline">
          Try again
        </button>
      </p>
    );
  }
  if (!state.breakdown) return <div aria-busy="true" className="min-h-[120px]" />;
  if (state.reviews.length === 0) {
    return (
      <p className="mb-[16px] lg:mb-[32px] font-ui text-[16px] leading-[25.6px] text-ink-body">
        There are no reviews yet.
      </p>
    );
  }
  const average = breakdownAverage(state.breakdown ?? {});
  return (
    <>
      <p className="mb-[12px] flex flex-wrap items-center gap-x-[8px] font-ui text-[14px] text-ink-muted">
        <RatingStars rating={average} size={20} />
        out of 5 · {state.total} {state.total === 1 ? 'review' : 'reviews'}
      </p>
      <ol>
        {state.reviews.map((review) => (
          <li key={review.id} className="mb-[16px] lg:mb-[32px] flex">
            <Image
              src="/placeholders/avatar.svg"
              alt=""
              width={58}
              height={58}
              unoptimized
              className="size-[40px] shrink-0 rounded-full md:size-[57.6px]"
            />
            <div className="ml-[12px] min-w-0 flex-1 rounded-[4px] border border-catalog-reviewBorder p-[15px] md:ml-[20px]">
              <RatingStars rating={review.rating} size={16} />
              <p className="mt-[4px] font-ui text-[16px] leading-[25.6px] text-catalog-reviewMeta md:text-[19.2px]">
                <strong className="font-medium">{review.author} </strong>
                {review.verifiedPurchase && <em>(verified owner)</em>}{' '}
                <span aria-hidden="true">&ndash;</span>{' '}
                <time dateTime={review.createdAt} className="pl-[7px] text-[14px]">
                  {dateFormat.format(new Date(review.createdAt))}
                </time>
              </p>
              {review.title && (
                <p className="mt-[7.2px] font-sans text-[16px] font-bold leading-[25.6px] text-ink-body">
                  {review.title}
                </p>
              )}
              <p className="mt-[7.2px] whitespace-pre-line break-words font-sans text-[16px] leading-[25.6px] text-ink-body">
                {review.body}
              </p>
              <ReviewSocial review={review} slug={slug} />
            </div>
          </li>
        ))}
      </ol>
      {state.hasMore && (
        <p className="mb-[16px] lg:mb-[32px]">
          <button
            type="button"
            onClick={state.loadMore}
            className="font-ui text-[16px] font-semibold text-brand hover:underline"
          >
            Show more reviews
          </button>
        </p>
      )}
    </>
  );
}

const BOX = 'rounded-[20px] border border-brand-popup-border bg-white p-[16px] shadow-rail-card md:p-[22px] lg:rounded-[24px]';
const BOX_TITLE = 'font-ui text-[18px] font-bold leading-[1.3] text-heading';
const COPY = 'mt-[6px] font-ui text-[14.5px] leading-[1.55] text-ink-body';
const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/**
 * "Add a review": signed-in customers who bought the product (POST .../reviews checks the purchase
 * server-side; one review per customer, re-submitting edits it).
 */
export function ReviewForm({
  slug,
  title,
  onSaved,
}: {
  slug: string;
  title: string;
  onSaved: () => void;
}) {
  const session = useSession();
  const [mine, setMine] = useState<MyReview | null>(null);
  const [failed, setFailed] = useState(false);
  const userId = session.status === 'authenticated' ? session.user.id : null;

  useEffect(() => {
    setMine(null);
    setFailed(false);
    if (!userId) return;
    let active = true;
    api.catalog
      .myReview(slug)
      .then((result) => active && setMine(result))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [slug, userId]);

  if (session.status === 'loading') return null;
  if (session.status === 'anonymous') {
    return (
      <div className={BOX}>
        <h3 className={BOX_TITLE}>Add a review</h3>
        <p className={COPY}>Only customers who have bought this product can leave a review.</p>
        <Link
          href={loginHref(productHref(slug))}
          className="mt-[12px] inline-flex h-[44px] items-center rounded-[14px] bg-brand px-[22px] font-ui text-[14.5px] font-bold text-white hover:bg-[#013a96]"
        >
          Log in to review
        </Link>
      </div>
    );
  }
  if (failed) {
    return (
      <div className={BOX}>
        <h3 className={BOX_TITLE}>Add a review</h3>
        <p className={COPY}>We could not check your purchase. Please refresh the page.</p>
      </div>
    );
  }
  if (!mine) return <div aria-busy="true" className="min-h-[120px]" />;
  if (!mine.canReview) {
    return (
      <div className={BOX}>
        <h3 className={BOX_TITLE}>Add a review</h3>
        <p className={COPY}>
          Only logged in customers who have purchased this product may leave a review.
        </p>
      </div>
    );
  }
  return (
    <ReviewEditor
      slug={slug}
      title={title}
      existing={mine.review}
      defaultName={session.user.name ?? ''}
      onSaved={(review) => {
        setMine({ canReview: true, review });
        onSaved();
      }}
    />
  );
}

function ReviewEditor({
  slug,
  title,
  existing,
  defaultName,
  onSaved,
}: {
  slug: string;
  title: string;
  existing: Review | null;
  defaultName: string;
  onSaved: (review: Review) => void;
}) {
  const id = useId();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [heading, setHeading] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [name, setName] = useState(existing?.author ?? defaultName);
  const [errors, setErrors] = useState<Partial<Record<'rating' | 'body' | 'name', string>>>({});
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (rating < 1) found.rating = 'Please select a rating.';
    if (body.trim().length < 10) found.body = 'Please write at least 10 characters.';
    if (name.trim().length > 60) found.name = 'Please keep your name under 60 characters.';
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;
    setPending(true);
    try {
      const saved = await api.catalog.submitReview(slug, {
        rating,
        body: body.trim(),
        ...(heading.trim() ? { title: heading.trim() } : {}),
        ...(name.trim() ? { authorName: name.trim() } : {}),
      });
      setStatus({
        ok: true,
        text: existing
          ? 'Your review has been updated.'
          : 'Thank you! Your review has been published.',
      });
      onSaved(saved);
    } catch (error) {
      setStatus({
        ok: false,
        text:
          error instanceof ApiError && [400, 403, 409, 429].includes(error.status)
            ? error.message
            : 'We could not save your review. Please try again.',
      });
    } finally {
      setPending(false);
    }
  };

  const field =
    'w-full rounded-[14px] border border-brand-popup-border bg-white px-[14px] py-[12px] font-ui text-[15px] text-ink-input placeholder:text-ink-placeholder focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';
  const label = 'mb-[6px] block font-ui text-[13.5px] font-semibold text-ink-muted';
  const error = 'mt-[5px] block font-ui text-[12.5px] font-semibold text-woo-error';

  return (
    <div className={BOX}>
      <h3 className={BOX_TITLE}>{existing ? 'Edit your review' : 'Rate this product'}</h3>
      <p className="mt-[2px] font-ui text-[13.5px] text-ink-muted">Share what you liked - it helps other shoppers choose.</p>
      <form onSubmit={onSubmit} noValidate className="mt-[14px] flex flex-col gap-[14px] font-ui text-ink-body">
        <div className="rounded-[16px] bg-[#f8faff] px-[14px] py-[12px]">
          <div
            role="radiogroup"
            aria-label={`Your rating for ${title}`}
            aria-describedby={errors.rating ? `${id}-rating-error` : undefined}
            className="flex items-center gap-[4px]"
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} of 5 stars`}
                onClick={() => setRating(value)}
                className={`text-[36px] leading-none transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  value <= rating ? 'text-[#f59e0b]' : 'text-[#d6dbe4]'
                }`}
              >
                &#9733;
              </button>
            ))}
            <span className={`ml-[10px] text-[15px] font-bold ${rating ? 'text-heading' : 'text-ink-muted'}`}>
              {rating ? RATING_WORDS[rating] : 'Tap a star'}
            </span>
          </div>
          {errors.rating && (
            <span id={`${id}-rating-error`} className={error}>
              {errors.rating}
            </span>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-title`} className={label}>
            Title <span className="font-normal">(optional)</span>
          </label>
          <input
            id={`${id}-title`}
            value={heading}
            maxLength={120}
            placeholder="Sum it up in a few words"
            onChange={(e) => setHeading(e.target.value)}
            className={`${field} h-[48px]`}
          />
        </div>
        <div>
          <label htmlFor={`${id}-comment`} className={label}>
            Your review
          </label>
          <textarea
            id={`${id}-comment`}
            rows={4}
            maxLength={2000}
            value={body}
            placeholder="What did you like or dislike? How did you use it?"
            onChange={(e) => setBody(e.target.value)}
            aria-invalid={Boolean(errors.body)}
            aria-describedby={errors.body ? `${id}-comment-error` : undefined}
            className={`${field} min-h-[110px] resize-y ${errors.body ? 'border-woo-error' : ''}`}
          />
          <span className="mt-[4px] flex justify-between text-[12px] text-ink-muted">
            <span>{errors.body ? <span id={`${id}-comment-error`} className="font-semibold text-woo-error">{errors.body}</span> : 'At least 10 characters'}</span>
            <span>{body.length}/2000</span>
          </span>
        </div>
        <div className="md:max-w-[50%]">
          <label htmlFor={`${id}-author`} className={label}>
            Name shown with your review
          </label>
          <input
            id={`${id}-author`}
            autoComplete="name"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${id}-author-error` : undefined}
            className={`${field} h-[48px]`}
          />
          {errors.name && (
            <span id={`${id}-author-error`} className={error}>
              {errors.name}
            </span>
          )}
        </div>
        <button
          type="submit"
          disabled={pending}
          className="h-[52px] w-full rounded-[16px] bg-brand font-ui text-[16px] font-bold text-white shadow-[0_8px_16px_rgba(1,66,170,0.25)] transition-colors hover:bg-[#013a96] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 md:w-auto md:px-[40px]"
        >
          {pending ? 'Submitting\u2026' : existing ? 'Update review' : 'Submit review'}
        </button>
        {status ? (
          <p
            role="status"
            className={`rounded-[14px] px-[14px] py-[10px] text-[14px] font-semibold ${status.ok ? 'bg-[#e8f8ee] text-[#15803d]' : 'bg-[#fdf0f0] text-woo-error'}`}
          >
            {status.text}
          </p>
        ) : null}
      </form>
    </div>
  );
}
