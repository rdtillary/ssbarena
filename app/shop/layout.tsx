import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { BagProvider } from '@/components/shop/cart';
import { ShopHeader } from '@/components/shop/ShopHeader';
import { SHOP_LIVE } from '@/lib/shop';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  if (!SHOP_LIVE) {
    headers(); // Makes this a real redirect on every request. A page built ahead of time would send no address to go to.
    redirect('/');
  }
  return (
    <BagProvider>
      <div className="min-h-screen bg-white text-neutral-950 [color-scheme:light]">
        <ShopHeader />
        {children}
      </div>
    </BagProvider>
  );
}
