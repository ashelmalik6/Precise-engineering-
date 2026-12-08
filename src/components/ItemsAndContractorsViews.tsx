import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  Building2,
  Calculator,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Factory,
  FilePlus2,
  FileSpreadsheet,
  Filter,
  LayoutGrid,
  Loader2,
  Mail,
  MessageCircle,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCw,
  Scale,
  Search,
  Sparkles,
  Star,
  Table2,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AppState,
  BoqCostVarianceAnalysis,
  ConstructionItem,
  ContractAgreementType,
  ContractAlertSeverity,
  Contractor,
  SystemSettings,
} from '../types';
import {
  addDaysISO,
  analyzeBoqCostVariance,
  analyzeItemPriceVariance,
  evaluateContractorAlerts,
  formatEGP,
  getEgyptDateISO,
  matchPurchaseActualPrice,
} from '../utils/calculations';
import { playReminderChime, uid } from '../utils/fileHelpers';

/* ==================== 1. Construction & Finishing BOQ Database ==================== */
interface ItemsDbViewProps {
  state: AppState;
  onAddItem: (item: ConstructionItem) => void;
  onUpdateItem: (id: string, patch: Partial<ConstructionItem>) => void;
  onSaveMarketComparisons: (
    comparisons: Array<{ id: string; marketPrice: number; priceSource?: string; brand?: string }>,
    checkedAt: string
  ) => void;
  onApplyCompetitivePrices: (ids: string[], updatedAt: string) => void;
  onDeleteItem: (id: string) => void;
  onAddToInvoice: (desc: string, unit: string, qty: number, price: number) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const ItemsDbView: React.FC<ItemsDbViewProps> = ({
  state,
  onAddItem,
  onUpdateItem,
  onSaveMarketComparisons,
  onApplyCompetitivePrices,
  onDeleteItem,
  onAddToInvoice,
  onToast,
}) => {
  const { items, purchases, settings } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const [viewMode, setViewMode] = useState<'boq_analysis' | 'catalog'>('boq_analysis');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [varianceOnly, setVarianceOnly] = useState(false);
  const [boqAlertsOnly, setBoqAlertsOnly] = useState(false);
  const [varianceThreshold, setVarianceThreshold] = useState<number>(10);
  const [nameAr, setNameAr] = useState('');
  const [category, setCategory] = useState('موان البناء ومسامير');
  const [brand, setBrand] = useState('');
  const [unit, setUnit] = useState('قطعة');
  const [price, setPrice] = useState('');
  const [actualPriceInput, setActualPriceInput] = useState('');
  const [estimatedQtyInput, setEstimatedQtyInput] = useState('1');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [marketEditId, setMarketEditId] = useState<string | null>(null);
  const [marketEditVal, setMarketEditVal] = useState('');
  const [actualEditId, setActualEditId] = useState<string | null>(null);
  const [actualEditVal, setActualEditVal] = useState('');
  const [comparingBatch, setComparingBatch] = useState(false);
  const [comparingItemId, setComparingItemId] = useState<string | null>(null);
  const [compareOffset, setCompareOffset] = useState(0);
  const [compareError, setCompareError] = useState('');
  const [compareSources, setCompareSources] = useState<Array<{ title: string; uri: string }>>([]);

  const categories = Array.from(new Set(items.map((i) => i.category)));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) return;
    const marketUnit = Math.max(0, Number(price) || 0);
    const parsedActual = actualPriceInput.trim() !== '' ? Math.max(0, Number(actualPriceInput) || 0) : undefined;
    const parsedQty = Math.max(1, Number(estimatedQtyInput) || 1);
    onAddItem({
      id: uid('it'),
      category: category.trim() || 'عام',
      nameAr: nameAr.trim(),
      nameEn: nameAr.trim(),
      unit: unit.trim() || 'وحدة',
      price: marketUnit,
      marketPrice: marketUnit > 0 ? marketUnit : undefined,
      actualPrice: parsedActual,
      estimatedQty: parsedQty,
      brand: brand.trim() || undefined,
      updatedAt: getEgyptDateISO(),
      priceSource: isAr ? 'إدخال يدوي' : 'Manual Entry',
    });
    setNameAr('');
    setBrand('');
    setPrice('');
    setActualPriceInput('');
    setEstimatedQtyInput('1');
  };

  const varianceById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof analyzeItemPriceVariance>>();
    for (const it of items) {
      if (typeof it.marketPrice === 'number' && it.marketPrice > 0) {
        map.set(it.id, analyzeItemPriceVariance(it.price, it.marketPrice, varianceThreshold));
      }
    }
    return map;
  }, [items, varianceThreshold]);

  // BOQ Cost Variance: Recorded Market Price vs Actual Price (with purchase matching fallback)
  const boqAnalysisById = useMemo(() => {
    const map = new Map<
      string,
      BoqCostVarianceAnalysis & { matchedPurchasePrice: number | null; effectiveMarket: number; effectiveActual: number }
    >();
    for (const it of items) {
      const effectiveMarket =
        typeof it.marketPrice === 'number' && it.marketPrice > 0 ? it.marketPrice : it.price;
      const matchedPurchasePrice = matchPurchaseActualPrice(it, purchases);
      const effectiveActual =
        typeof it.actualPrice === 'number' && it.actualPrice > 0
          ? it.actualPrice
          : matchedPurchasePrice !== null
            ? matchedPurchasePrice
            : it.price;
      const qty = typeof it.estimatedQty === 'number' && it.estimatedQty > 0 ? it.estimatedQty : 1;
      const analysis = analyzeBoqCostVariance(effectiveMarket, effectiveActual, qty, varianceThreshold);
      map.set(it.id, {
        ...analysis,
        matchedPurchasePrice,
        effectiveMarket,
        effectiveActual,
      });
    }
    return map;
  }, [items, purchases, varianceThreshold]);

  const boqSummary = useMemo(() => {
    let totalMarketCost = 0;
    let totalActualCost = 0;
    let exceedsCount = 0;
    let overrunExceedCount = 0;
    let savingExceedCount = 0;
    let warningCount = 0;

    for (const it of items) {
      const a = boqAnalysisById.get(it.id);
      if (!a) continue;
      totalMarketCost += a.marketTotal;
      totalActualCost += a.actualTotal;
      if (a.exceedsThreshold) {
        exceedsCount += 1;
        if (a.status === 'overrun') overrunExceedCount += 1;
        if (a.status === 'saving') savingExceedCount += 1;
      } else if (a.severity === 'warning') {
        warningCount += 1;
      }
    }

    const netDiff = Math.round((totalActualCost - totalMarketCost) * 100) / 100;
    const netVariancePct =
      totalMarketCost > 0 ? Math.round((netDiff / totalMarketCost) * 1000) / 10 : 0;

    return {
      totalMarketCost: Math.round(totalMarketCost * 100) / 100,
      totalActualCost: Math.round(totalActualCost * 100) / 100,
      netDiff,
      netVariancePct,
      exceedsCount,
      overrunExceedCount,
      savingExceedCount,
      warningCount,
    };
  }, [items, boqAnalysisById]);

  const varianceStats = useMemo(() => {
    let comparedCount = 0;
    const criticalIds: string[] = [];
    let higherMarketCount = 0;
    let lowerMarketCount = 0;
    let warningCount = 0;

    for (const it of items) {
      const v = varianceById.get(it.id);
      if (!v) continue;
      comparedCount += 1;
      if (v.severity === 'critical') {
        criticalIds.push(it.id);
        if (v.direction === 'higher') higherMarketCount += 1;
        if (v.direction === 'lower') lowerMarketCount += 1;
      } else if (v.severity === 'warning') {
        warningCount += 1;
      }
    }

    return {
      comparedCount,
      criticalIds,
      criticalCount: criticalIds.length,
      higherMarketCount,
      lowerMarketCount,
      warningCount,
    };
  }, [items, varianceById]);

  const baseFiltered = items.filter((it) => {
    if (catFilter && it.category !== catFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        it.nameAr.toLowerCase().includes(q) ||
        it.nameEn.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q) ||
        (it.brand || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filtered = baseFiltered.filter((it) => {
    if (varianceOnly) {
      const v = varianceById.get(it.id);
      if (!v || (v.severity !== 'critical' && v.severity !== 'warning')) return false;
    }
    if (boqAlertsOnly) {
      const b = boqAnalysisById.get(it.id);
      if (!b || !b.exceedsThreshold) return false;
    }
    return true;
  });

  const handleSyncActualFromPurchases = () => {
    let updatedCount = 0;
    for (const it of items) {
      const matched = matchPurchaseActualPrice(it, purchases);
      if (matched !== null && matched > 0 && it.actualPrice !== matched) {
        onUpdateItem(it.id, {
          actualPrice: matched,
          updatedAt: getEgyptDateISO(),
        });
        updatedCount += 1;
      }
    }
    if (updatedCount > 0) {
      onToast(
        isAr
          ? `تمت مزامنة السعر الفعلي لـ ${updatedCount} بند من فواتير المشتريات المسجلة.`
          : `Synced actual unit prices for ${updatedCount} item(s) from recorded purchases.`,
        'success'
      );
    } else {
      onToast(
        isAr
          ? 'لا توجد فواتير مشتريات جديدة مطابقة لتحديث الأسعار الفعلية — يمكنك تعديل السعر الفعلي يدوياً في أي صف.'
          : 'No new matching purchase prices found — you can edit actual prices inline anytime.',
        'info'
      );
    }
  };

  const handleExportBoqCsv = () => {
    const headers = [
      'ID',
      'Category',
      'Item Name',
      'Unit',
      'Qty',
      'Market Unit Price (EGP)',
      'Actual Unit Price (EGP)',
      'Market Total (EGP)',
      'Actual Total (EGP)',
      'Variance (EGP)',
      'Variance (%)',
      `Exceeds >${varianceThreshold}%`,
    ];
    const escapeCsv = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = filtered.map((it) => {
      const b = boqAnalysisById.get(it.id)!;
      return [
        it.id,
        it.category,
        isAr ? it.nameAr : it.nameEn,
        it.unit,
        b.qty,
        b.marketUnitPrice,
        b.actualUnitPrice,
        b.marketTotal,
        b.actualTotal,
        b.totalDiff,
        `${b.variancePct}%`,
        b.exceedsThreshold ? 'ALERT (>10%)' : 'OK',
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csv = `\uFEFF${[headers.map(escapeCsv).join(','), ...rows].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BOQ_Cost_Variance_${getEgyptDateISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(isAr ? 'تم تصدير تحليل تكاليف البنود (BOQ) بصيغة CSV.' : 'BOQ Variance CSV exported.', 'success');
  };

  const runLiveComparison = async (targetItems: ConstructionItem[], singleId?: string) => {
    if (targetItems.length === 0) return;
    if (singleId) {
      setComparingItemId(singleId);
    } else {
      setComparingBatch(true);
    }
    setCompareError('');
    try {
      const res = await fetch('/api/market-prices-compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          items: targetItems.map((it) => ({
            id: it.id,
            nameAr: it.nameAr,
            nameEn: it.nameEn,
            unit: it.unit,
            category: it.category,
            brand: it.brand,
            currentPrice: it.price,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to compare market prices');
      }
      const comparisons = (data.comparisons || []) as Array<{
        id: string;
        marketPrice: number;
        priceSource?: string;
        brand?: string;
      }>;
      const checkedAt = data.checkedAt || getEgyptDateISO();
      onSaveMarketComparisons(comparisons, checkedAt);
      if (Array.isArray(data.sources) && data.sources.length > 0) {
        setCompareSources(data.sources);
      }

      const compMap = new Map(comparisons.map((c) => [c.id, c.marketPrice]));
      let flagged = 0;
      for (const it of targetItems) {
        const mp = compMap.get(it.id);
        if (typeof mp === 'number' && mp > 0) {
          const v = analyzeItemPriceVariance(it.price, mp, varianceThreshold);
          if (v.severity === 'critical') flagged += 1;
        }
      }

      if (!singleId && baseFiltered.length > 20) {
        setCompareOffset((prev) => (prev + 20 >= baseFiltered.length ? 0 : prev + 20));
      }

      onToast(
        isAr
          ? `تمت مقارنة ${comparisons.length} بند مع آخر تحديثات السوق${
              flagged > 0 ? ` — تم رصد ${flagged} تفاوت كبير (>=${varianceThreshold}%)` : ' — الأسعار متوافقة.'
            }`
          : `Compared ${comparisons.length} items against live market${
              flagged > 0 ? ` — ${flagged} high-variance alerts (>=${varianceThreshold}%)` : ' — prices aligned.'
            }`,
        flagged > 0 ? 'info' : 'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Market price comparison failed';
      setCompareError(msg);
      onToast(msg, 'error');
    } finally {
      setComparingBatch(false);
      setComparingItemId(null);
    }
  };

  const handleBatchCompare = () => {
    const sourceList = baseFiltered.length > 0 ? baseFiltered : items;
    const startIdx = compareOffset >= sourceList.length ? 0 : compareOffset;
    const batch = sourceList.slice(startIdx, startIdx + 20);
    runLiveComparison(batch);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#1e4e8c]" />
              <span>
                {isAr
                  ? `قاعدة بنود البناء والتشطيبات (${items.length} بند)`
                  : `Construction & Finishing BOQ Database (${items.length} items)`}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? 'كتالوج شامل لكافة أصناف موان البناء والتشطيب والأدوات الصحية والكهرباء مع مقارنة فورية بآخر أسعار السوق وتنبيه التفاوت التنافسي'
                : 'Complete building, finishing, plumbing & electrical supply catalog with live market price benchmarking & competitive variance alerts'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 min-h-[40px]">
              <span>{isAr ? 'حد التنبيه:' : 'Alert Threshold:'}</span>
              <select
                aria-label={isAr ? 'حد نسبة التفاوت للتنبيه' : 'Variance alert threshold'}
                data-testid="variance-threshold-select"
                value={varianceThreshold}
                onChange={(e) => setVarianceThreshold(Number(e.target.value) || 10)}
                className="bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-xs font-black text-[#0b2242] tabular-nums"
              >
                <option value={5}>5%</option>
                <option value={10}>10%</option>
                <option value={15}>15%</option>
                <option value={20}>20%</option>
              </select>
            </label>

            <button
              type="button"
              disabled={comparingBatch}
              onClick={handleBatchCompare}
              data-testid="compare-market-prices-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1e4e8c] hover:bg-[#0b2242] disabled:opacity-60 text-white px-4 py-2 text-xs font-extrabold shadow-sm cursor-pointer min-h-[40px]"
            >
              {comparingBatch ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Scale className="w-4 h-4" />
              )}
              <span>
                {isAr
                  ? catFilter
                    ? `مقارنة أسعار "${catFilter}" بالسوق`
                    : baseFiltered.length > 20
                      ? `مقارنة بالسوق (${Math.min(compareOffset + 1, baseFiltered.length)}–${Math.min(
                          compareOffset + 20,
                          baseFiltered.length
                        )})`
                      : 'مقارنة أسعار السوق الآن'
                  : catFilter
                    ? `Compare "${catFilter}" with Market`
                    : 'Compare with Live Market'}
              </span>
            </button>
          </div>
        </div>

        {/* Price Comparison Summary & Variance Alert Banner */}
        <div
          data-testid="price-comparison-panel"
          className={`rounded-xl border p-3.5 transition ${
            varianceStats.criticalCount > 0
              ? 'bg-rose-50/80 border-rose-200'
              : varianceStats.warningCount > 0
                ? 'bg-amber-50/80 border-amber-200'
                : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {varianceStats.criticalCount > 0 ? (
                <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              ) : varianceStats.comparedCount > 0 ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <Scale className="w-5 h-5 text-[#1e4e8c] shrink-0 mt-0.5" />
              )}

              <div className="space-y-0.5">
                {varianceStats.criticalCount > 0 ? (
                  <div
                    data-testid="price-variance-alert-banner"
                    className="text-xs sm:text-sm font-black text-rose-900"
                  >
                    {isAr
                      ? `تنبيه تفاوت كبير: تم رصد ${varianceStats.criticalCount} صنف بفارق ≥ ${varianceThreshold}% عن السوق (${varianceStats.higherMarketCount} ارتفع سعره • ${varianceStats.lowerMarketCount} انخفض سعره)`
                      : `Significant Price Variance Alert: ${varianceStats.criticalCount} items differ by ≥ ${varianceThreshold}% vs market (${varianceStats.higherMarketCount} higher • ${varianceStats.lowerMarketCount} lower)`}
                  </div>
                ) : varianceStats.comparedCount > 0 ? (
                  <div className="text-xs sm:text-sm font-black text-[#0b2242]">
                    {isAr
                      ? `تمت مقارنة ${varianceStats.comparedCount} صنفاً — ${
                          varianceStats.warningCount > 0
                            ? `يوجد ${varianceStats.warningCount} صنف بتفاوت متوسط`
                            : 'جميع الأسعار المفحوصة متوافقة تنافسياً مع السوق'
                        }`
                      : `Benchmarked ${varianceStats.comparedCount} items — ${
                          varianceStats.warningCount > 0
                            ? `${varianceStats.warningCount} moderate variances`
                            : 'All checked prices are competitively aligned'
                        }`}
                  </div>
                ) : (
                  <div className="text-xs font-extrabold text-[#0b2242]">
                    {isAr
                      ? 'اضغط "مقارنة أسعار السوق الآن" أو زر الفحص على أي صنف لمقارنة سعرك الحالي بآخر تحديثات السوق وكشف التفاوتات فوراً'
                      : 'Click "Compare with Live Market" or check any item to benchmark against live market updates & detect variances'}
                  </div>
                )}

                <div className="text-[11px] text-slate-600">
                  {isAr
                    ? 'الأحمر: سعر السوق ارتفع (احذر الخسارة في التسعير) • الأزرق/الأصفر: سعر السوق انخفض (فرصة لتخفيض السعر وزيادة التنافسية)'
                    : 'Red: Market rose above DB price (margin risk) • Blue/Amber: Market dropped below DB price (competitive reduction opportunity)'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {varianceStats.comparedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVarianceOnly((v) => !v)}
                  data-testid="filter-variance-alerts-btn"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold border cursor-pointer ${
                    varianceOnly
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-white text-[#0b2242] border-slate-300 hover:border-rose-400'
                  }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? varianceOnly
                        ? 'عرض جميع البنود'
                        : `البنود المتفاوتة (${varianceStats.criticalCount + varianceStats.warningCount})`
                      : varianceOnly
                        ? 'Show All Items'
                        : `Variances Only (${varianceStats.criticalCount + varianceStats.warningCount})`}
                  </span>
                </button>
              )}

              {varianceStats.criticalCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyCompetitivePrices(varianceStats.criticalIds, getEgyptDateISO());
                    setVarianceOnly(false);
                  }}
                  data-testid="apply-all-competitive-btn"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-extrabold shadow-sm cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? `تحديث الكل للسعر التنافسي (${varianceStats.criticalCount})`
                      : `Update All Competitive (${varianceStats.criticalCount})`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {compareSources.length > 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-bold text-slate-500">
                {isAr ? 'مصادر السوق الموثقة:' : 'Market Sources:'}
              </span>
              {compareSources.slice(0, 4).map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-[#1e4e8c] hover:underline"
                >
                  <ExternalLink className="w-2.5 h-2.5" />
                  <span className="max-w-[180px] truncate">{src.title}</span>
                </a>
              ))}
            </div>
          )}
        </div>

        {compareError && (
          <div
            role="alert"
            data-testid="compare-market-error"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="font-bold">{compareError}</span>
            <button
              type="button"
              onClick={handleBatchCompare}
              disabled={comparingBatch}
              className="rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-3 py-1 text-[11px] font-extrabold cursor-pointer"
            >
              {isAr ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-8 gap-2.5 pt-3 border-t border-slate-100">
          <input
            type="text"
            className="form-input sm:col-span-2"
            placeholder={isAr ? 'اسم البند أو الصنف الجديد *' : 'New Item / Material Name *'}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            required
          />
          <input
            type="text"
            className="form-input"
            placeholder={isAr ? 'التصنيف' : 'Category'}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <input
            type="text"
            className="form-input"
            placeholder={isAr ? 'الشركة / المصنع' : 'Brand / Factory'}
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          />
          <input
            type="text"
            className="form-input"
            placeholder={isAr ? 'الوحدة' : 'Unit'}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          />
          <input
            type="number"
            min="0"
            step="0.01"
            className="form-input tabular-nums"
            placeholder={isAr ? 'السعر السوقي *' : 'Market Price *'}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min="0"
              step="0.01"
              className="form-input tabular-nums"
              placeholder={isAr ? 'الفعلي' : 'Actual'}
              value={actualPriceInput}
              onChange={(e) => setActualPriceInput(e.target.value)}
            />
            <input
              type="number"
              min="1"
              step="0.01"
              className="form-input tabular-nums"
              placeholder={isAr ? 'الكمية' : 'Qty'}
              value={estimatedQtyInput}
              onChange={(e) => setEstimatedQtyInput(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-4 py-2 text-xs font-extrabold cursor-pointer min-h-[40px]"
          >
            <Plus className="w-4 h-4" /> {isAr ? 'إضافة صنف' : 'Add Item'}
          </button>
        </form>
      </div>

      {/* BOQ Cost Analysis Summary & Visual Variance Banner */}
      <section
        data-testid="boq-cost-analysis-section"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-[#0b2242] flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[#BA1A24]" />
              <span>
                {isAr
                  ? 'تحليل تكاليف البنود (BOQ): مقارنة السعر المسجل للسوق بالسعر الفعلي'
                  : 'BOQ Cost Variance Analysis: Recorded Market vs. Actual Execution Price'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? `تنبيه بصري فوري باللون الأحمر عند تجاوز فارق السعر الفعلي عن السعر المسجل للسوق نسبة ${varianceThreshold}%`
                : `Automatic visual alerts whenever actual unit price diverges by more than ${varianceThreshold}% from recorded market price`}
            </p>
          </div>

          {/* View Mode & Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('boq_analysis')}
                data-testid="boq-view-table-btn"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  viewMode === 'boq_analysis'
                    ? 'bg-[#0b2242] text-white shadow-xs'
                    : 'text-slate-700 hover:text-[#0b2242]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'جدول تحليل BOQ' : 'BOQ Analysis Table'}</span>
                {boqSummary.exceedsCount > 0 && (
                  <span className="rounded bg-[#BA1A24] text-white px-1.5 py-0.2 text-[10px] font-black tabular-nums">
                    {boqSummary.exceedsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('catalog')}
                data-testid="boq-view-cards-btn"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  viewMode === 'catalog'
                    ? 'bg-[#0b2242] text-white shadow-xs'
                    : 'text-slate-700 hover:text-[#0b2242]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isAr ? 'بطاقات الكتالوج' : 'Catalog Cards'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSyncActualFromPurchases}
              data-testid="sync-actual-from-purchases-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0b2242] px-3 py-1.5 text-xs font-extrabold cursor-pointer min-h-[38px]"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#1e4e8c]" />
              <span>{isAr ? 'مزامنة الفعلي من المشتريات' : 'Sync Actual from Purchases'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportBoqCsv}
              data-testid="export-boq-csv-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer min-h-[38px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {/* 4 BOQ Cost KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-bold text-slate-500">
              {isAr ? 'إجمالي التكلفة المسجلة (السوق)' : 'Total Market BOQ Cost'}
            </div>
            <div className="text-base sm:text-lg font-black text-[#0b2242] tabular-nums mt-1">
              {formatEGP(boqSummary.totalMarketCost, lang)}
            </div>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3">
            <div className="text-[11px] font-bold text-[#1e4e8c]">
              {isAr ? 'إجمالي التكلفة الفعلية المقدرة' : 'Total Actual BOQ Cost'}
            </div>
            <div className="text-base sm:text-lg font-black text-[#0b2242] tabular-nums mt-1">
              {formatEGP(boqSummary.totalActualCost, lang)}
            </div>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              boqSummary.netDiff > 0
                ? 'border-rose-200 bg-rose-50/70'
                : boqSummary.netDiff < 0
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-slate-200 bg-white'
            }`}
          >
            <div className="text-[11px] font-bold text-slate-600">
              {isAr ? 'صافي فارق التكلفة ونسبته' : 'Net Cost Variance & %'}
            </div>
            <div
              className={`text-base sm:text-lg font-black tabular-nums mt-1 ${
                boqSummary.netDiff > 0
                  ? 'text-[#BA1A24]'
                  : boqSummary.netDiff < 0
                    ? 'text-emerald-700'
                    : 'text-[#0b2242]'
              }`}
            >
              {boqSummary.netDiff > 0 ? '+' : ''}
              {formatEGP(boqSummary.netDiff, lang)} ({boqSummary.netVariancePct > 0 ? '+' : ''}
              {boqSummary.netVariancePct}%)
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBoqAlertsOnly((v) => !v)}
            data-testid="filter-boq-alerts-btn"
            className={`text-start rounded-xl border p-3 transition cursor-pointer ${
              boqSummary.exceedsCount > 0
                ? boqAlertsOnly
                  ? 'border-[#BA1A24] bg-[#BA1A24] text-white shadow-sm'
                  : 'border-rose-300 bg-rose-50 hover:border-[#BA1A24] text-rose-900'
                : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
              <span>
                {isAr ? `بنود تتجاوز > ${varianceThreshold}%` : `Alerts > ${varianceThreshold}%`}
              </span>
              {boqSummary.exceedsCount > 0 ? (
                <AlertTriangle className={`w-4 h-4 ${boqAlertsOnly ? 'text-amber-300' : 'text-[#BA1A24] animate-pulse'}`} />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              )}
            </div>
            <div className="text-base sm:text-lg font-black tabular-nums mt-1">
              {boqSummary.exceedsCount}{' '}
              <span className="text-[11px] font-bold opacity-85">
                {boqSummary.exceedsCount > 0
                  ? isAr
                    ? `(${boqSummary.overrunExceedCount} زيادة • ${boqSummary.savingExceedCount} وفر)`
                    : `(${boqSummary.overrunExceedCount} overrun • ${boqSummary.savingExceedCount} saving)`
                  : isAr
                    ? 'الأسعار ضمن النطاق الآمن'
                    : 'Within safe margin'}
              </span>
            </div>
          </button>
        </div>

        {/* High-Visibility Alert Banner when > 10% Exceeded */}
        {boqSummary.exceedsCount > 0 && (
          <div
            role="alert"
            data-testid="boq-over-10-alert-banner"
            className="rounded-xl border-2 border-[#BA1A24]/60 bg-rose-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-[#BA1A24] text-white p-2 shrink-0 animate-pulse">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs sm:text-sm font-black text-rose-950">
                  {isAr
                    ? `تنبيه تجاوز التكلفة: يوجد ${boqSummary.exceedsCount} بند تجاوز فارق السعر الفعلي فيه نسبة ${varianceThreshold}% عن السعر المسجل للسوق!`
                    : `Cost Variance Alert: ${boqSummary.exceedsCount} BOQ item(s) exceed the ${varianceThreshold}% threshold between Market and Actual price!`}
                </div>
                <div className="text-[11px] text-rose-800 font-semibold">
                  {isAr
                    ? 'راجع البنود المظللة باللون الأحمر أدناه لضبط التسعير أو التفاوض مع الموردين.'
                    : 'Inspect the highlighted red items below to adjust pricing or negotiate supplier rates.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBoqAlertsOnly((v) => !v)}
              className="rounded-lg bg-[#BA1A24] hover:bg-[#9E131C] text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer"
            >
              {boqAlertsOnly
                ? isAr
                  ? 'إظهار كافة البنود'
                  : 'Show All Items'
                : isAr
                  ? `عرض المتجاوزة فقط (${boqSummary.exceedsCount})`
                  : `Filter Exceeded (${boqSummary.exceedsCount})`}
            </button>
          </div>
        )}
      </section>

      {/* Search + Category Quick Filter Strip */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            className="form-input max-w-sm"
            placeholder={isAr ? 'ابحث باسم الصنف أو المصنع أو المسمار أو الخامة...' : 'Search item, nail, rebar, brand, or factory...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label={isAr ? 'تصفية بالتصنيف' : 'Filter by category'}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[40px]"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="">{isAr ? `جميع التصنيفات (${items.length})` : `All Categories (${items.length})`}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setCatFilter('')}
            className={`rounded-lg px-3 py-1.5 text-xs font-extrabold border shrink-0 cursor-pointer ${
              catFilter === ''
                ? 'bg-[#0b2242] text-white border-[#0b2242]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#2b6bb0]'
            }`}
          >
            {isAr ? 'الكل' : 'All'}
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold border shrink-0 cursor-pointer ${
                catFilter === c
                  ? 'bg-[#1e4e8c] text-white border-[#1e4e8c]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#2b6bb0]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* BOQ Cost Comparison Interactive Table */}
      {viewMode === 'boq_analysis' && (
        <section
          data-testid="boq-analysis-table-section"
          className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="bg-[#0b2242] text-white font-extrabold">
                  <th className="py-3 px-3 text-start">{isAr ? 'البند / الصنف' : 'BOQ Item'}</th>
                  <th className="py-3 px-2.5 text-center">{isAr ? 'الكمية' : 'Qty'}</th>
                  <th className="py-3 px-2.5 text-center">{isAr ? 'السعر المسجل (السوق)' : 'Market Price'}</th>
                  <th className="py-3 px-2.5 text-center">{isAr ? 'السعر الفعلي' : 'Actual Price'}</th>
                  <th className="py-3 px-2.5 text-center">{isAr ? 'إجمالي السوق vs الفعلي' : 'Market vs Actual Total'}</th>
                  <th className="py-3 px-3 text-center">{isAr ? 'فارق السعر والتنبيه' : 'Variance & Alert'}</th>
                  <th className="py-3 px-2.5 text-center">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((it) => {
                  const b = boqAnalysisById.get(it.id)!;
                  const isOverrunAlert = b.exceedsThreshold && b.status === 'overrun';
                  const isSavingAlert = b.exceedsThreshold && b.status === 'saving';
                  const progressWidth = Math.min(100, Math.round(b.absVariancePct * 2.5));

                  return (
                    <tr
                      key={it.id}
                      data-testid={`boq-row-${it.id}`}
                      className={`transition ${
                        isOverrunAlert
                          ? 'bg-rose-50/85 hover:bg-rose-100/70'
                          : isSavingAlert
                            ? 'bg-sky-50/75 hover:bg-sky-100/60'
                            : b.severity === 'warning'
                              ? 'bg-amber-50/50 hover:bg-amber-50/80'
                              : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3 min-w-[210px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="rounded bg-slate-100 text-[#1e4e8c] px-1.5 py-0.5 text-[10px] font-extrabold">
                            {it.category}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">({it.unit})</span>
                        </div>
                        <div className="font-black text-[#0b2242] mt-1 leading-snug">
                          {isAr ? it.nameAr : it.nameEn}
                        </div>
                        {b.matchedPurchasePrice !== null && (
                          <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
                            {isAr
                              ? `سعر شراء مرصود: ${formatEGP(b.matchedPurchasePrice, lang)}`
                              : `Logged Purchase: ${formatEGP(b.matchedPurchasePrice, lang)}`}
                          </div>
                        )}
                      </td>

                      {/* Editable Qty */}
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          aria-label={`${isAr ? 'الكمية التقديرية' : 'Qty'} ${it.nameAr}`}
                          data-testid={`boq-qty-input-${it.id}`}
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-extrabold text-[#0b2242] tabular-nums"
                          value={it.estimatedQty ?? 1}
                          onChange={(e) => {
                            const nextQty = Math.max(0.01, Number(e.target.value) || 1);
                            onUpdateItem(it.id, { estimatedQty: nextQty });
                          }}
                        />
                      </td>

                      {/* Editable Recorded Market Price */}
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          aria-label={`${isAr ? 'السعر المسجل للسوق' : 'Market Price'} ${it.nameAr}`}
                          data-testid={`boq-market-input-${it.id}`}
                          className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-extrabold text-[#0b2242] tabular-nums"
                          value={b.effectiveMarket}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdateItem(it.id, {
                              marketPrice: val,
                              price: val,
                              marketCheckedAt: getEgyptDateISO(),
                            });
                          }}
                        />
                      </td>

                      {/* Editable Actual Price */}
                      <td className="py-2.5 px-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          aria-label={`${isAr ? 'السعر الفعلي' : 'Actual Price'} ${it.nameAr}`}
                          data-testid={`boq-actual-input-${it.id}`}
                          className={`w-28 rounded-lg border px-2 py-1 text-center font-black tabular-nums bg-white ${
                            isOverrunAlert
                              ? 'border-[#BA1A24] text-[#BA1A24] ring-1 ring-rose-300'
                              : isSavingAlert
                                ? 'border-sky-500 text-[#1e4e8c]'
                                : 'border-slate-300 text-[#0b2242]'
                          }`}
                          value={b.effectiveActual}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdateItem(it.id, {
                              actualPrice: val,
                              updatedAt: getEgyptDateISO(),
                            });
                          }}
                        />
                      </td>

                      {/* Totals Comparison */}
                      <td className="py-2.5 px-2.5 text-center tabular-nums">
                        <div className="text-[11px] font-bold text-slate-500">
                          {isAr ? 'سوق:' : 'Mkt:'} {formatEGP(b.marketTotal, lang)}
                        </div>
                        <div className="font-black text-[#0b2242]">
                          {isAr ? 'فعلي:' : 'Act:'} {formatEGP(b.actualTotal, lang)}
                        </div>
                      </td>

                      {/* Visual Variance Bar + Alert Pill */}
                      <td className="py-2.5 px-3 min-w-[205px]">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span
                            data-testid={`boq-variance-badge-${it.id}`}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black tabular-nums ${
                              isOverrunAlert
                                ? 'bg-[#BA1A24] text-white shadow-xs'
                                : isSavingAlert
                                  ? 'bg-[#1e4e8c] text-white'
                                  : b.severity === 'warning'
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {isOverrunAlert && <AlertTriangle className="w-3 h-3" />}
                            {b.variancePct > 0 ? '+' : ''}
                            {b.variancePct}%
                            {b.exceedsThreshold &&
                              (isOverrunAlert
                                ? isAr
                                  ? ' • تجاوز >10%'
                                  : ' • Alert >10%'
                                : isAr
                                  ? ' • وفر >10%'
                                  : ' • Saving >10%')}
                          </span>
                          <span
                            className={`text-[11px] font-extrabold tabular-nums ${
                              b.totalDiff > 0
                                ? 'text-[#BA1A24]'
                                : b.totalDiff < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-500'
                            }`}
                          >
                            {b.totalDiff > 0 ? '+' : ''}
                            {formatEGP(b.totalDiff, lang)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isOverrunAlert
                                ? 'bg-[#BA1A24]'
                                : isSavingAlert
                                  ? 'bg-[#00A3E0]'
                                  : b.severity === 'warning'
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.max(4, progressWidth)}%` }}
                          />
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onAddToInvoice(
                                isAr ? it.nameAr : it.nameEn,
                                it.unit,
                                b.qty,
                                b.effectiveActual
                              )
                            }
                            title={isAr ? 'إضافة للفاتورة بالسعر الفعلي' : 'Add to invoice at actual price'}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                          >
                            <FilePlus2 className="w-3 h-3" />
                            <span>{isAr ? 'للفاتورة' : 'Invoice'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(it.id)}
                            aria-label={`Delete ${it.nameAr}`}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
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
      )}

      {/* Items Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 ${viewMode === 'boq_analysis' ? 'hidden' : ''}`}>
        {filtered.map((it) => {
          const isEditing = editingId === it.id;
          const variance = varianceById.get(it.id);
          const boqVar = boqAnalysisById.get(it.id)!;
          const isCritical = variance?.severity === 'critical' || boqVar.exceedsThreshold;
          const isWarning = !isCritical && (variance?.severity === 'warning' || boqVar.severity === 'warning');
          const isSingleChecking = comparingItemId === it.id;

          return (
            <div
              key={it.id}
              data-testid={`boq-item-${it.id}`}
              className={`rounded-xl bg-white border p-3.5 shadow-sm flex flex-col justify-between gap-2.5 transition ${
                isCritical
                  ? 'border-rose-400 ring-1 ring-rose-200'
                  : isWarning
                    ? 'border-amber-300'
                    : 'border-slate-200 hover:border-[#2b6bb0]/60'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-sky-50 text-[#1e4e8c] px-2 py-0.5 text-[10px] font-extrabold">
                      {it.category}
                    </span>

                    {variance && (
                      <span
                        data-testid={`variance-badge-${it.id}`}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black tabular-nums ${
                          isCritical
                            ? variance.direction === 'higher'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-sky-100 text-[#0b2242]'
                            : isWarning
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {variance.direction === 'higher' ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : variance.direction === 'lower' ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {variance.direction === 'equal'
                          ? isAr
                            ? 'متوافق'
                            : 'Aligned'
                          : `${variance.signedPct > 0 ? '+' : ''}${variance.signedPct}%`}
                        {isCritical && (isAr ? ' • تفاوت كبير' : ' • Alert')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isSingleChecking || comparingBatch}
                      onClick={() => runLiveComparison([it], it.id)}
                      data-testid={`compare-single-item-${it.id}`}
                      title={isAr ? 'مقارنة هذا الصنف بالسوق الآن' : 'Compare item against live market'}
                      aria-label={isAr ? `مقارنة ${it.nameAr} بالسوق` : `Compare ${it.nameEn} with market`}
                      className="text-slate-400 hover:text-[#1e4e8c] disabled:opacity-50 p-1 rounded cursor-pointer"
                    >
                      {isSingleChecking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1e4e8c]" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMarketEditId(marketEditId === it.id ? null : it.id);
                        setMarketEditVal(it.marketPrice ? String(it.marketPrice) : '');
                      }}
                      data-testid={`manual-market-toggle-${it.id}`}
                      title={isAr ? 'إدخال سعر السوق يدوياً للمقارنة' : 'Enter market price manually to compare'}
                      aria-label={isAr ? `إدخال سعر السوق لـ ${it.nameAr}` : `Enter market price for ${it.nameEn}`}
                      className="text-slate-400 hover:text-[#1e4e8c] p-1 rounded cursor-pointer"
                    >
                      <Scale className="w-3.5 h-3.5" />
                    </button>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(it.id);
                          setEditPrice(String(it.price));
                        }}
                        aria-label={isAr ? `تعديل سعر ${it.nameAr}` : `Edit price ${it.nameEn}`}
                        className="text-slate-400 hover:text-[#1e4e8c] p-1 rounded cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteItem(it.id)}
                      aria-label={`Delete ${it.nameAr}`}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="text-xs sm:text-sm font-black text-[#0b2242] mt-1.5 leading-snug">
                  {isAr ? it.nameAr : it.nameEn}
                </h3>

                {(it.brand || it.priceSource || it.updatedAt) && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    {it.brand && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        <Factory className="w-3 h-3 text-[#2b6bb0]" />
                        {it.brand}
                      </span>
                    )}
                    {it.priceSource && (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Building2 className="w-3 h-3 text-slate-400" />
                        {it.priceSource}
                      </span>
                    )}
                    {it.updatedAt && (
                      <span className="tabular-nums text-[10px] text-slate-400">
                        {isAr ? `تحديث: ${it.updatedAt}` : `Updated: ${it.updatedAt}`}
                      </span>
                    )}
                  </div>
                )}

                {/* Optional Inline Manual Market Quote Input */}
                {marketEditId === it.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = Math.max(0, Number(marketEditVal) || 0);
                      if (val <= 0) return;
                      onSaveMarketComparisons(
                        [
                          {
                            id: it.id,
                            marketPrice: Math.round(val * 100) / 100,
                            priceSource: isAr ? 'رصد السوق والموردين' : 'Supplier Market Quote',
                          },
                        ],
                        getEgyptDateISO()
                      );
                      setMarketEditId(null);
                      const check = analyzeItemPriceVariance(it.price, val, varianceThreshold);
                      onToast(
                        check.severity === 'critical'
                          ? isAr
                            ? `تنبيه تفاوت كبير (${check.signedPct > 0 ? '+' : ''}${check.signedPct}%) عن سعر القاعدة!`
                            : `High variance detected (${check.signedPct > 0 ? '+' : ''}${check.signedPct}%)!`
                          : isAr
                            ? 'تم حفظ سعر السوق للمقارنة.'
                            : 'Market benchmark saved.',
                        check.severity === 'critical' ? 'info' : 'success'
                      );
                    }}
                    className="mt-2 rounded-lg bg-slate-50 border border-slate-200 p-2 flex items-center gap-1.5"
                  >
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      data-testid={`manual-market-input-${it.id}`}
                      className="form-input py-1 px-2 text-xs tabular-nums flex-1 bg-white"
                      placeholder={isAr ? 'أدخل سعر السوق الحالي...' : 'Market price...'}
                      value={marketEditVal}
                      onChange={(e) => setMarketEditVal(e.target.value)}
                      autoFocus
                      required
                    />
                    <button
                      type="submit"
                      data-testid={`manual-market-save-${it.id}`}
                      aria-label={isAr ? 'مقارنة وحفظ' : 'Compare & Save'}
                      className="rounded-lg bg-[#1e4e8c] hover:bg-[#0b2242] text-white px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
                    >
                      {isAr ? 'قارن' : 'Check'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMarketEditId(null)}
                      aria-label={isAr ? 'إغلاق' : 'Close'}
                      className="rounded-lg bg-slate-200 text-slate-700 p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}

                {/* Market Benchmark Comparison Strip */}
                {variance && (
                  <div
                    data-testid={`item-comparison-box-${it.id}`}
                    className={`mt-2.5 rounded-lg border p-2 text-[11px] space-y-1.5 ${
                      isCritical
                        ? variance.direction === 'higher'
                          ? 'bg-rose-50/80 border-rose-200'
                          : 'bg-sky-50/80 border-sky-200'
                        : isWarning
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-emerald-50/60 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-600">
                        {isAr ? 'آخر تحديث بالسوق:' : 'Live Market:'}
                      </span>
                      <span className="font-black text-[#0b2242] tabular-nums">
                        {formatEGP(variance.marketPrice, lang)} / {it.unit}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="text-slate-500">
                        {it.marketSource || (isAr ? 'السوق' : 'Market')}
                        {it.marketCheckedAt ? ` • ${it.marketCheckedAt}` : ''}
                      </span>
                      <span
                        className={`font-extrabold tabular-nums inline-flex items-center gap-0.5 ${
                          variance.direction === 'higher'
                            ? 'text-rose-700'
                            : variance.direction === 'lower'
                              ? 'text-[#1e4e8c]'
                              : 'text-emerald-700'
                        }`}
                      >
                        {variance.direction === 'higher' && <ArrowUpRight className="w-3 h-3" />}
                        {variance.direction === 'lower' && <ArrowDownRight className="w-3 h-3" />}
                        {variance.diffAmount === 0
                          ? isAr
                            ? 'لا يوجد فرق'
                            : 'No diff'
                          : `${variance.diffAmount > 0 ? '+' : ''}${formatEGP(variance.diffAmount, lang)}`}
                      </span>
                    </div>

                    {isCritical && (
                      <div className="text-[10px] font-bold leading-snug text-slate-800">
                        {variance.direction === 'higher'
                          ? isAr
                            ? 'السوق أعلى بشكل ملحوظ — حدّث السعر لحماية هامش الربح.'
                            : 'Market jumped significantly — update price to protect margin.'
                          : isAr
                            ? 'السوق أقل من سعرك — فرصة لتخفيض السعر وزيادة التنافسية.'
                            : 'Market is lower — reduce quote to stay competitive.'}
                      </div>
                    )}

                    {variance.direction !== 'equal' && (
                      <button
                        type="button"
                        onClick={() => onApplyCompetitivePrices([it.id], getEgyptDateISO())}
                        data-testid={`apply-competitive-price-${it.id}`}
                        className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-[#0b2242] hover:bg-[#1e4e8c] text-white py-1 px-2 text-[11px] font-extrabold cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>
                          {isAr
                            ? `اعتماد السعر التنافسي (${formatEGP(variance.marketPrice, lang)})`
                            : `Apply Competitive (${formatEGP(variance.marketPrice, lang)})`}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* BOQ Market vs Actual Cost Strip + >10% Alert */}
                <div
                  className={`mt-2.5 rounded-lg border p-2 text-[11px] space-y-1.5 ${
                    boqVar.exceedsThreshold
                      ? boqVar.status === 'overrun'
                        ? 'bg-rose-50 border-rose-300'
                        : 'bg-sky-50 border-sky-300'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-600">
                      {isAr ? 'السعر الفعلي للموقع:' : 'Actual Site Price:'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-black tabular-nums ${
                          boqVar.exceedsThreshold && boqVar.status === 'overrun'
                            ? 'text-[#BA1A24]'
                            : 'text-[#0b2242]'
                        }`}
                      >
                        {formatEGP(boqVar.effectiveActual, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActualEditId(actualEditId === it.id ? null : it.id);
                          setActualEditVal(String(boqVar.effectiveActual));
                        }}
                        title={isAr ? 'تعديل السعر الفعلي' : 'Edit actual price'}
                        className="text-slate-500 hover:text-[#1e4e8c] p-0.5 rounded cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {actualEditId === it.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = Math.max(0, Number(actualEditVal) || 0);
                        onUpdateItem(it.id, { actualPrice: val, updatedAt: getEgyptDateISO() });
                        setActualEditId(null);
                        onToast(isAr ? 'تم حفظ السعر الفعلي وتحديث تحليل BOQ.' : 'Actual price saved.', 'success');
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="form-input py-1 px-2 text-xs tabular-nums flex-1 bg-white"
                        value={actualEditVal}
                        onChange={(e) => setActualEditVal(e.target.value)}
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="rounded bg-[#0b2242] text-white px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                      >
                        {isAr ? 'حفظ' : 'Save'}
                      </button>
                    </form>
                  )}

                  {boqVar.exceedsThreshold && (
                    <div
                      className={`flex items-center justify-between gap-1 text-[10px] font-black rounded px-1.5 py-0.5 ${
                        boqVar.status === 'overrun'
                          ? 'bg-[#BA1A24] text-white'
                          : 'bg-[#1e4e8c] text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        {boqVar.status === 'overrun'
                          ? isAr
                            ? `تنبيه تجاوز الفارق +${boqVar.variancePct}% (>${varianceThreshold}%)`
                            : `Alert: +${boqVar.variancePct}% overrun (>${varianceThreshold}%)`
                          : isAr
                            ? `وفر عن السوق ${boqVar.variancePct}% (>${varianceThreshold}%)`
                            : `Saving: ${boqVar.variancePct}% (>${varianceThreshold}%)`}
                      </span>
                      <span className="tabular-nums">{formatEGP(boqVar.totalDiff, lang)}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = Math.max(0, Number(editPrice) || 0);
                      onUpdateItem(it.id, {
                        price: val,
                        updatedAt: getEgyptDateISO(),
                        priceSource: isAr ? 'تعديل يدوي' : 'Manual Update',
                      });
                      setEditingId(null);
                      onToast(isAr ? 'تم تحديث السعر.' : 'Price updated.', 'success');
                    }}
                    className="flex items-center gap-1.5 flex-1"
                  >
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input py-1 px-2 text-xs tabular-nums w-28"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="submit"
                      aria-label={isAr ? 'حفظ السعر' : 'Save price'}
                      className="rounded-lg bg-emerald-600 text-white p-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label={isAr ? 'إلغاء' : 'Cancel'}
                      className="rounded-lg bg-slate-200 text-slate-700 p-1.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="text-sm font-black text-emerald-700 tabular-nums">
                      {formatEGP(it.price, lang)}{' '}
                      <span className="text-[11px] font-bold text-slate-500">/ {it.unit}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddToInvoice(isAr ? it.nameAr : it.nameEn, it.unit, 1, it.price)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" /> {isAr ? 'للفاتورة' : 'To Invoice'}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ==================== 2. Engineers & Contractors Directory + Automated Contract/Supply Alerts ==================== */
interface ContractorsViewProps {
  state: AppState;
  onAddContractor: (contractor: Contractor) => void;
  onUpdateContractor: (id: string, patch: Partial<Contractor>) => void;
  onDeleteContractor: (id: string) => void;
  onUpdateSettings: (patch: Partial<SystemSettings>) => void;
  onBillToInvoice: (contractor: Contractor) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

function formatWhatsAppLink(phone: string, text: string): string {
  const digits = (phone || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('0') ? `2${digits}` : digits.replace(/^\+/, '');
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export const ContractorsView: React.FC<ContractorsViewProps> = ({
  state,
  onAddContractor,
  onUpdateContractor,
  onDeleteContractor,
  onUpdateSettings,
  onBillToInvoice,
  onToast,
}) => {
  const { contractors, settings } = state;
  const isAr = settings.lang === 'ar';
  const todayIso = getEgyptDateISO();
  const alertsEnabled = settings.contractAlertsEnabled !== false;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'urgent' | 'expired' | 'upcoming' | 'active'>('all');
  const [showAddForm, setShowAddForm] = useState(contractors.length === 0);

  // Add Contact + Contract/Supply Tracking Form State
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [agreementType, setAgreementType] = useState<ContractAgreementType>('both');
  const [contractRef, setContractRef] = useState('');
  const [contractEndDate, setContractEndDate] = useState('');
  const [supplyEndDate, setSupplyEndDate] = useState('');
  const [alertDaysBefore, setAlertDaysBefore] = useState<number>(14);
  const [contractNotes, setContractNotes] = useState('');

  // Inline Contract Dates Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContractRef, setEditContractRef] = useState('');
  const [editAgreementType, setEditAgreementType] = useState<ContractAgreementType>('both');
  const [editContractEnd, setEditContractEnd] = useState('');
  const [editSupplyEnd, setEditSupplyEnd] = useState('');
  const [editAlertDays, setEditAlertDays] = useState<number>(14);

  const alertSummary = useMemo(
    () => evaluateContractorAlerts(contractors, todayIso),
    [contractors, todayIso]
  );

  const urgentAlerts = useMemo(
    () => alertSummary.alerts.filter((a) => a.severity !== 'active'),
    [alertSummary.alerts]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddContractor({
      id: uid('c'),
      name: name.trim(),
      role: role.trim() || (isAr ? 'مقاول / مورد معتمد' : 'Partner Contractor / Supplier'),
      specialty: specialty.trim(),
      phone: phone.trim(),
      email: email.trim(),
      agreementType,
      contractRef: contractRef.trim() || undefined,
      contractEndDate: contractEndDate || undefined,
      supplyEndDate: supplyEndDate || undefined,
      alertDaysBefore: Math.max(1, Number(alertDaysBefore) || 14),
      contractNotes: contractNotes.trim() || undefined,
    });
    setName('');
    setRole('');
    setSpecialty('');
    setPhone('');
    setEmail('');
    setContractRef('');
    setContractEndDate('');
    setSupplyEndDate('');
    setContractNotes('');
    setShowAddForm(false);
  };

  const handleQuickRenew = (contractorId: string, kind: 'contract' | 'supply', currentEnd: string, addDays: number) => {
    const base = currentEnd && currentEnd >= todayIso ? currentEnd : todayIso;
    const nextDate = addDaysISO(base, addDays);
    onUpdateContractor(
      contractorId,
      kind === 'contract' ? { contractEndDate: nextDate } : { supplyEndDate: nextDate }
    );
    onToast(
      isAr
        ? `تم تجديد ${kind === 'contract' ? 'العقد' : 'موعد التوريد'} بنجاح حتى ${nextDate} لضمان استمرارية العمل.`
        : `Renewed ${kind} deadline through ${nextDate} for uninterrupted operations.`,
      'success'
    );
  };

  const handleStartEdit = (c: Contractor) => {
    setEditingId(c.id);
    setEditContractRef(c.contractRef || '');
    setEditAgreementType(c.agreementType || 'both');
    setEditContractEnd(c.contractEndDate || '');
    setEditSupplyEnd(c.supplyEndDate || '');
    setEditAlertDays(c.alertDaysBefore || 14);
  };

  const handleSaveEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    onUpdateContractor(id, {
      contractRef: editContractRef.trim() || undefined,
      agreementType: editAgreementType,
      contractEndDate: editContractEnd || undefined,
      supplyEndDate: editSupplyEnd || undefined,
      alertDaysBefore: Math.max(1, Number(editAlertDays) || 14),
    });
    setEditingId(null);
    onToast(isAr ? 'تم تحديث بيانات وتواريخ العقد والتوريد.' : 'Contract & supply dates updated.', 'success');
  };

  const handleRunAutoScan = () => {
    if (settings.reminderSound && urgentAlerts.length > 0) {
      playReminderChime();
    }
    if (urgentAlerts.length === 0) {
      onToast(
        isAr
          ? 'فحص العقود والتوريدات مكتمل — لا توجد عقود منتهية أو قريبة الانتهاء حالياً.'
          : 'Contract & supply scan complete — no expiring deadlines detected.',
        'success'
      );
      return;
    }
    if (
      settings.reminderBrowserNotif &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification('Precise Engineering Co. — تنبيه العقود والتوريدات', {
          body: isAr
            ? `يوجد ${urgentAlerts.length} عقد/توريد يحتاج للمراجعة والتجديد (${alertSummary.expiredCount} منتهي، ${alertSummary.criticalCount} حرج).`
            : `${urgentAlerts.length} contract/supply deadline(s) require attention (${alertSummary.expiredCount} expired, ${alertSummary.criticalCount} critical).`,
          icon: '/pwa-192x192.png',
        });
      } catch {
        // Ignore browser notification failure
      }
    }
    onToast(
      isAr
        ? `تنبيه تلقائي: ${urgentAlerts.length} عقد/توريد يحتاج متابعة (${alertSummary.expiredCount} منتهي • ${alertSummary.criticalCount} حرج خلال 7 أيام).`
        : `Alert scan: ${urgentAlerts.length} contract/supply item(s) need action (${alertSummary.expiredCount} expired, ${alertSummary.criticalCount} critical).`,
      'info'
    );
  };

  const formatRemainingLabel = (days: number) => {
    if (days < 0) {
      const abs = Math.abs(days);
      return isAr ? `منتهي منذ ${abs} يوم` : `Expired ${abs}d ago`;
    }
    if (days === 0) return isAr ? 'ينتهي اليوم' : 'Expires Today';
    if (days === 1) return isAr ? 'متبقي يوم واحد' : '1 day left';
    return isAr ? `متبقي ${days} يوم` : `${days} days left`;
  };

  const severityTextClass = (sev: ContractAlertSeverity) => {
    if (sev === 'expired') return 'text-rose-700';
    if (sev === 'critical') return 'text-amber-700';
    if (sev === 'upcoming') return 'text-[#1e4e8c]';
    return 'text-emerald-700';
  };

  const filtered = contractors.filter((c) => {
    const worst = alertSummary.worstSeverityByContractor[c.id];
    if (statusFilter === 'urgent' && (!worst || worst === 'active')) return false;
    if (statusFilter === 'expired' && worst !== 'expired') return false;
    if (statusFilter === 'upcoming' && worst !== 'critical' && worst !== 'upcoming') return false;
    if (statusFilter === 'active' && worst !== 'active') return false;

    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.role.toLowerCase().includes(q) ||
      c.specialty.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.contractRef || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Automated Contract & Supply Expiration Alerts Control Center */}
      <section
        data-testid="contractor-alerts-panel"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-black text-[#0b2242] flex items-center gap-2">
              <BellRing className={`w-5 h-5 ${urgentAlerts.length > 0 ? 'text-rose-600' : 'text-[#1e4e8c]'}`} />
              <span>
                {isAr
                  ? 'نظام التنبيهات التلقائي لانتهاء العقود والتوريدات'
                  : 'Automated Contract & Supply Expiration Alerts'}
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span className={alertSummary.expiredCount > 0 ? 'font-black text-rose-700' : 'font-semibold'}>
                {isAr ? `منتهية: ${alertSummary.expiredCount}` : `Expired: ${alertSummary.expiredCount}`}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={alertSummary.criticalCount > 0 ? 'font-black text-amber-700' : 'font-semibold'}>
                {isAr ? `حرجة (≤7 أيام): ${alertSummary.criticalCount}` : `Critical (≤7d): ${alertSummary.criticalCount}`}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={alertSummary.upcomingCount > 0 ? 'font-black text-[#1e4e8c]' : 'font-semibold'}>
                {isAr ? `قريبة الانتهاء: ${alertSummary.upcomingCount}` : `Upcoming: ${alertSummary.upcomingCount}`}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-semibold text-emerald-700">
                {isAr ? `سارية: ${alertSummary.activeCount}` : `Active: ${alertSummary.activeCount}`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ contractAlertsEnabled: !alertsEnabled })}
              data-testid="toggle-contract-alerts-btn"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold cursor-pointer min-h-[40px] ${
                alertsEnabled
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {alertsEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              <span>
                {alertsEnabled
                  ? isAr
                    ? 'المراقبة التلقائية: مفعّلة'
                    : 'Auto-Monitor: On'
                  : isAr
                    ? 'المراقبة التلقائية: متوقفة'
                    : 'Auto-Monitor: Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleRunAutoScan}
              data-testid="check-contract-alerts-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer min-h-[40px]"
            >
              <CalendarClock className="w-3.5 h-3.5 text-amber-300" />
              <span>{isAr ? 'فحص التنبيهات الآن' : 'Scan Deadlines Now'}</span>
            </button>
          </div>
        </div>

        {/* Live Actionable Alert Queue */}
        {alertsEnabled && urgentAlerts.length > 0 ? (
          <div data-testid="urgent-contract-alerts-list" className="divide-y divide-slate-100">
            {urgentAlerts.map((alert) => {
              const waMsg = isAr
                ? `السلام عليكم ${alert.contractorName}، نود التنسيق معكم بخصوص تجديد ${
                    alert.kind === 'contract' ? 'العقد' : 'اتفاقية التوريد'
                  }${alert.contractRef ? ` (${alert.contractRef})` : ''} المنتهي بتاريخ ${alert.endDate} — Precise Engineering Co.`
                : `Hello ${alert.contractorName}, reaching out regarding renewing our ${alert.kind}${
                    alert.contractRef ? ` (${alert.contractRef})` : ''
                  } ending on ${alert.endDate} — Precise Engineering Co.`;
              const waHref = formatWhatsAppLink(alert.contractorPhone, waMsg);

              return (
                <div
                  key={alert.id}
                  data-testid={`contract-alert-row-${alert.contractorId}-${alert.kind}`}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className={`inline-flex items-center gap-1 text-xs font-black ${severityTextClass(alert.severity)}`}>
                        {alert.severity === 'expired' ? (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{formatRemainingLabel(alert.daysRemaining)}</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-sm font-black text-[#0b2242] truncate">{alert.contractorName}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-xs font-bold text-slate-600">
                        {alert.kind === 'contract'
                          ? isAr
                            ? 'انتهاء عقد مقاولات'
                            : 'Contract Expiry'
                          : isAr
                            ? 'انتهاء موعد توريد'
                            : 'Supply Expiry'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 tabular-nums">
                      <span>
                        {isAr ? 'تاريخ الانتهاء:' : 'Ends:'}{' '}
                        <strong className="text-slate-700">{alert.endDate}</strong>
                      </span>
                      {alert.contractRef && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {isAr ? 'المرجع:' : 'Ref:'} {alert.contractRef}
                          </span>
                        </>
                      )}
                      {alert.contractorRole && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{alert.contractorRole}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`renew-alert-30-${alert.contractorId}-${alert.kind}`}
                      onClick={() => handleQuickRenew(alert.contractorId, alert.kind, alert.endDate, 30)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span>{isAr ? 'تجديد +30 يوم' : 'Renew +30d'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`renew-alert-90-${alert.contractorId}-${alert.kind}`}
                      onClick={() => handleQuickRenew(alert.contractorId, alert.kind, alert.endDate, 90)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0b2242] px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      <span>{isAr ? '+90 يوم' : '+90d'}</span>
                    </button>
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-bold text-[#0b2242]">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              {contractors.length === 0
                ? isAr
                  ? 'أضف المقاولين والموردين مع تحديد تاريخ انتهاء العقد أو التوريد لتفعيل التنبيهات التلقائية.'
                  : 'Add contractors or suppliers with contract/supply end dates to activate automated expiry alerts.'
                : !alertsEnabled
                  ? isAr
                    ? 'تم إيقاف تنبيهات العقود مؤقتاً — اضغط «المراقبة التلقائية» لإعادة التفعيل.'
                    : 'Automated contract monitoring is paused — toggle Auto-Monitor to resume.'
                  : isAr
                    ? 'جميع العقود والتوريدات المسجلة سارية حالياً ولا توجد مواعيد قريبة الانتهاء.'
                    : 'All tracked contracts and supplies are currently active with no imminent deadlines.'}
            </span>
            {contractors.length === 0 && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة أول مقاول / مورد' : 'Add First Contractor'}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Directory Search, Filter Tabs & Add Contact Form */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#0b2242] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#1e4e8c]" />
              <span>
                {isAr
                  ? `جهات الاتصال والمقاولون والموردون (${contractors.length})`
                  : `Contacts, Contractors & Suppliers (${contractors.length})`}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? 'إدارة بيانات التواصل وتواريخ العقود والتوريدات مع إمكانية الترحيل المباشر للفاتورة'
                : 'Manage contact details, contract/supply expiry tracking & one-click Bill To Invoice'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              className="form-input w-full sm:w-56"
              placeholder={isAr ? 'بحث بالاسم، التخصص، أو رقم العقد...' : 'Search name, trade, or ref...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              data-testid="toggle-add-contractor-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer min-h-[40px] whitespace-nowrap"
            >
              {showAddForm ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              <span>{isAr ? 'إضافة مقاول / مورد' : 'Add Contractor / Supplier'}</span>
            </button>
          </div>
        </div>

        {/* Status Filter Segmented Bar */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
          {[
            { id: 'all', ar: `الكل (${contractors.length})`, en: `All (${contractors.length})` },
            { id: 'urgent', ar: `تحتاج متابعة (${alertSummary.urgentCount})`, en: `Needs Action (${alertSummary.urgentCount})` },
            { id: 'expired', ar: `منتهية (${alertSummary.expiredCount})`, en: `Expired (${alertSummary.expiredCount})` },
            {
              id: 'upcoming',
              ar: `قريبة (${alertSummary.criticalCount + alertSummary.upcomingCount})`,
              en: `Expiring Soon (${alertSummary.criticalCount + alertSummary.upcomingCount})`,
            },
            { id: 'active', ar: `سارية (${alertSummary.activeCount})`, en: `Active (${alertSummary.activeCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`contractor-filter-${tab.id}`}
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-[#0b2242] shadow-sm'
                  : 'text-slate-600 hover:text-[#0b2242]'
              }`}
            >
              {isAr ? tab.ar : tab.en}
            </button>
          ))}
        </div>

        {showAddForm && (
          <form
            onSubmit={handleSubmit}
            data-testid="add-contractor-form"
            className="pt-4 border-t border-slate-100 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
              <div>
                <label className="form-label" htmlFor="c-name">
                  {isAr ? 'اسم المقاول / المورد / المهندس *' : 'Contractor / Supplier Name *'}
                </label>
                <input
                  id="c-name"
                  type="text"
                  className="form-input"
                  placeholder={isAr ? 'مثال: شركة النيل للتوريدات' : 'e.g. Nile MEP Supplies'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label" htmlFor="c-role">
                  {isAr ? 'الصفة / الدور' : 'Role'}
                </label>
                <input
                  id="c-role"
                  type="text"
                  className="form-input"
                  placeholder={isAr ? 'مقاول باطن / مورد خامات' : 'Subcontractor / Supplier'}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="c-spec">
                  {isAr ? 'التخصص / نوع التوريد' : 'Trade / Supply Scope'}
                </label>
                <input
                  id="c-spec"
                  type="text"
                  className="form-input"
                  placeholder={isAr ? 'حديد، خرسانة، كهرباء...' : 'Steel, Concrete, MEP...'}
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="c-phone">
                  {isAr ? 'الهاتف / واتساب' : 'Phone / WhatsApp'}
                </label>
                <input
                  id="c-phone"
                  type="tel"
                  className="form-input tabular-nums"
                  placeholder="010xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="c-email">
                  {isAr ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <input
                  id="c-email"
                  type="email"
                  className="form-input"
                  placeholder="ops@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            {/* Contract & Supply Expiry Tracking Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
              <div>
                <label className="form-label" htmlFor="c-agreement-type">
                  {isAr ? 'نوع الاتفاقية' : 'Agreement Type'}
                </label>
                <select
                  id="c-agreement-type"
                  className="form-input"
                  value={agreementType}
                  onChange={(e) => setAgreementType(e.target.value as ContractAgreementType)}
                >
                  <option value="both">{isAr ? 'عقد مقاولات + توريد' : 'Contract + Supply'}</option>
                  <option value="contract">{isAr ? 'عقد مقاولات / مصنعية' : 'Contracting Agreement'}</option>
                  <option value="supply">{isAr ? 'اتفاقية توريد خامات' : 'Material Supply Agreement'}</option>
                </select>
              </div>
              <div>
                <label className="form-label" htmlFor="c-ref">
                  {isAr ? 'رقم العقد / أمر التوريد' : 'Contract / PO Ref'}
                </label>
                <input
                  id="c-ref"
                  type="text"
                  className="form-input"
                  placeholder="CNT-2026-01"
                  value={contractRef}
                  onChange={(e) => setContractRef(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="c-end-date">
                  {isAr ? 'تاريخ انتهاء العقد' : 'Contract End Date'}
                </label>
                <input
                  id="c-end-date"
                  type="date"
                  className="form-input tabular-nums"
                  value={contractEndDate}
                  onChange={(e) => setContractEndDate(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="c-supply-end">
                  {isAr ? 'تاريخ انتهاء التوريد' : 'Supply End Date'}
                </label>
                <input
                  id="c-supply-end"
                  type="date"
                  className="form-input tabular-nums"
                  value={supplyEndDate}
                  onChange={(e) => setSupplyEndDate(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="c-alert-days">
                  {isAr ? 'التنبيه قبل الانتهاء بـ' : 'Alert Window'}
                </label>
                <select
                  id="c-alert-days"
                  className="form-input"
                  value={alertDaysBefore}
                  onChange={(e) => setAlertDaysBefore(Number(e.target.value) || 14)}
                >
                  <option value={7}>{isAr ? '7 أيام' : '7 Days'}</option>
                  <option value={14}>{isAr ? '14 يوماً (موصى به)' : '14 Days (Recommended)'}</option>
                  <option value={30}>{isAr ? '30 يوماً' : '30 Days'}</option>
                  <option value={60}>{isAr ? '60 يوماً' : '60 Days'}</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
              <input
                type="text"
                className="form-input flex-1 text-xs"
                placeholder={isAr ? 'ملاحظات إضافية حول شروط التجديد أو التوريد...' : 'Optional notes on renewal terms or delivery schedule...'}
                value={contractNotes}
                onChange={(e) => setContractNotes(e.target.value)}
              />
              <button
                type="submit"
                data-testid="submit-contractor-btn"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-5 py-2.5 text-xs font-extrabold cursor-pointer shrink-0 min-h-[40px]"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isAr ? 'حفظ جهة الاتصال والتنبيه' : 'Save Contact & Alert'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Contacts & Contractors Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-10 text-center space-y-2.5">
          <Users className="w-9 h-9 text-slate-300 mx-auto" />
          <div className="text-sm font-black text-[#0b2242]">
            {contractors.length === 0
              ? isAr
                ? 'لا توجد جهات اتصال أو مقاولون مسجلون بعد'
                : 'No contacts or contractors recorded yet'
              : isAr
                ? 'لا توجد نتائج مطابقة للبحث أو الفلتر المحدد'
                : 'No contacts match the active search or filter'}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isAr
              ? 'أضف مقاولي الباطن وموردي الخامات مع تواريخ انتهاء عقودهم وتوريداتهم ليتولى النظام تنبيهك قبل انتهائها تلقائياً.'
              : 'Add subcontractors and suppliers with contract and supply end dates to receive automatic renewal alerts.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const cAlerts = alertSummary.alerts.filter((a) => a.contractorId === c.id);
            const worst = alertSummary.worstSeverityByContractor[c.id];
            const isEditing = editingId === c.id;

            return (
              <article
                key={c.id}
                data-testid={`contractor-card-${c.id}`}
                className={`rounded-2xl border p-4 shadow-sm flex flex-col justify-between gap-3 ${
                  c.featured
                    ? 'blueprint-bg text-white border-amber-400/50'
                    : worst === 'expired'
                      ? 'bg-white text-slate-800 border-rose-300'
                      : worst === 'critical'
                        ? 'bg-white text-slate-800 border-amber-300'
                        : 'bg-white text-slate-800 border-slate-200'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {c.featured && (
                        <div className="inline-flex items-center gap-1 text-[11px] font-black text-amber-300 mb-0.5">
                          <Star className="w-3 h-3 fill-current" /> {isAr ? 'الإدارة التنفيذية' : 'Executive Lead'}
                        </div>
                      )}
                      <h3 className={`text-base font-black truncate ${c.featured ? 'text-white' : 'text-[#0b2242]'}`}>
                        {c.name}
                      </h3>
                      <p className={`text-xs font-semibold mt-0.5 ${c.featured ? 'text-sky-200' : 'text-[#1e4e8c]'}`}>
                        {c.role}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingId(null) : handleStartEdit(c))}
                        title={isAr ? 'تعديل تواريخ العقد والتوريد' : 'Edit contract/supply dates'}
                        aria-label={`Edit contract dates for ${c.name}`}
                        className={`rounded-lg p-1.5 cursor-pointer ${
                          c.featured
                            ? 'text-sky-200 hover:bg-white/10'
                            : 'text-slate-500 hover:bg-slate-100 hover:text-[#0b2242]'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {!c.featured && (
                        <button
                          type="button"
                          onClick={() => onDeleteContractor(c.id)}
                          aria-label={`Delete ${c.name}`}
                          className="text-rose-500 hover:bg-rose-50 rounded-lg p-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {c.specialty && (
                    <p className={`text-xs ${c.featured ? 'text-[#c4cdd5]' : 'text-slate-600'}`}>{c.specialty}</p>
                  )}

                  <div className={`space-y-1 text-xs tabular-nums ${c.featured ? 'text-slate-200' : 'text-slate-600'}`}>
                    {c.phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-sky-500" />
                        <span dir="ltr">{c.phone}</span>
                      </div>
                    )}
                    {c.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-sky-500" />
                        <span dir="ltr" className="truncate">{c.email}</span>
                      </div>
                    )}
                    {c.instagram && <div className="text-sky-300 font-bold">IG: {c.instagram}</div>}
                  </div>

                  {/* Contract & Supply Expiry Status Block */}
                  {!isEditing && cAlerts.length > 0 && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-2">
                      {cAlerts.map((al) => (
                        <div key={al.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                              {al.kind === 'contract' ? (
                                <CalendarClock className="w-3.5 h-3.5 text-[#1e4e8c]" />
                              ) : (
                                <PackageCheck className="w-3.5 h-3.5 text-[#1e4e8c]" />
                              )}
                              <span>
                                {al.kind === 'contract'
                                  ? isAr
                                    ? 'نهاية العقد'
                                    : 'Contract End'
                                  : isAr
                                    ? 'نهاية التوريد'
                                    : 'Supply End'}
                              </span>
                            </span>
                            <span className={`font-black tabular-nums ${severityTextClass(al.severity)}`}>
                              {formatRemainingLabel(al.daysRemaining)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                            <span>
                              {al.endDate}
                              {c.contractRef ? ` · ${c.contractRef}` : ''}
                            </span>
                            {al.severity !== 'active' && (
                              <button
                                type="button"
                                onClick={() => handleQuickRenew(c.id, al.kind, al.endDate, 30)}
                                className="font-extrabold text-emerald-700 hover:underline cursor-pointer"
                              >
                                {isAr ? 'تجديد +30 يوم' : 'Renew +30d'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Inline Edit Contract/Supply Dates Form */}
                  {isEditing && (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, c.id)}
                      className="pt-2.5 border-t border-slate-200 space-y-2 text-xs"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="form-label text-[11px]">
                            {isAr ? 'رقم العقد / الأمر' : 'Contract Ref'}
                          </label>
                          <input
                            type="text"
                            className="form-input py-1.5 text-xs"
                            value={editContractRef}
                            onChange={(e) => setEditContractRef(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="form-label text-[11px]">
                            {isAr ? 'التنبيه قبل (أيام)' : 'Alert Days'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={180}
                            className="form-input py-1.5 text-xs tabular-nums"
                            value={editAlertDays}
                            onChange={(e) => setEditAlertDays(Number(e.target.value) || 14)}
                          />
                        </div>
                        <div>
                          <label className="form-label text-[11px]">
                            {isAr ? 'انتهاء العقد' : 'Contract End'}
                          </label>
                          <input
                            type="date"
                            className="form-input py-1.5 text-xs tabular-nums"
                            value={editContractEnd}
                            onChange={(e) => setEditContractEnd(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="form-label text-[11px]">
                            {isAr ? 'انتهاء التوريد' : 'Supply End'}
                          </label>
                          <input
                            type="date"
                            className="form-input py-1.5 text-xs tabular-nums"
                            value={editSupplyEnd}
                            onChange={(e) => setEditSupplyEnd(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-600 cursor-pointer"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="submit"
                          className="rounded-lg bg-[#0b2242] text-white px-3 py-1 text-[11px] font-extrabold cursor-pointer"
                        >
                          {isAr ? 'حفظ التواريخ' : 'Save Dates'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onBillToInvoice(c)}
                    className={`flex-1 rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                      c.featured
                        ? 'bg-white text-[#0b2242] hover:bg-slate-100'
                        : 'bg-[#0b2242] text-white hover:bg-[#1e4e8c]'
                    }`}
                  >
                    {isAr ? 'استخدام في الفاتورة' : 'Bill To Invoice'}
                  </button>
                  {c.phone && (
                    <a
                      href={formatWhatsAppLink(
                        c.phone,
                        isAr
                          ? `مرحباً ${c.name} — تواصل من شركة Precise Engineering Co.`
                          : `Hello ${c.name} — Precise Engineering Co.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp ${c.name}`}
                      className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-2 text-xs font-extrabold"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ==================== 3. Live Market, Company & Factory Price Search ==================== */
interface MarketSearchViewProps {
  lang: 'ar' | 'en';
  onImportToInvoice: (desc: string, unit: string, qty: number, price: number) => void;
  onImportToDb: (item: ConstructionItem) => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const MarketSearchView: React.FC<MarketSearchViewProps> = ({
  lang,
  onImportToInvoice,
  onImportToDb,
  onToast,
}) => {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    text: string;
    quickImport: { name: string; unit: string; price: number; brand?: string } | null;
    sources: Array<{ title: string; uri: string }>;
  } | null>(null);
  const [error, setError] = useState('');

  const quickQueries = isAr
    ? [
        'سعر طن حديد عز وأسمنت السويدي أرض المصنع اليوم',
        'سعر علبة مسامير صلب وخوابير فيشر وسلك رباط اليوم',
        'سعر متر الخرسانة الجاهزة C30 بالمضخة اليوم',
        'سعر لفة سلك السويدي 3 مم ودهانات جوتن اليوم',
      ]
    : [
        'Ezz rebar steel & OPC cement factory price today in EGP',
        'Steel nails, wall plugs & binding wire market price today',
        'Ready mix concrete C30 with pump price today EGP',
        'El-Sewedy 3mm copper cable & Jotun paint price today',
      ];

  const runSearch = async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/market-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean, lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Search failed');
      }
      setResult(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Search error';
      setError(msg);
      onToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#1e4e8c]" />
            <span>
              {isAr
                ? 'البحث المباشر عن أسعار السوق والشركات والمصانع'
                : 'Live Market, Company & Factory Price Search'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? 'استعلام لحظي عن أسعار المصانع والتوكيلات وتجار مواد البناء من أصغر صنف حتى التشطيبات مع الاستيراد المباشر'
              : 'Live Google-grounded factory, distributor & market price query with one-click import to Invoice or BOQ DB'}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            className="form-input flex-1"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'مثال: سعر مسمار صلب 5 سم أو طن حديد عز وأسمنت السويدي اليوم...'
                : 'e.g. hardened steel nails price or Ezz rebar & cement factory price today...'
            }
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] disabled:opacity-60 text-white px-5 py-2.5 text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>{isAr ? 'بحث مباشر' : 'Search Live'}</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {quickQueries.map((qq) => (
            <button
              key={qq}
              type="button"
              onClick={() => runSearch(qq)}
              className="rounded-lg bg-slate-100 hover:bg-sky-50 hover:text-[#1e4e8c] border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {qq}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            data-testid="market-search-error"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="font-bold leading-relaxed flex-1 min-w-[200px]">{error}</div>
            {query.trim() && (
              <button
                type="button"
                disabled={loading}
                onClick={() => runSearch(query)}
                className="rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-3 py-1.5 text-[11px] font-extrabold shrink-0 cursor-pointer"
              >
                {isAr ? 'إعادة المحاولة' : 'Retry'}
              </button>
            )}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
            <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{result.text}</div>

            {result.quickImport && (
              <div className="rounded-xl bg-white border border-emerald-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold text-emerald-700">
                    {isAr ? 'بند جاهز للاستيراد السريع' : 'Ready for Quick Import'}
                    {result.quickImport.brand ? ` • ${result.quickImport.brand}` : ''}
                  </div>
                  <div className="text-sm font-black text-[#0b2242]">
                    {result.quickImport.name} — {formatEGP(result.quickImport.price, lang)} / {result.quickImport.unit}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onImportToInvoice(
                        result.quickImport!.name,
                        result.quickImport!.unit,
                        1,
                        result.quickImport!.price
                      )
                    }
                    className="rounded-lg bg-[#0b2242] text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                  >
                    {isAr ? 'إضافة للفاتورة' : 'Add to Invoice'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onImportToDb({
                        id: uid('it'),
                        category: isAr ? 'أسعار السوق والمصانع' : 'Live Market',
                        nameAr: result.quickImport!.name,
                        nameEn: result.quickImport!.name,
                        unit: result.quickImport!.unit,
                        price: result.quickImport!.price,
                        brand: result.quickImport!.brand,
                        updatedAt: getEgyptDateISO(),
                        priceSource: isAr ? 'بحث السوق المباشر' : 'Live Market Search',
                      })
                    }
                    className="rounded-lg border border-[#1e4e8c] text-[#1e4e8c] px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                  >
                    {isAr ? 'حفظ بقاعدة البنود' : 'Save to BOQ DB'}
                  </button>
                </div>
              </div>
            )}

            {result.sources.length > 0 && (
              <div className="pt-2 border-t border-slate-200">
                <div className="text-[11px] font-extrabold text-slate-500 mb-1.5">
                  {isAr ? 'المصادر الموثقة:' : 'Grounded Sources:'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#1e4e8c] hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span className="max-w-[220px] truncate">{src.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
