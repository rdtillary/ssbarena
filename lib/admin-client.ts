import { compressImage } from '@/lib/compress-image';

export async function uploadViaApi(bucket: string, file: File): Promise<string> {
  const fd = new FormData();
  fd.append('bucket', bucket);
  fd.append('file', await compressImage(file, bucket, file.name));
  const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data.url as string;
}

/** Calls an admin API and returns '' on success, or an "Error: ..." line to show. */
export async function adminRequest(url: string, method: string, body?: unknown): Promise<string> {
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return '';
    const d = await res.json().catch(() => ({}));
    return `Error: ${d.error || 'Request failed'}`;
  } catch {
    return 'Error: Network problem. Try again.';
  }
}
