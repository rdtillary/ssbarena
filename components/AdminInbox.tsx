'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Inbox, Send, ArrowLeft, Bot } from 'lucide-react';

interface Thread {
  user_id: string;
  email: string;
  name?: string;
  last_body: string;
  last_sender: 'user' | 'cadet';
  last_at: string;
  unread: number;
  needs_reply?: boolean;
  count?: number;
}

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
interface Msg {
  id: number;
  sender: 'user' | 'cadet';
  body: string;
  created_at: string;
}

export function AdminInbox() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [ai, setAi] = useState<boolean | null>(null);
  const [aiStatus, setAiStatus] = useState<{ lastError: string; lastErrorAt: string; lastOkAt: string; lastModel: string } | null>(null);
  const [sweepMsg, setSweepMsg] = useState('');
  const [sweepBusy, setSweepBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/messages', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setThreads(data.threads || []);
        setAi(Boolean(data.ai));
        setAiStatus(data.aiStatus || null);
      }
    } catch {}
  }, []);

  const loadThread = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/admin/messages?user_id=${userId}`, { cache: 'no-store' });
      if (res.ok) setMessages((await res.json()).messages || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadThreads();
    const id = setInterval(() => {
      loadThreads();
      if (active) loadThread(active.user_id);
    }, 10000);
    return () => clearInterval(id);
  }, [active, loadThreads, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const open = async (t: Thread) => {
    setActive(t);
    setMessages([]);
    setError('');
    await loadThread(t.user_id);
    loadThreads();
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = reply.trim();
    if (!body || !active || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/admin/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: active.user_id, body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send.');
      setMessages((m) => [...m, data.message]);
      setReply('');
      loadThreads();
    } catch (err: any) {
      setError(err.message || 'Could not send.');
    } finally {
      setSending(false);
    }
  };

  const totalUnread = threads.reduce((n, t) => n + t.unread, 0);
  const waiting = threads.filter((t) => t.needs_reply ?? t.last_sender === 'user').length;
  const q = filter.trim().toLowerCase();
  let shown = q
    ? threads.filter((t) => `${t.email} ${t.name || ''} ${t.last_body}`.toLowerCase().includes(q))
    : threads;
  shown = [...shown].sort((a, b) => (a.last_at < b.last_at ? 1 : -1));

  const sweep = async () => {
    setSweepBusy(true);
    setSweepMsg('Replying to every unanswered chat. This can take a few minutes...');
    try {
      const res = await fetch('/api/admin/messages/sweep', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed');
      setSweepMsg(
        `Replied to ${data.replied} of ${data.pending} unanswered chats.` +
          (data.replied < data.pending && data.aiStatus?.lastError ? ` AI error: ${data.aiStatus.lastError}` : '')
      );
      loadThreads();
    } catch (err: any) {
      setSweepMsg(err.message || 'Failed');
    } finally {
      setSweepBusy(false);
    }
  };

  return (
    <section className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3.5">
      <h2 className="text-base font-black text-white flex items-center gap-2">
        <Inbox className="w-4 h-4 text-amber-400" /> Ask Anything chats ({threads.length})
        {totalUnread > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
            {totalUnread} new
          </span>
        )}
      </h2>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className={`flex items-center gap-1 px-2 py-1 rounded-full font-bold ${ai ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
          <Bot className="w-3.5 h-3.5" /> {ai === null ? '...' : ai ? 'AI auto-reply on' : 'AI key not set (ASK_AI_KEYS)'}
        </span>
        <span className="text-slate-400">{waiting} waiting for a reply</span>
        <button
          type="button"
          onClick={sweep}
          disabled={sweepBusy || waiting === 0}
          className="ml-auto px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black disabled:opacity-40"
        >
          {sweepBusy ? 'Replying...' : 'AI reply to all unanswered'}
        </button>
      </div>
      {aiStatus?.lastError && (!aiStatus.lastOkAt || aiStatus.lastErrorAt > aiStatus.lastOkAt) && (
        <p className="text-[11px] text-red-300 break-words">Last AI error: {aiStatus.lastError}</p>
      )}
      {aiStatus?.lastOkAt && <p className="text-[11px] text-emerald-300/80">Last AI reply OK ({aiStatus.lastModel}) at {new Date(aiStatus.lastOkAt).toLocaleTimeString()}</p>}
      {sweepMsg && <p className="text-[11px] text-slate-300">{sweepMsg}</p>}

      {!active ? (
        <div className="space-y-2">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search email, name or message"
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
          />
          {threads.length === 0 && <p className="text-xs text-slate-400">No messages yet.</p>}
          {shown.map((t) => (
            <button
              key={t.user_id}
              type="button"
              onClick={() => open(t)}
              className="w-full text-left p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {t.name ? `${t.name} · ` : ''}
                  {t.email}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {t.last_sender === 'cadet' ? 'Reply: ' : ''}
                  {t.last_body}
                </p>
              </div>
              <span className="shrink-0 flex flex-col items-end gap-1">
                <span className="text-[10px] text-slate-500 whitespace-nowrap">{ago(t.last_at)}</span>
              {t.unread > 0 && (
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                  {t.unread}
                </span>
              )}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              setActive(null);
              loadThreads();
            }}
            className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" /> All conversations
          </button>
          <p className="text-xs font-bold text-amber-400">
            {active.name ? `${active.name} · ` : ''}
            {active.email}
          </p>

          <div className="max-h-80 overflow-y-auto space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
            {messages.map((m) => {
              const me = m.sender === 'cadet';
              return (
                <div key={m.id} className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                      me ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-100'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p className="text-[9px] opacity-60 mt-0.5">
                      {new Date(m.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          <form onSubmit={send} className="space-y-2">
            {error && <p className="text-xs text-red-400">{error}</p>}
            <div className="flex gap-2">
              <textarea
                rows={2}
                maxLength={1000}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Reply yourself (shows as SSB Arena)..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white resize-none"
              />
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-40"
                aria-label="Send reply"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
