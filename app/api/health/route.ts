import { NextResponse } from 'next/server';
import { geminiKeys } from '@/lib/gemini-backup';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'ssb-arena',
      timestamp: new Date().toISOString(),
      // Which AI services have keys on the server (no key values are shown).
      ai: { groq: Boolean(process.env.GROQ_API_KEY), geminiKeys: geminiKeys().length },
    },
    { status: 200 }
  );
}
