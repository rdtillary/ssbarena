'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, Lock, Package, ShoppingBag } from 'lucide-react';
import { DELIVERY_TEXT } from '@/lib/shop';
import { useBag } from './cart';

export function ShopHeader() {
  const { count, config } = useBag();
  const checkout = usePathname()?.startsWith('/shop/checkout');
  return (
    <>
      <p className="bg-neutral-950 px-4 py-2 text-center text-xs font-semibold text-white">{DELIVERY_TEXT} across India</p>
      <div className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
        <header className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            {!checkout && (
              <Link href="/" aria-label="Back to SSB Arena" className="-ml-2 p-2 text-neutral-500 hover:text-neutral-950"><ArrowLeft className="h-5 w-5" /></Link>
            )}
            <Link href="/shop" aria-label="SSB Arena Store" className="leading-none">
              <span className="block text-xl font-black tracking-tight">S.A.S</span>
              <span className="mt-0.5 block text-[11px] font-semibold text-neutral-600">SSB Arena Store</span>
            </Link>
          </div>
          {checkout ? (
            <p className="flex items-center gap-1.5 text-sm font-semibold text-neutral-600"><Lock className="h-4 w-4" /> Secure checkout</p>
          ) : (
            <nav className="flex items-center gap-1 text-sm font-semibold">
              <Link href="/shop/orders" className="flex h-11 items-center gap-1.5 px-2 hover:underline"><Package className="h-5 w-5" /> Orders</Link>
              <Link href="/shop/bag" aria-label={`Bag, ${count} ${count === 1 ? 'item' : 'items'}`} className="flex h-11 items-center gap-1.5 px-2 hover:underline">
                <span className="relative">
                  <ShoppingBag className="h-5 w-5" />
                  {count > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-neutral-950 px-1 text-[10px] font-black text-white">{count}</span>}
                </span>
                <span className="ml-1">Bag</span>
              </Link>
            </nav>
          )}
        </header>
      </div>
      {config?.preview && (
        <p className="bg-amber-100 px-4 py-2 text-center text-xs font-semibold text-amber-900">
          {config.canBuy ? 'Only you can buy right now. Open the shop for everyone in Admin.' : 'Only you can try the bag and checkout. Paying starts once Qikink is connected.'}
        </p>
      )}
    </>
  );
}
