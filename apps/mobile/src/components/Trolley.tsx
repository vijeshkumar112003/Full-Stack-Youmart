import { Image, type ImageStyle, type StyleProp } from 'react-native';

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
