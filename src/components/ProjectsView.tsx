import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { ProjectNotesModal } from './ProjectNotesModal';
import type { AppState, Project, TabId } from '../types';
import {
  calculateProjectFinancials,
  evaluateProjectPerformance,
  formatEGP,
  formatLiveDuration,
  getEgyptDateISO,
} from '../utils/calculations';
import { uid } from '../utils/fileHelpers';

interface ProjectsViewProps {
  state: AppState;
  nowMs: number;
  onAddProject: (project: Project) => void;
  onUpdateProject: (id: string, patch: Partial<Project>) => void;
  onDeleteProject: (id: string) => void;
  onNavigate: (tab: TabId) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  state,
  nowMs,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onNavigate,
}) => {
  const { projects, purchases, attendance, workers, shifts, expenses, payments, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const formRef = useRef<HTMLFormElement | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | Project['status']>('all');
  const [mapPreviewId, setMapPreviewId] = useState<string | null>(null);
  const [notesProject, setNotesProject] = useState<Project | null>(null);

  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [location, setLocation] = useState('');
  const [budget, setBudget] = useState('');
  const [startDate, setStartDate] = useState(getEgyptDateISO());
  const [status, setStatus] = useState<Project['status']>('active');
  const [notes, setNotes] = useState('');
  const [correctionNote, setCorrectionNote] = useState('');
  const [formError, setFormError] = useState('');

  const resetForm = () => {
    setEditingProjectId(null);
    setName('');
    setClient('');
    setLocation('');
    setBudget('');
    setStartDate(getEgyptDateISO());
    setStatus('active');
    setNotes('');
    setCorrectionNote('');
    setFormError('');
    setShowForm(false);
  };

  const handleStartEdit = (project: Project) => {
    setEditingProjectId(project.id);
    setName(project.name);
    setClient(project.client);
    setLocation(project.location);
    setBudget(String(project.budget));
    setStartDate(project.startDate || getEgyptDateISO());
    setStatus(project.status);
    setNotes(project.notes || '');
    setCorrectionNote(project.correctionNote || '');
    setFormError('');
    setShowForm(true);
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !client.trim()) {
      setFormError(isAr ? 'يرجى إدخال اسم المشروع واسم العميل.' : 'Please enter project name and client name.');
      return;
    }
    const parsedBudget = Number(budget) || 0;
    const parsedStart = startDate ? new Date(`${startDate}T08:00:00`).getTime() : Date.now();
    const startTs = Number.isFinite(parsedStart) ? parsedStart : Date.now();

    if (editingProjectId) {
      onUpdateProject(editingProjectId, {
        name: name.trim(),
        client: client.trim(),
        location: location.trim() || (isAr ? 'القاهرة' : 'Cairo'),
        budget: Math.max(0, parsedBudget),
        startDate: startDate || getEgyptDateISO(),
        startTimestamp: startTs,
        status,
        endDate: status === 'completed' ? getEgyptDateISO() : '',
        endTimestamp: status === 'completed' ? Date.now() : null,
        notes: notes.trim(),
        updatedAt: Date.now(),
        correctionNote: correctionNote.trim() || undefined,
      });
      resetForm();
      return;
    }

    const newProject: Project = {
      id: uid('prj'),
      name: name.trim(),
      client: client.trim(),
      location: location.trim() || (isAr ? 'القاهرة' : 'Cairo'),
      budget: Math.max(0, parsedBudget),
      startDate: startDate || getEgyptDateISO(),
      startTimestamp: startTs,
      endDate: status === 'completed' ? getEgyptDateISO() : '',
      endTimestamp: status === 'completed' ? Date.now() : null,
      status,
      progress: status === 'completed' ? 100 : 0,
      notes: notes.trim(),
      createdAt: Date.now(),
    };

    onAddProject(newProject);
    resetForm();
  };

  const finishProjectNow = (project: Project) => {
    onUpdateProject(project.id, {
      status: 'completed',
      progress: 100,
      endDate: getEgyptDateISO(),
      endTimestamp: Date.now(),
    });
  };

  const reopenProject = (project: Project) => {
    onUpdateProject(project.id, {
      status: 'active',
      endDate: '',
      endTimestamp: null,
    });
  };

  const filtered = projects.filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter));

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-[#1e4e8c]" />
            <span>{isAr ? 'إدارة المشروعات والعداد المباشر وتقييم الأداء' : 'Projects, Live Timers & KPI Evaluation'}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? 'عداد مباشر بالثانية من أول يوم عمل حتى التسليم النهائي مع مؤشر تقييم الأداء الهندسي والمالي'
              : 'Live second-by-second execution timer from Day 1 until completion with automated KPI scoring'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={isAr ? 'تصفية حالة المشروع' : 'Filter project status'}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | Project['status'])}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
          >
            <option value="all">{isAr ? 'جميع المشروعات' : 'All Projects'}</option>
            <option value="active">{isAr ? 'جاري التنفيذ' : 'Active'}</option>
            <option value="planning">{isAr ? 'تخطيط وتصميم' : 'Planning'}</option>
            <option value="hold">{isAr ? 'متوقف مؤقتاً' : 'On Hold'}</option>
            <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
          </select>

          <button
            type="button"
            onClick={() => {
              if (editingProjectId) {
                resetForm();
                return;
              }
              setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs sm:text-sm font-extrabold transition cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {editingProjectId
                ? isAr
                  ? 'إلغاء التعديل'
                  : 'Cancel Edit'
                : showForm
                  ? isAr
                    ? 'إغلاق النموذج'
                    : 'Close Form'
                  : isAr
                    ? 'إضافة مشروع جديد'
                    : 'Add Project'}
            </span>
          </button>
        </div>
      </div>

      {/* Add / Edit Project Form */}
      {showForm && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className={`rounded-2xl bg-white border-2 p-5 shadow-sm space-y-4 ${
            editingProjectId ? 'border-amber-400 ring-2 ring-amber-200/70' : 'border-[#2b6bb0]/30'
          }`}
        >
          {editingProjectId && (
            <div
              data-testid="project-edit-banner"
              className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="font-black text-amber-950 flex items-center gap-1.5">
                <Pencil className="w-4 h-4 text-amber-700" />
                <span>{isAr ? 'وضع التعديل والتصحيح — بيانات وميزانية المشروع' : 'Edit & Correction Mode — Project Details & Budget'}</span>
              </div>
              <button type="button" onClick={resetForm} className="font-extrabold text-amber-900 hover:underline cursor-pointer">
                {isAr ? 'إلغاء التعديل' : 'Cancel Edit'}
              </button>
            </div>
          )}
          <h3 className="text-sm font-black text-[#0b2242]">
            {editingProjectId
              ? isAr
                ? 'تعديل وتصحيح بيانات المشروع'
                : 'Edit & Correct Engineering Project'
              : isAr
                ? 'بيانات المشروع الهندسي الجديد'
                : 'New Engineering Project Details'}
          </h3>
          {formError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="form-label" htmlFor="prj-name">
                {isAr ? 'اسم المشروع *' : 'Project Name *'}
              </label>
              <input
                id="prj-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isAr ? 'مثال: فيلا سكنية — العاصمة الإدارية' : 'e.g. Residential Villa — New Capital'}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="prj-client">
                {isAr ? 'اسم المالك / العميل *' : 'Client / Owner Name *'}
              </label>
              <input
                id="prj-client"
                type="text"
                className="form-input"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder={isAr ? 'اسم العميل' : 'Client name'}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="prj-location">
                {isAr ? 'موقع المشروع (للخريطة)' : 'Site Location (Google Maps)'}
              </label>
              <input
                id="prj-location"
                type="text"
                className="form-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={isAr ? 'التجمع الخامس، القاهرة الجديدة' : 'Fifth Settlement, New Cairo'}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="prj-budget">
                {isAr ? 'الميزانية التقديرية (ج.م)' : 'Contract Budget (EGP)'}
              </label>
              <input
                id="prj-budget"
                type="number"
                min="0"
                step="100"
                className="form-input tabular-nums"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="1500000"
              />
            </div>
            <div>
              <label className="form-label" htmlFor="prj-start">
                {isAr ? 'أول يوم عمل (بداية العداد)' : 'Start Date (Timer Origin)'}
              </label>
              <input
                id="prj-start"
                type="date"
                className="form-input tabular-nums"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="prj-status">
                {isAr ? 'حالة المشروع' : 'Status'}
              </label>
              <select
                id="prj-status"
                className="form-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as Project['status'])}
              >
                <option value="active">{isAr ? 'جاري التنفيذ' : 'Active'}</option>
                <option value="planning">{isAr ? 'تخطيط وتصميم' : 'Planning'}</option>
                <option value="hold">{isAr ? 'متوقف مؤقتاً' : 'On Hold'}</option>
                <option value="completed">{isAr ? 'مكتمل' : 'Completed'}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="form-label" htmlFor="prj-notes">
                {isAr ? 'نطاق الأعمال والملاحظات الهندسية' : 'Scope of Works & Notes'}
              </label>
              <textarea
                id="prj-notes"
                rows={2}
                className="form-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            {editingProjectId && (
              <div>
                <label className="form-label" htmlFor="prj-correction-note">
                  {isAr ? 'سبب التعديل / ملاحظة التصحيح' : 'Correction Reason / Audit Note'}
                </label>
                <textarea
                  id="prj-correction-note"
                  rows={2}
                  className="form-input"
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder={isAr ? 'مثال: تعديل قيمة الميزانية بعد الملحق التعاقدي' : 'e.g. Budget revised per contract addendum'}
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              data-testid="project-submit-btn"
              className={`rounded-xl text-white px-5 py-2 text-xs font-extrabold transition cursor-pointer ${
                editingProjectId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#1e4e8c] hover:bg-[#0b2242]'
              }`}
            >
              {editingProjectId
                ? isAr
                  ? 'حفظ التعديل والتصحيح'
                  : 'Save Correction'
                : isAr
                  ? 'حفظ المشروع وبدء العداد'
                  : 'Save Project & Start Timer'}
            </button>
          </div>
        </form>
      )}

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          {isAr ? 'لا توجد مشروعات مطابقة للتصفية الحالية.' : 'No projects match the selected filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((project) => {
            const fin = calculateProjectFinancials(
              project.id,
              project.budget,
              purchases,
              attendance,
              workers,
              shifts,
              expenses,
              payments
            );
            const perf = evaluateProjectPerformance(project, fin.totalSpent);
            const live = formatLiveDuration(project.startTimestamp, project.endTimestamp, nowMs, lang);
            const isMapOpen = mapPreviewId === project.id;

            return (
              <article
                key={project.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  {/* Card Top Header */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-black text-[#0b2242]">{project.name}</h3>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                            project.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : project.status === 'hold'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-sky-100 text-[#1e4e8c]'
                          }`}
                        >
                          {project.status === 'completed'
                            ? isAr
                              ? 'مكتمل'
                              : 'Completed'
                            : project.status === 'hold'
                              ? isAr
                                ? 'متوقف'
                                : 'On Hold'
                              : project.status === 'planning'
                                ? isAr
                                  ? 'تخطيط'
                                  : 'Planning'
                                : isAr
                                  ? 'نشط'
                                  : 'Active'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {isAr ? 'المالك:' : 'Client:'} <strong>{project.client}</strong> •{' '}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#2b6bb0]" />
                          {project.location}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        data-testid={`project-notes-btn-${project.id}`}
                        onClick={() => setNotesProject(project)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#BA1A24]/30 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-black text-[#BA1A24] cursor-pointer transition shadow-2xs"
                        title={isAr ? 'فتح نوتة وملاحظات المشروع' : 'Open project notebook'}
                      >
                        <NotebookPen className="w-3.5 h-3.5" />
                        <span>{isAr ? 'نوتة الملاحظات' : 'Notebook'}</span>
                        <span className="rounded-full bg-[#BA1A24] text-white px-1.5 py-0.2 text-[10px] font-bold tabular-nums">
                          {(project.notesList || []).length}
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid={`edit-project-${project.id}`}
                        onClick={() => handleStartEdit(project)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-900 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تعديل' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapPreviewId(isMapOpen ? null : project.id)}
                        className="rounded-lg border border-slate-200 hover:border-[#2b6bb0] px-2.5 py-1.5 text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 inline me-1 text-[#2b6bb0]" />
                        {isAr ? 'خريطة الموقع' : 'Site Map'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        aria-label={`${isAr ? 'حذف المشروع' : 'Delete project'} ${project.name}`}
                        className="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 p-1.5 text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Live 1-Second Counter Strip */}
                  <div className="mt-3 rounded-xl blueprint-bg text-white p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-sky-300 font-bold flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {project.status === 'completed'
                            ? isAr
                              ? `المدة النهائية (${project.startDate} ← ${project.endDate || ''})`
                              : `Total Duration (${project.startDate} → ${project.endDate || ''})`
                            : isAr
                              ? `العداد المباشر منذ ${project.startDate}`
                              : `Live Counter Since ${project.startDate}`}
                        </span>
                      </div>
                      <div className="text-base sm:text-lg font-black text-amber-300 mt-0.5 tabular-nums">
                        {live.label}
                      </div>
                    </div>

                    {project.status !== 'completed' ? (
                      <button
                        type="button"
                        onClick={() => finishProjectNow(project)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white px-3 py-1.5 text-xs font-extrabold transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إنهاء وإيقاف العداد' : 'Finish & Freeze Timer'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => reopenProject(project)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 text-xs font-bold transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إعادة فتح' : 'Reopen'}</span>
                      </button>
                    )}
                  </div>

                  {/* Performance Evaluation Box */}
                  <div className={`mt-3 rounded-xl border px-3.5 py-2.5 ${perf.colorClass}`}>
                    <div className="flex items-center justify-between text-xs font-black">
                      <span>{isAr ? 'تقييم الأداء الهندسي والمالي' : 'Engineering & Financial Performance'}</span>
                      <span className="tabular-nums">
                        {perf.score}/100 — {isAr ? perf.gradeAr : perf.gradeEn}
                      </span>
                    </div>
                    <p className="text-[11px] mt-1 opacity-90">{isAr ? perf.summaryAr : perf.summaryEn}</p>
                  </div>

                  {/* Progress Slider */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1">
                      <label htmlFor={`prog-${project.id}`}>
                        {isAr ? 'نسبة الإنجاز التنفيذي' : 'Execution Progress'}
                      </label>
                      <span className="tabular-nums text-[#1e4e8c] font-black">{project.progress}%</span>
                    </div>
                    <input
                      id={`prog-${project.id}`}
                      type="range"
                      min={0}
                      max={100}
                      value={project.progress}
                      onChange={(e) => onUpdateProject(project.id, { progress: Number(e.target.value) })}
                      className="w-full accent-[#1e4e8c] cursor-pointer"
                    />
                  </div>

                  {/* Financial & Man-Days Grid — Accounting Cycle Order (Budget -> Payments Received First -> Spend) */}
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                      <div className="text-[10px] font-bold text-slate-500">{isAr ? 'الميزانية' : 'Budget'}</div>
                      <div className="font-black text-[#0b2242] tabular-nums mt-0.5">
                        {formatEGP(project.budget, lang)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-2.5">
                      <div className="text-[10px] font-bold text-emerald-700">{isAr ? '1. الدفعيات والمقدم' : '1. Payments In'}</div>
                      <div className="font-black text-emerald-800 tabular-nums mt-0.5">
                        {formatEGP(fin.paymentsReceived, lang)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                      <div className="text-[10px] font-bold text-slate-500">{isAr ? '2-4. إجمالي المصروف' : '2-4. Total Spend'}</div>
                      <div className="font-black text-rose-700 tabular-nums mt-0.5">
                        {formatEGP(fin.totalSpent, lang)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                      <div className="text-[10px] font-bold text-slate-500">{isAr ? 'المشتريات' : 'Purchases'}</div>
                      <div className="font-bold text-slate-800 tabular-nums mt-0.5">
                        {formatEGP(fin.purchases, lang)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                      <div className="text-[10px] font-bold text-slate-500">{isAr ? 'العمالة والأجور' : 'Labor'}</div>
                      <div className="font-bold text-slate-800 tabular-nums mt-0.5">
                        {formatEGP(fin.labor, lang)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                      <div className="text-[10px] font-bold text-slate-500">
                        {isAr ? 'أيام العمل / Man-Days' : 'Work Days / Man-Days'}
                      </div>
                      <div className="font-bold text-[#1e4e8c] tabular-nums mt-0.5">
                        {fin.workingDays} / {fin.manDays}
                      </div>
                    </div>
                  </div>

                  {/* Accounting Cycle Quick Step: Record Opening Advance if not funded yet */}
                  {fin.paymentsReceived === 0 && (
                    <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-900">
                        {isAr
                          ? 'الخطوة التالية محاسبياً: استلام الدفعة المقدمة أو مبلغ المشروع'
                          : 'Next Accounting Step: Record opening advance or project deposit'}
                      </span>
                      <button
                        type="button"
                        data-testid={`record-advance-proj-${project.id}`}
                        onClick={() => onNavigate('payments')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تسجيل دفعة / مقدم' : 'Record Advance'}</span>
                      </button>
                    </div>
                  )}

                  {project.notes && (
                    <p className="text-xs text-slate-600 mt-3 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                      {project.notes}
                    </p>
                  )}

                  {project.updatedAt && (
                    <p className="text-[11px] font-bold text-amber-800 mt-2">
                      {isAr ? 'تم التعديل والتصحيح' : 'Corrected'}
                      {project.correctionNote ? ` · ${project.correctionNote}` : ''}
                    </p>
                  )}

                  {/* Embedded Google Maps Site Preview */}
                  {isMapOpen && (
                    <div className="mt-3 rounded-xl overflow-hidden border border-slate-200">
                      <iframe
                        title={`Map for ${project.name}`}
                        src={`https://maps.google.com/maps?q=${encodeURIComponent(project.location)}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
                        className="w-full h-48 border-0"
                        loading="lazy"
                      />
                    </div>
                  )}

                  {/* Project Notes Snippet / Preview Card */}
                  {project.notesList && project.notesList.length > 0 && (
                    <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50/30 p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-extrabold text-[#BA1A24] inline-flex items-center gap-1">
                          <NotebookPen className="w-3 h-3" />
                          {isAr ? 'أحدث ملاحظات النوتة المسجلة:' : 'Latest notebook note:'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNotesProject(project)}
                          className="font-bold text-[#BA1A24] hover:underline cursor-pointer"
                        >
                          {isAr ? `عرض الكل (${project.notesList.length}) ←` : `View all (${project.notesList.length}) →`}
                        </button>
                      </div>
                      {(() => {
                        const topNote = project.notesList.find((n) => n.pinned) || project.notesList[0];
                        const chkCount = topNote.checklist?.length || 0;
                        const doneCount = topNote.checklist?.filter((c) => c.done).length || 0;
                        return (
                          <div className="text-xs text-slate-700">
                            <span className="font-bold text-slate-900">{topNote.title}:</span>{' '}
                            <span className="line-clamp-1">{topNote.content}</span>
                            {chkCount > 0 && (
                              <span className="text-[10px] text-emerald-800 font-bold block mt-0.5">
                                ✓ {doneCount}/{chkCount} {isAr ? 'مهام مراجعة مكتملة' : 'tasks completed'}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Project Notebook Interactive Modal */}
      <ProjectNotesModal
        open={Boolean(notesProject)}
        project={notesProject}
        lang={lang}
        onClose={() => setNotesProject(null)}
        onUpdateProjectNotes={(projId, nextNotes) => {
          onUpdateProject(projId, { notesList: nextNotes, updatedAt: Date.now() });
          // Also sync active notesProject in local state
          setNotesProject((prev) => (prev && prev.id === projId ? { ...prev, notesList: nextNotes } : prev));
        }}
      />
    </div>
  );
};
