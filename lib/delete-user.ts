import { createAdminSupabase } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay-sub';
import { deleteFromR2, r2KeyOf } from '@/lib/r2';

const BUCKET = 'narration-audio';

// "https://x.supabase.co/storage/v1/object/public/narration-audio/guest/abc/1.webm" -> "guest/abc/1.webm"
const pathOf = (url?: string | null) => {
  const i = String(url || '').indexOf(`/${BUCKET}/`);
  return i === -1 ? null : decodeURIComponent(String(url).slice(i + BUCKET.length + 2).split('?')[0]);
};

// Permanently deletes one user and everything linked to them: Razorpay autopay,
// audio files, results, payments, referrals, profile and the login account.
// Used by the admin panel and by the user's own "Delete my account" page.
export async function deleteUserCompletely(userId: string): Promise<{ error: string | null; notes: string[] }> {
  const admin = createAdminSupabase();
  const notes: string[] = [];

  // 1) Stop any live Razorpay autopay so the user is never charged again.
  try {
    const { data: subs } = await admin
      .from('subscriptions')
      .select('razorpay_subscription_id')
      .eq('user_id', userId)
      .in('status', ['created', 'authenticated', 'active', 'cancelling', 'pending', 'halted', 'paused']);
    for (const s of subs || []) {
      try {
        await getRazorpay().subscriptions.cancel(s.razorpay_subscription_id, false);
      } catch (e: any) {
        notes.push(`Could not cancel subscription ${s.razorpay_subscription_id} on Razorpay (may already be ended).`);
      }
    }
  } catch {}

  // 2) Delete their audio files from storage.
  const paths = new Set<string>();
  const r2Keys = new Set<string>();
  for (const [table, col] of [
    ['ppdt_recordings', 'audio_url'],
    ['lecturette_attempts', 'audio_url'],
    ['user_attempts', 'audio_url'],
  ] as const) {
    const { data } = await admin.from(table).select(col).eq('user_id', userId).limit(10000);
    (data || []).forEach((r: any) => {
      const k = r2KeyOf(r[col]);
      if (k) r2Keys.add(k);
      const p = k ? null : pathOf(r[col]);
      if (p) paths.add(p);
    });
  }
  const all = Array.from(paths);
  for (let i = 0; i < all.length; i += 100) {
    const { error } = await admin.storage.from(BUCKET).remove(all.slice(i, i + 100));
    if (error) notes.push(`Some audio files could not be removed: ${error.message}`);
  }

  const r2Failed = await deleteFromR2(Array.from(r2Keys));
  if (r2Failed) notes.push(`${r2Failed} audio files could not be removed from Cloudflare R2.`);

  // 3) Delete rows that do not cascade automatically, plus a safety pass over the rest.
  for (const table of [
    'ppdt_recordings',
    'lecturette_attempts',
    'user_attempts',
    'candidate_messages',
    'referral_earnings',
    'referrals',
    'subscription_payments',
    'subscriptions',
    'upi_payments',
    'payment_orders',
    'onboarding_responses',
  ]) {
    const { error } = await admin.from(table).delete().eq('user_id', userId);
    if (error && !/does not exist|schema cache/i.test(error.message)) notes.push(`${table}: ${error.message}`);
  }
  await admin.from('profiles').delete().eq('id', userId);

  // 4) Finally remove the login account itself.
  const { error: delErr } = await admin.auth.admin.deleteUser(userId);
  return { error: delErr?.message || null, notes };

}
