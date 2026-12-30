'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, ThumbsDown, ThumbsUp } from 'lucide-react';
import {
  ApiError,
  applyReaction,
  loginHref,
  productHref,
  shortAgo,
  type ListedReview,
  type ReactionSummary,
  type ReviewReaction,
  type ReviewReply,
} from '@youmart/shared-client';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

const MAX_REPLY = 500;
const REPLIES_PER_PAGE = 20;
const TEXT_BUTTON = 'font-semibold text-ink-muted hover:text-brand focus-visible:text-brand';

/** Like / dislike with counts: shows at once, then takes the server's numbers (or undoes). */
function useReaction(
  initial: ReactionSummary,
  send: (reaction: ReviewReaction | null) => Promise<ReactionSummary>,
  requireLogin: () => boolean,
) {
  const [value, setValue] = useState<ReactionSummary>(initial);
  const busy = useRef(false);
  const { likes, dislikes, myReaction } = initial;
  // The list was loaded again (e.g. signed in meanwhile): take its numbers.
  useEffect(() => setValue({ likes, dislikes, myReaction }), [likes, dislikes, myReaction]);

  const react = async (pressed: ReviewReaction) => {
    if (!requireLogin() || busy.current) return;
    busy.current = true;
    const before = value;
    const next = before.myReaction === pressed ? null : pressed;
    setValue(applyReaction(before, next));
    try {
      const saved = await send(next);
      setValue({ likes: saved.likes, dislikes: saved.dislikes, myReaction: saved.myReaction });
    } catch {
      setValue(before);
    } finally {
      busy.current = false;
    }
  };
  return { value, react };
}

function ReactionButtons({
  value,
  onReact,
  what,
  small = false,
}: {
  value: ReactionSummary;
  onReact: (reaction: ReviewReaction) => void;
  /** "review" / "reply", for screen readers. */
  what: string;
  small?: boolean;
}) {
  const icon = small ? 'size-[14px]' : 'size-[16px]';
  const base = `inline-flex items-center gap-[5px] rounded-[8px] font-semibold tabular-nums transition-colors ${
    small ? 'h-[26px] px-[6px]' : 'h-[32px] px-[10px] bg-[#f3f6fb]'
  }`;
  const liked = value.myReaction === 'LIKE';
  const disliked = value.myReaction === 'DISLIKE';
  return (
    <>
      <button
        type="button"
        aria-pressed={liked}
        aria-label={`Like this ${what}, ${value.likes} ${value.likes === 1 ? 'like' : 'likes'}`}
        onClick={() => onReact('LIKE')}
        className={`${base} ${liked ? 'text-brand' : 'text-ink-muted hover:text-brand'}`}
      >
        <ThumbsUp aria-hidden="true" className={`${icon} ${liked ? 'fill-brand' : ''}`} />
        {value.likes}
      </button>
      <button
        type="button"
        aria-pressed={disliked}
        aria-label={`Dislike this ${what}, ${value.dislikes} ${value.dislikes === 1 ? 'dislike' : 'dislikes'}`}
        onClick={() => onReact('DISLIKE')}
        className={`${base} ${disliked ? 'text-[#e11d48]' : 'text-ink-muted hover:text-[#e11d48]'}`}
      >
        <ThumbsDown aria-hidden="true" className={`${icon} ${disliked ? 'fill-[#e11d48]' : ''}`} />
        {value.dislikes}
      </button>
    </>
  );
}

function ReplyRow({
  reply,
  requireLogin,
  onReply,
  onGone,
}: {
  reply: ReviewReply;
  requireLogin: () => boolean;
  onReply: () => void;
  /** Deleted by its author (true) or reported by the reader (false). */
  onGone: (deleted: boolean) => void;
}) {
  const { value, react } = useReaction(
    reply,
    (reaction) => api.catalog.reactToReply(reply.id, reaction),
    requireLogin,
  );
  const [failed, setFailed] = useState(false);
  const act = async (call: () => Promise<void>, deleted: boolean) => {
    setFailed(false);
    try {
      await call();
      onGone(deleted);
    } catch {
      setFailed(true);
    }
  };
  return (
    <li className="flex gap-[8px]">
      <span
        aria-hidden="true"
        className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-[#dbe6fb] text-[12px] font-bold text-brand"
      >
        {reply.author.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words text-[13.5px] leading-[1.45] text-ink-body">
          <strong className="font-bold text-heading">{reply.author}</strong>{' '}
          {reply.replyToName ? <span className="text-brand">@{reply.replyToName} </span> : null}
          <span className="whitespace-pre-line">{reply.body}</span>
        </p>
        <div className="-ml-[6px] mt-[1px] flex flex-wrap items-center gap-x-[6px] text-[12px]">
          <ReactionButtons value={value} onReact={(r) => void react(r)} what="reply" small />
          <button type="button" onClick={onReply} className={`px-[4px] ${TEXT_BUTTON}`}>
            Reply
          </button>
          {reply.mine ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Delete your reply?'))
                  void act(() => api.catalog.deleteReply(reply.id), true);
              }}
              className={`px-[4px] ${TEXT_BUTTON}`}
            >
              Delete
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (requireLogin() && window.confirm('Report this reply as spam or abuse?'))
                  void act(() => api.catalog.reportReply(reply.id), false);
              }}
              className={`px-[4px] ${TEXT_BUTTON}`}
            >
              Report
            </button>
          )}
          <time dateTime={reply.createdAt} className="px-[4px] text-ink-muted">
            {shortAgo(reply.createdAt)}
          </time>
          {failed ? <span className="text-woo-error">Please try again.</span> : null}
        </div>
      </div>
    </li>
  );
}

/**
 * Under a review: like / dislike, and the replies (Instagram-style - one level, a reply to a reply
 * names the person). Everyone can read; taking part needs a login.
 */
export function ReviewSocial({ review, slug }: { review: ListedReview; slug: string }) {
  const id = useId();
  const router = useRouter();
  const session = useSession();
  const signedIn = session.status === 'authenticated';
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<ReviewReply[] | null>(null);
  const [total, setTotal] = useState(review.replyCount);
  const [replyTo, setReplyTo] = useState<ReviewReply | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const requireLogin = () => {
    if (signedIn) return true;
    if (session.status !== 'loading') router.push(loginHref(productHref(slug)));
    return false;
  };
  const { value, react } = useReaction(
    review,
    (reaction) => api.catalog.reactToReview(review.id, reaction),
    requireLogin,
  );

  const load = async (page: number) => {
    setError(null);
    try {
      const result = await api.catalog.listReplies(review.id, { page, limit: REPLIES_PER_PAGE });
      setReplies((current) => {
        const known = page === 1 ? [] : (current ?? []);
        const seen = new Set(known.map((r) => r.id));
        return [...known, ...result.items.filter((r) => !seen.has(r.id))];
      });
      setTotal(result.total);
    } catch {
      setError('We could not load the replies. Please try again.');
    }
  };

  const toggle = () => {
    if (!open) void load(1);
    setOpen(!open);
  };

  const answer = (target: ReviewReply) => {
    if (!requireLogin()) return;
    setReplyTo(target);
    input.current?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || busy || !requireLogin()) return;
    setBusy(true);
    setError(null);
    try {
      const name = session.status === 'authenticated' ? session.user.name?.trim().slice(0, 60) : '';
      const saved = await api.catalog.addReply(review.id, {
        body,
        ...(replyTo ? { replyToId: replyTo.id } : {}),
        ...(name ? { authorName: name } : {}),
      });
      setReplies((current) => [...(current ?? []), saved]);
      setTotal((n) => n + 1);
      setText('');
      setReplyTo(null);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 429
          ? e.message
          : e instanceof ApiError && e.status === 400
            ? 'Please write up to 500 characters, without web links.'
            : 'We could not post your reply. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-[10px] font-ui">
      <div className="flex flex-wrap items-center gap-[8px] text-[13px]">
        <ReactionButtons value={value} onReact={(r) => void react(r)} what="review" />
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={`${id}-replies`}
          className="inline-flex h-[32px] items-center gap-[5px] rounded-[8px] bg-[#f3f6fb] px-[10px] font-semibold text-ink-muted hover:text-brand"
        >
          <MessageCircle aria-hidden="true" className="size-[16px]" />
          {total === 0 ? 'Reply' : `${total} ${total === 1 ? 'reply' : 'replies'}`}
        </button>
      </div>

      {open ? (
        <div id={`${id}-replies`} className="mt-[10px] border-l-2 border-[#e6ecf5] pl-[12px]">
          {replies && replies.length > 0 ? (
            <ul className="space-y-[10px]">
              {replies.map((reply) => (
                <ReplyRow
                  key={reply.id}
                  reply={reply}
                  requireLogin={requireLogin}
                  onReply={() => answer(reply)}
                  onGone={() => {
                    setReplies((current) => (current ?? []).filter((r) => r.id !== reply.id));
                    setTotal((n) => Math.max(0, n - 1));
                    if (replyTo?.id === reply.id) setReplyTo(null);
                  }}
                />
              ))}
            </ul>
          ) : null}
          {replies && replies.length < total ? (
            <button
              type="button"
              onClick={() => void load(Math.floor(replies.length / REPLIES_PER_PAGE) + 1)}
              className="mt-[8px] text-[13px] font-bold text-brand hover:underline"
            >
              Show more replies
            </button>
          ) : null}

          {signedIn ? (
            <form onSubmit={submit} className={replies?.length ? 'mt-[10px]' : ''}>
              {replyTo ? (
                <p className="mb-[4px] text-[12.5px] text-ink-muted">
                  Replying to <strong className="text-heading">{replyTo.author}</strong>{' '}
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="font-semibold text-brand hover:underline"
                  >
                    Cancel
                  </button>
                </p>
              ) : null}
              <div className="flex items-end gap-[8px]">
                <textarea
                  ref={input}
                  rows={1}
                  value={text}
                  maxLength={MAX_REPLY}
                  onChange={(e) => setText(e.target.value)}
                  aria-label={replyTo ? `Reply to ${replyTo.author}` : `Reply to ${review.author}`}
                  placeholder={replyTo ? `Reply to ${replyTo.author}…` : 'Write a reply…'}
                  className="min-h-[40px] min-w-0 flex-1 resize-y rounded-[12px] border border-brand-popup-border bg-white px-[12px] py-[9px] text-[14px] text-ink-input placeholder:text-ink-placeholder focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
                <button
                  type="submit"
                  disabled={busy || !text.trim()}
                  className="h-[40px] shrink-0 rounded-[12px] bg-brand px-[16px] text-[13.5px] font-bold text-white hover:bg-[#013a96] disabled:opacity-50"
                >
                  {busy ? 'Posting…' : 'Post'}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => requireLogin()}
              className={`text-[13.5px] font-bold text-brand hover:underline ${replies?.length ? 'mt-[10px]' : ''}`}
            >
              Log in to reply
            </button>
          )}
          {error ? (
            <p role="alert" className="mt-[6px] text-[12.5px] font-semibold text-woo-error">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
