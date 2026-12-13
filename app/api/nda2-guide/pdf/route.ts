import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { NDA2_GUIDE_COOKIE, NDA2_GUIDE_PDF_NAME, readGuidePdf, readGuideToken } from '@/lib/nda2-guide';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get('k');
  if (!readGuideToken(k) && !readGuideToken(cookies().get(NDA2_GUIDE_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Buy the guide to download the PDF.' }, { status: 403 });
  }
  return new NextResponse(readGuidePdf(), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${NDA2_GUIDE_PDF_NAME}"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
