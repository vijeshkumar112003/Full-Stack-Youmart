// youmart.in links opened on the phone (WhatsApp buttons, shared products, Google results) open
// in the app when it's installed (Android App Links, app.json intentFilters + the website's
// /.well-known/assetlinks.json). This turns the website's addresses into the app's screens.

const SITE_HOSTS = new Set(['youmart.in', 'www.youmart.in']);

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (!/^https?:\/\//i.test(path)) return path; // youmart://... and in-app paths: unchanged
    const url = new URL(path);
    if (!SITE_HOSTS.has(url.hostname)) return path;
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const query = url.search;
    const [first, second, third] = parts;

    if (first === 'product' && second) return `/product/${encodeURIComponent(second)}${query}`;
    if (first === 'cart') return '/cart';
    if (first === 'category' && parts.length > 1) {
      return `/category/${encodeURIComponent(parts[parts.length - 1] ?? '')}`;
    }
    if (first === 'search') return `/search${query}`;
    if (first === 'track-order') return '/track-order';
    if (first === 'account') {
      if (second === 'orders' && third) return `/orders/${encodeURIComponent(third)}`;
      if (second === 'orders') return '/orders';
      if (second === 'returns') return '/returns';
      if (second === 'wishlist') return '/wishlist';
      return '/account';
    }
    return `/${query}`;
  } catch {
    return '/';
  }
}
