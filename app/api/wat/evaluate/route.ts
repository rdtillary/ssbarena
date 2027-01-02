import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkAiCap, countAiUse } from '@/lib/ai-cap';
import { generateWatReport, type WatReport, type WatResponse } from '@/lib/wat-ai';
import { hasInstituteAccess } from '@/lib/institute-server';
import { STARTER_OPEN_ITEMS } from '@/lib/first-test';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * The report of the short first test (payload.starter) is shown in part to people without Pro:
 * the score, the verdict and the first sentences. The rest is left out here, not hidden in the browser.
 */
async function shownReport(admin: any, userId: string, starter: boolean, report: WatReport) {
  if (!starter) return { report, locked: 0 };
  const { data: p } = await admin.from('profiles').select('is_pro, pro_expires_at').eq('id', userId).maybeSingle();
  const pro = p?.is_pro && (!p.pro_expires_at || new Date(p.pro_expires_at) > new Date());
  if (pro || (await hasInstituteAccess(admin, userId))) return { report, locked: 0 };
  const items = report.items.map((it, i) => (i < STARTER_OPEN_ITEMS ? it : { ...it, tip: '', better: '' }));
  return { report: { ...report, items, improve: [] }, locked: Math.max(0, items.length - STARTER_OPEN_ITEMS) };
}

// Returns the AI psychologist review of a typed WAT attempt, generating and saving it the first time.
export async function POST(req: Request) {
  const { data: auth } = await createServerSupabase().auth.getUser();
  if (!auth?.user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });

  let attemptId: unknown;
  try {
    attemptId = (await req.json())?.attempt_id;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if (!attemptId) return NextResponse.json({ error: 'Missing attempt.' }, { status: 400 });

  const admin = createAdminSupabase();
  const { data: attempt } = await admin
    .from('user_attempts')
    .select('id, user_id, attempt_type, scenario_title, payload')
    .eq('id', attemptId)
    .single();
  if (!attempt || attempt.user_id !== auth.user.id || attempt.attempt_type !== 'WAT') {
    return NextResponse.json({ error: 'Attempt not found.' }, { status: 404 });
  }

  const payload = (attempt.payload || {}) as { responses?: WatResponse[]; ai?: WatReport; starter?: boolean };
  const responses = Array.isArray(payload.responses) ? payload.responses : [];
  const base = { title: attempt.scenario_title, responses };
  const shown = (report: WatReport) => shownReport(admin, attempt.user_id, Boolean(payload.starter), report);
  if (payload.ai) return NextResponse.json({ ...base, ...(await shown(payload.ai)) });
  if (!responses.some((r) => String(r?.sentence || '').trim())) {
    return NextResponse.json({ error: 'This attempt has no typed sentences to review.' }, { status: 422 });
  }

  const cap = await checkAiCap(req);
  if (!cap.ok) return NextResponse.json({ error: cap.message, capped: true }, { status: 429 });

  try {
    const report = await generateWatReport(responses);
    await countAiUse(cap);
    await admin.from('user_attempts').update({ payload: { ...payload, ai: report } }).eq('id', attempt.id);
    return NextResponse.json({ ...base, ...(await shown(report)) });
  } catch (err: any) {
    console.error('WAT evaluate failed', err);
    return NextResponse.json(
      { error: 'Your sentences are saved. The report is taking longer than usual: press Retry, or open it from your Vault in about 15 minutes.' },
      { status: 502 }
    );
  }
}
