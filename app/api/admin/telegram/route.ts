import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { esc, sendMessage, tg } from '@/lib/telegram';
import { listenForKeywords, runReports } from '@/lib/telegram-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HELLO = [
  '✅ <b>SSB Arena reports are connected</b>',
  '',
  'You will get here:',
  '• Every Pro, capsule, pack and guide sale, with the day\'s total',
  '• Failed payments, refunds, cancelled autopay',
  '• Trial reel uploads and deletions, main profile posts',
  '• Website, reel factory and backup failures',
  '• Collaboration requests',
  '• Reels that take off, and reels that did not post on time',
  '• The full daily report just after midnight',
  '• The weekly report every Monday at 8 AM',
  '',
  'Type <b>menu</b> here to see the keywords you can ask with.',
].join('\n');

async function status(admin: any) {
  const { data, error } = await admin.from('telegram_config').select('bot_token, bot_username, chat_id, chat_title, show_details, paused, last_tick_at, last_error').eq('id', 1).maybeSingle();
  if (error) throw new Error(error.message);
  const { bot_token, chat_id, ...rest } = data || {};
  return { ...rest, hasToken: Boolean(bot_token), connected: Boolean(bot_token && chat_id) };
}

export async function GET() {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  try {
    return NextResponse.json(await status(createAdminSupabase()));
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const admin = createAdminSupabase();
  const body = await req.json().catch(() => ({}));
  const save = async (v: Record<string, unknown>) => {
    const { error } = await admin.from('telegram_config').update(v).eq('id', 1);
    if (error) throw new Error(error.message);
  };
  try {
    const { data: cfg, error } = await admin.from('telegram_config').select('bot_token, chat_id').eq('id', 1).maybeSingle();
    if (error) throw new Error(error.message);
    const need = () => {
      if (!cfg?.bot_token) throw new Error('Save the bot token first.');
      return cfg.bot_token as string;
    };
    switch (body.action) {
      case 'token': {
        const token = String(body.token || '').match(/\d{6,}:[\w-]{30,}/)?.[0];
        if (!token) throw new Error('That does not look like a bot token. Copy the whole line BotFather gave you.');
        const me = await tg(token, 'getMe');
        await save({ bot_token: token, bot_username: me.username, chat_id: null, chat_title: null });
        break;
      }
      case 'find': {
        await tg(need(), 'deleteWebhook'); // Telegram gives the list only while no webhook is set
        const updates: any[] = await tg(need(), 'getUpdates', { limit: 100, allowed_updates: ['message', 'channel_post', 'my_chat_member'] });
        const chats = new Map<string, string>();
        for (const u of updates) {
          const chat = (u.my_chat_member || u.channel_post || u.message)?.chat;
          if (!chat || chat.type === 'private') continue;
          if (['left', 'kicked'].includes(u.my_chat_member?.new_chat_member?.status)) chats.delete(String(chat.id));
          else chats.set(String(chat.id), chat.title || String(chat.id));
        }
        return NextResponse.json({ ...(await status(admin)), chats: Array.from(chats, ([id, title]) => ({ id, title })) });
      }
      case 'connect': {
        const token = need();
        const chat = await tg(token, 'getChat', { chat_id: String(body.chat_id || '') });
        await sendMessage(token, String(chat.id), HELLO);
        await save({ chat_id: String(chat.id), chat_title: chat.title || null, connected_at: new Date().toISOString(), paused: false, last_error: null, down_since: null });
        await listenForKeywords(token);
        void runReports();
        break;
      }
      case 'test':
        if (!cfg?.chat_id) throw new Error('Connect a channel first.');
        await sendMessage(need(), cfg.chat_id, `👋 Test message from ${esc('SSB Arena admin')}. Reports are working.`);
        break;
      case 'settings':
        await save({
          ...(typeof body.show_details === 'boolean' ? { show_details: body.show_details } : {}),
          ...(typeof body.paused === 'boolean' ? { paused: body.paused, ...(body.paused ? {} : { connected_at: new Date().toISOString() }) } : {}),
        });
        break;
      default:
        throw new Error('Unknown action');
    }
    return NextResponse.json(await status(admin));
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Something went wrong' }, { status: 400 });
  }
}
