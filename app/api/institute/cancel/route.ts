import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay-sub';
import { instituteByToken } from '@/lib/institute-server';

export const runtime = 'nodejs';

// The coaching stops its own autopay. Access stays until the paid batch ends.
export async function POST(req: Request) {
  const { token, batchId } = await req.json().catch(() => ({}));
  const admin = createAdminSupabase();
  const institute = await instituteByToken(admin, token);
  if (!institute) return NextResponse.json({ error: 'Invalid link' }, { status: 403 });
  const { data: batch } = await admin.from('batches').select('id, razorpay_subscription_id').eq('id', batchId).eq('institute_id', institute.id).maybeSingle();
  if (!batch?.razorpay_subscription_id) return NextResponse.json({ error: 'No autopay on this batch' }, { status: 404 });
  try {
    await getRazorpay().subscriptions.cancel(batch.razorpay_subscription_id, false);
  } catch (err: any) {
    console.error('institute cancel failed', err?.error || err);
    return NextResponse.json({ error: err?.error?.description || 'Could not cancel. Please try again.' }, { status: 502 });
  }
  await admin.from('batches').update({ autopay_status: 'cancelled' }).eq('id', batch.id);
  return NextResponse.json({ success: true });
}
