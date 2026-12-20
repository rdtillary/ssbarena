import { NextResponse } from 'next/server';
import { caViewer } from '@/lib/ca-server';

export const dynamic = 'force-dynamic';

/** Every card the user saved, newest first. Saved cards stay readable without Pro. */
export async function GET() {
  const { user, admin } = await caViewer();
  if (!user) return NextResponse.json({ cards: [] });
  const { data, error } = await admin
    .from('ca_saves')
    .select(
      'created_at, ca_items(id, day, position, category, headline, points, ssb_angle, image_url, image_credit, image_link, source_name, source_url)'
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ cards: (data || []).map((r: any) => r.ca_items).filter(Boolean) });
}
