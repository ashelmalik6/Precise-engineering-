import type {
  AppState,
  ConstructionItem,
  Contractor,
  ContractingPhase,
  DrawingDiscipline,
  GeologyZoneProfile,
  PurchaseCategory,
  SecurityAuditLog,
  SecuritySettings,
  SecurityState,
  Shift,
  SystemUser,
  TabId,
} from '../types';
import { getEgyptDateISO } from '../utils/calculations';
import { DEFAULT_WOOD_TIMBER_ITEMS } from './woodworkAndFurnitureData';

export const DEFAULT_COMPANY_LOGO = '/assets/aistudio/1795220973414_8e137219.jpg';

export const DEFAULT_INSTAGRAM_URL = 'https://www.instagram.com/loaihusseindirar/';
export const DEFAULT_MESSENGER_URL = 'https://m.me/loaihusseindirar';

export const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createSampleReceiptSvgDataUrl(opts: {
  title: string;
  subtitle: string;
  refNo: string;
  date: string;
  party: string;
  amountText: string;
  method: string;
  statusText: string;
  accentHex?: string;
}): string {
  const accent = opts.accentHex || '#0f766e';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 820" width="640" height="820">
  <rect width="640" height="820" fill="#f1f5f9"/>
  <rect x="36" y="32" width="568" height="756" rx="18" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  <rect x="36" y="32" width="568" height="122" rx="18" fill="#0b2242"/>
  <rect x="36" y="132" width="568" height="22" fill="#0b2242"/>
  <text x="320" y="84" text-anchor="middle" font-family="Cairo, Inter, Arial, sans-serif" font-weight="800" font-size="25" fill="#ffffff">${escapeXml(opts.title)}</text>
  <text x="320" y="118" text-anchor="middle" font-family="Inter, Cairo, Arial, sans-serif" font-weight="600" font-size="14" fill="#c4cdd5">${escapeXml(opts.subtitle)}</text>

  <rect x="68" y="182" width="504" height="106" rx="12" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
  <text x="320" y="218" text-anchor="middle" font-family="Inter, Cairo, Arial, sans-serif" font-weight="700" font-size="14" fill="#64748b">AMOUNT / EGP NET (ZERO TAX)</text>
  <text x="320" y="264" text-anchor="middle" font-family="Inter, Cairo, Arial, sans-serif" font-weight="900" font-size="34" fill="${accent}">${escapeXml(opts.amountText)}</text>

  <line x1="68" y1="322" x2="572" y2="322" stroke="#e2e8f0" stroke-dasharray="6 6" stroke-width="2"/>

  <text x="80" y="366" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="14" fill="#64748b">Reference / Slip No:</text>
  <text x="560" y="366" text-anchor="end" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="16" fill="#0b2242">${escapeXml(opts.refNo)}</text>
  <line x1="80" y1="386" x2="560" y2="386" stroke="#f1f5f9" stroke-width="1.5"/>

  <text x="80" y="424" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="14" fill="#64748b">Transaction Date:</text>
  <text x="560" y="424" text-anchor="end" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="16" fill="#0b2242">${escapeXml(opts.date)}</text>
  <line x1="80" y1="444" x2="560" y2="444" stroke="#f1f5f9" stroke-width="1.5"/>

  <text x="80" y="482" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="14" fill="#64748b">Party / Account:</text>
  <text x="560" y="482" text-anchor="end" font-family="Cairo, Inter, Arial, sans-serif" font-weight="800" font-size="16" fill="#0b2242">${escapeXml(opts.party)}</text>
  <line x1="80" y1="502" x2="560" y2="502" stroke="#f1f5f9" stroke-width="1.5"/>

  <text x="80" y="540" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="14" fill="#64748b">Method:</text>
  <text x="560" y="540" text-anchor="end" font-family="Cairo, Inter, Arial, sans-serif" font-weight="700" font-size="15" fill="#1e4e8c">${escapeXml(opts.method)}</text>
  <line x1="80" y1="560" x2="560" y2="560" stroke="#f1f5f9" stroke-width="1.5"/>

  <rect x="80" y="592" width="480" height="58" rx="10" fill="#ecfdf5" stroke="#a7f3d0" stroke-width="1.5"/>
  <text x="320" y="628" text-anchor="middle" font-family="Cairo, Inter, Arial, sans-serif" font-weight="800" font-size="16" fill="#047857">${escapeXml(opts.statusText)}</text>

  <g transform="translate(220, 676)">
    <rect x="0" y="0" width="200" height="54" rx="8" fill="none" stroke="#1e4e8c" stroke-width="2" stroke-dasharray="4 3"/>
    <text x="100" y="24" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="12" fill="#1e4e8c">PRECISE ENGINEERING CO.</text>
    <text x="100" y="42" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="11" fill="#64748b">VERIFIED RECEIPT SLIP</text>
  </g>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_PAYMENT_RECEIPT_01 = createSampleReceiptSvgDataUrl({
  title: 'InstaPay / Bank Transfer Slip',
  subtitle: 'Beneficiary: Precise Engineering Co. — Arch. Loai Hussien Dirar',
  refNo: 'IPN-884210',
  date: '2026-01-12',
  party: 'Eng. Karim Abdelrahman',
  amountText: '350,000 EGP',
  method: 'InstaPay Instant Bank Transfer',
  statusText: 'TRANSFERRED & VERIFIED ✓',
  accentHex: '#047857',
});

export const MAK_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 54" width="76" height="24" aria-label="MAK Logo">
  <defs>
    <linearGradient id="makGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f9e39e"/>
      <stop offset="50%" stop-color="#d8a53f"/>
      <stop offset="100%" stop-color="#a87416"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="176" height="50" rx="10" fill="#0b2242" stroke="url(#makGold)" stroke-width="2.5"/>
  <polygon points="24,13 33,27 24,41 15,27" fill="url(#makGold)"/>
  <text x="104" y="36" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="27" letter-spacing="4" fill="url(#makGold)">MAK</text>
</svg>`;

export const DEFAULT_TAB_LABELS: Record<TabId, { ar: string; en: string }> = {
  dashboard: { ar: 'لوحة التحكم', en: 'Dashboard' },
  projects: { ar: 'المشروعات', en: 'Projects' },
  floorplan: { ar: 'التخطيط الداخلي والمقاسات', en: 'Interior Floor Plan' },
  specs: { ar: 'مكتبة الألوان والتشطيبات والكهرباء', en: 'Finishing & Electrical Specs' },
  woodwork: { ar: 'النجارة والأخشاب والأثاث', en: 'Carpentry, Timber & Furniture' },
  drawings: { ar: 'المخططات الهندسية', en: 'Drawings' },
  site: { ar: 'تقارير الموقع WIR', en: 'Site & WIR' },
  expenses: { ar: 'المنصرفات', en: 'Expenses' },
  payments: { ar: 'استلام الدفعيات', en: 'Payments' },
  purchases: { ar: 'المشتريات', en: 'Purchases' },
  labor: { ar: 'العمال والأجور', en: 'Labor & Wages' },
  invoice: { ar: 'الفواتير والمستخلصات', en: 'Invoices A4' },
  items: { ar: 'قاعدة بنود البناء والتشطيبات', en: 'BOQ & Materials DB' },
  contractors: { ar: 'دليل المهندسين', en: 'Directory' },
  search: { ar: 'أسعار السوق والمصانع', en: 'Market & Factories' },
  geology: { ar: 'الجيولوجيا والمناخ والمساعد', en: 'Geology, Climate & AI' },
  reports: { ar: 'التقارير', en: 'Reports' },
  security: { ar: 'الأمان وقفل الشاشة', en: 'Security & Lock' },
};

export const DRAWING_DISCIPLINES: Array<{ id: DrawingDiscipline; ar: string; en: string }> = [
  { id: 'arch', ar: 'معماري (ARCH)', en: 'Architectural (ARCH)' },
  { id: 'str', ar: 'إنشائي (STR)', en: 'Structural (STR)' },
  { id: 'elec', ar: 'كهرباء (ELEC)', en: 'Electrical (ELEC)' },
  { id: 'plumb', ar: 'صحي وسباكة (PLUMB)', en: 'Plumbing (PLUMB)' },
  { id: 'hvac', ar: 'تكييف وتهوية (HVAC)', en: 'HVAC' },
  { id: 'shop', ar: 'رسومات تنفيذية (Shop Drawing)', en: 'Shop Drawing' },
  { id: 'asbuilt', ar: 'رسومات منفذ على الطبيعة (As-Built)', en: 'As-Built' },
  { id: 'permit', ar: 'تراخيص وموافقات', en: 'Permits & Approvals' },
];

export const CONTRACTING_PHASES: Array<{ id: ContractingPhase; ar: string; en: string }> = [
  { id: 'excavation', ar: 'الحفر والإحلال', en: 'Excavation & Backfill' },
  { id: 'structure', ar: 'الهيكل الخرساني', en: 'RC Structure' },
  { id: 'masonry', ar: 'المباني والبياض', en: 'Masonry & Plaster' },
  { id: 'mep_rough', ar: 'تأسيس الكهرباء والسباكة', en: 'MEP Rough-In' },
  { id: 'waterproofing', ar: 'العزل المائي والحراري', en: 'Waterproofing & Insulation' },
  { id: 'finishing', ar: 'التشطيبات النهائية', en: 'Finishing Works' },
  { id: 'handover', ar: 'الاستلام الابتدائي والنهائي', en: 'Testing & Handover' },
];

export const PURCHASE_CATEGORIES: Array<{ id: PurchaseCategory; ar: string; en: string }> = [
  { id: 'steel', ar: 'حديد تسليح', en: 'Rebar Steel' },
  { id: 'cement', ar: 'أسمنت ورمل وسن', en: 'Cement & Aggregates' },
  { id: 'concrete', ar: 'خرسانة جاهزة', en: 'Ready-Mix Concrete' },
  { id: 'blocks', ar: 'طوب ومباني', en: 'Bricks & Blocks' },
  { id: 'mep', ar: 'خامات كهرباء وسباكة', en: 'MEP Materials' },
  { id: 'finishing', ar: 'تشطيبات ودهانات وسيراميك', en: 'Finishing & Paints' },
  { id: 'equipment', ar: 'معدات وإيجارات موقع', en: 'Equipment & Rentals' },
  { id: 'subcontract', ar: 'مقاولون من الباطن', en: 'Subcontractors' },
  { id: 'other', ar: 'مشتريات أخرى', en: 'Other Supplies' },
];

export const EXPENSE_SUBCATS = {
  admin: [
    { id: 'office_rent', ar: 'إيجار ومرافق المكتب الهندسي', en: 'Office Rent & Utilities' },
    { id: 'salaries', ar: 'رواتب إدارية وإشراف', en: 'Admin & Supervision Salaries' },
    { id: 'permits', ar: 'رسوم تراخيص ونقابات ومطبوعات', en: 'Permits, Syndicates & Prints' },
    { id: 'comms', ar: 'اتصالات وإنترنت وبرمجيات هندسية', en: 'Telecom & Engineering Software' },
    { id: 'hospitality', ar: 'ضيافة ونثريات إدارية', en: 'Hospitality & Petty Cash' },
  ],
  operational: [
    { id: 'transport', ar: 'تشوينات ونقل خامات وسولار', en: 'Hauling, Logistics & Fuel' },
    { id: 'site_power', ar: 'كهرباء ومياه مؤقتة ومولدات', en: 'Temporary Site Power & Water' },
    { id: 'scaffolding', ar: 'سقالات وشدات خشبية ومعدنية', en: 'Scaffolding & Formwork' },
    { id: 'safety', ar: 'أمن صناعي ومهمات وقاية', en: 'HSE Safety Gear' },
    { id: 'site_misc', ar: 'نثريات ومصروفات يومية للموقع', en: 'Daily Site Operational Misc' },
  ],
};

export const TRADES = [
  { ar: 'نجار مسلح', en: 'Formwork Carpenter' },
  { ar: 'حداد مسلح', en: 'Steel Fixer' },
  { ar: 'بناء', en: 'Mason' },
  { ar: 'مبيض محارة', en: 'Plasterer' },
  { ar: 'سباك صحي', en: 'Plumber' },
  { ar: 'كهربائي سلسيون', en: 'Electrician' },
  { ar: 'مبلط سيراميك وبورسلين', en: 'Tiler' },
  { ar: 'نقاش ودهانات', en: 'Painter' },
  { ar: 'فني جبس بورد', en: 'Gypsum Technician' },
  { ar: 'فني تكييف', en: 'HVAC Technician' },
  { ar: 'عامل عادي / مساعد', en: 'General Helper' },
  { ar: 'مشرف موقع', en: 'Site Foreman' },
];

export const DEFAULT_SHIFTS: Shift[] = [
  { id: 'sh_day', nameAr: 'وردية نهارية (أساسية)', nameEn: 'Day Shift (Standard)', startTime: '08:00', endTime: '16:00', hours: 8, premiumPct: 0 },
  { id: 'sh_eve', nameAr: 'وردية مسائية (+15%)', nameEn: 'Evening Shift (+15%)', startTime: '16:00', endTime: '00:00', hours: 8, premiumPct: 15 },
  { id: 'sh_night', nameAr: 'وردية ليلية (+25%)', nameEn: 'Night Shift (+25%)', startTime: '00:00', endTime: '08:00', hours: 8, premiumPct: 25 },
];

export const DEFAULT_CATALOG_DATE = '2026-11-29';

export const DEFAULT_ITEMS: ConstructionItem[] = [
  // 1. موان البناء — مسامير وخوابير وعدد ومستهلكات التأسيس
  { id: 'it001', category: 'موان البناء ومسامير', nameAr: 'مسمار صلب أسود 5 سم للتثبيت والنجارة', nameEn: 'Black Hardened Steel Nail 5cm', unit: 'كجم', price: 115, brand: 'مصنع القاهرة للمسامير', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it002', category: 'موان البناء ومسامير', nameAr: 'مسمار نجارة عادي (طول 5 / 7 / 10 سم)', nameEn: 'Common Carpentry Wire Nail (5/7/10cm)', unit: 'كجم', price: 78, brand: 'الوطنية للمسامير', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'أسعار المصنع' },
  { id: 'it035', category: 'موان البناء ومسامير', nameAr: 'مسمار شيش / غرز / مسمار لباد مجلفن', nameEn: 'Finishing Brad / Roofing Nail', unit: 'كجم', price: 98, brand: 'الوطنية للمسامير', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it003', category: 'موان البناء ومسامير', nameAr: 'مسمار برمة مجلفن + فيشر نايلون 6/8/10 مم (علبة 100 قطعة)', nameEn: 'Galvanized Screw + Nylon Wall Plug (Box 100)', unit: 'علبة', price: 145, brand: 'Fischer / تيكسل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it004', category: 'موان البناء ومسامير', nameAr: 'مسمار فولاذ تيكس ذاتي الثقب للألوميتال والجبس (علبة 500)', nameEn: 'Self-Drilling Tek Screw for Gypsum/Alum (500 pcs)', unit: 'علبة', price: 240, brand: 'Hilti / بولت ماستر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'أسعار السوق' },
  { id: 'it005', category: 'موان البناء ومسامير', nameAr: 'خابور أنكور بولت فولاذي تثبيت ثقيل 12×100 مم', nameEn: 'Heavy Duty Sleeve Anchor Bolt 12x100mm', unit: 'قطعة', price: 32, brand: 'Hilti / Fischer', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريدات الشركات' },
  { id: 'it006', category: 'موان البناء ومسامير', nameAr: 'سلك رباط حدادة أسود ملدن مجدول (بالكيلو / لفة 20 كجم)', nameEn: 'Annealed Steel Binding Wire', unit: 'كجم', price: 62, brand: 'مصانع الدلتا للأسلاك', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر المصنع' },
  { id: 'it007', category: 'موان البناء ومسامير', nameAr: 'بسكوت خرسانة بلاستيك غطاء 2.5 / 5 سم (شيكارة 500 قطعة)', nameEn: 'Plastic Rebar Spacer 2.5/5cm (500 pcs Bag)', unit: 'شيكارة', price: 290, brand: 'التيسير للبلاستيك الهندسي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر المصنع' },
  { id: 'it036', category: 'موان البناء ومسامير', nameAr: 'شبك فريسبيكو مجلفن فواصل محارة ومباني (لفة 20 سم × 50م)', nameEn: 'Galvanized Plaster Metal Mesh Lath Roll', unit: 'لفة', price: 360, brand: 'الدلتا للشبك المعدني', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it037', category: 'موان البناء ومسامير', nameAr: 'زاوية فريسبيكو مجلفنة لحماية أركان المحارة (طول 3 متر)', nameEn: 'Galvanized Plaster Corner Bead (3m)', unit: 'عود', price: 48, brand: 'الهدى / سافيتو', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it038', category: 'موان البناء ومسامير', nameAr: 'أسطوانة صاروخ قطع حديد أو رخام وسيراميك (4.5 / 9 بوصة)', nameEn: 'Angle Grinder Cutting Disc (Steel/Diamond)', unit: 'قطعة', price: 95, brand: 'Bosch / كلينجسبور', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it039', category: 'موان البناء ومسامير', nameAr: 'أدوات بناء يدوية (قفة كاوتش / مسطرين / بروة / ميزان مياه)', nameEn: 'Mason Hand Tool Set (Bucket/Trowel/Level)', unit: 'قطعة', price: 145, brand: 'Total / Ingco', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it040', category: 'موان البناء ومسامير', nameAr: 'خيط بناوي وبكرة شد مقاسات + شريط قياس صلب 5 متر', nameEn: 'Mason String Line & 5m Steel Measuring Tape', unit: 'طقم', price: 110, brand: 'Total / Stanley', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },

  // 2. حديد التسليح والأسمنت والجبس والجير (بالموان والشيكارة والطن)
  { id: 'it01', category: 'حديد وأسمنت', nameAr: 'حديد تسليح عز (أطوال ولفائف — B500DWR)', nameEn: 'Ezz Steel Rebar (B500DWR)', unit: 'طن', price: 38500, brand: 'مجموعة حديد عز', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'تسليم أرض المصنع' },
  { id: 'it02', category: 'حديد وأسمنت', nameAr: 'حديد تسليح بشاي / المراكبي / الجارحي', nameEn: 'Beshay / El-Marakby / El-Garhy Steel', unit: 'طن', price: 37800, brand: 'بشاي / المراكبي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'تسليم أرض المصنع' },
  { id: 'it010', category: 'حديد وأسمنت', nameAr: 'شبك حديد ملحوم للأرضيات (8 مم — لوح 2×6 م)', nameEn: 'Welded Wire Mesh 8mm (2x6m Sheet)', unit: 'لوح', price: 1950, brand: 'الحديدية للصناعات', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'أسعار المصنع' },
  { id: 'it011', category: 'حديد وأسمنت', nameAr: 'علب وكمر صاج أسود للكريتال والهياكل المعدنية', nameEn: 'Structural Hollow Steel Sections & Beams', unit: 'طن', price: 43500, brand: 'العز / الكومي ستيل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'أسعار الشركات' },
  { id: 'it03', category: 'حديد وأسمنت', nameAr: 'أسمنت بورتلاندي عادي 42.5N (السويدي / المسلح / لافارج)', nameEn: 'OPC Portland Cement 42.5N (Ton)', unit: 'طن', price: 3150, brand: 'السويدي / لافارج', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'أسعار المصنع' },
  { id: 'it041', category: 'حديد وأسمنت', nameAr: 'شيكارة أسمنت أسود بورتلاندي 50 كجم (تسليم موان)', nameEn: 'Portland Cement 50kg Bag (Retail Supply)', unit: 'شيكارة', price: 165, brand: 'السويدي / المسلح', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it04', category: 'حديد وأسمنت', nameAr: 'أسمنت مقاوم للكبريتات للأساسات (سي ووتر)', nameEn: 'Sulfate Resistant Cement (Ton)', unit: 'طن', price: 3350, brand: 'العامرية / السويس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'أسعار المصنع' },
  { id: 'it05', category: 'حديد وأسمنت', nameAr: 'أسمنت أبيض سوبر سيناء (شيكارة 50 كجم)', nameEn: 'Super Sinai White Cement (50kg Bag)', unit: 'شيكارة', price: 215, brand: 'سوبر سيناء', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it012', category: 'حديد وأسمنت', nameAr: 'جبس معماري ناعم للأعمال والزوايا (شيكارة 40 كجم)', nameEn: 'Architectural Gypsum Plaster (40kg Bag)', unit: 'شيكارة', price: 95, brand: 'نجمة سيناء', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it042', category: 'حديد وأسمنت', nameAr: 'جير مطفي لأعمال البياض والمونة (شيكارة 40 كجم)', nameEn: 'Hydrated Building Lime (40kg Bag)', unit: 'شيكارة', price: 65, brand: 'جير طرة / السويس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it043', category: 'حديد وأسمنت', nameAr: 'مونة جاهزة جافة للمباني والمحارة (شيكارة 50 كجم)', nameEn: 'Pre-Mixed Dry Mortar Bag (50kg)', unit: 'شيكارة', price: 125, brand: 'سافيتو / سيمكس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },

  // 3. رمل وسن وزلط وطوب (بالمتر والمقطورة والشيكارة)
  { id: 'it09', category: 'رمل وسن وطوب', nameAr: 'رمل حرش نظيف خالي من الأملاح للمباني والمحارة', nameEn: 'Washed Coarse Salt-Free Sand', unit: 'م3', price: 195, brand: 'محاجر العبور / أكتوبر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد موقع' },
  { id: 'it044', category: 'رمل وسن وطوب', nameAr: 'شيكارة رمل أو سن معبأة للطوارئ والترميمات (موان)', nameEn: 'Bagged Sand / Aggregate Pack (40kg)', unit: 'شيكارة', price: 22, brand: 'موان البناء', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it10', category: 'رمل وسن وطوب', nameAr: 'سن دولوميت مدرج (مقاس 1 أو 2)', nameEn: 'Graded Dolomite Aggregate (Size 1/2)', unit: 'م3', price: 340, brand: 'محاجر السويس / عتاقة', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد موقع' },
  { id: 'it013', category: 'رمل وسن وطوب', nameAr: 'زلط فينو مغسول للأرضيات والخرسانات', nameEn: 'Washed Fine Gravel Aggregate', unit: 'م3', price: 360, brand: 'توريدات المحاجر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد موقع' },
  { id: 'it11', category: 'رمل وسن وطوب', nameAr: 'طوب أحمر طفلي مثقب (24×11×6 سم)', nameEn: 'Perforated Red Clay Bricks (24x11x6cm)', unit: 'ألف طوبة', price: 2100, brand: 'مصانع طوب الصف', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر التوريد' },
  { id: 'it12', category: 'رمل وسن وطوب', nameAr: 'طوب أسمنتي مصمت للأساسات وقواطيع السباكة', nameEn: 'Solid Cement Bricks', unit: 'ألف طوبة', price: 2350, brand: 'المتحدة للطوب الأسمنتي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر المصنع' },
  { id: 'it014', category: 'رمل وسن وطوب', nameAr: 'بلوك خفيف عازل للحرارة والصوت (60×20×20 سم)', nameEn: 'AAC Lightweight Insulated Block (60x20x20)', unit: 'م3', price: 1750, brand: 'سيبوركس / لافارج بلوك', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر المصنع' },
  { id: 'it045', category: 'رمل وسن وطوب', nameAr: 'طوب زجاجي ديكوري شفاف أو مثلج 19×19×8 سم', nameEn: 'Decorative Glass Block 19x19x8cm', unit: 'قطعة', price: 145, brand: 'موان التشطيب', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },

  // 4. الخرسانة الجاهزة وأعمال الحفر والهيكل والمحارة
  { id: 'it015', category: 'خرسانة جاهزة', nameAr: 'خرسانة عادية للنظافة إجهاد 200 كجم/سم2 (C20)', nameEn: 'Plain Blinding Ready-Mix Concrete C20', unit: 'م3', price: 1620, brand: 'CEMEX / لافارج', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر المحطة' },
  { id: 'it06', category: 'خرسانة جاهزة', nameAr: 'خرسانة جاهزة إجهاد 250 كجم/سم2 (C25)', nameEn: 'Ready-Mix Concrete C25', unit: 'م3', price: 1850, brand: 'CEMEX / لافارج / السويس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر المحطة' },
  { id: 'it07', category: 'خرسانة جاهزة', nameAr: 'خرسانة جاهزة إجهاد 300 كجم/سم2 (C30)', nameEn: 'Ready-Mix Concrete C30', unit: 'م3', price: 2050, brand: 'CEMEX / لافارج', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر المحطة' },
  { id: 'it08', category: 'خرسانة جاهزة', nameAr: 'خرسانة جاهزة إجهاد 350 كجم/سم2 + مضخة + إضافات', nameEn: 'Ready-Mix Concrete C35 + Pump + Admixtures', unit: 'م3', price: 2350, brand: 'CEMEX / أسيك', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'شامل المضخة' },
  { id: 'it13', category: 'أعمال حفر وهيكل', nameAr: 'أعمال حفر في تربة متماسكة ونقل ناتج الحفر', nameEn: 'Excavation & Cart Away (Cohesive Soil)', unit: 'م3', price: 160, brand: 'معدات الحفر الميكانيكي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر تنفيذ' },
  { id: 'it016', category: 'أعمال حفر وهيكل', nameAr: 'توريد وردم تربة إحلال (زلط + رمل 2:1) مع الدمك بالهراس', nameEn: 'Engineered Backfill Replacement (2:1) + Compaction', unit: 'م3', price: 325, brand: 'توريد ودمك معتمد', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر تنفيذ' },
  { id: 'it14', category: 'أعمال حفر وهيكل', nameAr: 'مصنعية نجارة وحدادة وصب خرسانة مسلحة', nameEn: 'RC Structure Labor (Formwork+Steel+Pour)', unit: 'م3', price: 1150, brand: 'مصنعيات موقع معتمدة', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'سعر مصنعية' },
  { id: 'it15', category: 'مباني ومحارة', nameAr: 'مباني طوب طفلي سمك نصف طوبة (مونة ومصنعية)', nameEn: 'Half-Brick Masonry Supply & Install', unit: 'م2', price: 295, brand: 'تنفيذ معماري', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it16', category: 'مباني ومحارة', nameAr: 'بياض محارة داخلي طرطشة وبؤج وأوتار وزوايا فريسبيكو', nameEn: 'Interior Cement Plastering (Guides & Beads)', unit: 'م2', price: 165, brand: 'تنفيذ معماري', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'مونة ومصنعية' },

  // 5. موان العزل وكيماويات البناء ولصق البلاط
  { id: 'it017', category: 'عزل وكيماويات بناء', nameAr: 'أديبوند 65 رابط للخرسانة والمونة (جركن 5 كجم)', nameEn: 'Adibond 65 SBR Concrete Bonding Agent (5kg)', unit: 'جركن', price: 820, brand: 'CMB كيماويات البناء', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it046', category: 'عزل وكيماويات بناء', nameAr: 'سيكا لاتكس رابط خرسانة وإضافات مونة (جركن 5 كجم)', nameEn: 'SikaLatex Bonding Agent & Admixture (5kg)', unit: 'جركن', price: 960, brand: 'Sika سيكا', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it047', category: 'عزل وكيماويات بناء', nameAr: 'جراوت غير قابل للانكماش للتزريع والقواعد (شيكارة 25 كجم)', nameEn: 'SikaGrout Non-Shrink Grout (25kg Bag)', unit: 'شيكارة', price: 480, brand: 'Sika / CMB', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريدات الشركات' },
  { id: 'it048', category: 'عزل وكيماويات بناء', nameAr: 'فوم بولي يوريثان رش لملء الفواصل والأبواب (عبوة 750 مل)', nameEn: 'Expanding Polyurethane Gap Filler Foam (750ml)', unit: 'عبوة', price: 240, brand: 'SikaBoom / Soudal', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it009', category: 'عزل وكيماويات بناء', nameAr: 'سيليكون عظم / ألوميتال مضاد للفطريات (أنبوبة 300 مل)', nameEn: 'Neutral Anti-Fungus Silicone Sealant (300ml)', unit: 'أنبوبة', price: 135, brand: 'SikaSeal / Wacker', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it018', category: 'عزل وكيماويات بناء', nameAr: 'عزل بيتومين على البارد للأساسات (بستلة 15 كجم)', nameEn: 'Cold Bitumen Waterproofing Emulsion (15kg)', unit: 'بستلة', price: 940, brand: 'أنسومات / Sika', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان البناء' },
  { id: 'it17', category: 'عزل وكيماويات بناء', nameAr: 'عزل مائي بيتوميني لفائف ممبرين 4 مم + برايمر', nameEn: '4mm Bituminous Membrane Waterproofing + Primer', unit: 'م2', price: 245, brand: 'أنسومات / بيتومود', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it18', category: 'عزل وكيماويات بناء', nameAr: 'عزل حمامات ومطابخ أسمنتي مرن (سيكا توب سيل 107)', nameEn: 'SikaTop Seal 107 Wet Area Waterproofing', unit: 'م2', price: 280, brand: 'Sika', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it19', category: 'عزل وكيماويات بناء', nameAr: 'عزل حراري ألواح فوم أزرق كثافة 32 (5 سم)', nameEn: 'XPS Thermal Foam Board 5cm (32kg/m3)', unit: 'م2', price: 220, brand: 'أدرا فوم / سافيتو', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it019', category: 'عزل وكيماويات بناء', nameAr: 'مونة لصق سيراميك وبورسلين عالية المرونة (شيكارة 25 كجم)', nameEn: 'SikaCeram High-Flex Tile Adhesive (25kg)', unit: 'شيكارة', price: 265, brand: 'Sika / CMB', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it049', category: 'عزل وكيماويات بناء', nameAr: 'سقية معجون فواصل سيراميك وبورسلين ملونة (شيكارة 5 كجم)', nameEn: 'Colored Tile Grout Filler (5kg Bag)', unit: 'شيكارة', price: 145, brand: 'CMB / Sika / سافيتو', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it050', category: 'عزل وكيماويات بناء', nameAr: 'صلايب فواصل بلاط 1.5/2/3 مم + كلبسات تسوية البورسلين (كيس 100)', nameEn: 'Tile Spacers & Leveling Clips (100 pcs Bag)', unit: 'كيس', price: 75, brand: 'موان التشطيب', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },

  // 6. موان الأدوات الصحية والسباكة — كافة أصناف الموانات الصحية
  { id: 'it051', category: 'موان أدوات صحية وسباكة', nameAr: 'شريط تيفلون سباكة معتمد 12 / 19 مم + كتان ومادة عزل', nameEn: 'PTFE Plumber Teflon Tape + Hemp Thread Seal', unit: 'قطعة', price: 25, brand: 'تيكسل / موان الصحي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it052', category: 'موان أدوات صحية وسباكة', nameAr: 'غراء لحام مواسير PVC تانجيت / كيمابوكسي (علبة 250 جم)', nameEn: 'PVC Solvent Cement Glue (250g Can)', unit: 'علبة', price: 165, brand: 'Tangit / CMB', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it053', category: 'موان أدوات صحية وسباكة', nameAr: 'ماسورة تغذية PPR بولي بروبلين 1/2 بوصة (20 مم)', nameEn: 'PPR Water Supply Pipe 20mm (1/2")', unit: 'م.ط', price: 58, brand: 'باننجر / بي آر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it020', category: 'موان أدوات صحية وسباكة', nameAr: 'ماسورة تغذية PPR بولي بروبلين 3/4 بوصة (25 مم)', nameEn: 'PPR Water Supply Pipe 25mm (3/4")', unit: 'م.ط', price: 78, brand: 'باننجر / بي آر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it054', category: 'موان أدوات صحية وسباكة', nameAr: 'ماسورة تغذية PPR صاعد 1 بوصة (32 مم)', nameEn: 'PPR Riser Pipe 32mm (1")', unit: 'م.ط', price: 128, brand: 'باننجر / بي آر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it022', category: 'موان أدوات صحية وسباكة', nameAr: 'جلبة / كوع 90° / تيه لحام حراري PPR (20 أو 25 مم)', nameEn: 'PPR Elbow / Tee / Socket Fitting 20-25mm', unit: 'قطعة', price: 28, brand: 'باننجر / بي آر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it055', category: 'موان أدوات صحية وسباكة', nameAr: 'كوع أو تيه بسن نحاس داخلي/خارجي PPR (1/2 أو 3/4 بوصة)', nameEn: 'PPR Brass Thread Elbow / Tee (1/2" or 3/4")', unit: 'قطعة', price: 125, brand: 'باننجر / بي آر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it056', category: 'موان أدوات صحية وسباكة', nameAr: 'لاكور نحاس تجميع PPR + طبة اختبار ضغط 1/2 بوصة', nameEn: 'PPR Brass Union Coupling + Test Plug', unit: 'قطعة', price: 195, brand: 'BR / باننجر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it021', category: 'موان أدوات صحية وسباكة', nameAr: 'محبس دفن بقلب نحاس ألماني 3/4 بوصة + وش كروم', nameEn: 'Concealed Brass Core Valve 3/4" + Chrome Plate', unit: 'قطعة', price: 460, brand: 'BR / باننجر', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it057', category: 'موان أدوات صحية وسباكة', nameAr: 'محبس زاوية ستانلس / كروم 1/2 بوصة للحوض والسيفون والشطاف', nameEn: 'Chrome Angle Stop Valve 1/2" (Basin/WC)', unit: 'قطعة', price: 175, brand: 'Grohe / ساس / إيطالي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it058', category: 'موان أدوات صحية وسباكة', nameAr: 'لي تغذية مياه مرن ستانلس مضفر (40 / 50 / 60 سم)', nameEn: 'Braided Stainless Steel Flexible Hose (50cm)', unit: 'قطعة', price: 95, brand: 'إسباني / إيطالي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it059', category: 'موان أدوات صحية وسباكة', nameAr: 'ماسورة صرف uPVC معتمدة 1.5 أو 2 بوصة (50 مم)', nameEn: 'uPVC Drainage Pipe 1.5" / 2" (50mm)', unit: 'م.ط', price: 82, brand: 'سمارت هوم / كاسيل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it21', category: 'موان أدوات صحية وسباكة', nameAr: 'ماسورة صرف uPVC معتمدة 4 بوصة (110 مم)', nameEn: '4" uPVC Drainage Pipe (110mm)', unit: 'م.ط', price: 145, brand: 'سمارت هوم / كاسيل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it060', category: 'موان أدوات صحية وسباكة', nameAr: 'كوع صرف / مشترك واي (Y) / بباب كشف / رداد uPVC 4 بوصة', nameEn: 'uPVC 4" Elbow / Y-Tee / Cleanout / Non-Return Valve', unit: 'قطعة', price: 135, brand: 'سمارت هوم / كاسيل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it061', category: 'موان أدوات صحية وسباكة', nameAr: 'سيفون أرضية (بيبة) ستانلس 15×15 بمخرجين أو 3 مداخل + جرجوري حوض', nameEn: 'Stainless Floor Drain Gully Trap 15x15 + Basin Trap', unit: 'قطعة', price: 245, brand: 'سمارت هوم / رويال', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it062', category: 'موان أدوات صحية وسباكة', nameAr: 'طقم شطاف خارجي ستانلس بالخرطوم والحامل + فلوكة تثبيت قاعدة', nameEn: 'Stainless Shattaf Bidet Spray Kit + WC Fixing Bolts', unit: 'طقم', price: 380, brand: 'جروهي / تيكسل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان أدوات صحية' },
  { id: 'it063', category: 'موان أدوات صحية وسباكة', nameAr: 'خلاط حوض وش شجرة كروم قلب سيراميك (ضمان 5 سنوات)', nameEn: 'Single-Lever Chrome Basin Mixer Tap', unit: 'قطعة', price: 2450, brand: 'Grohe / Ideal Standard', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'معارض وموان الصحي' },
  { id: 'it064', category: 'موان أدوات صحية وسباكة', nameAr: 'خلاط بانيو / دش هاند ميكسر + سماعة وعامود دش', nameEn: 'Bath & Shower Wall Mixer Set + Handshower', unit: 'طقم', price: 4200, brand: 'Grohe / Ideal Standard', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'معارض وموان الصحي' },
  { id: 'it065', category: 'موان أدوات صحية وسباكة', nameAr: 'حوض مطبخ ستانلس 304 حلة عميقة + خلاط مطبخ مرن + صرف', nameEn: 'Stainless 304 Kitchen Sink + Pull-Out Mixer + Drain', unit: 'طقم', price: 5400, brand: 'Fratelli / Franke', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'معارض وموان الصحي' },
  { id: 'it066', category: 'موان أدوات صحية وسباكة', nameAr: 'صندوق طرد دفن جروهي / جيبريت + قاعدة تواليت معلقة', nameEn: 'Concealed WC Cistern Frame + Wall-Hung Toilet', unit: 'طقم', price: 14800, brand: 'Grohe / Geberit + Duravit', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'معارض وموان الصحي' },
  { id: 'it067', category: 'موان أدوات صحية وسباكة', nameAr: 'سخان مياه كهرباء / غاز 50 لتر + موتور مياه 1 حصان بالبالونة', nameEn: '50L Water Heater + 1HP Booster Water Pump', unit: 'قطعة', price: 7800, brand: 'Ariston / Calpeda', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توكيل وموان الصحي' },
  { id: 'it20', category: 'موان أدوات صحية وسباكة', nameAr: 'تأسيس سباكة حمام كامل مواسير PPR وصرف uPVC + اختبار ضغط', nameEn: 'Full Bathroom PPR & Drainage Rough-In + Pressure Test', unit: 'مقطوعية', price: 11500, brand: 'باننجر + كاسيل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد ومصنعية' },
  { id: 'it023', category: 'موان أدوات صحية وسباكة', nameAr: 'طقم حمام كامل بالخلاطات والصندوق الدفن (ديورافيت / جروهي)', nameEn: 'Sanitary Set + Concealed Cistern & Mixers', unit: 'طقم', price: 26500, brand: 'Duravit / Grohe', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد معارض' },

  // 7. موان الكهرباء والكابلات والمفاتيح والإضاءة
  { id: 'it068', category: 'موان كهرباء وإضاءة', nameAr: 'شريط لحام كهرباء عازل PVC + أفيز بلاستيك ربط كابلات (كيس 100)', nameEn: 'PVC Electrical Insulation Tape + Cable Ties (100 pcs)', unit: 'طقم', price: 65, brand: '3M / السويدي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الكهرباء' },
  { id: 'it024', category: 'موان كهرباء وإضاءة', nameAr: 'خرطوم كهرباء مرن مقاوم للكسر 16 / 23 مم (لفة 50م)', nameEn: 'Flexible Conduit Pipe 16/23mm (50m Roll)', unit: 'لفة', price: 320, brand: 'علاء الدين / السويسي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الكهرباء' },
  { id: 'it025', category: 'موان كهرباء وإضاءة', nameAr: 'علبة ماجيك كهرباء غاطس + علبة بواط تجميع 10×10', nameEn: 'Flush Magic Box + Junction Box 10x10', unit: 'قطعة', price: 34, brand: 'BTicino / فينوس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الكهرباء' },
  { id: 'it069', category: 'موان كهرباء وإضاءة', nameAr: 'لقمة مفتاح كهرباء / بريزة بشاسيه ووش كامل (أبيض / سيلفر / أسود)', nameEn: 'Modular Wall Switch / Power Socket + Frame & Plate', unit: 'قطعة', price: 115, brand: 'Venus / BTicino / Schneider', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it070', category: 'موان كهرباء وإضاءة', nameAr: 'مفتاح تكييف 32 أمبير بمؤشر مضيء + شاسيه ووش', nameEn: '32A Double-Pole AC Switch with Neon Indicator', unit: 'قطعة', price: 265, brand: 'Schneider / Venus', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it026', category: 'موان كهرباء وإضاءة', nameAr: 'سلك كهرباء نحاس السويدي معتمد 1.5 مم (لفة 100م)', nameEn: 'El-Sewedy 1.5mm Copper Wire (100m)', unit: 'لفة', price: 1240, brand: 'السويدي للكابلات', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'قائمة الشركة' },
  { id: 'it071', category: 'موان كهرباء وإضاءة', nameAr: 'سلك كهرباء نحاس السويدي معتمد 2.5 مم (لفة 100م)', nameEn: 'El-Sewedy 2.5mm Copper Wire (100m)', unit: 'لفة', price: 1920, brand: 'السويدي للكابلات', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'قائمة الشركة' },
  { id: 'it22', category: 'موان كهرباء وإضاءة', nameAr: 'سلك كهرباء نحاس السويدي معتمد 3 مم (لفة 100م)', nameEn: 'El-Sewedy 3mm Copper Cable (100m)', unit: 'لفة', price: 2250, brand: 'السويدي للكابلات', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'قائمة الشركة' },
  { id: 'it23', category: 'موان كهرباء وإضاءة', nameAr: 'سلك كهرباء نحاس السويدي معتمد 4 مم (لفة 100م)', nameEn: 'El-Sewedy 4mm Copper Cable (100m)', unit: 'لفة', price: 2950, brand: 'السويدي للكابلات', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'قائمة الشركة' },
  { id: 'it072', category: 'موان كهرباء وإضاءة', nameAr: 'كابل شبكة إنترنت CAT6 / كابل دش RG6 نحاس صافي (لفة 100م)', nameEn: 'CAT6 Data / RG6 Coaxial Copper Cable (100m)', unit: 'لفة', price: 1450, brand: 'السويدي / Belden', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الكهرباء' },
  { id: 'it027', category: 'موان كهرباء وإضاءة', nameAr: 'كابل صاعد مسلح 4×16 مم نحاس السويدي', nameEn: 'Armored Power Cable 4x16mm Copper', unit: 'م.ط', price: 1180, brand: 'السويدي للكابلات', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'قائمة الشركة' },
  { id: 'it028', category: 'موان كهرباء وإضاءة', nameAr: 'قاطع أوتوماتيك أحادي 16/25/32 أمبير (شنايدر / ABB)', nameEn: 'MCB Circuit Breaker 16-32A (Schneider/ABB)', unit: 'قطعة', price: 290, brand: 'Schneider / ABB', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توكيل معتمد' },
  { id: 'it073', category: 'موان كهرباء وإضاءة', nameAr: 'قاطع أمان مانع تسرب أرضي (Earth Leakage 40A 30mA)', nameEn: 'RCCB Earth Leakage Circuit Breaker 40A', unit: 'قطعة', price: 1850, brand: 'Schneider / ABB', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توكيل معتمد' },
  { id: 'it24', category: 'موان كهرباء وإضاءة', nameAr: 'تأسيس نقطة كهرباء كاملة (خراطيم + علب + سلك السويدي)', nameEn: 'Electrical Point Rough-In (El-Sewedy)', unit: 'نقطة', price: 480, brand: 'السويدي + علاء الدين', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it25', category: 'موان كهرباء وإضاءة', nameAr: 'لوحة توزيع كهرباء 18 خط (فينوس / شنايدر)', nameEn: '18-Way Distribution Board (Schneider)', unit: 'عدد', price: 4850, brand: 'Schneider Electric', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توكيل معتمد' },
  { id: 'it029', category: 'موان كهرباء وإضاءة', nameAr: 'سبوت لايت LED فريم غاطس 7/9 وات إضاءة دافئة / كول', nameEn: 'Recessed LED Downlight Spot 7/9W', unit: 'قطعة', price: 185, brand: 'Philips / فينوس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الإضاءة' },
  { id: 'it074', category: 'موان كهرباء وإضاءة', nameAr: 'بروفايل ليد ألومنيوم غاطس/بارز + شريط ليد + ترانس (متر)', nameEn: 'Aluminum LED Profile + Strip + Driver (per m)', unit: 'م.ط', price: 320, brand: 'فينوس / سيريوس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الإضاءة' },

  // 8. موان التشطيب — الدهانات وأدوات النقاشة والجبس بورد وإكسسواراته
  { id: 'it075', category: 'موان تشطيب ودهانات وجبس', nameAr: 'ورق صنفرة حوائط وأخشاب (مقاس 80 / 120 / 220) + مشمع تغطية', nameEn: 'Abrasive Sandpaper Sheets + Floor Protection Film', unit: 'مجموعة', price: 85, brand: 'موان التشطيب', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it076', category: 'موان تشطيب ودهانات وجبس', nameAr: 'رولة دهان قطيفة/ميكروفايبر + فرشاة + تيب ورق ماسكينج', nameEn: 'Paint Roller + Brush + Masking Tape Set', unit: 'طقم', price: 165, brand: 'أطلس / موان الدهانات', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it077', category: 'موان تشطيب ودهانات وجبس', nameAr: 'سيلر مائي عازل لتأسيس الحوائط قبل المعجون (بستلة 15 كجم)', nameEn: 'Acrylic Water-Based Wall Primer Sealer (15kg)', unit: 'بستلة', price: 980, brand: 'Jotun / GLC / سايبس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it031', category: 'موان تشطيب ودهانات وجبس', nameAr: 'بستلة معجون دايتون / جوتن ستوكو داخلي (15 كجم)', nameEn: 'Interior Acrylic Wall Putty Bucket (15kg)', unit: 'بستلة', price: 590, brand: 'Jotun / GLC', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it032', category: 'موان تشطيب ودهانات وجبس', nameAr: 'جالون بلاستيك جوتن فينوماستيك ربع لمعة / مط (10 لتر)', nameEn: 'Jotun Fenomastic Hygiene Emulsion (10L)', unit: 'بستلة', price: 2450, brand: 'Jotun جوتن', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'قائمة الوكيل' },
  { id: 'it078', category: 'موان تشطيب ودهانات وجبس', nameAr: 'بوية لاكيه لامع/مط للأبواب والكريتال + جالون تنر + سنفرة', nameEn: 'Synthetic Enamel Lacquer Paint + Thinner', unit: 'جالون', price: 480, brand: 'GLC / باكين', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it29', category: 'موان تشطيب ودهانات وجبس', nameAr: 'أعمال دهانات بلاستيك جوتن (سيلر + 3 سكينة معجون + وشين)', nameEn: 'Jotun Interior Painting System (Full)', unit: 'م2', price: 185, brand: 'Jotun جوتن', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتنفيذ' },
  { id: 'it079', category: 'موان تشطيب ودهانات وجبس', nameAr: 'لوح جبس بورد كناوف أبيض 12.5 مم / أخضر مقاوم للرطوبة (1.2×2.4م)', nameEn: 'Knauf Gypsum Board Sheet (White/Moisture Green)', unit: 'لوح', price: 325, brand: 'Knauf كناوف', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الجبس' },
  { id: 'it080', category: 'موان تشطيب ودهانات وجبس', nameAr: 'صاج جبس بورد سي وأوميجا وزاوية L 0.4 مم (عود 3 متر)', nameEn: 'Galvanized Furring Channel / Stud / L-Angle (3m)', unit: 'عود', price: 115, brand: 'كناوف / الأمل ستيل', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الجبس' },
  { id: 'it008', category: 'موان تشطيب ودهانات وجبس', nameAr: 'شريط فايبر لحام فواصل الجبس بورد (لفة 90م) + معجون فواصل', nameEn: 'Fiberglass Drywall Joint Mesh Tape (90m) + Compound', unit: 'لفة', price: 85, brand: 'Knauf / سايبس', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان الجبس' },
  { id: 'it30', category: 'موان تشطيب ودهانات وجبس', nameAr: 'توريد وتركيب أسقف جبس بورد كناوف (أبيض / أخضر)', nameEn: 'Knauf Gypsum Board False Ceiling', unit: 'م2', price: 430, brand: 'Knauf كناوف', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },

  // 9. أرضيات ورخام ونجارة وألوميتال وتكييف واستشارات
  { id: 'it26', category: 'أرضيات وتشطيبات', nameAr: 'توريد وتركيب بورسلين قطع ليزر 60×120 فرز أول', nameEn: 'Laser-Cut Porcelain 60x120 Supply & Fix', unit: 'م2', price: 890, brand: 'كليوباترا / رويال / إينوفا', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it27', category: 'أرضيات وتشطيبات', nameAr: 'توريد وتركيب سيراميك حوائط وأرضيات كليوباترا فرز أول', nameEn: 'Cleopatra Ceramic Tiles Grade A', unit: 'م2', price: 540, brand: 'سيراميكا كليوباترا', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it28', category: 'أرضيات وتشطيبات', nameAr: 'توريد وتركيب رخام جلالة فص للسلالم والمداخل', nameEn: 'Galala Marble Stairs & Cladding', unit: 'م2', price: 1350, brand: 'مصانع شق الثعبان للرخام', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it030', category: 'أرضيات وتشطيبات', nameAr: 'رخام / جرانيت جاندولا أو نيو حلايب كونتر مطابخ', nameEn: 'Kitchen Countertop Granite (Gandola / Halayeb)', unit: 'م.ط', price: 1850, brand: 'ورش الرخام والجرانيت', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it081', category: 'ألوميتال ونجارة', nameAr: 'كالون باب كمبيوتر بالكبش + طقم أوكرة ومقبض + مفصلات ستانلس', nameEn: 'Door Lock Cylinder + Handle Set + 3 SS Hinges', unit: 'طقم', price: 950, brand: 'الأهرام / إيطالي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'موان التشطيب' },
  { id: 'it31', category: 'ألوميتال ونجارة', nameAr: 'شبابيك ألوميتال قطاع PS كبير دبل جلاس عازل للصوت', nameEn: 'PS Heavy Aluminum Double-Glazed Windows', unit: 'م2', price: 4650, brand: 'الأهرام / شريف علي حسن', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it32', category: 'ألوميتال ونجارة', nameAr: 'توريد وتركيب باب خشب قشرة أرو بالحلق والبرور والدهان', nameEn: 'Oak Veneer Wooden Door + Frame & Polish', unit: 'عدد', price: 8900, brand: 'نجارة هندسية مخصصة', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it33', category: 'تكييف', nameAr: 'تأسيس مواسير نحاس تكييف جنوب أفريقي + صرف + عزل أرمفليكس', nameEn: 'HVAC Copper Piping, Drain & Armaflex Pre-Install', unit: 'م.ط', price: 680, brand: 'مكسيم / جنوب أفريقي', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'توريد وتركيب' },
  { id: 'it34', category: 'استشارات وإشراف', nameAr: 'تصميم معماري وإنشائي وإشراف هندسي تنفيذي متكامل', nameEn: 'Full Architectural Design & Site Supervision', unit: 'م2', price: 320, brand: 'Precise Engineering Co.', updatedAt: DEFAULT_CATALOG_DATE, priceSource: 'تسعير المكتب' },
];

export const GEOLOGY_ZONES: GeologyZoneProfile[] = [
  {
    id: 'new_cairo',
    nameAr: 'القاهرة الجديدة — التجمع الخامس',
    nameEn: 'New Cairo — Fifth Settlement',
    lat: 30.0074,
    lon: 31.4913,
    soilTypeAr: 'حجر جيري متشقق وطبقات رملية متماسكة مع تداخلات طفلية',
    soilTypeEn: 'Fractured Limestone & Dense Silty Sand with Marl Interbeds',
    bearingCapacityKpa: '200 – 320 kN/m²',
    groundwaterDepthAr: 'عميقة (> 12 متر)',
    groundwaterDepthEn: 'Deep (> 12 m)',
    sulfateClass: 'Class 1–2 (Low to Moderate)',
    recommendedCementAr: 'أسمنت بورتلاندي عادي (42.5N) أو مقاوم للكبريتات عند وجود رطوبة موضعية',
    recommendedCementEn: 'OPC 42.5N (SRC advised if localized moisture/marl swelling exists)',
    foundationSystemAr: 'قواعد منفصلة أو لبشة مسلحة للأدوار المتعددة مع إحلال 1.0–1.5م في مناطق الطفل',
    foundationSystemEn: 'Isolated footings or RC raft; 1.0–1.5m engineered backfill where marl swells',
    shoringNoteAr: 'فحص الشقوق الجيرية قبل الحفر العميق بالبدرومات واستخدام سند جوانب عند الجوار القريب.',
    shoringNoteEn: 'Inspect limestone fissures prior to basement excavation; use shoring near adjacent plots.',
  },
  {
    id: 'sheikh_zayed',
    nameAr: 'الشيخ زايد ومدينة 6 أكتوبر',
    nameEn: 'Sheikh Zayed & 6th of October',
    lat: 30.0156,
    lon: 30.9718,
    soilTypeAr: 'تربة رملية زلطية متماسكة وطفل صخري متوسّط الصلابة',
    soilTypeEn: 'Dense Gravelly Sand & Moderately Hard Shale/Sandstone',
    bearingCapacityKpa: '180 – 260 kN/m²',
    groundwaterDepthAr: 'عميقة (> 15 متر)',
    groundwaterDepthEn: 'Deep (> 15 m)',
    sulfateClass: 'Class 1 (Low)',
    recommendedCementAr: 'أسمنت بورتلاندي عادي 42.5N مع عزل بيتوميني بارد للأساسات',
    recommendedCementEn: 'OPC 42.5N with cold-applied bitumen waterproofing on substructures',
    foundationSystemAr: 'قواعد منفصلة مرتبطة بسملات جاسئة مع دمك تربة الإحلال على طبقات 25 سم',
    foundationSystemEn: 'Isolated footings tied with rigid ground beams; 25cm compacted replacement lifts',
    shoringNoteAr: 'الالتزام باختبار التضخم (Swelling Test) عند ظهور طبقات طفلة في جسات التربة.',
    shoringNoteEn: 'Run free-swell laboratory check whenever clayey shale seams appear in boreholes.',
  },
  {
    id: 'new_capital',
    nameAr: 'العاصمة الإدارية الجديدة',
    nameEn: 'New Administrative Capital',
    lat: 30.0169,
    lon: 31.7445,
    soilTypeAr: 'صخر جيري وبازلتي عالي التحمل مع طبقات رمل متدرج',
    soilTypeEn: 'High-Strength Limestone/Basalt Rock & Graded Dense Sand',
    bearingCapacityKpa: '280 – 450 kN/m²',
    groundwaterDepthAr: 'عميقة جداً (> 20 متر)',
    groundwaterDepthEn: 'Very Deep (> 20 m)',
    sulfateClass: 'Class 1–2',
    recommendedCementAr: 'أسمنت بورتلاندي عادي C30/C35 للأساسات مع معالجة حرارية صيفاً',
    recommendedCementEn: 'OPC C30/C35 structural mix with summer hot-weather curing protocols',
    foundationSystemAr: 'قواعد منفصلة أو لبشة على الصخر السليم بعد النظافة بخرسانة عادية 10–15 سم',
    foundationSystemEn: 'Footings or mat directly on sound rock over 10–15cm blinding concrete',
    shoringNoteAr: 'الحفر بالجاك همر الصخري يتطلب مراقبة اهتزازات المنشآت المجاورة.',
    shoringNoteEn: 'Rock breaking requires vibration monitoring near completed adjacent structures.',
  },
  {
    id: 'north_coast',
    nameAr: 'الساحل الشمالي والإسكندرية',
    nameEn: 'North Coast & Alexandria',
    lat: 31.0117,
    lon: 28.4316,
    soilTypeAr: 'تربة رملية كربوناتية ساحلية (أوليتية) ومياه جوفية قريبة',
    soilTypeEn: 'Coastal Calcareous / Oolitic Sand with Shallow Saline Water Table',
    bearingCapacityKpa: '120 – 190 kN/m²',
    groundwaterDepthAr: 'سطحية (1.5 – 4.0 متر)',
    groundwaterDepthEn: 'Shallow (1.5 – 4.0 m)',
    sulfateClass: 'Class 3–4 (Severe Marine Chloride & Sulfate)',
    recommendedCementAr: 'أسمنت مقاوم للكبريتات (سي ووتر) + إضافات تقليل نفاذية Sika + حديد إيبوكسي عند الضرورة',
    recommendedCementEn: 'Sulfate-Resistant Cement (SRC) + permeability reducer; 7.5cm concrete cover',
    foundationSystemAr: 'لبشة مسلحة أو خوازيق إرتكاز مع نظام نزح مياه جوفية (Wellpoint Dewatering) وعزل مزدوج',
    foundationSystemEn: 'RC Mat or Piles with Wellpoint Dewatering and double-layer membrane waterproofing',
    shoringNoteAr: 'إلزامية غطاء خرساني لا يقل عن 7.5 سم للأساسات وحماية الواجهات من رطوبة البحر والرياح.',
    shoringNoteEn: 'Enforce >= 7.5cm footing cover and wind/salt-spray protection on exterior facades.',
  },
  {
    id: 'delta_mansoura',
    nameAr: 'الدلتا — المنصورة وطنطا',
    nameEn: 'Delta — Mansoura & Tanta',
    lat: 31.0409,
    lon: 31.3785,
    soilTypeAr: 'طين طميي متماسك وطبقات طينية ضعيفة فوق رمل التأسيس العميق',
    soilTypeEn: 'Soft-to-Stiff Alluvial Clay over Deep Bearing Sand Strata',
    bearingCapacityKpa: '85 – 140 kN/m²',
    groundwaterDepthAr: 'سطحية (1.2 – 3.0 متر)',
    groundwaterDepthEn: 'Shallow (1.2 – 3.0 m)',
    sulfateClass: 'Class 2–3 (Moderate to High)',
    recommendedCementAr: 'أسمنت مقاوم للكبريتات للأساسات والخوازيق مع عزل بيتوميني 4 مم',
    recommendedCementEn: 'Sulfate-Resistant Cement for piles/raft + 4mm bituminous waterproofing',
    foundationSystemAr: 'لبشة مسلحة على طبقة إحلال رملية سميكة أو خوازيق خرسانية (CFA Piles) للأبراج',
    foundationSystemEn: 'RC Raft on thick sand replacement or CFA bored piles for mid/high-rise',
    shoringNoteAr: 'حفر البدرومات يستوجب ستائر سند جوانب (Sheet Piles / Secant Piles) لتفادي هبوط الجار.',
    shoringNoteEn: 'Basement excavation mandates secant/sheet-pile shoring to protect neighboring buildings.',
  },
  {
    id: 'red_sea',
    nameAr: 'البحر الأحمر — الغردقة والعين السخنة',
    nameEn: 'Red Sea — Hurghada & Sokhna',
    lat: 27.2579,
    lon: 33.8116,
    soilTypeAr: 'تربة مرجانية ملحية (سابخة) وصخور رملية ساحلية',
    soilTypeEn: 'Coralline Calcareous Sabkha & Coastal Sandstone',
    bearingCapacityKpa: '150 – 240 kN/m²',
    groundwaterDepthAr: 'متوسطة إلى سطحية (2.0 – 5.0 متر)',
    groundwaterDepthEn: 'Shallow to Moderate (2.0 – 5.0 m)',
    sulfateClass: 'Class 4 (Aggressive Sabkha / Saline)',
    recommendedCementAr: 'أسمنت مقاوم للكبريتات عالي الكثافة + إضافات سيلكا فيوم ومثبط صدأ للحديد',
    recommendedCementEn: 'SRC + Silica Fume + corrosion inhibitor admixture with strict membrane tanking',
    foundationSystemAr: 'قواعد شريطية/لبشة بعد إزالة طبقة السبخة المالحة والدمك الجيد لطبقة الإحلال',
    foundationSystemEn: 'Strip footings or RC mat after stripping sabkha crust & compacting clean fill',
    shoringNoteAr: 'الانتباه لسرعة الرياح الساحلية ومخاطر التآكل الملحي على المنشآت المعدنية والمكيفات.',
    shoringNoteEn: 'Account for high coastal wind gusts and marine corrosion protection on steel & HVAC.',
  },
  {
    id: 'upper_aswan',
    nameAr: 'صعيد جنوب الوادي — أسوان والأقصر',
    nameEn: 'Upper Valley — Aswan & Luxor',
    lat: 24.0889,
    lon: 32.8998,
    soilTypeAr: 'حجر رملي نوبى وصخور جرانيتية عالية المقاومة مع تربة صحراوية جافة',
    soilTypeEn: 'Nubian Sandstone, Granite Bedrock & Arid Silty Gravel',
    bearingCapacityKpa: '240 – 400 kN/m²',
    groundwaterDepthAr: 'عميقة بالظهير الصحراوي (متغيرة قرب النيل)',
    groundwaterDepthEn: 'Deep inland (shallower near Nile banks)',
    sulfateClass: 'Class 1–2',
    recommendedCementAr: 'خلطة خرسانية بأسمنت بورتلاندي منخفض الحرارة + تبريد الركام والماء قبل الصب',
    recommendedCementEn: 'Low-heat OPC mix with aggregate shading & chilled water for thermal control',
    foundationSystemAr: 'قواعد منفصلة على التربة الصحراوية المدموكة أو الصخر الرملي',
    foundationSystemEn: 'Isolated footings on dense desert gravel or sandstone bedrock',
    shoringNoteAr: 'تنفيذ الصب ليلاً صيفاً لتجنب تشققات الانكماش اللدن بسبب الحرارة المرتفعة وجفاف الجو.',
    shoringNoteEn: 'Schedule summer concrete pours at night to prevent thermal & plastic shrinkage cracking.',
  },
];

export const DEFAULT_CONTRACTORS: Contractor[] = [];

export const DEFAULT_USERS: SystemUser[] = [
  {
    id: 'usr_admin',
    username: 'admin',
    displayName: 'م. لؤي حسين درار (المدير العام)',
    role: 'admin',
    avatarColor: '#BA1A24',
    pinCode: '2026',
    password: 'Admin#2026',
    isActive: true,
    email: 'Loai171@gmail.com',
    phone: '01070317280',
    createdAt: Date.now(),
    permissions: {
      canManageSecurity: true,
      canManageFinances: true,
      canDeleteRecords: true,
      canEditSettings: true,
      canExportData: true,
    },
  },
  {
    id: 'usr_site_eng',
    username: 'ahmed.site',
    displayName: 'م. أحمد عثمان (مهندس الموقع)',
    role: 'site_engineer',
    avatarColor: '#00A3E0',
    pinCode: '1122',
    password: 'Site#2026',
    isActive: true,
    email: 'ahmed.site@precise-eng.com',
    phone: '01123456789',
    createdAt: Date.now(),
    permissions: {
      canManageSecurity: false,
      canManageFinances: false,
      canDeleteRecords: false,
      canEditSettings: false,
      canExportData: true,
    },
  },
  {
    id: 'usr_accountant',
    username: 'mahmoud.acc',
    displayName: 'أ. محمود رشاد (المحاسب المالي)',
    role: 'accountant',
    avatarColor: '#52C41A',
    pinCode: '3344',
    password: 'Acc#2026',
    isActive: true,
    email: 'finance@precise-eng.com',
    phone: '01098765432',
    createdAt: Date.now(),
    permissions: {
      canManageSecurity: false,
      canManageFinances: true,
      canDeleteRecords: false,
      canEditSettings: false,
      canExportData: true,
    },
  },
];

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  isLockEnabled: true,
  autoLockMinutes: 15,
  masterPin: '2026',
  masterPassword: 'Admin#2026',
  requirePinOnResume: false,
  failedAttemptsLimit: 5,
  lockoutDurationMinutes: 5,
  encryptLocalStorage: false,
  encryptionAlgorithm: 'AES-256-GCM',
  lastEncryptedAt: null,
  systemPasswordSetAt: null,
  hasCustomSystemPassword: false,
};

export const DEFAULT_SECURITY_AUDIT_LOGS: SecurityAuditLog[] = [
  {
    id: 'sec_log_init',
    timestamp: Date.now(),
    action: 'security_settings_updated',
    userId: 'usr_admin',
    username: 'admin',
    detailsAr: 'تهيئة نظام الأمان وتأمين الحسابات وكلمات المرور للمستخدمين',
    detailsEn: 'Initialized security control, users, and PIN policy',
    status: 'success',
  },
];

export function createInitialSecurityState(): SecurityState {
  return {
    users: DEFAULT_USERS,
    activeUserId: 'usr_admin',
    securitySettings: { ...DEFAULT_SECURITY_SETTINGS },
    auditLogs: [...DEFAULT_SECURITY_AUDIT_LOGS],
  };
}

export function createInitialState(): AppState {
  const now = Date.now();
  const today = getEgyptDateISO(new Date(now));

  return {
    projects: [],
    drawings: [],
    siteLogs: [],
    expenses: [],
    payments: [],
    purchases: [],
    workers: [],
    shifts: DEFAULT_SHIFTS,
    attendance: [],
    savedInvoices: [],
    currentInvoice: {
      id: 'inv_draft_1',
      number: `PEC-${today.slice(0, 4)}-001`,
      docType: 'invoice',
      projectId: '',
      date: today,
      clientName: '',
      clientPhone: '',
      clientAddress: '',
      notes: 'الأسعار صافية بالجنيه المصري طبقاً للمقايسة المعتمدة — لا توجد أي إضافات ضريبية.',
      items: [],
      showSignatureOnPrint: true,
      showStampOnPrint: true,
      updatedAt: now,
    },
    items: DEFAULT_ITEMS,
    contractors: DEFAULT_CONTRACTORS,
    woodItems: DEFAULT_WOOD_TIMBER_ITEMS,
    floorPlans: [],
    security: createInitialSecurityState(),
    settings: {
      lang: 'ar',
      brandName: 'Precise Engineering Co.',
      brandSubtitle: 'Arch. Loai Hussien Dirar',
      companyPhone: '01070317280',
      companyEmail: 'Loai171@gmail.com',
      companyInstagram: '@loaihusseindirar',
      companyMessengerUrl: DEFAULT_MESSENGER_URL,
      greetingAr: 'مرحباً لؤي',
      greetingEn: 'Welcome Loai',
      companyLogoData: DEFAULT_COMPANY_LOGO,
      makLogoData: '',
      signatureData: '',
      stampData: '',
      messengerQrData: '',
      tabLabels: {},
      hiddenTabs: [],
      reminderEnabled: true,
      reminderNextAt: now + SIX_HOURS_MS,
      reminderSound: true,
      reminderBrowserNotif: false,
      contractAlertsEnabled: true,
      themePreset: 'twilight_horizon',
      cloudBackupEmail: 'Loai171@gmail.com',
      lastCloudSyncAt: null,
      lastCloudSyncFileName: '',
    },
  };
}

export * from './finishingAndElectricalData';
export * from './woodworkAndFurnitureData';

/**
 * Reset every operational transaction, client/project, financial ledger,
 * labor/attendance record, invoice, and contractor to ZERO while keeping
 * company identity settings, shift templates, and the BOQ materials catalog.
 */
export function createZeroResetState(prev?: Partial<AppState>): AppState {
  const fresh = createInitialState();
  return {
    ...fresh,
    items: Array.isArray(prev?.items) && prev.items.length > 0 ? prev.items : fresh.items,
    shifts: Array.isArray(prev?.shifts) && prev.shifts.length > 0 ? prev.shifts : fresh.shifts,
    settings: prev?.settings
      ? {
          ...fresh.settings,
          ...prev.settings,
        }
      : fresh.settings,
  };
}

