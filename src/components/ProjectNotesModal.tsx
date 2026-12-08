import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileDown,
  Filter,
  Layers,
  NotebookPen,
  Pin,
  Plus,
  Printer,
  Search,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  Lang,
  Project,
  ProjectChecklistItem,
  ProjectNote,
  ProjectNoteCategory,
  ProjectNotePriority,
} from '../types';
import { getEgyptDateISO } from '../utils/calculations';
import { uid } from '../utils/fileHelpers';
import { exportElementToPdf, triggerSafePrint } from '../utils/pdfExport';

interface ProjectNotesModalProps {
  open: boolean;
  project: Project | null;
  lang: Lang;
  onClose: () => void;
  onUpdateProjectNotes: (projectId: string, notes: ProjectNote[]) => void;
  onToast?: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const CATEGORY_MAP: Record<
  ProjectNoteCategory,
  { ar: string; en: string; color: string; bg: string; border: string }
> = {
  design: {
    ar: 'التصميم والتشطيبات',
    en: 'Design & Finishes',
    color: 'text-[#BA1A24]',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
  },
  site: {
    ar: 'ملاحظات الموقع والتنفيذ',
    en: 'Site & Execution',
    color: 'text-amber-800',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
  },
  client: {
    ar: 'طلبات وتعديلات العميل',
    en: 'Client Directives',
    color: 'text-sky-800',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
  },
  supervision: {
    ar: 'الإشراف الفني والاستلامات',
    en: 'Technical Supervision',
    color: 'text-emerald-800',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
  },
  materials: {
    ar: 'المواد والتوريدات',
    en: 'Materials & BOQ',
    color: 'text-purple-800',
    bg: 'bg-purple-50',
    border: 'border-purple-200',
  },
  finance: {
    ar: 'بنود مالية ودفعات',
    en: 'Financial & Claims',
    color: 'text-teal-800',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
  },
  general: {
    ar: 'ملاحظات عامة',
    en: 'General Notes',
    color: 'text-slate-800',
    bg: 'bg-slate-50',
    border: 'border-slate-200',
  },
};

const PRIORITY_MAP: Record<ProjectNotePriority, { ar: string; en: string; badgeClass: string }> = {
  normal: {
    ar: 'عادي',
    en: 'Normal',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  important: {
    ar: 'هام',
    en: 'Important',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
  },
  urgent: {
    ar: 'عاجل جداً',
    en: 'Urgent',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300 font-extrabold animate-pulse',
  },
};

export const ProjectNotesModal: React.FC<ProjectNotesModalProps> = ({
  open,
  project,
  lang,
  onClose,
  onUpdateProjectNotes,
  onToast,
}) => {
  const isAr = lang === 'ar';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const notesSheetRef = useRef<HTMLDivElement | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<ProjectNoteCategory>('site');
  const [priority, setPriority] = useState<ProjectNotePriority>('normal');
  const [date, setDate] = useState(getEgyptDateISO());
  const [author, setAuthor] = useState('م. لؤي حسين درار');
  const [pinned, setPinned] = useState(false);
  const [checklistItems, setChecklistItems] = useState<Array<{ id: string; text: string; done: boolean }>>([]);
  const [newChecklistText, setNewChecklistText] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const notes: ProjectNote[] = project?.notesList || [];

  const filteredNotes = useMemo(() => {
    return notes
      .filter((note) => {
        if (selectedCategory !== 'all' && note.category !== selectedCategory) return false;
        if (selectedPriority !== 'all' && note.priority !== selectedPriority) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = note.title.toLowerCase().includes(q);
          const matchContent = note.content.toLowerCase().includes(q);
          const matchAuthor = (note.author || '').toLowerCase().includes(q);
          const matchChecklist = (note.checklist || []).some((c) => c.text.toLowerCase().includes(q));
          if (!matchTitle && !matchContent && !matchAuthor && !matchChecklist) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Pinned notes always on top
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        // Then by priority
        const priorityOrder: Record<ProjectNotePriority, number> = { urgent: 0, important: 1, normal: 2 };
        if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
          return priorityOrder[a.priority] - priorityOrder[b.priority];
        }
        // Then by newest createdAt
        return b.createdAt - a.createdAt;
      });
  }, [notes, selectedCategory, selectedPriority, searchQuery]);

  const totalChecklist = useMemo(() => {
    let done = 0;
    let total = 0;
    for (const n of notes) {
      if (n.checklist && n.checklist.length > 0) {
        total += n.checklist.length;
        done += n.checklist.filter((c) => c.done).length;
      }
    }
    return { done, total };
  }, [notes]);

  if (!open || !project) return null;

  const resetForm = () => {
    setTitle('');
    setContent('');
    setCategory('site');
    setPriority('normal');
    setDate(getEgyptDateISO());
    setAuthor('م. لؤي حسين درار');
    setPinned(false);
    setChecklistItems([]);
    setNewChecklistText('');
    setEditingNoteId(null);
    setShowAddForm(false);
  };

  const handleStartEdit = (note: ProjectNote) => {
    setEditingNoteId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setPriority(note.priority);
    setDate(note.date || getEgyptDateISO());
    setAuthor(note.author || 'م. لؤي حسين درار');
    setPinned(Boolean(note.pinned));
    setChecklistItems(note.checklist || []);
    setNewChecklistText('');
    setShowAddForm(true);
  };

  const handleAddChecklistEntry = () => {
    if (!newChecklistText.trim()) return;
    setChecklistItems((prev) => [
      ...prev,
      { id: uid('chk'), text: newChecklistText.trim(), done: false },
    ]);
    setNewChecklistText('');
  };

  const handleRemoveChecklistEntry = (id: string) => {
    setChecklistItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      onToast?.(isAr ? 'يرجى إدخال عنوان الملاحظة وتفاصيلها.' : 'Please enter note title and details.', 'error');
      return;
    }

    if (editingNoteId) {
      const updatedList = notes.map((item) => {
        if (item.id !== editingNoteId) return item;
        return {
          ...item,
          title: title.trim(),
          content: content.trim(),
          category,
          priority,
          date,
          author: author.trim(),
          pinned,
          checklist: checklistItems,
          updatedAt: Date.now(),
        };
      });
      onUpdateProjectNotes(project.id, updatedList);
      onToast?.(isAr ? 'تم حفظ تعديل الملاحظة بنجاح.' : 'Note updated successfully.', 'success');
      resetForm();
      return;
    }

    const newNote: ProjectNote = {
      id: uid('pnote'),
      projectId: project.id,
      title: title.trim(),
      content: content.trim(),
      category,
      priority,
      date: date || getEgyptDateISO(),
      createdAt: Date.now(),
      author: author.trim(),
      pinned,
      checklist: checklistItems,
    };

    onUpdateProjectNotes(project.id, [newNote, ...notes]);
    onToast?.(isAr ? 'تمت إضافة الملاحظة الجديدة لنوتة المشروع.' : 'New note saved to project notebook.', 'success');
    resetForm();
  };

  const handleDeleteNote = (noteId: string) => {
    const updated = notes.filter((n) => n.id !== noteId);
    onUpdateProjectNotes(project.id, updated);
    onToast?.(isAr ? 'تم حذف الملاحظة من المشروع.' : 'Note deleted.', 'info');
  };

  const handleTogglePin = (noteId: string) => {
    const updated = notes.map((n) => (n.id === noteId ? { ...n, pinned: !n.pinned } : n));
    onUpdateProjectNotes(project.id, updated);
    onToast?.(
      isAr ? 'تم تحديث تثبيت الملاحظة في أعلى النوتة.' : 'Note pin status toggled.',
      'info'
    );
  };

  const handleToggleChecklistItem = (noteId: string, checkId: string) => {
    const updated = notes.map((n) => {
      if (n.id !== noteId || !n.checklist) return n;
      return {
        ...n,
        checklist: n.checklist.map((c) => (c.id === checkId ? { ...c, done: !c.done } : c)),
      };
    });
    onUpdateProjectNotes(project.id, updated);
  };

  const handlePrintNotebook = () => {
    triggerSafePrint('printing-notes');
  };

  const handleDownloadNotesPdf = async () => {
    setExportingPdf(true);
    try {
      const fileName = `Notes_${project.name || 'project'}.pdf`;
      await exportElementToPdf(notesSheetRef.current, {
        filename: fileName,
        orientation: 'portrait',
        marginMm: 8,
      });
      onToast?.(isAr ? 'تم حفظ نوتة المشروع بصيغة PDF بنجاح.' : 'Project notebook PDF downloaded.', 'success');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : isAr ? 'تعذر تصدير النوتة PDF.' : 'Notebook PDF export failed.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div
      id="print-notes-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-[#16181C]/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
    >
      <div
        id="print-notes-sheet"
        ref={notesSheetRef}
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="blueprint-bg text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300 shrink-0">
              <NotebookPen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black truncate">{project.name}</h3>
                <span className="text-[11px] font-bold text-sky-200 bg-white/10 px-2 py-0.5 rounded-md">
                  {isAr ? 'نوتة وملاحظات المشروع' : 'Project Notebook'}
                </span>
              </div>
              <p className="text-xs text-[#c4cdd5] mt-0.5 truncate">
                {isAr ? 'المالك:' : 'Client:'} {project.client} • {project.location} •{' '}
                <span className="text-amber-300 font-bold tabular-nums">{notes.length}</span>{' '}
                {isAr ? 'ملاحظة مسجلة' : 'notes logged'}
                {totalChecklist.total > 0 && (
                  <>
                    {' '}
                    •{' '}
                    <span className="text-emerald-300 font-bold tabular-nums">
                      {totalChecklist.done}/{totalChecklist.total}
                    </span>{' '}
                    {isAr ? 'بند مراجعة منجز' : 'checklist tasks completed'}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 no-print">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer"
              title={isAr ? 'رجوع للمشاريع' : 'Back to Projects'}
            >
              {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              <span>{isAr ? 'رجوع' : 'Back'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadNotesPdf}
              data-testid="project-notes-pdf-btn"
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] disabled:opacity-60 text-white text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer"
              title={isAr ? 'تحميل نوتة المشروع PDF' : 'Save notebook PDF'}
            >
              <FileDown className="w-4 h-4" />
              <span>{exportingPdf ? '...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintNotebook}
              className="min-h-[38px] p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              title={isAr ? 'طباعة نوتة المشروع' : 'Print notebook'}
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">{isAr ? 'طباعة' : 'Print'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              data-testid="close-project-notes-modal-btn"
              className="min-h-[38px] min-w-[38px] rounded-full bg-white/10 hover:bg-rose-500/80 text-white transition flex items-center justify-center cursor-pointer"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action & Filter Toolbar */}
        <div className="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px] sm:min-w-[280px]">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? 'بحث في نوتة المشروع، التكليفات، وملاحظات الاستلام...' : 'Search in project notes & tasks...'}
                className="w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#BA1A24]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Add Note Button */}
            <button
              type="button"
              onClick={() => {
                if (showAddForm && !editingNoteId) {
                  setShowAddForm(false);
                } else {
                  resetForm();
                  setShowAddForm(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] text-white px-3.5 py-1.5 text-xs font-black shadow-sm transition cursor-pointer"
            >
              {showAddForm && !editingNoteId ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إلغاء الإضافة' : 'Cancel'}</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة ملاحظة / مهمة' : 'New Note / Task'}</span>
                </>
              )}
            </button>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1 me-1">
              <Filter className="w-3 h-3 text-slate-400" />
              {isAr ? 'التصنيف:' : 'Category:'}
            </span>

            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#191B1F] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {isAr ? 'الكل' : 'All'} ({notes.length})
            </button>

            {(Object.keys(CATEGORY_MAP) as ProjectNoteCategory[]).map((catKey) => {
              const info = CATEGORY_MAP[catKey];
              const count = notes.filter((n) => n.category === catKey).length;
              if (count === 0 && selectedCategory !== catKey) return null;
              const active = selectedCategory === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setSelectedCategory(active ? 'all' : catKey)}
                  className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer border ${
                    active
                      ? `${info.bg} ${info.color} ${info.border} font-black shadow-xs`
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {isAr ? info.ar : info.en} ({count})
                </button>
              );
            })}

            <div className="h-4 w-px bg-slate-300 mx-1 hidden sm:block" />

            {/* Priority Filter */}
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-none focus:border-[#BA1A24]"
            >
              <option value="all">{isAr ? 'كل الأولويات' : 'All Priorities'}</option>
              <option value="urgent">{isAr ? 'عاجل جداً' : 'Urgent'}</option>
              <option value="important">{isAr ? 'هام' : 'Important'}</option>
              <option value="normal">{isAr ? 'عادي' : 'Normal'}</option>
            </select>
          </div>
        </div>

        {/* Modal Body / Scrollable Content */}
        <div id="print-notes-body" className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Add / Edit Form Drawer */}
          {showAddForm && (
            <form
              onSubmit={handleSaveNote}
              className="rounded-2xl border-2 border-[#BA1A24]/30 bg-rose-50/20 p-4 sm:p-5 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-rose-100 pb-2.5">
                <h4 className="text-sm font-black text-[#BA1A24] flex items-center gap-2">
                  <NotebookPen className="w-4 h-4" />
                  <span>
                    {editingNoteId
                      ? isAr
                        ? 'تعديل وتصحيح الملاحظة'
                        : 'Edit Project Note'
                      : isAr
                        ? 'تسجيل ملاحظة هندسية / تكليف جديد'
                        : 'Record New Project Note'}
                  </span>
                </h4>
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer font-bold"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="form-label">{isAr ? 'عنوان الملاحظة *' : 'Note Title *'}</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={isAr ? 'مثال: فحص عزل الرطوبة لحمامات الدور الأول' : 'e.g. Check master bath waterproofing'}
                    className="form-input"
                  />
                </div>

                <div>
                  <label className="form-label">{isAr ? 'التصنيف الهندي' : 'Category'}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProjectNoteCategory)}
                    className="form-input"
                  >
                    {(Object.keys(CATEGORY_MAP) as ProjectNoteCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {isAr ? CATEGORY_MAP[cat].ar : CATEGORY_MAP[cat].en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="form-label">{isAr ? 'درجة الأهمية' : 'Priority'}</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ProjectNotePriority)}
                    className="form-input"
                  >
                    <option value="normal">{isAr ? 'عادي' : 'Normal'}</option>
                    <option value="important">{isAr ? 'هام' : 'Important'}</option>
                    <option value="urgent">{isAr ? 'عاجل جداً' : 'Urgent'}</option>
                  </select>
                </div>

                <div>
                  <label className="form-label">{isAr ? 'التاريخ' : 'Date'}</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div>
                  <label className="form-label">{isAr ? 'المهندس / القائم بالتسجيل' : 'Author'}</label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div className="sm:col-span-2 flex items-center gap-2 pt-6">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={pinned}
                      onChange={(e) => setPinned(e.target.checked)}
                      className="w-4 h-4 accent-[#BA1A24] rounded-sm"
                    />
                    <Pin className={`w-3.5 h-3.5 ${pinned ? 'text-[#BA1A24]' : 'text-slate-400'}`} />
                    <span>{isAr ? 'تثبيت الملاحظة في أعلى النوتة (Pinned)' : 'Pin note to top'}</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="form-label">{isAr ? 'التفاصيل والملاحظات الهندسية *' : 'Details & Technical Notes *'}</label>
                <textarea
                  rows={3}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={isAr ? 'اكتب تفاصيل التعديل المعماري، نتائج الاختبار، أو توجيهات التنفيذ...' : 'Write technical directives, site observations, or client requests...'}
                  className="form-input"
                />
              </div>

              {/* Checklist Builder */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-[#BA1A24]" />
                    {isAr ? 'قائمة مهام للمتابعة والاستلام (Checklist):' : 'Action Checklist Tasks:'}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {checklistItems.length} {isAr ? 'بند' : 'items'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newChecklistText}
                    onChange={(e) => setNewChecklistText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklistEntry();
                      }
                    }}
                    placeholder={isAr ? 'أضف بنداً للمراجعة بالموقع ثم اضغط إضافة...' : 'Add site task and click Add...'}
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1 text-xs text-slate-800 focus:outline-none focus:border-[#BA1A24]"
                  />
                  <button
                    type="button"
                    onClick={handleAddChecklistEntry}
                    className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1 text-xs font-bold text-slate-800 transition cursor-pointer"
                  >
                    {isAr ? 'إضافة بند' : 'Add'}
                  </button>
                </div>

                {checklistItems.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {checklistItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1 text-xs"
                      >
                        <span className="truncate">{item.text}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveChecklistEntry(item.id)}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title={isAr ? 'حذف البند' : 'Remove item'}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] text-white px-5 py-2 text-xs font-black shadow-sm transition cursor-pointer"
                >
                  {editingNoteId
                    ? isAr
                      ? 'حفظ التعديل'
                      : 'Save Changes'
                    : isAr
                      ? 'حفظ في نوتة المشروع'
                      : 'Save Note to Notebook'}
                </button>
              </div>
            </form>
          )}

          {/* Notes List */}
          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-slate-500 space-y-2">
              <NotebookPen className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold">
                {searchQuery || selectedCategory !== 'all' || selectedPriority !== 'all'
                  ? isAr
                    ? 'لا توجد ملاحظات تطابق معايير البحث الحالية.'
                    : 'No notes match the current filters.'
                  : isAr
                    ? 'نوتة المشروع فارغة حتى الآن. اضغط على "إضافة ملاحظة / مهمة" لتدوين أول ملاحظة.'
                    : 'The project notebook is empty. Click "New Note / Task" to start.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotes.map((note) => {
                const cat = CATEGORY_MAP[note.category] || CATEGORY_MAP.general;
                const pri = PRIORITY_MAP[note.priority] || PRIORITY_MAP.normal;
                const checklist = note.checklist || [];
                const doneCount = checklist.filter((c) => c.done).length;

                return (
                  <article
                    key={note.id}
                    className={`rounded-2xl border transition shadow-xs overflow-hidden ${
                      note.pinned
                        ? 'border-amber-300/80 bg-amber-50/20 ring-1 ring-amber-300/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="p-4 sm:p-5 space-y-2.5">
                      {/* Note Header Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Category Tag */}
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold border ${cat.bg} ${cat.color} ${cat.border}`}
                          >
                            {isAr ? cat.ar : cat.en}
                          </span>

                          {/* Priority Badge */}
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] border ${pri.badgeClass}`}
                          >
                            {isAr ? pri.ar : pri.en}
                          </span>

                          {/* Pinned Marker */}
                          {note.pinned && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-900 border border-amber-200 px-1.5 py-0.5 text-[10px] font-extrabold">
                              <Pin className="w-3 h-3 text-amber-700" />
                              <span>{isAr ? 'مثبتة بالأعلى' : 'Pinned'}</span>
                            </span>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(note.id)}
                            className={`p-1.5 rounded-lg border text-xs transition cursor-pointer ${
                              note.pinned
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                            title={note.pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin') : (isAr ? 'تثبيت في الأعلى' : 'Pin to top')}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartEdit(note)}
                            className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs transition cursor-pointer"
                            title={isAr ? 'تعديل' : 'Edit'}
                          >
                            {isAr ? 'تعديل' : 'Edit'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs transition cursor-pointer"
                            title={isAr ? 'حذف' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Title */}
                      <h4 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
                        {note.title}
                      </h4>

                      {/* Content Body */}
                      <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {note.content}
                      </p>

                      {/* Checklist Tasks (Interactive) */}
                      {checklist.length > 0 && (
                        <div className="mt-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                            <span className="inline-flex items-center gap-1.5">
                              <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{isAr ? 'بنود المراجعة والتنفيذ:' : 'Action Checklist:'}</span>
                            </span>
                            <span className="text-[11px] font-black text-[#191B1F] tabular-nums">
                              {doneCount} / {checklist.length} ({Math.round((doneCount / checklist.length) * 100)}%)
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {checklist.map((task) => (
                              <button
                                key={task.id}
                                type="button"
                                onClick={() => handleToggleChecklistItem(note.id, task.id)}
                                className={`w-full text-start flex items-center gap-2 rounded-lg p-1.5 text-xs transition cursor-pointer ${
                                  task.done
                                    ? 'bg-emerald-50/80 text-emerald-900 line-through opacity-85'
                                    : 'bg-white hover:bg-slate-100 text-slate-800'
                                }`}
                              >
                                {task.done ? (
                                  <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-400 shrink-0" />
                                )}
                                <span className="flex-1 truncate">{task.text}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Note Footer Metadata */}
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-slate-500">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {note.date}
                          </span>
                          {note.author && (
                            <span className="inline-flex items-center gap-1">
                              <User className="w-3 h-3 text-slate-400" />
                              {note.author}
                            </span>
                          )}
                        </div>

                        {note.updatedAt && (
                          <span className="text-[10px] text-amber-800 font-bold">
                            {isAr ? 'تم تعديل الملاحظة' : 'Edited'}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs shrink-0">
          <span className="text-slate-500 font-bold">
            {isAr
              ? `إجمالي الملاحظات: ${notes.length} · مطابقة للتصفية: ${filteredNotes.length}`
              : `Total notes: ${notes.length} · Showing: ${filteredNotes.length}`}
          </span>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-project-notes-modal-footer-btn"
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-1.5 font-bold text-slate-700 cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
