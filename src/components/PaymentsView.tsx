import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import type { AppState, Payment, PaymentStage, TabId, VoucherPayload } from '../types';
import { downloadCSV, formatEGP, getEgyptDateISO, getNextSequenceCode } from '../utils/calculations';
import { buildVoucherVerificationUrl } from '../utils/digitalVerify';
import { uid, type UploadedFilePayload } from '../utils/fileHelpers';
import { getPaymentStageLabel, PAYMENT_STAGE_OPTIONS } from './AccountingCycleBar';
import { DocumentQrModal } from './DigitalVerificationView';
import { ReceiptField } from './ReceiptField';

interface PaymentsViewProps {
  state: AppState;
  onAddPayment: (payment: Payment) => void;
  onUpdatePayment: (id: string, patch: Partial<Payment>) => void;
  onDeletePayment: (id: string) => void;
  onNavigate: (tab: TabId) => void;
  onOpenVoucher: (voucher: VoucherPayload) => void;
  onOpenDigitalView: (url: string) => void;
  onOpenLightbox: (src: string, title: string, type: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function paymentToVoucher(pay: Payment): VoucherPayload {
  return {
    id: pay.id,
    kind: 'receipt',
    voucherNo: pay.voucherNo,
    date: pay.date,
    projectId: pay.projectId,
    partyName: pay.payer,
    amount: pay.amount,
    method: pay.method,
    reference: pay.reference,
    subCategoryLabel: pay.paymentStage ? getPaymentStageLabel(pay.paymentStage, 'ar', true) : undefined,
    purpose: pay.notes,
    receiptData: pay.receiptData,
    receiptName: pay.receiptName,
    receiptType: pay.receiptType,
  };
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  state,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
  onNavigate,
  onOpenVoucher,
  onOpenDigitalView,
  onOpenLightbox,
  onToast,
}) => {
  const { payments, projects, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';
  const NextArrow = isAr ? ArrowLeft : ArrowRight;

  const formRef = useRef<HTMLFormElement | null>(null);
  const [showForm, setShowForm] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingVoucherNo, setEditingVoucherNo] = useState<string>('');
  const [qrPayment, setQrPayment] = useState<Payment | null>(null);

  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [paymentStage, setPaymentStage] = useState<PaymentStage>('advance');
  const [payer, setPayer] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getEgyptDateISO());
  const [method, setMethod] = useState(isAr ? 'تحويل بنكي / InstaPay' : 'Bank Transfer / InstaPay');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [correctionNote, setCorrectionNote] = useState('');
  const [receipt, setReceipt] = useState<UploadedFilePayload | null>(null);
  const [receiptError, setReceiptError] = useState('');

  const nextVoucherNo = () =>
    getNextSequenceCode(
      payments.map((p) => p.voucherNo),
      'RV'
    );

  const resetForm = () => {
    setEditingId(null);
    setEditingVoucherNo('');
    setProjectId(projects[0]?.id || '');
    setPaymentStage('advance');
    setPayer('');
    setAmount('');
    setDate(getEgyptDateISO());
    setMethod(isAr ? 'تحويل بنكي / InstaPay' : 'Bank Transfer / InstaPay');
    setReference('');
    setNotes('');
    setCorrectionNote('');
    setReceipt(null);
    setReceiptError('');
  };

  const handleStartEdit = (pay: Payment) => {
    setEditingId(pay.id);
    setEditingVoucherNo(pay.voucherNo);
    setProjectId(pay.projectId || projects[0]?.id || '');
    setPaymentStage(pay.paymentStage || 'advance');
    setPayer(pay.payer);
    setAmount(String(pay.amount));
    setDate(pay.date || getEgyptDateISO());
    setMethod(pay.method);
    setReference(pay.reference || '');
    setNotes(pay.notes || '');
    setCorrectionNote(pay.correctionNote || '');
    setReceipt(
      pay.receiptData
        ? {
            dataUrl: pay.receiptData,
            name: pay.receiptName || 'receipt',
            type: pay.receiptType || 'image/jpeg',
          }
        : null
    );
    setReceiptError('');
    setShowForm(true);
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!payer.trim()) {
      setReceiptError(isAr ? 'يرجى إدخال اسم الدافع / العميل.' : 'Please enter payer/client name.');
      return;
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setReceiptError(isAr ? 'يرجى إدخال مبلغ صحيح أكبر من صفر.' : 'Please enter a valid payment amount.');
      return;
    }

    // MANDATORY RECEIPT VALIDATION — never bypass silently
    if (!receipt || !receipt.dataUrl) {
      const msg = isAr
        ? 'إلزامي: لا يمكن تسجيل الدفعة بدون إرفاق صورة إيصال الاستلام أو ملف PDF لإثبات التحويل.'
        : 'Mandatory: You must attach a payment receipt image or PDF before saving.';
      setReceiptError(msg);
      onToast(msg, 'error');
      return;
    }

    if (editingId) {
      onUpdatePayment(editingId, {
        projectId: projectId || projects[0]?.id || '',
        paymentStage,
        payer: payer.trim(),
        amount: numAmount,
        date: date || getEgyptDateISO(),
        method,
        reference: reference.trim(),
        notes: notes.trim(),
        receiptData: receipt.dataUrl,
        receiptName: receipt.name,
        receiptType: receipt.type,
        updatedAt: Date.now(),
        correctionNote: correctionNote.trim() || undefined,
      });
      resetForm();
      return;
    }

    const newPayment: Payment = {
      id: uid('pay'),
      voucherNo: nextVoucherNo(),
      projectId: projectId || projects[0]?.id || '',
      paymentStage,
      payer: payer.trim(),
      amount: numAmount,
      date: date || getEgyptDateISO(),
      method,
      reference: reference.trim(),
      notes: notes.trim(),
      receiptData: receipt.dataUrl,
      receiptName: receipt.name,
      receiptType: receipt.type,
      createdAt: Date.now(),
    };

    onAddPayment(newPayment);
    resetForm();
  };

  const totalReceived = payments.reduce((s, p) => s + p.amount, 0);
  const advanceTotal = payments
    .filter((p) => !p.paymentStage || p.paymentStage === 'advance' || p.paymentStage === 'full_project')
    .reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div>
          <div className="text-[11px] font-black text-emerald-700">
            {isAr
              ? 'المرحلة 01 من الدورة المحاسبية · استلام المقدم أو مبلغ المشروع قبل الصرف'
              : 'Accounting Cycle Step 01 · Receive Advance / Project Funding First'}
          </div>
          <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2 mt-0.5">
            <Receipt className="w-5 h-5 text-emerald-700" />
            <span>
              {isAr ? 'استلام الدفعيات والمقدم وإصدار سندات القبض' : 'Receive Advance / Payments & Official Vouchers'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {isAr
              ? `إجمالي المتحصلات: ${formatEGP(totalReceived, lang)} · المقدم والتمويل الافتتاحي: ${formatEGP(advanceTotal, lang)} · إرفاق الإيصال إلزامي`
              : `Total Received: ${formatEGP(totalReceived, lang)} · Advance/Opening: ${formatEGP(advanceTotal, lang)} · Receipt proof mandatory`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('purchases')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-extrabold text-[#1e4e8c] cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{isAr ? 'الخطوة 2: المشتريات والتجهيز' : 'Step 2: Purchases'}</span>
            <NextArrow className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCSV(
                `Precise_Payments_${getEgyptDateISO()}.csv`,
                ['Voucher No', 'Stage', 'Date', 'Project', 'Payer', 'Amount (EGP)', 'Method', 'Reference', 'Receipt File'],
                payments.map((p) => [
                  p.voucherNo,
                  getPaymentStageLabel(p.paymentStage, lang, true),
                  p.date,
                  projects.find((pr) => pr.id === p.projectId)?.name || '',
                  p.payer,
                  p.amount,
                  p.method,
                  p.reference || '',
                  p.receiptName,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {editingId
                ? isAr
                  ? 'إلغاء التعديل'
                  : 'Cancel Edit'
                : showForm
                  ? isAr
                    ? 'إخفاء النموذج'
                    : 'Hide Form'
                  : isAr
                    ? 'تسجيل دفعة / مقدم'
                    : 'Record Payment'}
            </span>
          </button>
        </div>
      </div>

      {showForm && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          className={`rounded-2xl bg-white border p-5 shadow-sm space-y-4 ${
            editingId ? 'border-amber-400 ring-2 ring-amber-200/70' : 'border-slate-200'
          }`}
        >
          {editingId && (
            <div
              data-testid="payment-edit-banner"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="font-black text-amber-950 flex items-center gap-1.5">
                <Pencil className="w-4 h-4 text-amber-700" />
                <span>
                  {isAr
                    ? `وضع التعديل والتصحيح المحاسبي — سند قبض رقم ${editingVoucherNo}`
                    : `Accounting Edit & Correction Mode — Voucher ${editingVoucherNo}`}
                </span>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="font-extrabold text-amber-900 hover:underline cursor-pointer"
              >
                {isAr ? 'إلغاء التعديل' : 'Cancel Edit'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-black text-[#0b2242]">
              {editingId
                ? isAr
                  ? `تعديل وتصحيح بيانات الدفعة (${editingVoucherNo})`
                  : `Edit & Correct Payment (${editingVoucherNo})`
                : isAr
                  ? `تسجيل دفعة مستلمة / مقدم مشروع (${nextVoucherNo()})`
                  : `Record New Advance / Payment (${nextVoucherNo()})`}
            </h3>
            <span className="text-xs font-extrabold text-rose-700">
              {isAr ? 'إرفاق الإيصال إلزامي *' : 'Receipt Attachment Mandatory *'}
            </span>
          </div>

          {receiptError && (
            <div
              role="alert"
              data-testid="payment-receipt-error"
              className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs font-extrabold text-rose-800"
            >
              {receiptError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="form-label" htmlFor="pay-proj">{isAr ? 'المشروع' : 'Project'}</label>
              <select id="pay-proj" className="form-input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.length === 0 && <option value="">{isAr ? '-- لا توجد مشروعات بعد --' : '-- No projects yet --'}</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="pay-stage">
                {isAr ? 'مرحلة / نوع الدفعة (الدورة المحاسبية)' : 'Payment Stage (Accounting Cycle)'}
              </label>
              <select
                id="pay-stage"
                className="form-input font-bold"
                value={paymentStage}
                onChange={(e) => setPaymentStage(e.target.value as PaymentStage)}
              >
                {PAYMENT_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isAr ? opt.ar : opt.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="pay-payer">{isAr ? 'المستلم منه (اسم العميل / الدافع) *' : 'Received From (Payer) *'}</label>
              <input id="pay-payer" type="text" className="form-input" value={payer} onChange={(e) => setPayer(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="pay-amount">{isAr ? 'المبلغ المستلم (ج.م) *' : 'Amount Received (EGP) *'}</label>
              <input id="pay-amount" type="number" min="1" step="0.01" className="form-input tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="pay-date">{isAr ? 'تاريخ الاستلام' : 'Date'}</label>
              <input id="pay-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="pay-method">{isAr ? 'وسيلة الدفع' : 'Payment Method'}</label>
              <select id="pay-method" className="form-input" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="تحويل بنكي / InstaPay">{isAr ? 'تحويل بنكي / InstaPay' : 'Bank Transfer / InstaPay'}</option>
                <option value="نقدي / كاش">{isAr ? 'نقدي / كاش' : 'Cash'}</option>
                <option value="شيك بنكي">{isAr ? 'شيك بنكي' : 'Bank Cheque'}</option>
                <option value="فودافون كاش / محفظة">{isAr ? 'فودافون كاش / محفظة إلكترونية' : 'Mobile Wallet'}</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="pay-ref">{isAr ? 'رقم التحويل / الشيك' : 'Transfer / Cheque Ref'}</label>
              <input id="pay-ref" type="text" className="form-input" value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <label className="form-label" htmlFor="pay-notes">{isAr ? 'وذلك عن (البيان)' : 'Payment Purpose / Notes'}</label>
              <input
                id="pay-notes"
                type="text"
                className="form-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isAr ? 'مثال: دفعة مقدمة لبدء التجهيز والمشتريات...' : 'e.g. Opening advance for site mobilization...'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
            {editingId ? (
              <div>
                <label className="form-label" htmlFor="pay-correction-note">
                  {isAr ? 'سبب التصحيح / ملاحظة التعديل (سجل المراجعة)' : 'Correction Reason / Audit Note'}
                </label>
                <input
                  id="pay-correction-note"
                  type="text"
                  className="form-input"
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder={isAr ? 'مثال: تصحيح المبلغ وفق إشعار البنك النهائي' : 'e.g. Adjusted amount per bank slip'}
                />
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600 leading-relaxed">
                <div className="font-black text-[#0b2242] mb-0.5">
                  {isAr ? 'قاعدة الدورة المحاسبية' : 'Accounting Cycle Rule'}
                </div>
                {isAr
                  ? 'يُضاف المبلغ المستلم فوراً إلى رصيد تمويل المشروع لتغطية المشتريات والعمالة والمنصرفات، ويمكن تعديله أو تصحيحه لاحقاً في أي وقت.'
                  : 'Received amounts immediately fund the project cash balance for purchases, labor, and expenses, and remain editable anytime for corrections.'}
              </div>
            )}

            <ReceiptField
              id="pay-receipt"
              lang={lang}
              label={isAr ? 'إيصال الاستلام / إثبات التحويل (إلزامي) *' : 'Receipt / Transfer Proof (Mandatory) *'}
              required
              hasError={Boolean(receiptError && !receipt)}
              maxMb={5}
              value={receipt}
              onChange={(next) => {
                setReceipt(next);
                if (next) setReceiptError('');
              }}
              onPreview={(payload) => onOpenLightbox(payload.dataUrl, payload.name, payload.type)}
              onError={(msg) => onToast(msg, 'error')}
            />
          </div>

          <div className="flex justify-end gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer"
              >
                {isAr ? 'إلغاء التعديل' : 'Cancel'}
              </button>
            )}
            <button
              type="submit"
              data-testid="payment-submit-btn"
              className={`min-h-[42px] rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white cursor-pointer ${
                editingId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-700 hover:bg-emerald-800'
              }`}
            >
              {editingId
                ? isAr
                  ? 'حفظ التعديل والتصحيح'
                  : 'Save Correction'
                : isAr
                  ? 'اعتماد وحفظ الدفعة وإصدار السند'
                  : 'Save Payment & Issue Voucher'}
            </button>
          </div>
        </form>
      )}

      {/* Payments Cards */}
      {payments.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center text-xs sm:text-sm text-slate-500">
          {isAr
            ? 'لا توجد دفعيات مسجلة بعد. ابدأ بتسجيل الدفعة المقدمة أو مبلغ المشروع من النموذج أعلاه.'
            : 'No payments recorded yet. Start by recording the project advance or opening deposit above.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {payments.map((pay) => {
            const isPdf = pay.receiptType?.includes('pdf') || pay.receiptData?.startsWith('data:application/pdf');
            const isBeingEdited = editingId === pay.id;
            return (
              <article
                key={pay.id}
                className={`rounded-2xl bg-white border p-4 shadow-sm flex flex-col justify-between gap-3 ${
                  isBeingEdited ? 'border-amber-400 ring-2 ring-amber-200/60' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(pay.receiptData, `${pay.voucherNo} — ${pay.receiptName}`, pay.receiptType)}
                      title={isAr ? 'معاينة الإيصال' : 'View Receipt'}
                      className="w-14 h-16 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center hover:border-[#2b6bb0] cursor-pointer"
                    >
                      {isPdf ? (
                        <FileText className="w-6 h-6 text-[#1e4e8c]" />
                      ) : (
                        <img src={pay.receiptData} alt={pay.receiptName} className="w-full h-full object-cover" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap text-xs">
                        <span className="font-black text-[#0b2242] tabular-nums">{pay.voucherNo}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-extrabold text-emerald-700">
                          {getPaymentStageLabel(pay.paymentStage, lang, true)}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500 tabular-nums">{pay.date}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-bold text-[#1e4e8c]">{pay.method}</span>
                      </div>
                      <h3 className="text-base font-black text-[#0b2242] mt-1 truncate">{pay.payer}</h3>
                      <p className="text-xs text-slate-600 truncate">
                        {projects.find((p) => p.id === pay.projectId)?.name || ''}
                        {pay.reference ? ` · Ref: ${pay.reference}` : ''}
                      </p>
                      {pay.notes && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{pay.notes}</p>}
                      {pay.updatedAt && (
                        <p className="text-[11px] font-bold text-amber-800 mt-1">
                          {isAr ? 'تم التعديل والتصحيح' : 'Corrected'}
                          {pay.correctionNote ? ` · ${pay.correctionNote}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <div className="text-lg font-black text-emerald-700 tabular-nums">{formatEGP(pay.amount, lang)}</div>
                    <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                      {isAr ? 'إيصال مرفق ✓' : 'Receipt Verified ✓'}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(pay.receiptData, `${pay.voucherNo} — ${pay.receiptName}`, pay.receiptType)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] rounded-xl border border-slate-200 hover:border-[#2b6bb0] bg-slate-50/70 px-2.5 py-1.5 text-xs font-bold text-[#1e4e8c] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isAr ? 'الإيصال' : 'Receipt'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`open-voucher-${pay.id}`}
                      onClick={() => onOpenVoucher(paymentToVoucher(pay))}
                      className="inline-flex items-center gap-1.5 min-h-[36px] rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isAr ? 'سند القبض' : 'Voucher'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`open-payment-qr-${pay.id}`}
                      onClick={() => setQrPayment(pay)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 text-xs font-extrabold text-emerald-800 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`edit-payment-${pay.id}`}
                      onClick={() => handleStartEdit(pay)}
                      className="inline-flex items-center gap-1 min-h-[36px] rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل / تصحيح' : 'Edit'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeletePayment(pay.id)}
                    aria-label={`${isAr ? 'حذف سند القبض' : 'Delete voucher'} ${pay.voucherNo}`}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Payment Voucher Digital Verification QR Modal */}
      {qrPayment && (() => {
        const projName = projects.find((p) => p.id === qrPayment.projectId)?.name || '';
        const { url, verifyCode } = buildVoucherVerificationUrl(
          paymentToVoucher(qrPayment),
          projName,
          settings
        );
        return (
          <DocumentQrModal
            open
            lang={lang}
            docLabel={isAr ? 'سند قبض رسمي' : 'Official Receipt Voucher'}
            docNumber={qrPayment.voucherNo}
            subtitle={qrPayment.payer}
            amountLabel={formatEGP(qrPayment.amount, lang)}
            verifyUrl={url}
            verifyCode={verifyCode}
            onOpenDigitalView={(targetUrl) => {
              setQrPayment(null);
              onOpenDigitalView(targetUrl);
            }}
            onToast={onToast}
            onClose={() => setQrPayment(null)}
          />
        );
      })()}
    </div>
  );
};
