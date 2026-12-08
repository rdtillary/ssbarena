import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { deleteUserCompletely } from '@/lib/delete-user';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Lets a signed-in user permanently delete their own account and data.
// Required by Google Play for apps that let people create accounts.
export async function POST(req: Request) {
  const { confirm } = await req.json().catch(() => ({}));
  if (confirm !== 'DELETE') return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400 });

  const supabase = createServerSupabase();
  const { data } = await supabase.auth.getUser();
  const user = data?.user;
  if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });

  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  if (adminEmail && user.email?.toLowerCase() === adminEmail) {
    return NextResponse.json({ error: 'The admin account cannot be deleted here.' }, { status: 400 });
  }

  const { error } = await deleteUserCompletely(user.id);
  if (error) return NextResponse.json({ error }, { status: 400 });
  await supabase.auth.signOut().catch(() => {});
  return NextResponse.json({ success: true });
}
