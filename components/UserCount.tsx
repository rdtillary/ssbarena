'use client';
import React, { useEffect, useState } from 'react';

export function UserCount() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    fetch('/api/stats').then((r) => r.json()).then((d) => setN(d.users)).catch(() => {});
  }, []);
  if (!n) return null;
  return (
    <p className="text-center text-xs font-bold text-slate-400">
      <span className="text-amber-400">{n.toLocaleString('en-IN')}</span> aspirants practising on SSB Arena
    </p>
  );
}
