'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_DELIVERY_INR, EMPTY_ADDRESS, cleanLines, countLines, type Address, type CartLine, type Size } from '@/lib/shop';

const KEY = 'ssb_shop_bag';
const ADDRESS_KEY = 'ssb_shop_address';

interface ShopConfig {
  canBuy: boolean;
  /** The admin is looking at a shop that is still closed to everyone else. */
  preview: boolean;
  /** Can fill the bag and go through checkout (buyers once it is open, the admin always). */
  canLook: boolean;
  /** Qikink is live. Before that, paid orders wait for the first print day. */
  printing: boolean;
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
  address: Address; // kept on this device for the next order
  saveAddress: (a: Address) => void;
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

const readAddress = (): Address => {
  try {
    const saved = JSON.parse(localStorage.getItem(ADDRESS_KEY) || '{}') || {};
    return Object.fromEntries(Object.keys(EMPTY_ADDRESS).map((k) => [k, String(saved[k] || '')])) as unknown as Address;
  } catch {
    return EMPTY_ADDRESS;
  }
};

export function BagProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [address, setAddress] = useState<Address>(EMPTY_ADDRESS);
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<ShopConfig | null>(null);

  useEffect(() => {
    setLines(read());
    setAddress(readAddress());
    setReady(true);
    const sync = (e: StorageEvent) => e.key === KEY && setLines(read()); // another tab changed it
    window.addEventListener('storage', sync);
    fetch('/api/shop/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setConfig)
      .catch(() => setConfig({ canBuy: false, preview: false, canLook: false, printing: true, deliveryInr: DEFAULT_DELIVERY_INR }));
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

  const saveAddress = useCallback((a: Address) => {
    try {
      localStorage.setItem(ADDRESS_KEY, JSON.stringify(a));
    } catch {}
    setAddress(a);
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
      address,
      saveAddress,
    }),
    [lines, ready, config, change, address, saveAddress]
  );
  return <Ctx.Provider value={bag}>{children}</Ctx.Provider>;
}
