'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bookmark, Brain, Clock, Layers, Lock, Sparkles, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { CaCard, CaDayResponse, dayLabel } from '@/lib/current-affairs';
import { PRO_PRICE_INR } from '@/lib/pricing';
import { AuthModal } from '@/components/AuthModal';
import { ProCheckoutModal } from '@/components/ProCheckoutModal';
import { SwipeDeck, SwipeDir } from './SwipeDeck';
import { CaCardView } from './CaCardView';
import { CaQuiz } from './CaQuiz';
import { CaProPrompt } from './CaProPrompt';

type View = 'cards' | 'saved' | 'quiz';

const swipeKey = (day: string) => `ca_swipes_${day}`;
const PRO_PROMPT_AFTER = 5; // cards swiped before free users are asked about Pro
const promptKey = (day: string) => `ca_pro_prompt_${day}`;

function readSwipes(day: string): Record<number, SwipeDir> {
  try {
    return JSON.parse(localStorage.getItem(swipeKey(day)) || '{}');
  } catch {
    return {};
  }
}

export function CurrentAffairsApp() {
  const [data, setData] = useState<CaDayResponse | null>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState<View>('cards');
  const [day, setDay] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<{ id: number; dir: SwipeDir }[]>([]);
  const [saved, setSaved] = useState<CaCard[] | null>(null);
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());
  const [user, setUser] = useState<any>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [askPro, setAskPro] = useState(false);

  const load = useCallback(async (wanted?: string | null) => {
    setError('');
    try {
      const res = await fetch(`/api/current-affairs${wanted ? `?day=${wanted}` : ''}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load');
      const d = json as CaDayResponse;
      setData(d);
      setDay(d.day);
      setSavedIds(new Set(d.savedIds));
      if (d.day) {
        const done = readSwipes(d.day);
        const first = d.cards.findIndex((c) => !done[c.id]);
        setIndex(first === -1 ? d.cards.length : first);
      } else setIndex(0);
      setHistory([]);
    } catch (e: any) {
      setError(e.message || 'Could not load');
    }
  }, []);

  const loadSaved = useCallback(async () => {
    const res = await fetch('/api/current-affairs/saved', { cache: 'no-store' });
    const json = await res.json().catch(() => ({ cards: [] }));
    setSaved(json.cards || []);
  }, []);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setUser(data?.user || null));
    const v = new URLSearchParams(window.location.search).get('view');
    if (v === 'saved' || v === 'quiz') setView(v);
    load();
  }, [load]);

  useEffect(() => {
    if (view === 'saved' && user) loadSaved();
  }, [view, user, loadSaved]);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 1400);
  };

  const persistSave = (id: number, on: boolean) =>
    fetch('/api/current-affairs/save', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ itemId: id, saved: on }),
    }).catch(() => {});

  const onSwipe = useCallback(
    (card: CaCard, dir: SwipeDir) => {
      if (!data?.day) return;
      const store = readSwipes(data.day);
      store[card.id] = dir;
      try {
        localStorage.setItem(swipeKey(data.day), JSON.stringify(store));
      } catch {}
      setHistory((h) => [...h, { id: card.id, dir }]);
      setIndex((i) => i + 1);
      if (dir === 'save') {
        if (user) {
          setSavedIds((s) => new Set(s).add(card.id));
          persistSave(card.id, true);
          flash('Saved ✓');
        } else flash('Sign in to keep saved cards');
      }
      // Free users: after the 5th card, ask once a day whether they want Pro.
      if (!data.isPro && index + 1 === PRO_PROMPT_AFTER && index + 1 < data.cards.length) {
        let asked = false;
        try {
          asked = Boolean(localStorage.getItem(promptKey(data.day)));
          localStorage.setItem(promptKey(data.day), '1');
        } catch {}
        if (!asked) window.setTimeout(() => setAskPro(true), 350);
      }
      // Guests see a short preview, then sign in for the full set.
      if (data.locked === 'signin' && index + 1 >= data.cards.length) window.setTimeout(() => setAuthOpen(true), 350);
    },
    [data, user, index]
  );

  const onUndo = useCallback(() => {
    const last = history[history.length - 1];
    if (!last || !data?.day) return;
    const store = readSwipes(data.day);
    delete store[last.id];
    try {
      localStorage.setItem(swipeKey(data.day), JSON.stringify(store));
    } catch {}
    setHistory((h) => h.slice(0, -1));
    setIndex((i) => Math.max(0, i - 1));
    if (last.dir === 'save' && user) {
      setSavedIds((s) => {
        const n = new Set(s);
        n.delete(last.id);
        return n;
      });
      persistSave(last.id, false);
    }
  }, [history, data, user]);

  const removeSaved = (id: number) => {
    setSaved((list) => (list || []).filter((c) => c.id !== id));
    setSavedIds((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
    persistSave(id, false);
  };

  const restart = () => {
    if (!data?.day) return;
    try {
      localStorage.removeItem(swipeKey(data.day));
    } catch {}
    setIndex(0);
    setHistory([]);
  };

  const cards = data?.cards || [];
  const finished = data && index >= cards.length;
  const savedToday = useMemo(() => cards.filter((c) => savedIds.has(c.id)).length, [cards, savedIds]);
  const locked = data?.locked || null;
  const canQuiz = !locked && (data?.quiz.length || 0) > 0;

  const tabs: { id: View; label: string; icon: any }[] = [
    { id: 'cards', label: 'Cards', icon: Layers },
    { id: 'quiz', label: 'Quiz', icon: Brain },
    { id: 'saved', label: 'Saved', icon: Bookmark },
  ];

  const nextAtLabel = data
    ? new Date(data.nextAt).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
    : '';

  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-30 bg-[#090D16]/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
            <ArrowLeft className="w-4 h-4" /> Home
          </Link>
          <h1 className="text-sm sm:text-base font-black text-white">Defence Current Affairs</h1>
          {data?.isPro ? (
            <span className="text-[10px] font-black px-2 py-1 rounded bg-emerald-500/15 text-emerald-400">PRO</span>
          ) : (
            <button onClick={() => (user ? setProOpen(true) : setAuthOpen(true))} className="text-[11px] font-black px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950">
              Go Pro
            </button>
          )}
        </div>
        <div className="max-w-5xl mx-auto px-4 pb-2 flex justify-center">
          <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setView(t.id)}
                  className={`px-4 sm:px-6 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                    view === t.id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {t.label}
                  {t.id === 'saved' && savedIds.size > 0 && view !== 'saved' && (
                    <span className="ml-0.5 px-1.5 rounded-full bg-emerald-500 text-slate-950 text-[10px]">{savedIds.size}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4">
        {error && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-red-500/30 text-center text-sm text-red-300">
            {error}{' '}
            <button onClick={() => load(day)} className="underline font-bold">
              Retry
            </button>
          </div>
        )}

        {!data && !error && (
          <div className="mx-auto max-w-[420px] h-[520px] rounded-3xl bg-slate-900 border border-slate-800 animate-pulse" />
        )}

        {data && !data.day && (
          <div className="max-w-md mx-auto p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-3">
            <Clock className="w-10 h-10 text-amber-400 mx-auto" />
            <p className="text-lg font-black text-white">The first set is being made</p>
            <p className="text-sm text-slate-400">15 fresh cards land every day at 6 AM. Next set: {nextAtLabel}.</p>
          </div>
        )}

        {data?.day && view === 'cards' && (
          <div className="grid lg:grid-cols-[1fr_auto_1fr] gap-6 items-start">
            <aside className="hidden lg:block space-y-3 pt-6">
              <p className="text-xs font-black text-amber-400 uppercase tracking-wider">{dayLabel(data.day)}</p>
              <p className="text-2xl font-black text-white leading-tight">
                {data.total} stories.
                <br />
                Swipe right to save.
              </p>
              <p className="text-sm text-slate-400">Each card ends with an SSB angle: a GD point, lecturette line or interview question.</p>
              {data.isPro && data.pastDays.length > 1 && (
                <div className="pt-3">
                  <p className="text-[11px] font-bold text-slate-500 mb-2">PAST DAYS</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.pastDays.slice(0, 14).map((d) => (
                      <button
                        key={d}
                        onClick={() => load(d)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          d === data.day ? 'bg-amber-500 text-slate-950 border-amber-500' : 'border-slate-700 text-slate-300 hover:border-amber-500'
                        }`}
                      >
                        {dayLabel(d)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </aside>

            <div className="flex flex-col items-center w-full lg:w-[420px]">
              <div className="w-full max-w-[420px] flex items-center justify-between mb-3 text-xs font-bold">
                <span className="text-slate-400 lg:hidden">{dayLabel(data.day)}</span>
                <span className="text-slate-400 hidden lg:inline">Card</span>
                <span className="text-amber-400">
                  {Math.min(index + 1, data.total)} / {data.total}
                </span>
              </div>
              <div className="w-full max-w-[420px] h-1 rounded-full bg-slate-800 overflow-hidden mb-4">
                <div className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300" style={{ width: `${(Math.min(index, data.total) / Math.max(1, data.total)) * 100}%` }} />
              </div>

              {locked === 'pro' ? (
                <LockedPro card={cards[0]} total={data.total} freeDay={data.freeDay} onPro={() => setProOpen(true)} onSaved={() => setView('saved')} />
              ) : !finished ? (
                <SwipeDeck cards={cards} index={index} onSwipe={onSwipe} onUndo={onUndo} canUndo={history.length > 0} />
              ) : locked === 'signin' ? (
                <EndCard
                  title={`${data.total - cards.length} more cards are waiting`}
                  body="Sign in free to swipe all of today's cards, save them and take the daily quiz."
                  primary={{ label: 'Sign in free', onClick: () => setAuthOpen(true) }}
                />
              ) : (
                <EndCard
                  title="Done for today! 🎖️"
                  body={`You went through all ${cards.length} cards and saved ${savedToday}. Lock it in with the quiz.`}
                  primary={canQuiz ? { label: data.quizScore ? `Retake quiz (best ${data.quizScore.score}/${data.quizScore.total})` : "Take today's quiz", onClick: () => setView('quiz') } : undefined}
                  secondary={[
                    { label: 'View saved', onClick: () => setView('saved') },
                    { label: 'Swipe again', onClick: restart },
                  ]}
                  foot={`Next set: ${nextAtLabel}`}
                />
              )}

              {data.isPro && data.pastDays.length > 1 && (
                <div className="lg:hidden w-full max-w-[420px] mt-6">
                  <p className="text-[11px] font-bold text-slate-500 mb-2">PAST DAYS</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {data.pastDays.slice(0, 14).map((d) => (
                      <button
                        key={d}
                        onClick={() => load(d)}
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          d === data.day ? 'bg-amber-500 text-slate-950 border-amber-500' : 'border-slate-700 text-slate-300'
                        }`}
                      >
                        {dayLabel(d)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="hidden lg:block pt-6 space-y-3">
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <p className="text-xs font-bold text-slate-400">Saved today</p>
                <p className="text-3xl font-black text-emerald-400">{savedToday}</p>
              </div>
              <button
                onClick={() => setView('quiz')}
                disabled={!canQuiz}
                className="w-full p-4 rounded-2xl bg-slate-900 border border-slate-800 text-left hover:border-amber-500 disabled:opacity-50 transition"
              >
                <p className="text-xs font-bold text-slate-400">Daily quiz</p>
                <p className="text-sm font-black text-white">
                  {data.quizScore ? `Best: ${data.quizScore.score}/${data.quizScore.total}` : `${data.quiz.length || 10} questions →`}
                </p>
              </button>
            </aside>
          </div>
        )}

        {data?.day && view === 'quiz' && (
          <div className="pt-2">
            {locked === 'pro' ? (
              <LockedPro card={cards[0]} total={data.total} freeDay={data.freeDay} onPro={() => setProOpen(true)} onSaved={() => setView('saved')} />
            ) : locked === 'signin' ? (
              <EndCard title="Sign in for the daily quiz" body="10 questions from today's news, free on your first day." primary={{ label: 'Sign in free', onClick: () => setAuthOpen(true) }} />
            ) : (
              <CaQuiz
                key={data.day}
                day={data.day}
                questions={data.quiz}
                best={data.quizScore}
                onFinished={(score, total) =>
                  setData((d) => (d ? { ...d, quizScore: d.quizScore && d.quizScore.score >= score ? d.quizScore : { score, total } } : d))
                }
              />
            )}
          </div>
        )}

        {view === 'saved' && (
          <div className="pt-2">
            {!user ? (
              <EndCard title="Your saved cards live here" body="Sign in, then swipe right on any card to keep it for revision." primary={{ label: 'Sign in free', onClick: () => setAuthOpen(true) }} />
            ) : saved === null ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[0, 1, 2].map((k) => (
                  <div key={k} className="h-96 rounded-3xl bg-slate-900 border border-slate-800 animate-pulse" />
                ))}
              </div>
            ) : saved.length === 0 ? (
              <EndCard title="Nothing saved yet" body="Swipe right (or tap the bookmark) on a card to save it here." primary={{ label: 'Go to cards', onClick: () => setView('cards') }} />
            ) : (
              <>
                <p className="text-xs text-slate-400 mb-3">{saved.length} saved cards · newest first</p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {saved.map((c) => (
                    <div key={c.id} className="relative h-[430px] feed-line">
                      <CaCardView card={c} compact />
                      <button
                        onClick={() => removeSaved(c.id)}
                        aria-label="Remove from saved"
                        className="absolute top-12 right-3 w-8 h-8 rounded-full bg-black/60 backdrop-blur text-slate-200 hover:text-red-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 text-sm font-black shadow-lg pop-in">
          {toast}
        </div>
      )}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={async () => {
          const { data: u } = await createClient().auth.getUser();
          setUser(u?.user || null);
          load(day);
        }}
      />
      <CaProPrompt
        open={askPro}
        onNo={() => setAskPro(false)}
        onYes={() => {
          setAskPro(false);
          if (user) setProOpen(true);
          else setAuthOpen(true);
        }}
      />
      <ProCheckoutModal
        open={proOpen}
        onClose={() => setProOpen(false)}
        userEmail={user?.email}
        isPro={Boolean(data?.isPro)}
        proUntil={null}
        onSuccess={() => load(day)}
        onRequireAuth={() => setAuthOpen(true)}
        initialPlan="monthly"
      />
    </div>
  );
}

function EndCard({
  title,
  body,
  primary,
  secondary = [],
  foot,
}: {
  title: string;
  body: string;
  primary?: { label: string; onClick: () => void };
  secondary?: { label: string; onClick: () => void }[];
  foot?: string;
}) {
  return (
    <div className="w-full max-w-[420px] mx-auto p-7 rounded-3xl bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 text-center space-y-4 pop-in">
      <p className="text-xl font-black text-white">{title}</p>
      <p className="text-sm text-slate-400">{body}</p>
      {primary && (
        <button onClick={primary.onClick} className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black">
          {primary.label}
        </button>
      )}
      {secondary.length > 0 && (
        <div className="flex gap-2">
          {secondary.map((s) => (
            <button key={s.label} onClick={s.onClick} className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
              {s.label}
            </button>
          ))}
        </div>
      )}
      {foot && <p className="text-[11px] text-slate-500">{foot}</p>}
    </div>
  );
}

function LockedPro({
  card,
  total,
  freeDay,
  onPro,
  onSaved,
}: {
  card?: CaCard;
  total: number;
  freeDay: string | null;
  onPro: () => void;
  onSaved: () => void;
}) {
  return (
    <div className="relative w-full max-w-[420px] h-[min(620px,calc(100dvh-270px))] min-h-[460px]">
      {card && (
        <div className="absolute inset-0 blur-[6px] opacity-60 pointer-events-none" aria-hidden>
          <CaCardView card={card} />
        </div>
      )}
      <div className="absolute inset-0 flex items-center justify-center p-5">
        <div className="w-full p-6 rounded-3xl bg-slate-950/90 border border-amber-500/40 text-center space-y-3 backdrop-blur pop-in">
          <Lock className="w-9 h-9 text-amber-400 mx-auto" />
          <p className="text-lg font-black text-white">Today&apos;s {total} cards are Pro</p>
          <p className="text-sm text-slate-400">
            {freeDay ? `Your free day was ${dayLabel(freeDay)}. ` : ''}Pro gets 15 new cards with SSB angles + a quiz every morning at 6 AM, and all past days.
          </p>
          <button onClick={onPro} className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black inline-flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4" /> Unlock for ₹{PRO_PRICE_INR}/month
          </button>
          <button onClick={onSaved} className="text-xs font-bold text-slate-400 hover:text-white">
            See my saved cards
          </button>
        </div>
      </div>
    </div>
  );
}
