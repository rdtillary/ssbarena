import React from 'react';
import type { Branding } from '@/lib/institute';

export function BrandMark({ brand, compact = false }: { brand: Branding; compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2 min-w-0 select-none">
      {brand.logoUrl && (
        <img src={brand.logoUrl} alt="" className={`${compact ? 'h-7' : 'h-9'} w-auto max-w-[96px] rounded-md object-contain shrink-0`} />
      )}
      <span className="font-black text-amber-400 text-sm sm:text-lg leading-tight line-clamp-2 sm:line-clamp-1">{brand.name}</span>
    </div>
  );
}
