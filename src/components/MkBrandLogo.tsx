import React from 'react';

interface MkBrandLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export const MkBrandLogo: React.FC<MkBrandLogoProps> = ({ subtitle, compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative h-9 w-9 shrink-0 rounded-lg bg-[#0F172A] border border-slate-700/80 shadow-md flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 64 64" className="h-8 w-8" fill="none">
          <path d="M10 18V10H18M46 10H54V18M10 46V54H18M46 54H54V46" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="10" y="42" width="44" height="9" rx="4.5" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.8" />
          <circle cx="17" cy="46.5" r="2.2" fill="#F8FAFC" />
          <circle cx="27" cy="46.5" r="2.2" fill="#F8FAFC" />
          <circle cx="37" cy="46.5" r="2.2" fill="#F8FAFC" />
          <circle cx="47" cy="46.5" r="2.2" fill="#F8FAFC" />
          <rect x="14" y="24" width="14" height="14" rx="2" fill="#DC2626" />
          <rect x="33" y="19" width="17" height="19" rx="2" fill="#E2E8F0" />
          <rect x="36" y="23" width="11" height="8" rx="1" fill="#0F172A" />
          <path d="M21 15H43M43 15L38 11M43 15L38 19" stroke="#DC2626" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-1.5" dir="ltr">
          <span className="font-extrabold tracking-tight text-white text-sm sm:text-base">
            MK <span className="text-red-500">Gemba</span> 3D
          </span>
        </div>
        {!compact && subtitle && (
          <div className="text-[11px] text-slate-400 font-medium">{subtitle}</div>
        )}
      </div>
    </div>
  );
};
