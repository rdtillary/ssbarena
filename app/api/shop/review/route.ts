import { NextResponse } from 'next/server';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { alertReview, orderKeyOk, type ShopOrder } from '@/lib/shop-server';
import { stageOf } from '@/lib/shop';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PHOTO_BYTES = 400_000;

/** The reviews buyers wrote. ?photo=<review id> is that review's picture. */
export async function GET(req: Request) {
  const admin = createLiveAdminSupabase();
  const photo = new URL(req.url).searchParams.get('photo');
  if (photo) {
    if (!/^[0-9a-f-]{36}$/i.test(photo)) return new NextResponse(null, { status: 404 });
    const { data } = await admin.from('shop_reviews').select('photo').eq('id', photo).eq('hidden', false).maybeSingle();
    if (!data?.photo) return new NextResponse(null, { status: 404 });
    return new NextResponse(new Uint8Array(Buffer.from(data.photo, 'base64')), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
    });
  }
  // Every review counts towards the average, good or bad. No table yet means no reviews yet.
  const { data } = await admin.from('shop_reviews').select('id, tee, name, stars, body, has_photo, free, updated_at').eq('hidden', false).order('created_at', { ascending: false }).limit(1000);
  const all: any[] = data || [];
  return NextResponse.json({
    count: all.length,
    average: all.length ? Math.round((all.reduce((n, r) => n + r.stars, 0) / all.length) * 10) / 10 : 0,
    reviews: all.slice(0, 40).map((r) => ({ id: r.id, tee: r.tee, name: r.name, stars: r.stars, body: r.body, free: r.free, photo: r.has_photo ? `/api/shop/review?photo=${r.id}&v=${Date.parse(r.updated_at)}` : null })),
  });
}

/** A buyer reviews a delivered order from its private page. Sending again replaces the earlier review. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const no = String(b?.orderNo || '').toLowerCase();
  if (!orderKeyOk(no, b?.key)) return NextResponse.json({ error: 'This order link is not valid.' }, { status: 403 });
  const stars = b?.stars;
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return NextResponse.json({ error: 'Choose 1 to 5 stars.' }, { status: 400 });
  const body = String(b?.text || '').replace(/\s+/g, ' ').trim().slice(0, 500);

  let photo: string | undefined;
  if (b?.photo) {
    const bytes = Buffer.from(String(b.photo).replace(/^data:image\/jpeg;base64,/, ''), 'base64');
    if (bytes.length > MAX_PHOTO_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
      return NextResponse.json({ error: 'That photo could not be used. Please try another one.' }, { status: 400 });
    }
    photo = bytes.toString('base64');
  }

  const admin = createLiveAdminSupabase();
  const { data } = await admin.from('shop_orders').select('*').eq('order_no', no).maybeSingle();
  const o = data as ShopOrder | null;
  if (!o || stageOf(o) !== 'delivered') return NextResponse.json({ error: 'You can review your T-shirt once it is delivered.' }, { status: 409 });

  const tee = o.items.some((i) => i.slug === b?.tee) ? b.tee : o.items[0].slug;
  const row = {
    tee, stars, body, name: o.name.trim().split(/\s+/)[0].slice(0, 30), free: o.total_inr === 0, updated_at: new Date().toISOString(),
    ...(photo ? { photo, has_photo: true } : {}),
  };
  const { data: old, error: readError } = await admin.from('shop_reviews').select('id').eq('order_no', no).maybeSingle();
  const { error } = readError ? { error: readError } : old
    ? await admin.from('shop_reviews').update(row).eq('order_no', no)
    : await admin.from('shop_reviews').insert({ ...row, order_no: no });
  if (error) {
    console.error('Shop review not saved', error.message);
    return NextResponse.json({ error: 'Could not save your review. Please try again.' }, { status: 500 });
  }
  if (!old) await alertReview(admin, o, stars, body);
  return NextResponse.json({ ok: true });
}
