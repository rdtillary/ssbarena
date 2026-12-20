import { NextResponse } from 'next/server';
import { caViewer, kickTodayIfMissing } from '@/lib/ca-server';
import { CA_GUEST_PREVIEW, CaDayResponse, nextPublishAt } from '@/lib/current-affairs';

export const dynamic = 'force-dynamic';

const CARD_COLS =
  'id, day, position, category, headline, points, ssb_angle, image_url, image_credit, image_link, source_name, source_url';

/** One day's cards. Rule: every user gets the first set they open free; after that, Pro only. */
export async function GET(req: Request) {
  try {
    const { user, admin, isPro } = await caViewer();
    const asked = new URL(req.url).searchParams.get('day');
    const nowIso = new Date().toISOString();

    const { data: days } = await admin
      .from('ca_days')
      .select('day, quiz, item_count')
      .eq('status', 'ready')
      .lte('publish_at', nowIso)
      .order('day', { ascending: false })
      .limit(30);
    const published = (days || []) as { day: string; quiz: any; item_count: number }[];
    kickTodayIfMissing(admin, published[0]?.day || null);

    const base: CaDayResponse = {
      day: null,
      cards: [],
      total: 0,
      quiz: [],
      locked: null,
      isPro,
      freeDay: null,
      savedIds: [],
      pastDays: published.map((d) => d.day),
      quizScore: null,
      nextAt: nextPublishAt().toISOString(),
    };

    const target = (asked && published.find((d) => d.day === asked)) || published[0];
    if (!target) return NextResponse.json(base);

    const { data: cards } = await admin.from('ca_items').select(CARD_COLS).eq('day', target.day).order('position');
    const all = (cards || []) as any[];
    const res: CaDayResponse = { ...base, day: target.day, total: all.length };

    if (!user) {
      return NextResponse.json({ ...res, cards: all.slice(0, CA_GUEST_PREVIEW), locked: 'signin' });
    }

    let allowed = isPro;
    if (!isPro) {
      const { data: access } = await admin.from('ca_access').select('first_day').eq('user_id', user.id).maybeSingle();
      let freeDay = access?.first_day || null;
      if (!freeDay) {
        freeDay = target.day;
        await admin.from('ca_access').insert({ user_id: user.id, first_day: freeDay });
      }
      res.freeDay = freeDay;
      allowed = freeDay === target.day;
    }

    if (!allowed) {
      return NextResponse.json({ ...res, cards: all.slice(0, 1), locked: 'pro' });
    }

    const ids = all.map((c) => c.id);
    const [{ data: saves }, { data: attempt }] = await Promise.all([
      ids.length
        ? admin.from('ca_saves').select('item_id').eq('user_id', user.id).in('item_id', ids)
        : Promise.resolve({ data: [] as any[] }),
      admin.from('ca_quiz_attempts').select('score, total').eq('user_id', user.id).eq('day', target.day).maybeSingle(),
    ]);

    return NextResponse.json({
      ...res,
      cards: all,
      quiz: Array.isArray(target.quiz) ? target.quiz : [],
      savedIds: (saves || []).map((s: any) => s.item_id),
      quizScore: attempt ? { score: attempt.score, total: attempt.total } : null,
    });
  } catch (err: any) {
    console.error('CA GET failed', err);
    return NextResponse.json({ error: 'Could not load current affairs' }, { status: 500 });
  }
}
