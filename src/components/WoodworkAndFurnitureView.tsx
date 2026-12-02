import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgePercent,
  Building2,
  Check,
  Copy,
  Droplets,
  ExternalLink,
  FilePlus2,
  Hammer,
  Layers,
  MapPin,
  Phone,
  Plus,
  Search,
  Sofa,
  Trash2,
  Trees,
  Briefcase,
  X,
} from 'lucide-react';
import {
  DEFAULT_WOOD_AGENTS,
  DEFAULT_WOOD_TIMBER_ITEMS,
} from '../data/woodworkAndFurnitureData';
import type {
  AppState,
  WoodCategory,
  WoodPriceTier,
  WoodQualityTier,
  WoodTimberItem,
} from '../types';
import { formatEGP } from '../utils/calculations';
import { uid } from '../utils/fileHelpers';

interface WoodworkAndFurnitureViewProps {
  state: AppState;
  onAddWoodItem: (item: WoodTimberItem) => void;
  onDeleteWoodItem: (id: string) => void;
  onAddToInvoice: (desc: string, unit: string, qty: number, price: number) => void;
  onToast?: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type WoodViewSection = 'all' | WoodCategory | 'agents';

const CATEGORY_META: Record<
  WoodCategory,
  { ar: string; en: string; icon: React.ComponentType<{ className?: string }> }
> = {
  engineered_boards: {
    ar: 'ألواح MDF وكونتر وأبلكاش',
    en: 'Engineered Boards (MDF / Blockboard)',
    icon: Layers,
  },
  natural_timber: {
    ar: 'الأخشاب الطبيعية (زان / أرو / موسكي)',
    en: 'Natural Hardwoods & Softwoods',
    icon: Trees,
  },
  office_furniture: {
    ar: 'الأثاث المكتبي والإداري',
    en: 'Office & Contract Furniture',
    icon: Briefcase,
  },
  home_furniture: {
    ar: 'الأثاث المنزلي والمطابخ والأبواب',
    en: 'Home Furniture, Kitchens & Doors',
    icon: Sofa,
  },
};

export const WoodworkAndFurnitureView: React.FC<WoodworkAndFurnitureViewProps> = ({
  state,
  onAddWoodItem,
  onDeleteWoodItem,
  onAddToInvoice,
  onToast,
}) => {
  const lang = state.settings.lang;
  const isAr = lang === 'ar';

  const allWoodItems = useMemo(() => {
    return state.woodItems && state.woodItems.length > 0
      ? state.woodItems
      : DEFAULT_WOOD_TIMBER_ITEMS;
  }, [state.woodItems]);

  const [section, setSection] = useState<WoodViewSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyTopQuality, setOnlyTopQuality] = useState(false);
  const [onlyLowestPrice, setOnlyLowestPrice] = useState(false);
  const [onlyMoistureResistant, setOnlyMoistureResistant] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add new wood item form state
  const [woodTypeAr, setWoodTypeAr] = useState('');
  const [woodTypeEn, setWoodTypeEn] = useState('');
  const [category, setCategory] = useState<WoodCategory>('engineered_boards');
  const [code, setCode] = useState('');
  const [originAr, setOriginAr] = useState('تركيا / مصر');
  const [dimensionsAr, setDimensionsAr] = useState('122 × 244 سم — سُمك 18 مم');
  const [thicknessMm, setThicknessMm] = useState('18');
  const [selectedAgentId, setSelectedAgentId] = useState(DEFAULT_WOOD_AGENTS[0].id);
  const [customAgentName, setCustomAgentName] = useState('');
  const [customAgentAddress, setCustomAgentAddress] = useState('');
  const [customAgentPhone, setCustomAgentPhone] = useState('');
  const [qualityTier, setQualityTier] = useState<WoodQualityTier>('high');
  const [priceTier, setPriceTier] = useState<WoodPriceTier>('best_value');
  const [priceMinEgp, setPriceMinEgp] = useState('1450');
  const [priceMaxEgp, setPriceMaxEgp] = useState('1750');
  const [unitAr, setUnitAr] = useState('لوح');
  const [swatchHex, setSwatchHex] = useState('#B68A5A');
  const [moistureResistant, setMoistureResistant] = useState(false);
  const [applicationsAr, setApplicationsAr] = useState('');
  const [technicalNotesAr, setTechnicalNotesAr] = useState('');

  const handleCopyCode = (val: string, label: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedCode(val);
    onToast?.(
      isAr ? `تم نسخ الكود ${val} (${label})` : `Copied ${val} (${label})`,
      'success'
    );
    window.setTimeout(() => setCopiedCode(null), 2200);
  };

  const filteredItems = useMemo(() => {
    if (section === 'agents') return [];
    return allWoodItems.filter((item) => {
      if (section !== 'all' && item.category !== section) return false;
      if (onlyTopQuality && item.qualityTier !== 'premium') return false;
      if (onlyLowestPrice && item.priceTier !== 'best_value') return false;
      if (onlyMoistureResistant && !item.moistureResistant) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const haystack = [
          item.woodTypeAr,
          item.woodTypeEn,
          item.code,
          item.agentNameAr,
          item.agentNameEn,
          item.agentAddressAr,
          item.originAr,
          item.applicationsAr,
          item.technicalNotesAr,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    allWoodItems,
    section,
    onlyTopQuality,
    onlyLowestPrice,
    onlyMoistureResistant,
    searchQuery,
  ]);

  const filteredAgents = useMemo(() => {
    if (!searchQuery.trim()) return DEFAULT_WOOD_AGENTS;
    const q = searchQuery.toLowerCase();
    return DEFAULT_WOOD_AGENTS.filter((a) =>
      [
        a.nameAr,
        a.nameEn,
        a.agencyBrandAr,
        a.specialtyAr,
        a.cityAr,
        a.addressAr,
        a.phone,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [searchQuery]);

  const handleCreateWoodRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!woodTypeAr.trim() || !code.trim()) {
      onToast?.(
        isAr ? 'يرجى إدخال نوع الخشب وكود الصنف.' : 'Please enter wood type and code.',
        'error'
      );
      return;
    }

    const chosenAgent =
      DEFAULT_WOOD_AGENTS.find((a) => a.id === selectedAgentId) ||
      DEFAULT_WOOD_AGENTS[0];
    const minP = Math.max(0, Number(priceMinEgp) || 0);
    const maxP = Math.max(minP, Number(priceMaxEgp) || minP);

    const newItem: WoodTimberItem = {
      id: uid('wd_custom'),
      category,
      woodTypeAr: woodTypeAr.trim(),
      woodTypeEn: woodTypeEn.trim() || woodTypeAr.trim(),
      code: code.trim().toUpperCase(),
      originAr: originAr.trim() || 'مستورد / مصري',
      originEn: originAr.trim() || 'Imported / Egypt',
      dimensionsAr: dimensionsAr.trim() || '122 × 244 سم',
      thicknessMm: Math.max(1, Number(thicknessMm) || 18),
      moistureResistant,
      swatchHex: swatchHex || '#B68A5A',
      grainHex: '#7A5438',
      agentId: customAgentName.trim() ? 'agt_custom' : chosenAgent.id,
      agentNameAr: customAgentName.trim() || chosenAgent.nameAr,
      agentNameEn: customAgentName.trim() || chosenAgent.nameEn,
      agentAddressAr: customAgentAddress.trim() || chosenAgent.addressAr,
      agentPhone: customAgentPhone.trim() || chosenAgent.phone,
      agentWebsite: customAgentName.trim() ? undefined : chosenAgent.website,
      qualityTier,
      priceTier,
      priceMinEgp: minP,
      priceMaxEgp: maxP,
      unitAr: unitAr.trim() || 'لوح',
      unitEn: unitAr.trim() || 'Unit',
      applicationsAr: applicationsAr.trim() || 'أعمال النجارة والتشطيبات المعمارية والأثاث',
      technicalNotesAr:
        technicalNotesAr.trim() ||
        'صنف مضاف بواسطة إدارة المشروعات لمتابعة التوريد والمقايسات.',
      isCustom: true,
      createdAt: Date.now(),
    };

    onAddWoodItem(newItem);
    setShowAddForm(false);
    setWoodTypeAr('');
    setWoodTypeEn('');
    setCode('');
    setCustomAgentName('');
    setCustomAgentAddress('');
    setCustomAgentPhone('');
    setApplicationsAr('');
    setTechnicalNotesAr('');
  };

  const countByCat = useMemo(() => {
    return {
      all: allWoodItems.length,
      engineered_boards: allWoodItems.filter((i) => i.category === 'engineered_boards').length,
      natural_timber: allWoodItems.filter((i) => i.category === 'natural_timber').length,
      office_furniture: allWoodItems.filter((i) => i.category === 'office_furniture').length,
      home_furniture: allWoodItems.filter((i) => i.category === 'home_furniture').length,
    };
  }, [allWoodItems]);

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto pb-12" data-testid="woodwork-furniture-view">
      {/* Top Executive Hero */}
      <div className="rounded-2xl blueprint-bg text-white p-5 sm:p-7 shadow-md border border-white/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 border border-white/15 px-3 py-1 text-xs font-bold text-amber-300">
              <Hammer className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? 'قسم النجارة والأخشاب والأثاث المكتبي والمنزلي'
                  : 'Carpentry, Timber & Office/Home Furniture Division'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {isAr
                ? 'موسوعة أنواع وأكواد الأخشاب وأكبر الوكلاء والأسعار في مصر'
                : 'Timber Codes, Authorized Distributors, Best Prices & Top Quality'}
            </h2>
            <p className="text-xs sm:text-sm text-[#c4cdd5] leading-relaxed">
              {isAr
                ? 'دليل مهندسي التنفيذ لأكواد ألواح MDF وEGGER وAGT والكونتر والأخشاب الطبيعية والأثاث المكتبي والمنزلي، مع مقارنة كبرى الشركات الوكيلة بين الأعلى جودة والأقل سعراً وإمكانية إضافة أصناف جديدة مباشرة للمقايسات.'
                : 'Field specification guide for EGGER, AGT, Kronospan, Good Wood, Bakkah, Mobica (16992), and Damietta workshops with live BOQ export and custom catalog entry.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              data-testid="toggle-add-wood-btn"
              className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] text-white px-4 py-2.5 text-xs font-black shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>
                {showAddForm
                  ? isAr
                    ? 'إغلاق نموذج الإضافة'
                    : 'Close Form'
                  : isAr
                    ? 'إضافة بيانات أخشاب / أثاث'
                    : 'Add Timber / Furniture'}
              </span>
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-white/8 border border-white/15 p-3">
            <div className="text-[11px] text-sky-200 font-bold">
              {isAr ? 'أكواد الأخشاب والأثاث المسجلة' : 'Cataloged Codes'}
            </div>
            <div className="text-xl font-black text-white mt-0.5 tabular-nums">
              {allWoodItems.length}
            </div>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/15 p-3">
            <div className="text-[11px] text-emerald-300 font-bold">
              {isAr ? 'الأقل سعراً وأعلى قيمة' : 'Best Value Picks'}
            </div>
            <div className="text-xs font-black text-white mt-1 truncate">
              جوود وود / أبو خالد / المتحدة / دمياط
            </div>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/15 p-3">
            <div className="text-[11px] text-amber-300 font-bold">
              {isAr ? 'أعلى جودة معتمدة (وكلاء)' : 'Top Certified Quality'}
            </div>
            <div className="text-xs font-black text-white mt-1 truncate">
              الخليل (EGGER) / الماسة (AGT) / بكة / موبيكا
            </div>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/15 p-3">
            <div className="text-[11px] text-sky-200 font-bold">
              {isAr ? 'الشركات والوكلاء الموثقون' : 'Verified Major Agents'}
            </div>
            <div className="text-xl font-black text-white mt-0.5 tabular-nums">
              {DEFAULT_WOOD_AGENTS.length}
            </div>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="pt-2 border-t border-white/15 flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSection('all')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition cursor-pointer ${
              section === 'all'
                ? 'bg-white text-[#191B1F] shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <Hammer className="w-3.5 h-3.5 text-[#BA1A24]" />
            <span>{isAr ? 'الكل' : 'All'}</span>
            <span className="text-[10px] px-1.5 rounded-md bg-slate-100 text-slate-800">
              {countByCat.all}
            </span>
          </button>

          {(Object.keys(CATEGORY_META) as WoodCategory[]).map((cat) => {
            const Icon = CATEGORY_META[cat].icon;
            const active = section === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSection(cat)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#191B1F] shadow-sm'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-amber-400" />
                <span>{isAr ? CATEGORY_META[cat].ar : CATEGORY_META[cat].en}</span>
                <span className="text-[10px] px-1.5 rounded-md bg-slate-100 text-slate-800">
                  {countByCat[cat]}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSection('agents')}
            data-testid="wood-agents-tab-btn"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition cursor-pointer ${
              section === 'agents'
                ? 'bg-amber-400 text-[#0b2242] shadow-sm'
                : 'bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-300/30'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `دليل كبرى الشركات والوكلاء (${DEFAULT_WOOD_AGENTS.length})`
                : `Authorized Agents (${DEFAULT_WOOD_AGENTS.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Add Custom Wood / Furniture Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateWoodRecord}
          data-testid="add-wood-item-form"
          className="rounded-2xl bg-white border-2 border-[#BA1A24]/30 p-5 sm:p-6 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-black text-slate-900">
                {isAr
                  ? 'إضافة بيانات خشب أو صنف أثاث جديد إلى المكتبة'
                  : 'Add New Timber or Furniture Specification'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? 'يتم حفظ الصنف محلياً مع دعم التشفير وإمكانية إدراجه مباشرة في الفواتير والمقايسات.'
                  : 'Saved securely in app state and immediately available for invoices & BOQ.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="lg:col-span-2">
              <label className="form-label">
                {isAr ? 'نوع الخشب / اسم الصنف *' : 'Wood / Furniture Type *'}
              </label>
              <input
                type="text"
                required
                value={woodTypeAr}
                onChange={(e) => setWoodTypeAr(e.target.value)}
                data-testid="wood-form-name"
                className="form-input"
                placeholder={isAr ? 'مثال: لوح إيجر بلوط كلاسيك 18 مم' : 'e.g. EGGER Classic Oak 18mm'}
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'كود الخشب / المنتج *' : 'Wood Code *'}</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                data-testid="wood-form-code"
                className="form-input font-mono"
                placeholder="EGR-H3303 / AKH-18"
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'القسم' : 'Category'}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WoodCategory)}
                className="form-input font-bold"
              >
                <option value="engineered_boards">ألواح MDF وكونتر وأبلكاش</option>
                <option value="natural_timber">الأخشاب الطبيعية (زان / أرو / موسكي)</option>
                <option value="office_furniture">الأثاث المكتبي والإداري</option>
                <option value="home_furniture">الأثاث المنزلي والمطابخ والأبواب</option>
              </select>
            </div>

            <div>
              <label className="form-label">{isAr ? 'اختر الوكيل المعتمد' : 'Select Known Agent'}</label>
              <select
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className="form-input"
              >
                {DEFAULT_WOOD_AGENTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">
                {isAr ? 'أو اسم شركة/وكيل مخصص' : 'Or Custom Agent Name'}
              </label>
              <input
                type="text"
                value={customAgentName}
                onChange={(e) => setCustomAgentName(e.target.value)}
                className="form-input"
                placeholder={isAr ? 'اتركه فارغاً لاستخدام الوكيل المختار' : 'Optional override'}
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'العنوان / المخزن' : 'Agent Address'}</label>
              <input
                type="text"
                value={customAgentAddress}
                onChange={(e) => setCustomAgentAddress(e.target.value)}
                className="form-input"
                placeholder={isAr ? 'السبتية / العبور / دمياط...' : 'Warehouse location'}
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'رقم الهاتف / الخط الساخن' : 'Phone'}</label>
              <input
                type="text"
                value={customAgentPhone}
                onChange={(e) => setCustomAgentPhone(e.target.value)}
                className="form-input font-mono"
                placeholder="010..."
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'المقاس والتخانة' : 'Dimensions'}</label>
              <input
                type="text"
                value={dimensionsAr}
                onChange={(e) => setDimensionsAr(e.target.value)}
                className="form-input"
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'السُمك (مم)' : 'Thickness (mm)'}</label>
              <input
                type="number"
                min="1"
                value={thicknessMm}
                onChange={(e) => setThicknessMm(e.target.value)}
                className="form-input font-mono"
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'أقل سعر (ج.م)' : 'Min Price (EGP)'}</label>
              <input
                type="number"
                min="0"
                value={priceMinEgp}
                onChange={(e) => setPriceMinEgp(e.target.value)}
                data-testid="wood-form-min-price"
                className="form-input font-mono"
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'أعلى سعر (ج.م)' : 'Max Price (EGP)'}</label>
              <input
                type="number"
                min="0"
                value={priceMaxEgp}
                onChange={(e) => setPriceMaxEgp(e.target.value)}
                className="form-input font-mono"
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'وحدة القياس' : 'Unit'}</label>
              <input
                type="text"
                value={unitAr}
                onChange={(e) => setUnitAr(e.target.value)}
                className="form-input"
                placeholder="لوح / م³ / قطعة"
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'بلد المنشأ' : 'Origin'}</label>
              <input
                type="text"
                value={originAr}
                onChange={(e) => setOriginAr(e.target.value)}
                className="form-input"
              />
            </div>

            <div>
              <label className="form-label">{isAr ? 'مستوى الجودة' : 'Quality Tier'}</label>
              <select
                value={qualityTier}
                onChange={(e) => setQualityTier(e.target.value as WoodQualityTier)}
                className="form-input font-bold"
              >
                <option value="premium">أعلى جودة عالمية (Premium)</option>
                <option value="high">جودة صناعية عالية (High)</option>
                <option value="economy">اقتصادي عملي (Economy)</option>
              </select>
            </div>

            <div>
              <label className="form-label">{isAr ? 'مؤشر السعر' : 'Price Tier'}</label>
              <select
                value={priceTier}
                onChange={(e) => setPriceTier(e.target.value as WoodPriceTier)}
                className="form-input font-bold"
              >
                <option value="best_value">الأقل سعراً وأفضل قيمة</option>
                <option value="competitive">سعر تنافسي متوازن</option>
                <option value="luxury">فئة فاخرة</option>
              </select>
            </div>

            <div>
              <label className="form-label">{isAr ? 'درجة اللون للمعاينة' : 'Swatch Color'}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={swatchHex}
                  onChange={(e) => setSwatchHex(e.target.value)}
                  className="h-9 w-12 rounded-lg border border-slate-300 cursor-pointer"
                />
                <span className="font-mono text-xs text-slate-600">{swatchHex}</span>
              </div>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={moistureResistant}
                  onChange={(e) => setMoistureResistant(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span>{isAr ? 'مقاوم للرطوبة (HMR / Waterproof)' : 'Moisture Resistant'}</span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="form-label">{isAr ? 'الاستخدامات الهندسية' : 'Applications'}</label>
              <input
                type="text"
                value={applicationsAr}
                onChange={(e) => setApplicationsAr(e.target.value)}
                className="form-input"
                placeholder={isAr ? 'مطابخ، أبواب، تجاليد، مكاتب...' : 'Kitchens, doors, desks...'}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="form-label">{isAr ? 'ملاحظات فنية للموقع' : 'Technical Notes'}</label>
              <input
                type="text"
                value={technicalNotesAr}
                onChange={(e) => setTechnicalNotesAr(e.target.value)}
                className="form-input"
                placeholder={isAr ? 'الكثافة، شريط الحرف، التجفيف...' : 'Density, edge banding...'}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              data-testid="wood-form-submit"
              className="rounded-xl bg-[#BA1A24] hover:bg-[#9E131C] text-white px-5 py-2 text-xs font-black shadow-sm cursor-pointer"
            >
              {isAr ? 'حفظ في قاعدة الأخشاب' : 'Save Wood Item'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Quick Quality/Price Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث بنوع الخشب، الكود (EGR / AGT / BKH)، الوكيل (الخليل / جوود وود / موبيكا)، أو الاستخدام...'
                : 'Search wood type, code, agent, or application...'
            }
            className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white pr-9 pl-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#1e4e8c]"
          />
        </div>

        {section !== 'agents' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyLowestPrice(!onlyLowestPrice)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                onlyLowestPrice
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <BadgePercent className="w-3.5 h-3.5" />
              <span>{isAr ? 'الأقل سعراً وأفضل قيمة' : 'Lowest Price / Value'}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyTopQuality(!onlyTopQuality)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                onlyTopQuality
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{isAr ? 'أعلى جودة معتمدة' : 'Top Quality'}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyMoistureResistant(!onlyMoistureResistant)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                onlyMoistureResistant
                  ? 'bg-sky-700 text-white border-sky-700 shadow-xs'
                  : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>{isAr ? 'مقاوم للرطوبة HMR' : 'Moisture Resistant'}</span>
            </button>
          </div>
        )}
      </div>

      {/* SECTION A: AGENTS DIRECTORY */}
      {section === 'agents' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAgents.map((agent) => (
              <article
                key={agent.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        {isAr ? agent.nameAr : agent.nameEn}
                      </h3>
                      <p className="text-xs font-bold text-[#1e4e8c] mt-0.5">
                        {isAr ? agent.agencyBrandAr : agent.agencyBrandEn}
                      </p>
                    </div>
                  </div>

                  {/* Quality & Price Badges */}
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    {agent.isTopQuality && (
                      <span className="rounded-md bg-amber-100 text-amber-900 px-2 py-0.5 inline-flex items-center gap-1">
                        <Award className="w-3 h-3" />
                        <span>{isAr ? 'أعلى جودة' : 'Top Quality'}</span>
                      </span>
                    )}
                    {agent.isLowestPrice && (
                      <span className="rounded-md bg-emerald-100 text-emerald-900 px-2 py-0.5 inline-flex items-center gap-1">
                        <BadgePercent className="w-3 h-3" />
                        <span>{isAr ? 'أقل سعر مباشر' : 'Best Price'}</span>
                      </span>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs space-y-1.5">
                    <div>
                      <span className="font-bold text-slate-500">{isAr ? 'التخصص: ' : 'Specialty: '}</span>
                      <span className="text-slate-800 font-semibold">{agent.specialtyAr}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">{isAr ? 'تصنيف الجودة: ' : 'Quality: '}</span>
                      <span className="text-slate-900 font-bold">{agent.qualityRank}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">{isAr ? 'مؤشر الأسعار: ' : 'Pricing: '}</span>
                      <span className="text-emerald-800 font-bold">{agent.priceRank}</span>
                    </div>
                  </div>

                  <ul className="space-y-1 text-xs text-slate-600 leading-relaxed list-disc list-inside">
                    {agent.strengthsAr.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                  <div className="flex items-start gap-1.5 text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-[#BA1A24] shrink-0 mt-0.5" />
                    <span>{agent.addressAr}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-700 font-bold">
                      <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{agent.phone}</span>
                    </div>
                    {agent.website && (
                      <a
                        href={agent.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1e4e8c] hover:underline font-bold"
                      >
                        <span>{isAr ? 'الموقع' : 'Site'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* SECTION B: WOOD, TIMBER & FURNITURE CATALOG */}
      {section !== 'agents' && (
        <section className="space-y-4">
          {filteredItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <Trees className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-black text-slate-700">
                {isAr ? 'لا توجد أصناف مطابقة للبحث الحالي' : 'No matching items found'}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setOnlyTopQuality(false);
                  setOnlyLowestPrice(false);
                  setOnlyMoistureResistant(false);
                }}
                className="rounded-xl bg-slate-100 hover:bg-slate-200 px-4 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
              >
                {isAr ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map((item) => {
                const avgPrice = Math.round((item.priceMinEgp + item.priceMaxEgp) / 2);
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      {/* Realistic Wood-Grain Swatch Header */}
                      <div
                        className="h-24 p-3.5 flex flex-col justify-between relative"
                        style={{
                          backgroundColor: item.swatchHex,
                          backgroundImage: `repeating-linear-gradient(12deg, transparent, transparent 10px, ${item.grainHex}2b 10px, ${item.grainHex}2b 13px)`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-black/70 backdrop-blur-xs text-white px-2.5 py-0.5 text-xs font-mono font-black">
                            {item.code}
                          </span>
                          <div className="flex items-center gap-1">
                            {item.qualityTier === 'premium' && (
                              <span className="rounded-md bg-amber-400 text-[#0b2242] px-2 py-0.5 text-[10px] font-black">
                                {isAr ? 'أعلى جودة' : 'Premium'}
                              </span>
                            )}
                            {item.priceTier === 'best_value' && (
                              <span className="rounded-md bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-black">
                                {isAr ? 'أقل سعر' : 'Best Price'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-white/92 text-slate-900 px-2 py-0.5 text-[10px] font-extrabold">
                            {CATEGORY_META[item.category].ar}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.code, item.woodTypeAr)}
                            className="rounded-md bg-black/60 hover:bg-black/80 text-white px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedCode === item.code ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{isAr ? 'نسخ الكود' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="p-4 space-y-3">
                        {/* Title & Origin */}
                        <div>
                          <h3 className="text-sm font-black text-slate-900 leading-snug">
                            {isAr ? item.woodTypeAr : item.woodTypeEn}
                          </h3>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.originAr} · {item.dimensionsAr}
                          </div>
                        </div>

                        {/* Indicative Market Price Box */}
                        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-3 py-2 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-bold text-emerald-800">
                              {isAr ? `السعر الاسترشادي / ${item.unitAr}` : `Market Range / ${item.unitEn}`}
                            </div>
                            <div className="text-sm font-black text-emerald-950 tabular-nums">
                              {formatEGP(item.priceMinEgp, lang)} – {formatEGP(item.priceMaxEgp, lang)}
                            </div>
                          </div>
                          {item.moistureResistant && (
                            <span className="rounded-md bg-sky-100 text-sky-900 px-2 py-0.5 text-[10px] font-black shrink-0">
                              {isAr ? 'مقاوم رطوبة' : 'HMR'}
                            </span>
                          )}
                        </div>

                        {/* Authorized Agent Details */}
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1 text-xs">
                          <div className="font-black text-[#0b2242] flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#1e4e8c] shrink-0" />
                            <span className="truncate">{item.agentNameAr}</span>
                          </div>
                          <div className="text-[11px] text-slate-600 flex items-start gap-1.5">
                            <MapPin className="w-3 h-3 text-[#BA1A24] shrink-0 mt-0.5" />
                            <span>{item.agentAddressAr}</span>
                          </div>
                          <div className="text-[11px] text-slate-700 font-bold flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-emerald-600" />
                              {item.agentPhone}
                            </span>
                            {item.agentWebsite && (
                              <a
                                href={item.agentWebsite}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1e4e8c] hover:underline inline-flex items-center gap-0.5"
                              >
                                <span>{isAr ? 'الوكيل' : 'Web'}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </div>

                        {/* Applications & Notes */}
                        <div className="text-xs space-y-1">
                          <div>
                            <span className="font-bold text-slate-700">
                              {isAr ? 'الاستخدامات: ' : 'Applications: '}
                            </span>
                            <span className="text-slate-600">{item.applicationsAr}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            {item.technicalNotesAr}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onAddToInvoice(
                            `${item.woodTypeAr} [${item.code}] — ${item.agentNameAr}`,
                            item.unitAr,
                            1,
                            avgPrice
                          )
                        }
                        className="flex-1 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white py-1.5 px-3 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إدراج بالفاتورة / المقايسة' : 'Add to Invoice / BOQ'}</span>
                      </button>

                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteWoodItem(item.id)}
                          title={isAr ? 'حذف الصنف المضاف' : 'Delete custom item'}
                          className="rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 p-2 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
