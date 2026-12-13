'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Inbox, Send, ArrowLeft } from 'lucide-react';

interface Thread {
  n: number;
  payment_id: string;
  name: string | null;
  last_body: string | null;
  last_sender: 'student' | 'mentor' | null;
  last_at: string;
  unread: number;
}
interface Msg {
  id: number;
  sender: 'student' | 'mentor';
  body: string;
  created_at: string;
}

/** Admin side of the ₹19 NDA 2 2027 guide chat (one conversation per buyer). */
export function GuideInbox() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/guide-chats', { cache: 'no-store' });
      if (res.ok) setThreads((await res.json()).threads || []);
    } catch {}
  }, []);

  const loadThread = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/admin/guide-chats?payment_id=${userId}`, { cache: 'no-store' });
      if (res.ok) setMessages((await res.json()).messages || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadThreads();
    const id = setInterval(() => {
      loadThreads();
      if (active) loadThread(active.payment_id);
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
    await loadThread(t.payment_id);
    loadThreads();
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = reply.trim();
    if (!body || !active || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/admin/guide-chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_id: active.payment_id, body }),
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

  return (
    <section className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3.5">
      <h2 className="text-base font-black text-white flex items-center gap-2">
        <Inbox className="w-4 h-4 text-amber-400" /> NDA 2 2027 Guide Chats
        {totalUnread > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
            {totalUnread} new
          </span>
        )}
      </h2>

      {!active ? (
        <div className="space-y-2">
          {threads.length === 0 && <p className="text-xs text-slate-400">No buyers yet. Run the guide chat SQL if this stays empty after a sale.</p>}
          {threads.map((t) => (
            <button
              key={t.payment_id}
              type="button"
              onClick={() => open(t)}
              className="w-full text-left p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">#{t.n} · {t.name || 'No name yet'} · <span className="text-slate-500">{t.payment_id}</span></p>
                <p className="text-[11px] text-slate-400 truncate">
                  {t.last_body ? (t.last_sender === 'mentor' ? 'You: ' : '') + t.last_body : 'Bought the guide, no messages yet'}
                </p>
              </div>
              {t.unread > 0 && (
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                  {t.unread}
                </span>
              )}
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
          <p className="text-xs font-bold text-amber-400">#{active.n} · {active.name || 'No name yet'} · {active.payment_id}</p>

          <div className="max-h-80 overflow-y-auto space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
            {messages.map((m) => {
              const me = m.sender === 'mentor';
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
                placeholder="Reply as SSB Arena mentor..."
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
