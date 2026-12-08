import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bath,
  BedDouble,
  BedSingle,
  Briefcase,
  Building2,
  Columns2,
  Copy,
  DoorClosed,
  DoorOpen,
  Download,
  Droplet,
  Eye,
  EyeOff,
  FileDown,
  FilePlus2,
  FileSpreadsheet,
  Grid,
  GripVertical,
  Home,
  Layers,
  Maximize2,
  Monitor,
  MousePointerClick,
  MoveHorizontal,
  Paintbrush,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Search,
  Sofa,
  Sparkles,
  SquareDot,
  Sun,
  Trash2,
  Users,
  UtensilsCrossed,
  Wand2,
  Waves,
  Wifi,
  Wind,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  calculateFloorPlanMetrics,
  createFloorPlanFromPreset,
  FLOOR_PLAN_CATALOG,
  FLOOR_PLAN_COLOR_SWATCHES,
  FLOOR_PLAN_PRESETS,
  type FloorPlanCatalogEntry,
} from '../data/floorPlanTemplates';
import type {
  AppState,
  FloorPlanElement,
  FloorPlanElementCategory,
  FloorPlanProject,
  FloorPlanTemplateType,
} from '../types';
import { uid } from '../utils/fileHelpers';
import { exportElementToPdf, triggerSafePrint } from '../utils/pdfExport';
import { ArchitecturalCadShape, CatalogMiniShapePreview } from './FloorPlanShapes';

interface FloorPlanStudioViewProps {
  state: AppState;
  onSavePlan: (plan: FloorPlanProject) => void;
  onDeletePlan: (id: string) => void;
  onPushToInvoice: (desc: string, unit: string, qty: number, price: number) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const PX_PER_METER = 44;

function renderIconByKey(iconKey: string, className = 'w-4 h-4') {
  switch (iconKey) {
    case 'building':
      return <Building2 className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'sofa':
      return <Sofa className={className} />;
    case 'bed_double':
      return <BedDouble className={className} />;
    case 'bed_single':
      return <BedSingle className={className} />;
    case 'utensils':
      return <UtensilsCrossed className={className} />;
    case 'bath':
      return <Bath className={className} />;
    case 'dining':
      return <UtensilsCrossed className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'monitor':
      return <Monitor className={className} />;
    case 'move_horizontal':
      return <MoveHorizontal className={className} />;
    case 'brick':
      return <Layers className={className} />;
    case 'wall_line':
      return <Columns2 className={className} />;
    case 'square_dot':
      return <SquareDot className={className} />;
    case 'door_open':
      return <DoorOpen className={className} />;
    case 'door_closed':
      return <DoorClosed className={className} />;
    case 'panel_split':
      return <Columns2 className={className} />;
    case 'window':
      return <Grid className={className} />;
    case 'maximize':
      return <Maximize2 className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'droplet':
      return <Droplet className={className} />;
    case 'waves':
      return <Waves className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'wifi':
      return <Wifi className={className} />;
    case 'archive':
      return <Archive className={className} />;
    default:
      return <Plus className={className} />;
  }
}

const CATEGORY_TABS: Array<{
  id: 'all' | FloorPlanElementCategory;
  ar: string;
  en: string;
  iconKey: string;
  circleClass: string;
}> = [
  { id: 'all', ar: 'الكل', en: 'All', iconKey: 'sparkles', circleClass: 'bg-slate-200 text-[#0b2242]' },
  { id: 'room', ar: 'الغرف والفضاءات', en: 'Rooms', iconKey: 'home', circleClass: 'bg-sky-100 text-[#1e4e8c]' },
  { id: 'wall', ar: 'الحوائط والأعمدة', en: 'Walls & Columns', iconKey: 'brick', circleClass: 'bg-slate-200 text-slate-800' },
  { id: 'door', ar: 'الأبواب', en: 'Doors', iconKey: 'door_open', circleClass: 'bg-amber-100 text-amber-800' },
  { id: 'window', ar: 'الشبابيك والواجهات', en: 'Windows', iconKey: 'window', circleClass: 'bg-cyan-100 text-cyan-800' },
  { id: 'network', ar: 'الشبكات والـ MEP', en: 'Networks (MEP)', iconKey: 'zap', circleClass: 'bg-yellow-100 text-amber-700' },
  { id: 'furniture', ar: 'الأثاث والتجهيزات', en: 'Furniture', iconKey: 'sofa', circleClass: 'bg-rose-100 text-rose-700' },
];

const CATEGORY_ORDER: Record<FloorPlanElementCategory, number> = {
  room: 1,
  wall: 2,
  window: 3,
  door: 4,
  furniture: 5,
  network: 6,
};

type DragInteraction =
  | {
      mode: 'move';
      id: string;
      startClientX: number;
      startClientY: number;
      origXM: number;
      origYM: number;
    }
  | {
      mode: 'resize_w' | 'resize_h' | 'resize_both';
      id: string;
      startClientX: number;
      startClientY: number;
      origW: number;
      origH: number;
    };

export const FloorPlanStudioView: React.FC<FloorPlanStudioViewProps> = ({
  state,
  onSavePlan,
  onDeletePlan,
  onPushToInvoice,
  onToast,
}) => {
  const isAr = state.settings.lang === 'ar';
  const savedPlans = state.floorPlans || [];

  const [activePlan, setActivePlan] = useState<FloorPlanProject>(() => {
    if (savedPlans.length > 0) return savedPlans[0];
    return createFloorPlanFromPreset('apartment', state.settings.lang);
  });
  const [undoStack, setUndoStack] = useState<FloorPlanProject[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(() => activePlan.elements[0]?.id || null);
  const [paletteCategory, setPaletteCategory] = useState<'all' | FloorPlanElementCategory>('all');
  const [paletteSearch, setPaletteSearch] = useState<string>('');
  const [catalogColors, setCatalogColors] = useState<Record<string, { fillColor: string; strokeColor: string }>>({});
  const [armedDropKind, setArmedDropKind] = useState<string | null>(null);
  const [dragHoverPos, setDragHoverPos] = useState<{ kind: string; xM: number; yM: number } | null>(null);

  const [zoom, setZoom] = useState<number>(1);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showNetworks, setShowNetworks] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [autoEncloseRooms, setAutoEncloseRooms] = useState<boolean>(true);
  const [shellWidthM, setShellWidthM] = useState<number>(12);
  const [shellLengthM, setShellLengthM] = useState<number>(10);

  const [paintBrushMode, setPaintBrushMode] = useState<boolean>(false);
  const [brushFillColor, setBrushFillColor] = useState<string>('#E0F2FE');
  const [brushStrokeColor, setBrushStrokeColor] = useState<string>('#0369A1');
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const floorPlanRootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragStateRef = useRef<DragInteraction | null>(null);
  const activeDraggingKindRef = useRef<string | null>(null);

  const metrics = useMemo(() => calculateFloorPlanMetrics(activePlan), [activePlan]);

  const selectedElement = useMemo(
    () => activePlan.elements.find((el) => el.id === selectedId) || null,
    [activePlan.elements, selectedId]
  );

  const sortedElements = useMemo(() => {
    return [...activePlan.elements]
      .filter((el) => showNetworks || el.category !== 'network')
      .sort((a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]);
  }, [activePlan.elements, showNetworks]);

  const filteredCatalog = useMemo(() => {
    const q = paletteSearch.trim().toLowerCase();
    return FLOOR_PLAN_CATALOG.filter((item) => {
      if (paletteCategory !== 'all' && item.category !== paletteCategory) return false;
      if (!q) return true;
      return (
        item.labelAr.toLowerCase().includes(q) ||
        item.labelEn.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
      );
    });
  }, [paletteCategory, paletteSearch]);

  const getCatalogColors = (entry: FloorPlanCatalogEntry) =>
    catalogColors[entry.kind] || { fillColor: entry.fillColor, strokeColor: entry.strokeColor };

  const setCatalogIconColor = (kind: string, patch: { fillColor?: string; strokeColor?: string }) => {
    const base = FLOOR_PLAN_CATALOG.find((c) => c.kind === kind);
    if (!base) return;
    setCatalogColors((prev) => {
      const curr = prev[kind] || { fillColor: base.fillColor, strokeColor: base.strokeColor };
      return {
        ...prev,
        [kind]: {
          fillColor: patch.fillColor ?? curr.fillColor,
          strokeColor: patch.strokeColor ?? curr.strokeColor,
        },
      };
    });
  };

  const pushUndoSnapshot = (snapshot: FloorPlanProject) => {
    setUndoStack((prev) => [snapshot, ...prev].slice(0, 15));
  };

  const updateActivePlan = (updater: (prev: FloorPlanProject) => FloorPlanProject, recordUndo = true) => {
    setActivePlan((prev) => {
      if (recordUndo) pushUndoSnapshot(prev);
      const next = updater(prev);
      return { ...next, updatedAt: Date.now() };
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [latest, ...rest] = undoStack;
    setUndoStack(rest);
    setActivePlan(latest);
    onToast(isAr ? 'تم التراجع عن آخر تعديل' : 'Reverted last action', 'info');
  };

  const updateSelectedElement = (patch: Partial<FloorPlanElement>, recordUndo = false) => {
    if (!selectedId) return;
    updateActivePlan(
      (prev) => ({
        ...prev,
        elements: prev.elements.map((el) => (el.id === selectedId ? { ...el, ...patch } : el)),
      }),
      recordUndo
    );
  };

  const handleLoadPreset = (templateType: FloorPlanTemplateType) => {
    const fresh = createFloorPlanFromPreset(templateType, state.settings.lang);
    pushUndoSnapshot(activePlan);
    setActivePlan(fresh);
    setSelectedId(fresh.elements[0]?.id || null);
    onSavePlan(fresh);
    onToast(
      isAr ? `تم إنشاء وتفعيل مخطط "${fresh.name}"` : `Loaded "${fresh.name}" template`,
      'success'
    );
  };

  const handleBuildOuterShell = () => {
    const w = Math.max(4, Math.min(36, Number(shellWidthM) || 12));
    const l = Math.max(4, Math.min(36, Number(shellLengthM) || 10));
    const t = 0.25;
    const ox = 0.75;
    const oy = 0.75;
    const extWallCatalog = FLOOR_PLAN_CATALOG.find((c) => c.kind === 'exterior_wall')!;
    const doorCatalog = FLOOR_PLAN_CATALOG.find((c) => c.kind === 'main_double_door')!;
    const winCatalog = FLOOR_PLAN_CATALOG.find((c) => c.kind === 'window_standard')!;

    const shellElements: FloorPlanElement[] = [
      {
        id: uid('fp_w'),
        category: 'wall',
        kind: 'exterior_wall',
        labelAr: 'حائط خارجي علوي',
        labelEn: 'Top Exterior Wall',
        xM: ox,
        yM: oy,
        widthM: w,
        lengthM: t,
        heightM: activePlan.ceilingHeightM,
        thicknessM: t,
        rotationDeg: 0,
        fillColor: extWallCatalog.fillColor,
        strokeColor: extWallCatalog.strokeColor,
      },
      {
        id: uid('fp_w'),
        category: 'wall',
        kind: 'exterior_wall',
        labelAr: 'حائط خارجي سفلي',
        labelEn: 'Bottom Exterior Wall',
        xM: ox,
        yM: oy + l - t,
        widthM: w,
        lengthM: t,
        heightM: activePlan.ceilingHeightM,
        thicknessM: t,
        rotationDeg: 0,
        fillColor: extWallCatalog.fillColor,
        strokeColor: extWallCatalog.strokeColor,
      },
      {
        id: uid('fp_w'),
        category: 'wall',
        kind: 'exterior_wall',
        labelAr: 'حائط خارجي أيسر',
        labelEn: 'Left Exterior Wall',
        xM: ox,
        yM: oy + t,
        widthM: t,
        lengthM: Math.max(1, l - t * 2),
        heightM: activePlan.ceilingHeightM,
        thicknessM: t,
        rotationDeg: 0,
        fillColor: extWallCatalog.fillColor,
        strokeColor: extWallCatalog.strokeColor,
      },
      {
        id: uid('fp_w'),
        category: 'wall',
        kind: 'exterior_wall',
        labelAr: 'حائط خارجي أيمن',
        labelEn: 'Right Exterior Wall',
        xM: ox + w - t,
        yM: oy + t,
        widthM: t,
        lengthM: Math.max(1, l - t * 2),
        heightM: activePlan.ceilingHeightM,
        thicknessM: t,
        rotationDeg: 0,
        fillColor: extWallCatalog.fillColor,
        strokeColor: extWallCatalog.strokeColor,
      },
      {
        id: uid('fp_d'),
        category: 'door',
        kind: 'main_double_door',
        labelAr: 'باب المدخل الرئيسي',
        labelEn: 'Main Entrance Door',
        xM: ox + Math.max(0.8, w * 0.2),
        yM: oy - 0.05,
        widthM: doorCatalog.widthM,
        lengthM: doorCatalog.lengthM,
        heightM: doorCatalog.heightM,
        thicknessM: doorCatalog.thicknessM,
        rotationDeg: 0,
        fillColor: doorCatalog.fillColor,
        strokeColor: doorCatalog.strokeColor,
      },
      {
        id: uid('fp_win'),
        category: 'window',
        kind: 'window_standard',
        labelAr: 'شباك واجهة رئيسي',
        labelEn: 'Main Facade Window',
        xM: ox + Math.max(1.0, w * 0.62),
        yM: oy,
        widthM: winCatalog.widthM,
        lengthM: t,
        heightM: winCatalog.heightM,
        thicknessM: winCatalog.thicknessM,
        rotationDeg: 0,
        fillColor: winCatalog.fillColor,
        strokeColor: winCatalog.strokeColor,
      },
    ];

    updateActivePlan((prev) => ({
      ...prev,
      canvasWidthM: Math.max(prev.canvasWidthM, w + 2),
      canvasHeightM: Math.max(prev.canvasHeightM, l + 2),
      elements: [...prev.elements, ...shellElements],
    }));
    setSelectedId(shellElements[0].id);
    onToast(
      isAr
        ? `تم بناء الهيكل الخارجي (${w}×${l} م) مع المدخل الرئيسي`
        : `Built exterior shell (${w}×${l}m) with main entrance`,
      'success'
    );
  };

  const handleAddCatalogElement = (
    entry: FloorPlanCatalogEntry,
    dropCoords?: { xM: number; yM: number }
  ) => {
    const countSame = activePlan.elements.filter((e) => e.kind === entry.kind).length;
    const offset = (countSame % 5) * 0.45;
    const rawXM = dropCoords ? dropCoords.xM - entry.widthM / 2 : 1.2 + offset;
    const rawYM = dropCoords ? dropCoords.yM - entry.lengthM / 2 : 1.2 + offset;
    const snap = (v: number) => (snapToGrid ? Math.round(v * 4) / 4 : Math.round(v * 100) / 100);
    const xM = Math.max(0.25, Math.min(activePlan.canvasWidthM - entry.widthM - 0.2, snap(rawXM)));
    const yM = Math.max(0.25, Math.min(activePlan.canvasHeightM - entry.lengthM - 0.2, snap(rawYM)));
    const customColors = getCatalogColors(entry);

    const newEl: FloorPlanElement = {
      id: uid('fp_el'),
      category: entry.category,
      kind: entry.kind,
      labelAr: countSame > 0 ? `${entry.labelAr} (${countSame + 1})` : entry.labelAr,
      labelEn: countSame > 0 ? `${entry.labelEn} (${countSame + 1})` : entry.labelEn,
      xM,
      yM,
      widthM: entry.widthM,
      lengthM: entry.lengthM,
      heightM: entry.category === 'room' || entry.category === 'wall' ? activePlan.ceilingHeightM : entry.heightM,
      thicknessM: entry.thicknessM,
      rotationDeg: 0,
      fillColor: paintBrushMode ? brushFillColor : customColors.fillColor,
      strokeColor: paintBrushMode ? brushStrokeColor : customColors.strokeColor,
      opacity: entry.category === 'room' ? 0.82 : 0.95,
    };

    const extras: FloorPlanElement[] = [];
    if (entry.category === 'room' && autoEncloseRooms) {
      const wallCat = FLOOR_PLAN_CATALOG.find((c) => c.kind === 'interior_wall')!;
      const doorCat = FLOOR_PLAN_CATALOG.find((c) => c.kind === 'single_door')!;
      const t = 0.14;
      extras.push(
        {
          id: uid('fp_rw'),
          category: 'wall',
          kind: 'interior_wall',
          labelAr: `حائط ${entry.labelAr}`,
          labelEn: `${entry.labelEn} Wall`,
          xM,
          yM,
          widthM: entry.widthM,
          lengthM: t,
          heightM: activePlan.ceilingHeightM,
          thicknessM: t,
          rotationDeg: 0,
          fillColor: wallCat.fillColor,
          strokeColor: wallCat.strokeColor,
        },
        {
          id: uid('fp_rw'),
          category: 'wall',
          kind: 'interior_wall',
          labelAr: `حائط ${entry.labelAr}`,
          labelEn: `${entry.labelEn} Wall`,
          xM,
          yM: yM + entry.lengthM - t,
          widthM: entry.widthM,
          lengthM: t,
          heightM: activePlan.ceilingHeightM,
          thicknessM: t,
          rotationDeg: 0,
          fillColor: wallCat.fillColor,
          strokeColor: wallCat.strokeColor,
        },
        {
          id: uid('fp_rd'),
          category: 'door',
          kind: 'single_door',
          labelAr: `باب ${entry.labelAr}`,
          labelEn: `${entry.labelEn} Door`,
          xM: xM + Math.min(0.4, entry.widthM * 0.15),
          yM: yM + entry.lengthM - t,
          widthM: doorCat.widthM,
          lengthM: doorCat.lengthM,
          heightM: doorCat.heightM,
          thicknessM: doorCat.thicknessM,
          rotationDeg: 0,
          fillColor: doorCat.fillColor,
          strokeColor: doorCat.strokeColor,
        }
      );
    }

    updateActivePlan((prev) => ({
      ...prev,
      elements: [...prev.elements, newEl, ...extras],
    }));
    setSelectedId(newEl.id);
    setArmedDropKind(null);
    onToast(
      isAr
        ? `تم إفلات "${entry.labelAr}"${extras.length > 0 ? ' مع الحوائط والباب' : ''} على المخطط`
        : `Dropped "${entry.labelEn}"${extras.length > 0 ? ' with walls & door' : ''} onto plan`,
      'info'
    );
  };

  const clientPointToPlanMeters = (clientX: number, clientY: number) => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;
    return {
      xM: Math.max(0, Math.min(activePlan.canvasWidthM, normX * activePlan.canvasWidthM)),
      yM: Math.max(0, Math.min(activePlan.canvasHeightM, normY * activePlan.canvasHeightM)),
    };
  };

  const handleCanvasDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const kind = activeDraggingKindRef.current || e.dataTransfer.getData('text/plain');
    if (!kind) return;
    const pt = clientPointToPlanMeters(e.clientX, e.clientY);
    if (!pt) return;
    setDragHoverPos({ kind, xM: pt.xM, yM: pt.yM });
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const kind =
      e.dataTransfer.getData('application/x-floorplan-kind') ||
      e.dataTransfer.getData('text/plain') ||
      activeDraggingKindRef.current;
    activeDraggingKindRef.current = null;
    setDragHoverPos(null);
    if (!kind) return;
    const entry = FLOOR_PLAN_CATALOG.find((c) => c.kind === kind);
    if (!entry) return;
    const pt = clientPointToPlanMeters(e.clientX, e.clientY);
    handleAddCatalogElement(entry, pt || undefined);
  };

  const handleDuplicateSelected = () => {
    if (!selectedElement) return;
    const copy: FloorPlanElement = {
      ...selectedElement,
      id: uid('fp_el'),
      xM: Math.min(activePlan.canvasWidthM - 0.5, selectedElement.xM + 0.6),
      yM: Math.min(activePlan.canvasHeightM - 0.5, selectedElement.yM + 0.6),
      labelAr: `${selectedElement.labelAr} (نسخة)`,
      labelEn: `${selectedElement.labelEn} (Copy)`,
    };
    updateActivePlan((prev) => ({
      ...prev,
      elements: [...prev.elements, copy],
    }));
    setSelectedId(copy.id);
  };

  const handleDeleteSelected = () => {
    if (!selectedElement) return;
    const deletedLabel = isAr ? selectedElement.labelAr : selectedElement.labelEn;
    updateActivePlan((prev) => ({
      ...prev,
      elements: prev.elements.filter((el) => el.id !== selectedElement.id),
    }));
    setSelectedId(null);
    onToast(isAr ? `تم حذف "${deletedLabel}"` : `Deleted "${deletedLabel}"`, 'info');
  };

  const handleClearCanvas = () => {
    if (activePlan.elements.length === 0) return;
    updateActivePlan((prev) => ({ ...prev, elements: [] }));
    setSelectedId(null);
    onToast(isAr ? 'تم إفراغ لوحة الرسم مع الاحتفاظ بإمكانية التراجع' : 'Cleared canvas (Undo available)', 'info');
  };

  const handleApplyColorToCategory = () => {
    if (!selectedElement) return;
    updateActivePlan((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.category === selectedElement.category
          ? {
              ...el,
              fillColor: selectedElement.fillColor,
              strokeColor: selectedElement.strokeColor,
            }
          : el
      ),
    }));
    onToast(
      isAr
        ? 'تم تعميم اللون على جميع العناصر من نفس الفئة'
        : 'Applied colors to all elements in this category',
      'success'
    );
  };

  const handleNudge = (dx: number, dy: number) => {
    if (!selectedElement) return;
    const step = snapToGrid ? 0.25 : 0.1;
    const nextX = Math.max(0, Math.min(activePlan.canvasWidthM - 0.2, Math.round((selectedElement.xM + dx * step) * 100) / 100));
    const nextY = Math.max(0, Math.min(activePlan.canvasHeightM - 0.2, Math.round((selectedElement.yM + dy * step) * 100) / 100));
    updateSelectedElement({ xM: nextX, yM: nextY });
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGGElement>, el: FloorPlanElement) => {
    e.stopPropagation();
    if (paintBrushMode) {
      updateActivePlan((prev) => ({
        ...prev,
        elements: prev.elements.map((item) =>
          item.id === el.id
            ? { ...item, fillColor: brushFillColor, strokeColor: brushStrokeColor }
            : item
        ),
      }));
      setSelectedId(el.id);
      return;
    }

    pushUndoSnapshot(activePlan);
    setSelectedId(el.id);
    dragStateRef.current = {
      mode: 'move',
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origXM: el.xM,
      origYM: el.yM,
    };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unsupported
    }
  };

  const handleResizeHandleDown = (
    e: React.PointerEvent<SVGCircleElement>,
    el: FloorPlanElement,
    mode: 'resize_w' | 'resize_h' | 'resize_both'
  ) => {
    e.stopPropagation();
    pushUndoSnapshot(activePlan);
    dragStateRef.current = {
      mode,
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origW: el.widthM,
      origH: el.lengthM,
    };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unsupported
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const viewBoxW = activePlan.canvasWidthM * PX_PER_METER;
    const scaleFactor = viewBoxW / rect.width;
    const dxPx = (e.clientX - drag.startClientX) * scaleFactor;
    const dyPx = (e.clientY - drag.startClientY) * scaleFactor;
    const dxM = dxPx / PX_PER_METER;
    const dyM = dyPx / PX_PER_METER;
    const snap = (val: number) => (snapToGrid ? Math.round(val * 4) / 4 : Math.round(val * 100) / 100);

    if (drag.mode === 'move') {
      const nextX = Math.max(0, Math.min(activePlan.canvasWidthM - 0.2, snap(drag.origXM + dxM)));
      const nextY = Math.max(0, Math.min(activePlan.canvasHeightM - 0.2, snap(drag.origYM + dyM)));
      setActivePlan((prev) => ({
        ...prev,
        elements: prev.elements.map((item) =>
          item.id === drag.id ? { ...item, xM: nextX, yM: nextY } : item
        ),
      }));
    } else {
      setActivePlan((prev) => ({
        ...prev,
        elements: prev.elements.map((item) => {
          if (item.id !== drag.id) return item;
          const nextW =
            drag.mode === 'resize_w' || drag.mode === 'resize_both'
              ? Math.max(0.15, snap(drag.origW + dxM))
              : item.widthM;
          const nextH =
            drag.mode === 'resize_h' || drag.mode === 'resize_both'
              ? Math.max(0.1, snap(drag.origH + dyM))
              : item.lengthM;
          return { ...item, widthM: nextW, lengthM: nextH };
        }),
      }));
    }
  };

  const handleSvgPointerUp = () => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      setActivePlan((prev) => ({ ...prev, updatedAt: Date.now() }));
    }
  };

  const handleSaveCurrentPlan = () => {
    onSavePlan(activePlan);
    onToast(
      isAr ? `تم حفظ المخطط "${activePlan.name}" في سجلات النظام` : `Saved plan "${activePlan.name}"`,
      'success'
    );
  };

  const handleExportMeasurementsCsv = () => {
    const headers = isAr
      ? ['اسم العنصر', 'الفئة', 'X (م)', 'Y (م)', 'العرض (م)', 'الطول (م)', 'الارتفاع (م)', 'المساحة (م²)', 'لون التعبئة', 'لون الإطار']
      : ['Element', 'Category', 'X (m)', 'Y (m)', 'Width (m)', 'Length (m)', 'Height (m)', 'Area (m2)', 'Fill Color', 'Stroke Color'];

    const rows = activePlan.elements.map((el) => {
      const area = Math.round(el.widthM * el.lengthM * 100) / 100;
      return [
        `"${(isAr ? el.labelAr : el.labelEn).replace(/"/g, '""')}"`,
        el.category,
        el.xM.toFixed(2),
        el.yM.toFixed(2),
        el.widthM.toFixed(2),
        el.lengthM.toFixed(2),
        el.heightM.toFixed(2),
        area.toFixed(2),
        el.fillColor,
        el.strokeColor,
      ].join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `floorplan_measurements_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(isAr ? 'تم تصدير جدول المقاسات والكميات CSV بنجاح' : 'Exported measurements CSV', 'success');
  };

  const handlePushPlanQuantitiesToInvoice = () => {
    if (metrics.totalRoomAreaM2 > 0) {
      onPushToInvoice(
        isAr ? `أعمال أرضيات وتشطيبات (${activePlan.name})` : `Flooring Works (${activePlan.name})`,
        isAr ? 'م²' : 'm²',
        metrics.totalRoomAreaM2,
        450
      );
    }
    if (metrics.netWallSurfaceM2 > 0) {
      onPushToInvoice(
        isAr ? `أعمال محارة ودهانات حوائط صافية (${activePlan.name})` : `Wall Plaster & Paint Net (${activePlan.name})`,
        isAr ? 'م²' : 'm²',
        metrics.netWallSurfaceM2,
        180
      );
    }
    if (metrics.doorCount > 0) {
      onPushToInvoice(
        isAr ? `توريد وتركيب أبواب داخلية وخارجية (${activePlan.name})` : `Supply & Install Doors (${activePlan.name})`,
        isAr ? 'عدد' : 'Pcs',
        metrics.doorCount,
        6500
      );
    }
    onToast(
      isAr ? 'تم ترحيل مساحات الغرف والحوائط والأبواب للفاتورة بنجاح' : 'Pushed floor, wall & door quantities to Invoice',
      'success'
    );
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const fileName = `${activePlan.name || 'floorplan'}.pdf`;
      await exportElementToPdf(floorPlanRootRef.current, {
        filename: fileName,
        orientation: 'landscape',
        marginMm: 8,
      });
      onToast(isAr ? `تم حفظ المخطط بصيغة PDF بنجاح` : 'Floor plan PDF downloaded.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : isAr ? 'تعذر تصدير المخطط PDF.' : 'Floor plan PDF export failed.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const svgWidthPx = activePlan.canvasWidthM * PX_PER_METER;
  const svgHeightPx = activePlan.canvasHeightM * PX_PER_METER;

  return (
    <div ref={floorPlanRootRef} className="space-y-4 pb-6" data-testid="floorplan-studio-view">
      {/* Studio Header & Ready-Made Templates */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <span className="w-11 h-11 rounded-full bg-[#0b2242] text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
              <Ruler className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#0b2242]">
                {isAr
                  ? 'استوديو رسم الخرط والتخطيط الداخلي والمقاسات'
                  : 'Interior Floor Plan, CAD Symbols & Measurements Studio'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {isAr
                  ? 'أنشئ الخرط بالرموز المعمارية الحقيقية (سرير، باب بمفصلة، كنب، مطبخ، حمام، حوائط وشبكات) مع سحب وتكبير وتلوين كل عنصر.'
                  : 'Create floor plans with authentic CAD symbols (beds, swing doors, sofas, kitchen, bath, walls & MEP) with drag-resize and full coloring.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-45 text-[#0b2242] px-3 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? `تراجع (${undoStack.length})` : `Undo (${undoStack.length})`}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveCurrentPlan}
              data-testid="floorplan-save-btn"
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                <Save className="w-3.5 h-3.5" />
              </span>
              <span>{isAr ? 'حفظ المخطط' : 'Save Plan'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportMeasurementsCsv}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#1e4e8c] hover:bg-[#0b2242] text-white px-3 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                <Download className="w-3.5 h-3.5" />
              </span>
              <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
            </button>
            <button
              type="button"
              onClick={handlePushPlanQuantitiesToInvoice}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#0b2242] px-3 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full bg-[#0b2242]/15 flex items-center justify-center">
                <FileSpreadsheet className="w-3.5 h-3.5" />
              </span>
              <span>{isAr ? 'ترحيل للفاتورة' : 'Push to Invoice'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              data-testid="floorplan-pdf-btn"
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] disabled:opacity-60 text-white px-3.5 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{exportingPdf ? (isAr ? 'جاري التصدير...' : 'Exporting...') : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => triggerSafePrint()}
              data-testid="floorplan-print-btn"
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b2242] px-3 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAr ? 'طباعة' : 'Print'}</span>
            </button>
          </div>
        </div>

        {/* Guided Method 1: Ready Templates Strip */}
        <div className="space-y-2 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-[#0b2242]">
              {isAr ? 'الطريقة 1 — اختر نموذج خرطة جاهز للتعديل الفوري:' : 'Method 1 — Choose a ready floor plan template:'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {FLOOR_PLAN_PRESETS.map((preset) => {
              const isCurrent = activePlan.templateType === preset.type;
              return (
                <button
                  key={preset.type}
                  type="button"
                  data-testid={`floorplan-preset-${preset.type}`}
                  onClick={() => handleLoadPreset(preset.type)}
                  className={`min-h-[54px] rounded-xl border p-2.5 text-start flex items-center gap-2.5 transition cursor-pointer ${
                    isCurrent
                      ? 'border-[#1e4e8c] bg-sky-50/70 shadow-xs'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-[#1e4e8c]/50'
                  }`}
                >
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${preset.circleClass}`}>
                    {renderIconByKey(preset.iconKey, 'w-4 h-4')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#0b2242] truncate">
                      {isAr ? preset.labelAr : preset.labelEn}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {isAr ? preset.defaultAreaLabelAr : preset.defaultAreaLabelEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Guided Method 2: Instant Perimeter Shell Builder */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Wand2 className="w-4 h-4" />
            </span>
            <div>
              <div className="text-xs font-black text-[#0b2242]">
                {isAr
                  ? 'الطريقة 2 — البناء السريع لهيكل الشقة / المنزل بالأمتار:'
                  : 'Method 2 — Quick Outer Shell Wall Builder:'}
              </div>
              <div className="text-[11px] text-slate-600">
                {isAr
                  ? 'أدخل أبعاد المبنى أو الشقة لإنشاء الحوائط الخارجية الأربع + باب المدخل + شباك بضغطة واحدة.'
                  : 'Enter total width × length to auto-build the 4 exterior perimeter walls, main door & window.'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2242]">
              <span>{isAr ? 'العرض (م):' : 'W (m):'}</span>
              <input
                type="number"
                min={4}
                max={36}
                step={0.5}
                value={shellWidthM}
                onChange={(e) => setShellWidthM(Number(e.target.value) || 12)}
                className="w-16 min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-black tabular-nums"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2242]">
              <span>{isAr ? 'الطول (م):' : 'L (m):'}</span>
              <input
                type="number"
                min={4}
                max={36}
                step={0.5}
                value={shellLengthM}
                onChange={(e) => setShellLengthM(Number(e.target.value) || 10)}
                className="w-16 min-h-[38px] rounded-lg border border-slate-300 bg-white px-2 text-xs font-black tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={handleBuildOuterShell}
              data-testid="floorplan-build-shell-btn"
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-1.5 text-xs font-black transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-300" />
              <span>{isAr ? 'بناء الهيكل والمدخل تلقائياً' : 'Build Walls & Door'}</span>
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-1.5 text-xs font-extrabold transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'إفراغ اللوحة' : 'Clear'}</span>
            </button>
          </div>
        </div>

        {/* Saved Plans & Active Plan Metadata Form */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {isAr ? 'المخططات المحفوظة' : 'Saved Floor Plans'}
            </label>
            <div className="flex items-center gap-1.5">
              <select
                value={savedPlans.some((p) => p.id === activePlan.id) ? activePlan.id : ''}
                onChange={(e) => {
                  const found = savedPlans.find((p) => p.id === e.target.value);
                  if (found) {
                    setActivePlan(found);
                    setSelectedId(found.elements[0]?.id || null);
                  }
                }}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-[#0b2242]"
              >
                <option value="">
                  {isAr ? `-- المخطط الحالي (${savedPlans.length} محفوظ) --` : `-- Current Draft (${savedPlans.length} saved) --`}
                </option>
                {savedPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {savedPlans.some((p) => p.id === activePlan.id) && (
                <button
                  type="button"
                  title={isAr ? 'حذف المخطط المحفوظ' : 'Delete saved plan'}
                  onClick={() => {
                    onDeletePlan(activePlan.id);
                    const fallback = createFloorPlanFromPreset('apartment', state.settings.lang);
                    setActivePlan(fallback);
                    setSelectedId(fallback.elements[0]?.id || null);
                  }}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {isAr ? 'اسم الخرطة / الوحدة' : 'Floor Plan Name'}
            </label>
            <input
              type="text"
              value={activePlan.name}
              onChange={(e) => updateActivePlan((p) => ({ ...p, name: e.target.value }), false)}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0b2242]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {isAr ? 'ربط بمشروع' : 'Linked Project'}
            </label>
            <select
              value={activePlan.projectId || ''}
              onChange={(e) => updateActivePlan((p) => ({ ...p, projectId: e.target.value || undefined }), false)}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0b2242]"
            >
              <option value="">{isAr ? 'عام / غير مربوط' : 'Unlinked / Standalone'}</option>
              {state.projects.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'عرض اللوحة (م)' : 'Plan W (m)'}
              </label>
              <input
                type="number"
                min={6}
                max={40}
                step={0.5}
                value={activePlan.canvasWidthM}
                onChange={(e) =>
                  updateActivePlan(
                    (p) => ({
                      ...p,
                      canvasWidthM: Math.max(6, Math.min(40, Number(e.target.value) || 14)),
                    }),
                    false
                  )
                }
                className="w-full min-h-[40px] rounded-xl border border-slate-200 px-2 text-xs font-black tabular-nums text-[#0b2242]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'طول اللوحة (م)' : 'Plan L (m)'}
              </label>
              <input
                type="number"
                min={6}
                max={40}
                step={0.5}
                value={activePlan.canvasHeightM}
                onChange={(e) =>
                  updateActivePlan(
                    (p) => ({
                      ...p,
                      canvasHeightM: Math.max(6, Math.min(40, Number(e.target.value) || 10)),
                    }),
                    false
                  )
                }
                className="w-full min-h-[40px] rounded-xl border border-slate-200 px-2 text-xs font-black tabular-nums text-[#0b2242]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {isAr ? 'ارتفاع السقف (م)' : 'Ceiling (m)'}
              </label>
              <input
                type="number"
                min={2.2}
                max={8}
                step={0.1}
                value={activePlan.ceilingHeightM}
                onChange={(e) =>
                  updateActivePlan(
                    (p) => ({
                      ...p,
                      ceilingHeightM: Math.max(2.2, Math.min(8, Number(e.target.value) || 3)),
                    }),
                    false
                  )
                }
                className="w-full min-h-[40px] rounded-xl border border-slate-200 px-2 text-xs font-black tabular-nums text-[#0b2242]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Summary KPI Cards with Circular Icons */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-sky-100 text-[#1e4e8c] flex items-center justify-center shrink-0">
            <Home className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500">
              {isAr ? 'صافي مساحة الغرف' : 'Net Room Area'}
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums">
              {metrics.totalRoomAreaM2.toFixed(2)} {isAr ? 'م²' : 'm²'}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
              {metrics.roomCount} {isAr ? 'غرف وفضاءات' : 'rooms/zones'}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-slate-200 text-slate-800 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500">
              {isAr ? 'إجمالي أطوال الحوائط' : 'Total Wall Length'}
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums">
              {metrics.totalWallLengthM.toFixed(2)} {isAr ? 'م.ط' : 'm'}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
              {metrics.wallCount} {isAr ? 'حائط وعمود' : 'walls/cols'}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Paintbrush className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500">
              {isAr ? 'صافي مساحة المحارة/الدهان' : 'Net Wall Surface'}
            </div>
            <div className="text-lg font-black text-emerald-700 tabular-nums">
              {metrics.netWallSurfaceM2.toFixed(2)} {isAr ? 'م²' : 'm²'}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
              {isAr ? `بعد خصم ${metrics.openingAreaM2.toFixed(1)} م² فتحات` : `Net of ${metrics.openingAreaM2.toFixed(1)} m² openings`}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500">
              {isAr ? 'الأبواب والشبكات والأثاث' : 'Doors, MEP & Furniture'}
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums">
              {metrics.doorCount + metrics.windowCount} / {metrics.networkCount} / {metrics.furnitureCount}
            </div>
            <div className="text-[10px] text-slate-500">
              {isAr ? 'فتحات / شبكات / أثاث' : 'Openings / MEP / Furniture'}
            </div>
          </div>
        </div>
      </section>

      {/* Main 3-Column Workbench: Architectural SVG Side Panel + Interactive Drop Canvas + Individual Coloring & Metrics Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT/START SIDE PANEL: Draggable Architectural SVG Vector Icons with Individual Per-Icon Coloring */}
        <aside
          data-testid="architectural-svg-side-panel"
          className="lg:col-span-4 xl:col-span-3 rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs space-y-3 no-print"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[#0b2242] text-amber-300 flex items-center justify-center shrink-0">
                <FilePlus2 className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-black text-[#0b2242] truncate">
                  {isAr ? 'مكتبة أيقونات SVG المعمارية' : 'SVG Architectural Side Panel'}
                </h3>
                <p className="text-[10px] text-slate-500 truncate">
                  {isAr ? 'اسحب وأفلت على المخطط أو لوّن كل أيقونة' : 'Drag & drop onto plan or color individually'}
                </p>
              </div>
            </div>
          </div>

          {/* Search Icons */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={paletteSearch}
              onChange={(e) => setPaletteSearch(e.target.value)}
              placeholder={isAr ? 'ابحث: سرير، باب، نافذة، أثاث، مطبخ...' : 'Search: bed, door, window, furniture...'}
              className="w-full min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 ps-8 pe-3 text-xs font-bold text-[#0b2242] focus:outline-none focus:border-[#1e4e8c]"
            />
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORY_TABS.map((tab) => {
              const isActive = paletteCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPaletteCategory(tab.id)}
                  className={`min-h-[34px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-[#0b2242] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-white/15 text-amber-300' : tab.circleClass
                    }`}
                  >
                    {renderIconByKey(tab.iconKey, 'w-3 h-3')}
                  </span>
                  <span>{isAr ? tab.ar : tab.en}</span>
                </button>
              );
            })}
          </div>

          {/* Auto-Enclose Room Switch */}
          <label className="flex items-center gap-2 rounded-xl bg-sky-50 border border-sky-200 px-2.5 py-2 text-[11px] font-extrabold text-[#0b2242] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoEncloseRooms}
              onChange={(e) => setAutoEncloseRooms(e.target.checked)}
              className="w-4 h-4 accent-[#1e4e8c] shrink-0"
            />
            <span className="leading-snug">
              {isAr ? 'بناء حوائط وباب تلقائياً مع الغرف' : 'Auto-build walls & door for rooms'}
            </span>
          </label>

          {/* Draggable SVG Vector Icons List with Per-Icon Individual Coloring */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2 max-h-[620px] overflow-y-auto pe-0.5">
            {filteredCatalog.map((item) => {
              const iconCols = getCatalogColors(item);
              const isArmed = armedDropKind === item.kind;
              return (
                <div
                  key={item.kind}
                  draggable
                  onDragStart={(e) => {
                    activeDraggingKindRef.current = item.kind;
                    e.dataTransfer.setData('application/x-floorplan-kind', item.kind);
                    e.dataTransfer.setData('text/plain', item.kind);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onDragEnd={() => {
                    activeDraggingKindRef.current = null;
                    setDragHoverPos(null);
                  }}
                  data-testid={`catalog-drag-${item.kind}`}
                  className={`rounded-xl border p-2 flex flex-col justify-between gap-1.5 transition select-none cursor-grab active:cursor-grabbing ${
                    isArmed
                      ? 'border-[#BA1A24] bg-rose-50/70 ring-1 ring-[#BA1A24]'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-sky-50/60 hover:border-[#1e4e8c]'
                  }`}
                >
                  {/* Top Row: Drag Grip + Circular Category Icon + Dimensions */}
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <GripVertical className="w-3.5 h-3.5" />
                      <span className="text-[9.5px] font-bold text-slate-500 tabular-nums">
                        {item.widthM}×{item.lengthM}م
                      </span>
                    </span>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${item.circleClass}`}>
                      {renderIconByKey(item.iconKey, 'w-3 h-3')}
                    </span>
                  </div>

                  {/* True SVG Vector Preview Reflecting This Icon's Individual Color */}
                  <div
                    onClick={() => handleAddCatalogElement(item)}
                    data-testid={`catalog-add-${item.kind}`}
                    title={isAr ? 'اسحب للمخطط أو اضغط للإضافة' : 'Drag to plan or click to add'}
                    className="flex flex-col items-center justify-center gap-1 py-1 cursor-pointer"
                  >
                    <CatalogMiniShapePreview
                      kind={item.kind}
                      category={item.category}
                      fillColor={iconCols.fillColor}
                      strokeColor={iconCols.strokeColor}
                    />
                    <span className="text-[11px] font-black text-[#0b2242] leading-tight text-center line-clamp-2">
                      {isAr ? item.labelAr : item.labelEn}
                    </span>
                  </div>

                  {/* Individual Per-Icon Coloring + Placement Actions */}
                  <div className="pt-1.5 border-t border-slate-200/70 flex items-center justify-between gap-1">
                    {/* Quick individual swatches + color pickers for THIS icon */}
                    <div className="flex items-center gap-1">
                      <label
                        title={isAr ? 'لون التعبئة لهذه الأيقونة' : 'Fill color for this icon'}
                        className="cursor-pointer inline-flex items-center"
                      >
                        <input
                          type="color"
                          data-testid={`palette-fill-color-${item.kind}`}
                          aria-label={`${isAr ? 'لون تعبئة' : 'Fill'} ${isAr ? item.labelAr : item.labelEn}`}
                          value={iconCols.fillColor}
                          onChange={(e) => setCatalogIconColor(item.kind, { fillColor: e.target.value })}
                          className="w-5 h-5 rounded-full border border-slate-300 cursor-pointer bg-transparent p-0"
                        />
                      </label>
                      <label
                        title={isAr ? 'لون الخط/الإطار لهذه الأيقونة' : 'Stroke color for this icon'}
                        className="cursor-pointer inline-flex items-center"
                      >
                        <input
                          type="color"
                          data-testid={`palette-stroke-color-${item.kind}`}
                          aria-label={`${isAr ? 'لون إطار' : 'Stroke'} ${isAr ? item.labelAr : item.labelEn}`}
                          value={iconCols.strokeColor}
                          onChange={(e) => setCatalogIconColor(item.kind, { strokeColor: e.target.value })}
                          className="w-4 h-4 rounded-full border border-slate-300 cursor-pointer bg-transparent p-0"
                        />
                      </label>
                      {['#E0F2FE', '#FEF3C7', '#D97706'].map((quickHex) => (
                        <button
                          key={quickHex}
                          type="button"
                          onClick={() => setCatalogIconColor(item.kind, { fillColor: quickHex })}
                          className="w-3.5 h-3.5 rounded-full border border-white shadow-2xs cursor-pointer"
                          style={{ backgroundColor: quickHex }}
                          aria-label={`Color ${quickHex}`}
                        />
                      ))}
                    </div>

                    {/* Touch Place Mode / Instant Add */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setArmedDropKind((prev) => (prev === item.kind ? null : item.kind))}
                        title={isAr ? 'تحديد موضع الإفلات بالنقر على المخطط' : 'Click canvas to drop here'}
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition cursor-pointer ${
                          isArmed
                            ? 'bg-[#BA1A24] text-white'
                            : 'bg-slate-200/80 hover:bg-[#1e4e8c] hover:text-white text-slate-700'
                        }`}
                      >
                        <MousePointerClick className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddCatalogElement(item)}
                        title={isAr ? 'إضافة فورية للمخطط' : 'Quick Add'}
                        className="w-6 h-6 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* CENTER STAGE: Interactive Blueprint Drop Canvas */}
        <section className="lg:col-span-8 xl:col-span-6 rounded-2xl bg-white border border-slate-200 p-3 sm:p-4 shadow-xs space-y-3">
          {/* Canvas Toolbar + Rapid Paint Brush Mode */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 no-print">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.15) * 100) / 100))}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b2242] flex items-center justify-center cursor-pointer"
                title={isAr ? 'تصغير' : 'Zoom Out'}
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-black tabular-nums text-[#0b2242] px-1.5">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.0, Math.round((z + 0.15) * 100) / 100))}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b2242] flex items-center justify-center cursor-pointer"
                title={isAr ? 'تكبير' : 'Zoom In'}
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                className={`min-h-[38px] inline-flex items-center gap-1 rounded-xl px-2.5 text-xs font-bold cursor-pointer ${
                  showGrid ? 'bg-sky-100 text-[#1e4e8c]' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>{isAr ? 'الشبكة' : 'Grid'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSnapToGrid((v) => !v)}
                className={`min-h-[38px] inline-flex items-center gap-1 rounded-xl px-2.5 text-xs font-bold cursor-pointer ${
                  snapToGrid ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <span>{isAr ? 'التقاط 25سم' : 'Snap 0.25m'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNetworks((v) => !v)}
                className={`min-h-[38px] inline-flex items-center gap-1 rounded-xl px-2.5 text-xs font-bold cursor-pointer ${
                  showNetworks ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {showNetworks ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{isAr ? 'الشبكات' : 'MEP'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDimensions((v) => !v)}
                className={`min-h-[38px] inline-flex items-center gap-1 rounded-xl px-2.5 text-xs font-bold cursor-pointer ${
                  showDimensions ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>{isAr ? 'المقاسات' : 'Dims'}</span>
              </button>
            </div>

            {/* Instant Paint Brush Mode */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                data-testid="floorplan-paint-brush-toggle"
                onClick={() => setPaintBrushMode((v) => !v)}
                className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                  paintBrushMode
                    ? 'bg-[#BA1A24] text-white shadow-sm'
                    : 'bg-rose-50 text-[#BA1A24] border border-rose-200 hover:bg-rose-100'
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                  <Paintbrush className="w-3.5 h-3.5" />
                </span>
                <span>
                  {paintBrushMode
                    ? isAr
                      ? 'وضع التلوين السريع مفعّل'
                      : 'Paint Brush Active'
                    : isAr
                      ? 'فرشاة التلوين السريع'
                      : 'Paint Brush Mode'}
                </span>
              </button>

              {paintBrushMode && (
                <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl px-2 py-1">
                  <label className="text-[10px] font-bold text-slate-700">{isAr ? 'تعبئة' : 'Fill'}</label>
                  <input
                    type="color"
                    value={brushFillColor}
                    onChange={(e) => setBrushFillColor(e.target.value)}
                    className="w-7 h-7 rounded-full border-0 cursor-pointer bg-transparent"
                  />
                  <label className="text-[10px] font-bold text-slate-700">{isAr ? 'إطار' : 'Stroke'}</label>
                  <input
                    type="color"
                    value={brushStrokeColor}
                    onChange={(e) => setBrushStrokeColor(e.target.value)}
                    className="w-7 h-7 rounded-full border-0 cursor-pointer bg-transparent"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Armed Touch/Click Placement Banner */}
          {armedDropKind && (
            <div className="rounded-xl bg-rose-50 border border-[#BA1A24]/40 px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-black text-[#BA1A24]">
                {isAr
                  ? `انقر على أي موضع داخل المخطط لإفلات "${FLOOR_PLAN_CATALOG.find((c) => c.kind === armedDropKind)?.labelAr || ''}" مباشرة`
                  : `Tap anywhere on the floor plan to place "${FLOOR_PLAN_CATALOG.find((c) => c.kind === armedDropKind)?.labelEn || ''}"`}
              </span>
              <button
                type="button"
                onClick={() => setArmedDropKind(null)}
                className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}

          {/* Interactive SVG Blueprint Drag-and-Drop Scroll Container */}
          <div
            data-testid="floorplan-dropzone"
            onDragOver={handleCanvasDragOver}
            onDragLeave={() => setDragHoverPos(null)}
            onDrop={handleCanvasDrop}
            className={`floorplan-print-dropzone overflow-auto rounded-xl border-2 p-2 max-h-[640px] transition ${
              dragHoverPos
                ? 'border-[#1e4e8c] bg-sky-50/70 shadow-inner'
                : armedDropKind
                  ? 'border-[#BA1A24] bg-rose-50/20'
                  : 'border-slate-300 bg-[#f8fafc]'
            }`}
          >
            <div
              style={{
                width: `${Math.round(svgWidthPx * zoom)}px`,
                minWidth: '100%',
              }}
              className="mx-auto"
            >
              <svg
                ref={svgRef}
                data-testid="floorplan-svg-canvas"
                viewBox={`0 0 ${svgWidthPx} ${svgHeightPx}`}
                className="w-full h-auto block select-none bg-white rounded-lg shadow-inner"
                style={{
                  touchAction: 'none',
                  cursor: armedDropKind ? 'crosshair' : 'default',
                }}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
                onClick={(e) => {
                  if (armedDropKind) {
                    const entry = FLOOR_PLAN_CATALOG.find((c) => c.kind === armedDropKind);
                    const pt = clientPointToPlanMeters(e.clientX, e.clientY);
                    if (entry && pt) {
                      handleAddCatalogElement(entry, pt);
                    }
                    return;
                  }
                  if (!paintBrushMode) setSelectedId(null);
                }}
              >
                <defs>
                  <pattern
                    id="fp-grid-minor"
                    width={PX_PER_METER * 0.5}
                    height={PX_PER_METER * 0.5}
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d={`M ${PX_PER_METER * 0.5} 0 L 0 0 0 ${PX_PER_METER * 0.5}`}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="0.7"
                      strokeDasharray="2 2"
                    />
                  </pattern>
                  <pattern
                    id="fp-grid-major"
                    width={PX_PER_METER}
                    height={PX_PER_METER}
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width={PX_PER_METER} height={PX_PER_METER} fill="url(#fp-grid-minor)" />
                    <path
                      d={`M ${PX_PER_METER} 0 L 0 0 0 ${PX_PER_METER}`}
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>

                {showGrid && <rect width={svgWidthPx} height={svgHeightPx} fill="url(#fp-grid-major)" />}

                {showGrid &&
                  Array.from({ length: Math.floor(activePlan.canvasWidthM) + 1 }).map((_, m) => (
                    <text
                      key={`rx_${m}`}
                      x={m * PX_PER_METER + 4}
                      y={12}
                      fontSize="9"
                      fill="#64748b"
                      fontWeight="700"
                    >
                      {m}m
                    </text>
                  ))}

                {/* Render Authentic Architectural Shapes */}
                {sortedElements.map((el) => {
                  const x = el.xM * PX_PER_METER;
                  const y = el.yM * PX_PER_METER;
                  const w = Math.max(12, el.widthM * PX_PER_METER);
                  const h = Math.max(7, el.lengthM * PX_PER_METER);
                  const isSelected = el.id === selectedId;
                  const cx = x + w / 2;
                  const cy = y + h / 2;

                  return (
                    <g
                      key={el.id}
                      data-testid={`fp-element-${el.id}`}
                      transform={`rotate(${el.rotationDeg || 0} ${cx} ${cy})`}
                      onPointerDown={(e) => {
                        if (armedDropKind) return;
                        handleSvgPointerDown(e, el);
                      }}
                      onClick={(e) => {
                        if (armedDropKind) return;
                        e.stopPropagation();
                      }}
                      style={{ cursor: paintBrushMode ? 'crosshair' : armedDropKind ? 'crosshair' : 'move' }}
                    >
                      <ArchitecturalCadShape
                        el={el}
                        x={x}
                        y={y}
                        w={w}
                        h={h}
                        isSelected={isSelected}
                        isAr={isAr}
                        showDimensions={showDimensions}
                      />

                      {/* Selection Border + Direct Corner Resize Handles */}
                      {isSelected && (
                        <>
                          <rect
                            x={x - 2}
                            y={y - 2}
                            width={w + 4}
                            height={h + 4}
                            fill="none"
                            stroke="#BA1A24"
                            strokeWidth="1.2"
                            strokeDasharray="4 2"
                            pointerEvents="none"
                          />
                          {/* Right Edge Width Resize Handle */}
                          <circle
                            cx={x + w}
                            cy={cy}
                            r={6}
                            fill="#ffffff"
                            stroke="#BA1A24"
                            strokeWidth="2.2"
                            style={{ cursor: 'ew-resize' }}
                            onPointerDown={(e) => handleResizeHandleDown(e, el, 'resize_w')}
                          />
                          {/* Bottom Edge Length Resize Handle */}
                          <circle
                            cx={cx}
                            cy={y + h}
                            r={6}
                            fill="#ffffff"
                            stroke="#BA1A24"
                            strokeWidth="2.2"
                            style={{ cursor: 'ns-resize' }}
                            onPointerDown={(e) => handleResizeHandleDown(e, el, 'resize_h')}
                          />
                          {/* Bottom-Right Diagonal Resize Handle */}
                          <circle
                            cx={x + w}
                            cy={y + h}
                            r={7}
                            fill="#BA1A24"
                            stroke="#ffffff"
                            strokeWidth="2"
                            style={{ cursor: 'nwse-resize' }}
                            onPointerDown={(e) => handleResizeHandleDown(e, el, 'resize_both')}
                          />
                        </>
                      )}
                    </g>
                  );
                })}

                {/* Live Drag-Over Ghost Drop Preview */}
                {dragHoverPos && (() => {
                  const hoverEntry = FLOOR_PLAN_CATALOG.find((c) => c.kind === dragHoverPos.kind);
                  if (!hoverEntry) return null;
                  const cols = getCatalogColors(hoverEntry);
                  const snap = (v: number) => (snapToGrid ? Math.round(v * 4) / 4 : v);
                  const gxM = Math.max(0.25, snap(dragHoverPos.xM - hoverEntry.widthM / 2));
                  const gyM = Math.max(0.25, snap(dragHoverPos.yM - hoverEntry.lengthM / 2));
                  const gx = gxM * PX_PER_METER;
                  const gy = gyM * PX_PER_METER;
                  const gw = Math.max(12, hoverEntry.widthM * PX_PER_METER);
                  const gh = Math.max(7, hoverEntry.lengthM * PX_PER_METER);
                  return (
                    <g opacity={0.72} pointerEvents="none">
                      <ArchitecturalCadShape
                        el={{
                          id: 'drag_ghost',
                          category: hoverEntry.category,
                          kind: hoverEntry.kind,
                          labelAr: hoverEntry.labelAr,
                          labelEn: hoverEntry.labelEn,
                          widthM: hoverEntry.widthM,
                          lengthM: hoverEntry.lengthM,
                          fillColor: cols.fillColor,
                          strokeColor: cols.strokeColor,
                          opacity: 0.7,
                        }}
                        x={gx}
                        y={gy}
                        w={gw}
                        h={gh}
                        isSelected={true}
                        isAr={isAr}
                        showDimensions={false}
                      />
                      <rect
                        x={gx - 3}
                        y={gy - 3}
                        width={gw + 6}
                        height={gh + 6}
                        fill="none"
                        stroke="#1e4e8c"
                        strokeWidth="2"
                        strokeDasharray="5 3"
                      />
                    </g>
                  );
                })()}
              </svg>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {isAr
                ? 'اسحب أي أيقونة من اللوحة الجانبية وأفلتها هنا، أو اضغط على أي عنصر لتلوينه وتعديل مقاساته.'
                : 'Drag any SVG icon from the side panel & drop here, or click any item to color & resize.'}
            </span>
            <span className="font-bold text-[#0b2242] tabular-nums">
              {activePlan.canvasWidthM}م × {activePlan.canvasHeightM}م ({activePlan.elements.length} {isAr ? 'عنصر' : 'items'})
            </span>
          </div>
        </section>

        {/* RIGHT/END PANEL: Individual Coloring & Measurements Inspector */}
        <aside className="lg:col-span-12 xl:col-span-3 rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-4 no-print">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-rose-100 text-[#BA1A24] flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-black text-[#0b2242]">
                {isAr ? 'تعديل المقاسات والألوان' : 'Measurements & Color Inspector'}
              </h3>
            </div>
          </div>

          {!selectedElement ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center space-y-2">
              <span className="w-11 h-11 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center mx-auto">
                <Ruler className="w-5 h-5" />
              </span>
              <p className="text-xs font-bold text-slate-600">
                {isAr
                  ? 'اضغط على أي غرفة أو سرير أو باب أو حائط أو شبكة في المخطط لتعديل مقاساتها وألوانها.'
                  : 'Select any element on the floor plan to edit its dimensions and colors.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5" data-testid="floorplan-inspector">
              {/* Live Mini Shape Preview of Selected Element */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CatalogMiniShapePreview
                    kind={selectedElement.kind}
                    category={selectedElement.category}
                    fillColor={selectedElement.fillColor}
                    strokeColor={selectedElement.strokeColor}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#0b2242] truncate">
                      {isAr ? selectedElement.labelAr : selectedElement.labelEn}
                    </div>
                    <div className="text-[10px] text-slate-500 tabular-nums">
                      {selectedElement.widthM.toFixed(2)}×{selectedElement.lengthM.toFixed(2)}م
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedElement({ rotationDeg: (selectedElement.rotationDeg + 90) % 360 })
                  }
                  className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 hover:border-[#1e4e8c] px-2.5 text-[11px] font-bold text-[#0b2242] cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>90°</span>
                </button>
              </div>

              {/* Selected Label */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isAr ? 'اسم ووصف العنصر' : 'Element Label'}
                </label>
                <input
                  type="text"
                  value={isAr ? selectedElement.labelAr : selectedElement.labelEn}
                  onChange={(e) =>
                    updateSelectedElement(isAr ? { labelAr: e.target.value } : { labelEn: e.target.value })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 text-xs font-black text-[#0b2242]"
                />
              </div>

              {/* Exact Metric Measurements */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#0b2242]">
                    {isAr ? 'تسجيل المقاسات الدقيقة (بالمتر)' : 'Exact Measurements (m)'}
                  </span>
                  <span className="text-xs font-black text-[#1e4e8c] tabular-nums">
                    {(selectedElement.widthM * selectedElement.lengthM).toFixed(2)} {isAr ? 'م²' : 'm²'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      {isAr ? 'العرض W (م)' : 'Width W (m)'}
                    </label>
                    <input
                      type="number"
                      min={0.1}
                      max={40}
                      step={0.05}
                      data-testid="inspector-width-input"
                      value={selectedElement.widthM}
                      onChange={(e) =>
                        updateSelectedElement({ widthM: Math.max(0.1, Number(e.target.value) || 0.1) })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-black tabular-nums text-[#0b2242]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      {isAr ? 'الطول / العمق L (م)' : 'Length L (m)'}
                    </label>
                    <input
                      type="number"
                      min={0.05}
                      max={40}
                      step={0.05}
                      data-testid="inspector-length-input"
                      value={selectedElement.lengthM}
                      onChange={(e) =>
                        updateSelectedElement({ lengthM: Math.max(0.05, Number(e.target.value) || 0.05) })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-black tabular-nums text-[#0b2242]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      {isAr ? 'الارتفاع H (م)' : 'Height H (m)'}
                    </label>
                    <input
                      type="number"
                      min={0.1}
                      max={10}
                      step={0.05}
                      value={selectedElement.heightM}
                      onChange={(e) =>
                        updateSelectedElement({ heightM: Math.max(0.1, Number(e.target.value) || 0.1) })
                      }
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-black tabular-nums text-[#0b2242]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      {isAr ? 'الدوران (°)' : 'Rotation (°)'}
                    </label>
                    <input
                      type="number"
                      step={15}
                      value={selectedElement.rotationDeg}
                      onChange={(e) => updateSelectedElement({ rotationDeg: Number(e.target.value) || 0 })}
                      className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-black tabular-nums text-[#0b2242]"
                    />
                  </div>
                </div>

                {/* Quick 0 / 90 / 180 / 270 Rotation Buttons */}
                <div className="grid grid-cols-4 gap-1">
                  {[0, 90, 180, 270].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => updateSelectedElement({ rotationDeg: deg })}
                      className={`min-h-[30px] rounded-lg text-[11px] font-black tabular-nums cursor-pointer ${
                        selectedElement.rotationDeg % 360 === deg
                          ? 'bg-[#0b2242] text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>

                {/* Mobile Touch Nudge Pad */}
                <div className="pt-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                    X: {selectedElement.xM.toFixed(2)}م • Y: {selectedElement.yM.toFixed(2)}م
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleNudge(-1, 0)}
                      className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                      aria-label="Move Left"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNudge(0, -1)}
                      className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                      aria-label="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNudge(0, 1)}
                      className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                      aria-label="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNudge(1, 0)}
                      className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                      aria-label="Move Right"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Full Color Customization Section */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#0b2242]">
                    {isAr ? 'تخصيص الألوان لهذا العنصر' : 'Customize Element Colors'}
                  </span>
                  <span
                    className="w-5 h-5 rounded-full border border-slate-300"
                    style={{ backgroundColor: selectedElement.fillColor }}
                  />
                </div>

                {/* Native Custom Color Pickers */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 cursor-pointer">
                    <span className="text-[11px] font-bold text-slate-700">
                      {isAr ? 'لون التعبئة' : 'Fill Color'}
                    </span>
                    <input
                      type="color"
                      data-testid="inspector-fill-color"
                      value={selectedElement.fillColor}
                      onChange={(e) => updateSelectedElement({ fillColor: e.target.value })}
                      className="w-7 h-7 rounded-full border-0 cursor-pointer bg-transparent"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 cursor-pointer">
                    <span className="text-[11px] font-bold text-slate-700">
                      {isAr ? 'لون الإطار/الخط' : 'Stroke Color'}
                    </span>
                    <input
                      type="color"
                      data-testid="inspector-stroke-color"
                      value={selectedElement.strokeColor}
                      onChange={(e) => updateSelectedElement({ strokeColor: e.target.value })}
                      className="w-7 h-7 rounded-full border-0 cursor-pointer bg-transparent"
                    />
                  </label>
                </div>

                {/* Individual Opacity Control */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
                    <span>{isAr ? 'شفافية اللون للأيقونة' : 'Icon Color Opacity'}</span>
                    <span className="tabular-nums">{Math.round((selectedElement.opacity ?? 0.9) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={selectedElement.opacity ?? 0.9}
                    onChange={(e) => updateSelectedElement({ opacity: Number(e.target.value) })}
                    className="w-full accent-[#1e4e8c] cursor-pointer"
                  />
                </div>

                {/* Curated Swatches Grid */}
                <div>
                  <div className="text-[10px] font-bold text-slate-500 mb-1.5">
                    {isAr ? 'ألوان جاهزة (دهانات / خشب / حوائط / شبكات):' : 'Architectural Swatches:'}
                  </div>
                  <div className="grid grid-cols-8 gap-1.5">
                    {FLOOR_PLAN_COLOR_SWATCHES.map((sw) => {
                      const activeSwatch = selectedElement.fillColor.toUpperCase() === sw.hex.toUpperCase();
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          title={isAr ? sw.nameAr : sw.nameEn}
                          onClick={() =>
                            updateSelectedElement({
                              fillColor: sw.hex,
                              strokeColor: sw.strokeHex,
                            })
                          }
                          className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                            activeSwatch ? 'border-[#BA1A24] scale-110 shadow-sm' : 'border-white shadow-2xs'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleApplyColorToCategory}
                  className="w-full min-h-[38px] rounded-xl bg-white border border-slate-300 hover:border-[#1e4e8c] text-[#0b2242] text-[11px] font-extrabold transition cursor-pointer"
                >
                  {isAr ? 'تطبيق نفس اللون على جميع عناصر هذه الفئة' : 'Apply Color to All in Category'}
                </button>
              </div>

              {/* Duplicate & Delete Actions */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#1e4e8c] text-xs font-extrabold transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تكرار العنصر' : 'Duplicate'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حذف' : 'Delete'}</span>
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Recorded Measurements & Specifications Schedule Table */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-black text-[#0b2242]">
                {isAr ? 'سجل المقاسات والمساحات والألوان المسجلة' : 'Recorded Measurements & Color Schedule'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isAr
                  ? 'اضغط على أي صف لتحديده وتعديل مقاساته أو لونه مباشرة على المخطط.'
                  : 'Click any row to select and edit its measurements or colors.'}
              </p>
            </div>
          </div>
          <span className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
            {activePlan.elements.length} {isAr ? 'عنصر مسجل' : 'elements logged'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start border-collapse">
            <thead>
              <tr className="bg-slate-100 text-[#0b2242] font-black">
                <th className="p-2.5 rounded-s-lg text-start">{isAr ? 'العنصر' : 'Element'}</th>
                <th className="p-2.5 text-start">{isAr ? 'الفئة' : 'Category'}</th>
                <th className="p-2.5 text-start">{isAr ? 'العرض × الطول × الارتفاع (م)' : 'W × L × H (m)'}</th>
                <th className="p-2.5 text-start">{isAr ? 'المساحة / المسطح' : 'Area'}</th>
                <th className="p-2.5 rounded-e-lg text-start">{isAr ? 'اللون' : 'Color'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activePlan.elements.map((el) => {
                const catalog = FLOOR_PLAN_CATALOG.find((c) => c.kind === el.kind);
                const area = Math.round(el.widthM * el.lengthM * 100) / 100;
                const isSelected = el.id === selectedId;
                return (
                  <tr
                    key={el.id}
                    onClick={() => setSelectedId(el.id)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-sky-50 font-bold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="p-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                            catalog?.circleClass || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {renderIconByKey(catalog?.iconKey || 'sparkles', 'w-3.5 h-3.5')}
                        </span>
                        <span className="font-bold text-[#0b2242]">{isAr ? el.labelAr : el.labelEn}</span>
                      </div>
                    </td>
                    <td className="p-2.5 text-slate-600">{el.category}</td>
                    <td className="p-2.5 tabular-nums font-bold text-[#0b2242]">
                      {el.widthM.toFixed(2)} × {el.lengthM.toFixed(2)} × {el.heightM.toFixed(2)}
                    </td>
                    <td className="p-2.5 tabular-nums font-black text-[#1e4e8c]">
                      {area.toFixed(2)} {isAr ? 'م²' : 'm²'}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-full border border-slate-300 shrink-0"
                          style={{ backgroundColor: el.fillColor }}
                          title={el.fillColor}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
                          style={{ backgroundColor: el.strokeColor }}
                          title={el.strokeColor}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
