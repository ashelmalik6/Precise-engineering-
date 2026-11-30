import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FilePlus2,
  Paperclip,
  Pencil,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { PURCHASE_CATEGORIES } from '../data/defaults';
import type { AppState, Lang, Purchase, PurchaseCategory, TabId, VoucherPayload } from '../types';
import {
  calculateProjectFinancials,
  downloadCSV,
  formatEGP,
  getEgyptDateISO,
  purchaseTotal,
} from '../utils/calculations';
import { readFileAsDataUrl, uid, type UploadedFilePayload } from '../utils/fileHelpers';
import { AccountingCycleBar } from './AccountingCycleBar';
import { ReceiptField } from './ReceiptField';

interface PurchasesViewProps {
  state: AppState;
  onAddPurchase: (purchase: Purchase) => void;
  onUpdatePurchase: (id: string, patch: Partial<Purchase>) => void;
  onAttachReceipt: (id: string, payload: UploadedFilePayload) => void;
  onTogglePaid: (id: string) => void;
  onDeletePurchase: (id: string) => void;
  onNavigate: (tab: TabId) => void;
  onPushToInvoice: (desc: string, unit: string, qty: number, price: number) => void;
  onOpenVoucher: (voucher: VoucherPayload) => void;
  onOpenLightbox: (src: string, title: string, type: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function purchaseToVoucher(p: Purchase, index: number, categoryLabel: string, lang: Lang): VoucherPayload {
  const isAr = lang === 'ar';
  const year = (p.date || getEgyptDateISO()).slice(0, 4);
  const voucherNo = `PO-${year}-${String(index + 1).padStart(3, '0')}`;
  const total = purchaseTotal(p);
  return {
    id: p.id,
    kind: 'purchase',
    voucherNo,
    date: p.date,
    projectId: p.projectId,
    partyName: p.supplier,
    amount: total,
    method: p.paid ? (isAr ? 'مسدد بالكامل للمورد' : 'Paid in Full') : isAr ? 'آجل / مستحق عند الاستلام' : 'Credit / On Delivery',
    subCategoryLabel: categoryLabel,
    statusLabel: p.paid ? (isAr ? 'مسدد ✓' : 'Paid ✓') : isAr ? 'آجل' : 'Unpaid',
    paid: p.paid,
    purpose: p.notes ? `${p.itemName} — ${p.notes}` : p.itemName,
    lineItems: [
      {
        desc: p.itemName,
        qty: p.qty,
        unit: p.unit,
        unitPrice: p.unitPrice,
        total,
      },
    ],
    receiptData: p.receiptData,
    receiptName: p.receiptName,
    receiptType: p.receiptType,
  };
}

export const PurchasesView: React.FC<PurchasesViewProps> = ({
  state,
  onAddPurchase,
  onUpdatePurchase,
  onAttachReceipt,
  onTogglePaid,
  onDeletePurchase,
  onNavigate,
  onPushToInvoice,
  onOpenVoucher,
  onOpenLightbox,
  onToast,
}) => {
  const { purchases, projects, attendance, workers, shifts, expenses, payments, items, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const formRef = useRef<HTMLFormElement | null>(null);
  const [selectedProject, setSelectedProject] = useState('');
  const [catFilter, setCatFilter] = useState<'' | PurchaseCategory>('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [category, setCategory] = useState<PurchaseCategory>('steel');
  const [itemName, setItemName] = useState('');
  const [supplier, setSupplier] = useState('');
  const [unit, setUnit] = useState('طن');
  const [qty, setQty] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [date, setDate] = useState(getEgyptDateISO());
  const [paid, setPaid] = useState(true);
  const [notes, setNotes] = useState('');
  const [correctionNote, setCorrectionNote] = useState('');
  const [receipt, setReceipt] = useState<UploadedFilePayload | null>(null);

  const activeBudget = selectedProject
    ? projects.find((p) => p.id === selectedProject)?.budget || 0
    : projects.reduce((s, p) => s + (Number(p.budget) || 0), 0);

  const summary = calculateProjectFinancials(
    selectedProject,
    activeBudget,
    purchases,
    attendance,
    workers,
    shifts,
    expenses,
    payments
  );

  const handleAutofillItem = (itemId: string) => {
    const found = items.find((i) => i.id === itemId);
    if (!found) return;
    setItemName(isAr ? found.nameAr : found.nameEn);
    setUnit(found.unit);
    setUnitPrice(String(found.price));
  };

  const handleRowReceiptAttach = async (purchaseId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const payload = await readFileAsDataUrl(file, 4);
      onAttachReceipt(purchaseId, payload);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload error', 'error');
    } finally {
      input.value = '';
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setProjectId(projects[0]?.id || '');
    setCategory('steel');
    setItemName('');
    setSupplier('');
    setUnit('طن');
    setQty('1');
    setUnitPrice('');
    setDate(getEgyptDateISO());
    setPaid(true);
    setNotes('');
    setCorrectionNote('');
    setReceipt(null);
    setShowForm(false);
  };

  const handleStartEdit = (p: Purchase) => {
    setEditingId(p.id);
    setProjectId(p.projectId || projects[0]?.id || '');
    setCategory(p.category);
    setItemName(p.itemName);
    setSupplier(p.supplier);
    setUnit(p.unit);
    setQty(String(p.qty));
    setUnitPrice(String(p.unitPrice));
    setDate(p.date || getEgyptDateISO());
    setPaid(p.paid);
    setNotes(p.notes || '');
    setCorrectionNote(p.correctionNote || '');
    setReceipt(
      p.receiptData
        ? {
            dataUrl: p.receiptData,
            name: p.receiptName || 'receipt',
            type: p.receiptType || 'image/jpeg',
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
    const q = Number(qty);
    const p = Number(unitPrice);
    if (!itemName.trim() || !Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p < 0) {
      onToast(isAr ? 'يرجى إدخال اسم الصنف والكمية والسعر بشكل صحيح.' : 'Enter item, quantity, and price.', 'error');
      return;
    }

    if (editingId) {
      onUpdatePurchase(editingId, {
        projectId: projectId || projects[0]?.id || '',
        category,
        itemName: itemName.trim(),
        supplier: supplier.trim() || (isAr ? 'مورد معتمد' : 'Approved Supplier'),
        unit: unit.trim() || 'وحدة',
        qty: q,
        unitPrice: p,
        date: date || getEgyptDateISO(),
        paid,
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

    onAddPurchase({
      id: uid('pur'),
      projectId: projectId || projects[0]?.id || '',
      category,
      itemName: itemName.trim(),
      supplier: supplier.trim() || (isAr ? 'مورد معتمد' : 'Approved Supplier'),
      unit: unit.trim() || 'وحدة',
      qty: q,
      unitPrice: p,
      date: date || getEgyptDateISO(),
      paid,
      notes: notes.trim(),
      receiptData: receipt?.dataUrl,
      receiptName: receipt?.name,
      receiptType: receipt?.type,
      createdAt: Date.now(),
    });
    resetForm();
  };

  const filtered = purchases.filter((p) => {
    if (selectedProject && p.projectId !== selectedProject) return false;
    if (catFilter && p.category !== catFilter) return false;
    return true;
  });

  const catLabel = (c: PurchaseCategory) => {
    const found = PURCHASE_CATEGORIES.find((x) => x.id === c);
    return found ? (isAr ? found.ar : found.en) : c;
  };

  return (
    <div className="space-y-5">
      {/* Accounting Cycle Funding Guard */}
      <AccountingCycleBar
        state={state}
        variant="guard"
        activeStep="purchases"
        projectId={selectedProject || projectId}
        onNavigate={onNavigate}
      />

      {/* Header + Unified Project Financial Summary */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-black text-[#1e4e8c]">
              {isAr ? 'المرحلة 02 من الدورة المحاسبية · الصرف على المشتريات والتجهيز' : 'Accounting Cycle Step 02 · Purchases & Mobilization'}
            </div>
            <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2 mt-0.5">
              <ShoppingCart className="w-5 h-5 text-[#1e4e8c]" />
              <span>{isAr ? 'المشتريات والتجهيز والملخص المالي الموحد' : 'Project Purchases & Unified Financial Summary'}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? 'ربط مباشر لتوريدات الخامات والمقاولين بتمويل كل مشروع مع إمكانية التعديل والتصحيح الفوري'
                : 'Track materials & subcontractor orders linked to project funding with instant edit/correction support'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={isAr ? 'تصفية حسب المشروع' : 'Filter by project'}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
            >
              <option value="">{isAr ? 'ملخص جميع المشروعات' : 'All Projects Summary'}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  `Precise_Purchases_${getEgyptDateISO()}.csv`,
                  ['Date', 'Project', 'Category', 'Item', 'Supplier', 'Qty', 'Unit', 'Unit Price', 'Total', 'Paid'],
                  filtered.map((p) => [
                    p.date,
                    projects.find((pr) => pr.id === p.projectId)?.name || '',
                    p.category,
                    p.itemName,
                    p.supplier,
                    p.qty,
                    p.unit,
                    p.unitPrice,
                    purchaseTotal(p),
                    p.paid ? 'Paid' : 'Unpaid',
                  ])
                )
              }
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{editingId ? (isAr ? 'إلغاء التعديل' : 'Cancel Edit') : isAr ? 'إضافة مشتريات' : 'Add Purchase'}</span>
            </button>
          </div>
        </div>

        {/* Unified Financial Strip — Ordered by Accounting Cycle (Funding First) */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <div className="text-[11px] font-bold text-emerald-700">{isAr ? '1. الدفعيات المستلمة' : '1. Payments In'}</div>
            <div className="text-base font-black text-emerald-800 tabular-nums mt-0.5">{formatEGP(summary.paymentsReceived, lang)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <div className="text-[11px] font-bold text-slate-500">{isAr ? '2. إجمالي المشتريات' : '2. Purchases'}</div>
            <div className="text-base font-black text-[#0b2242] tabular-nums mt-0.5">{formatEGP(summary.purchases, lang)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <div className="text-[11px] font-bold text-slate-500">{isAr ? '3. العمالة والورديات' : '3. Labor Wages'}</div>
            <div className="text-base font-black text-[#1e4e8c] tabular-nums mt-0.5">{formatEGP(summary.labor, lang)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <div className="text-[11px] font-bold text-slate-500">{isAr ? '4. المنصرفات' : '4. Expenses'}</div>
            <div className="text-base font-black text-amber-700 tabular-nums mt-0.5">{formatEGP(summary.expenses, lang)}</div>
          </div>
          <div className={`rounded-xl border p-3 ${summary.netBalance >= 0 ? 'bg-sky-50 border-sky-200' : 'bg-rose-50 border-rose-200'}`}>
            <div className="text-[11px] font-bold text-slate-600">{isAr ? '5. صافي الرصيد' : '5. Net Balance'}</div>
            <div className={`text-base font-black tabular-nums mt-0.5 ${summary.netBalance >= 0 ? 'text-[#0b2242]' : 'text-rose-700'}`}>
              {formatEGP(summary.netBalance, lang)}
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Purchase Form */}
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
              data-testid="purchase-edit-banner"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="font-black text-amber-950 flex items-center gap-1.5">
                <Pencil className="w-4 h-4 text-amber-700" />
                <span>{isAr ? 'وضع التعديل والتصحيح المحاسبي — عملية شراء وتوريد' : 'Accounting Edit & Correction Mode — Purchase Entry'}</span>
              </div>
              <button type="button" onClick={resetForm} className="font-extrabold text-amber-900 hover:underline cursor-pointer">
                {isAr ? 'إلغاء التعديل' : 'Cancel Edit'}
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="form-label" htmlFor="pur-proj">{isAr ? 'المشروع' : 'Project'}</label>
              <select id="pur-proj" className="form-input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="pur-db">{isAr ? 'تعبئة سريعة من قاعدة البنود والتشطيبات' : 'Quick Autofill from BOQ Database'}</label>
              <select id="pur-db" className="form-input" defaultValue="" onChange={(e) => handleAutofillItem(e.target.value)}>
                <option value="">{isAr ? '-- اختر بنداً للتعبئة التلقائية --' : '-- Select BOQ item --'}</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {isAr ? it.nameAr : it.nameEn} ({it.price} {it.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="pur-cat">{isAr ? 'التصنيف' : 'Category'}</label>
              <select id="pur-cat" className="form-input" value={category} onChange={(e) => setCategory(e.target.value as PurchaseCategory)}>
                {PURCHASE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{isAr ? c.ar : c.en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="pur-item">{isAr ? 'اسم الصنف / التوريد *' : 'Item / Material *'}</label>
              <input id="pur-item" type="text" className="form-input" value={itemName} onChange={(e) => setItemName(e.target.value)} required />
            </div>
            <div>
              <label className="form-label" htmlFor="pur-sup">{isAr ? 'المورد / المخزن' : 'Supplier'}</label>
              <input id="pur-sup" type="text" className="form-input" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="form-label" htmlFor="pur-qty">{isAr ? 'الكمية' : 'Qty'}</label>
                <input id="pur-qty" type="number" min="0.01" step="0.01" className="form-input tabular-nums" value={qty} onChange={(e) => setQty(e.target.value)} />
              </div>
              <div>
                <label className="form-label" htmlFor="pur-unit">{isAr ? 'الوحدة' : 'Unit'}</label>
                <input id="pur-unit" type="text" className="form-input" value={unit} onChange={(e) => setUnit(e.target.value)} />
              </div>
              <div>
                <label className="form-label" htmlFor="pur-price">{isAr ? 'السعر' : 'Price'}</label>
                <input id="pur-price" type="number" min="0" step="0.01" className="form-input tabular-nums" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} required />
              </div>
            </div>
            <div>
              <label className="form-label" htmlFor="pur-date">{isAr ? 'تاريخ التوريد' : 'Date'}</label>
              <input id="pur-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="form-label">{isAr ? 'حالة السداد' : 'Payment Status'}</label>
              <div className="flex items-center gap-2 pt-1.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                  <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="w-4 h-4 accent-emerald-600" />
                  <span>{isAr ? 'تم السداد للمورد بالكامل' : 'Paid to supplier'}</span>
                </label>
              </div>
            </div>

            <ReceiptField
              id="pur-receipt"
              lang={lang}
              label={isAr ? 'فاتورة / إيصال المورد (اختياري)' : 'Supplier Receipt (Optional)'}
              maxMb={4}
              value={receipt}
              onChange={setReceipt}
              onPreview={(payload) => onOpenLightbox(payload.dataUrl, payload.name, payload.type)}
              onError={(msg) => onToast(msg, 'error')}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="form-label" htmlFor="pur-notes">{isAr ? 'ملاحظات التوريد' : 'Purchase Notes'}</label>
              <input id="pur-notes" type="text" className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            {editingId && (
              <div>
                <label className="form-label" htmlFor="pur-correction-note">
                  {isAr ? 'سبب التصحيح / ملاحظة التعديل' : 'Correction Reason / Note'}
                </label>
                <input
                  id="pur-correction-note"
                  type="text"
                  className="form-input"
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder={isAr ? 'مثال: تصحيح الكمية الفعلية المستلمة بالموقع' : 'e.g. Corrected delivered quantity'}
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
              data-testid="purchase-submit-btn"
              className={`min-h-[40px] rounded-xl text-white px-5 py-2 text-xs font-extrabold cursor-pointer ${
                editingId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#1e4e8c] hover:bg-[#0b2242]'
              }`}
            >
              {editingId ? (isAr ? 'حفظ التعديل والتصحيح' : 'Save Correction') : isAr ? 'حفظ عملية الشراء' : 'Save Purchase'}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setCatFilter('')}
          className={`rounded-lg px-3 py-1.5 text-xs font-extrabold border shrink-0 cursor-pointer ${
            catFilter === '' ? 'bg-[#0b2242] text-white border-[#0b2242]' : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          {isAr ? 'الكل' : 'All'}
        </button>
        {PURCHASE_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCatFilter(c.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold border shrink-0 cursor-pointer ${
              catFilter === c.id ? 'bg-[#1e4e8c] text-white border-[#1e4e8c]' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {isAr ? c.ar : c.en}
          </button>
        ))}
      </div>

      {/* Purchases Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-start">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold">
            <tr>
              <th className="p-3 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
              <th className="p-3 text-start">{isAr ? 'الصنف والمشروع' : 'Item & Project'}</th>
              <th className="p-3 text-start">{isAr ? 'الكمية × السعر' : 'Qty × Price'}</th>
              <th className="p-3 text-start">{isAr ? 'الإجمالي' : 'Total'}</th>
              <th className="p-3 text-center">{isAr ? 'السداد' : 'Status'}</th>
              <th className="p-3 text-center">{isAr ? 'الإيصال والسند' : 'Receipt & Voucher'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((p, idx) => {
              const total = purchaseTotal(p);
              const categoryLabel = catLabel(p.category);
              return (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="p-3 tabular-nums text-slate-500 whitespace-nowrap">{p.date}</td>
                  <td className="p-3">
                    <div className="font-bold text-[#0b2242]">{p.itemName}</div>
                    <div className="text-[11px] text-slate-500">
                      {categoryLabel} · {p.supplier} · {projects.find((pr) => pr.id === p.projectId)?.name || ''}
                    </div>
                    {p.updatedAt && (
                      <div className="text-[10px] font-bold text-amber-800 mt-0.5">
                        {isAr ? 'تم التصحيح' : 'Corrected'}
                        {p.correctionNote ? ` · ${p.correctionNote}` : ''}
                      </div>
                    )}
                  </td>
                  <td className="p-3 tabular-nums whitespace-nowrap">
                    {p.qty} {p.unit} × {formatEGP(p.unitPrice, lang)}
                  </td>
                  <td className="p-3 font-black text-[#0b2242] tabular-nums whitespace-nowrap">
                    {formatEGP(total, lang)}
                  </td>
                  <td className="p-3 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onTogglePaid(p.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer ${
                        p.paid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {p.paid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>{p.paid ? (isAr ? 'مسدد' : 'Paid') : isAr ? 'آجل' : 'Unpaid'}</span>
                    </button>
                  </td>
                  <td className="p-3 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`edit-purchase-${p.id}`}
                        onClick={() => handleStartEdit(p)}
                        title={isAr ? 'تعديل / تصحيح القيد' : 'Edit / Correct'}
                        aria-label={`${isAr ? 'تعديل' : 'Edit'} ${p.itemName}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2 py-1.5 text-[11px] font-extrabold text-amber-900 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تعديل' : 'Edit'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onPushToInvoice(p.itemName, p.unit, p.qty, p.unitPrice)}
                        title={isAr ? 'ترحيل إلى الفاتورة' : 'Push to Invoice'}
                        aria-label={isAr ? 'ترحيل إلى الفاتورة' : 'Push to Invoice'}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#1e4e8c] hover:bg-sky-50 cursor-pointer"
                      >
                        <FilePlus2 className="w-4 h-4" />
                      </button>

                      {p.receiptData ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenLightbox(p.receiptData!, `${p.itemName} — ${p.receiptName || 'Receipt'}`, p.receiptType || 'image/jpeg')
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
                            onChange={(e) => handleRowReceiptAttach(p.id, e)}
                          />
                        </label>
                      )}

                      <button
                        type="button"
                        data-testid={`open-pur-voucher-${p.id}`}
                        onClick={() => onOpenVoucher(purchaseToVoucher(p, idx, categoryLabel, lang))}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5 text-amber-300" />
                        <span>{isAr ? 'سند توريد' : 'Voucher'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeletePurchase(p.id)}
                        aria-label={`${isAr ? 'حذف' : 'Delete'} ${p.itemName}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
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
