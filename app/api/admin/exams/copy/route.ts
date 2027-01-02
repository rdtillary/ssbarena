import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { getSeries } from '@/lib/exams';
import { examOf } from '@/lib/chapters';
import { copyCapsule } from '@/lib/capsule-ops';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/**
 * { from, to }: copies one capsule's tests into another, remixed (see copyCapsule).
 */
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  const { from, to } = await req.json().catch(() => ({}));
  if (!getSeries(from) || !getSeries(to) || from === to) return bad('Pick two different capsules.');
  if (getSeries(to)!.testsFrom) return bad('This capsule shows another capsule\'s tests. Copy into that one.');
  if (examOf(from) !== examOf(to)) return bad('Both capsules must be for the same exam (NDA to NDA, CDS to CDS).');

  try {
    return NextResponse.json(await copyCapsule(createAdminSupabase(), from, to));
  } catch (e: any) {
    console.error('Capsule copy failed', e?.message);
    return bad(e.message || 'Copy failed.');
  }
}
