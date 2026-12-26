import { BagProvider } from '@/components/shop/cart';
import { ShopHeader } from '@/components/shop/ShopHeader';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <BagProvider>
      <div className="min-h-screen bg-white text-neutral-950 [color-scheme:light]">
        <ShopHeader />
        {children}
      </div>
    </BagProvider>
  );
}
