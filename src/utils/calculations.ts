import type {
  AttendanceRecord,
  BoqCostVarianceAnalysis,
  ConcreteClimateRisk,
  ConstructionItem,
  ContractAlertItem,
  ContractAlertSeverity,
  ContractAlertsSummary,
  Contractor,
  Drawing,
  Expense,
  InvoiceLineItem,
  Lang,
  Payment,
  PaymentStage,
  PriceVarianceAnalysis,
  Project,
  ProjectFinancials,
  ProjectPerformance,
  Purchase,
  Shift,
  SiteLog,
  Worker,
} from '../types';

/**
 * Format currency strictly in Egyptian Pounds with tabular clarity.
 */
export function formatEGP(amount: number, lang: Lang = 'ar'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.round(safe * 100) / 100);
  return lang === 'ar' ? `${formatted} ج.م` : `EGP ${formatted}`;
}

/**
 * Current ISO date string (YYYY-MM-DD) anchored to Africa/Cairo timezone.
 */
export function getEgyptDateISO(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getEgyptClockString(lang: Lang = 'ar', date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      timeZone: 'Africa/Cairo',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleTimeString();
  }
}

/**
 * Purchase line total = qty * unitPrice.
 */
export function purchaseTotal(purchase: Pick<Purchase, 'qty' | 'unitPrice'>): number {
  const qty = Math.max(0, Number(purchase.qty) || 0);
  const unitPrice = Math.max(0, Number(purchase.unitPrice) || 0);
  return Math.round(qty * unitPrice * 100) / 100;
}

/**
 * Daily attendance wage formula:
 * rate * (1 + premiumPct/100) * (hours / 8) + overtimeHours * ((rate / 8) * 1.5)
 */
export function attendanceCost(
  record: Pick<AttendanceRecord, 'present' | 'hours' | 'overtimeHours'>,
  worker?: Pick<Worker, 'dailyRate'>,
  shift?: Pick<Shift, 'premiumPct'>
): number {
  if (!record.present || !worker) return 0;
  const dailyRate = Math.max(0, Number(worker.dailyRate) || 0);
  const premiumPct = Math.max(0, Number(shift?.premiumPct) || 0);
  const hours = Math.max(0, Number(record.hours) || 0);
  const overtimeHours = Math.max(0, Number(record.overtimeHours) || 0);

  const regularPay = dailyRate * (1 + premiumPct / 100) * (hours / 8);
  const overtimePay = overtimeHours * ((dailyRate / 8) * 1.5);
  return Math.round((regularPay + overtimePay) * 100) / 100;
}

/**
 * STRICT ZERO-TAX INVOICE CALCULATION:
 * Total Due MUST ALWAYS equal the exact subtotal of line items (no VAT/tax additions).
 */
export function calculateInvoiceSubtotal(items: Pick<InvoiceLineItem, 'qty' | 'price'>[]): number {
  const sum = items.reduce((acc, item) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const price = Math.max(0, Number(item.price) || 0);
    return acc + qty * price;
  }, 0);
  return Math.round(sum * 100) / 100;
}

/**
 * Count distinct active working dates for a project from present attendance records.
 */
export function projectWorkingDays(projectId: string, attendance: AttendanceRecord[]): number {
  const dates = new Set<string>();
  for (const row of attendance) {
    if (row.present && (!projectId || row.projectId === projectId)) {
      dates.add(row.date);
    }
  }
  return dates.size;
}

/**
 * Count total Man-Days (worker-days) logged as present for a project.
 */
export function projectManDays(projectId: string, attendance: AttendanceRecord[]): number {
  let count = 0;
  for (const row of attendance) {
    if (row.present && (!projectId || row.projectId === projectId)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Unified financial & operational summary per project (or all projects when projectId === '').
 */
export function calculateProjectFinancials(
  projectId: string,
  budget: number,
  purchases: Purchase[],
  attendance: AttendanceRecord[],
  workers: Worker[],
  shifts: Shift[],
  expenses: Expense[],
  payments: Payment[]
): ProjectFinancials {
  const workerMap = new Map(workers.map((w) => [w.id, w]));
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));

  const purchasesSum = purchases
    .filter((p) => !projectId || p.projectId === projectId)
    .reduce((acc, p) => acc + purchaseTotal(p), 0);

  const laborSum = attendance
    .filter((a) => !projectId || a.projectId === projectId)
    .reduce((acc, a) => acc + attendanceCost(a, workerMap.get(a.workerId), shiftMap.get(a.shiftId)), 0);

  const expensesSum = expenses
    .filter((e) => !projectId || e.projectId === projectId)
    .reduce((acc, e) => acc + Math.max(0, Number(e.amount) || 0), 0);

  const paymentsSum = payments
    .filter((pay) => !projectId || pay.projectId === projectId)
    .reduce((acc, pay) => acc + Math.max(0, Number(pay.amount) || 0), 0);

  const totalSpent = Math.round((purchasesSum + laborSum + expensesSum) * 100) / 100;
  const safeBudget = Math.max(0, Number(budget) || 0);
  const remainingBudget = Math.round((safeBudget - totalSpent) * 100) / 100;
  const budgetUsedPct = safeBudget > 0 ? Math.round((totalSpent / safeBudget) * 1000) / 10 : 0;
  const netBalance = Math.round((paymentsSum - totalSpent) * 100) / 100;

  return {
    purchases: Math.round(purchasesSum * 100) / 100,
    labor: Math.round(laborSum * 100) / 100,
    expenses: Math.round(expensesSum * 100) / 100,
    totalSpent,
    paymentsReceived: Math.round(paymentsSum * 100) / 100,
    netBalance,
    remainingBudget,
    budgetUsedPct,
    workingDays: projectWorkingDays(projectId, attendance),
    manDays: projectManDays(projectId, attendance),
  };
}

export interface FinancialHealthDatum {
  id: string;
  name: string;
  shortName: string;
  income: number;
  expenses: number;
  net: number;
}

export interface FinancialHealthSummary {
  items: FinancialHealthDatum[];
  totalIncome: number;
  totalExpenses: number;
  netCashflow: number;
}

/**
 * Build per-project Income (Payments Received) vs Expenses (Purchases + Labor + Admin/Op Expenses)
 * for the Dashboard Recharts Financial Health bar chart.
 */
export function buildFinancialHealthData(
  projects: Project[],
  purchases: Purchase[],
  attendance: AttendanceRecord[],
  workers: Worker[],
  shifts: Shift[],
  expenses: Expense[],
  payments: Payment[],
  lang: Lang = 'ar'
): FinancialHealthSummary {
  const projectIds = new Set(projects.map((p) => p.id));

  const items: FinancialHealthDatum[] = projects.map((project) => {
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
    const trimmed = project.name.trim();
    const shortName = trimmed.length > 15 ? `${trimmed.slice(0, 14)}…` : trimmed;
    return {
      id: project.id,
      name: project.name,
      shortName,
      income: fin.paymentsReceived,
      expenses: fin.totalSpent,
      net: fin.netBalance,
    };
  });

  // Account for any unallocated company-wide expenses/payments not linked to a listed project
  const unlinkedPurchases = purchases.filter((p) => !projectIds.has(p.projectId));
  const unlinkedAttendance = attendance.filter((a) => !projectIds.has(a.projectId));
  const unlinkedExpenses = expenses.filter((e) => !projectIds.has(e.projectId));
  const unlinkedPayments = payments.filter((p) => !projectIds.has(p.projectId));

  if (
    unlinkedPurchases.length > 0 ||
    unlinkedAttendance.length > 0 ||
    unlinkedExpenses.length > 0 ||
    unlinkedPayments.length > 0
  ) {
    const genFin = calculateProjectFinancials(
      '',
      0,
      unlinkedPurchases,
      unlinkedAttendance,
      workers,
      shifts,
      unlinkedExpenses,
      unlinkedPayments
    );
    if (genFin.paymentsReceived > 0 || genFin.totalSpent > 0) {
      const genName = lang === 'ar' ? 'مصروفات عامة' : 'General Ops';
      items.push({
        id: 'general',
        name: lang === 'ar' ? 'مصروفات / دفعات عامة' : 'General / Overhead',
        shortName: genName,
        income: genFin.paymentsReceived,
        expenses: genFin.totalSpent,
        net: genFin.netBalance,
      });
    }
  }

  const totalIncome = Math.round(items.reduce((sum, item) => sum + item.income, 0) * 100) / 100;
  const totalExpenses = Math.round(items.reduce((sum, item) => sum + item.expenses, 0) * 100) / 100;
  const netCashflow = Math.round((totalIncome - totalExpenses) * 100) / 100;

  return {
    items,
    totalIncome,
    totalExpenses,
    netCashflow,
  };
}

/**
 * Format elapsed duration down to the second for live project execution timers.
 */
export function formatLiveDuration(
  startTimestamp: number,
  endTimestamp: number | null | undefined,
  nowMs: number,
  lang: Lang = 'ar'
): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
  compact: string;
} {
  const effectiveEnd = endTimestamp && endTimestamp > startTimestamp ? endTimestamp : nowMs;
  const diffSec = Math.max(0, Math.floor((effectiveEnd - startTimestamp) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const compact = `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const label =
    lang === 'ar'
      ? `${days} يوم • ${pad(hours)} س : ${pad(minutes)} د : ${pad(seconds)} ث`
      : `${days}d • ${pad(hours)}h : ${pad(minutes)}m : ${pad(seconds)}s`;

  return { days, hours, minutes, seconds, label, compact };
}

/**
 * Format countdown for the 6-hour expense reminder cycle.
 */
export function formatCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/**
 * Automated Engineering & Financial Project Performance Evaluation (0-100).
 */
export function evaluateProjectPerformance(
  project: Pick<Project, 'budget' | 'progress' | 'status'>,
  spent: number
): ProjectPerformance {
  const budget = Math.max(1, Number(project.budget) || 1);
  const progress = Math.max(0, Math.min(100, Number(project.progress) || 0));
  const budgetRatio = spent / budget;

  // Baseline starts at 75; adjust by cost efficiency (progress vs spend) & completion
  let score = 75;
  const expectedSpendRatio = Math.max(0.05, progress / 100);
  const efficiencyDelta = expectedSpendRatio - budgetRatio;

  score += efficiencyDelta * 35;

  if (budgetRatio > 1.0) {
    score -= (budgetRatio - 1.0) * 60;
  }

  if (project.status === 'completed') {
    score += budgetRatio <= 1.0 ? 15 : 4;
  } else if (project.status === 'hold') {
    score -= 10;
  }

  score = Math.round(Math.max(15, Math.min(100, score)));

  if (score >= 88) {
    return {
      score,
      gradeAr: 'أداء ممتاز (A+)',
      gradeEn: 'Excellent (A+)',
      colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      budgetRatio,
      summaryAr: 'التنفيذ متوازن مع الميزانية والتدفق المالي تحت السيطرة الكاملة.',
      summaryEn: 'Execution is well aligned with budget and cost controls.',
    };
  }
  if (score >= 72) {
    return {
      score,
      gradeAr: 'أداء جيد جداً (B)',
      gradeEn: 'Very Good (B)',
      colorClass: 'bg-sky-100 text-sky-800 border-sky-200',
      budgetRatio,
      summaryAr: 'معدل إنجاز مستقر مع استهلاك مقبول للموارد الهندسية.',
      summaryEn: 'Steady progress rate with healthy resource consumption.',
    };
  }
  if (score >= 55) {
    return {
      score,
      gradeAr: 'يحتاج متابعة (C)',
      gradeEn: 'Needs Review (C)',
      colorClass: 'bg-amber-100 text-amber-800 border-amber-200',
      budgetRatio,
      summaryAr: 'المنصرفات تقترب من السقف المخطط مقارنة بنسبة الإنجاز.',
      summaryEn: 'Spending is trending high relative to physical progress.',
    };
  }
  return {
    score,
    gradeAr: 'تجاوز ميزانية / حرج (D)',
    gradeEn: 'Critical / Overrun (D)',
    colorClass: 'bg-rose-100 text-rose-800 border-rose-200',
    budgetRatio,
    summaryAr: 'يوجد تجاوز مالي واضح ويتطلب مراجعة فورية للبنود والمستخلصات.',
    summaryEn: 'Budget overrun detected; immediate cost & BOQ audit recommended.',
  };
}

/**
 * Helper to trigger a UTF-8 BOM CSV file download safely (no window.open).
 */
export function downloadCSV(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const AR_ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const AR_TENS = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const AR_TEENS = [
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];
const AR_HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

function convertArabicGroup(n: number): string {
  const num = Math.floor(n) % 1000;
  if (num === 0) return '';
  const h = Math.floor(num / 100);
  const rem = num % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(AR_HUNDREDS[h]);

  if (rem > 0) {
    if (rem < 10) {
      parts.push(AR_ONES[rem]);
    } else if (rem < 20) {
      parts.push(AR_TEENS[rem - 10]);
    } else {
      const ones = rem % 10;
      const tens = Math.floor(rem / 10);
      if (ones > 0) {
        parts.push(`${AR_ONES[ones]} و${AR_TENS[tens]}`);
      } else {
        parts.push(AR_TENS[tens]);
      }
    }
  }
  return parts.join(' و');
}

function numberToArabicWords(intVal: number): string {
  if (intVal === 0) return 'صفر';
  const scales: Array<{ singular: string; dual: string; plural: string; genitive: string }> = [
    { singular: '', dual: '', plural: '', genitive: '' },
    { singular: 'ألف', dual: 'ألفان', plural: 'آلاف', genitive: 'ألف' },
    { singular: 'مليون', dual: 'مليونان', plural: 'ملايين', genitive: 'مليون' },
    { singular: 'مليار', dual: 'ملياران', plural: 'مليارات', genitive: 'مليار' },
  ];

  const groups: number[] = [];
  let temp = intVal;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const scale = scales[i] || scales[0];
    if (i === 0) {
      words.push(convertArabicGroup(g));
    } else if (g === 1) {
      words.push(scale.singular);
    } else if (g === 2) {
      words.push(scale.dual);
    } else if (g >= 3 && g <= 10) {
      words.push(`${convertArabicGroup(g)} ${scale.plural}`);
    } else {
      words.push(`${convertArabicGroup(g)} ${scale.genitive}`);
    }
  }
  return words.join(' و');
}

const EN_ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const EN_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const EN_SCALES = ['', 'Thousand', 'Million', 'Billion'];

function convertEnglishGroup(n: number): string {
  const num = Math.floor(n) % 1000;
  if (num === 0) return '';
  const h = Math.floor(num / 100);
  const rem = num % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(`${EN_ONES[h]} Hundred`);
  if (rem > 0) {
    if (rem < 20) {
      parts.push(EN_ONES[rem]);
    } else {
      const t = Math.floor(rem / 10);
      const o = rem % 10;
      parts.push(o > 0 ? `${EN_TENS[t]}-${EN_ONES[o]}` : EN_TENS[t]);
    }
  }
  return parts.join(' ');
}

function numberToEnglishWords(intVal: number): string {
  if (intVal === 0) return 'Zero';
  const groups: number[] = [];
  let temp = intVal;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const scale = EN_SCALES[i] || '';
    words.push(scale ? `${convertEnglishGroup(g)} ${scale}` : convertEnglishGroup(g));
  }
  return words.join(' ');
}

/**
 * Convert a numeric EGP amount into formal Arabic Tafqeet or English legal words.
 */
export function numberToWordsEGP(amount: number, lang: Lang = 'ar'): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const totalPiasters = Math.round(safe * 100);
  const pounds = Math.floor(totalPiasters / 100);
  const piasters = totalPiasters % 100;

  if (lang === 'ar') {
    const poundWords = numberToArabicWords(pounds);
    const poundUnit =
      pounds === 1
        ? 'جنيه مصري'
        : pounds === 2
          ? 'جنيهان مصريان'
          : pounds % 100 >= 3 && pounds % 100 <= 10
            ? 'جنيهات مصرية'
            : 'جنيهاً مصرياً';
    const base = `فقط ${pounds === 1 || pounds === 2 ? poundUnit : `${poundWords} ${poundUnit}`}`;
    if (piasters === 0) {
      return `${base} لا غير`;
    }
    const piasterWords = numberToArabicWords(piasters);
    const piasterUnit =
      piasters === 1
        ? 'قرش'
        : piasters === 2
          ? 'قرشان'
          : piasters <= 10
            ? 'قروش'
            : 'قرشاً';
    const piasterPart = piasters === 1 || piasters === 2 ? piasterUnit : `${piasterWords} ${piasterUnit}`;
    return `${base} و${piasterPart} لا غير`;
  }

  const poundWords = numberToEnglishWords(pounds);
  const poundUnit = pounds === 1 ? 'Egyptian Pound' : 'Egyptian Pounds';
  if (piasters === 0) {
    return `${poundWords} ${poundUnit} Only`;
  }
  const piasterWords = numberToEnglishWords(piasters);
  const piasterUnit = piasters === 1 ? 'Piaster' : 'Piasters';
  return `${poundWords} ${poundUnit} and ${piasterWords} ${piasterUnit} Only`;
}

/**
 * Derive a collision-free sequential code like RV-2026-004 even when older records are deleted.
 */
export function getNextSequenceCode(
  existingCodes: string[],
  prefix: string,
  year: string = getEgyptDateISO().slice(0, 4)
): string {
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escapedPrefix}-${year}-(\\d+)$`);
  let maxSeq = 0;
  for (const code of existingCodes) {
    const m = String(code || '').trim().match(pattern);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Evaluate site concrete pouring, crane operation, and coating suitability based on live weather telemetry.
 * Estimates plastic shrinkage evaporation rate (ACI 305R approximation in kg/m2/hr).
 */
export function evaluateConcreteClimateRisk(params: {
  tempC: number;
  humidityPct: number;
  windKmh: number;
  rainMm: number;
}): ConcreteClimateRisk {
  const tempC = Number.isFinite(params.tempC) ? params.tempC : 25;
  const humidity = Math.max(5, Math.min(100, Number.isFinite(params.humidityPct) ? params.humidityPct : 50));
  const windKmh = Math.max(0, Number.isFinite(params.windKmh) ? params.windKmh : 10);
  const rainMm = Math.max(0, Number.isFinite(params.rainMm) ? params.rainMm : 0);

  // Concrete mix temperature is slightly above air temperature under solar radiation
  const concreteTempC = tempC >= 30 ? tempC + 2 : tempC + 0.5;
  const tc25 = Math.pow(concreteTempC + 18, 2.5);
  const ta25 = Math.pow(tempC + 18, 2.5);
  const evapRaw = 5 * (tc25 - (humidity / 100) * ta25) * (windKmh + 4) * 1e-6;
  const evaporationRateKgM2Hr = Math.max(0.02, Math.round(evapRaw * 100) / 100);

  const craneSafe = windKmh < 45;
  const coatingSafe = rainMm < 0.2 && humidity <= 85 && tempC >= 8 && tempC <= 42;

  const isCritical = tempC >= 38 || tempC <= 5 || rainMm >= 2.5 || windKmh >= 50 || evaporationRateKgM2Hr >= 1.0;
  const isCaution =
    !isCritical &&
    (tempC >= 33 || tempC < 10 || rainMm > 0.2 || windKmh >= 35 || evaporationRateKgM2Hr >= 0.5);

  const level: ConcreteClimateRisk['level'] = isCritical ? 'critical' : isCaution ? 'caution' : 'safe';

  const recommendationsAr: string[] = [];
  const recommendationsEn: string[] = [];

  if (tempC >= 35 || evaporationRateKgM2Hr >= 0.5) {
    recommendationsAr.push('استخدام مياه مبردة أو إضافات مؤجلة للشك (Retarder) مع الرش الضبابي الفوري وتغطية بالخيش المبلل.');
    recommendationsEn.push('Use chilled mix water/retarder admixture, windbreaks, and immediate fog-mist curing with wet burlap.');
  }
  if (tempC <= 8) {
    recommendationsAr.push('تغطية الخرسانة بألواح عزل حراري وتأجيل فك الشدة الخشبية 48 ساعة إضافية.');
    recommendationsEn.push('Insulate fresh slabs thermally and delay formwork stripping by at least 48 hours.');
  }
  if (rainMm >= 0.2) {
    recommendationsAr.push('تأجيل أعمال العزل البيتوميني والدهانات الخارجية وتجهيز أغطية بوليثين لحماية الصبات الطازجة.');
    recommendationsEn.push('Postpone waterproofing/exterior coatings and keep polyethylene tarps ready for fresh concrete.');
  }
  if (!craneSafe) {
    recommendationsAr.push('إيقاف أعمال الأوناش البرجية والسقالات العالية مؤقتاً لارتفاع سرعة الرياح عن 45 كم/س.');
    recommendationsEn.push('Halt tower crane hoisting & elevated scaffolding due to wind gusts exceeding 45 km/h.');
  }
  if (recommendationsAr.length === 0) {
    recommendationsAr.push('الظروف المناخية مثالية لصب الخرسانة وأعمال المباني والعزل والدهانات مع الالتزام بالمعالجة القياسية 7 أيام.');
    recommendationsEn.push('Ideal ambient window for RC concreting, masonry, waterproofing, and coating with standard 7-day curing.');
  }

  return {
    level,
    evaporationRateKgM2Hr,
    concreteStatusAr:
      level === 'critical'
        ? 'خطر مرتفع — يتطلب احتياطات صب خاصة أو تأجيل'
        : level === 'caution'
          ? 'تنبيه موقع — يلزم ضبط الخلطة والمعالجة الفورية'
          : 'مناسب ومثالي لأعمال الصب والتنفيذ',
    concreteStatusEn:
      level === 'critical'
        ? 'High Risk — Special Concreting Controls / Delay Required'
        : level === 'caution'
          ? 'Caution — Apply Mix & Curing Controls'
          : 'Optimal Window for Pouring & Site Works',
    craneSafe,
    craneNoteAr: craneSafe ? 'آمن لتشغيل الأوناش والسقالات' : 'تحذير: رياح عالية (>45 كم/س)',
    craneNoteEn: craneSafe ? 'Safe for crane & scaffold ops' : 'Hold hoisting (>45 km/h wind)',
    coatingSafe,
    coatingNoteAr: coatingSafe ? 'مناسب للعزل والدهانات الخارجية' : 'غير مناسب للعزل/الدهان حالياً',
    coatingNoteEn: coatingSafe ? 'Suitable for waterproofing & paint' : 'Unsuitable for coatings/membranes',
    recommendationsAr,
    recommendationsEn,
  };
}

/**
 * Compare current database unit price against latest market price and classify variance severity.
 */
export function analyzeItemPriceVariance(
  currentPrice: number,
  marketPrice: number,
  thresholdPct: number = 10
): PriceVarianceAnalysis {
  const safeCurrent = Math.max(0, Number(currentPrice) || 0);
  const safeMarket = Math.max(0, Number(marketPrice) || 0);
  const safeThreshold = Math.max(1, Number(thresholdPct) || 10);
  const warnThreshold = Math.max(2, safeThreshold / 2);

  const diffAmount = Math.round((safeMarket - safeCurrent) * 100) / 100;
  let signedPct = 0;

  if (Math.abs(diffAmount) < 0.01) {
    return {
      currentPrice: safeCurrent,
      marketPrice: safeMarket,
      diffAmount: 0,
      absPct: 0,
      signedPct: 0,
      direction: 'equal',
      severity: 'aligned',
    };
  }

  if (safeCurrent === 0) {
    signedPct = safeMarket > 0 ? 100 : 0;
  } else {
    signedPct = Math.round(((safeMarket - safeCurrent) / safeCurrent) * 1000) / 10;
  }

  const absPct = Math.round(Math.abs(signedPct) * 10) / 10;
  const direction: PriceVarianceAnalysis['direction'] =
    diffAmount > 0 ? 'higher' : diffAmount < 0 ? 'lower' : 'equal';
  const severity: PriceVarianceAnalysis['severity'] =
    absPct >= safeThreshold ? 'critical' : absPct >= warnThreshold ? 'warning' : 'aligned';

  return {
    currentPrice: safeCurrent,
    marketPrice: safeMarket,
    diffAmount,
    absPct,
    signedPct,
    direction,
    severity,
  };
}

export interface ExpenseCategoryDatum {
  key: string;
  subCategory: string;
  type: Expense['type'];
  label: string;
  shortLabel: string;
  total: number;
  count: number;
  sharePct: number;
}

export interface ExpenseDateDatum {
  dateKey: string;
  label: string;
  admin: number;
  operational: number;
  total: number;
  count: number;
}

export interface ExpenseAnalyticsSummary {
  byCategory: ExpenseCategoryDatum[];
  byDate: ExpenseDateDatum[];
  totalAmount: number;
  adminTotal: number;
  operationalTotal: number;
  topCategory: ExpenseCategoryDatum | null;
  avgPerPeriod: number;
}

/**
 * Aggregate expenses by sub-category and by date (daily YYYY-MM-DD or monthly YYYY-MM)
 * for Recharts dashboard visualizations inside the Expenses tab.
 */
export function buildExpenseAnalytics(
  expenses: Expense[],
  resolveSubCategoryLabel: (type: Expense['type'], subCategory: string) => string,
  granularity: 'daily' | 'monthly' = 'daily'
): ExpenseAnalyticsSummary {
  const catMap = new Map<string, ExpenseCategoryDatum>();
  const dateMap = new Map<string, ExpenseDateDatum>();

  let totalAmount = 0;
  let adminTotal = 0;
  let operationalTotal = 0;

  for (const exp of expenses) {
    const amt = Math.max(0, Number(exp.amount) || 0);
    totalAmount += amt;
    if (exp.type === 'admin') {
      adminTotal += amt;
    } else {
      operationalTotal += amt;
    }

    const catKey = `${exp.type}:${exp.subCategory}`;
    const fullLabel = resolveSubCategoryLabel(exp.type, exp.subCategory);
    const trimmed = fullLabel.trim();
    const shortLabel = trimmed.length > 20 ? `${trimmed.slice(0, 19)}…` : trimmed;

    const existingCat = catMap.get(catKey);
    if (existingCat) {
      existingCat.total = Math.round((existingCat.total + amt) * 100) / 100;
      existingCat.count += 1;
    } else {
      catMap.set(catKey, {
        key: catKey,
        subCategory: exp.subCategory,
        type: exp.type,
        label: fullLabel,
        shortLabel,
        total: Math.round(amt * 100) / 100,
        count: 1,
        sharePct: 0,
      });
    }

    const rawDate = (exp.date || '').trim() || getEgyptDateISO();
    const dateKey = granularity === 'monthly' ? rawDate.slice(0, 7) : rawDate.slice(0, 10);
    const displayLabel =
      granularity === 'monthly'
        ? dateKey
        : dateKey.length >= 10
          ? dateKey.slice(5)
          : dateKey;

    const existingDate = dateMap.get(dateKey);
    if (existingDate) {
      if (exp.type === 'admin') {
        existingDate.admin = Math.round((existingDate.admin + amt) * 100) / 100;
      } else {
        existingDate.operational = Math.round((existingDate.operational + amt) * 100) / 100;
      }
      existingDate.total = Math.round((existingDate.total + amt) * 100) / 100;
      existingDate.count += 1;
    } else {
      dateMap.set(dateKey, {
        dateKey,
        label: displayLabel,
        admin: exp.type === 'admin' ? Math.round(amt * 100) / 100 : 0,
        operational: exp.type === 'operational' ? Math.round(amt * 100) / 100 : 0,
        total: Math.round(amt * 100) / 100,
        count: 1,
      });
    }
  }

  totalAmount = Math.round(totalAmount * 100) / 100;
  adminTotal = Math.round(adminTotal * 100) / 100;
  operationalTotal = Math.round(operationalTotal * 100) / 100;

  const byCategory = Array.from(catMap.values())
    .map((c) => ({
      ...c,
      sharePct: totalAmount > 0 ? Math.round((c.total / totalAmount) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const byDate = Array.from(dateMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const avgPerPeriod = byDate.length > 0 ? Math.round((totalAmount / byDate.length) * 100) / 100 : 0;

  return {
    byCategory,
    byDate,
    totalAmount,
    adminTotal,
    operationalTotal,
    topCategory: byCategory[0] || null,
    avgPerPeriod,
  };
}

function parseIsoDayUtc(isoDate: string): number | null {
  const clean = (isoDate || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  return Number.isFinite(utc) ? utc : null;
}

/**
 * Shift an ISO YYYY-MM-DD date string by a whole number of days in UTC.
 */
export function addDaysISO(isoDate: string, days: number): string {
  const baseUtc = parseIsoDayUtc(isoDate) ?? parseIsoDayUtc(getEgyptDateISO()) ?? Date.now();
  const next = new Date(baseUtc + Math.round(days) * 86400 * 1000);
  const yyyy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(next.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const SEVERITY_RANK: Record<ContractAlertSeverity, number> = {
  expired: 0,
  critical: 1,
  upcoming: 2,
  active: 3,
};

/**
 * Scan contractors/suppliers for expiring or expired contracts & supply deadlines
 * so work continues uninterrupted.
 */
export function evaluateContractorAlerts(
  contractors: Contractor[],
  todayIso: string = getEgyptDateISO()
): ContractAlertsSummary {
  const todayUtc = parseIsoDayUtc(todayIso) ?? Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  const alerts: ContractAlertItem[] = [];
  const worstSeverityByContractor: Record<string, ContractAlertSeverity> = {};

  let expiredCount = 0;
  let criticalCount = 0;
  let upcomingCount = 0;
  let activeCount = 0;

  const inspectDeadline = (c: Contractor, kind: 'contract' | 'supply', rawEndDate?: string) => {
    const endUtc = parseIsoDayUtc(rawEndDate || '');
    if (endUtc === null) return;
    const endDate = (rawEndDate || '').trim().slice(0, 10);
    const daysRemaining = Math.round((endUtc - todayUtc) / (86400 * 1000));
    const alertDaysBefore = Math.max(1, Math.round(Number(c.alertDaysBefore) || 14));

    let severity: ContractAlertSeverity;
    if (daysRemaining < 0) {
      severity = 'expired';
      expiredCount += 1;
    } else if (daysRemaining <= 7) {
      severity = 'critical';
      criticalCount += 1;
    } else if (daysRemaining <= alertDaysBefore) {
      severity = 'upcoming';
      upcomingCount += 1;
    } else {
      severity = 'active';
      activeCount += 1;
    }

    alerts.push({
      id: `${c.id}:${kind}`,
      contractorId: c.id,
      contractorName: c.name,
      contractorRole: c.role,
      contractorPhone: c.phone,
      contractRef: c.contractRef,
      kind,
      endDate,
      daysRemaining,
      alertDaysBefore,
      severity,
    });

    const prevWorst = worstSeverityByContractor[c.id];
    if (!prevWorst || SEVERITY_RANK[severity] < SEVERITY_RANK[prevWorst]) {
      worstSeverityByContractor[c.id] = severity;
    }
  };

  for (const c of contractors) {
    inspectDeadline(c, 'contract', c.contractEndDate);
    inspectDeadline(c, 'supply', c.supplyEndDate);
  }

  alerts.sort((a, b) => {
    const rankDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (rankDiff !== 0) return rankDiff;
    return a.daysRemaining - b.daysRemaining;
  });

  return {
    alerts,
    expiredCount,
    criticalCount,
    upcomingCount,
    activeCount,
    urgentCount: expiredCount + criticalCount + upcomingCount,
    worstSeverityByContractor,
  };
}

/**
 * Analyze BOQ line item cost variance comparing Recorded Market Price vs Actual Price.
 * Triggers `exceedsThreshold = true` and `severity = 'critical'` whenever |variance%| > thresholdPct (default 10%).
 */
export function analyzeBoqCostVariance(
  marketPrice: number,
  actualPrice: number,
  qty: number = 1,
  thresholdPct: number = 10
): BoqCostVarianceAnalysis {
  const safeMarket = Math.max(0, Number(marketPrice) || 0);
  const safeActual = Math.max(0, Number(actualPrice) || 0);
  const safeQty = Math.max(0, Number(qty) || 0);
  const safeThreshold = Math.max(1, Number(thresholdPct) || 10);
  const warnThreshold = Math.max(2, safeThreshold / 2);

  const marketTotal = Math.round(safeMarket * safeQty * 100) / 100;
  const actualTotal = Math.round(safeActual * safeQty * 100) / 100;
  const unitDiff = Math.round((safeActual - safeMarket) * 100) / 100;
  const totalDiff = Math.round((actualTotal - marketTotal) * 100) / 100;

  if (Math.abs(unitDiff) < 0.01) {
    return {
      marketUnitPrice: safeMarket,
      actualUnitPrice: safeActual,
      qty: safeQty,
      marketTotal,
      actualTotal,
      unitDiff: 0,
      totalDiff: 0,
      variancePct: 0,
      absVariancePct: 0,
      exceedsThreshold: false,
      status: 'aligned',
      severity: 'aligned',
    };
  }

  const variancePct =
    safeMarket === 0
      ? safeActual > 0
        ? 100
        : 0
      : Math.round(((safeActual - safeMarket) / safeMarket) * 1000) / 10;

  const absVariancePct = Math.round(Math.abs(variancePct) * 10) / 10;
  const exceedsThreshold = absVariancePct > safeThreshold;

  const status: BoqCostVarianceAnalysis['status'] =
    unitDiff > 0 ? 'overrun' : unitDiff < 0 ? 'saving' : 'aligned';

  const severity: BoqCostVarianceAnalysis['severity'] = exceedsThreshold
    ? 'critical'
    : absVariancePct >= warnThreshold
      ? 'warning'
      : 'aligned';

  return {
    marketUnitPrice: safeMarket,
    actualUnitPrice: safeActual,
    qty: safeQty,
    marketTotal,
    actualTotal,
    unitDiff,
    totalDiff,
    variancePct,
    absVariancePct,
    exceedsThreshold,
    status,
    severity,
  };
}

/**
 * Find the latest unit price paid in Purchases matching a ConstructionItem by Arabic/English name keywords.
 */
export function matchPurchaseActualPrice(
  item: Pick<ConstructionItem, 'nameAr' | 'nameEn'>,
  purchases: Purchase[]
): number | null {
  if (!purchases || purchases.length === 0) return null;
  const norm = (s: string) =>
    (s || '')
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const targetAr = norm(item.nameAr);
  const targetEn = norm(item.nameEn);
  const targetTokens = new Set(
    `${targetAr} ${targetEn}`.split(' ').filter((w) => w.length >= 3)
  );

  const sorted = [...purchases].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  for (const p of sorted) {
    const pNorm = norm(p.itemName);
    if (!pNorm || p.unitPrice <= 0) continue;
    if (
      (targetAr && (pNorm.includes(targetAr) || targetAr.includes(pNorm))) ||
      (targetEn && (pNorm.includes(targetEn) || targetEn.includes(pNorm)))
    ) {
      return Math.round(p.unitPrice * 100) / 100;
    }
    const pTokens = pNorm.split(' ').filter((w) => w.length >= 3);
    if (pTokens.length >= 2) {
      const hits = pTokens.filter((tok) => targetTokens.has(tok));
      if (hits.length >= 2) {
        return Math.round(p.unitPrice * 100) / 100;
      }
    }
  }
  return null;
}

/**
 * Compact numeric formatting for digital dial readouts (e.g. "1.45M", "420K", "950").
 */
export function formatCompactNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${sign}${Math.round(abs)}`;
}

export interface MonthlyLedgerRow {
  month: string;
  income: number;
  purchases: number;
  labor: number;
  expenses: number;
  totalOutflow: number;
  netCashflow: number;
  txCount: number;
}

/**
 * Aggregate monthly cashflow ledger across Payments, Purchases, Labor Attendance, and Expenses.
 */
export function buildMonthlyLedgerReport(
  purchases: Purchase[],
  attendance: AttendanceRecord[],
  workers: Worker[],
  shifts: Shift[],
  expenses: Expense[],
  payments: Payment[]
): MonthlyLedgerRow[] {
  const workerMap = new Map(workers.map((w) => [w.id, w]));
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));
  const monthMap = new Map<string, MonthlyLedgerRow>();

  const ensureMonth = (isoDate?: string): MonthlyLedgerRow => {
    const clean = (isoDate || '').trim().slice(0, 7);
    const month = /^\d{4}-\d{2}$/.test(clean) ? clean : getEgyptDateISO().slice(0, 7);
    const existing = monthMap.get(month);
    if (existing) return existing;
    const row: MonthlyLedgerRow = {
      month,
      income: 0,
      purchases: 0,
      labor: 0,
      expenses: 0,
      totalOutflow: 0,
      netCashflow: 0,
      txCount: 0,
    };
    monthMap.set(month, row);
    return row;
  };

  for (const p of payments) {
    const row = ensureMonth(p.date);
    row.income += Math.max(0, Number(p.amount) || 0);
    row.txCount += 1;
  }

  for (const pu of purchases) {
    const row = ensureMonth(pu.date);
    row.purchases += purchaseTotal(pu);
    row.txCount += 1;
  }

  for (const att of attendance) {
    if (!att.present) continue;
    const cost = attendanceCost(att, workerMap.get(att.workerId), shiftMap.get(att.shiftId));
    const row = ensureMonth(att.date);
    row.labor += cost;
    row.txCount += 1;
  }

  for (const exp of expenses) {
    const row = ensureMonth(exp.date);
    row.expenses += Math.max(0, Number(exp.amount) || 0);
    row.txCount += 1;
  }

  return Array.from(monthMap.values())
    .map((r) => {
      const income = Math.round(r.income * 100) / 100;
      const purchasesSum = Math.round(r.purchases * 100) / 100;
      const labor = Math.round(r.labor * 100) / 100;
      const expensesSum = Math.round(r.expenses * 100) / 100;
      const totalOutflow = Math.round((purchasesSum + labor + expensesSum) * 100) / 100;
      const netCashflow = Math.round((income - totalOutflow) * 100) / 100;
      return {
        ...r,
        income,
        purchases: purchasesSum,
        labor,
        expenses: expensesSum,
        totalOutflow,
        netCashflow,
      };
    })
    .sort((a, b) => b.month.localeCompare(a.month));
}

export interface PaymentStageBreakdown {
  stage: PaymentStage;
  count: number;
  total: number;
  sharePct: number;
}

export interface PaymentStageSummary {
  totalReceived: number;
  totalCount: number;
  byStage: PaymentStageBreakdown[];
  byMethod: Array<{ method: string; count: number; total: number; sharePct: number }>;
}

/**
 * Summarize client payments by contractual stage (Advance / Progress / Final / Full) & method.
 */
export function buildPaymentStageReport(payments: Payment[]): PaymentStageSummary {
  const stages: PaymentStage[] = ['advance', 'progress', 'final', 'full_project'];
  const stageTotals = new Map<PaymentStage, { count: number; total: number }>(
    stages.map((st) => [st, { count: 0, total: 0 }])
  );
  const methodTotals = new Map<string, { count: number; total: number }>();

  let totalReceived = 0;
  for (const pay of payments) {
    const amt = Math.max(0, Number(pay.amount) || 0);
    totalReceived += amt;
    const stage: PaymentStage = pay.paymentStage || 'progress';
    const stBucket = stageTotals.get(stage) || { count: 0, total: 0 };
    stBucket.count += 1;
    stBucket.total += amt;
    stageTotals.set(stage, stBucket);

    const method = (pay.method || 'غير محدد').trim() || 'غير محدد';
    const mBucket = methodTotals.get(method) || { count: 0, total: 0 };
    mBucket.count += 1;
    mBucket.total += amt;
    methodTotals.set(method, mBucket);
  }

  totalReceived = Math.round(totalReceived * 100) / 100;

  const byStage: PaymentStageBreakdown[] = stages.map((stage) => {
    const b = stageTotals.get(stage)!;
    const total = Math.round(b.total * 100) / 100;
    return {
      stage,
      count: b.count,
      total,
      sharePct: totalReceived > 0 ? Math.round((total / totalReceived) * 1000) / 10 : 0,
    };
  });

  const byMethod = Array.from(methodTotals.entries())
    .map(([method, b]) => {
      const total = Math.round(b.total * 100) / 100;
      return {
        method,
        count: b.count,
        total,
        sharePct: totalReceived > 0 ? Math.round((total / totalReceived) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  return {
    totalReceived,
    totalCount: payments.length,
    byStage,
    byMethod,
  };
}

export interface SiteQualityMetrics {
  totalLogs: number;
  wirApprovalPct: number;
  ncrCount: number;
  ncrClosurePct: number;
  drawingsApprovedPct: number;
  contractCompliancePct: number;
  byType: { daily: number; wir: number; rfi: number; ncr: number };
  byStatus: { open: number; approved: number; rejected: number; closed: number };
  drawingStats: { total: number; approved: number; review: number; revision: number };
}

/**
 * Compute engineering QA/QC KPIs for Site Logs (WIR/RFI/NCR), Drawings, and Contractor compliance.
 */
export function buildSiteQualityMetrics(
  siteLogs: SiteLog[],
  drawings: Drawing[],
  contractors: Contractor[],
  todayIso: string = getEgyptDateISO()
): SiteQualityMetrics {
  const byType = {
    daily: siteLogs.filter((l) => l.type === 'daily').length,
    wir: siteLogs.filter((l) => l.type === 'wir').length,
    rfi: siteLogs.filter((l) => l.type === 'rfi').length,
    ncr: siteLogs.filter((l) => l.type === 'ncr').length,
  };
  const byStatus = {
    open: siteLogs.filter((l) => l.status === 'open').length,
    approved: siteLogs.filter((l) => l.status === 'approved').length,
    rejected: siteLogs.filter((l) => l.status === 'rejected').length,
    closed: siteLogs.filter((l) => l.status === 'closed').length,
  };

  const wirLogs = siteLogs.filter((l) => l.type === 'wir');
  const wirPassed = wirLogs.filter((l) => l.status === 'approved' || l.status === 'closed').length;
  const wirApprovalPct = wirLogs.length > 0 ? Math.round((wirPassed / wirLogs.length) * 100) : 100;

  const ncrLogs = siteLogs.filter((l) => l.type === 'ncr');
  const ncrClosed = ncrLogs.filter((l) => l.status === 'closed' || l.status === 'approved').length;
  const ncrClosurePct = ncrLogs.length > 0 ? Math.round((ncrClosed / ncrLogs.length) * 100) : 100;

  const drawingStats = {
    total: drawings.length,
    approved: drawings.filter((d) => d.status === 'approved').length,
    review: drawings.filter((d) => d.status === 'review').length,
    revision: drawings.filter((d) => d.status === 'revision').length,
  };
  const drawingsApprovedPct =
    drawings.length > 0 ? Math.round((drawingStats.approved / drawings.length) * 100) : 100;

  const alertsSummary = evaluateContractorAlerts(contractors, todayIso);
  const totalDeadlines = alertsSummary.alerts.length;
  const compliantDeadlines = alertsSummary.activeCount + alertsSummary.upcomingCount;
  const contractCompliancePct =
    totalDeadlines > 0 ? Math.round((compliantDeadlines / totalDeadlines) * 100) : 100;

  return {
    totalLogs: siteLogs.length,
    wirApprovalPct,
    ncrCount: ncrLogs.length,
    ncrClosurePct,
    drawingsApprovedPct,
    contractCompliancePct,
    byType,
    byStatus,
    drawingStats,
  };
}





