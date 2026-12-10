// The app's delivery rider - helmet, parcel box, scooter and speed lines (apps/mobile/assets/icons/
// delivery-rider.png, also in public/icons) - in the text colour, with the app's small "riding"
// bounce (.ym-ride in globals.css; still when the visitor prefers reduced motion). The picture is
// used as a mask, so it takes any colour like an icon: white in the blue add-to-cart popup, brand
// blue elsewhere.

/** The artwork is 42 x 35. */
const RATIO = 42 / 35;

export function DeliveryRider({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`ym-ride inline-block shrink-0 bg-current ${className}`}
      style={{
        width: Math.round(size * RATIO),
        height: size,
        WebkitMaskImage: 'url(/icons/delivery-rider.png)',
        maskImage: 'url(/icons/delivery-rider.png)',
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
    />
  );
}
