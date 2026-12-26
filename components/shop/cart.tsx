'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_DELIVERY_INR, cleanLines, countLines, type CartLine, type Size } from '@/lib/shop';

const KEY = 'ssb_shop_bag';

interface ShopConfig {
  canBuy: boolean;
  /** The admin can buy before the shop opens. */
  preview: boolean;
  deliveryInr: number;
}

interface Bag {
  lines: CartLine[];
  count: number;
  ready: boolean; // the saved bag has been read
  config: ShopConfig | null; // null while loading
  add: (slug: string, size: Size, qty?: number) => void;
  setQty: (slug: string, size: Size, qty: number) => void;
  clear: () => void;
}

const Ctx = createContext<Bag | null>(null);

export function useBag() {
  const bag = useContext(Ctx);
  if (!bag) throw new Error('useBag needs BagProvider');
  return bag;
}

const read = (): CartLine[] => {
  try {
    return cleanLines(JSON.parse(localStorage.getItem(KEY) || '[]'));
  } catch {
    return [];
  }
};

export function BagProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<ShopConfig | null>(null);

  useEffect(() => {
    setLines(read());
    setReady(true);
    const sync = (e: StorageEvent) => e.key === KEY && setLines(read()); // another tab changed it
    window.addEventListener('storage', sync);
    fetch('/api/shop/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setConfig)
      .catch(() => setConfig({ canBuy: false, preview: false, deliveryInr: DEFAULT_DELIVERY_INR }));
    return () => window.removeEventListener('storage', sync);
  }, []);

  const change = useCallback((fn: (l: CartLine[]) => CartLine[]) => {
    // Read again first, so a change made in another tab is not lost.
    const next = cleanLines(fn(read()));
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    setLines(next);
  }, []);

  const bag = useMemo<Bag>(
    () => ({
      lines,
      count: countLines(lines),
      ready,
      config,
      add: (slug, size, qty = 1) => change((l) => [...l, { slug, size, qty }]),
      setQty: (slug, size, qty) => change((l) => l.map((x) => (x.slug === slug && x.size === size ? { ...x, qty } : x))),
      clear: () => change(() => []),
    }),
    [lines, ready, config, change]
  );
  return <Ctx.Provider value={bag}>{children}</Ctx.Provider>;
}
