import React from 'react';

/** The preparation bar on the capsule card and the result page. `from` shows the part gained just now. */
export function PrepMeter({ percent, from }: { percent: number; from?: number }) {
  const old = from === undefined ? percent : Math.min(from, percent);
  return (
    <div role="progressbar" aria-label="Preparation" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="flex h-3 rounded-full overflow-hidden bg-slate-800">
      <div className="h-full bg-amber-400" style={{ width: `${old}%` }} />
      <div className="h-full bg-emerald-400" style={{ width: `${percent - old}%` }} />
    </div>
  );
}
