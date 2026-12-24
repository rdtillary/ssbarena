// Pictures that used to be served from Supabase Storage now ship with the site
// under /public/media (compressed WebP, cached for a year), so they cost no
// Supabase egress. The database still holds the old Supabase links; mediaUrl()
// swaps a known link for its local copy and leaves any other link as it is
// (new admin uploads keep working from Supabase until they are moved too).
// To move new pictures: node scripts/move-media.mjs (see that file).
import manifest from './media-manifest.json';

const known = new Set<string>((manifest as { files: string[] }).files);
const thumbs = new Set<string>((manifest as { thumbs: string[] }).thumbs);
const MARK = '/storage/v1/object/public/';

/** Local path for a Supabase Storage picture, or the original link. */
export function mediaUrl(url: string | null | undefined, opts?: { thumb?: boolean }): string {
  if (!url) return '';
  const i = url.indexOf(MARK);
  if (i < 0) return url;
  const key = url.slice(i + MARK.length).split('?')[0]; // bucket/file.ext
  if (!known.has(key)) return url;
  const webp = key.replace(/\.[a-z0-9]+$/i, '.webp');
  if (opts?.thumb && thumbs.has(key)) {
    const slash = webp.indexOf('/');
    return `/media/${webp.slice(0, slash)}/t/${webp.slice(slash + 1)}`;
  }
  return `/media/${webp}`;
}

/** Local path of the heavily blurred copy of a picture, or null if it has none yet. */
export function blurredUrl(url: string | null | undefined): string | null {
  const local = mediaUrl(url, { thumb: true });
  return local.startsWith('/media/') && local.includes('/t/') ? local.replace('/t/', '/b/') : null;
}
