import { Image, type ImageStyle, type StyleProp } from 'react-native';

// YouMart's trolley - the cart that forms the YouMart logo (basket, slanted back post, handle bar,
// bottom frame bar, two wheels) - used as the brand's cart icon: the My Cart tab, Add to Cart
// buttons, the empty cart and the address map pin. Same drawing as the website's
// components/ui/Trolley.tsx; here it is a white PNG (assets/icons/trolley.png, 240 x 200) tinted to
// any colour, so the app needs no SVG library.

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TROLLEY = require('../../assets/icons/trolley.png');

/** Width : height of the trolley drawing (48 x 40). */
const RATIO = 48 / 40;

/**
 * The trolley in one colour. `size` is the height (like an icon font's size); the width follows
 * the drawing's 6:5 shape.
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
      style={[{ width: Math.round(size * RATIO), height: size, tintColor: color }, style]}
      resizeMode="contain"
    />
  );
}
