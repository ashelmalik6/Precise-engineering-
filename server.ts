import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'precise-engineering-co' });
  });

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  function createAiClient(apiKey: string): GoogleGenAI {
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }

  function parseGeminiError(err: unknown): { code: number; status: string; message: string } {
    const rawMsg = err instanceof Error ? err.message : String(err ?? 'AI request failed');
    const numericStatus =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 500;

    try {
      const parsed = JSON.parse(rawMsg) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        return {
          code: parsed.error.code || numericStatus,
          status: parsed.error.status || 'ERROR',
          message: parsed.error.message || rawMsg,
        };
      }
    } catch {
      // Not a JSON-wrapped error string
    }

    return {
      code: numericStatus,
      status: numericStatus === 429 ? 'RESOURCE_EXHAUSTED' : numericStatus === 403 ? 'PERMISSION_DENIED' : 'ERROR',
      message: rawMsg,
    };
  }

  function formatGeminiErrorResponse(err: unknown, lang: 'ar' | 'en') {
    const parsed = parseGeminiError(err);
    const httpStatus = parsed.code >= 400 && parsed.code < 600 ? parsed.code : 500;
    let userMessage = parsed.message;

    if (parsed.code === 429 || parsed.status === 'RESOURCE_EXHAUSTED') {
      userMessage =
        lang === 'ar'
          ? 'تم استهلاك حصة Gemini API المؤقتة (429 RESOURCE_EXHAUSTED). يرجى الانتظار قليلاً والمحاولة مجدداً أو مراجعة صلاحية المفتاح.'
          : 'Gemini API quota exceeded (429 RESOURCE_EXHAUSTED). Please wait a moment and retry or verify billing on GEMINI_API_KEY.';
    } else if (parsed.code === 403 || parsed.status === 'PERMISSION_DENIED' || parsed.code === 400) {
      userMessage =
        lang === 'ar'
          ? 'مفتاح Gemini API غير صالح أو لا يملك الصلاحيات المطلوبة. يرجى مراجعة المفتاح في Settings > Secrets.'
          : 'Gemini API key is invalid or lacks permissions. Please check GEMINI_API_KEY in Settings > Secrets.';
    }

    return { httpStatus, code: parsed.status, error: userMessage };
  }

  async function generateWithFallback(
    ai: GoogleGenAI,
    buildParams: (model: string) => GenerateContentParameters
  ): Promise<GenerateContentResponse> {
    const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
    let lastError: unknown = null;

    for (const model of candidateModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await ai.models.generateContent(buildParams(model));
        } catch (err) {
          lastError = err;
          const parsed = parseGeminiError(err);
          const isTransient = parsed.code === 429 || parsed.code === 503 || parsed.code === 500;
          if (isTransient && attempt === 0) {
            await sleep(650);
            continue;
          }
          break;
        }
      }
    }
    throw lastError || new Error('Gemini request failed.');
  }

  function extractGroundingSources(response: GenerateContentResponse): Array<{ title: string; uri: string }> {
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources: Array<{ title: string; uri: string }> = [];
    const seenUris = new Set<string>();
    for (const ch of chunks) {
      const web = ch?.web;
      if (web?.uri && !seenUris.has(web.uri)) {
        seenUris.add(web.uri);
        sources.push({
          title: web.title || web.uri,
          uri: web.uri,
        });
      }
    }
    return sources;
  }

  /* ==================== 1. Live Market, Companies & Factories Search ==================== */
  app.post('/api/market-search', async (req, res) => {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';

    if (!rawQuery || rawQuery.length > 300) {
      res.status(400).json({ error: lang === 'ar' ? 'استعلام البحث غير صالح.' : 'Invalid search query.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          lang === 'ar'
            ? 'مفتاح Gemini API غير مفعّل في الخادم. يرجى إعداده في Settings > Secrets.'
            : 'GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = createAiClient(apiKey);
      const prompt =
        lang === 'ar'
          ? `ابحث عن أحدث أسعار مواد البناء والتشطيبات والخامات (من أصغر صنف مثل المسامير والخوابير حتى الحديد والأسمنت والخرسانة والتشطيبات) في السوق والشركات والمصانع اليوم بالجنيه (EGP) للاستعلام التالي: "${rawQuery}".
قدّم إجابة هندسية مختصرة ومنظمة تتضمن سعر المصنع والشركات ومتوسط السوق والوحدة المناسبة واسم الشركة/المصنع إن وُجد، وفي السطر الأخير فقط أضف سطراً بصيغة JSON صالحة للاستيراد السريع بهذا الشكل تماماً:
QUICK_IMPORT: {"name":"اسم البند","unit":"الوحدة","price":0,"brand":"الشركة أو المصنع"}`
          : `Search for the latest construction materials, factory, company, and local market prices today in EGP for: "${rawQuery}".
Provide a concise engineering summary including factory/distributor price range, company/brand, and unit. On the final line only, add valid JSON for quick import in this exact format:
QUICK_IMPORT: {"name":"Item name","unit":"Unit","price":0,"brand":"Factory or Company"}`;

      const response = await generateWithFallback(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      }));

      const fullText = response.text || '';
      let cleanText = fullText;
      let quickImport: { name: string; unit: string; price: number; brand?: string } | null = null;

      const match = fullText.match(/QUICK_IMPORT:\s*(\{[\s\S]*?\})/);
      if (match) {
        try {
          const parsed = JSON.parse(match[1]);
          if (parsed && typeof parsed.name === 'string') {
            quickImport = {
              name: parsed.name.trim(),
              unit: typeof parsed.unit === 'string' && parsed.unit.trim() ? parsed.unit.trim() : 'وحدة',
              price: Math.max(0, Number(parsed.price) || 0),
              brand: typeof parsed.brand === 'string' ? parsed.brand.trim() : undefined,
            };
          }
          cleanText = fullText.replace(match[0], '').trim();
        } catch {
          // Ignore malformed quick import line
        }
      }

      res.json({
        text: cleanText,
        quickImport,
        sources: extractGroundingSources(response),
      });
    } catch (err) {
      const formatted = formatGeminiErrorResponse(err, lang);
      res.status(formatted.httpStatus).json({ code: formatted.code, error: formatted.error });
    }
  });

  /* ==================== 2. Batch Refresh BOQ Catalog Market & Factory Prices ==================== */
  app.post('/api/market-prices-refresh', async (req, res) => {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    type RefreshItemInput = {
      id: string;
      nameAr: string;
      nameEn: string;
      unit: string;
      category: string;
      brand?: string;
    };
    const rawItems: unknown[] = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .filter(
        (it: unknown): it is RefreshItemInput =>
          Boolean(it && typeof (it as { id?: unknown }).id === 'string' && typeof (it as { nameAr?: unknown }).nameAr === 'string')
      )
      .slice(0, 20);

    if (items.length === 0) {
      res.status(400).json({ error: lang === 'ar' ? 'قائمة الأصناف المطلوب تحديثها فارغة.' : 'No items provided to refresh.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          lang === 'ar'
            ? 'مفتاح Gemini API غير مفعّل في الخادم. يرجى إعداده في Settings > Secrets.'
            : 'GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = createAiClient(apiKey);
      const compactList = items.map((it: RefreshItemInput) => ({
        id: it.id,
        name: it.nameAr,
        unit: it.unit,
        brand: it.brand || '',
      }));

      const prompt = `Search for the latest current construction & hardware market, company, and factory prices in EGP for each item below.
Return ONLY a valid JSON array wrapped after UPDATED_PRICES: with exact item ids, numeric unit price in EGP (matching the given unit), and concise priceSource (e.g. "سعر المصنع" / "توريد شركات" / "سوق التجار").
Items:
${JSON.stringify(compactList)}

Format strictly as:
UPDATED_PRICES: [{"id":"it01","price":38500,"priceSource":"سعر المصنع","brand":"حديد عز"}]`;

      const response = await generateWithFallback(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      }));

      const text = response.text || '';
      const arrMatch = text.match(/UPDATED_PRICES:\s*(\[[\s\S]*\])/) || text.match(/(\[\s*\{[\s\S]*\}\s*\])/);
      let updates: Array<{ id: string; price: number; priceSource?: string; brand?: string }> = [];

      if (arrMatch) {
        try {
          const parsed = JSON.parse(arrMatch[1]);
          if (Array.isArray(parsed)) {
            updates = parsed
              .filter((u) => u && typeof u.id === 'string' && Number.isFinite(Number(u.price)) && Number(u.price) > 0)
              .map((u) => ({
                id: String(u.id),
                price: Math.round(Number(u.price) * 100) / 100,
                priceSource: typeof u.priceSource === 'string' ? u.priceSource.trim() : undefined,
                brand: typeof u.brand === 'string' && u.brand.trim() ? u.brand.trim() : undefined,
              }));
          }
        } catch {
          // Leave updates empty if JSON could not be parsed cleanly
        }
      }

      if (updates.length === 0) {
        res.status(502).json({
          error:
            lang === 'ar'
              ? 'تعذر استخراج قائمة الأسعار المحدثة من استجابة البحث المباشر. يرجى المحاولة مرة أخرى.'
              : 'Could not parse structured prices from live search response. Please retry.',
        });
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      res.json({
        updatedAt: todayIso,
        updates,
        sources: extractGroundingSources(response),
      });
    } catch (err) {
      const formatted = formatGeminiErrorResponse(err, lang);
      res.status(formatted.httpStatus).json({ code: formatted.code, error: formatted.error });
    }
  });

  /* ==================== 2b. Compare Current BOQ Prices Against Live Market Updates ==================== */
  app.post('/api/market-prices-compare', async (req, res) => {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    type CompareItemInput = {
      id: string;
      nameAr: string;
      nameEn: string;
      unit: string;
      category: string;
      brand?: string;
      currentPrice?: number;
    };
    const rawItems: unknown[] = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .filter(
        (it: unknown): it is CompareItemInput =>
          Boolean(it && typeof (it as { id?: unknown }).id === 'string' && typeof (it as { nameAr?: unknown }).nameAr === 'string')
      )
      .slice(0, 25);

    if (items.length === 0) {
      res.status(400).json({ error: lang === 'ar' ? 'لا توجد بنود محددة للمقارنة.' : 'No items provided for comparison.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          lang === 'ar'
            ? 'مفتاح Gemini API غير مفعّل في الخادم. يرجى إعداده في Settings > Secrets.'
            : 'GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = createAiClient(apiKey);
      const compactList = items.map((it: CompareItemInput) => ({
        id: it.id,
        name: it.nameAr,
        unit: it.unit,
        brand: it.brand || '',
        currentDbPrice: Number(it.currentPrice) || 0,
      }));

      const prompt = `Search for today's live market, distributor, building-supply store, and factory prices in EGP for each construction/hardware/plumbing/finishing item below so we can benchmark our database prices against the current market.
Return ONLY a valid JSON array wrapped after MARKET_COMPARISON: with exact item id, current realistic numeric marketPrice in EGP matching the exact unit, concise priceSource (e.g. "سعر المصنع" / "موان البناء" / "متوسط السوق"), and brand if known.
Items:
${JSON.stringify(compactList)}

Format strictly as:
MARKET_COMPARISON: [{"id":"it01","marketPrice":39200,"priceSource":"سعر المصنع","brand":"حديد عز"}]`;

      const response = await generateWithFallback(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      }));

      const text = response.text || '';
      const arrMatch = text.match(/MARKET_COMPARISON:\s*(\[[\s\S]*\])/) || text.match(/(\[\s*\{[\s\S]*\}\s*\])/);
      let comparisons: Array<{ id: string; marketPrice: number; priceSource?: string; brand?: string }> = [];

      if (arrMatch) {
        try {
          const parsed = JSON.parse(arrMatch[1]);
          if (Array.isArray(parsed)) {
            comparisons = parsed
              .filter((u) => u && typeof u.id === 'string' && Number.isFinite(Number(u.marketPrice)) && Number(u.marketPrice) > 0)
              .map((u) => ({
                id: String(u.id),
                marketPrice: Math.round(Number(u.marketPrice) * 100) / 100,
                priceSource: typeof u.priceSource === 'string' && u.priceSource.trim() ? u.priceSource.trim() : undefined,
                brand: typeof u.brand === 'string' && u.brand.trim() ? u.brand.trim() : undefined,
              }));
          }
        } catch {
          // Leave comparisons empty if malformed JSON
        }
      }

      if (comparisons.length === 0) {
        res.status(502).json({
          error:
            lang === 'ar'
              ? 'تعذر استخراج بيانات مقارنة السوق من البحث المباشر. يرجى إعادة المحاولة.'
              : 'Could not parse live market comparison prices. Please retry.',
        });
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      res.json({
        checkedAt: todayIso,
        comparisons,
        sources: extractGroundingSources(response),
      });
    } catch (err) {
      const formatted = formatGeminiErrorResponse(err, lang);
      res.status(formatted.httpStatus).json({ code: formatted.code, error: formatted.error });
    }
  });

  /* ==================== 3. Live Site Climate & Topsoil Telemetry (Open-Meteo) ==================== */
  app.get('/api/climate', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const locationName = typeof req.query.locationName === 'string' ? req.query.locationName.trim() : 'Site Location';

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Invalid latitude or longitude coordinates.' });
      return;
    }

    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(lat));
      url.searchParams.set('longitude', String(lon));
      url.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,cloud_cover,surface_pressure'
      );
      url.searchParams.set('hourly', 'soil_temperature_0cm,soil_moisture_0_to_1cm');
      url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max');
      url.searchParams.set('forecast_days', '4');
      url.searchParams.set('timezone', 'auto');

      const upstream = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
      });
      if (!upstream.ok) {
        throw new Error(`Open-Meteo returned HTTP ${upstream.status}`);
      }
      const data = (await upstream.json()) as {
        timezone?: string;
        current?: {
          time?: string;
          temperature_2m?: number;
          apparent_temperature?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          precipitation?: number;
          cloud_cover?: number;
          surface_pressure?: number;
        };
        hourly?: {
          time?: string[];
          soil_temperature_0cm?: Array<number | null>;
          soil_moisture_0_to_1cm?: Array<number | null>;
        };
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_sum?: number[];
          wind_speed_10m_max?: number[];
        };
      };

      const cur = data.current || {};
      const hourlyTimes = data.hourly?.time || [];
      const currentHourPrefix = typeof cur.time === 'string' ? cur.time.slice(0, 13) : '';
      let hourIdx = hourlyTimes.findIndex((t) => t.startsWith(currentHourPrefix));
      if (hourIdx < 0) hourIdx = 0;

      const soilTemp0cm =
        typeof data.hourly?.soil_temperature_0cm?.[hourIdx] === 'number'
          ? data.hourly!.soil_temperature_0cm![hourIdx]!
          : null;
      const soilMoisture0to1 =
        typeof data.hourly?.soil_moisture_0_to_1cm?.[hourIdx] === 'number'
          ? data.hourly!.soil_moisture_0_to_1cm![hourIdx]!
          : null;

      const dailyTimes = data.daily?.time || [];
      const daily = dailyTimes.map((date, idx) => ({
        date,
        tempMax: Number(data.daily?.temperature_2m_max?.[idx] ?? 0),
        tempMin: Number(data.daily?.temperature_2m_min?.[idx] ?? 0),
        rainSum: Number(data.daily?.precipitation_sum?.[idx] ?? 0),
        windMax: Number(data.daily?.wind_speed_10m_max?.[idx] ?? 0),
      }));

      res.json({
        locationName,
        lat,
        lon,
        fetchedAt: cur.time || new Date().toISOString(),
        timezone: data.timezone || 'Africa/Cairo',
        current: {
          temperatureC: Number(cur.temperature_2m ?? 0),
          apparentTempC: Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
          humidityPct: Number(cur.relative_humidity_2m ?? 0),
          windKmh: Number(cur.wind_speed_10m ?? 0),
          precipitationMm: Number(cur.precipitation ?? 0),
          cloudCoverPct: Number(cur.cloud_cover ?? 0),
          pressureHpa: Number(cur.surface_pressure ?? 1013),
          soilTemp0cm,
          soilMoisture0to1,
        },
        daily,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to fetch live weather & soil telemetry.',
      });
    }
  });

  /* ==================== 4. Engineering AI Assistant (/api/assistant) ==================== */
  app.post('/api/assistant', async (req, res) => {
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    type AssistantMsgInput = { role: 'user' | 'model'; text: string };
    const rawMessages: unknown[] = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const contextSummary = typeof req.body?.contextSummary === 'string' ? req.body.contextSummary.slice(0, 4000) : '';
    const useSearch = Boolean(req.body?.useSearch);

    const messages = rawMessages
      .filter(
        (m: unknown): m is AssistantMsgInput =>
          Boolean(
            m &&
              ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'model') &&
              typeof (m as { text?: unknown }).text === 'string' &&
              (m as { text: string }).text.trim().length > 0
          )
      )
      .slice(-14);

    if (messages.length === 0) {
      res.status(400).json({ error: lang === 'ar' ? 'يرجى كتابة سؤالك أولاً.' : 'Please provide a message.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          lang === 'ar'
            ? 'مفتاح Gemini API غير مفعّل في الخادم. يرجى إعداده في Settings > Secrets.'
            : 'GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = createAiClient(apiKey);
      const systemInstruction =
        lang === 'ar'
          ? `أنت المساعد الهندسي الذكي لشركة Precise Engineering Co. بقيادة م. لؤي حسين ضرار (Arch. Loai Hussien Dirar).
مهامك مساندة المهندس في:
1) تحليل ظروف الموقع الجيولوجية والتربة والمناخ وتأثيرها على صب الخرسانة والعزل والأساسات والأوناش.
2) تقدير كميات وتكاليف بنود البناء والتشطيبات (من المسامير والخوابير حتى الهيكل والتشطيبات الكاملة) بالاعتماد على بيانات السوق والمشاريع المرفقة.
3) صياغة تقارير الموقع (WIR / RFI / NCR) وخطابات الاعتماد ومراجعة العقود والمستخلصات الصافية بدون أي ضرائب.
أجب بإيجاز هندسي عملي ومنظم بنقاط واضحة وأرقام دقيقة.
سياق الموقع والمشاريع الحالي:
${contextSummary}`
          : `You are the Senior Engineering Assistant for Precise Engineering Co. (Arch. Loai Hussien Dirar).
You assist engineers with:
1) Geotechnical soil & live site climate analysis (concrete pouring ACI 305/306 controls, curing, foundations, dewatering, crane wind safety).
2) Construction BOQ cost & material quantity estimation (from fasteners/nails up to RC structure, MEP & finishes).
3) Site quality documentation (WIR / RFI / NCR) and zero-tax net valuation schedules.
Respond concisely with structured, actionable engineering guidance.
Live Project & Site Context:
${contextSummary}`;

      const contents = messages.map((m: AssistantMsgInput) => ({
        role: m.role,
        parts: [{ text: m.text.trim() }],
      }));

      const response = await generateWithFallback(ai, (model) => ({
        model,
        contents,
        config: {
          systemInstruction,
          ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      }));

      res.json({
        reply: response.text || '',
        sources: useSearch ? extractGroundingSources(response) : [],
      });
    } catch (err) {
      const formatted = formatGeminiErrorResponse(err, lang);
      res.status(formatted.httpStatus).json({ code: formatted.code, error: formatted.error });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Precise Engineering Co. server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
