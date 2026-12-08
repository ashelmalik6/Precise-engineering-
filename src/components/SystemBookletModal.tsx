import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  BookOpen,
  CheckCircle2,
  Cloud,
  Download,
  FileDown,
  FileText,
  Layers,
  ListChecks,
  Lock,
  Printer,
  Rocket,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { DEFAULT_COMPANY_LOGO } from '../data/defaults';
import type { Lang, SystemSettings } from '../types';
import { getEgyptDateISO } from '../utils/calculations';
import { exportElementToPdf } from '../utils/pdfExport';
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
    titleAr: 'هوية النظام والثيم المعماري',
    titleEn: 'System Identity & Architectural Theme',
    subtitleAr: 'الهوية الرسمية، ثيم ألوان الصورة المعماري، العمل بدون إنترنت، والفوترة الصافية بدون ضريبة',
    subtitleEn: 'Official identity, photo-extracted theme palette, offline PWA & zero-tax billing policy',
    icon: ShieldCheck,
  },
  {
    id: 'quickstart',
    num: '02',
    titleAr: 'دليل البدء من الصفر (8 خطوات)',
    titleEn: 'Zero-Start Quick Workflow (8 Steps)',
    subtitleAr: 'التسلسل التشغيلي الكامل من تأمين النظام حتى أول مشروع ومستخلص معتمد',
    subtitleEn: 'End-to-end launch flow from securing access to first active project & A4 extract',
    icon: Rocket,
  },
  {
    id: 'modules',
    num: '03',
    titleAr: 'شرح أقسام النظام الـ 15 بالتفصيل',
    titleEn: 'Complete Guide to All 15 System Modules',
    subtitleAr: 'يشمل مكتبة الألوان والتشطيبات والكهرباء، نوتة ملاحظات المشاريع، ولوحة الأمان وقفل الشاشة',
    subtitleEn: 'Covers Paint/Fabric/Electrical library, Project Notes, and Security & Lock View',
    icon: Layers,
  },
  {
    id: 'security',
    num: '04',
    titleAr: 'الأمان وقفل الشاشة وتشفير التخزين',
    titleEn: 'Security, Auto-Lock & Encrypted Storage',
    subtitleAr: 'كلمة المرور، القفل التلقائي عند الخمول، تشفير AES-256-GCM، الصلاحيات وسجل الرقابة',
    subtitleEn: 'System password, inactivity auto-lock, AES-256-GCM localStorage vault & RBAC audit log',
    icon: Lock,
  },
  {
    id: 'alerts',
    num: '05',
    titleAr: 'منظومة التنبيهات التلقائية والرقابة',
    titleEn: 'Automated Alerts & Financial Controls',
    subtitleAr: 'تنبيهات عقود المقاولين والتوريدات، تنبيه المنصرفات كل 6 ساعات، وتفاوت الأسعار',
    subtitleEn: 'Contract/supply expiry alerts, 6-hour expense checks & market price variance alerts',
    icon: BellRing,
  },
  {
    id: 'cloud_pwa',
    num: '06',
    titleAr: 'السحابة والهاتف وبناء GitHub Actions',
    titleEn: 'Cloud Sync, PWA & GitHub Actions CI',
    subtitleAr: 'Google Drive / Sheets / Gmail، تثبيت الهاتف، وسير عمل البناء التلقائي CI',
    subtitleEn: 'Google Drive, Sheets & Gmail sync, Android/iOS PWA & automated GitHub Actions build',
    icon: Cloud,
  },
  {
    id: 'checklist',
    num: '07',
    titleAr: 'روتين التشغيل اليومي والأسبوعي والشهري',
    titleEn: 'Daily, Weekly & Monthly Operating Routine',
    subtitleAr: 'قائمة فحص قياسية لضمان أمان البيانات، متابعة المواقع، ودقة التقارير المالية',
    subtitleEn: 'Standard checklist ensuring data security, site tracking & clean financial ledgers',
    icon: ListChecks,
  },
];

const QUICKSTART_STEPS = [
  {
    step: '01',
    titleAr: 'تأمين النظام وضبط كلمة المرور والتشفير (من تبويب الأمان وقفل الشاشة)',
    titleEn: 'Secure Access, System Password & LocalStorage Encryption',
    descAr:
      'افتح تبويب «الأمان وقفل الشاشة» لتغيير كلمة المرور الافتراضية (Admin#2026) ورمز PIN (2026)، وضبط مهلة القفل التلقائي عند عدم النشاط، وتفعيل تشفير البيانات الحساسة في localStorage بخوارزمية AES-256-GCM.',
    descEn:
      'Open Security & Lock to replace the default password (Admin#2026) and PIN (2026), set the inactivity auto-lock timer, and enable AES-256-GCM encryption for localStorage.',
  },
  {
    step: '02',
    titleAr: 'إعداد التوقيع والختم الرسمي وثيم الألوان (مرة واحدة)',
    titleEn: 'Configure Official Signature, Stamp & Architectural Theme',
    descAr:
      'من الشريط العلوي اختر نمط «ألوان الصورة» المعماري أو النمط الكحلي، ومن تبويب الفواتير أو الإعدادات ارسم التوقيع المباشر وارفع الختم الرسمي وشعار الشركة لتظهر تلقائياً على المستندات والباركود.',
    descEn:
      'Choose the photo-extracted Architectural Crimson theme or Classic Navy from the header, and configure your live signature, official stamp, and logo in Invoices or Settings.',
  },
  {
    step: '03',
    titleAr: 'تسجيل المشروع وتفعيل العداد المباشر ونوتة الملاحظات الهندسية',
    titleEn: 'Create Project, Live Timer & Interactive Project Notes',
    descAr:
      'افتح تبويب «المشروعات» وأدخل اسم المشروع، العميل، الموقع، الميزانية، وتاريخ البداية. يبدأ العداد الزمني بالثانية فوراً، مع إمكانية فتح «نوتة ملاحظات المشروع» لتوثيق مهام الموقع والتصميم وطلبات العميل وقوائم الفحص.',
    descEn:
      'Open Projects and enter name, client, location, budget, and start date. The 1-second live counter starts immediately, and each project includes a dedicated Project Notes notebook with checklists & priorities.',
  },
  {
    step: '04',
    titleAr: 'استلام الدفعة المقدمة أو مبلغ المشروع (بداية الدورة المحاسبية)',
    titleEn: 'Receive Opening Advance / Project Funding (Accounting Cycle Step 1)',
    descAr:
      'ابدأ من تبويب «استلام الدفعيات» بتسجيل الدفعة المقدمة أو مبلغ المشروع بالكامل مع إرفاق إيصال التحويل الإلزامي لإصدار سند قبض رسمي A4 وباركود تحقق QR رقمي وتمويل رصيد المشروع قبل بدء الصرف.',
    descEn:
      'Start in Payments by recording the opening advance or contract installment with mandatory transfer proof to issue an official QR-verified A4 receipt voucher before project spending.',
  },
  {
    step: '05',
    titleAr: 'الصرف على المشروع: المشتريات والعمالة والمنصرفات (مع دعم التعديل)',
    titleEn: 'Project Spending: Purchases, Labor & Operational Expenses',
    descAr:
      'سجّل المشتريات والتجهيز، ثم تحضير العمالة والورديات والأجور، ثم المنصرفات اليومية مع متابعة تغطية الدورة المحاسبية. يمكن تعديل أو تصحيح أي قيد في أي مرحلة مع تحديث الإجمالي لحظياً.',
    descEn:
      'Record purchases, daily labor attendance/shifts, and operational expenses while tracking cash-cycle coverage. Any record can be edited or corrected anytime.',
  },
  {
    step: '06',
    titleAr: 'مكتبة الألوان والتشطيبات والأقمشة ومواصفات الكهرباء',
    titleEn: 'Paint Colors, Upholstery Fabrics & Electrical Specs Library',
    descAr:
      'استعن بتبويب «مكتبة الألوان والتشطيبات والكهرباء» لاختيار أكواد الطلاء ودرجاته، وخامات وأكواد الأقمشة والستائر والمفارش، ومواصفات التغذية الكهربائية (1-Phase / 3-Phase، الترددات Hz، والأمبير).',
    descEn:
      'Use Finishing & Electrical Specs to browse coded paint swatches & grades, upholstery/curtain/linen fabric specs, and electrical phase/frequency (Hz) & amperage guidelines.',
  },
  {
    step: '07',
    titleAr: 'إدارة المقاولين والمخططات الهندسية وتقارير الموقع (WIR / RFI / NCR)',
    titleEn: 'Contractors, Engineering Drawings & WIR Site Reports',
    descAr:
      'تابع عقود المقاولين والموردين وتواريخ التوريد في «دليل المهندسين»، وارفع المخططات الهندسية (PDF/صور) مع حالات الاعتماد، ووثّق تقارير الموقع وطلبات استلام الأعمال (WIR).',
    descEn:
      'Track contractor & supplier expiry dates in Directory, upload PDF/image drawings with review status, and log daily site progress and WIR/RFI/NCR reports.',
  },
  {
    step: '08',
    titleAr: 'إصدار الفاتورة A4 بدون ضريبة والنسخ الاحتياطي السحابي',
    titleEn: 'Issue Zero-Tax A4 Invoice & Cloud Backup',
    descAr:
      'رحّل البنود إلى «الفواتير والمستخلصات» واطبع مستند A4 صافي بدون ضرائب مع باركود التحقق الرقمي وروابط التواصل، ثم صدّر الجداول إلى Google Sheets أو احفظ نسخة كاملة على Google Drive.',
    descEn:
      'Push items to Invoices A4, print strictly zero-tax A4 documents with digital QR verification, and back up snapshots to Google Drive or Google Sheets.',
  },
];

const MODULES_GUIDE = [
  {
    nameAr: 'لوحة التحكم (Dashboard)',
    nameEn: 'Executive Dashboard',
    roleAr: 'مركز القيادة اللحظي للميزانيات والدفعيات والمنصرفات وصافي التدفق المالي.',
    roleEn: 'Real-time command center for budgets, payments, spend, and net cashflow.',
    featuresAr: 'مسار الدورة المحاسبية بـ 5 مراحل، رسم الصحة المالية (Recharts)، لوحة الجيولوجيا والتربة، عدادات المشروعات الحية، وتنبيهات العقود والأسعار.',
    featuresEn: '5-stage accounting cycle tracker, Financial Health chart, interactive Geology/Soil board, live timers, and alerts.',
  },
  {
    nameAr: 'المشروعات + نوتة الملاحظات',
    nameEn: 'Projects + Engineering Notes',
    roleAr: 'إدارة ملفات العملاء والمواقع مع عداد زمني حي ونوتة ملاحظات مستقلة لكل مشروع.',
    roleEn: 'Manage client projects with live execution timer and per-project interactive notes.',
    featuresAr: 'عداد حي بالثانية، مؤشر الأداء (A+ إلى C)، ونوتة ملاحظات متكاملة (فئات التصميم/الموقع/العميل/المالية، أولويات، قوائم مهام Checklist وتثبيت).',
    featuresEn: '1s live timer, KPI grade, and full Project Notes modal (categorized notes, priorities, checklists, pin & print).',
  },
  {
    nameAr: 'مكتبة الألوان والتشطيبات والكهرباء',
    nameEn: 'Colors, Fabrics & Electrical Library',
    roleAr: 'مرجع هندسي موحد للدهانات، أقمشة التنجيد والستائر والمفارش، ومواصفات الكهرباء.',
    roleEn: 'Unified technical library for paints, upholstery/curtain fabrics, and electrical power specs.',
    featuresAr: 'أكواد ودرجات ألوان الطلاء مع المعاينة ونسخ الكود، أقمشة التنجيد والستائر والمفارش بالخامة، جدول نوع الخط (1-Phase/3-Phase) والترددات Hz، ولوحة ألوان الصورة.',
    featuresEn: 'Paint swatches & codes, upholstery/curtain/linen textiles, 1-Phase/3-Phase & Hz electrical specs, plus extracted palette switcher.',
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
    featuresAr: 'إصدار سند قبض رسمي A4 مع التفقيط العربي/الإنجليزي، التوقيع، الختم، ورابط التحقق الرقمي QR.',
    featuresEn: 'Official A4 receipt voucher with Arabic/English amount-in-words, signature, stamp & QR verification.',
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
    featuresAr: 'توقيع مباشر بالقلم/اللمس، رفع الختم الرسمي، باركود التحقق الرقمي وInstagram وMessenger، وأرشيف كامل.',
    featuresEn: 'Live touch/mouse signature pad, official stamp, digital QR + Instagram & Messenger QR codes & archive.',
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
  {
    nameAr: 'الأمان وقفل الشاشة وتشفير التخزين',
    nameEn: 'Security, Auto-Lock & Vault Encryption',
    roleAr: 'تأمين النظام بكلمة مرور، قفل الشاشة بعد عدم النشاط، وتشفير بيانات localStorage.',
    roleEn: 'System password protection, inactivity auto-lock, and AES-256-GCM localStorage encryption.',
    featuresAr: 'ضبط كلمة مرور وPIN سريع، عداد خمول حي (1–240 د)، قفل عند تبديل التبويب واختصار Ctrl+L، تشفير AES-256-GCM + فاحص التخزين المباشر، صلاحيات المستخدمين وسجل الرقابة.',
    featuresEn: 'Password & Quick PIN, live idle timer (1–240m), tab-switch & Ctrl+L lock, AES-256-GCM vault + inspector, RBAC users & audit log.',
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
      <div class="sub">${isAr ? 'المشروعات والنوتة • مكتبة الألوان والكهرباء • الدفعيات والمشتريات والعمالة • الفواتير بدون ضريبة • الأمان وتشفير AES-256-GCM' : 'Projects & Notes • Paint/Fabric/Electrical Library • Ledgers • Zero-Tax A4 Invoices • AES-256-GCM Security'}</div>
      <div class="meta">
        Tel/WhatsApp: ${escapeHtml(settings.companyPhone)} | ${escapeHtml(settings.companyEmail)} | IG: ${escapeHtml(settings.companyInstagram)} | ${isAr ? 'تاريخ الإصدار:' : 'Issued:'} ${today}
      </div>
    </header>
    <main class="content">
      <h2>01. ${isAr ? 'هوية النظام والثيم المعماري ومبادئ التشغيل' : 'System Identity, Architectural Theme & Operating Principles'}</h2>
      <div class="grid-2">
        <div class="box">
          <h3>${isAr ? 'تطبيق ويب وهاتف يعمل بدون إنترنت (PWA)' : 'Offline-First Production PWA'}</h3>
          <p>${isAr ? 'يحفظ النظام بياناتك فورياً على جهازك مع إمكانية التثبيت المباشر على هواتف Android وiPhone والعمل بالموقع حتى عند انقطاع الشبكة.' : 'Persists all operations locally with instant Android & iOS installation for seamless offline site use.'}</p>
        </div>
        <div class="box">
          <h3>${isAr ? 'ثيم الألوان المعماري المستنبط من الصورة' : 'Photo-Extracted Architectural Theme'}</h3>
          <p>${isAr ? 'يتضمن النظام لوحة ألوان معمارية مستنبطة من الصورة المرجعية (الأحمر القرمزي والفحمي والذهبي والسيان) مع زر تبديل فوري في الشريط العلوي بين نمط «ألوان الصورة» والنمط الكحلي الكلاسيكي.' : 'Includes a photo-extracted architectural palette (Crimson, Charcoal, Sunset Gold & Cyan) toggleable anytime from the top header.'}</p>
        </div>
        <div class="box">
          <h3>${isAr ? 'سياسة الفواتير الصافية (بدون ضريبة)' : 'Strict Zero-Tax Billing Policy'}</h3>
          <p>${isAr ? 'جميع الفواتير والمستخلصات وسندات القبض والصرف تصدر صافية بالجنيه المصري بدون أي خانات أو نسب ضريبية، مرفقة بالتوقيع المباشر والختم الرسمي وباركود التحقق.' : 'All A4 invoices, extracts, and vouchers calculate net totals strictly with zero tax lines, complete with live signature, official stamp, and verification QR codes.'}</p>
        </div>
      </div>

      <h2>02. ${isAr ? 'دليل البدء من الصفر (8 خطوات عملية)' : 'Zero-Start Quick Workflow (8 Steps)'}</h2>
      ${stepsHtml}

      <h2>03. ${isAr ? 'شرح أقسام النظام الـ 15 بالتفصيل' : 'Complete Reference of All 15 Modules'}</h2>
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

      <h2>04. ${isAr ? 'نظام الأمان وقفل الشاشة وتشفير localStorage' : 'System Security, Auto-Lock & localStorage Encryption'}</h2>
      <div class="grid-2">
        <div class="box">
          <h3>${isAr ? 'كلمة مرور النظام والقفل التلقائي عند عدم النشاط' : 'System Password & Inactivity Auto-Lock'}</h3>
          <p>${isAr ? 'يراقب النظام حركة المؤشر ولوحة المفاتيح واللمس ويعرض عداداً تنازلياً حياً، ويقفل الشاشة تلقائياً بعد المدة المحددة (1 إلى 240 دقيقة) أو فور الانتقال لتبويب آخر أو بالضغط على (Ctrl+L). البيانات المبدئية الافتراضية للمدير العام هي (Admin#2026) ورمز PIN (2026) ويُنصح بتغييرها فور التشغيل.' : 'Tracks user activity with a live idle countdown (1–240m), tab-switch lock, and Ctrl+L shortcut. Default Admin password is (Admin#2026) and PIN (2026); change immediately after setup.'}</p>
        </div>
        <div class="box">
          <h3>${isAr ? 'تشفير البيانات الحساسة في localStorage (AES-256-GCM)' : 'Sensitive Data Encryption (AES-256-GCM)'}</h3>
          <p>${isAr ? 'عند تفعيل التشفير من تبويب الأمان، يتم تشفير المشروعات والدفعيات والمنصرفات والمشتريات والأجور والفواتير وكلمات المرور بخوارزمية AES-256-GCM واشتقاق مفاتيح PBKDF2-SHA256، وتُطلب كلمة المرور أو رمز PIN لفك التشفير عند إعادة فتح المتصفح.' : 'Encrypts projects, ledgers, payroll, invoices, drawings, and credentials using AES-256-GCM + PBKDF2-SHA256 before writing to localStorage, unlocking via password or PIN on reload.'}</p>
        </div>
      </div>

      <h2>05. ${isAr ? 'منظومة التنبيهات التلقائية والرقابة' : 'Automated Monitoring & Alerts'}</h2>
      <ul>
        <li><strong>${isAr ? 'تنبيهات عقود المقاولين والتوريدات:' : 'Contractor & Supply Expiry Alerts:'}</strong> ${isAr ? 'فحص تلقائي يومي لتواريخ انتهاء العقود وأوامر التوريد داخل تبويب دليل المهندسين مع تصنيف (منتهي / حرج ≤7 أيام / قريب الانتهاء) وتجديد بضغطة واحدة (+30 أو +90 يوماً) ومراسلة واتساب فورية.' : 'Daily automated monitoring inside Directory classifying deadlines as Expired, Critical (≤7d), or Upcoming with 1-click +30/+90 day renewal and WhatsApp contact.'}</li>
        <li><strong>${isAr ? 'تنبيه المنصرفات كل 6 ساعات:' : '6-Hour Expense Logging Reminder:'}</strong> ${isAr ? 'عداد تنازلي مستمر مع تنبيه صوتي وإشعار متصفح لضمان تسجيل كافة المنصرفات اليومية أولاً بأول.' : 'Continuous 6-hour countdown with chime & browser alert to keep daily operational spend current.'}</li>
        <li><strong>${isAr ? 'تنبيهات تفاوت أسعار السوق:' : 'BOQ Market Price Variance Alerts:'}</strong> ${isAr ? 'رصد الفروقات السعرية ≥10% (قابل للتعديل) مقارنة بأسعار السوق وتحديث السعر التنافسي بضغطة واحدة.' : 'Flags items differing ≥10% vs market quotes and updates competitive pricing in one click.'}</li>
        <li><strong>${isAr ? 'تصفير وتفريغ النظام عند الحاجة:' : 'On-Demand Zero-Reset:'}</strong> ${isAr ? 'من نافذة الإعدادات يمكنك تفريغ جميع المعاملات والعملاء والعمالة والعداد المالي إلى الصفر في أي وقت مع الاحتفاظ بقاعدة بنود البناء وإعدادات الشركة.' : 'Reset all operational ledgers, projects, clients, and labor back to zero anytime from Settings while preserving company branding and the BOQ price catalog.'}</li>
      </ul>

      <h2>06. ${isAr ? 'المزامنة السحابية وتثبيت الهاتف وبناء GitHub Actions' : 'Cloud Sync, Mobile PWA & GitHub Actions CI'}</h2>
      <div class="grid-2">
        <div class="box">
          <h3>Google Drive • Google Sheets • Gmail</h3>
          <p>${isAr ? 'ارفع نسخة احتياطية JSON كاملة إلى Google Drive واسترجعها بأي جهاز، أو صدّر 6 جداول محاسبية منظمة إلى Google Sheets، أو أرسل النسخة إلى بريدك الإلكتروني عبر Gmail.' : 'Upload/restore complete JSON backups via Google Drive, export 6 structured ledgers to Google Sheets, or email backups via Gmail.'}</p>
        </div>
        <div class="box">
          <h3>Android Chrome & iOS Safari PWA + GitHub Actions CI</h3>
          <p>${isAr ? 'على Android اضغط «تثبيت التطبيق»، وعلى iPhone اختر «إضافة إلى الشاشة الرئيسية». كما يتضمن المستودع سير عمل تلقائي عبر GitHub Actions (.github/workflows/build.yml) لتشغيل فحص TypeScript والاختبارات وبناء المشروع تلقائياً عند كل Push.' : 'Install as PWA on Android or iOS. Repository also includes .github/workflows/build.yml to automatically run lint, unit tests, and production build on every push.'}</p>
        </div>
      </div>

      <h2>07. ${isAr ? 'روتين التشغيل القياسي (يومي / أسبوعي / شهري)' : 'Standard Site Routine (Daily / Weekly / Monthly)'}</h2>
      <ul>
        <li><strong>${isAr ? 'يومياً:' : 'Daily:'}</strong> ${isAr ? 'تحضير العمالة والورديات، مراجعة مؤشر أمان الصب والطقس بلوحة التحكم، تحديث نوتة ملاحظات المشروع، تسجيل المنصرفات عند تنبيه الـ 6 ساعات، وتوثيق تقارير WIR وقفل الشاشة عند مغادرة الجهاز.' : 'Log worker attendance, check concrete weather safety, update Project Notes, record expenses on 6h alerts, file WIR reports & lock screen when away.'}</li>
        <li><strong>${isAr ? 'أسبوعياً:' : 'Weekly:'}</strong> ${isAr ? 'مراجعة الصحة المالية والرسوم البيانية للمنصرفات، تسوية المشتريات الآجلة، فحص تنبيهات عقود المقاولين، ومراجعة سجل الرقابة والأمان.' : 'Review Financial Health & Expense charts, settle credit purchases, check contractor/supply expiry alerts & review Security Audit Log.'}</li>
        <li><strong>${isAr ? 'شهرياً:' : 'Monthly:'}</strong> ${isAr ? 'إصدار المستخلصات A4 المعتمدة، تحديث أسعار قاعدة بنود البناء وفق السوق، مراجعة مواصفات الألوان والكهرباء، وحفظ نسخة احتياطية على Google Drive وGoogle Sheets.' : 'Issue formal A4 certificates, benchmark BOQ database prices, review paint/electrical specs & archive backups on Google Drive & Sheets.'}</li>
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
            <div className="logo-badge w-14 h-14 sm:w-16 sm:h-16 rounded-full p-1.5 flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-white/30">
              <img
                src={logoSrc}
                alt={settings.brandName}
                className="w-full h-full object-contain rounded-full"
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
              ? 'صُمم هذا النظام خصيصاً لشركة Precise Engineering Co. بإدارة المهندس المعماري لؤي حسين درار ليكون منصة تنفيذية ومالية موحدة تجمع بين إدارة المواقع الهندسية، الرقابة المحاسبية الفورية، الفوترة الصافية بدون ضرائب، والعمل الميداني دون الحاجة لاتصال دائم بالإنترنت.'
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
                {isAr ? 'هوية الألوان والثيم المعماري' : 'Photo Theme & Custom Branding'}
              </div>
              <p className="text-slate-600 leading-relaxed">
                {isAr
                  ? 'تبديل فوري بين العربية (RTL) والإنجليزية (LTR)، وتبديل بين ثيم «ألوان الصورة» المعماري والنمط الكحلي الكلاسيكي وتخصيص الشعارات.'
                  : 'Instant Arabic RTL / English LTR switch, photo-extracted Architectural Crimson vs Classic Navy theme toggle & custom branding.'}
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
              {isAr ? 'دليل البدء من الصفر — 8 خطوات عملية للتشغيل' : 'Zero-Start Quick Workflow — 8 Practical Steps'}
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

      {/* Chapter 3: All 15 Modules Explained */}
      {shouldRender('modules') && (
        <section id="booklet-ch-modules" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-break-before">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 03' : 'Chapter 03'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'شرح أقسام النظام الـ 15 وطريقة عمل كل قسم' : 'Detailed Reference of All 15 System Modules'}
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

      {/* Chapter 4: Security, Auto-Lock & localStorage Encryption */}
      {shouldRender('security') && (
        <section id="booklet-ch-security" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#BA1A24] tabular-nums">
              {isAr ? 'الفصل 04' : 'Chapter 04'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr
                ? 'لوحة التأمين وقفل الشاشة وتشفير التخزين المحلي (AES-256-GCM)'
                : 'Security Center, Auto-Lock & localStorage Vault Encryption'}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-1.5">
              <div className="font-black text-[#BA1A24]">
                {isAr ? '1. ضبط كلمة مرور النظام ورمز PIN السريع' : '1. System Password & Quick PIN Policy'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'يتيح قسم «الأمان وقفل الشاشة» تعيين كلمة مرور قوية للنظام مع مؤشر قوة فوري ورمز PIN سريع (4–6 أرقام). الدخول الافتراضي الأول للمدير هو Admin#2026 ورمز PIN (2026) ويوصى بتغييرهما فور بدء الاستخدام.'
                  : 'Set a custom master system password with live strength feedback plus an optional 4–6 digit Quick PIN. Initial Admin defaults are Admin#2026 / PIN 2026.'}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5">
              <div className="font-black text-amber-900">
                {isAr ? '2. القفل التلقائي بعد فترة عدم النشاط' : '2. Inactivity Auto-Lock Engine'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'يراقب النظام حركة المؤشر ولوحة المفاتيح واللمس ويعرض عداداً تنازلياً حياً، ويقفل الشاشة تلقائياً عند انتهاء المهلة (1–240 دقيقة)، أو عند الانتقال لتبويب آخر، أو فوراً باختصار Ctrl+L مع تجميد مؤقت عند المحاولات الخاطئة.'
                  : 'Tracks pointer/keyboard/touch idle time with a live countdown, auto-locks on timeout (1–240 min), on tab switch, or instantly via Ctrl+L with failed-attempt lockout.'}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-1.5">
              <div className="font-black text-emerald-900">
                {isAr ? '3. تشفير البيانات الحساسة في localStorage' : '3. AES-256-GCM localStorage Encryption'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'بتفعيل خيار التشفير يتم تحويل المشروعات والدفعيات والمنصرفات والمشتريات والأجور والفواتير والمخططات وكلمات المرور إلى خزنة مشفرة بخوارزمية AES-256-GCM ومفتاح مشتق بـ PBKDF2-SHA256، مع فاحص تخزين مباشر يثبت عدم وجود نصوص صريحة.'
                  : 'Encrypts projects, ledgers, payroll, invoices, drawings, and credentials into an AES-256-GCM + PBKDF2-SHA256 vault envelope verified by a live localStorage inspector.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
              <div className="font-black text-[#0b2242]">
                {isAr ? '4. المستخدمون والصلاحيات وسجل الرقابة (Audit Log)' : '4. RBAC Users & Security Audit Log'}
              </div>
              <p className="text-slate-700 leading-relaxed">
                {isAr
                  ? 'إدارة حسابات الفريق (مدير النظام، مهندس الموقع، المحاسب المالي) مع صلاحيات مخصصة لكل دور وتبديل الجلسات وتصدير سجل الرقابة الأمني JSON لأحداث الدخول والقفل وتغيير كلمات المرور.'
                  : 'Manage multi-role accounts (Admin, Site Engineer, Accountant) with granular permissions, quick user switching, and exportable JSON audit logs.'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Chapter 5: Automated Alerts & Financial Controls */}
      {shouldRender('alerts') && (
        <section id="booklet-ch-alerts" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 05' : 'Chapter 05'}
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

      {/* Chapter 6: Cloud Sync, Mobile PWA & GitHub Actions */}
      {shouldRender('cloud_pwa') && (
        <section id="booklet-ch-cloud_pwa" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 06' : 'Chapter 06'}
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#0b2242]">
              {isAr ? 'المزامنة السحابية، تطبيق الهاتف (PWA)، وبناء GitHub Actions' : 'Cloud Sync, Mobile PWA & GitHub Actions CI'}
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
                <span>{isAr ? 'الهاتف (PWA & APK) وتكامل GitHub CI' : 'Phone (PWA & APK) & GitHub CI'}</span>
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
                  <strong>GitHub Actions CI:</strong>{' '}
                  {isAr
                    ? 'ملف (.github/workflows/build.yml) يتحقق تلقائياً عند كل Push من سلامة TypeScript واختبارات الوحدات وبناء الإنتاج Vite، بجانب ملفات Capacitor لإصدار APK.'
                    : 'Automated (.github/workflows/build.yml) checks TypeScript, unit tests, and Vite build on every push alongside Capacitor Android APK readiness.'}
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Chapter 7: Daily / Weekly / Monthly Site Routine */}
      {shouldRender('checklist') && (
        <section id="booklet-ch-checklist" className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 booklet-avoid-break">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-extrabold text-[#1e4e8c] tabular-nums">
              {isAr ? 'الفصل 07' : 'Chapter 07'}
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
                  <span>{isAr ? 'تحديث نوتة ملاحظات المشروع وقوائم المهام الميدانية.' : 'Update Project Notes & site checklists.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'تسجيل المنصرفات عند تنبيه الـ 6 ساعات وإرفاق الإيصال.' : 'Log expenses on 6h alert with receipt.'}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{isAr ? 'رفع تقارير WIR وقفل الشاشة بـ (Ctrl+L) عند المغادرة.' : 'Log WIR reports & lock screen (Ctrl+L) when stepping away.'}</span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
              <div className="font-black text-[#0b2242]">{isAr ? 'روتين أسبوعي (رقابة وأمان)' : 'Weekly Control & Audit'}</div>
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
                  <span>{isAr ? 'مراجعة سجل الرقابة والأمان وحالة تشفير التخزين المحلي.' : 'Inspect Security Audit Log & localStorage encryption state.'}</span>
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
                  <span>{isAr ? 'مقارنة أسعار قاعدة البنود بالسوق ومواصفات الألوان والكهرباء.' : 'Benchmark BOQ prices & review finishing/electrical specs.'}</span>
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
  const [exportingPdf, setExportingPdf] = useState(false);
  const bookletContentRef = useRef<HTMLDivElement | null>(null);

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

  const handleDownloadPdfBooklet = async () => {
    setExportingPdf(true);
    try {
      const target = bookletContentRef.current || document.getElementById('print-booklet-root');
      const fileName = `Precise_Engineering_System_Booklet_${settings.lang.toUpperCase()}_${getEgyptDateISO()}.pdf`;
      await exportElementToPdf(target, {
        filename: fileName,
        orientation: 'portrait',
        marginMm: 8,
        scale: 1.35,
      });
      onToast(isAr ? `تم تحميل كتيب النظام بصيغة PDF (${fileName})` : `Downloaded ${fileName}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Booklet PDF export failed', 'error');
    } finally {
      setExportingPdf(false);
    }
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
              <span>{isAr ? 'HTML' : 'HTML'}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdfBooklet}
              data-testid="download-booklet-pdf-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white px-3.5 py-2 text-xs font-black shadow-sm cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{exportingPdf ? (isAr ? 'جاري الإنشاء...' : 'Generating...') : isAr ? 'حفظ PDF' : 'Save PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              data-testid="print-booklet-pdf-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0b2242] px-3.5 py-2 text-xs font-black shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAr ? 'طباعة' : 'Print'}</span>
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
            <span>{isAr ? 'الكتيب الكامل (7 فصول)' : 'Full Booklet (7 Chapters)'}</span>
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
          <div ref={bookletContentRef} className="max-w-4xl mx-auto">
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
