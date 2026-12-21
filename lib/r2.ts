import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Recordings (PPDT narration, lecturette) go to Cloudflare R2 when it is set up, so they
 * no longer fill Supabase's 1 GB storage or use its egress. R2 has no egress fees.
 *
 * Works with any S3-compatible store (Cloudflare R2, Backblaze B2, ...).
 *
 * Env on the server (without them recordings keep going to Supabase):
 *   R2_ENDPOINT           S3 endpoint host, e.g. s3.us-east-005.backblazeb2.com (B2).
 *                         Optional for R2: built from R2_ACCOUNT_ID when not set.
 *   R2_REGION             signing region, e.g. us-east-005 (B2). Default "auto" (R2).
 *   R2_ACCOUNT_ID         Cloudflare account id (only for R2 without R2_ENDPOINT)
 *   R2_ACCESS_KEY_ID      R2 API token: Access Key ID (Object Read & Write on the bucket)
 *   R2_SECRET_ACCESS_KEY  R2 API token: Secret Access Key
 *   R2_BUCKET             bucket name, e.g. ssbarena-audio
 *   R2_PUBLIC_URL         the bucket's public address, e.g. https://pub-xxxx.r2.dev,
 *                         or https://f005.backblazeb2.com/file/<bucket> for a public B2 bucket
 *
 * Files saved earlier stay in Supabase and keep working; their links are unchanged.
 */

const env = () => ({
  endpoint: (process.env.R2_ENDPOINT || '')
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '') || (process.env.R2_ACCOUNT_ID ? `${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : ''),
  region: process.env.R2_REGION || 'auto',
  keyId: process.env.R2_ACCESS_KEY_ID || '',
  secret: process.env.R2_SECRET_ACCESS_KEY || '',
  bucket: process.env.R2_BUCKET || '',
  publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
});

export const r2Configured = () => {
  const e = env();
  return Boolean(e.endpoint && e.keyId && e.secret && e.bucket && e.publicUrl);
};

const sha256 = (data: string | Buffer) => crypto.createHash('sha256').update(data).digest('hex');
const hmac = (key: crypto.BinaryLike, data: string) => crypto.createHmac('sha256', key).update(data).digest();
const encodeKey = (key: string) => key.split('/').map((p) => encodeURIComponent(p)).join('/');

/** One signed S3-API request (AWS Signature V4, path-style). */
async function r2Request(method: 'PUT' | 'DELETE', key: string, body?: Buffer, contentType?: string) {
  const e = env();
  const host = e.endpoint;
  const path = `/${e.bucket}/${encodeKey(key)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // 20261221T071000Z
  const day = amzDate.slice(0, 8);
  const payloadHash = sha256(body || '');

  const headers: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    ...(contentType ? { 'content-type': contentType } : {}),
  };
  const names = Object.keys(headers).sort();
  const canonical = [
    method,
    path,
    '',
    names.map((n) => `${n}:${headers[n]}\n`).join(''),
    names.join(';'),
    payloadHash,
  ].join('\n');
  const scope = `${day}/${e.region}/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n');
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${e.secret}`, day), e.region), 's3'), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(toSign).digest('hex');

  const { host: _host, ...sendHeaders } = headers;
  return fetch(`https://${host}${path}`, {
    method,
    headers: {
      ...sendHeaders,
      authorization: `AWS4-HMAC-SHA256 Credential=${e.keyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`,
    },
    body: body ? new Uint8Array(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
}

/** Public link of a file stored in R2, or null if the link is not an R2 one. */
export function r2KeyOf(url?: string | null): string | null {
  const base = env().publicUrl;
  const u = String(url || '');
  if (!base || !u.startsWith(`${base}/`)) return null;
  return decodeURIComponent(u.slice(base.length + 1).split('?')[0]);
}

/**
 * Saves a recording and returns its public link: R2 when configured, else Supabase Storage
 * (bucket narration-audio). If R2 fails, falls back to Supabase so nothing is lost.
 */
export async function saveRecording(
  admin: SupabaseClient,
  path: string,
  data: Buffer,
  contentType: string
): Promise<string | null> {
  if (r2Configured()) {
    try {
      const res = await r2Request('PUT', `narration-audio/${path}`, data, contentType);
      if (res.ok) return `${env().publicUrl}/narration-audio/${encodeKey(path)}`;
      console.error('R2 upload failed', res.status, (await res.text().catch(() => '')).slice(0, 300));
    } catch (e) {
      console.error('R2 upload failed', e);
    }
  }
  const up = await admin.storage.from('narration-audio').upload(path, data, { contentType, upsert: false });
  if (up.error) {
    console.error('recording upload failed', up.error.message);
    return null;
  }
  return admin.storage.from('narration-audio').getPublicUrl(path).data.publicUrl;
}

/** Deletes R2 files by key; returns how many could not be deleted. */
export async function deleteFromR2(keys: string[]): Promise<number> {
  if (!r2Configured()) return keys.length ? keys.length : 0;
  let failed = 0;
  for (const key of keys) {
    try {
      const res = await r2Request('DELETE', key);
      if (!res.ok && res.status !== 404) failed++;
    } catch {
      failed++;
    }
  }
  return failed;
}
