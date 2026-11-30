import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  Download,
  Eye,
  FileCheck2,
  Paperclip,
  Pencil,
  PieChart as PieChartIcon,
  Plus,
  Trash2,
  TrendingUp,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EXPENSE_SUBCATS } from '../data/defaults';
import type { AppState, Expense, ExpenseType, SystemSettings, TabId, VoucherPayload } from '../types';
import {
  buildExpenseAnalytics,
  downloadCSV,
  formatCountdown,
  formatEGP,
  getEgyptDateISO,
} from '../utils/calculations';
import { readFileAsDataUrl, uid, type UploadedFilePayload } from '../utils/fileHelpers';
import { AccountingCycleBar } from './AccountingCycleBar';
import { ReceiptField } from './ReceiptField';

const CATEGORY_CHART_COLORS = [
  '#0b2242',
  '#2b6bb0',
  '#d97706',
  '#0f766e',
  '#64748b',
  '#1e4e8c',
  '#b45309',
  '#0369a1',
  '#475569',
  '#0284c7',
];

interface ExpensesViewProps {
  state: AppState;
  nowMs: number;
  onAddExpense: (expense: Expense) => void;
  onUpdateExpense: (id: string, patch: Partial<Expense>) => void;
  onAttachReceipt: (id: string, payload: UploadedFilePayload) => void;
  onDeleteExpense: (id: string) => void;
  onNavigate: (tab: TabId) => void;
  onUpdateSettings: (patch: Partial<SystemSettings>) => void;
  onTriggerReminderNow: () => void;
  onSnoozeReminder: () => void;
  onOpenVoucher: (voucher: VoucherPayload) => void;
  onOpenLightbox: (src: string, title: string, type: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function expenseToVoucher(exp: Expense, index: number, subCatLabel: string, lang: 'ar' | 'en'): VoucherPayload {
  const isAr = lang === 'ar';
  const year = (exp.date || getEgyptDateISO()).slice(0, 4);
  const voucherNo = `PV-${year}-${String(index + 1).padStart(3, '0')}`;
  return {
    id: exp.id,
    kind: 'payment',
    voucherNo,
    date: exp.date,
    projectId: exp.projectId,
    partyName: exp.paidBy || (isAr ? 'عهدة الموقع / المكتب' : 'Site / Office Custody'),
    amount: exp.amount,
    method: exp.method,
    subCategoryLabel: `${exp.type === 'admin' ? (isAr ? 'إداري' : 'Admin') : isAr ? 'تشغيلي' : 'Operational'} — ${subCatLabel}`,
    purpose: exp.notes ? `${exp.title} (${exp.notes})` : exp.title,
    receiptData: exp.receiptData,
    receiptName: exp.receiptName,
    receiptType: exp.receiptType,
  };
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  state,
  nowMs,
  onAddExpense,
  onUpdateExpense,
  onAttachReceipt,
  onDeleteExpense,
  onNavigate,
  onUpdateSettings,
  onTriggerReminderNow,
  onSnoozeReminder,
  onOpenVoucher,
  onOpenLightbox,
  onToast,
}) => {
  const { expenses, projects, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const formRef = useRef<HTMLFormElement | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | ExpenseType>('all');
  const [filterProjectId, setFilterProjectId] = useState<string>('all');
  const [dateGranularity, setDateGranularity] = useState<'daily' | 'monthly'>('daily');
  const [dateChartMode, setDateChartMode] = useState<'bar' | 'area'>('bar');
  const [categoryChartMode, setCategoryChartMode] = useState<'donut' | 'bar'>('donut');

  const [type, setType] = useState<ExpenseType>('operational');
  const [subCategory, setSubCategory] = useState(EXPENSE_SUBCATS.operational[0].id);
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getEgyptDateISO());
  const [paidBy, setPaidBy] = useState(isAr ? 'عهدة الموقع' : 'Site Petty Cash');
  const [method, setMethod] = useState(isAr ? 'نقدي / كاش' : 'Cash');
  const [notes, setNotes] = useState('');
  const [correctionNote, setCorrectionNote] = useState('');
  const [receipt, setReceipt] = useState<UploadedFilePayload | null>(null);

  const handleTypeChange = (next: ExpenseType) => {
    setType(next);
    setSubCategory(EXPENSE_SUBCATS[next][0].id);
  };

  const handleRowReceiptAttach = async (expenseId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const payload = await readFileAsDataUrl(file, 4);
      onAttachReceipt(expenseId, payload);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload error', 'error');
    } finally {
      input.value = '';
    }
  };

  const handleRequestBrowserNotif = async () => {
    if (!('Notification' in window)) {
      onToast(isAr ? 'المتصفح لا يدعم إشعارات النظام.' : 'Browser notifications not supported.', 'info');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      onUpdateSettings({ reminderBrowserNotif: true });
      onToast(isAr ? 'تم تفعيل إشعارات المتصفح كل 6 ساعات بنجاح.' : 'Browser notifications enabled.', 'success');
    } else {
      onToast(isAr ? 'لم يتم منح إذن الإشعارات.' : 'Notification permission was denied.', 'error');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setType('operational');
    setSubCategory(EXPENSE_SUBCATS.operational[0].id);
    setProjectId(projects[0]?.id || '');
    setTitle('');
    setAmount('');
    setDate(getEgyptDateISO());
    setPaidBy(isAr ? 'عهدة الموقع' : 'Site Petty Cash');
    setMethod(isAr ? 'نقدي / كاش' : 'Cash');
    setNotes('');
    setCorrectionNote('');
    setReceipt(null);
    setShowForm(false);
  };

  const handleStartEdit = (exp: Expense) => {
    setEditingId(exp.id);
    setType(exp.type);
    setSubCategory(exp.subCategory);
    setProjectId(exp.projectId || '');
    setTitle(exp.title);
    setAmount(String(exp.amount));
    setDate(exp.date || getEgyptDateISO());
    setPaidBy(exp.paidBy || '');
    setMethod(exp.method);
    setNotes(exp.notes || '');
    setCorrectionNote(exp.correctionNote || '');
    setReceipt(
      exp.receiptData
        ? {
            dataUrl: exp.receiptData,
            name: exp.receiptName || 'receipt',
            type: exp.receiptType || 'image/jpeg',
          }
        : null
    );
    setShowForm(true);
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      onToast(isAr ? 'يرجى إدخال بيان المصروف ومبلغ صحيح أكبر من صفر.' : 'Enter description and valid amount > 0.', 'error');
      return;
    }
    if (editingId) {
      onUpdateExpense(editingId, {
        projectId: type === 'admin' ? projectId : projectId || projects[0]?.id || '',
        type,
        subCategory,
        title: title.trim(),
        amount: numAmount,
        date: date || getEgyptDateISO(),
        paidBy: paidBy.trim(),
        method,
        notes: notes.trim(),
        receiptData: receipt?.dataUrl,
        receiptName: receipt?.name,
        receiptType: receipt?.type,
        updatedAt: Date.now(),
        correctionNote: correctionNote.trim() || undefined,
      });
      resetForm();
      return;
    }

    onAddExpense({
      id: uid('exp'),
      projectId: type === 'admin' ? projectId : projectId || projects[0]?.id || '',
      type,
      subCategory,
      title: title.trim(),
      amount: numAmount,
      date: date || getEgyptDateISO(),
      paidBy: paidBy.trim(),
      method,
      notes: notes.trim(),
      receiptData: receipt?.dataUrl,
      receiptName: receipt?.name,
      receiptType: receipt?.type,
      createdAt: Date.now(),
    });
    resetForm();
  };

  const adminTotal = expenses.filter((e) => e.type === 'admin').reduce((s, e) => s + e.amount, 0);
  const opTotal = expenses.filter((e) => e.type === 'operational').reduce((s, e) => s + e.amount, 0);
  const filtered = useMemo(
    () =>
      expenses.filter((e) => {
        if (filterType !== 'all' && e.type !== filterType) return false;
        if (filterProjectId === '__general__') return !e.projectId;
        if (filterProjectId !== 'all' && e.projectId !== filterProjectId) return false;
        return true;
      }),
    [expenses, filterType, filterProjectId]
  );

  const subCatLabel = (t: ExpenseType, id: string) => {
    const found = EXPENSE_SUBCATS[t].find((c) => c.id === id);
    return found ? (isAr ? found.ar : found.en) : id;
  };

  const analytics = useMemo(
    () => buildExpenseAnalytics(filtered, (t, id) => subCatLabel(t, id), dateGranularity),
    [filtered, dateGranularity, isAr]
  );

  const guardProjectId =
    filterProjectId !== 'all' && filterProjectId !== '__general__' ? filterProjectId : projectId;

  return (
    <div className="space-y-5">
      {/* Accounting Cycle Funding Guard */}
      <AccountingCycleBar
        state={state}
        variant="guard"
        activeStep="expenses"
        projectId={guardProjectId}
        onNavigate={onNavigate}
      />

      {/* 6-Hour Daily Reminder Control Banner */}
      <section className="rounded-2xl bg-gradient-to-l from-[#0b2242] to-[#1e4e8c] text-white p-4 sm:p-5 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-amber-400/20 border border-amber-300/40 p-2.5 text-amber-300 shrink-0">
            <BellRing className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black">
              {isAr ? 'نظام التنبيه اليومي للمنصرفات — كل 6 ساعات تلقائياً' : 'Automated 6-Hour Daily Expense Reminder'}
            </h3>
            <p className="text-xs text-[#c4cdd5] mt-0.5">
              {isAr ? 'التنبيه القادم بعد:' : 'Next reminder in:'}{' '}
              <strong className="text-amber-300 text-sm tabular-nums">
                {settings.reminderEnabled ? formatCountdown(settings.reminderNextAt, nowMs) : isAr ? 'متوقف' : 'Paused'}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateSettings({ reminderEnabled: !settings.reminderEnabled })}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
              settings.reminderEnabled
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                : 'bg-white/10 border-white/20 text-slate-200'
            }`}
          >
            {settings.reminderEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            <span>{settings.reminderEnabled ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'متوقف' : 'Paused'}</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ reminderSound: !settings.reminderSound })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-sky-300" />
            <span>{settings.reminderSound ? (isAr ? 'صوت التنبيه: يعمل' : 'Sound: On') : isAr ? 'صوت التنبيه: صامت' : 'Sound: Off'}</span>
          </button>
          <button
            type="button"
            onClick={handleRequestBrowserNotif}
            className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            {isAr ? 'إشعارات الهاتف/المتصفح' : 'System Push Alerts'}
          </button>
          <button
            type="button"
            onClick={onSnoozeReminder}
            className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            {isAr ? 'تأجيل 6 ساعات' : 'Reset 6h'}
          </button>
          <button
            type="button"
            onClick={onTriggerReminderNow}
            className="rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b2242] px-3 py-1.5 text-xs font-extrabold cursor-pointer"
          >
            {isAr ? 'اختبار التنبيه الآن' : 'Test Alert Now'}
          </button>
        </div>
      </section>

      {/* Summary & Action Header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">{isAr ? 'إجمالي المنصرفات الإدارية' : 'Admin Expenses'}</div>
          <div className="text-xl font-black text-[#0b2242] mt-1 tabular-nums">{formatEGP(adminTotal, lang)}</div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">{isAr ? 'إجمالي المنصرفات التشغيلية' : 'Operational Expenses'}</div>
          <div className="text-xl font-black text-[#1e4e8c] mt-1 tabular-nums">{formatEGP(opTotal, lang)}</div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-500">{isAr ? 'الإجمالي الكلي' : 'Grand Total'}</div>
            <div className="text-xl font-black text-rose-700 mt-1 tabular-nums">{formatEGP(adminTotal + opTotal, lang)}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  `Precise_Expenses_${getEgyptDateISO()}.csv`,
                  ['Date', 'Type', 'SubCategory', 'Title', 'Amount (EGP)', 'Project', 'PaidBy', 'Method'],
                  filtered.map((e) => [
                    e.date,
                    e.type,
                    e.subCategory,
                    e.title,
                    e.amount,
                    projects.find((p) => p.id === e.projectId)?.name || 'General',
                    e.paidBy || '',
                    e.method,
                  ])
                )
              }
              className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Export Expenses CSV"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (editingId) {
                  resetForm();
                  return;
                }
                setShowForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer"
            >
              {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{editingId ? (isAr ? 'إلغاء التعديل' : 'Cancel Edit') : isAr ? 'تسجيل مصروف' : 'Add Expense'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Expense Form */}
      {showForm && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className={`rounded-2xl bg-white border p-5 shadow-sm space-y-4 ${
            editingId ? 'border-amber-400 ring-2 ring-amber-200/70' : 'border-slate-200'
          }`}
        >
          {editingId && (
            <div
              data-testid="expense-edit-banner"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="font-black text-amber-950 flex items-center gap-1.5">
                <Pencil className="w-4 h-4 text-amber-700" />
                <span>{isAr ? 'وضع التعديل والتصحيح المحاسبي — قيد مصروف' : 'Accounting Edit & Correction Mode — Expense Entry'}</span>
              </div>
              <button type="button" onClick={resetForm} className="font-extrabold text-amber-900 hover:underline cursor-pointer">
                {isAr ? 'إلغاء التعديل' : 'Cancel Edit'}
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="form-label" htmlFor="exp-type">{isAr ? 'تصنيف المصروف' : 'Expense Type'}</label>
              <select id="exp-type" className="form-input" value={type} onChange={(e) => handleTypeChange(e.target.value as ExpenseType)}>
                <option value="operational">{isAr ? 'تشغيلي / موقع' : 'Operational / Site'}</option>
                <option value="admin">{isAr ? 'إداري / مكتب' : 'Administrative / Office'}</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="exp-sub">{isAr ? 'البند الفرعي' : 'Sub-category'}</label>
              <select id="exp-sub" className="form-input" value={subCategory} onChange={(e) => setSubCategory(e.target.value)}>
                {EXPENSE_SUBCATS[type].map((c) => (
                  <option key={c.id} value={c.id}>{isAr ? c.ar : c.en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="exp-proj">{isAr ? 'المشروع المرتبط' : 'Linked Project'}</label>
              <select id="exp-proj" className="form-input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">{isAr ? 'مصروف عام للشركة' : 'General Company Expense'}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="exp-title">{isAr ? 'بيان المصروف *' : 'Expense Description *'}</label>
              <input id="exp-title" type="text" className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label className="form-label" htmlFor="exp-amt">{isAr ? 'المبلغ (ج.م) *' : 'Amount (EGP) *'}</label>
              <input id="exp-amt" type="number" min="1" step="0.01" className="form-input tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div>
              <label className="form-label" htmlFor="exp-date">{isAr ? 'التاريخ' : 'Date'}</label>
              <input id="exp-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="exp-by">{isAr ? 'القائم بالصرف' : 'Paid By'}</label>
              <input id="exp-by" type="text" className="form-input" value={paidBy} onChange={(e) => setPaidBy(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="exp-method">{isAr ? 'طريقة الدفع' : 'Payment Method'}</label>
              <input id="exp-method" type="text" className="form-input" value={method} onChange={(e) => setMethod(e.target.value)} />
            </div>

            <ReceiptField
              id="exp-receipt"
              lang={lang}
              label={isAr ? 'إيصال المصروف (اختياري)' : 'Receipt (Optional)'}
              maxMb={4}
              value={receipt}
              onChange={setReceipt}
              onPreview={(payload) => onOpenLightbox(payload.dataUrl, payload.name, payload.type)}
              onError={(msg) => onToast(msg, 'error')}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="form-label" htmlFor="exp-notes">{isAr ? 'ملاحظات إضافية' : 'Additional Notes'}</label>
              <input id="exp-notes" type="text" className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            {editingId && (
              <div>
                <label className="form-label" htmlFor="exp-correction-note">
                  {isAr ? 'سبب التصحيح / ملاحظة التعديل' : 'Correction Reason / Audit Note'}
                </label>
                <input
                  id="exp-correction-note"
                  type="text"
                  className="form-input"
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder={isAr ? 'مثال: تعديل المبلغ بعد مراجعة الفاتورة الأصلية' : 'e.g. Updated amount after reviewing slip'}
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[40px] rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            )}
            <button
              type="submit"
              data-testid="expense-submit-btn"
              className={`min-h-[40px] rounded-xl text-white px-5 py-2 text-xs font-extrabold cursor-pointer ${
                editingId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#1e4e8c] hover:bg-[#0b2242]'
              }`}
            >
              {editingId ? (isAr ? 'حفظ التعديل والتصحيح' : 'Save Correction') : isAr ? 'حفظ المصروف' : 'Save Expense'}
            </button>
          </div>
        </form>
      )}

      {/* Recharts Visual Analytics Dashboard (By Categories & By Dates) */}
      <section
        data-testid="expenses-charts-section"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#1e4e8c]" />
              <span>
                {isAr
                  ? 'لوحة التحليل الرسومي للمصروفات (حسب الفئات والتواريخ)'
                  : 'Expenses Analytics Dashboard (By Category & Date)'}
              </span>
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
              <span>
                {isAr ? 'الإجمالي المفلتر:' : 'Filtered Total:'}{' '}
                <strong className="text-[#0b2242]">{formatEGP(analytics.totalAmount, lang)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isAr
                  ? `${filtered.length} عملية في ${analytics.byDate.length} ${dateGranularity === 'monthly' ? 'شهر' : 'تاريخ'}`
                  : `${filtered.length} entries across ${analytics.byDate.length} ${dateGranularity === 'monthly' ? 'month(s)' : 'date(s)'}`}
              </span>
              {analytics.topCategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isAr ? 'أعلى فئة:' : 'Top Category:'}{' '}
                    <strong className="text-[#1e4e8c]">
                      {analytics.topCategory.label} ({analytics.topCategory.sharePct}%)
                    </strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={isAr ? 'تصفية حسب المشروع' : 'Filter by project'}
              data-testid="expenses-project-filter"
              value={filterProjectId}
              onChange={(e) => setFilterProjectId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0b2242] min-h-[38px]"
            >
              <option value="all">{isAr ? 'كل المشروعات والعام' : 'All Projects & General'}</option>
              <option value="__general__">{isAr ? 'مصروفات عامة للشركة' : 'General Company Only'}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80">
              <button
                type="button"
                data-testid="expenses-granularity-daily"
                onClick={() => setDateGranularity('daily')}
                className={`px-3 py-1 text-xs font-extrabold rounded-lg transition cursor-pointer whitespace-nowrap ${
                  dateGranularity === 'daily'
                    ? 'bg-white text-[#0b2242] shadow-sm'
                    : 'text-slate-600 hover:text-[#0b2242]'
                }`}
              >
                {isAr ? 'يومي' : 'Daily'}
              </button>
              <button
                type="button"
                data-testid="expenses-granularity-monthly"
                onClick={() => setDateGranularity('monthly')}
                className={`px-3 py-1 text-xs font-extrabold rounded-lg transition cursor-pointer whitespace-nowrap ${
                  dateGranularity === 'monthly'
                    ? 'bg-white text-[#0b2242] shadow-sm'
                    : 'text-slate-600 hover:text-[#0b2242]'
                }`}
              >
                {isAr ? 'شهري' : 'Monthly'}
              </button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-2">
            <p className="text-xs font-bold text-slate-500">
              {isAr
                ? 'لا توجد مصروفات مطابقة للتصفية الحالية لعرض الرسوم البيانية.'
                : 'No expenses match the current filter to plot charts.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterType('all');
                setFilterProjectId('all');
                setShowForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'تسجيل مصروف جديد' : 'Log Expense'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Chart 1: Expenses by Date */}
            <div
              data-testid="expenses-date-chart"
              className="lg:col-span-7 flex flex-col justify-between space-y-3 lg:pe-4 lg:border-e lg:border-slate-100"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                    <CalendarDays className="w-4 h-4 text-[#1e4e8c]" />
                    <span>
                      {isAr
                        ? dateGranularity === 'monthly'
                          ? 'إجمالي المصروفات حسب الشهور'
                          : 'إجمالي المصروفات حسب التواريخ'
                        : dateGranularity === 'monthly'
                          ? 'Total Expenses by Month'
                          : 'Total Expenses by Date'}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                    {isAr
                      ? `متوسط الصرف: ${formatEGP(analytics.avgPerPeriod, lang)} / ${
                          dateGranularity === 'monthly' ? 'شهر' : 'تاريخ'
                        }`
                      : `Average spend: ${formatEGP(analytics.avgPerPeriod, lang)} / ${
                          dateGranularity === 'monthly' ? 'month' : 'date'
                        }`}
                  </p>
                </div>

                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200/80">
                  <button
                    type="button"
                    data-testid="date-chart-mode-bar"
                    onClick={() => setDateChartMode('bar')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                      dateChartMode === 'bar'
                        ? 'bg-white text-[#0b2242] shadow-sm'
                        : 'text-slate-600 hover:text-[#0b2242]'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'أعمدة' : 'Bars'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="date-chart-mode-area"
                    onClick={() => setDateChartMode('area')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                      dateChartMode === 'area'
                        ? 'bg-white text-[#0b2242] shadow-sm'
                        : 'text-slate-600 hover:text-[#0b2242]'
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{isAr ? 'منحنى' : 'Trend'}</span>
                  </button>
                </div>
              </div>

              <div dir="ltr" className="w-full h-64 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
                  {dateChartMode === 'bar' ? (
                    <BarChart
                      data={analytics.byDate}
                      margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
                      barGap={4}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#334155', fontSize: 11, fontWeight: 700 }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(value: number) =>
                          value >= 1000 ? `${Math.round((value / 1000) * 10) / 10}k` : String(value)
                        }
                        tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                      />
                      <Tooltip
                        formatter={(value, name) => [
                          formatEGP(Number(value ?? 0) || 0, lang),
                          String(name ?? ''),
                        ]}
                        labelFormatter={(_label, payload) => {
                          const row = Array.isArray(payload) ? payload[0]?.payload : undefined;
                          if (!row) return '';
                          return `${row.dateKey} (${isAr ? `${row.count} عملية` : `${row.count} items`})`;
                        }}
                        contentStyle={{
                          borderRadius: '12px',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                          fontWeight: 700,
                          backgroundColor: '#ffffff',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700, paddingTop: '6px' }} />
                      <Bar
                        dataKey="operational"
                        stackId="exp"
                        name={isAr ? 'منصرفات تشغيلية' : 'Operational'}
                        fill="#1e4e8c"
                        radius={[0, 0, 0, 0]}
                        maxBarSize={44}
                      />
                      <Bar
                        dataKey="admin"
                        stackId="exp"
                        name={isAr ? 'منصرفات إدارية' : 'Administrative'}
                        fill="#d97706"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={44}
                      />
                    </BarChart>
                  ) : (
                    <AreaChart
                      data={analytics.byDate}
                      margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="expTotalGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#1e4e8c" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#1e4e8c" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#334155', fontSize: 11, fontWeight: 700 }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(value: number) =>
                          value >= 1000 ? `${Math.round((value / 1000) * 10) / 10}k` : String(value)
                        }
                        tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                      />
                      <Tooltip
                        formatter={(value, name) => [
                          formatEGP(Number(value ?? 0) || 0, lang),
                          String(name ?? ''),
                        ]}
                        labelFormatter={(_label, payload) => {
                          const row = Array.isArray(payload) ? payload[0]?.payload : undefined;
                          return row ? row.dateKey : '';
                        }}
                        contentStyle={{
                          borderRadius: '12px',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                          fontWeight: 700,
                          backgroundColor: '#ffffff',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700, paddingTop: '6px' }} />
                      <Area
                        type="monotone"
                        dataKey="total"
                        name={isAr ? 'إجمالي المصروفات' : 'Total Expenses'}
                        stroke="#0b2242"
                        strokeWidth={2.5}
                        fill="url(#expTotalGrad)"
                        dot={{ r: 4, fill: '#1e4e8c', strokeWidth: 2, stroke: '#ffffff' }}
                        activeDot={{ r: 6 }}
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Expenses by Category */}
            <div
              data-testid="expenses-category-chart"
              className="lg:col-span-5 flex flex-col justify-between space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                    <PieChartIcon className="w-4 h-4 text-[#1e4e8c]" />
                    <span>{isAr ? 'توزيع المصروفات حسب الفئات' : 'Expenses by Category'}</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isAr
                      ? `${analytics.byCategory.length} فئة نشطة`
                      : `${analytics.byCategory.length} active category(ies)`}
                  </p>
                </div>

                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200/80">
                  <button
                    type="button"
                    data-testid="category-chart-mode-donut"
                    onClick={() => setCategoryChartMode('donut')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                      categoryChartMode === 'donut'
                        ? 'bg-white text-[#0b2242] shadow-sm'
                        : 'text-slate-600 hover:text-[#0b2242]'
                    }`}
                  >
                    <PieChartIcon className="w-3.5 h-3.5" />
                    <span>{isAr ? 'دائري' : 'Donut'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="category-chart-mode-bar"
                    onClick={() => setCategoryChartMode('bar')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                      categoryChartMode === 'bar'
                        ? 'bg-white text-[#0b2242] shadow-sm'
                        : 'text-slate-600 hover:text-[#0b2242]'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'أفقي' : 'Bars'}</span>
                  </button>
                </div>
              </div>

              <div dir="ltr" className="w-full h-44 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={170}>
                  {categoryChartMode === 'donut' ? (
                    <PieChart>
                      <Pie
                        data={analytics.byCategory}
                        dataKey="total"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={2}
                        isAnimationActive={false}
                      >
                        {analytics.byCategory.map((entry, idx) => (
                          <Cell
                            key={entry.key}
                            fill={CATEGORY_CHART_COLORS[idx % CATEGORY_CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [
                          formatEGP(Number(value ?? 0) || 0, lang),
                          String(name ?? ''),
                        ]}
                        contentStyle={{
                          borderRadius: '12px',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                          fontWeight: 700,
                          backgroundColor: '#ffffff',
                        }}
                      />
                    </PieChart>
                  ) : (
                    <BarChart
                      data={analytics.byCategory.slice(0, 6)}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis
                        type="number"
                        tickFormatter={(v: number) =>
                          v >= 1000 ? `${Math.round((v / 1000) * 10) / 10}k` : String(v)
                        }
                        tick={{ fill: '#475569', fontSize: 10, fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortLabel"
                        width={110}
                        tick={{ fill: '#334155', fontSize: 10, fontWeight: 700 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value) => [
                          formatEGP(Number(value ?? 0) || 0, lang),
                          isAr ? 'الإجمالي' : 'Total',
                        ]}
                        contentStyle={{
                          borderRadius: '12px',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                          fontWeight: 700,
                          backgroundColor: '#ffffff',
                        }}
                      />
                      <Bar dataKey="total" radius={[0, 6, 6, 0]} maxBarSize={22}>
                        {analytics.byCategory.slice(0, 6).map((entry, idx) => (
                          <Cell
                            key={entry.key}
                            fill={CATEGORY_CHART_COLORS[idx % CATEGORY_CHART_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>

              {/* Clean Hairline Category Breakdown Legend */}
              <div className="divide-y divide-slate-100 text-xs max-h-36 overflow-y-auto">
                {analytics.byCategory.map((cat, idx) => (
                  <div
                    key={cat.key}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: CATEGORY_CHART_COLORS[idx % CATEGORY_CHART_COLORS.length] }}
                      />
                      <span className="font-bold text-slate-700 truncate">{cat.label}</span>
                      <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                        ({cat.count})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-black text-[#0b2242]">{formatEGP(cat.total, lang)}</span>
                      <span className="text-[11px] font-bold text-slate-500 w-10 text-end">
                        {cat.sharePct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {(['all', 'operational', 'admin'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold border cursor-pointer ${
                filterType === t ? 'bg-[#0b2242] text-white border-[#0b2242]' : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {t === 'all'
                ? isAr
                  ? 'الكل'
                  : 'All'
                : t === 'operational'
                  ? isAr
                    ? 'تشغيلية'
                    : 'Operational'
                  : isAr
                    ? 'إدارية'
                    : 'Administrative'}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 font-semibold tabular-nums">
          {isAr
            ? `عرض ${filtered.length} من ${expenses.length} مصروف`
            : `Showing ${filtered.length} of ${expenses.length} expenses`}
        </span>
      </div>

      {/* Expenses List */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
            <tr>
              <th className="p-3 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
              <th className="p-3 text-start">{isAr ? 'التصنيف' : 'Type'}</th>
              <th className="p-3 text-start">{isAr ? 'البيان والمشروع' : 'Description & Project'}</th>
              <th className="p-3 text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
              <th className="p-3 text-center">{isAr ? 'الإيصال والسند' : 'Receipt & Voucher'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((exp, idx) => {
              const label = subCatLabel(exp.type, exp.subCategory);
              return (
                <tr key={exp.id} className="hover:bg-slate-50/70">
                  <td className="p-3 tabular-nums text-slate-600 whitespace-nowrap">{exp.date}</td>
                  <td className="p-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-extrabold ${
                        exp.type === 'admin' ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      <Wallet className="w-3 h-3" />
                      {exp.type === 'admin' ? (isAr ? 'إداري' : 'Admin') : isAr ? 'تشغيلي' : 'Op'}
                    </span>
                    <div className="text-[11px] text-slate-500 mt-0.5">{label}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-bold text-[#0b2242]">{exp.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {projects.find((p) => p.id === exp.projectId)?.name || (isAr ? 'مصروف عام' : 'General')} · {exp.method}
                    </div>
                    {exp.updatedAt && (
                      <div className="text-[10px] font-bold text-amber-800 mt-0.5">
                        {isAr ? 'تم التصحيح' : 'Corrected'}
                        {exp.correctionNote ? ` · ${exp.correctionNote}` : ''}
                      </div>
                    )}
                  </td>
                  <td className="p-3 font-black text-rose-700 tabular-nums whitespace-nowrap">
                    {formatEGP(exp.amount, lang)}
                  </td>
                  <td className="p-3 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`edit-expense-${exp.id}`}
                        onClick={() => handleStartEdit(exp)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2 py-1.5 text-[11px] font-extrabold text-amber-900 cursor-pointer"
                        aria-label={`${isAr ? 'تعديل المصروف' : 'Edit expense'} ${exp.title}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تعديل' : 'Edit'}</span>
                      </button>

                      {exp.receiptData ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenLightbox(exp.receiptData!, `${exp.title} — ${exp.receiptName || 'Receipt'}`, exp.receiptType || 'image/jpeg')
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:border-[#2b6bb0] bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-[#1e4e8c] cursor-pointer"
                          aria-label={isAr ? 'معاينة الإيصال' : 'View receipt'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isAr ? 'الإيصال' : 'Receipt'}</span>
                        </button>
                      ) : (
                        <label className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 hover:border-[#2b6bb0] px-2.5 py-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إرفاق' : 'Attach'}</span>
                          <input
                            type="file"
                            accept="image/*,.pdf,application/pdf"
                            className="hidden"
                            onChange={(e) => handleRowReceiptAttach(exp.id, e)}
                          />
                        </label>
                      )}

                      <button
                        type="button"
                        data-testid={`open-exp-voucher-${exp.id}`}
                        onClick={() => onOpenVoucher(expenseToVoucher(exp, idx, label, lang))}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5 text-amber-300" />
                        <span>{isAr ? 'سند صرف' : 'Voucher'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        aria-label={`${isAr ? 'حذف المصروف' : 'Delete expense'} ${exp.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
