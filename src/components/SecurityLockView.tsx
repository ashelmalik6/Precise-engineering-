import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  History,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Lang,
  SecurityAuditAction,
  SecurityAuditLog,
  SecuritySettings,
  SecurityState,
  SystemUser,
  UserPermissions,
  UserRole,
} from '../types';
import { uid } from '../utils/fileHelpers';
import { inspectLocalStorageStatus, type StorageInspectionResult } from '../utils/storageCrypto';
import { extractUserFirstName } from '../utils/userGreeting';

interface SecurityLockViewProps {
  security: SecurityState;
  lang: Lang;
  storageKey: string;
  idleRemainingSeconds: number | null;
  onUpdateSecurity: (nextSecurity: SecurityState) => void;
  onLockSystemNow: () => void;
  onApplySystemPassword: (newPassword: string, newPin?: string) => Promise<void>;
  onToggleStorageEncryption: (enable: boolean, secretPassword: string) => Promise<boolean>;
  onToast?: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type SecuritySubSection = 'protection' | 'users' | 'audit';

export const SecurityLockView: React.FC<SecurityLockViewProps> = ({
  security,
  lang,
  storageKey,
  idleRemainingSeconds,
  onUpdateSecurity,
  onLockSystemNow,
  onApplySystemPassword,
  onToggleStorageEncryption,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [subSection, setSubSection] = useState<SecuritySubSection>('protection');

  // Password Setup Form State
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Auto-Lock Custom Input
  const [customMinutes, setCustomMinutes] = useState(
    String(security.securitySettings.autoLockMinutes ?? 15)
  );

  // LocalStorage Encryption State
  const [encryptionPasswordInput, setEncryptionPasswordInput] = useState('');
  const [showEncryptionPrompt, setShowEncryptionPrompt] = useState<'enable' | 'disable' | null>(null);
  const [encryptionBusy, setEncryptionBusy] = useState(false);
  const [storageInspect, setStorageInspect] = useState<StorageInspectionResult>(() =>
    inspectLocalStorageStatus(storageKey)
  );

  // Users Management State
  const [showAddUserForm, setShowAddUserForm] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('site_engineer');
  const [newUserPin, setNewUserPin] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newPermissions, setNewPermissions] = useState<UserPermissions>({
    canManageSecurity: false,
    canManageFinances: false,
    canDeleteRecords: false,
    canEditSettings: false,
    canExportData: true,
  });

  // Audit Filters
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('all');

  useEffect(() => {
    setCustomMinutes(String(security.securitySettings.autoLockMinutes ?? 15));
  }, [security.securitySettings.autoLockMinutes]);

  const refreshInspection = () => {
    setTimeout(() => {
      setStorageInspect(inspectLocalStorageStatus(storageKey));
    }, 120);
  };

  useEffect(() => {
    refreshInspection();
  }, [security.securitySettings.encryptLocalStorage, security.securitySettings.lastEncryptedAt]);

  const activeUser = useMemo(() => {
    return (
      security.users.find((u) => u.id === security.activeUserId) ||
      security.users[0]
    );
  }, [security]);

  const makeAudit = (
    action: SecurityAuditAction,
    detailsAr: string,
    detailsEn: string,
    status: 'success' | 'warning' | 'danger' = 'success'
  ): SecurityAuditLog => ({
    id: uid('sec_log'),
    timestamp: Date.now(),
    action,
    userId: activeUser?.id,
    username: activeUser?.username || 'admin',
    detailsAr,
    detailsEn,
    status,
  });

  // Password strength calculation
  const passwordStrength = useMemo(() => {
    const pw = newPasswordInput;
    if (!pw) return { score: 0, label: isAr ? 'أدخل كلمة المرور' : 'Enter password', barColor: 'bg-slate-200' };
    let score = 0;
    if (pw.length >= 6) score += 25;
    if (pw.length >= 10) score += 25;
    if (/[0-9]/.test(pw)) score += 20;
    if (/[a-zA-Z]/.test(pw)) score += 15;
    if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) score += 15;

    if (score < 45) return { score, label: isAr ? 'ضعيفة — أضف أرقاماً ورموزاً' : 'Weak', barColor: 'bg-rose-500' };
    if (score < 75) return { score, label: isAr ? 'متوسطة' : 'Moderate', barColor: 'bg-amber-500' };
    return { score, label: isAr ? 'قوية جداً' : 'Strong', barColor: 'bg-emerald-500' };
  }, [newPasswordInput, isAr]);

  const handleSaveSystemPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (security.securitySettings.hasCustomSystemPassword) {
      const currentValid =
        currentPasswordInput === security.securitySettings.masterPassword ||
        currentPasswordInput === activeUser?.password;
      if (!currentValid) {
        onToast?.(
          isAr ? 'كلمة المرور الحالية غير صحيحة.' : 'Current system password is incorrect.',
          'error'
        );
        return;
      }
    }

    if (newPasswordInput.trim().length < 4) {
      onToast?.(
        isAr ? 'يجب أن تتكون كلمة المرور الجديدة من 4 أحرف على الأقل.' : 'Password must be at least 4 characters.',
        'error'
      );
      return;
    }

    if (newPasswordInput !== confirmPasswordInput) {
      onToast?.(
        isAr ? 'كلمة المرور وتأكيدها غير متطابقتين.' : 'Passwords do not match.',
        'error'
      );
      return;
    }

    if (newPinInput && (newPinInput.length < 4 || newPinInput.length > 6)) {
      onToast?.(
        isAr ? 'رمز PIN السريع يجب أن يكون بين 4 إلى 6 أرقام.' : 'Quick PIN must be 4–6 digits.',
        'error'
      );
      return;
    }

    setSavingPassword(true);
    try {
      await onApplySystemPassword(newPasswordInput.trim(), newPinInput.trim() || undefined);
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setNewPinInput('');
      refreshInspection();
    } finally {
      setSavingPassword(false);
    }
  };

  const handleUpdateAutoLock = (patch: Partial<SecuritySettings>, msgAr?: string) => {
    const nextSettings: SecuritySettings = {
      ...security.securitySettings,
      ...patch,
    };
    const audit = makeAudit(
      'security_settings_updated',
      msgAr || 'تم تحديث إعدادات القفل التلقائي بعد فترة عدم النشاط',
      'Updated inactivity auto-lock policy'
    );
    onUpdateSecurity({
      ...security,
      securitySettings: nextSettings,
      auditLogs: [audit, ...security.auditLogs],
    });
    onToast?.(msgAr || (isAr ? 'تم حفظ إعدادات القفل التلقائي.' : 'Auto-lock updated.'), 'success');
  };

  const handleApplyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(customMinutes, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 240) {
      onToast?.(
        isAr ? 'يرجى إدخال مدة بين 0 و 240 دقيقة.' : 'Enter minutes between 0 and 240.',
        'error'
      );
      return;
    }
    handleUpdateAutoLock(
      { autoLockMinutes: parsed, isLockEnabled: parsed > 0 ? true : security.securitySettings.isLockEnabled },
      parsed === 0
        ? 'تم إيقاف القفل التلقائي عند عدم النشاط'
        : `تم ضبط القفل التلقائي للشاشة بعد ${parsed} دقيقة من عدم النشاط`
    );
  };

  const handleConfirmStorageEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEncryptionPrompt) return;

    const enable = showEncryptionPrompt === 'enable';
    const secret = encryptionPasswordInput.trim();
    if (!secret) {
      onToast?.(
        isAr ? 'يرجى إدخال كلمة مرور النظام لتنفيذ العملية.' : 'Enter system password to continue.',
        'error'
      );
      return;
    }

    setEncryptionBusy(true);
    try {
      const ok = await onToggleStorageEncryption(enable, secret);
      if (ok) {
        setShowEncryptionPrompt(null);
        setEncryptionPasswordInput('');
        refreshInspection();
      }
    } finally {
      setEncryptionBusy(false);
    }
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDisplayName.trim() || !newUsername.trim() || newUserPin.trim().length < 4) {
      onToast?.(
        isAr ? 'يرجى إدخال الاسم واسم المستخدم ورمز PIN (4 أرقام على الأقل).' : 'Complete all required user fields.',
        'error'
      );
      return;
    }
    if (security.users.some((u) => u.username.toLowerCase() === newUsername.trim().toLowerCase())) {
      onToast?.(isAr ? 'اسم المستخدم مسجل بالفعل.' : 'Username already exists.', 'error');
      return;
    }

    const palette = ['#BA1A24', '#00A3E0', '#52C41A', '#9333EA', '#F59E0B'];
    const created: SystemUser = {
      id: uid('usr'),
      username: newUsername.trim().toLowerCase(),
      displayName: newDisplayName.trim(),
      role: newRole,
      avatarColor: palette[security.users.length % palette.length],
      pinCode: newUserPin.trim(),
      password: newUserPassword.trim() || `Pass#${newUserPin.trim()}`,
      phone: newUserPhone.trim(),
      isActive: true,
      createdAt: Date.now(),
      permissions:
        newRole === 'admin'
          ? {
              canManageSecurity: true,
              canManageFinances: true,
              canDeleteRecords: true,
              canEditSettings: true,
              canExportData: true,
            }
          : newPermissions,
    };

    const audit = makeAudit(
      'user_created',
      `إضافة حساب مستخدم جديد: ${created.displayName} (@${created.username})`,
      `Created user: ${created.displayName}`
    );

    onUpdateSecurity({
      ...security,
      users: [...security.users, created],
      auditLogs: [audit, ...security.auditLogs],
    });
    onToast?.(isAr ? 'تمت إضافة المستخدم بنجاح.' : 'User added.', 'success');
    setShowAddUserForm(false);
    setNewDisplayName('');
    setNewUsername('');
    setNewUserPin('');
    setNewUserPassword('');
    setNewUserPhone('');
  };

  const handleSwitchUser = (user: SystemUser) => {
    if (!user.isActive) return;
    const audit = makeAudit(
      'user_switched',
      `تبديل الجلسة النشطة إلى: ${user.displayName}`,
      `Switched active user to ${user.displayName}`
    );
    onUpdateSecurity({
      ...security,
      activeUserId: user.id,
      auditLogs: [audit, ...security.auditLogs],
    });
    const firstName = extractUserFirstName(user) || user.displayName;
    onToast?.(
      isAr ? `مرحباً ${firstName} — تم فتح حسابك بنجاح` : `Welcome ${firstName} — Account active`,
      'success'
    );
  };

  const handleToggleUserStatus = (user: SystemUser) => {
    if (user.id === activeUser?.id) return;
    const audit = makeAudit(
      'user_updated',
      `${user.isActive ? 'تعطيل' : 'تفعيل'} حساب المستخدم: ${user.displayName}`,
      `Toggled status for ${user.displayName}`
    );
    onUpdateSecurity({
      ...security,
      users: security.users.map((u) => (u.id === user.id ? { ...u, isActive: !u.isActive } : u)),
      auditLogs: [audit, ...security.auditLogs],
    });
  };

  const handleDeleteUser = (user: SystemUser) => {
    if (user.id === activeUser?.id || user.role === 'admin') return;
    const audit = makeAudit(
      'user_deleted',
      `حذف حساب المستخدم: ${user.displayName}`,
      `Deleted user ${user.displayName}`,
      'warning'
    );
    onUpdateSecurity({
      ...security,
      users: security.users.filter((u) => u.id !== user.id),
      auditLogs: [audit, ...security.auditLogs],
    });
    onToast?.(isAr ? 'تم حذف المستخدم.' : 'User deleted.', 'info');
  };

  const handleExportAudit = () => {
    const blob = new Blob([JSON.stringify(security.auditLogs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `security_audit_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filteredLogs = useMemo(() => {
    return security.auditLogs.filter((log) => {
      const byAction = auditActionFilter === 'all' || log.action === auditActionFilter;
      const q = auditSearch.trim().toLowerCase();
      const byText =
        !q ||
        log.detailsAr.toLowerCase().includes(q) ||
        log.detailsEn.toLowerCase().includes(q) ||
        log.username.toLowerCase().includes(q);
      return byAction && byText;
    });
  }, [security.auditLogs, auditActionFilter, auditSearch]);

  const formatTimer = (secs: number | null) => {
    if (secs === null || secs < 0) return isAr ? 'معطل' : 'Off';
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const isEncrypted = Boolean(security.securitySettings.encryptLocalStorage);

  return (
    <section
      data-testid="security-lock-view"
      className="space-y-6 pb-8"
      aria-label={isAr ? 'لوحة تأمين النظام وقفل الشاشة وتشفير التخزين المحلي' : 'Security & Lock View'}
    >
      {/* Top Hero / Overview Header */}
      <div className="rounded-2xl blueprint-bg text-white p-5 sm:p-6 shadow-lg border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                {isAr ? 'مركز الأمان وقفل النظام وتشفير البيانات' : 'System Security, Auto-Lock & Storage Encryption'}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#c4cdd5]">
                <span>{activeUser?.displayName || 'admin'}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {security.securitySettings.hasCustomSystemPassword
                    ? isAr
                      ? 'كلمة مرور مخصصة مفعّلة'
                      : 'Custom Password Active'
                    : isAr
                      ? 'كلمة المرور الافتراضية (يُنصح بتغييرها)'
                      : 'Default Password (Change Recommended)'}
                </span>
                <span aria-hidden="true">·</span>
                <span className={isEncrypted ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                  {isEncrypted
                    ? isAr
                      ? 'التخزين المحلي مشفر AES-256-GCM'
                      : 'localStorage AES-256-GCM Encrypted'
                    : isAr
                      ? 'التخزين المحلي غير مشفر'
                      : 'localStorage Unencrypted'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {security.securitySettings.isLockEnabled &&
              security.securitySettings.autoLockMinutes > 0 && (
                <div
                  data-testid="idle-countdown-indicator"
                  className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-xs flex items-center gap-2"
                >
                  <Clock className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="text-slate-200">
                    {isAr ? 'القفل التلقائي خلال:' : 'Auto-lock in:'}
                  </span>
                  <span dir="ltr" className="font-mono font-black text-white tabular-nums">
                    {formatTimer(idleRemainingSeconds)}
                  </span>
                </div>
              )}

            <button
              type="button"
              onClick={onLockSystemNow}
              data-testid="security-view-lock-now-btn"
              className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] text-white px-4 py-2 text-xs sm:text-sm font-black shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{isAr ? 'قفل الشاشة الآن' : 'Lock Screen Now'}</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Bar */}
        <div className="mt-5 pt-3 border-t border-white/10 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubSection('protection')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subSection === 'protection'
                ? 'bg-white text-[#16181C] shadow-sm'
                : 'bg-white/8 text-slate-200 hover:bg-white/15'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{isAr ? 'كلمة المرور والقفل والتشفير' : 'Password, Lock & Encryption'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSubSection('users')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subSection === 'users'
                ? 'bg-white text-[#16181C] shadow-sm'
                : 'bg-white/8 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              {isAr ? `المستخدمون والصلاحيات (${security.users.length})` : `Users (${security.users.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubSection('audit')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subSection === 'audit'
                ? 'bg-white text-[#16181C] shadow-sm'
                : 'bg-white/8 text-slate-200 hover:bg-white/15'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>
              {isAr ? `سجل الرقابة والأمان (${security.auditLogs.length})` : `Audit Log (${security.auditLogs.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* SECTION 1: PASSWORD, INACTIVITY LOCK & LOCALSTORAGE ENCRYPTION */}
      {subSection === 'protection' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card 1: System Password & PIN Setup */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-[#BA1A24] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    {isAr ? 'ضبط كلمة مرور النظام ورمز الدخول السريع' : 'System Password & Quick PIN'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isAr
                      ? 'تُستخدم لفتح شاشة القفل وفك تشفير البيانات المحفوظة.'
                      : 'Used to unlock the screen and decrypt local vault data.'}
                  </p>
                </div>
              </div>
            </div>

            {!security.securitySettings.hasCustomSystemPassword && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">
                    {isAr ? 'تنبيه الأمان المبدئي: ' : 'Initial Security Notice: '}
                  </span>
                  {isAr
                    ? 'النظام يعمل حالياً بكلمة المرور الافتراضية (Admin#2026) ورمز PIN (2026). يُرجى تعيين كلمة مرور خاصة بك.'
                    : 'Currently using default password (Admin#2026) and PIN (2026). Set your own password below.'}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveSystemPassword} className="space-y-3.5">
              {security.securitySettings.hasCustomSystemPassword && (
                <div>
                  <label className="form-label">
                    {isAr ? 'كلمة المرور الحالية للنظام *' : 'Current System Password *'}
                  </label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                    placeholder={isAr ? 'أدخل كلمة المرور الحالية...' : 'Enter current password...'}
                    required
                    data-testid="current-system-password-input"
                    className="form-input"
                  />
                </div>
              )}

              <div>
                <label className="form-label">
                  {isAr ? 'كلمة مرور النظام الجديدة *' : 'New System Password *'}
                </label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder={isAr ? 'مثال: EngLoai@2026' : 'e.g. StrongPass#2026'}
                    required
                    data-testid="new-system-password-input"
                    className="form-input pl-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords(!showPasswords)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPasswords ? 'إخفاء' : 'إظهار'}
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {newPasswordInput && (
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${passwordStrength.barColor} transition-all duration-300`}
                        style={{ width: `${passwordStrength.score}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 font-bold">
                      <span>{isAr ? 'قوة كلمة المرور:' : 'Password strength:'}</span>
                      <span>{passwordStrength.label}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="form-label">
                    {isAr ? 'تأكيد كلمة المرور الجديدة *' : 'Confirm New Password *'}
                  </label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder={isAr ? 'أعد كتابة كلمة المرور...' : 'Repeat password...'}
                    required
                    data-testid="confirm-system-password-input"
                    className="form-input"
                  />
                </div>

                <div>
                  <label className="form-label">
                    {isAr ? 'رمز PIN السريع (4–6 أرقام اختياري)' : 'Quick PIN (4–6 digits optional)'}
                  </label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    maxLength={6}
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder={isAr ? 'مثال: 4820' : 'e.g. 4820'}
                    data-testid="new-system-pin-input"
                    className="form-input font-mono text-center tracking-widest"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  {security.securitySettings.systemPasswordSetAt
                    ? `${isAr ? 'آخر تحديث:' : 'Updated:'} ${new Date(
                        security.securitySettings.systemPasswordSetAt
                      ).toLocaleDateString(isAr ? 'ar-EG' : 'en-US')}`
                    : isAr
                      ? 'سيتم تحديث مفتاح التشفير تلقائياً عند الحفظ'
                      : 'Encryption key updates automatically on save'}
                </span>

                <button
                  type="submit"
                  disabled={savingPassword}
                  data-testid="save-system-password-btn"
                  className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] disabled:opacity-50 text-white px-4 py-2 text-xs font-black shadow-sm transition cursor-pointer"
                >
                  {savingPassword
                    ? isAr
                      ? 'جاري الحفظ والتحديث...'
                      : 'Saving...'
                    : isAr
                      ? 'حفظ كلمة مرور النظام'
                      : 'Save System Password'}
                </button>
              </div>
            </form>
          </div>

          {/* Card 2: Inactivity Auto-Lock Engine */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    {isAr ? 'قفل الشاشة الإلزامي عند الفتح وبعد عدم النشاط' : 'Mandatory Launch Lock & Inactivity Auto-Lock'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isAr
                      ? 'يفرض شاشة التأمين (كلمة مرور أو PIN) كأول شاشة عند فتح الرابط دائماً، ويقفل الجلسة تلقائياً عند التوقف.'
                      : 'Always requires Password/PIN upon opening the link and auto-locks after inactivity.'}
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={security.securitySettings.isLockEnabled}
                  onChange={(e) =>
                    handleUpdateAutoLock(
                      { isLockEnabled: e.target.checked },
                      e.target.checked
                        ? 'تم تفعيل نظام القفل التلقائي للشاشة'
                        : 'تم إيقاف القفل التلقائي مؤقتاً'
                    )
                  }
                  data-testid="toggle-autolock-enabled"
                  className="w-4 h-4 accent-[#BA1A24] cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-700">
                  {security.securitySettings.isLockEnabled
                    ? isAr
                      ? 'مفعّل'
                      : 'Enabled'
                    : isAr
                      ? 'متوقف'
                      : 'Disabled'}
                </span>
              </label>
            </div>

            {/* Preset Timeout Grid */}
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-2">
                {isAr ? 'مدة الخمول قبل القفل التلقائي:' : 'Inactivity Timeout Duration:'}
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[
                  { min: 1, labelAr: '1 د', labelEn: '1m' },
                  { min: 3, labelAr: '3 د', labelEn: '3m' },
                  { min: 5, labelAr: '5 د', labelEn: '5m' },
                  { min: 15, labelAr: '15 د', labelEn: '15m' },
                  { min: 30, labelAr: '30 د', labelEn: '30m' },
                  { min: 0, labelAr: 'معطل', labelEn: 'Off' },
                ].map((preset) => {
                  const selected = security.securitySettings.autoLockMinutes === preset.min;
                  return (
                    <button
                      key={preset.min}
                      type="button"
                      data-testid={`autolock-preset-${preset.min}`}
                      onClick={() =>
                        handleUpdateAutoLock(
                          {
                            autoLockMinutes: preset.min,
                            isLockEnabled: preset.min > 0 ? true : security.securitySettings.isLockEnabled,
                          },
                          preset.min === 0
                            ? 'تم تعطيل مؤقت القفل التلقائي'
                            : `تم ضبط مهلة عدم النشاط إلى ${preset.min} دقيقة`
                        )
                      }
                      className={`py-2 px-2 rounded-xl border text-xs font-black transition cursor-pointer ${
                        selected
                          ? 'bg-[#BA1A24] text-white border-[#BA1A24] shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? preset.labelAr : preset.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Minutes Input */}
            <form onSubmit={handleApplyCustomMinutes} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="form-label">
                  {isAr ? 'أو تحديد مدة مخصصة بالدقائق (1 – 240 دقيقة):' : 'Or custom timeout (1–240 minutes):'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  data-testid="custom-autolock-minutes-input"
                  className="form-input font-mono"
                />
              </div>
              <button
                type="submit"
                data-testid="apply-custom-autolock-btn"
                className="rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 px-4 py-2.5 text-xs font-bold text-slate-800 cursor-pointer shrink-0"
              >
                {isAr ? 'تطبيق المدة' : 'Apply'}
              </button>
            </form>

            {/* Extra Lock Policy Controls */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    {isAr ? 'قفل الشاشة عند الانتقال لتبويب آخر أو تصغير المتصفح' : 'Lock on Tab Switch / Minimize'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isAr
                      ? 'يفعّل شاشة القفل تلقائياً بمجرد مغادرة نافذة النظام لحماية البيانات.'
                      : 'Automatically locks when browser tab loses focus.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={security.securitySettings.requirePinOnResume}
                  onChange={(e) =>
                    handleUpdateAutoLock(
                      { requirePinOnResume: e.target.checked },
                      e.target.checked
                        ? 'تم تفعيل القفل الفوري عند مغادرة التبويب'
                        : 'تم إيقاف القفل عند مغادرة التبويب'
                    )
                  }
                  data-testid="toggle-lock-on-tab-switch"
                  className="w-4 h-4 accent-[#BA1A24] cursor-pointer shrink-0"
                />
              </label>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-800">
                  {isAr ? 'عدد المحاولات الخاطئة قبل التجميد المؤقت:' : 'Max failed attempts before lockout:'}
                </span>
                <div className="flex items-center gap-1.5">
                  {[3, 5, 10].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() =>
                        handleUpdateAutoLock(
                          { failedAttemptsLimit: cnt },
                          `تم ضبط الحد الأقصى للمحاولات الخاطئة إلى ${cnt}`
                        )
                      }
                      className={`px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                        security.securitySettings.failedAttemptsLimit === cnt
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Card 3 (Full Width): AES-256-GCM LocalStorage Encryption */}
          <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    isEncrypted
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <FileKey2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                      {isAr
                        ? 'تشفير البيانات الحساسة المخزنة في localStorage'
                        : 'Encrypt Sensitive Data Stored in localStorage'}
                    </h3>
                    <span
                      className={`text-xs font-black ${
                        isEncrypted ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isEncrypted
                        ? isAr
                          ? '· مفعّل (AES-256-GCM)'
                          : '· Active (AES-256-GCM)'
                        : isAr
                          ? '· غير مفعّل'
                          : '· Inactive'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-2xl">
                    {isAr
                      ? 'يقوم بتشفير المشروعات، الدفعيات، المنصرفات، المشتريات، رواتب العمال، الفواتير، المخططات، وكلمات المرور بخوارزمية AES-256-GCM مع اشتقاق مفتاح PBKDF2-SHA256 قبل حفظها في متصفحك بحيث لا يمكن قراءتها كنص صريح.'
                      : 'Encrypts projects, payments, expenses, purchases, payroll, invoices, drawings, and credentials using AES-256-GCM + PBKDF2-SHA256 before writing to localStorage.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isEncrypted ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowEncryptionPrompt('enable');
                      setEncryptionPasswordInput('');
                    }}
                    data-testid="enable-storage-encryption-btn"
                    className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 text-xs font-black shadow-sm transition flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isAr ? 'تفعيل التشفير الآن' : 'Enable Encryption'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowEncryptionPrompt('enable');
                        setEncryptionPasswordInput('');
                      }}
                      data-testid="rekey-storage-encryption-btn"
                      className="rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3.5 py-2 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إعادة التشفير' : 'Re-Encrypt'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowEncryptionPrompt('disable');
                        setEncryptionPasswordInput('');
                      }}
                      data-testid="disable-storage-encryption-btn"
                      className="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3.5 py-2 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إلغاء التشفير' : 'Disable'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Password Confirmation Panel for Toggling Encryption */}
            {showEncryptionPrompt && (
              <form
                onSubmit={handleConfirmStorageEncryption}
                className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-black text-slate-900">
                    {showEncryptionPrompt === 'enable'
                      ? isAr
                        ? 'أدخل كلمة مرور النظام لتشفير وحماية البيانات في localStorage:'
                        : 'Enter system password to encrypt localStorage:'
                      : isAr
                        ? 'أدخل كلمة مرور النظام للتحقق وإلغاء التشفير:'
                        : 'Enter system password to decrypt and disable encryption:'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setShowEncryptionPrompt(null);
                      setEncryptionPasswordInput('');
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    value={encryptionPasswordInput}
                    onChange={(e) => setEncryptionPasswordInput(e.target.value)}
                    placeholder={
                      isAr
                        ? 'كلمة مرور النظام الحالية (الافتراضية Admin#2026 إذا لم تغيرها)...'
                        : 'System password...'
                    }
                    autoFocus
                    required
                    data-testid="encryption-confirm-password-input"
                    className="form-input flex-1"
                  />
                  <button
                    type="submit"
                    disabled={encryptionBusy}
                    data-testid="confirm-toggle-encryption-btn"
                    className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] disabled:opacity-50 text-white px-5 py-2 text-xs font-black cursor-pointer shrink-0"
                  >
                    {encryptionBusy
                      ? isAr
                        ? 'جاري المعالجة...'
                        : 'Processing...'
                      : showEncryptionPrompt === 'enable'
                        ? isAr
                          ? 'تأكيد وتشفير التخزين'
                          : 'Encrypt Storage'
                        : isAr
                          ? 'فك التشفير وتعطيل'
                          : 'Decrypt & Disable'}
                  </button>
                </div>
              </form>
            )}

            {/* Live localStorage Inspector */}
            <div className="rounded-xl bg-slate-950 text-slate-200 p-4 space-y-3 border border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Database className="w-4 h-4 text-sky-400" />
                  <span>{isAr ? 'فحص التخزين المحلي المباشر (localStorage Inspector)' : 'Live localStorage Inspector'}</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
                  <span>Key: {storageKey}</span>
                  <span>·</span>
                  <span>{(storageInspect.totalBytes / 1024).toFixed(1)} KB</span>
                  <button
                    type="button"
                    onClick={refreshInspection}
                    className="text-sky-400 hover:text-sky-300 font-sans font-bold cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-white/5 border border-white/10 p-2.5">
                  <div className="text-[11px] text-slate-400">{isAr ? 'حالة التشفير الفعلية:' : 'Actual Storage State:'}</div>
                  <div
                    data-testid="storage-inspector-status"
                    className={`mt-1 font-bold flex items-center gap-1.5 ${
                      storageInspect.isEncrypted ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {storageInspect.isEncrypted ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {storageInspect.isEncrypted
                        ? isAr
                          ? 'مشفّر بالكامل'
                          : 'Fully Encrypted'
                        : isAr
                          ? 'نص غير مشفّر'
                          : 'Plaintext JSON'}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg bg-white/5 border border-white/10 p-2.5">
                  <div className="text-[11px] text-slate-400">{isAr ? 'الخوارزمية المستخدمة:' : 'Cipher Suite:'}</div>
                  <div className="mt-1 font-mono font-bold text-slate-100 truncate">
                    {storageInspect.algorithm}
                  </div>
                </div>

                <div className="rounded-lg bg-white/5 border border-white/10 p-2.5">
                  <div className="text-[11px] text-slate-400">{isAr ? 'آخر تشفير ناجح:' : 'Last Encrypted:'}</div>
                  <div className="mt-1 font-mono text-slate-200 tabular-nums">
                    {storageInspect.encryptedAt
                      ? new Date(storageInspect.encryptedAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US')
                      : '—'}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-400 mb-1">
                  {isAr ? 'معاينة البيانات المخزنة فعلياً داخل المتصفح:' : 'Stored payload preview:'}
                </div>
                <pre
                  dir="ltr"
                  className="rounded-lg bg-black/50 border border-white/10 p-2.5 text-[11px] font-mono text-emerald-300/90 overflow-x-auto whitespace-nowrap"
                >
                  {storageInspect.previewSnippet || '(empty)'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: USERS & PERMISSIONS */}
      {subSection === 'users' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-black text-slate-900">
                {isAr ? 'المستخدمون وحسابات الوصول' : 'Users & Access Accounts'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'أضف المهندسين والمحاسبين وحدد كلمة المرور ورمز PIN الخاص بكل مستخدم.'
                  : 'Create and manage team accounts, PINs, and permissions.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddUserForm(!showAddUserForm)}
              className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] text-white px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{showAddUserForm ? (isAr ? 'إلغاء' : 'Cancel') : isAr ? 'إضافة مستخدم' : 'Add User'}</span>
            </button>
          </div>

          {showAddUserForm && (
            <form onSubmit={handleCreateUser} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="form-label">{isAr ? 'الاسم الكامل *' : 'Full Name *'}</label>
                  <input
                    type="text"
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    required
                    className="form-input"
                    placeholder={isAr ? 'م. كريم فتحي' : 'Eng. Karim'}
                  />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'اسم المستخدم *' : 'Username *'}</label>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    required
                    className="form-input font-mono"
                    placeholder="karim.eng"
                  />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'الدور الوظيفي *' : 'Role *'}</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="form-input"
                  >
                    <option value="site_engineer">{isAr ? 'مهندس موقع' : 'Site Engineer'}</option>
                    <option value="accountant">{isAr ? 'محاسب مالي' : 'Accountant'}</option>
                    <option value="supervisor">{isAr ? 'مشرف فني' : 'Supervisor'}</option>
                    <option value="admin">{isAr ? 'مدير النظام' : 'Admin'}</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">{isAr ? 'رمز PIN (4–6 أرقام) *' : 'PIN (4–6 digits) *'}</label>
                  <input
                    type="password"
                    maxLength={6}
                    value={newUserPin}
                    onChange={(e) => setNewUserPin(e.target.value.replace(/[^0-9]/g, ''))}
                    required
                    className="form-input font-mono text-center"
                    placeholder="1234"
                  />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'كلمة المرور' : 'Password'}</label>
                  <input
                    type="text"
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    className="form-input"
                    placeholder={isAr ? 'اختياري' : 'Optional'}
                  />
                </div>
                <div>
                  <label className="form-label">{isAr ? 'رقم الهاتف' : 'Phone'}</label>
                  <input
                    type="tel"
                    value={newUserPhone}
                    onChange={(e) => setNewUserPhone(e.target.value)}
                    className="form-input"
                    placeholder="010..."
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-200 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPermissions.canManageFinances}
                    onChange={(e) =>
                      setNewPermissions({ ...newPermissions, canManageFinances: e.target.checked })
                    }
                  />
                  <span>{isAr ? 'صلاحية المالية' : 'Finances'}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPermissions.canDeleteRecords}
                    onChange={(e) =>
                      setNewPermissions({ ...newPermissions, canDeleteRecords: e.target.checked })
                    }
                  />
                  <span>{isAr ? 'حذف السجلات' : 'Delete Records'}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPermissions.canExportData}
                    onChange={(e) =>
                      setNewPermissions({ ...newPermissions, canExportData: e.target.checked })
                    }
                  />
                  <span>{isAr ? 'تصدير البيانات' : 'Export Data'}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] text-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'حفظ المستخدم' : 'Save User'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {security.users.map((user) => {
              const isCurrent = user.id === activeUser?.id;
              return (
                <div
                  key={user.id}
                  className={`rounded-xl border p-4 transition ${
                    isCurrent ? 'border-[#BA1A24]/40 bg-rose-50/30' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-black shrink-0"
                        style={{ backgroundColor: user.avatarColor || '#BA1A24' }}
                      >
                        {user.displayName.slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">{user.displayName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          @{user.username} · {user.role}
                        </div>
                      </div>
                    </div>
                    <span className={`text-[11px] font-bold ${user.isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {isCurrent
                        ? isAr
                          ? 'نشط الآن'
                          : 'Active'
                        : user.isActive
                          ? isAr
                            ? 'مفعّل'
                            : 'Enabled'
                          : isAr
                            ? 'معطّل'
                            : 'Disabled'}
                    </span>
                  </div>

                  {!isCurrent && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleSwitchUser(user)}
                        disabled={!user.isActive}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تبديل' : 'Switch'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleUserStatus(user)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title={user.isActive ? 'تعطيل' : 'تفعيل'}
                      >
                        {user.isActive ? <Unlock className="w-3.5 h-3.5 text-emerald-700" /> : <Lock className="w-3.5 h-3.5 text-amber-700" />}
                      </button>
                      {user.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(user)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: SECURITY AUDIT LOG */}
      {subSection === 'audit' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder={isAr ? 'بحث في سجل الأمان...' : 'Search audit trail...'}
                  className="form-input pl-8"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              </div>
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="form-input w-auto"
              >
                <option value="all">{isAr ? 'كل الأحداث' : 'All Events'}</option>
                <option value="password_changed">{isAr ? 'تغيير كلمة المرور' : 'Password Changed'}</option>
                <option value="encryption_enabled">{isAr ? 'تفعيل التشفير' : 'Encryption Enabled'}</option>
                <option value="encryption_disabled">{isAr ? 'إلغاء التشفير' : 'Encryption Disabled'}</option>
                <option value="system_locked">{isAr ? 'قفل الشاشة' : 'Screen Locked'}</option>
                <option value="system_unlocked">{isAr ? 'فتح القفل' : 'Unlocked'}</option>
                <option value="login_failed">{isAr ? 'محاولات فاشلة' : 'Failed Attempts'}</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportAudit}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تصدير JSON' : 'Export JSON'}</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {isAr ? 'لا توجد أحداث مطابقة للبحث.' : 'No matching audit entries.'}
              </div>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        log.status === 'danger'
                          ? 'bg-rose-500'
                          : log.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">
                        {isAr ? log.detailsAr : log.detailsEn}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">@{log.username}</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono shrink-0 tabular-nums">
                    {new Date(log.timestamp).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
};
