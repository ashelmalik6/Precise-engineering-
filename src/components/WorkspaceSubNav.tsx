import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardCheck,
  Compass,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Hammer,
  HardHat,
  Layers,
  Lock,
  Palette,
  Receipt,
  Ruler,
  Search,
  ShoppingCart,
  Trees,
  Wallet,
} from 'lucide-react';
import type { SystemSettings, TabId } from '../types';

export type WorkspaceGroupId = 'projects_hub' | 'finance_hub' | 'materials_hub';

export type ReportSubTab =
  | 'executive'
  | 'cashflow'
  | 'boq'
  | 'purchases_expenses'
  | 'labor'
  | 'site_quality'
  | 'contracts_materials'
  | 'ledger_audit';

export interface SubTabItem {
  id: TabId;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
  circleClass: string;
}

export interface ReportNavItem {
  id: ReportSubTab;
  ar: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
  circleClass: string;
}

/**
 * Core sections that remain locked visible so the user can always access
 * Dashboard and System Settings / Security.
 */
export const LOCKED_VISIBLE_TABS: ReadonlySet<TabId> = new Set<TabId>(['dashboard', 'security']);

export function isTabVisible(tabId: TabId, settings: Pick<SystemSettings, 'hiddenTabs'>): boolean {
  if (LOCKED_VISIBLE_TABS.has(tabId)) return true;
  const hidden = settings.hiddenTabs;
  if (!Array.isArray(hidden) || hidden.length === 0) return true;
  return !hidden.includes(tabId);
}

export const WORKSPACE_GROUPS: Record<
  WorkspaceGroupId,
  {
    parentNavId: TabId;
    titleAr: string;
    titleEn: string;
    shortAr: string;
    shortEn: string;
    icon: React.ComponentType<{ className?: string }>;
    circleClass: string;
    tabs: SubTabItem[];
  }
> = {
  projects_hub: {
    parentNavId: 'projects',
    titleAr: 'المشروعات والهندسة والموقع',
    titleEn: 'Projects, Engineering & Site',
    shortAr: 'المشروعات والموقع',
    shortEn: 'Projects & Site',
    icon: FolderKanban,
    circleClass: 'bg-sky-100 text-[#1e4e8c]',
    tabs: [
      {
        id: 'projects',
        ar: 'المشروعات والتنفيذ',
        en: 'Projects',
        descAr: 'متابعة الميزانيات ونسب الإنجاز والعداد المباشر',
        descEn: 'Track project budgets, progress & live timers',
        icon: FolderKanban,
        circleClass: 'bg-sky-100 text-[#1e4e8c]',
      },
      {
        id: 'floorplan',
        ar: 'التخطيط الداخلي والمقاسات',
        en: 'Interior Floor Plan',
        descAr: 'تركيب المنازل والشقق والمكاتب والحوائط والشبكات وتلوينها',
        descEn: 'Assemble rooms, walls, doors, networks, dimensions & colors',
        icon: Ruler,
        circleClass: 'bg-rose-100 text-[#BA1A24]',
      },
      {
        id: 'drawings',
        ar: 'المخططات الهندسية',
        en: 'Drawings',
        descAr: 'اللوحات المعمارية والإنشائية وحالة الاعتماد',
        descEn: 'Architectural & structural drawings approval',
        icon: Layers,
        circleClass: 'bg-indigo-100 text-indigo-700',
      },
      {
        id: 'site',
        ar: 'تقارير الموقع WIR',
        en: 'Site Logs (WIR)',
        descAr: 'طلبات الفحص والاستلام WIR / RFI / NCR',
        descEn: 'Work inspection requests & site QA',
        icon: ClipboardCheck,
        circleClass: 'bg-emerald-100 text-emerald-700',
      },
      {
        id: 'geology',
        ar: 'الجيولوجيا والمناخ',
        en: 'Geology & Climate',
        descAr: 'بيانات التربة والأساسات ومؤشر صب الخرسانة',
        descEn: 'Soil profiles, foundations & pouring climate',
        icon: Compass,
        circleClass: 'bg-amber-100 text-amber-700',
      },
    ],
  },
  finance_hub: {
    parentNavId: 'payments',
    titleAr: 'المالية والمشتريات والأجور والفواتير',
    titleEn: 'Finance, Procurement, Labor & Invoices',
    shortAr: 'المالية والفواتير',
    shortEn: 'Finance & Invoices',
    icon: Receipt,
    circleClass: 'bg-emerald-100 text-emerald-700',
    tabs: [
      {
        id: 'payments',
        ar: '1. الدفعيات المستلمة',
        en: '1. Payments',
        descAr: 'سندات القبض والدفعات المقدمة والمستخلصات',
        descEn: 'Receipt vouchers & advance claims',
        icon: Receipt,
        circleClass: 'bg-emerald-100 text-emerald-700',
      },
      {
        id: 'purchases',
        ar: '2. المشتريات والتوريدات',
        en: '2. Purchases',
        descAr: 'أوامر توريد الحديد والأسمنت والخرسانة',
        descEn: 'Material supply orders & supplier payables',
        icon: ShoppingCart,
        circleClass: 'bg-sky-100 text-[#1e4e8c]',
      },
      {
        id: 'labor',
        ar: '3. العمال والأجور',
        en: '3. Labor & Wages',
        descAr: 'كشوف الحضور والورديات والساعات الإضافية',
        descEn: 'Workforce attendance, shifts & payroll',
        icon: HardHat,
        circleClass: 'bg-indigo-100 text-indigo-700',
      },
      {
        id: 'expenses',
        ar: '4. المنصرفات',
        en: '4. Expenses',
        descAr: 'المصروفات الإدارية والتشغيلية وتنبيه 6 ساعات',
        descEn: 'Admin & operating expenses log',
        icon: Wallet,
        circleClass: 'bg-amber-100 text-amber-700',
      },
      {
        id: 'invoice',
        ar: '5. الفواتير A4',
        en: '5. Invoices A4',
        descAr: 'فواتير ومستخلصات أعمال 0% ضريبة بالختم والـ QR',
        descEn: 'Zero-tax A4 invoices & certificates',
        icon: FileText,
        circleClass: 'bg-rose-100 text-[#BA1A24]',
      },
    ],
  },
  materials_hub: {
    parentNavId: 'items',
    titleAr: 'المواد وتحليل BOQ والتشطيبات والأخشاب',
    titleEn: 'Materials, BOQ Analysis, Finishes & Timber',
    shortAr: 'المواد والتشطيبات',
    shortEn: 'Materials & Specs',
    icon: FileSpreadsheet,
    circleClass: 'bg-amber-100 text-amber-800',
    tabs: [
      {
        id: 'items',
        ar: 'بنود البناء وتحليل BOQ',
        en: 'BOQ & Cost Analysis',
        descAr: 'جدول الكميات وتحليل فروقات السوق والفعلية >10%',
        descEn: 'BOQ rates & >10% market vs actual variance',
        icon: FileSpreadsheet,
        circleClass: 'bg-sky-100 text-[#1e4e8c]',
      },
      {
        id: 'specs',
        ar: 'الألوان والكهرباء',
        en: 'Colors & Electrical',
        descAr: 'مواصفات الدهانات والأقمشة والكابلات الكهربائية',
        descEn: 'Paint palettes, fabrics & electrical cable specs',
        icon: Palette,
        circleClass: 'bg-rose-100 text-rose-700',
      },
      {
        id: 'woodwork',
        ar: 'النجارة والأخشاب والأثاث',
        en: 'Timber & Furniture',
        descAr: 'أنواع وأكواد الأخشاب والوكلاء وأثاث المكاتب والمنازل',
        descEn: 'Timber codes, agents & office/home woodwork',
        icon: Hammer,
        circleClass: 'bg-amber-100 text-amber-800',
      },
      {
        id: 'search',
        ar: 'أسعار السوق والمصانع',
        en: 'Market Search',
        descAr: 'استعلام أسعار الحديد والأسمنت والخامات بالسوق',
        descEn: 'Market & factory material rate lookup',
        icon: Search,
        circleClass: 'bg-emerald-100 text-emerald-700',
      },
    ],
  },
};

export const REPORT_QUICK_LINKS: ReportNavItem[] = [
  {
    id: 'executive',
    ar: 'التقرير المالي والتنفيذي',
    en: 'Executive & P&L',
    icon: FolderKanban,
    circleClass: 'bg-sky-100 text-[#1e4e8c]',
  },
  {
    id: 'cashflow',
    ar: 'الدفعيات والفواتير (0%)',
    en: 'Cashflow & Invoices',
    icon: Receipt,
    circleClass: 'bg-emerald-100 text-emerald-700',
  },
  {
    id: 'boq',
    ar: 'تحليل البنود (BOQ >10%)',
    en: 'BOQ Variance >10%',
    icon: FileSpreadsheet,
    circleClass: 'bg-rose-100 text-rose-700',
  },
  {
    id: 'purchases_expenses',
    ar: 'المشتريات والموردين والمنصرفات',
    en: 'Procurement & Expenses',
    icon: ShoppingCart,
    circleClass: 'bg-amber-100 text-amber-700',
  },
  {
    id: 'labor',
    ar: 'العمالة والورديات والأجور',
    en: 'Labor & Payroll',
    icon: HardHat,
    circleClass: 'bg-indigo-100 text-indigo-700',
  },
  {
    id: 'site_quality',
    ar: 'الجودة WIR/NCR والمخططات',
    en: 'Site QA & Drawings',
    icon: ClipboardCheck,
    circleClass: 'bg-emerald-100 text-emerald-800',
  },
  {
    id: 'contracts_materials',
    ar: 'العقود والأخشاب والتشطيبات',
    en: 'Contracts & Materials',
    icon: Trees,
    circleClass: 'bg-amber-100 text-amber-800',
  },
  {
    id: 'ledger_audit',
    ar: 'دفتر الأستاذ والتدقيق الأمني',
    en: 'Monthly Ledger & Audit',
    icon: Lock,
    circleClass: 'bg-slate-200 text-[#0b2242]',
  },
];

export function resolveWorkspaceGroup(tabId: TabId): WorkspaceGroupId | null {
  for (const [groupId, group] of Object.entries(WORKSPACE_GROUPS) as Array<
    [WorkspaceGroupId, (typeof WORKSPACE_GROUPS)[WorkspaceGroupId]]
  >) {
    if (group.tabs.some((t) => t.id === tabId)) {
      return groupId;
    }
  }
  return null;
}

export function resolveParentNavTab(tabId: TabId): TabId {
  const groupId = resolveWorkspaceGroup(tabId);
  return groupId ? WORKSPACE_GROUPS[groupId].parentNavId : tabId;
}

export function resolveFirstVisibleTabInNav(
  navId: TabId,
  settings: Pick<SystemSettings, 'hiddenTabs'>
): TabId | null {
  const groupId = resolveWorkspaceGroup(navId);
  if (!groupId) {
    return isTabVisible(navId, settings) ? navId : null;
  }
  const visible = WORKSPACE_GROUPS[groupId].tabs.filter((t) => isTabVisible(t.id, settings));
  return visible.length > 0 ? visible[0].id : null;
}

interface WorkspaceSubNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  settings: SystemSettings;
  badges: Partial<Record<TabId, number>>;
}

export const WorkspaceSubNav: React.FC<WorkspaceSubNavProps> = ({
  activeTab,
  onSelectTab,
  settings,
  badges,
}) => {
  const groupId = resolveWorkspaceGroup(activeTab);
  const [mobileDropOpen, setMobileDropOpen] = useState(false);
  const mobileDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileDropOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!mobileDropOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (mobileDropRef.current && !mobileDropRef.current.contains(e.target as Node)) {
        setMobileDropOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDropOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [mobileDropOpen]);

  if (!groupId) return null;

  const group = WORKSPACE_GROUPS[groupId];
  const visibleTabs = group.tabs.filter((t) => isTabVisible(t.id, settings));
  if (visibleTabs.length <= 1) return null;

  const isAr = settings.lang === 'ar';
  const GroupIcon = group.icon;
  const activeItem = visibleTabs.find((t) => t.id === activeTab) || visibleTabs[0];
  const ActiveItemIcon = activeItem.icon;
  const activeCustom = settings.tabLabels?.[activeItem.id];
  const activeLabel = isAr ? activeCustom?.ar?.trim() || activeItem.ar : activeCustom?.en?.trim() || activeItem.en;

  return (
    <div
      data-testid={`workspace-subnav-${groupId}`}
      className="mb-4 no-print"
    >
      {/* Mobile Interactive Dropdown Switcher for Sub-Sections */}
      <div className="md:hidden relative" ref={mobileDropRef}>
        <button
          type="button"
          onClick={() => setMobileDropOpen((v) => !v)}
          aria-expanded={mobileDropOpen}
          data-testid={`mobile-subnav-dropdown-${groupId}`}
          className="w-full min-h-[48px] rounded-2xl bg-white/95 backdrop-blur-sm border border-slate-200 px-3 py-2 shadow-sm flex items-center justify-between gap-2 text-start cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${activeItem.circleClass}`}>
              <ActiveItemIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500 truncate">
                {isAr ? group.shortAr : group.shortEn}
              </div>
              <div className="text-xs font-black text-[var(--brand-navy)] truncate">
                {activeLabel}
              </div>
            </div>
          </div>
          <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <ChevronDown className={`w-4 h-4 transition-transform ${mobileDropOpen ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {mobileDropOpen && (
          <div
            role="menu"
            className="mt-1.5 rounded-2xl bg-white border border-slate-200 shadow-xl p-1.5 space-y-1 relative z-30"
          >
            {visibleTabs.map(({ id, ar, en, icon: Icon, circleClass }) => {
              const isActive = activeTab === id;
              const badge = badges[id];
              const custom = settings.tabLabels?.[id];
              const label = isAr ? custom?.ar?.trim() || ar : custom?.en?.trim() || en;

              return (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelectTab(id);
                    setMobileDropOpen(false);
                  }}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-[var(--brand-navy)] text-white'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-white/15 text-amber-300' : circleClass
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="truncate">{label}</span>
                  </span>
                  {typeof badge === 'number' && badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums shrink-0 ${
                        isActive ? 'bg-[var(--accent-primary)] text-white' : 'bg-amber-100 text-[var(--brand-navy)]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Sub-Navigation Bar with Circular Icons */}
      <div className="hidden md:flex rounded-2xl bg-white/95 backdrop-blur-sm border border-slate-200 px-3 py-2 shadow-xs flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 px-1">
          <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${group.circleClass}`}>
            <GroupIcon className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-extrabold text-[var(--brand-navy)] whitespace-nowrap">
            {isAr ? group.titleAr : group.titleEn}
          </span>
        </div>

        <div
          role="tablist"
          aria-label={isAr ? group.titleAr : group.titleEn}
          className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-slate-100 rounded-xl"
        >
          {visibleTabs.map(({ id, ar, en, icon: Icon, circleClass }) => {
            const isActive = activeTab === id;
            const badge = badges[id];
            const custom = settings.tabLabels?.[id];
            const label = isAr ? custom?.ar?.trim() || ar : custom?.en?.trim() || en;

            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(id)}
                data-testid={`subnav-tab-${id}`}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[var(--brand-navy)] text-white shadow-xs'
                    : 'text-slate-700 hover:text-[var(--brand-navy)] hover:bg-white/80'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-white/15 text-[var(--nav-icon-accent)]' : circleClass
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span>{label}</span>
                {typeof badge === 'number' && badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                      isActive ? 'bg-[var(--accent-primary)] text-white' : 'bg-amber-100 text-[var(--brand-navy)]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const ReportsNavIcon = FileBarChart2;
