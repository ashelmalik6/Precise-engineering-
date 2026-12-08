import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  FileBarChart2,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Receipt,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { SystemSettings, TabId } from '../types';
import {
  isTabVisible,
  REPORT_QUICK_LINKS,
  resolveFirstVisibleTabInNav,
  resolveParentNavTab,
  WORKSPACE_GROUPS,
  type ReportSubTab,
  type WorkspaceGroupId,
} from './WorkspaceSubNav';

interface MobileBottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onSelectReportSubTab?: (subTab: ReportSubTab) => void;
  settings: SystemSettings;
}

type SheetKind = WorkspaceGroupId | 'more' | null;

const MOBILE_TABS: Array<{
  id: TabId;
  shortAr: string;
  shortEn: string;
  icon: React.ComponentType<{ className?: string }>;
  sheet?: WorkspaceGroupId | 'more';
}> = [
  { id: 'dashboard', shortAr: 'الرئيسية', shortEn: 'Home', icon: LayoutDashboard },
  { id: 'projects', shortAr: 'المشروعات', shortEn: 'Projects', icon: FolderKanban, sheet: 'projects_hub' },
  { id: 'payments', shortAr: 'المالية', shortEn: 'Finance', icon: Receipt, sheet: 'finance_hub' },
  { id: 'items', shortAr: 'المواد', shortEn: 'Materials', icon: FileSpreadsheet, sheet: 'materials_hub' },
  { id: 'reports', shortAr: 'المزيد', shortEn: 'More', icon: Menu, sheet: 'more' },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onSelectReportSubTab,
  settings,
}) => {
  const isAr = settings.lang === 'ar';
  const activeParent = resolveParentNavTab(activeTab);
  const [openSheet, setOpenSheet] = useState<SheetKind>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpenSheet(null);
  }, [activeTab]);

  useEffect(() => {
    if (!openSheet) return;
    const onOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenSheet(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenSheet(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [openSheet]);

  const visibleMobileTabs = MOBILE_TABS.map((t) => ({
    ...t,
    targetTab: t.sheet === 'more' ? 'reports' : resolveFirstVisibleTabInNav(t.id, settings),
  })).filter((t) => t.targetTab !== null);

  return (
    <div ref={navRef} className="md:hidden no-print">
      {/* Upward Mobile Dropdown Popover Sheet */}
      {openSheet && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end">
          <button
            type="button"
            aria-label={isAr ? 'إغلاق القائمة' : 'Close'}
            onClick={() => setOpenSheet(null)}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
          />

          <div
            role="menu"
            data-testid={`mobile-bottom-sheet-${openSheet}`}
            className="relative z-10 mx-2.5 mb-[68px] max-h-[65dvh] overflow-y-auto rounded-2xl bg-white text-[#0b2242] border border-slate-200 shadow-2xl p-2.5 space-y-1.5"
          >
            {openSheet !== 'more' ? (
              <>
                <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100">
                  <span className="text-xs font-black text-[#0b2242]">
                    {isAr ? WORKSPACE_GROUPS[openSheet].titleAr : WORKSPACE_GROUPS[openSheet].titleEn}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenSheet(null)}
                    className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {WORKSPACE_GROUPS[openSheet].tabs
                  .filter((t) => isTabVisible(t.id, settings))
                  .map((sub) => {
                    const SubIcon = sub.icon;
                    const isSubActive = activeTab === sub.id;
                    const custom = settings.tabLabels?.[sub.id];
                    const label = isAr ? custom?.ar?.trim() || sub.ar : custom?.en?.trim() || sub.en;

                    return (
                      <button
                        key={sub.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenSheet(null);
                          onSelectTab(sub.id);
                        }}
                        className={`w-full min-h-[46px] flex items-center gap-3 rounded-xl px-2.5 py-2 text-start text-xs font-bold transition cursor-pointer ${
                          isSubActive
                            ? 'bg-[var(--brand-navy)] text-white'
                            : 'bg-slate-50 hover:bg-slate-100 text-[#0b2242]'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            isSubActive ? 'bg-white/15 text-amber-300' : sub.circleClass
                          }`}
                        >
                          <SubIcon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-black truncate">{label}</div>
                          <div
                            className={`text-[10px] truncate ${
                              isSubActive ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {isAr ? sub.descAr : sub.descEn}
                          </div>
                        </div>
                      </button>
                    );
                  })}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100">
                  <span className="text-xs font-black text-[#0b2242]">
                    {isAr ? 'المقاولين والتقارير والأمان' : 'Contractors, Reports & Security'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenSheet(null)}
                    className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isTabVisible('contractors', settings) && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenSheet(null);
                      onSelectTab('contractors');
                    }}
                    className={`w-full min-h-[46px] flex items-center gap-3 rounded-xl px-2.5 py-2 text-start text-xs font-black transition cursor-pointer ${
                      activeTab === 'contractors'
                        ? 'bg-[var(--brand-navy)] text-white'
                        : 'bg-slate-50 hover:bg-slate-100 text-[#0b2242]'
                    }`}
                  >
                    <span className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </span>
                    <span>{isAr ? 'المقاولين والموردين' : 'Contractors & Suppliers'}</span>
                  </button>
                )}

                {isTabVisible('reports', settings) && (
                  <div className="rounded-xl border border-slate-200 p-2 space-y-1.5 bg-slate-50/70">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenSheet(null);
                        onSelectTab('reports');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-1 py-0.5 text-xs font-black text-[#0b2242] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-full bg-rose-100 text-[#BA1A24] flex items-center justify-center shrink-0">
                          <FileBarChart2 className="w-4 h-4" />
                        </span>
                        <span>{isAr ? 'التقارير الشاملة (8 أقسام)' : 'Reports Center (8 Suites)'}</span>
                      </span>
                    </button>
                    <div className="grid grid-cols-2 gap-1.5">
                      {REPORT_QUICK_LINKS.map((rep) => {
                        const RepIcon = rep.icon;
                        return (
                          <button
                            key={rep.id}
                            type="button"
                            onClick={() => {
                              setOpenSheet(null);
                              if (onSelectReportSubTab) onSelectReportSubTab(rep.id);
                              else onSelectTab('reports');
                            }}
                            className="min-h-[40px] flex items-center gap-2 rounded-lg bg-white border border-slate-200 hover:border-[#2b6bb0] px-2 py-1.5 text-start text-[11px] font-bold text-[#0b2242] cursor-pointer"
                          >
                            <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${rep.circleClass}`}>
                              <RepIcon className="w-3 h-3" />
                            </span>
                            <span className="truncate">{isAr ? rep.ar : rep.en}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenSheet(null);
                    onSelectTab('security');
                  }}
                  className={`w-full min-h-[46px] flex items-center gap-3 rounded-xl px-2.5 py-2 text-start text-xs font-black transition cursor-pointer ${
                    activeTab === 'security'
                      ? 'bg-[var(--brand-navy)] text-white'
                      : 'bg-slate-50 hover:bg-slate-100 text-[#0b2242]'
                  }`}
                >
                  <span className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <span>{isAr ? 'مركز الأمان والصلاحيات' : 'Security & Permissions'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Fixed Bottom Tab Bar */}
      <nav
        aria-label={isAr ? 'التنقل السريع للجوال' : 'Mobile Quick Navigation'}
        className="fixed bottom-0 inset-x-0 z-40 bg-[var(--brand-navy)]/96 backdrop-blur-md border-t border-white/15 text-white safe-pb"
      >
        <div
          className="grid gap-0.5 px-1.5 pt-1"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, visibleMobileTabs.length)}, minmax(0, 1fr))` }}
        >
          {visibleMobileTabs.map(({ id, targetTab, shortAr, shortEn, icon: Icon, sheet }) => {
            const isSheetOpen = Boolean(sheet && openSheet === sheet);
            const isMoreActive =
              sheet === 'more' && (activeParent === 'contractors' || activeParent === 'reports' || activeParent === 'security');
            const isActive = isSheetOpen || (sheet !== 'more' && activeParent === id) || isMoreActive;
            const label = isAr ? shortAr : shortEn;

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (sheet) {
                    setOpenSheet((prev) => (prev === sheet ? null : sheet));
                  } else if (targetTab) {
                    setOpenSheet(null);
                    onSelectTab(targetTab);
                  }
                }}
                aria-expanded={sheet ? isSheetOpen : undefined}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`mobile-bottom-btn-${id}`}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 px-1 text-[10px] font-bold transition cursor-pointer ${
                  isActive ? 'text-white' : 'text-[var(--brand-silver)] hover:text-white'
                }`}
              >
                <span
                  className={`relative w-7 h-7 rounded-full flex items-center justify-center transition ${
                    isActive
                      ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {sheet && (
                    <ChevronUp
                      className={`w-2.5 h-2.5 absolute -top-0.5 -right-0.5 rounded-full bg-[#0b2242] text-amber-300 transition-transform ${
                        isSheetOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </span>
                <span className="truncate max-w-full leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
