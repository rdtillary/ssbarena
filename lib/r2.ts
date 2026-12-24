import crypto from 'crypto';
import https from 'https';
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
 *   R2_PUBLIC_URL         optional: the bucket's public address, e.g. https://pub-xxxx.r2.dev.
 *                         Leave it out for a PRIVATE bucket (Backblaze free accounts can't make
 *                         public ones): links are then /api/rec/<key>, which redirects to a
 *                         short-lived signed link, so the audio still downloads straight from
 *                         the bucket and not through the server.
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
  return Boolean(e.endpoint && e.keyId && e.secret && e.bucket);
};

const sha256 = (data: string | Buffer) => crypto.createHash('sha256').update(data).digest('hex');
const hmac = (key: crypto.BinaryLike, data: string) => crypto.createHmac('sha256', key).update(data).digest();
const encodeKey = (key: string) => key.split('/').map((p) => encodeURIComponent(p)).join('/');

/** One signed S3-API request (AWS Signature V4, path-style). */
async function r2Request(
  method: 'PUT' | 'DELETE' | 'HEAD' | 'GET',
  key: string,
  body?: Buffer,
  contentType?: string,
  query: Record<string, string> = {}
) {
  const e = env();
  const host = e.endpoint;
  const path = key ? `/${e.bucket}/${encodeKey(key)}` : `/${e.bucket}`;
  const rfc = (v: string) => encodeURIComponent(v).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const qs = Object.keys(query)
    .sort()
    .map((k) => `${rfc(k)}=${rfc(query[k])}`)
    .join('&');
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
    qs,
    names.map((n) => `${n}:${headers[n]}\n`).join(''),
    names.join(';'),
    payloadHash,
  ].join('\n');
  const scope = `${day}/${e.region}/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n');
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${e.secret}`, day), e.region), 's3'), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(toSign).digest('hex');

  const { host: _host, ...sendHeaders } = headers;
  // Not fetch(): Next.js wraps it, and for a file body it builds a list with one entry per byte
  // (9 MB became 700 MB), which killed the 512 MB server on every nightly backup.
  return new Promise<{ ok: boolean; status: number; text: () => Promise<string>; header: (name: string) => string | null }>((resolve, reject) => {
    const req = https.request(
      `https://${host}${path}${qs ? `?${qs}` : ''}`,
      {
        method,
        headers: {
          ...sendHeaders,
          'content-length': body?.length || 0,
          authorization: `AWS4-HMAC-SHA256 Credential=${e.keyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`,
        },
        signal: AbortSignal.timeout(body && body.length > 2_000_000 ? 180_000 : 30_000),
      },
      (res) => {
        const parts: Buffer[] = [];
        res.on('data', (d: Buffer) => parts.push(d));
        res.on('error', reject);
        res.on('end', () => {
          const status = res.statusCode || 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: async () => Buffer.concat(parts).toString(),
            header: (name: string) => {
              const v = res.headers[name.toLowerCase()];
              return v === undefined ? null : String(v);
            },
          });
        });
      }
    );
    req.on('error', reject);
    req.end(body);
  });
}

/** Links to private-bucket files go through this app route (app/api/rec/[...key]). */
export const REC_ROUTE = '/api/rec/';

/** The link saved for a stored file: the public bucket address, else the app's redirect route. */
const fileUrl = (key: string) => {
  const base = env().publicUrl;
  return base ? `${base}/${encodeKey(key)}` : `${REC_ROUTE}${encodeKey(key)}`;
};

/** Key of a file stored in the bucket, or null if the link is not one of ours (e.g. Supabase). */
export function r2KeyOf(url?: string | null): string | null {
  const base = env().publicUrl;
  const u = String(url || '');
  for (const prefix of [base ? `${base}/` : '', REC_ROUTE].filter(Boolean)) {
    if (u.startsWith(prefix)) return decodeURIComponent(u.slice(prefix.length).split('?')[0]);
  }
  return null;
}

/** A signed GET link (AWS SigV4 query auth) that works for `seconds` on a private bucket. */
export function presignGet(key: string, seconds = 3600): string {
  const e = env();
  const host = e.endpoint;
  const path = `/${e.bucket}/${encodeKey(key)}`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${e.region}/s3/aws4_request`;
  const q: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${e.keyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(seconds),
    'X-Amz-SignedHeaders': 'host',
  };
  const rfc = (v: string) => encodeURIComponent(v).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const query = Object.keys(q)
    .sort()
    .map((k) => `${rfc(k)}=${rfc(q[k])}`)
    .join('&');
  const canonical = ['GET', path, query, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n');
  const kSigning = hmac(hmac(hmac(hmac(`AWS4${e.secret}`, day), e.region), 's3'), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(toSign).digest('hex');
  return `https://${host}${path}?${query}&X-Amz-Signature=${signature}`;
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
      if (res.ok) return fileUrl(`narration-audio/${path}`);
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

/** Saves any file (e.g. a database backup) in the bucket under `key`. Not served by /api/rec. */
export async function putObject(key: string, data: Buffer, contentType: string): Promise<void> {
  if (!r2Configured()) throw new Error('Bucket is not set up (R2_* env missing)');
  const res = await r2Request('PUT', key, data, contentType);
  if (!res.ok) throw new Error(`Bucket upload failed (${res.status}): ${(await res.text().catch(() => '')).slice(0, 200)}`);
}

/** Size in bytes of a file in the bucket, or null when it is not there. */
export async function bucketFileSize(key: string): Promise<number | null> {
  const res = await r2Request('HEAD', key);
  if (!res.ok) return null;
  return Number(res.header('content-length') ?? NaN);
}

/**
 * Every file under prefix with its size, from the bucket listing (ListObjectsV2: one request per
 * 1,000 files, a "Class C" call on Backblaze, so it does not use the daily download/HEAD cap).
 */
export async function listBucket(prefix: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  let token = '';
  const unxml = (v: string) => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  for (let page = 0; page < 1000; page++) {
    const res = await r2Request('GET', '', undefined, undefined, {
      'list-type': '2',
      prefix,
      'max-keys': '1000',
      ...(token ? { 'continuation-token': token } : {}),
    });
    const xml = await res.text();
    if (!res.ok) throw new Error(`bucket list ${res.status}: ${xml.slice(0, 200)}`);
    for (const m of Array.from(xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g))) {
      const k = /<Key>([\s\S]*?)<\/Key>/.exec(m[1])?.[1];
      const sz = /<Size>(\d+)<\/Size>/.exec(m[1])?.[1];
      if (k && sz) out.set(unxml(k), Number(sz));
    }
    const next = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1];
    if (!/<IsTruncated>true<\/IsTruncated>/.test(xml) || !next) break;
    token = unxml(next);
  }
  return out;
}

/** Copies bytes into the bucket under key; true when the upload was accepted. */
export async function putInBucket(key: string, data: Buffer, contentType: string): Promise<boolean> {
  const res = await r2Request('PUT', key, data, contentType);
  if (!res.ok) console.error('bucket upload failed', key, res.status, (await res.text().catch(() => '')).slice(0, 200));
  return res.ok;
}

/** Link the app stores for a file in the bucket (public address or /api/rec/...). */
export const bucketFileUrl = (key: string) => fileUrl(key);
