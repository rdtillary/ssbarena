import { APP_LINK, AUTH_CODE, safeNext } from '@/lib/app-signin';
import { numberFor } from '@/lib/app-signin-codes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Where Chrome lands after Google, when the sign-in began in the downloaded app. A bare page, not a
// site page: the site's own scripts would try to use the code in Chrome, where it cannot work.
export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const code = params.get('code') || '';
  if (!AUTH_CODE.test(code)) {
    return page(`<h1>Google sign-in did not finish</h1><p>Go back to the SSB Arena app and tap <b>Continue with Google</b> again.</p>`);
  }
  const number = numberFor(code);
  const typed = number
    ? `<div class="num">${number.slice(0, 3)} ${number.slice(3)}</div>`
    : '<p>Too many people are signing in. Go back to the app and try again in a minute.</p>';

  if (params.get('v') !== '2') {
    return page(`<h1>Almost done</h1><p>Go back to the <b>SSB Arena app</b> and type this number:</p>${typed}
<p class="small">It works for 5 minutes. Do not share it with anyone.</p>`);
  }
  // Both values were checked above, so they hold no characters that could break out of the page.
  const link = `${APP_LINK}?code=${code}&next=${encodeURIComponent(safeNext(params.get('next')))}`;
  return page(`<h1>You are signed in</h1><p>Opening the SSB Arena app…</p>
<a class="btn" href="${link.replace(/&/g, '&amp;')}">Open SSB Arena app</a>
<p class="small">App not opening? Go back to it yourself and type this number:</p>${typed}
<p class="small">It works for 5 minutes. Do not share it with anyone.</p>
<script>addEventListener("load",function(){location.href=${JSON.stringify(link)}})</script>`);
}

function page(body: string) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>SSB Arena sign-in</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090D16;color:#e2e8f0;font:16px/1.55 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
main{max-width:360px}h1{color:#f5b829;font-size:26px;margin:0 0 8px}.num{font-size:46px;font-weight:800;letter-spacing:4px;color:#fff;margin:14px 0}
.btn{display:block;margin:20px 0;padding:16px;border-radius:14px;background:#f5b829;color:#171204;font-weight:800;text-decoration:none}.small{font-size:14px;color:#94a3b8}
</style></head><body><main>${body}</main></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }
  );
}
