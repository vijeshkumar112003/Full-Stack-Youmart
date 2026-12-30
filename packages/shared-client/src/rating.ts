import type { ReactionSummary, ReviewReaction } from './types';

/** The number beside the stars: "4", "4.5" (one decimal, no ".0"). */
export function ratingText(rating: number): string {
  return String(Math.round(rating * 10) / 10);
}

/** Average of a review breakdown ({"1".."5": count}); 0 when there are no reviews. */
export function breakdownAverage(breakdown: Readonly<Record<string, number>>): number {
  let sum = 0;
  let count = 0;
  for (const star of [1, 2, 3, 4, 5]) {
    const n = breakdown[String(star)] ?? 0;
    sum += star * n;
    count += n;
  }
  return count === 0 ? 0 : sum / count;
}

/** "just now", "5 min", "3 h", "2 d", then the date - for replies under a review. */
export function shortAgo(iso: string, now: number = Date.now()): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))} d`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** The counts after the caller sets (or takes back, null) their reaction - shown before the server answers. */
export function applyReaction(
  before: ReactionSummary,
  next: ReviewReaction | null,
): ReactionSummary {
  const step = (kind: ReviewReaction) =>
    (next === kind ? 1 : 0) - (before.myReaction === kind ? 1 : 0);
  return {
    likes: Math.max(0, before.likes + step('LIKE')),
    dislikes: Math.max(0, before.dislikes + step('DISLIKE')),
    myReaction: next,
  };
}
