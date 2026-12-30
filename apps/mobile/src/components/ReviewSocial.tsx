import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  ApiError,
  applyReaction,
  shortAgo,
  type ListedReview,
  type ReactionSummary,
  type ReviewReaction,
  type ReviewReply,
} from '@youmart/shared-client';
import { useRouter } from '@/lib/router';
import { api } from '@/lib/api';
import { useSession } from '@/stores/session';
import { colors, font } from '@/theme';

const MAX_REPLY = 500;
const REPLIES_PER_PAGE = 20;
const DISLIKE = '#e11d48';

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
    void Haptics.selectionAsync().catch(() => undefined);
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
  const liked = value.myReaction === 'LIKE';
  const disliked = value.myReaction === 'DISLIKE';
  const size = small ? 14 : 16;
  const likeColor = liked ? colors.brand.DEFAULT : colors.text.muted;
  const dislikeColor = disliked ? DISLIKE : colors.text.muted;
  return (
    <>
      <Pressable
        onPress={() => onReact('LIKE')}
        hitSlop={6}
        style={small ? styles.smallBtn : styles.btn}
        accessibilityRole="button"
        accessibilityState={{ selected: liked }}
        accessibilityLabel={`Like this ${what}, ${value.likes}`}
      >
        <Ionicons name={liked ? 'thumbs-up' : 'thumbs-up-outline'} size={size} color={likeColor} />
        <Text style={[styles.btnText, small && styles.smallText, { color: likeColor }]}>
          {value.likes}
        </Text>
      </Pressable>
      <Pressable
        onPress={() => onReact('DISLIKE')}
        hitSlop={6}
        style={small ? styles.smallBtn : styles.btn}
        accessibilityRole="button"
        accessibilityState={{ selected: disliked }}
        accessibilityLabel={`Dislike this ${what}, ${value.dislikes}`}
      >
        <Ionicons
          name={disliked ? 'thumbs-down' : 'thumbs-down-outline'}
          size={size}
          color={dislikeColor}
        />
        <Text style={[styles.btnText, small && styles.smallText, { color: dislikeColor }]}>
          {value.dislikes}
        </Text>
      </Pressable>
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
  /** Deleted by its author, or reported by the reader. */
  onGone: () => void;
}) {
  const { value, react } = useReaction(
    reply,
    (reaction) => api.catalog.reactToReply(reply.id, reaction),
    requireLogin,
  );
  const ask = (title: string, message: string, action: string, call: () => Promise<void>) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action,
        style: 'destructive',
        onPress: () =>
          void call()
            .then(onGone)
            .catch(() => Alert.alert('That did not work', 'Please try again.')),
      },
    ]);
  return (
    <View style={styles.reply}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{reply.author.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.replyBody}>
        <Text style={styles.replyText}>
          <Text style={styles.replyAuthor}>{reply.author} </Text>
          {reply.replyToName ? <Text style={styles.replyToName}>@{reply.replyToName} </Text> : null}
          {reply.body}
        </Text>
        <View style={styles.replyActions}>
          <ReactionButtons value={value} onReact={(r) => void react(r)} what="reply" small />
          <Pressable onPress={onReply} hitSlop={6} accessibilityRole="button">
            <Text style={styles.link}>Reply</Text>
          </Pressable>
          {reply.mine ? (
            <Pressable
              hitSlop={6}
              accessibilityRole="button"
              onPress={() =>
                ask('Delete reply', 'Delete your reply?', 'Delete', () =>
                  api.catalog.deleteReply(reply.id),
                )
              }
            >
              <Text style={styles.link}>Delete</Text>
            </Pressable>
          ) : (
            <Pressable
              hitSlop={6}
              accessibilityRole="button"
              onPress={() => {
                if (requireLogin())
                  ask('Report reply', 'Report this reply as spam or abuse?', 'Report', () =>
                    api.catalog.reportReply(reply.id),
                  );
              }}
            >
              <Text style={styles.link}>Report</Text>
            </Pressable>
          )}
          <Text style={styles.time}>{shortAgo(reply.createdAt)}</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Under a review: like / dislike, and the replies (Instagram-style - one level, a reply to a reply
 * names the person). Everyone can read; taking part needs a login. Mirrors the website's
 * components/product/ReviewSocial.tsx.
 */
export function ReviewSocial({ review }: { review: ListedReview }) {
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
  const input = useRef<TextInputInstance>(null);

  const requireLogin = () => {
    if (signedIn) return true;
    router.push('/auth/login');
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

  const submit = async () => {
    const body = text.trim();
    if (!body || busy || session.status !== 'authenticated') return;
    setBusy(true);
    setError(null);
    try {
      const name = session.user.name?.trim().slice(0, 60);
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
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ReactionButtons value={value} onReact={(r) => void react(r)} what="review" />
        <Pressable
          onPress={toggle}
          hitSlop={6}
          style={styles.btn}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <Ionicons name="chatbubble-outline" size={15} color={colors.text.muted} />
          <Text style={styles.btnText}>
            {total === 0 ? 'Reply' : `${total} ${total === 1 ? 'reply' : 'replies'}`}
          </Text>
        </Pressable>
      </View>

      {open ? (
        <View style={styles.thread}>
          {!replies && !error ? <ActivityIndicator color={colors.brand.DEFAULT} /> : null}
          {replies?.map((reply) => (
            <ReplyRow
              key={reply.id}
              reply={reply}
              requireLogin={requireLogin}
              onReply={() => {
                if (!requireLogin()) return;
                setReplyTo(reply);
                input.current?.focus();
              }}
              onGone={() => {
                setReplies((current) => (current ?? []).filter((r) => r.id !== reply.id));
                setTotal((n) => Math.max(0, n - 1));
                if (replyTo?.id === reply.id) setReplyTo(null);
              }}
            />
          ))}
          {replies && replies.length < total ? (
            <Pressable
              onPress={() => void load(Math.floor(replies.length / REPLIES_PER_PAGE) + 1)}
              hitSlop={6}
            >
              <Text style={styles.more}>Show more replies</Text>
            </Pressable>
          ) : null}

          {signedIn ? (
            <>
              {replyTo ? (
                <View style={styles.replyingTo}>
                  <Text style={styles.time}>
                    Replying to <Text style={styles.replyAuthor}>{replyTo.author}</Text>
                  </Text>
                  <Pressable onPress={() => setReplyTo(null)} hitSlop={8}>
                    <Text style={styles.more}>Cancel</Text>
                  </Pressable>
                </View>
              ) : null}
              <View style={styles.composer}>
                <TextInput
                  ref={input}
                  value={text}
                  onChangeText={setText}
                  maxLength={MAX_REPLY}
                  multiline
                  placeholder={replyTo ? `Reply to ${replyTo.author}…` : 'Write a reply…'}
                  placeholderTextColor={colors.text.placeholder}
                  accessibilityLabel={`Reply to ${replyTo?.author ?? review.author}`}
                  style={styles.input}
                />
                <Pressable
                  onPress={() => void submit()}
                  disabled={busy || !text.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Post reply"
                  style={[styles.post, (busy || !text.trim()) && styles.disabled]}
                >
                  {busy ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.postText}>Post</Text>
                  )}
                </Pressable>
              </View>
            </>
          ) : (
            <Pressable onPress={() => requireLogin()} hitSlop={6}>
              <Text style={styles.more}>Sign in to reply</Text>
            </Pressable>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.page,
  },
  btnText: { fontFamily: font.uiSemibold, fontSize: 13, color: colors.text.muted },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  smallText: { fontSize: 12 },
  thread: {
    gap: 12,
    borderLeftWidth: 2,
    borderLeftColor: colors.border.menu,
    paddingLeft: 10,
  },
  reply: { flexDirection: 'row', gap: 8 },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dbe6fb',
  },
  avatarText: { fontFamily: font.uiBold, fontSize: 12, color: colors.brand.DEFAULT },
  replyBody: { flex: 1, gap: 4 },
  replyText: { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: colors.text.body },
  replyAuthor: { fontFamily: font.uiSemibold, color: colors.text.strong },
  replyToName: { color: colors.brand.DEFAULT },
  replyActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  link: { fontFamily: font.uiSemibold, fontSize: 12, color: colors.text.muted },
  time: { fontFamily: font.body, fontSize: 12, color: colors.text.muted },
  more: { fontFamily: font.uiSemibold, fontSize: 13, color: colors.brand.DEFAULT },
  replyingTo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: colors.card.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: font.body,
    fontSize: 14,
    color: colors.text.input,
  },
  post: {
    height: 40,
    minWidth: 60,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.DEFAULT,
  },
  postText: { fontFamily: font.uiBold, fontSize: 13.5, color: colors.white },
  disabled: { opacity: 0.5 },
  error: { fontFamily: font.uiMedium, fontSize: 12.5, color: colors.price.discount },
});
