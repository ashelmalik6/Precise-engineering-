import React from 'react';
import { FileText, FolderKanban, LayoutDashboard, Receipt, Wallet } from 'lucide-react';
import type { SystemSettings, TabId } from '../types';
import { getTabLabel } from './Header';

interface MobileBottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  settings: SystemSettings;
}

const MOBILE_TABS: Array<{
  id: TabId;
  shortAr: string;
  shortEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', shortAr: 'الرئيسية', shortEn: 'Home', icon: LayoutDashboard },
  { id: 'projects', shortAr: 'المشروعات', shortEn: 'Projects', icon: FolderKanban },
  { id: 'payments', shortAr: 'الدفعيات', shortEn: 'Payments', icon: Receipt },
  { id: 'expenses', shortAr: 'المنصرفات', shortEn: 'Expenses', icon: Wallet },
  { id: 'invoice', shortAr: 'الفواتير', shortEn: 'Invoices', icon: FileText },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  settings,
}) => {
  return (
    <nav
      aria-label={settings.lang === 'ar' ? 'التنقل السريع للجوال' : 'Mobile Quick Navigation'}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0b2242]/96 backdrop-blur-md border-t border-white/15 text-white safe-pb no-print"
    >
      <div className="grid grid-cols-5 gap-0.5 px-1.5 pt-1.5">
        {MOBILE_TABS.map(({ id, shortAr, shortEn, icon: Icon }) => {
          const isActive = activeTab === id;
          const custom = settings.tabLabels?.[id];
          const label =
            settings.lang === 'en'
              ? custom?.en?.trim() || shortEn
              : custom?.ar?.trim() || shortAr;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 px-1 text-[11px] font-bold transition cursor-pointer ${
                isActive ? 'bg-[#2b6bb0] text-white shadow-inner' : 'text-[#c4cdd5] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
