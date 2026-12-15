// App signature hash for WhatsApp zero-tap / one-tap OTP templates (same 11-character hash as
// Android's SMS Retriever). Usage:
//   node scripts/whatsapp-app-hash.mjs <certificate.der> [package]
// Get the certificate from Play Console -> Test and release -> App integrity -> App signing ->
// "App signing key certificate" -> Download certificate (deployment_cert.der). No passwords needed.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [file, pkg = 'com.infinest.youmart'] = process.argv.slice(2);
if (!file) {
  console.error('Usage: node scripts/whatsapp-app-hash.mjs <certificate.der> [package]');
  process.exit(1);
}
let der = readFileSync(file);
const text = der.toString('utf8');
if (text.includes('BEGIN CERTIFICATE')) {
  der = Buffer.from(text.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''), 'base64');
}
const digest = createHash('sha256').update(`${pkg} ${der.toString('hex')}`, 'utf8').digest();
const hash = digest.subarray(0, 9).toString('base64').replace(/=+$/, '').slice(0, 11);
console.log(`package: ${pkg}\nsignature hash: ${hash}`);
