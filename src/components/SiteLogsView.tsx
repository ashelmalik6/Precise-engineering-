import React, { useState } from 'react';
import { ClipboardCheck, Download, Eye, Plus, Trash2, Upload, X } from 'lucide-react';
import { CONTRACTING_PHASES } from '../data/defaults';
import type { AppState, ContractingPhase, SiteLog, SiteLogType } from '../types';
import { downloadCSV, getEgyptDateISO } from '../utils/calculations';
import { readFileAsDataUrl, uid } from '../utils/fileHelpers';

interface SiteLogsViewProps {
  state: AppState;
  onAddSiteLog: (log: SiteLog) => void;
  onUpdateSiteLogStatus: (id: string, status: SiteLog['status']) => void;
  onDeleteSiteLog: (id: string) => void;
  onOpenLightbox: (src: string, title: string, type: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const SiteLogsView: React.FC<SiteLogsViewProps> = ({
  state,
  onAddSiteLog,
  onUpdateSiteLogStatus,
  onDeleteSiteLog,
  onOpenLightbox,
  onToast,
}) => {
  const { siteLogs, projects, settings } = state;
  const isAr = settings.lang === 'ar';

  const [showForm, setShowForm] = useState(false);
  const [filterType, setFilterType] = useState<'' | SiteLogType>('');
  const [filterProject, setFilterProject] = useState('');

  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [type, setType] = useState<SiteLogType>('wir');
  const [phase, setPhase] = useState<ContractingPhase>('structure');
  const [refNo, setRefNo] = useState(`WIR-${new Date().getFullYear()}-${String(siteLogs.length + 1).padStart(3, '0')}`);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getEgyptDateISO());
  const [inspector, setInspector] = useState(settings.brandSubtitle);
  const [notes, setNotes] = useState('');
  const [filePayload, setFilePayload] = useState<{ dataUrl: string; name: string; type: string } | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setFilePayload(await readFileAsDataUrl(file, 5));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload error', 'error');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onToast(isAr ? 'يرجى إدخال عنوان التقرير أو طلب الاستلام.' : 'Please enter report/request title.', 'error');
      return;
    }
    onAddSiteLog({
      id: uid('sl'),
      projectId: projectId || projects[0]?.id || '',
      type,
      phase,
      refNo: refNo.trim() || `${type.toUpperCase()}-${Date.now().toString().slice(-4)}`,
      title: title.trim(),
      date: date || getEgyptDateISO(),
      status: 'open',
      inspector: inspector.trim(),
      notes: notes.trim(),
      fileData: filePayload?.dataUrl,
      fileName: filePayload?.name,
      fileType: filePayload?.type,
      createdAt: Date.now(),
    });
    setTitle('');
    setNotes('');
    setFilePayload(null);
    setShowForm(false);
  };

  const filtered = siteLogs.filter((l) => {
    if (filterType && l.type !== filterType) return false;
    if (filterProject && l.projectId !== filterProject) return false;
    return true;
  });

  const handleExportCSV = () => {
    downloadCSV(
      `Precise_SiteLogs_${getEgyptDateISO()}.csv`,
      ['Ref No', 'Type', 'Phase', 'Project', 'Title', 'Date', 'Status', 'Inspector', 'Notes'],
      filtered.map((l) => [
        l.refNo,
        l.type.toUpperCase(),
        l.phase,
        projects.find((p) => p.id === l.projectId)?.name || '',
        l.title,
        l.date,
        l.status,
        l.inspector || '',
        l.notes || '',
      ])
    );
  };

  const phaseLabel = (id: ContractingPhase) => {
    const p = CONTRACTING_PHASES.find((x) => x.id === id);
    return p ? (isAr ? p.ar : p.en) : id;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#1e4e8c]" />
            <span>{isAr ? 'تقارير الموقع وطلبات استلام الأعمال (WIR / RFI / NCR)' : 'Site Reports & Inspection Requests (WIR / RFI / NCR)'}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? 'توثيق مراحل المقاولات وطلبات استلام الاستشاري وتقارير عدم المطابقة مع المرفقات'
              : 'Track daily logs, Work Inspection Requests (WIR), RFIs, and NCRs across contracting phases'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? (isAr ? 'إغلاق' : 'Close') : isAr ? 'إضافة تقرير / WIR' : 'New Report / WIR'}</span>
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border-2 border-[#2b6bb0]/30 p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="form-label" htmlFor="sl-proj">{isAr ? 'المشروع' : 'Project'}</label>
              <select id="sl-proj" className="form-input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="sl-type">{isAr ? 'نوع السجل' : 'Record Type'}</label>
              <select
                id="sl-type"
                className="form-input"
                value={type}
                onChange={(e) => {
                  const next = e.target.value as SiteLogType;
                  setType(next);
                  setRefNo(`${next.toUpperCase()}-${new Date().getFullYear()}-${String(siteLogs.length + 1).padStart(3, '0')}`);
                }}
              >
                <option value="wir">{isAr ? 'طلب استلام أعمال (WIR)' : 'Work Inspection Request (WIR)'}</option>
                <option value="daily">{isAr ? 'تقرير موقع يومي (Daily)' : 'Daily Site Report'}</option>
                <option value="rfi">{isAr ? 'طلب استفسار هندسي (RFI)' : 'Request for Information (RFI)'}</option>
                <option value="ncr">{isAr ? 'تقرير عدم مطابقة (NCR)' : 'Non-Conformance Report (NCR)'}</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="sl-phase">{isAr ? 'مرحلة المقاولات' : 'Contracting Phase'}</label>
              <select id="sl-phase" className="form-input" value={phase} onChange={(e) => setPhase(e.target.value as ContractingPhase)}>
                {CONTRACTING_PHASES.map((ph) => (
                  <option key={ph.id} value={ph.id}>{isAr ? ph.ar : ph.en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="sl-ref">{isAr ? 'الرقم المرجعي' : 'Reference No.'}</label>
              <input id="sl-ref" type="text" className="form-input" value={refNo} onChange={(e) => setRefNo(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="sl-title">{isAr ? 'وصف البند / الموضوع *' : 'Subject / Work Description *'}</label>
              <input id="sl-title" type="text" className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label className="form-label" htmlFor="sl-date">{isAr ? 'التاريخ' : 'Date'}</label>
              <input id="sl-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="sl-insp">{isAr ? 'المهندس المسؤول / الاستشاري' : 'Inspector / Engineer'}</label>
              <input id="sl-insp" type="text" className="form-input" value={inspector} onChange={(e) => setInspector(e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <label className="form-label">{isAr ? 'مرفق صورة الموقع أو PDF' : 'Site Photo / PDF Attachment'}</label>
              <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#2b6bb0] p-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                <Upload className="w-4 h-4 text-[#1e4e8c]" />
                <span>{filePayload ? filePayload.name : isAr ? 'إرفاق صورة تنفيذية أو PDF' : 'Attach photo or PDF'}</span>
                <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleFile} />
              </label>
            </div>
          </div>
          <div>
            <label className="form-label" htmlFor="sl-notes">{isAr ? 'الملاحظات الفنية وقرار الاستلام' : 'Technical Notes'}</label>
            <textarea id="sl-notes" rows={2} className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="rounded-xl bg-[#1e4e8c] hover:bg-[#0b2242] text-white px-5 py-2 text-xs font-extrabold cursor-pointer">
              {isAr ? 'حفظ السجل الهندسي' : 'Save Site Record'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(['', 'wir', 'daily', 'rfi', 'ncr'] as Array<'' | SiteLogType>).map((t) => (
          <button
            key={t || 'all'}
            type="button"
            onClick={() => setFilterType(t)}
            className={`rounded-lg px-3 py-1.5 text-xs font-extrabold border transition cursor-pointer ${
              filterType === t
                ? 'bg-[#0b2242] text-white border-[#0b2242]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t === '' ? (isAr ? 'الكل' : 'All') : t.toUpperCase()}
          </button>
        ))}
        <select
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 ms-auto"
          value={filterProject}
          onChange={(e) => setFilterProject(e.target.value)}
        >
          <option value="">{isAr ? 'جميع المشروعات' : 'All Projects'}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* Table / List */}
      <div className="space-y-3">
        {filtered.map((log) => (
          <article key={log.id} className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#0b2242] text-white px-2 py-0.5 text-[11px] font-black">{log.refNo}</span>
                <span className="rounded bg-sky-100 text-[#1e4e8c] px-2 py-0.5 text-[11px] font-extrabold uppercase">{log.type}</span>
                <span className="rounded bg-slate-100 text-slate-700 px-2 py-0.5 text-[11px] font-bold">{phaseLabel(log.phase)}</span>
                <span className="text-[11px] text-slate-500 tabular-nums">{log.date}</span>
              </div>
              <h3 className="text-sm font-black text-[#0b2242]">{log.title}</h3>
              <p className="text-xs text-slate-500">
                {projects.find((p) => p.id === log.projectId)?.name || ''}
                {log.inspector ? ` • ${log.inspector}` : ''}
              </p>
              {log.notes && <p className="text-xs text-slate-600">{log.notes}</p>}
            </div>

            <div className="flex items-center flex-wrap gap-2 shrink-0">
              {log.fileData && (
                <button
                  type="button"
                  onClick={() => onOpenLightbox(log.fileData!, `${log.refNo} — ${log.title}`, log.fileType || 'image/jpeg')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-[#1e4e8c] hover:bg-slate-50 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مرفق' : 'Attachment'}</span>
                </button>
              )}
              <select
                aria-label={isAr ? 'تحديث حالة الطلب' : 'Update status'}
                value={log.status}
                onChange={(e) => onUpdateSiteLogStatus(log.id, e.target.value as SiteLog['status'])}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                  log.status === 'approved' || log.status === 'closed'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : log.status === 'rejected'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <option value="open">{isAr ? 'مفتوح / قيد الاستلام' : 'Open / Pending'}</option>
                <option value="approved">{isAr ? 'معتمد ومستلم' : 'Approved'}</option>
                <option value="rejected">{isAr ? 'مرفوض / ملاحظات' : 'Rejected'}</option>
                <option value="closed">{isAr ? 'مغلق' : 'Closed'}</option>
              </select>
              <button
                type="button"
                onClick={() => onDeleteSiteLog(log.id)}
                aria-label={`${isAr ? 'حذف' : 'Delete'} ${log.refNo}`}
                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
