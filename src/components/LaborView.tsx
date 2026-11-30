import React, { useRef, useState } from 'react';
import { CheckCheck, Download, FilePlus2, HardHat, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { TRADES } from '../data/defaults';
import type { AppState, AttendanceRecord, Shift, TabId, Worker } from '../types';
import {
  attendanceCost,
  downloadCSV,
  formatEGP,
  getEgyptDateISO,
  projectManDays,
  projectWorkingDays,
} from '../utils/calculations';
import { uid } from '../utils/fileHelpers';
import { AccountingCycleBar } from './AccountingCycleBar';

interface LaborViewProps {
  state: AppState;
  onAddWorker: (worker: Worker) => void;
  onUpdateWorker: (id: string, patch: Partial<Worker>) => void;
  onDeleteWorker: (id: string) => void;
  onAddShift: (shift: Shift) => void;
  onUpsertAttendance: (record: AttendanceRecord) => void;
  onMarkAllPresent: (date: string, projectId: string) => void;
  onNavigate: (tab: TabId) => void;
  onPushToInvoice: (desc: string, unit: string, qty: number, price: number) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const LaborView: React.FC<LaborViewProps> = ({
  state,
  onAddWorker,
  onUpdateWorker,
  onDeleteWorker,
  onAddShift,
  onUpsertAttendance,
  onMarkAllPresent,
  onNavigate,
  onPushToInvoice,
  onToast,
}) => {
  const { workers, shifts, attendance, projects, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const workerFormRef = useRef<HTMLFormElement | null>(null);
  const [attDate, setAttDate] = useState(getEgyptDateISO());
  const [attProject, setAttProject] = useState(projects[0]?.id || '');

  // New / Edit worker form
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [wName, setWName] = useState('');
  const [wTrade, setWTrade] = useState(TRADES[0].ar);
  const [wPhone, setWPhone] = useState('');
  const [wRate, setWRate] = useState('500');
  const [wShift, setWShift] = useState(shifts[0]?.id || 'sh_day');
  const [wCorrectionNote, setWCorrectionNote] = useState('');

  // New shift form
  const [sName, setSName] = useState('');
  const [sPremium, setSPremium] = useState('15');

  const resetWorkerForm = () => {
    setEditingWorkerId(null);
    setWName('');
    setWTrade(TRADES[0].ar);
    setWPhone('');
    setWRate('500');
    setWShift(shifts[0]?.id || 'sh_day');
    setWCorrectionNote('');
  };

  const handleStartEditWorker = (w: Worker) => {
    setEditingWorkerId(w.id);
    setWName(w.name);
    setWTrade(w.trade);
    setWPhone(w.phone || '');
    setWRate(String(w.dailyRate));
    setWShift(w.defaultShiftId || shifts[0]?.id || 'sh_day');
    setWCorrectionNote(w.correctionNote || '');
    window.setTimeout(() => {
      workerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleSaveWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(wRate);
    if (!wName.trim() || !Number.isFinite(rate) || rate <= 0) {
      onToast(isAr ? 'أدخل اسم العامل واليومية بشكل صحيح.' : 'Enter worker name and valid daily rate.', 'error');
      return;
    }
    if (editingWorkerId) {
      onUpdateWorker(editingWorkerId, {
        name: wName.trim(),
        trade: wTrade,
        phone: wPhone.trim(),
        dailyRate: rate,
        defaultShiftId: wShift,
        updatedAt: Date.now(),
        correctionNote: wCorrectionNote.trim() || undefined,
      });
      resetWorkerForm();
      return;
    }
    onAddWorker({
      id: uid('wrk'),
      name: wName.trim(),
      trade: wTrade,
      phone: wPhone.trim(),
      dailyRate: rate,
      defaultShiftId: wShift,
    });
    resetWorkerForm();
  };

  const handleAddShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;
    onAddShift({
      id: uid('sh'),
      nameAr: sName.trim(),
      nameEn: sName.trim(),
      startTime: '08:00',
      endTime: '16:00',
      hours: 8,
      premiumPct: Math.max(0, Number(sPremium) || 0),
    });
    setSName('');
  };

  const workerMap = new Map(workers.map((w) => [w.id, w]));
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));

  const totalWagesAll = attendance.reduce(
    (s, a) => s + attendanceCost(a, workerMap.get(a.workerId), shiftMap.get(a.shiftId)),
    0
  );
  const totalManDays = projectManDays('', attendance);
  const totalWorkingDays = projectWorkingDays('', attendance);

  const dayTotal = workers.reduce((sum, w) => {
    const rec = attendance.find(
      (a) => a.date === attDate && a.workerId === w.id && (!attProject || a.projectId === attProject)
    );
    if (!rec) return sum;
    return sum + attendanceCost(rec, w, shiftMap.get(rec.shiftId));
  }, 0);

  return (
    <div className="space-y-5">
      {/* Accounting Cycle Funding Guard */}
      <AccountingCycleBar
        state={state}
        variant="guard"
        activeStep="labor"
        projectId={attProject}
        onNavigate={onNavigate}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">{isAr ? 'عدد العمال والفنيين' : 'Total Workforce'}</div>
          <div className="text-xl font-black text-[#0b2242] mt-1 tabular-nums">{workers.length}</div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">{isAr ? 'إجمالي أيام العمل (Man-Days)' : 'Total Man-Days'}</div>
          <div className="text-xl font-black text-[#1e4e8c] mt-1 tabular-nums">{totalManDays}</div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold text-slate-500">{isAr ? 'أيام التشغيل الفعلية بالمواقع' : 'Active Site Days'}</div>
          <div className="text-xl font-black text-indigo-700 mt-1 tabular-nums">{totalWorkingDays}</div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-500">{isAr ? 'إجمالي الأجور المستحقة' : 'Total Labor Wages'}</div>
            <div className="text-lg font-black text-emerald-700 mt-1 tabular-nums">{formatEGP(totalWagesAll, lang)}</div>
          </div>
          <button
            type="button"
            onClick={() =>
              onPushToInvoice(
                isAr ? `أجور العمالة والورديات (${totalManDays} يوم عمل)` : `Site Labor & Shifts (${totalManDays} Man-Days)`,
                isAr ? 'مقطوعية' : 'LS',
                1,
                totalWagesAll
              )
            }
            title={isAr ? 'ترحيل إجمالي الأجور للفاتورة' : 'Push labor total to Invoice'}
            className="rounded-lg bg-[#0b2242] text-white p-2 hover:bg-[#1e4e8c] cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Daily Attendance & Shifts Sheet */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#0b2242] flex items-center gap-2">
              <HardHat className="w-5 h-5 text-[#1e4e8c]" />
              <span>{isAr ? 'كشف الحضور والورديات اليومي وحساب الأجر الإضافي' : 'Daily Attendance, Shifts & Overtime Sheet'}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {isAr
                ? `إجمالي أجور يوم ${attDate}: ${formatEGP(dayTotal, lang)} (الإضافي × 1.5 ساعة + بدل الوردية)`
                : `Total wages for ${attDate}: ${formatEGP(dayTotal, lang)} (1.5x OT + Shift Premium)`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label={isAr ? 'تاريخ كشف الحضور' : 'Attendance Date'}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
              value={attDate}
              onChange={(e) => setAttDate(e.target.value)}
            />
            <select
              aria-label={isAr ? 'مشروع الحضور' : 'Attendance Project'}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
              value={attProject}
              onChange={(e) => setAttProject(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onMarkAllPresent(attDate, attProject || projects[0]?.id || '')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{isAr ? 'تحضير الجميع' : 'Mark All Present'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  `Precise_Labor_${attDate}.csv`,
                  ['Date', 'Worker', 'Trade', 'Project', 'Shift', 'Present', 'Hours', 'OT Hours', 'Wage (EGP)'],
                  attendance.map((a) => {
                    const w = workerMap.get(a.workerId);
                    const s = shiftMap.get(a.shiftId);
                    return [
                      a.date,
                      w?.name || '',
                      w?.trade || '',
                      projects.find((p) => p.id === a.projectId)?.name || '',
                      s ? (isAr ? s.nameAr : s.nameEn) : '',
                      a.present ? 'Yes' : 'No',
                      a.hours,
                      a.overtimeHours,
                      attendanceCost(a, w, s),
                    ];
                  })
                )
              }
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 border-y border-slate-200 text-slate-600 font-extrabold">
              <tr>
                <th className="p-2.5 text-start">{isAr ? 'العامل والحرفة' : 'Worker & Trade'}</th>
                <th className="p-2.5 text-center">{isAr ? 'حاضر' : 'Present'}</th>
                <th className="p-2.5 text-start">{isAr ? 'الوردية' : 'Shift'}</th>
                <th className="p-2.5 text-center">{isAr ? 'ساعات' : 'Hrs'}</th>
                <th className="p-2.5 text-center">{isAr ? 'إضافي (1.5x)' : 'OT (1.5x)'}</th>
                <th className="p-2.5 text-start">{isAr ? 'أجر اليوم' : 'Day Wage'}</th>
                <th className="p-2.5 text-center">{isAr ? 'أيامه (Man-Days)' : 'Man-Days'}</th>
                <th className="p-2.5 text-center">{isAr ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {workers.map((w) => {
                const existing = attendance.find(
                  (a) => a.date === attDate && a.workerId === w.id && a.projectId === (attProject || projects[0]?.id || '')
                );
                const rec: AttendanceRecord = existing || {
                  id: `att_${attDate}_${w.id}_${attProject || projects[0]?.id || 'p'}`,
                  date: attDate,
                  projectId: attProject || projects[0]?.id || '',
                  workerId: w.id,
                  shiftId: w.defaultShiftId || shifts[0]?.id || 'sh_day',
                  present: false,
                  hours: 8,
                  overtimeHours: 0,
                };
                const shift = shiftMap.get(rec.shiftId);
                const wage = attendanceCost(rec, w, shift);
                const workerDays = attendance.filter((a) => a.workerId === w.id && a.present).length;

                return (
                  <tr key={w.id} className={rec.present ? 'bg-emerald-50/35' : ''}>
                    <td className="p-2.5">
                      <div className="font-bold text-[#0b2242]">{w.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {w.trade} • {formatEGP(w.dailyRate, lang)}/{isAr ? 'يوم' : 'day'}
                      </div>
                    </td>
                    <td className="p-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={`${isAr ? 'حضور' : 'Present'} ${w.name}`}
                        checked={rec.present}
                        onChange={(e) => onUpsertAttendance({ ...rec, present: e.target.checked })}
                        className="w-4 h-4 accent-emerald-600 cursor-pointer"
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        aria-label={`${isAr ? 'وردية' : 'Shift'} ${w.name}`}
                        value={rec.shiftId}
                        onChange={(e) => onUpsertAttendance({ ...rec, shiftId: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold"
                      >
                        {shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {isAr ? s.nameAr : s.nameEn}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5 text-center">
                      <input
                        type="number"
                        min="0"
                        max="16"
                        step="0.5"
                        value={rec.hours}
                        onChange={(e) => onUpsertAttendance({ ...rec, hours: Number(e.target.value) || 0 })}
                        className="w-14 rounded-lg border border-slate-300 px-1.5 py-1 text-center tabular-nums"
                      />
                    </td>
                    <td className="p-2.5 text-center">
                      <input
                        type="number"
                        min="0"
                        max="12"
                        step="0.5"
                        value={rec.overtimeHours}
                        onChange={(e) => onUpsertAttendance({ ...rec, overtimeHours: Number(e.target.value) || 0 })}
                        className="w-14 rounded-lg border border-slate-300 px-1.5 py-1 text-center tabular-nums"
                      />
                    </td>
                    <td className="p-2.5 font-black text-[#0b2242] tabular-nums whitespace-nowrap">
                      {formatEGP(wage, lang)}
                    </td>
                    <td className="p-2.5 text-center font-extrabold text-[#1e4e8c] tabular-nums">
                      {workerDays}
                    </td>
                    <td className="p-2.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`edit-worker-${w.id}`}
                          onClick={() => handleStartEditWorker(w)}
                          aria-label={`${isAr ? 'تعديل العامل' : 'Edit worker'} ${w.name}`}
                          className="rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2 py-1 text-[11px] font-extrabold text-amber-900 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{isAr ? 'تعديل' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWorker(w.id)}
                          aria-label={`${isAr ? 'حذف العامل' : 'Delete worker'} ${w.name}`}
                          className="rounded-lg p-1 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Worker + Add Shift Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          ref={workerFormRef}
          onSubmit={handleSaveWorker}
          className={`lg:col-span-8 rounded-2xl bg-white border p-4 shadow-sm space-y-3 ${
            editingWorkerId ? 'border-amber-400 ring-2 ring-amber-200/70' : 'border-slate-200'
          }`}
        >
          {editingWorkerId && (
            <div
              data-testid="worker-edit-banner"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <span className="font-black text-amber-950 flex items-center gap-1.5">
                <Pencil className="w-3.5 h-3.5 text-amber-700" />
                {isAr ? 'وضع التعديل والتصحيح — بيانات العامل واليومية' : 'Edit & Correction Mode — Worker Details & Daily Rate'}
              </span>
              <button type="button" onClick={resetWorkerForm} className="font-extrabold text-amber-900 hover:underline cursor-pointer">
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}
          <h3 className="text-sm font-black text-[#0b2242] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#1e4e8c]" />
            <span>
              {editingWorkerId
                ? isAr
                  ? 'تعديل بيانات العامل / الصنايعي'
                  : 'Edit Worker / Technician'
                : isAr
                  ? 'إضافة عامل / صنايعي جديد'
                  : 'Add Worker / Technician'}
            </span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input type="text" id="worker-name" className="form-input" placeholder={isAr ? 'الاسم *' : 'Name *'} value={wName} onChange={(e) => setWName(e.target.value)} required />
            <select id="worker-trade" className="form-input" value={wTrade} onChange={(e) => setWTrade(e.target.value)}>
              {TRADES.map((t) => (
                <option key={t.en} value={isAr ? t.ar : t.en}>{isAr ? t.ar : t.en}</option>
              ))}
            </select>
            <input type="number" id="worker-rate" min="50" className="form-input tabular-nums" placeholder={isAr ? 'اليومية (ج.م)' : 'Daily Rate'} value={wRate} onChange={(e) => setWRate(e.target.value)} required />
            <select id="worker-shift" className="form-input" value={wShift} onChange={(e) => setWShift(e.target.value)}>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>{isAr ? s.nameAr : s.nameEn}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <input type="tel" id="worker-phone" className="form-input max-w-[200px]" placeholder={isAr ? 'رقم الهاتف (اختياري)' : 'Phone (optional)'} value={wPhone} onChange={(e) => setWPhone(e.target.value)} />
              {editingWorkerId && (
                <input
                  type="text"
                  id="worker-correction-note"
                  className="form-input flex-1 min-w-[180px]"
                  placeholder={isAr ? 'سبب التعديل (مثال: تعديل اليومية)' : 'Correction note'}
                  value={wCorrectionNote}
                  onChange={(e) => setWCorrectionNote(e.target.value)}
                />
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {editingWorkerId && (
                <button
                  type="button"
                  onClick={resetWorkerForm}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              )}
              <button
                type="submit"
                data-testid="worker-submit-btn"
                className={`inline-flex items-center gap-1 rounded-xl text-white px-4 py-2 text-xs font-extrabold cursor-pointer ${
                  editingWorkerId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#0b2242] hover:bg-[#1e4e8c]'
                }`}
              >
                {editingWorkerId ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{editingWorkerId ? (isAr ? 'حفظ التعديل' : 'Save Edit') : isAr ? 'إضافة عامل' : 'Add Worker'}</span>
              </button>
            </div>
          </div>
        </form>

        <form onSubmit={handleAddShift} className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-black text-[#0b2242]">
            {isAr ? 'إضافة وردية عمل جديدة' : 'Add Custom Shift'}
          </h3>
          <input type="text" className="form-input" placeholder={isAr ? 'اسم الوردية (مثال: طوارئ +30%)' : 'Shift Name'} value={sName} onChange={(e) => setSName(e.target.value)} required />
          <div className="flex items-center gap-2">
            <input type="number" min="0" max="100" className="form-input tabular-nums" placeholder={isAr ? 'بدل الوردية %' : 'Premium %'} value={sPremium} onChange={(e) => setSPremium(e.target.value)} />
            <button type="submit" className="rounded-xl bg-[#1e4e8c] text-white px-4 py-2 text-xs font-extrabold shrink-0 cursor-pointer">
              {isAr ? 'حفظ' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
