import { Image } from 'react-native';

// The delivery rider (helmet, parcel box, scooter) as a plain icon - the app's delivery symbol.
// FreeDeliveryBar draws the same picture riding along.

// eslint-disable-next-line @typescript-eslint/no-require-imports
const RIDER = require('../../assets/icons/delivery-rider.png');

/** `size` is like an icon font's size (the drawing is 42 x 35, so its height is a little less). */
export function RiderIcon({ size = 20, color }: { size?: number; color: string }) {
  return (
    <Image
      source={RIDER}
      accessibilityIgnoresInvertColors
      style={{ width: size * 1.15, height: size, tintColor: color }}
      resizeMode="contain"
    />
  );
}
