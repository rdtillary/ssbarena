'use client';

import React from 'react';
import { joinMulti, splitMulti, type PiqField } from '@/lib/interview-shared';

const box =
  'w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-600 focus:border-amber-500 outline-none';

/** One PIQ field: a dropdown, tap-to-pick chips (with an "other" box) or a short text box. */
export function PiqFieldInput({ f, value, onChange }: { f: PiqField; value: string; onChange: (v: string) => void }) {
  const label = (
    <span className="text-xs font-bold text-slate-200">
      {f.label}
      {f.required && <span className="text-amber-400"> *</span>}
    </span>
  );

  if (f.kind === 'select') {
    return (
      <label className="block space-y-1">
        {label}
        <select value={value} onChange={(e) => onChange(e.target.value)} className={`${box} ${value ? '' : 'text-slate-500'}`}>
          <option value="">Select...</option>
          {f.options!.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (f.kind === 'multi') {
    const { picked, other } = splitMulti(value, f.options!);
    const toggle = (o: string) => {
      let next = picked.includes(o) ? picked.filter((p) => p !== o) : [...picked, o];
      // "None" cannot sit with anything else.
      if (o === 'None' && next.includes('None')) next = ['None'];
      else next = next.filter((p) => p !== 'None');
      onChange(joinMulti(next, next.includes('None') ? '' : other));
    };
    return (
      <div className="space-y-1.5">
        {label}
        <div className="flex flex-wrap gap-1.5">
          {f.options!.map((o) => {
            const on = picked.includes(o);
            return (
              <button
                key={o}
                type="button"
                onClick={() => toggle(o)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  on
                    ? 'bg-amber-500 border-amber-500 text-slate-950'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {o}
              </button>
            );
          })}
        </div>
        {!picked.includes('None') && (
          <input
            value={other}
            onChange={(e) => onChange(joinMulti(picked, e.target.value))}
            placeholder="Something else? Type it (optional)"
            maxLength={120}
            className={`${box} py-2 text-xs`}
          />
        )}
      </div>
    );
  }

  return (
    <label className="block space-y-1">
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.hint} maxLength={120} className={box} />
    </label>
  );
}
