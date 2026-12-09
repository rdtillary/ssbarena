'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Instagram, Lock, PenLine, Plus, Share2, Sparkles } from 'lucide-react';
import { WRITINGS, badgeHint, displayName } from '@/lib/chest';
import { SITE_URL } from '@/lib/seo-pages';
import { useChest } from './useChest';
import { ChestPaywall } from './ChestPaywall';
import { BIB_H, BIB_W, layout, loadChestFonts, paintBack, paintBase, paintFront, paintNormal, type Placed } from './paint';
import { download, poster, shareFile, toBlob, type PosterInfo } from './share';
import type { ChestSceneHandle } from './ChestScene';


type Canvases = { front: HTMLCanvasElement; back: HTMLCanvasElement; inner: HTMLCanvasElement; frontNormal: HTMLCanvasElement; backNormal: HTMLCanvasElement; base: HTMLCanvasElement };

export function ChestHero({ onRequireAuth, onGoPro }: { onRequireAuth: () => void; onGoPro: () => void }) {
  const chest = useChest();
  const { status, no, pro, shown, earned, prefs, uid } = chest;
  const guest = status === 'guest';
  const scene = useRef<ChestSceneHandle>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const [cv, setCv] = useState<Canvases | null>(null);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [hint, setHint] = useState(true);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState<'' | 'download' | 'instagram' | 'share'>('');
  const cache = useRef<Record<string, Blob>>({});
  // three.js loads on its own so it never slows the first paint of the page
  const [Scene, setScene] = useState<null | typeof import('./ChestScene').ChestScene>(null);
  const [flat, setFlat] = useState(false);
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const load = () => import('./ChestScene');
    load()
      .catch(() => new Promise((r) => setTimeout(r, 800)).then(load))
      .then((m) => setScene(() => m.ChestScene))
      .catch((e) => {
        console.warn('chest 3d', e);
        setFlat(true);
      });
  }, []);

  // 1. fonts + the parts that only change with the number. Every step has a fallback so the bib always shows.
  const [failed, setFailed] = useState('');
  useEffect(() => {
    if (status === 'loading' || !no) return;
    let off = false;
    (async () => {
      await Promise.race([loadChestFonts(), new Promise((r) => setTimeout(r, 3500))]);
      if (off) return;
      const build = (width: number, normals: boolean): Canvases => {
        const height = Math.round((width * BIB_H) / BIB_W);
        const mk = () => Object.assign(document.createElement('canvas'), { width, height });
        const base = paintBase(width, no, pro, Number(no) || 1);
        const front = mk();
        paintFront(front, base, []);
        const back = mk();
        paintBack(back, 'outer');
        const inner = mk();
        paintBack(inner, 'inner');
        const flat = () => {
          const c = Object.assign(document.createElement('canvas'), { width: 4, height: 4 });
          const g = c.getContext('2d')!;
          g.fillStyle = 'rgb(128,128,255)';
          g.fillRect(0, 0, 4, 4);
          return c;
        };
        let frontNormal = flat();
        let backNormal = flat();
        if (normals) {
          try {
            frontNormal = paintNormal(Math.round(width / 2), no, pro);
            backNormal = paintNormal(Math.round(width / 2), '', false);
          } catch (e) {
            console.warn('chest normal map', e);
          }
        }
        return { front, back, inner, frontNormal, backNormal, base };
      };
      const small = window.innerWidth < 768;
      try {
        setCv(build(small ? 1024 : 1400, true));
      } catch (e) {
        console.warn('chest paint', e);
        try {
          setCv(build(640, false));
        } catch (e2: any) {
          setFailed(String(e2?.message || e2));
        }
      }
    })();
    return () => {
      off = true;
    };
  }, [status, no, pro]);

  // 2. writings: place them, then write new ones in live
  const key = useMemo(() => shown.map((w) => `${w.id}:${w.value}`).join('|') + `#${prefs.seed}`, [shown, prefs.seed]);
  useEffect(() => {
    if (!cv) return;
    const p = layout(shown, no, pro, prefs.seed);
    setPlaced(p);
    cache.current = {};
    const seenKey = `ssb_chest_seen_${uid || 'demo'}`;
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(seenKey) || '[]');
    } catch {}
    const fresh = p.filter((x) => !seen.includes(x.w.id)).map((x) => x.w.id);
    const reveal: Record<string, number> = {};
    fresh.forEach((id) => (reveal[id] = 0));
    paintFront(cv.front, cv.base, p, reveal);
    scene.current?.refresh('front');
    setVer((v) => v + 1);
    if (!fresh.length) return;

    let raf = 0;
    const start = performance.now() + 1500; // after the bib has spun in
    const per = fresh.length > 6 ? 420 : 650;
    let lastPaint = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now < start || now - lastPaint < 40) return;
      lastPaint = now;
      const t = now - start;
      fresh.forEach((id, i) => (reveal[id] = Math.max(0, Math.min(1, (t - i * per) / per))));
      paintFront(cv.front, cv.base, p, reveal);
      scene.current?.refresh('front');
      const cur = Math.min(fresh.length - 1, Math.floor(t / per));
      if (status === 'ready' && seen.length) {
        const w = p.find((x) => x.w.id === fresh[cur]);
        if (w) setToast(`New on your chest: ${w.w.value || w.w.label}`);
      }
      if (t > fresh.length * per + 60) {
        cancelAnimationFrame(raf);
        setVer((v) => v + 1);
        try {
          localStorage.setItem(seenKey, JSON.stringify(Array.from(new Set([...seen, ...fresh]))));
        } catch {}
        setTimeout(() => setToast(''), 2200);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cv, key]);

  const info: PosterInfo = {
    no,
    pro,
    writings: shown.length,
    badges: chest.badges,
    streak: chest.ctx.stats.best_streak,
    rank: chest.rank,
  };

  const image = useCallback(
    async (kind: 'story' | 'post') => {
      if (cache.current[kind]) return cache.current[kind];
      // Leave the name off the shared bib: paint without it, capture, then put it back.
      let bib: HTMLCanvasElement | null = null;
      if (cv) {
        paintFront(cv.front, cv.base, placed.filter((p) => p.w.id !== 'name'));
        try {
          bib = scene.current?.capture(900, 1170) || null;
          if (!bib) {
            bib = document.createElement('canvas');
            bib.width = cv.front.width;
            bib.height = cv.front.height;
            bib.getContext('2d')!.drawImage(cv.front, 0, 0);
          }
        } finally {
          paintFront(cv.front, cv.base, placed);
          scene.current?.refresh('front');
        }
      }
      if (!bib) throw new Error('no-image');
      const blob = await toBlob(poster(bib, info, kind));
      cache.current[kind] = blob;
      return blob;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [no, pro, shown.length, chest.badges, placed, cv]
  );

  const file = `ssb-arena-chest-number-${no}.png`;
  const shareText = guest
    ? 'Every SSB aspirant gets a chest number on SSB Arena. Earn writings on yours:'
    : `My SSB Arena chest number is ${no}${pro ? ' +' : ''}. ${shown.length} writings earned so far. Get yours:`;

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(''), 3200);
  };

  const act = async (what: 'download' | 'instagram' | 'share') => {
    if (busy) return;
    setBusy(what);
    try {
      if (what === 'download') {
        download(await image('post'), file);
        flash('Saved to your downloads');
      } else if (what === 'instagram') {
        const blob = await image('story');
        const ok = await shareFile(blob, file);
        if (!ok) {
          download(blob, file.replace('.png', '-story.png'));
          flash('Saved. Open Instagram, tap + then Story, and pick this photo.');
        }
      } else {
        const blob = await image('post');
        const ok = await shareFile(blob, file, shareText, SITE_URL);
        if (!ok) {
          const nav = navigator as any;
          if (nav.share) {
            try {
              await nav.share({ title: 'My SSB chest number', text: shareText, url: SITE_URL });
            } catch {}
          } else {
            window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${SITE_URL}`)}`, '_blank');
          }
        }
      }
    } catch {
      flash('Could not make the photo on this device. Try again.');
    } finally {
      setBusy('');
    }
  };

  const [paywall, setPaywall] = useState(false);
  const customize = () => {
    if (pro) window.location.href = '/profile#chest';
    else setPaywall(true);
  };

  const next = useMemo(() => {
    const have = new Set(earned.map((w) => w.badge));
    const w = WRITINGS.find((x) => !have.has(x.badge));
    return w ? badgeHint(w.badge) : '';
  }, [earned]);
  const total = new Set(WRITINGS.map((w) => w.id)).size;

  return (
    <>
    <ChestPaywall open={paywall} onClose={() => setPaywall(false)} onGoPro={onGoPro} />
    <section className="chest-hero relative overflow-hidden rounded-3xl border border-slate-800 bg-[radial-gradient(120%_80%_at_30%_0%,#1a2236_0%,#0b111d_55%,#080b13_100%)]">
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(135deg,#fff_0_1px,transparent_1px_22px)]" />
      <div className="relative grid items-center md:grid-cols-[1.05fr_1fr]">
        {/* stage */}
        <div className="relative h-[400px] sm:h-[460px] md:h-[500px]">
          <div className="pointer-events-none absolute left-1/2 top-[44%] h-[78%] w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(245,158,11,0.22),rgba(245,158,11,0.05)_60%,transparent)]" />
          <div
            ref={shadow}
            className="pointer-events-none absolute bottom-[5%] left-1/2 h-6 w-[46%] -translate-x-1/2 rounded-[50%] bg-black/70 blur-xl"
          />
                    {cv && flat ? (
            <FlatBib front={cv.front} back={cv.back} ver={ver} onInteract={() => setHint(false)} />
          ) : cv && Scene ? (
            <Guard onError={() => setFlat(true)}>
            <Scene
              ref={scene}
              {...cv}
              className="absolute inset-0"
              onInteract={() => setHint(false)}
              onShadow={(s) => {
                if (shadow.current) shadow.current.style.transform = `translateX(-50%) scaleX(${s})`;
              }}
              onNoGl={() => setFlat(true)}
            />
            </Guard>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-[72%] w-[48%] animate-pulse rounded-[28px] bg-slate-800/40" />
              {failed && <p className="absolute bottom-4 px-6 text-center text-[11px] text-slate-500">Could not draw your chest number on this device ({failed}).</p>}
            </div>
          )}
          {guest && (
            <span className="absolute left-4 top-4 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-amber-300">
              Demo
            </span>
          )}
          {hint && cv && (
            <span className="chest-hint pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[11px] font-bold text-slate-300 backdrop-blur">
              ⟲ Drag to turn it around
            </span>
          )}
          {toast && (
            <div className="pop-in absolute left-1/2 top-4 z-10 max-w-[90%] -translate-x-1/2 rounded-full border border-sky-400/30 bg-slate-950/85 px-3.5 py-1.5 text-center text-[12px] font-bold text-sky-200 shadow-lg backdrop-blur">
              <PenLine className="mr-1 inline h-3.5 w-3.5" />
              {toast}
            </div>
          )}
        </div>

        {/* info + share */}
        <div className="relative space-y-4 px-5 pb-6 md:py-8 md:pl-2 md:pr-8">
          {guest ? (
            <>
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.22em] text-amber-400">Every cadet gets one</p>
                <h2 className="mt-1 text-2xl font-black leading-tight text-white sm:text-3xl">Your own SSB chest number</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Sign up and get a chest number that is yours alone. Every badge you earn gets written on it in pen, the way recommended
                  candidates fill theirs at the SSB.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequireAuth}
                className="w-full rounded-xl bg-amber-500 py-3 text-sm font-black text-slate-950 shadow-[0_8px_30px_-8px_rgba(245,158,11,0.6)] transition hover:bg-amber-400 sm:w-auto sm:px-6"
              >
                Claim my chest number
              </button>
              <p className="text-[11px] text-slate-500">Pro members wear the red + on theirs.</p>
            </>
          ) : (
            <>
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.22em] text-amber-400">Your chest number</p>
                <div className="mt-1 flex items-center gap-2">
                  <h2 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                    {status === 'loading' ? '...' : `No. ${no}`}
                  </h2>
                  {pro && (
                    <span className="flex items-center gap-0.5 rounded-full bg-red-600/15 px-2 py-0.5 text-[11px] font-black text-red-400 ring-1 ring-red-500/40">
                      <Plus className="h-3 w-3" strokeWidth={4} /> PRO
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  {displayName(chest.ctx.name) ? `${displayName(chest.ctx.name)} · ` : ''}
                  {chest.rank}
                </p>
              </div>
            </>
          )}

          {/* share row */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['download', 'Download', Download],
                ['instagram', 'Instagram', Instagram],
                ['share', 'Share', Share2],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                disabled={!cv || Boolean(busy)}
                onClick={() => act(id)}
                className={`group flex flex-col items-center gap-1 rounded-2xl border px-2 py-2.5 text-[11px] font-black transition disabled:opacity-50 ${
                  id === 'instagram'
                    ? 'border-pink-500/30 bg-gradient-to-br from-fuchsia-600/15 via-pink-500/10 to-amber-400/15 text-pink-200 hover:border-pink-400/60'
                    : 'border-slate-700/70 bg-slate-900/70 text-slate-200 hover:border-amber-500/60'
                }`}
              >
                <Icon className={`h-5 w-5 transition group-hover:scale-110 ${busy === id ? 'animate-pulse' : ''}`} />
                {busy === id ? 'Making...' : label}
              </button>
            ))}
          </div>

          {!guest && status === 'ready' && (
            <button
              type="button"
              onClick={customize}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-gradient-to-r from-sky-600/20 to-blue-700/20 py-2.5 text-[13px] font-black text-sky-100 transition hover:border-sky-400"
            >
              <PenLine className="h-4 w-4" /> Customize your chest number
              {!pro && <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">Pro</span>}
            </button>
          )}

          {!guest && status === 'ready' && (
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-300">
                    {earned.length}/{total} writings earned
                  </span>
                  <button type="button" onClick={customize} className="text-amber-400 hover:text-amber-300">
                    Customize
                  </button>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600 transition-all duration-700"
                    style={{ width: `${(earned.length / total) * 100}%` }}
                  />
                </div>
              </div>
              {next && (
                <p className="flex items-start gap-2 rounded-xl border border-sky-500/20 bg-sky-500/5 px-3 py-2 text-[12px] text-sky-100">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span>
                    <b>Next writing:</b> {toDo(next)}. Work hard to fill this chest number.
                  </span>
                </p>
              )}
              {!pro && (
                <button type="button" onClick={onGoPro} className="flex items-center gap-1.5 text-[12px] font-bold text-red-300 hover:text-red-200">
                  <Sparkles className="h-3.5 w-3.5" /> Go Pro to get the red + sewn on
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
    </>
  );
}

/** Used when 3D is not available: the painted cloth, flat, still turns round with a drag. */
function FlatBib({ front, back, ver, onInteract }: { front: HTMLCanvasElement; back: HTMLCanvasElement; ver: number; onInteract: () => void }) {
  const [angle, setAngle] = useState(0);
  const drag = useRef<{ x: number; a: number } | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const src = useMemo(() => ({ f: front.toDataURL('image/png'), b: back.toDataURL('image/png') }), [front, back, ver]);
  const showBack = Math.cos((angle * Math.PI) / 180) < 0;
  return (
    <div
      className="absolute inset-0 flex items-center justify-center [perspective:1200px]"
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, a: angle };
        onInteract();
      }}
      onPointerMove={(e) => drag.current && setAngle(drag.current.a + (e.clientX - drag.current.x) * 0.6)}
      onPointerUp={() => {
        drag.current = null;
        setAngle((a) => Math.round(a / 180) * 180);
      }}
      onPointerLeave={() => (drag.current = null)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={showBack ? src.b : src.f}
        alt="Your chest number"
        draggable={false}
        className="h-[86%] w-auto select-none drop-shadow-2xl transition-transform duration-300"
        style={{ transform: `rotateY(${angle + (showBack ? 180 : 0)}deg)` }}
      />
    </div>
  );
}

class Guard extends React.Component<{ onError: () => void; children: React.ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch(e: unknown) {
    console.warn('chest scene', e);
    this.props.onError();
  }
  render() {
    return this.state.bad ? null : this.props.children;
  }
}

/** "Gave your first test" -> "Give your first test" */
const toDo = (hint: string) =>
  hint
    .replace(/^Gave /, 'Give ')
    .replace(/^Took /, 'Take ')
    .replace(/^Got /, 'Get ')
    .replace(/^Completed /, 'Complete ')
    .replace(/^Narrated /, 'Narrate ')
    .replace(/^Logged /, 'Log ')
    .replace(/^Finished /, 'Finish ')
    .replace(/^Active on /, 'Be active on ')
    .replace(/^(\d+)-day streak/, 'Keep a $1-day streak')
    .replace(/^70%\+ OLQ score/, 'Score 70%+ in OLQ')
    .replace(/^(\d+) /, 'Do $1 ');
