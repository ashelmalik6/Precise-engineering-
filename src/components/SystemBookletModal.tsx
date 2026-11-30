import React, { useEffect, useState } from 'react';
import {
  BellRing,
  BookOpen,
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  Layers,
  ListChecks,
  Printer,
  Rocket,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO } from '../data/defaults';
import type { Lang, SystemSettings } from '../types';
import { getEgyptDateISO } from '../utils/calculations';
import { MakCopyrightBadge } from './MakCopyrightBadge';

interface BookletChapter {
  id: string;
  num: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CHAPTERS: BookletChapter[] = [
  {
    id: 'overview',
    num: '01',
    titleAr: 'هوية النظام ومعمارية التشغيل',
    titleEn: 'System Identity & Core Architecture',
    subtitleAr: 'الهوية الرسمية، العمل بدون إنترنت، وسياسة الفوترة الصافية بدون ضريبة',
    subtitleEn: 'Official identity, offline-first PWA architecture & zero-tax billing policy',
    icon: ShieldCheck,
  },
  {
    id: 'quickstart',
    num: '02',
    titleAr: 'دليل البدء من الصفر (7 خطوات عملية)',
    titleEn: 'Zero-Start Quick Workflow (7 Steps)',
    subtitleAr: 'التسلسل التشغيلي الموصى به بعد تفريغ النظام للبدء بأول مشروع حقيقي',
    subtitleEn: 'Recommended operational flow after a zero-reset to launch your first real project',
    icon: Rocket,
  },
  {
    id: 'modules',
    num: '03',
    titleAr: 'شرح أقسام النظام الـ 13 بالتفصيل',
    titleEn: 'Complete Guide to All 13 System Modules',
    subtitleAr: 'دور كل تبويب، البيانات المربوطة به، والمخرجات الهندسية والمالية',
    subtitleEn: 'Role, linked ledgers, and engineering/financial outputs for every section',
    icon: Layers,
  },
  {
    id: 'alerts',
    num: '04',
    titleAr: 'منظومة التنبيهات التلقائية والرقابة المالية',
    titleEn: 'Automated Alerts & Financial Controls',
    subtitleAr: 'تنبيهات عقود المقاولين والتوريدات، تنبيه المنصرفات كل 6 ساعات، وتفاوت الأسعار',
    subtitleEn: 'Contract/supply expiry alerts, 6-hour expense checks & market price variance alerts',
    icon: BellRing,
  },
  {
    id: 'cloud_pwa',
    num: '05',
    titleAr: 'الحفظ السحابي وتثبيت التطبيق على الهاتف',
    titleEn: 'Cloud Sync & Mobile PWA Installation',
    subtitleAr: 'المزامنة مع Google Drive / Sheets / Gmail والتثبيت على Android و iOS',
    subtitleEn: 'Google Drive, Google Sheets, Gmail sync, and Android/iOS installation',
    icon: Cloud,
  },
  {
    id: 'checklist',
    num: '06',
    titleAr: 'روتين التشغيل اليومي والأسبوعي والشهري',
    titleEn: 'Daily, Weekly & Monthly Operating Routine',
    subtitleAr: 'قائمة فحص قياسية لضمان استمرارية المواقع ودقة التقارير المالية دون انقطاع',
    subtitleEn: 'Standard site & office checklist for uninterrupted delivery and clean ledgers',
    icon: ListChecks,
  },
];

const QUICKSTART_STEPS = [
  {
    step: '01',
    titleAr: 'إعداد التوقيع والختم الرسمي (اختياري لمرة واحدة)',
    titleEn: 'Configure Official Signature & Stamp (One-Time)',
    descAr:
      'من تبويب «الفواتير والمستخلصات» أو «إعدادات النظام»، ارسم التوقيع المباشر وارفع صورة الختم الرسمي وشعار الشركة لتظهر تلقائياً على كافة الفواتير وسندات القبض والصرف.',
    descEn:
      'In Invoices or System Settings, capture your live signature and upload the official stamp so they automatically appear on A4 invoices and payment/receipt vouchers.',
  },
  {
    step: '02',
    titleAr: 'تسجيل أول مشروع وتفعيل العداد المباشر بالثانية',
    titleEn: 'Create Your First Project & Live Execution Timer',
    descAr:
      'افتح تبويب «المشروعات» وأدخل اسم المشروع، اسم العميل، الموقع، الميزانية التقديرية، وتاريخ البداية. يبدأ العداد الزمني بالثانية وحساب مؤشر الأداء الهندسي تلقائياً.',
    descEn:
      'Open Projects and enter project name, client, site location, estimated budget, and start date. The 1-second live counter and engineering KPI evaluation activate immediately.',
  },
  {
    step: '03',
    titleAr: 'استلام الدفعة المقدمة أو مبلغ المشروع (بداية الدورة المحاسبية)',
    titleEn: 'Receive Opening Advance / Project Funding (Accounting Cycle Step 1)',
    descAr:
      'وفق الدورة المحاسبية المعتمدة، ابدأ من تبويب «استلام الدفعيات» بتسجيل الدفعة المقدمة أو مبلغ المشروع بالكامل مع إرفاق إيصال التحويل الإلزامي لإصدار سند قبض رسمي وباركود QR وتمويل رصيد المشروع قبل بدء الصرف.',
    descEn:
      'Following the standard accounting cycle, start in Payments by recording the opening advance or full contract amount with mandatory transfer proof to issue an official QR-verified receipt voucher and fund the project balance before spending.',
  },
  {
    step: '04',
    titleAr: 'الصرف على المشروع: المشتريات والتجهيز ثم العمالة والمنصرفات (مع التعديل والتصحيح)',
    titleEn: 'Project Spending: Purchases, Labor & Operational Expenses (With Edit/Correction)',
    descAr:
      'بعد استلام الدفعة، سجّل المشتريات والتجهيز، ثم تحضير العمالة والورديات، ثم المنصرفات اليومية مع متابعة رصيد الدورة المحاسبية والتنبيه التلقائي عند الحاجة لتمويل إضافي. يمكنك تعديل أو تصحيح أي قيد في أي مرحلة مع توثيق سبب التصحيح.',
    descEn:
      'Once funded, record purchases & mobilization, daily worker attendance/wages, and operational expenses while monitoring live cash-cycle coverage. Every project, payment, purchase, worker, and expense can be edited or corrected anytime with an audit note.',
  },
  {
    step: '05',
    titleAr: 'إضافة المقاولين والموردين وتواريخ انتهاء العقود والتوريدات',
    titleEn: 'Add Contractors & Suppliers with Contract/Supply Deadlines',
    descAr:
      'في تبويب «دليل المهندسين»، سجّل المقاولين من الباطن وموردي الخامات مع تحديد تاريخ انتهاء العقد وتاريخ انتهاء التوريد وفترة التنبيه المسبق لتفادي توقف الموقع.',
    descEn:
      'In Directory, add subcontractors and material suppliers with contract end dates, supply deadlines, and advance alert windows to prevent work stoppages.',
  },
  {
    step: '06',
    titleAr: 'رفع المخططات الهندسية وتسجيل تقارير الموقع (WIR / RFI / NCR)',
    titleEn: 'Upload Drawings & Log Site Reports (WIR / RFI / NCR)',
    descAr:
      'ارفع اللوحات المعمارية والإنشائية والـ MEP بصيغ PDF أو صور مع حالات الاعتماد، ثم وثّق التقارير اليومية وطلبات استلام الأعمال (WIR) وملاحظات عدم المطابقة (NCR).',
    descEn:
      'Upload architectural, structural, and MEP drawings (PDF/images) with approval status, then log daily progress reports, WIR inspections, RFIs, and NCRs.',
  },
  {
    step: '07',
    titleAr: 'إصدار الفاتورة أو المستخلص A4 بدون ضريبة والنسخ السحابي',
    titleEn: 'Issue Zero-Tax A4 Invoice / Extract & Cloud Backup',
    descAr:
      'رحّل البنود من قاعدة بنود البناء أو المشتريات إلى «الفواتير والمستخلصات» واطبع مستند A4 صافي بدون أي قسم ضرائب مع باركود التحقق الرقمي وInstagram وMessenger، ثم احفظ نسخة سحابية على Google Drive أو Sheets.',
    descEn:
      'Push items from the BOQ catalog or purchases to Invoices A4, print a clean zero-tax document with digital verification QR and social links, and back up to Google Drive or Google Sheets.',
  },
];

const MODULES_GUIDE = [
  {
    nameAr: 'لوحة التحكم (Dashboard)',
    nameEn: 'Executive Dashboard',
    roleAr: 'مركز القيادة اللحظي للميزانيات والدفعيات والمنصرفات وصافي التدفق المالي.',
    roleEn: 'Real-time command center for budgets, payments, spend, and net cashflow.',
    featuresAr: 'رسم بياني للصحة المالية (Recharts)، لوحة الجيولوجيا والتربة التفاعلية، عدادات المشروعات الحية، وتنبيهات العقود وأسعار السوق.',
    featuresEn: 'Financial Health bar chart, interactive Geology/Soil board, live project timers, and contract/price alerts.',
  },
  {
    nameAr: 'المشروعات والعداد المباشر',
    nameEn: 'Projects & Live 1s Timer',
    roleAr: 'إدارة ملفات العملاء والمواقع من أول يوم عمل حتى الاستلام النهائي.',
    roleEn: 'Manage client projects from day one through final handover.',
    featuresAr: 'عداد حي بالثانية، نسبة الإنجاز، استهلاك الميزانية، وتقييم الأداء الهندسي (A+ إلى C).',
    featuresEn: '1-second live execution timer, progress tracking, budget consumption, and KPI grade.',
  },
  {
    nameAr: 'المخططات الهندسية',
    nameEn: 'Engineering Drawings',
    roleAr: 'أرشفة ومراجعة اللوحات المعمارية والإنشائية والـ MEP ورسومات التنفيذ.',
    roleEn: 'Archive and review architectural, structural, MEP, and shop drawings.',
    featuresAr: 'معاينة فورية للصور وملفات PDF، تتبع المراجعات (Rev)، وحالات الاعتماد والتعديل.',
    featuresEn: 'Instant image/PDF Lightbox preview, revision tracking, and approval workflow.',
  },
  {
    nameAr: 'تقارير الموقع (WIR / RFI / NCR)',
    nameEn: 'Site Reports & Inspections',
    roleAr: 'توثيق الجودة الميدانية وطلبات استلام الأعمال والاستفسارات الفنية.',
    roleEn: 'Document site QA/QC, work inspection requests, RFIs, and non-conformance reports.',
    featuresAr: 'تصنيف حسب مراحل المقاولات (حفر، هيكل، مباني، عزل، تشطيب، تسليم) مع إرفاق الصور.',
    featuresEn: 'Organized by construction phases (excavation through handover) with photo attachments.',
  },
  {
    nameAr: 'المنصرفات + الرسوم البيانية',
    nameEn: 'Expenses + Recharts Analytics',
    roleAr: 'ضبط المصروفات الإدارية والتشغيلية مع تنبيه تلقائي كل 6 ساعات.',
    roleEn: 'Control administrative & site operational expenses with 6-hour reminders.',
    featuresAr: 'لوحة Recharts تفاعلية حسب التواريخ (يومي/شهري — أعمدة/منحنى) وحسب الفئات (دائري/أفقي) + سند صرف وتصدير CSV.',
    featuresEn: 'Interactive Recharts dashboard by date (daily/monthly, bar/area) & category (donut/bar) + vouchers & CSV.',
  },
  {
    nameAr: 'استلام الدفعيات وسند القبض',
    nameEn: 'Payments & Receipt Vouchers',
    roleAr: 'توثيق كافة المتحصلات المالية من العملاء بدليل تحويل مرفق إلزامياً.',
    roleEn: 'Record all client receipts with mandatory proof-of-payment attachment.',
    featuresAr: 'إصدار سند قبض رسمي A4 مع التفقيط العربي/الإنجليزي، التوقيع، الختم، وإيصال التحويل.',
    featuresEn: 'Official A4 receipt voucher with Arabic/English amount-in-words, signature, stamp & slip proof.',
  },
  {
    nameAr: 'المشتريات والتوريدات',
    nameEn: 'Purchases & Supplies',
    roleAr: 'متابعة أوامر التوريد النقدية والآجلة وربطها بميزانية كل مشروع.',
    roleEn: 'Track paid and credit material orders linked directly to project budgets.',
    featuresAr: 'ملخص مالي موحد للمشروعات، إرفاق فواتير الموردين، وسندات صرف المشتريات والترحيل للفاتورة.',
    featuresEn: 'Unified project financial summary, supplier receipt attachments, vouchers & push-to-invoice.',
  },
  {
    nameAr: 'العمال والورديات والأجور',
    nameEn: 'Labor, Shifts & Man-Days',
    roleAr: 'إدارة الحضور اليومي والورديات (نهاري/مسائي/ليلي) وساعات الإضافي.',
    roleEn: 'Manage daily attendance, shift premiums, overtime (1.5x), and payroll.',
    featuresAr: 'حساب تلقائي لأيام العمل الفعلية (Man-Days) وتكلفة العمالة لكل مشروع مع ترحيلها للمستخلص.',
    featuresEn: 'Automatic Man-Days calculation and per-project labor cost rollup.',
  },
  {
    nameAr: 'الفواتير والمستخلصات (A4 بدون ضريبة)',
    nameEn: 'A4 Invoices & Extracts (Zero Tax)',
    roleAr: 'إصدار فواتير ومستخلصات وعروض أسعار احترافية صافية بدون ضريبة.',
    roleEn: 'Generate professional A4 invoices, certificates, and quotations with strictly zero tax.',
    featuresAr: 'توقيع مباشر بالقلم/اللمس، رفع الختم الرسمي، باركود Instagram وMessenger، وأرشيف كامل.',
    featuresEn: 'Live touch/mouse signature pad, official stamp, Instagram & Messenger QR codes & archive.',
  },
  {
    nameAr: 'قاعدة بنود البناء ومقارنة السوق',
    nameEn: 'BOQ Database & Price Variance',
    roleAr: 'كتالوج شامل لأصناف موان البناء والتشطيب والأدوات الصحية والكهرباء.',
    roleEn: 'Comprehensive building, finishing, plumbing & electrical supply catalog.',
    featuresAr: 'مقارنة بآخر أسعار السوق وإظهار تنبيه تفاوت سعري تلقائي مع تحديث السعر التنافسي بضغطة واحدة.',
    featuresEn: 'Market price benchmarking, automated high-variance alerts, and one-click competitive price updates.',
  },
  {
    nameAr: 'دليل المقاولين وتنبيهات العقود',
    nameEn: 'Directory & Contract Expiry Alerts',
    roleAr: 'إدارة المقاولين والموردين والاستشاريين ومتابعة انتهاء العقود والتوريدات.',
    roleEn: 'Manage contractors, suppliers & consultants with automated contract/supply expiry monitoring.',
    featuresAr: 'تنبيهات تلقائية (منتهي / حرج ≤7 أيام / قريب الانتهاء)، تجديد سريع (+30/+90 يوم)، ومراسلة واتساب فورية.',
    featuresEn: 'Automated alerts (expired / critical ≤7d / upcoming), one-click +30/+90d renewal & WhatsApp follow-up.',
  },
  {
    nameAr: 'أسعار السوق والمصانع (بحث حي)',
    nameEn: 'Live Market & Factory Search',
    roleAr: 'استعلام فوري عن أسعار المصانع والتوكيلات من المسمار حتى الحديد والخرسانة.',
    roleEn: 'Live search for factory and distributor prices across all construction materials.',
    featuresAr: 'استيراد فوري لأي سعر مستعلم إلى قاعدة البنود أو الفاتورة مباشرة.',
    featuresEn: 'One-click import of queried prices into the BOQ database or active invoice.',
  },
  {
    nameAr: 'الجيولوجيا والمناخ والمساعد الهندسي',
    nameEn: 'Geology, Climate & AI Assistant',
    roleAr: 'إرشادات التربة والمياه الجوفية والأساسات + طقس الموقع ومؤشر أمان الصب.',
    roleEn: 'Geotechnical soil/foundation profiles, live site weather & concrete pouring safety index.',
    featuresAr: 'مدمجة تفاعلياً في لوحة التحكم مع لوحة كاملة ومساعد هندسي ذكي لدعم قرارات الموقع.',
    featuresEn: 'Interactive dashboard widget plus full engineering board and AI technical assistant.',
  },
];

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildStandaloneBookletHtml(settings: SystemSettings): string {
  const isAr = settings.lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const today = getEgyptDateISO();

  const stepsHtml = QUICKSTART_STEPS.map(
    (s) => `
      <div class="step-card">
        <div class="step-num">${s.step}</div>
        <div>
          <h4>${escapeHtml(isAr ? s.titleAr : s.titleEn)}</h4>
          <p>${escapeHtml(isAr ? s.descAr : s.descEn)}</p>
        </div>
      </div>`
  ).join('');

  const modulesHtml = MODULES_GUIDE.map(
    (m, i) => `
      <tr>
        <td class="num">${String(i + 1).padStart(2, '0')}</td>
        <td class="title">${escapeHtml(isAr ? m.nameAr : m.nameEn)}</td>
        <td>${escapeHtml(isAr ? m.roleAr : m.roleEn)}</td>
        <td>${escapeHtml(isAr ? m.featuresAr : m.featuresEn)}</td>
      </tr>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="${settings.lang}" dir="${dir}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(settings.brandName)} — ${isAr ? 'كتيب دليل تشغيل النظام' : 'System Operations Booklet'}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Cairo', system-ui, sans-serif; color: #0f172a; background: #edf2f7; line-height: 1.65; }
  .sheet { max-width: 960px; margin: 24px auto; background: #fff; border-radius: 16px; overflow: hidden; border: 1px solid #cbd5e1; }
  .cover { background: linear-gradient(135deg, #0b2242 0%, #1e4e8c 65%, #2b6bb0 100%); color: #fff; padding: 40px 36px; }
  .cover h1 { margin: 8px 0 4px; font-size: 28px; font-weight: 900; }
  .cover .sub { color: #c4cdd5; font-size: 14px; font-weight: 600; }
  .cover .meta { margin-top: 16px; font-size: 12px; color: #e2e8f0; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 12px; }
  .content { padding: 32px 36px; }
  h2 { color: #0b2242; font-size: 20px; font-weight: 900; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin: 28px 0 14px; }
  h3 { color: #1e4e8c; font-size: 15px; font-weight: 800; margin: 16px 0 8px; }
  p, li { font-size: 13.5px; color: #334155; }
  .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
  .box { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; background: #f8fafc; }
  .step-card { display: flex; gap: 12px; align-items: flex-start; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; margin-bottom: 10px; background: #fff; }
  .step-num { background: #0b2242; color: #f9e39e; font-weight: 900; font-size: 13px; border-radius: 8px; padding: 4px 10px; flex-shrink: 0; }
  .step-card h4 { margin: 0 0 4px; font-size: 14px; color: #0b2242; }
  .step-card p { margin: 0; font-size: 12.5px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12.5px; }
  th { background: #0b2242; color: #fff; padding: 9px 10px; text-align: ${isAr ? 'right' : 'left'}; font-weight: 800; }
  td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; vertical-align: top; }
  td.num { font-weight: 800; color: #1e4e8c; width: 38px; }
  td.title { font-weight: 800; color: #0b2242; width: 22%; }
  .footer { background: #0b2242; color: #c4cdd5; padding: 18px 36px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; font-size: 12px; }
  .mak { display: inline-flex; align-items: center; gap: 8px; color: #f9e39e; font-weight: 800; }
  .mak-badge { border: 1.5px solid #d8a53f; border-radius: 6px; padding: 2px 8px; letter-spacing: 2px; font-weight: 900; }
  @media print {
    body { background: #fff; }
    .sheet { margin: 0; border: none; border-radius: 0; max-width: 100%; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <header class="cover">
      <div class="sub">${escapeHtml(settings.brandName)} — ${escapeHtml(settings.brandSubtitle)}</div>
      <h1>${isAr ? 'الكتيب الرسمي لدليل تشغيل النظام الهندسي والمالي' : 'Official Engineering & Financial System Operations Booklet'}</h1>
      <div class="sub">${isAr ? 'إدارة المشروعات • المخططات • تقارير WIR • المنصرفات • الدفعيات • المشتريات • العمالة • الفواتير بدون ضريبة • تنبيهات العقود' : 'Projects • Drawings • WIR Logs • Expenses • Payments • Purchases • Labor • Zero-Tax A4 Invoices • Contract Alerts'}</div>
      <div class="meta">
        Tel/WhatsApp: ${escapeHtml(settings.companyPhone)} | ${escapeHtml(settings.companyEmail)} | IG: ${escapeHtml(settings.companyInstagram)} | ${isAr ? 'تاريخ الإصدار:' : 'Issued:'} ${today}
      </div>
    </header>
    <main class="content">
      <h2>01. ${isAr ? 'هوية النظام ومبادئ التشغيل' : 'System Identity & Operating Principles'}</h2>
      <div class="grid-2">
        <div class="box">
          <h3>${isAr ? 'تطبيق ويب وهاتف يعمل بدون إنترنت (PWA)' : 'Offline-First Production PWA'}</h3>
          <p>${isAr ? 'يحفظ النظام بياناتك فورياً على جهازك مع إمكانية التثبيت المباشر على هواتف Android وiPhone والعمل بالموقع حتى عند انقطاع الشبكة.' : 'Persists all operations locally with instant Android & iOS installation for seamless offline site use.'}</p>
        </div>
        <div class="box">
          <h3>${isAr ? 'سياسة الفواتير الصافية (بدون ضريبة)' : 'Strict Zero-Tax Billing Policy'}</h3>
          <p>${isAr ? 'جميع الفواتير والمستخلصات وسندات القبض والصرف تصدر صافية بالجنيه المصري بدون أي خانات أو نسب ضريبية، مرفقة بالتوقيع المباشر والختم الرسمي وباركود التواصل.' : 'All A4 invoices, extracts, and vouchers calculate net totals strictly with zero tax lines, complete with live signature, official stamp, and QR codes.'}</p>
        </div>
      </div>

      <h2>02. ${isAr ? 'دليل البدء من الصفر (7 خطوات عملية)' : 'Zero-Start Quick Workflow (7 Steps)'}</h2>
      ${stepsHtml}

      <h2>03. ${isAr ? 'شرح أقسام النظام الـ 13 بالتفصيل' : 'Complete Reference of All 13 Modules'}</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>${isAr ? 'القسم' : 'Module'}</th>
            <th>${isAr ? 'الوظيفة الأساسية' : 'Core Role'}</th>
            <th>${isAr ? 'أهم الأدوات والمخرجات' : 'Key Tools & Outputs'}</th>
          </tr>
        </thead>
        <tbody>${modulesHtml}</tbody>
      </table>

      <h2>04. ${isAr ? 'منظومة التنبيهات التلقائية والرقابة' : 'Automated Monitoring & Alerts'}</h2>
      <ul>
        <li><strong>${isAr ? 'تنبيهات عقود المقاولين والتوريدات:' : 'Contractor & Supply Expiry Alerts:'}</strong> ${isAr ? 'فحص تلقائي يومي لتواريخ انتهاء العقود وأوامر التوريد داخل تبويب دليل المهندسين مع تصنيف (منتهي / حرج ≤7 أيام / قريب الانتهاء) وتجديد بضغطة واحدة (+30 أو +90 يوماً) ومراسلة واتساب فورية.' : 'Daily automated monitoring inside Directory classifying deadlines as Expired, Critical (≤7d), or Upcoming with 1-click +30/+90 day renewal and WhatsApp contact.'}</li>
        <li><strong>${isAr ? 'تنبيه المنصرفات كل 6 ساعات:' : '6-Hour Expense Logging Reminder:'}</strong> ${isAr ? 'عداد تنازلي مستمر مع تنبيه صوتي وإشعار متصفح لضمان تسجيل كافة المنصرفات اليومية أولاً بأول.' : 'Continuous 6-hour countdown with chime & browser alert to keep daily operational spend current.'}</li>
        <li><strong>${isAr ? 'تنبيهات تفاوت أسعار السوق:' : 'BOQ Market Price Variance Alerts:'}</strong> ${isAr ? 'رصد الفروقات السعرية ≥10% (قابل للتعديل) مقارنة بأسعار السوق وتحديث السعر التنافسي بضغطة واحدة.' : 'Flags items differing ≥10% vs market quotes and updates competitive pricing in one click.'}</li>
        <li><strong>${isAr ? 'تصفير وتفريغ النظام عند الحاجة:' : 'On-Demand Zero-Reset:'}</strong> ${isAr ? 'من نافذة الإعدادات يمكنك تفريغ جميع المعاملات والعملاء والعمالة والعداد المالي إلى الصفر في أي وقت مع الاحتفاظ بقاعدة بنود البناء وإعدادات الشركة.' : 'Reset all operational ledgers, projects, clients, and labor back to zero anytime from Settings while preserving company branding and the BOQ price catalog.'}</li>
      </ul>

      <h2>05. ${isAr ? 'المزامنة السحابية والتثبيت على الهاتف' : 'Cloud Sync & Mobile Installation'}</h2>
      <div class="grid-2">
        <div class="box">
          <h3>Google Drive • Google Sheets • Gmail</h3>
          <p>${isAr ? 'ارفع نسخة احتياطية JSON كاملة إلى Google Drive واسترجعها بأي جهاز، أو صدّر 6 جداول محاسبية منظمة إلى Google Sheets، أو أرسل النسخة إلى بريدك الإلكتروني عبر Gmail.' : 'Upload/restore complete JSON backups via Google Drive, export 6 structured ledgers to Google Sheets, or email backups via Gmail.'}</p>
        </div>
        <div class="box">
          <h3>Android Chrome & iOS Safari PWA</h3>
          <p>${isAr ? 'على Android اضغط زر «تثبيت التطبيق» من الشريط العلوي. على iPhone افتح في Safari ثم اضغط مشاركة (Share) واختر «إضافة إلى الشاشة الرئيسية».' : 'On Android tap "Install App" in the header. On iPhone open in Safari, tap Share, and choose "Add to Home Screen".'}</p>
        </div>
      </div>

      <h2>06. ${isAr ? 'روتين التشغيل القياسي (يومي / أسبوعي / شهري)' : 'Standard Site Routine (Daily / Weekly / Monthly)'}</h2>
      <ul>
        <li><strong>${isAr ? 'يومياً:' : 'Daily:'}</strong> ${isAr ? 'تحضير العمالة والورديات، مراجعة مؤشر أمان الصب والطقس بلوحة التحكم، تسجيل المنصرفات عند تنبيه الـ 6 ساعات، وتوثيق تقارير WIR.' : 'Log worker attendance, check concrete weather safety, record expenses on 6h alerts, and file WIR reports.'}</li>
        <li><strong>${isAr ? 'أسبوعياً:' : 'Weekly:'}</strong> ${isAr ? 'مراجعة لوحة الصحة المالية والرسوم البيانية للمنصرفات، تسوية المشتريات الآجلة، وفحص تنبيهات عقود المقاولين والتوريدات.' : 'Review Financial Health & Expense charts, settle credit purchases, and inspect contractor/supply expiry alerts.'}</li>
        <li><strong>${isAr ? 'شهرياً:' : 'Monthly:'}</strong> ${isAr ? 'إصدار المستخلصات A4 المعتمدة، تحديث أسعار قاعدة بنود البناء وفق السوق، وحفظ نسخة احتياطية على Google Drive وGoogle Sheets.' : 'Issue formal A4 certificates, benchmark BOQ database prices, and archive backups on Google Drive & Sheets.'}</li>
      </ul>
    </main>
    <footer class="footer">
      <div>${escapeHtml(settings.brandName)} — ${escapeHtml(settings.brandSubtitle)} • ${escapeHtml(settings.companyPhone)}</div>
      <div class="mak">
        <span class="mak-badge">MAK</span>
        <span>${isAr ? 'مصمم ومطور خصيصاً لشركة بريساسي الهندسية' : 'Exclusively Designed & Developed for Precise Engineering Co.'}</span>
      </div>
    </footer>
  </div>
</body>
</html>`;
}

export const BookletDocumentContent: React.FC<{
  settings: SystemSettings;
  activeChapterId?: string;
  showAllChapters?: boolean;
}> = ({ settings, activeChapterId, showAllChapters = true }) => {
  const lang: Lang = settings.lang;
  const isAr = lang === 'ar';
  const logoSrc = settings.companyLogoData || DEFAULT_COMPANY_LOGO;
  const today = getEgyptDateISO();

  const shouldRender = (id: string) => showAllChapters || !activeChapterId || activeChapterId === id;

  return (
    <div className="space-y-6 text-slate-800">
      {/* Executive Cover Header */}
      <section className="blueprint-bg rounded-2xl p-5 sm:p-7 text-white border border-[#1e4e8c]/40 booklet-avoid-break">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="logo-badge rounded-xl p-2 shrink-0">
              <img
                src={logoSrc}
                alt={settings.brandName}
                className="h-12 w-auto max-w-[140px] object-contain rounded-lg"
              />
            </div>
            <div>
              <p dir="ltr" className="text-xs font-bold text-sky-300">
                {settings.brandName} — {settings.brandSubtitle}
              </p>
              <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5 leading-snug">
                {isAr
                  ? 'كتيب دليل تشغيل النظام الهندسي والمالي'
                  : 'Official System Operations & User Manual'}
              </h2>
              <p className="text-xs text-[#c4cdd5] mt-1">
                {isAr
                  ? 'مرجع متكامل لطريقة عمل كافة أقسام النظام من التصفير والبدء حتى التقارير والفوترة السحابية'
                  : 'Complete operational handbook from clean-slate zero setup through site execution, billing & cloud sync'}
              </p>
            </div>
          </div>
          <div className="text-xs text-[#c4cdd5] sm:text-end space-y-1 shrink-0 tabular-nums border-t sm:border-t-0 border-white/15 pt-3 sm:pt-0">
            <div className="font-bold text-amber-300">
              {isAr ? `تاريخ الإصدار: ${today}` : `Issued: ${today}`}
            </div>
            <div dir="ltr">{settings.companyPhone}</div>
            <div dir="ltr">{settings.companyEmail}</div>
            <div dir="ltr">IG: {settings.companyInstagram}</div>
          </div>
        </div>
      </section>

      {/* Chapter 1: Identity & Core Architecture */}
      {shouldRender('overview') && (
        <section id="booklet-ch-overview" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 01' : 'Chapter 01'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'هوية النظام ومعمارية التشغيل' : 'System Identity & Core Architecture'}
            </h3>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {isAr
              ? 'صُمم هذا النظام خصيصاً لشركة Precise Engineering Co. بإدارة المهندس المعماري لؤي حسين ضرار ليكون منصة تنفيذية ومالية موحدة تجمع بين إدارة المواقع الهندسية، الرقابة المحاسبية الفورية، الفوترة الصافية بدون ضرائب، والعمل الميداني دون الحاجة لاتصال دائم بالإنترنت.'
              : 'Purpose-built for Precise Engineering Co. led by Arch. Loai Hussien Dirar, unifying site engineering execution, live financial control, zero-tax A4 billing, and offline-first field operation across desktop and mobile.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="font-black text-[#0b2242]">
                {isAr ? 'العمل الفوري بدون إنترنت (PWA)' : 'Offline-First PWA'}
              </div>
              <p className="text-slate-600 leading-relaxed">
                {isAr
                  ? 'حفظ تلقائي لحظي لكل عملية على الجهاز مع Service Worker لتشغيل النظام بالمواقع النائية دون انقطاع.'
                  : 'Instant local persistence with an active Service Worker so remote construction sites never lose productivity.'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="font-black text-[#0b2242]">
                {isAr ? 'فوترة صافية 100% بدون ضريبة' : 'Strict Zero-Tax Billing'}
              </div>
              <p className="text-slate-600 leading-relaxed">
                {isAr
                  ? 'جميع الفواتير والمستخلصات وسندات القبض والصرف تُحسب بقيم صافية تماماً خالية من أي بند ضريبي.'
                  : 'Every invoice, certificate, and voucher calculates net amounts strictly with zero tax sections.'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="font-black text-[#0b2242]">
                {isAr ? 'ثنائية اللغة وتخصيص الهوية' : 'Bilingual RTL/LTR & Custom Branding'}
              </div>
              <p className="text-slate-600 leading-relaxed">
                {isAr
                  ? 'تبديل فوري بين العربية (RTL) والإنجليزية (LTR) مع إمكانية تعديل الشعارات وأسماء جميع الأقسام من الإعدادات.'
                  : 'Instant Arabic RTL / English LTR switch plus full customization of logos and all section titles.'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Chapter 2: Zero-Start Quick Workflow */}
      {shouldRender('quickstart') && (
        <section id="booklet-ch-quickstart" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 02' : 'Chapter 02'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'دليل البدء من الصفر — 7 خطوات عملية للتشغيل' : 'Zero-Start Quick Workflow — 7 Practical Steps'}
            </h3>
          </div>

          <div className="divide-y divide-slate-100">
            {QUICKSTART_STEPS.map((item) => (
              <div key={item.step} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 booklet-avoid-break">
                <span className="rounded-lg bg-[#0b2242] text-amber-300 font-black text-xs px-2.5 py-1 tabular-nums shrink-0 mt-0.5">
                  {item.step}
                </span>
                <div className="space-y-0.5">
                  <h4 className="text-xs sm:text-sm font-black text-[#0b2242]">
                    {isAr ? item.titleAr : item.titleEn}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isAr ? item.descAr : item.descEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Chapter 3: All 13 Modules Explained */}
      {shouldRender('modules') && (
        <section id="booklet-ch-modules" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-break-before">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 03' : 'Chapter 03'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'شرح أقسام النظام الـ 13 وطريقة عمل كل قسم' : 'Detailed Reference of All 13 System Modules'}
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#0b2242] text-white">
                  <th className="py-2.5 px-2.5 text-start font-extrabold rounded-ts-lg">#</th>
                  <th className="py-2.5 px-2.5 text-start font-extrabold">{isAr ? 'القسم' : 'Module'}</th>
                  <th className="py-2.5 px-2.5 text-start font-extrabold">{isAr ? 'الوظيفة الرئيسية' : 'Core Purpose'}</th>
                  <th className="py-2.5 px-2.5 text-start font-extrabold rounded-te-lg">
                    {isAr ? 'أهم المزايا والمخرجات' : 'Key Capabilities & Outputs'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {MODULES_GUIDE.map((m, idx) => (
                  <tr key={m.nameEn} className="hover:bg-slate-50/80 booklet-avoid-break">
                    <td className="py-2.5 px-2.5 font-black text-[#1e4e8c] tabular-nums align-top">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 px-2.5 font-black text-[#0b2242] align-top whitespace-nowrap">
                      {isAr ? m.nameAr : m.nameEn}
                    </td>
                    <td className="py-2.5 px-2.5 text-slate-700 align-top leading-relaxed">
                      {isAr ? m.roleAr : m.roleEn}
                    </td>
                    <td className="py-2.5 px-2.5 text-slate-600 align-top leading-relaxed">
                      {isAr ? m.featuresAr : m.featuresEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Chapter 4: Automated Alerts & Financial Controls */}
      {shouldRender('alerts') && (
        <section id="booklet-ch-alerts" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 04' : 'Chapter 04'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'منظومة التنبيهات التلقائية والرقابة المالية' : 'Automated Alerts & Financial Controls'}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-1">
              <div className="font-black text-rose-900">
                {isAr ? '1. تنبيهات انتهاء عقود المقاولين والتوريدات' : '1. Contractor & Supply Expiry Alerts'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'يراقب تبويب «دليل المهندسين» تواريخ انتهاء العقود وأوامر التوريد تلقائياً ويصنفها إلى (منتهي / حرج ≤ 7 أيام / قريب الانتهاء / ساري) مع عداد واضح، تجديد فوري (+30 أو +90 يوماً)، ومراسلة واتساب مباشرة للمقاول أو المورد.'
                  : 'The Directory tab automatically tracks contract and supply end dates (Expired / Critical ≤7d / Upcoming / Active) with live countdowns, one-click +30/+90 day renewal, and direct WhatsApp outreach.'}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-1">
              <div className="font-black text-amber-900">
                {isAr ? '2. نظام التنبيه اليومي للمنصرفات كل 6 ساعات' : '2. Automated 6-Hour Expense Reminder'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'يعمل عداد تنازلي مستمر في الشريط العلوي وتبويب المنصرفات مع خيار الصوت وإشعارات الهاتف لضمان تسجيل كل مصروف موقعي وإداري في وقته بدقة.'
                  : 'A continuous 6-hour countdown in the header and Expenses view with optional chime and browser notifications keeps daily site costs accurate.'}
              </p>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-1">
              <div className="font-black text-[#0b2242]">
                {isAr ? '3. تنبيهات تفاوت أسعار بنود البناء بالسوق' : '3. Market Price Variance Alerts'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'قارن أسعار قاعدة البنود بتحديثات السوق (آلياً أو يدوياً) ليكشف النظام فوراً أي تفاوت ≥ 10% (أو النسبة التي تختارها) ويسمح باعتماد السعر التنافسي بضغطة واحدة.'
                  : 'Compare BOQ database items against live or manual supplier quotes to highlight variances ≥10% (customizable) and apply competitive pricing immediately.'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
              <div className="font-black text-[#0b2242]">
                {isAr ? '4. تفريغ النظام والبدء بسجل نظيف (Zero-Reset)' : '4. On-Demand Clean-Slate Zero Reset'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'يمكنك في أي وقت من نافذة الإعدادات تصفير كافة المعاملات والمشروعات والعملاء والعمالة والعداد المالي إلى الصفر مع الإبقاء على هوية الشركة وكتالوج أسعار بنود البناء.'
                  : 'Anytime in System Settings, reset all operational transactions, projects, clients, labor, and counters to zero while keeping company branding and the BOQ catalog.'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Chapter 5: Cloud Sync & Mobile PWA */}
      {shouldRender('cloud_pwa') && (
        <section id="booklet-ch-cloud_pwa" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 05' : 'Chapter 05'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'المزامنة السحابية وتثبيت تطبيق الهاتف (Android & iOS)' : 'Cloud Sync & Mobile PWA Installation'}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-black text-[#0b2242] flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'الحفظ والاسترجاع السحابي' : 'Cloud Backup & Spreadsheets'}</span>
              </div>
              <ul className="space-y-1.5 text-slate-600 list-disc list-inside leading-relaxed">
                <li>
                  <strong>Google Drive:</strong>{' '}
                  {isAr
                    ? 'حفظ نسخة JSON كاملة مشمولة بالمخططات والإيصالات واسترجاعها على أي جهاز آخر.'
                    : 'Upload full JSON snapshots (including drawings & receipts) and restore on any device.'}
                </li>
                <li>
                  <strong>Google Sheets:</strong>{' '}
                  {isAr
                    ? 'تصدير فوري لـ 6 أوراق عمل منظمة (المشروعات، الدفعيات، المنصرفات، المشتريات، العمالة، وبنود البناء) مع إمكانية قراءة واستيراد البنود.'
                    : 'One-click 6-tab Google Sheet export (Projects, Payments, Expenses, Purchases, Labor, BOQ) plus sheet reading and BOQ import.'}
                </li>
                <li>
                  <strong>Gmail & JSON:</strong>{' '}
                  {isAr
                    ? 'إرسال النسخة الاحتياطية مباشرة إلى البريد الإلكتروني الذي تحدده أو تصديرها محلياً بدون إنترنت.'
                    : 'Send backups via Gmail to your chosen email or export/share offline JSON files.'}
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="font-black text-[#0b2242] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#1e4e8c]" />
                <span>{isAr ? 'التثبيت على الهاتف (PWA & APK)' : 'Phone Installation (PWA & APK)'}</span>
              </div>
              <ul className="space-y-1.5 text-slate-600 list-disc list-inside leading-relaxed">
                <li>
                  <strong>Android (Chrome):</strong>{' '}
                  {isAr
                    ? 'اضغط زر «تثبيت التطبيق / تثبيت PWA» بالشريط العلوي أو اختر «إضافة إلى الشاشة الرئيسية» من القائمة.'
                    : 'Tap "Install App / Install PWA" in the header or choose "Add to Home Screen" in Chrome.'}
                </li>
                <li>
                  <strong>iPhone / iPad (Safari):</strong>{' '}
                  {isAr
                    ? 'اضغط أيقونة المشاركة بالأسفل ثم «إضافة إلى الشاشة الرئيسية» لتظهر أيقونة APP الذهبية.'
                    : 'Tap Safari Share then "Add to Home Screen" to install with the gold APP icon.'}
                </li>
                <li>
                  <strong>Capacitor Android APK:</strong>{' '}
                  {isAr
                    ? 'المشروع مهيأ بملفات Capacitor وFirebase Hosting وVercel للنشر السريع وتصدير حزمة APK.'
                    : 'Pre-configured with Capacitor, Firebase Hosting, and Vercel files for direct APK builds & HTTPS deploy.'}
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Chapter 6: Daily / Weekly / Monthly Site Routine */}
      {shouldRender('checklist') && (
        <section id="booklet-ch-checklist" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 06' : 'Chapter 06'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'روتين العمل اليومي والأسبوعي والشهري للمهندس' : 'Engineer Daily, Weekly & Monthly Checklist'}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
              <div className="font-black text-[#0b2242]">{isAr ? 'روتين يومي (بالموقع)' : 'Daily Site Routine'}</div>
              <ul className="space-y-1.5 text-slate-600">
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'تحضير العمال وتحديد الوردية والإضافي.' : 'Mark worker attendance, shift & overtime.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'فحص حالة الطقس وأمان الصب من لوحة الجيولوجيا.' : 'Check weather & concreting safety board.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'تسجيل المنصرفات عند تنبيه الـ 6 ساعات وإرفاق الإيصال.' : 'Log expenses on 6h alert with receipt.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'رفع تقرير الموقع اليومي وطلبات WIR.' : 'Log daily report & WIR inspections.'}</span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
              <div className="font-black text-[#0b2242]">{isAr ? 'روتين أسبوعي (رقابة)' : 'Weekly Control'}</div>
              <ul className="space-y-1.5 text-slate-600">
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1e4e8c] shrink-0 mt-0.5" />
                  <span>{isAr ? 'مراجعة تنبيهات انتهاء عقود المقاولين والتوريدات وتجديدها.' : 'Review & renew expiring contractor/supply contracts.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1e4e8c] shrink-0 mt-0.5" />
                  <span>{isAr ? 'تحليل رسوم المنصرفات والصحة المالية للمشروعات.' : 'Inspect Financial Health & Expense charts.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1e4e8c] shrink-0 mt-0.5" />
                  <span>{isAr ? 'متابعة المشتريات الآجلة وسداد المستحقات وتحديث الإنجاز.' : 'Settle credit purchases & update project progress.'}</span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
              <div className="font-black text-[#0b2242]">{isAr ? 'روتين شهري (إقفال)' : 'Monthly Closing'}</div>
              <ul className="space-y-1.5 text-slate-600">
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'إصدار وحفظ مستخلصات وفواتير A4 (صافية بدون ضريبة).' : 'Issue & archive zero-tax A4 certificates/invoices.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'مقارنة أسعار قاعدة البنود بالسوق وتحديث التفاوتات.' : 'Benchmark BOQ prices & apply competitive updates.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'حفظ نسخة سحابية على Google Drive وتصدير Google Sheets.' : 'Back up to Google Drive & export Google Sheets.'}</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Official Branded Attribution Footer */}
      <footer className="rounded-2xl blueprint-bg text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 booklet-avoid-break">
        <div className="text-xs text-[#c4cdd5]">
          <div className="font-black text-white">
            {settings.brandName} — {settings.brandSubtitle}
          </div>
          <div dir="ltr" className="mt-0.5">
            Tel/WhatsApp: {settings.companyPhone} | {settings.companyEmail} | IG: {settings.companyInstagram}
          </div>
        </div>
        <MakCopyrightBadge lang={lang} customMakLogo={settings.makLogoData} variant="dark" />
      </footer>
    </div>
  );
};

interface SystemBookletModalProps {
  open: boolean;
  settings: SystemSettings;
  onPrint: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export const SystemBookletModal: React.FC<SystemBookletModalProps> = ({
  open,
  settings,
  onPrint,
  onToast,
  onClose,
}) => {
  const isAr = settings.lang === 'ar';
  const [selectedChapter, setSelectedChapter] = useState<string>('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownloadHtmlBooklet = () => {
    const html = buildStandaloneBookletHtml(settings);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const fileName = `Precise_Engineering_System_Booklet_${settings.lang.toUpperCase()}_${getEgyptDateISO()}.html`;
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast(
      isAr
        ? `تم إصدار وتحميل الكتيب بنجاح (${fileName})`
        : `System booklet downloaded (${fileName})`,
      'success'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-booklet-title"
      data-testid="system-booklet-modal"
      className="fixed inset-0 z-50 bg-[#0b2242]/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 no-print"
    >
      <div className="bg-[#edf2f7] rounded-2xl max-w-6xl w-full max-h-[93vh] flex flex-col overflow-hidden shadow-2xl border border-slate-300">
        {/* Top Modal Action Bar */}
        <div className="blueprint-bg text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="rounded-xl bg-amber-400/20 border border-amber-300/40 p-2 text-amber-300 shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 id="system-booklet-title" className="text-sm sm:text-base font-black truncate">
                {isAr ? 'كتيب دليل النظام وطريقة عمله (إصدار رسمي)' : 'Official System Operations Booklet'}
              </h3>
              <p className="text-[11px] text-[#c4cdd5] truncate">
                {isAr
                  ? 'قابل للتصفح، الطباعة وحفظ PDF بمقاس A4، أو التحميل كملف كتيب مستقل للمشاركة'
                  : 'Browse interactively, print/save as A4 PDF, or download a standalone shareable HTML booklet'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadHtmlBooklet}
              data-testid="download-booklet-html-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white px-3 py-2 text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-sky-300" />
              <span>{isAr ? 'تحميل الكتيب HTML' : 'Download Booklet'}</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              data-testid="print-booklet-pdf-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b2242] px-3.5 py-2 text-xs font-black shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAr ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق الكتيب' : 'Close booklet'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Chapter Navigation Strip */}
        <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setSelectedChapter('all')}
            data-testid="booklet-tab-all"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
              selectedChapter === 'all'
                ? 'bg-[#0b2242] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isAr ? 'الكتيب الكامل (6 فصول)' : 'Full Booklet (6 Chapters)'}</span>
          </button>
          {CHAPTERS.map((ch) => {
            const Icon = ch.icon;
            const active = selectedChapter === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                data-testid={`booklet-tab-${ch.id}`}
                onClick={() => setSelectedChapter(ch.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  active
                    ? 'bg-[#1e4e8c] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="tabular-nums">{ch.num}.</span>
                <span>{isAr ? ch.titleAr : ch.titleEn}</span>
              </button>
            );
          })}
        </div>

        {/* Booklet Reading Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-4xl mx-auto">
            <BookletDocumentContent
              settings={settings}
              activeChapterId={selectedChapter === 'all' ? undefined : selectedChapter}
              showAllChapters={selectedChapter === 'all'}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export const PrintBookletContainer: React.FC<{ settings: SystemSettings }> = ({ settings }) => {
  return (
    <div id="print-booklet-root" className="hidden bg-white text-[#0f172a] p-2">
      <BookletDocumentContent settings={settings} showAllChapters />
    </div>
  );
};
