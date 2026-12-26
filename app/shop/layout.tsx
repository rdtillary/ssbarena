import { BagProvider } from '@/components/shop/cart';
import { ShopHeader } from '@/components/shop/ShopHeader';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <BagProvider>
      <ShopHeader />
      {children}
    </BagProvider>
  );
}
