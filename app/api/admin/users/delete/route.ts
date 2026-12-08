import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { deleteUserCompletely } from '@/lib/delete-user';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Permanently deletes one user and everything linked to them. Admin only.
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

  const { id } = await req.json().catch(() => ({}));
  const userId = String(id || '');
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return NextResponse.json({ error: 'Invalid user id.' }, { status: 400 });

  const admin = createAdminSupabase();
  const { data: target } = await admin.auth.admin.getUserById(userId);
  if (!target?.user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  if (adminEmail && target.user.email?.toLowerCase() === adminEmail) {
    return NextResponse.json({ error: 'The admin account cannot be deleted.' }, { status: 400 });
  }

  const { error, notes } = await deleteUserCompletely(userId);
  if (error) return NextResponse.json({ error, notes }, { status: 400 });
  return NextResponse.json({ success: true, notes });
}
