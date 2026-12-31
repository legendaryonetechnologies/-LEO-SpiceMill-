import { useState } from 'react';
import { BRAND } from '../config/brand';
import { cn } from '../utils/format';

export function BrandLogo({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const [stage, setStage] = useState<'local' | 'remote' | 'fallback'>('local');
  const dims = {
    sm: 'h-7 w-7',
    md: 'h-9 w-9',
    lg: 'h-12 w-12',
  }[size];

  if (stage === 'fallback') {
    return (
      <div
        className={cn(
          dims,
          'rounded-lg bg-saffron-500 text-burgundy-950 font-bold flex items-center justify-center text-xs shrink-0',
          className
        )}
        aria-label={BRAND.companyName}
      >
        LO
      </div>
    );
  }

  return (
    <img
      src={stage === 'local' ? BRAND.localLogoPath : BRAND.officialLogoUrl}
      alt={`${BRAND.companyName} logo`}
      className={cn(dims, 'object-contain rounded-md bg-white/95 p-0.5 shrink-0', className)}
      onError={() => setStage((s) => (s === 'local' ? 'remote' : 'fallback'))}
    />
  );
}
