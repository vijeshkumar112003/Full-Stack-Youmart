// Android App Links: proves the YouMart app may open youmart.in links. The app's signing-key
// fingerprints come from ANDROID_APP_SHA256 (comma-separated, from Play Console > App integrity >
// App signing key certificate, plus the upload key) - no code change when they change.

export const dynamic = 'force-dynamic';

/** Play Console > Test and release > App integrity > App signing key certificate > SHA-256
 * (public, not a secret). Empty until it's filled in = links keep opening the website. */
// Play App Signing key (Play Console -> Protected with Play -> App signing), so youmart.in links
// open the Play Store app. Extra keys (e.g. a test build's) can be added with ANDROID_APP_SHA256.
const FINGERPRINTS: string[] = [
  'F0:9D:3D:30:26:40:79:1B:6B:F3:FB:71:0C:FE:BE:00:72:21:C7:68:00:88:2B:FB:E6:16:69:7D:90:31:F7:EB',
];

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
