import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  FolderOpen,
  Plus,
  Printer,
  QrCode,
  Save,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO, DEFAULT_INSTAGRAM_URL, DEFAULT_MESSENGER_URL } from '../data/defaults';
import type { AppState, InvoiceDoc, InvoiceDocType, InvoiceLineItem, SystemSettings } from '../types';
import { calculateInvoiceSubtotal, formatEGP, getEgyptDateISO } from '../utils/calculations';
import { buildInvoiceVerificationUrl } from '../utils/digitalVerify';
import { readFileAsDataUrl, uid } from '../utils/fileHelpers';
import { exportElementToPdf, triggerSafePrint } from '../utils/pdfExport';
import { DocumentQrModal } from './DigitalVerificationView';
import { MakCopyrightBadge } from './MakCopyrightBadge';
import { SignaturePad } from './SignaturePad';

interface InvoiceViewProps {
  state: AppState;
  onChangeInvoice: (doc: InvoiceDoc) => void;
  onSaveInvoice: (doc: InvoiceDoc) => void;
  onLoadInvoice: (doc: InvoiceDoc) => void;
  onDeleteSavedInvoice: (id: string) => void;
  onUpdateSettings: (patch: Partial<SystemSettings>) => void;
  onOpenDigitalView: (url: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const InvoiceView: React.FC<InvoiceViewProps> = ({
  state,
  onChangeInvoice,
  onSaveInvoice,
  onLoadInvoice,
  onDeleteSavedInvoice,
  onUpdateSettings,
  onOpenDigitalView,
  onToast,
}) => {
  const { currentInvoice, savedInvoices, items: dbItems, projects, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const [igQrDataUrl, setIgQrDataUrl] = useState('');
  const [msgQrDataUrl, setMsgQrDataUrl] = useState('');
  const [verifyQrDataUrl, setVerifyQrDataUrl] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const a4SheetRef = useRef<HTMLElement | null>(null);

  const associatedProjectName = useMemo(
    () => projects.find((p) => p.id === currentInvoice.projectId)?.name || '',
    [projects, currentInvoice.projectId]
  );

  const verificationInfo = useMemo(
    () => buildInvoiceVerificationUrl(currentInvoice, associatedProjectName, settings),
    [currentInvoice, associatedProjectName, settings]
  );

  useEffect(() => {
    const igHandle = settings.companyInstagram.replace(/^@/, '').trim() || 'loaihusseindirar';
    const igUrl = igHandle.startsWith('http') ? igHandle : `https://www.instagram.com/${igHandle}/`;
    const msgUrl = settings.companyMessengerUrl?.trim() || DEFAULT_MESSENGER_URL;

    QRCode.toDataURL(igUrl || DEFAULT_INSTAGRAM_URL, {
      width: 120,
      margin: 1,
      color: { dark: '#0b2242', light: '#ffffff' },
    })
      .then(setIgQrDataUrl)
      .catch(() => {});

    if (settings.messengerQrData) {
      setMsgQrDataUrl(settings.messengerQrData);
    } else {
      QRCode.toDataURL(msgUrl, {
        width: 120,
        margin: 1,
        color: { dark: '#1e4e8c', light: '#ffffff' },
      })
        .then(setMsgQrDataUrl)
        .catch(() => {});
    }
  }, [settings.companyInstagram, settings.companyMessengerUrl, settings.messengerQrData]);

  useEffect(() => {
    QRCode.toDataURL(verificationInfo.url, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b2242', light: '#ffffff' },
    })
      .then(setVerifyQrDataUrl)
      .catch(() => setVerifyQrDataUrl(''));
  }, [verificationInfo.url]);

  // STRICT ZERO-TAX TOTAL: Total Due === Subtotal (never add tax/VAT)
  const totalDue = calculateInvoiceSubtotal(currentInvoice.items);

  const patchInvoice = (patch: Partial<InvoiceDoc>) => {
    onChangeInvoice({ ...currentInvoice, ...patch, updatedAt: Date.now() });
  };

  const updateLine = (id: string, patch: Partial<InvoiceLineItem>) => {
    patchInvoice({
      items: currentInvoice.items.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    });
  };

  const addEmptyLine = () => {
    patchInvoice({
      items: [
        ...currentInvoice.items,
        { id: uid('li'), desc: '', unit: isAr ? 'م2' : 'm2', qty: 1, price: 0 },
      ],
    });
  };

  const addFromDb = (dbItemId: string) => {
    const found = dbItems.find((i) => i.id === dbItemId);
    if (!found) return;
    patchInvoice({
      items: [
        ...currentInvoice.items,
        {
          id: uid('li'),
          desc: isAr ? found.nameAr : found.nameEn,
          unit: found.unit,
          qty: 1,
          price: found.price,
        },
      ],
    });
  };

  const removeLine = (id: string) => {
    patchInvoice({ items: currentInvoice.items.filter((row) => row.id !== id) });
  };

  const handleUploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'signatureData' | 'stampData' | 'messengerQrData'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const payload = await readFileAsDataUrl(file, 3);
      onUpdateSettings({ [field]: payload.dataUrl });
      onToast(isAr ? 'تم تحديث الصورة بنجاح.' : 'Asset updated successfully.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload error', 'error');
    }
  };

  const handlePrintA4 = () => {
    triggerSafePrint();
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await exportElementToPdf(a4SheetRef.current, {
        filename: `${currentInvoice.number || 'invoice'}.pdf`,
        orientation: 'portrait',
        marginMm: 8,
      });
      onToast(
        isAr ? `تم تحميل ملف PDF بنجاح (${currentInvoice.number}.pdf)` : `Downloaded ${currentInvoice.number}.pdf`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : isAr ? 'تعذر تصدير ملف PDF.' : 'PDF export failed.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleCopySummary = async () => {
    const docLabel =
      currentInvoice.docType === 'certificate'
        ? isAr
          ? 'مستخلص أعمال'
          : 'Progress Certificate'
        : currentInvoice.docType === 'quotation'
          ? isAr
            ? 'مقايسة وعرض سعر'
            : 'BOQ Quotation'
          : isAr
            ? 'فاتورة هندسية'
            : 'Engineering Invoice';

    const lines = [
      `${settings.brandName} — ${settings.brandSubtitle}`,
      `${docLabel} #${currentInvoice.number} | ${currentInvoice.date}`,
      `${isAr ? 'العميل:' : 'Client:'} ${currentInvoice.clientName}`,
      '---',
      ...currentInvoice.items.map(
        (it, i) => `${i + 1}. ${it.desc} (${it.qty} ${it.unit} × ${it.price}) = ${formatEGP(it.qty * it.price, lang)}`
      ),
      '---',
      `${isAr ? 'الإجمالي الصافي المستحق:' : 'Net Total Due:'} ${formatEGP(totalDue, lang)}`,
      `${isAr ? 'رابط التحقق الرقمي:' : 'Digital Verify Link:'} ${verificationInfo.url}`,
      `Tel/WhatsApp: ${settings.companyPhone} | IG: ${settings.companyInstagram}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      onToast(isAr ? 'تم نسخ ملخص الفاتورة جاهزاً للمشاركة عبر واتساب.' : 'Invoice summary copied.', 'success');
    } catch {
      onToast(isAr ? 'تعذر النسخ التلقائي.' : 'Clipboard copy unavailable.', 'info');
    }
  };

  const handleNewBlankInvoice = () => {
    const seq = String(savedInvoices.length + 2).padStart(3, '0');
    onChangeInvoice({
      id: uid('inv'),
      number: `PEC-${getEgyptDateISO().slice(0, 4)}-${seq}`,
      docType: 'invoice',
      projectId: projects[0]?.id || '',
      date: getEgyptDateISO(),
      clientName: '',
      clientPhone: '',
      clientAddress: '',
      notes: isAr ? 'الأسعار صافية بالجنيه المصري طبقاً للمقايسة المعتمدة.' : 'All prices are net in EGP per approved BOQ.',
      items: [{ id: uid('li'), desc: '', unit: isAr ? 'م2' : 'm2', qty: 1, price: 0 }],
      showSignatureOnPrint: true,
      showStampOnPrint: true,
      updatedAt: Date.now(),
    });
  };

  const docTitle =
    currentInvoice.docType === 'certificate'
      ? isAr
        ? 'مستخلص أعمال هندسية'
        : 'PROGRESS CERTIFICATE'
      : currentInvoice.docType === 'quotation'
        ? isAr
          ? 'مقايسة وعرض سعر هندسي'
          : 'BOQ QUOTATION'
        : isAr
          ? 'فاتورة أعمال ومقاولات'
          : 'ENGINEERING INVOICE';

  const logoSrc = settings.companyLogoData || DEFAULT_COMPANY_LOGO;

  return (
    <div className="space-y-5">
      {/* Toolbar (No Print) */}
      <div className="no-print rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#1e4e8c]" />
              <span>{isAr ? 'الفواتير والمستخلصات الرسمية (طباعة A4 — بدون ضريبة)' : 'Official A4 Invoices & Progress Certificates (Zero-Tax)'}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? 'تصميم A4 معتمد مع التوقيع المباشر والختم الرسمي وباركود Instagram وMessenger وشعار MAK الذهبي'
                : 'A4 print layout with direct signature pad, official stamp, Instagram & Messenger QR codes, and MAK footer'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNewBlankInvoice}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {isAr ? 'مستند جديد' : 'New Doc'}
            </button>
            <button
              type="button"
              onClick={() => onSaveInvoice(currentInvoice)}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> {isAr ? 'حفظ المستند' : 'Save'}
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1 rounded-xl bg-[#1e4e8c] hover:bg-[#2b6bb0] text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> {isAr ? 'نسخ الملخص' : 'Copy Summary'}
            </button>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              data-testid="open-invoice-qr-btn"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-3.5 py-2 text-xs font-extrabold cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-700" />
              <span>{isAr ? 'رمز QR للتحقق' : 'Verification QR'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              data-testid="invoice-download-pdf-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] disabled:opacity-60 text-white px-4 py-2 text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>
                {exportingPdf ? (isAr ? 'جاري التصدير...' : 'Exporting...') : isAr ? 'تحميل PDF' : 'Save PDF'}
              </span>
            </button>
            <button
              type="button"
              onClick={handlePrintA4}
              data-testid="invoice-print-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" /> {isAr ? 'طباعة A4' : 'Print A4'}
            </button>
          </div>
        </div>

        {/* Quick-Add from BOQ DB & Saved Invoices Bar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="form-label" htmlFor="inv-quick-db">
              {isAr ? 'إضافة بند سريع من قاعدة بنود البناء والتشطيبات' : 'Quick-Add from Construction & Finishing BOQ DB'}
            </label>
            <select
              id="inv-quick-db"
              className="form-input"
              value=""
              onChange={(e) => {
                if (e.target.value) addFromDb(e.target.value);
              }}
            >
              <option value="">{isAr ? '+ اختر بنداً لإضافته مباشرة إلى الفاتورة...' : '+ Select item to append to invoice...'}</option>
              {dbItems.map((it) => (
                <option key={it.id} value={it.id}>
                  [{it.category}] {isAr ? it.nameAr : it.nameEn} — {it.price} / {it.unit}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">
              {isAr ? `الفواتير والمستخلصات المحفوظة (${savedInvoices.length})` : `Saved Invoices (${savedInvoices.length})`}
            </label>
            {savedInvoices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-500">
                {isAr ? 'اضغط «حفظ المستند» لأرشفة الفواتير والمستخلصات هنا.' : 'Click Save to archive invoices here.'}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {savedInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => onLoadInvoice(inv)}
                      className="inline-flex items-center gap-1 font-bold text-[#0b2242] hover:text-[#1e4e8c] cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[#1e4e8c]" />
                      <span>{inv.number}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedInvoice(inv.id)}
                      aria-label={`Delete ${inv.number}`}
                      className="text-rose-600 hover:text-rose-800 ms-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Signature, Stamp & Messenger QR Controls (No Print) */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="lg:col-span-6">
          <SignaturePad
            lang={lang}
            onSaveSignature={(dataUrl) => {
              onUpdateSettings({ signatureData: dataUrl });
              onToast(isAr ? 'تم اعتماد التوقيع المباشر في الفواتير والسندات.' : 'Signature applied to documents.', 'success');
            }}
          />
        </div>
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="text-xs font-extrabold text-[#0b2242] flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-[#1e4e8c]" />
              <span>{isAr ? 'رفع صورة التوقيع أو الختم الرسمي' : 'Upload Signature & Official Stamp'}</span>
            </div>
            <label className="block rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-center text-xs font-bold text-slate-700 hover:border-[#2b6bb0] cursor-pointer">
              {isAr ? 'رفع صورة التوقيع (PNG)' : 'Upload Signature Image'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadAsset(e, 'signatureData')} />
            </label>
            <label className="block rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-center text-xs font-bold text-slate-700 hover:border-[#2b6bb0] cursor-pointer">
              <Stamp className="w-3.5 h-3.5 inline me-1 text-[#1e4e8c]" />
              {isAr ? 'رفع الختم الرسمي للشركة' : 'Upload Official Stamp'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadAsset(e, 'stampData')} />
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="text-xs font-extrabold text-[#0b2242]">
              {isAr ? 'خيارات الطباعة وباركود Messenger' : 'Print & Messenger QR Options'}
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={currentInvoice.showSignatureOnPrint}
                onChange={(e) => patchInvoice({ showSignatureOnPrint: e.target.checked })}
                className="accent-[#1e4e8c]"
              />
              <span>{isAr ? 'إظهار التوقيع عند الطباعة' : 'Show signature on print'}</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={currentInvoice.showStampOnPrint}
                onChange={(e) => patchInvoice({ showStampOnPrint: e.target.checked })}
                className="accent-[#1e4e8c]"
              />
              <span>{isAr ? 'إظهار الختم الرسمي عند الطباعة' : 'Show official stamp on print'}</span>
            </label>
            <label className="block rounded-lg border border-dashed border-slate-300 bg-white px-2.5 py-1.5 text-center text-[11px] font-bold text-[#1e4e8c] hover:border-[#2b6bb0] cursor-pointer">
              {isAr ? 'رفع صورة QR مخصصة لـ Messenger' : 'Upload Custom Messenger QR'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadAsset(e, 'messengerQrData')} />
            </label>
          </div>
        </div>
      </div>

      {/* A4 Printable Invoice / Progress Certificate Sheet (ZERO TAX) */}
      <section
        ref={a4SheetRef}
        className="print-a4-sheet mx-auto max-w-[920px] rounded-2xl bg-white border border-slate-300 shadow-lg overflow-hidden"
        data-testid="a4-invoice-sheet"
      >
        {/* Top Brand Letterhead */}
        <div className="blueprint-bg text-white p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-4 border-[#c4cdd5]">
          <div className="flex items-center gap-3.5">
            <div className="logo-badge w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1.5 flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-white/30">
              <img src={logoSrc} alt={settings.brandName} className="w-full h-full object-contain rounded-full" />
            </div>
            <div>
              <h3 dir="ltr" className="text-xl font-black tracking-tight">{settings.brandName}</h3>
              <p dir="ltr" className="text-xs font-bold text-sky-200 mt-0.5">{settings.brandSubtitle}</p>
              <p dir="ltr" className="text-[11px] text-[#c4cdd5] mt-1 tabular-nums">
                Tel/WhatsApp: {settings.companyPhone} | {settings.companyEmail}
              </p>
              <p dir="ltr" className="text-[11px] text-sky-300 font-semibold">IG: {settings.companyInstagram}</p>
            </div>
          </div>

          <div className="text-start sm:text-end space-y-1.5">
            <div className="inline-block rounded-lg bg-white/12 border border-white/20 px-3 py-1 text-sm font-black tracking-wide">
              {docTitle}
            </div>
            <div className="no-print flex items-center gap-1.5 justify-end">
              <select
                aria-label={isAr ? 'نوع المستند' : 'Document Type'}
                value={currentInvoice.docType}
                onChange={(e) => patchInvoice({ docType: e.target.value as InvoiceDocType })}
                className="rounded-lg bg-[#07172e] border border-white/20 px-2 py-1 text-xs font-bold text-white"
              >
                <option value="invoice">{isAr ? 'فاتورة أعمال' : 'Invoice'}</option>
                <option value="certificate">{isAr ? 'مستخلص أعمال' : 'Progress Certificate'}</option>
                <option value="quotation">{isAr ? 'مقايسة / عرض سعر' : 'BOQ Quotation'}</option>
              </select>
            </div>
            <div className="text-xs text-[#c4cdd5] tabular-nums">
              {isAr ? 'رقم المستند:' : 'Doc #:'}{' '}
              <input
                type="text"
                aria-label={isAr ? 'رقم الفاتورة' : 'Invoice Number'}
                value={currentInvoice.number}
                onChange={(e) => patchInvoice({ number: e.target.value })}
                className="bg-transparent border-b border-white/30 text-white font-extrabold w-32 text-center focus:outline-none"
              />
            </div>
            <div className="text-xs text-[#c4cdd5] tabular-nums">
              {isAr ? 'التاريخ:' : 'Date:'}{' '}
              <input
                type="date"
                aria-label={isAr ? 'تاريخ الفاتورة' : 'Invoice Date'}
                value={currentInvoice.date}
                onChange={(e) => patchInvoice({ date: e.target.value })}
                className="bg-transparent border-b border-white/30 text-white font-bold focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Client & Project Block */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#1e4e8c]">
                {isAr ? 'بيانات العميل / الجهة المحرر لها' : 'Bill To / Client Details'}
              </div>
              <input
                type="text"
                aria-label={isAr ? 'اسم العميل' : 'Client Name'}
                placeholder={isAr ? 'اسم العميل أو الشركة' : 'Client / Company Name'}
                value={currentInvoice.clientName}
                onChange={(e) => patchInvoice({ clientName: e.target.value })}
                className="w-full bg-white rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-bold text-[#0b2242]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder={isAr ? 'رقم الهاتف' : 'Phone'}
                  value={currentInvoice.clientPhone}
                  onChange={(e) => patchInvoice({ clientPhone: e.target.value })}
                  className="bg-white rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                />
                <input
                  type="text"
                  placeholder={isAr ? 'العنوان / الموقع' : 'Address / Site'}
                  value={currentInvoice.clientAddress}
                  onChange={(e) => patchInvoice({ clientAddress: e.target.value })}
                  className="bg-white rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#1e4e8c]">
                {isAr ? 'المشروع المرتبط' : 'Associated Project'}
              </div>
              <select
                aria-label={isAr ? 'المشروع المرتبط بالفاتورة' : 'Associated Project'}
                value={currentInvoice.projectId}
                onChange={(e) => {
                  const p = projects.find((x) => x.id === e.target.value);
                  patchInvoice({
                    projectId: e.target.value,
                    clientName: p ? p.client : currentInvoice.clientName,
                    clientAddress: p ? p.location : currentInvoice.clientAddress,
                  });
                }}
                className="w-full bg-white rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-bold text-[#0b2242]"
              >
                <option value="">{isAr ? 'مستند عام (بدون ربط مشروع)' : 'General Document'}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500">
                {isAr ? 'العملة المعتمدة: الجنيه المصري (EGP) — مستند صافي بدون ضرائب.' : 'Currency: Egyptian Pound (EGP) — Net document.'}
              </p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-start">
              <thead className="bg-[#0b2242] text-white font-extrabold">
                <tr>
                  <th className="p-2.5 text-center w-10">#</th>
                  <th className="p-2.5 text-start">{isAr ? 'بيان الأعمال / البند الهندسي' : 'Work Description / BOQ Item'}</th>
                  <th className="p-2.5 text-center w-20">{isAr ? 'الوحدة' : 'Unit'}</th>
                  <th className="p-2.5 text-center w-20">{isAr ? 'الكمية' : 'Qty'}</th>
                  <th className="p-2.5 text-center w-28">{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                  <th className="p-2.5 text-end w-32">{isAr ? 'الإجمالي' : 'Line Total'}</th>
                  <th className="p-2.5 text-center w-10 no-print"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {currentInvoice.items.map((row, idx) => {
                  const lineTotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
                  return (
                    <tr key={row.id}>
                      <td className="p-2 text-center font-bold text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.desc}
                          onChange={(e) => updateLine(row.id, { desc: e.target.value })}
                          placeholder={isAr ? 'وصف البند الهندسي...' : 'Item description...'}
                          className="w-full bg-transparent font-semibold text-slate-800 focus:outline-none focus:bg-sky-50/60 rounded px-1 py-0.5"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <input
                          type="text"
                          value={row.unit}
                          onChange={(e) => updateLine(row.id, { unit: e.target.value })}
                          className="w-16 text-center bg-transparent focus:outline-none focus:bg-sky-50/60 rounded py-0.5"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.qty}
                          onChange={(e) => updateLine(row.id, { qty: Number(e.target.value) || 0 })}
                          className="w-16 text-center bg-transparent font-bold tabular-nums focus:outline-none focus:bg-sky-50/60 rounded py-0.5"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.price}
                          onChange={(e) => updateLine(row.id, { price: Number(e.target.value) || 0 })}
                          className="w-24 text-center bg-transparent font-bold tabular-nums focus:outline-none focus:bg-sky-50/60 rounded py-0.5"
                        />
                      </td>
                      <td className="p-2 text-end font-black text-[#0b2242] tabular-nums whitespace-nowrap">
                        {formatEGP(lineTotal, lang)}
                      </td>
                      <td className="p-2 text-center no-print">
                        <button
                          type="button"
                          onClick={() => removeLine(row.id)}
                          aria-label={`Remove line ${idx + 1}`}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="no-print">
            <button
              type="button"
              onClick={addEmptyLine}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#2b6bb0] text-[#1e4e8c] hover:bg-sky-50 px-3 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {isAr ? 'إضافة سطر بند جديد' : 'Add Line Item'}
            </button>
          </div>

          {/* Net Total Box — STRICTLY ZERO TAX */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-7">
              <label className="form-label" htmlFor="inv-notes">
                {isAr ? 'شروط وملاحظات المستند' : 'Terms & Notes'}
              </label>
              <textarea
                id="inv-notes"
                rows={3}
                value={currentInvoice.notes}
                onChange={(e) => patchInvoice({ notes: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 focus:outline-none focus:border-[#2b6bb0]"
              />
            </div>

            <div className="md:col-span-5 rounded-xl border-2 border-[#0b2242] bg-[#0b2242] text-white p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#c4cdd5]">
                <span>{isAr ? 'مجموع البنود الصافي' : 'Items Net Subtotal'}</span>
                <span className="font-bold tabular-nums" data-testid="invoice-subtotal">
                  {formatEGP(totalDue, lang)}
                </span>
              </div>
              <div className="border-t border-white/20 pt-2 flex items-center justify-between">
                <span className="text-sm font-black">{isAr ? 'الإجمالي المستحق للدفع' : 'Total Due'}</span>
                <span className="text-xl font-black text-amber-300 tabular-nums" data-testid="invoice-total-due">
                  {formatEGP(totalDue, lang)}
                </span>
              </div>
            </div>
          </div>

          {/* Signature, Official Stamp, Digital Verification QR, and Instagram & Messenger QR Codes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-4 border-t border-slate-200 items-stretch">
            {/* Signature & Stamp */}
            <div className="rounded-xl border border-slate-200 p-3 text-center min-h-[126px] flex flex-col justify-between">
              <div className="text-[11px] font-extrabold text-[#1e4e8c]">
                {isAr ? 'التوقيع المعتمد والختم الرسمي' : 'Authorized Signature & Official Stamp'}
              </div>
              <div className="flex items-center justify-center gap-3 my-1 min-h-[68px]">
                {currentInvoice.showSignatureOnPrint && settings.signatureData ? (
                  <img src={settings.signatureData} alt="Authorized Signature" className="max-h-16 max-w-[120px] object-contain" />
                ) : (
                  <span className="text-[11px] text-slate-400 italic">
                    {isAr ? 'توقيع المهندس المسؤول' : 'Engineer Signature'}
                  </span>
                )}
                {currentInvoice.showStampOnPrint && settings.stampData && (
                  <img src={settings.stampData} alt="Official Company Stamp" className="max-h-16 max-w-[78px] object-contain opacity-90" />
                )}
              </div>
              <div className="text-[11px] font-black text-[#0b2242] border-t border-slate-200 pt-1">
                {settings.brandSubtitle}
              </div>
            </div>

            {/* Digital Document Verification QR */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 flex flex-col items-center justify-center text-center">
              {verifyQrDataUrl && (
                <img
                  src={verifyQrDataUrl}
                  alt="Digital Verification QR Code"
                  data-testid="invoice-verify-qr"
                  className="w-20 h-20 object-contain bg-white rounded p-0.5 border border-emerald-200"
                />
              )}
              <div className="text-[11px] font-black text-emerald-900 mt-1">
                {isAr ? 'تحقق رقمي من المستند' : 'Digital Doc Verify'}
              </div>
              <div dir="ltr" className="text-[10px] font-mono font-bold text-emerald-700 tabular-nums">
                {verificationInfo.verifyCode}
              </div>
              <button
                type="button"
                onClick={() => onOpenDigitalView(verificationInfo.url)}
                data-testid="invoice-open-digital-inline-btn"
                className="no-print mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold text-[#1e4e8c] hover:underline cursor-pointer"
              >
                <ExternalLink className="w-2.5 h-2.5" />
                <span>{isAr ? 'فتح النسخة الرقمية' : 'Open Digital'}</span>
              </button>
            </div>

            {/* Instagram QR */}
            <div className="rounded-xl border border-slate-200 p-3 flex flex-col items-center justify-center text-center">
              {igQrDataUrl && (
                <img
                  src={igQrDataUrl}
                  alt="Instagram QR Code"
                  data-testid="invoice-instagram-qr"
                  className="w-20 h-20 object-contain"
                />
              )}
              <div className="text-[11px] font-extrabold text-[#0b2242] mt-1">Instagram</div>
              <div dir="ltr" className="text-[10px] text-slate-500">{settings.companyInstagram}</div>
            </div>

            {/* Messenger QR */}
            <div className="rounded-xl border border-slate-200 p-3 flex flex-col items-center justify-center text-center">
              {msgQrDataUrl && (
                <img
                  src={msgQrDataUrl}
                  alt="Messenger QR Code"
                  data-testid="invoice-messenger-qr"
                  className="w-20 h-20 object-contain"
                />
              )}
              <div className="text-[11px] font-extrabold text-[#1e4e8c] mt-1">Messenger</div>
              <div className="text-[10px] text-slate-500">{isAr ? 'تواصل مباشر معنا' : 'Direct Message Us'}</div>
            </div>
          </div>

          {/* MAK Gold Copyright Footer inside A4 Sheet */}
          <div className="pt-3 border-t border-slate-200 flex justify-center">
            <MakCopyrightBadge lang={lang} customMakLogo={settings.makLogoData} variant="print" />
          </div>
        </div>
      </section>

      {/* Digital Verification QR Modal */}
      <DocumentQrModal
        open={showQrModal}
        lang={lang}
        docLabel={docTitle}
        docNumber={currentInvoice.number}
        subtitle={currentInvoice.clientName || associatedProjectName || undefined}
        amountLabel={formatEGP(totalDue, lang)}
        verifyUrl={verificationInfo.url}
        verifyCode={verificationInfo.verifyCode}
        onOpenDigitalView={(targetUrl) => {
          setShowQrModal(false);
          onOpenDigitalView(targetUrl);
        }}
        onToast={onToast}
        onClose={() => setShowQrModal(false)}
      />
    </div>
  );
};
