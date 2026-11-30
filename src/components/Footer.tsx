import React from 'react';
import type { SystemSettings } from '../types';
import { MakCopyrightBadge } from './MakCopyrightBadge';

interface FooterProps {
  settings: SystemSettings;
}

export const Footer: React.FC<FooterProps> = ({ settings }) => {
  const isAr = settings.lang === 'ar';

  return (
    <footer className="blueprint-bg text-white mt-10 border-t border-white/10 pb-20 md:pb-6 pt-6 no-print">
      <div className="max-w-[1440px] mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="text-center md:text-start">
          <div dir="ltr" className="font-black text-sm sm:text-base text-white">
            {settings.brandName} — {settings.brandSubtitle}
          </div>
          <div dir="ltr" className="text-xs text-[#c4cdd5] mt-1 tabular-nums">
            Tel/WhatsApp: {settings.companyPhone} &nbsp;|&nbsp; {settings.companyEmail} &nbsp;|&nbsp; IG:{' '}
            {settings.companyInstagram}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {isAr
              ? `© ${new Date().getFullYear()} جميع الحقوق محفوظة لشركة ${settings.brandName}`
              : `© ${new Date().getFullYear()} All rights reserved to ${settings.brandName}`}
          </div>
        </div>

        <MakCopyrightBadge
          lang={settings.lang}
          customMakLogo={settings.makLogoData}
          variant="dark"
        />
      </div>
    </footer>
  );
};
