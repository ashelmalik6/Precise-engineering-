import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  FileBarChart2,
  FileDown,
  FileSpreadsheet,
  Filter,
  FolderKanban,
  HardHat,
  Layers,
  Lock,
  Printer,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Trees,
  TrendingUp,
  Users,
  Wallet,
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
import {
  CONTRACTING_PHASES,
  DEFAULT_WOOD_AGENTS,
  DEFAULT_WOOD_TIMBER_ITEMS,
  DRAWING_DISCIPLINES,
  EXPENSE_SUBCATS,
  PURCHASE_CATEGORIES,
} from '../data/defaults';
import {
  DEFAULT_ELECTRICAL_SPECS,
  DEFAULT_FABRICS,
  DEFAULT_PAINT_COLORS,
} from '../data/finishingAndElectricalData';
import type { AppState, PaymentStage, TabId } from '../types';
import {
  addDaysISO,
  analyzeBoqCostVariance,
  attendanceCost,
  buildMonthlyLedgerReport,
  buildPaymentStageReport,
  buildSiteQualityMetrics,
  calculateInvoiceSubtotal,
  calculateProjectFinancials,
  downloadCSV,
  evaluateContractorAlerts,
  evaluateProjectPerformance,
  formatEGP,
  getEgyptDateISO,
  matchPurchaseActualPrice,
  purchaseTotal,
} from '../utils/calculations';
import { exportElementToPdf, triggerSafePrint } from '../utils/pdfExport';
import type { ReportSubTab } from './WorkspaceSubNav';

interface AdminStatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  statusLabel: string;
  tone?: 'navy' | 'emerald' | 'amber' | 'rose' | 'sky';
  progressPct?: number;
  metaLeft?: string;
  metaRight?: string;
  onClick?: () => void;
}

const TONE_CLASSES: Record<NonNullable<AdminStatCardProps['tone']>, { border: string; value: string; status: string; bar: string }> = {
  navy: { border: 'border-slate-200', value: 'text-[#0b2242]', status: 'text-slate-600', bar: 'bg-[#1e4e8c]' },
  emerald: { border: 'border-emerald-200', value: 'text-emerald-800', status: 'text-emerald-700', bar: 'bg-emerald-600' },
  amber: { border: 'border-amber-200', value: 'text-amber-900', status: 'text-amber-700', bar: 'bg-amber-500' },
  rose: { border: 'border-rose-200', value: 'text-[#BA1A24]', status: 'text-rose-700', bar: 'bg-[#BA1A24]' },
  sky: { border: 'border-sky-200', value: 'text-[#1e4e8c]', status: 'text-[#1e4e8c]', bar: 'bg-sky-600' },
};

const AdminStatCard: React.FC<AdminStatCardProps> = ({
  title,
  value,
  subtitle,
  statusLabel,
  tone = 'navy',
  progressPct,
  metaLeft,
  metaRight,
  onClick,
}) => {
  const palette = TONE_CLASSES[tone];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={`w-full text-start rounded-xl bg-white border ${palette.border} p-4 shadow-xs flex flex-col justify-between gap-2 transition ${
        onClick ? 'hover:border-[#2b6bb0] hover:shadow-sm cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold text-slate-600">{title}</span>
        <span className={`text-[11px] font-extrabold shrink-0 whitespace-nowrap ${palette.status}`}>
          {statusLabel}
        </span>
      </div>
      <div>
        <div className={`text-lg sm:text-xl font-black tabular-nums ${palette.value}`}>{value}</div>
        {subtitle && <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{subtitle}</div>}
      </div>
      {typeof progressPct === 'number' && (
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full ${palette.bar}`}
            style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
          />
        </div>
      )}
      {(metaLeft || metaRight || onClick) && (
        <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 tabular-nums">
          <span className="truncate">{metaLeft}</span>
          <span className="inline-flex items-center gap-1.5 shrink-0">
            {metaRight && <span className="truncate">{metaRight}</span>}
            {onClick && (
              <span className="w-5 h-5 rounded-full bg-slate-100 text-[#1e4e8c] flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-3 h-3" />
              </span>
            )}
          </span>
        </div>
      )}
    </Tag>
  );
};

interface ReportsViewProps {
  state: AppState;
  initialSubTab?: ReportSubTab;
  onNavigate: (tab: TabId) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const STAGE_LABELS: Record<PaymentStage, { ar: string; en: string }> = {
  advance: { ar: 'دفعة مقدمة', en: 'Advance Payment' },
  progress: { ar: 'مستخلص مرحلي', en: 'Progress Claim' },
  final: { ar: 'مستخلص ختامي', en: 'Final Settlement' },
  full_project: { ar: 'قيمة المشروع كاملة', en: 'Full Project Payment' },
};

export const ReportsView: React.FC<ReportsViewProps> = ({
  state,
  initialSubTab,
  onNavigate,
  onToast,
}) => {
  const {
    projects,
    purchases,
    expenses,
    payments,
    workers,
    shifts,
    attendance,
    items,
    siteLogs,
    drawings,
    contractors,
    savedInvoices,
    currentInvoice,
    woodItems,
    settings,
    security,
  } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';
  const todayIso = getEgyptDateISO();

  const [subTab, setSubTab] = useState<ReportSubTab>(initialSubTab || 'executive');
  const [mobileReportDropOpen, setMobileReportDropOpen] = useState<boolean>(false);
  const mobileReportDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  useEffect(() => {
    if (!mobileReportDropOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (mobileReportDropRef.current && !mobileReportDropRef.current.contains(e.target as Node)) {
        setMobileReportDropOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [mobileReportDropOpen]);

  const [projectFilter, setProjectFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [boqOver10Only, setBoqOver10Only] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const reportRootRef = useRef<HTMLDivElement | null>(null);

  const inDateRange = (iso?: string) => {
    const clean = (iso || '').slice(0, 10);
    if (!clean) return !dateFrom && !dateTo;
    if (dateFrom && clean < dateFrom) return false;
    if (dateTo && clean > dateTo) return false;
    return true;
  };

  const applyPeriodPreset = (preset: 'all' | 'month' | 'quarter') => {
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
    } else if (preset === 'month') {
      setDateFrom(`${todayIso.slice(0, 7)}-01`);
      setDateTo(todayIso);
    } else {
      setDateFrom(addDaysISO(todayIso, -90));
      setDateTo(todayIso);
    }
  };

  const projectNameById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects]
  );

  // Filtered datasets
  const filteredProjects = useMemo(
    () => (projectFilter ? projects.filter((p) => p.id === projectFilter) : projects),
    [projects, projectFilter]
  );

  const filteredPurchases = useMemo(
    () =>
      purchases.filter(
        (p) => (!projectFilter || p.projectId === projectFilter) && inDateRange(p.date)
      ),
    [purchases, projectFilter, dateFrom, dateTo]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => (!projectFilter || e.projectId === projectFilter) && inDateRange(e.date)
      ),
    [expenses, projectFilter, dateFrom, dateTo]
  );

  const filteredPayments = useMemo(
    () =>
      payments.filter(
        (p) => (!projectFilter || p.projectId === projectFilter) && inDateRange(p.date)
      ),
    [payments, projectFilter, dateFrom, dateTo]
  );

  const filteredAttendance = useMemo(
    () =>
      attendance.filter(
        (a) => (!projectFilter || a.projectId === projectFilter) && inDateRange(a.date)
      ),
    [attendance, projectFilter, dateFrom, dateTo]
  );

  const filteredSiteLogs = useMemo(
    () =>
      siteLogs.filter(
        (l) => (!projectFilter || l.projectId === projectFilter) && inDateRange(l.date)
      ),
    [siteLogs, projectFilter, dateFrom, dateTo]
  );

  const filteredDrawings = useMemo(
    () =>
      drawings.filter(
        (d) => (!projectFilter || d.projectId === projectFilter) && inDateRange(d.date)
      ),
    [drawings, projectFilter, dateFrom, dateTo]
  );

  const filteredInvoices = useMemo(() => {
    const all = [...savedInvoices];
    if (currentInvoice && currentInvoice.items.length > 0 && !all.some((inv) => inv.id === currentInvoice.id)) {
      all.unshift(currentInvoice);
    }
    return all.filter(
      (inv) => (!projectFilter || inv.projectId === projectFilter) && inDateRange(inv.date)
    );
  }, [savedInvoices, currentInvoice, projectFilter, dateFrom, dateTo]);

  // 1. Executive Project Financials
  const projectRows = useMemo(() => {
    return filteredProjects.map((proj) => {
      const fin = calculateProjectFinancials(
        proj.id,
        proj.budget,
        filteredPurchases,
        filteredAttendance,
        workers,
        shifts,
        filteredExpenses,
        filteredPayments
      );
      const perf = evaluateProjectPerformance(proj, fin.totalSpent);
      return {
        project: proj,
        fin,
        perf,
        shortName: proj.name.length > 18 ? `${proj.name.slice(0, 17)}…` : proj.name,
      };
    });
  }, [filteredProjects, filteredPurchases, filteredAttendance, workers, shifts, filteredExpenses, filteredPayments]);

  const executiveTotals = useMemo(() => {
    const budget = filteredProjects.reduce((s, p) => s + (Number(p.budget) || 0), 0);
    const fin = calculateProjectFinancials(
      projectFilter,
      budget,
      filteredPurchases,
      filteredAttendance,
      workers,
      shifts,
      filteredExpenses,
      filteredPayments
    );
    const avgProgress =
      filteredProjects.length > 0
        ? Math.round(
            filteredProjects.reduce((s, p) => s + Math.max(0, Math.min(100, Number(p.progress) || 0)), 0) /
              filteredProjects.length
          )
        : 0;
    const avgScore =
      projectRows.length > 0
        ? Math.round(projectRows.reduce((s, r) => s + r.perf.score, 0) / projectRows.length)
        : 100;
    const collectionPct =
      fin.totalSpent > 0
        ? Math.min(100, Math.round((fin.paymentsReceived / fin.totalSpent) * 100))
        : fin.paymentsReceived > 0
          ? 100
          : 0;
    return { ...fin, budget, avgProgress, avgScore, collectionPct };
  }, [filteredProjects, projectFilter, filteredPurchases, filteredAttendance, workers, shifts, filteredExpenses, filteredPayments, projectRows]);

  // 2. Cashflow, Payments & Zero-Tax Invoices
  const paymentStageSummary = useMemo(
    () => buildPaymentStageReport(filteredPayments),
    [filteredPayments]
  );

  const invoiceTotals = useMemo(() => {
    const rows = filteredInvoices.map((inv) => ({
      invoice: inv,
      subtotal: calculateInvoiceSubtotal(inv.items),
    }));
    const grandTotal = Math.round(rows.reduce((s, r) => s + r.subtotal, 0) * 100) / 100;
    return { rows, grandTotal };
  }, [filteredInvoices]);

  // 3. BOQ Cost Variance (>10%)
  const boqReportRows = useMemo(() => {
    return items.map((it) => {
      const marketUnit = typeof it.marketPrice === 'number' && it.marketPrice > 0 ? it.marketPrice : it.price;
      const matched = matchPurchaseActualPrice(it, filteredPurchases.length > 0 ? filteredPurchases : purchases);
      const actualUnit =
        typeof it.actualPrice === 'number' && it.actualPrice > 0
          ? it.actualPrice
          : matched !== null
            ? matched
            : it.price;
      const qty = typeof it.estimatedQty === 'number' && it.estimatedQty > 0 ? it.estimatedQty : 1;
      const variance = analyzeBoqCostVariance(marketUnit, actualUnit, qty, 10);
      return { item: it, variance };
    });
  }, [items, filteredPurchases, purchases]);

  const boqReportSummary = useMemo(() => {
    let totalMarket = 0;
    let totalActual = 0;
    let exceedsCount = 0;
    let overrunCount = 0;
    let savingCount = 0;
    for (const r of boqReportRows) {
      totalMarket += r.variance.marketTotal;
      totalActual += r.variance.actualTotal;
      if (r.variance.exceedsThreshold) {
        exceedsCount += 1;
        if (r.variance.status === 'overrun') overrunCount += 1;
        if (r.variance.status === 'saving') savingCount += 1;
      }
    }
    const netDiff = Math.round((totalActual - totalMarket) * 100) / 100;
    const netPct = totalMarket > 0 ? Math.round((netDiff / totalMarket) * 1000) / 10 : 0;
    const stabilityPct =
      boqReportRows.length > 0
        ? Math.max(0, Math.round(((boqReportRows.length - overrunCount) / boqReportRows.length) * 100))
        : 100;
    return { totalMarket, totalActual, netDiff, netPct, exceedsCount, overrunCount, savingCount, stabilityPct };
  }, [boqReportRows]);

  const visibleBoqRows = boqOver10Only
    ? boqReportRows.filter((r) => r.variance.exceedsThreshold)
    : boqReportRows;

  // 4. Purchases & Expenses Breakdown
  const purchasesSummary = useMemo(() => {
    const total = filteredPurchases.reduce((s, p) => s + purchaseTotal(p), 0);
    const paid = filteredPurchases.filter((p) => p.paid).reduce((s, p) => s + purchaseTotal(p), 0);
    const unpaid = filteredPurchases.filter((p) => !p.paid);
    const unpaidTotal = Math.round((total - paid) * 100) / 100;
    const paidPct = total > 0 ? Math.round((paid / total) * 100) : 100;
    const byCat = PURCHASE_CATEGORIES.map((cat) => {
      const sum = filteredPurchases
        .filter((p) => p.category === cat.id)
        .reduce((s, p) => s + purchaseTotal(p), 0);
      return { id: cat.id, label: isAr ? cat.ar : cat.en, total: Math.round(sum * 100) / 100 };
    })
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
    return { total: Math.round(total * 100) / 100, paid: Math.round(paid * 100) / 100, unpaidTotal, paidPct, unpaid, byCat };
  }, [filteredPurchases, isAr]);

  const expensesSummary = useMemo(() => {
    const admin = Math.round(filteredExpenses.filter((e) => e.type === 'admin').reduce((s, e) => s + e.amount, 0) * 100) / 100;
    const operational = Math.round(filteredExpenses.filter((e) => e.type === 'operational').reduce((s, e) => s + e.amount, 0) * 100) / 100;
    const total = Math.round((admin + operational) * 100) / 100;
    const opPct = total > 0 ? Math.round((operational / total) * 100) : 0;
    const adminPct = total > 0 ? Math.max(0, 100 - opPct) : 0;
    const allSub = [...EXPENSE_SUBCATS.admin, ...EXPENSE_SUBCATS.operational];
    const labelMap = new Map(allSub.map((x) => [x.id, isAr ? x.ar : x.en]));
    const catTotals = new Map<string, number>();
    for (const e of filteredExpenses) {
      const label = labelMap.get(e.subCategory) || e.subCategory;
      catTotals.set(label, (catTotals.get(label) || 0) + e.amount);
    }
    const bySub = Array.from(catTotals.entries())
      .map(([label, val]) => ({ label, total: Math.round(val * 100) / 100 }))
      .sort((a, b) => b.total - a.total);
    return { total, admin, operational, opPct, adminPct, bySub };
  }, [filteredExpenses, isAr]);

  // 5. Labor Man-Days, Shifts & Wages Report
  const laborRows = useMemo(() => {
    const shiftMap = new Map(shifts.map((s) => [s.id, s]));
    return workers.map((w) => {
      const recs = filteredAttendance.filter((a) => a.workerId === w.id && a.present);
      const days = recs.length;
      const regularHours = recs.reduce((s, r) => s + (Number(r.hours) || 0), 0);
      const overtime = recs.reduce((s, r) => s + (Number(r.overtimeHours) || 0), 0);
      const earned = recs.reduce(
        (s, r) => s + attendanceCost(r, w, shiftMap.get(r.shiftId)),
        0
      );
      return { worker: w, days, regularHours, overtime, earned: Math.round(earned * 100) / 100 };
    });
  }, [workers, shifts, filteredAttendance]);

  const shiftBreakdown = useMemo(() => {
    const workerMap = new Map(workers.map((w) => [w.id, w]));
    return shifts.map((sh) => {
      const recs = filteredAttendance.filter((a) => a.shiftId === sh.id && a.present);
      const cost = recs.reduce((s, r) => s + attendanceCost(r, workerMap.get(r.workerId), sh), 0);
      return {
        shift: sh,
        manDays: recs.length,
        overtime: recs.reduce((s, r) => s + (Number(r.overtimeHours) || 0), 0),
        cost: Math.round(cost * 100) / 100,
      };
    });
  }, [shifts, workers, filteredAttendance]);

  const laborTotals = useMemo(() => {
    const totalDays = laborRows.reduce((s, r) => s + r.days, 0);
    const totalRegHours = laborRows.reduce((s, r) => s + r.regularHours, 0);
    const totalOt = laborRows.reduce((s, r) => s + r.overtime, 0);
    const totalEarned = Math.round(laborRows.reduce((s, r) => s + r.earned, 0) * 100) / 100;
    const presencePct =
      filteredAttendance.length > 0
        ? Math.round((filteredAttendance.filter((a) => a.present).length / filteredAttendance.length) * 100)
        : 100;
    const overtimeRatioPct = totalRegHours > 0 ? Math.min(100, Math.round((totalOt / totalRegHours) * 100)) : 0;
    return { totalDays, totalRegHours, totalOt, totalEarned, presencePct, overtimeRatioPct };
  }, [laborRows, filteredAttendance]);

  // 6. Site Logs, Drawings & Contractor Alerts
  const contractorAlerts = useMemo(
    () => evaluateContractorAlerts(contractors, todayIso),
    [contractors, todayIso]
  );

  const siteMetrics = useMemo(
    () => buildSiteQualityMetrics(filteredSiteLogs, filteredDrawings, contractors, todayIso),
    [filteredSiteLogs, filteredDrawings, contractors, todayIso]
  );

  const phaseBreakdown = useMemo(() => {
    return CONTRACTING_PHASES.map((ph) => {
      const logs = filteredSiteLogs.filter((l) => l.phase === ph.id);
      const approved = logs.filter((l) => l.status === 'approved' || l.status === 'closed').length;
      return {
        id: ph.id,
        label: isAr ? ph.ar : ph.en,
        total: logs.length,
        approved,
        open: logs.filter((l) => l.status === 'open' || l.status === 'rejected').length,
      };
    });
  }, [filteredSiteLogs, isAr]);

  const woodCatalogList = woodItems && woodItems.length > 0 ? woodItems : DEFAULT_WOOD_TIMBER_ITEMS;

  // 8. Monthly Ledger & Security Audit
  const monthlyLedger = useMemo(
    () =>
      buildMonthlyLedgerReport(
        filteredPurchases,
        filteredAttendance,
        workers,
        shifts,
        filteredExpenses,
        filteredPayments
      ),
    [filteredPurchases, filteredAttendance, workers, shifts, filteredExpenses, filteredPayments]
  );

  const securityMetrics = useMemo(() => {
    const users = security?.users || [];
    const activeUsers = users.filter((u) => u.isActive).length;
    const activePct = users.length > 0 ? Math.round((activeUsers / users.length) * 100) : 100;
    const lockEnabled = security?.securitySettings.isLockEnabled ?? true;
    const encrypted = security?.securitySettings.encryptLocalStorage ?? false;
    const logs = security?.auditLogs || [];
    return { usersCount: users.length, activeUsers, activePct, lockEnabled, encrypted, logs };
  }, [security]);

  // CSV Export per active Sub-Tab
  const handleExportCsv = () => {
    const fileName = `Report_${subTab}_${todayIso}.csv`;

    if (subTab === 'executive') {
      downloadCSV(
        fileName,
        ['Project', 'Client', 'Status', 'Budget', 'Payments Received', 'Purchases', 'Labor', 'Expenses', 'Total Spent', 'Net Cashflow', 'Progress %', 'Score'],
        projectRows.map((r) => [
          r.project.name,
          r.project.client,
          r.project.status,
          r.project.budget,
          r.fin.paymentsReceived,
          r.fin.purchases,
          r.fin.labor,
          r.fin.expenses,
          r.fin.totalSpent,
          r.fin.netBalance,
          r.project.progress,
          r.perf.score,
        ])
      );
    } else if (subTab === 'cashflow') {
      downloadCSV(
        fileName,
        ['Type', 'Doc/Voucher No', 'Date', 'Project', 'Party', 'Stage/Type', 'Method', 'Amount (EGP - 0% Tax)'],
        [
          ...filteredPayments.map((p) => [
            'Payment Voucher',
            p.voucherNo,
            p.date,
            projectNameById.get(p.projectId) || p.projectId,
            p.payer,
            p.paymentStage || 'progress',
            p.method,
            p.amount,
          ]),
          ...invoiceTotals.rows.map(({ invoice, subtotal }) => [
            `Zero-Tax ${invoice.docType}`,
            invoice.number,
            invoice.date,
            projectNameById.get(invoice.projectId) || invoice.projectId,
            invoice.clientName,
            invoice.docType,
            '0% VAT',
            subtotal,
          ]),
        ]
      );
    } else if (subTab === 'boq') {
      downloadCSV(
        fileName,
        ['Item', 'Category', 'Unit', 'Qty', 'Market Price', 'Actual Price', 'Market Total', 'Actual Total', 'Diff', 'Variance %', 'Exceeds 10%'],
        visibleBoqRows.map((r) => [
          isAr ? r.item.nameAr : r.item.nameEn,
          r.item.category,
          r.item.unit,
          r.variance.qty,
          r.variance.marketUnitPrice,
          r.variance.actualUnitPrice,
          r.variance.marketTotal,
          r.variance.actualTotal,
          r.variance.totalDiff,
          `${r.variance.variancePct}%`,
          r.variance.exceedsThreshold ? 'YES' : 'NO',
        ])
      );
    } else if (subTab === 'purchases_expenses') {
      downloadCSV(
        fileName,
        ['Record Type', 'Date', 'Project', 'Title / Item', 'Party / SubCategory', 'Amount', 'Status'],
        [
          ...filteredPurchases.map((p) => [
            'Purchase',
            p.date,
            projectNameById.get(p.projectId) || p.projectId,
            p.itemName,
            p.supplier,
            purchaseTotal(p),
            p.paid ? 'Paid' : 'Unpaid',
          ]),
          ...filteredExpenses.map((e) => [
            e.type === 'admin' ? 'Admin Expense' : 'Op Expense',
            e.date,
            projectNameById.get(e.projectId) || e.projectId,
            e.title,
            e.subCategory,
            e.amount,
            e.method,
          ]),
        ]
      );
    } else if (subTab === 'labor') {
      downloadCSV(
        fileName,
        ['Worker', 'Trade', 'Daily Rate', 'Man-Days', 'Regular Hrs', 'Overtime Hrs', 'Total Earned'],
        laborRows.map((r) => [
          r.worker.name,
          r.worker.trade,
          r.worker.dailyRate,
          r.days,
          r.regularHours,
          r.overtime,
          r.earned,
        ])
      );
    } else if (subTab === 'site_quality') {
      downloadCSV(
        fileName,
        ['Category', 'Code/Ref', 'Title', 'Discipline/Phase', 'Status', 'Date'],
        [
          ...filteredSiteLogs.map((l) => [l.type.toUpperCase(), l.refNo, l.title, l.phase, l.status, l.date]),
          ...filteredDrawings.map((d) => ['DRAWING', `${d.code} Rev.${d.rev}`, d.title, d.discipline, d.status, d.date]),
        ]
      );
    } else if (subTab === 'contracts_materials') {
      downloadCSV(
        fileName,
        ['Section', 'Name / Wood Type', 'Role / Agent', 'Code / Contract Ref', 'Status / Price Range', 'End Date / Unit'],
        [
          ...contractorAlerts.alerts.map((a) => [
            a.kind === 'contract' ? 'Contract Alert' : 'Supply Alert',
            a.contractorName,
            a.contractorRole,
            a.contractRef || '—',
            `${a.severity} (${a.daysRemaining}d)`,
            a.endDate,
          ]),
          ...woodCatalogList.map((w) => [
            'Woodwork',
            isAr ? w.woodTypeAr : w.woodTypeEn,
            isAr ? w.agentNameAr : w.agentNameEn,
            w.code,
            `${w.priceMinEgp}-${w.priceMaxEgp} EGP`,
            isAr ? w.unitAr : w.unitEn,
          ]),
        ]
      );
    } else {
      downloadCSV(
        fileName,
        ['Month', 'Income', 'Purchases', 'Labor', 'Expenses', 'Total Outflow', 'Net Cashflow', 'Transactions'],
        monthlyLedger.map((m) => [
          m.month,
          m.income,
          m.purchases,
          m.labor,
          m.expenses,
          m.totalOutflow,
          m.netCashflow,
          m.txCount,
        ])
      );
    }

    onToast(isAr ? 'تم تصدير التقرير بصيغة CSV بنجاح.' : 'Report CSV exported.', 'success');
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const fileName = `Precise_Report_${subTab}_${todayIso}.pdf`;
      await exportElementToPdf(reportRootRef.current, {
        filename: fileName,
        orientation: 'portrait',
        marginMm: 8,
      });
      onToast(isAr ? `تم تحميل التقرير بصيغة PDF (${fileName})` : `Downloaded ${fileName}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isAr ? 'تعذر تصدير التقرير PDF.' : 'Report PDF export failed.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const SUB_TABS: Array<{
    id: ReportSubTab;
    labelAr: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'executive', labelAr: 'التقرير المالي والتنفيذي', labelEn: 'Executive & P&L', icon: FolderKanban },
    { id: 'cashflow', labelAr: 'الدفعيات والفواتير (0%)', labelEn: 'Cashflow & Invoices', icon: Receipt, badge: filteredPayments.length },
    { id: 'boq', labelAr: 'تحليل البنود (BOQ >10%)', labelEn: 'BOQ Variance >10%', icon: FileSpreadsheet, badge: boqReportSummary.exceedsCount },
    { id: 'purchases_expenses', labelAr: 'المشتريات والموردين والمنصرفات', labelEn: 'Procurement & Expenses', icon: ShoppingCart, badge: purchasesSummary.unpaid.length },
    { id: 'labor', labelAr: 'العمالة والورديات والأجور', labelEn: 'Labor & Payroll', icon: HardHat },
    { id: 'site_quality', labelAr: 'الجودة WIR/NCR والمخططات', labelEn: 'Site QA & Drawings', icon: ClipboardCheck, badge: siteMetrics.byStatus.open + siteMetrics.byStatus.rejected },
    { id: 'contracts_materials', labelAr: 'العقود والأخشاب والتشطيبات', labelEn: 'Contracts & Materials', icon: Trees, badge: contractorAlerts.urgentCount },
    { id: 'ledger_audit', labelAr: 'دفتر الأستاذ والتدقيق الأمني', labelEn: 'Monthly Ledger & Audit', icon: Lock },
  ];

  return (
    <div ref={reportRootRef} className="space-y-5" data-testid="reports-view">
      {/* Header & Global Report Filter Controls */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="w-10 h-10 rounded-full bg-amber-100 text-[var(--accent-primary)] flex items-center justify-center shrink-0 mt-0.5">
              <FileBarChart2 className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#0b2242]">
                {isAr
                  ? 'مركز التقارير والنماذج الهندسية والمالية الشاملة'
                  : 'Comprehensive Engineering, Financial & Contracting Reports Center'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? '8 أقسام تقارير واجبة الاستخدام: المالي التنفيذي، الدفعيات والفواتير، فروقات البنود (>10%)، المشتريات والموردين، العمالة، الجودة والمخططات، العقود والأخشاب، ودفتر الأستاذ الشهري والتدقيق الأمني'
                  : '8 essential contracting report suites: Executive P&L, Cashflow & Zero-Tax Invoices, BOQ >10%, Procurement & Payables, Payroll, Site QA & Drawings, Contracts & Materials, and Monthly Ledger & Security Audit'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportCsv}
              data-testid="reports-export-csv-btn"
              className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap"
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <Download className="w-3 h-3" />
              </span>
              <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              data-testid="reports-export-pdf-btn"
              className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#BA1A24] hover:bg-[#9E131C] disabled:opacity-60 text-white px-3.5 py-2 text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap"
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <FileDown className="w-3 h-3" />
              </span>
              <span>
                {exportingPdf ? (isAr ? 'جاري التصدير...' : 'Exporting...') : isAr ? 'تحميل PDF' : 'Save PDF'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => triggerSafePrint()}
              data-testid="reports-print-btn"
              className="min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-2 text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap"
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <Printer className="w-3 h-3" />
              </span>
              <span>{isAr ? 'طباعة' : 'Print'}</span>
            </button>
          </div>
        </div>

        {/* Project & Date Range Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-3 border-t border-slate-100 text-xs no-print">
          <div className="lg:col-span-2">
            <label className="form-label">{isAr ? 'تصفية حسب المشروع' : 'Filter by Project'}</label>
            <select
              aria-label={isAr ? 'المشروع' : 'Project'}
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="form-input"
            >
              <option value="">
                {isAr ? `جميع المشروعات (${projects.length})` : `All Projects (${projects.length})`}
              </option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label">{isAr ? 'من تاريخ' : 'Date From'}</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="form-input tabular-nums"
            />
          </div>

          <div>
            <label className="form-label">{isAr ? 'إلى تاريخ' : 'Date To'}</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="form-input tabular-nums"
            />
          </div>

          <div className="flex flex-col justify-end">
            <label className="form-label flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#1e4e8c]" />
              <span>{isAr ? 'فترة سريعة' : 'Quick Range'}</span>
            </label>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => applyPeriodPreset('all')}
                className={`rounded-lg py-2 px-2 text-[11px] font-extrabold border cursor-pointer ${
                  !dateFrom && !dateTo
                    ? 'bg-[#0b2242] text-white border-[#0b2242]'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {isAr ? 'الكل' : 'All'}
              </button>
              <button
                type="button"
                onClick={() => applyPeriodPreset('month')}
                className="rounded-lg py-2 px-2 text-[11px] font-extrabold border bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer"
              >
                {isAr ? 'الشهر' : 'Month'}
              </button>
              <button
                type="button"
                onClick={() => applyPeriodPreset('quarter')}
                className="rounded-lg py-2 px-2 text-[11px] font-extrabold border bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer"
              >
                {isAr ? '90 يوم' : '90d'}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Interactive Dropdown for 8 Report Suites */}
        <div className="md:hidden relative pt-1 no-print" ref={mobileReportDropRef}>
          {(() => {
            const currentTab = SUB_TABS.find((t) => t.id === subTab) || SUB_TABS[0];
            const CurrentIcon = currentTab.icon;
            return (
              <>
                <button
                  type="button"
                  onClick={() => setMobileReportDropOpen((v) => !v)}
                  aria-expanded={mobileReportDropOpen}
                  data-testid="mobile-reports-dropdown-btn"
                  className="w-full min-h-[48px] rounded-2xl bg-[#0b2242] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 text-start cursor-pointer shadow-sm"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-white/15 text-amber-300 flex items-center justify-center shrink-0">
                      <CurrentIcon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] text-sky-200 font-bold">
                        {isAr ? 'اختر نوع التقرير (8 تقارير)' : 'Select Report Suite (8)'}
                      </span>
                      <span className="block text-xs font-black truncate">
                        {isAr ? currentTab.labelAr : currentTab.labelEn}
                      </span>
                    </span>
                  </span>
                  <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                    <ChevronDown className={`w-4 h-4 transition-transform ${mobileReportDropOpen ? 'rotate-180' : ''}`} />
                  </span>
                </button>

                {mobileReportDropOpen && (
                  <div
                    role="menu"
                    className="mt-1.5 rounded-2xl bg-white border border-slate-200 shadow-2xl p-1.5 space-y-1 relative z-30"
                  >
                    {SUB_TABS.map(({ id, labelAr, labelEn, icon: Icon, badge }) => {
                      const active = subTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setSubTab(id);
                            setMobileReportDropOpen(false);
                          }}
                          className={`w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                            active ? 'bg-[#0b2242] text-white' : 'text-[#0b2242] hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                active ? 'bg-white/15 text-amber-300' : 'bg-sky-100 text-[#1e4e8c]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="truncate">{isAr ? labelAr : labelEn}</span>
                          </span>
                          {typeof badge === 'number' && badge > 0 && (
                            <span className="rounded-full bg-[#BA1A24] text-white px-2 py-0.5 text-[10px] font-black tabular-nums shrink-0">
                              {badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* Desktop 8 Report Suite Navigation Tabs with Circular Icons */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1 no-print">
          {SUB_TABS.map(({ id, labelAr, labelEn, icon: Icon, badge }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                data-testid={`report-tab-${id}`}
                className={`inline-flex items-center justify-between gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold border transition cursor-pointer ${
                  active
                    ? 'bg-[#0b2242] text-white border-[#0b2242] shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#2b6bb0]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                      active ? 'bg-white/15 text-amber-300' : 'bg-sky-100 text-[#1e4e8c]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">{isAr ? labelAr : labelEn}</span>
                </span>
                {typeof badge === 'number' && badge > 0 && (
                  <span className="rounded-full bg-[#BA1A24] text-white px-1.5 py-0.5 text-[10px] font-black tabular-nums shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {/* Official Report Form Banner */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 font-bold text-[#0b2242]">
            <span className="font-mono text-[#1e4e8c] tabular-nums">
              {`FRM-${subTab.toUpperCase()}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr
                ? SUB_TABS.find((t) => t.id === subTab)?.labelAr
                : SUB_TABS.find((t) => t.id === subTab)?.labelEn}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-600 font-semibold">
              {projectFilter
                ? projectNameById.get(projectFilter) || projectFilter
                : isAr
                  ? 'نطاق التقرير: كافة المشروعات'
                  : 'Scope: All Projects'}
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
            {dateFrom || dateTo
              ? `${dateFrom || '—'} → ${dateTo || todayIso}`
              : isAr
                ? `تاريخ الإصدار: ${todayIso}`
                : `Issued: ${todayIso}`}
          </div>
        </div>
      </section>

      {/* ==================== 1. EXECUTIVE & FINANCIAL REPORT ==================== */}
      {subTab === 'executive' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'إجمالي ميزانيات المشروعات' : 'Total Project Budgets'}
              value={formatEGP(executiveTotals.budget, lang)}
              subtitle={isAr ? `المتبقي بالميزانية: ${formatEGP(executiveTotals.remainingBudget, lang)}` : `Remaining: ${formatEGP(executiveTotals.remainingBudget, lang)}`}
              statusLabel={`${executiveTotals.budgetUsedPct}% ${isAr ? 'مستخدم' : 'Used'}`}
              tone={executiveTotals.budgetUsedPct > 90 ? 'rose' : executiveTotals.budgetUsedPct > 70 ? 'amber' : 'navy'}
              progressPct={executiveTotals.budgetUsedPct}
              metaLeft={isAr ? `المنصرف: ${formatEGP(executiveTotals.totalSpent, lang)}` : `Spent: ${formatEGP(executiveTotals.totalSpent, lang)}`}
              metaRight={isAr ? `${filteredProjects.length} مشروع` : `${filteredProjects.length} projects`}
              onClick={() => onNavigate('projects')}
            />
            <AdminStatCard
              title={isAr ? 'الدفعيات المستلمة وصافي النقد' : 'Collected Claims & Net Cash'}
              value={formatEGP(executiveTotals.paymentsReceived, lang)}
              subtitle={isAr ? `صافي التدفق: ${formatEGP(executiveTotals.netBalance, lang)}` : `Net: ${formatEGP(executiveTotals.netBalance, lang)}`}
              statusLabel={executiveTotals.netBalance >= 0 ? (isAr ? 'فائض نقدي' : 'Surplus') : (isAr ? 'عجز نقدي' : 'Deficit')}
              tone={executiveTotals.netBalance >= 0 ? 'emerald' : 'rose'}
              progressPct={executiveTotals.collectionPct}
              metaLeft={isAr ? `تغطية التحصيل ${executiveTotals.collectionPct}%` : `Coverage ${executiveTotals.collectionPct}%`}
              metaRight={isAr ? `${filteredPayments.length} سند` : `${filteredPayments.length} vouchers`}
              onClick={() => onNavigate('payments')}
            />
            <AdminStatCard
              title={isAr ? 'متوسط الإنجاز وأيام العمل' : 'Portfolio Progress & Man-Days'}
              value={`${executiveTotals.avgProgress}%`}
              subtitle={isAr ? `${executiveTotals.manDays} يوم عمل · ${executiveTotals.workingDays} يوم موقع` : `${executiveTotals.manDays} man-days · ${executiveTotals.workingDays} work days`}
              statusLabel={executiveTotals.avgProgress >= 70 ? (isAr ? 'متقدم' : 'On Track') : (isAr ? 'قيد التنفيذ' : 'Active')}
              tone="sky"
              progressPct={executiveTotals.avgProgress}
              metaLeft={isAr ? `الأجور: ${formatEGP(executiveTotals.labor, lang)}` : `Labor: ${formatEGP(executiveTotals.labor, lang)}`}
              metaRight={isAr ? `المشتريات: ${formatEGP(executiveTotals.purchases, lang)}` : `Mat: ${formatEGP(executiveTotals.purchases, lang)}`}
              onClick={() => onNavigate('labor')}
            />
            <AdminStatCard
              title={isAr ? 'تقييم الأداء الإداري والهندسي' : 'Engineering Performance Index'}
              value={`${executiveTotals.avgScore}/100`}
              subtitle={isAr ? `المنصرفات الإدارية والتشغيلية: ${formatEGP(executiveTotals.expenses, lang)}` : `Expenses: ${formatEGP(executiveTotals.expenses, lang)}`}
              statusLabel={executiveTotals.avgScore >= 80 ? (isAr ? 'تقييم ممتاز' : 'Grade A') : (isAr ? 'متابعة' : 'Review')}
              tone={executiveTotals.avgScore >= 80 ? 'emerald' : 'amber'}
              progressPct={executiveTotals.avgScore}
              metaLeft={projectRows.length > 0 ? `${isAr ? 'أدنى' : 'Min'}: ${Math.min(...projectRows.map((r) => r.perf.score))}` : '—'}
              metaRight={projectRows.length > 0 ? `${isAr ? 'أعلى' : 'Max'}: ${Math.max(...projectRows.map((r) => r.perf.score))}` : '—'}
            />
          </div>

          {projectRows.length > 0 && (
            <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm">
              <h3 className="text-sm font-black text-[#0b2242] mb-3">
                {isAr ? 'مقارنة الدفعيات المستلمة مقابل المنصرف الفعلي للمشروعات' : 'Project Income vs. Actual Spend Chart'}
              </h3>
              <div dir="ltr" className="w-full h-64 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={projectRows.map((r) => ({
                      name: r.shortName,
                      income: r.fin.paymentsReceived,
                      spent: r.fin.totalSpent,
                    }))}
                    margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#334155', fontSize: 11, fontWeight: 700 }} />
                    <YAxis
                      tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                      tick={{ fill: '#475569', fontSize: 11 }}
                      width={52}
                    />
                    <Tooltip formatter={(v) => formatEGP(Number(v ?? 0) || 0, lang)} />
                    <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                    <Bar dataKey="income" name={isAr ? 'الدفعيات المستلمة' : 'Income'} fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    <Bar dataKey="spent" name={isAr ? 'المنصرف الفعلي' : 'Spent'} fill="#1e4e8c" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-[#0b2242] text-white font-extrabold">
                    <th className="py-3 px-3 text-start">{isAr ? 'المشروع / العميل' : 'Project'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'الميزانية' : 'Budget'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'الدفعيات' : 'Payments'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'المشتريات' : 'Purchases'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'العمالة' : 'Labor'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'المنصرفات' : 'Expenses'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'المتبقي بالميزانية' : 'Budget Left'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'صافي النقدي' : 'Net Cash'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'التقييم' : 'Grade'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projectRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500">
                        {isAr ? 'لا توجد مشروعات مطابقة للتصفية.' : 'No projects match filters.'}
                      </td>
                    </tr>
                  ) : (
                    projectRows.map(({ project, fin, perf }) => (
                      <tr key={project.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3">
                          <div className="font-black text-[#0b2242]">{project.name}</div>
                          <div className="text-[11px] text-slate-500">{project.client} · {project.progress}%</div>
                        </td>
                        <td className="py-2.5 px-2.5 text-center font-bold tabular-nums">{formatEGP(project.budget, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center font-extrabold text-emerald-700 tabular-nums">{formatEGP(fin.paymentsReceived, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(fin.purchases, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(fin.labor, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(fin.expenses, lang)}</td>
                        <td className={`py-2.5 px-2.5 text-center font-bold tabular-nums ${fin.remainingBudget >= 0 ? 'text-slate-700' : 'text-[#BA1A24]'}`}>
                          {formatEGP(fin.remainingBudget, lang)}
                        </td>
                        <td className={`py-2.5 px-2.5 text-center font-black tabular-nums ${fin.netBalance >= 0 ? 'text-emerald-700' : 'text-[#BA1A24]'}`}>
                          {formatEGP(fin.netBalance, lang)}
                        </td>
                        <td className="py-2.5 px-2.5 text-center">
                          <span className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-black ${perf.colorClass}`}>
                            {perf.score}/100
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== 2. CASHFLOW, PAYMENTS & ZERO-TAX INVOICES ==================== */}
      {subTab === 'cashflow' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'إجمالي التحصيل من الميزانيات' : 'Total Contract Collections'}
              value={formatEGP(paymentStageSummary.totalReceived, lang)}
              subtitle={isAr ? `من إجمالي ميزانيات ${formatEGP(executiveTotals.budget, lang)}` : `Of ${formatEGP(executiveTotals.budget, lang)} budgets`}
              statusLabel={isAr ? `${paymentStageSummary.totalCount} سند قبض` : `${paymentStageSummary.totalCount} Vouchers`}
              tone="emerald"
              progressPct={executiveTotals.budget > 0 ? Math.min(100, Math.round((paymentStageSummary.totalReceived / executiveTotals.budget) * 100)) : 0}
              metaLeft={isAr ? `${paymentStageSummary.byMethod.length} وسيلة دفع` : `${paymentStageSummary.byMethod.length} methods`}
              metaRight={isAr ? `صافي: ${formatEGP(executiveTotals.netBalance, lang)}` : `Net: ${formatEGP(executiveTotals.netBalance, lang)}`}
              onClick={() => onNavigate('payments')}
            />
            {(() => {
              const adv = paymentStageSummary.byStage.find((s) => s.stage === 'advance');
              const prog = paymentStageSummary.byStage.find((s) => s.stage === 'progress');
              return (
                <>
                  <AdminStatCard
                    title={isAr ? 'الدفعات المقدمة والمستخلصات' : 'Advance vs Progress Claims'}
                    value={formatEGP(adv?.total || 0, lang)}
                    subtitle={isAr ? `مستخلصات مرحلية: ${formatEGP(prog?.total || 0, lang)}` : `Progress claims: ${formatEGP(prog?.total || 0, lang)}`}
                    statusLabel={`${adv?.sharePct || 0}% ${isAr ? 'مقدم' : 'Adv'}`}
                    tone="sky"
                    progressPct={adv?.sharePct || 0}
                    metaLeft={isAr ? `${adv?.count || 0} دفعة مقدمة` : `${adv?.count || 0} advance`}
                    metaRight={`${prog?.sharePct || 0}% ${isAr ? 'مرحلي' : 'progress'}`}
                  />
                  <AdminStatCard
                    title={isAr ? 'إجمالي الفواتير الصفرية (0%)' : 'Zero-Tax Invoices Total'}
                    value={formatEGP(invoiceTotals.grandTotal, lang)}
                    subtitle={isAr ? `${invoiceTotals.rows.length} فاتورة ومستخلص بدون ضرائب` : `${invoiceTotals.rows.length} zero-tax certificates`}
                    statusLabel="0% VAT"
                    tone="navy"
                    progressPct={invoiceTotals.grandTotal > 0 ? Math.min(100, Math.round((paymentStageSummary.totalReceived / invoiceTotals.grandTotal) * 100)) : 100}
                    metaLeft={isAr ? 'ضريبة مضافة: 0%' : 'VAT: 0%'}
                    metaRight={isAr ? `${invoiceTotals.rows.length} مستند` : `${invoiceTotals.rows.length} docs`}
                    onClick={() => onNavigate('invoice')}
                  />
                  <AdminStatCard
                    title={isAr ? 'رصيد الموردين الآجل مقابل السيولة' : 'Unpaid Supplier Payables'}
                    value={formatEGP(purchasesSummary.unpaidTotal, lang)}
                    subtitle={isAr ? `مسدد للموردين: ${formatEGP(purchasesSummary.paid, lang)}` : `Paid: ${formatEGP(purchasesSummary.paid, lang)}`}
                    statusLabel={purchasesSummary.unpaid.length === 0 ? (isAr ? 'مسدد بالكامل' : 'Clear') : (isAr ? `${purchasesSummary.unpaid.length} مستحق` : `${purchasesSummary.unpaid.length} Due`)}
                    tone={purchasesSummary.unpaid.length > 0 ? 'rose' : 'emerald'}
                    progressPct={purchasesSummary.paidPct}
                    metaLeft={isAr ? `نسبة السداد ${purchasesSummary.paidPct}%` : `Paid ${purchasesSummary.paidPct}%`}
                    metaRight={isAr ? `${purchasesSummary.unpaid.length} فاتورة` : `${purchasesSummary.unpaid.length} invoices`}
                    onClick={() => onNavigate('purchases')}
                  />
                </>
              );
            })()}
          </div>

          {/* Stages & Payment Methods Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-2.5">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>{isAr ? 'تحليل الدفعيات حسب المرحلة التعاقدية' : 'Payments by Contractual Stage'}</span>
              </h3>
              {paymentStageSummary.byStage.map((row) => (
                <div key={row.stage}>
                  <div className="flex justify-between font-bold text-slate-700 mb-1">
                    <span>{isAr ? STAGE_LABELS[row.stage].ar : STAGE_LABELS[row.stage].en} ({row.count})</span>
                    <span className="tabular-nums">{formatEGP(row.total, lang)} ({row.sharePct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${row.sharePct}%` }} />
                  </div>
                </div>
              ))}
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-2.5">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'توزيع التحصيل حسب وسيلة الدفع' : 'Collections by Payment Method'}</span>
              </h3>
              {paymentStageSummary.byMethod.length === 0 ? (
                <p className="text-slate-500">{isAr ? 'لا توجد دفعات مسجلة في النطاق المحدد.' : 'No payments in selected range.'}</p>
              ) : (
                paymentStageSummary.byMethod.map((m) => (
                  <div key={m.method}>
                    <div className="flex justify-between font-bold text-slate-700 mb-1">
                      <span>{m.method} ({m.count})</span>
                      <span className="tabular-nums">{formatEGP(m.total, lang)} ({m.sharePct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-[#1e4e8c] rounded-full" style={{ width: `${m.sharePct}%` }} />
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>

          {/* Client Payments + Zero-Tax Invoices Register */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-black text-[#0b2242]">{isAr ? 'سجل سندات القبض والدفعيات' : 'Payment Vouchers Register'}</h3>
                <button type="button" onClick={() => onNavigate('payments')} className="text-xs font-extrabold text-[#1e4e8c] hover:underline cursor-pointer">
                  {isAr ? 'إدارة الدفعيات' : 'Manage'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start border-collapse">
                  <thead>
                    <tr className="bg-[#0b2242] text-white font-extrabold">
                      <th className="py-2.5 px-3 text-start">{isAr ? 'السند / الدافع' : 'Voucher / Payer'}</th>
                      <th className="py-2.5 px-2.5 text-center">{isAr ? 'المرحلة' : 'Stage'}</th>
                      <th className="py-2.5 px-2.5 text-center">{isAr ? 'التاريخ' : 'Date'}</th>
                      <th className="py-2.5 px-2.5 text-center">{isAr ? 'المبلغ' : 'Amount'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPayments.length === 0 ? (
                      <tr><td colSpan={4} className="py-6 text-center text-slate-500">{isAr ? 'لا توجد دفعات.' : 'No payments.'}</td></tr>
                    ) : (
                      filteredPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3">
                            <div className="font-black text-[#0b2242]">{p.voucherNo} · {p.payer}</div>
                            <div className="text-[11px] text-slate-500">{projectNameById.get(p.projectId) || '—'} · {p.method}</div>
                          </td>
                          <td className="py-2 px-2.5 text-center">{isAr ? STAGE_LABELS[p.paymentStage || 'progress'].ar : STAGE_LABELS[p.paymentStage || 'progress'].en}</td>
                          <td className="py-2 px-2.5 text-center tabular-nums">{p.date}</td>
                          <td className="py-2 px-2.5 text-center font-black text-emerald-700 tabular-nums">{formatEGP(p.amount, lang)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-black text-[#0b2242]">{isAr ? 'سجل الفواتير والمستخلصات الصفرية (0%)' : 'Zero-Tax Invoices & Certificates'}</h3>
                <button type="button" onClick={() => onNavigate('invoice')} className="text-xs font-extrabold text-[#1e4e8c] hover:underline cursor-pointer">
                  {isAr ? 'محرر الفواتير' : 'Open Editor'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start border-collapse">
                  <thead>
                    <tr className="bg-[#0b2242] text-white font-extrabold">
                      <th className="py-2.5 px-3 text-start">{isAr ? 'الرقم / العميل' : 'Invoice / Client'}</th>
                      <th className="py-2.5 px-2.5 text-center">{isAr ? 'النوع' : 'Type'}</th>
                      <th className="py-2.5 px-2.5 text-center">{isAr ? 'البنود' : 'Lines'}</th>
                      <th className="py-2.5 px-2.5 text-center">{isAr ? 'الصافي (0%)' : 'Total (0%)'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoiceTotals.rows.length === 0 ? (
                      <tr><td colSpan={4} className="py-6 text-center text-slate-500">{isAr ? 'لا توجد فواتير محفوظة.' : 'No invoices.'}</td></tr>
                    ) : (
                      invoiceTotals.rows.map(({ invoice, subtotal }) => (
                        <tr key={invoice.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3">
                            <div className="font-black text-[#0b2242]">{invoice.number} · {invoice.clientName}</div>
                            <div className="text-[11px] text-slate-500">{invoice.date} · {projectNameById.get(invoice.projectId) || '—'}</div>
                          </td>
                          <td className="py-2 px-2.5 text-center uppercase font-bold">{invoice.docType}</td>
                          <td className="py-2 px-2.5 text-center tabular-nums">{invoice.items.length}</td>
                          <td className="py-2 px-2.5 text-center font-black text-[#0b2242] tabular-nums">{formatEGP(subtotal, lang)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ==================== 3. BOQ COST VARIANCE (>10%) REPORT ==================== */}
      {subTab === 'boq' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'إجمالي بنود السوق (BOQ)' : 'Total BOQ Market Value'}
              value={formatEGP(boqReportSummary.totalMarket, lang)}
              subtitle={isAr ? `التكلفة الفعلية: ${formatEGP(boqReportSummary.totalActual, lang)}` : `Actual: ${formatEGP(boqReportSummary.totalActual, lang)}`}
              statusLabel={`${boqReportSummary.stabilityPct}% ${isAr ? 'انضباط' : 'Stable'}`}
              tone="navy"
              progressPct={boqReportSummary.stabilityPct}
              metaLeft={isAr ? `${boqReportRows.length} بند مسجل` : `${boqReportRows.length} items`}
              metaRight={isAr ? 'الحد المسموح ±10%' : 'Threshold ±10%'}
              onClick={() => onNavigate('items')}
            />
            <AdminStatCard
              title={isAr ? 'بنود متجاوزة لفارق >10%' : 'Items Exceeding >10%'}
              value={`${boqReportSummary.exceedsCount} ${isAr ? 'بند' : 'items'}`}
              subtitle={isAr ? `${boqReportSummary.overrunCount} ارتفاع سعر · ${boqReportSummary.savingCount} وفر` : `${boqReportSummary.overrunCount} overrun · ${boqReportSummary.savingCount} saving`}
              statusLabel={boqReportSummary.overrunCount > 0 ? (isAr ? 'تنبيه مراجعة' : 'Alert') : (isAr ? 'منضبط' : 'Clean')}
              tone={boqReportSummary.overrunCount > 0 ? 'rose' : 'emerald'}
              progressPct={boqReportRows.length > 0 ? Math.round((boqReportSummary.exceedsCount / boqReportRows.length) * 100) : 0}
              metaLeft={isAr ? `ارتفاع: ${boqReportSummary.overrunCount}` : `Overruns: ${boqReportSummary.overrunCount}`}
              metaRight={isAr ? `وفر: ${boqReportSummary.savingCount}` : `Savings: ${boqReportSummary.savingCount}`}
            />
            <AdminStatCard
              title={isAr ? 'صافي فارق التكلفة الكلي' : 'Net BOQ Variance'}
              value={`${boqReportSummary.netDiff > 0 ? '+' : ''}${formatEGP(boqReportSummary.netDiff, lang)}`}
              subtitle={isAr ? `نسبة الفارق الإجمالي: ${boqReportSummary.netPct}%` : `Net variance: ${boqReportSummary.netPct}%`}
              statusLabel={boqReportSummary.netDiff > 0 ? (isAr ? 'زيادة تكلفة' : 'Overrun') : (isAr ? 'وفر مالي' : 'Saving')}
              tone={boqReportSummary.netDiff > 0 ? 'rose' : 'emerald'}
              metaLeft={isAr ? `السوق: ${formatEGP(boqReportSummary.totalMarket, lang)}` : `Mkt: ${formatEGP(boqReportSummary.totalMarket, lang)}`}
              metaRight={isAr ? `الفعلي: ${formatEGP(boqReportSummary.totalActual, lang)}` : `Act: ${formatEGP(boqReportSummary.totalActual, lang)}`}
            />
            <AdminStatCard
              title={isAr ? 'وفر الشراء التنافسي' : 'Competitive Savings Items'}
              value={`${boqReportSummary.savingCount} ${isAr ? 'بند' : 'items'}`}
              subtitle={isAr ? 'بنود تم شراؤها بأقل من سعر السوق بأكثر من 10%' : 'Items procured >10% below market'}
              statusLabel={boqReportSummary.savingCount > 0 ? (isAr ? 'كفاءة شراء' : 'Savings') : (isAr ? 'متعادل' : 'Neutral')}
              tone="sky"
              progressPct={boqReportRows.length > 0 ? Math.round((boqReportSummary.savingCount / boqReportRows.length) * 100) : 0}
              metaLeft={isAr ? `إجمالي البنود: ${boqReportRows.length}` : `Total: ${boqReportRows.length}`}
              metaRight={isAr ? 'حد الرصد ±10%' : 'Limit ±10%'}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-2.5 text-xs no-print">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBoqOver10Only((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-extrabold border cursor-pointer ${
                  boqOver10Only
                    ? 'bg-[#BA1A24] text-white border-[#BA1A24]'
                    : 'bg-slate-50 text-[#0b2242] border-slate-300'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>
                  {boqOver10Only
                    ? isAr
                      ? 'عرض كافة البنود'
                      : 'Show All BOQ Items'
                    : isAr
                      ? `عرض البنود المتجاوزة >10% فقط (${boqReportSummary.exceedsCount})`
                      : `Filter >10% Alerts Only (${boqReportSummary.exceedsCount})`}
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('items')}
              className="inline-flex items-center gap-1 text-[#1e4e8c] font-extrabold hover:underline cursor-pointer"
            >
              <span>{isAr ? 'فتح تحليل تكاليف البنود للتعديل' : 'Open BOQ Analysis to Edit'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-[#0b2242] text-white font-extrabold">
                    <th className="py-3 px-3 text-start">{isAr ? 'البند والتصنيف' : 'BOQ Item'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'الكمية' : 'Qty'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'سعر السوق' : 'Market'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'السعر الفعلي' : 'Actual'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'إجمالي السوق' : 'Market Total'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'الإجمالي الفعلي' : 'Actual Total'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'الفارق والنسبة' : 'Variance & %'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleBoqRows.map(({ item, variance }) => (
                    <tr
                      key={item.id}
                      className={
                        variance.exceedsThreshold && variance.status === 'overrun'
                          ? 'bg-rose-50/85'
                          : variance.exceedsThreshold && variance.status === 'saving'
                            ? 'bg-sky-50/70'
                            : 'hover:bg-slate-50'
                      }
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-black text-[#0b2242]">{isAr ? item.nameAr : item.nameEn}</div>
                        <div className="text-[10px] text-slate-500">{item.category} · {item.unit}</div>
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-bold tabular-nums">{variance.qty}</td>
                      <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(variance.marketUnitPrice, lang)}</td>
                      <td className="py-2.5 px-2.5 text-center font-extrabold tabular-nums">{formatEGP(variance.actualUnitPrice, lang)}</td>
                      <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(variance.marketTotal, lang)}</td>
                      <td className="py-2.5 px-2.5 text-center font-extrabold tabular-nums">{formatEGP(variance.actualTotal, lang)}</td>
                      <td className="py-2.5 px-2.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-black tabular-nums ${
                            variance.exceedsThreshold && variance.status === 'overrun'
                              ? 'bg-[#BA1A24] text-white'
                              : variance.exceedsThreshold && variance.status === 'saving'
                                ? 'bg-[#1e4e8c] text-white'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {variance.exceedsThreshold && <AlertTriangle className="w-3 h-3" />}
                          {variance.variancePct > 0 ? '+' : ''}
                          {variance.variancePct}% ({formatEGP(variance.totalDiff, lang)})
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== 4. PURCHASES, SUPPLIER DUES & EXPENSES REPORT ==================== */}
      {subTab === 'purchases_expenses' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'إجمالي المشتريات والتوريدات' : 'Total Material Purchases'}
              value={formatEGP(purchasesSummary.total, lang)}
              subtitle={isAr ? `تم سداد ${formatEGP(purchasesSummary.paid, lang)}` : `Paid: ${formatEGP(purchasesSummary.paid, lang)}`}
              statusLabel={`${purchasesSummary.paidPct}% ${isAr ? 'مسدد' : 'Paid'}`}
              tone="navy"
              progressPct={purchasesSummary.paidPct}
              metaLeft={isAr ? `${filteredPurchases.length} أمر توريد` : `${filteredPurchases.length} orders`}
              metaRight={isAr ? `${purchasesSummary.byCat.length} فئة` : `${purchasesSummary.byCat.length} categories`}
              onClick={() => onNavigate('purchases')}
            />
            <AdminStatCard
              title={isAr ? 'مستحقات الموردين الآجلة' : 'Unpaid Supplier Payables'}
              value={formatEGP(purchasesSummary.unpaidTotal, lang)}
              subtitle={isAr ? `${purchasesSummary.unpaid.length} فاتورة بانتظار السداد` : `${purchasesSummary.unpaid.length} unpaid invoices`}
              statusLabel={purchasesSummary.unpaid.length === 0 ? (isAr ? 'خالص' : 'Clear') : (isAr ? 'مستحق' : 'Due')}
              tone={purchasesSummary.unpaid.length > 0 ? 'rose' : 'emerald'}
              progressPct={100 - purchasesSummary.paidPct}
              metaLeft={isAr ? `آجل: ${100 - purchasesSummary.paidPct}%` : `Unpaid: ${100 - purchasesSummary.paidPct}%`}
              metaRight={isAr ? `${purchasesSummary.unpaid.length} مورد` : `${purchasesSummary.unpaid.length} open`}
              onClick={() => onNavigate('purchases')}
            />
            <AdminStatCard
              title={isAr ? 'المنصرفات التشغيلية بالمواقع' : 'Operational Site Expenses'}
              value={formatEGP(expensesSummary.operational, lang)}
              subtitle={isAr ? `من إجمالي منصرفات ${formatEGP(expensesSummary.total, lang)}` : `Of ${formatEGP(expensesSummary.total, lang)} total`}
              statusLabel={`${expensesSummary.opPct}%`}
              tone="sky"
              progressPct={expensesSummary.opPct}
              metaLeft={isAr ? `${filteredExpenses.filter((e) => e.type === 'operational').length} سند` : `${filteredExpenses.filter((e) => e.type === 'operational').length} records`}
              metaRight={isAr ? 'تشغيل ومواقع' : 'Site Ops'}
              onClick={() => onNavigate('expenses')}
            />
            <AdminStatCard
              title={isAr ? 'المصروفات الإدارية والعمومية' : 'Admin & General Overhead'}
              value={formatEGP(expensesSummary.admin, lang)}
              subtitle={isAr ? `${expensesSummary.bySub.length} بند مصروفات مصنف` : `${expensesSummary.bySub.length} classified sub-items`}
              statusLabel={`${expensesSummary.adminPct}%`}
              tone="amber"
              progressPct={expensesSummary.adminPct}
              metaLeft={isAr ? `${filteredExpenses.length} إجمالي السجلات` : `${filteredExpenses.length} total logs`}
              metaRight={isAr ? 'إدارة ومكتب' : 'Admin HQ'}
              onClick={() => onNavigate('expenses')}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-3">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <ShoppingCart className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'توزيع المشتريات حسب الفئة' : 'Purchases by Category'}</span>
              </h3>
              {purchasesSummary.byCat.length === 0 ? (
                <p className="text-xs text-slate-500">{isAr ? 'لا توجد مشتريات في النطاق المحدد.' : 'No purchases in selected range.'}</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {purchasesSummary.byCat.map((c) => {
                    const pct = purchasesSummary.total > 0 ? Math.round((c.total / purchasesSummary.total) * 100) : 0;
                    return (
                      <div key={c.id}>
                        <div className="flex justify-between font-bold text-slate-700 mb-1">
                          <span>{c.label}</span>
                          <span className="tabular-nums">{formatEGP(c.total, lang)} ({pct}%)</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-[#1e4e8c] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-3">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-amber-600" />
                <span>{isAr ? 'توزيع المنصرفات حسب البند' : 'Expenses by Sub-Category'}</span>
              </h3>
              {expensesSummary.bySub.length === 0 ? (
                <p className="text-xs text-slate-500">{isAr ? 'لا توجد منصرفات في النطاق المحدد.' : 'No expenses in selected range.'}</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {expensesSummary.bySub.map((e) => {
                    const pct = expensesSummary.total > 0 ? Math.round((e.total / expensesSummary.total) * 100) : 0;
                    return (
                      <div key={e.label}>
                        <div className="flex justify-between font-bold text-slate-700 mb-1">
                          <span>{e.label}</span>
                          <span className="tabular-nums">{formatEGP(e.total, lang)} ({pct}%)</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Unpaid Supplier Invoices Aging Register */}
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0b2242]">{isAr ? 'تقرير مستحقات الموردين غير المسددة' : 'Unpaid Supplier Payables Report'}</h3>
              <button type="button" onClick={() => onNavigate('purchases')} className="text-xs font-extrabold text-[#1e4e8c] hover:underline cursor-pointer">
                {isAr ? 'فتح سجل المشتريات' : 'Open Purchases'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-[#0b2242] text-white font-extrabold">
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الصنف / المورد' : 'Item / Supplier'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'المشروع' : 'Project'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'الكمية × السعر' : 'Qty × Price'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'التاريخ' : 'Date'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'المستحق' : 'Amount Due'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchasesSummary.unpaid.length === 0 ? (
                    <tr><td colSpan={5} className="py-6 text-center text-emerald-700 font-bold">{isAr ? 'جميع فواتير المشتريات مسددة بالكامل.' : 'All supplier orders are paid.'}</td></tr>
                  ) : (
                    purchasesSummary.unpaid.map((p) => (
                      <tr key={p.id} className="bg-rose-50/40 hover:bg-rose-50">
                        <td className="py-2 px-3">
                          <div className="font-black text-[#0b2242]">{p.itemName}</div>
                          <div className="text-[11px] text-slate-500">{p.supplier}</div>
                        </td>
                        <td className="py-2 px-2.5 text-center">{projectNameById.get(p.projectId) || '—'}</td>
                        <td className="py-2 px-2.5 text-center tabular-nums">{p.qty} {p.unit} × {formatEGP(p.unitPrice, lang)}</td>
                        <td className="py-2 px-2.5 text-center tabular-nums">{p.date}</td>
                        <td className="py-2 px-2.5 text-center font-black text-[#BA1A24] tabular-nums">{formatEGP(purchaseTotal(p), lang)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== 5. LABOR, SHIFTS & PAYROLL REPORT ==================== */}
      {subTab === 'labor' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'إجمالي أيام العمل ومعدل الحضور' : 'Man-Days & Attendance Rate'}
              value={`${laborTotals.totalDays} ${isAr ? 'يوم' : 'days'}`}
              subtitle={isAr ? `معدل الانتظام: ${laborTotals.presencePct}% (${workers.length} عامل)` : `Presence: ${laborTotals.presencePct}% (${workers.length} crew)`}
              statusLabel={`${laborTotals.presencePct}%`}
              tone="navy"
              progressPct={laborTotals.presencePct}
              metaLeft={isAr ? `ساعات أساسية: ${laborTotals.totalRegHours}` : `Reg hrs: ${laborTotals.totalRegHours}`}
              metaRight={isAr ? `${shifts.length} وردية` : `${shifts.length} shifts`}
              onClick={() => onNavigate('labor')}
            />
            <AdminStatCard
              title={isAr ? 'ساعات العمل الإضافية (1.5x)' : 'Overtime Hours (1.5x Rate)'}
              value={`${laborTotals.totalOt} ${isAr ? 'ساعة' : 'hrs'}`}
              subtitle={isAr ? `نسبة الإضافي للأساسي: ${laborTotals.overtimeRatioPct}%` : `OT/Regular ratio: ${laborTotals.overtimeRatioPct}%`}
              statusLabel={laborTotals.overtimeRatioPct > 25 ? (isAr ? 'إضافي مرتفع' : 'High OT') : (isAr ? 'منضبط' : 'Controlled')}
              tone={laborTotals.overtimeRatioPct > 25 ? 'amber' : 'sky'}
              progressPct={laborTotals.overtimeRatioPct}
              metaLeft={isAr ? `أساسي: ${laborTotals.totalRegHours} س` : `Reg: ${laborTotals.totalRegHours}h`}
              metaRight="1.5x"
            />
            <AdminStatCard
              title={isAr ? 'إجمالي مستحقات الأجور' : 'Total Accrued Payroll'}
              value={formatEGP(laborTotals.totalEarned, lang)}
              subtitle={isAr ? `متوسط اليومية: ${workers.length > 0 ? formatEGP(Math.round(workers.reduce((s, w) => s + w.dailyRate, 0) / workers.length), lang) : '0'}` : `Avg rate: ${workers.length > 0 ? Math.round(workers.reduce((s, w) => s + w.dailyRate, 0) / workers.length) : 0}`}
              statusLabel={`${executiveTotals.totalSpent > 0 ? Math.round((laborTotals.totalEarned / executiveTotals.totalSpent) * 100) : 0}% ${isAr ? 'من الصرف' : 'of Spend'}`}
              tone="emerald"
              progressPct={executiveTotals.totalSpent > 0 ? Math.min(100, Math.round((laborTotals.totalEarned / executiveTotals.totalSpent) * 100)) : 0}
              metaLeft={isAr ? `إجمالي الصرف: ${formatEGP(executiveTotals.totalSpent, lang)}` : `Spend: ${formatEGP(executiveTotals.totalSpent, lang)}`}
              metaRight={isAr ? `${workers.length} عامل` : `${workers.length} crew`}
            />
            <AdminStatCard
              title={isAr ? 'الورديات المستخدمة بالمواقع' : 'Active Shift Coverage'}
              value={`${shiftBreakdown.filter((s) => s.manDays > 0).length} / ${shiftBreakdown.length}`}
              subtitle={isAr ? 'توزيع ساعات العمل عبر الورديات النهارية والليلية' : 'Distribution across day/night/split shifts'}
              statusLabel={isAr ? 'نظام الورديات' : 'Shifts'}
              tone="navy"
              progressPct={shiftBreakdown.length > 0 ? Math.round((shiftBreakdown.filter((s) => s.manDays > 0).length / shiftBreakdown.length) * 100) : 0}
              metaLeft={isAr ? `${laborTotals.totalDays} يوم عمل` : `${laborTotals.totalDays} man-days`}
              metaRight={isAr ? `${laborTotals.totalOt} س إضافي` : `${laborTotals.totalOt}h OT`}
            />
          </div>

          {shiftBreakdown.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {shiftBreakdown.map(({ shift, manDays, overtime, cost }) => (
                <div key={shift.id} className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-sm flex items-center justify-between">
                  <div>
                    <div className="font-black text-[#0b2242]">{isAr ? shift.nameAr : shift.nameEn}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {shift.startTime}–{shift.endTime} · +{shift.premiumPct}%
                    </div>
                  </div>
                  <div className="text-end tabular-nums">
                    <div className="font-black text-emerald-700">{formatEGP(cost, lang)}</div>
                    <div className="text-[11px] text-slate-500">{manDays} {isAr ? 'يوم' : 'd'} · {overtime}h OT</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-[#0b2242] text-white font-extrabold">
                    <th className="py-3 px-3 text-start">{isAr ? 'اسم العامل / الفني' : 'Worker Name'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'التخصص' : 'Trade'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'اليومية' : 'Daily Rate'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'أيام الحضور' : 'Days Worked'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'ساعات أساسية' : 'Reg Hrs'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'إضافي (1.5x)' : 'Overtime (hrs)'}</th>
                    <th className="py-3 px-2.5 text-center">{isAr ? 'إجمالي المستحق' : 'Total Earned'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {laborRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        {isAr ? 'لا توجد بيانات عمالة مسجلة.' : 'No workers logged.'}
                      </td>
                    </tr>
                  ) : (
                    laborRows.map((r) => (
                      <tr key={r.worker.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-black text-[#0b2242]">{r.worker.name}</td>
                        <td className="py-2.5 px-2.5 text-center">{r.worker.trade}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(r.worker.dailyRate, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center font-extrabold tabular-nums">{r.days}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{r.regularHours}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{r.overtime}</td>
                        <td className="py-2.5 px-2.5 text-center font-black text-emerald-700 tabular-nums">{formatEGP(r.earned, lang)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== 6. SITE QUALITY (WIR/RFI/NCR) & DRAWINGS REPORT ==================== */}
      {subTab === 'site_quality' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'اعتماد طلبات الفحص WIR' : 'WIR Inspection Approvals'}
              value={`${siteMetrics.wirApprovalPct}%`}
              subtitle={isAr ? `${siteMetrics.byType.wir} طلب WIR · ${siteMetrics.byType.rfi} استفسار RFI` : `${siteMetrics.byType.wir} WIR · ${siteMetrics.byType.rfi} RFI`}
              statusLabel={siteMetrics.wirApprovalPct >= 80 ? (isAr ? 'جودة معتمدة' : 'Passed') : (isAr ? 'قيد المراجعة' : 'Review')}
              tone={siteMetrics.wirApprovalPct >= 80 ? 'emerald' : 'amber'}
              progressPct={siteMetrics.wirApprovalPct}
              metaLeft={isAr ? `تقارير يومية: ${siteMetrics.byType.daily}` : `Daily: ${siteMetrics.byType.daily}`}
              metaRight={isAr ? `الإجمالي: ${siteMetrics.totalLogs}` : `Total: ${siteMetrics.totalLogs}`}
              onClick={() => onNavigate('site')}
            />
            <AdminStatCard
              title={isAr ? 'إغلاق ملاحظات الجودة NCR' : 'NCR Defect Closure Rate'}
              value={`${siteMetrics.ncrClosurePct}%`}
              subtitle={isAr ? `${siteMetrics.ncrCount} تقرير عدم مطابقة · ${siteMetrics.byStatus.rejected} مرفوض` : `${siteMetrics.ncrCount} NCRs · ${siteMetrics.byStatus.rejected} rejected`}
              statusLabel={siteMetrics.ncrCount === 0 ? (isAr ? 'صفر مخالفات' : 'Zero NCR') : (isAr ? `${siteMetrics.byStatus.open} مفتوح` : `${siteMetrics.byStatus.open} Open`)}
              tone={siteMetrics.ncrCount > 0 && siteMetrics.ncrClosurePct < 100 ? 'rose' : 'emerald'}
              progressPct={siteMetrics.ncrClosurePct}
              metaLeft={isAr ? `مفتوح: ${siteMetrics.byStatus.open}` : `Open: ${siteMetrics.byStatus.open}`}
              metaRight={isAr ? `مغلق: ${siteMetrics.byStatus.closed}` : `Closed: ${siteMetrics.byStatus.closed}`}
            />
            <AdminStatCard
              title={isAr ? 'اعتماد المخططات الهندسية (AFC)' : 'Approved Engineering Drawings'}
              value={`${siteMetrics.drawingsApprovedPct}%`}
              subtitle={isAr ? `${siteMetrics.drawingStats.approved} معتمد من أصل ${siteMetrics.drawingStats.total} مخطط` : `${siteMetrics.drawingStats.approved} approved of ${siteMetrics.drawingStats.total}`}
              statusLabel={siteMetrics.drawingsApprovedPct >= 75 ? (isAr ? 'جاهز للتنفيذ' : 'AFC Ready') : (isAr ? 'مراجعة' : 'In Review')}
              tone="sky"
              progressPct={siteMetrics.drawingsApprovedPct}
              metaLeft={isAr ? `مراجعة: ${siteMetrics.drawingStats.review}` : `Review: ${siteMetrics.drawingStats.review}`}
              metaRight={isAr ? `تعديل: ${siteMetrics.drawingStats.revision}` : `Revision: ${siteMetrics.drawingStats.revision}`}
              onClick={() => onNavigate('drawings')}
            />
            <AdminStatCard
              title={isAr ? 'توثيق مراحل التنفيذ المعتمدة' : 'Contracting Phase Sign-Offs'}
              value={`${siteMetrics.byStatus.approved + siteMetrics.byStatus.closed} / ${siteMetrics.totalLogs}`}
              subtitle={isAr ? `عبر ${phaseBreakdown.filter((p) => p.total > 0).length} مرحلة مقاولة نشطة` : `Across ${phaseBreakdown.filter((p) => p.total > 0).length} active phases`}
              statusLabel={isAr ? 'استلام مراحل' : 'Phase QA'}
              tone="navy"
              progressPct={siteMetrics.totalLogs > 0 ? Math.round(((siteMetrics.byStatus.approved + siteMetrics.byStatus.closed) / siteMetrics.totalLogs) * 100) : 100}
              metaLeft={isAr ? `معتمد: ${siteMetrics.byStatus.approved}` : `Approved: ${siteMetrics.byStatus.approved}`}
              metaRight={isAr ? `مفتوح: ${siteMetrics.byStatus.open}` : `Open: ${siteMetrics.byStatus.open}`}
            />
          </div>

          {/* Contracting Phases & Drawings Disciplines */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-2.5">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'توزيع سجلات الجودة حسب مرحلة التنفيذ' : 'Site QA Logs by Construction Phase'}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {phaseBreakdown.map((ph) => (
                  <div key={ph.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between">
                    <span className="font-bold text-[#0b2242]">{ph.label}</span>
                    <span className="tabular-nums font-extrabold text-slate-600">
                      {ph.approved}/{ph.total} {isAr ? 'معتمد' : 'ok'}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-2.5">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'المخططات الهندسية حسب التخصص' : 'Engineering Drawings by Discipline'}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DRAWING_DISCIPLINES.map((disc) => {
                  const list = filteredDrawings.filter((d) => d.discipline === disc.id);
                  const app = list.filter((d) => d.status === 'approved').length;
                  return (
                    <div key={disc.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between">
                      <span className="font-bold text-[#0b2242]">{isAr ? disc.ar : disc.en}</span>
                      <span className="tabular-nums font-extrabold text-slate-600">
                        {app}/{list.length}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Site Logs Table */}
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0b2242]">{isAr ? 'سجل تقارير الموقع والمطابقة (Daily / WIR / RFI / NCR)' : 'Detailed Site Quality & Inspection Register'}</h3>
              <button type="button" onClick={() => onNavigate('site')} className="text-xs font-extrabold text-[#1e4e8c] hover:underline cursor-pointer">
                {isAr ? 'فتح إدارة الموقع' : 'Open Site Logs'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-[#0b2242] text-white font-extrabold">
                    <th className="py-2.5 px-3 text-start">{isAr ? 'المرجع والعنوان' : 'Ref & Title'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'المشروع' : 'Project'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'التاريخ' : 'Date'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSiteLogs.length === 0 ? (
                    <tr><td colSpan={5} className="py-6 text-center text-slate-500">{isAr ? 'لا توجد سجلات موقع.' : 'No site logs.'}</td></tr>
                  ) : (
                    filteredSiteLogs.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3">
                          <div className="font-black text-[#0b2242]">{l.refNo} · {l.title}</div>
                          {l.inspector && <div className="text-[11px] text-slate-500">{l.inspector}</div>}
                        </td>
                        <td className="py-2 px-2.5 text-center uppercase font-black">{l.type}</td>
                        <td className="py-2 px-2.5 text-center">{projectNameById.get(l.projectId) || '—'}</td>
                        <td className="py-2 px-2.5 text-center tabular-nums">{l.date}</td>
                        <td className="py-2 px-2.5 text-center">
                          <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-black ${
                            l.status === 'approved' || l.status === 'closed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : l.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}>
                            {l.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== 7. CONTRACTS, WOODWORK & FINISHING MATERIALS REPORT ==================== */}
      {subTab === 'contracts_materials' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'الالتزام بعقود المقاولين والتوريدات' : 'Contract & Supply Compliance'}
              value={`${siteMetrics.contractCompliancePct}%`}
              subtitle={isAr ? `${contractors.length} مقاول ومورد · ${contractorAlerts.activeCount} ساري` : `${contractors.length} partners · ${contractorAlerts.activeCount} active`}
              statusLabel={contractorAlerts.expiredCount > 0 ? (isAr ? `${contractorAlerts.expiredCount} منتهي` : `${contractorAlerts.expiredCount} Expired`) : (isAr ? 'منتظم' : 'Active')}
              tone={contractorAlerts.expiredCount > 0 ? 'rose' : contractorAlerts.urgentCount > 0 ? 'amber' : 'emerald'}
              progressPct={siteMetrics.contractCompliancePct}
              metaLeft={isAr ? `عاجل: ${contractorAlerts.urgentCount}` : `Urgent: ${contractorAlerts.urgentCount}`}
              metaRight={isAr ? `حرج: ${contractorAlerts.criticalCount}` : `Critical: ${contractorAlerts.criticalCount}`}
              onClick={() => onNavigate('contractors')}
            />
            <AdminStatCard
              title={isAr ? 'كتالوج الأخشاب والوكلاء المعتمدين' : 'Timber & Agents Catalog'}
              value={`${woodCatalogList.length} ${isAr ? 'صنف' : 'SKUs'}`}
              subtitle={isAr ? `${DEFAULT_WOOD_AGENTS.length} شركات وكيلة في مصر بأفضل سعر وجودة` : `${DEFAULT_WOOD_AGENTS.length} verified agents`}
              statusLabel={isAr ? 'النجارة والأخشاب' : 'Woodwork'}
              tone="navy"
              metaLeft={isAr ? `أعلى جودة: ${woodCatalogList.filter((w) => w.qualityTier === 'premium').length}` : `Premium: ${woodCatalogList.filter((w) => w.qualityTier === 'premium').length}`}
              metaRight={isAr ? `مقاوم رطوبة: ${woodCatalogList.filter((w) => w.moistureResistant).length}` : `Moisture-res: ${woodCatalogList.filter((w) => w.moistureResistant).length}`}
              onClick={() => onNavigate('woodwork')}
            />
            <AdminStatCard
              title={isAr ? 'دليل الدهانات والأقمشة' : 'Paints & Fabrics Library'}
              value={`${DEFAULT_PAINT_COLORS.length + DEFAULT_FABRICS.length} ${isAr ? 'مواصفة' : 'Specs'}`}
              subtitle={isAr ? `${DEFAULT_PAINT_COLORS.length} كود دهان · ${DEFAULT_FABRICS.length} خامة تنجيد وستائر` : `${DEFAULT_PAINT_COLORS.length} paints · ${DEFAULT_FABRICS.length} fabrics`}
              statusLabel={isAr ? 'مواصفات التشطيب' : 'Finishing'}
              tone="sky"
              metaLeft={isAr ? `دهانات: ${DEFAULT_PAINT_COLORS.length}` : `Paints: ${DEFAULT_PAINT_COLORS.length}`}
              metaRight={isAr ? `أقمشة: ${DEFAULT_FABRICS.length}` : `Fabrics: ${DEFAULT_FABRICS.length}`}
              onClick={() => onNavigate('specs')}
            />
            <AdminStatCard
              title={isAr ? 'مقاطع الكابلات والقواطع الكهربائية' : 'Electrical Cable Standards'}
              value={`${DEFAULT_ELECTRICAL_SPECS.cableGuides.length} ${isAr ? 'مقطع' : 'Sizes'}`}
              subtitle={isAr ? 'جداول أحمال 220V / 380V وتردد 50Hz القياسي' : '220V / 380V & 50Hz engineering guide'}
              statusLabel="IEC / EGP"
              tone="amber"
              metaLeft={`${isAr ? 'أقصى أمبير' : 'Max A'}: ${Math.max(...DEFAULT_ELECTRICAL_SPECS.cableGuides.map((c) => c.maxCurrentA))}A`}
              metaRight={`${isAr ? 'أقصى مقطع' : 'Max'}: ${Math.max(...DEFAULT_ELECTRICAL_SPECS.cableGuides.map((c) => c.crossSectionMm2))} mm²`}
              onClick={() => onNavigate('specs')}
            />
          </div>

          {contractorAlerts.alerts.length > 0 && (
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#BA1A24]" />
                  <span>{isAr ? 'جدول مواعيد عقود المقاولين والتوريدات' : 'Contractor & Supply Expiry Schedule'}</span>
                </h3>
                <button type="button" onClick={() => onNavigate('contractors')} className="text-xs font-extrabold text-[#1e4e8c] hover:underline cursor-pointer">
                  {isAr ? 'دليل المقاولين' : 'Open Contractors'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start border-collapse">
                  <thead>
                    <tr className="bg-[#0b2242] text-white font-extrabold">
                      <th className="py-3 px-3 text-start">{isAr ? 'المقاول / المورد' : 'Contractor / Supplier'}</th>
                      <th className="py-3 px-2.5 text-center">{isAr ? 'النوع' : 'Kind'}</th>
                      <th className="py-3 px-2.5 text-center">{isAr ? 'تاريخ الانتهاء' : 'End Date'}</th>
                      <th className="py-3 px-2.5 text-center">{isAr ? 'المتبقي (أيام)' : 'Days Left'}</th>
                      <th className="py-3 px-2.5 text-center">{isAr ? 'الحالة' : 'Severity'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {contractorAlerts.alerts.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 px-3 font-black text-[#0b2242]">{a.contractorName}</td>
                        <td className="py-2.5 px-2.5 text-center">
                          {a.kind === 'contract' ? (isAr ? 'عقد مقاولة' : 'Contract') : (isAr ? 'توريد' : 'Supply')}
                        </td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{a.endDate}</td>
                        <td className="py-2.5 px-2.5 text-center font-extrabold tabular-nums">{a.daysRemaining}</td>
                        <td className="py-2.5 px-2.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black ${
                              a.severity === 'expired'
                                ? 'bg-[#BA1A24] text-white'
                                : a.severity === 'critical'
                                  ? 'bg-rose-100 text-rose-900'
                                  : a.severity === 'upcoming'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {a.severity === 'active' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                            {a.severity}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== 8. MONTHLY LEDGER & SECURITY AUDIT REPORT ==================== */}
      {subTab === 'ledger_audit' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <AdminStatCard
              title={isAr ? 'تشفير البيانات وحماية الدخول' : 'Vault Encryption & Lock Policy'}
              value={securityMetrics.encrypted ? 'AES-256-GCM' : (isAr ? 'حماية PIN نشطة' : 'PIN Lock Active')}
              subtitle={isAr ? `قفل تلقائي كل ${security?.securitySettings.autoLockMinutes || 15} دقيقة` : `Auto-lock ${security?.securitySettings.autoLockMinutes || 15}m`}
              statusLabel={securityMetrics.lockEnabled ? (isAr ? 'مؤمّن' : 'Locked') : (isAr ? 'مفتوح' : 'Unlocked')}
              tone={securityMetrics.encrypted ? 'emerald' : 'sky'}
              progressPct={securityMetrics.encrypted ? 100 : 60}
              metaLeft="PBKDF2-SHA256"
              metaRight={securityMetrics.lockEnabled ? (isAr ? 'قفل البدء مفعل' : 'Startup Lock ON') : 'OFF'}
              onClick={() => onNavigate('security')}
            />
            <AdminStatCard
              title={isAr ? 'حسابات المستخدمين والصلاحيات' : 'Active Accounts & RBAC'}
              value={`${securityMetrics.activeUsers} / ${securityMetrics.usersCount}`}
              subtitle={isAr ? `${securityMetrics.logs.length} حدث مسجل في سجل التدقيق` : `${securityMetrics.logs.length} audit events`}
              statusLabel={`${securityMetrics.activePct}% ${isAr ? 'نشط' : 'Active'}`}
              tone="navy"
              progressPct={securityMetrics.activePct}
              metaLeft={isAr ? `حد المحاولات: ${security?.securitySettings.failedAttemptsLimit || 5}` : `Max tries: ${security?.securitySettings.failedAttemptsLimit || 5}`}
              metaRight={isAr ? 'إدارة الصلاحيات' : 'RBAC'}
              onClick={() => onNavigate('security')}
            />
            <AdminStatCard
              title={isAr ? 'دفتر الأستاذ المالي الشهري' : 'Monthly Ledger Periods'}
              value={`${monthlyLedger.length} ${isAr ? 'أشهر' : 'months'}`}
              subtitle={isAr ? `${monthlyLedger.reduce((s, m) => s + m.txCount, 0)} قيد مالي مرصود` : `${monthlyLedger.reduce((s, m) => s + m.txCount, 0)} ledger entries`}
              statusLabel={executiveTotals.netBalance >= 0 ? (isAr ? 'فائض' : 'Surplus') : (isAr ? 'عجز' : 'Deficit')}
              tone={executiveTotals.netBalance >= 0 ? 'emerald' : 'rose'}
              metaLeft={isAr ? `دخل: ${formatEGP(executiveTotals.paymentsReceived, lang)}` : `In: ${formatEGP(executiveTotals.paymentsReceived, lang)}`}
              metaRight={isAr ? `صرف: ${formatEGP(executiveTotals.totalSpent, lang)}` : `Out: ${formatEGP(executiveTotals.totalSpent, lang)}`}
            />
            <AdminStatCard
              title={isAr ? 'بنود المخاطر المفتوحة للمتابعة' : 'Open Administrative Alerts'}
              value={`${purchasesSummary.unpaid.length + contractorAlerts.expiredCount + boqReportSummary.overrunCount + siteMetrics.byStatus.open}`}
              subtitle={isAr ? `بنود BOQ>10%: ${boqReportSummary.overrunCount} · فواتير آجلة: ${purchasesSummary.unpaid.length}` : `BOQ>10%: ${boqReportSummary.overrunCount} · Unpaid: ${purchasesSummary.unpaid.length}`}
              statusLabel={purchasesSummary.unpaid.length + contractorAlerts.expiredCount + boqReportSummary.overrunCount === 0 ? (isAr ? 'مستقر' : 'Clear') : (isAr ? 'يتطلب إجراء' : 'Review')}
              tone={purchasesSummary.unpaid.length + contractorAlerts.expiredCount + boqReportSummary.overrunCount > 0 ? 'rose' : 'emerald'}
              metaLeft={isAr ? `عقود منتهية: ${contractorAlerts.expiredCount}` : `Expired contracts: ${contractorAlerts.expiredCount}`}
              metaRight={isAr ? `ملاحظات موقع: ${siteMetrics.byStatus.open}` : `Site open: ${siteMetrics.byStatus.open}`}
            />
          </div>

          {/* Monthly Financial Ledger Table */}
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <FileBarChart2 className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'دفتر الأستاذ المالي الشهري (Monthly Cashflow Ledger)' : 'Monthly Financial Cashflow Ledger'}</span>
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-[#0b2242] text-white font-extrabold">
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الشهر' : 'Month'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'التحصيلات' : 'Income'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'المشتريات' : 'Purchases'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'العمالة' : 'Labor'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'المنصرفات' : 'Expenses'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'إجمالي الصرف' : 'Outflow'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'الصافي الشهري' : 'Net'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'العمليات' : 'Tx'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyLedger.length === 0 ? (
                    <tr><td colSpan={8} className="py-6 text-center text-slate-500">{isAr ? 'لا توجد قيود مالية في النطاق المحدد.' : 'No ledger rows.'}</td></tr>
                  ) : (
                    monthlyLedger.map((m) => (
                      <tr key={m.month} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-black text-[#0b2242] tabular-nums">{m.month}</td>
                        <td className="py-2.5 px-2.5 text-center font-extrabold text-emerald-700 tabular-nums">{formatEGP(m.income, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(m.purchases, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(m.labor, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{formatEGP(m.expenses, lang)}</td>
                        <td className="py-2.5 px-2.5 text-center font-bold text-[#0b2242] tabular-nums">{formatEGP(m.totalOutflow, lang)}</td>
                        <td className={`py-2.5 px-2.5 text-center font-black tabular-nums ${m.netCashflow >= 0 ? 'text-emerald-700' : 'text-[#BA1A24]'}`}>
                          {formatEGP(m.netCashflow, lang)}
                        </td>
                        <td className="py-2.5 px-2.5 text-center tabular-nums">{m.txCount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Security Audit Trail Table */}
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>{isAr ? 'سجل التدقيق الأمني وحركات النظام' : 'System Security & Operations Audit Trail'}</span>
              </h3>
              <button type="button" onClick={() => onNavigate('security')} className="text-xs font-extrabold text-[#1e4e8c] hover:underline cursor-pointer">
                {isAr ? 'إدارة الأمن' : 'Security Center'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-[#0b2242] text-white font-extrabold">
                    <th className="py-2.5 px-3 text-start">{isAr ? 'المستخدم / الحدث' : 'User / Action'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'التفاصيل' : 'Details'}</th>
                    <th className="py-2.5 px-2.5 text-center">{isAr ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {securityMetrics.logs.length === 0 ? (
                    <tr><td colSpan={3} className="py-6 text-center text-slate-500">{isAr ? 'لا توجد أحداث مسجلة.' : 'No audit logs.'}</td></tr>
                  ) : (
                    securityMetrics.logs.slice(0, 15).map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3">
                          <div className="font-black text-[#0b2242]">{log.username}</div>
                          <div className="text-[11px] text-slate-500">{log.action}</div>
                        </td>
                        <td className="py-2 px-3 text-slate-700">{isAr ? log.detailsAr : log.detailsEn}</td>
                        <td className="py-2 px-2.5 text-center">
                          <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-black ${
                            log.status === 'success'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.status === 'warning'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}>
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
