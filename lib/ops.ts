import crypto from 'crypto';
import { createAdminSupabase } from '@/lib/supabase/admin';

/**
 * Free error tracking (no Sentry account needed): every server console.error is grouped by a
 * fingerprint of its message and counted per day in public.app_errors. The daily health report
 * (GitHub Actions, see .github/workflows/site-health.yml) shows the top ones.
 */

const MAX_PENDING = 200;
const pending = new Map<string, { source: string; message: string; count: number }>();
let timer: NodeJS.Timeout | null = null;

/** Removes things that could identify a person before an error is stored. */
export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<email>')
    .replace(/\b(?:\+?91[- ]?)?[6-9]\d{9}\b/g, '<phone>')
    .replace(/\b(?:eyJ|sk-|gsk_|AIza|AQ\.)[\w.-]{10,}/g, '<token>')
    .replace(/\borg_[a-z0-9]{10,}/gi, 'org_<id>')
    .replace(/([?&](?:key|token|secret|code)=)[^&\s]+/gi, '$1<hidden>');
}

/** Same error, different ids/numbers: same fingerprint. */
const fingerprintOf = (source: string, message: string) =>
  crypto
    .createHash('sha1')
    .update(source + '|' + message.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '#').replace(/\d+/g, '#').slice(0, 300))
    .digest('hex')
    .slice(0, 16);

function stringify(args: unknown[]): string {
  return args
    .map((a) => {
      if (a instanceof Error) return `${a.name}: ${a.message}${a.stack ? '\n' + a.stack.split('\n').slice(1, 4).join('\n') : ''}`;
      if (typeof a === 'string') return a;
      try {
        return JSON.stringify(a);
      } catch {
        return String(a);
      }
    })
    .join(' ');
}

async function flush() {
  timer = null;
  if (!pending.size || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const items = Array.from(pending.entries());
  pending.clear();
  try {
    const admin = createAdminSupabase();
    await Promise.all(
      items.map(([fp, e]) =>
        admin.rpc('log_app_error', { p_fingerprint: fp, p_source: e.source, p_message: e.message, p_count: e.count })
      )
    );
  } catch {
    // Never let error logging break the app.
  }
}

export function recordError(source: string, raw: string) {
  const message = scrub(raw).slice(0, 1000);
  if (!message.trim()) return;
  const fp = fingerprintOf(source, message);
  const cur = pending.get(fp);
  if (cur) cur.count++;
  else if (pending.size < MAX_PENDING) pending.set(fp, { source, message, count: 1 });
  if (!timer) timer = setTimeout(flush, 5000);
}

let installed = false;
/** Called once from instrumentation.ts on the Node server. */
export function captureConsoleErrors() {
  if (installed) return;
  installed = true;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    original(...args);
    try {
      recordError('server', stringify(args));
    } catch {}
  };
  process.on('unhandledRejection', (reason) => recordError('server', 'Unhandled rejection: ' + stringify([reason])));
}
