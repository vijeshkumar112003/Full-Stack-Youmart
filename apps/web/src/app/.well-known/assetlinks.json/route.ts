// Android App Links: proves the YouMart app may open youmart.in links. The app's signing-key
// fingerprints come from ANDROID_APP_SHA256 (comma-separated, from Play Console > App integrity >
// App signing key certificate, plus the upload key) - no code change when they change.

export const dynamic = 'force-dynamic';

/** Play Console > Test and release > App integrity > App signing key certificate > SHA-256
 * (public, not a secret). Empty until it's filled in = links keep opening the website. */
const FINGERPRINTS: string[] = [];

export function GET() {
  const fingerprints = [...FINGERPRINTS, ...(process.env.ANDROID_APP_SHA256 ?? '').split(',')]
    .map((f) => f.trim().toUpperCase())
    .filter((f) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f));
  const body = fingerprints.length
    ? [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: 'com.infinest.youmart',
            sha256_cert_fingerprints: fingerprints,
          },
        },
      ]
    : [];
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
