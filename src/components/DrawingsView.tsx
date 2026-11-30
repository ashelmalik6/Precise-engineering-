import React, { useState } from 'react';
import { Download, Eye, FileText, Layers, Plus, Trash2, Upload, X } from 'lucide-react';
import { DRAWING_DISCIPLINES } from '../data/defaults';
import type { AppState, Drawing, DrawingDiscipline, DrawingStatus } from '../types';
import { getEgyptDateISO } from '../utils/calculations';
import { readFileAsDataUrl, uid } from '../utils/fileHelpers';

interface DrawingsViewProps {
  state: AppState;
  onAddDrawing: (drawing: Drawing) => void;
  onUpdateDrawingStatus: (id: string, status: DrawingStatus) => void;
  onDeleteDrawing: (id: string) => void;
  onOpenLightbox: (src: string, title: string, type: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const DrawingsView: React.FC<DrawingsViewProps> = ({
  state,
  onAddDrawing,
  onUpdateDrawingStatus,
  onDeleteDrawing,
  onOpenLightbox,
  onToast,
}) => {
  const { drawings, projects, settings } = state;
  const isAr = settings.lang === 'ar';

  const [showForm, setShowForm] = useState(false);
  const [filterProject, setFilterProject] = useState('');
  const [filterDisc, setFilterDisc] = useState('');
  const [search, setSearch] = useState('');

  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [rev, setRev] = useState('Rev 00');
  const [discipline, setDiscipline] = useState<DrawingDiscipline>('arch');
  const [status, setStatus] = useState<DrawingStatus>('review');
  const [date, setDate] = useState(getEgyptDateISO());
  const [notes, setNotes] = useState('');
  const [filePayload, setFilePayload] = useState<{ dataUrl: string; name: string; type: string } | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const payload = await readFileAsDataUrl(file, 6);
      setFilePayload(payload);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'File upload error', 'error');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !code.trim()) {
      onToast(isAr ? 'يرجى إدخال عنوان وكود اللوحة الهندسية.' : 'Please enter drawing title and code.', 'error');
      return;
    }
    onAddDrawing({
      id: uid('drw'),
      projectId: projectId || projects[0]?.id || '',
      title: title.trim(),
      code: code.trim().toUpperCase(),
      rev: rev.trim() || 'Rev 00',
      discipline,
      status,
      date: date || getEgyptDateISO(),
      notes: notes.trim(),
      fileData: filePayload?.dataUrl,
      fileName: filePayload?.name,
      fileType: filePayload?.type,
      createdAt: Date.now(),
    });
    setTitle('');
    setCode('');
    setRev('Rev 00');
    setNotes('');
    setFilePayload(null);
    setShowForm(false);
  };

  const filtered = drawings.filter((d) => {
    if (filterProject && d.projectId !== filterProject) return false;
    if (filterDisc && d.discipline !== filterDisc) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return d.title.toLowerCase().includes(q) || d.code.toLowerCase().includes(q);
    }
    return true;
  });

  const projectName = (id: string) => projects.find((p) => p.id === id)?.name || (isAr ? 'عام' : 'General');
  const discLabel = (id: DrawingDiscipline) => {
    const found = DRAWING_DISCIPLINES.find((x) => x.id === id);
    return found ? (isAr ? found.ar : found.en) : id;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#1e4e8c]" />
            <span>{isAr ? 'المخططات الهندسية المعنية (صور و PDF وحالات الاعتماد)' : 'Engineering Drawings (Images, PDF & Approvals)'}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? 'رفع ومعاينة اللوحات المعمارية والإنشائية وMEP والرسومات التنفيذية ومتابعة الاعتماد'
              : 'Upload and preview Architectural, Structural, MEP, Shop & As-Built drawings with approval workflow'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs sm:text-sm font-extrabold transition cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showForm ? (isAr ? 'إغلاق' : 'Close') : isAr ? 'رفع مخطط جديد' : 'Upload Drawing'}</span>
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border-2 border-[#2b6bb0]/30 p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="form-label" htmlFor="drw-proj">{isAr ? 'المشروع' : 'Project'}</label>
              <select id="drw-proj" className="form-input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="drw-title">{isAr ? 'عنوان المخطط *' : 'Drawing Title *'}</label>
              <input id="drw-title" type="text" className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label className="form-label" htmlFor="drw-code">{isAr ? 'كود اللوحة *' : 'Drawing Code *'}</label>
              <input id="drw-code" type="text" className="form-input" placeholder="ARC-102" value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
            <div>
              <label className="form-label" htmlFor="drw-disc">{isAr ? 'التخصص الهندسي' : 'Discipline'}</label>
              <select id="drw-disc" className="form-input" value={discipline} onChange={(e) => setDiscipline(e.target.value as DrawingDiscipline)}>
                {DRAWING_DISCIPLINES.map((d) => (
                  <option key={d.id} value={d.id}>{isAr ? d.ar : d.en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="drw-rev">{isAr ? 'رقم الإصدار (Rev)' : 'Revision'}</label>
              <input id="drw-rev" type="text" className="form-input" value={rev} onChange={(e) => setRev(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="drw-status">{isAr ? 'حالة الاعتماد' : 'Approval Status'}</label>
              <select id="drw-status" className="form-input" value={status} onChange={(e) => setStatus(e.target.value as DrawingStatus)}>
                <option value="approved">{isAr ? 'معتمد للتنفيذ' : 'Approved'}</option>
                <option value="review">{isAr ? 'قيد المراجعة' : 'Under Review'}</option>
                <option value="revision">{isAr ? 'مطلوب تعديل' : 'Revision Required'}</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="drw-date">{isAr ? 'تاريخ الإصدار' : 'Issue Date'}</label>
              <input id="drw-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <label className="form-label" htmlFor="drw-file">{isAr ? 'ملف المخطط (صورة PNG/JPG أو PDF)' : 'Drawing File (Image or PDF)'}</label>
              <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#2b6bb0] p-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                <Upload className="w-4 h-4 text-[#1e4e8c]" />
                <span>{filePayload ? filePayload.name : isAr ? 'اضغط لاختيار صورة أو ملف PDF' : 'Choose Image or PDF'}</span>
                <input id="drw-file" type="file" accept="image/*,.pdf" className="hidden" onChange={handleFile} />
              </label>
            </div>
          </div>
          <div>
            <label className="form-label" htmlFor="drw-notes">{isAr ? 'ملاحظات هندسية' : 'Engineering Notes'}</label>
            <input id="drw-notes" type="text" className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="submit" className="rounded-xl bg-[#1e4e8c] hover:bg-[#0b2242] text-white px-5 py-2 text-xs font-extrabold cursor-pointer">
              {isAr ? 'حفظ المخطط' : 'Save Drawing'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <input
          type="search"
          className="form-input"
          placeholder={isAr ? 'بحث بالكود أو عنوان اللوحة...' : 'Search by code or title...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="form-input" value={filterProject} onChange={(e) => setFilterProject(e.target.value)}>
          <option value="">{isAr ? 'كل المشروعات' : 'All Projects'}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select className="form-input" value={filterDisc} onChange={(e) => setFilterDisc(e.target.value)}>
          <option value="">{isAr ? 'كل التخصصات' : 'All Disciplines'}</option>
          {DRAWING_DISCIPLINES.map((d) => (
            <option key={d.id} value={d.id}>{isAr ? d.ar : d.en}</option>
          ))}
        </select>
      </div>

      {/* Drawings Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((d) => {
          const isPdf = d.fileType?.includes('pdf') || d.fileName?.toLowerCase().endsWith('.pdf');
          return (
            <article key={d.id} className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded bg-[#0b2242] text-white px-2 py-0.5 text-[11px] font-black tracking-wide">
                      {d.code} • {d.rev}
                    </span>
                    <h3 className="text-sm font-black text-[#0b2242] mt-1.5">{d.title}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">{projectName(d.projectId)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteDrawing(d.id)}
                    aria-label={`${isAr ? 'حذف المخطط' : 'Delete drawing'} ${d.code}`}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-md bg-slate-100 text-slate-700 px-2 py-0.5 font-bold">{discLabel(d.discipline)}</span>
                  <span className="rounded-md bg-slate-100 text-slate-600 px-2 py-0.5 tabular-nums">{d.date}</span>
                </div>

                {d.fileData && (
                  <div className="mt-3 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    {isPdf ? (
                      <div className="p-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#0b2242] truncate">
                          <FileText className="w-5 h-5 text-rose-600 shrink-0" />
                          <span className="truncate">{d.fileName || 'Drawing.pdf'}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenLightbox(d.fileData!, `${d.code} — ${d.title}`, 'application/pdf')}
                          className="rounded-lg bg-[#1e4e8c] text-white px-2.5 py-1 text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          {isAr ? 'معاينة PDF' : 'Preview PDF'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenLightbox(d.fileData!, `${d.code} — ${d.title}`, d.fileType || 'image/png')}
                        className="w-full block relative group cursor-pointer"
                      >
                        <img src={d.fileData} alt={d.title} className="w-full h-36 object-cover" />
                        <span className="absolute inset-0 bg-[#0b2242]/45 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold gap-1">
                          <Eye className="w-4 h-4" /> {isAr ? 'معاينة بالحجم الكامل' : 'Full Preview'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {d.notes && <p className="text-xs text-slate-600 mt-2.5">{d.notes}</p>}
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <select
                  aria-label={isAr ? 'تحديث حالة الاعتماد' : 'Update approval status'}
                  value={d.status}
                  onChange={(e) => onUpdateDrawingStatus(d.id, e.target.value as DrawingStatus)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    d.status === 'approved'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : d.status === 'revision'
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <option value="approved">{isAr ? 'معتمد' : 'Approved'}</option>
                  <option value="review">{isAr ? 'قيد المراجعة' : 'In Review'}</option>
                  <option value="revision">{isAr ? 'تعديل مطلوب' : 'Revision'}</option>
                </select>

                {d.fileData && (
                  <a
                    href={d.fileData}
                    download={d.fileName || `${d.code}.png`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#1e4e8c] hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تنزيل' : 'Download'}</span>
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
