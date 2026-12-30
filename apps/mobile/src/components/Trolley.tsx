import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import type { ImageStyle, StyleProp } from 'react-native';
import { colors, font } from '@/theme';

// YouMart's trolley (the owner's drawing, Dec 2026: a long base bar, the slanted post up to the
// handle bar, two wheels) - the brand's cart icon: the My Cart tab, Add to Cart buttons, the empty
// cart and the address map pin. Same drawing as the website's components/ui/Trolley.tsx (its bold
// small-icon version); here it is a white PNG (assets/icons/trolley.png, 316 x 168) tinted to any
// colour, so the app needs no SVG library.

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TROLLEY = require('../../assets/icons/trolley.png');

/** Width : height of the trolley drawing (158 x 84). */
const RATIO = 158 / 84;

/**
 * The trolley in one colour. `size` is like an icon font's size: the trolley is 1.6 x `size` wide
 * (it is a wide shape) and its height follows.
 */
export function TrolleyIcon({
  size = 24,
  color,
  style,
}: {
  size?: number;
  color: string;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={TROLLEY}
      accessibilityIgnoresInvertColors
      style={[
        {
          width: Math.round(size * 1.6),
          height: Math.round((size * 1.6) / RATIO),
          tintColor: color,
        },
        style,
      ]}
      resizeMode="contain"
    />
  );
}

/** The cart count: a brighter red than the theme's discount red, so it pops on the bar. */
const CART_BADGE_RED = '#ff1744';

/**
 * The cart tab's icon: the trolley with the number of items inside it - the red count sits in the
 * middle of the trolley, on its base bar (as on the website). No items: just the trolley.
 */
export function TrolleyCount({
  count,
  size = 24,
  color,
}: {
  count: number;
  size?: number;
  color: string;
}) {
  return (
    <View>
      <TrolleyIcon size={size} color={color} />
      {count > 0 ? (
        // As wide as the space left of the slanted post, so the count is centred in it.
        <View style={styles.hold} pointerEvents="none">
          <View style={styles.badge}>
            <Text style={styles.badgeText} allowFontScaling={false}>
              {count > 99 ? '99+' : count}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hold: { position: 'absolute', left: '-10%', width: '88%', bottom: '39%', alignItems: 'center' },
  badge: {
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    borderRadius: 9,
    backgroundColor: CART_BADGE_RED,
    borderWidth: 1.5,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    // A soft red glow - iOS only (Android's elevation shadow spreads too far).
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: CART_BADGE_RED,
          shadowOpacity: 0.6,
          shadowRadius: 3,
          shadowOffset: { width: 0, height: 0 },
        }
      : {}),
  },
  badgeText: { fontFamily: font.uiBold, fontSize: 10, lineHeight: 13, color: colors.white },
});
