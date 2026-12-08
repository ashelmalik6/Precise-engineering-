import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BellRing,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Droplets,
  FileBarChart2,
  FileSpreadsheet,
  FolderKanban,
  HardHat,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShoppingCart,
  Thermometer,
  TrendingUp,
  Wallet,
  Wind,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GEOLOGY_ZONES } from '../data/defaults';
import type { AppState, ClimateTelemetry, TabId } from '../types';
import {
  analyzeBoqCostVariance,
  analyzeItemPriceVariance,
  buildFinancialHealthData,
  buildSiteQualityMetrics,
  calculateProjectFinancials,
  evaluateConcreteClimateRisk,
  evaluateContractorAlerts,
  evaluateProjectPerformance,
  formatCountdown,
  formatEGP,
  formatLiveDuration,
  getEgyptDateISO,
  matchPurchaseActualPrice,
  purchaseTotal,
} from '../utils/calculations';
import { AccountingCycleBar } from './AccountingCycleBar';
import { buildAccountGreeting } from '../utils/userGreeting';

interface DashboardViewProps {
  state: AppState;
  nowMs: number;
  onNavigate: (tab: TabId) => void;
  onTriggerReminder: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  nowMs,
  onNavigate,
  onTriggerReminder,
}) => {
  const { settings, projects, drawings, siteLogs, expenses, payments, purchases, attendance, workers, shifts } =
    state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const totalBudget = projects.reduce((s, p) => s + (Number(p.budget) || 0), 0);
  const totals = calculateProjectFinancials(
    '',
    totalBudget,
    purchases,
    attendance,
    workers,
    shifts,
    expenses,
    payments
  );

  const financialHealth = buildFinancialHealthData(
    projects,
    purchases,
    attendance,
    workers,
    shifts,
    expenses,
    payments,
    lang
  );

  const unpaidPurchases = purchases.filter((p) => !p.paid);
  const unpaidTotal = unpaidPurchases.reduce((s, p) => s + purchaseTotal(p), 0);
  const pendingDrawings = drawings.filter((d) => d.status !== 'approved').length;
  const openSiteLogs = siteLogs.filter((l) => l.status === 'open' || l.status === 'rejected').length;
  const activeProjects = projects.filter((p) => p.status === 'active');
  const priceVarianceAlerts = useMemo(
    () =>
      state.items.filter((it) => {
        const hasMarketAlert =
          typeof it.marketPrice === 'number' &&
          it.marketPrice > 0 &&
          analyzeItemPriceVariance(it.price, it.marketPrice, 10).severity === 'critical';
        const effectiveMarket =
          typeof it.marketPrice === 'number' && it.marketPrice > 0 ? it.marketPrice : it.price;
        const matched = matchPurchaseActualPrice(it, purchases);
        const effectiveActual =
          typeof it.actualPrice === 'number' && it.actualPrice > 0
            ? it.actualPrice
            : matched !== null
              ? matched
              : it.price;
        const qty = typeof it.estimatedQty === 'number' && it.estimatedQty > 0 ? it.estimatedQty : 1;
        const hasBoqAlert = analyzeBoqCostVariance(effectiveMarket, effectiveActual, qty, 10).exceedsThreshold;
        return hasMarketAlert || hasBoqAlert;
      }),
    [state.items, purchases]
  );

  const contractorAlerts = useMemo(
    () => evaluateContractorAlerts(state.contractors, getEgyptDateISO()),
    [state.contractors]
  );

  const siteQuality = useMemo(
    () => buildSiteQualityMetrics(siteLogs, drawings, state.contractors, getEgyptDateISO()),
    [siteLogs, drawings, state.contractors]
  );

  const avgPortfolioProgress = useMemo(() => {
    if (projects.length === 0) return 0;
    const sum = projects.reduce((acc, p) => acc + Math.max(0, Math.min(100, Number(p.progress) || 0)), 0);
    return Math.round(sum / projects.length);
  }, [projects]);

  const boqStabilityPct = useMemo(() => {
    if (state.items.length === 0) return 100;
    const alignedCount = state.items.length - priceVarianceAlerts.length;
    return Math.max(0, Math.round((alignedCount / state.items.length) * 100));
  }, [state.items.length, priceVarianceAlerts.length]);

  const collectionPct =
    totals.totalSpent > 0
      ? Math.min(100, Math.round((totals.paymentsReceived / totals.totalSpent) * 100))
      : totals.paymentsReceived > 0
        ? 100
        : 0;

  const purchasePct = totals.totalSpent > 0 ? Math.round((totals.purchases / totals.totalSpent) * 100) : 0;
  const laborPct = totals.totalSpent > 0 ? Math.round((totals.labor / totals.totalSpent) * 100) : 0;
  const expensePct = totals.totalSpent > 0 ? Math.max(0, 100 - purchasePct - laborPct) : 0;

  const activeUser = useMemo(() => {
    const users = state.security?.users || [];
    return users.find((u) => u.id === state.security?.activeUserId) || users[0] || null;
  }, [state.security]);

  const greetingText = buildAccountGreeting(activeUser, settings, lang);

  const [geoZoneId, setGeoZoneId] = useState<string>(GEOLOGY_ZONES[0].id);
  const [geoClimate, setGeoClimate] = useState<ClimateTelemetry | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const selectedGeoZone = useMemo(
    () => GEOLOGY_ZONES.find((z) => z.id === geoZoneId) || GEOLOGY_ZONES[0],
    [geoZoneId]
  );

  const loadGeoClimate = useCallback(async () => {
    setGeoLoading(true);
    try {
      const params = new URLSearchParams({
        lat: String(selectedGeoZone.lat),
        lon: String(selectedGeoZone.lon),
        locationName: isAr ? selectedGeoZone.nameAr : selectedGeoZone.nameEn,
      });
      const res = await fetch(`/api/climate?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as ClimateTelemetry;
      setGeoClimate(data);
    } catch {
      // Ignore silent background telemetry failures on dashboard widget
    } finally {
      setGeoLoading(false);
    }
  }, [selectedGeoZone, isAr]);

  useEffect(() => {
    loadGeoClimate();
  }, [loadGeoClimate]);

  const geoRisk = useMemo(() => {
    if (!geoClimate) return null;
    return evaluateConcreteClimateRisk({
      tempC: geoClimate.current.temperatureC,
      humidityPct: geoClimate.current.humidityPct,
      windKmh: geoClimate.current.windKmh,
      rainMm: geoClimate.current.precipitationMm,
    });
  }, [geoClimate]);

  // Recent Activity Feed combining latest items across modules
  const activities = [
    ...payments.map((p) => ({
      id: p.id,
      at: p.createdAt,
      badge: isAr ? 'سند قبض' : 'Payment',
      color: 'bg-emerald-100 text-emerald-800',
      title: `${p.voucherNo} — ${p.payer}`,
      meta: formatEGP(p.amount, lang),
      tab: 'payments' as TabId,
    })),
    ...expenses.map((e) => ({
      id: e.id,
      at: e.createdAt,
      badge: e.type === 'admin' ? (isAr ? 'مصروف إداري' : 'Admin Exp') : isAr ? 'مصروف تشغيلي' : 'Op Exp',
      color: 'bg-amber-100 text-amber-800',
      title: e.title,
      meta: formatEGP(e.amount, lang),
      tab: 'expenses' as TabId,
    })),
    ...purchases.map((p) => ({
      id: p.id,
      at: p.createdAt,
      badge: isAr ? 'مشتريات' : 'Purchase',
      color: 'bg-sky-100 text-sky-800',
      title: `${p.itemName} (${p.qty} ${p.unit})`,
      meta: formatEGP(purchaseTotal(p), lang),
      tab: 'purchases' as TabId,
    })),
    ...siteLogs.map((l) => ({
      id: l.id,
      at: l.createdAt,
      badge: l.type.toUpperCase(),
      color: 'bg-indigo-100 text-indigo-800',
      title: `${l.refNo} — ${l.title}`,
      meta: l.date,
      tab: 'site' as TabId,
    })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);

  return (
    <div className="space-y-5">
      {/* Executive Welcome Hero */}
      <section className="blueprint-bg rounded-2xl p-5 sm:p-6 text-white shadow-md border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p dir="ltr" className="text-xs font-bold uppercase tracking-wider text-[var(--nav-icon-accent)] inline-block">
              {settings.brandName} — {settings.brandSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 mt-1">
              <h2
                className="text-2xl sm:text-3xl font-black tracking-tight text-white"
                data-testid="dashboard-greeting"
              >
                {greetingText}
              </h2>
              {activeUser && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-[11px] font-bold text-slate-100">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: activeUser.avatarColor || 'var(--brand-gold)' }}
                  />
                  <span>{activeUser.displayName}</span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[var(--brand-silver)] mt-1">
              {isAr
                ? `متابعة حية لـ ${activeProjects.length} مشروع نشط • إجمالي أيام العمل بالمواقع ${totals.manDays} يوم عمل (Man-Days)`
                : `Live oversight of ${activeProjects.length} active projects • ${totals.manDays} total site Man-Days logged`}
            </p>
          </div>

          {/* Streamlined Primary Quick Actions (3 clean CTAs) */}
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-full bg-white text-[var(--brand-navy)] hover:bg-slate-100 px-3.5 py-2 text-xs sm:text-sm font-extrabold shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-full bg-[var(--brand-blue)]/10 text-[var(--brand-blue)] flex items-center justify-center shrink-0">
                <Plus className="w-3.5 h-3.5" />
              </span>
              <span>{isAr ? 'مشروع جديد' : 'New Project'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 text-xs sm:text-sm font-extrabold shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 text-white flex items-center justify-center shrink-0">
                <Receipt className="w-3.5 h-3.5" />
              </span>
              <span>{isAr ? 'تسجيل دفعة / مقدم' : 'Log Payment'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              data-testid="dashboard-reports-btn"
              className="xs:col-span-2 sm:col-span-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white px-3.5 py-2 text-xs sm:text-sm font-extrabold shadow-sm transition cursor-pointer whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 text-amber-100 flex items-center justify-center shrink-0">
                <FileBarChart2 className="w-3.5 h-3.5" />
              </span>
              <span>{isAr ? 'التقارير الشاملة' : 'Reports'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3 Operational Alert Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={onTriggerReminder}
          className="text-start rounded-2xl bg-white border border-amber-200 p-4 shadow-sm hover:border-amber-400 transition flex items-start justify-between gap-3 cursor-pointer"
        >
          <div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-700">
              <span>{isAr ? 'تنبيه المنصرفات (كل 6 ساعات)' : '6-Hour Expense Reminder'}</span>
            </div>
            <div className="text-xl font-black text-[#0b2242] mt-1 tabular-nums">
              {settings.reminderEnabled
                ? formatCountdown(settings.reminderNextAt, nowMs)
                : isAr
                  ? 'متوقف مؤقتاً'
                  : 'Paused'}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr ? 'اضغط لتسجيل المنصرفات اليومية الآن' : 'Click to log daily expenses now'}
            </p>
          </div>
          <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('purchases')}
          className="text-start rounded-2xl bg-white border border-rose-200 p-4 shadow-sm hover:border-rose-400 transition flex items-start justify-between gap-3 cursor-pointer"
        >
          <div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-700">
              <span>{isAr ? 'مشتريات آجلة غير مسددة' : 'Unpaid Purchases'}</span>
            </div>
            <div className="text-xl font-black text-[#0b2242] mt-1 tabular-nums">
              {formatEGP(unpaidTotal, lang)}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? `${unpaidPurchases.length} عملية توريد بانتظار السداد`
                : `${unpaidPurchases.length} supplier orders pending payment`}
            </p>
          </div>
          <span className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('site')}
          className="text-start rounded-2xl bg-white border border-sky-200 p-4 shadow-sm hover:border-sky-400 transition flex items-start justify-between gap-3 cursor-pointer"
        >
          <div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1e4e8c]">
              <span>{isAr ? 'مخططات وطلبات استلام WIR' : 'Pending Drawings & WIR'}</span>
            </div>
            <div className="text-xl font-black text-[#0b2242] mt-1 tabular-nums">
              {pendingDrawings + openSiteLogs}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? `${pendingDrawings} مخطط للمراجعة • ${openSiteLogs} طلب WIR/RFI مفتوح`
                : `${pendingDrawings} drawings in review • ${openSiteLogs} open WIR/RFI`}
            </p>
          </div>
          <span className="w-10 h-10 rounded-full bg-sky-100 text-[#1e4e8c] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </span>
        </button>
      </section>

      {priceVarianceAlerts.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('items')}
          data-testid="dashboard-price-variance-alert"
          className="w-full text-start rounded-xl bg-rose-50 border border-rose-200 hover:border-rose-400 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3 cursor-pointer transition"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-black text-rose-900">
                {isAr
                  ? `تنبيه تفاوت أسعار السوق: ${priceVarianceAlerts.length} بند بفارق ≥ 10% عن التحديثات الحالية`
                  : `Market Price Variance Alert: ${priceVarianceAlerts.length} BOQ items differ by ≥ 10%`}
              </div>
              <div className="text-[11px] text-rose-700 font-semibold">
                {isAr
                  ? 'اضغط لمراجعة الفروقات وتحديث السعر التنافسي في قاعدة البنود'
                  : 'Click to review variances and apply competitive price updates'}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-rose-700 text-white px-3 py-1.5 text-xs font-extrabold">
            <span>{isAr ? 'مراجعة وتحديث الأسعار' : 'Review & Update'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {state.settings.contractAlertsEnabled !== false && contractorAlerts.urgentCount > 0 && (
        <button
          type="button"
          onClick={() => onNavigate('contractors')}
          data-testid="dashboard-contract-alert"
          className="w-full text-start rounded-xl bg-amber-50 border border-amber-300 hover:border-amber-500 px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3 cursor-pointer transition"
        >
          <div className="flex items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-amber-800 shrink-0" />
            <div>
              <div className="text-xs sm:text-sm font-black text-amber-950">
                {isAr
                  ? `تنبيه عقود المقاولين والتوريدات: ${contractorAlerts.urgentCount} عقد/توريد يحتاج متابعة (${contractorAlerts.expiredCount} منتهي • ${contractorAlerts.criticalCount} حرج)`
                  : `Contractor & Supply Expiry Alert: ${contractorAlerts.urgentCount} deadline(s) need attention (${contractorAlerts.expiredCount} expired • ${contractorAlerts.criticalCount} critical)`}
              </div>
              <div className="text-[11px] text-amber-800 font-semibold">
                {isAr
                  ? 'اضغط للانتقال إلى دليل المقاولين للتجديد السريع وضمان استمرارية العمل دون انقطاع'
                  : 'Click to open Directory for quick renewal and uninterrupted site continuity'}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] text-white px-3 py-1.5 text-xs font-extrabold">
            <span>{isAr ? 'مراجعة وتجديد العقود' : 'Review & Renew'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* 6 Executive Contracting KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-6 gap-3" data-testid="dashboard-kpis-section">
        {[
          {
            label: isAr ? 'إجمالي الميزانيات' : 'Total Budgets',
            value: formatEGP(totalBudget, lang),
            sub: isAr ? `${activeProjects.length} مشروع نشط` : `${activeProjects.length} active`,
            icon: FolderKanban,
            accent: 'text-[#0b2242] bg-slate-100',
            tab: 'projects' as TabId,
          },
          {
            label: isAr ? 'الدفعيات المستلمة' : 'Payments Received',
            value: formatEGP(totals.paymentsReceived, lang),
            sub: isAr ? `تحصيل ${collectionPct}%` : `${collectionPct}% coverage`,
            icon: Receipt,
            accent: 'text-emerald-700 bg-emerald-50',
            tab: 'payments' as TabId,
          },
          {
            label: isAr ? 'إجمالي المنصرف الفعلي' : 'Total Actual Spend',
            value: formatEGP(totals.totalSpent, lang),
            sub: isAr ? `${totals.budgetUsedPct}% من الميزانية` : `${totals.budgetUsedPct}% of budget`,
            icon: Wallet,
            accent: 'text-rose-700 bg-rose-50',
            tab: 'expenses' as TabId,
          },
          {
            label: isAr ? 'صافي التدفق المالي' : 'Net Cashflow',
            value: formatEGP(totals.netBalance, lang),
            sub: totals.netBalance >= 0 ? (isAr ? 'رصيد موجب' : 'Positive net') : (isAr ? 'عجز نقدي' : 'Cash deficit'),
            icon: TrendingUp,
            accent: totals.netBalance >= 0 ? 'text-emerald-700 bg-emerald-50' : 'text-rose-700 bg-rose-50',
            tab: 'reports' as TabId,
          },
          {
            label: isAr ? 'أجور العمالة' : 'Labor Wages',
            value: formatEGP(totals.labor, lang),
            sub: isAr ? `${totals.manDays} يوم عمل` : `${totals.manDays} man-days`,
            icon: HardHat,
            accent: 'text-[#1e4e8c] bg-sky-50',
            tab: 'labor' as TabId,
          },
          {
            label: isAr ? 'متوسط الإنجاز والجودة' : 'Progress & QA',
            value: `${avgPortfolioProgress}%`,
            sub: isAr ? `اعتماد WIR ${siteQuality.wirApprovalPct}%` : `WIR ${siteQuality.wirApprovalPct}%`,
            icon: CheckCircle2,
            accent: 'text-indigo-700 bg-indigo-50',
            tab: 'site' as TabId,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.tab)}
              className="text-start rounded-2xl bg-white border border-slate-200/90 hover:border-[#2b6bb0] p-3.5 shadow-sm flex flex-col justify-between transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-[11px] font-bold text-slate-500 leading-tight">{kpi.label}</span>
                <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${kpi.accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="text-base sm:text-lg font-black text-[#0b2242] mt-2 tabular-nums">
                {kpi.value}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
                {kpi.sub}
              </div>
            </button>
          );
        })}
      </section>

      {/* Interactive Administrative & Contracting Forms Matrix */}
      <section
        data-testid="dashboard-admin-forms"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-full bg-amber-100 text-[var(--accent-primary)] flex items-center justify-center shrink-0 mt-0.5">
              <ClipboardCheck className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
                {isAr
                  ? 'النماذج الإدارية والهندسية التفاعلية للمقاولات'
                  : 'Interactive Contracting & Site Administration Templates'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'نماذج عمل مباشرة لإدارة المواقع، طلبات الاستلام، المستخلصات الصفرية، المشتريات، كشوف العمالة، وتحليل البنود'
                  : 'Direct operational templates for site inspection forms, vouchers, zero-tax certificates, procurement, payroll, and BOQ sheets'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer transition whitespace-nowrap"
          >
            <span className="w-6 h-6 rounded-full bg-white/15 text-amber-300 flex items-center justify-center shrink-0">
              <FileBarChart2 className="w-3.5 h-3.5" />
            </span>
            <span>{isAr ? 'فتح حزمة التقارير الكاملة (8 أقسام)' : 'Open All 8 Report Suites'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            {
              code: 'FRM-SITE-01',
              title: isAr ? 'نموذج طلب فحص واستلام أعمال (WIR / RFI / NCR)' : 'Work Inspection & RFI / NCR Form',
              desc: isAr
                ? `تسجيل استلامات مراحل المقاولات واعتماد المخططات (${siteLogs.length} سجل · ${drawings.length} مخطط)`
                : `Log contracting phase inspections & drawings (${siteLogs.length} logs · ${drawings.length} dwgs)`,
              metric: isAr ? `نسبة اعتماد WIR: ${siteQuality.wirApprovalPct}%` : `WIR Pass: ${siteQuality.wirApprovalPct}%`,
              actionLabel: isAr ? 'فتح نموذج الاستلام' : 'Open Form',
              icon: ClipboardCheck,
              circleClass: 'bg-sky-100 text-[#1e4e8c]',
              tab: 'site' as TabId,
            },
            {
              code: 'FRM-FIN-02',
              title: isAr ? 'نموذج سند قبض ومطالبة مستخلص عميل' : 'Client Payment Voucher & Claim Sheet',
              desc: isAr
                ? `إصدار سندات قبض رقمية موثقة بالدفعات المقدمة والمستخلصات (${payments.length} سند)`
                : `Issue verified digital receipt vouchers for advance & progress claims (${payments.length})`,
              metric: formatEGP(totals.paymentsReceived, lang),
              actionLabel: isAr ? 'إصدار سند قبض' : 'Issue Voucher',
              icon: Receipt,
              circleClass: 'bg-emerald-100 text-emerald-700',
              tab: 'payments' as TabId,
            },
            {
              code: 'FRM-INV-03',
              title: isAr ? 'نموذج فاتورة ومستخلص أعمال (0% ضريبة)' : 'Zero-Tax Contractor Invoice & Certificate',
              desc: isAr
                ? `إعداد مستخلصات وبيانات أسعار رسمية بختم وتوقيع الشركة (${state.savedInvoices.length} مستند)`
                : `Prepare stamped contractor certificates & quotations (${state.savedInvoices.length} docs)`,
              metric: isAr ? 'إجمالي خالي من الضرائب 0%' : 'Strict 0% Tax',
              actionLabel: isAr ? 'فتح نموذج المستخلص' : 'Open Certificate',
              icon: FileBarChart2,
              circleClass: 'bg-rose-100 text-[#BA1A24]',
              tab: 'invoice' as TabId,
            },
            {
              code: 'FRM-PRC-04',
              title: isAr ? 'نموذج أمر توريد خامات ومتابعة الموردين' : 'Material Purchase Order & Supplier Ledger',
              desc: isAr
                ? `متابعة توريدات الحديد والأسمنت والخرسانة والفواتير الآجلة (${purchases.length} أمر)`
                : `Track steel, cement, concrete deliveries & supplier payables (${purchases.length})`,
              metric: unpaidTotal > 0 ? (isAr ? `آجل: ${formatEGP(unpaidTotal, lang)}` : `Due: ${formatEGP(unpaidTotal, lang)}`) : (isAr ? 'مسدد بالكامل' : 'All Paid'),
              actionLabel: isAr ? 'فتح سجل التوريدات' : 'Open Orders',
              icon: ShoppingCart,
              circleClass: 'bg-amber-100 text-amber-700',
              tab: 'purchases' as TabId,
            },
            {
              code: 'FRM-HR-05',
              title: isAr ? 'نموذج كشف حضور الورديات وأجور الموقع' : 'Site Shift Attendance & Payroll Sheet',
              desc: isAr
                ? `تسجيل يوميات الصنايعية والورديات والساعات الإضافية (${workers.length} عامل)`
                : `Record daily workforce attendance, shifts & 1.5x overtime (${workers.length} crew)`,
              metric: isAr ? `${totals.manDays} يوم عمل · ${formatEGP(totals.labor, lang)}` : `${totals.manDays} man-days`,
              actionLabel: isAr ? 'فتح كشف العمالة' : 'Open Payroll',
              icon: HardHat,
              circleClass: 'bg-indigo-100 text-indigo-700',
              tab: 'labor' as TabId,
            },
            {
              code: 'FRM-BOQ-06',
              title: isAr ? 'نموذج تحليل تكاليف البنود وفروقات >10%' : 'BOQ Cost & >10% Variance Audit Sheet',
              desc: isAr
                ? `مقارنة أسعار السوق بالسعر الفعلي لكل بند ورصد التجاوزات (${state.items.length} بند)`
                : `Compare recorded market rates vs actual unit prices (${state.items.length} items)`,
              metric:
                priceVarianceAlerts.length > 0
                  ? isAr
                    ? `${priceVarianceAlerts.length} بند متجاوز >10%`
                    : `${priceVarianceAlerts.length} >10% alerts`
                  : isAr
                    ? `استقرار الأسعار ${boqStabilityPct}%`
                    : `Stability ${boqStabilityPct}%`,
              actionLabel: isAr ? 'مراجعة جدول البنود' : 'Audit BOQ',
              icon: FileSpreadsheet,
              circleClass: 'bg-sky-100 text-[#0b2242]',
              tab: 'items' as TabId,
            },
          ].map((tpl) => {
            const Icon = tpl.icon;
            return (
              <button
                key={tpl.code}
                type="button"
                onClick={() => onNavigate(tpl.tab)}
                data-testid={`admin-template-${tpl.code}`}
                className="text-start rounded-2xl border border-slate-200 bg-slate-50/75 hover:bg-white hover:border-[#2b6bb0] p-3.5 transition flex flex-col justify-between gap-2.5 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                    <span className="font-mono tabular-nums text-[#1e4e8c]">{tpl.code}</span>
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${tpl.circleClass}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="font-black text-sm text-[#0b2242] leading-snug">{tpl.title}</div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{tpl.desc}</p>
                </div>
                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2 w-full">
                  <span className="text-[11px] font-black text-[#0b2242] tabular-nums truncate">
                    {tpl.metric}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1e4e8c] shrink-0 whitespace-nowrap">
                    <span>{tpl.actionLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive 5-Step Project Accounting Cycle Bar */}
      <AccountingCycleBar state={state} variant="dashboard" onNavigate={onNavigate} />

      {/* Financial Health (Recharts Income vs Expenses Bar Chart) */}
      <section
        data-testid="financial-health-section"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-full bg-sky-100 text-[#1e4e8c] flex items-center justify-center shrink-0 mt-0.5">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
                {isAr ? 'الصحة المالية للمشروعات (Financial Health)' : 'Financial Health'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'مقارنة إجمالي دخل المشروعات (الدفعيات المستلمة) مقابل إجمالي المصروفات (المشتريات والعمالة والمنصرفات)'
                  : 'Bar chart comparing total project income (payments received) versus total expenses (purchases, labor & ops)'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5">
              <div className="text-[10px] font-bold text-emerald-700">
                {isAr ? 'إجمالي الدخل' : 'Total Income'}
              </div>
              <div className="font-black text-emerald-800 tabular-nums mt-0.5">
                {formatEGP(financialHealth.totalIncome, lang)}
              </div>
            </div>
            <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-1.5">
              <div className="text-[10px] font-bold text-[#1e4e8c]">
                {isAr ? 'إجمالي المصروفات' : 'Total Expenses'}
              </div>
              <div className="font-black text-[#0b2242] tabular-nums mt-0.5">
                {formatEGP(financialHealth.totalExpenses, lang)}
              </div>
            </div>
            <div
              className={`rounded-lg border px-3 py-1.5 ${
                financialHealth.netCashflow >= 0
                  ? 'border-emerald-200 bg-white text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <div className="text-[10px] font-bold text-slate-500">
                {isAr ? 'صافي الصحة المالية' : 'Net Health'}
              </div>
              <div className="font-black tabular-nums mt-0.5">
                {formatEGP(financialHealth.netCashflow, lang)}
              </div>
            </div>
          </div>
        </div>

        {financialHealth.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            {isAr
              ? 'أضف مشروعات أو دفعيات أو منصرفات لعرض الرسم البياني للصحة المالية.'
              : 'Add projects, payments, or expenses to render the Financial Health bar chart.'}
          </div>
        ) : (
          <div dir="ltr" className="w-full h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
              <BarChart
                data={financialHealth.items}
                margin={{ top: 12, right: 16, left: 8, bottom: 8 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  interval={0}
                  tick={{ fill: '#334155', fontSize: 10, fontWeight: 700 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(value: number) =>
                    value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)
                  }
                  tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(value, name) => [
                    formatEGP(Number(value ?? 0) || 0, lang),
                    String(name ?? ''),
                  ]}
                  labelFormatter={(_label, payload) => {
                    const first = Array.isArray(payload) ? payload[0] : undefined;
                    return (first?.payload as { name?: string } | undefined)?.name || '';
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: '#ffffff',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700, paddingTop: '8px' }} />
                <Bar
                  dataKey="income"
                  name={isAr ? 'إجمالي الدخل (الدفعيات)' : 'Total Income'}
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={46}
                />
                <Bar
                  dataKey="expenses"
                  name={isAr ? 'إجمالي المصروفات' : 'Total Expenses'}
                  fill="#1e4e8c"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={46}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Interactive Soil, Geology & Climate Guidance Board (Hidden from top menu, accessible interactively on Dashboard) */}
      <section
        data-testid="dashboard-geology-widget"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-full bg-sky-100 text-[#1e4e8c] flex items-center justify-center shrink-0 mt-0.5">
              <Compass className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
                {isAr
                  ? 'لوحة الجيولوجيا والتربة الإرشادية التفاعلية'
                  : 'Interactive Geology, Soil & Site Guidance Board'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'استعرض خصائص التربة، قدرة التحمل، المياه الجوفية، نوع الأساسات والأسمنت، ومؤشر أمان الصب لحظياً دون ازدحام القائمة'
                  : 'Explore soil formation, bearing capacity, water table, cement/foundation specs & live concreting safety'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={isAr ? 'تحديد النطاق الجيولوجي' : 'Select geology zone'}
              data-testid="dashboard-geology-zone-select"
              value={geoZoneId}
              onChange={(e) => setGeoZoneId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-extrabold text-[#0b2242] min-h-[40px]"
            >
              {GEOLOGY_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {isAr ? z.nameAr : z.nameEn}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={loadGeoClimate}
              disabled={geoLoading}
              data-testid="dashboard-geology-refresh"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0b2242] px-3 py-2 text-xs font-extrabold cursor-pointer min-h-[40px]"
            >
              {geoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>{isAr ? 'تحديث الطقس' : 'Refresh Weather'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('geology')}
              data-testid="open-full-geology-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-2 text-xs font-extrabold shadow-sm cursor-pointer min-h-[40px]"
            >
              <Bot className="w-4 h-4 text-amber-300" />
              <span>{isAr ? 'فتح اللوحة الكاملة والمساعد الآلي' : 'Full Board & AI Assistant'}</span>
            </button>
          </div>
        </div>

        {/* Zone Quick Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {GEOLOGY_ZONES.map((zone) => {
            const active = zone.id === selectedGeoZone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setGeoZoneId(zone.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold border shrink-0 cursor-pointer transition ${
                  active
                    ? 'bg-[#1e4e8c] text-white border-[#1e4e8c]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#2b6bb0]'
                }`}
              >
                {isAr ? zone.nameAr : zone.nameEn}
              </button>
            );
          })}
        </div>

        {/* Geotechnical Guidance Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{isAr ? 'نوع التربة والتكوين' : 'Soil Formation'}</span>
              <MapPin className="w-3.5 h-3.5 text-[#1e4e8c]" />
            </div>
            <div className="font-extrabold text-[#0b2242] leading-snug" data-testid="dashboard-geo-soil">
              {isAr ? selectedGeoZone.soilTypeAr : selectedGeoZone.soilTypeEn}
            </div>
            <div className="text-[11px] font-black text-[#1e4e8c] tabular-nums" dir="ltr">
              {isAr ? 'جهد التربة:' : 'Bearing:'} {selectedGeoZone.bearingCapacityKpa}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{isAr ? 'المياه الجوفية والأملاح' : 'Water Table & Sulfates'}</span>
              <Droplets className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="font-extrabold text-[#0b2242]">
              {isAr ? selectedGeoZone.groundwaterDepthAr : selectedGeoZone.groundwaterDepthEn}
            </div>
            <div className="text-[11px] font-bold text-slate-600" dir="ltr">
              {selectedGeoZone.sulfateClass}
            </div>
          </div>

          <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#1e4e8c]">
              <span>{isAr ? 'إرشاد الأساسات والأسمنت' : 'Foundation & Cement Guide'}</span>
              <Layers className="w-3.5 h-3.5 text-[#1e4e8c]" />
            </div>
            <div className="font-extrabold text-[#0b2242] leading-snug">
              {isAr ? selectedGeoZone.foundationSystemAr : selectedGeoZone.foundationSystemEn}
            </div>
            <div className="text-[11px] text-slate-700 leading-snug">
              {isAr ? selectedGeoZone.recommendedCementAr : selectedGeoZone.recommendedCementEn}
            </div>
          </div>

          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-amber-800">
              <span>{isAr ? 'توصية الحفر والسند والعزل' : 'Shoring & Excavation Advice'}</span>
              <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
            </div>
            <div className="text-[11px] font-semibold text-amber-950 leading-relaxed">
              {isAr ? selectedGeoZone.shoringNoteAr : selectedGeoZone.shoringNoteEn}
            </div>
          </div>
        </div>

        {/* Live Site Climate & Concrete Pouring Strip */}
        {geoClimate && geoRisk && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
              geoRisk.level === 'critical'
                ? 'bg-rose-50 border-rose-200'
                : geoRisk.level === 'caution'
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2 font-black text-[#0b2242]">
              {geoRisk.level === 'safe' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              )}
              <span>{isAr ? geoRisk.concreteStatusAr : geoRisk.concreteStatusEn}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-bold text-slate-700 tabular-nums" dir="ltr">
              <span className="inline-flex items-center gap-1">
                <Thermometer className="w-3.5 h-3.5 text-amber-600" />
                {geoClimate.current.temperatureC}°C
              </span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-sky-600" />
                {geoClimate.current.humidityPct}%
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-[#1e4e8c]" />
                {geoClimate.current.windKmh} km/h
              </span>
              <span>
                Soil: {geoClimate.current.soilTemp0cm !== null ? `${geoClimate.current.soilTemp0cm}°C` : '—'}
              </span>
              <span>Evap: {geoRisk.evaporationRateKgM2Hr} kg/m²/h</span>
            </div>
          </div>
        )}
      </section>

      {/* Active Projects Live Counters + Cost Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Active Projects with Live 1s Timers */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-black text-[#0b2242]">
                {isAr ? 'المشروعات الجارية والعداد المباشر بالثانية' : 'Active Projects & Live 1s Execution Timers'}
              </h3>
              <p className="text-xs text-slate-500">
                {isAr
                  ? 'حساب فوري لمدة التنفيذ من أول يوم عمل حتى الانتهاء مع تقييم الأداء الهندسي'
                  : 'Real-time duration from day one until completion with engineering KPI score'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1e4e8c] hover:underline cursor-pointer"
            >
              <span>{isAr ? 'كل المشروعات' : 'All Projects'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              {isAr ? 'لا توجد مشروعات مسجلة بعد.' : 'No projects recorded yet.'}
            </div>
          ) : (
            <div className="space-y-3.5">
              {projects.slice(0, 4).map((project) => {
                const fin = calculateProjectFinancials(
                  project.id,
                  project.budget,
                  purchases,
                  attendance,
                  workers,
                  shifts,
                  expenses,
                  payments
                );
                const perf = evaluateProjectPerformance(project, fin.totalSpent);
                const live = formatLiveDuration(project.startTimestamp, project.endTimestamp, nowMs, lang);

                return (
                  <div
                    key={project.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 hover:border-[#2b6bb0]/50 transition"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h4 className="font-extrabold text-sm text-[#0b2242]">{project.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {project.client} • {project.location}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold ${perf.colorClass}`}
                      >
                        {perf.score}/100 — {isAr ? perf.gradeAr : perf.gradeEn}
                      </span>
                    </div>

                    {/* Live 1-second timer banner */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0b2242] text-white px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        {project.status === 'completed'
                          ? isAr
                            ? 'المدة الإجمالية (مكتمل)'
                            : 'Final Duration (Completed)'
                          : isAr
                            ? 'العداد المباشر للتنفيذ'
                            : 'Live Execution Timer'}
                      </span>
                      <span className="font-black tracking-wide tabular-nums text-amber-200" data-testid={`live-timer-${project.id}`}>
                        {live.label}
                      </span>
                    </div>

                    {/* Progress & Budget Bar */}
                    <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <div className="flex justify-between font-bold text-slate-600 mb-1">
                          <span>{isAr ? 'نسبة الإنجاز' : 'Progress'}</span>
                          <span className="tabular-nums">{project.progress}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2b6bb0]"
                            style={{ width: `${project.progress}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between font-bold text-slate-600 mb-1">
                          <span>{isAr ? 'استهلاك الميزانية' : 'Budget Used'}</span>
                          <span className="tabular-nums">{fin.budgetUsedPct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              fin.budgetUsedPct > 95 ? 'bg-rose-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, fin.budgetUsedPct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Financial Breakdown + Recent Activity */}
        <div className="lg:col-span-5 space-y-5">
          {/* Cost Breakdown & Collection */}
          <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <h3 className="text-base font-black text-[#0b2242] mb-3">
              {isAr ? 'توزيع التكاليف ونسبة التحصيل' : 'Cost Distribution & Collection'}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>{isAr ? 'المشتريات والتوريدات' : 'Purchases & Materials'}</span>
                  <span className="tabular-nums">
                    {formatEGP(totals.purchases, lang)} ({purchasePct}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-[#1e4e8c] rounded-full" style={{ width: `${purchasePct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>{isAr ? 'أجور العمالة والورديات' : 'Labor & Shifts'}</span>
                  <span className="tabular-nums">
                    {formatEGP(totals.labor, lang)} ({laborPct}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${laborPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>{isAr ? 'المنصرفات الإدارية والتشغيلية' : 'Admin & Op Expenses'}</span>
                  <span className="tabular-nums">
                    {formatEGP(totals.expenses, lang)} ({expensePct}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${expensePct}%` }} />
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-600">
                {isAr ? 'تغطية التحصيل مقابل المنصرف' : 'Collection vs. Spend Coverage'}
              </span>
              <span className="font-black text-emerald-700 tabular-nums text-sm">{collectionPct}%</span>
            </div>
          </section>

          {/* Recent Activity Feed */}
          <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <h3 className="text-base font-black text-[#0b2242] mb-3">
              {isAr ? 'أحدث العمليات المسجلة' : 'Recent Operations Feed'}
            </h3>
            {activities.length === 0 ? (
              <p className="text-xs text-slate-500">{isAr ? 'لا توجد عمليات حديثة.' : 'No recent operations.'}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {activities.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.tab)}
                    className="w-full py-2.5 flex items-center justify-between gap-2 text-start hover:bg-slate-50 px-1.5 rounded-lg transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-extrabold ${item.color}`}>
                        {item.badge}
                      </span>
                      <div className="text-xs font-bold text-slate-800 truncate mt-0.5">{item.title}</div>
                    </div>
                    <span className="text-xs font-extrabold text-[#0b2242] shrink-0 tabular-nums">
                      {item.meta}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
