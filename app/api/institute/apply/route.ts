import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import {
  addDays, todayIST, parseStudents,
  INSTITUTE_PRICE_INR, MIN_BATCH_DAYS, MAX_BATCH_DAYS, MAX_APPLY_STUDENTS,
} from '@/lib/institute';
import { isHex } from '@/lib/theme';
import {
  checkLogo, createBatchSubscription, createInstitute, inviteCode, randomToken,
  reserveSeats, sha256, uploadLogo,
} from '@/lib/institute-server';

export const runtime = 'nodejs';

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// A coaching applies: saves its details and starts the autopay. Nothing unlocks until payment.
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return bad('Invalid request');
  const text = (k: string, max = 80) => String(form.get(k) || '').trim().slice(0, max);

  const name = text('name');
  const contactPerson = text('contactPerson');
  const phone = text('contactPhone').replace(/\D/g, '');
  const count = Number(form.get('students'));
  const days = Number(form.get('days'));
  const logo = form.get('logo');

  if (name.length < 3) return bad('Enter your institute name.');
  if (!contactPerson) return bad('Enter the contact person.');
  if (phone.length < 10 || phone.length > 15) return bad('Enter a valid contact mobile number.');
  if (!Number.isInteger(count) || count < 1 || count > MAX_APPLY_STUDENTS) {
    return bad(`Students must be between 1 and ${MAX_APPLY_STUDENTS}. For more, contact us.`);
  }
  if (!Number.isInteger(days) || days < MIN_BATCH_DAYS || days > MAX_BATCH_DAYS) {
    return bad(`Batch length must be between ${MIN_BATCH_DAYS} and ${MAX_BATCH_DAYS} days.`);
  }
  if (!(logo instanceof File)) return bad('Upload your logo.');
  const logoError = checkLogo(logo);
  if (logoError) return bad(logoError);
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return bad('Payments are not configured on the server.', 500);
  }

  const admin = createAdminSupabase();
  let instituteId = '';
  try {
    const token = randomToken();
    const primary = form.get('primary');
    const secondary = form.get('secondary');
    const institute = await createInstitute(admin, {
      name,
      contact_person: contactPerson,
      contact_phone: phone,
      sales_partner_name: text('salesPartner') || null,
      logo_url: await uploadLogo(admin, logo),
      primary_color: isHex(primary) ? primary : '#f59e0b',
      secondary_color: isHex(secondary) ? secondary : '#38bdf8',
      manage_token_hash: sha256(token),
    });
    instituteId = institute.id;

    const start = todayIST();
    const { data: batch, error } = await admin
      .from('batches')
      .insert({
        institute_id: institute.id,
        batch_name: text('batchName') || `${days}-day batch`,
        duration_days: days,
        start_date: start,
        end_date: addDays(start, days - 1),
        student_limit: count,
        price_per_student: INSTITUTE_PRICE_INR,
        invite_code: inviteCode(),
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);

    // One seat (and later one ID + password) per candidate, named where a name was given.
    const named = parseStudents(String(form.get('names') || '')).slice(0, count);
    const students = Array.from({ length: count }, (_, i) => named[i] || { name: `Student ${i + 1}`, email: null, phone: null });
    await reserveSeats(admin, batch.id, students);

    const sub = await createBatchSubscription(batch, name);
    await admin.from('batches').update({ razorpay_subscription_id: sub.id, autopay_status: sub.status || 'created' }).eq('id', batch.id);

    return NextResponse.json({ token, subscriptionId: sub.id, keyId: process.env.RAZORPAY_KEY_ID, amount: count * INSTITUTE_PRICE_INR });
  } catch (err: any) {
    console.error('institute apply failed', err?.error || err?.message || err);
    if (instituteId) await admin.from('institutes').delete().eq('id', instituteId);
    return bad(err?.error?.description || 'Could not start your application. Please try again.', 502);
  }
}
