import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileCheck2,
  FileDown,
  ImageDown,
  Languages,
  PenLine,
  Printer,
  QrCode,
  Stamp,
  X,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO } from '../data/defaults';
import type { Lang, SystemSettings, VoucherPayload } from '../types';
import { formatEGP, numberToWordsEGP } from '../utils/calculations';
import { buildVoucherVerificationUrl } from '../utils/digitalVerify';
import { exportElementToPdf } from '../utils/pdfExport';
import { MakCopyrightBadge } from './MakCopyrightBadge';
import { SignaturePad } from './SignaturePad';

interface VoucherDocumentProps {
  voucher: VoucherPayload;
  projectName: string;
  settings: SystemSettings;
  lang: Lang;
  qrDataUrl?: string;
  verifyCode?: string;
  verifyUrl?: string;
  showSignature?: boolean;
  showStamp?: boolean;
  showQr?: boolean;
  showReceiptProof?: boolean;
  onOpenDigitalView?: (url: string) => void;
  onPreviewReceipt?: (src: string, title: string, type: string) => void;
}

function getVoucherMeta(kind: VoucherPayload['kind'], lang: Lang) {
  const isAr = lang === 'ar';
  if (kind === 'payment') {
    return {
      titleAr: 'سند صرف مالي رسمي',
      titleEn: 'OFFICIAL PAYMENT VOUCHER',
      partyLabel: isAr ? 'صُرف إلى السيد / الجهة المستفيدة' : 'Paid To (Beneficiary)',
      amountLabel: isAr ? 'مبلغ وقدره (صافي منصرف)' : 'Amount Disbursed (Net)',
      issuerSignLabel: isAr ? 'اعتماد المدير المالي / الهندسي' : 'Authorized Approver & Stamp',
      counterpartySignLabel: isAr ? 'توقيع المستلم بالاستلام' : 'Beneficiary Signature',
      accentHex: '#b45309',
      accentTextClass: 'text-[#9a3412]',
      badgeBorderClass: 'border-[#d9a441]/60',
    };
  }
  if (kind === 'purchase') {
    return {
      titleAr: 'سند توريد واستلام مشتريات',
      titleEn: 'PURCHASE & SUPPLY VOUCHER',
      partyLabel: isAr ? 'المورد / المخزن المعتمد' : 'Approved Supplier / Vendor',
      amountLabel: isAr ? 'إجمالي قيمة التوريد (صافي بدون ضريبة)' : 'Net Supply Value (Zero-Tax)',
      issuerSignLabel: isAr ? 'اعتماد المشتريات والمكتب الفني' : 'Procurement & Engineering Stamp',
      counterpartySignLabel: isAr ? 'توقيع المورد / أمين المخزن' : 'Supplier / Storekeeper Signature',
      accentHex: '#1e4e8c',
      accentTextClass: 'text-[#1e4e8c]',
      badgeBorderClass: 'border-sky-300/60',
    };
  }
  return {
    titleAr: 'سند قبض رسمي',
    titleEn: 'OFFICIAL RECEIPT VOUCHER',
    partyLabel: isAr ? 'استلمنا من السيد / السادة' : 'Received From (Payer)',
    amountLabel: isAr ? 'مبلغ وقدره (صافي مستلم)' : 'Amount Received (Net)',
    issuerSignLabel: isAr ? 'توقيع المستلم (الإدارة / المالية)' : 'Authorized Receiver & Stamp',
    counterpartySignLabel: isAr ? 'توقيع الدافع / المندوب' : 'Payer / Representative Signature',
    accentHex: '#047857',
    accentTextClass: 'text-emerald-800',
    badgeBorderClass: 'border-emerald-300/60',
  };
}

export const VoucherDocument: React.FC<VoucherDocumentProps> = ({
  voucher,
  projectName,
  settings,
  lang,
  qrDataUrl,
  verifyCode,
  verifyUrl,
  showSignature = true,
  showStamp = true,
  showQr = true,
  showReceiptProof = true,
  onOpenDigitalView,
  onPreviewReceipt,
}) => {
  const isAr = lang === 'ar';
  const meta = getVoucherMeta(voucher.kind, lang);
  const logoSrc = settings.companyLogoData || DEFAULT_COMPANY_LOGO;
  const amountWords = numberToWordsEGP(voucher.amount, lang);
  const secondaryWords = numberToWordsEGP(voucher.amount, isAr ? 'en' : 'ar');
  const hasImageReceipt = Boolean(
    voucher.receiptData &&
      (voucher.receiptType?.startsWith('image/') ||
        voucher.receiptData.startsWith('data:image/') ||
        /\.(png|jpe?g|webp|svg)$/i.test(voucher.receiptName || ''))
  );
  const hasPdfReceipt = Boolean(
    voucher.receiptData &&
      (voucher.receiptType?.includes('pdf') || voucher.receiptData.startsWith('data:application/pdf'))
  );

  return (
    <article
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="voucher-document"
      className="bg-white text-[#0f172a] border-2 border-[#0b2242] rounded-xl overflow-hidden max-w-[820px] mx-auto shadow-md print-a4-sheet"
    >
      {/* Architectural Gold Top Rule */}
      <div className="h-1.5 bg-gradient-to-r from-[#0b2242] via-[#d9a441] to-[#1e4e8c]" />

      {/* Header Letterhead */}
      <header className="blueprint-bg text-white px-5 py-4 sm:px-7 sm:py-5 border-b border-[#c4cdd5]/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="logo-badge w-14 h-14 sm:w-16 sm:h-16 rounded-full p-1.5 flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-white/30">
              <img src={logoSrc} alt={settings.brandName} className="w-full h-full object-contain rounded-full" />
            </div>
            <div>
              <h2 dir="ltr" className="text-base sm:text-lg font-black tracking-tight text-white">
                {settings.brandName}
              </h2>
              <div dir="ltr" className="text-xs font-bold text-sky-200">
                {settings.brandSubtitle}
              </div>
              <div dir="ltr" className="text-[11px] text-[#c4cdd5] mt-0.5">
                Tel: {settings.companyPhone} | {settings.companyEmail}
              </div>
            </div>
          </div>

          <div className={`sm:text-end border-t sm:border-t-0 pt-3 sm:pt-0 ${meta.badgeBorderClass}`}>
            <div className="text-base sm:text-xl font-black text-amber-300 tracking-wide">
              {isAr ? meta.titleAr : meta.titleEn}
            </div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#c4cdd5]">
              {isAr ? meta.titleEn : meta.titleAr}
            </div>
            <div className="mt-1.5 flex sm:justify-end items-center gap-3 text-xs font-extrabold tabular-nums">
              <span className="text-white bg-white/10 border border-white/20 rounded px-2 py-0.5">
                {voucher.voucherNo}
              </span>
              <span className="text-sky-100">{voucher.date}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="p-5 sm:p-7 space-y-5">
        {/* Highlighted Amount & Tafqeet Strip */}
        <section className="rounded-xl border border-slate-300 bg-slate-50/80 overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x sm:rtl:divide-x-reverse divide-slate-200">
            <div className="sm:col-span-7 p-4 flex flex-col justify-center">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {meta.partyLabel}
              </div>
              <div className="text-base sm:text-lg font-black text-[#0b2242] mt-1">{voucher.partyName}</div>
              {projectName && (
                <div className="text-xs font-semibold text-slate-600 mt-1">
                  <span className="text-slate-500">{isAr ? 'المشروع:' : 'Project:'}</span> {projectName}
                </div>
              )}
            </div>

            <div className="sm:col-span-5 p-4 bg-white flex flex-col justify-center sm:items-end">
              <div className="text-[11px] font-bold text-slate-500">{meta.amountLabel}</div>
              <div className={`text-2xl sm:text-3xl font-black tabular-nums mt-0.5 ${meta.accentTextClass}`}>
                {formatEGP(voucher.amount, lang)}
              </div>
              <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                {isAr ? 'صافي بدون أي ضرائب' : 'Net Amount — Zero Tax'}
              </div>
            </div>
          </div>

          {/* Automatic Tafqeet Row */}
          <div className="border-t border-slate-200 bg-amber-50/60 px-4 py-2.5 flex flex-col gap-0.5">
            <div className="text-xs font-extrabold text-[#0b2242]">
              <span className="text-amber-800">{isAr ? 'المبلغ بالحروف (التفقيط): ' : 'Amount in Words: '}</span>
              <span>{amountWords}</span>
            </div>
            <div dir={isAr ? 'ltr' : 'rtl'} className="text-[11px] font-semibold text-slate-600">
              {secondaryWords}
            </div>
          </div>
        </section>

        {/* Structured Details Table */}
        <section className="rounded-xl border border-slate-200 overflow-hidden text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x sm:rtl:divide-x-reverse divide-slate-200 bg-white">
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-500">{isAr ? 'وسيلة الدفع / الصرف:' : 'Payment Method:'}</span>
                <span className="font-extrabold text-[#0b2242]">{voucher.method}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-500">{isAr ? 'الرقم المرجعي:' : 'Reference No:'}</span>
                <span className="font-bold tabular-nums text-slate-800">{voucher.reference || '—'}</span>
              </div>
            </div>

            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-500">{isAr ? 'التصنيف / الحالة:' : 'Category / Status:'}</span>
                <span className="font-extrabold text-[#1e4e8c]">
                  {voucher.statusLabel || voucher.subCategoryLabel || (isAr ? 'معتمد' : 'Verified')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-500">{isAr ? 'وذلك عن (البيان):' : 'Purpose / Notes:'}</span>
                <span className="font-semibold text-slate-800 text-end max-w-[65%]">
                  {voucher.purpose || '—'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Itemized Breakdown (For Purchase Vouchers) */}
        {voucher.lineItems && voucher.lineItems.length > 0 && (
          <section className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-xs text-start">
              <thead className="bg-[#0b2242] text-white font-extrabold">
                <tr>
                  <th className="p-2.5 text-start">{isAr ? 'الصنف / التوريد' : 'Item Description'}</th>
                  <th className="p-2.5 text-center">{isAr ? 'الكمية' : 'Qty'}</th>
                  <th className="p-2.5 text-center">{isAr ? 'الوحدة' : 'Unit'}</th>
                  <th className="p-2.5 text-end">{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                  <th className="p-2.5 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {voucher.lineItems.map((line, i) => (
                  <tr key={i}>
                    <td className="p-2.5 font-bold text-[#0b2242]">{line.desc}</td>
                    <td className="p-2.5 text-center tabular-nums">{line.qty}</td>
                    <td className="p-2.5 text-center text-slate-600">{line.unit}</td>
                    <td className="p-2.5 text-end tabular-nums">{formatEGP(line.unitPrice, lang)}</td>
                    <td className="p-2.5 text-end font-black text-[#0b2242] tabular-nums">
                      {formatEGP(line.total, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Attached Receipt Proof Thumbnail + QR Verification Strip */}
        {((showReceiptProof && voucher.receiptData) || (showQr && qrDataUrl)) && (
          <section className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
            {showReceiptProof && voucher.receiptData && (
              <div
                className={`${
                  showQr && qrDataUrl ? 'sm:col-span-9' : 'sm:col-span-12'
                } rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-3`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {hasImageReceipt ? (
                    <img
                      src={voucher.receiptData}
                      alt={voucher.receiptName || 'Receipt proof'}
                      className="w-16 h-16 rounded-lg object-cover border border-slate-300 bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-[#0b2242] text-amber-300 flex flex-col items-center justify-center shrink-0 text-[10px] font-black">
                      <FileCheck2 className="w-5 h-5 mb-0.5" />
                      <span>{hasPdfReceipt ? 'PDF' : 'DOC'}</span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{isAr ? 'مستند الإيصال / إثبات السداد المرفق' : 'Attached Receipt / Payment Proof'}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate mt-0.5">
                      {voucher.receiptName || 'receipt_document'}
                    </div>
                  </div>
                </div>
                {onPreviewReceipt && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewReceipt(
                        voucher.receiptData!,
                        `${voucher.voucherNo} — ${voucher.receiptName || voucher.partyName}`,
                        voucher.receiptType || 'image/jpeg'
                      )
                    }
                    className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-[#1e4e8c] shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تكبير' : 'Zoom'}</span>
                  </button>
                )}
              </div>
            )}

            {showQr && qrDataUrl && (
              <div
                className={`${
                  showReceiptProof && voucher.receiptData ? 'sm:col-span-3' : 'sm:col-span-12'
                } rounded-xl border border-slate-200 bg-white p-2.5 flex items-center justify-center gap-2.5`}
              >
                <img
                  src={qrDataUrl}
                  alt="Voucher QR Verification"
                  data-testid="voucher-verify-qr"
                  className="w-16 h-16 shrink-0"
                />
                <div className="text-[10px] text-slate-600 leading-tight">
                  <div className="font-black text-[#0b2242]">{isAr ? 'امسح للتحقق الرقمي' : 'Scan to Verify'}</div>
                  <div className="tabular-nums font-semibold mt-0.5">{voucher.voucherNo}</div>
                  {verifyCode && (
                    <div dir="ltr" className="font-mono text-[9px] text-emerald-700 font-bold mt-0.5">
                      {verifyCode}
                    </div>
                  )}
                  {verifyUrl && onOpenDigitalView && (
                    <button
                      type="button"
                      onClick={() => onOpenDigitalView(verifyUrl)}
                      className="no-print mt-1 inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#1e4e8c] hover:underline cursor-pointer"
                    >
                      <ExternalLink className="w-2.5 h-2.5" />
                      <span>{isAr ? 'فتح الرقمي' : 'Open Digital'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Dual Signature & Official Stamp Certification */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-center">
          <div className="rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between">
            <div className="text-xs font-bold text-slate-500">{meta.issuerSignLabel}</div>
            <div className="min-h-[72px] flex items-center justify-center gap-4 my-1.5">
              {showSignature && settings.signatureData && (
                <img src={settings.signatureData} alt="Authorized Signature" className="max-h-16 object-contain" />
              )}
              {showStamp && settings.stampData && (
                <img src={settings.stampData} alt="Official Company Stamp" className="max-h-16 object-contain" />
              )}
              {(!showSignature || !settings.signatureData) && (!showStamp || !settings.stampData) && (
                <span className="text-[11px] text-slate-400 italic">
                  {isAr ? 'مساحة التوقيع والختم الرسمي' : 'Authorized Signature & Stamp'}
                </span>
              )}
            </div>
            <div className="text-xs font-black text-[#0b2242] border-t border-slate-200 pt-1.5">
              {settings.brandSubtitle}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between">
            <div className="text-xs font-bold text-slate-500">{meta.counterpartySignLabel}</div>
            <div className="min-h-[72px] flex items-center justify-center my-1.5">
              <span className="text-[11px] text-slate-400 italic">
                {isAr ? 'التوقيع عند الاستلام / التسليم' : 'Counterparty Signature'}
              </span>
            </div>
            <div className="text-xs font-bold text-slate-700 border-t border-slate-200 pt-1.5">
              {voucher.partyName}
            </div>
          </div>
        </section>

        {/* Mandatory MAK Gold Logo Copyright Footer */}
        <footer className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500 font-semibold">
            {isAr
              ? 'مستند مالي معتمد — لا توجد أي رسوم أو ضرائب مضافة'
              : 'Official Financial Document — Zero-Tax Policy Applied'}
          </div>
          <MakCopyrightBadge lang={lang} customMakLogo={settings.makLogoData} variant="print" />
        </footer>
      </div>
    </article>
  );
};

async function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function exportVoucherToPng(
  voucher: VoucherPayload,
  projectName: string,
  settings: SystemSettings,
  lang: Lang,
  qrDataUrl: string,
  opts: { showSignature: boolean; showStamp: boolean; showQr: boolean }
): Promise<void> {
  const isAr = lang === 'ar';
  const meta = getVoucherMeta(voucher.kind, lang);
  const canvas = document.createElement('canvas');
  const W = 1400;
  const H = 980;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  // Background & Architectural Outer Frame
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0b2242';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // Gold top hairline
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(20, 20, W - 40, 10);

  // Navy letterhead
  ctx.fillStyle = '#0b2242';
  ctx.fillRect(20, 30, W - 40, 154);

  const logoImg = await loadImageSafe(settings.companyLogoData || DEFAULT_COMPANY_LOGO);
  const qrImg = opts.showQr && qrDataUrl ? await loadImageSafe(qrDataUrl) : null;
  const sigImg = opts.showSignature && settings.signatureData ? await loadImageSafe(settings.signatureData) : null;
  const stampImg = opts.showStamp && settings.stampData ? await loadImageSafe(settings.stampData) : null;

  // Company Logo badge
  if (logoImg) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(54, 52, 118, 108);
    const ratio = Math.min(102 / logoImg.width, 92 / logoImg.height);
    const lw = logoImg.width * ratio;
    const lh = logoImg.height * ratio;
    ctx.drawImage(logoImg, 54 + (118 - lw) / 2, 52 + (108 - lh) / 2, lw, lh);
  }

  // Brand text (always LTR left)
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Inter, Cairo, Arial, sans-serif';
  ctx.fillText(settings.brandName, 192, 92);
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 17px Inter, Cairo, Arial, sans-serif';
  ctx.fillText(settings.brandSubtitle, 192, 124);
  ctx.fillStyle = '#c4cdd5';
  ctx.font = '15px Inter, Arial, sans-serif';
  ctx.fillText(`Tel: ${settings.companyPhone}  |  ${settings.companyEmail}`, 192, 152);

  // Voucher Title & Number (right side)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 30px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(isAr ? meta.titleAr : meta.titleEn, W - 54, 90);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px Inter, Cairo, Arial, sans-serif';
  ctx.fillText(isAr ? meta.titleEn : meta.titleAr, W - 54, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText(`${voucher.voucherNo}   |   ${voucher.date}`, W - 54, 154);

  // Amount & Party Strip
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(54, 214, W - 108, 176);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 214, W - 108, 176);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = isAr ? 'right' : 'left';
  const textX = isAr ? W - 82 : 82;
  const oppX = isAr ? 82 : W - 82;

  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 17px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(meta.partyLabel, textX, 250);
  ctx.fillStyle = '#0b2242';
  ctx.font = 'bold 28px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(voucher.partyName, textX, 290);

  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 16px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(meta.amountLabel, oppX, 250);
  ctx.fillStyle = meta.accentHex;
  ctx.font = 'bold 38px Inter, Cairo, Arial, sans-serif';
  ctx.fillText(formatEGP(voucher.amount, lang), oppX, 296);

  // Tafqeet strip
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(54, 332, W - 108, 58);
  ctx.strokeStyle = '#fde68a';
  ctx.strokeRect(54, 332, W - 108, 58);
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#0b2242';
  ctx.font = 'bold 20px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(
    `${isAr ? 'التفقيط: ' : 'Words: '}${numberToWordsEGP(voucher.amount, lang)}`,
    textX,
    368
  );

  // Details Grid
  const rows: Array<[string, string]> = [
    [isAr ? 'المشروع المرتبط' : 'Project', projectName || '—'],
    [isAr ? 'وسيلة الدفع / الصرف' : 'Payment Method', voucher.method],
    [isAr ? 'الرقم المرجعي' : 'Reference', voucher.reference || '—'],
    [isAr ? 'التصنيف / الحالة' : 'Category / Status', voucher.statusLabel || voucher.subCategoryLabel || '—'],
    [isAr ? 'البيان / الملاحظات' : 'Purpose / Notes', voucher.purpose || '—'],
  ];

  let y = 418;
  for (const [label, val] of rows) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(54, y, W - 108, 50);
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(54, y, W - 108, 50);

    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 18px Cairo, Inter, Arial, sans-serif';
    ctx.fillText(label, textX, y + 32);

    const hasArabicVal = /[\u0600-\u06FF]/.test(val);
    ctx.direction = hasArabicVal ? 'rtl' : 'ltr';
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillStyle = '#0b2242';
    ctx.font = 'bold 19px Cairo, Inter, Arial, sans-serif';
    ctx.fillText(val.slice(0, 72), oppX, y + 32);
    y += 50;
  }

  // Signature Boxes
  const boxY = 696;
  const boxH = 166;
  const boxW = qrImg ? 490 : 620;
  const box1X = 54;
  const box2X = box1X + boxW + 24;

  ctx.strokeStyle = '#cbd5e1';
  ctx.strokeRect(box1X, boxY, boxW, boxH);
  ctx.strokeRect(box2X, boxY, boxW, boxH);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 16px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(meta.issuerSignLabel, box1X + boxW / 2, boxY + 28);
  ctx.fillText(meta.counterpartySignLabel, box2X + boxW / 2, boxY + 28);

  if (sigImg) {
    const r = Math.min(180 / sigImg.width, 78 / sigImg.height);
    ctx.drawImage(sigImg, box1X + 40, boxY + 42, sigImg.width * r, sigImg.height * r);
  }
  if (stampImg) {
    const r = Math.min(140 / stampImg.width, 82 / stampImg.height);
    ctx.drawImage(stampImg, box1X + boxW - stampImg.width * r - 40, boxY + 40, stampImg.width * r, stampImg.height * r);
  }

  ctx.fillStyle = '#0b2242';
  ctx.font = 'bold 17px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(settings.brandSubtitle, box1X + boxW / 2, boxY + 148);
  ctx.fillText(voucher.partyName, box2X + boxW / 2, boxY + 148);

  if (qrImg) {
    const qX = box2X + boxW + 24;
    ctx.strokeRect(qX, boxY, W - 54 - qX, boxH);
    ctx.drawImage(qrImg, qX + (W - 54 - qX - 110) / 2, boxY + 18, 110, 110);
    ctx.fillStyle = '#0b2242';
    ctx.font = 'bold 14px Inter, Arial, sans-serif';
    ctx.fillText(voucher.voucherNo, qX + (W - 54 - qX) / 2, boxY + 148);
  }

  // MAK Footer Strip
  ctx.fillStyle = '#07172e';
  ctx.fillRect(20, H - 84, W - 40, 64);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(54, H - 68, 76, 32);
  ctx.fillStyle = '#07172e';
  ctx.font = 'bold 18px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAK', 92, H - 46);

  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 18px Cairo, Inter, Arial, sans-serif';
  ctx.fillText(
    isAr
      ? 'مصمم ومطور خصيصاً لشركة بريساسي الهندسية — صافي بدون أي ضرائب'
      : 'Designed & Developed exclusively for Precise Engineering Co. — Zero-Tax',
    isAr ? W - 54 : 152,
    H - 46
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${voucher.voucherNo}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface VoucherModalProps {
  voucher: VoucherPayload | null;
  projectName: string;
  settings: SystemSettings;
  disableEscapeClose?: boolean;
  onUpdateSettings: (patch: Partial<SystemSettings>) => void;
  onPrint: () => void;
  onOpenDigitalView?: (url: string) => void;
  onPreviewReceipt: (src: string, title: string, type: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export const VoucherModal: React.FC<VoucherModalProps> = ({
  voucher,
  projectName,
  settings,
  disableEscapeClose = false,
  onUpdateSettings,
  onPrint,
  onOpenDigitalView,
  onPreviewReceipt,
  onToast,
  onClose,
}) => {
  const [previewLang, setPreviewLang] = useState<Lang>(settings.lang);
  const [showSignature, setShowSignature] = useState(true);
  const [showStamp, setShowStamp] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [showReceiptProof, setShowReceiptProof] = useState(true);
  const [showQuickSign, setShowQuickSign] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const voucherSheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPreviewLang(settings.lang);
  }, [settings.lang, voucher?.id]);

  const verificationInfo = useMemo(() => {
    if (!voucher) return null;
    return buildVoucherVerificationUrl(voucher, projectName, settings);
  }, [voucher, projectName, settings]);

  useEffect(() => {
    if (!verificationInfo?.url) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(verificationInfo.url, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b2242', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [verificationInfo?.url]);

  useEffect(() => {
    if (!voucher || disableEscapeClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [voucher, disableEscapeClose, onClose]);

  if (!voucher) return null;
  const uiAr = settings.lang === 'ar';

  const handleCopySummary = async () => {
    const meta = getVoucherMeta(voucher.kind, previewLang);
    const lines = [
      `${settings.brandName} — ${settings.brandSubtitle}`,
      `${previewLang === 'ar' ? meta.titleAr : meta.titleEn}: ${voucher.voucherNo}`,
      `${previewLang === 'ar' ? 'التاريخ:' : 'Date:'} ${voucher.date}`,
      `${meta.partyLabel}: ${voucher.partyName}`,
      `${previewLang === 'ar' ? 'المبلغ:' : 'Amount:'} ${formatEGP(voucher.amount, previewLang)}`,
      `${numberToWordsEGP(voucher.amount, previewLang)}`,
      projectName ? `${previewLang === 'ar' ? 'المشروع:' : 'Project:'} ${projectName}` : '',
      voucher.purpose ? `${previewLang === 'ar' ? 'البيان:' : 'Notes:'} ${voucher.purpose}` : '',
      verificationInfo ? `${previewLang === 'ar' ? 'رابط التحقق الرقمي:' : 'Digital Verify Link:'} ${verificationInfo.url}` : '',
      `Tel/WhatsApp: ${settings.companyPhone}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      onToast(uiAr ? 'تم نسخ ملخص السند ورابط التحقق الرقمي.' : 'Voucher summary & verify link copied.', 'success');
    } catch {
      onToast(uiAr ? 'تعذر النسخ التلقائي.' : 'Clipboard copy unavailable.', 'info');
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      await exportVoucherToPng(voucher, projectName, settings, previewLang, qrDataUrl, {
        showSignature,
        showStamp,
        showQr,
      });
      onToast(uiAr ? `تم تحميل صورة السند ${voucher.voucherNo}.png` : `Downloaded ${voucher.voucherNo}.png`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'PNG export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await exportElementToPdf(voucherSheetRef.current, {
        filename: `${voucher.voucherNo}.pdf`,
        orientation: 'portrait',
        marginMm: 10,
      });
      onToast(uiAr ? `تم تحميل السند بصيغة PDF (${voucher.voucherNo}.pdf)` : `Downloaded ${voucher.voucherNo}.pdf`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'PDF export failed', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voucher-modal-title"
      data-testid="voucher-modal"
      className="fixed inset-0 z-50 bg-[#0b2242]/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 no-print"
    >
      <div className="bg-slate-100 rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl border border-slate-300">
        {/* Top Modal Action Bar */}
        <div className="blueprint-bg text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileCheck2 className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h3 id="voucher-modal-title" className="text-sm sm:text-base font-black truncate">
                {uiAr ? `معاينة وطباعة السند الرسمي (${voucher.voucherNo})` : `Official Voucher Preview (${voucher.voucherNo})`}
              </h3>
              <p className="text-[11px] text-[#c4cdd5] truncate">
                {uiAr ? 'جاهز للطباعة A4 أو الحفظ كصورة PNG عالية الدقة' : 'Print-ready A4 layout & high-res PNG export'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-2 text-xs font-bold cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-sky-300" />
              <span>{previewLang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-2 text-xs font-bold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{uiAr ? 'نسخ' : 'Copy'}</span>
            </button>
            {verificationInfo && onOpenDigitalView && (
              <button
                type="button"
                data-testid="voucher-open-digital-btn"
                onClick={() => {
                  onClose();
                  onOpenDigitalView(verificationInfo.url);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-2 text-xs font-bold cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-300" />
                <span className="hidden md:inline">{uiAr ? 'النسخة الرقمية' : 'Digital View'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPng}
              data-testid="voucher-download-png"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 text-xs font-extrabold cursor-pointer"
            >
              <ImageDown className="w-3.5 h-3.5" />
              <span>{exporting ? '...' : 'PNG'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              data-testid="voucher-download-pdf"
              className="inline-flex items-center gap-1 rounded-lg bg-[#BA1A24] hover:bg-[#9E131C] disabled:opacity-60 text-white px-3 py-2 text-xs font-extrabold cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{exportingPdf ? '...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              data-testid="voucher-print-btn"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0b2242] px-3.5 py-2 text-xs font-black cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{uiAr ? 'طباعة السند' : 'Print Voucher'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={uiAr ? 'إغلاق السند' : 'Close voucher modal'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Toggle Controls Bar */}
        <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showSignature}
                onChange={(e) => setShowSignature(e.target.checked)}
                className="w-4 h-4 accent-[#0b2242]"
              />
              <span>{uiAr ? 'إظهار التوقيع' : 'Signature'}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showStamp}
                onChange={(e) => setShowStamp(e.target.checked)}
                className="w-4 h-4 accent-[#0b2242]"
              />
              <Stamp className="w-3.5 h-3.5 text-[#1e4e8c]" />
              <span>{uiAr ? 'الختم الرسمي' : 'Stamp'}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showQr}
                onChange={(e) => setShowQr(e.target.checked)}
                className="w-4 h-4 accent-[#0b2242]"
              />
              <QrCode className="w-3.5 h-3.5 text-[#1e4e8c]" />
              <span>{uiAr ? 'باركود التحقق QR' : 'QR Verify'}</span>
            </label>
            {voucher.receiptData && (
              <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showReceiptProof}
                  onChange={(e) => setShowReceiptProof(e.target.checked)}
                  className="w-4 h-4 accent-[#0b2242]"
                />
                <span>{uiAr ? 'تضمين الإيصال المرفق' : 'Receipt Proof'}</span>
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowQuickSign((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-[11px] font-extrabold text-[#0b2242] cursor-pointer"
          >
            <PenLine className="w-3.5 h-3.5 text-[#1e4e8c]" />
            <span>
              {showQuickSign
                ? uiAr
                  ? 'إخفاء لوحة التوقيع'
                  : 'Hide Signature Pad'
                : uiAr
                  ? 'توقيع مباشر على السند'
                  : 'Quick Sign on Voucher'}
            </span>
          </button>
        </div>

        {/* Optional Inline Signature Pad */}
        {showQuickSign && (
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3">
            <div className="max-w-md mx-auto">
              <SignaturePad
                lang={settings.lang}
                onSaveSignature={(dataUrl: string) => {
                  onUpdateSettings({ signatureData: dataUrl });
                  setShowSignature(true);
                  setShowQuickSign(false);
                  onToast(uiAr ? 'تم اعتماد التوقيع على السندات والفواتير.' : 'Signature saved to documents.', 'success');
                }}
              />
            </div>
          </div>
        )}

        {/* Scrollable Voucher Sheet Preview */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <div ref={voucherSheetRef}>
            <VoucherDocument
              voucher={voucher}
              projectName={projectName}
              settings={settings}
              lang={previewLang}
              qrDataUrl={qrDataUrl}
              verifyCode={verificationInfo?.verifyCode}
              verifyUrl={verificationInfo?.url}
              showSignature={showSignature}
              showStamp={showStamp}
              showQr={showQr}
              showReceiptProof={showReceiptProof}
              onOpenDigitalView={
                onOpenDigitalView
                  ? (url) => {
                      onClose();
                      onOpenDigitalView(url);
                    }
                  : undefined
              }
              onPreviewReceipt={onPreviewReceipt}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
