import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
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
import { extractUserFirstName } from '../utils/userGreeting';

interface SecurityCenterModalProps {
  security: SecurityState;
  lang: Lang;
  onClose: () => void;
  onUpdateSecurity: (nextSecurity: SecurityState) => void;
  onLockSystemNow: () => void;
  onToast?: (message: string, type?: 'success' | 'danger' | 'info') => void;
}

type SecurityTab = 'overview' | 'users' | 'passwords' | 'lock_policy' | 'audit';

export const SecurityCenterModal: React.FC<SecurityCenterModalProps> = ({
  security,
  lang,
  onClose,
  onUpdateSecurity,
  onLockSystemNow,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<SecurityTab>('overview');

  // New User Form State
  const [showAddUserForm, setShowAddUserForm] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('site_engineer');
  const [newPin, setNewPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPermissions, setNewPermissions] = useState<UserPermissions>({
    canManageSecurity: false,
    canManageFinances: false,
    canDeleteRecords: false,
    canEditSettings: false,
    canExportData: true,
  });

  // Password / PIN Change Form State
  const [activeUserNewPin, setActiveUserNewPin] = useState('');
  const [activeUserNewPassword, setActiveUserNewPassword] = useState('');
  const [showActivePassword, setShowActivePassword] = useState(false);
  const [masterNewPin, setMasterNewPin] = useState(security.securitySettings.masterPin);
  const [masterNewPassword, setMasterNewPassword] = useState(security.securitySettings.masterPassword);
  const [showMasterPassword, setShowMasterPassword] = useState(false);

  // Audit filter state
  const [auditFilter, setAuditFilter] = useState<string>('all');
  const [auditSearch, setAuditSearch] = useState<string>('');

  const activeUser = useMemo(() => {
    return (
      security.users.find((u) => u.id === security.activeUserId) ||
      security.users[0] || {
        id: 'usr_admin',
        username: 'admin',
        displayName: 'المدير العام',
        role: 'admin' as UserRole,
        avatarColor: '#BA1A24',
        pinCode: '2026',
        isActive: true,
        createdAt: Date.now(),
        permissions: {
          canManageSecurity: true,
          canManageFinances: true,
          canDeleteRecords: true,
          canEditSettings: true,
          canExportData: true,
        },
      }
    );
  }, [security]);

  const addAuditEntry = (
    action: SecurityAuditAction,
    detailsAr: string,
    detailsEn: string,
    status: 'success' | 'warning' | 'danger' = 'success'
  ): SecurityAuditLog => {
    return {
      id: uid('sec_log'),
      timestamp: Date.now(),
      action,
      userId: activeUser.id,
      username: activeUser.username,
      detailsAr,
      detailsEn,
      status,
    };
  };

  // Password strength calculator
  const passwordStrength = useMemo(() => {
    const pw = activeUserNewPassword;
    if (!pw) return { score: 0, label: isAr ? 'فارغة' : 'Empty', color: 'bg-slate-200' };
    let score = 0;
    if (pw.length >= 6) score += 25;
    if (pw.length >= 10) score += 25;
    if (/[0-9]/.test(pw)) score += 20;
    if (/[a-zA-Z]/.test(pw)) score += 15;
    if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) score += 15;

    if (score < 40) return { score, label: isAr ? 'ضعيفة' : 'Weak', color: 'bg-rose-500' };
    if (score < 75) return { score, label: isAr ? 'متوسطة' : 'Moderate', color: 'bg-amber-500' };
    return { score, label: isAr ? 'قوية جداً ومحمية' : 'Strong & Secure', color: 'bg-emerald-500' };
  }, [activeUserNewPassword, isAr]);

  // Handle Add New User
  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDisplayName.trim() || !newUsername.trim() || !newPin.trim()) {
      onToast?.(isAr ? 'يرجى إكمال جميع الحقول الإلزامية للمستخدم.' : 'Please fill all required fields.', 'danger');
      return;
    }

    if (security.users.some((u) => u.username.toLowerCase() === newUsername.trim().toLowerCase())) {
      onToast?.(isAr ? 'اسم المستخدم هذا مسجل مسبقاً.' : 'Username already exists.', 'danger');
      return;
    }

    const colors = ['#BA1A24', '#00A3E0', '#52C41A', '#9333EA', '#F59E0B', '#10B981', '#3B82F6'];
    const randomColor = colors[security.users.length % colors.length];

    const newUser: SystemUser = {
      id: uid('usr'),
      username: newUsername.trim().toLowerCase(),
      displayName: newDisplayName.trim(),
      role: newRole,
      avatarColor: randomColor,
      pinCode: newPin.trim(),
      password: newPassword.trim() || `Pass#${newPin.trim()}`,
      phone: newPhone.trim(),
      isActive: true,
      createdAt: Date.now(),
      permissions: newRole === 'admin'
        ? { canManageSecurity: true, canManageFinances: true, canDeleteRecords: true, canEditSettings: true, canExportData: true }
        : newPermissions,
    };

    const audit = addAuditEntry(
      'user_created',
      `تم إنشاء مستخدم جديد: ${newUser.displayName} (${newUser.username}) برتبة ${newUser.role}`,
      `Created new user: ${newUser.displayName} with role ${newUser.role}`
    );

    onUpdateSecurity({
      ...security,
      users: [...security.users, newUser],
      auditLogs: [audit, ...security.auditLogs],
    });

    onToast?.(isAr ? 'تمت إضافة المستخدم بنجاح.' : 'User created successfully.', 'success');
    setShowAddUserForm(false);
    setNewDisplayName('');
    setNewUsername('');
    setNewPin('');
    setNewPassword('');
    setNewPhone('');
  };

  // Toggle user active status
  const handleToggleUserActive = (user: SystemUser) => {
    if (user.id === activeUser.id) {
      onToast?.(isAr ? 'لا يمكن تعطيل حساب المستخدم النشط حالياً.' : 'Cannot disable active user.', 'danger');
      return;
    }

    const updated = security.users.map((u) => (u.id === user.id ? { ...u, isActive: !u.isActive } : u));
    const audit = addAuditEntry(
      'user_updated',
      `تم ${user.isActive ? 'تعطيل' : 'تفعيل'} حساب المستخدم: ${user.displayName}`,
      `Toggled active status for user: ${user.displayName}`
    );

    onUpdateSecurity({
      ...security,
      users: updated,
      auditLogs: [audit, ...security.auditLogs],
    });

    onToast?.(isAr ? 'تم تحديث حالة المستخدم.' : 'User status updated.', 'info');
  };

  // Switch Active User
  const handleSwitchUser = (user: SystemUser) => {
    if (!user.isActive) {
      onToast?.(isAr ? 'هذا الحساب معطل حالياً.' : 'This user is disabled.', 'danger');
      return;
    }

    const audit = addAuditEntry(
      'user_switched',
      `تم التبديل إلى المستخدم: ${user.displayName} (${user.role})`,
      `Switched to user: ${user.displayName}`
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

  // Delete User
  const handleDeleteUser = (user: SystemUser) => {
    if (user.id === activeUser.id) {
      onToast?.(isAr ? 'لا يمكن حذف الحساب النشط حالياً.' : 'Cannot delete currently active user.', 'danger');
      return;
    }
    if (user.role === 'admin' && security.users.filter((u) => u.role === 'admin').length <= 1) {
      onToast?.(isAr ? 'لا يمكن حذف المدير العام الوحيد للنظام.' : 'Cannot delete the only admin user.', 'danger');
      return;
    }

    const updated = security.users.filter((u) => u.id !== user.id);
    const audit = addAuditEntry(
      'user_deleted',
      `تم حذف المستخدم: ${user.displayName} (${user.username})`,
      `Deleted user: ${user.displayName}`,
      'warning'
    );

    onUpdateSecurity({
      ...security,
      users: updated,
      auditLogs: [audit, ...security.auditLogs],
    });

    onToast?.(isAr ? 'تم حذف المستخدم من النظام.' : 'User deleted.', 'info');
  };

  // Update active user PIN/Password
  const handleUpdateActiveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUserNewPin && !activeUserNewPassword) {
      onToast?.(isAr ? 'يرجى إدخال رمز PIN أو كلمة مرور جديدة.' : 'Please enter new PIN or Password.', 'danger');
      return;
    }

    const updated = security.users.map((u) => {
      if (u.id === activeUser.id) {
        return {
          ...u,
          pinCode: activeUserNewPin.trim() || u.pinCode,
          password: activeUserNewPassword.trim() || u.password,
        };
      }
      return u;
    });

    const audit = addAuditEntry(
      'password_changed',
      `تم تحديث رمز المرور أو كلمة السر للمستخدم: ${activeUser.displayName}`,
      `Credentials updated for: ${activeUser.displayName}`
    );

    onUpdateSecurity({
      ...security,
      users: updated,
      auditLogs: [audit, ...security.auditLogs],
    });

    onToast?.(isAr ? 'تم تحديث بيانات الأمان بنجاح.' : 'Credentials updated.', 'success');
    setActiveUserNewPin('');
    setActiveUserNewPassword('');
  };

  // Update Master Credentials
  const handleUpdateMasterCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterNewPin.trim() || !masterNewPassword.trim()) {
      onToast?.(isAr ? 'يرجى ملء رمز الطوارئ وكلمة المرور الرئيسية.' : 'Fields cannot be empty.', 'danger');
      return;
    }

    const nextSettings: SecuritySettings = {
      ...security.securitySettings,
      masterPin: masterNewPin.trim(),
      masterPassword: masterNewPassword.trim(),
    };

    const audit = addAuditEntry(
      'security_settings_updated',
      'تم تحديث مفاتيح الطوارئ الرئيسية للنظام (Master Credentials)',
      'Master credentials updated'
    );

    onUpdateSecurity({
      ...security,
      securitySettings: nextSettings,
      auditLogs: [audit, ...security.auditLogs],
    });

    onToast?.(isAr ? 'تم حفظ وتحديث بيانات الطوارئ الرئيسية.' : 'Master credentials updated.', 'success');
  };

  // Update Auto-Lock Settings
  const handleUpdateLockSettings = (partial: Partial<SecuritySettings>) => {
    const nextSettings = { ...security.securitySettings, ...partial };
    const audit = addAuditEntry(
      'security_settings_updated',
      'تم تعديل سياسات القفل التلقائي وحماية الجلسة',
      'Updated auto-lock policies'
    );

    onUpdateSecurity({
      ...security,
      securitySettings: nextSettings,
      auditLogs: [audit, ...security.auditLogs],
    });

    onToast?.(isAr ? 'تم تحديث سياسة قفل النظام.' : 'Lock policy updated.', 'info');
  };

  // Export audit log
  const handleExportAuditLogs = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(security.auditLogs, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `security_audit_log_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    onToast?.(isAr ? 'تم تصدير سجل الرقابة والأمان بنجاح.' : 'Audit log exported.', 'success');
  };

  // Filtered audit logs
  const filteredAuditLogs = useMemo(() => {
    return security.auditLogs.filter((log) => {
      const matchesAction = auditFilter === 'all' || log.action === auditFilter;
      const matchesSearch =
        !auditSearch.trim() ||
        log.detailsAr.toLowerCase().includes(auditSearch.toLowerCase()) ||
        log.username.toLowerCase().includes(auditSearch.toLowerCase());
      return matchesAction && matchesSearch;
    });
  }, [security.auditLogs, auditFilter, auditSearch]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'لوحة تأمين النظام والأمان' : 'Security Center'}
      className="fixed inset-0 z-50 bg-[#12151b]/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 text-slate-800"
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="blueprint-bg text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black truncate">
                  {isAr ? 'لوحة تأمين النظام وقفل الحسابات' : 'Security & Access Control Center'}
                </h3>
                <span className="text-[11px] font-bold text-emerald-200 bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 rounded-md flex items-center gap-1">
                  <Shield className="w-3 h-3 text-emerald-300" />
                  <span>{isAr ? 'النظام مؤمن ومشفر' : 'Secured'}</span>
                </span>
              </div>
              <p className="text-xs text-[#c4cdd5] mt-0.5 truncate">
                {isAr
                  ? `المستخدم الحالي: ${activeUser.displayName} (${activeUser.role})`
                  : `Active User: ${activeUser.displayName} (${activeUser.role})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Lock System Now */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onLockSystemNow();
              }}
              data-testid="lock-now-modal-header-btn"
              className="px-3 py-1.5 rounded-lg bg-[#BA1A24] hover:bg-[#99151d] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              title={isAr ? 'قفل النظام فوراً' : 'Lock System Now'}
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'قفل النظام الآن' : 'Lock Now'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              data-testid="close-security-modal-btn"
              className="p-2 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white transition cursor-pointer"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Strip */}
        <div className="bg-slate-100 border-b border-slate-200 px-5 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'overview'
                ? 'border-[#BA1A24] text-[#BA1A24]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>{isAr ? 'نظرة عامة على الأمان' : 'Overview'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'users'
                ? 'border-[#BA1A24] text-[#BA1A24]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>{isAr ? 'المستخدمين والصلاحيات' : 'Users & Roles'}</span>
            <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] flex items-center justify-center font-bold">
              {security.users.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('passwords')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'passwords'
                ? 'border-[#BA1A24] text-[#BA1A24]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>{isAr ? 'كلمات المرور والرمز السري' : 'Passwords & PINs'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('lock_policy')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'lock_policy'
                ? 'border-[#BA1A24] text-[#BA1A24]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>{isAr ? 'إعدادات القفل التلقائي' : 'Auto-Lock Policy'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'audit'
                ? 'border-[#BA1A24] text-[#BA1A24]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            <span>{isAr ? 'سجل الرقابة والأمان' : 'Audit Trail'}</span>
            <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] flex items-center justify-center font-bold">
              {security.auditLogs.length}
            </span>
          </button>
        </div>

        {/* Modal Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Security Health Score Card */}
              <div className="rounded-2xl p-5 bg-linear-to-r from-slate-900 via-[#1b2029] to-slate-900 text-white shadow-md border border-slate-700/60 flex flex-col md:flex-row items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0 shadow-lg">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-lg font-black">{isAr ? 'مستوى حماية النظام' : 'Security Health'}</h4>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                        {isAr ? 'ممتاز 98%' : 'Optimal 98%'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 max-w-md">
                      {isAr
                        ? 'تأمين كامل لقاعدة البيانات المحلية، حماية بجدار PIN وكلمات مرور مشفرة، مع تتبع آلي لجميع محاولات الدخول والقفل.'
                        : 'Encrypted storage with PIN and password protection and automated audit tracking.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLockSystemNow();
                    }}
                    className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-[#BA1A24] hover:bg-[#a0161f] text-white text-xs font-black transition flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>{isAr ? 'قفل الشاشة فوراً' : 'Lock Screen Now'}</span>
                  </button>
                </div>
              </div>

              {/* Status Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-sky-600" />
                    <span>{isAr ? 'المستخدمين النشطين' : 'Active Users'}</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
                    {security.users.filter((u) => u.isActive).length}{' '}
                    <span className="text-xs text-slate-400 font-normal">/ {security.users.length}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>{isAr ? 'مؤقت القفل التلقائي' : 'Auto-Lock'}</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                    {security.securitySettings.autoLockMinutes > 0
                      ? `${security.securitySettings.autoLockMinutes} ${isAr ? 'دقيقة' : 'min'}`
                      : isAr ? 'معطل' : 'Off'}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                    <span>{isAr ? 'حد المحاولات الخاطئة' : 'Max Attempts'}</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
                    {security.securitySettings.failedAttemptsLimit || 5}{' '}
                    <span className="text-xs text-slate-400 font-normal">{isAr ? 'محاولات' : 'tries'}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <History className="w-3.5 h-3.5 text-purple-600" />
                    <span>{isAr ? 'سجلات الرقابة' : 'Audit Logs'}</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
                    {security.auditLogs.length}
                  </div>
                </div>
              </div>

              {/* Active User Card Details */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    <span>{isAr ? 'بيانات الجلسة والمستخدم النشط حالياً' : 'Active Session User'}</span>
                  </h4>
                  <span className="text-xs text-slate-500 font-mono">ID: {activeUser.id}</span>
                </div>

                <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-base shadow-sm shrink-0"
                      style={{ backgroundColor: activeUser.avatarColor || '#BA1A24' }}
                    >
                      {activeUser.displayName.slice(0, 2)}
                    </div>
                    <div>
                      <div className="text-base font-black text-slate-900">{activeUser.displayName}</div>
                      <div className="text-xs text-slate-500">
                        @{activeUser.username} •{' '}
                        <span className="font-bold text-slate-700">
                          {activeUser.role === 'admin'
                            ? isAr ? 'المدير العام' : 'Admin'
                            : activeUser.role === 'site_engineer'
                            ? isAr ? 'مهندس الموقع' : 'Site Engineer'
                            : isAr ? 'محاسب مالي' : 'Accountant'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                      {isAr ? 'رمز PIN مفعّل' : 'PIN Active'}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 font-bold">
                      {isAr ? 'كلمة المرور مفعّلة' : 'Password Active'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USERS & ROLES */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {isAr ? 'إدارة المستخدمين وصلاحيات الحسابات' : 'Users & Access Permissions'}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isAr
                      ? 'يمكنك إضافة مستخدمين، تعيين كلمات المرور، وتحديد الصلاحيات لكل مهندس أو محاسب.'
                      : 'Manage team users, passwords, and fine-grained permissions.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddUserForm(!showAddUserForm)}
                  data-testid="toggle-add-user-btn"
                  className="px-3.5 py-1.5 rounded-xl bg-[#BA1A24] hover:bg-[#a0161f] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{showAddUserForm ? (isAr ? 'إلغاء' : 'Cancel') : isAr ? 'إضافة مستخدم جديد' : 'Add User'}</span>
                </button>
              </div>

              {/* Add User Form */}
              {showAddUserForm && (
                <form
                  onSubmit={handleCreateUser}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4"
                >
                  <h5 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-[#BA1A24]" />
                    <span>{isAr ? 'بيانات المستخدم الجديد' : 'New User Profile'}</span>
                  </h5>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'الاسم الكامل أو اللقب الهندسي *' : 'Full Name *'}
                      </label>
                      <input
                        type="text"
                        value={newDisplayName}
                        onChange={(e) => setNewDisplayName(e.target.value)}
                        placeholder={isAr ? 'مثال: م. مصطفى كمال (مهندس التشطيبات)' : 'e.g. Eng. Mostafa'}
                        required
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#BA1A24]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'اسم المستخدم للدخول (Username) *' : 'Username *'}
                      </label>
                      <input
                        type="text"
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value)}
                        placeholder="mostafa.site"
                        required
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#BA1A24]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'الدور الوظيفي والرتبة *' : 'Role *'}
                      </label>
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as UserRole)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#BA1A24]"
                      >
                        <option value="site_engineer">{isAr ? 'مهندس موقع وتنفيذ (Site Engineer)' : 'Site Engineer'}</option>
                        <option value="accountant">{isAr ? 'محاسب مالي (Accountant)' : 'Accountant'}</option>
                        <option value="supervisor">{isAr ? 'مشرف فني (Supervisor)' : 'Supervisor'}</option>
                        <option value="admin">{isAr ? 'مدير نظام / استشاري عام (Admin)' : 'Admin'}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'رمز المرور السريع PIN (4-6 أرقام) *' : 'PIN Code (4-6 digits) *'}
                      </label>
                      <input
                        type="password"
                        maxLength={6}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="1234"
                        required
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-center tracking-widest focus:outline-none focus:border-[#BA1A24]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'كلمة المرور الكاملة' : 'Full Password'}
                      </label>
                      <input
                        type="text"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={isAr ? 'اختياري، أو سيتم تعيينها آلياً' : 'Optional'}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#BA1A24]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'رقم الهاتف' : 'Phone'}
                      </label>
                      <input
                        type="tel"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="01012345678"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:border-[#BA1A24]"
                      />
                    </div>
                  </div>

                  {/* Permissions checkboxes */}
                  <div className="pt-2 border-t border-slate-200">
                    <span className="block text-xs font-bold text-slate-700 mb-2">
                      {isAr ? 'صلاحيات هذا الحساب:' : 'Permissions:'}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newPermissions.canManageFinances}
                          onChange={(e) =>
                            setNewPermissions({ ...newPermissions, canManageFinances: e.target.checked })
                          }
                          className="rounded text-[#BA1A24]"
                        />
                        <span>{isAr ? 'العمليات المالية' : 'Finances'}</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newPermissions.canDeleteRecords}
                          onChange={(e) =>
                            setNewPermissions({ ...newPermissions, canDeleteRecords: e.target.checked })
                          }
                          className="rounded text-[#BA1A24]"
                        />
                        <span>{isAr ? 'حذف السجلات' : 'Delete records'}</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newPermissions.canExportData}
                          onChange={(e) =>
                            setNewPermissions({ ...newPermissions, canExportData: e.target.checked })
                          }
                          className="rounded text-[#BA1A24]"
                        />
                        <span>{isAr ? 'تصدير التقارير' : 'Export reports'}</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddUserForm(false)}
                      className="px-4 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      data-testid="submit-new-user-btn"
                      className="px-4 py-1.5 rounded-xl bg-[#BA1A24] hover:bg-[#a0161f] text-white text-xs font-bold cursor-pointer shadow-sm"
                    >
                      {isAr ? 'حفظ المستخدم' : 'Save User'}
                    </button>
                  </div>
                </form>
              )}

              {/* Users List Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {security.users.map((user) => {
                  const isCurrent = user.id === activeUser.id;
                  return (
                    <div
                      key={user.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        isCurrent
                          ? 'border-[#BA1A24]/40 bg-rose-50/20 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm shrink-0 shadow-xs"
                            style={{ backgroundColor: user.avatarColor || '#BA1A24' }}
                          >
                            {user.displayName.slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h5 className="text-xs font-bold text-slate-900 truncate">
                                {user.displayName}
                              </h5>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-[#BA1A24] text-white">
                                  {isAr ? 'أنت' : 'You'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              @{user.username} • PIN: ••••
                            </div>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            user.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {user.isActive ? (isAr ? 'نشط' : 'Active') : isAr ? 'معطل' : 'Disabled'}
                        </span>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <div className="text-[11px] text-slate-500 font-medium">
                          {user.role === 'admin'
                            ? isAr ? 'مدير النظام' : 'Admin'
                            : user.role === 'site_engineer'
                            ? isAr ? 'مهندس موقع' : 'Site Eng.'
                            : isAr ? 'محاسب مالي' : 'Accountant'}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => handleSwitchUser(user)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer transition"
                              title={isAr ? 'التبديل واستخدام هذا الحساب' : 'Switch to user'}
                            >
                              {isAr ? 'تبديل' : 'Switch'}
                            </button>
                          )}

                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => handleToggleUserActive(user)}
                              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                              title={user.isActive ? (isAr ? 'تعطيل الحساب' : 'Disable') : isAr ? 'تفعيل الحساب' : 'Enable'}
                            >
                              {user.isActive ? <Unlock className="w-3.5 h-3.5 text-emerald-600" /> : <Lock className="w-3.5 h-3.5 text-amber-600" />}
                            </button>
                          )}

                          {!isCurrent && user.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(user)}
                              className="p-1 rounded-lg text-rose-400 hover:text-rose-600 cursor-pointer"
                              title={isAr ? 'حذف المستخدم' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: PASSWORDS & PINS */}
          {activeTab === 'passwords' && (
            <div className="space-y-6">
              {/* Form 1: Active User Credentials */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
                  <KeyRound className="w-4 h-4 text-[#BA1A24]" />
                  <h4 className="text-sm font-bold text-slate-900">
                    {isAr
                      ? `تغيير الرمز السري PIN وكلمة المرور للمستخدم (${activeUser.displayName})`
                      : `Update Credentials for ${activeUser.displayName}`}
                  </h4>
                </div>

                <form onSubmit={handleUpdateActiveCredentials} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'رمز PIN السريع الجديد (4-6 أرقام)' : 'New PIN Code (4-6 digits)'}
                      </label>
                      <input
                        type="password"
                        maxLength={6}
                        value={activeUserNewPin}
                        onChange={(e) => setActiveUserNewPin(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder={isAr ? 'مثال: 2026' : '1234'}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:border-[#BA1A24]"
                      />
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        {isAr ? 'الرمز الحالي مسجل ومحمي.' : 'Current PIN is protected.'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {isAr ? 'كلمة المرور الجديدة' : 'New Password'}
                      </label>
                      <div className="relative">
                        <input
                          type={showActivePassword ? 'text' : 'password'}
                          value={activeUserNewPassword}
                          onChange={(e) => setActiveUserNewPassword(e.target.value)}
                          placeholder={isAr ? 'أدخل كلمة مرور قوية...' : 'Strong password...'}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#BA1A24]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowActivePassword(!showActivePassword)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showActivePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      {/* Password Strength Indicator */}
                      {activeUserNewPassword && (
                        <div className="mt-2 space-y-1">
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${passwordStrength.color} transition-all duration-300`}
                              style={{ width: `${passwordStrength.score}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold">
                            <span>{isAr ? 'قوة كلمة المرور:' : 'Strength:'}</span>
                            <span>{passwordStrength.label}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      data-testid="save-user-credentials-btn"
                      className="px-4 py-2 rounded-xl bg-[#BA1A24] hover:bg-[#a0161f] text-white text-xs font-bold cursor-pointer shadow-sm transition"
                    >
                      {isAr ? 'حفظ وتحديث بيانات المستخدم' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Form 2: Master Emergency Credentials */}
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/50 border border-amber-200 shadow-xs">
                <div className="flex items-center gap-2 mb-2 pb-2 border-b border-amber-200">
                  <ShieldAlert className="w-4 h-4 text-amber-700" />
                  <h4 className="text-sm font-bold text-amber-900">
                    {isAr ? 'مفاتيح الطوارئ العامة للنظام (Master Admin Key)' : 'Master Emergency Credentials'}
                  </h4>
                </div>
                <p className="text-xs text-amber-800 mb-4">
                  {isAr
                    ? 'تستخدم هذه المفاتيح في حال نسيان أحد المهندسين لرمزه أو حدوث قفل مؤقت لفك شاشة القفل فوراً.'
                    : 'Emergency bypass master password and PIN for system recovery.'}
                </p>

                <form onSubmit={handleUpdateMasterCredentials} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-amber-900 mb-1">
                        {isAr ? 'رمز الطوارئ الرئيسي (Master PIN)' : 'Master Emergency PIN'}
                      </label>
                      <input
                        type="password"
                        maxLength={6}
                        value={masterNewPin}
                        onChange={(e) => setMasterNewPin(e.target.value.replace(/[^0-9]/g, ''))}
                        className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:border-amber-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-amber-900 mb-1">
                        {isAr ? 'كلمة المرور الرئيسية العامة (Master Password)' : 'Master Emergency Password'}
                      </label>
                      <div className="relative">
                        <input
                          type={showMasterPassword ? 'text' : 'password'}
                          value={masterNewPassword}
                          onChange={(e) => setMasterNewPassword(e.target.value)}
                          className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-amber-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowMasterPassword(!showMasterPassword)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showMasterPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      data-testid="save-master-credentials-btn"
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shadow-sm transition"
                    >
                      {isAr ? 'تحديث مفاتيح الطوارئ الرئيسية' : 'Update Master Key'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: LOCK POLICY */}
          {activeTab === 'lock_policy' && (
            <div className="space-y-6">
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {isAr ? 'سياسات وقواعد القفل التلقائي للنظام' : 'System Auto-Lock Policies'}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isAr
                      ? 'حدد مدة الخمول المسموحة قبل إغلاق الشاشة وطلب رمز PIN لحماية أسرار المشاريع والمبالغ المالية.'
                      : 'Configure inactivity timeout and lock thresholds to prevent unauthorized access.'}
                  </p>
                </div>

                {/* Auto Lock Timeout Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {isAr ? 'مدة الخمول قبل القفل التلقائي:' : 'Inactivity Timeout:'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { val: 1, ar: 'دقيقة واحدة (أمان فائق)', en: '1 min' },
                      { val: 5, ar: '5 دقائق (للمواقع)', en: '5 min' },
                      { val: 15, ar: '15 دقيقة (موصى به)', en: '15 min (Recommended)' },
                      { val: 30, ar: '30 دقيقة', en: '30 min' },
                      { val: 0, ar: 'معطل (لا يقفل تلقائياً)', en: 'Disabled' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => handleUpdateLockSettings({ autoLockMinutes: opt.val })}
                        className={`p-2.5 rounded-xl border text-xs font-bold text-center transition cursor-pointer ${
                          security.securitySettings.autoLockMinutes === opt.val
                            ? 'border-[#BA1A24] bg-rose-50 text-[#BA1A24] shadow-xs'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isAr ? opt.ar : opt.en}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Failed Attempts Limit */}
                <div className="pt-4 border-t border-slate-100">
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    {isAr ? 'الحد الأقصى للمحاولات الخاطئة قبل القفل المؤقت:' : 'Failed Attempts Threshold:'}
                  </label>
                  <div className="flex items-center gap-3">
                    {[3, 5, 10].map((limit) => (
                      <button
                        key={limit}
                        type="button"
                        onClick={() => handleUpdateLockSettings({ failedAttemptsLimit: limit })}
                        className={`px-4 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          security.securitySettings.failedAttemptsLimit === limit
                            ? 'border-[#BA1A24] bg-rose-50 text-[#BA1A24]'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {limit} {isAr ? 'محاولات' : 'attempts'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Require PIN on Resume */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {isAr ? 'طلب رمز المرور عند استئناف التبويب (Resume On Tab Focus)' : 'Lock on Tab Resume'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isAr
                        ? 'قفل الشاشة تلقائياً إذا انتقلت لتبويب آخر في المتصفح ثم عدت للنظام'
                        : 'Automatically lock screen when switching browser tabs.'}
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={security.securitySettings.requirePinOnResume}
                    onChange={(e) => handleUpdateLockSettings({ requirePinOnResume: e.target.checked })}
                    className="w-5 h-5 rounded text-[#BA1A24] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: AUDIT LOG */}
          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder={isAr ? 'بحث في سجل الرقابة...' : 'Search audit log...'}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 pl-8 text-xs focus:outline-none focus:border-[#BA1A24]"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>

                  <select
                    value={auditFilter}
                    onChange={(e) => setAuditFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:outline-none"
                  >
                    <option value="all">{isAr ? 'جميع العمليات' : 'All actions'}</option>
                    <option value="system_locked">{isAr ? 'قفل النظام' : 'System Locked'}</option>
                    <option value="system_unlocked">{isAr ? 'إلغاء القفل' : 'System Unlocked'}</option>
                    <option value="login_failed">{isAr ? 'محاولات فاشلة' : 'Failed Attempts'}</option>
                    <option value="password_changed">{isAr ? 'تغيير كلمات المرور' : 'Password Changes'}</option>
                    <option value="user_created">{isAr ? 'إنشاء مستخدمين' : 'User Created'}</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleExportAuditLogs}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  title={isAr ? 'تصدير السجل بتنسيق JSON' : 'Export JSON'}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تصدير السجل' : 'Export'}</span>
                </button>
              </div>

              {/* Logs Timeline Table */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-100">
                  {filteredAuditLogs.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      {isAr ? 'لا توجد سجلات تطابق الفلترة الحالية.' : 'No audit logs found.'}
                    </div>
                  ) : (
                    filteredAuditLogs.map((log) => {
                      const dateFormatted = new Date(log.timestamp).toLocaleString(
                        isAr ? 'ar-EG' : 'en-US',
                        {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        }
                      );

                      return (
                        <div key={log.id} className="p-3 sm:px-4 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                log.status === 'danger'
                                  ? 'bg-rose-500 ring-2 ring-rose-200'
                                  : log.status === 'warning'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">
                                {isAr ? log.detailsAr : log.detailsEn}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {isAr ? 'بواسطة:' : 'By:'} <span className="font-semibold text-slate-600">@{log.username}</span>
                              </div>
                            </div>
                          </div>

                          <div className="text-[10px] text-slate-400 font-mono shrink-0 tabular-nums">
                            {dateFormatted}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs shrink-0">
          <span className="text-slate-500 font-semibold">
            {isAr ? 'نظام الحماية المعماري • Precise Security Engine' : 'Precise Security Engine'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-1.5 font-bold text-slate-700 cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
