import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Languages,
  Printer,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO } from '../data/defaults';
import type { AppState, Lang, SystemSettings } from '../types';
import { formatEGP, numberToWordsEGP } from '../utils/calculations';
import type { ParsedVerificationResult } from '../utils/digitalVerify';
import { MakCopyrightBadge } from './MakCopyrightBadge';

/* ==================== 1. Reusable QR Share & Verification Modal ==================== */
interface DocumentQrModalProps {
  open: boolean;
  lang: Lang;
  docLabel: string;
  docNumber: string;
  subtitle?: string;
  amountLabel?: string;
  verifyUrl: string;
  verifyCode: string;
  onOpenDigitalView: (url: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export const DocumentQrModal: React.FC<DocumentQrModalProps> = ({
  open,
  lang,
  docLabel,
  docNumber,
  subtitle,
  amountLabel,
  verifyUrl,
  verifyCode,
  onOpenDigitalView,
  onToast,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!open || !verifyUrl) return;
    QRCode.toDataURL(verifyUrl, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b2242', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, verifyUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      onToast(
        isAr ? 'تم نسخ رابط التحقق الرقمي بنجاح.' : 'Digital verification link copied.',
        'success'
      );
    } catch {
      onToast(isAr ? 'تعذر النسخ التلقائي.' : 'Clipboard copy unavailable.', 'info');
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR_${docNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onToast(
      isAr ? `تم تحميل صورة باركود التحقق للمستند ${docNumber}.` : `Downloaded verification QR for ${docNumber}.`,
      'success'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-qr-modal-title"
      data-testid="document-qr-modal"
      className="fixed inset-0 z-[65] bg-[#0b2242]/75 backdrop-blur-xs flex items-center justify-center p-4 no-print"
    >
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">
        <div className="blueprint-bg text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 id="doc-qr-modal-title" className="text-sm sm:text-base font-black flex items-center gap-2">
              <QrCode className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">{isAr ? 'رمز QR للتحقق الرقمي' : 'Digital Verification QR'}</span>
            </h3>
            <div className="text-[11px] text-[#c4cdd5] mt-0.5 flex items-center gap-1.5 tabular-nums">
              <span>{docLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-white">{docNumber}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق نافذة رمز QR' : 'Close QR modal'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-col items-center text-center">
            <div className="p-3 rounded-xl border border-slate-200 bg-white">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${docNumber}`}
                  data-testid="document-qr-image"
                  className="w-52 h-52 object-contain"
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-xs text-slate-400">
                  {isAr ? 'جاري توليد الرمز...' : 'Generating QR...'}
                </div>
              )}
            </div>

            <div className="mt-3 space-y-1">
              {subtitle && <div className="text-sm font-black text-[#0b2242]">{subtitle}</div>}
              {amountLabel && (
                <div className="text-base font-black text-emerald-700 tabular-nums">{amountLabel}</div>
              )}
              <div className="text-xs text-slate-500 flex items-center justify-center gap-2 tabular-nums">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {isAr ? 'رمز التحقق:' : 'Verify Code:'}
                </span>
                <span className="font-mono font-bold text-[#0b2242]" data-testid="document-qr-verify-code">
                  {verifyCode}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 text-center leading-relaxed border-t border-slate-100 pt-3">
            {isAr
              ? 'عند مسح هذا الرمز بأي هاتف، سيتم التوجيه مباشرة إلى النسخة الرقمية المعتمدة للتحقق الفوري من صحة البيانات.'
              : 'Scanning this QR code on any phone redirects straight to the official digital version for instant verification.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenDigitalView(verifyUrl)}
              data-testid="open-digital-version-btn"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs font-extrabold cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-amber-300" />
              <span>{isAr ? 'فتح النسخة الرقمية للتحقق' : 'Open Digital Version'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyUrl}
              data-testid="copy-verify-url-btn"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0b2242] px-3 py-2 text-xs font-extrabold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#1e4e8c]" />
              <span>{isAr ? 'نسخ رابط التحقق' : 'Copy Verify Link'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadQr}
              data-testid="download-qr-png-btn"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0b2242] px-3 py-2 text-xs font-extrabold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span>{isAr ? 'تحميل صورة QR' : 'Download QR PNG'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 2. Dedicated Digital Verification Portal Page ==================== */
interface DigitalVerificationViewProps {
  result: ParsedVerificationResult;
  state: AppState;
  onExitVerification: () => void;
  onOpenLightbox: (src: string, title: string, type: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const DigitalVerificationView: React.FC<DigitalVerificationViewProps> = ({
  result,
  state,
  onExitVerification,
  onOpenLightbox,
  onToast,
}) => {
  const [viewLang, setViewLang] = useState<Lang>(state.settings.lang);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const isAr = viewLang === 'ar';

  useEffect(() => {
    const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (!currentUrl || !result.valid) return;
    QRCode.toDataURL(currentUrl, {
      width: 140,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b2242', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [result]);

  const handleCopyCurrentLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      onToast(isAr ? 'تم نسخ رابط المستند الرقمي.' : 'Digital document link copied.', 'success');
    } catch {
      onToast(isAr ? 'تعذر النسخ التلقائي.' : 'Clipboard copy unavailable.', 'info');
    }
  };

  const handlePrint = () => {
    document.body.classList.remove('printing-voucher', 'printing-booklet');
    window.print();
  };

  const settings: SystemSettings = state.settings;
  const logoSrc = settings.companyLogoData || DEFAULT_COMPANY_LOGO;

  // Invalid or tampered QR URL state
  if (!result.valid) {
    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-testid="digital-verification-invalid"
        className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4"
      >
        <div className="max-w-lg w-full rounded-2xl bg-white border border-rose-200 shadow-lg overflow-hidden">
          <div className="bg-rose-700 text-white px-6 py-4 flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-200 shrink-0" />
            <div>
              <h1 className="text-base font-black">
                {isAr ? 'تعذر التحقق من المستند الرقمي' : 'Digital Document Verification Failed'}
              </h1>
              <p className="text-xs text-rose-100 mt-0.5">
                {result.reason === 'tampered'
                  ? isAr
                    ? 'تم اكتشاف تعديل أو عدم تطابق في رمز التحقق الإلكتروني للمستند.'
                    : 'Integrity checksum mismatch — this document link may have been altered.'
                  : isAr
                    ? 'رابط التحقق غير مكتمل أو غير صالح.'
                    : 'The verification link is incomplete or malformed.'}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-4 text-sm text-slate-600">
            <p className="leading-relaxed">
              {isAr
                ? 'يرجى إعادة مسح رمز QR الأصلي المطبوع على السند أو الفاتورة، أو التواصل مع إدارة الشركة للتأكد من صحة المستند.'
                : 'Please rescan the original QR code printed on the voucher or invoice, or contact Precise Engineering Co. to confirm authenticity.'}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onExitVerification}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs font-extrabold cursor-pointer"
              >
                {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                <span>{isAr ? 'الدخول إلى النظام الرئيسي' : 'Open Main System'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewLang((l) => (l === 'ar' ? 'en' : 'ar'))}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <Languages className="w-4 h-4" />
                <span>{isAr ? 'English' : 'العربية'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Cross-check against local records when opened on the issuing device
  const matchedLocalPayment =
    result.kind === 'voucher'
      ? state.payments.find(
          (p) => p.voucherNo === result.snapshot.no && Math.abs(p.amount - result.snapshot.amt) < 0.01
        )
      : undefined;

  const matchedLocalInvoice =
    result.kind === 'invoice'
      ? [state.currentInvoice, ...state.savedInvoices].find(
          (inv) => inv.number === result.snapshot.no
        )
      : undefined;

  const isLocalSyncedMatch = Boolean(matchedLocalPayment || matchedLocalInvoice);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="digital-verification-page"
      className="min-h-screen bg-slate-100 flex flex-col"
    >
      {/* Clean Top Verification Utility Bar (No Print) */}
      <header className="no-print bg-[#0b2242] text-white border-b border-white/15 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-black truncate">
                {isAr ? 'بوابة التحقق الرقمي من المستندات' : 'Digital Document Verification Portal'}
              </div>
              <div className="text-[11px] text-[#c4cdd5] flex items-center gap-2 tabular-nums">
                <span className="text-emerald-300 font-bold">
                  {isAr ? 'مستند موثّق ✓' : 'Verified ✓'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono" data-testid="verified-checksum-code">
                  {result.verifyCode}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-sky-300" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyCurrentLink}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'نسخ الرابط' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0b2242] px-3 py-2 text-xs font-black cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAr ? 'طباعة / PDF' : 'Print / PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onExitVerification}
              data-testid="exit-verification-btn"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#0b2242] hover:bg-slate-100 px-3 py-2 text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{isAr ? 'العودة للنظام' : 'Back to App'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Verified Document Body */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-5 py-6 space-y-4">
        {/* Authentic Integrity Strip */}
        <section
          data-testid="verification-authenticity-banner"
          className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="text-xs sm:text-sm">
              <div className="font-black text-emerald-900">
                {isAr
                  ? 'تم التحقق من سلامة المستند الرقمي — البيانات مطابقة للأصل ولم يتم التلاعب بها'
                  : 'Digital Integrity Confirmed — Document matches original issued record'}
              </div>
              <div className="text-[11px] text-emerald-800/80 flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                <span>
                  {isAr ? 'رمز المصادقة:' : 'Verification Code:'} <strong className="font-mono">{result.verifyCode}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isLocalSyncedMatch
                    ? isAr
                      ? 'متطابق أيضاً مع السجل المحلي المحفوظ بالجهاز'
                      : 'Also matched with local device ledger'
                    : isAr
                      ? 'تحقق مستقل عبر التوقيع الرقمي المدمج في QR'
                      : 'Verified independently via embedded QR checksum'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Render Verified Digital Voucher */}
        {result.kind === 'voucher' && (() => {
          const s = result.snapshot;
          const titleAr =
            s.k === 'payment'
              ? 'سند صرف مالي رسمي'
              : s.k === 'purchase'
                ? 'سند توريد واستلام مشتريات'
                : 'سند قبض رسمي';
          const titleEn =
            s.k === 'payment'
              ? 'OFFICIAL PAYMENT VOUCHER'
              : s.k === 'purchase'
                ? 'PURCHASE & SUPPLY VOUCHER'
                : 'OFFICIAL RECEIPT VOUCHER';
          const partyLabel =
            s.k === 'payment'
              ? isAr
                ? 'صُرف إلى السيد / الجهة المستفيدة'
                : 'Paid To (Beneficiary)'
              : s.k === 'purchase'
                ? isAr
                  ? 'المورد / المخزن المعتمد'
                  : 'Approved Supplier'
                : isAr
                  ? 'استلمنا من السيد / السادة'
                  : 'Received From (Payer)';

          return (
            <article
              data-testid="verified-digital-voucher"
              className="print-a4-sheet bg-white rounded-2xl border-2 border-[#0b2242] overflow-hidden shadow-md"
            >
              <div className="h-1.5 bg-gradient-to-r from-[#0b2242] via-[#d9a441] to-[#1e4e8c]" />

              {/* Letterhead */}
              <div className="blueprint-bg text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/15">
                <div className="flex items-center gap-3.5">
                  <div className="logo-badge w-14 h-14 sm:w-16 sm:h-16 rounded-full p-1.5 flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-white/30">
                    <img src={logoSrc} alt={s.br} className="w-full h-full object-contain rounded-full" />
                  </div>
                  <div>
                    <h1 dir="ltr" className="text-lg font-black tracking-tight">{s.br}</h1>
                    <div dir="ltr" className="text-xs font-bold text-sky-200">{s.sub}</div>
                    <div dir="ltr" className="text-[11px] text-[#c4cdd5] mt-0.5 tabular-nums">
                      Tel: {s.ph} | {s.em}
                    </div>
                  </div>
                </div>

                <div className="sm:text-end space-y-1">
                  <div className="text-lg font-black text-amber-300">{isAr ? titleAr : titleEn}</div>
                  <div className="text-[11px] font-bold text-[#c4cdd5]">{isAr ? titleEn : titleAr}</div>
                  <div className="text-xs font-extrabold tabular-nums flex sm:justify-end items-center gap-2 pt-0.5">
                    <span className="bg-white/10 border border-white/20 rounded px-2 py-0.5" data-testid="verified-doc-number">
                      {s.no}
                    </span>
                    <span className="text-sky-100">{s.dt}</span>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Party & Amount */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                  <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x sm:rtl:divide-x-reverse divide-slate-200">
                    <div className="sm:col-span-7 p-4">
                      <div className="text-[11px] font-bold text-slate-500">{partyLabel}</div>
                      <div className="text-lg font-black text-[#0b2242] mt-1" data-testid="verified-party-name">
                        {s.pty}
                      </div>
                      {s.prj && (
                        <div className="text-xs text-slate-600 mt-1">
                          <span className="text-slate-500">{isAr ? 'المشروع:' : 'Project:'}</span>{' '}
                          <strong className="text-[#0b2242]">{s.prj}</strong>
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-5 p-4 bg-white flex flex-col justify-center sm:items-end">
                      <div className="text-[11px] font-bold text-slate-500">
                        {isAr ? 'المبلغ الصافي (بدون ضريبة)' : 'Net Amount (Zero-Tax)'}
                      </div>
                      <div className="text-2xl sm:text-3xl font-black text-emerald-700 tabular-nums mt-0.5" data-testid="verified-amount">
                        {formatEGP(s.amt, viewLang)}
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-slate-200 bg-amber-50/60 px-4 py-2.5 space-y-0.5">
                    <div className="text-xs font-extrabold text-[#0b2242]">
                      <span className="text-amber-800">{isAr ? 'المبلغ بالحروف: ' : 'In Words: '}</span>
                      {numberToWordsEGP(s.amt, viewLang)}
                    </div>
                    <div dir={isAr ? 'ltr' : 'rtl'} className="text-[11px] text-slate-600 font-semibold">
                      {numberToWordsEGP(s.amt, isAr ? 'en' : 'ar')}
                    </div>
                  </div>
                </div>

                {/* Details */}
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs sm:text-sm">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="font-bold text-slate-500">{isAr ? 'وسيلة الدفع / الصرف' : 'Payment Method'}</span>
                    <span className="font-extrabold text-[#0b2242]">{s.mth || '—'}</span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="font-bold text-slate-500">{isAr ? 'الرقم المرجعي' : 'Reference Number'}</span>
                    <span className="font-bold text-slate-800 tabular-nums">{s.ref || '—'}</span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="font-bold text-slate-500">{isAr ? 'الحالة / التصنيف' : 'Status / Category'}</span>
                    <span className="font-extrabold text-[#1e4e8c]">{s.st || (isAr ? 'معتمد رقمياً' : 'Digitally Verified')}</span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="font-bold text-slate-500">{isAr ? 'وذلك عن (البيان)' : 'Purpose / Notes'}</span>
                    <span className="font-semibold text-slate-800 text-end max-w-[65%]">{s.pur || '—'}</span>
                  </div>
                </div>

                {/* Optional Itemized Lines for Purchase Vouchers */}
                {s.li && s.li.length > 0 && (
                  <div className="rounded-xl border border-slate-200 overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-[#0b2242] text-white font-extrabold">
                        <tr>
                          <th className="p-2.5 text-start">{isAr ? 'الصنف / التوريد' : 'Item'}</th>
                          <th className="p-2.5 text-center">{isAr ? 'الكمية' : 'Qty'}</th>
                          <th className="p-2.5 text-center">{isAr ? 'الوحدة' : 'Unit'}</th>
                          <th className="p-2.5 text-end">{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                          <th className="p-2.5 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {s.li.map((row, idx) => (
                          <tr key={idx}>
                            <td className="p-2.5 font-bold text-[#0b2242]">{row[0]}</td>
                            <td className="p-2.5 text-center tabular-nums">{row[1]}</td>
                            <td className="p-2.5 text-center text-slate-600">{row[2]}</td>
                            <td className="p-2.5 text-end tabular-nums">{formatEGP(row[3], viewLang)}</td>
                            <td className="p-2.5 text-end font-black text-[#0b2242] tabular-nums">{formatEGP(row[4], viewLang)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Matched Local Receipt Proof + QR Seal */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-2 border-t border-slate-200">
                  <div className="sm:col-span-8 space-y-2">
                    {matchedLocalPayment?.receiptData ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileCheck2 className="w-5 h-5 text-emerald-700 shrink-0" />
                          <div className="min-w-0 text-xs">
                            <div className="font-black text-emerald-900">
                              {isAr ? 'إيصال التحويل الأصلي متاح على هذا الجهاز' : 'Original Receipt Proof Available Locally'}
                            </div>
                            <div className="text-slate-600 truncate">{matchedLocalPayment.receiptName}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenLightbox(
                              matchedLocalPayment.receiptData,
                              `${matchedLocalPayment.voucherNo} — ${matchedLocalPayment.receiptName}`,
                              matchedLocalPayment.receiptType
                            )
                          }
                          className="no-print inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 hover:border-[#1e4e8c] px-2.5 py-1.5 text-xs font-bold text-[#1e4e8c] shrink-0 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isAr ? 'معاينة الإيصال' : 'View Receipt'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 leading-relaxed">
                        {isAr
                          ? 'هذه النسخة الرقمية صادرة إلكترونياً عن نظام شركة بريساسي الهندسية وتُعد مرجعاً سريعاً للتحقق من بيانات السند الصافي بدون ضرائب.'
                          : 'This digital copy was issued electronically by Precise Engineering Co. for instant verification of net zero-tax voucher records.'}
                      </div>
                    )}
                  </div>

                  {qrDataUrl && (
                    <div className="sm:col-span-4 flex items-center justify-center sm:justify-end gap-3">
                      <img src={qrDataUrl} alt="Verified Voucher QR" className="w-20 h-20 border border-slate-200 rounded-lg p-1" />
                      <div className="text-[11px] text-slate-600 tabular-nums">
                        <div className="font-black text-[#0b2242]">{s.no}</div>
                        <div className="font-mono text-[10px] text-emerald-700 font-bold mt-0.5">{result.verifyCode}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* MAK Attribution */}
                <div className="pt-3 border-t border-slate-200 flex justify-center">
                  <MakCopyrightBadge lang={viewLang} customMakLogo={settings.makLogoData} variant="print" />
                </div>
              </div>
            </article>
          );
        })()}

        {/* Render Verified Digital Invoice / Progress Certificate / Quotation */}
        {result.kind === 'invoice' && (() => {
          const s = result.snapshot;
          const docTitle =
            s.dt === 'certificate'
              ? isAr
                ? 'مستخلص أعمال هندسية'
                : 'PROGRESS CERTIFICATE'
              : s.dt === 'quotation'
                ? isAr
                  ? 'مقايسة وعرض سعر هندسي'
                  : 'BOQ QUOTATION'
                : isAr
                  ? 'فاتورة أعمال ومقاولات'
                  : 'ENGINEERING INVOICE';

          return (
            <article
              data-testid="verified-digital-invoice"
              className="print-a4-sheet bg-white rounded-2xl border-2 border-[#0b2242] overflow-hidden shadow-md"
            >
              <div className="h-1.5 bg-gradient-to-r from-[#0b2242] via-[#d9a441] to-[#1e4e8c]" />

              {/* Letterhead */}
              <div className="blueprint-bg text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/15">
                <div className="flex items-center gap-3.5">
                  <div className="logo-badge w-14 h-14 sm:w-16 sm:h-16 rounded-full p-1.5 flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-white/30">
                    <img src={logoSrc} alt={s.br} className="w-full h-full object-contain rounded-full" />
                  </div>
                  <div>
                    <h1 dir="ltr" className="text-lg font-black tracking-tight">{s.br}</h1>
                    <div dir="ltr" className="text-xs font-bold text-sky-200">{s.sub}</div>
                    <div dir="ltr" className="text-[11px] text-[#c4cdd5] mt-0.5 tabular-nums">
                      Tel: {s.ph} | {s.em}
                    </div>
                  </div>
                </div>

                <div className="sm:text-end space-y-1">
                  <div className="text-lg font-black text-amber-300 flex sm:justify-end items-center gap-1.5">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>{docTitle}</span>
                  </div>
                  <div className="text-xs font-extrabold tabular-nums flex sm:justify-end items-center gap-2">
                    <span className="bg-white/10 border border-white/20 rounded px-2 py-0.5" data-testid="verified-doc-number">
                      {s.no}
                    </span>
                    <span className="text-sky-100">{s.d}</span>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Client & Project Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs sm:text-sm">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-[#1e4e8c]">
                      {isAr ? 'بيانات العميل / الجهة المحرر لها' : 'Bill To / Client'}
                    </div>
                    <div className="text-base font-black text-[#0b2242]" data-testid="verified-client-name">
                      {s.cn || (isAr ? 'عميل عام' : 'General Client')}
                    </div>
                    {(s.cp || s.ca) && (
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 tabular-nums">
                        {s.cp && <span>{s.cp}</span>}
                        {s.cp && s.ca && <span aria-hidden="true">·</span>}
                        {s.ca && <span>{s.ca}</span>}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-[#1e4e8c]">
                      {isAr ? 'المشروع وملخص المستند' : 'Project & Summary'}
                    </div>
                    <div className="text-sm font-black text-[#0b2242]">
                      {s.prj || (isAr ? 'مستند عام' : 'General Document')}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {isAr ? `عدد البنود: ${s.cnt} • صافي بدون ضرائب` : `Line items: ${s.cnt} • Net Zero-Tax`}
                    </div>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="rounded-xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-xs text-start">
                    <thead className="bg-[#0b2242] text-white font-extrabold">
                      <tr>
                        <th className="p-2.5 text-center w-10">#</th>
                        <th className="p-2.5 text-start">{isAr ? 'بيان الأعمال / البند الهندسي' : 'Work Description / BOQ Item'}</th>
                        <th className="p-2.5 text-center w-20">{isAr ? 'الوحدة' : 'Unit'}</th>
                        <th className="p-2.5 text-center w-20">{isAr ? 'الكمية' : 'Qty'}</th>
                        <th className="p-2.5 text-end w-28">{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                        <th className="p-2.5 text-end w-32">{isAr ? 'الإجمالي' : 'Line Total'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {s.it.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-4 text-center text-slate-400">
                            {isAr ? 'لا توجد بنود مسجلة في هذا المستند.' : 'No line items recorded.'}
                          </td>
                        </tr>
                      ) : (
                        s.it.map((row, idx) => {
                          const lineTotal = (Number(row[2]) || 0) * (Number(row[3]) || 0);
                          return (
                            <tr key={idx}>
                              <td className="p-2.5 text-center font-bold text-slate-500 tabular-nums">{idx + 1}</td>
                              <td className="p-2.5 font-bold text-[#0b2242]">{row[0] || '—'}</td>
                              <td className="p-2.5 text-center text-slate-600">{row[1]}</td>
                              <td className="p-2.5 text-center font-bold tabular-nums">{row[2]}</td>
                              <td className="p-2.5 text-end tabular-nums">{formatEGP(row[3], viewLang)}</td>
                              <td className="p-2.5 text-end font-black text-[#0b2242] tabular-nums whitespace-nowrap">
                                {formatEGP(lineTotal, viewLang)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  {s.more && s.more > 0 && (
                    <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 text-[11px] font-bold text-slate-600 text-center">
                      {isAr
                        ? `+ ${s.more} بند إضافي مدرج ضمن الإجمالي الصافي الرسمي للمستند.`
                        : `+ ${s.more} additional line item(s) included in the official net total below.`}
                    </div>
                  )}
                </div>

                {/* Net Total & Notes */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-7 space-y-2">
                    {s.n && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                        <div className="font-extrabold text-[#0b2242] mb-1">
                          {isAr ? 'شروط وملاحظات المستند' : 'Terms & Notes'}
                        </div>
                        <p className="leading-relaxed">{s.n}</p>
                      </div>
                    )}
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs">
                      <span className="font-extrabold text-amber-900">
                        {isAr ? 'التفقيط: ' : 'Amount in Words: '}
                      </span>
                      <span className="font-bold text-[#0b2242]">{numberToWordsEGP(s.tot, viewLang)}</span>
                    </div>
                  </div>

                  <div className="md:col-span-5 rounded-xl border-2 border-[#0b2242] bg-[#0b2242] text-white p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#c4cdd5]">
                      <span>{isAr ? 'إجمالي صافي البنود' : 'Net Subtotal'}</span>
                      <span className="font-bold tabular-nums">{formatEGP(s.tot, viewLang)}</span>
                    </div>
                    <div className="border-t border-white/20 pt-2 flex items-center justify-between">
                      <span className="text-sm font-black">{isAr ? 'الإجمالي المستحق' : 'Total Due'}</span>
                      <span className="text-xl font-black text-amber-300 tabular-nums" data-testid="verified-amount">
                        {formatEGP(s.tot, viewLang)}
                      </span>
                    </div>
                    <div className="text-[10px] text-sky-200">
                      {isAr ? 'صافي بالكامل بدون أي ضرائب' : 'Net total — Zero tax applied'}
                    </div>
                  </div>
                </div>

                {/* Verification QR Footer */}
                <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <MakCopyrightBadge lang={viewLang} customMakLogo={settings.makLogoData} variant="print" />
                  {qrDataUrl && (
                    <div className="flex items-center gap-2.5">
                      <img src={qrDataUrl} alt="Verified Document QR" className="w-16 h-16 border border-slate-200 rounded-lg p-1" />
                      <div className="text-[10px] text-slate-600 tabular-nums">
                        <div className="font-black text-[#0b2242]">{s.no}</div>
                        <div className="font-mono text-emerald-700 font-bold">{result.verifyCode}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })()}
      </main>
    </div>
  );
};
