import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { getRazorpay } from '@/lib/razorpay-sub';
import { addDays, parseStudents, todayIST, INSTITUTE_PRICE_INR } from '@/lib/institute';
import { isHex } from '@/lib/theme';
import {
  checkLogo, createInstitute, inviteCode, issueCredentials, randomPassword, randomToken,
  reserveSeats, sha256, syncBatch, uploadLogo,
} from '@/lib/institute-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const check = <T extends { error: any; data?: any }>(r: T) => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

export async function GET() {
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  const admin = createAdminSupabase();
  try {
    const institutes = check(await admin.from('institutes').select('*').order('created_at', { ascending: false }));
    const batches = check(await admin.from('batches').select('*').order('created_at', { ascending: false }));
    const seats = check(await admin.from('institute_enrollments').select('id, batch_id, institute_id, user_id, student_name, student_email, student_phone, login_id').order('login_id').limit(10000));
    const materials = check(await admin.from('institute_materials').select('id, institute_id, title').order('created_at', { ascending: false }));
    const payments = check(await admin.from('institute_payments').select('institute_id, amount').limit(10000));
    return NextResponse.json({
      institutes: institutes.map(({ manage_token_hash, ...i }: any) => i),
      batches, seats, materials, payments,
    });
  } catch (e: any) {
    return bad(`${e.message} (has the SQL migration been run?)`, 500);
  }
}

// Every founder action posts here as form data with an "action" field.
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  const form = await req.formData();
  const text = (k: string) => String(form.get(k) || '').trim();
  const id = text('id');
  const admin = createAdminSupabase();

  const syncInstitute = async (instituteId: string) => {
    const rows = check(await admin.from('batches').select('id').eq('institute_id', instituteId));
    for (const b of rows) await syncBatch(admin, b.id);
  };

  const readBatch = () => {
    const days = Number(text('days'));
    const start = text('start') || todayIST();
    const end = text('end') || addDays(start, days - 1);
    const limit = Number(text('limit'));
    const paid = Number(text('paid') || 0);
    const price = Number(text('price') || INSTITUTE_PRICE_INR);
    const length = Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
    if (!(length >= 1 && length <= 366)) throw new Error('Check the batch dates or duration.');
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new Error('Headcount must be 1 to 1000.');
    if (!(paid >= 0) || !(price >= 0)) throw new Error('Amounts cannot be negative.');
    return { batch_name: text('batchName') || `${length}-day batch`, duration_days: length, start_date: start, end_date: end, student_limit: limit, price_per_student: price, total_amount_paid: paid };
  };

  const recordPayment = async (instituteId: string, batchId: string, amount: number) => {
    if (amount > 0) {
      check(await admin.from('institute_payments').insert({ payment_id: `manual_${randomPassword(16)}`, institute_id: instituteId, batch_id: batchId, amount }));
    }
  };

  try {
    switch (text('action')) {
      case 'saveInstitute': {
        const name = text('name');
        if (name.length < 3) return bad('Enter the institute name.');
        const fields: Record<string, any> = {
          name,
          primary_color: isHex(text('primary')) ? text('primary') : '#f59e0b',
          secondary_color: isHex(text('secondary')) ? text('secondary') : '#38bdf8',
          contact_person: text('contactPerson') || null,
          contact_phone: text('contactPhone') || null,
          sales_partner_name: text('salesPartner') || null,
          commission_percent: Math.min(100, Math.max(0, Number(text('commission') || 20))),
          is_active: text('active') === 'true',
        };
        const logo = form.get('logo');
        if (logo instanceof File && logo.size) {
          const err = checkLogo(logo);
          if (err) return bad(err);
          fields.logo_url = await uploadLogo(admin, logo);
        }
        if (id) {
          check(await admin.from('institutes').update(fields).eq('id', id));
          await syncInstitute(id);
        } else {
          await createInstitute(admin, fields);
        }
        return NextResponse.json({ ok: true });
      }
      case 'createBatch': {
        const b = readBatch();
        const batch = check(await admin.from('batches').insert({ ...b, institute_id: id, invite_code: inviteCode(), is_live: true }).select('*').single());
        await recordPayment(id, batch.id, b.total_amount_paid);
        return NextResponse.json({ ok: true });
      }
      // One click: a running batch is extended; a finished one is cloned and its students moved over.
      case 'renewBatch': {
        const old = check(await admin.from('batches').select('*').eq('id', id).single());
        if (old.autopay_status === 'active') return bad('This batch renews by autopay. Cancel autopay first to renew it by hand.');
        const paid = Number(text('paid') || 0);
        if (!(paid >= 0)) return bad('Amount cannot be negative.');
        let batchId = old.id;
        if (old.end_date >= todayIST()) {
          check(await admin.from('batches').update({
            end_date: addDays(old.end_date, old.duration_days),
            total_amount_paid: Number(old.total_amount_paid) + paid,
            is_live: true,
          }).eq('id', old.id));
        } else {
          const start = todayIST();
          const batch = check(await admin.from('batches').insert({
            institute_id: old.institute_id,
            batch_name: `${old.batch_name.replace(/ \(renewed\)$/, '')} (renewed)`,
            duration_days: old.duration_days,
            start_date: start,
            end_date: addDays(start, old.duration_days - 1),
            student_limit: old.student_limit,
            price_per_student: old.price_per_student,
            total_amount_paid: paid,
            invite_code: inviteCode(),
            is_live: true,
          }).select('*').single());
          batchId = batch.id;
          check(await admin.from('institute_enrollments').update({ batch_id: batchId }).eq('batch_id', old.id));
        }
        await recordPayment(old.institute_id, batchId, paid);
        await syncBatch(admin, batchId);
        return NextResponse.json({ ok: true });
      }
      case 'addStudents': {
        const students = parseStudents(text('students'));
        if (!students.length) return bad('No students found in that list.');
        const added = await reserveSeats(admin, id, students);
        await syncBatch(admin, id);
        return NextResponse.json({ ok: true, message: `${added} of ${students.length} added${added < students.length ? ' (batch is full)' : ''}.` });
      }
      case 'issueIds':
        return NextResponse.json(await issueCredentials(admin, id));
      case 'resetPassword': {
        const seat = check(await admin.from('institute_enrollments').select('user_id, login_id, student_name').eq('id', id).single());
        if (!seat.user_id) return bad('This student has no login yet.');
        const user = await admin.auth.admin.getUserById(seat.user_id);
        const password = randomPassword();
        check(await admin.auth.admin.updateUserById(seat.user_id, { password }));
        const login = String(user.data?.user?.email || '').split('@')[0];
        return NextResponse.json({ credentials: [{ name: seat.student_name, loginId: login.toUpperCase(), password }] });
      }
      case 'removeStudent':
        check(await admin.rpc('remove_seat', { p_enrollment: id }));
        return NextResponse.json({ ok: true });
      case 'cancelAutopay': {
        const b = check(await admin.from('batches').select('razorpay_subscription_id').eq('id', id).single());
        await getRazorpay().subscriptions.cancel(b.razorpay_subscription_id, false);
        check(await admin.from('batches').update({ autopay_status: 'cancelled' }).eq('id', id));
        return NextResponse.json({ ok: true });
      }
      // A fresh private manage link for the coaching (the old one stops working).
      case 'manageLink': {
        const token = randomToken();
        check(await admin.from('institutes').update({ manage_token_hash: sha256(token) }).eq('id', id));
        return NextResponse.json({ managePath: `/apply#manage=${token}` });
      }
      case 'addMaterial': {
        const title = text('title');
        if (!title) return bad('Enter a title.');
        let fileUrl: string | null = null;
        const file = form.get('file');
        if (file instanceof File && file.size) {
          if (file.size > 15 * 1024 * 1024) return bad('The file must be under 15 MB.');
          const safe = file.name.replace(/[^\w.-]+/g, '-').slice(-60);
          fileUrl = `${id}/${Date.now()}-${safe}`;
          check(await admin.storage.from('institute-materials').upload(fileUrl, Buffer.from(await file.arrayBuffer()), { contentType: file.type || 'application/octet-stream' }));
        } else if (text('link')) {
          if (!text('link').startsWith('https://')) return bad('The link must start with https://');
          fileUrl = text('link');
        }
        check(await admin.from('institute_materials').insert({ institute_id: id, title, description: text('description') || null, file_url: fileUrl }));
        return NextResponse.json({ ok: true });
      }
      case 'deleteMaterial': {
        const m = check(await admin.from('institute_materials').select('file_url').eq('id', id).single());
        if (m.file_url && !m.file_url.startsWith('https://')) await admin.storage.from('institute-materials').remove([m.file_url]);
        check(await admin.from('institute_materials').delete().eq('id', id));
        return NextResponse.json({ ok: true });
      }
      default:
        return bad('Unknown action');
    }
  } catch (e: any) {
    console.error('admin institutes', e?.error || e?.message);
    return bad(e?.error?.description || e?.message || 'Request failed', 500);
  }
}
