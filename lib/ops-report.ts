import { createAdminSupabase } from '@/lib/supabase/admin';
import { geminiKeys } from '@/lib/gemini-backup';
import { r2Configured } from '@/lib/r2';
import { scrub } from '@/lib/ops';

const GB = 1024 ** 3;
const MB = 1024 ** 2;

async function groqKeyOk(): Promise<'ok' | 'rejected' | 'missing' | 'unreachable'> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return 'missing';
  try {
    const r = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    });
    return r.status === 401 || r.status === 403 ? 'rejected' : 'ok';
  } catch {
    return 'unreachable';
  }
}

async function geminiKeysOk(): Promise<number> {
  const keys = geminiKeys();
  const res = await Promise.all(
    keys.map((k) =>
      fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(k)}`, {
        signal: AbortSignal.timeout(10_000),
      })
        .then((r) => r.ok)
        .catch(() => false)
    )
  );
  return res.filter(Boolean).length;
}

/** Everything the daily health email needs, plus a list of problems in plain words. */
export async function healthReport() {
  const problems: string[] = [];
  let expected = 144;
  let stats: any = null;
  try {
    const { data, error } = await createAdminSupabase().rpc('ops_stats');
    if (error) throw error;
    stats = data;
  } catch (e: any) {
    problems.push(`Database check failed: ${scrub(String(e?.message || e)).slice(0, 160)}`);
  }
  const [groq, geminiWorking] = await Promise.all([groqKeyOk(), geminiKeysOk()]);
  const geminiTotal = geminiKeys().length;

  if (groq !== 'ok') problems.push(`Groq AI key is ${groq}. AI grading is running on the Gemini backup only.`);
  if (geminiWorking === 0) problems.push(`No Gemini backup key works (${geminiTotal} set).`);
  else if (geminiWorking < geminiTotal) problems.push(`${geminiTotal - geminiWorking} of ${geminiTotal} Gemini keys are refused.`);
  if (!r2Configured()) problems.push('Recordings bucket is not set up, so recordings fill Supabase storage.');

  if (stats) {
    const beats = Number(stats.beats_24h) || 0;
    // Checks started on 21 Dec 2026; before a full day has passed, expect fewer.
    const sinceFirst = stats.first_beat ? (Date.now() - new Date(stats.first_beat).getTime()) / 600_000 : 144;
    expected = Math.max(1, Math.min(144, Math.floor(sinceFirst)));
    if (beats < expected - 10) problems.push(`Site answered ${beats} of ${expected} checks in the last 24 hours (about ${(expected - beats) * 10} minutes down or asleep).`);
    if (stats.storage_bytes > 0.9 * GB) problems.push(`Supabase storage is ${(stats.storage_bytes / GB).toFixed(2)} GB of the 1 GB free limit.`);
    if (stats.db_bytes > 400 * MB) problems.push(`Database is ${Math.round(stats.db_bytes / MB)} MB of the 500 MB free limit.`);
    if (Number(stats.errors_24h) > 300) problems.push(`${stats.errors_24h} server errors in the last 24 hours.`);
    if (Number(stats.cron_failures_24h) > 0) problems.push(`${stats.cron_failures_24h} scheduled database jobs failed in the last 24 hours.`);
    const b = stats.last_backup;
    const backupAgeH = b?.finished_at ? (Date.now() - new Date(b.finished_at).getTime()) / 3600_000 : Infinity;
    const backupRunning = b?.status === 'running' && Date.now() - new Date(b.started_at).getTime() < 20 * 60_000;
    const backupStatus = b?.status === 'running' ? 'did not finish (the server restarted during it)' : b?.status;
    if (!backupRunning && (!b || b.status !== 'ok' || backupAgeH > 30)) problems.push(`Last backup: ${b ? `${backupStatus}${b.error ? ` (${scrub(b.error).slice(0, 120)})` : ''}` : 'none yet'}.`);
    const istNow = new Date(Date.now() + 5.5 * 3600_000);
    const today = istNow.toISOString().slice(0, 10);
    if (istNow.getUTCHours() >= 7 && (stats.ca_today?.day !== today || stats.ca_today?.status !== 'ready')) {
      problems.push(`Today's current affairs are not ready (${stats.ca_today?.day || '-'}: ${stats.ca_today?.status || 'missing'}).`);
    }
  }

  return {
    status: problems.length ? 'warn' : 'ok',
    checkedAt: new Date().toISOString(),
    problems,
    ai: { groq, geminiKeys: geminiTotal, geminiWorking, callsToday: stats?.ai_calls_today ?? null, usersAt10Plus: stats?.ai_capped_today ?? null },
    recordingsBucket: r2Configured(),
    uptime: { beats24h: stats?.beats_24h ?? null, expected24h: expected, lastBeat: stats?.last_beat ?? null },
    storageGB: stats ? +(stats.storage_bytes / GB).toFixed(3) : null,
    databaseMB: stats ? Math.round(stats.db_bytes / MB) : null,
    errors24h: stats?.errors_24h ?? null,
    topErrors: (stats?.top_errors || []).map((e: any) => ({ count: e.count, source: e.source, message: scrub(String(e.message)).slice(0, 140) })),
    lastBackup: stats?.last_backup ?? null,
    currentAffairs: stats?.ca_today ?? null,
  };
}
