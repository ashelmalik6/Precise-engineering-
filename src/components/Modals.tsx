import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BellRing,
  Building2,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  FileWarning,
  Layers,
  Lock,
  LogOut,
  Mail,
  Palette,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Smartphone,
  Table2,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO, DEFAULT_INSTAGRAM_URL, DEFAULT_TAB_LABELS } from '../data/defaults';
import { LOCKED_VISIBLE_TABS } from './WorkspaceSubNav';
import {
  appendRowsToGoogleSheet,
  downloadGoogleDriveBackup,
  exportAppStateToGoogleSheet,
  exportBackupJsonFile,
  getSpreadsheetMetadata,
  listGoogleDriveBackups,
  listGoogleSpreadsheets,
  parseBackupJson,
  parseBoqItemsFromSheetRows,
  readGoogleSheetRange,
  sendBackupViaGmail,
  signInGoogleWorkspace,
  signOutGoogleWorkspace,
  uploadBackupToGoogleDrive,
  type DriveBackupFile,
  type GoogleSpreadsheetSummary,
  type SheetExportResult,
  type SheetReadResult,
  type SpreadsheetMetadata,
  type WorkspaceUser,
} from '../services/googleSync';
import type { AppState, ConstructionItem, Lang, SystemSettings, TabId, VoucherPayload } from '../types';
import { buildFinancialHealthData, formatEGP, getEgyptDateISO } from '../utils/calculations';
import { buildVoucherVerificationUrl } from '../utils/digitalVerify';
import { readFileAsDataUrl } from '../utils/fileHelpers';
import { MakCopyrightBadge } from './MakCopyrightBadge';
import { VoucherDocument } from './VoucherModal';

/* ==================== 1. Confirm Modal ==================== */
interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-[70] bg-[#0b2242]/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-start gap-3">
          <div className={`rounded-xl p-2 shrink-0 ${danger ? 'bg-rose-100 text-rose-700' : 'bg-sky-100 text-[#1e4e8c]'}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 id="confirm-modal-title" className="text-base font-black text-[#0b2242]">
              {title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold text-white cursor-pointer ${
              danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#0b2242] hover:bg-[#1e4e8c]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 2. 6-Hour Expense Reminder Modal ==================== */
interface ReminderModalProps {
  open: boolean;
  lang: Lang;
  onGoToExpenses: () => void;
  onSnooze: () => void;
  onClose: () => void;
}

export const ReminderModal: React.FC<ReminderModalProps> = ({
  open,
  lang,
  onGoToExpenses,
  onSnooze,
  onClose,
}) => {
  if (!open) return null;
  const isAr = lang === 'ar';
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-[#0b2242]/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
    >
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-amber-300">
        <div className="blueprint-bg text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="rounded-xl bg-amber-400/20 border border-amber-300/50 p-2 text-amber-300">
              <BellRing className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-black">
                {isAr ? 'تنبيه المنصرفات اليومي (كل 6 ساعات)' : '6-Hour Expense Logging Reminder'}
              </h3>
              <p className="text-[11px] text-[#c4cdd5]">Precise Engineering Co.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close reminder" className="text-white/70 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            {isAr
              ? 'مرحباً لؤي، حان موعد مراجعة وتسجيل المنصرفات الإدارية والتشغيلية اليومية للمواقع لضمان دقة التدفق المالي أولاً بأول.'
              : 'Welcome Loai — it is time for your 6-hour review of daily administrative and site operational expenses.'}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onSnooze}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {isAr ? 'تأجيل 6 ساعات' : 'Snooze 6 Hours'}
            </button>
            <button
              type="button"
              onClick={onGoToExpenses}
              className="rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs font-extrabold cursor-pointer"
            >
              {isAr ? 'الانتقال لتسجيل المنصرفات' : 'Log Expenses Now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. Lightbox Preview Modal (Images & PDF) ==================== */
interface LightboxModalProps {
  item: { src: string; title: string; type: string } | null;
  onClose: () => void;
}

function dataUrlToBlobUrl(dataUrl: string, mimeFallback = 'application/pdf'): string | null {
  try {
    if (!dataUrl.startsWith('data:')) return dataUrl;
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const meta = dataUrl.slice(5, commaIdx);
    const data = dataUrl.slice(commaIdx + 1);
    const mime = meta.split(';')[0] || mimeFallback;
    const isBase64 = meta.includes(';base64');

    let bytes: Uint8Array;
    if (isBase64) {
      const binary = atob(data);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
    } else {
      const decoded = decodeURIComponent(data);
      bytes = new TextEncoder().encode(decoded);
    }
    const blob = new Blob([bytes.slice()], { type: mime });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export const LightboxModal: React.FC<LightboxModalProps> = ({ item, onClose }) => {
  const [zoomed, setZoomed] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);

  const isPdf = Boolean(
    item && (item.type.toLowerCase().includes('pdf') || item.src.startsWith('data:application/pdf'))
  );

  useEffect(() => {
    setZoomed(false);
    setImgError(false);
    if (!item || !isPdf) {
      setPdfBlobUrl(null);
      return;
    }
    const blobUrl = dataUrlToBlobUrl(item.src, 'application/pdf');
    setPdfBlobUrl(blobUrl);
    return () => {
      if (blobUrl && blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [item, isPdf]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const safeFileName = (item.title || 'receipt')
    .replace(/[^\w\u0600-\u06FF.-]+/g, '_')
    .slice(0, 60);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      data-testid="receipt-lightbox"
      className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print"
    >
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-300">
        <div className="bg-[#0b2242] text-white px-4 py-3 flex items-center justify-between gap-2">
          <h3 id="lightbox-title" className="text-sm font-extrabold truncate">
            {item.title}
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isPdf && !imgError && (
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{zoomed ? 'Fit' : '100%'}</span>
              </button>
            )}
            <a
              href={pdfBlobUrl || item.src}
              download={safeFileName}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-extrabold"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="p-3 sm:p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center min-h-[300px]">
          {isPdf ? (
            pdfBlobUrl ? (
              <iframe
                src={pdfBlobUrl}
                title={item.title}
                className="w-full h-[74vh] rounded-lg border border-slate-300 bg-white"
              />
            ) : (
              <div className="text-center space-y-3 p-6 bg-white rounded-xl border border-slate-200 max-w-sm">
                <FileWarning className="w-10 h-10 text-amber-600 mx-auto" />
                <p className="text-xs font-bold text-slate-700">
                  Unable to render embedded PDF preview. You can download the file directly.
                </p>
                <a
                  href={item.src}
                  download={`${safeFileName}.pdf`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] text-white px-4 py-2 text-xs font-extrabold"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </a>
              </div>
            )
          ) : imgError ? (
            <div className="text-center space-y-3 p-6 bg-white rounded-xl border border-slate-200 max-w-sm">
              <FileWarning className="w-10 h-10 text-rose-600 mx-auto" />
              <p className="text-xs font-bold text-slate-700">
                Receipt image could not be displayed. Please download or re-attach the file.
              </p>
              <a
                href={item.src}
                download={safeFileName}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] text-white px-4 py-2 text-xs font-extrabold"
              >
                <Download className="w-4 h-4" /> Download File
              </a>
            </div>
          ) : (
            <img
              src={item.src}
              alt={item.title}
              onError={() => setImgError(true)}
              className={
                zoomed
                  ? 'max-w-none rounded-lg shadow-lg bg-white'
                  : 'max-h-[76vh] max-w-full object-contain rounded-lg shadow-lg bg-white'
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. Install App PWA Modal ==================== */
interface InstallAppModalProps {
  open: boolean;
  lang: Lang;
  canNativeInstall: boolean;
  isStandalone: boolean;
  isIOS: boolean;
  swReady: boolean;
  onTriggerNativeInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  lang,
  canNativeInstall,
  isStandalone,
  isIOS,
  swReady,
  onTriggerNativeInstall,
  onClose,
}) => {
  if (!open) return null;
  const isAr = lang === 'ar';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      className="fixed inset-0 z-50 bg-[#0b2242]/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
        <div className="blueprint-bg text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/pwa-192x192.png" alt="Precise App Icon" className="w-12 h-12 rounded-xl shadow border border-amber-400/50" />
            <div>
              <h3 id="install-modal-title" className="text-base font-black">
                {isAr ? 'تثبيت التطبيق على الهاتف (Android & iOS)' : 'Install Precise Engineering App'}
              </h3>
              <p className="text-xs text-[#c4cdd5]">
                {isAr ? 'تطبيق ويب تقدمي (PWA) يعمل بدون إنترنت + جاهز لـ Capacitor APK' : 'Offline-ready Production PWA + Capacitor Android APK ready'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close install dialog" className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {isAr ? 'ملف Manifest وأيقونات APP الذهبية وService Worker جاهزة' : 'Manifest, Gold APP Icons & Offline Service Worker Ready'}
            </span>
            <span className="rounded bg-white px-2 py-0.5 text-[11px]">
              {swReady ? 'SW Active' : 'PWA Ready'}
            </span>
          </div>

          {isStandalone ? (
            <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 text-center font-extrabold text-[#0b2242]">
              {isAr ? 'التطبيق مثبت ويعمل بالفعل في وضع التطبيق المستقل!' : 'The app is already installed and running standalone!'}
            </div>
          ) : canNativeInstall ? (
            <button
              type="button"
              onClick={async () => {
                const outcome = await onTriggerNativeInstall();
                if (outcome === 'accepted') onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white py-3 text-sm font-black shadow cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isAr ? 'تثبيت التطبيق الآن بضغطة واحدة' : 'Install App Now (1-Click)'}</span>
            </button>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className={`rounded-xl border p-3.5 space-y-1.5 ${!isIOS ? 'border-[#2b6bb0] bg-sky-50/40' : 'border-slate-200 bg-slate-50'}`}>
              <div className="font-black text-[#0b2242] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#1e4e8c]" />
                <span>Android (Chrome)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600">
                <li>{isAr ? 'افتح الرابط عبر Google Chrome.' : 'Open this URL in Google Chrome.'}</li>
                <li>{isAr ? 'اضغط على زر القائمة (⋮) بالأعلى.' : 'Tap the menu button (⋮).'}</li>
                <li>{isAr ? 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».' : 'Select "Install App" or "Add to Home Screen".'}</li>
              </ol>
            </div>
            <div className={`rounded-xl border p-3.5 space-y-1.5 ${isIOS ? 'border-[#2b6bb0] bg-sky-50/40' : 'border-slate-200 bg-slate-50'}`}>
              <div className="font-black text-[#0b2242] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#1e4e8c]" />
                <span>iPhone / iPad (Safari)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600">
                <li>{isAr ? 'افتح التطبيق في متصفح Safari.' : 'Open the app in Safari.'}</li>
                <li>{isAr ? 'اضغط على زر المشاركة (Share) بالأسفل.' : 'Tap the Share button at the bottom.'}</li>
                <li>{isAr ? 'اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».' : 'Tap "Add to Home Screen" then "Add".'}</li>
              </ol>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600">
            <strong>{isAr ? 'تصدير Android APK / النشر السحابي:' : 'Android APK & HTTPS Deploy:'}</strong>{' '}
            {isAr
              ? 'المشروع مهيأ بملفات capacitor.config.ts و firebase.json و vercel.json للبناء الفوري لملف APK أو النشر على رابط HTTPS.'
              : 'Configured with capacitor.config.ts, firebase.json, and vercel.json for immediate APK build or HTTPS hosting.'}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. Cloud Sync Modal (Google Drive + Google Sheets + Gmail + Local JSON) ==================== */
interface CloudSyncModalProps {
  open: boolean;
  state: AppState;
  workspaceUser: WorkspaceUser | null;
  onUpdateSettings: (patch: Partial<SystemSettings>) => void;
  onRestoreState: (restored: AppState) => void;
  onImportBoqItems: (items: ConstructionItem[]) => void;
  onRequestConfirm: (opts: { title: string; message: string; confirmLabel: string; onConfirm: () => void }) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  state,
  workspaceUser,
  onUpdateSettings,
  onRestoreState,
  onImportBoqItems,
  onRequestConfirm,
  onToast,
  onClose,
}) => {
  const isAr = state.settings.lang === 'ar';
  const [emailTo, setEmailTo] = useState(state.settings.cloudBackupEmail || state.settings.companyEmail);
  const [busy, setBusy] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  // Google Sheets state
  const [spreadsheets, setSpreadsheets] = useState<GoogleSpreadsheetSummary[]>([]);
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [sheetIdInput, setSheetIdInput] = useState('');
  const [sheetMeta, setSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTabTitle, setSelectedTabTitle] = useState('');
  const [sheetPreview, setSheetPreview] = useState<SheetReadResult | null>(null);
  const [lastExportedSheet, setLastExportedSheet] = useState<SheetExportResult | null>(null);

  useEffect(() => {
    setEmailTo(state.settings.cloudBackupEmail || state.settings.companyEmail);
  }, [state.settings.cloudBackupEmail, state.settings.companyEmail]);

  if (!open) return null;

  const handleSignIn = async () => {
    setBusy(true);
    try {
      const user = await signInGoogleWorkspace();
      onToast(
        isAr ? `تم الاتصال بحساب Google بنجاح: ${user.email}` : `Connected to Google: ${user.email}`,
        'success'
      );
      await Promise.allSettled([handleRefreshDriveList(), handleListSpreadsheets()]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Sign-in failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleWorkspace();
    setDriveFiles([]);
    setSpreadsheets([]);
    setSheetMeta(null);
    setSheetPreview(null);
    setLastExportedSheet(null);
    onToast(isAr ? 'تم تسجيل الخروج من Google Workspace.' : 'Signed out from Google Workspace.', 'info');
  };

  const handleRefreshDriveList = async () => {
    setLoadingList(true);
    try {
      const files = await listGoogleDriveBackups();
      setDriveFiles(files);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to list Drive backups', 'error');
    } finally {
      setLoadingList(false);
    }
  };

  const handleListSpreadsheets = async () => {
    setLoadingSheets(true);
    try {
      const list = await listGoogleSpreadsheets();
      setSpreadsheets(list);
      if (list.length > 0 && !sheetIdInput.trim()) {
        setSheetIdInput(list[0].id);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to list spreadsheets', 'error');
    } finally {
      setLoadingSheets(false);
    }
  };

  const handleLoadSpreadsheetMetadata = async (targetId?: string) => {
    const idOrUrl = (targetId ?? sheetIdInput).trim();
    if (!idOrUrl) {
      onToast(
        isAr ? 'يرجى إدخال معرف أو رابط جدول Google Sheets أولاً.' : 'Please enter a Google Spreadsheet ID or URL.',
        'error'
      );
      return;
    }
    setBusy(true);
    try {
      const meta = await getSpreadsheetMetadata(idOrUrl);
      setSheetIdInput(meta.spreadsheetId);
      setSheetMeta(meta);
      setSheetPreview(null);
      if (meta.sheets.length > 0) {
        setSelectedTabTitle(meta.sheets[0].title);
      }
      onToast(
        isAr
          ? `تم تحميل أوراق الجدول "${meta.title}" (${meta.sheets.length} ورقة).`
          : `Loaded "${meta.title}" (${meta.sheets.length} tabs).`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to inspect spreadsheet', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReadSheetTab = async () => {
    if (!sheetMeta || !selectedTabTitle) return;
    setBusy(true);
    try {
      const data = await readGoogleSheetRange(sheetMeta.spreadsheetId, selectedTabTitle, sheetMeta.title);
      setSheetPreview(data);
      onToast(
        isAr
          ? `تمت قراءة ${data.values.length} صف من ورقة "${selectedTabTitle}".`
          : `Read ${data.values.length} rows from "${selectedTabTitle}".`,
        'info'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to read sheet rows', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportToGoogleSheetsConfirmed = () => {
    onRequestConfirm({
      title: isAr ? 'تأكيد التصدير إلى Google Sheets' : 'Confirm Export to Google Sheets',
      message: isAr
        ? 'سيتم إنشاء جدول بيانات جديد في Google Sheets يحتوي على 6 صفحات منظمة (المشروعات، الدفعيات، المنصرفات، المشتريات، العمالة، وبنود البناء والتشطيبات). هل تريد المتابعة؟'
        : 'This will create a new multi-tab Google Spreadsheet (Projects, Payments, Expenses, Purchases, Labor, BOQ Items) in your Google account. Continue?',
      confirmLabel: isAr ? 'إنشاء وتصدير إلى Sheets' : 'Export to Sheets',
      onConfirm: async () => {
        setBusy(true);
        try {
          const exported = await exportAppStateToGoogleSheet(state);
          setLastExportedSheet(exported);
          setSheetIdInput(exported.spreadsheetId);
          onUpdateSettings({
            lastCloudSyncAt: Date.now(),
            lastCloudSyncFileName: exported.title,
          });
          onToast(
            isAr ? `تم إنشاء ومزامنة جدول Google Sheets بنجاح.` : `Google Sheet created: ${exported.title}`,
            'success'
          );
          await handleListSpreadsheets();
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Google Sheets export failed', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleAppendFinancialSummaryConfirmed = () => {
    if (!sheetMeta || !selectedTabTitle) return;
    const summary = buildFinancialHealthData(
      state.projects,
      state.purchases,
      state.attendance,
      state.workers,
      state.shifts,
      state.expenses,
      state.payments,
      state.settings.lang
    );
    const today = getEgyptDateISO();

    onRequestConfirm({
      title: isAr ? 'تأكيد إضافة صف ملخص إلى Google Sheets' : 'Confirm Append Row to Google Sheet',
      message: isAr
        ? `سيتم إضافة صف الملخص المالي للشركة بتاريخ ${today} إلى الورقة "${selectedTabTitle}" في جدول "${sheetMeta.title}". هل تؤكد التعديل؟`
        : `This will append a company Financial Health summary row (${today}) to tab "${selectedTabTitle}" in "${sheetMeta.title}". Confirm?`,
      confirmLabel: isAr ? 'إضافة الصف الآن' : 'Append Row',
      onConfirm: async () => {
        setBusy(true);
        try {
          const res = await appendRowsToGoogleSheet(sheetMeta.spreadsheetId, selectedTabTitle, [
            [
              today,
              'Precise Engineering Co. Summary',
              `${state.projects.length} Projects`,
              summary.totalIncome,
              summary.totalExpenses,
              summary.netCashflow,
            ],
          ]);
          onToast(
            isAr
              ? `تمت إضافة الصف في النطاق ${res.updatedRange}`
              : `Appended row to ${res.updatedRange}`,
            'success'
          );
          await handleReadSheetTab();
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Append failed', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleImportBoqFromSheetConfirmed = () => {
    if (!sheetPreview || sheetPreview.values.length === 0) return;
    const parsed = parseBoqItemsFromSheetRows(sheetPreview.values);
    if (parsed.length === 0) {
      onToast(
        isAr
          ? 'لم يتم العثور على بنود صالحة للاستيراد في هذا الجدول.'
          : 'No valid BOQ rows found in the selected sheet.',
        'error'
      );
      return;
    }
    onRequestConfirm({
      title: isAr ? 'استيراد بنود البناء من Google Sheets' : 'Import BOQ Items from Google Sheets',
      message: isAr
        ? `تم العثور على ${parsed.length} بند في الورقة "${sheetPreview.sheetTitle}". هل تريد إضافتها إلى قاعدة بنود البناء والتشطيبات؟`
        : `Found ${parsed.length} items in "${sheetPreview.sheetTitle}". Add them to the Construction & Finishing BOQ Database?`,
      confirmLabel: isAr ? 'استيراد البنود' : 'Import Items',
      onConfirm: () => {
        onImportBoqItems(parsed);
      },
    });
  };

  const handleUploadDriveConfirmed = () => {
    onRequestConfirm({
      title: isAr ? 'تأكيد الرفع إلى Google Drive' : 'Confirm Upload to Google Drive',
      message: isAr
        ? 'سيتم إنشاء ورفع نسخة احتياطية كاملة (JSON) تشمل جميع المشروعات والمخططات والدفعيات والمشتريات والعمال والفواتير إلى حساب Google Drive الخاص بك. هل تريد المتابعة؟'
        : 'This will upload a full JSON backup of all projects, drawings, finances, labor, and invoices to your Google Drive. Continue?',
      confirmLabel: isAr ? 'رفع إلى Google Drive' : 'Upload to Drive',
      onConfirm: async () => {
        setBusy(true);
        try {
          const uploaded = await uploadBackupToGoogleDrive(state);
          onUpdateSettings({
            lastCloudSyncAt: Date.now(),
            lastCloudSyncFileName: uploaded.name,
          });
          onToast(
            isAr ? `تم حفظ النسخة الاحتياطية على Google Drive: ${uploaded.name}` : `Backup saved to Drive: ${uploaded.name}`,
            'success'
          );
          await handleRefreshDriveList();
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Drive upload error', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleRestoreDriveFile = (file: DriveBackupFile) => {
    onRequestConfirm({
      title: isAr ? 'استرجاع نسخة احتياطية من Google Drive' : 'Restore Backup from Google Drive',
      message: isAr
        ? `سيتم استبدال البيانات الحالية بمحتوى النسخة "${file.name}". هل تريد المتابعة؟`
        : `Current local data will be replaced with "${file.name}". Continue?`,
      confirmLabel: isAr ? 'استرجاع الآن' : 'Restore Now',
      onConfirm: async () => {
        setBusy(true);
        try {
          const restored = await downloadGoogleDriveBackup(file.id);
          onRestoreState(restored);
          onToast(isAr ? 'تم استرجاع جميع البيانات من Google Drive بنجاح.' : 'Backup restored from Google Drive.', 'success');
          onClose();
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Restore failed', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleSendGmailConfirmed = () => {
    const cleanEmail = emailTo.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onToast(isAr ? 'يرجى إدخال بريد إلكتروني صحيح أولاً.' : 'Please enter a valid email address.', 'error');
      return;
    }
    onUpdateSettings({ cloudBackupEmail: cleanEmail });

    onRequestConfirm({
      title: isAr ? 'تأكيد إرسال النسخة الاحتياطية عبر Gmail' : 'Confirm Sending Backup via Gmail',
      message: isAr
        ? `سيتم إرسال بريد إلكتروني عبر حسابك في Gmail إلى العنوان (${cleanEmail}) مرفقاً به ملف النسخة الاحتياطية الكاملة (JSON). هل تؤكد الإرسال؟`
        : `This will send an email from your Gmail account to (${cleanEmail}) with the full JSON backup attached. Confirm?`,
      confirmLabel: isAr ? 'إرسال عبر Gmail' : 'Send via Gmail',
      onConfirm: async () => {
        setBusy(true);
        try {
          await sendBackupViaGmail(cleanEmail, state, state.settings.lang);
          onUpdateSettings({ lastCloudSyncAt: Date.now() });
          onToast(
            isAr ? `تم إرسال النسخة الاحتياطية بنجاح إلى ${cleanEmail}` : `Backup email sent to ${cleanEmail}`,
            'success'
          );
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Gmail send failed', 'error');
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const handleLocalImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseBackupJson(text);
      onRestoreState(restored);
      onToast(isAr ? 'تم استيراد واسترجاع النسخة المحلية بنجاح.' : 'Local backup restored.', 'success');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid backup file', 'error');
    }
  };

  const handleNativeShare = async () => {
    const json = JSON.stringify({ app: 'Precise Engineering Co.', exportedAt: new Date().toISOString(), data: state });
    const file = new File([json], `Precise_Backup_${new Date().toISOString().slice(0, 10)}.json`, {
      type: 'application/json',
    });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ title: 'Precise Engineering Co. Backup', files: [file] });
        return;
      } catch {
        // Fallback to download
      }
    }
    exportBackupJsonFile(state);
    onToast(isAr ? 'تم تنزيل ملف النسخة الاحتياطية للمشاركة.' : 'Backup JSON downloaded.', 'success');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-sync-title"
      className="fixed inset-0 z-50 bg-[#0b2242]/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
    >
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        <div className="blueprint-bg text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-6 h-6 text-sky-300" />
            <div>
              <h3 id="cloud-sync-title" className="text-base font-black">
                {isAr
                  ? 'المزامنة السحابية (Google Drive • Google Sheets • Gmail)'
                  : 'Cloud Sync (Google Drive • Google Sheets • Gmail)'}
              </h3>
              <p className="text-[11px] text-[#c4cdd5]">
                {state.settings.lastCloudSyncAt
                  ? `${isAr ? 'آخر مزامنة:' : 'Last sync:'} ${new Date(state.settings.lastCloudSyncAt).toLocaleString()}`
                  : isAr
                    ? 'احفظ واسترجع بيانات الشركة أو صدّر الجداول المالية إلى Google Sheets'
                    : 'Back up & restore engineering data or sync live ledgers with Google Sheets'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Cloud Sync" className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Google Account Auth Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black text-[#0b2242]">
                {workspaceUser
                  ? isAr
                    ? `متصل بحساب Google: ${workspaceUser.email}`
                    : `Connected Google Account: ${workspaceUser.email}`
                  : isAr
                    ? 'حساب Google Workspace غير متصل'
                    : 'Google Workspace Not Connected'}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isAr
                  ? 'يستخدم صلاحيات drive.file و spreadsheets و gmail.send فقط عند طلبك وتأكيدك الصريح.'
                  : 'Uses drive.file, spreadsheets & gmail.send permissions strictly on your explicit confirmation.'}
              </p>
            </div>
            {workspaceUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 px-3.5 py-2 text-xs font-extrabold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> {isAr ? 'تسجيل الخروج' : 'Sign Out'}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleSignIn}
                data-testid="google-signin-button"
                className="inline-flex items-center gap-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[#1f1f1f] px-4 py-2 text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isAr ? 'تسجيل الدخول بحساب Google' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>

          {/* Section 1: Google Sheets Integration */}
          <div data-testid="google-sheets-section" className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span>{isAr ? 'جداول بيانات Google Sheets الحية' : 'Google Sheets Live Ledger Integration'}</span>
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loadingSheets}
                  onClick={handleListSpreadsheets}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingSheets ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'قائمة الجداول' : 'List Sheets'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExportToGoogleSheetsConfirmed}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تصدير كافة البيانات إلى Google Sheets' : 'Export Ledger to Google Sheets'}</span>
                </button>
              </div>
            </div>

            {lastExportedSheet && (
              <div className="rounded-lg bg-white border border-emerald-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-800">
                  {isAr
                    ? `تم إنشاء الجدول (${lastExportedSheet.sheetCount} صفحات): ${lastExportedSheet.title}`
                    : `Created (${lastExportedSheet.sheetCount} tabs): ${lastExportedSheet.title}`}
                </span>
                <a
                  href={lastExportedSheet.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-extrabold text-[#1e4e8c] hover:underline"
                >
                  <span>{isAr ? 'فتح في Google Sheets' : 'Open in Google Sheets'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {spreadsheets.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {spreadsheets.slice(0, 6).map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => handleLoadSpreadsheetMetadata(sp.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
                      sheetMeta?.spreadsheetId === sp.id
                        ? 'bg-[#0b2242] text-white border-[#0b2242]'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-[#2b6bb0]'
                    }`}
                  >
                    <FileSpreadsheet className="w-3 h-3" />
                    <span className="max-w-[180px] truncate">{sp.name}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                dir="ltr"
                className="form-input flex-1 text-xs"
                value={sheetIdInput}
                onChange={(e) => setSheetIdInput(e.target.value)}
                placeholder={isAr ? 'الصق معرف أو رابط Google Sheet (Spreadsheet ID or URL)...' : 'Paste Google Spreadsheet ID or URL...'}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleLoadSpreadsheetMetadata()}
                className="rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-2 text-xs font-extrabold shrink-0 cursor-pointer"
              >
                {isAr ? 'جلب الأوراق' : 'Load Tabs'}
              </button>
            </div>

            {sheetMeta && (
              <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-black text-[#0b2242] truncate">{sheetMeta.title}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={isAr ? 'اختر ورقة العمل' : 'Select Sheet Tab'}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                      value={selectedTabTitle}
                      onChange={(e) => setSelectedTabTitle(e.target.value)}
                    >
                      {sheetMeta.sheets.map((tab) => (
                        <option key={tab.sheetId} value={tab.title}>
                          {tab.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !selectedTabTitle}
                      onClick={handleReadSheetTab}
                      className="rounded-lg bg-[#1e4e8c] hover:bg-[#0b2242] text-white px-3 py-1 text-xs font-extrabold cursor-pointer"
                    >
                      {isAr ? 'قراءة الصفوف' : 'Read Rows'}
                    </button>
                    <button
                      type="button"
                      disabled={busy || !selectedTabTitle}
                      onClick={handleAppendFinancialSummaryConfirmed}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-2.5 py-1 text-xs font-extrabold cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إضافة صف ملخص مالي' : 'Append Summary Row'}</span>
                    </button>
                  </div>
                </div>

                {sheetPreview && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>
                        {sheetPreview.sheetTitle} — {sheetPreview.values.length} {isAr ? 'صف' : 'rows'}
                      </span>
                      {sheetPreview.values.length > 0 && (
                        <button
                          type="button"
                          onClick={handleImportBoqFromSheetConfirmed}
                          className="rounded-lg bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
                        >
                          {isAr ? 'استيراد الصفوف لقاعدة البنود' : 'Import Rows to BOQ DB'}
                        </button>
                      )}
                    </div>
                    {sheetPreview.values.length > 0 ? (
                      <div className="max-h-44 overflow-auto rounded-lg border border-slate-200">
                        <table className="w-full text-[11px] text-start border-collapse">
                          <tbody>
                            {sheetPreview.values.slice(0, 15).map((row, rIdx) => (
                              <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-100 font-black text-[#0b2242]' : 'border-t border-slate-100'}>
                                {row.slice(0, 8).map((cell, cIdx) => (
                                  <td key={cIdx} className="px-2 py-1 whitespace-nowrap">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">{isAr ? 'الورقة المختارة فارغة.' : 'Selected sheet tab is empty.'}</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Google Drive Backup & Restore */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
                <CloudUpload className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'المزامنة مع Google Drive' : 'Google Drive Cloud Backups'}</span>
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingList}
                  onClick={handleRefreshDriveList}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث القائمة' : 'List Backups'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleUploadDriveConfirmed}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1e4e8c] hover:bg-[#0b2242] text-white px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ نسخة الآن على Drive' : 'Backup to Drive Now'}</span>
                </button>
              </div>
            </div>

            {driveFiles.length > 0 ? (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 max-h-44 overflow-y-auto">
                {driveFiles.map((f) => (
                  <div key={f.id} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#0b2242] truncate">{f.name}</div>
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        {new Date(f.modifiedTime).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRestoreDriveFile(f)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 px-2.5 py-1 text-[11px] font-extrabold shrink-0 cursor-pointer"
                    >
                      <CloudDownload className="w-3.5 h-3.5" />
                      <span>{isAr ? 'استرجاع' : 'Restore'}</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isAr
                  ? 'اضغط «حفظ نسخة الآن على Drive» لرفع جميع البيانات، أو «تحديث القائمة» لعرض النسخ المحفوظة واسترجاعها.'
                  : 'Click "Backup to Drive Now" to save your full dataset, or "List Backups" to view and restore previous versions.'}
              </p>
            )}
          </div>

          {/* Section 3: Real Gmail Email Backup */}
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <h4 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#1e4e8c]" />
              <span>{isAr ? 'إرسال نسخة احتياطية عبر البريد الإلكتروني (Gmail)' : 'Send Full Backup via Email (Gmail)'}</span>
            </h4>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                aria-label={isAr ? 'البريد الإلكتروني للنسخة الاحتياطية' : 'Backup Email Address'}
                className="form-input flex-1"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                placeholder="Loai171@gmail.com"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleSendGmailConfirmed}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-extrabold shrink-0 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>{isAr ? 'إرسال النسخة للبريد الآن' : 'Email Backup Now'}</span>
              </button>
            </div>
          </div>

          {/* Section 4: Local Offline JSON Export / Import / Share */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#0b2242] flex items-center gap-1.5">
              <FileJson className="w-4 h-4 text-[#1e4e8c]" />
              <span>{isAr ? 'حفظ واسترجاع محلي (بدون إنترنت)' : 'Offline Local JSON Backup'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const f = exportBackupJsonFile(state);
                  onToast(isAr ? `تم تنزيل الملف: ${f}` : `Downloaded: ${f}`, 'success');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {isAr ? 'تصدير JSON' : 'Export JSON'}
              </button>
              <label className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> {isAr ? 'استيراد JSON' : 'Import JSON'}
                <input type="file" accept=".json,application/json" className="hidden" onChange={handleLocalImport} />
              </label>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" /> {isAr ? 'مشاركة' : 'Share'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 6. System Customization & Settings Modal ==================== */
interface SettingsModalProps {
  open: boolean;
  settings: SystemSettings;
  onSaveSettings: (next: SystemSettings) => void;
  onResetDefaults: () => void;
  onZeroResetSystem: () => void;
  onClose: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const SECTION_GROUPS_FOR_SETTINGS: Array<{
  titleAr: string;
  titleEn: string;
  tabs: TabId[];
}> = [
  {
    titleAr: 'الأساس والأمان',
    titleEn: 'Core & Security',
    tabs: ['dashboard', 'security'],
  },
  {
    titleAr: 'المشروعات والهندسة والموقع',
    titleEn: 'Projects, Engineering & Site',
    tabs: ['projects', 'floorplan', 'drawings', 'site', 'geology'],
  },
  {
    titleAr: 'المالية والمشتريات والأجور والفواتير',
    titleEn: 'Finance, Procurement, Labor & Invoices',
    tabs: ['payments', 'purchases', 'labor', 'expenses', 'invoice'],
  },
  {
    titleAr: 'المواد والتشطيبات والأخشاب والكهرباء',
    titleEn: 'Materials, Finishes, Timber & Electrical',
    tabs: ['items', 'specs', 'woodwork', 'search'],
  },
  {
    titleAr: 'المقاولين والتقارير',
    titleEn: 'Contractors & Reports',
    tabs: ['contractors', 'reports'],
  },
];

const SIMPLIFIED_MODE_HIDDEN_TABS: TabId[] = ['woodwork', 'specs', 'geology', 'search', 'drawings'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onSaveSettings,
  onResetDefaults,
  onZeroResetSystem,
  onClose,
  onToast,
}) => {
  const [draft, setDraft] = useState<SystemSettings>(settings);
  const [settingsTab, setSettingsTab] = useState<'sections' | 'identity' | 'appearance'>('sections');

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  if (!open) return null;
  const isAr = draft.lang === 'ar';
  const hiddenSet = new Set<TabId>(draft.hiddenTabs || []);
  const allTabIds = Object.keys(DEFAULT_TAB_LABELS) as TabId[];
  const visibleCount = allTabIds.filter((id) => LOCKED_VISIBLE_TABS.has(id) || !hiddenSet.has(id)).length;

  const toggleTabVisibility = (tabId: TabId) => {
    if (LOCKED_VISIBLE_TABS.has(tabId)) return;
    setDraft((prev) => {
      const current = new Set<TabId>(prev.hiddenTabs || []);
      if (current.has(tabId)) {
        current.delete(tabId);
      } else {
        current.add(tabId);
      }
      return { ...prev, hiddenTabs: Array.from(current) };
    });
  };

  const handleUploadImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'companyLogoData' | 'makLogoData'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const payload = await readFileAsDataUrl(file, 3);
      setDraft((prev) => ({ ...prev, [field]: payload.dataUrl }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload error', 'error');
    }
  };

  const updateTabLabel = (tabId: TabId, langKey: 'ar' | 'en', value: string) => {
    setDraft((prev) => ({
      ...prev,
      tabLabels: {
        ...prev.tabLabels,
        [tabId]: {
          ar: langKey === 'ar' ? value : prev.tabLabels?.[tabId]?.ar || DEFAULT_TAB_LABELS[tabId].ar,
          en: langKey === 'en' ? value : prev.tabLabels?.[tabId]?.en || DEFAULT_TAB_LABELS[tabId].en,
        },
      },
    }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 bg-[#0b2242]/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
    >
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Modal Header */}
        <div className="blueprint-bg text-white p-4 sm:p-5 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full bg-white/15 text-sky-200 flex items-center justify-center shrink-0">
                <Settings className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 id="settings-modal-title" className="text-sm sm:text-base font-black truncate">
                  {isAr ? 'إعدادات النظام وتخصيص الأقسام والهوية' : 'System Settings, Sections & Identity'}
                </h3>
                <p className="text-[11px] text-[#c4cdd5] truncate">
                  {isAr
                    ? 'فعّل أو أخفِ أي قسم (مثل الأخشاب أو الكهرباء) لتقليل الازدحام، أو عدّل الهوية والمظهر'
                    : 'Enable or hide specific sections (e.g. Timber or Electrical) to declutter navigation'}
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close Settings" className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Tab Switcher inside Settings Modal */}
          <div role="tablist" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            <button
              type="button"
              role="tab"
              aria-selected={settingsTab === 'sections'}
              data-testid="settings-tab-sections"
              onClick={() => setSettingsTab('sections')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                settingsTab === 'sections'
                  ? 'bg-white text-[#0b2242] shadow-sm'
                  : 'bg-white/10 text-sky-100 hover:bg-white/20'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${settingsTab === 'sections' ? 'bg-sky-100 text-[#1e4e8c]' : 'bg-white/15 text-sky-200'}`}>
                <Layers className="w-3 h-3" />
              </span>
              <span>{isAr ? `إظهار وإدارة الأقسام (${visibleCount}/${allTabIds.length})` : `Sections (${visibleCount}/${allTabIds.length})`}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={settingsTab === 'identity'}
              data-testid="settings-tab-identity"
              onClick={() => setSettingsTab('identity')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                settingsTab === 'identity'
                  ? 'bg-white text-[#0b2242] shadow-sm'
                  : 'bg-white/10 text-sky-100 hover:bg-white/20'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${settingsTab === 'identity' ? 'bg-sky-100 text-[#1e4e8c]' : 'bg-white/15 text-sky-200'}`}>
                <Building2 className="w-3 h-3" />
              </span>
              <span>{isAr ? 'الهوية والشعارات' : 'Identity & Logos'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={settingsTab === 'appearance'}
              data-testid="settings-tab-appearance"
              onClick={() => setSettingsTab('appearance')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                settingsTab === 'appearance'
                  ? 'bg-white text-[#0b2242] shadow-sm'
                  : 'bg-white/10 text-sky-100 hover:bg-white/20'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${settingsTab === 'appearance' ? 'bg-sky-100 text-[#1e4e8c]' : 'bg-white/15 text-sky-200'}`}>
                <Palette className="w-3 h-3" />
              </span>
              <span>{isAr ? 'المظهر والألوان' : 'Theme & Colors'}</span>
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* TAB 1: Section Visibility & Names */}
          {settingsTab === 'sections' && (
            <div className="space-y-4">
              {/* Quick Presets */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-black text-[#0b2242]">
                    {isAr ? 'تخصيص الأقسام المرئية في القوائم' : 'Customize Visible Navigation Sections'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isAr
                      ? 'إخفاء أي قسم يزيله من القوائم دون حذف أي بيانات محفوظة داخله'
                      : 'Hiding a section removes it from menus without deleting any saved records'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="settings-show-all-tabs-btn"
                    onClick={() => setDraft((prev) => ({ ...prev, hiddenTabs: [] }))}
                    className="rounded-lg bg-white border border-slate-300 hover:border-[#1e4e8c] text-[#0b2242] px-2.5 py-1.5 font-extrabold cursor-pointer"
                  >
                    {isAr ? 'تفعيل كل الأقسام' : 'Enable All'}
                  </button>
                  <button
                    type="button"
                    data-testid="settings-simplified-tabs-btn"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        hiddenTabs: [...SIMPLIFIED_MODE_HIDDEN_TABS],
                      }))
                    }
                    className="rounded-lg bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-2.5 py-1.5 font-extrabold cursor-pointer"
                  >
                    {isAr ? 'الوضع المبسط (تقليل الازدحام)' : 'Simplified Mode'}
                  </button>
                </div>
              </div>

              {/* Grouped Section Cards with Visibility Toggle & AR/EN Labels */}
              <div className="space-y-3.5">
                {SECTION_GROUPS_FOR_SETTINGS.map((grp) => (
                  <div key={grp.titleEn} className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-100/80 px-3.5 py-2 text-xs font-black text-[#0b2242] border-b border-slate-200">
                      {isAr ? grp.titleAr : grp.titleEn}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {grp.tabs.map((tabId) => {
                        const isLocked = LOCKED_VISIBLE_TABS.has(tabId);
                        const isVisible = isLocked || !hiddenSet.has(tabId);

                        return (
                          <div
                            key={tabId}
                            data-testid={`settings-section-row-${tabId}`}
                            className={`p-2.5 flex flex-wrap items-center justify-between gap-2 transition ${
                              isVisible ? 'bg-white' : 'bg-slate-50/80 opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                disabled={isLocked}
                                data-testid={`toggle-tab-visibility-${tabId}`}
                                onClick={() => toggleTabVisibility(tabId)}
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold border transition shrink-0 ${
                                  isLocked
                                    ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                                    : isVisible
                                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300 cursor-pointer'
                                      : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 cursor-pointer'
                                }`}
                              >
                                {isLocked ? (
                                  <Lock className="w-3.5 h-3.5" />
                                ) : isVisible ? (
                                  <Eye className="w-3.5 h-3.5" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {isLocked
                                    ? isAr ? 'أساسي' : 'Core'
                                    : isVisible
                                      ? isAr ? 'مُفعّل' : 'Active'
                                      : isAr ? 'مخفي' : 'Hidden'}
                                </span>
                              </button>
                              <span className="text-xs font-black text-[#0b2242] truncate">
                                {isAr ? DEFAULT_TAB_LABELS[tabId].ar : DEFAULT_TAB_LABELS[tabId].en}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full sm:w-auto sm:flex-1 sm:min-w-[220px]">
                              <input
                                type="text"
                                aria-label={`${tabId} Arabic label`}
                                className="form-input py-1 px-2 text-xs"
                                value={draft.tabLabels?.[tabId]?.ar ?? DEFAULT_TAB_LABELS[tabId].ar}
                                onChange={(e) => updateTabLabel(tabId, 'ar', e.target.value)}
                              />
                              <input
                                type="text"
                                aria-label={`${tabId} English label`}
                                className="form-input py-1 px-2 text-xs"
                                value={draft.tabLabels?.[tabId]?.en ?? DEFAULT_TAB_LABELS[tabId].en}
                                onChange={(e) => updateTabLabel(tabId, 'en', e.target.value)}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: Brand Identity & Logos */}
          {settingsTab === 'identity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="form-label">{isAr ? 'اسم الشركة' : 'Company Name'}</label>
                  <input className="form-input" value={draft.brandName} onChange={(e) => setDraft({ ...draft, brandName: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'اسم المدير / الوصف' : 'Executive Subtitle'}</label>
                  <input className="form-input" value={draft.brandSubtitle} onChange={(e) => setDraft({ ...draft, brandSubtitle: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'عبارة الترحيب (عربي)' : 'Dashboard Greeting (AR)'}</label>
                  <input className="form-input" value={draft.greetingAr} onChange={(e) => setDraft({ ...draft, greetingAr: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'عبارة الترحيب (إنجليزي)' : 'Dashboard Greeting (EN)'}</label>
                  <input className="form-input" value={draft.greetingEn} onChange={(e) => setDraft({ ...draft, greetingEn: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'الهاتف / واتساب' : 'Phone / WhatsApp'}</label>
                  <input className="form-input" value={draft.companyPhone} onChange={(e) => setDraft({ ...draft, companyPhone: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'البريد الإلكتروني' : 'Email'}</label>
                  <input className="form-input" value={draft.companyEmail} onChange={(e) => setDraft({ ...draft, companyEmail: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Instagram</label>
                  <input className="form-input" value={draft.companyInstagram} onChange={(e) => setDraft({ ...draft, companyInstagram: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Messenger URL</label>
                  <input className="form-input" value={draft.companyMessengerUrl} onChange={(e) => setDraft({ ...draft, companyMessengerUrl: e.target.value })} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <div className="text-xs font-extrabold text-[#0b2242]">{isAr ? 'شعار الشركة (Precise)' : 'Company Logo'}</div>
                  <div className="w-16 h-16 rounded-full bg-white border border-slate-200 p-1.5 flex items-center justify-center shadow-sm overflow-hidden">
                    <img
                      src={draft.companyLogoData || DEFAULT_COMPANY_LOGO}
                      alt="Company Logo Preview"
                      className="w-full h-full object-contain rounded-full"
                    />
                  </div>
                  <label className="block rounded-lg border border-dashed border-slate-300 py-1.5 text-center text-xs font-bold text-[#1e4e8c] cursor-pointer">
                    {isAr ? 'تغيير شعار الشركة' : 'Upload Custom Company Logo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadImage(e, 'companyLogoData')} />
                  </label>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <div className="text-xs font-extrabold text-[#0b2242]">{isAr ? 'شعار حقوق التصميم (MAK الذهبي)' : 'Designer MAK Gold Logo'}</div>
                  <MakCopyrightBadge lang={draft.lang} customMakLogo={draft.makLogoData} variant="light" />
                  <label className="block rounded-lg border border-dashed border-slate-300 py-1.5 text-center text-xs font-bold text-[#1e4e8c] cursor-pointer">
                    {isAr ? 'رفع صورة مخصصة لشعار MAK' : 'Upload Custom MAK Logo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadImage(e, 'makLogoData')} />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Theme Palette */}
          {settingsTab === 'appearance' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="text-xs font-black text-[#171b3d]">
                {isAr ? 'نمط الألوان العام للنظام (Theme Palette)' : 'System Theme Palette'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <button
                  type="button"
                  data-testid="theme-preset-twilight"
                  onClick={() => setDraft({ ...draft, themePreset: 'twilight_horizon' })}
                  className={`p-3 rounded-xl border text-start flex flex-col gap-2 transition cursor-pointer ${
                    (draft.themePreset || 'twilight_horizon') === 'twilight_horizon'
                      ? 'bg-white border-[#353B6E] ring-2 ring-[#F5A63B]/35 shadow-xs'
                      : 'bg-white/60 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center -space-x-1 rtl:space-x-reverse">
                    <span className="w-4 h-4 rounded-full bg-[#171B3D] border border-white inline-block" />
                    <span className="w-4 h-4 rounded-full bg-[#353B6E] border border-white inline-block" />
                    <span className="w-4 h-4 rounded-full bg-[#F5A63B] border border-white inline-block" />
                    <span className="w-4 h-4 rounded-full bg-[#C76D7E] border border-white inline-block" />
                  </div>
                  <div>
                    <div className="font-black text-slate-900">{isAr ? 'غسق الشفق والساحل' : 'Twilight Horizon'}</div>
                    <div className="text-[10px] text-slate-500">
                      {isAr ? 'نيلي غسقي، شروق ذهبي، وردي السماء' : 'Deep twilight indigo & sunrise amber'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="theme-preset-architectural"
                  onClick={() => setDraft({ ...draft, themePreset: 'architectural_crimson' })}
                  className={`p-3 rounded-xl border text-start flex flex-col gap-2 transition cursor-pointer ${
                    draft.themePreset === 'architectural_crimson'
                      ? 'bg-white border-[#BA1A24] ring-2 ring-[#BA1A24]/20 shadow-xs'
                      : 'bg-white/60 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center -space-x-1 rtl:space-x-reverse">
                    <span className="w-4 h-4 rounded-full bg-[#BA1A24] border border-white inline-block" />
                    <span className="w-4 h-4 rounded-full bg-[#191B1F] border border-white inline-block" />
                    <span className="w-4 h-4 rounded-full bg-[#F59E0B] border border-white inline-block" />
                  </div>
                  <div>
                    <div className="font-black text-slate-900">{isAr ? 'المعرض المعماري الحديث' : 'Architectural Gallery'}</div>
                    <div className="text-[10px] text-slate-500">{isAr ? 'أحمر قرمزي، كربوني، ذهبي' : 'Crimson, charcoal & gold'}</div>
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="theme-preset-navy"
                  onClick={() => setDraft({ ...draft, themePreset: 'classic_navy' })}
                  className={`p-3 rounded-xl border text-start flex flex-col gap-2 transition cursor-pointer ${
                    draft.themePreset === 'classic_navy'
                      ? 'bg-white border-[#0b2242] ring-2 ring-[#0b2242]/20 shadow-xs'
                      : 'bg-white/60 border-slate-200 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center -space-x-1 rtl:space-x-reverse">
                    <span className="w-4 h-4 rounded-full bg-[#0b2242] border border-white inline-block" />
                    <span className="w-4 h-4 rounded-full bg-[#1e4e8c] border border-white inline-block" />
                    <span className="w-4 h-4 rounded-full bg-[#d9a441] border border-white inline-block" />
                  </div>
                  <div>
                    <div className="font-black text-slate-900">{isAr ? 'الكحلي الهندسي الكلاسيكي' : 'Classic Engineering Navy'}</div>
                    <div className="text-[10px] text-slate-500">{isAr ? 'النمط التقليدي لشركة بريساسي' : 'Traditional navy & royal blue'}</div>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 px-3 py-2 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> {isAr ? 'استعادة الإعدادات' : 'Reset Settings'}
            </button>
            <button
              type="button"
              data-testid="zero-reset-system-btn"
              onClick={onZeroResetSystem}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-2 text-xs font-extrabold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'تفريغ النظام بالكامل (تصفير البيانات)' : 'Zero-Reset All Data'}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer">
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              data-testid="settings-save-btn"
              onClick={() => {
                onSaveSettings(draft);
                onClose();
              }}
              className="rounded-xl bg-[var(--brand-navy)] hover:bg-[var(--brand-blue)] text-white px-5 py-2 text-xs font-extrabold cursor-pointer"
            >
              {isAr ? 'حفظ التغييرات' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 7. Official Printable Voucher Root ==================== */
interface PrintVoucherContainerProps {
  voucher: VoucherPayload | null;
  projectName: string;
  settings: SystemSettings;
}

export const PrintVoucherContainer: React.FC<PrintVoucherContainerProps> = ({
  voucher,
  projectName,
  settings,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [verifyCode, setVerifyCode] = useState('');

  useEffect(() => {
    if (!voucher) {
      setQrDataUrl('');
      setVerifyCode('');
      return;
    }
    const { url, verifyCode: code } = buildVoucherVerificationUrl(voucher, projectName, settings);
    setVerifyCode(code);
    QRCode.toDataURL(url, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b2242', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [voucher, projectName, settings]);

  if (!voucher) return <div id="print-voucher-root" className="hidden" />;

  return (
    <div id="print-voucher-root" className="hidden p-2 bg-white text-[#0f172a]">
      <VoucherDocument
        voucher={voucher}
        projectName={projectName}
        settings={settings}
        lang={settings.lang}
        qrDataUrl={qrDataUrl}
        verifyCode={verifyCode}
        showSignature
        showStamp
        showQr
        showReceiptProof
      />
    </div>
  );
};

