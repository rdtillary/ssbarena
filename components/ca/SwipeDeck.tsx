'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { Bookmark, RotateCcw, X } from 'lucide-react';
import { CaCard } from '@/lib/current-affairs';
import { CaCardView } from './CaCardView';

export type SwipeDir = 'save' | 'skip';

type Props = {
  cards: CaCard[];
  index: number; // first card not yet swiped
  onSwipe: (card: CaCard, dir: SwipeDir) => void;
  onUndo: () => void;
  canUndo: boolean;
};

const THRESHOLD = 110; // px to count as a swipe
const FLICK = 0.55; // px/ms: a quick flick counts even if short

/**
 * Tinder-style deck: drag (touch or mouse) right to save, left to skip.
 * Moves are written straight to the DOM in requestAnimationFrame, so dragging stays at
 * 60fps without re-rendering React on every pointer move.
 */
export function SwipeDeck({ cards, index, onSwipe, onUndo, canUndo }: Props) {
  const topRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, id: 0, x0: 0, y0: 0, dx: 0, dy: 0, t0: 0, raf: 0, moved: false });
  const busy = useRef(false);

  const top = cards[index];

  const paint = useCallback(() => {
    const el = topRef.current;
    const d = drag.current;
    d.raf = 0;
    if (!el) return;
    el.style.transform = `translate3d(${d.dx}px, ${d.dy * 0.35}px, 0) rotate(${d.dx / 16}deg)`;
    const p = Math.max(-1, Math.min(1, d.dx / THRESHOLD));
    el.style.setProperty('--save', String(Math.max(0, p)));
    el.style.setProperty('--skip', String(Math.max(0, -p)));
    deckRef.current?.style.setProperty('--lift', String(Math.min(1, Math.abs(p))));
  }, []);

  const reset = useCallback(() => {
    const el = topRef.current;
    drag.current.dx = 0;
    drag.current.dy = 0;
    if (el) {
      el.style.transition = 'transform 0.35s cubic-bezier(.2,1.4,.4,1)';
      el.style.transform = 'translate3d(0,0,0) rotate(0deg)';
      el.style.setProperty('--save', '0');
      el.style.setProperty('--skip', '0');
    }
    deckRef.current?.style.setProperty('--lift', '0');
  }, []);

  const fly = useCallback(
    (dir: SwipeDir) => {
      const el = topRef.current;
      const card = cards[index];
      if (!el || !card || busy.current) return;
      busy.current = true;
      const sign = dir === 'save' ? 1 : -1;
      const w = Math.max(window.innerWidth, 600);
      el.style.transition = 'transform 0.32s cubic-bezier(.4,.1,.6,1), opacity 0.32s';
      el.style.transform = `translate3d(${sign * w}px, ${drag.current.dy * 0.35 - 40}px, 0) rotate(${sign * 28}deg)`;
      el.style.opacity = '0.6';
      el.style.setProperty('--save', dir === 'save' ? '1' : '0');
      el.style.setProperty('--skip', dir === 'skip' ? '1' : '0');
      deckRef.current?.style.setProperty('--lift', '1');
      if (navigator.vibrate) navigator.vibrate(12);
      window.setTimeout(() => {
        drag.current.dx = 0;
        drag.current.dy = 0;
        deckRef.current?.style.setProperty('--lift', '0');
        busy.current = false;
        onSwipe(card, dir);
      }, 300);
    },
    [cards, index, onSwipe]
  );

  const onDown = (e: React.PointerEvent) => {
    if (busy.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = topRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    el.style.transition = 'none';
    drag.current = { ...drag.current, active: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, t0: performance.now(), moved: false };
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d.active || e.pointerId !== d.id) return;
    d.dx = e.clientX - d.x0;
    d.dy = e.clientY - d.y0;
    if (Math.abs(d.dx) > 6) d.moved = true;
    if (!d.raf) d.raf = requestAnimationFrame(paint);
  };

  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d.active || e.pointerId !== d.id) return;
    d.active = false;
    const speed = Math.abs(d.dx) / Math.max(1, performance.now() - d.t0);
    if (Math.abs(d.dx) > THRESHOLD || (speed > FLICK && Math.abs(d.dx) > 40)) fly(d.dx > 0 ? 'save' : 'skip');
    else reset();
  };

  // Keyboard on desktop: ← skip, → save, Backspace/U undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') fly('save');
      else if (e.key === 'ArrowLeft') fly('skip');
      else if ((e.key === 'Backspace' || e.key.toLowerCase() === 'u') && canUndo) onUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fly, onUndo, canUndo]);

  const behind = cards.slice(index + 1, index + 3);

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      <div
        ref={deckRef}
        className="relative w-full max-w-[420px] h-[min(620px,calc(100dvh-270px))] min-h-[460px]"
        style={{ ['--lift' as any]: 0 }}
      >
        {behind
          .map((c, i) => (
            <div
              key={c.id}
              aria-hidden
              className="absolute inset-0 transition-transform duration-200 ease-out pointer-events-none"
              style={{
                transform:
                  i === 0
                    ? 'translateY(calc(14px - 14px * var(--lift))) scale(calc(0.95 + 0.05 * var(--lift)))'
                    : 'translateY(28px) scale(0.9)',
                opacity: i === 0 ? 1 : 0.6,
              }}
            >
              <CaCardView card={c} />
            </div>
          ))
          .reverse()}

        {top && (
          <div
            key={top.id}
            ref={topRef}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClickCapture={(e) => {
              if (drag.current.moved) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            className="absolute inset-0 cursor-grab active:cursor-grabbing will-change-transform ca-enter"
            style={{ touchAction: 'pan-y', ['--save' as any]: 0, ['--skip' as any]: 0 }}
          >
            <CaCardView card={top} />
            <div
              className="absolute top-8 left-6 -rotate-12 px-3 py-1 rounded-lg border-4 border-emerald-400 text-emerald-400 text-2xl font-black tracking-widest pointer-events-none bg-slate-950/40"
              style={{ opacity: 'var(--save)' as any }}
            >
              SAVE
            </div>
            <div
              className="absolute top-8 right-6 rotate-12 px-3 py-1 rounded-lg border-4 border-red-400 text-red-400 text-2xl font-black tracking-widest pointer-events-none bg-slate-950/40"
              style={{ opacity: 'var(--skip)' as any }}
            >
              SKIP
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => fly('skip')}
          aria-label="Skip card"
          className="w-16 h-16 rounded-full bg-slate-900 border-2 border-red-500/60 text-red-400 flex items-center justify-center shadow-lg hover:scale-110 hover:bg-red-500/10 active:scale-95 transition"
        >
          <X className="w-8 h-8" strokeWidth={3} />
        </button>
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo last swipe"
          className="w-11 h-11 rounded-full bg-slate-900 border border-slate-700 text-amber-400 flex items-center justify-center hover:scale-110 active:scale-95 transition disabled:opacity-30 disabled:hover:scale-100"
        >
          <RotateCcw className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => fly('save')}
          aria-label="Save card"
          className="w-16 h-16 rounded-full bg-slate-900 border-2 border-emerald-500/60 text-emerald-400 flex items-center justify-center shadow-lg hover:scale-110 hover:bg-emerald-500/10 active:scale-95 transition"
        >
          <Bookmark className="w-7 h-7" strokeWidth={2.5} />
        </button>
      </div>
      <p className="hidden md:block text-[11px] text-slate-500">
        Drag the card, or use <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">←</kbd> skip ·{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">→</kbd> save ·{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">U</kbd> undo
      </p>
    </div>
  );
}
