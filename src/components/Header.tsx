import React from 'react';
import {
  BellRing,
  BookOpen,
  Building2,
  ClipboardCheck,
  Cloud,
  Download,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Globe,
  Hammer,
  HardHat,
  Layers,
  LayoutDashboard,
  Lock,
  Mail,
  Palette,
  Phone,
  Receipt,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO, DEFAULT_TAB_LABELS } from '../data/defaults';
import type { Lang, SystemSettings, SystemUser, TabId } from '../types';
import { formatCountdown, getEgyptClockString } from '../utils/calculations';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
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

const TAB_ORDER: Array<{ id: TabId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'projects', icon: FolderKanban },
  { id: 'specs', icon: Palette },
  { id: 'woodwork', icon: Hammer },
  { id: 'payments', icon: Receipt },
  { id: 'purchases', icon: ShoppingCart },
  { id: 'labor', icon: HardHat },
  { id: 'expenses', icon: Wallet },
  { id: 'invoice', icon: FileText },
  { id: 'drawings', icon: Layers },
  { id: 'site', icon: ClipboardCheck },
  { id: 'items', icon: FileSpreadsheet },
  { id: 'contractors', icon: Users },
  { id: 'search', icon: Search },
  { id: 'security', icon: ShieldCheck },
];

export function getTabLabel(tabId: TabId, settings: SystemSettings): string {
  const custom = settings.tabLabels?.[tabId];
  if (settings.lang === 'en') {
    return custom?.en?.trim() || DEFAULT_TAB_LABELS[tabId].en;
  }
  return custom?.ar?.trim() || DEFAULT_TAB_LABELS[tabId].ar;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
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
  const clockStr = getEgyptClockString(lang, new Date(nowMs));
  const countdownStr = formatCountdown(settings.reminderNextAt, nowMs);
  const logoSrc = settings.companyLogoData || DEFAULT_COMPANY_LOGO;

  return (
    <header className="blueprint-bg text-white sticky top-0 z-40 shadow-lg border-b border-white/10 no-print safe-pt">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-2.5 pb-2">
        {/* Top Executive Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo + Identity */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="logo-badge rounded-xl p-1.5 shrink-0 flex items-center justify-center transition-transform hover:scale-[1.02] cursor-pointer"
              aria-label={settings.brandName}
            >
              <img
                src={logoSrc}
                alt={settings.brandName}
                className="h-10 sm:h-11 w-auto max-w-[138px] object-contain rounded-lg"
              />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 dir="ltr" className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                  {settings.brandName}
                </h1>
                <span dir="ltr" className="hidden lg:inline-flex items-center gap-1 rounded-md bg-white/10 border border-white/15 px-2 py-0.5 text-[11px] font-semibold text-[#c4cdd5]">
                  <Building2 className="w-3 h-3 text-sky-300" />
                  {settings.brandSubtitle}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#c4cdd5] mt-0.5">
                <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                  <Phone className="w-3 h-3 text-sky-300" />
                  {settings.companyPhone}
                </span>
                <span dir="ltr" className="hidden sm:inline-flex items-center gap-1">
                  <Mail className="w-3 h-3 text-sky-300" />
                  {settings.companyEmail}
                </span>
                <span dir="ltr" className="hidden xl:inline text-sky-200/90 font-semibold">
                  IG: {settings.companyInstagram}
                </span>
              </div>
            </div>
          </div>

          {/* Right Utilities Cluster */}
          <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
            {/* Egypt Clock & Online Status */}
            <div className="hidden xl:flex items-center gap-2 rounded-lg bg-white/8 border border-white/12 px-2.5 py-1.5 text-[11px] text-slate-200 tabular-nums">
              <span>{clockStr}</span>
              <span className="text-white/25">|</span>
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  isOnline ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {isOnline
                  ? lang === 'ar'
                    ? 'متصل'
                    : 'Online'
                  : lang === 'ar'
                    ? 'أوفلاين'
                    : 'Offline'}
              </span>
            </div>

            {/* 6-Hour Expense Reminder Countdown */}
            <button
              type="button"
              onClick={onTriggerReminderNow}
              title={
                lang === 'ar'
                  ? 'تنبيه المنصرفات اليومي كل 6 ساعات — اضغط للمعاينة'
                  : '6-Hour Expense Reminder — click to preview'
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/35 px-2.5 py-1.5 text-xs font-bold text-amber-200 transition cursor-pointer tabular-nums"
            >
              <BellRing className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">
                {lang === 'ar' ? 'تنبيه 6س:' : '6h:'}
              </span>
              <span dir="ltr">{settings.reminderEnabled ? countdownStr : lang === 'ar' ? 'متوقف' : 'Off'}</span>
            </button>

            {/* System User Manual Booklet */}
            <button
              type="button"
              onClick={onOpenBooklet}
              data-testid="open-booklet-header-btn"
              title={lang === 'ar' ? 'إصدار وقراءة كتيب دليل النظام وطريقة عمله' : 'Open System Operations Booklet'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 hover:bg-white/22 border border-white/18 px-2.5 py-1.5 text-xs font-bold text-white transition cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">
                {lang === 'ar' ? 'كتيب النظام' : 'Booklet'}
              </span>
            </button>

            {/* Cloud Sync (Google Drive / Google Sheets / Gmail) */}
            <button
              type="button"
              onClick={onOpenCloudSync}
              title={
                lang === 'ar'
                  ? 'المزامنة السحابية: Google Drive و Google Sheets و Gmail'
                  : 'Cloud Sync: Google Drive, Google Sheets & Gmail'
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                workspaceConnected
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/40 text-emerald-100'
                  : 'bg-[#1e4e8c]/85 hover:bg-[#2b6bb0] border-sky-300/30 text-white'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {lang === 'ar' ? 'Drive & Sheets' : 'Drive & Sheets'}
              </span>
            </button>

            {/* Install App PWA Button */}
            {!isStandalone && (
              <button
                type="button"
                onClick={onOpenInstallModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0b2242] px-2.5 py-1.5 text-xs font-extrabold shadow-sm transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {canNativeInstall
                    ? lang === 'ar'
                      ? 'تثبيت التطبيق'
                      : 'Install App'
                    : lang === 'ar'
                      ? 'تثبيت PWA'
                      : 'Install PWA'}
                </span>
              </button>
            )}

            {/* Language Switch */}
            <button
              type="button"
              onClick={onToggleLang}
              aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-1.5 text-xs font-extrabold text-white transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-sky-300" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            {/* Architectural Theme Palette Switcher */}
            <button
              type="button"
              onClick={() => {
                const next = settings.themePreset === 'classic_navy' ? 'architectural_crimson' : 'classic_navy';
                onUpdateSettings?.({ themePreset: next });
              }}
              title={
                settings.themePreset === 'classic_navy'
                  ? lang === 'ar'
                    ? 'تفعيل نمط ألوان المعرض المعماري الحديث (مستنبط من الصورة)'
                    : 'Switch to Image Architectural Theme'
                  : lang === 'ar'
                    ? 'تفعيل النمط الكحلي الكلاسيكي'
                    : 'Switch to Classic Navy Theme'
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-1.5 text-xs font-bold text-white transition cursor-pointer"
            >
              <div className="flex items-center -space-x-1 rtl:space-x-reverse">
                <span className="w-2.5 h-2.5 rounded-full bg-[#BA1A24] border border-white inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-white inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#00A3E0] border border-white inline-block" />
              </div>
              <span className="hidden xl:inline text-[11px]">
                {settings.themePreset === 'classic_navy'
                  ? lang === 'ar'
                    ? 'كحلي'
                    : 'Navy'
                  : lang === 'ar'
                    ? 'ألوان الصورة'
                    : 'Photo'}
              </span>
            </button>

            {/* Quick Lock System */}
            {onLockSystem && (
              <button
                type="button"
                onClick={onLockSystem}
                data-testid="header-lock-system-btn"
                title={lang === 'ar' ? 'قفل شاشة النظام فوراً (Ctrl+L)' : 'Lock System Now (Ctrl+L)'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 px-2.5 py-1.5 text-xs font-bold text-rose-100 transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-rose-300" />
                <span className="hidden sm:inline">{lang === 'ar' ? 'قفل' : 'Lock'}</span>
              </button>
            )}

            {/* User Badge & Security Center */}
            {onOpenSecurity && (
              <button
                type="button"
                onClick={onOpenSecurity}
                data-testid="header-security-btn"
                title={
                  lang === 'ar'
                    ? `لوحة تأمين النظام والمستخدمين (المستخدم: ${activeUser?.displayName || 'المدير العام'})`
                    : `Security & User Control (${activeUser?.displayName || 'Admin'})`
                }
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-1 text-xs font-bold text-white transition cursor-pointer"
              >
                <div
                  className="w-6 h-6 rounded-md flex items-center justify-center text-white text-[11px] font-black shrink-0 shadow-xs"
                  style={{ backgroundColor: activeUser?.avatarColor || '#BA1A24' }}
                >
                  {activeUser?.displayName?.slice(0, 2) || 'AD'}
                </div>
                <div className="hidden lg:flex flex-col text-right leading-tight min-w-0">
                  <span className="truncate max-w-[110px] text-[11px] font-bold">
                    {activeUser?.displayName || (lang === 'ar' ? 'المدير العام' : 'Admin')}
                  </span>
                  <span className="text-[9px] text-[#c4cdd5] flex items-center gap-1">
                    <Shield className="w-2.5 h-2.5 text-emerald-300" />
                    <span>
                      {activeUser?.role === 'admin'
                        ? lang === 'ar' ? 'مدير النظام' : 'Admin'
                        : activeUser?.role === 'site_engineer'
                        ? lang === 'ar' ? 'مهندس موقع' : 'Site Eng.'
                        : lang === 'ar' ? 'محاسب' : 'Accountant'}
                    </span>
                  </span>
                </div>
              </button>
            )}

            {/* Settings */}
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={lang === 'ar' ? 'إعدادات النظام وتخصيص الأقسام' : 'System Settings'}
              className="inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 p-1.5 text-white transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 12-Section Primary Navigation Strip */}
        <nav
          aria-label={lang === 'ar' ? 'الأقسام الرئيسية' : 'Main Sections'}
          className="mt-2.5 flex items-center gap-1 overflow-x-auto lg:flex-wrap lg:overflow-visible no-scrollbar pb-0.5"
        >
          {TAB_ORDER.map(({ id, icon: Icon }) => {
            const isActive = activeTab === id;
            const badge = badges[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#0b2242] shadow-sm'
                    : 'text-[#d9e2ec] hover:bg-white/12 hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#1e4e8c]' : 'text-sky-300'}`} />
                <span>{getTabLabel(id, settings)}</span>
                {typeof badge === 'number' && badge > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.2 text-[10px] font-extrabold tabular-nums ${
                      isActive ? 'bg-[#0b2242] text-white' : 'bg-white/15 text-sky-100'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
