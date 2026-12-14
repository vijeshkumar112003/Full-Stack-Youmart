import sharp from 'sharp';

// Share pictures for link previews (WhatsApp, Facebook, X...) and the app's share sheet: a product
// photo as a 1200x1200 JPEG on white. Our photos are WebP, which link previews don't reliably show.
// URL: /share-img/<base64url of the photo's path on img.youmart.in>.jpg - the .jpg ending lets
// Cloudflare cache it like any image.

const PHOTO_HOST = 'https://img.youmart.in/';
const SIZE = 1200;

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: { key: string } }) {
  const encoded = params.key.replace(/\.jpg$/i, '');
  let path: string;
  try {
    path = Buffer.from(encoded, 'base64url').toString('utf8');
  } catch {
    return new Response('Bad image', { status: 400 });
  }
  // Only our own product photos (no "..", no other hosts).
  if (!/^[A-Za-z0-9/_.-]{1,300}$/.test(path) || path.includes('..')) {
    return new Response('Bad image', { status: 400 });
  }
  const source = `${PHOTO_HOST}${path}`;
  try {
    const res = await fetch(source, { cache: 'no-store' });
    if (!res.ok) throw new Error(`photo ${res.status}`);
    const jpeg = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(SIZE, SIZE, { fit: 'contain', background: '#ffffff' })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
    return new Response(new Uint8Array(jpeg), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=2592000, immutable',
      },
    });
  } catch {
    // Can't convert it: hand over the original photo rather than nothing.
    return Response.redirect(source, 302);
  }
}
