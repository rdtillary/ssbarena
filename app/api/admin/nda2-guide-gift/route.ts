import crypto from 'crypto';
import { verifyAdmin } from '@/lib/admin-auth';
import { guideToken } from '@/lib/nda2-guide';
import { NDA2_GUIDE_PATH } from '@/lib/nda2-guide-path';
import { SITE_URL } from '@/lib/seo-pages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Admin only: makes a free link that opens the full ₹19 guide (web + PDF) without paying.
// Each visit makes a new link; ?n=5 makes five at once. Links never expire.
export async function GET(req: Request) {
  if (!(await verifyAdmin())) {
    return new Response('Sign in to SSB Arena with the admin account first, then open this page again.', { status: 403 });
  }
  const n = Math.min(20, Math.max(1, Number(new URL(req.url).searchParams.get('n')) || 1));
  const links = Array.from({ length: n }, () => {
    const id = `gift_${crypto.randomBytes(9).toString('base64url').replace(/[^A-Za-z0-9]/g, '')}`;
    return `${SITE_URL}${NDA2_GUIDE_PATH}?k=${encodeURIComponent(guideToken(id))}`;
  });
  const html = `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Free guide links</title><body style="font-family:system-ui;background:#0b1426;color:#e2e8f0;padding:24px;max-width:760px;margin:auto">
<h2>Free links: NDA 2 2027 guide</h2><p>Each link opens the full guide and PDF without paying. Send one per person. Refresh for new links, or add ?n=5.</p>
${links.map((l) => `<p><textarea readonly onclick="this.select()" style="width:100%;height:70px;font-size:14px">${l}</textarea></p>`).join('')}
</body>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
