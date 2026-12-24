import { useState } from 'react';
import { BRAND } from '@/data/dictionaries';
import { cn } from '@/utils/formatters';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      {!imgFailed ? (
        <img
          src={BRAND.logoUrl}
          alt={BRAND.company}
          className="h-8 w-8 rounded-md object-contain bg-white p-0.5 border border-concrete-200 dark:border-gunmetal-700 shrink-0"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div className="h-8 w-8 rounded-md bg-weld-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
          LO
        </div>
      )}
      {!compact && (
        <div className="leading-tight overflow-hidden">
          <div className="font-bold text-sm tracking-tight text-white truncate">
            {BRAND.product}
          </div>
          <div className="text-[10px] font-medium text-gunmetal-400 truncate">
            Powered by {BRAND.company}
          </div>
        </div>
      )}
    </div>
  );
}
