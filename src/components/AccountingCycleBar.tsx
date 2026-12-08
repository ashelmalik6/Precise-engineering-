import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  HardHat,
  Receipt,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import type { AppState, Lang, PaymentStage, TabId } from '../types';
import { calculateProjectFinancials, formatEGP } from '../utils/calculations';

export const PAYMENT_STAGE_OPTIONS: Array<{
  id: PaymentStage;
  ar: string;
  en: string;
  shortAr: string;
  shortEn: string;
}> = [
  {
    id: 'advance',
    ar: 'دفعة مقدمة / تمويل افتتاحي للمشروع',
    en: 'Advance Deposit / Opening Funding',
    shortAr: 'دفعة مقدمة',
    shortEn: 'Advance',
  },
  {
    id: 'full_project',
    ar: 'استلام مبلغ المشروع بالكامل',
    en: 'Full Project Contract Amount',
    shortAr: 'مبلغ المشروع بالكامل',
    shortEn: 'Full Contract',
  },
  {
    id: 'progress',
    ar: 'دفعة جارية / مستخلص مرحلي',
    en: 'Progress / Milestone Payment',
    shortAr: 'دفعة جارية',
    shortEn: 'Progress',
  },
  {
    id: 'final',
    ar: 'دفعة تسوية ختامية',
    en: 'Final Settlement Payment',
    shortAr: 'تسوية ختامية',
    shortEn: 'Final',
  },
];

export function getPaymentStageLabel(stage: PaymentStage | undefined, lang: Lang, short = false): string {
  const found = PAYMENT_STAGE_OPTIONS.find((o) => o.id === (stage || 'advance')) || PAYMENT_STAGE_OPTIONS[0];
  if (short) return lang === 'ar' ? found.shortAr : found.shortEn;
  return lang === 'ar' ? found.ar : found.en;
}

interface AccountingCycleBarProps {
  state: AppState;
  variant: 'dashboard' | 'guard';
  activeStep?: 'payments' | 'purchases' | 'labor' | 'expenses' | 'invoice';
  projectId?: string;
  onNavigate: (tab: TabId) => void;
}

export const AccountingCycleBar: React.FC<AccountingCycleBarProps> = ({
  state,
  variant,
  activeStep,
  projectId = '',
  onNavigate,
}) => {
  const { projects, purchases, attendance, workers, shifts, expenses, payments, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';
  const FlowArrow = isAr ? ArrowLeft : ArrowRight;

  const targetProject = projectId ? projects.find((p) => p.id === projectId) : undefined;
  const targetBudget = targetProject
    ? targetProject.budget
    : projects.reduce((s, p) => s + (Number(p.budget) || 0), 0);

  const fin = calculateProjectFinancials(
    targetProject ? targetProject.id : '',
    targetBudget,
    purchases,
    attendance,
    workers,
    shifts,
    expenses,
    payments
  );

  if (variant === 'guard') {
    const needsFundingAlert = fin.paymentsReceived <= 0;
    const isOverdrawn = fin.paymentsReceived > 0 && fin.netBalance < 0;
    const scopeLabel = targetProject
      ? targetProject.name
      : isAr
        ? 'إجمالي المشروعات'
        : 'All Projects';

    return (
      <section
        data-testid="accounting-cycle-guard"
        className={`rounded-2xl border p-4 shadow-sm space-y-3 ${
          needsFundingAlert
            ? 'bg-amber-50/75 border-amber-300'
            : isOverdrawn
              ? 'bg-rose-50/75 border-rose-300'
              : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {needsFundingAlert || isOverdrawn ? (
              <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${isOverdrawn ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                <AlertTriangle className="w-4 h-4" />
              </span>
            ) : (
              <span className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            )}
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-[#0b2242]">
                {needsFundingAlert
                  ? isAr
                    ? `الدورة المحاسبية (${scopeLabel}): لم يتم تسجيل دفعة مقدمة أو مبلغ المشروع بعد`
                    : `Accounting Cycle (${scopeLabel}): No advance deposit or project funding recorded yet`
                  : isOverdrawn
                    ? isAr
                      ? `تنبيه سيولة (${scopeLabel}): إجمالي الصرف تجاوز الدفعيات المستلمة`
                      : `Liquidity Alert (${scopeLabel}): Total spending exceeds payments received`
                    : isAr
                      ? `رصيد الدورة المحاسبية (${scopeLabel}): التمويل يغطي الصرف الحالي`
                      : `Accounting Cycle Balance (${scopeLabel}): Funding covers current spending`}
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {needsFundingAlert
                  ? isAr
                    ? 'وفق الترتيب المحاسبي، ابدأ باستلام الدفعة المقدمة أو مبلغ المشروع أولاً ثم سجّل المشتريات والعمالة والمنصرفات.'
                    : 'Following standard accounting order, record the opening advance/project deposit first before logging purchases, labor, or expenses.'
                  : isOverdrawn
                    ? isAr
                      ? `العجز الحالي ${formatEGP(Math.abs(fin.netBalance), lang)} — يُنصح بتحصيل دفعة جديدة أو مراجعة القيود وتصحيحها.`
                      : `Current deficit is ${formatEGP(Math.abs(fin.netBalance), lang)} — record a new client payment or review entries.`
                    : isAr
                      ? 'الخطوة 1 (استلام الدفعة) ← الخطوة 2 (المشتريات والتجهيز) ← الخطوة 3 (العمالة) ← الخطوة 4 (المنصرفات) ← الخطوة 5 (الفواتير).'
                      : 'Step 1 (Payments In) → Step 2 (Purchases) → Step 3 (Labor) → Step 4 (Expenses) → Step 5 (Invoices).'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="go-record-advance-btn"
            onClick={() => onNavigate('payments')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold shrink-0 cursor-pointer transition ${
              needsFundingAlert || isOverdrawn
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm'
                : 'border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>
              {needsFundingAlert
                ? isAr
                  ? '1. تسجيل دفعة / مقدم أولاً'
                  : '1. Record Advance First'
                : isAr
                  ? 'تسجيل دفعة جديدة'
                  : 'Log New Payment'}
            </span>
          </button>
        </div>

        {/* Crisp 4-column Cash-Cycle Numbers Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-slate-200/80 text-xs">
          <div className="rounded-lg bg-white/90 border border-emerald-200/80 px-3 py-2">
            <div className="text-[10px] font-bold text-emerald-700">
              {isAr ? '1. الدفعيات والمقدم المستلم' : '1. Payments Received'}
            </div>
            <div className="font-black text-emerald-800 tabular-nums mt-0.5">
              {formatEGP(fin.paymentsReceived, lang)}
            </div>
          </div>
          <div className="rounded-lg bg-white/90 border border-slate-200/80 px-3 py-2">
            <div className="text-[10px] font-bold text-slate-500">
              {isAr ? '2-4. إجمالي الصرف الفعلي' : '2-4. Total Actual Spend'}
            </div>
            <div className="font-black text-[#0b2242] tabular-nums mt-0.5">
              {formatEGP(fin.totalSpent, lang)}
            </div>
          </div>
          <div className="rounded-lg bg-white/90 border border-slate-200/80 px-3 py-2">
            <div className="text-[10px] font-bold text-slate-500">
              {isAr ? 'تفصيل الصرف' : 'Spend Breakdown'}
            </div>
            <div className="text-[11px] font-bold text-slate-700 tabular-nums mt-0.5 truncate">
              {isAr
                ? `مشتريات ${formatEGP(fin.purchases, lang)} · عمالة ${formatEGP(fin.labor, lang)} · منصرفات ${formatEGP(fin.expenses, lang)}`
                : `Pur ${formatEGP(fin.purchases, lang)} · Lab ${formatEGP(fin.labor, lang)} · Exp ${formatEGP(fin.expenses, lang)}`}
            </div>
          </div>
          <div
            className={`rounded-lg border px-3 py-2 ${
              fin.netBalance >= 0
                ? 'bg-white/90 border-sky-200 text-[#0b2242]'
                : 'bg-rose-100/70 border-rose-300 text-rose-800'
            }`}
          >
            <div className="text-[10px] font-bold text-slate-600">
              {isAr ? 'الرصيد المتاح للصرف' : 'Available Cash Balance'}
            </div>
            <div className="font-black tabular-nums mt-0.5">{formatEGP(fin.netBalance, lang)}</div>
          </div>
        </div>
      </section>
    );
  }

  // Dashboard full 5-step Accounting Cycle Flow Bar
  const steps: Array<{
    stepNo: string;
    id: 'payments' | 'purchases' | 'labor' | 'expenses' | 'invoice';
    titleAr: string;
    titleEn: string;
    subAr: string;
    subEn: string;
    amount: number;
    amountClass: string;
    accentBorder: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      stepNo: '01',
      id: 'payments',
      titleAr: 'استلام الدفعيات والمقدم',
      titleEn: 'Receive Advance / Payments',
      subAr: `${payments.length} سند قبض · بداية الدورة`,
      subEn: `${payments.length} receipt(s) · Cycle Start`,
      amount: fin.paymentsReceived,
      amountClass: 'text-emerald-700',
      accentBorder: 'border-emerald-300 bg-emerald-50/40',
      icon: Receipt,
    },
    {
      stepNo: '02',
      id: 'purchases',
      titleAr: 'المشتريات والتجهيز',
      titleEn: 'Purchases & Mobilization',
      subAr: `${purchases.length} توريد خامات`,
      subEn: `${purchases.length} material order(s)`,
      amount: fin.purchases,
      amountClass: 'text-[#0b2242]',
      accentBorder: 'border-slate-200 bg-slate-50/60',
      icon: ShoppingCart,
    },
    {
      stepNo: '03',
      id: 'labor',
      titleAr: 'العمال والأجور',
      titleEn: 'Labor & Shifts',
      subAr: `${fin.manDays} يوم عمل (Man-Days)`,
      subEn: `${fin.manDays} Man-Days logged`,
      amount: fin.labor,
      amountClass: 'text-[#1e4e8c]',
      accentBorder: 'border-slate-200 bg-slate-50/60',
      icon: HardHat,
    },
    {
      stepNo: '04',
      id: 'expenses',
      titleAr: 'المنصرفات والتشغيل',
      titleEn: 'Operational & Admin Spend',
      subAr: `${expenses.length} قيد مصروف`,
      subEn: `${expenses.length} expense entry(ies)`,
      amount: fin.expenses,
      amountClass: 'text-amber-700',
      accentBorder: 'border-slate-200 bg-slate-50/60',
      icon: Wallet,
    },
    {
      stepNo: '05',
      id: 'invoice',
      titleAr: 'المستخلصات والرصيد الصافي',
      titleEn: 'Invoices & Net Balance',
      subAr: `${state.savedInvoices.length} مستند محفوظ`,
      subEn: `${state.savedInvoices.length} saved document(s)`,
      amount: fin.netBalance,
      amountClass: fin.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700',
      accentBorder: fin.netBalance >= 0 ? 'border-sky-200 bg-sky-50/45' : 'border-rose-200 bg-rose-50/45',
      icon: FileText,
    },
  ];

  return (
    <section
      data-testid="accounting-cycle-dashboard"
      className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div>
          <h3 className="text-sm sm:text-base font-black text-[#0b2242]">
            {isAr
              ? 'الدورة المحاسبية للمشروعات (بالترتيب المحاسبي المعتمد)'
              : 'Project Accounting Cycle (Standard Financial Sequence)'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? '1. استلام الدفعة المقدمة أو مبلغ المشروع أولاً ← 2. المشتريات والتجهيز ← 3. العمال والأجور ← 4. المنصرفات ← 5. المستخلصات والتسوية (مع دعم التعديل والتصحيح في كل مرحلة)'
              : '1. Receive Advance/Project Funding First → 2. Purchases → 3. Labor → 4. Expenses → 5. Invoicing & Net Settlement (with full edit & correction support)'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('payments')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer shrink-0"
        >
          <Receipt className="w-3.5 h-3.5" />
          <span>{isAr ? 'ابدأ بتسجيل الدفعة / المقدم' : 'Start: Record Advance'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {steps.map((st, idx) => {
          const Icon = st.icon;
          const isCurrent = activeStep === st.id;
          return (
            <button
              key={st.id}
              type="button"
              data-testid={`cycle-step-${st.id}`}
              onClick={() => onNavigate(st.id)}
              className={`group relative text-start rounded-xl border p-3.5 transition cursor-pointer hover:border-[#2b6bb0] ${
                isCurrent ? 'ring-2 ring-[#2b6bb0] border-[#2b6bb0] bg-sky-50/40' : st.accentBorder
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-[#1e4e8c] tabular-nums">
                  {isAr ? `مرحلة ${st.stepNo}` : `STEP ${st.stepNo}`}
                </span>
                <div className="flex items-center gap-1 text-slate-400">
                  <span className="w-7 h-7 rounded-full bg-white border border-slate-200 text-[#0b2242] flex items-center justify-center shrink-0 shadow-xs">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  {idx < steps.length - 1 && (
                    <FlowArrow className="w-3.5 h-3.5 hidden lg:inline text-slate-400 group-hover:text-[#1e4e8c]" />
                  )}
                </div>
              </div>
              <div className="text-xs sm:text-sm font-black text-[#0b2242] mt-1.5 leading-snug">
                {isAr ? st.titleAr : st.titleEn}
              </div>
              <div className={`text-base font-black tabular-nums mt-1.5 ${st.amountClass}`}>
                {formatEGP(st.amount, lang)}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1 truncate">
                {isAr ? st.subAr : st.subEn}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
