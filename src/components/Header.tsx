import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  BookOpen,
  ChevronDown,
  Cloud,
  Download,
  FileBarChart2,
  FileSpreadsheet,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Lock,
  Menu,
  Palette,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO, DEFAULT_TAB_LABELS } from '../data/defaults';
import type { Lang, SystemSettings, SystemUser, TabId } from '../types';
import { formatCountdown } from '../utils/calculations';
import {
  isTabVisible,
  REPORT_QUICK_LINKS,
  resolveFirstVisibleTabInNav,
  resolveParentNavTab,
  resolveWorkspaceGroup,
  WORKSPACE_GROUPS,
  type ReportSubTab,
  type WorkspaceGroupId,
} from './WorkspaceSubNav';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onSelectReportSubTab?: (subTab: ReportSubTab) => void;
  settings: SystemSettings;
  activeUser?: SystemUser;
  nowMs: number;
  isOnline: boolean;
  isStandalone: boolean;
  canNativeInstall: boolean;
  badges: Partial<Record<TabId, number>>;
  onToggleLang: () => void;
  onOpenSettings: () => void;
  onOpenBooklet: () => void;
  onOpenCloudSync: () => void;
  onOpenInstallModal: () => void;
  onTriggerReminderNow: () => void;
  onOpenSecurity?: () => void;
  onLockSystem?: () => void;
  workspaceConnected: boolean;
  onUpdateSettings?: (patch: Partial<SystemSettings>) => void;
}

const PRIMARY_NAV: Array<{
  id: TabId;
  ar: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
  circleClass: string;
  groupId?: WorkspaceGroupId;
  isReportsDropdown?: boolean;
  badgeSources?: TabId[];
}> = [
  {
    id: 'dashboard',
    ar: 'لوحة التحكم',
    en: 'Dashboard',
    icon: LayoutDashboard,
    circleClass: 'bg-amber-400/20 text-amber-200',
  },
  {
    id: 'projects',
    ar: 'المشروعات والموقع',
    en: 'Projects & Site',
    icon: FolderKanban,
    circleClass: 'bg-sky-400/20 text-sky-200',
    groupId: 'projects_hub',
    badgeSources: ['projects', 'drawings', 'site'],
  },
  {
    id: 'payments',
    ar: 'المالية والفواتير',
    en: 'Finance & Invoices',
    icon: Receipt,
    circleClass: 'bg-emerald-400/20 text-emerald-200',
    groupId: 'finance_hub',
    badgeSources: ['purchases'],
  },
  {
    id: 'items',
    ar: 'المواد والتشطيبات',
    en: 'Materials & Specs',
    icon: FileSpreadsheet,
    circleClass: 'bg-amber-400/20 text-amber-200',
    groupId: 'materials_hub',
    badgeSources: ['items'],
  },
  {
    id: 'contractors',
    ar: 'المقاولين والموردين',
    en: 'Contractors',
    icon: Users,
    circleClass: 'bg-indigo-400/20 text-indigo-200',
    badgeSources: ['contractors'],
  },
  {
    id: 'reports',
    ar: 'التقارير',
    en: 'Reports',
    icon: FileBarChart2,
    circleClass: 'bg-rose-400/20 text-rose-200',
    isReportsDropdown: true,
  },
  {
    id: 'security',
    ar: 'الأمان',
    en: 'Security',
    icon: ShieldCheck,
    circleClass: 'bg-emerald-400/20 text-emerald-200',
  },
];

export function getTabLabel(tabId: TabId, settings: SystemSettings): string {
  const navHit = PRIMARY_NAV.find((n) => n.id === tabId);
  if (navHit && !settings.tabLabels?.[tabId]) {
    return settings.lang === 'en' ? navHit.en : navHit.ar;
  }
  const custom = settings.tabLabels?.[tabId];
  if (settings.lang === 'en') {
    return custom?.en?.trim() || DEFAULT_TAB_LABELS[tabId].en;
  }
  return custom?.ar?.trim() || DEFAULT_TAB_LABELS[tabId].ar;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onSelectReportSubTab,
  settings,
  activeUser,
  nowMs,
  isOnline,
  isStandalone,
  canNativeInstall,
  badges,
  onToggleLang,
  onOpenSettings,
  onOpenBooklet,
  onOpenCloudSync,
  onOpenInstallModal,
  onTriggerReminderNow,
  onOpenSecurity,
  onLockSystem,
  workspaceConnected,
  onUpdateSettings,
}) => {
  const lang: Lang = settings.lang;
  const isAr = lang === 'ar';
  const countdownStr = formatCountdown(settings.reminderNextAt, nowMs);
  const logoSrc = settings.companyLogoData || DEFAULT_COMPANY_LOGO;
  const activeParent = resolveParentNavTab(activeTab);

  const [toolsOpen, setToolsOpen] = useState(false);
  const [openDesktopDropdown, setOpenDesktopDropdown] = useState<TabId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMobileGroup, setExpandedMobileGroup] = useState<string | null>(
    () => resolveWorkspaceGroup(activeTab) || (activeTab === 'reports' ? 'reports' : 'finance_hub')
  );

  const toolsRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const activeGrp = resolveWorkspaceGroup(activeTab);
    if (activeGrp) setExpandedMobileGroup(activeGrp);
    else if (activeTab === 'reports') setExpandedMobileGroup('reports');
  }, [activeTab]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
      if (desktopNavRef.current && !desktopNavRef.current.contains(e.target as Node)) {
        setOpenDesktopDropdown(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolsOpen(false);
        setOpenDesktopDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const handleReportClick = (subTab: ReportSubTab) => {
    setOpenDesktopDropdown(null);
    setMobileMenuOpen(false);
    if (onSelectReportSubTab) {
      onSelectReportSubTab(subTab);
    } else {
      onSelectTab('reports');
    }
  };

  return (
    <header className="blueprint-bg text-white sticky top-0 z-40 shadow-lg border-b border-white/10 no-print safe-pt">
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-5 py-2">
        {/* Clean Single-Row Top Bar */}
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Mobile Menu Trigger + Circular Logo & Brand Title */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                setMobileMenuOpen((v) => !v);
              }}
              aria-expanded={mobileMenuOpen}
              aria-label={isAr ? 'قائمة الأقسام المنسدلة' : 'Navigation Menu'}
              data-testid="mobile-menu-toggle-btn"
              className="lg:hidden w-10 h-10 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 flex items-center justify-center text-white transition cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setOpenDesktopDropdown(null);
                onSelectTab('dashboard');
              }}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 cursor-pointer group"
              aria-label={settings.brandName}
            >
              <span className="logo-badge w-10 h-10 sm:w-11 sm:h-11 rounded-full p-1 flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-white/30 transition-transform group-hover:scale-[1.04]">
                <img
                  src={logoSrc}
                  alt={settings.brandName}
                  className="w-full h-full object-contain rounded-full"
                />
              </span>
              <span
                dir="ltr"
                className="text-xs sm:text-sm lg:text-base font-black tracking-tight text-white truncate max-w-[140px] sm:max-w-none whitespace-nowrap"
              >
                {settings.brandName}
              </span>
            </button>
          </div>

          {/* Zone 2: Desktop Dropdown Category Navigation */}
          <nav
            ref={desktopNavRef}
            aria-label={isAr ? 'الأقسام الرئيسية' : 'Main Sections'}
            className="hidden lg:flex items-center gap-1"
          >
            {PRIMARY_NAV.map(({ id, ar, en, icon: Icon, circleClass, groupId, isReportsDropdown, badgeSources }) => {
              const targetTab = resolveFirstVisibleTabInNav(id, settings);
              if (!targetTab) return null;

              const isActive = activeParent === id;
              const isDropdown = Boolean(groupId || isReportsDropdown);
              const isOpen = openDesktopDropdown === id;
              const badgeCount = (badgeSources || [id])
                .filter((src) => isTabVisible(src, settings))
                .reduce((sum, src) => sum + (badges[src] || 0), 0);

              const groupTabs = groupId
                ? WORKSPACE_GROUPS[groupId].tabs.filter((t) => isTabVisible(t.id, settings))
                : [];

              return (
                <div key={id} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      if (isDropdown) {
                        setOpenDesktopDropdown((prev) => (prev === id ? null : id));
                      } else {
                        setOpenDesktopDropdown(null);
                        onSelectTab(targetTab);
                      }
                    }}
                    aria-expanded={isDropdown ? isOpen : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    data-testid={`header-nav-${id}`}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      isActive || isOpen
                        ? 'bg-white text-[var(--brand-navy)] shadow-sm'
                        : 'text-[#d9e2ec] hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        isActive || isOpen ? 'bg-[var(--brand-navy)]/10 text-[var(--brand-blue)]' : circleClass
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span>{isAr ? ar : en}</span>
                    {badgeCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-black tabular-nums ${
                          isActive || isOpen ? 'bg-[var(--brand-navy)] text-white' : 'bg-[var(--accent-primary)] text-white'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                    {isDropdown && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    )}
                  </button>

                  {/* Category Dropdown Menu */}
                  {isDropdown && isOpen && (
                    <div
                      role="menu"
                      data-testid={`header-dropdown-${id}`}
                      className="absolute top-full right-0 rtl:right-0 ltr:left-0 mt-2 w-72 rounded-2xl bg-white text-[#0b2242] border border-slate-200 shadow-2xl p-2 z-50 space-y-1 text-xs"
                    >
                      <div className="px-2.5 py-1.5 text-[11px] font-black text-slate-500 border-b border-slate-100 flex items-center justify-between">
                        <span>{isAr ? ar : en}</span>
                        {groupId && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenDesktopDropdown(null);
                              onSelectTab(targetTab);
                            }}
                            className="text-[#1e4e8c] hover:underline font-extrabold cursor-pointer"
                          >
                            {isAr ? 'فتح القسم' : 'Open'}
                          </button>
                        )}
                      </div>

                      {groupTabs.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = activeTab === sub.id;
                        const subBadge = badges[sub.id];
                        const custom = settings.tabLabels?.[sub.id];
                        const subLabel = isAr ? custom?.ar?.trim() || sub.ar : custom?.en?.trim() || sub.en;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenDesktopDropdown(null);
                              onSelectTab(sub.id);
                            }}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start transition cursor-pointer ${
                              subActive
                                ? 'bg-[var(--brand-navy)] text-white'
                                : 'hover:bg-slate-50 text-[#0b2242]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                  subActive ? 'bg-white/15 text-amber-300' : sub.circleClass
                                }`}
                              >
                                <SubIcon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="font-extrabold truncate">{subLabel}</div>
                                <div
                                  className={`text-[10px] truncate ${
                                    subActive ? 'text-slate-300' : 'text-slate-500'
                                  }`}
                                >
                                  {isAr ? sub.descAr : sub.descEn}
                                </div>
                              </div>
                            </div>
                            {typeof subBadge === 'number' && subBadge > 0 && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums shrink-0 ${
                                  subActive ? 'bg-[var(--accent-primary)] text-white' : 'bg-amber-100 text-[#0b2242]'
                                }`}
                              >
                                {subBadge}
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {isReportsDropdown &&
                        REPORT_QUICK_LINKS.map((rep) => {
                          const RepIcon = rep.icon;
                          return (
                            <button
                              key={rep.id}
                              type="button"
                              role="menuitem"
                              onClick={() => handleReportClick(rep.id)}
                              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-start hover:bg-slate-50 text-[#0b2242] font-bold transition cursor-pointer"
                            >
                              <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${rep.circleClass}`}>
                                <RepIcon className="w-3.5 h-3.5" />
                              </span>
                              <span className="truncate">{isAr ? rep.ar : rep.en}</span>
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Zone 3: Compact Circular Utility Cluster */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Quick Tools & Settings Dropdown */}
            <div className="relative" ref={toolsRef}>
              <button
                type="button"
                onClick={() => {
                  setOpenDesktopDropdown(null);
                  setMobileMenuOpen(false);
                  setToolsOpen((v) => !v);
                }}
                aria-expanded={toolsOpen}
                data-testid="header-tools-menu-btn"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 p-1 sm:px-2.5 sm:py-1 text-xs font-bold text-white transition cursor-pointer whitespace-nowrap min-h-[40px]"
              >
                <span className="w-7 h-7 rounded-full bg-sky-400/20 text-sky-200 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </span>
                <span className="hidden sm:inline">{isAr ? 'أدوات' : 'Tools'}</span>
                <ChevronDown className={`w-3 h-3 text-slate-300 hidden sm:inline transition-transform ${toolsOpen ? 'rotate-180' : ''}`} />
              </button>

              {toolsOpen && (
                <div
                  role="menu"
                  className="absolute left-0 rtl:left-0 ltr:right-0 mt-2 w-72 rounded-2xl bg-white text-[#0b2242] border border-slate-200 shadow-2xl p-2 z-50 space-y-1 text-xs"
                >
                  {/* Connection & Reminder Status */}
                  <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] text-slate-500 border-b border-slate-100">
                    <span className={`inline-flex items-center gap-1.5 font-bold ${isOnline ? 'text-emerald-700' : 'text-amber-700'}`}>
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center ${isOnline ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                      </span>
                      {isOnline ? (isAr ? 'متصل' : 'Online') : (isAr ? 'أوفلاين' : 'Offline')}
                    </span>
                    <span className="tabular-nums font-bold" dir="ltr">
                      {settings.reminderEnabled ? `6h: ${countdownStr}` : isAr ? 'التنبيه متوقف' : 'Reminder Off'}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setToolsOpen(false);
                      onTriggerReminderNow();
                    }}
                    className="w-full min-h-[42px] flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-slate-50 font-bold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <BellRing className="w-3.5 h-3.5" />
                      </span>
                      {isAr ? 'تنبيه المنصرفات (6س)' : '6h Expense Reminder'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    data-testid="open-booklet-header-btn"
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenBooklet();
                    }}
                    className="w-full min-h-[42px] flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-slate-50 font-bold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-sky-100 text-[#1e4e8c] flex items-center justify-center shrink-0">
                        <BookOpen className="w-3.5 h-3.5" />
                      </span>
                      {isAr ? 'كتيب دليل النظام' : 'System Manual Booklet'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenCloudSync();
                    }}
                    className="w-full min-h-[42px] flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-slate-50 font-bold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          workspaceConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-[#1e4e8c]'
                        }`}
                      >
                        <Cloud className="w-3.5 h-3.5" />
                      </span>
                      {isAr ? 'المزامنة السحابية (Drive & Sheets)' : 'Cloud Sync (Drive & Sheets)'}
                    </span>
                  </button>

                  {!isStandalone && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setToolsOpen(false);
                        onOpenInstallModal();
                      }}
                      className="w-full min-h-[42px] flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-amber-50 font-bold text-amber-900 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <Download className="w-3.5 h-3.5" />
                        </span>
                        {canNativeInstall
                          ? isAr ? 'تثبيت التطبيق' : 'Install App'
                          : isAr ? 'تثبيت PWA' : 'Install PWA'}
                      </span>
                    </button>
                  )}

                  <div className="border-t border-slate-100 my-1" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleLang();
                    }}
                    className="w-full min-h-[42px] flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-slate-50 font-bold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <Globe className="w-3.5 h-3.5" />
                      </span>
                      {isAr ? 'تغيير اللغة' : 'Language'}
                    </span>
                    <span className="font-black text-[#1e4e8c]">{isAr ? 'EN' : 'عربي'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const current = settings.themePreset || 'twilight_horizon';
                      const next =
                        current === 'twilight_horizon'
                          ? 'architectural_crimson'
                          : current === 'architectural_crimson'
                            ? 'classic_navy'
                            : 'twilight_horizon';
                      onUpdateSettings?.({ themePreset: next });
                    }}
                    className="w-full min-h-[42px] flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-slate-50 font-bold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-rose-100 text-[var(--accent-primary)] flex items-center justify-center shrink-0">
                        <Palette className="w-3.5 h-3.5" />
                      </span>
                      {isAr ? 'سمة الألوان' : 'Color Theme'}
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-600">
                      {settings.themePreset === 'classic_navy'
                        ? isAr ? 'كحلي' : 'Navy'
                        : settings.themePreset === 'architectural_crimson'
                          ? isAr ? 'معرض معماري' : 'Modern'
                          : isAr ? 'غسق الساحل' : 'Twilight'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full min-h-[42px] flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-slate-50 font-bold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                        <Settings className="w-3.5 h-3.5" />
                      </span>
                      {isAr ? 'إعدادات النظام والأقسام' : 'System Settings'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Quick Lock System */}
            {onLockSystem && (
              <button
                type="button"
                onClick={onLockSystem}
                data-testid="header-lock-system-btn"
                title={isAr ? 'قفل الشاشة (Ctrl+L)' : 'Lock Screen (Ctrl+L)'}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 p-1 sm:px-2.5 sm:py-1 text-xs font-bold text-rose-100 transition cursor-pointer whitespace-nowrap min-h-[40px]"
              >
                <span className="w-7 h-7 rounded-full bg-rose-500/30 text-rose-200 flex items-center justify-center shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                </span>
                <span className="hidden sm:inline">{isAr ? 'قفل' : 'Lock'}</span>
              </button>
            )}

            {/* Circular User Badge & Security Center */}
            {onOpenSecurity && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSecurity();
                }}
                data-testid="header-security-btn"
                title={isAr ? `حساب المستخدم والأمان (${activeUser?.displayName || ''})` : 'User & Security'}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 p-1 sm:px-2 sm:py-1 text-xs font-bold text-white transition cursor-pointer shrink-0 min-h-[40px]"
              >
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0 ring-1 ring-white/40"
                  style={{ backgroundColor: activeUser?.avatarColor || '#BA1A24' }}
                >
                  {activeUser?.displayName?.slice(0, 2) || 'AD'}
                </span>
                <span className="hidden xl:inline truncate max-w-[110px] text-[11px] font-bold">
                  {activeUser?.displayName || (isAr ? 'المدير العام' : 'Admin')}
                </span>
                <Shield className="w-3.5 h-3.5 text-emerald-300 hidden sm:inline" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Full Accordion Dropdown Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[57px] bottom-0 z-50 flex flex-col">
          <button
            type="button"
            aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 top-[57px] bg-slate-950/60 backdrop-blur-xs"
          />
          <nav
            aria-label={isAr ? 'القائمة المنسدلة للجوال' : 'Mobile Dropdown Navigation'}
            data-testid="mobile-accordion-menu"
            className="relative z-10 mx-2.5 mt-1.5 mb-20 max-h-[calc(100dvh-130px)] overflow-y-auto rounded-2xl bg-white text-[#0b2242] border border-slate-200 shadow-2xl p-2.5 space-y-1.5"
          >
            {PRIMARY_NAV.map(({ id, ar, en, icon: Icon, groupId, isReportsDropdown, badgeSources }) => {
              const targetTab = resolveFirstVisibleTabInNav(id, settings);
              if (!targetTab) return null;

              const isActive = activeParent === id;
              const hasChildren = Boolean(groupId || isReportsDropdown);
              const groupKey = groupId || (isReportsDropdown ? 'reports' : id);
              const isExpanded = expandedMobileGroup === groupKey;

              const badgeCount = (badgeSources || [id])
                .filter((src) => isTabVisible(src, settings))
                .reduce((sum, src) => sum + (badges[src] || 0), 0);

              const groupTabs = groupId
                ? WORKSPACE_GROUPS[groupId].tabs.filter((t) => isTabVisible(t.id, settings))
                : [];

              return (
                <div
                  key={id}
                  className={`rounded-xl border transition ${
                    isActive ? 'border-[#2b6bb0]/40 bg-sky-50/40' : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (hasChildren) {
                        setExpandedMobileGroup((prev) => (prev === groupKey ? null : groupKey));
                      } else {
                        setMobileMenuOpen(false);
                        onSelectTab(targetTab);
                      }
                    }}
                    aria-expanded={hasChildren ? isExpanded : undefined}
                    data-testid={`mobile-menu-group-${id}`}
                    className="w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2 text-start cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[var(--brand-navy)] text-amber-300'
                            : 'bg-slate-100 text-[var(--brand-blue)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs sm:text-sm font-black text-[#0b2242] truncate">
                        {isAr ? ar : en}
                      </span>
                    </span>

                    <span className="flex items-center gap-1.5 shrink-0">
                      {badgeCount > 0 && (
                        <span className="rounded-full bg-[var(--accent-primary)] text-white px-2 py-0.5 text-[10px] font-black tabular-nums">
                          {badgeCount}
                        </span>
                      )}
                      {hasChildren && (
                        <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center">
                          <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </span>
                      )}
                    </span>
                  </button>

                  {/* Dropped-down Sub-Sections */}
                  {hasChildren && isExpanded && (
                    <div className="px-2.5 pb-2.5 pt-1 border-t border-slate-100 space-y-1">
                      {groupTabs.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = activeTab === sub.id;
                        const subBadge = badges[sub.id];
                        const custom = settings.tabLabels?.[sub.id];
                        const subLabel = isAr ? custom?.ar?.trim() || sub.ar : custom?.en?.trim() || sub.en;

                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setMobileMenuOpen(false);
                              onSelectTab(sub.id);
                            }}
                            data-testid={`mobile-menu-sub-${sub.id}`}
                            className={`w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-bold transition cursor-pointer ${
                              subActive
                                ? 'bg-[var(--brand-navy)] text-white shadow-xs'
                                : 'bg-slate-50 hover:bg-slate-100 text-[#0b2242]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                  subActive ? 'bg-white/15 text-amber-300' : sub.circleClass
                                }`}
                              >
                                <SubIcon className="w-4 h-4" />
                              </span>
                              <span className="truncate">{subLabel}</span>
                            </span>
                            {typeof subBadge === 'number' && subBadge > 0 && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums shrink-0 ${
                                  subActive ? 'bg-[var(--accent-primary)] text-white' : 'bg-amber-100 text-[#0b2242]'
                                }`}
                              >
                                {subBadge}
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {isReportsDropdown &&
                        REPORT_QUICK_LINKS.map((rep) => {
                          const RepIcon = rep.icon;
                          return (
                            <button
                              key={rep.id}
                              type="button"
                              onClick={() => handleReportClick(rep.id)}
                              className="w-full min-h-[44px] flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-start text-xs font-bold bg-slate-50 hover:bg-slate-100 text-[#0b2242] transition cursor-pointer"
                            >
                              <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${rep.circleClass}`}>
                                <RepIcon className="w-4 h-4" />
                              </span>
                              <span className="truncate">{isAr ? rep.ar : rep.en}</span>
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Quick System Settings Footer Row inside Mobile Menu */}
            <div className="pt-1.5 border-t border-slate-100 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSettings();
                }}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 px-3 py-2 text-xs font-extrabold text-[#0b2242] cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-white text-[#1e4e8c] flex items-center justify-center shrink-0">
                  <Settings className="w-3.5 h-3.5" />
                </span>
                <span>{isAr ? 'الإعدادات والأقسام' : 'Settings'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenBooklet();
                }}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 px-3 py-2 text-xs font-extrabold text-[#0b2242] cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-white text-[#1e4e8c] flex items-center justify-center shrink-0">
                  <BookOpen className="w-3.5 h-3.5" />
                </span>
                <span>{isAr ? 'دليل النظام' : 'Manual'}</span>
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};
