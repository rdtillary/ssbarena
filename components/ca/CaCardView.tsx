'use client';

import React from 'react';
import { ExternalLink, Target } from 'lucide-react';
import { CATEGORY_STYLE, CaCard, dayLabel } from '@/lib/current-affairs';

/** One current affairs card. Used in the swipe deck and in the Saved grid. */
export function CaCardView({ card, compact = false }: { card: CaCard; compact?: boolean }) {
  const style = CATEGORY_STYLE[card.category] || CATEGORY_STYLE.National;
  return (
    <article className="h-full w-full flex flex-col rounded-3xl overflow-hidden bg-slate-900 border border-slate-700/70 shadow-2xl shadow-black/50 select-none">
      <div
        className={`relative shrink-0 ${compact ? 'h-36' : 'h-[40%] min-h-[150px]'}`}
        style={{ background: `linear-gradient(135deg, ${style.from}, ${style.to})` }}
      >
        {card.image_url ? (
          <img
            src={card.image_url}
            alt=""
            draggable={false}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-6xl opacity-70">{style.emoji}</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/10 to-transparent pointer-events-none" />
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full border text-[11px] font-black backdrop-blur ${style.chip}`}>
            {style.emoji} {card.category}
          </span>
        </div>
        <span className="absolute top-3 right-3 px-2 py-1 rounded-full bg-black/50 text-[10px] font-bold text-slate-200 backdrop-blur">
          {dayLabel(card.day)}
        </span>
        {card.image_url && card.image_credit && (
          <a
            href={card.image_link || undefined}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-1.5 right-3 text-[9px] text-slate-400/80 hover:text-slate-200"
          >
            Photo: {card.image_credit}
          </a>
        )}
      </div>

      <div className="flex-1 min-h-0 flex flex-col px-4 sm:px-5 pt-2 pb-3 gap-2.5">
        <h3 className={`font-black text-white leading-snug ${compact ? 'text-base line-clamp-3' : 'text-lg sm:text-xl line-clamp-3'}`}>
          {card.headline}
        </h3>
        <ul className="space-y-1.5 flex-1 min-h-0 overflow-hidden">
          {card.points.slice(0, 3).map((p, i) => (
            <li key={i} className="flex gap-2 text-[13px] sm:text-sm text-slate-300 leading-snug">
              <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
              <span className="line-clamp-3">{p}</span>
            </li>
          ))}
        </ul>
        {card.source_name && (
          <a
            href={card.source_url || undefined}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            className="self-start inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-amber-400"
          >
            Source: {card.source_name} <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {card.ssb_angle && (
        <div className="shrink-0 px-4 sm:px-5 py-2.5 bg-gradient-to-r from-amber-500/20 to-amber-500/5 border-t border-amber-500/30 flex items-start gap-2">
          <Target className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[12.5px] sm:text-[13px] font-bold text-amber-200 leading-snug line-clamp-2">
            <span className="text-amber-400">SSB angle · </span>
            {card.ssb_angle}
          </p>
        </div>
      )}
    </article>
  );
}
