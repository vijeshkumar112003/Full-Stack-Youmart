'use client';

// The "Me" button's picture (desktop header + phone bottom bar): the shopper's profile photo, or
// their initials on a brand circle when they have no photo - like the app's tab. Signed out, the
// caller shows its usual person icon instead.

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function MeAvatar({
  avatar,
  name,
  size,
  ring = 'ring-1 ring-[#d5dbe6]',
}: {
  avatar: string | null | undefined;
  name: string;
  size: number;
  /** Ring classes, e.g. a brand ring when the account page is open. */
  ring?: string;
}) {
  if (avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={avatar} alt="" className={`rounded-full object-cover ${ring}`} style={{ width: size, height: size }} />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center rounded-full bg-brand font-ui font-bold leading-none text-white ${ring}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {initials(name)}
    </span>
  );
}
