'use client';

import React, { useEffect, useState } from 'react';

// The measuring dial of the preparation bar: a 240° scale in marks, with a needle.
const START = -120, SWEEP = 240;
const at = (angle: number, r: number) => {
  const a = ((angle - 90) * Math.PI) / 180;
  return [(Math.cos(a) * r).toFixed(2), (Math.sin(a) * r).toFixed(2)];
};
const arc = (r: number) => {
  const [x1, y1] = at(START, r);
  const [x2, y2] = at(START + SWEEP, r);
  return `M${x1} ${y1}A${r} ${r} 0 1 1 ${x2} ${y2}`;
};

/** Starts at 0 and moves to the value once shown, so the needle sweeps up. */
function useSweep(value: number) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(value), 80);
    return () => clearTimeout(t);
  }, [value]);
  return shown;
}

export function PrepGauge({ percent, marks, max }: { percent: number; marks: number; max: number }) {
  const now = useSweep(Math.max(0, Math.min(100, percent)));
  const major = max > 500 ? 100 : 50;
  const steps = Math.round(max / major);
  const ticks = Array.from({ length: steps * 5 + 1 }, (_, i) => i);

  return (
    <div
      role="progressbar"
      aria-label="Preparation"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${percent}%, about ${marks} of ${max} marks`}
      className="relative mx-auto w-full max-w-[340px]"
    >
      <svg viewBox="-130 -128 260 206" className="block w-full" aria-hidden="true">
        <defs>
          <radialGradient id="prepFace" cx="50%" cy="42%" r="62%">
            <stop offset="0" stopColor="#1b2740" />
            <stop offset="0.7" stopColor="#0b1222" />
            <stop offset="1" stopColor="#050915" />
          </radialGradient>
          <linearGradient id="prepRim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#94a3b8" stopOpacity="0.75" />
            <stop offset="0.45" stopColor="#334155" />
            <stop offset="1" stopColor="#0f172a" />
          </linearGradient>
          <filter id="prepGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" /></filter>
          <clipPath id="prepCut"><rect x="-130" y="-128" width="260" height="206" /></clipPath>
        </defs>
        <g clipPath="url(#prepCut)">
          <circle r="124" fill="url(#prepFace)" stroke="url(#prepRim)" strokeWidth="4" />
          <circle r="117" fill="none" stroke="#ffffff" strokeOpacity="0.06" />

          <path d={arc(103)} fill="none" stroke="#ffffff" strokeOpacity="0.09" strokeWidth="10" strokeLinecap="round" />
          {[true, false].map((glow) => (
            <path
              key={String(glow)}
              d={arc(103)}
              pathLength={100}
              className="prep-move stroke-amber-400"
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray="100 100"
              strokeDashoffset={100 - now}
              filter={glow ? 'url(#prepGlow)' : undefined}
              opacity={now === 0 ? 0 : glow ? 0.55 : 1}
            />
          ))}

          {ticks.map((i) => {
            const big = i % 5 === 0;
            const angle = START + (i / (steps * 5)) * SWEEP;
            const [x1, y1] = at(angle, 92);
            const [x2, y2] = at(angle, big ? 82 : 87);
            const [tx, ty] = at(angle, 70);
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={big ? '#e2e8f0' : '#64748b'} strokeWidth={big ? 1.8 : 1} />
                {big && <text x={tx} y={Number(ty) + 3.2} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#cbd5e1">{(i / 5) * major}</text>}
              </g>
            );
          })}

          <g className="prep-needle" style={{ transform: `rotate(${START + (now / 100) * SWEEP}deg)` }}>
            <polygon points="-3.4,0 3.4,0 1,-90 -1,-90" className="fill-amber-300" />
          </g>
          <circle r="10" fill="#0f172a" stroke="url(#prepRim)" strokeWidth="3" />
          <circle r="3" className="fill-amber-400" />
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-[3%] text-center">
        <p className="text-4xl font-black text-white tabular-nums leading-none">{percent}<span className="text-xl text-amber-400">%</span></p>
        <p className="mt-1 text-[11px] font-bold text-slate-300 tabular-nums">{marks} / {max} marks</p>
      </div>
    </div>
  );
}

/** One chapter as a column of ten lights, lit from the bottom. */
export function ChapterColumn({ percent, tried }: { percent: number; tried: boolean }) {
  const now = useSweep(percent);
  // A chapter that has been started always shows at least one light.
  const lit = Math.max(tried ? 1 : 0, Math.round(now / 10));
  return (
    <span aria-hidden="true" className="flex flex-col-reverse gap-[2px] w-full">
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          style={{ transitionDelay: `${i * 45}ms` }}
          className={`h-[5px] rounded-[1.5px] transition-colors duration-300 ${i < lit ? 'bg-amber-400' : 'bg-white/10'}`}
        />
      ))}
    </span>
  );
}
