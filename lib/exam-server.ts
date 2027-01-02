import { createServerSupabase } from '@/lib/supabase/server';
import { setProUntil } from '@/lib/pro';
import { hasInstituteAccess } from '@/lib/institute-server';
import { capsuleHasTest, capsulesOpenedBy, getSeries, testsSource } from '@/lib/exams';
import { PRO_PERIOD_DAYS } from '@/lib/pricing';

/** Makes the site read the published test list and chapter counts again (after the admin changes tests). */
export const forgetExamTests = () => {
  const memo = globalThis as { __examTests?: unknown; __capsuleStats?: unknown };
  memo.__examTests = undefined;
  memo.__capsuleStats = undefined;
};

export async function currentUser() {
  const { data } = await createServerSupabase().auth.getUser();
  return data?.user || null;
}

export const isAdminUser = (email?: string | null) =>
  Boolean(email && process.env.ADMIN_EMAIL && email.toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase());

/** The ₹999 Lifetime Pass (or a lifetime grant from the admin) opens every exam series and mock test, with no expiry. */
export async function hasLifetime(admin: any, userId: string) {
  const { data, error } = await admin
    .from('profiles')
    .select('is_pro, pro_expires_at, lifetime_pass_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data && (data.lifetime_pass_at || (data.is_pro && !data.pro_expires_at)));
}

/**
 * A running ₹99 SSB Pack subscription opens every capsule for as long as it is paid.
 * Read from the subscriptions table (not profiles.is_pro), because buying a capsule also
 * gives Pro till that exam, and that must not open the other capsules.
 */
export async function hasProSubscription(admin: any, userId: string) {
  const since = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(); // same grace as lib/pro.ts
  const { data, error } = await admin
    .from('subscriptions')
    .select('current_end')
    .eq('user_id', userId)
    .gt('current_end', since)
    .limit(1);
  if (error) return false;
  return Boolean(data?.length);
}

/**
 * Pro paid once for some months (the ₹249 pass) opens every capsule too, until those months end.
 * The end is worked out from the orders, not read from profiles.pro_expires_at, because a capsule
 * purchase also moves that date and must not open the other capsules.
 */
export async function hasProPass(admin: any, userId: string) {
  const { data: orders, error } = await admin
    .from('payment_orders')
    .select('plan, created_at')
    .eq('user_id', userId)
    .eq('status', 'paid')
    .like('plan', 'months:%')
    .order('created_at', { ascending: true });
  if (error || !orders?.length) return false;
  const [{ data: subs }, { data: p }] = await Promise.all([
    admin.from('subscriptions').select('current_end').eq('user_id', userId).not('current_end', 'is', null).order('current_end', { ascending: false }).limit(1),
    admin.from('profiles').select('is_pro, pro_expires_at').eq('id', userId).maybeSingle(),
  ]);
  const proEnd = p?.is_pro && p.pro_expires_at ? new Date(p.pro_expires_at).getTime() : 0;
  return Math.min(passEnd(orders, subs?.[0]?.current_end), proEnd) > Date.now();
}

/** When paid-once months end: each order starts when the earlier order or paid autopay month ends. */
export function passEnd(orders: { plan: string; created_at: string }[], autopayEnd?: string | null) {
  const DAY = 24 * 60 * 60 * 1000;
  let end = autopayEnd ? new Date(autopayEnd).getTime() + 2 * DAY : 0; // same grace as lib/pro.ts
  for (const o of orders) {
    end = Math.max(end, new Date(o.created_at).getTime()) + Number(o.plan.slice('months:'.length)) * PRO_PERIOD_DAYS * DAY;
  }
  return end;
}

/**
 * Every capsule the user can open, read in one go instead of once per capsule.
 * Same rules as ownsSeries below.
 */
export async function ownedSeries(admin: any, userId: string): Promise<{ all: boolean; series: Set<string> }> {
  const [life, sub, pass, inst, buys] = await Promise.all([
    hasLifetime(admin, userId),
    hasProSubscription(admin, userId),
    hasProPass(admin, userId),
    hasInstituteAccess(admin, userId),
    admin.from('exam_purchases').select('series_id, expires_at').eq('user_id', userId),
  ]);
  if (buys.error) throw new Error(buys.error.message);
  const now = new Date();
  const series = new Set<string>(
    (buys.data || []).filter((b: any) => new Date(b.expires_at) > now).flatMap((b: any) => capsulesOpenedBy(String(b.series_id)))
  );
  return { all: life || sub || pass || inst, series };
}

export async function ownsSeries(admin: any, userId: string, seriesId: string) {
  if (await hasLifetime(admin, userId)) return true;
  if (await hasProSubscription(admin, userId)) return true;
  if (await hasProPass(admin, userId)) return true;
  // A running coaching batch includes every capsule.
  if (await hasInstituteAccess(admin, userId)) return true;
  const { data, error } = await admin
    .from('exam_purchases')
    .select('expires_at')
    .eq('user_id', userId)
    .in('series_id', [seriesId, testsSource(seriesId)]); // the IMA capsule also opens the OTA one
  if (error) throw new Error(error.message);
  return Boolean((data || []).some((b: any) => new Date(b.expires_at) > new Date()));
}

/** Whether the user owns any capsule that contains this test (IMA and OTA share the English and GK tests). */
export async function canOpenTest(admin: any, userId: string, test: any) {
  const { all, series } = await ownedSeries(admin, userId);
  return all || Array.from(series).some((id) => capsuleHasTest(id, test));
}

/** The capsule a test was opened from, sent by the browser; the test's own capsule if that is missing or wrong. */
export const viewedCapsule = (capsule: unknown, test: any) =>
  typeof capsule === 'string' && getSeries(capsule) && capsuleHasTest(capsule, test) ? capsule : String(test.series_id);

/**
 * Unlocks a paid capsule and the free SSB Pack (Pro) until the exam.
 * Safe to call again: the verify route and the webhook both call it.
 */
export async function grantExam(admin: any, userId: string, orderId: string, seriesId: string) {
  const series = getSeries(seriesId);
  if (!series) throw new Error(`Unknown exam series: ${seriesId}`);

  const { data: order, error: orderErr } = await admin
    .from('payment_orders')
    .select('granted_at, amount_paise')
    .eq('razorpay_order_id', orderId)
    .single();
  if (orderErr) throw new Error(orderErr.message);
  if (order.granted_at) return;

  const { error } = await admin.from('exam_purchases').upsert(
    {
      user_id: userId,
      series_id: seriesId,
      razorpay_order_id: orderId,
      amount_paise: order.amount_paise,
      expires_at: series.endsAt,
    },
    { onConflict: 'user_id,series_id' }
  );
  if (error) throw new Error(error.message);

  // Never shortens longer access, and leaves a lifetime pass alone.
  const until = new Date(series.endsAt);
  await setProUntil(admin, userId, until);
  const { data: p, error: pErr } = await admin
    .from('profiles')
    .select('is_pro, pro_expires_at')
    .eq('id', userId)
    .single();
  if (pErr) throw new Error(pErr.message);
  if (!p.is_pro || (p.pro_expires_at && new Date(p.pro_expires_at) < until)) {
    throw new Error('SSB Pack could not be activated yet');
  }

  await admin.from('payment_orders').update({ granted_at: new Date().toISOString() }).eq('razorpay_order_id', orderId);
}

/** Marks an open attempt as submitted and scores it. Does nothing if already submitted. */
export async function finishAttempt(admin: any, attempt: any, test: any) {
  if (attempt.submitted_at) return attempt;
  const answers = attempt.answers || {};
  let correct = 0;
  let wrong = 0;
  test.questions.forEach((q: any, i: number) => {
    const a = answers[i];
    if (a === undefined || a === null) return;
    if (q.answer < 0) return; // no single answer key: not marked
    if (a === q.answer) correct++;
    else wrong++;
  });
  const score = Math.round((correct * Number(test.marks_correct) - wrong * Number(test.marks_wrong)) * 100) / 100;

  const { data, error } = await admin
    .from('mock_attempts')
    .update({
      submitted_at: new Date().toISOString(),
      answers,
      score,
      correct,
      wrong,
      skipped: test.questions.length - correct - wrong,
    })
    .eq('id', attempt.id)
    .is('submitted_at', null)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return data;
  const { data: done } = await admin.from('mock_attempts').select('*').eq('id', attempt.id).single();
  return done;
}

/** What the browser is allowed to see. Answers are included only after submission. */
export function attemptView(attempt: any, test: any, capsule: string = test.series_id) {
  const done = Boolean(attempt.submitted_at);
  return {
    attemptId: attempt.id,
    submitted: done,
    endsAt: attempt.ends_at,
    serverNow: new Date().toISOString(),
    answers: attempt.answers || {},
    test: {
      id: test.id,
      series_id: capsule,
      title: test.title,
      paper: test.paper,
      marks_correct: Number(test.marks_correct),
      marks_wrong: Number(test.marks_wrong),
      max: Math.round(test.questions.length * Number(test.marks_correct) * 100) / 100,
      questions: test.questions.map((q: any) => ({
        q: q.q,
        options: q.options,
        image: q.image || null,
        ...(done ? { answer: q.answer, explanation: q.explanation || '' } : {}),
      })),
    },
    result: done
      ? { score: Number(attempt.score), correct: attempt.correct, wrong: attempt.wrong, skipped: attempt.skipped }
      : null,
  };
}

/** How everyone did on a test: one (latest submitted) attempt per person. */
export async function testStats(admin: any, testId: number, myScore: number | null) {
  const { data } = await admin
    .from('mock_attempts')
    .select('user_id, score, correct, wrong')
    .eq('test_id', testId)
    .not('submitted_at', 'is', null)
    .order('id', { ascending: false })
    .limit(5000);
  const seen = new Set<string>();
  const rows: { score: number; correct: number; wrong: number }[] = [];
  for (const r of data || []) {
    if (seen.has(r.user_id)) continue;
    seen.add(r.user_id);
    rows.push({ score: Number(r.score), correct: r.correct, wrong: r.wrong });
  }
  const n = rows.length;
  if (!n) return null;
  const avg = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0) / n;
  const attempted = rows.filter((r) => r.correct + r.wrong > 0);
  const round = (x: number) => Math.round(x * 100) / 100;
  return {
    people: n,
    avgScore: round(avg((r) => r.score)),
    topScore: round(Math.max(...rows.map((r) => r.score))),
    avgAccuracy: attempted.length ? Math.round((attempted.reduce((a, r) => a + r.correct / (r.correct + r.wrong), 0) / attempted.length) * 100) : null,
    avgAttempted: Math.round(avg((r) => r.correct + r.wrong)),
    rank: myScore === null ? null : rows.filter((r) => r.score > myScore).length + 1,
    beat: myScore === null ? null : Math.round((rows.filter((r) => r.score < myScore).length / n) * 100),
  };
}

/** attemptView plus, for a submitted attempt, how the rest of the candidates did. */
export async function attemptViewWithStats(admin: any, attempt: any, test: any, capsule?: string) {
  const view: any = attemptView(attempt, test, capsule);
  if (view.submitted) {
    try {
      view.stats = await testStats(admin, test.id, Number(attempt.score));
    } catch {
      view.stats = null;
    }
  }
  return view;
}
