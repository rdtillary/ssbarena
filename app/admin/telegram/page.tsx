'use client';

import { useEffect, useState } from 'react';

type Status = {
  hasToken: boolean; connected: boolean; bot_username?: string; chat_title?: string;
  show_details?: boolean; paused?: boolean; last_tick_at?: string; last_error?: string;
  chats?: { id: string; title: string }[];
};

const btn = 'rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-black disabled:opacity-50';
const btn2 = 'rounded-lg border border-white/20 px-4 py-2 text-sm font-bold text-white disabled:opacity-50';
const box = 'space-y-3 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300';

export default function TelegramPage() {
  const [s, setS] = useState<Status | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const call = async (body?: Record<string, unknown>, ok = '') => {
    setBusy(true);
    setNote('');
    try {
      const res = await fetch('/api/admin/telegram', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `Request failed (${res.status})`);
      setS(j);
      setNote(body?.action === 'find' && !j.chats?.length ? 'No channel found yet. Add the bot as an admin of your channel, post any message there, then try again.' : ok);
      return true;
    } catch (e: any) {
      setNote(e?.message || 'Something went wrong');
      return false;
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void call();
  }, []);

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-black text-white">Telegram reports</h1>
        <p className="text-sm text-slate-400">Sales, failures, trial reels and the daily total, sent to your Telegram channel by the website itself.</p>
      </div>
      {note && <p className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white">{note}</p>}

      {s?.connected && (
        <div className={box}>
          <p className="font-bold text-white">
            {s.paused ? 'Paused' : 'Connected'}: {s.chat_title || 'your channel'} (@{s.bot_username})
          </p>
          <p>
            Last check: {s.last_tick_at ? new Date(s.last_tick_at).toLocaleString('en-IN') : 'not yet, wait 2 minutes'}
            {s.last_error ? `. Last problem: ${s.last_error}` : ''}
          </p>
          <p>Type <b className="text-white">menu</b> in the channel to see the keywords (today, sales, failed, reels and more). Only channel admins can type there.</p>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={Boolean(s.show_details)} disabled={busy} onChange={(e) => call({ action: 'settings', show_details: e.target.checked }, 'Saved')} />
            <span>Show buyers&apos; full name, email and phone. Everyone in the channel will see them. Off: first name and a hidden email.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={btn} disabled={busy} onClick={() => call({ action: 'test' }, 'Sent. Check the channel.')}>Send test message</button>
            <button className={btn2} disabled={busy} onClick={() => call({ action: 'settings', paused: !s.paused }, 'Saved')}>{s.paused ? 'Start again' : 'Pause'}</button>
          </div>
        </div>
      )}

      {s && (
        <div className={box}>
          <p className="font-bold text-white">1. Make the bot {s.hasToken && `(done: @${s.bot_username})`}</p>
          <p>
            In Telegram open <a className="text-amber-400 underline" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>, send /newbot, give it a name, and a username ending in bot. Paste the token it gives you:
          </p>
          <div className="flex gap-2">
            <input className="min-w-0 flex-1 rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-white" type="password" autoComplete="off" placeholder="123456789:AA..." value={token} onChange={(e) => setToken(e.target.value)} />
            <button className={btn} disabled={busy || !token} onClick={async () => (await call({ action: 'token', token }, 'Token saved. Now step 2.')) && setToken('')}>Save</button>
          </div>
          <p className="font-bold text-white">2. Add the bot to your channel</p>
          <p>Make a private channel, then: channel name, Administrators, Add admin, search @{s.bot_username || 'your bot'}, keep Post messages on. Post any message in the channel.</p>
          <p className="font-bold text-white">3. Connect</p>
          <button className={btn} disabled={busy || !s.hasToken} onClick={() => call({ action: 'find' })}>Find my channel</button>
          {s.chats?.map((c) => (
            <button key={c.id} className={`${btn2} ml-2`} disabled={busy} onClick={() => call({ action: 'connect', chat_id: c.id }, 'Connected. A welcome message is in the channel.')}>Connect “{c.title}”</button>
          ))}
        </div>
      )}
    </div>
  );
}
