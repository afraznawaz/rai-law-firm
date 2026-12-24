// Cloudflare R2 (S3-compatible) storage for PDFs and e-library files.
// Turned on by the R2_* variables; without them uploads stay in Supabase Storage.
// Never log the keys.
import { AwsClient } from 'aws4fetch';
import { env } from '../config/env.js';

let client = null;
export function r2Enabled() {
  return !!(env.r2AccountId && env.r2AccessKeyId && env.r2SecretAccessKey && env.r2Bucket && env.r2PublicUrl);
}
function aws() {
  if (!client) {
    client = new AwsClient({ accessKeyId: env.r2AccessKeyId, secretAccessKey: env.r2SecretAccessKey, service: 's3', region: 'auto' });
  }
  return client;
}
const endpoint = () => env.r2Endpoint || `https://${env.r2AccountId}.r2.cloudflarestorage.com`;
const objectUrl = (key) => `${endpoint()}/${env.r2Bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;

export const r2PublicUrl = (key) => `${env.r2PublicUrl}/${key}`;

/** The object key of a public R2 link, or null when the link is not ours. */
export function r2KeyFromUrl(url) {
  if (!env.r2PublicUrl || typeof url !== 'string') return null;
  const base = `${env.r2PublicUrl}/`;
  if (!url.startsWith(base)) return null;
  const key = decodeURIComponent(url.slice(base.length).split(/[?#]/)[0]);
  return /^[a-z0-9_-]{1,40}\/[\w.-]{1,120}$/i.test(key) ? key : null;
}

export async function r2Put(key, body, contentType) {
  const res = await aws().fetch(objectUrl(key), {
    method: 'PUT',
    body,
    headers: {
      'Content-Type': contentType,
      // Each upload gets a new random name, so the file can be cached for a year.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
  if (!res.ok) throw new Error(`R2 upload failed (${res.status})`);
  return r2PublicUrl(key);
}

export async function r2Delete(key) {
  const res = await aws().fetch(objectUrl(key), { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw new Error(`R2 delete failed (${res.status})`);
}

/** A short-lived link that downloads the file under `fileName`. */
export async function r2DownloadUrl(key, fileName) {
  const url = new URL(objectUrl(key));
  url.searchParams.set('X-Amz-Expires', '600');
  url.searchParams.set('response-content-disposition', `attachment; filename="${fileName.replace(/["\\]/g, '')}"`);
  const signed = await aws().sign(url.toString(), { method: 'GET', aws: { signQuery: true } });
  return signed.url;
}
