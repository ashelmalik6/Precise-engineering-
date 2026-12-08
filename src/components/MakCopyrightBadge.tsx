import React from 'react';
import { MAK_LOGO_SVG } from '../data/defaults';
import type { Lang } from '../types';

interface MakCopyrightBadgeProps {
  lang: Lang;
  customMakLogo?: string;
  variant?: 'dark' | 'light' | 'print';
}

export const MakCopyrightBadge: React.FC<MakCopyrightBadgeProps> = ({
  lang,
  customMakLogo,
  variant = 'dark',
}) => {
  const copy =
    lang === 'ar'
      ? 'مصمم ومطور خصيصاً لشركة بريساسي الهندسية'
      : 'Designed & Developed exclusively for Precise Engineering Co.';

  const wrapperClass =
    variant === 'dark'
      ? 'inline-flex flex-wrap items-center justify-center gap-3 rounded-xl border border-amber-400/30 bg-[#07172e]/85 px-4 py-2 text-amber-100'
      : variant === 'print'
        ? 'inline-flex items-center justify-center gap-3 rounded-lg border border-amber-500/40 bg-slate-50 px-3.5 py-1.5 text-slate-800'
        : 'inline-flex flex-wrap items-center justify-center gap-3 rounded-xl border border-amber-400/40 bg-amber-50/70 px-4 py-2 text-slate-800';

  return (
    <div className={wrapperClass} data-testid="mak-copyright">
      {customMakLogo ? (
        <span className="w-8 h-8 rounded-full bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
          <img
            src={customMakLogo}
            alt="MAK Gold Logo"
            className="w-full h-full object-contain rounded-full"
          />
        </span>
      ) : (
        <span
          className="w-8 h-8 rounded-full bg-amber-400/15 border border-amber-400/35 p-1 inline-flex items-center justify-center shrink-0"
          dangerouslySetInnerHTML={{ __html: MAK_LOGO_SVG }}
        />
      )}
      <span className="text-xs sm:text-sm font-bold tracking-wide">
        {copy}
      </span>
    </div>
  );
};
