import React from 'react';
import { CheckCircle2, Eye, FileText, Trash2, Upload } from 'lucide-react';
import type { Lang } from '../types';
import { readFileAsDataUrl, type UploadedFilePayload } from '../utils/fileHelpers';

interface ReceiptFieldProps {
  id: string;
  lang: Lang;
  label: string;
  required?: boolean;
  hasError?: boolean;
  maxMb?: number;
  value: UploadedFilePayload | null;
  onChange: (next: UploadedFilePayload | null) => void;
  onPreview?: (payload: UploadedFilePayload) => void;
  onError?: (message: string) => void;
}

export const ReceiptField: React.FC<ReceiptFieldProps> = ({
  id,
  lang,
  label,
  required = false,
  hasError = false,
  maxMb = 5,
  value,
  onChange,
  onPreview,
  onError,
}) => {
  const isAr = lang === 'ar';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const payload = await readFileAsDataUrl(file, maxMb);
      onChange(payload);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : isAr ? 'تعذر قراءة الملف المرفق.' : 'Upload error');
    } finally {
      // Always clear input value so selecting the same file again still triggers onChange
      input.value = '';
    }
  };

  const isPdf = Boolean(
    value && (value.type.includes('pdf') || value.dataUrl.startsWith('data:application/pdf'))
  );

  return (
    <div className="space-y-1.5">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>

      {!value ? (
        <label
          htmlFor={id}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-dashed px-3 py-2.5 text-xs font-extrabold cursor-pointer transition ${
            hasError
              ? 'border-rose-400 bg-rose-50 text-rose-700'
              : required
                ? 'border-slate-300 hover:border-emerald-500 bg-slate-50/70 text-slate-700'
                : 'border-slate-300 hover:border-[#2b6bb0] bg-slate-50/70 text-slate-700'
          }`}
        >
          <Upload className={`w-4 h-4 shrink-0 ${hasError ? 'text-rose-600' : 'text-[#1e4e8c]'}`} />
          <span className="truncate">
            {isAr
              ? required
                ? 'اضغط لإرفاق صورة الإيصال أو PDF (إلزامي)'
                : 'اضغط لإرفاق صورة الإيصال أو PDF'
              : required
                ? 'Attach Receipt Image or PDF (Required)'
                : 'Attach Receipt Image or PDF'}
          </span>
          <input
            id={id}
            type="file"
            accept="image/*,.pdf,application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />
        </label>
      ) : (
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50/70 p-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {isPdf ? (
              <div className="w-10 h-10 rounded-lg bg-[#0b2242] text-amber-300 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
            ) : (
              <img
                src={value.dataUrl}
                alt={value.name}
                className="w-10 h-10 rounded-lg object-cover border border-emerald-200 bg-white shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-xs font-black text-emerald-900 truncate">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{value.name}</span>
              </div>
              <div className="text-[11px] font-semibold text-emerald-700">
                {isPdf ? 'PDF' : isAr ? 'صورة مرفقة جاهزة' : 'Image Ready'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview(value)}
                title={isAr ? 'معاينة الإيصال' : 'Preview receipt'}
                aria-label={isAr ? 'معاينة الإيصال' : 'Preview receipt'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-emerald-200 text-[#1e4e8c] hover:bg-sky-50 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
              </button>
            )}
            <label
              htmlFor={id}
              title={isAr ? 'استبدال الملف' : 'Replace file'}
              aria-label={isAr ? 'استبدال الملف' : 'Replace file'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <input
                id={id}
                type="file"
                accept="image/*,.pdf,application/pdf"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
            <button
              type="button"
              onClick={() => onChange(null)}
              title={isAr ? 'إزالة المرفق' : 'Remove receipt'}
              aria-label={isAr ? 'إزالة المرفق' : 'Remove receipt'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
