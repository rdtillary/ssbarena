'use client';

import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useBag } from './cart';

export function ShopHeader() {
  const { count, config } = useBag();
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/" aria-label="SSB Arena home"><Logo compact /></Link>
          <nav className="flex items-center gap-4 text-sm font-semibold text-slate-300 sm:gap-6">
            <Link href="/shop" className="hover:text-white">Shop</Link>
            <Link href="/shop/orders" className="hover:text-white">Orders</Link>
            <Link href="/shop/checkout" aria-label={`Bag, ${count} ${count === 1 ? 'item' : 'items'}`} className="relative -m-2 p-2 text-white hover:text-amber-400">
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-black text-slate-950">{count}</span>
              )}
            </Link>
          </nav>
        </div>
      </header>
      {config?.preview && (
        <p className="bg-amber-500/15 px-4 py-2 text-center text-xs font-semibold text-amber-300">Only you can buy right now. Open the shop for everyone in Admin.</p>
      )}
    </>
  );
}
