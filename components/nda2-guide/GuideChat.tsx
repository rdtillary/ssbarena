'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';

interface Msg { id: number; sender: 'student' | 'mentor'; body: string; created_at: string }

/** Floating chat on the unlocked guide: the buyer talks to the SSB Arena mentor (admin replies from /admin/guide-chats). */
export function GuideChat({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const headers = { 'Content-Type': 'application/json', 'x-guide-token': token };

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/nda2-guide/chat', { headers: { 'x-guide-token': token }, cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Chat is not available right now.');
      setName(data.name || null);
      setMessages(data.messages || []);
      setError('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setReady(true);
    }
  }, [token]);

  useEffect(() => {
    if (!open) return;
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [open, load]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  const post = async (payload: object) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/nda2-guide/chat', { method: 'POST', headers, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send.');
      return data;
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = await post({ name: nameInput });
    if (d) setName(d.name);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    const d = await post({ body: text });
    if (d?.message) {
      setMessages((m) => [...m, d.message]);
      setText('');
    }
  };

  return (
    <div className="g2-noprint fixed bottom-24 right-4 z-[70] md:bottom-6">
      {open ? (
        <div className="flex h-[480px] w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
          <div className="flex items-center justify-between bg-amber-500 px-4 py-3 text-slate-950">
            <div>
              <p className="text-sm font-black">Ask the SSB Arena mentor</p>
              <p className="text-[11px] font-semibold opacity-80">Doubts about your NDA 2 2027 plan</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat"><X size={20} /></button>
          </div>
          {!ready ? (
            <p className="p-4 text-sm text-slate-400">Loading…</p>
          ) : error && !messages.length && name === null && !nameInput ? (
            <p className="p-4 text-sm text-red-400">{error}</p>
          ) : !name ? (
            <form onSubmit={saveName} className="space-y-3 p-4">
              <p className="text-sm text-slate-300">What should the mentor call you?</p>
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={60}
                placeholder="Your name"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
              <button disabled={busy || !nameInput.trim()} className="w-full rounded-xl bg-amber-500 py-2 font-black text-slate-950 disabled:opacity-50">
                Start chat
              </button>
              {error && <p className="text-xs text-red-400">{error}</p>}
            </form>
          ) : (
            <>
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {messages.length === 0 && (
                  <p className="rounded-xl bg-slate-900 p-3 text-sm text-slate-300">
                    Hi {name}! Ask anything about your plan: which week to start from, your board’s exam dates, a chapter you’re stuck on. Replies usually come within a day.
                  </p>
                )}
                {messages.map((m) => {
                  const me = m.sender === 'student';
                  return (
                    <div key={m.id} className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${me ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-100'}`}>
                        {!me && <p className="text-[10px] font-black text-amber-400">SSB Arena mentor</p>}
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        <p className="mt-0.5 text-[9px] opacity-60">{new Date(m.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <form onSubmit={send} className="flex gap-2 border-t border-slate-800 p-2">
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type your doubt…"
                  className="flex-1 resize-none rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
                <button disabled={busy || !text.trim()} className="rounded-xl bg-amber-500 px-3 text-slate-950 disabled:opacity-40" aria-label="Send">
                  <Send size={18} />
                </button>
              </form>
              {error && <p className="px-3 pb-2 text-xs text-red-400">{error}</p>}
            </>
          )}
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-amber-500 px-5 py-3 font-black text-slate-950 shadow-xl shadow-amber-500/30 hover:bg-amber-400"
        >
          <MessageCircle size={20} /> Ask the mentor
        </button>
      )}
    </div>
  );
}
