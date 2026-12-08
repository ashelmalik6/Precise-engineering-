import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Delete,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Lang, SecuritySettings, SystemUser, ThemePalettePreset } from '../types';
import { extractUserFirstName } from '../utils/userGreeting';

interface LockScreenProps {
  users: SystemUser[];
  activeUserId: string;
  securitySettings: SecuritySettings;
  companyLogo: string;
  brandName: string;
  brandSubtitle: string;
  lang: Lang;
  themePreset?: ThemePalettePreset;
  isVaultEncrypted?: boolean;
  onUnlockVault?: (secret: string, selectedUserId: string) => Promise<boolean>;
  onUnlock: (userId: string) => void;
  onAuditLog: (action: 'system_unlocked' | 'login_failed', userId: string, detailsAr: string, status: 'success' | 'danger') => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  users,
  activeUserId,
  securitySettings,
  companyLogo: _companyLogo,
  brandName,
  brandSubtitle,
  lang,
  themePreset = 'twilight_horizon',
  isVaultEncrypted = false,
  onUnlockVault,
  onUnlock,
  onAuditLog,
}) => {
  const isAr = lang === 'ar';
  const [selectedUserId, setSelectedUserId] = useState<string>(activeUserId || users[0]?.id || '');
  const [pin, setPin] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [inputMode, setInputMode] = useState<'pin' | 'password'>(isVaultEncrypted ? 'password' : 'pin');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(0);
  const [showUserDropdown, setShowUserDropdown] = useState<boolean>(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState<boolean>(false);
  const [emergencyCode, setEmergencyCode] = useState<string>('');
  const [now, setNow] = useState<Date>(() => new Date());

  // Live Clock
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Lockout countdown
  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const interval = setInterval(() => {
      setLockoutRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  const activeUser = useMemo(() => {
    return users.find((u) => u.id === selectedUserId) || users[0];
  }, [users, selectedUserId]);

  const activeFirstName = useMemo(() => extractUserFirstName(activeUser), [activeUser]);

  const triggerShake = useCallback(() => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
  }, []);

  const handleSuccessfulUnlock = useCallback(
    (user: SystemUser) => {
      setFailedAttempts(0);
      setErrorMessage(null);
      setPin('');
      setPassword('');
      onAuditLog(
        'system_unlocked',
        user.id,
        `تم إلغاء قفل النظام وفتح الجلسة للمستخدم: ${user.displayName}`,
        'success'
      );
      onUnlock(user.id);
    },
    [onAuditLog, onUnlock]
  );

  const handleFailedAttempt = useCallback(
    (reason: string) => {
      triggerShake();
      const nextFail = failedAttempts + 1;
      setFailedAttempts(nextFail);
      setPin('');
      setPassword('');

      onAuditLog(
        'login_failed',
        activeUser?.id || 'unknown',
        `فشلت محاولة إلغاء قفل النظام (${reason}) - المحاولة رقم ${nextFail}`,
        'danger'
      );

      if (nextFail >= (securitySettings.failedAttemptsLimit || 5)) {
        const lockoutSec = (securitySettings.lockoutDurationMinutes || 5) * 60;
        setLockoutRemaining(lockoutSec);
        setErrorMessage(
          isAr
            ? `تم تجاوز الحد الأقصى للمحاولات الخاطئة. تم قفل الإدخال مؤقتاً لمدة ${securitySettings.lockoutDurationMinutes || 5} دقائق.`
            : `Maximum failed attempts reached. System temporarily locked for ${securitySettings.lockoutDurationMinutes || 5} minutes.`
        );
      } else {
        const remaining = (securitySettings.failedAttemptsLimit || 5) - nextFail;
        setErrorMessage(
          isAr
            ? `بيانات الدخول غير صحيحة. متبقي ${remaining} محاولات قبل القفل المؤقت.`
            : `Invalid credentials. ${remaining} attempts remaining before temporary lockout.`
        );
      }
    },
    [triggerShake, failedAttempts, onAuditLog, activeUser, securitySettings, isAr]
  );

  // Validate PIN or Password
  const handleSubmit = useCallback(async () => {
    if (lockoutRemaining > 0 || isDecrypting) return;
    if (!activeUser) return;

    const candidateSecret = inputMode === 'pin' ? pin : password;
    if (!candidateSecret) {
      setErrorMessage(
        inputMode === 'pin'
          ? isAr ? 'يرجى إدخال رمز المرور (PIN).' : 'Please enter PIN.'
          : isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter password.'
      );
      return;
    }

    if (isVaultEncrypted && onUnlockVault) {
      setIsDecrypting(true);
      try {
        const ok = await onUnlockVault(candidateSecret, activeUser.id);
        if (ok) {
          handleSuccessfulUnlock(activeUser);
        } else {
          handleFailedAttempt(
            inputMode === 'pin' ? 'فشل فك تشفير الخزنة برمز PIN' : 'فشل فك تشفير الخزنة بكلمة المرور'
          );
        }
      } finally {
        setIsDecrypting(false);
      }
      return;
    }

    if (inputMode === 'pin') {
      if (pin === activeUser.pinCode || pin === securitySettings.masterPin) {
        handleSuccessfulUnlock(activeUser);
      } else {
        handleFailedAttempt('رمز PIN خاطئ');
      }
    } else {
      if (
        (activeUser.password && password === activeUser.password) ||
        password === securitySettings.masterPassword
      ) {
        handleSuccessfulUnlock(activeUser);
      } else {
        handleFailedAttempt('كلمة مرور خاطئة');
      }
    }
  }, [
    lockoutRemaining,
    isDecrypting,
    activeUser,
    inputMode,
    pin,
    password,
    isVaultEncrypted,
    onUnlockVault,
    securitySettings,
    handleSuccessfulUnlock,
    handleFailedAttempt,
    isAr,
  ]);

  // Physical keyboard listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showEmergencyModal) return;
      if (lockoutRemaining > 0) return;

      if (inputMode === 'pin') {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          setPin((prev) => (prev.length < 6 ? prev + e.key : prev));
          setErrorMessage(null);
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          setPin((prev) => prev.slice(0, -1));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleSubmit();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setPin('');
        }
      } else {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSubmit();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inputMode, showEmergencyModal, lockoutRemaining, handleSubmit]);

  const handleKeypadDigit = (digit: string) => {
    if (lockoutRemaining > 0) return;
    setErrorMessage(null);
    setPin((prev) => (prev.length < 6 ? prev + digit : prev));
  };

  const handleKeypadBackspace = () => {
    if (lockoutRemaining > 0) return;
    setPin((prev) => prev.slice(0, -1));
  };

  const handleKeypadClear = () => {
    if (lockoutRemaining > 0) return;
    setPin('');
    setErrorMessage(null);
  };

  const handleEmergencyUnlock = async () => {
    if (isVaultEncrypted && onUnlockVault) {
      setIsDecrypting(true);
      try {
        const ok = await onUnlockVault(emergencyCode, users[0]?.id || 'usr_admin');
        if (ok) {
          const adminUser = users.find((u) => u.role === 'admin') || users[0];
          setShowEmergencyModal(false);
          setEmergencyCode('');
          setLockoutRemaining(0);
          handleSuccessfulUnlock(adminUser);
        } else {
          triggerShake();
          setErrorMessage(
            isAr ? 'رمز الطوارئ أو كلمة المرور الرئيسية غير صحيحة لفك التشفير.' : 'Invalid master emergency key.'
          );
        }
      } finally {
        setIsDecrypting(false);
      }
      return;
    }

    if (
      emergencyCode === securitySettings.masterPassword ||
      emergencyCode === securitySettings.masterPin
    ) {
      const adminUser = users.find((u) => u.role === 'admin') || users[0];
      setShowEmergencyModal(false);
      setEmergencyCode('');
      setLockoutRemaining(0);
      handleSuccessfulUnlock(adminUser);
    } else {
      triggerShake();
      setErrorMessage(
        isAr ? 'رمز الطوارئ أو كلمة المرور الرئيسية غير صحيحة.' : 'Invalid master emergency key.'
      );
    }
  };

  // Formatted date and time
  const timeStr = now.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const dateStr = now.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'شاشة قفل وتأمين النظام' : 'System Lock Screen'}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0f132b] text-white"
    >
      {/* Official System Theme Wallpaper Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden select-none">
        {themePreset === 'twilight_horizon' ? (
          <>
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-center bg-no-repeat bg-cover opacity-55 scale-105"
              style={{
                backgroundImage:
                  "url('/assets/aistudio/20260130_OHR.StMichaelsCornwall_EN-US0036057583_UHD_bing_ce052a82.jpg')",
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#131736]/72 via-[#1d234d]/58 to-[#0b0e22]/90" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_32%,rgba(245,166,59,0.22)_0%,transparent_55%)]" />
          </>
        ) : (
          <>
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-center bg-no-repeat bg-cover opacity-20 blur-md scale-105"
              style={{
                backgroundImage:
                  "url('/assets/aistudio/Gemini_Generated_Image_a2a81pa2a81pa2a8_5586d97c.jpg')",
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-center bg-no-repeat bg-contain opacity-30 sm:opacity-35"
              style={{
                backgroundImage:
                  "url('/assets/aistudio/Gemini_Generated_Image_a2a81pa2a81pa2a8_5586d97c.jpg')",
                maskImage: 'radial-gradient(ellipse 88% 72% at center, black 45%, transparent 96%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 88% 72% at center, black 45%, transparent 96%)',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#061325]/82 via-[#081a33]/70 to-[#050d1a]/92" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12)_0%,transparent_65%)]" />
          </>
        )}
      </div>

      <div className="relative z-10 min-h-full w-full flex flex-col items-center justify-center py-5 px-4">
        <main className="w-full max-w-md mx-auto my-auto flex flex-col items-center">
          {/* Brand & Security Header */}
          <div className="flex flex-col items-center text-center mb-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white p-2 border-2 border-white/50 shadow-2xl flex items-center justify-center overflow-hidden mb-2.5">
              <img
                src="/assets/aistudio/Gemini_Generated_Image_a2a81pa2a81pa2a8_5586d97c.jpg"
                alt={brandName}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <h1 dir="ltr" className="text-lg sm:text-xl font-black tracking-tight text-white drop-shadow-sm">
              {brandName}
            </h1>
            <p className="text-xs text-amber-200/90 font-medium mt-0.5">{brandSubtitle}</p>

            {/* Clock & Date */}
            <div className="mt-2.5 flex flex-col items-center">
              <div className="text-3xl sm:text-4xl font-black tracking-wider text-white tabular-nums drop-shadow-md">
                {timeStr}
              </div>
              <div className="text-xs text-slate-200/90 mt-1 font-semibold">{dateStr}</div>
            </div>
          </div>

          {/* Lock Status Card */}
          <div
            className={`w-full rounded-2xl bg-[#131836]/86 border border-white/20 p-5 shadow-2xl backdrop-blur-md transition-transform ${
              isShaking ? 'animate-shake' : ''
            }`}
          >
          {isVaultEncrypted && (
            <div className="mb-4 rounded-xl bg-emerald-500/12 border border-emerald-400/30 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <span>
                {isAr
                  ? 'بيانات النظام مشفرة (AES-256-GCM) في التخزين المحلي — أدخل كلمة المرور أو الرمز لفك التشفير.'
                  : 'Local storage is AES-256-GCM encrypted. Enter password or PIN to decrypt.'}
              </span>
            </div>
          )}

          {/* Active User Switcher Header */}
          <div className="relative mb-5">
            <button
              type="button"
              onClick={() => setShowUserDropdown(!showUserDropdown)}
              disabled={lockoutRemaining > 0}
              className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition cursor-pointer text-right"
              title={isAr ? 'تبديل المستخدم' : 'Switch User'}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-sm shrink-0 shadow-sm ring-2 ring-white/25"
                  style={{ backgroundColor: activeUser?.avatarColor || '#BA1A24' }}
                >
                  {activeUser?.displayName?.slice(0, 2) || 'PE'}
                </div>
                <div className="min-w-0 text-right">
                  <div className="text-sm font-bold text-white truncate">
                    {activeUser?.displayName}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
                    <span>
                      {activeUser?.role === 'admin'
                        ? isAr
                          ? 'مدير النظام (كامل الصلاحيات)'
                          : 'Admin'
                        : activeUser?.role === 'site_engineer'
                        ? isAr
                          ? 'مهندس الموقع والتنفيذ'
                          : 'Site Engineer'
                        : isAr
                        ? 'محاسب مالي'
                        : 'Accountant'}
                    </span>
                  </div>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* Dropdown of available users */}
            {showUserDropdown && (
              <div className="absolute top-full right-0 left-0 mt-2 z-20 rounded-xl bg-[#1a202c] border border-white/20 shadow-2xl p-1.5 space-y-1">
                <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 border-b border-white/10">
                  {isAr ? 'اختر حساب المستخدم لفتح القفل:' : 'Select user to unlock:'}
                </div>
                {users
                  .filter((u) => u.isActive)
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUserId(u.id);
                        setShowUserDropdown(false);
                        setPin('');
                        setPassword('');
                        setErrorMessage(null);
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        u.id === activeUser?.id
                          ? 'bg-[#BA1A24]/30 text-white border border-[#BA1A24]/50'
                          : 'hover:bg-white/10 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: u.avatarColor }}
                        />
                        <span>{u.displayName}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">@{u.username}</span>
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Personalized Account Greeting Banner */}
          {activeFirstName && (
            <div
              data-testid="lockscreen-user-greeting"
              className="mb-4 rounded-xl bg-sky-500/10 border border-sky-300/20 px-3 py-2 text-center text-xs font-extrabold text-sky-100"
            >
              {isAr
                ? `مرحباً ${activeFirstName} — أدخل رمز الدخول لفتح الحساب`
                : `Welcome ${activeFirstName} — Enter credentials to unlock`}
            </div>
          )}

          {/* Lockout Warning Banner */}
          {lockoutRemaining > 0 ? (
            <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-center my-4">
              <ShieldAlert className="w-8 h-8 text-rose-400 mx-auto mb-2 animate-bounce" />
              <div className="text-sm font-bold text-rose-200">
                {isAr ? 'تم قفل النظام مؤقتاً لحمايته' : 'System Temporarily Locked'}
              </div>
              <div className="text-xs text-rose-300/90 mt-1">
                {isAr
                  ? 'يرجى الانتظار حتى انتهاء الوقت أو استخدام مفتاح الطوارئ الرئيسي.'
                  : 'Please wait for the timer or use emergency master unlock.'}
              </div>
              <div className="text-2xl font-black text-white mt-3 tabular-nums font-mono">
                {Math.floor(lockoutRemaining / 60)}:
                {String(lockoutRemaining % 60).padStart(2, '0')}
              </div>
            </div>
          ) : (
            <>
              {/* Input Mode Toggle (PIN vs Password) */}
              <div className="flex items-center justify-center gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('pin');
                    setErrorMessage(null);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    inputMode === 'pin'
                      ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                      : 'bg-white/5 text-slate-300 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isAr ? 'رمز PIN السريع' : 'PIN Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('password');
                    setErrorMessage(null);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    inputMode === 'password'
                      ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                      : 'bg-white/5 text-slate-300 hover:text-white'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isAr ? 'كلمة المرور' : 'Password'}</span>
                </button>
              </div>

              {/* Error Message */}
              {errorMessage && (
                <div className="mb-4 p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {inputMode === 'pin' ? (
                /* PIN Visual Dots + Numeric Keypad */
                <div className="space-y-4">
                  {/* PIN Dots Display */}
                  <div className="flex items-center justify-center gap-3 py-2">
                    {[0, 1, 2, 3].map((index) => {
                      const filled = pin.length > index;
                      return (
                        <div
                          key={index}
                          className={`w-4 h-4 rounded-full transition-all duration-150 ${
                            filled
                              ? 'bg-[var(--accent-primary)] scale-125 shadow-[0_0_12px_var(--brand-gold)]'
                              : 'bg-white/15 border border-white/20'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* 10-Key Pad */}
                  <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        onClick={() => handleKeypadDigit(digit)}
                        className="h-12 rounded-xl bg-white/8 hover:bg-white/18 active:scale-95 border border-white/10 text-lg font-black text-white transition flex items-center justify-center cursor-pointer shadow-sm"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleKeypadClear}
                      className="h-12 rounded-xl bg-white/5 hover:bg-white/12 active:scale-95 border border-white/10 text-xs font-bold text-slate-300 transition flex items-center justify-center cursor-pointer"
                      title={isAr ? 'مسح' : 'Clear'}
                    >
                      {isAr ? 'مسح' : 'Clear'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeypadDigit('0')}
                      className="h-12 rounded-xl bg-white/8 hover:bg-white/18 active:scale-95 border border-white/10 text-lg font-black text-white transition flex items-center justify-center cursor-pointer shadow-sm"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={handleKeypadBackspace}
                      className="h-12 rounded-xl bg-white/5 hover:bg-white/12 active:scale-95 border border-white/10 text-slate-300 transition flex items-center justify-center cursor-pointer"
                      title={isAr ? 'حذف رقم' : 'Backspace'}
                    >
                      <Delete className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Submit PIN button */}
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={pin.length < 4}
                    data-testid="unlock-submit-pin-btn"
                    className="w-full mt-2 py-3 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed font-black text-sm text-white shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isAr ? 'فتح قفل النظام' : 'Unlock System'}</span>
                  </button>
                </div>
              ) : (
                /* Password Input Form */
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSubmit();
                  }}
                  className="space-y-3"
                >
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder={isAr ? 'أدخل كلمة المرور...' : 'Enter password...'}
                      autoFocus
                      data-testid="unlock-password-input"
                      className="w-full rounded-xl bg-white/10 border border-white/20 px-4 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[var(--brand-gold)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      title={showPassword ? 'إخفاء' : 'إظهار'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    data-testid="unlock-submit-password-btn"
                    className="w-full py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] font-black text-sm text-white shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isAr ? 'تسجيل الدخول وفتح القفل' : 'Unlock System'}</span>
                  </button>
                </form>
              )}
            </>
          )}

          {/* Footer Assistance & Master Unlock */}
          <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
            <button
              type="button"
              onClick={() => setShowEmergencyModal(true)}
              className="hover:text-amber-300 transition underline underline-offset-2 cursor-pointer flex items-center gap-1"
            >
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>{isAr ? 'رمز الطوارئ الرئيسي' : 'Master Emergency Unlock'}</span>
            </button>
            <span className="text-[11px] text-slate-500 font-mono">
              Precise Sec v2.6
            </span>
          </div>
        </div>
      </main>
      </div>

      {/* Emergency Master Unlock Modal */}
      {showEmergencyModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1e232d] border border-amber-500/40 p-5 shadow-2xl text-right">
            <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 mx-auto mb-3">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-white text-center">
              {isAr ? 'فك القفل بالرمز الرئيسي للطوارئ' : 'Emergency Master Unlock'}
            </h3>
            <p className="text-xs text-slate-300 text-center mt-1 leading-relaxed">
              {isAr
                ? 'أدخل كلمة المرور الرئيسية لمدير النظام أو رمز الطوارئ العام لإلغاء القفل فوراً.'
                : 'Enter Master Admin Password or emergency PIN to unlock.'}
            </p>

            <div className="mt-4">
              <input
                type="password"
                value={emergencyCode}
                onChange={(e) => setEmergencyCode(e.target.value)}
                placeholder={isAr ? 'رمز الطوارئ أو كلمة المرور الرئيسية...' : 'Master key...'}
                autoFocus
                className="w-full rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-400 text-center font-mono"
              />
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowEmergencyModal(false);
                  setEmergencyCode('');
                }}
                className="rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 px-4 py-1.5 text-xs font-bold text-slate-300 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleEmergencyUnlock}
                className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-1.5 text-xs font-black text-black cursor-pointer shadow-md"
              >
                {isAr ? 'تأكيد وإلغاء القفل' : 'Unlock Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
