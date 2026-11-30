import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  CloudRain,
  Compass,
  Copy,
  Droplets,
  ExternalLink,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Thermometer,
  Trash2,
  Wind,
} from 'lucide-react';
import { GEOLOGY_ZONES } from '../data/defaults';
import type { AppState, AssistantChatMessage, ClimateTelemetry } from '../types';
import { evaluateConcreteClimateRisk, formatEGP } from '../utils/calculations';
import { uid } from '../utils/fileHelpers';

interface GeologyClimateAiViewProps {
  state: AppState;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onBack?: () => void;
}

export const GeologyClimateAiView: React.FC<GeologyClimateAiViewProps> = ({ state, onToast, onBack }) => {
  const { settings, projects, items } = state;
  const lang = settings.lang;
  const isAr = lang === 'ar';

  const [selectedZoneId, setSelectedZoneId] = useState<string>(GEOLOGY_ZONES[0].id);
  const [customLat, setCustomLat] = useState<string>(String(GEOLOGY_ZONES[0].lat));
  const [customLon, setCustomLon] = useState<string>(String(GEOLOGY_ZONES[0].lon));
  const [climate, setClimate] = useState<ClimateTelemetry | null>(null);
  const [climateLoading, setClimateLoading] = useState<boolean>(false);
  const [climateError, setClimateError] = useState<string>('');

  // AI Assistant state
  const [messages, setMessages] = useState<AssistantChatMessage[]>(() => [
    {
      id: 'ai_welcome',
      role: 'model',
      text: isAr
        ? 'مرحباً م. لؤي — أنا المساعد الهندسي الآلي لشركة Precise Engineering Co. أستطيع تحليل حالة الطقس والتربة الحالية لقرارات صب الخرسانة والأساسات، تقدير كميات وتكاليف البنود، وصياغة تقارير الموقع WIR/RFI.'
        : 'Welcome Arch. Loai — I am your AI Engineering Assistant for Precise Engineering Co. I analyze live climate & soil telemetry for concreting & foundations, estimate BOQ costs, and draft site WIR/RFI reports.',
      createdAt: Date.now(),
    },
  ]);
  const [promptInput, setPromptInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [includeSiteContext, setIncludeSiteContext] = useState(true);
  const [useSearchGrounding, setUseSearchGrounding] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lastPromptRef = useRef<string>('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const selectedZone = useMemo(
    () => GEOLOGY_ZONES.find((z) => z.id === selectedZoneId) || GEOLOGY_ZONES[0],
    [selectedZoneId]
  );

  const fetchClimate = useCallback(
    async (latNum: number, lonNum: number, locName: string) => {
      setClimateLoading(true);
      setClimateError('');
      try {
        const params = new URLSearchParams({
          lat: String(latNum),
          lon: String(lonNum),
          locationName: locName,
        });
        const res = await fetch(`/api/climate?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load live climate telemetry.');
        }
        setClimate(data as ClimateTelemetry);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Climate telemetry fetch failed.';
        setClimateError(msg);
      } finally {
        setClimateLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    setCustomLat(String(selectedZone.lat));
    setCustomLon(String(selectedZone.lon));
    fetchClimate(
      selectedZone.lat,
      selectedZone.lon,
      isAr ? selectedZone.nameAr : selectedZone.nameEn
    );
  }, [selectedZone, isAr, fetchClimate]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, aiLoading]);

  const risk = useMemo(() => {
    if (!climate) return null;
    return evaluateConcreteClimateRisk({
      tempC: climate.current.temperatureC,
      humidityPct: climate.current.humidityPct,
      windKmh: climate.current.windKmh,
      rainMm: climate.current.precipitationMm,
    });
  }, [climate]);

  const buildContextSummary = (): string => {
    const activeProjText = projects
      .slice(0, 5)
      .map((p) => `${p.name} (${p.location}, Budget: ${formatEGP(p.budget, 'en')}, Progress: ${p.progress}%)`)
      .join(' | ');

    const zoneText = `Zone: ${selectedZone.nameEn} | Soil: ${selectedZone.soilTypeEn} | Bearing: ${selectedZone.bearingCapacityKpa} | Groundwater: ${selectedZone.groundwaterDepthEn} | Sulfate: ${selectedZone.sulfateClass} | Foundation: ${selectedZone.foundationSystemEn}`;

    const weatherText = climate
      ? `Live Weather (${climate.fetchedAt}): Temp ${climate.current.temperatureC}°C, Humidity ${climate.current.humidityPct}%, Wind ${climate.current.windKmh} km/h, Rain ${climate.current.precipitationMm} mm, Soil Temp 0cm ${climate.current.soilTemp0cm ?? 'N/A'}°C, Soil Moisture ${climate.current.soilMoisture0to1 ?? 'N/A'} m³/m³. Concrete Evap Rate: ${risk?.evaporationRateKgM2Hr} kg/m²/hr (${risk?.level}).`
      : 'Weather telemetry unavailable.';

    const keyItemsSample = items
      .slice(0, 18)
      .map((it) => `${it.nameAr}: ${it.price} EGP/${it.unit}`)
      .join('; ');

    return `${zoneText}\n${weatherText}\nActive Projects: ${activeProjText || 'None'}\nSample BOQ Prices: ${keyItemsSample}`;
  };

  const sendAssistantMessage = async (textOverride?: string) => {
    const clean = (textOverride ?? promptInput).trim();
    if (!clean || aiLoading) return;

    lastPromptRef.current = clean;
    const userMsg: AssistantChatMessage = {
      id: uid('usr'),
      role: 'user',
      text: clean,
      createdAt: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setPromptInput('');
    setAiLoading(true);
    setAiError('');

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'ai_welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          messages: apiMessages,
          contextSummary: includeSiteContext ? buildContextSummary() : '',
          useSearch: useSearchGrounding,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant request failed');
      }

      const modelMsg: AssistantChatMessage = {
        id: uid('ai'),
        role: 'model',
        text: data.reply || (isAr ? 'لم يتم استلام نص من المساعد.' : 'No response text received.'),
        createdAt: Date.now(),
        sources: Array.isArray(data.sources) ? data.sources : [],
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Assistant connection error';
      setAiError(msg);
      onToast(msg, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const quickPrompts = isAr
    ? [
        'قيّم صلاحية صب الخرسانة والشدة والأوناش اليوم حسب مناخ وتربة هذا الموقع.',
        'ما نوع الأساسات والأسمنت والعزل الأنسب لجيولوجيا هذه المنطقة؟',
        'احسب تقدير تكلفة صافي للهيكل والمباني بمساحة 150 م2 مع المسامير والإكسسوارات.',
        'اكتب نموذج طلب استلام أعمال WIR احترافي لنجارة وحدادة الأعمدة.',
      ]
    : [
        'Evaluate concrete pouring, curing, and tower crane safety today for this site climate & soil.',
        'Recommend the best foundation system, cement type, and waterproofing for this geology zone.',
        'Estimate a net BOQ cost breakdown for 150 m2 masonry & plaster including fasteners and accessories.',
        'Draft a professional WIR inspection request for RC column formwork & reinforcement.',
      ];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onToast(isAr ? 'تعذر النسخ التلقائي.' : 'Clipboard copy unavailable.', 'info');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Zone Selector */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                data-testid="geology-back-dashboard-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0b2242] px-3 py-1.5 text-xs font-extrabold mb-2 cursor-pointer"
              >
                {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                <span>{isAr ? 'العودة إلى لوحة التحكم' : 'Back to Dashboard'}</span>
              </button>
            )}
            <h2 className="text-lg font-black text-[#0b2242] flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#1e4e8c]" />
              <span>
                {isAr
                  ? 'لوحة الجيولوجيا والمناخ الهندسي + المساعد الآلي الذكي'
                  : 'Site Geology, Live Climate Telemetry & AI Engineering Assistant'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? 'بيانات طقس وتربة حية لتأمين قرارات الصب والعزل والأساسات مع مساعد هندسي ذكي متصل ببيانات مشاريعك'
                : 'Live weather & topsoil telemetry for concreting, waterproofing & foundation decisions paired with an AI engineering assistant'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={isAr ? 'اختيار النطاق الجيولوجي' : 'Select geology zone'}
              data-testid="geology-zone-select"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-extrabold text-[#0b2242] min-h-[40px]"
              value={selectedZoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
            >
              {GEOLOGY_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {isAr ? z.nameAr : z.nameEn}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5" dir="ltr">
              <input
                type="number"
                step="0.001"
                aria-label="Latitude"
                className="form-input w-24 py-1.5 text-xs tabular-nums"
                value={customLat}
                onChange={(e) => setCustomLat(e.target.value)}
              />
              <input
                type="number"
                step="0.001"
                aria-label="Longitude"
                className="form-input w-24 py-1.5 text-xs tabular-nums"
                value={customLon}
                onChange={(e) => setCustomLon(e.target.value)}
              />
            </div>

            <button
              type="button"
              disabled={climateLoading}
              onClick={() =>
                fetchClimate(
                  Number(customLat) || selectedZone.lat,
                  Number(customLon) || selectedZone.lon,
                  isAr ? selectedZone.nameAr : selectedZone.nameEn
                )
              }
              data-testid="refresh-climate-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] disabled:opacity-60 text-white px-3.5 py-2 text-xs font-extrabold cursor-pointer min-h-[40px]"
            >
              {climateLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>{isAr ? 'تحديث المناخ الحي' : 'Refresh Live Climate'}</span>
            </button>
          </div>
        </div>

        {climateError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center justify-between gap-2"
          >
            <span className="font-bold">{climateError}</span>
            <button
              type="button"
              onClick={() =>
                fetchClimate(
                  Number(customLat) || selectedZone.lat,
                  Number(customLon) || selectedZone.lon,
                  isAr ? selectedZone.nameAr : selectedZone.nameEn
                )
              }
              className="rounded-lg bg-rose-700 text-white px-3 py-1 text-[11px] font-extrabold cursor-pointer"
            >
              {isAr ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        )}

        {/* Live Telemetry Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{isAr ? 'حرارة الهواء' : 'Air Temp'}</span>
              <Thermometer className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums mt-1" data-testid="climate-air-temp">
              {climate ? `${climate.current.temperatureC}°C` : '—'}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
              {climate ? `${isAr ? 'المحسوسة' : 'Feels'}: ${climate.current.apparentTempC}°C` : ''}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{isAr ? 'الرطوبة النسبية' : 'Humidity'}</span>
              <Droplets className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums mt-1">
              {climate ? `${climate.current.humidityPct}%` : '—'}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
              {climate ? `${isAr ? 'غيوم' : 'Clouds'}: ${climate.current.cloudCoverPct}%` : ''}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{isAr ? 'سرعة الرياح' : 'Wind Speed'}</span>
              <Wind className="w-3.5 h-3.5 text-[#1e4e8c]" />
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums mt-1" dir="ltr">
              {climate ? `${climate.current.windKmh} km/h` : '—'}
            </div>
            <div className={`text-[10px] font-bold ${risk?.craneSafe ? 'text-emerald-700' : 'text-rose-700'}`}>
              {risk ? (isAr ? risk.craneNoteAr : risk.craneNoteEn) : ''}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{isAr ? 'الأمطار والضغط' : 'Rain & Pressure'}</span>
              <CloudRain className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums mt-1" dir="ltr">
              {climate ? `${climate.current.precipitationMm} mm` : '—'}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums" dir="ltr">
              {climate ? `${Math.round(climate.current.pressureHpa)} hPa` : ''}
            </div>
          </div>

          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-amber-800">
              <span>{isAr ? 'حرارة سطح التربة' : 'Soil Temp (0cm)'}</span>
              <Layers className="w-3.5 h-3.5 text-amber-700" />
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums mt-1">
              {climate && climate.current.soilTemp0cm !== null ? `${climate.current.soilTemp0cm}°C` : '—'}
            </div>
            <div className="text-[10px] text-amber-800">
              {isAr ? 'عمق التأسيس السطحي' : 'Topsoil horizon'}
            </div>
          </div>

          <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#1e4e8c]">
              <span>{isAr ? 'رطوبة التربة' : 'Soil Moisture'}</span>
              <Droplets className="w-3.5 h-3.5 text-[#1e4e8c]" />
            </div>
            <div className="text-lg font-black text-[#0b2242] tabular-nums mt-1">
              {climate && climate.current.soilMoisture0to1 !== null
                ? `${Math.round(climate.current.soilMoisture0to1 * 1000) / 10}%`
                : '—'}
            </div>
            <div className="text-[10px] text-slate-600">
              {isAr ? 'طبقة 0–1 سم السطحية' : '0–1 cm surface layer'}
            </div>
          </div>
        </div>
      </section>

      {/* Main Split Grid: Left (Geology + Concrete Risk + Forecast) | Right (AI Engineering Assistant) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Geotechnical Profile + Concrete Safety + Forecast */}
        <div className="lg:col-span-5 space-y-4">
          {/* Concrete Pouring & Execution Risk Assessment */}
          {risk && (
            <section
              data-testid="concrete-risk-card"
              className={`rounded-2xl border p-4 shadow-sm space-y-3 ${
                risk.level === 'critical'
                  ? 'bg-rose-50 border-rose-200'
                  : risk.level === 'caution'
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {risk.level === 'safe' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  ) : risk.level === 'caution' ? (
                    <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-600">
                      {isAr ? 'مؤشر أمان صب الخرسانة والتنفيذ (ACI 305/306)' : 'Concrete Pouring & Execution Matrix (ACI 305/306)'}
                    </div>
                    <h3 className="text-sm font-black text-[#0b2242]">
                      {isAr ? risk.concreteStatusAr : risk.concreteStatusEn}
                    </h3>
                  </div>
                </div>
                <div className="rounded-lg bg-white/90 border border-slate-200 px-2.5 py-1 text-end tabular-nums">
                  <div className="text-[10px] font-bold text-slate-500">
                    {isAr ? 'معدل التبخر' : 'Evap Rate'}
                  </div>
                  <div className="text-xs font-black text-[#0b2242]" dir="ltr">
                    {risk.evaporationRateKgM2Hr} kg/m²/h
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg bg-white/80 border border-slate-200/80 px-2.5 py-2 font-bold text-slate-700">
                  {isAr ? risk.craneNoteAr : risk.craneNoteEn}
                </div>
                <div className="rounded-lg bg-white/80 border border-slate-200/80 px-2.5 py-2 font-bold text-slate-700">
                  {isAr ? risk.coatingNoteAr : risk.coatingNoteEn}
                </div>
              </div>

              <ul className="space-y-1 text-xs text-slate-700">
                {(isAr ? risk.recommendationsAr : risk.recommendationsEn).map((rec, i) => (
                  <li key={i} className="flex items-start gap-1.5 leading-relaxed font-semibold">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#0b2242] shrink-0" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Geotechnical Zone Engineering Profile */}
          <section
            data-testid="geology-profile-card"
            className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#1e4e8c]" />
                <h3 className="text-sm font-black text-[#0b2242]">
                  {isAr ? selectedZone.nameAr : selectedZone.nameEn}
                </h3>
              </div>
              <span className="text-[11px] font-extrabold text-[#1e4e8c] tabular-nums" dir="ltr">
                {selectedZone.bearingCapacityKpa}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                <div className="text-[10px] font-bold text-slate-500">{isAr ? 'التكوين الجيولوجي ونوع التربة' : 'Geological Formation'}</div>
                <div className="font-extrabold text-[#0b2242] mt-0.5">
                  {isAr ? selectedZone.soilTypeAr : selectedZone.soilTypeEn}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-bold text-slate-500">{isAr ? 'منسوب المياه الجوفية' : 'Water Table'}</div>
                  <div className="font-extrabold text-[#0b2242] mt-0.5">
                    {isAr ? selectedZone.groundwaterDepthAr : selectedZone.groundwaterDepthEn}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-bold text-slate-500">{isAr ? 'تصنيف الأملاح والكبريتات' : 'Sulfate Exposure'}</div>
                  <div className="font-extrabold text-[#0b2242] mt-0.5" dir="ltr">
                    {selectedZone.sulfateClass}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-2.5 space-y-1">
                <div className="text-[10px] font-bold text-[#1e4e8c]">
                  {isAr ? 'الأساسات والأسمنت الموصى بهما' : 'Recommended Foundation & Cement'}
                </div>
                <div className="font-bold text-[#0b2242]">
                  {isAr ? selectedZone.foundationSystemAr : selectedZone.foundationSystemEn}
                </div>
                <div className="text-[11px] text-slate-700">
                  {isAr ? selectedZone.recommendedCementAr : selectedZone.recommendedCementEn}
                </div>
              </div>

              <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-2.5 text-[11px] text-amber-900 font-semibold leading-relaxed">
                {isAr ? selectedZone.shoringNoteAr : selectedZone.shoringNoteEn}
              </div>
            </div>
          </section>

          {/* 4-Day Forecast Strip */}
          {climate && climate.daily.length > 0 && (
            <section className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-2.5">
              <h3 className="text-xs font-black text-[#0b2242]">
                {isAr ? 'توقعات المناخ الهندسية للأيام القادمة' : 'Multi-Day Site Climate Outlook'}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {climate.daily.map((day) => (
                  <div key={day.date} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 tabular-nums">
                    <div className="text-[10px] font-bold text-slate-500">{day.date}</div>
                    <div className="text-sm font-black text-[#0b2242] mt-0.5">
                      {Math.round(day.tempMax)}° / <span className="text-slate-500">{Math.round(day.tempMin)}°</span>
                    </div>
                    <div className="text-[10px] text-slate-600 mt-1">
                      {isAr ? 'رياح' : 'Wind'}: {Math.round(day.windMax)} km/h
                    </div>
                    <div className="text-[10px] text-sky-700 font-bold">
                      {isAr ? 'مطر' : 'Rain'}: {day.rainSum} mm
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: AI Engineering Assistant */}
        <section
          data-testid="ai-assistant-panel"
          className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col overflow-hidden"
        >
          {/* Assistant Header */}
          <div className="blueprint-bg text-white p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-[#0b2242] flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black">
                  {isAr ? 'المساعد الهندسي الآلي يساندك' : 'AI Engineering Co-Pilot Assistant'}
                </h3>
                <p className="text-[11px] text-sky-200">
                  {isAr
                    ? 'تحليل التربة والمناخ • تسعير البنود والمستخلصات • صياغة تقارير WIR/RFI'
                    : 'Geotechnical & Climate Advisor • BOQ Estimator • WIR/RFI Drafter'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMessages((prev) => prev.slice(0, 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'محادثة جديدة' : 'Clear Chat'}</span>
            </button>
          </div>

          {/* Context & Grounding Controls */}
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSiteContext}
                onChange={(e) => setIncludeSiteContext(e.target.checked)}
                className="w-4 h-4 accent-[#1e4e8c]"
              />
              <span>
                {isAr
                  ? 'ربط سياق المناخ والجيولوجيا وبنود الأسعار والمشاريع'
                  : 'Attach Live Climate, Geology & BOQ Context'}
              </span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={useSearchGrounding}
                onChange={(e) => setUseSearchGrounding(e.target.checked)}
                className="w-4 h-4 accent-[#1e4e8c]"
              />
              <Sparkles className="w-3.5 h-3.5 text-[#1e4e8c]" />
              <span>{isAr ? 'تفعيل بحث Google الحي' : 'Enable Google Search Grounding'}</span>
            </label>
          </div>

          {/* Chat Thread */}
          <div className="p-4 space-y-3 h-[380px] overflow-y-auto bg-slate-50/40">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-[#0b2242] text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.text}</div>

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                      {msg.sources.map((s) => (
                        <a
                          key={s.uri}
                          href={s.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-[#1e4e8c] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span className="max-w-[160px] truncate">{s.title}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  {msg.role === 'model' && (
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-[#1e4e8c] cursor-pointer"
                      >
                        {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === msg.id ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {aiLoading && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 text-xs font-bold text-[#1e4e8c] flex items-center gap-2 shadow-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isAr ? 'جاري التحليل الهندسي...' : 'Analyzing engineering data...'}</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Error Banner with Retry */}
          {aiError && (
            <div
              role="alert"
              data-testid="ai-assistant-error"
              className="mx-4 mb-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-center justify-between gap-2"
            >
              <span className="font-bold flex-1">{aiError}</span>
              {lastPromptRef.current && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => sendAssistantMessage(lastPromptRef.current)}
                  className="rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-3 py-1 text-[11px] font-extrabold shrink-0 cursor-pointer"
                >
                  {isAr ? 'إعادة المحاولة' : 'Retry'}
                </button>
              )}
            </div>
          )}

          {/* Quick Engineering Prompts */}
          <div className="px-4 py-2.5 border-t border-slate-100 bg-white flex flex-wrap gap-1.5">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={aiLoading}
                onClick={() => sendAssistantMessage(qp)}
                className="rounded-lg bg-slate-100 hover:bg-sky-50 hover:text-[#1e4e8c] border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 text-start cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendAssistantMessage();
            }}
            className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              data-testid="ai-assistant-input"
              className="form-input flex-1 bg-white"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={
                isAr
                  ? 'اسأل المساعد الهندسي عن الصب، التربة، الأسعار، الكميات، أو تقارير الموقع...'
                  : 'Ask your AI engineer about concreting, soil, market prices, BOQ, or WIR...'
              }
            />
            <button
              type="submit"
              disabled={aiLoading || !promptInput.trim()}
              data-testid="ai-assistant-send"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b2242] hover:bg-[#1e4e8c] disabled:opacity-50 text-white px-4 py-2.5 text-xs font-extrabold cursor-pointer min-h-[42px]"
            >
              <Send className="w-4 h-4" />
              <span>{isAr ? 'إرسال' : 'Send'}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
