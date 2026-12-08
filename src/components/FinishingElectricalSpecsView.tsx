import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Filter,
  Flame,
  Gauge,
  Layers,
  Palette,
  Search,
  Sliders,
  Sparkles,
  Volume2,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_ELECTRICAL_SPECS,
  DEFAULT_FABRICS,
  DEFAULT_PAINT_COLORS,
  EXTRACTED_IMAGE_PALETTE,
  TWILIGHT_HORIZON_PALETTE,
  type ExtractedColorItem,
} from '../data/defaults';
import type {
  AppState,
  FabricCategory,
  FabricItem,
  PaintBrand,
  PaintColorItem,
  PaintFamily,
  PaintFinishType,
  SystemSettings,
  TabId,
} from '../types';

interface FinishingElectricalSpecsViewProps {
  state: AppState;
  onNavigate: (tab: TabId) => void;
  onToast?: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onUpdateSettings?: (patch: Partial<SystemSettings>) => void;
}

type SpecsSubTab = 'paints' | 'fabrics' | 'electrical' | 'extracted_palette';

const PAINT_FAMILY_LABELS: Record<PaintFamily, { ar: string; en: string }> = {
  crimson_red: { ar: 'الأحمر والقرمزي والتراكوتا', en: 'Crimson, Red & Terracotta' },
  neutral_greige: { ar: 'البيج والجرايج والأوف وايت', en: 'Greige, Beige & Off-White' },
  charcoal_black: { ar: 'الفحمي والأنثراسيت والأسود', en: 'Charcoal, Slate & Black' },
  sky_cyan: { ar: 'السيان والأزرق والكحلي', en: 'Cyan, Sky & Navy' },
  earth_green: { ar: 'الأخضر والزيتوني والليموني', en: 'Lime, Olive & Sage' },
  sunset_gold: { ar: 'شمس الغروب والأصفر والذهبي', en: 'Sunset Gold & Yellow' },
  royal_violet: { ar: 'الموف والبنفسجي واللافندر', en: 'Violet, Purple & Lavender' },
};

const FABRIC_CAT_LABELS: Record<FabricCategory, { ar: string; en: string }> = {
  upholstery: { ar: 'أقمشة التنجيد والكنب والكراسي', en: 'Upholstery & Sofas' },
  curtains: { ar: 'أقمشة الستائر المعمارية (بلاك أوت وشيفون)', en: 'Architectural Curtains' },
  linens_cushions: { ar: 'أقمشة المفارش والوسائد الديكورية', en: 'Bedding, Linens & Cushions' },
};

export const FinishingElectricalSpecsView: React.FC<FinishingElectricalSpecsViewProps> = ({
  state,
  onNavigate,
  onToast,
  onUpdateSettings,
}) => {
  const isAr = state.settings.lang === 'ar';
  const currentTheme = state.settings.themePreset || 'twilight_horizon';

  const [activeSubTab, setActiveSubTab] = useState<SpecsSubTab>('paints');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Paints state
  const [paintSearch, setPaintSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedFamily, setSelectedFamily] = useState<string>('all');
  const [activeFinish, setActiveFinish] = useState<PaintFinishType>('eggshell');
  const [wallSimColor, setWallSimColor] = useState<string | null>(null);

  // Fabrics state
  const [fabricSearch, setFabricSearch] = useState('');
  const [selectedFabricCat, setSelectedFabricCat] = useState<string>('all');
  const [selectedRawMaterial, setSelectedRawMaterial] = useState<string>('all');

  // Electrical Calculator state
  const [calcPowerInput, setCalcPowerInput] = useState<string>('7.5'); // kW
  const [calcPowerUnit, setCalcPowerUnit] = useState<'kw' | 'hp' | 'w'>('kw');
  const [calcPhaseType, setCalcPhaseType] = useState<'single' | 'three'>('three');
  const [calcPowerFactor, setCalcPowerFactor] = useState<number>(0.85);
  const [calcCableLength, setCalcCableLength] = useState<number>(30); // meters

  const copyToClipboard = (text: string, labelAr: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedCode(text);
    onToast?.(`${isAr ? 'تم نسخ' : 'Copied'}: ${text} (${labelAr})`, 'success');
    window.setTimeout(() => setCopiedCode(null), 2500);
  };

  // Filtered paints
  const filteredPaints = useMemo(() => {
    return DEFAULT_PAINT_COLORS.filter((paint) => {
      if (selectedBrand !== 'all') {
        if (selectedBrand === 'extracted' && !paint.isFromUploadedImage) return false;
        if (selectedBrand !== 'extracted' && paint.brand !== selectedBrand) return false;
      }
      if (selectedFamily !== 'all' && paint.family !== selectedFamily) return false;
      if (paintSearch.trim()) {
        const q = paintSearch.toLowerCase();
        const hitName = paint.nameAr.toLowerCase().includes(q) || paint.nameEn.toLowerCase().includes(q);
        const hitCode = paint.code.toLowerCase().includes(q) || paint.hex.toLowerCase().includes(q);
        const hitBrand = paint.brandNameAr.toLowerCase().includes(q) || paint.brandNameEn.toLowerCase().includes(q);
        const hitDesc = paint.descriptionAr.toLowerCase().includes(q) || paint.recommendedRoomsAr.toLowerCase().includes(q);
        if (!hitName && !hitCode && !hitBrand && !hitDesc) return false;
      }
      return true;
    });
  }, [paintSearch, selectedBrand, selectedFamily]);

  // Filtered fabrics
  const filteredFabrics = useMemo(() => {
    return DEFAULT_FABRICS.filter((fabric) => {
      if (selectedFabricCat !== 'all' && fabric.category !== selectedFabricCat) return false;
      if (selectedRawMaterial !== 'all') {
        const raw = (fabric.rawMaterialAr + fabric.rawMaterialEn).toLowerCase();
        if (!raw.includes(selectedRawMaterial.toLowerCase())) return false;
      }
      if (fabricSearch.trim()) {
        const q = fabricSearch.toLowerCase();
        const hitName = fabric.tradeNameAr.toLowerCase().includes(q) || fabric.tradeNameEn.toLowerCase().includes(q);
        const hitCode = fabric.code.toLowerCase().includes(q);
        const hitRaw = fabric.rawMaterialAr.toLowerCase().includes(q) || fabric.compositionAr.toLowerCase().includes(q);
        const hitUse = fabric.bestUseAr.toLowerCase().includes(q);
        if (!hitName && !hitCode && !hitRaw && !hitUse) return false;
      }
      return true;
    });
  }, [fabricSearch, selectedFabricCat, selectedRawMaterial]);

  // Electrical load calculations
  const electricalCalcResults = useMemo(() => {
    let powerWatts = Number(calcPowerInput) || 0;
    if (calcPowerUnit === 'kw') powerWatts *= 1000;
    if (calcPowerUnit === 'hp') powerWatts *= 746;

    const pf = Math.max(0.6, Math.min(1.0, calcPowerFactor || 0.85));
    let currentAmps = 0;

    if (calcPhaseType === 'single') {
      // I = P / (V * cos φ) for 220V
      currentAmps = powerWatts > 0 ? powerWatts / (220 * pf) : 0;
    } else {
      // I = P / (sqrt(3) * V_L * cos φ) for 380V
      currentAmps = powerWatts > 0 ? powerWatts / (Math.sqrt(3) * 380 * pf) : 0;
    }

    // Recommended breaker rating
    const standardBreakers = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
    const designCurrent = currentAmps * 1.25; // 125% safety continuous factor
    const recommendedBreaker = standardBreakers.find((b) => b >= designCurrent) || standardBreakers[standardBreakers.length - 1];

    // Find suggested cable size from cableGuides
    let suggestedCable = DEFAULT_ELECTRICAL_SPECS.cableGuides.find((c) => c.recommendedBreakerA >= recommendedBreaker);
    if (!suggestedCable) suggestedCable = DEFAULT_ELECTRICAL_SPECS.cableGuides[DEFAULT_ELECTRICAL_SPECS.cableGuides.length - 1];

    // Voltage Drop calculation (approximate for copper):
    // Delta V = (2 * L * I * cos φ) / (gamma * A) for single phase
    // Delta V = (sqrt(3) * L * I * cos φ) / (gamma * A) for three phase
    // gamma for copper ~ 56 m / (ohm * mm2)
    const copperConductivity = 56;
    const len = Math.max(1, calcCableLength || 30);
    const area = suggestedCable.crossSectionMm2;

    let deltaV = 0;
    let baseVoltage = calcPhaseType === 'single' ? 220 : 380;
    if (calcPhaseType === 'single') {
      deltaV = (2 * len * currentAmps * pf) / (copperConductivity * area);
    } else {
      deltaV = (Math.sqrt(3) * len * currentAmps * pf) / (copperConductivity * area);
    }
    const voltageDropPct = baseVoltage > 0 ? (deltaV / baseVoltage) * 100 : 0;

    return {
      powerWatts,
      currentAmps: Number(currentAmps.toFixed(1)),
      designCurrent: Number(designCurrent.toFixed(1)),
      recommendedBreaker,
      suggestedCable,
      voltageDropPct: Number(voltageDropPct.toFixed(2)),
      isVoltageDropSafe: voltageDropPct <= 3.0,
    };
  }, [calcPowerInput, calcPowerUnit, calcPhaseType, calcPowerFactor, calcCableLength]);

  const handleApplyArchitecturalTheme = () => {
    onUpdateSettings?.({ themePreset: 'twilight_horizon' });
    document.documentElement.setAttribute('data-theme', 'twilight_horizon');
    onToast?.(
      isAr
        ? 'تم تطبيق ألوان غسق الشفق والساحل المستخرجة من الصورة المرفقة كنظام عام.'
        : 'Coastal Twilight & Sunrise palette applied as primary system theme.',
      'success'
    );
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto pb-12">
      {/* Top Banner & Header */}
      <div className="rounded-2xl blueprint-bg text-white p-5 sm:p-7 shadow-md border border-white/10 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 border border-white/15 px-3 py-1 text-xs font-bold text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'المواصفات والتشطيبات المعمارية الشاملة' : 'Architectural Finishes & Electrical Specs'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {isAr ? 'مكتبة الألوان والتشطيبات وهندسة الكهرباء' : 'Colors, Fabrics & Electrical Engineering Suite'}
            </h2>
            <p className="text-xs sm:text-sm text-[#c4cdd5] leading-relaxed">
              {isAr
                ? 'مرجع هندسي وتنفيذي متكامل: جميع ألوان الطلاء الدولية مع الأكواد ودرجاتها، كتالوج أقمشة التنجيد والستائر والمفارش بأنواعها وأوزانها، ودليل أنظمة الخطوط والترددات الكهربائية وحاسبة الأحمال.'
                : 'Comprehensive engineering guide: paints with RAL/Jotun codes & shades, fabric specifications for upholstery & drapes, and electrical single/three-phase frequency standards.'}
            </p>
          </div>

          {/* Quick Palette Showcase Action from Photo */}
          <div className="rounded-xl bg-white/10 border border-white/15 p-3.5 sm:p-4 shrink-0 flex flex-col gap-2.5">
            <div className="text-[11px] font-bold text-amber-300 flex items-center justify-between gap-2">
              <span>{isAr ? 'بالتة ألوان النظام:' : 'System Photo Palette:'}</span>
              <span className="text-[10px] text-sky-200">{isAr ? '6 ألوان شفق وساحل' : '6 Twilight Tones'}</span>
            </div>
            {/* Color swatch strip */}
            <div className="flex items-center gap-1.5">
              {TWILIGHT_HORIZON_PALETTE.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => {
                    setActiveSubTab('extracted_palette');
                    copyToClipboard(color.hex, color.nameAr);
                  }}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg shadow-sm border border-white/30 transition transform hover:scale-110 cursor-pointer"
                  style={{ backgroundColor: color.hex }}
                  title={`${color.nameAr} (${color.hex})`}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleApplyArchitecturalTheme}
                className="w-full text-center rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white py-1.5 px-2.5 text-xs font-black shadow-xs transition cursor-pointer"
              >
                {isAr ? 'تطبيق ألوان الصورة للنظام' : 'Apply Photo System Theme'}
              </button>
            </div>
          </div>
        </div>

        {/* Sub-Tab Navigation Bar */}
        <div className="pt-2 border-t border-white/15 flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('paints')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black transition cursor-pointer ${
              activeSubTab === 'paints'
                ? 'bg-white text-[#191B1F] shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Palette className="w-4 h-4 text-[#BA1A24]" />
            <span>{isAr ? '1. مكتبة ألوان الطلاء والدرجات' : '1. Paint Colors & Shades'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-800">
              {DEFAULT_PAINT_COLORS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('fabrics')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black transition cursor-pointer ${
              activeSubTab === 'fabrics'
                ? 'bg-white text-[#191B1F] shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Layers className="w-4 h-4 text-[#00A3E0]" />
            <span>{isAr ? '2. أقمشة التنجيد والستائر والمفارش' : '2. Upholstery & Fabrics'}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-800">
              {DEFAULT_FABRICS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('electrical')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black transition cursor-pointer ${
              activeSubTab === 'electrical'
                ? 'bg-white text-[#191B1F] shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>{isAr ? '3. هندسة الكهرباء والترددات' : '3. Electrical & Frequencies'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('extracted_palette')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black transition cursor-pointer ${
              activeSubTab === 'extracted_palette'
                ? 'bg-white text-[#191B1F] shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#52C41A]" />
            <span>{isAr ? '4. ألوان الصورة المعمارية المستنبطة' : '4. Extracted Image Palette'}</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: PAINTS & COLORS LIBRARY */}
      {/* ========================================================================= */}
      {activeSubTab === 'paints' && (
        <section className="space-y-4">
          {/* Controls & Filter Bar */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Search */}
              <div className="relative flex-1 min-w-[240px] sm:min-w-[320px]">
                <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={paintSearch}
                  onChange={(e) => setPaintSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث باسم اللون، كود جوتن، كود رال، أو كود HEX...' : 'Search color name, Jotun, RAL, or HEX code...'}
                  className="w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#BA1A24]"
                />
              </div>

              {/* Finish Preview Switcher */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
                <span className="text-[11px] font-bold text-slate-600 px-2 flex items-center gap-1">
                  <Sliders className="w-3 h-3 text-[#BA1A24]" />
                  {isAr ? 'درجة اللمعان:' : 'Finish Sheen:'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveFinish('matt')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    activeFinish === 'matt' ? 'bg-white text-[#191B1F] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAr ? 'مطفي (Matt 5%)' : 'Matt'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFinish('eggshell')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    activeFinish === 'eggshell' ? 'bg-white text-[#191B1F] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAr ? 'ربع لمعة (Eggshell 20%)' : 'Eggshell'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFinish('semi_gloss')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    activeFinish === 'semi_gloss' ? 'bg-white text-[#191B1F] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAr ? 'نصف لمعة (Semi-Gloss 50%)' : 'Semi-Gloss'}
                </button>
              </div>
            </div>

            {/* Brand and Family Filters */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
              <span className="text-[11px] font-bold text-slate-500">{isAr ? 'الشركة / الماركة:' : 'Brand:'}</span>
              <button
                type="button"
                onClick={() => setSelectedBrand('all')}
                className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer ${
                  selectedBrand === 'all'
                    ? 'bg-[#191B1F] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isAr ? 'جميع الشركات' : 'All Brands'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedBrand('extracted')}
                className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer ${
                  selectedBrand === 'extracted'
                    ? 'bg-[#BA1A24] text-white shadow-xs'
                    : 'bg-rose-50 border border-rose-200 text-[#BA1A24] hover:bg-rose-100'
                }`}
              >
                ★ {isAr ? 'ألوان الصورة المرفوعة' : 'Extracted from Photo'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedBrand('jotun')}
                className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer ${
                  selectedBrand === 'jotun'
                    ? 'bg-[#191B1F] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                جوتن (Jotun)
              </button>
              <button
                type="button"
                onClick={() => setSelectedBrand('ral')}
                className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer ${
                  selectedBrand === 'ral'
                    ? 'bg-[#191B1F] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                رال الدولي (RAL)
              </button>
              <button
                type="button"
                onClick={() => setSelectedBrand('caparol')}
                className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer ${
                  selectedBrand === 'caparol'
                    ? 'bg-[#191B1F] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                كابارول (Caparol)
              </button>
              <button
                type="button"
                onClick={() => setSelectedBrand('sipes')}
                className={`rounded-lg px-2.5 py-1 font-bold text-[11px] transition cursor-pointer ${
                  selectedBrand === 'sipes'
                    ? 'bg-[#191B1F] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                سايبس (Sipes)
              </button>

              <div className="h-4 w-px bg-slate-300 mx-1 hidden sm:block" />

              <span className="text-[11px] font-bold text-slate-500">{isAr ? 'العائلة اللونية:' : 'Family:'}</span>
              <select
                value={selectedFamily}
                onChange={(e) => setSelectedFamily(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-none focus:border-[#BA1A24]"
              >
                <option value="all">{isAr ? 'جميع العائلات اللونية' : 'All Color Families'}</option>
                {(Object.keys(PAINT_FAMILY_LABELS) as PaintFamily[]).map((famKey) => (
                  <option key={famKey} value={famKey}>
                    {isAr ? PAINT_FAMILY_LABELS[famKey].ar : PAINT_FAMILY_LABELS[famKey].en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Paints Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPaints.map((paint) => {
              const finishGleam =
                activeFinish === 'high_gloss'
                  ? 'bg-gradient-to-tr from-black/20 via-white/40 to-transparent'
                  : activeFinish === 'semi_gloss'
                    ? 'bg-gradient-to-tr from-black/15 via-white/25 to-transparent'
                    : activeFinish === 'eggshell'
                      ? 'bg-gradient-to-tr from-black/10 via-white/10 to-transparent'
                      : '';

              return (
                <article
                  key={paint.id}
                  className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs hover:border-slate-300 transition flex flex-col justify-between"
                >
                  <div>
                    {/* Visual Color Swatch Header */}
                    <div
                      className="relative h-36 w-full p-4 flex flex-col justify-between transition-all"
                      style={{ backgroundColor: paint.hex }}
                    >
                      <div className={`absolute inset-0 pointer-events-none ${finishGleam}`} />

                      <div className="relative z-10 flex items-start justify-between gap-2">
                        <span className="rounded-lg bg-black/55 backdrop-blur-xs text-white px-2 py-0.5 text-[11px] font-black tracking-wider uppercase">
                          {paint.code}
                        </span>
                        {paint.isFromUploadedImage && (
                          <span className="rounded-lg bg-[#BA1A24] text-white px-2 py-0.5 text-[10px] font-black shadow-xs flex items-center gap-1">
                            ★ {isAr ? 'لون الصورة' : 'Photo Match'}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 flex items-end justify-between gap-2">
                        <div className="rounded-lg bg-white/95 backdrop-blur-xs px-2.5 py-1 text-slate-900 shadow-xs">
                          <div className="text-[10px] font-bold text-slate-500 uppercase">{isAr ? 'كود الـ HEX' : 'HEX Code'}</div>
                          <div className="text-xs font-black font-mono tracking-wider tabular-nums">{paint.hex}</div>
                        </div>

                        <button
                          type="button"
                          onClick={() => copyToClipboard(paint.hex, paint.nameAr)}
                          className="rounded-lg bg-black/60 hover:bg-black/80 text-white px-2.5 py-1 text-xs font-bold flex items-center gap-1 backdrop-blur-xs transition cursor-pointer"
                        >
                          {copiedCode === paint.hex ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span>{isAr ? 'تم النسخ' : 'Copied'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{isAr ? 'نسخ الكود' : 'Copy'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Paint Details */}
                    <div className="p-4 space-y-3">
                      <div>
                        <div className="text-[11px] font-bold text-slate-400">{paint.brandNameAr} • {paint.collection}</div>
                        <h4 className="text-base font-black text-slate-900 mt-0.5">{paint.nameAr}</h4>
                        <div className="text-xs text-slate-500 font-medium">{paint.nameEn}</div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{paint.descriptionAr}</p>

                      <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100 text-xs space-y-1">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">
                          {isAr ? 'الأماكن المعمارية المقترحة:' : 'Architectural Placement:'}
                        </div>
                        <div className="text-slate-800 font-semibold">{paint.recommendedRoomsAr}</div>
                      </div>

                      {/* 4 Shades Gradient Bar */}
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                          <span>{isAr ? 'درجات وتدرجات اللون (Shades):' : 'Color Shades & Tones:'}</span>
                          <span className="text-[10px] text-slate-400">{isAr ? 'اضغط لنسخ درجة' : 'Click shade to copy'}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {paint.shades.map((shade, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => copyToClipboard(shade.hex, `${paint.nameAr} - ${shade.labelAr}`)}
                              className="group text-center rounded-lg p-1.5 border border-slate-200 transition hover:border-[#BA1A24] cursor-pointer"
                            >
                              <div
                                className="w-full h-7 rounded-md mb-1 shadow-2xs group-hover:scale-105 transition-transform"
                                style={{ backgroundColor: shade.hex }}
                              />
                              <div className="text-[10px] font-bold text-slate-700 truncate">{shade.labelAr}</div>
                              <div className="text-[9px] font-mono text-slate-500 truncate">{shade.hex}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Action Footer */}
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-500 font-mono">
                      RGB: {paint.rgb}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWallSimColor(paint.hex)}
                      className="inline-flex items-center gap-1 font-bold text-[#BA1A24] hover:underline cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isAr ? 'محاكاة الحائط' : 'Wall Sim'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Interactive Wall Simulation Drawer/Modal */}
          {wallSimColor && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 bg-[#16181C]/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
            >
              <div className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
                <div className="p-4 bg-[#191B1F] text-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#BA1A24]" />
                    <h3 className="text-sm sm:text-base font-black">
                      {isAr ? 'محاكاة واقعية للون على حائط الصالون المعماري' : 'Virtual Wall Architectural Preview'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWallSimColor(null)}
                    className="p-1.5 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  {/* Virtual Room Rendering */}
                  <div className="relative rounded-2xl overflow-hidden border border-slate-300 h-80 sm:h-96 flex flex-col justify-between p-6 shadow-inner">
                    {/* The Wall Canvas recolored dynamically! */}
                    <div
                      className="absolute inset-0 transition-colors duration-500"
                      style={{ backgroundColor: wallSimColor }}
                    />

                    {/* Room Architectural Layer Simulation (Ceiling Beam, Painting, Sofa) */}
                    {/* 1. Suspended Beam in Crimson */}
                    <div className="relative z-10 w-44 h-12 rounded-lg bg-[#BA1A24] border border-black/20 shadow-md flex items-center justify-center text-white text-[11px] font-black">
                      {isAr ? 'البروز المعماري المعلق' : 'Suspended Red Cantilever'}
                    </div>

                    {/* 2. Central Artwork Preview */}
                    <div className="relative z-10 self-center my-auto w-72 sm:w-80 h-28 rounded-lg bg-gradient-to-r from-[#BA1A24] via-[#F59E0B] to-[#FACC15] border-2 border-black/40 shadow-xl flex items-center justify-center text-black font-black text-xs text-center px-4">
                      🌴 {isAr ? 'لوحة التبلدي والأهرامات وشمس الغروب' : 'Baobab & Pyramids Sunset Art'}
                    </div>

                    {/* 3. Modern Dark Sofa with 4 colorful cushions */}
                    <div className="relative z-10 w-full rounded-t-2xl bg-[#191B1F] border-t-2 border-slate-700 p-3 flex items-center justify-around shadow-2xl">
                      <div className="w-10 h-10 rounded-lg bg-[#00A3E0] shadow-md flex items-center justify-center text-[9px] text-white font-black">
                        {isAr ? 'سيان' : 'Cyan'}
                      </div>
                      <div className="w-10 h-10 rounded-lg bg-[#52C41A] shadow-md flex items-center justify-center text-[9px] text-white font-black">
                        {isAr ? 'ليموني' : 'Lime'}
                      </div>
                      <div className="w-10 h-10 rounded-lg bg-[#9333EA] shadow-md flex items-center justify-center text-[9px] text-white font-black">
                        {isAr ? 'موف' : 'Violet'}
                      </div>
                      <div className="w-10 h-10 rounded-lg bg-[#FACC15] shadow-md flex items-center justify-center text-[9px] text-black font-black">
                        {isAr ? 'أصفر' : 'Gold'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-700">{isAr ? 'كود اللون المعروض:' : 'Current Color:'}</span>
                      <span className="font-mono font-black text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md">
                        {wallSimColor}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(wallSimColor, 'محاكاة الحائط')}
                      className="rounded-xl bg-[#BA1A24] text-white font-bold px-4 py-2 hover:bg-[#9E131C] transition cursor-pointer"
                    >
                      {isAr ? 'نسخ الكود لاعتماده للمشروع' : 'Copy Code for Project'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: FABRICS CATALOG (UPHOLSTERY, CURTAINS, LINENS) */}
      {/* ========================================================================= */}
      {activeSubTab === 'fabrics' && (
        <section className="space-y-4">
          {/* Controls Bar */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px] sm:min-w-[320px]">
                <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fabricSearch}
                  onChange={(e) => setFabricSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث باسم القماش، كود الخامة، نوع الألياف (كتان، مخمل، قطن، بلاك أوت)...' : 'Search fabric name, code, raw fiber (linen, velvet, cotton)...'}
                  className="w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#00A3E0]"
                />
              </div>

              {/* Category Segmented Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedFabricCat('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedFabricCat === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isAr ? 'الكل' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFabricCat('upholstery')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedFabricCat === 'upholstery' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🛋️ {isAr ? 'تنجيد الكنب والكراسي' : 'Upholstery'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFabricCat('curtains')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedFabricCat === 'curtains' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🪟 {isAr ? 'الستائر المعمارية' : 'Curtains'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFabricCat('linens_cushions')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedFabricCat === 'linens_cushions' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🛏️ {isAr ? 'المفارش والوسائد' : 'Linens & Cushions'}
                </button>
              </div>
            </div>

            {/* Quick Fiber Filters */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
              <span className="text-[11px] font-bold text-slate-500">{isAr ? 'تصفية حسب الخام الأساسي:' : 'Raw Fiber:'}</span>
              {['مخمل', 'كتان', 'بوكليه', 'شانيليا', 'بلاك أوت', 'قطن', 'جلد'].map((fiber) => (
                <button
                  key={fiber}
                  type="button"
                  onClick={() => setSelectedRawMaterial(selectedRawMaterial === fiber ? 'all' : fiber)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border ${
                    selectedRawMaterial === fiber
                      ? 'bg-[#191B1F] text-white border-[#191B1F]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {fiber}
                </button>
              ))}
            </div>
          </div>

          {/* Fabrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredFabrics.map((fabric) => (
              <article
                key={fabric.id}
                className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs hover:border-slate-300 transition flex flex-col justify-between"
              >
                <div>
                  {/* Swatch & Code Header */}
                  <div
                    className="h-28 w-full p-3.5 flex flex-col justify-between relative shadow-inner"
                    style={{ backgroundColor: fabric.hexColor }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-lg bg-black/60 backdrop-blur-xs text-white px-2 py-0.5 text-xs font-mono font-black">
                        {fabric.code}
                      </span>
                      <span className="rounded-lg bg-white/95 backdrop-blur-xs text-slate-900 px-2 py-0.5 text-[10px] font-black shadow-xs">
                        {FABRIC_CAT_LABELS[fabric.category].ar}
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-2">
                      <div className="rounded-md bg-black/50 text-white px-2 py-0.5 text-[10px] font-bold">
                        {fabric.patternTypeAr}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(fabric.code, fabric.tradeNameAr)}
                        className="rounded-lg bg-white/95 hover:bg-white text-slate-900 px-2 py-0.5 text-[11px] font-bold flex items-center gap-1 shadow-xs transition cursor-pointer"
                      >
                        {copiedCode === fabric.code ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{isAr ? 'نسخ الكود' : 'Copy Code'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-3">
                    <div>
                      <h4 className="text-base font-black text-slate-900 leading-snug">{fabric.tradeNameAr}</h4>
                      <div className="text-xs text-slate-500 font-medium">{fabric.tradeNameEn}</div>
                    </div>

                    {/* Raw Material Box */}
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 space-y-1">
                      <div className="text-[10px] font-black text-amber-900 uppercase">
                        {isAr ? 'الخام والتركيب النسيجي (Raw Material):' : 'Raw Fiber Composition:'}
                      </div>
                      <div className="text-xs font-bold text-slate-900">{fabric.rawMaterialAr}</div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{fabric.compositionAr}</p>
                    </div>

                    {/* Technical Specs Pill Cluster */}
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                        <div className="text-[10px] text-slate-500 font-bold">{isAr ? 'العرض' : 'Width'}</div>
                        <div className="font-black text-slate-900 tabular-nums">{fabric.widthCm} سم</div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                        <div className="text-[10px] text-slate-500 font-bold">{isAr ? 'الوزن' : 'Weight'}</div>
                        <div className="font-black text-slate-900 tabular-nums">{fabric.weightGsm} g/m²</div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                        <div className="text-[10px] text-slate-500 font-bold">{isAr ? 'الاحتكاك' : 'Martindale'}</div>
                        <div className="font-black text-slate-900 tabular-nums">
                          {fabric.martindaleRubs ? `${(fabric.martindaleRubs / 1000).toFixed(0)}k` : '—'}
                        </div>
                      </div>
                    </div>

                    {/* Features list */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold text-slate-400 uppercase">{isAr ? 'المواصفات والمزايا:' : 'Key Properties:'}</div>
                      <ul className="text-xs text-slate-700 space-y-0.5">
                        {fabric.featuresAr.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-emerald-600 font-black">✓</span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Care Instructions */}
                    <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100 text-xs text-slate-600 space-y-0.5">
                      <div className="text-[10px] font-bold text-slate-500">{isAr ? 'تعليمات الغسيل والعناية:' : 'Care Guide:'}</div>
                      <p className="text-[11px]">{fabric.careInstructionsAr}</p>
                    </div>
                  </div>
                </div>

                {/* Best Use Footer */}
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-xs">
                  <span className="text-[10px] font-bold text-slate-400 block">{isAr ? 'الاستخدام الهندسي المقترح:' : 'Recommended Use:'}</span>
                  <span className="font-bold text-slate-800 text-[11px]">{fabric.bestUseAr}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: ELECTRICAL SPECIFICATIONS & FREQUENCIES */}
      {/* ========================================================================= */}
      {activeSubTab === 'electrical' && (
        <section className="space-y-6">
          {/* Section 1: Power Supply Lines Comparison (Single-Phase vs Three-Phase) */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Zap className="w-5 h-5 text-amber-500" />
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  {isAr ? 'أنواع خطوط التغذية الكهربائية (Single-Phase vs Three-Phase)' : 'Power Supply Feeder Lines Comparison'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr ? 'المعايير الفنية للهبوط في الجهد وتوزيع الأحمال المتزنة في الفلل والشقق والمشروعات' : 'Technical standards for phase voltages, line conductors, and load balancing'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Single Phase */}
              <div className="rounded-2xl border-2 border-sky-200 bg-sky-50/30 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-sky-700 text-white px-2.5 py-1 text-xs font-black">
                    {DEFAULT_ELECTRICAL_SPECS.phaseGuides.singlePhase.lineTypeAr}
                  </span>
                  <span className="text-xs font-black text-sky-800 font-mono">220V – 230V AC</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="font-bold text-slate-500 block">{isAr ? 'الجهد والتردد:' : 'Voltage & Frequency:'}</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {DEFAULT_ELECTRICAL_SPECS.phaseGuides.singlePhase.voltage} @ {DEFAULT_ELECTRICAL_SPECS.phaseGuides.singlePhase.frequency}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block">{isAr ? 'عدد ونوع الأسلاك بالخط:' : 'Conductors in Circuit:'}</span>
                    <span className="font-bold text-slate-800">{DEFAULT_ELECTRICAL_SPECS.phaseGuides.singlePhase.conductorsAr}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block">{isAr ? 'كود ألوان الأسلاك القياسي:' : 'Standard Wire Colors:'}</span>
                    <span className="font-semibold text-slate-700">{DEFAULT_ELECTRICAL_SPECS.phaseGuides.singlePhase.colorCodeAr}</span>
                  </div>
                  <div className="rounded-xl bg-white p-3 border border-sky-100 text-slate-700 leading-relaxed">
                    <span className="font-black text-sky-900 block mb-1">{isAr ? 'نطاق الاستخدام الهندسي:' : 'Application Range:'}</span>
                    {DEFAULT_ELECTRICAL_SPECS.phaseGuides.singlePhase.usageAr}
                  </div>
                </div>
              </div>

              {/* Three Phase */}
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/30 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-amber-700 text-white px-2.5 py-1 text-xs font-black">
                    {DEFAULT_ELECTRICAL_SPECS.phaseGuides.threePhase.lineTypeAr}
                  </span>
                  <span className="text-xs font-black text-amber-900 font-mono">380V – 400V AC</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="font-bold text-slate-500 block">{isAr ? 'الجهد والتردد:' : 'Voltage & Frequency:'}</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {DEFAULT_ELECTRICAL_SPECS.phaseGuides.threePhase.voltage} @ {DEFAULT_ELECTRICAL_SPECS.phaseGuides.threePhase.frequency}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block">{isAr ? 'عدد ونوع الأسلاك بالخط:' : 'Conductors in Circuit:'}</span>
                    <span className="font-bold text-slate-800">{DEFAULT_ELECTRICAL_SPECS.phaseGuides.threePhase.conductorsAr}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500 block">{isAr ? 'كود ألوان الفازات الثلاثة:' : 'Standard Phase Colors:'}</span>
                    <span className="font-semibold text-slate-700">{DEFAULT_ELECTRICAL_SPECS.phaseGuides.threePhase.colorCodeAr}</span>
                  </div>
                  <div className="rounded-xl bg-white p-3 border border-amber-200/80 text-slate-700 leading-relaxed">
                    <span className="font-black text-amber-900 block mb-1">{isAr ? 'نطاق الاستخدام الهندسي:' : 'Application Range:'}</span>
                    {DEFAULT_ELECTRICAL_SPECS.phaseGuides.threePhase.usageAr}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Frequency Analysis (50 Hz vs 60 Hz) */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Gauge className="w-5 h-5 text-indigo-600" />
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  {isAr ? 'دليل الترددات الكهربائية (50 Hz مقابل 60 Hz)' : 'Electrical Frequencies Analysis (50Hz vs 60Hz)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr ? 'تأثير التردد على سرعة دوران المحركات وعزمها، والمخاطر الحرارية عند استيراد معدات 60Hz' : 'Motor synchronous speed calculations, thermal overheating risks & VFD conversions'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-slate-900 text-sm">تردد 50 هرتز (Standard 50 Hz)</h4>
                  <span className="rounded-md bg-emerald-100 text-emerald-800 font-mono font-bold px-2 py-0.5 text-xs">
                    مصر والخليج
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1.5">
                  <p>{DEFAULT_ELECTRICAL_SPECS.frequencyGuide.hz50.regionAr}</p>
                  <div className="font-mono text-slate-800 font-bold">
                    سرعة دوران المحرك ثنائي الأقطاب: {DEFAULT_ELECTRICAL_SPECS.frequencyGuide.hz50.motorRpm2Pole} RPM
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{DEFAULT_ELECTRICAL_SPECS.frequencyGuide.hz50.notesAr}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-slate-900 text-sm">تردد 60 هرتز (60 Hz Standard)</h4>
                  <span className="rounded-md bg-amber-100 text-amber-900 font-mono font-bold px-2 py-0.5 text-xs">
                    أمريكا وأرامكو
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1.5">
                  <p>{DEFAULT_ELECTRICAL_SPECS.frequencyGuide.hz60.regionAr}</p>
                  <div className="font-mono text-slate-800 font-bold">
                    سرعة دوران المحرك ثنائي الأقطاب: {DEFAULT_ELECTRICAL_SPECS.frequencyGuide.hz60.motorRpm2Pole} RPM (+20% أسرع)
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{DEFAULT_ELECTRICAL_SPECS.frequencyGuide.hz60.notesAr}</p>
                </div>
              </div>
            </div>

            {/* Critical Warning Box */}
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-900 leading-relaxed">
                <span className="font-black block mb-0.5">{isAr ? 'تنبيه هندسي حاسم للمواقع والمشاريع:' : 'Critical Engineering Notice:'}</span>
                {DEFAULT_ELECTRICAL_SPECS.frequencyGuide.conversionWarningAr}
              </div>
            </div>
          </div>

          {/* Section 3: Interactive Cable & Electrical Load Sizer Tool */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Calculator className="w-5 h-5 text-[#BA1A24]" />
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  {isAr ? 'حاسبة هندسية تفاعلية للأحمال ومقاطع الكابلات والقواطع' : 'Interactive Electrical Load & Cable Sizer'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr ? 'احسب التيار اللحظي بالأمبير، سعة القاطع المناسب، ومقطع السلك النحاسي مع حساب هبوط الجهد (Voltage Drop)' : 'Instant Amperes, breaker rating, copper cable cross-section & voltage drop compliance'}
                </p>
              </div>
            </div>

            {/* Inputs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="form-label">{isAr ? 'القدرة الكهربائية للحمل' : 'Power Load'}</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={calcPowerInput}
                    onChange={(e) => setCalcPowerInput(e.target.value)}
                    className="form-input tabular-nums font-mono font-bold"
                  />
                  <select
                    value={calcPowerUnit}
                    onChange={(e) => setCalcPowerUnit(e.target.value as any)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold"
                  >
                    <option value="kw">kW</option>
                    <option value="hp">حصان HP</option>
                    <option value="w">Watt</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">{isAr ? 'نوع خط التغذية' : 'Phase Supply'}</label>
                <select
                  value={calcPhaseType}
                  onChange={(e) => setCalcPhaseType(e.target.value as any)}
                  className="form-input font-bold"
                >
                  <option value="single">أحادي الطور (220V - 1Φ)</option>
                  <option value="three">ثلاثي الطور (380V - 3Φ)</option>
                </select>
              </div>

              <div>
                <label className="form-label">{isAr ? 'معامل القدرة (cos φ)' : 'Power Factor'}</label>
                <input
                  type="number"
                  min="0.6"
                  max="1.0"
                  step="0.05"
                  value={calcPowerFactor}
                  onChange={(e) => setCalcPowerFactor(Number(e.target.value))}
                  className="form-input tabular-nums font-mono"
                />
              </div>

              <div>
                <label className="form-label">{isAr ? 'طول المسار حتى اللوحة (متر)' : 'Cable Length (m)'}</label>
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={calcCableLength}
                  onChange={(e) => setCalcCableLength(Number(e.target.value))}
                  className="form-input tabular-nums font-mono"
                />
              </div>

              <div className="flex flex-col justify-end">
                <div className="text-[10px] text-slate-500 font-bold mb-1">{isAr ? 'الجهد الاسمي المعتمد:' : 'Nominal Voltage:'}</div>
                <div className="text-sm font-black text-slate-900 bg-white border border-slate-300 rounded-lg p-2 text-center font-mono">
                  {calcPhaseType === 'single' ? '220V (1-Phase)' : '380V (3-Phase)'}
                </div>
              </div>
            </div>

            {/* Live Calculation Output Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase">{isAr ? 'شدة التيار المسحوب (I)' : 'Running Current (I)'}</span>
                <div className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums font-mono">
                  {electricalCalcResults.currentAmps} <span className="text-xs text-slate-500">A</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {isAr ? 'تيار التصميم المستمر:' : 'Design (125%):'} <strong className="tabular-nums">{electricalCalcResults.designCurrent}A</strong>
                </div>
              </div>

              <div className="rounded-xl border border-amber-300 bg-amber-50/40 p-3.5 space-y-1 shadow-2xs">
                <span className="text-[10px] font-bold text-amber-900 uppercase">{isAr ? 'سعة القاطع الموصى بها' : 'Breaker Rating'}</span>
                <div className="text-xl sm:text-2xl font-black text-amber-800 tabular-nums font-mono">
                  {electricalCalcResults.recommendedBreaker} <span className="text-xs text-amber-700">A</span>
                </div>
                <div className="text-[10px] text-amber-900 font-bold">
                  {electricalCalcResults.recommendedBreaker <= 63 ? 'قاطع منمنم MCB' : 'قاطع صلب MCCB'}
                </div>
              </div>

              <div className="rounded-xl border border-sky-300 bg-sky-50/40 p-3.5 space-y-1 shadow-2xs">
                <span className="text-[10px] font-bold text-sky-900 uppercase">{isAr ? 'مقطع السلك المقترح' : 'Suggested Cable'}</span>
                <div className="text-xl sm:text-2xl font-black text-sky-800 tabular-nums font-mono">
                  {electricalCalcResults.suggestedCable.crossSectionMm2} <span className="text-xs text-sky-700">مم²</span>
                </div>
                <div className="text-[10px] text-sky-900 font-bold truncate">
                  نحاس معزول Cu/PVC
                </div>
              </div>

              <div className={`rounded-xl border p-3.5 space-y-1 shadow-2xs ${
                electricalCalcResults.isVoltageDropSafe
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : 'border-rose-300 bg-rose-50/40'
              }`}>
                <span className="text-[10px] font-bold uppercase block text-slate-600">{isAr ? 'هبوط الجهد (Voltage Drop)' : 'Voltage Drop'}</span>
                <div className={`text-xl sm:text-2xl font-black tabular-nums font-mono ${
                  electricalCalcResults.isVoltageDropSafe ? 'text-emerald-800' : 'text-rose-800'
                }`}>
                  {electricalCalcResults.voltageDropPct}%
                </div>
                <div className={`text-[10px] font-bold ${
                  electricalCalcResults.isVoltageDropSafe ? 'text-emerald-800' : 'text-rose-800'
                }`}>
                  {electricalCalcResults.isVoltageDropSafe
                    ? '✓ آمن ومطابق للكود (< 3%)'
                    : '⚠ يتجاوز 3% — ارفع مقطع السلك!'}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Complete Cable Cross-Section Engineering Table */}
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-black text-slate-900">
                {isAr ? 'جدول المقاييس الهندسية لمقاطع الأسلاك والكابلات النحاسية وقواطعها' : 'Standard Copper Cable Sizing & Breakers Engineering Table'}
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 font-bold">
                  <tr>
                    <th className="p-3 text-start">{isAr ? 'مقطع السلك' : 'Cross-Section'}</th>
                    <th className="p-3 text-start">{isAr ? 'أقصى تيار' : 'Max Amps'}</th>
                    <th className="p-3 text-start">{isAr ? 'القاطع المناسب' : 'Breaker'}</th>
                    <th className="p-3 text-start">{isAr ? 'القدرة (220V)' : 'kW @ 220V'}</th>
                    <th className="p-3 text-start">{isAr ? 'القدرة (380V)' : 'kW @ 380V'}</th>
                    <th className="p-3 text-start">{isAr ? 'الاستخدام الهندسي المعتمد في المباني' : 'Standard Building Application'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {DEFAULT_ELECTRICAL_SPECS.cableGuides.map((guide) => (
                    <tr key={guide.crossSectionMm2} className="hover:bg-slate-50/80 transition">
                      <td className="p-3 font-mono font-black text-[#191B1F] whitespace-nowrap">
                        {guide.crossSectionMm2} مم²
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-800 tabular-nums">
                        {guide.maxCurrentA} A
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span className="rounded-md bg-amber-100 text-amber-900 px-2 py-0.5 font-mono font-black text-[11px]">
                          {guide.recommendedBreakerA}A MCB
                        </span>
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-800 tabular-nums">
                        {guide.maxPowerKwSinglePhase} kW
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-800 tabular-nums">
                        {guide.maxPowerKwThreePhase} kW
                      </td>
                      <td className="p-3 text-slate-700 leading-relaxed min-w-[280px]">
                        {guide.typicalUseAr}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: EXTRACTED IMAGE PALETTE (From User Attachment) */}
      {/* ========================================================================= */}
      {activeSubTab === 'extracted_palette' && (
        <section className="space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 text-[#171b3d] px-2.5 py-0.5 text-xs font-black">
                  <Sparkles className="w-3.5 h-3.5 text-[#d97836]" />
                  <span>{isAr ? 'ألوان النظام الرئيسية (الصورة المرفقة)' : 'Primary System Photo Palette'}</span>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900">
                  {isAr ? 'لوحة ألوان غسق الشفق والساحل — التدرجات الرسمية للنظام' : 'Coastal Twilight & Sunrise — Official System Palette'}
                </h3>
                <p className="text-xs text-slate-600">
                  {isAr
                    ? 'تم استخلاص النيلي الغسقي والأردوازي البنفسجي والعنبر الذهبي للشروق والمرجاني الدافئ من الصورة المرفقة لتوحيد ألوان النظام بتوازن بصري مريح.'
                    : 'Extracted deep twilight indigo, dusk slate violet, sunrise amber, and coral rose from the attached horizon photo.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleApplyArchitecturalTheme}
                className="rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white px-4 py-2.5 text-xs font-black shadow-sm transition flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Palette className="w-4 h-4" />
                <span>{isAr ? 'تطبيق ألوان الصورة كسمة للنظام' : 'Apply Twilight Palette As Theme'}</span>
              </button>
            </div>

            {/* Twilight Horizon Colors Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...TWILIGHT_HORIZON_PALETTE, ...EXTRACTED_IMAGE_PALETTE].map((color) => (
                <article
                  key={color.id}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div
                      className="h-28 w-full p-3 flex flex-col justify-between shadow-inner"
                      style={{ backgroundColor: color.hex }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="rounded-md bg-black/60 backdrop-blur-xs text-white px-2 py-0.5 text-xs font-mono font-black">
                          {color.hex}
                        </span>
                        <span className="rounded-md bg-white/95 text-slate-900 px-2 py-0.5 text-[10px] font-mono font-bold">
                          {color.ralCode}
                        </span>
                      </div>
                      <div className="text-end">
                        <button
                          type="button"
                          onClick={() => copyToClipboard(color.hex, color.nameAr)}
                          className="rounded-md bg-black/50 hover:bg-black/70 text-white px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCode === color.hex ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{isAr ? 'نسخ' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5">
                      <div>
                        <h4 className="text-sm font-black text-slate-900">{color.nameAr}</h4>
                        <div className="text-xs text-slate-500 font-medium">{color.nameEn}</div>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100 text-xs space-y-1">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">{isAr ? 'العنصر في الصورة:' : 'Source Element:'}</div>
                        <div className="text-slate-800 font-bold">{color.sourceElementAr}</div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        {color.architecturalRoleAr}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 font-mono">
                    RGB: {color.rgb}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
