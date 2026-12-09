import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAY = 24 * 60 * 60 * 1000;
const PAGE = 100;

async function people(admin: any, ids: string[]) {
  const out: Record<string, { email: string; name: string }> = {};
  if (!ids.length) return out;
  const { data } = await admin.from('profiles').select('id, email, full_name').in('id', ids);
  (data || []).forEach((p: any) => (out[p.id] = { email: p.email || '', name: p.full_name || '' }));
  return out;
}

// GET            -> visit stats, recording totals, first page of recordings (with full AI results), earlier signed-in attempts
// GET ?offset=N  -> next page of recordings only
export async function GET(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const admin = createAdminSupabase();
  const offset = Math.max(0, Number(new URL(req.url).searchParams.get('offset')) || 0);

  const { data: sc } = await admin.from('ppdt_scenarios').select('id, recommended_story, olq_highlights');
  const stories = new Map<number, any>((sc || []).map((s: any) => [s.id, s]));

  const { data: rows, error, count } = await admin
    .from('ppdt_recordings')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + PAGE - 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const who = await people(admin, Array.from(new Set((rows || []).map((r: any) => r.user_id).filter(Boolean))) as string[]);
  const recordings = (rows || []).map((r: any) => ({
    id: r.id,
    source: 'recording',
    visitor_id: r.visitor_id,
    email: who[r.user_id]?.email || '',
    name: who[r.user_id]?.name || '',
    scenario_title: r.scenario_title || '',
    recommended_story: stories.get(r.scenario_id)?.recommended_story || '',
    story_olqs: stories.get(r.scenario_id)?.olq_highlights || [],
    audio_url: r.audio_url,
    transcript: r.transcript,
    main_action: r.main_action || '',
    valid: r.valid,
    story_score: r.story_score,
    narration_score: r.narration_score,
    total_score: r.total_score,
    max_score: 60,
    duration_seconds: r.duration_seconds || 0,
    result: r.result || null,
    created_at: r.created_at,
  }));

  if (offset > 0) return NextResponse.json({ recordings, total: count || 0 });

  // ---- visit stats ----
  const now = Date.now();
  const { count: totalVisits } = await admin.from('site_visits').select('id', { count: 'exact', head: true });
  const { data: recent } = await admin
    .from('site_visits')
    .select('visitor_id, created_at')
    .gte('created_at', new Date(now - 30 * DAY).toISOString())
    .order('created_at', { ascending: false })
    .limit(100000);
  const { data: allVisitors } = await admin.from('site_visits').select('visitor_id').limit(200000);
  const uniqueAll = new Set((allVisitors || []).map((v: any) => v.visitor_id)).size;

  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  let today = 0;
  let last7 = 0;
  const perDay: Record<string, number> = {};
  for (const v of recent || []) {
    const t = new Date(v.created_at).getTime();
    if (t >= startToday.getTime()) today++;
    if (t >= now - 7 * DAY) last7++;
    const key = new Date(t).toLocaleDateString('en-CA');
    perDay[key] = (perDay[key] || 0) + 1;
  }
  const days: { date: string; visits: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const key = new Date(now - i * DAY).toLocaleDateString('en-CA');
    days.push({ date: key, visits: perDay[key] || 0 });
  }

  const { data: rv } = await admin.from('ppdt_recordings').select('visitor_id').limit(100000);
  const recordingUsers = new Set((rv || []).map((r: any) => r.visitor_id)).size;

  // ---- earlier attempts (signed-in users, saved before anonymous IDs existed) ----
  const { data: first } = await admin
    .from('ppdt_recordings')
    .select('created_at')
    .order('created_at', { ascending: true })
    .limit(1);
  const cutoff = first?.[0]?.created_at || new Date(now + DAY).toISOString();
  const { data: old } = await admin
    .from('user_attempts')
    .select('id, user_id, scenario_id, scenario_title, story_score, narration_score, total_score, max_score, transcript, audio_url, payload, olq_report, created_at')
    .eq('attempt_type', 'PPDT')
    .lt('created_at', cutoff)
    .order('created_at', { ascending: false })
    .limit(300);
  const oldWho = await people(admin, Array.from(new Set((old || []).map((r: any) => r.user_id).filter(Boolean))) as string[]);
  const legacy = (old || []).map((r: any) => {
    const p = r.payload || {};
    const rep = r.olq_report;
    return {
      id: r.id,
      source: 'attempt',
      visitor_id: '',
      user_id: r.user_id,
      email: oldWho[r.user_id]?.email || 'unknown',
      name: oldWho[r.user_id]?.name || '',
      scenario_title: r.scenario_title,
      recommended_story: stories.get(r.scenario_id)?.recommended_story || '',
      story_olqs: stories.get(r.scenario_id)?.olq_highlights || [],
      audio_url: r.audio_url,
      transcript: r.transcript,
      main_action: p.mainAction || '',
      valid: true,
      story_score: r.story_score,
      narration_score: r.narration_score,
      total_score: r.total_score,
      max_score: r.max_score,
      duration_seconds: 0,
      result: {
        ...p,
        olq: p.olq || (rep?.scores ? { scores: rep.scores, remarks: rep.remarks } : undefined),
        strengths: p.strengths ?? rep?.strengths,
        improvements: p.improvements ?? rep?.improvements,
        summary: rep?.summary,
      },
      created_at: r.created_at,
    };
  });

  // ---- new sign-ups and new Pro users per day (Indian time), last 14 days ----
  const istDate = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const countOn = async (column: 'created_at' | 'pro_since', date: string) => {
    const start = new Date(`${date}T00:00:00+05:30`).getTime();
    const { count } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .gte(column, new Date(start).toISOString())
      .lt(column, new Date(start + DAY).toISOString());
    return count || 0;
  };
  // Fails until the pro_since SQL has been run.
  const { error: proError } = await admin.from('profiles').select('pro_since').limit(1);
  const growthDays = await Promise.all(
    Array.from({ length: 14 }, (_, i) => istDate(now - (13 - i) * DAY)).map(async (date) => ({
      date,
      signups: await countOn('created_at', date),
      pro: proError ? 0 : await countOn('pro_since', date),
    }))
  );
  const { count: totalUsers } = await admin.from('profiles').select('id', { count: 'exact', head: true });
  const { count: activePro } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('is_pro', true)
    .or(`pro_expires_at.is.null,pro_expires_at.gt.${new Date(now).toISOString()}`);

  // ---- app downloads (read in pages: Supabase returns at most 1000 rows a time) ----
  const events: { kind: string; device_id: string }[] = [];
  let appReady = true;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from('app_events').select('kind, device_id').order('id').range(from, from + 999);
    if (error) {
      appReady = false; // the app_events SQL has not been run yet
      break;
    }
    events.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const devices = (kind: string) => new Set(events.filter((e) => e.kind === kind).map((e) => e.device_id)).size;
  const app = {
    ready: appReady,
    downloads: events.filter((e) => e.kind === 'download').length,
    downloaders: devices('download'),
    appDevices: devices('app_open'),
  };

  // ---- campaign links (utm-tagged visits and the sign-ups they brought), last 60 days ----
  const since = new Date(now - 60 * DAY).toISOString();
  type Row = { key: string; source: string; medium: string; campaign: string; visitors: Set<string>; signups: number; pro: number };
  const byKey = new Map<string, Row>();
  const row = (source: string, medium: string, campaign: string) => {
    const key = `${source}|${medium}|${campaign}`;
    let r = byKey.get(key);
    if (!r) byKey.set(key, (r = { key, source, medium, campaign, visitors: new Set(), signups: 0, pro: 0 }));
    return r;
  };
  for (let from = 0; ; from += 1000) {
    const { data } = await admin
      .from('site_visits')
      .select('visitor_id, path')
      .like('path', '%utm_%')
      .gte('created_at', since)
      .order('id')
      .range(from, from + 999);
    for (const v of data || []) {
      const q = new URLSearchParams(String(v.path || '').split('?')[1] || '');
      row(q.get('utm_source') || '', q.get('utm_medium') || '', q.get('utm_campaign') || '').visitors.add(v.visitor_id);
    }
    if (!data || data.length < 1000) break;
  }
  // Fails until the signup_sources SQL has been run.
  const { data: srcRows, error: srcError } = await admin
    .from('signup_sources')
    .select('user_id, utm_source, utm_medium, utm_campaign')
    .gte('created_at', since)
    .limit(20000);
  if (!srcError && srcRows?.length) {
    const ids = srcRows.map((r: any) => r.user_id);
    const paying = new Set<string>();
    for (let i = 0; i < ids.length; i += 500) {
      const { data: pros } = await admin
        .from('profiles')
        .select('id')
        .in('id', ids.slice(i, i + 500))
        .eq('is_pro', true)
        .or(`pro_expires_at.is.null,pro_expires_at.gt.${new Date(now).toISOString()}`);
      (pros || []).forEach((p: any) => paying.add(p.id));
    }
    for (const r of srcRows as any[]) {
      const c = row(r.utm_source || '', r.utm_medium || '', r.utm_campaign || '');
      c.signups++;
      if (paying.has(r.user_id)) c.pro++;
    }
  }
  const campaigns = {
    ready: !srcError,
    rows: Array.from(byKey.values())
      .map(({ visitors, ...r }) => ({ ...r, visitors: visitors.size }))
      .sort((a, b) => b.signups - a.signups || b.visitors - a.visitors)
      .slice(0, 50),
  };

  return NextResponse.json({
    app,
    campaigns,
    growth: { days: growthDays, totalUsers: totalUsers || 0, activePro: activePro || 0, proReady: !proError },
    stats: {
      totalVisits: totalVisits || 0,
      uniqueVisitors: uniqueAll,
      visitsToday: today,
      visits7d: last7,
      recordings: count || 0,
      recordingUsers,
      days,
    },
    recordings,
    legacy,
    total: count || 0,
  });
}
