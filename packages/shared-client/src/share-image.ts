// The JPEG share picture of a product photo, made by the website (/share-img/...): link previews
// and share sheets don't reliably show our WebP photos. Works in the browser, Node and React Native.

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** base64url of an ASCII string (no padding). */
function base64url(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 3) {
    const a = text.charCodeAt(i);
    const b = i + 1 < text.length ? text.charCodeAt(i + 1) : NaN;
    const c = i + 2 < text.length ? text.charCodeAt(i + 2) : NaN;
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | (Number.isNaN(b) ? 0 : b >> 4)];
    if (!Number.isNaN(b)) out += B64[((b & 15) << 2) | (Number.isNaN(c) ? 0 : c >> 6)];
    if (!Number.isNaN(c)) out += B64[c & 63];
  }
  return out;
}

/** e.g. https://img.youmart.in/products/x/y.webp -> https://youmart.in/share-img/<key>.jpg.
 * Photos from anywhere else are returned unchanged. */
export function sharePictureUrl(site: string, photoUrl: string): string {
  const m = /^https:\/\/img\.youmart\.in\/([A-Za-z0-9/_.-]+)$/.exec(photoUrl.split('?')[0] ?? '');
  if (!m?.[1]) return photoUrl;
  return `${site.replace(/\/+$/, '')}/share-img/${base64url(m[1])}.jpg`;
}
