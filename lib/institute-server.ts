import crypto from 'crypto';
import { getRazorpay } from '@/lib/razorpay-sub';
import { ID_DOMAIN } from '@/lib/login-id';
import { batchStatus, type Branding } from '@/lib/institute';

export const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
export const randomToken = () => crypto.randomBytes(24).toString('hex');

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // no look-alike characters
export const randomPassword = (n = 8) =>
  Array.from({ length: n }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

export const inviteCode = () => `B-${randomPassword(8).toUpperCase()}`;

export function branding(i: any): Branding {
  return { name: i.name, slug: i.slug, logoUrl: i.logo_url, primary: i.primary_color, secondary: i.secondary_color };
}

/** Creates the institute with a free slug and login-ID prefix. */
export async function createInstitute(admin: any, fields: Record<string, any>) {
  const words = String(fields.name).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const base = words.replace(/ /g, '-').slice(0, 40) || 'academy';
  const letters = (words.replace(/[^a-z]/g, '') + 'ac').slice(0, 4).toUpperCase();
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await admin
      .from('institutes')
      .insert({
        ...fields,
        slug: attempt ? `${base}-${randomPassword(4)}` : base,
        code: `${letters}${crypto.randomInt(10, 100)}`,
      })
      .select('*')
      .single();
    if (!error) return data;
    if (error.code !== '23505') throw new Error(error.message);
  }
  throw new Error('Could not create a unique link. Try a slightly different name.');
}

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export function checkLogo(file: File) {
  if (!LOGO_TYPES.includes(file.type)) return 'Use a PNG, JPG or WebP logo.';
  if (file.size > 3 * 1024 * 1024) return 'The logo must be under 3 MB.';
  return '';
}

export async function uploadLogo(admin: any, file: File) {
  const path = `${Date.now()}-${randomPassword(6)}.${file.type.split('/')[1]}`;
  const { error } = await admin.storage
    .from('institute-logos')
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return admin.storage.from('institute-logos').getPublicUrl(path).data.publicUrl as string;
}

export async function reserveSeats(admin: any, batchId: string, students: { name: string; email: string | null; phone: string | null }[]) {
  let added = 0;
  for (const s of students) {
    const { error } = await admin.rpc('reserve_seat', { p_batch: batchId, p_name: s.name, p_email: s.email, p_phone: s.phone });
    if (error) {
      if (/BATCH_FULL/.test(error.message)) break;
      throw new Error(error.message);
    }
    added++;
  }
  return added;
}

export async function syncBatch(admin: any, batchId: string) {
  const { error } = await admin.rpc('sync_batch_access', { p_batch: batchId });
  if (error) throw new Error(error.message);
}

/** Creates the login for one seat. Returns null if the seat already has one. */
export async function createSeatAccount(admin: any, seat: any) {
  if (seat.user_id) return null;
  const password = randomPassword();
  const { data, error } = await admin.auth.admin.createUser({
    email: `${seat.login_id.toLowerCase()}@${ID_DOMAIN}`,
    password,
    email_confirm: true,
    user_metadata: { full_name: seat.student_name },
  });
  if (error) {
    if (/already/i.test(error.message)) return null; // another request made it first
    throw new Error(error.message);
  }
  const { data: claimed, error: claimErr } = await admin
    .from('institute_enrollments')
    .update({ user_id: data.user.id })
    .eq('id', seat.id)
    .is('user_id', null)
    .select('id');
  if (claimErr || !claimed?.length) {
    await admin.auth.admin.deleteUser(data.user.id);
    return null;
  }
  return { name: seat.student_name as string, loginId: seat.login_id as string, password };
}

/** Logins for up to `max` seats that have none yet. Passwords are never stored in readable form. */
export async function issueCredentials(admin: any, batchId: string, max = 40) {
  const { data: seats, error } = await admin
    .from('institute_enrollments')
    .select('*')
    .eq('batch_id', batchId)
    .is('user_id', null)
    .order('login_id')
    .limit(max);
  if (error) throw new Error(error.message);
  const made: { name: string; loginId: string; password: string }[] = [];
  for (const seat of seats || []) {
    const c = await createSeatAccount(admin, seat);
    if (c) made.push(c);
  }
  await syncBatch(admin, batchId);
  const { count } = await admin
    .from('institute_enrollments')
    .select('id', { count: 'exact', head: true })
    .eq('batch_id', batchId)
    .is('user_id', null);
  return { credentials: made, remaining: count || 0 };
}

export async function hasInstituteAccess(admin: any, userId: string) {
  const { data } = await admin
    .from('institute_enrollments')
    .select('batches(is_live, start_date, end_date), institutes(is_active)')
    .eq('user_id', userId)
    .maybeSingle();
  return Boolean(data?.institutes?.is_active && data.batches && batchStatus(data.batches) === 'active');
}

/**
 * Applies one Razorpay charge to a batch (verify and webhook both call this; it counts once).
 */
export async function applyBatchPayment(admin: any, batchId: string, paymentId: string, amountPaise: number) {
  const { error } = await admin.rpc('apply_institute_payment', {
    p_batch: batchId,
    p_payment: paymentId,
    p_amount: amountPaise / 100,
  });
  if (error) throw new Error(error.message);
  await syncBatch(admin, batchId); // runs on retries too
}

/** Autopay every `batch.duration_days` days for price x seats. */
export async function createBatchSubscription(batch: any, instituteName: string) {
  const rz = getRazorpay();
  const plan = await rz.plans.create({
    period: 'daily',
    interval: batch.duration_days,
    item: {
      name: `${instituteName} batch (${batch.duration_days} days)`.slice(0, 120),
      amount: Math.round(Number(batch.price_per_student) * 100),
      currency: 'INR',
    },
  });
  return rz.subscriptions.create({
    plan_id: plan.id,
    quantity: batch.student_limit,
    total_count: 12, // the coaching can stop it at any time
    customer_notify: 1,
    notes: { batch_id: batch.id },
  });
}

/** The institute whose private manage token this is, or null. */
export async function instituteByToken(admin: any, token: unknown) {
  if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) return null;
  const { data } = await admin.from('institutes').select('*').eq('manage_token_hash', sha256(token)).maybeSingle();
  return data;
}
