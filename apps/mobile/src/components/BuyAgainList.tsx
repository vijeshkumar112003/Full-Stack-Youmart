import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/lib/router';
import {
  discountPercent,
  formatMoney,
  type CartProduct,
  type Money,
  type OrderListItem,
  type ProductListItem,
} from '@youmart/shared-client';
import { api } from '@/lib/api';
import { useCart } from '@/stores/cart';
import { useSession } from '@/stores/session';
import { CartStepper } from '@/components/CartStepper';
import { ProductImage } from '@/components/ui';
import { colors, font, radii, space } from '@/theme';

// "Buy Again" tab: everything the shopper has ordered before, newest first, one card per product,
// with today's price and stock from the catalog and one-tap Add / Buy again. Same card layout as the
// Favourites grid (WishlistList).

const GAP = 8;
const COLUMNS = 3;
const BUY_YELLOW = '#ffd60a';
const BUY_INK = '#1f1300';
/** Up to this many orders are read (newest first) - plenty for a "buy again" list. */
const MAX_PAGES = 5;
const PAGE_SIZE = 50;

const rupees = (m: Money) => formatMoney(m).replace(/\.00$/, '');

interface Bought {
  productId: string;
  /** The variant last ordered. */
  skuId: string;
  title: string;
  /** How many times it was in an order. */
  times: number;
  lastAt: string;
}

/** Lines from paid, not cancelled / returned orders, one per product (latest order wins). */
function boughtProducts(orders: OrderListItem[]): Bought[] {
  const byProduct = new Map<string, Bought>();
  for (const order of orders) {
    if (order.status !== 'CONFIRMED') continue;
    for (const line of order.lines ?? []) {
      if (line.sellerStatus === 'CANCELLED' || line.sellerStatus === 'RETURNED') continue;
      const seen = byProduct.get(line.productId);
      if (seen) {
        seen.times += 1;
        if (order.createdAt > seen.lastAt) {
          seen.lastAt = order.createdAt;
          seen.skuId = line.skuId;
        }
      } else {
        byProduct.set(line.productId, {
          productId: line.productId,
          skuId: line.skuId,
          title: line.title,
          times: 1,
          lastAt: order.createdAt,
        });
      }
    }
  }
  return [...byProduct.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

/** "Bought today" / "Bought 2× · last 12 Oct". */
function boughtWhen(item: Bought): string {
  const then = new Date(item.lastAt);
  const days = Math.floor((Date.now() - then.getTime()) / 86_400_000);
  const when = Number.isNaN(days)
    ? ''
    : days <= 0
      ? 'today'
      : days === 1
        ? 'yesterday'
        : then.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return item.times > 1 ? `Bought ${item.times}× · last ${when}` : `Bought ${when}`;
}

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: { bought: Bought; card: ProductListItem | null }[] };

export function BuyAgainList() {
  const router = useRouter();
  const session = useSession();
  const cart = useCart();
  const { width } = useWindowDimensions();
  const signedIn = session.status === 'authenticated';
  const [state, setState] = useState<State>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [buying, setBuying] = useState<string | null>(null);
  const cardWidth = (width - space.md * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  const load = useCallback(async () => {
    if (!signedIn) return;
    try {
      const orders: OrderListItem[] = [];
      let cursor: string | null = null;
      for (let page = 0; page < MAX_PAGES; page++) {
        const res = await api.orders.list({ limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) });
        orders.push(...res.items);
        cursor = res.nextCursor;
        if (!cursor) break;
      }
      const bought = boughtProducts(orders);
      // Today's price, stock and photo for each product (one request; unknown ids are skipped).
      const cards = bought.length
        ? (await api.catalog.productCards(bought.map((b) => b.productId))).items
        : [];
      const byId = new Map(cards.map((c) => [c.id, c]));
      setState({
        status: 'ready',
        items: bought.map((b) => ({ bought: b, card: byId.get(b.productId) ?? null })),
      });
    } catch {
      setState((s) => (s.status === 'ready' ? s : { status: 'error' }));
    }
  }, [signedIn]);

  // Fresh every time the tab is opened (a new order shows up straight away).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const buyAgain = async (key: string, product: CartProduct) => {
    setBuying(key);
    try {
      // `temp`: taken back out of the cart if they leave checkout without ordering.
      const inCart = cart.cart.items.some((l) => l.skuId === product.skuId);
      const id = await cart.buyNow(product);
      if (id) router.push(`/checkout?buy=${id}${inCart ? '' : '&temp=1'}`);
    } finally {
      setBuying(null);
    }
  };

  if (!signedIn) {
    return (
      <Empty
        icon="log-in-outline"
        title="Sign in to buy again"
        sub="Everything you've ordered before shows up here, ready to re-order in one tap."
        action="Sign in"
        onAction={() => router.push('/auth/login')}
      />
    );
  }
  if (state.status === 'loading') {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={colors.brand.DEFAULT} />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <Empty
        icon="cloud-offline-outline"
        title="Couldn't load your orders"
        sub="Check your connection and try again."
        action="Try again"
        onAction={() => {
          setState({ status: 'loading' });
          void load();
        }}
      />
    );
  }
  if (state.items.length === 0) {
    return (
      <Empty
        icon="reload-circle-outline"
        title="Nothing to buy again yet"
        sub="Products from your orders will appear here so you can re-order them in one tap."
        action="Start shopping"
        onAction={() => router.push('/')}
      />
    );
  }

  const count = state.items.length;
  return (
    <FlatList
      key={`cols-${COLUMNS}`}
      style={styles.screen}
      data={state.items}
      keyExtractor={(i) => i.bought.productId}
      numColumns={COLUMNS}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          tintColor={colors.brand.DEFAULT}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Ionicons name="reload" size={13} color={colors.white} />
          </View>
          <Text style={styles.headerText}>
            {count} product{count === 1 ? '' : 's'} you've bought
          </Text>
        </View>
      }
      renderItem={({ item: { bought, card } }) => {
        const image = card?.imageUrl ?? undefined;
        const available = Boolean(card?.skuId);
        // Add / Buy again only when the variant they bought is the one the card sells; otherwise
        // the product page lets them pick the size / colour again.
        const product: CartProduct | null =
          card && card.skuId && card.skuId === bought.skuId
            ? {
                skuId: card.skuId,
                productId: card.id,
                productSlug: card.slug,
                title: card.title,
                price: card.price,
                ...(image ? { image } : {}),
              }
            : null;
        const off = card ? discountPercent(card.mrp, card.price) : 0;
        const open = () => card && router.push(`/product/${card.slug}`);
        return (
          <Pressable
            style={({ pressed }) => [
              styles.card,
              { width: cardWidth },
              pressed && card && styles.pressed,
            ]}
            onPress={open}
          >
            <View style={styles.panel}>
              <ProductImage
                src={image}
                style={[styles.photo, !available && styles.photoOff]}
                icon={26}
              />
              {off > 0 && available ? (
                <View style={styles.offPill}>
                  <Text style={styles.offText}>{off}% OFF</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.body}>
              <Text numberOfLines={2} style={styles.title}>
                {card?.title ?? bought.title}
              </Text>
              {card && available ? (
                <View style={styles.priceRow}>
                  <Text style={styles.price}>{rupees(card.price)}</Text>
                  {off > 0 ? <Text style={styles.mrp}>{rupees(card.mrp)}</Text> : null}
                </View>
              ) : (
                <Text style={styles.goneText}>Currently unavailable</Text>
              )}
              <View style={styles.boughtRow}>
                <Ionicons name="checkmark-done" size={11} color={colors.feature.guarantee} />
                <Text numberOfLines={1} style={styles.boughtText}>
                  {boughtWhen(bought)}
                </Text>
              </View>
            </View>
            {product ? (
              <View>
                <CartStepper product={product} compact dense style={styles.addSeg} />
                <Pressable
                  style={({ pressed }) => [styles.buySeg, pressed && styles.pressed]}
                  disabled={buying !== null}
                  onPress={() => void buyAgain(bought.productId, product)}
                >
                  {buying === bought.productId ? (
                    <ActivityIndicator size="small" color={BUY_INK} />
                  ) : (
                    <>
                      <Ionicons name="reload" size={12} color={BUY_INK} />
                      <Text style={styles.buyText}>Buy again</Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : card && available ? (
              <Pressable
                style={({ pressed }) => [styles.optionsSeg, pressed && styles.pressed]}
                onPress={open}
              >
                <Ionicons name="options-outline" size={12} color={colors.white} />
                <Text style={styles.optionsText}>Choose options</Text>
              </Pressable>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

function Empty({
  icon,
  title,
  sub,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  sub: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View style={[styles.screen, styles.center, styles.empty]}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={34} color={colors.brand.DEFAULT} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{sub}</Text>
      <Pressable
        style={({ pressed }) => [styles.shopBtn, pressed && styles.pressed]}
        onPress={onAction}
      >
        <Text style={styles.shopText}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: { gap: space.md, padding: space.xl },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.brandPopup.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontFamily: font.uiBold, fontSize: 18, color: colors.text.strong },
  emptySub: {
    fontFamily: font.body,
    fontSize: 13.5,
    color: colors.text.body,
    textAlign: 'center',
    maxWidth: 290,
  },
  shopBtn: {
    marginTop: space.sm,
    backgroundColor: colors.brand.DEFAULT,
    borderRadius: radii.tile,
    paddingHorizontal: 24,
    paddingVertical: 11,
  },
  shopText: { fontFamily: font.uiSemibold, fontSize: 15, color: colors.white },
  list: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.lg, gap: GAP },
  row: { gap: GAP },
  header: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 2 },
  headerIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brand.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { fontFamily: font.uiBold, fontSize: 14, color: colors.heading },
  pressed: { opacity: 0.85 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#0f2a5c',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  panel: { backgroundColor: colors.white },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 0 },
  photoOff: { opacity: 0.4 },
  offPill: {
    position: 'absolute',
    left: 5,
    top: 5,
    backgroundColor: colors.price.discount,
    borderRadius: 5,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  offText: { fontFamily: font.uiBold, fontSize: 9, color: colors.white },
  body: { paddingHorizontal: 7, paddingTop: 6, paddingBottom: 7, gap: 2, flex: 1 },
  title: { fontFamily: font.uiMedium, fontSize: 11, lineHeight: 14.5, color: colors.text.strong },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 4 },
  price: { fontFamily: font.uiBold, fontSize: 13, color: colors.text.strong },
  mrp: {
    fontFamily: font.body,
    fontSize: 10,
    color: colors.price.discount,
    textDecorationLine: 'line-through',
  },
  goneText: { fontFamily: font.uiSemibold, fontSize: 10.5, color: colors.cart.danger },
  boughtRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  boughtText: { flexShrink: 1, fontFamily: font.body, fontSize: 9.5, color: colors.text.muted },
  addSeg: { minHeight: 28, borderRadius: 0 },
  buySeg: {
    height: 28,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BUY_YELLOW,
  },
  buyText: { fontFamily: font.uiBold, fontSize: 11.5, color: BUY_INK },
  optionsSeg: {
    height: 28,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.DEFAULT,
  },
  optionsText: { fontFamily: font.uiBold, fontSize: 11, color: colors.white },
});
