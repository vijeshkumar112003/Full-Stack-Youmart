import { Image } from 'expo-image';
import {
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { discountPercent, formatMoney, ratingText, type Money } from '@youmart/shared-client';
import { colors, font } from '@/theme';
import { isRemoteImage } from '@/lib/image';

/** Loads a real network image; falls back to a branded native placeholder for shared-client's
 * web-relative/demo paths (the local catalog has no product images yet). */
export function ProductImage({
  src,
  style,
  icon = 34,
}: {
  src?: string;
  style?: StyleProp<ViewStyle>;
  icon?: number;
}) {
  if (isRemoteImage(src)) {
    return (
      <Image
        source={{ uri: src }}
        style={[styles.img, style] as StyleProp<ImageStyle>}
        contentFit="cover"
        transition={150}
      />
    );
  }
  return (
    <View style={[styles.img, styles.placeholder, style]}>
      <Ionicons name="image-outline" size={icon} color={colors.card.border} />
    </View>
  );
}

export function Price({
  mrp,
  price,
  size = 'md',
}: {
  mrp: Money;
  price: Money;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const off = discountPercent(mrp, price);
  const xs = size === 'xs';
  return (
    <View style={[styles.priceRow, xs && styles.priceRowXs]}>
      <Text style={[styles.price, size === 'lg' && styles.priceLg, xs && styles.priceXs]}>
        {formatMoney(price)}
      </Text>
      {off > 0 && (
        <>
          <Text style={[styles.mrp, size === 'lg' && styles.mrpLg, xs && styles.mrpXs]}>
            {formatMoney(mrp)}
          </Text>
          <Text style={[styles.off, size === 'lg' && styles.offLg, xs && styles.offXs]}>
            {off}% OFF
          </Text>
        </>
      )}
    </View>
  );
}

const STAR_ON = '#f5a524';
const STAR_OFF = '#c2cad6';
const RATING_GREEN = '#15803d';

/** Five gold stars (a half star for .5) with the rating beside them in a green box - "4", "4.5".
 *  Not rated yet: grey stars, no number (same height, so cards in a row stay level). */
export function Stars({ rating, size = 13 }: { rating: number; size?: number }) {
  const halves = Math.round(rating * 2) / 2;
  const small = size < 12;
  return (
    <View
      style={[styles.stars, small && styles.starsSmall, { minHeight: Math.max(14, size + 5) }]}
      accessible
      accessibilityLabel={rating > 0 ? `Rated ${ratingText(rating)} out of 5` : 'No ratings yet'}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n}>
          <Ionicons name="star" size={size} color={n <= halves ? STAR_ON : STAR_OFF} />
          {n - 0.5 === halves ? (
            <View style={[styles.halfStar, { width: size / 2 }]}>
              <Ionicons name="star" size={size} color={STAR_ON} />
            </View>
          ) : null}
        </View>
      ))}
      {rating > 0 ? (
        <View
          style={[
            styles.ratingBox,
            small && styles.ratingBoxSmall,
            { height: Math.max(14, size + 5) },
          ]}
        >
          <Text
            style={[styles.ratingText, { fontSize: Math.max(small ? 9.5 : 10.5, size * 0.8) }]}
            maxFontSizeMultiplier={1}
          >
            {ratingText(rating)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const styles = StyleSheet.create({
  img: { width: '100%', aspectRatio: 1, backgroundColor: colors.rail.thumb },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  price: { fontFamily: font.uiBold, fontSize: 15, color: colors.text.strong },
  priceLg: { fontSize: 22 },
  mrp: {
    fontFamily: font.body,
    fontSize: 12,
    color: colors.price.label,
    textDecorationLine: 'line-through',
    textDecorationColor: colors.price.strike,
  },
  mrpLg: { fontSize: 15 },
  off: { fontFamily: font.uiSemibold, fontSize: 11.5, color: colors.price.discount },
  offLg: { fontSize: 14 },
  priceRowXs: { gap: 4, rowGap: 0 },
  priceXs: { fontSize: 13 },
  mrpXs: { fontSize: 10.5 },
  offXs: { fontSize: 10.5 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  starsSmall: { gap: 1 },
  halfStar: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  ratingBox: {
    marginLeft: 4,
    paddingHorizontal: 5,
    borderRadius: 5,
    justifyContent: 'center',
    backgroundColor: RATING_GREEN,
  },
  ratingBoxSmall: { marginLeft: 1, paddingHorizontal: 3, borderRadius: 4 },
  ratingText: { fontFamily: font.uiBold, color: '#ffffff', includeFontPadding: false },
  sectionTitle: { fontFamily: font.uiBold, fontSize: 18, color: colors.heading },
});
