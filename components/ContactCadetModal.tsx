'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Send, MessageCircle } from 'lucide-react';

interface Msg {
  id: number;
  sender: 'user' | 'cadet';
  body: string;
  created_at: string;
}

// Turns https:// links in a message into tappable links.
function Linkified({ text, mine }: { text: string; mine: boolean }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g);
  return (
    <p className="whitespace-pre-wrap break-words">
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={i}
            href={part}
            target={part.includes('ssbarena') ? '_self' : '_blank'}
            rel="noopener noreferrer"
            className={`underline font-bold ${mine ? 'text-slate-950' : 'text-amber-400'}`}
          >
            {part.replace(/^https?:\/\/(www\.)?/, '')}
          </a>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </p>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  signedIn: boolean;
  onRequireAuth: () => void;
  onRead?: () => void;
}

export function ContactCadetModal({ open, onClose, signedIn, onRequireAuth, onRead }: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/contact/messages', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
      onRead?.();
    } catch {}
  }, [onRead]);

  useEffect(() => {
    if (!open || !signedIn) return;
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [open, signedIn, load]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open, sending]);

  if (!open) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    setText('');
    setMessages((m) => [...m, { id: -Date.now(), sender: 'user', body, created_at: new Date().toISOString() }]);
    try {
      const res = await fetch('/api/contact/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send.');
      setMessages((m) => [...m.filter((x) => x.id > 0), data.message, ...(data.reply ? [data.reply] : [])]);
    } catch (err: any) {
      setMessages((m) => m.filter((x) => x.id > 0));
      setText(body);
      setError(err.message || 'Could not send.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full relative shadow-2xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-amber-400" /> Ask Anything
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              SSB doubts, courses, tests, payments: ask anything, get an instant reply with the link. 24/7.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!signedIn ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm text-slate-300">Sign in so we can reply to you.</p>
            <button
              onClick={() => {
                onClose();
                onRequireAuth();
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm"
            >
              Sign In to Ask
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[220px]">
              {messages.length === 0 && (
                <p className="text-xs text-slate-500 text-center mt-8">
                  Ask anything, e.g. &quot;I want the English course&quot; or &quot;How do I prepare for PPDT?&quot;
                </p>
              )}
              {messages.map((m) => {
                const mine = m.sender === 'user';
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                        mine
                          ? 'bg-amber-500 text-slate-950 rounded-br-sm'
                          : 'bg-slate-800 text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      {!mine && <p className="text-[10px] font-black text-amber-400 mb-0.5">SSB Arena</p>}
                      <Linkified text={m.body} mine={mine} />
                    </div>
                  </div>
                );
              })}
              {sending && (
                <div className="flex justify-start">
                  <div className="px-3 py-2 rounded-2xl rounded-bl-sm bg-slate-800 text-slate-400 text-xs">Typing…</div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form onSubmit={send} className="p-3 border-t border-slate-800 space-y-2">
              {error && <p className="text-xs text-red-400">{error}</p>}
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send(e as any);
                    }
                  }}
                  placeholder="Ask anything..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-40"
                  aria-label="Send"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
