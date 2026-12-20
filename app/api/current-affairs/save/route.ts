import { NextResponse } from 'next/server';
import { caViewer } from '@/lib/ca-server';

export const dynamic = 'force-dynamic';

/** Body: { itemId: number, saved: boolean } */
export async function POST(req: Request) {
  const { user, admin } = await caViewer();
  if (!user) return NextResponse.json({ error: 'Sign in to save cards' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const itemId = Number(body?.itemId);
  if (!Number.isFinite(itemId)) return NextResponse.json({ error: 'Bad card' }, { status: 400 });
  const { error } = body?.saved
    ? await admin.from('ca_saves').upsert({ user_id: user.id, item_id: itemId }, { onConflict: 'user_id,item_id', ignoreDuplicates: true })
    : await admin.from('ca_saves').delete().eq('user_id', user.id).eq('item_id', itemId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
