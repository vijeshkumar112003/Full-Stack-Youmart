import { z } from 'zod';
import { AppError } from '@youmart/errors';
import { reviewsDb } from '../db';

// Likes / dislikes on reviews, and customers' replies under them (Instagram-style: one level deep,
// a reply to a reply names the person it answers). Any signed-in customer may take part - only
// WRITING a review needs a purchase. One reaction per customer per review / reply.

const DEFAULT_AUTHOR = 'YouMart customer';
/** This many different customers reporting a reply hides it. */
const REPORTS_TO_HIDE = 3;
/** At most this many replies per customer in the window (spam brake). */
const REPLY_LIMIT = 10;
const REPLY_WINDOW_MS = 10 * 60_000;

export type Reaction = 'LIKE' | 'DISLIKE';

export const ReactionBody = z.object({ reaction: z.enum(['LIKE', 'DISLIKE']).nullable() });

export const ReplyListQuery = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const ReplyBody = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Please write a reply')
    .max(500, 'Replies can be up to 500 characters')
    .refine((v) => !/https?:\/\/|www\./i.test(v), 'Links are not allowed in replies'),
  /** The reply being answered (same review); omitted = answering the review itself. */
  replyToId: z.string().uuid().optional(),
  authorName: z.string().trim().min(1).max(60).optional(),
});
export type ReplyBody = z.infer<typeof ReplyBody>;

export interface ReactionSummary {
  likes: number;
  dislikes: number;
  /** The caller's own reaction (null = none, or signed out). */
  myReaction: Reaction | null;
}

export interface ReviewSocial extends ReactionSummary {
  replyCount: number;
}

export interface ReplyView extends ReactionSummary {
  id: string;
  author: string;
  replyToName: string | null;
  body: string;
  /** Written by the caller (they may delete it). */
  mine: boolean;
  createdAt: string;
}

const VALUE: Record<Reaction, number> = { LIKE: 1, DISLIKE: -1 };
const reactionOf = (value: number | undefined): Reaction | null =>
  value === undefined ? null : value > 0 ? 'LIKE' : 'DISLIKE';

const VISIBLE = { deletedAt: null, hiddenAt: null } as const;

/** Nobody may pose as the shop in a public thread. */
export function publicAuthor(name: string | undefined): string {
  if (!name || /you\s*mart|admin|support|official/i.test(name)) return DEFAULT_AUTHOR;
  return name;
}

function tally(
  rows: readonly { id: string; value: number; count: number }[],
  mine: readonly { id: string; value: number }[],
): (id: string) => ReactionSummary {
  const likes = new Map<string, number>();
  const dislikes = new Map<string, number>();
  for (const row of rows) (row.value > 0 ? likes : dislikes).set(row.id, row.count);
  const own = new Map(mine.map((row) => [row.id, row.value]));
  return (id) => ({
    likes: likes.get(id) ?? 0,
    dislikes: dislikes.get(id) ?? 0,
    myReaction: reactionOf(own.get(id)),
  });
}

/** Likes, dislikes, the caller's own reaction and the number of replies for these reviews. */
export async function reviewSocial(
  reviewIds: string[],
  userId: string | null,
): Promise<(id: string) => ReviewSocial> {
  if (reviewIds.length === 0) {
    return () => ({ likes: 0, dislikes: 0, myReaction: null, replyCount: 0 });
  }
  const [counts, mine, replies] = await Promise.all([
    reviewsDb.reviewReaction.groupBy({
      by: ['reviewId', 'value'],
      where: { reviewId: { in: reviewIds } },
      _count: { _all: true },
    }),
    userId
      ? reviewsDb.reviewReaction.findMany({ where: { userId, reviewId: { in: reviewIds } } })
      : [],
    reviewsDb.reviewReply.groupBy({
      by: ['reviewId'],
      where: { reviewId: { in: reviewIds }, ...VISIBLE },
      _count: { _all: true },
    }),
  ]);
  const summary = tally(
    counts.map((c) => ({ id: c.reviewId, value: c.value, count: c._count._all })),
    mine.map((m) => ({ id: m.reviewId, value: m.value })),
  );
  const replyCounts = new Map(replies.map((r) => [r.reviewId, r._count._all]));
  return (id) => ({ ...summary(id), replyCount: replyCounts.get(id) ?? 0 });
}

async function replySummaries(
  replyIds: string[],
  userId: string | null,
): Promise<(id: string) => ReactionSummary> {
  if (replyIds.length === 0) return tally([], []);
  const [counts, mine] = await Promise.all([
    reviewsDb.reviewReplyReaction.groupBy({
      by: ['replyId', 'value'],
      where: { replyId: { in: replyIds } },
      _count: { _all: true },
    }),
    userId
      ? reviewsDb.reviewReplyReaction.findMany({ where: { userId, replyId: { in: replyIds } } })
      : [],
  ]);
  return tally(
    counts.map((c) => ({ id: c.replyId, value: c.value, count: c._count._all })),
    mine.map((m) => ({ id: m.replyId, value: m.value })),
  );
}

async function assertReview(id: string): Promise<{ authorName: string | null }> {
  const review = await reviewsDb.review.findFirst({
    where: { id, status: 'PUBLISHED', deletedAt: null },
    select: { authorName: true },
  });
  if (!review) throw new AppError('NOT_FOUND', 404, 'Review not found');
  return review;
}

async function visibleReply(id: string) {
  const reply = await reviewsDb.reviewReply.findFirst({ where: { id, ...VISIBLE } });
  if (!reply) throw new AppError('NOT_FOUND', 404, 'Reply not found');
  return reply;
}

/** PUT /catalog/reviews/:id/reaction - like, dislike or take it back (null). */
export async function reactToReview(
  userId: string,
  reviewId: string,
  reaction: Reaction | null,
): Promise<ReviewSocial> {
  await assertReview(reviewId);
  if (reaction) {
    const value = VALUE[reaction];
    await reviewsDb.reviewReaction.upsert({
      where: { reviewId_userId: { reviewId, userId } },
      create: { reviewId, userId, value },
      update: { value },
    });
  } else {
    await reviewsDb.reviewReaction.deleteMany({ where: { reviewId, userId } });
  }
  return (await reviewSocial([reviewId], userId))(reviewId);
}

/** PUT /catalog/review-replies/:id/reaction */
export async function reactToReply(
  userId: string,
  replyId: string,
  reaction: Reaction | null,
): Promise<ReactionSummary> {
  await visibleReply(replyId);
  if (reaction) {
    const value = VALUE[reaction];
    await reviewsDb.reviewReplyReaction.upsert({
      where: { replyId_userId: { replyId, userId } },
      create: { replyId, userId, value },
      update: { value },
    });
  } else {
    await reviewsDb.reviewReplyReaction.deleteMany({ where: { replyId, userId } });
  }
  return (await replySummaries([replyId], userId))(replyId);
}

/** GET /catalog/reviews/:id/replies - oldest first, like a conversation. */
export async function listReplies(
  reviewId: string,
  userId: string | null,
  raw: unknown,
): Promise<{ items: ReplyView[]; total: number; page: number; perPage: number }> {
  const { page, limit } = ReplyListQuery.parse(raw);
  await assertReview(reviewId);
  const where = { reviewId, ...VISIBLE };
  const [rows, total] = await Promise.all([
    reviewsDb.reviewReply.findMany({
      where,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    reviewsDb.reviewReply.count({ where }),
  ]);
  const summary = await replySummaries(
    rows.map((r) => r.id),
    userId,
  );
  return {
    items: rows.map((r) => ({
      id: r.id,
      author: r.authorName,
      replyToName: r.replyToName,
      body: r.body,
      mine: r.userId === userId,
      createdAt: r.createdAt.toISOString(),
      ...summary(r.id),
    })),
    total,
    page,
    perPage: limit,
  };
}

/** POST /catalog/reviews/:id/replies */
export async function addReply(
  userId: string,
  reviewId: string,
  input: ReplyBody,
): Promise<ReplyView> {
  await assertReview(reviewId);
  let replyToName: string | null = null;
  if (input.replyToId) {
    const parent = await visibleReply(input.replyToId);
    if (parent.reviewId !== reviewId) throw new AppError('NOT_FOUND', 404, 'Reply not found');
    replyToName = parent.authorName;
  }
  const recent = await reviewsDb.reviewReply.count({
    where: { userId, createdAt: { gt: new Date(Date.now() - REPLY_WINDOW_MS) } },
  });
  if (recent >= REPLY_LIMIT) {
    throw new AppError(
      'RATE_LIMITED',
      429,
      'You are replying too fast. Please wait a few minutes.',
    );
  }
  const row = await reviewsDb.reviewReply.create({
    data: {
      reviewId,
      userId,
      replyToName,
      authorName: publicAuthor(input.authorName),
      body: input.body,
    },
  });
  return {
    id: row.id,
    author: row.authorName,
    replyToName: row.replyToName,
    body: row.body,
    mine: true,
    createdAt: row.createdAt.toISOString(),
    likes: 0,
    dislikes: 0,
    myReaction: null,
  };
}

/** DELETE /catalog/review-replies/:id - the caller's own reply. */
export async function deleteReply(userId: string, replyId: string): Promise<void> {
  const { count } = await reviewsDb.reviewReply.updateMany({
    where: { id: replyId, userId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  if (count === 0) throw new AppError('NOT_FOUND', 404, 'Reply not found');
}

/** POST /catalog/review-replies/:id/report - once per customer; enough reports hide the reply. */
export async function reportReply(userId: string, replyId: string): Promise<void> {
  const reply = await visibleReply(replyId);
  if (reply.userId === userId) {
    throw new AppError('FORBIDDEN', 403, 'You cannot report your own reply');
  }
  await reviewsDb.reviewReplyReport.upsert({
    where: { replyId_userId: { replyId, userId } },
    create: { replyId, userId },
    update: {},
  });
  const reports = await reviewsDb.reviewReplyReport.count({ where: { replyId } });
  if (reports >= REPORTS_TO_HIDE) {
    await reviewsDb.reviewReply.update({ where: { id: replyId }, data: { hiddenAt: new Date() } });
  }
}

/** Account deletion: the customer's replies, reactions and reports go with the account. */
export async function eraseReviewSocial(userId: string): Promise<void> {
  await reviewsDb.$transaction([
    reviewsDb.reviewReply.deleteMany({ where: { userId } }),
    reviewsDb.reviewReaction.deleteMany({ where: { userId } }),
    reviewsDb.reviewReplyReaction.deleteMany({ where: { userId } }),
    reviewsDb.reviewReplyReport.deleteMany({ where: { userId } }),
  ]);
}
