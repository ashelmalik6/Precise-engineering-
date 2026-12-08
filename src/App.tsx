import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import {
  createInitialSecurityState,
  createInitialState,
  createZeroResetState,
  DEFAULT_COMPANY_LOGO,
  DEFAULT_ITEMS,
  DEFAULT_WOOD_TIMBER_ITEMS,
  SAMPLE_PAYMENT_RECEIPT_01,
  SAMPLE_PROJECT_NOTES,
  SIX_HOURS_MS,
} from './data/defaults';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { subscribeWorkspaceAuth, type WorkspaceUser } from './services/googleSync';
import type {
  AppState,
  AttendanceRecord,
  ConstructionItem,
  Contractor,
  Drawing,
  DrawingStatus,
  Expense,
  FloorPlanProject,
  InvoiceDoc,
  Payment,
  Project,
  Purchase,
  SecurityAuditLog,
  SecuritySettings,
  SecurityState,
  Shift,
  SiteLog,
  SystemSettings,
  SystemUser,
  TabId,
  VoucherPayload,
  WoodTimberItem,
  Worker,
} from './types';
import {
  analyzeBoqCostVariance,
  analyzeItemPriceVariance,
  evaluateContractorAlerts,
  getEgyptDateISO,
  matchPurchaseActualPrice,
} from './utils/calculations';
import { parseVerificationSearch } from './utils/digitalVerify';
import { playReminderChime, uid, type UploadedFilePayload } from './utils/fileHelpers';
import {
  encryptStateToVault,
  isEncryptedVaultEnvelope,
  reencryptStateWithDek,
  unlockVaultWithSecret,
  type EncryptedVaultEnvelope,
} from './utils/storageCrypto';
import { buildAccountGreeting } from './utils/userGreeting';
import { triggerSafePrint } from './utils/pdfExport';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { DashboardView } from './components/DashboardView';
import { DigitalVerificationView } from './components/DigitalVerificationView';
import { DrawingsView } from './components/DrawingsView';
import { ExpensesView } from './components/ExpensesView';
import { FinishingElectricalSpecsView } from './components/FinishingElectricalSpecsView';
import { FloorPlanStudioView } from './components/FloorPlanStudioView';
import { Footer } from './components/Footer';
import { GeologyClimateAiView } from './components/GeologyClimateAiView';
import { Header } from './components/Header';
import { InvoiceView } from './components/InvoiceView';
import { ContractorsView, ItemsDbView, MarketSearchView } from './components/ItemsAndContractorsViews';
import { LaborView } from './components/LaborView';
import { LockScreen } from './components/LockScreen';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  CloudSyncModal,
  ConfirmModal,
  InstallAppModal,
  LightboxModal,
  PrintVoucherContainer,
  ReminderModal,
  SettingsModal,
} from './components/Modals';
import { PaymentsView, paymentToVoucher } from './components/PaymentsView';
import { ProjectsView } from './components/ProjectsView';
import { PurchasesView } from './components/PurchasesView';
import { ReportsView } from './components/ReportsView';
import { SecurityLockView } from './components/SecurityLockView';
import { SiteLogsView } from './components/SiteLogsView';
import { PrintBookletContainer, SystemBookletModal } from './components/SystemBookletModal';
import { VoucherModal } from './components/VoucherModal';
import { WoodworkAndFurnitureView } from './components/WoodworkAndFurnitureView';
import {
  isTabVisible,
  resolveFirstVisibleTabInNav,
  resolveParentNavTab,
  WorkspaceSubNav,
  type ReportSubTab,
} from './components/WorkspaceSubNav';

const STORAGE_KEY = 'precise_eng_state_v2';
const ZERO_RESET_FLAG = 'precise_zero_reset_2026_v1';
const THEME_MIGRATION_V2 = 'precise_eng_twilight_theme_v1';

function mergeParsedAppState(parsed: Partial<AppState>, initial: AppState): AppState {
  const alreadyZeroReset = localStorage.getItem(ZERO_RESET_FLAG) === 'done';
  const mergedPayments = (parsed.payments || initial.payments).map((p) =>
    p.id === 'pay_01' && p.receiptData === DEFAULT_COMPANY_LOGO
      ? {
          ...p,
          receiptData: SAMPLE_PAYMENT_RECEIPT_01,
          receiptName: 'instapay_transfer_IPN884210.svg',
          receiptType: 'image/svg+xml',
        }
      : p
  );
  const defaultExpMap = new Map(initial.expenses.map((e) => [e.id, e]));
  const mergedExpenses = (parsed.expenses || initial.expenses).map((e) => {
    if (!e.receiptData && defaultExpMap.has(e.id)) {
      const seed = defaultExpMap.get(e.id)!;
      return {
        ...e,
        receiptData: seed.receiptData,
        receiptName: seed.receiptName,
        receiptType: seed.receiptType,
      };
    }
    return e;
  });
  const defaultPurMap = new Map(initial.purchases.map((p) => [p.id, p]));
  const mergedPurchases = (parsed.purchases || initial.purchases).map((p) => {
    if (!p.receiptData && defaultPurMap.has(p.id)) {
      const seed = defaultPurMap.get(p.id)!;
      return {
        ...p,
        receiptData: seed.receiptData,
        receiptName: seed.receiptName,
        receiptType: seed.receiptType,
      };
    }
    return p;
  });

  const defaultItemMap = new Map(DEFAULT_ITEMS.map((it) => [it.id, it]));
  const oldDefaultCategories = new Set([
    'مسامير وخوابير وإكسسوارات',
    'سباكة وصحي',
    'كهرباء',
    'دهانات وجبس',
  ]);
  const parsedItems = Array.isArray(parsed.items) ? parsed.items : initial.items;
  const upgradedParsedItems = parsedItems.map((it) => {
    const def = defaultItemMap.get(it.id);
    if (!def) return it;
    const shouldUpgradeCategory =
      oldDefaultCategories.has(it.category) || it.id === 'it008' || it.id === 'it009';
    return {
      ...it,
      category: shouldUpgradeCategory ? def.category : it.category,
      nameAr: it.id === 'it02' ? def.nameAr : it.nameAr,
      nameEn: it.id === 'it02' ? def.nameEn : it.nameEn,
      brand: it.brand || def.brand,
      updatedAt: it.updatedAt || def.updatedAt,
      priceSource: it.priceSource || def.priceSource,
    };
  });
  const parsedItemMap = new Map(upgradedParsedItems.map((it) => [it.id, it]));
  const customUserItems = upgradedParsedItems.filter((it) => !defaultItemMap.has(it.id));
  const orderedDefaultItems = DEFAULT_ITEMS.map((def) => parsedItemMap.get(def.id) || def);
  const mergedItems = [...customUserItems, ...orderedDefaultItems];

  const cleanedTabLabels = { ...(parsed.settings?.tabLabels || {}) };
  if (cleanedTabLabels.items?.ar?.includes('المصر') || cleanedTabLabels.items?.en?.includes('Egypt')) {
    delete cleanedTabLabels.items;
  }
  if (cleanedTabLabels.search?.ar?.includes('المصر') || cleanedTabLabels.search?.en?.includes('Egypt')) {
    delete cleanedTabLabels.search;
  }

  const fixDirarSpelling = (val: string): string =>
    val.replace(/لؤي حسين ضرار/g, 'لؤي حسين درار');

  const mergedProjects = (parsed.projects || initial.projects).map((proj) => {
    if (!proj.notesList || proj.notesList.length === 0) {
      return {
        ...proj,
        notesList: SAMPLE_PROJECT_NOTES.map((n) => ({ ...n, projectId: proj.id })),
      };
    }
    return {
      ...proj,
      notesList: proj.notesList.map((n) =>
        n.author ? { ...n, author: fixDirarSpelling(n.author) } : n
      ),
    };
  });

  const shouldMigrateTheme = localStorage.getItem(THEME_MIGRATION_V2) !== 'applied';
  if (shouldMigrateTheme) {
    localStorage.setItem(THEME_MIGRATION_V2, 'applied');
  }

  const cleanedSettings: SystemSettings = {
    ...initial.settings,
    ...(parsed.settings || {}),
    themePreset: shouldMigrateTheme
      ? 'twilight_horizon'
      : parsed.settings?.themePreset || 'twilight_horizon',
    tabLabels: cleanedTabLabels,
  };

  if (!alreadyZeroReset) {
    const zeroed = createZeroResetState({
      settings: cleanedSettings,
      items: mergedItems,
      shifts: Array.isArray(parsed.shifts) && parsed.shifts.length > 0 ? parsed.shifts : initial.shifts,
    });
    localStorage.setItem(ZERO_RESET_FLAG, 'done');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(zeroed));
    return zeroed;
  }

  const rawUsers =
    Array.isArray(parsed.security?.users) && parsed.security.users.length > 0
      ? parsed.security.users
      : initial.security!.users;
  const rawAuditLogs =
    Array.isArray(parsed.security?.auditLogs) && parsed.security.auditLogs.length > 0
      ? parsed.security.auditLogs
      : initial.security!.auditLogs;

  const mergedSecurity: SecurityState = {
    ...initial.security!,
    ...(parsed.security || {}),
    users: rawUsers.map((u) => ({
      ...u,
      displayName: fixDirarSpelling(u.displayName),
    })),
    activeUserId: parsed.security?.activeUserId || initial.security!.activeUserId,
    securitySettings: {
      ...initial.security!.securitySettings,
      ...(parsed.security?.securitySettings || {}),
    },
    auditLogs: rawAuditLogs.map((log) => ({
      ...log,
      detailsAr: fixDirarSpelling(log.detailsAr),
    })),
  };

  const defaultWoodMap = new Map(DEFAULT_WOOD_TIMBER_ITEMS.map((w) => [w.id, w]));
  const parsedWood = Array.isArray(parsed.woodItems) ? parsed.woodItems : [];
  const customWood = parsedWood.filter((w) => !defaultWoodMap.has(w.id));
  const parsedWoodMap = new Map(parsedWood.map((w) => [w.id, w]));
  const mergedWoodItems = [
    ...customWood,
    ...DEFAULT_WOOD_TIMBER_ITEMS.map((def) => parsedWoodMap.get(def.id) || def),
  ];

  return {
    ...initial,
    ...parsed,
    projects: mergedProjects,
    items: mergedItems,
    woodItems: mergedWoodItems,
    payments: mergedPayments,
    expenses: mergedExpenses,
    purchases: mergedPurchases,
    settings: cleanedSettings,
    security: mergedSecurity,
    currentInvoice: {
      ...initial.currentInvoice,
      ...(parsed.currentInvoice || {}),
    },
  };
}

function loadInitialStorageBoot(): {
  initialState: AppState;
  pendingVault: EncryptedVaultEnvelope | null;
} {
  const initial = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const alreadyZeroReset = localStorage.getItem(ZERO_RESET_FLAG) === 'done';
    if (!raw) {
      if (!alreadyZeroReset) {
        localStorage.setItem(ZERO_RESET_FLAG, 'done');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      }
      return { initialState: initial, pendingVault: null };
    }
    const parsed = JSON.parse(raw) as unknown;
    if (isEncryptedVaultEnvelope(parsed)) {
      const shellUsers: SystemUser[] = parsed.publicMeta.securitySummary.users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName.replace(/لؤي حسين ضرار/g, 'لؤي حسين درار'),
        role: u.role,
        avatarColor: u.avatarColor,
        pinCode: '',
        isActive: u.isActive,
        createdAt: parsed.encryptedAt,
        permissions: {
          canManageSecurity: u.role === 'admin',
          canManageFinances: u.role === 'admin' || u.role === 'accountant',
          canDeleteRecords: u.role === 'admin',
          canEditSettings: u.role === 'admin',
          canExportData: true,
        },
      }));
      const shouldMigrateTheme = localStorage.getItem(THEME_MIGRATION_V2) !== 'applied';
      const shellState: AppState = {
        ...initial,
        settings: {
          ...initial.settings,
          ...parsed.publicMeta.settings,
          ...(shouldMigrateTheme ? { themePreset: 'twilight_horizon' } : {}),
        },
        security: {
          ...initial.security!,
          users: shellUsers.length > 0 ? shellUsers : initial.security!.users,
          activeUserId: parsed.publicMeta.securitySummary.activeUserId || initial.security!.activeUserId,
          securitySettings: {
            ...initial.security!.securitySettings,
            isLockEnabled: parsed.publicMeta.securitySummary.isLockEnabled,
            autoLockMinutes: parsed.publicMeta.securitySummary.autoLockMinutes,
            encryptLocalStorage: true,
            failedAttemptsLimit: parsed.publicMeta.securitySummary.failedAttemptsLimit,
            lockoutDurationMinutes: parsed.publicMeta.securitySummary.lockoutDurationMinutes,
            lastEncryptedAt: parsed.encryptedAt,
          },
        },
      };
      return { initialState: shellState, pendingVault: parsed };
    }
    return {
      initialState: mergeParsedAppState(parsed as Partial<AppState>, initial),
      pendingVault: null,
    };
  } catch {
    return { initialState: initial, pendingVault: null };
  }
}

export default function App() {
  const [bootData] = useState(() => loadInitialStorageBoot());
  const [state, setState] = useState<AppState>(() => bootData.initialState);
  const [pendingVault, setPendingVault] = useState<EncryptedVaultEnvelope | null>(() => bootData.pendingVault);
  const dekRef = useRef<CryptoKey | null>(null);
  const vaultEnvelopeRef = useRef<EncryptedVaultEnvelope | null>(bootData.pendingVault);
  const lastActivityAtRef = useRef<number>(Date.now());

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [reportSubTab, setReportSubTab] = useState<ReportSubTab>('executive');
  const handleSelectReportSubTab = useCallback((sub: ReportSubTab) => {
    setReportSubTab(sub);
    setActiveTab('reports');
  }, []);
  const [verifySearch, setVerifySearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [workspaceUser, setWorkspaceUser] = useState<WorkspaceUser | null>(null);

  // Modals & transient UI (Always enforce Lock Screen first when opening link)
  const [showSettings, setShowSettings] = useState(false);
  const [isSystemLocked, setIsSystemLocked] = useState<boolean>(true);
  const [showCloudSync, setShowCloudSync] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [showBooklet, setShowBooklet] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<{ src: string; title: string; type: string } | null>(null);
  const [activeVoucher, setActiveVoucher] = useState<VoucherPayload | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' | 'info' } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const securityState: SecurityState = useMemo(() => {
    return state.security || createInitialSecurityState();
  }, [state.security]);

  const activeUser: SystemUser = useMemo(() => {
    return (
      securityState.users.find((u) => u.id === securityState.activeUserId) ||
      securityState.users[0]
    );
  }, [securityState]);

  const { canNativeInstall, isStandalone, isIOS, triggerNativeInstall } = usePWAInstall();
  const { isOnline, swReady } = useOnlineStatus();

  const showToast = useCallback((msg: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ msg, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist AppState to localStorage (plain JSON or AES-256-GCM encrypted vault)
  useEffect(() => {
    if (pendingVault !== null) {
      // Never overwrite an un-unlocked encrypted vault with placeholder shell state
      return;
    }
    let cancelled = false;
    const encryptEnabled = Boolean(state.security?.securitySettings?.encryptLocalStorage);

    if (encryptEnabled && dekRef.current && vaultEnvelopeRef.current) {
      reencryptStateWithDek(state, dekRef.current, vaultEnvelopeRef.current)
        .then((nextEnvelope) => {
          if (cancelled) return;
          vaultEnvelopeRef.current = nextEnvelope;
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEnvelope));
          } catch {
            // Storage quota warning ignored gracefully
          }
        })
        .catch(() => {
          // Keep previous vault safely untouched on transient crypto failure
        });
    } else if (!encryptEnabled) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Storage quota warning ignored gracefully
      }
    }

    return () => {
      cancelled = true;
    };
  }, [state, pendingVault]);

  // Sync HTML dir and lang attributes
  useEffect(() => {
    const lang = state.settings.lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [state.settings.lang]);

  // Sync theme preset attribute on HTML root and browser theme-color
  useEffect(() => {
    const theme = state.settings.themePreset || 'twilight_horizon';
    document.documentElement.setAttribute('data-theme', theme);
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute(
        'content',
        theme === 'classic_navy'
          ? '#0b2242'
          : theme === 'architectural_crimson'
            ? '#141923'
            : '#171b3d'
      );
    }
  }, [state.settings.themePreset]);

  // Activity tracking for Inactivity Auto-Lock
  useEffect(() => {
    const handleActivity = () => {
      lastActivityAtRef.current = Date.now();
    };

    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('mousedown', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('scroll', handleActivity, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('scroll', handleActivity);
    };
  }, []);

  const autoLockEnabled = Boolean(
    securityState.securitySettings?.isLockEnabled &&
      (securityState.securitySettings?.autoLockMinutes ?? 0) > 0
  );

  const idleRemainingSeconds = useMemo(() => {
    if (!autoLockEnabled) return null;
    const totalSecs = (securityState.securitySettings?.autoLockMinutes || 0) * 60;
    const elapsedSecs = Math.max(0, Math.floor((nowMs - lastActivityAtRef.current) / 1000));
    return Math.max(0, totalSecs - elapsedSecs);
  }, [autoLockEnabled, nowMs, securityState.securitySettings?.autoLockMinutes]);

  // Trigger screen lock immediately when inactivity threshold expires
  useEffect(() => {
    if (isSystemLocked || !autoLockEnabled || idleRemainingSeconds === null) return;
    if (idleRemainingSeconds <= 0) {
      setIsSystemLocked(true);
      const lockLog: SecurityAuditLog = {
        id: uid('sec_log'),
        timestamp: Date.now(),
        action: 'system_locked',
        userId: activeUser?.id,
        username: activeUser?.username || 'admin',
        detailsAr: `قفل الشاشة تلقائياً بعد ${securityState.securitySettings.autoLockMinutes} دقيقة من عدم النشاط`,
        detailsEn: `Screen auto-locked after ${securityState.securitySettings.autoLockMinutes} min inactivity`,
        status: 'warning',
      };
      setState((prev) => {
        const curSec = prev.security || createInitialSecurityState();
        return {
          ...prev,
          security: {
            ...curSec,
            auditLogs: [lockLog, ...curSec.auditLogs],
          },
        };
      });
    }
  }, [
    idleRemainingSeconds,
    isSystemLocked,
    autoLockEnabled,
    activeUser?.id,
    activeUser?.username,
    securityState.securitySettings.autoLockMinutes,
  ]);

  // Tab switch / visibility resume lock
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (securityState.securitySettings?.requirePinOnResume) {
          setIsSystemLocked(true);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [securityState.securitySettings?.requirePinOnResume]);

  // Keyboard shortcut Ctrl+L / Cmd+L to lock system immediately
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault();
        setIsSystemLocked(true);
        showToast(
          state.settings.lang === 'ar' ? 'تم قفل شاشة النظام.' : 'System locked.',
          'info'
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showToast, state.settings.lang]);

  const handleLockSystemNow = useCallback(() => {
    setIsSystemLocked(true);
    const lockLog: SecurityAuditLog = {
      id: uid('sec_log'),
      timestamp: Date.now(),
      action: 'system_locked',
      userId: activeUser?.id,
      username: activeUser?.username || 'admin',
      detailsAr: 'قفل شاشة النظام يدوياً بواسطة المستخدم',
      detailsEn: 'System locked manually',
      status: 'info' as unknown as 'success',
    };
    setState((prev) => {
      const curSec = prev.security || createInitialSecurityState();
      return {
        ...prev,
        security: {
          ...curSec,
          auditLogs: [{ ...lockLog, status: 'success' }, ...curSec.auditLogs],
        },
      };
    });
    showToast(
      state.settings.lang === 'ar' ? 'تم قفل شاشة النظام.' : 'System locked.',
      'info'
    );
  }, [activeUser?.id, activeUser?.username, showToast, state.settings.lang]);

  const handleUnlockSystem = useCallback(
    (userId: string) => {
      lastActivityAtRef.current = Date.now();
      setIsSystemLocked(false);
      const unlockedUser =
        securityState.users.find((u) => u.id === userId) || activeUser;
      if (userId !== securityState.activeUserId) {
        setState((prev) => ({
          ...prev,
          security: {
            ...(prev.security || createInitialSecurityState()),
            activeUserId: userId,
          },
        }));
      }
      const greeting = buildAccountGreeting(
        unlockedUser,
        state.settings,
        state.settings.lang
      );
      showToast(
        state.settings.lang === 'ar'
          ? `${greeting} — تم فتح الحساب بنجاح`
          : `${greeting} — Account unlocked`,
        'success'
      );
    },
    [securityState.activeUserId, securityState.users, activeUser, state.settings, showToast]
  );

  const handleUnlockVault = useCallback(
    async (secret: string, selectedUserId: string): Promise<boolean> => {
      if (!pendingVault) return false;
      try {
        const { state: decryptedPayload, dek } = await unlockVaultWithSecret(pendingVault, secret);
        dekRef.current = dek;
        vaultEnvelopeRef.current = pendingVault;
        const baseInitial = createInitialState();
        const restoredState = mergeParsedAppState(decryptedPayload, baseInitial);
        const targetSec = restoredState.security || createInitialSecurityState();
        const resolvedUserId = selectedUserId || targetSec.activeUserId;
        const finalState: AppState = {
          ...restoredState,
          security: {
            ...targetSec,
            activeUserId: resolvedUserId,
          },
        };
        const unlockedUser =
          finalState.security?.users.find((u) => u.id === resolvedUserId) ||
          finalState.security?.users[0];
        lastActivityAtRef.current = Date.now();
        setPendingVault(null);
        setState(finalState);
        setIsSystemLocked(false);
        const greeting = buildAccountGreeting(
          unlockedUser,
          finalState.settings,
          finalState.settings.lang
        );
        showToast(
          finalState.settings.lang === 'ar'
            ? `${greeting} — تم فك التشفير وفتح الحساب`
            : `${greeting} — Vault decrypted & unlocked`,
          'success'
        );
        return true;
      } catch {
        return false;
      }
    },
    [pendingVault, showToast]
  );

  const handleSecurityAuditLog = useCallback(
    (
      action: 'system_unlocked' | 'login_failed',
      userId: string,
      detailsAr: string,
      status: 'success' | 'danger'
    ) => {
      const newLog: SecurityAuditLog = {
        id: uid('sec_log'),
        timestamp: Date.now(),
        action,
        userId,
        username:
          securityState.users.find((u) => u.id === userId)?.username || 'guest',
        detailsAr,
        detailsEn: action === 'system_unlocked' ? 'System unlocked' : 'Login failed',
        status,
      };

      setState((prev) => {
        const curSec = prev.security || createInitialSecurityState();
        return {
          ...prev,
          security: {
            ...curSec,
            auditLogs: [newLog, ...curSec.auditLogs],
          },
        };
      });
    },
    [securityState.users]
  );

  const handleUpdateSecurity = useCallback((nextSecurity: SecurityState) => {
    setState((prev) => ({
      ...prev,
      security: nextSecurity,
    }));
  }, []);

  const handleApplySystemPassword = useCallback(
    async (newPassword: string, newPin?: string): Promise<void> => {
      const effectivePin = newPin || activeUser?.pinCode || securityState.securitySettings.masterPin;
      const now = Date.now();
      const updatedUsers = securityState.users.map((u) =>
        u.id === activeUser?.id || u.role === 'admin'
          ? {
              ...u,
              password: newPassword,
              ...(newPin ? { pinCode: newPin } : {}),
            }
          : u
      );
      const pwLog: SecurityAuditLog = {
        id: uid('sec_log'),
        timestamp: now,
        action: 'password_changed',
        userId: activeUser?.id,
        username: activeUser?.username || 'admin',
        detailsAr: newPin
          ? `تم تحديث كلمة مرور النظام ورمز PIN السريع للمستخدم (${activeUser?.displayName || 'admin'})`
          : `تم تحديث كلمة مرور النظام للمستخدم (${activeUser?.displayName || 'admin'})`,
        detailsEn: 'System password updated',
        status: 'success',
      };
      const nextSecurity: SecurityState = {
        ...securityState,
        users: updatedUsers,
        securitySettings: {
          ...securityState.securitySettings,
          masterPassword: newPassword,
          ...(newPin ? { masterPin: newPin } : {}),
          hasCustomSystemPassword: true,
          systemPasswordSetAt: now,
        },
        auditLogs: [pwLog, ...securityState.auditLogs],
      };

      const nextState: AppState = {
        ...state,
        security: nextSecurity,
      };

      if (nextSecurity.securitySettings.encryptLocalStorage) {
        try {
          const { envelope, dek } = await encryptStateToVault(
            nextState,
            newPassword,
            effectivePin,
            dekRef.current || undefined
          );
          dekRef.current = dek;
          vaultEnvelopeRef.current = envelope;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
        } catch {
          // Keep state updated even if crypto fallback occurs
        }
      }

      setState(nextState);
      showToast(
        state.settings.lang === 'ar'
          ? 'تم ضبط كلمة مرور النظام وتحديث مفاتيح الحماية بنجاح.'
          : 'System password updated successfully.',
        'success'
      );
    },
    [activeUser, securityState, state, showToast]
  );

  const handleToggleStorageEncryption = useCallback(
    async (enable: boolean, secretPassword: string): Promise<boolean> => {
      const validSecret =
        secretPassword === securityState.securitySettings.masterPassword ||
        (activeUser?.password && secretPassword === activeUser.password);

      if (!validSecret) {
        showToast(
          state.settings.lang === 'ar'
            ? 'كلمة المرور المدخلة غير صحيحة للتحقق من الصلاحية.'
            : 'Invalid system password.',
          'error'
        );
        return false;
      }

      const now = Date.now();
      const encLog: SecurityAuditLog = {
        id: uid('sec_log'),
        timestamp: now,
        action: enable ? 'encryption_enabled' : 'encryption_disabled',
        userId: activeUser?.id,
        username: activeUser?.username || 'admin',
        detailsAr: enable
          ? 'تم تفعيل تشفير البيانات الحساسة في localStorage بخوارزمية AES-256-GCM'
          : 'تم فك التشفير وإعادة التخزين المحلي للوضع القياسي',
        detailsEn: enable ? 'Enabled AES-256-GCM localStorage encryption' : 'Disabled localStorage encryption',
        status: enable ? 'success' : 'warning',
      };

      const nextSecurity: SecurityState = {
        ...securityState,
        securitySettings: {
          ...securityState.securitySettings,
          encryptLocalStorage: enable,
          encryptionAlgorithm: 'AES-256-GCM',
          lastEncryptedAt: enable ? now : securityState.securitySettings.lastEncryptedAt,
        },
        auditLogs: [encLog, ...securityState.auditLogs],
      };

      const nextState: AppState = {
        ...state,
        security: nextSecurity,
      };

      if (enable) {
        try {
          const pinSecret = activeUser?.pinCode || securityState.securitySettings.masterPin;
          const { envelope, dek } = await encryptStateToVault(nextState, secretPassword, pinSecret);
          dekRef.current = dek;
          vaultEnvelopeRef.current = envelope;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
          setState(nextState);
          showToast(
            state.settings.lang === 'ar'
              ? 'تم تشفير جميع البيانات الحساسة في localStorage بنجاح (AES-256-GCM).'
              : 'Sensitive localStorage data encrypted with AES-256-GCM.',
            'success'
          );
          return true;
        } catch {
          showToast(
            state.settings.lang === 'ar'
              ? 'تعذر تشفير التخزين المحلي في هذا المتصفح.'
              : 'Failed to encrypt localStorage.',
            'error'
          );
          return false;
        }
      } else {
        dekRef.current = null;
        vaultEnvelopeRef.current = null;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
        setState(nextState);
        showToast(
          state.settings.lang === 'ar'
            ? 'تم فك تشفير البيانات وإلغاء التشفير في localStorage.'
            : 'LocalStorage encryption disabled.',
          'info'
        );
        return true;
      }
    },
    [activeUser, securityState, state, showToast]
  );

  // Subscribe to Firebase Google Workspace auth state
  useEffect(() => {
    return subscribeWorkspaceAuth(setWorkspaceUser);
  }, []);

  // Sync browser back/forward navigation for digital QR verification links (?verify=...)
  useEffect(() => {
    const onPopState = () => {
      setVerifySearch(window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleOpenDigitalView = useCallback((url: string) => {
    try {
      const parsed = new URL(url, window.location.origin);
      const target = `${parsed.pathname}${parsed.search}`;
      window.history.pushState({}, '', target);
      setVerifySearch(parsed.search);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      // Fallback for relative search string
      if (url.startsWith('?')) {
        window.history.pushState({}, '', `/${url}`);
        setVerifySearch(url);
      }
    }
  }, []);

  const handleExitVerification = useCallback(() => {
    const cleanPath = window.location.pathname || '/';
    window.history.pushState({}, '', cleanPath);
    setVerifySearch('');
  }, []);

  // 1-second live heartbeat for project timers, Egypt clock, and 6-hour expense reminder
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      setState((prev) => {
        if (prev.settings.reminderEnabled && current >= prev.settings.reminderNextAt) {
          if (prev.settings.reminderSound) {
            playReminderChime();
          }
          if (
            prev.settings.reminderBrowserNotif &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification('Precise Engineering Co.', {
                body:
                  prev.settings.lang === 'ar'
                    ? 'حان موعد مراجعة وتسجيل المنصرفات الإدارية والتشغيلية (كل 6 ساعات).'
                    : 'Time for your 6-hour daily expense logging check.',
                icon: '/pwa-192x192.png',
              });
            } catch {
              // Ignore notification error
            }
          }
          setShowReminderModal(true);
          return {
            ...prev,
            settings: {
              ...prev.settings,
              reminderNextAt: current + SIX_HOURS_MS,
            },
          };
        }
        return prev;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const isAr = state.settings.lang === 'ar';

  const updateSettings = useCallback((patch: Partial<SystemSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const handleToggleLang = () => {
    updateSettings({ lang: state.settings.lang === 'ar' ? 'en' : 'ar' });
  };

  const handleSnoozeReminder = () => {
    updateSettings({ reminderNextAt: Date.now() + SIX_HOURS_MS });
    setShowReminderModal(false);
    showToast(isAr ? 'تم تأجيل تنبيه المنصرفات لمدة 6 ساعات قادمة.' : 'Reminder snoozed for 6 hours.', 'info');
  };

  const handleTriggerReminderNow = () => {
    if (state.settings.reminderSound) playReminderChime();
    setShowReminderModal(true);
  };

  const handlePushToInvoice = (desc: string, unit: string, qty: number, price: number) => {
    setState((prev) => ({
      ...prev,
      currentInvoice: {
        ...prev.currentInvoice,
        items: [...prev.currentInvoice.items, { id: uid('li'), desc, unit, qty, price }],
        updatedAt: Date.now(),
      },
    }));
    showToast(isAr ? `تمت إضافة "${desc}" إلى الفاتورة بنجاح.` : `Added "${desc}" to Invoice.`, 'success');
  };

  const handlePrintActiveVoucher = () => {
    if (!activeVoucher) return;
    triggerSafePrint('printing-voucher');
  };

  const handlePrintBooklet = () => {
    triggerSafePrint('printing-booklet');
  };

  const requestConfirm = (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  }) => {
    setConfirmDialog({ open: true, ...opts });
  };

  const handleZeroResetSystem = () => {
    requestConfirm({
      title: isAr ? 'تفريغ النظام بالكامل (تصفير البيانات)' : 'Zero-Reset Entire System',
      message: isAr
        ? 'سيتم تصفير جميع المشاريع والعملاء والدفعات والمصاريف والمشتريات والعمالة والمقاولين والمخططات وتقارير الموقع والفواتير المحفوظة إلى صفر (مع الإبقاء على هوية الشركة وقاعدة بنود وأسعار البناء). هل تريد المتابعة؟'
        : 'All projects, clients, payments, expenses, purchases, labor, contractors, drawings, site logs, and saved invoices will be wiped to ZERO (company branding & BOQ catalog are preserved). Continue?',
      confirmLabel: isAr ? 'تأكيد التفريغ (زيرو)' : 'Confirm Zero-Reset',
      danger: true,
      onConfirm: () => {
        setState((prev) => createZeroResetState(prev));
        setShowSettings(false);
        setActiveTab('dashboard');
        showToast(
          isAr
            ? 'تم تفريغ النظام بالكامل وتصفير جميع العدادات والمعاملات بنجاح.'
            : 'System zero-reset complete — all counters and records are now at zero.',
          'success'
        );
      },
    });
  };

  const contractorAlerts = evaluateContractorAlerts(state.contractors, getEgyptDateISO());

  const badges: Partial<Record<TabId, number>> = {
    projects: state.projects.filter((p) => p.status === 'active').length,
    drawings: state.drawings.filter((d) => d.status !== 'approved').length,
    site: state.siteLogs.filter((l) => l.status === 'open').length,
    purchases: state.purchases.filter((p) => !p.paid).length,
    items: state.items.filter((it) => {
      const hasMarketAlert =
        typeof it.marketPrice === 'number' &&
        it.marketPrice > 0 &&
        analyzeItemPriceVariance(it.price, it.marketPrice, 10).severity === 'critical';
      const effectiveMarket =
        typeof it.marketPrice === 'number' && it.marketPrice > 0 ? it.marketPrice : it.price;
      const matched = matchPurchaseActualPrice(it, state.purchases);
      const effectiveActual =
        typeof it.actualPrice === 'number' && it.actualPrice > 0
          ? it.actualPrice
          : matched !== null
            ? matched
            : it.price;
      const qty = typeof it.estimatedQty === 'number' && it.estimatedQty > 0 ? it.estimatedQty : 1;
      return hasMarketAlert || analyzeBoqCostVariance(effectiveMarket, effectiveActual, qty, 10).exceedsThreshold;
    }).length,
    contractors: state.settings.contractAlertsEnabled !== false ? contractorAlerts.urgentCount : 0,
  };

  const verificationResult = parseVerificationSearch(verifySearch);

  if (verificationResult) {
    return (
      <>
        <DigitalVerificationView
          result={verificationResult}
          state={state}
          onExitVerification={handleExitVerification}
          onOpenLightbox={(src, title, type) => setLightboxItem({ src, title, type })}
          onToast={showToast}
        />
        <LightboxModal item={lightboxItem} onClose={() => setLightboxItem(null)} />
        {toast && (
          <div
            role="status"
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold shadow-xl border flex items-center gap-2 no-print ${
              toast.tone === 'error'
                ? 'bg-rose-700 text-white border-rose-500'
                : toast.tone === 'info'
                  ? 'bg-[#0b2242] text-white border-sky-400/40'
                  : 'bg-emerald-700 text-white border-emerald-500'
            }`}
          >
            {toast.tone === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : toast.tone === 'info' ? (
              <Info className="w-4 h-4 shrink-0 text-sky-300" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.msg}</span>
          </div>
        )}
      </>
    );
  }

  if (isSystemLocked) {
    return (
      <>
        <LockScreen
          users={securityState.users}
          activeUserId={securityState.activeUserId}
          securitySettings={securityState.securitySettings}
          companyLogo={state.settings.companyLogoData || DEFAULT_COMPANY_LOGO}
          brandName={state.settings.brandName}
          brandSubtitle={state.settings.brandSubtitle}
          lang={state.settings.lang}
          themePreset={state.settings.themePreset || 'twilight_horizon'}
          isVaultEncrypted={Boolean(pendingVault)}
          onUnlockVault={handleUnlockVault}
          onUnlock={handleUnlockSystem}
          onAuditLog={handleSecurityAuditLog}
        />
        {toast && (
          <div
            role="status"
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-60 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold shadow-xl border flex items-center gap-2 no-print ${
              toast.tone === 'error'
                ? 'bg-rose-700 text-white border-rose-500'
                : toast.tone === 'info'
                  ? 'bg-[#0b2242] text-white border-sky-400/40'
                  : 'bg-emerald-700 text-white border-emerald-500'
            }`}
          >
            {toast.tone === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : toast.tone === 'info' ? (
              <Info className="w-4 h-4 shrink-0 text-sky-300" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.msg}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div id="app-shell" className="relative min-h-screen flex flex-col">
        {/* Precise Engineering Co. Harmonized System Wallpaper Background */}
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0 no-print system-wallpaper-layer overflow-hidden"
        >
          <div className="absolute inset-0 system-wallpaper-image" />
        </div>

        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onSelectReportSubTab={handleSelectReportSubTab}
          settings={state.settings}
          activeUser={activeUser}
          nowMs={nowMs}
          isOnline={isOnline}
          isStandalone={isStandalone}
          canNativeInstall={canNativeInstall}
          badges={badges}
          onToggleLang={handleToggleLang}
          onOpenSettings={() => setShowSettings(true)}
          onOpenSecurity={() => setActiveTab('security')}
          onLockSystem={handleLockSystemNow}
          onOpenCloudSync={() => setShowCloudSync(true)}
          onOpenInstallModal={() => setShowInstallModal(true)}
          onOpenBooklet={() => setShowBooklet(true)}
          onTriggerReminderNow={handleTriggerReminderNow}
          workspaceConnected={Boolean(workspaceUser)}
          onUpdateSettings={updateSettings}
        />

        <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto px-2.5 sm:px-5 py-3.5 sm:py-5">
          <WorkspaceSubNav
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            settings={state.settings}
            badges={badges}
          />

          <AppErrorBoundary lang={state.settings.lang} onResetHome={() => setActiveTab('dashboard')}>

          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              nowMs={nowMs}
              onNavigate={setActiveTab}
              onTriggerReminder={handleTriggerReminderNow}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              state={state}
              nowMs={nowMs}
              onAddProject={(project: Project) => {
                setState((prev) => ({ ...prev, projects: [project, ...prev.projects] }));
                showToast(isAr ? 'تم إنشاء المشروع وبدء العداد المباشر.' : 'Project created with live timer.', 'success');
              }}
              onUpdateProject={(id, patch) => {
                setState((prev) => ({
                  ...prev,
                  projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
                }));
                if (patch.updatedAt) {
                  showToast(isAr ? 'تم تعديل وتصحيح بيانات المشروع بنجاح.' : 'Project details updated.', 'success');
                }
              }}
              onDeleteProject={(id) => {
                requestConfirm({
                  title: isAr ? 'حذف المشروع' : 'Delete Project',
                  message: isAr ? 'هل أنت متأكد من حذف هذا المشروع من القائمة؟' : 'Are you sure you want to delete this project?',
                  confirmLabel: isAr ? 'حذف' : 'Delete',
                  danger: true,
                  onConfirm: () => {
                    setState((prev) => ({ ...prev, projects: prev.projects.filter((p) => p.id !== id) }));
                    showToast(isAr ? 'تم حذف المشروع.' : 'Project deleted.', 'info');
                  },
                });
              }}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'floorplan' && (
            <FloorPlanStudioView
              state={state}
              onSavePlan={(plan: FloorPlanProject) => {
                setState((prev) => {
                  const existing = prev.floorPlans || [];
                  const exists = existing.some((p) => p.id === plan.id);
                  const nextPlans = exists
                    ? existing.map((p) => (p.id === plan.id ? plan : p))
                    : [plan, ...existing];
                  return { ...prev, floorPlans: nextPlans };
                });
              }}
              onDeletePlan={(id: string) => {
                setState((prev) => ({
                  ...prev,
                  floorPlans: (prev.floorPlans || []).filter((p) => p.id !== id),
                }));
                showToast(isAr ? 'تم حذف المخطط المحفوظ.' : 'Saved floor plan deleted.', 'info');
              }}
              onPushToInvoice={handlePushToInvoice}
              onToast={showToast}
            />
          )}

          {activeTab === 'specs' && (
            <FinishingElectricalSpecsView
              state={state}
              onNavigate={setActiveTab}
              onToast={showToast}
              onUpdateSettings={updateSettings}
            />
          )}

          {activeTab === 'woodwork' && (
            <WoodworkAndFurnitureView
              state={state}
              onAddWoodItem={(item: WoodTimberItem) => {
                setState((prev) => ({
                  ...prev,
                  woodItems: [item, ...(prev.woodItems || DEFAULT_WOOD_TIMBER_ITEMS)],
                }));
                showToast(
                  isAr
                    ? `تمت إضافة "${item.woodTypeAr}" (${item.code}) إلى مكتبة الأخشاب بنجاح.`
                    : `Added "${item.woodTypeEn}" (${item.code}) to Timber catalog.`,
                  'success'
                );
              }}
              onDeleteWoodItem={(id: string) => {
                setState((prev) => ({
                  ...prev,
                  woodItems: (prev.woodItems || DEFAULT_WOOD_TIMBER_ITEMS).filter((w) => w.id !== id),
                }));
                showToast(isAr ? 'تم حذف صنف الخشب المضاف.' : 'Timber record deleted.', 'info');
              }}
              onAddToInvoice={handlePushToInvoice}
              onToast={showToast}
            />
          )}

          {activeTab === 'drawings' && (
            <DrawingsView
              state={state}
              onAddDrawing={(drawing: Drawing) => {
                setState((prev) => ({ ...prev, drawings: [drawing, ...prev.drawings] }));
                showToast(isAr ? 'تم رفع وحفظ المخطط الهندسي.' : 'Engineering drawing saved.', 'success');
              }}
              onUpdateDrawingStatus={(id: string, status: DrawingStatus) => {
                setState((prev) => ({
                  ...prev,
                  drawings: prev.drawings.map((d) => (d.id === id ? { ...d, status } : d)),
                }));
              }}
              onDeleteDrawing={(id) => {
                setState((prev) => ({ ...prev, drawings: prev.drawings.filter((d) => d.id !== id) }));
                showToast(isAr ? 'تم حذف المخطط.' : 'Drawing deleted.', 'info');
              }}
              onOpenLightbox={(src, title, type) => setLightboxItem({ src, title, type })}
              onToast={showToast}
            />
          )}

          {activeTab === 'site' && (
            <SiteLogsView
              state={state}
              onAddSiteLog={(log: SiteLog) => {
                setState((prev) => ({ ...prev, siteLogs: [log, ...prev.siteLogs] }));
                showToast(isAr ? 'تم حفظ تقرير الموقع / WIR.' : 'Site report saved.', 'success');
              }}
              onUpdateSiteLogStatus={(id, status) => {
                setState((prev) => ({
                  ...prev,
                  siteLogs: prev.siteLogs.map((l) => (l.id === id ? { ...l, status } : l)),
                }));
              }}
              onDeleteSiteLog={(id) => {
                setState((prev) => ({ ...prev, siteLogs: prev.siteLogs.filter((l) => l.id !== id) }));
                showToast(isAr ? 'تم حذف السجل.' : 'Record deleted.', 'info');
              }}
              onOpenLightbox={(src, title, type) => setLightboxItem({ src, title, type })}
              onToast={showToast}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesView
              state={state}
              nowMs={nowMs}
              onAddExpense={(expense: Expense) => {
                setState((prev) => ({ ...prev, expenses: [expense, ...prev.expenses] }));
                showToast(isAr ? 'تم تسجيل المصروف بنجاح.' : 'Expense recorded.', 'success');
              }}
              onUpdateExpense={(id, patch) => {
                setState((prev) => ({
                  ...prev,
                  expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)),
                }));
                showToast(isAr ? 'تم تعديل وتصحيح المصروف بنجاح.' : 'Expense corrected and saved.', 'success');
              }}
              onAttachReceipt={(id: string, payload: UploadedFilePayload) => {
                setState((prev) => ({
                  ...prev,
                  expenses: prev.expenses.map((e) =>
                    e.id === id
                      ? {
                          ...e,
                          receiptData: payload.dataUrl,
                          receiptName: payload.name,
                          receiptType: payload.type,
                        }
                      : e
                  ),
                }));
                showToast(isAr ? 'تم إرفاق إيصال المصروف بنجاح.' : 'Expense receipt attached.', 'success');
              }}
              onDeleteExpense={(id) => {
                setState((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
                showToast(isAr ? 'تم حذف المصروف.' : 'Expense deleted.', 'info');
              }}
              onNavigate={setActiveTab}
              onUpdateSettings={updateSettings}
              onTriggerReminderNow={handleTriggerReminderNow}
              onSnoozeReminder={handleSnoozeReminder}
              onOpenVoucher={(voucher) => setActiveVoucher(voucher)}
              onOpenLightbox={(src, title, type) => setLightboxItem({ src, title, type })}
              onToast={showToast}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentsView
              state={state}
              onAddPayment={(payment: Payment) => {
                setState((prev) => ({ ...prev, payments: [payment, ...prev.payments] }));
                setActiveVoucher(paymentToVoucher(payment));
                showToast(
                  isAr ? `تم تسجيل الدفعة وإصدار السند ${payment.voucherNo}.` : `Payment saved (${payment.voucherNo}).`,
                  'success'
                );
              }}
              onUpdatePayment={(id, patch) => {
                setState((prev) => ({
                  ...prev,
                  payments: prev.payments.map((p) => (p.id === id ? { ...p, ...patch } : p)),
                }));
                showToast(isAr ? 'تم تعديل وتصحيح الدفعة بنجاح.' : 'Payment corrected and saved.', 'success');
              }}
              onDeletePayment={(id) => {
                setState((prev) => ({ ...prev, payments: prev.payments.filter((p) => p.id !== id) }));
                showToast(isAr ? 'تم حذف الدفعة.' : 'Payment deleted.', 'info');
              }}
              onNavigate={setActiveTab}
              onOpenVoucher={(voucher) => setActiveVoucher(voucher)}
              onOpenDigitalView={handleOpenDigitalView}
              onOpenLightbox={(src, title, type) => setLightboxItem({ src, title, type })}
              onToast={showToast}
            />
          )}

          {activeTab === 'purchases' && (
            <PurchasesView
              state={state}
              onAddPurchase={(purchase: Purchase) => {
                setState((prev) => ({ ...prev, purchases: [purchase, ...prev.purchases] }));
                showToast(isAr ? 'تم تسجيل عملية الشراء.' : 'Purchase recorded.', 'success');
              }}
              onUpdatePurchase={(id, patch) => {
                setState((prev) => ({
                  ...prev,
                  purchases: prev.purchases.map((p) => (p.id === id ? { ...p, ...patch } : p)),
                }));
                showToast(isAr ? 'تم تعديل وتصحيح عملية الشراء بنجاح.' : 'Purchase corrected and saved.', 'success');
              }}
              onAttachReceipt={(id: string, payload: UploadedFilePayload) => {
                setState((prev) => ({
                  ...prev,
                  purchases: prev.purchases.map((p) =>
                    p.id === id
                      ? {
                          ...p,
                          receiptData: payload.dataUrl,
                          receiptName: payload.name,
                          receiptType: payload.type,
                        }
                      : p
                  ),
                }));
                showToast(isAr ? 'تم إرفاق فاتورة/إيصال الشراء بنجاح.' : 'Purchase receipt attached.', 'success');
              }}
              onTogglePaid={(id) => {
                setState((prev) => ({
                  ...prev,
                  purchases: prev.purchases.map((p) => (p.id === id ? { ...p, paid: !p.paid } : p)),
                }));
              }}
              onDeletePurchase={(id) => {
                setState((prev) => ({ ...prev, purchases: prev.purchases.filter((p) => p.id !== id) }));
                showToast(isAr ? 'تم حذف الشراء.' : 'Purchase deleted.', 'info');
              }}
              onNavigate={setActiveTab}
              onPushToInvoice={handlePushToInvoice}
              onOpenVoucher={(voucher) => setActiveVoucher(voucher)}
              onOpenLightbox={(src, title, type) => setLightboxItem({ src, title, type })}
              onToast={showToast}
            />
          )}

          {activeTab === 'labor' && (
            <LaborView
              state={state}
              onAddWorker={(worker: Worker) => {
                setState((prev) => ({ ...prev, workers: [...prev.workers, worker] }));
                showToast(isAr ? 'تمت إضافة العامل.' : 'Worker added.', 'success');
              }}
              onUpdateWorker={(id, patch) => {
                setState((prev) => ({
                  ...prev,
                  workers: prev.workers.map((w) => (w.id === id ? { ...w, ...patch } : w)),
                }));
                showToast(isAr ? 'تم تعديل وتصحيح بيانات العامل بنجاح.' : 'Worker details updated.', 'success');
              }}
              onDeleteWorker={(id) => {
                setState((prev) => ({ ...prev, workers: prev.workers.filter((w) => w.id !== id) }));
              }}
              onAddShift={(shift: Shift) => {
                setState((prev) => ({ ...prev, shifts: [...prev.shifts, shift] }));
                showToast(isAr ? 'تمت إضافة الوردية.' : 'Shift added.', 'success');
              }}
              onUpsertAttendance={(record: AttendanceRecord) => {
                setState((prev) => {
                  const idx = prev.attendance.findIndex(
                    (a) => a.date === record.date && a.workerId === record.workerId && a.projectId === record.projectId
                  );
                  if (idx >= 0) {
                    const next = [...prev.attendance];
                    next[idx] = record;
                    return { ...prev, attendance: next };
                  }
                  return { ...prev, attendance: [...prev.attendance, record] };
                });
              }}
              onMarkAllPresent={(date, projectId) => {
                setState((prev) => {
                  const next = [...prev.attendance];
                  for (const w of prev.workers) {
                    const idx = next.findIndex(
                      (a) => a.date === date && a.workerId === w.id && a.projectId === projectId
                    );
                    if (idx >= 0) {
                      next[idx] = { ...next[idx], present: true };
                    } else {
                      next.push({
                        id: uid('att'),
                        date,
                        projectId,
                        workerId: w.id,
                        shiftId: w.defaultShiftId || prev.shifts[0]?.id || 'sh_day',
                        present: true,
                        hours: 8,
                        overtimeHours: 0,
                      });
                    }
                  }
                  return { ...prev, attendance: next };
                });
                showToast(isAr ? 'تم تحضير جميع العمال بنجاح.' : 'All workers marked present.', 'success');
              }}
              onNavigate={setActiveTab}
              onPushToInvoice={handlePushToInvoice}
              onToast={showToast}
            />
          )}

          {activeTab === 'invoice' && (
            <InvoiceView
              state={state}
              onChangeInvoice={(doc: InvoiceDoc) => setState((prev) => ({ ...prev, currentInvoice: doc }))}
              onSaveInvoice={(doc: InvoiceDoc) => {
                setState((prev) => {
                  const exists = prev.savedInvoices.some((i) => i.id === doc.id);
                  const savedInvoices = exists
                    ? prev.savedInvoices.map((i) => (i.id === doc.id ? doc : i))
                    : [doc, ...prev.savedInvoices];
                  return { ...prev, savedInvoices };
                });
                showToast(isAr ? `تم حفظ المستند ${doc.number} في الأرشيف.` : `Invoice ${doc.number} saved.`, 'success');
              }}
              onLoadInvoice={(doc: InvoiceDoc) => {
                setState((prev) => ({ ...prev, currentInvoice: doc }));
                showToast(isAr ? `تم فتح المستند ${doc.number}.` : `Loaded ${doc.number}.`, 'info');
              }}
              onDeleteSavedInvoice={(id) => {
                setState((prev) => ({
                  ...prev,
                  savedInvoices: prev.savedInvoices.filter((i) => i.id !== id),
                }));
              }}
              onUpdateSettings={updateSettings}
              onOpenDigitalView={handleOpenDigitalView}
              onToast={showToast}
            />
          )}

          {activeTab === 'items' && (
            <ItemsDbView
              state={state}
              onAddItem={(item: ConstructionItem) => {
                setState((prev) => ({ ...prev, items: [item, ...prev.items] }));
                showToast(isAr ? 'تمت إضافة البند لقاعدة البيانات.' : 'BOQ item added.', 'success');
              }}
              onUpdateItem={(id, patch) => {
                setState((prev) => ({
                  ...prev,
                  items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
                }));
              }}
              onSaveMarketComparisons={(comparisons, checkedAt) => {
                const map = new Map(comparisons.map((c) => [c.id, c]));
                setState((prev) => ({
                  ...prev,
                  items: prev.items.map((it) => {
                    const hit = map.get(it.id);
                    if (!hit) return it;
                    return {
                      ...it,
                      marketPrice: hit.marketPrice,
                      marketSource: hit.priceSource || (isAr ? 'تحديث السوق' : 'Market Update'),
                      marketBrand: hit.brand || it.brand,
                      marketCheckedAt: checkedAt,
                    };
                  }),
                }));
              }}
              onApplyCompetitivePrices={(ids, updatedAt) => {
                const targetSet = new Set(ids);
                setState((prev) => ({
                  ...prev,
                  items: prev.items.map((it) => {
                    if (!targetSet.has(it.id) || typeof it.marketPrice !== 'number' || it.marketPrice <= 0) {
                      return it;
                    }
                    return {
                      ...it,
                      price: it.marketPrice,
                      updatedAt,
                      priceSource: it.marketSource || it.priceSource,
                      brand: it.marketBrand || it.brand,
                    };
                  }),
                }));
                showToast(
                  isAr
                    ? `تم تحديث السعر التنافسي لـ ${ids.length} صنف بنجاح.`
                    : `Updated competitive price for ${ids.length} item(s).`,
                  'success'
                );
              }}
              onDeleteItem={(id) => {
                setState((prev) => ({ ...prev, items: prev.items.filter((i) => i.id !== id) }));
              }}
              onAddToInvoice={handlePushToInvoice}
              onToast={showToast}
            />
          )}

          {activeTab === 'contractors' && (
            <ContractorsView
              state={state}
              onAddContractor={(contractor: Contractor) => {
                setState((prev) => ({ ...prev, contractors: [...prev.contractors, contractor] }));
                showToast(isAr ? 'تمت إضافة جهة الاتصال.' : 'Contact added.', 'success');
              }}
              onUpdateContractor={(id, patch) => {
                setState((prev) => ({
                  ...prev,
                  contractors: prev.contractors.map((c) => (c.id === id ? { ...c, ...patch } : c)),
                }));
              }}
              onDeleteContractor={(id) => {
                setState((prev) => ({ ...prev, contractors: prev.contractors.filter((c) => c.id !== id) }));
                showToast(isAr ? 'تم حذف جهة الاتصال.' : 'Contact removed.', 'info');
              }}
              onBillToInvoice={(c) => {
                setState((prev) => ({
                  ...prev,
                  currentInvoice: {
                    ...prev.currentInvoice,
                    clientName: c.name,
                    clientPhone: c.phone,
                    clientAddress: c.address || prev.currentInvoice.clientAddress,
                  },
                }));
                setActiveTab('invoice');
                showToast(isAr ? `تم تعيين "${c.name}" في الفاتورة.` : `Set "${c.name}" on Invoice.`, 'success');
              }}
              onUpdateSettings={updateSettings}
              onToast={showToast}
            />
          )}

          {activeTab === 'search' && (
            <MarketSearchView
              lang={state.settings.lang}
              onImportToInvoice={handlePushToInvoice}
              onImportToDb={(item) => {
                setState((prev) => ({ ...prev, items: [item, ...prev.items] }));
                showToast(isAr ? 'تم حفظ السعر الجديد بقاعدة البنود والتشطيبات.' : 'Saved to BOQ Database.', 'success');
              }}
              onToast={showToast}
            />
          )}

          {activeTab === 'geology' && (
            <GeologyClimateAiView
              state={state}
              onToast={showToast}
              onBack={() => setActiveTab('dashboard')}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              state={state}
              initialSubTab={reportSubTab}
              onNavigate={setActiveTab}
              onToast={showToast}
            />
          )}

          {activeTab === 'security' && (
            <SecurityLockView
              security={securityState}
              lang={state.settings.lang}
              storageKey={STORAGE_KEY}
              idleRemainingSeconds={idleRemainingSeconds}
              onUpdateSecurity={handleUpdateSecurity}
              onLockSystemNow={handleLockSystemNow}
              onApplySystemPassword={handleApplySystemPassword}
              onToggleStorageEncryption={handleToggleStorageEncryption}
              onToast={showToast}
            />
          )}
          </AppErrorBoundary>
        </main>

        <div className="relative z-10">
          <Footer settings={state.settings} />
        </div>
        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onSelectReportSubTab={handleSelectReportSubTab}
          settings={state.settings}
        />
      </div>

      {/* Official Voucher Print Root */}
      <PrintVoucherContainer
        voucher={activeVoucher}
        projectName={
          activeVoucher
            ? state.projects.find((p) => p.id === activeVoucher.projectId)?.name || ''
            : ''
        }
        settings={state.settings}
      />

      {/* Interactive Official Voucher Preview Modal */}
      <VoucherModal
        voucher={activeVoucher}
        projectName={
          activeVoucher
            ? state.projects.find((p) => p.id === activeVoucher.projectId)?.name || ''
            : ''
        }
        settings={state.settings}
        disableEscapeClose={Boolean(lightboxItem)}
        onUpdateSettings={updateSettings}
        onPrint={handlePrintActiveVoucher}
        onOpenDigitalView={handleOpenDigitalView}
        onPreviewReceipt={(src, title, type) => setLightboxItem({ src, title, type })}
        onToast={showToast}
        onClose={() => setActiveVoucher(null)}
      />

      {/* Modals */}
      <ConfirmModal
        open={Boolean(confirmDialog?.open)}
        title={confirmDialog?.title || ''}
        message={confirmDialog?.message || ''}
        confirmLabel={confirmDialog?.confirmLabel || (isAr ? 'تأكيد' : 'Confirm')}
        cancelLabel={isAr ? 'إلغاء' : 'Cancel'}
        danger={confirmDialog?.danger}
        onConfirm={() => {
          confirmDialog?.onConfirm();
          setConfirmDialog(null);
        }}
        onCancel={() => setConfirmDialog(null)}
      />

      <ReminderModal
        open={showReminderModal}
        lang={state.settings.lang}
        onGoToExpenses={() => {
          setShowReminderModal(false);
          setActiveTab('expenses');
        }}
        onSnooze={handleSnoozeReminder}
        onClose={() => setShowReminderModal(false)}
      />

      <LightboxModal item={lightboxItem} onClose={() => setLightboxItem(null)} />

      <InstallAppModal
        open={showInstallModal}
        lang={state.settings.lang}
        canNativeInstall={canNativeInstall}
        isStandalone={isStandalone}
        isIOS={isIOS}
        swReady={swReady}
        onTriggerNativeInstall={triggerNativeInstall}
        onClose={() => setShowInstallModal(false)}
      />

      <CloudSyncModal
        open={showCloudSync}
        state={state}
        workspaceUser={workspaceUser}
        onUpdateSettings={updateSettings}
        onRestoreState={(restored) => setState(restored)}
        onImportBoqItems={(imported) => {
          setState((prev) => ({ ...prev, items: [...imported, ...prev.items] }));
          showToast(
            isAr
              ? `تم استيراد ${imported.length} بند من Google Sheets بنجاح.`
              : `Imported ${imported.length} BOQ items from Google Sheets.`,
            'success'
          );
        }}
        onRequestConfirm={requestConfirm}
        onToast={showToast}
        onClose={() => setShowCloudSync(false)}
      />

      <SettingsModal
        open={showSettings}
        settings={state.settings}
        onSaveSettings={(nextSettings) => {
          setState((prev) => ({ ...prev, settings: nextSettings }));
          if (!isTabVisible(activeTab, nextSettings)) {
            const fallback =
              resolveFirstVisibleTabInNav(resolveParentNavTab(activeTab), nextSettings) || 'dashboard';
            setActiveTab(fallback);
          }
          showToast(isAr ? 'تم حفظ إعدادات النظام وتخصيص الأقسام.' : 'Settings saved.', 'success');
        }}
        onResetDefaults={() => {
          const fresh = createInitialState().settings;
          setState((prev) => ({ ...prev, settings: fresh }));
          showToast(isAr ? 'تمت استعادة الإعدادات الافتراضية.' : 'Defaults restored.', 'info');
          setShowSettings(false);
        }}
        onZeroResetSystem={handleZeroResetSystem}
        onClose={() => setShowSettings(false)}
        onToast={showToast}
      />

      {/* Official System Operations Booklet Print Container & Interactive Modal */}
      <PrintBookletContainer settings={state.settings} />
      <SystemBookletModal
        open={showBooklet}
        settings={state.settings}
        onPrint={handlePrintBooklet}
        onToast={showToast}
        onClose={() => setShowBooklet(false)}
      />

      {/* Lock Screen Overlay */}
      {isSystemLocked && (
        <LockScreen
          users={securityState.users}
          activeUserId={securityState.activeUserId}
          securitySettings={securityState.securitySettings}
          companyLogo={state.settings.companyLogoData || DEFAULT_COMPANY_LOGO}
          brandName={state.settings.brandName}
          brandSubtitle={state.settings.brandSubtitle}
          lang={state.settings.lang}
          isVaultEncrypted={Boolean(pendingVault)}
          onUnlockVault={handleUnlockVault}
          onUnlock={handleUnlockSystem}
          onAuditLog={handleSecurityAuditLog}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold shadow-xl border flex items-center gap-2 no-print ${
            toast.tone === 'error'
              ? 'bg-rose-700 text-white border-rose-500'
              : toast.tone === 'info'
                ? 'bg-[#0b2242] text-white border-sky-400/40'
                : 'bg-emerald-700 text-white border-emerald-500'
          }`}
        >
          {toast.tone === 'error' ? (
            <XCircle className="w-4 h-4 shrink-0" />
          ) : toast.tone === 'info' ? (
            <Info className="w-4 h-4 shrink-0 text-sky-300" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </>
  );
}
