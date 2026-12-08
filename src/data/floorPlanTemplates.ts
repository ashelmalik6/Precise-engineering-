import type {
  FloorPlanElement,
  FloorPlanElementCategory,
  FloorPlanProject,
  FloorPlanTemplateType,
  Lang,
} from '../types';

export interface FloorPlanColorSwatch {
  id: string;
  hex: string;
  strokeHex: string;
  nameAr: string;
  nameEn: string;
  group: 'wall' | 'floor' | 'wood' | 'network' | 'accent';
}

export interface FloorPlanCatalogEntry {
  kind: string;
  category: FloorPlanElementCategory;
  labelAr: string;
  labelEn: string;
  iconKey: string;
  circleClass: string;
  widthM: number;
  lengthM: number;
  heightM: number;
  thicknessM?: number;
  fillColor: string;
  strokeColor: string;
}

export interface FloorPlanPresetInfo {
  type: FloorPlanTemplateType;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  iconKey: string;
  circleClass: string;
  defaultAreaLabelAr: string;
  defaultAreaLabelEn: string;
}

export interface FloorPlanMetricsSummary {
  roomCount: number;
  wallCount: number;
  doorCount: number;
  windowCount: number;
  networkCount: number;
  furnitureCount: number;
  totalElements: number;
  totalRoomAreaM2: number;
  totalWallLengthM: number;
  grossWallSurfaceM2: number;
  openingAreaM2: number;
  netWallSurfaceM2: number;
}

export const FLOOR_PLAN_COLOR_SWATCHES: FloorPlanColorSwatch[] = [
  { id: 'c_limestone', hex: '#F1F5F9', strokeHex: '#475569', nameAr: 'أبيض معماري', nameEn: 'Architectural White', group: 'floor' },
  { id: 'c_sand', hex: '#FEF3C7', strokeHex: '#B45309', nameAr: 'بيج رملي دافئ', nameEn: 'Warm Sand', group: 'floor' },
  { id: 'c_sky', hex: '#E0F2FE', strokeHex: '#0369A1', nameAr: 'أزرق سماوي هادئ', nameEn: 'Soft Sky Blue', group: 'floor' },
  { id: 'c_mint', hex: '#DCFCE7', strokeHex: '#15803D', nameAr: 'أخضر نعناعي', nameEn: 'Mint Fresh', group: 'floor' },
  { id: 'c_lavender', hex: '#EDE9FE', strokeHex: '#6D28D9', nameAr: 'لافندر مودرن', nameEn: 'Modern Lavender', group: 'floor' },
  { id: 'c_rose', hex: '#FFE4E6', strokeHex: '#BE123C', nameAr: 'وردي ترابي', nameEn: 'Terracotta Rose', group: 'floor' },
  { id: 'c_navy', hex: '#1E3A8A', strokeHex: '#0F172A', nameAr: 'أزرق هندسي عميق', nameEn: 'Engineering Navy', group: 'wall' },
  { id: 'c_charcoal', hex: '#334155', strokeHex: '#0F172A', nameAr: 'رمادي فحمي للحوائط', nameEn: 'Charcoal Wall', group: 'wall' },
  { id: 'c_concrete', hex: '#94A3B8', strokeHex: '#334155', nameAr: 'رمادي خرساني', nameEn: 'Concrete Grey', group: 'wall' },
  { id: 'c_walnut', hex: '#78350F', strokeHex: '#451A03', nameAr: 'خشب جوز غامق', nameEn: 'Dark Walnut Wood', group: 'wood' },
  { id: 'c_oak', hex: '#D97706', strokeHex: '#78350F', nameAr: 'خشب بلوط طبيعي', nameEn: 'Natural Oak', group: 'wood' },
  { id: 'c_teak', hex: '#B45309', strokeHex: '#713F12', nameAr: 'خشب تيك للأبواب', nameEn: 'Teak Door Wood', group: 'wood' },
  { id: 'c_elec', hex: '#F59E0B', strokeHex: '#B45309', nameAr: 'شبكة كهرباء (أصفر)', nameEn: 'Electrical Grid', group: 'network' },
  { id: 'c_plumb', hex: '#0284C7', strokeHex: '#075985', nameAr: 'شبكة مياه (أزرق)', nameEn: 'Water Supply', group: 'network' },
  { id: 'c_hvac', hex: '#0D9488', strokeHex: '#115E59', nameAr: 'تكييف وتهوية (فيروزي)', nameEn: 'HVAC Teal', group: 'network' },
  { id: 'c_crimson', hex: '#DC2626', strokeHex: '#7F1D1D', nameAr: 'أحمر تمييز وإنذار', nameEn: 'Crimson Accent', group: 'accent' },
];

export const FLOOR_PLAN_PRESETS: FloorPlanPresetInfo[] = [
  {
    type: 'apartment',
    labelAr: 'شقة سكنية متكاملة',
    labelEn: 'Full Apartment',
    descAr: 'ريسبشن + صالة طعام + 2 غرف نوم + مطبخ + حمام + شبكة كهرباء ومياه',
    descEn: 'Reception, dining, 2 bedrooms, kitchen, bath & MEP grids',
    iconKey: 'building',
    circleClass: 'bg-sky-100 text-[#1e4e8c]',
    defaultAreaLabelAr: '135 م² تقريباً',
    defaultAreaLabelEn: '~135 m²',
  },
  {
    type: 'house',
    labelAr: 'منزل / فيلا عائلية',
    labelEn: 'Family House / Villa',
    descAr: 'مدخل مستقل + مجلس + معيشة + 3 غرف + مطبخ كبير + تراس وشبكات',
    descEn: 'Private entry, majlis, living, 3 rooms, large kitchen & terrace',
    iconKey: 'home',
    circleClass: 'bg-emerald-100 text-emerald-700',
    defaultAreaLabelAr: '210 م² تقريباً',
    defaultAreaLabelEn: '~210 m²',
  },
  {
    type: 'office',
    labelAr: 'مكتب هندسي وشركات',
    labelEn: 'Corporate Office',
    descAr: 'استقبال + مكتب مدير + قاعة اجتماعات + صالة موظفين + شبكة بيانات',
    descEn: 'Reception, director suite, boardroom, open desks & IT network',
    iconKey: 'briefcase',
    circleClass: 'bg-indigo-100 text-indigo-700',
    defaultAreaLabelAr: '110 م² تقريباً',
    defaultAreaLabelEn: '~110 m²',
  },
  {
    type: 'studio',
    labelAr: 'استوديو عصري',
    labelEn: 'Modern Studio',
    descAr: 'مساحة مفتوحة للنوم والمعيشة + ركن مطبخ أمريكي + حمام + بلكونة',
    descEn: 'Open sleeping/living zone, kitchenette, bath & balcony',
    iconKey: 'sparkles',
    circleClass: 'bg-amber-100 text-amber-800',
    defaultAreaLabelAr: '55 م² تقريباً',
    defaultAreaLabelEn: '~55 m²',
  },
  {
    type: 'blank',
    labelAr: 'مخطط فارغ مخصص',
    labelEn: 'Blank Custom Plan',
    descAr: 'ابدأ من الصفر بتركيب الحوائط والغرف والأبواب والشبكات والمقاسات',
    descEn: 'Start from scratch assembling walls, rooms, doors & networks',
    iconKey: 'plus_grid',
    circleClass: 'bg-slate-200 text-slate-700',
    defaultAreaLabelAr: 'مساحة حرة',
    defaultAreaLabelEn: 'Custom Grid',
  },
];

export const FLOOR_PLAN_CATALOG: FloorPlanCatalogEntry[] = [
  // ---- Rooms (Home, Apartment, Office) ----
  {
    kind: 'living_room',
    category: 'room',
    labelAr: 'صالة / ريسبشن',
    labelEn: 'Living / Reception',
    iconKey: 'sofa',
    circleClass: 'bg-sky-100 text-[#1e4e8c]',
    widthM: 5.5,
    lengthM: 4.5,
    heightM: 3.0,
    fillColor: '#E0F2FE',
    strokeColor: '#0369A1',
  },
  {
    kind: 'master_bedroom',
    category: 'room',
    labelAr: 'غرفة نوم رئيسية',
    labelEn: 'Master Bedroom',
    iconKey: 'bed_double',
    circleClass: 'bg-indigo-100 text-indigo-700',
    widthM: 4.5,
    lengthM: 4.0,
    heightM: 3.0,
    fillColor: '#EDE9FE',
    strokeColor: '#6D28D9',
  },
  {
    kind: 'bedroom',
    category: 'room',
    labelAr: 'غرفة نوم / أطفال',
    labelEn: 'Bedroom',
    iconKey: 'bed_single',
    circleClass: 'bg-violet-100 text-violet-700',
    widthM: 3.8,
    lengthM: 3.6,
    heightM: 3.0,
    fillColor: '#F3E8FF',
    strokeColor: '#7E22CE',
  },
  {
    kind: 'kitchen',
    category: 'room',
    labelAr: 'مطبخ',
    labelEn: 'Kitchen',
    iconKey: 'utensils',
    circleClass: 'bg-amber-100 text-amber-800',
    widthM: 3.5,
    lengthM: 3.2,
    heightM: 3.0,
    fillColor: '#FEF3C7',
    strokeColor: '#B45309',
  },
  {
    kind: 'bathroom',
    category: 'room',
    labelAr: 'حمام / دورة مياه',
    labelEn: 'Bathroom',
    iconKey: 'bath',
    circleClass: 'bg-cyan-100 text-cyan-700',
    widthM: 2.4,
    lengthM: 2.2,
    heightM: 2.8,
    fillColor: '#CFFAFE',
    strokeColor: '#0E7490',
  },
  {
    kind: 'dining_room',
    category: 'room',
    labelAr: 'غرفة طعام / سفرة',
    labelEn: 'Dining Room',
    iconKey: 'dining',
    circleClass: 'bg-rose-100 text-rose-700',
    widthM: 4.0,
    lengthM: 3.5,
    heightM: 3.0,
    fillColor: '#FFE4E6',
    strokeColor: '#BE123C',
  },
  {
    kind: 'balcony',
    category: 'room',
    labelAr: 'بلكونة / تراس',
    labelEn: 'Balcony / Terrace',
    iconKey: 'sun',
    circleClass: 'bg-emerald-100 text-emerald-700',
    widthM: 4.0,
    lengthM: 1.8,
    heightM: 3.0,
    fillColor: '#DCFCE7',
    strokeColor: '#15803D',
  },
  {
    kind: 'director_office',
    category: 'room',
    labelAr: 'مكتب مدير تنفيذي',
    labelEn: 'Executive Office',
    iconKey: 'briefcase',
    circleClass: 'bg-slate-200 text-[#0b2242]',
    widthM: 4.5,
    lengthM: 4.0,
    heightM: 3.2,
    fillColor: '#E2E8F0',
    strokeColor: '#1E293B',
  },
  {
    kind: 'meeting_room',
    category: 'room',
    labelAr: 'قاعة اجتماعات',
    labelEn: 'Meeting Room',
    iconKey: 'users',
    circleClass: 'bg-blue-100 text-blue-800',
    widthM: 5.5,
    lengthM: 4.2,
    heightM: 3.2,
    fillColor: '#DBEAFE',
    strokeColor: '#1D4ED8',
  },
  {
    kind: 'open_workspace',
    category: 'room',
    labelAr: 'صالة عمل موظفين',
    labelEn: 'Open Workspace',
    iconKey: 'monitor',
    circleClass: 'bg-teal-100 text-teal-800',
    widthM: 6.5,
    lengthM: 5.0,
    heightM: 3.2,
    fillColor: '#CCFBF1',
    strokeColor: '#0F766E',
  },
  {
    kind: 'corridor',
    category: 'room',
    labelAr: 'طرقة / ممر توزيع',
    labelEn: 'Corridor / Hallway',
    iconKey: 'move_horizontal',
    circleClass: 'bg-stone-200 text-stone-700',
    widthM: 4.5,
    lengthM: 1.4,
    heightM: 3.0,
    fillColor: '#F5F5F4',
    strokeColor: '#57534E',
  },

  // ---- Walls & Structural Elements ----
  {
    kind: 'exterior_wall',
    category: 'wall',
    labelAr: 'حائط خارجي (25 سم)',
    labelEn: 'Exterior Wall (25cm)',
    iconKey: 'brick',
    circleClass: 'bg-slate-200 text-slate-800',
    widthM: 4.0,
    lengthM: 0.25,
    heightM: 3.0,
    thicknessM: 0.25,
    fillColor: '#1E293B',
    strokeColor: '#0F172A',
  },
  {
    kind: 'interior_wall',
    category: 'wall',
    labelAr: 'حائط / قاطع داخلي (12 سم)',
    labelEn: 'Interior Partition (12cm)',
    iconKey: 'wall_line',
    circleClass: 'bg-zinc-200 text-zinc-800',
    widthM: 3.5,
    lengthM: 0.14,
    heightM: 3.0,
    thicknessM: 0.12,
    fillColor: '#475569',
    strokeColor: '#1E293B',
  },
  {
    kind: 'concrete_column',
    category: 'wall',
    labelAr: 'عمود خرساني',
    labelEn: 'Concrete Column',
    iconKey: 'square_dot',
    circleClass: 'bg-stone-300 text-stone-900',
    widthM: 0.45,
    lengthM: 0.45,
    heightM: 3.0,
    thicknessM: 0.45,
    fillColor: '#0F172A',
    strokeColor: '#334155',
  },

  // ---- Doors & Windows ----
  {
    kind: 'single_door',
    category: 'door',
    labelAr: 'باب غرفة مفصلي (90 سم)',
    labelEn: 'Room Swing Door (90cm)',
    iconKey: 'door_open',
    circleClass: 'bg-amber-100 text-amber-800',
    widthM: 0.9,
    lengthM: 0.9,
    heightM: 2.15,
    thicknessM: 0.05,
    fillColor: '#FEF3C7',
    strokeColor: '#92400E',
  },
  {
    kind: 'main_double_door',
    category: 'door',
    labelAr: 'باب مدخل مزدوج (1.60 م)',
    labelEn: 'Main Double Door (1.6m)',
    iconKey: 'door_closed',
    circleClass: 'bg-orange-100 text-orange-800',
    widthM: 1.6,
    lengthM: 0.9,
    heightM: 2.3,
    thicknessM: 0.06,
    fillColor: '#FFEDD5',
    strokeColor: '#7C2D12',
  },
  {
    kind: 'sliding_door',
    category: 'door',
    labelAr: 'باب سحاب / بلكونة (1.80 م)',
    labelEn: 'Sliding Glass Door (1.8m)',
    iconKey: 'panel_split',
    circleClass: 'bg-sky-100 text-sky-800',
    widthM: 1.8,
    lengthM: 0.25,
    heightM: 2.2,
    thicknessM: 0.08,
    fillColor: '#BAE6FD',
    strokeColor: '#0369A1',
  },
  {
    kind: 'window_standard',
    category: 'window',
    labelAr: 'شباك ألوميتال (1.50 م)',
    labelEn: 'Aluminum Window (1.5m)',
    iconKey: 'window',
    circleClass: 'bg-cyan-100 text-cyan-800',
    widthM: 1.5,
    lengthM: 0.22,
    heightM: 1.3,
    thicknessM: 0.12,
    fillColor: '#BAE6FD',
    strokeColor: '#0284C7',
  },
  {
    kind: 'glass_facade',
    category: 'window',
    labelAr: 'واجهة زجاجية مكتبية (2.60 م)',
    labelEn: 'Office Glass Facade (2.6m)',
    iconKey: 'maximize',
    circleClass: 'bg-blue-100 text-blue-800',
    widthM: 2.6,
    lengthM: 0.22,
    heightM: 2.4,
    thicknessM: 0.1,
    fillColor: '#E0F2FE',
    strokeColor: '#1D4ED8',
  },

  // ---- MEP & Building Networks ----
  {
    kind: 'electrical_network',
    category: 'network',
    labelAr: 'شبكة ولوحة كهرباء',
    labelEn: 'Electrical Grid & Panel',
    iconKey: 'zap',
    circleClass: 'bg-amber-100 text-amber-700',
    widthM: 4.5,
    lengthM: 0.35,
    heightM: 0.2,
    thicknessM: 0.05,
    fillColor: '#FEF3C7',
    strokeColor: '#D97706',
  },
  {
    kind: 'plumbing_water',
    category: 'network',
    labelAr: 'شبكة تغذية المياه والسباكة',
    labelEn: 'Water Supply Piping',
    iconKey: 'droplet',
    circleClass: 'bg-sky-100 text-sky-700',
    widthM: 4.0,
    lengthM: 0.3,
    heightM: 0.15,
    thicknessM: 0.04,
    fillColor: '#E0F2FE',
    strokeColor: '#0284C7',
  },
  {
    kind: 'drainage_network',
    category: 'network',
    labelAr: 'شبكة صرف صحي',
    labelEn: 'Drainage & Sewer Line',
    iconKey: 'waves',
    circleClass: 'bg-emerald-100 text-emerald-700',
    widthM: 3.5,
    lengthM: 0.32,
    heightM: 0.15,
    thicknessM: 0.11,
    fillColor: '#DCFCE7',
    strokeColor: '#15803D',
  },
  {
    kind: 'hvac_network',
    category: 'network',
    labelAr: 'شبكة تكييف وتهوية HVAC',
    labelEn: 'HVAC Cooling & Ducts',
    iconKey: 'wind',
    circleClass: 'bg-teal-100 text-teal-700',
    widthM: 4.2,
    lengthM: 0.45,
    heightM: 0.35,
    thicknessM: 0.3,
    fillColor: '#CCFBF1',
    strokeColor: '#0D9488',
  },
  {
    kind: 'data_cctv_network',
    category: 'network',
    labelAr: 'شبكة إنترنت وكاميرات CCTV',
    labelEn: 'Data & CCTV Network',
    iconKey: 'wifi',
    circleClass: 'bg-violet-100 text-violet-700',
    widthM: 4.0,
    lengthM: 0.3,
    heightM: 0.15,
    thicknessM: 0.03,
    fillColor: '#EDE9FE',
    strokeColor: '#6D28D9',
  },

  // ---- Home, Apartment & Office Furniture ----
  {
    kind: 'sofa_set',
    category: 'furniture',
    labelAr: 'كنبة صالة / أنتريه',
    labelEn: 'Living Room Sofa',
    iconKey: 'sofa',
    circleClass: 'bg-rose-100 text-rose-700',
    widthM: 2.4,
    lengthM: 0.95,
    heightM: 0.85,
    fillColor: '#FDA4AF',
    strokeColor: '#9F1239',
  },
  {
    kind: 'bed_double_item',
    category: 'furniture',
    labelAr: 'سرير مزدوج (180×200)',
    labelEn: 'King / Queen Bed',
    iconKey: 'bed_double',
    circleClass: 'bg-indigo-100 text-indigo-700',
    widthM: 1.9,
    lengthM: 2.1,
    heightM: 0.65,
    fillColor: '#C7D2FE',
    strokeColor: '#3730A3',
  },
  {
    kind: 'wardrobe_item',
    category: 'furniture',
    labelAr: 'دولاب ملابس',
    labelEn: 'Wardrobe Closet',
    iconKey: 'archive',
    circleClass: 'bg-amber-100 text-amber-800',
    widthM: 2.2,
    lengthM: 0.65,
    heightM: 2.4,
    fillColor: '#FDE68A',
    strokeColor: '#78350F',
  },
  {
    kind: 'dining_table_item',
    category: 'furniture',
    labelAr: 'طاولة طعام 6 كراسي',
    labelEn: 'Dining Table (6 Seats)',
    iconKey: 'dining',
    circleClass: 'bg-orange-100 text-orange-800',
    widthM: 1.9,
    lengthM: 1.0,
    heightM: 0.78,
    fillColor: '#FED7AA',
    strokeColor: '#9A3412',
  },
  {
    kind: 'kitchen_counter',
    category: 'furniture',
    labelAr: 'كاونتر وحوض مطبخ',
    labelEn: 'Kitchen Counter & Sink',
    iconKey: 'utensils',
    circleClass: 'bg-stone-200 text-stone-800',
    widthM: 2.6,
    lengthM: 0.65,
    heightM: 0.9,
    fillColor: '#D6D3D1',
    strokeColor: '#44403C',
  },
  {
    kind: 'bath_fixture',
    category: 'furniture',
    labelAr: 'طقم حمام وبانيو',
    labelEn: 'Bathtub & Vanity Set',
    iconKey: 'bath',
    circleClass: 'bg-cyan-100 text-cyan-800',
    widthM: 1.7,
    lengthM: 0.8,
    heightM: 0.6,
    fillColor: '#A5F3FC',
    strokeColor: '#155E75',
  },
  {
    kind: 'office_desk',
    category: 'furniture',
    labelAr: 'مكتب عمل تنفيذي',
    labelEn: 'Executive Office Desk',
    iconKey: 'briefcase',
    circleClass: 'bg-slate-200 text-slate-800',
    widthM: 1.8,
    lengthM: 0.85,
    heightM: 0.76,
    fillColor: '#CBD5E1',
    strokeColor: '#1E293B',
  },
  {
    kind: 'conference_table',
    category: 'furniture',
    labelAr: 'طاولة اجتماعات مكتبية',
    labelEn: 'Conference Table',
    iconKey: 'users',
    circleClass: 'bg-blue-100 text-blue-800',
    widthM: 3.2,
    lengthM: 1.3,
    heightM: 0.76,
    fillColor: '#BFDBFE',
    strokeColor: '#1E40AF',
  },
  {
    kind: 'workstation_desk',
    category: 'furniture',
    labelAr: 'محطة عمل موظفين',
    labelEn: 'Workstation Desk',
    iconKey: 'monitor',
    circleClass: 'bg-teal-100 text-teal-800',
    widthM: 1.6,
    lengthM: 0.75,
    heightM: 0.75,
    fillColor: '#99F6E4',
    strokeColor: '#115E59',
  },
];

function el(
  id: string,
  kind: string,
  xM: number,
  yM: number,
  overrides?: Partial<FloorPlanElement>
): FloorPlanElement {
  const catalog = FLOOR_PLAN_CATALOG.find((c) => c.kind === kind) || FLOOR_PLAN_CATALOG[0];
  return {
    id,
    category: catalog.category,
    kind: catalog.kind,
    labelAr: catalog.labelAr,
    labelEn: catalog.labelEn,
    xM,
    yM,
    widthM: catalog.widthM,
    lengthM: catalog.lengthM,
    heightM: catalog.heightM,
    thicknessM: catalog.thicknessM,
    rotationDeg: 0,
    fillColor: catalog.fillColor,
    strokeColor: catalog.strokeColor,
    opacity: catalog.category === 'room' ? 0.78 : 0.95,
    ...overrides,
  };
}

export function createFloorPlanFromPreset(
  templateType: FloorPlanTemplateType,
  lang: Lang,
  customName?: string
): FloorPlanProject {
  const now = Date.now();
  const id = `fp_${templateType}_${now}`;

  if (templateType === 'apartment') {
    const elements: FloorPlanElement[] = [
      // Rooms
      el('apt_r1', 'living_room', 0.5, 0.5, { widthM: 6.0, lengthM: 4.5, labelAr: 'صالة وريسبشن', labelEn: 'Reception & Living' }),
      el('apt_r2', 'dining_room', 6.5, 0.5, { widthM: 3.5, lengthM: 4.5, labelAr: 'سفرة وطعام', labelEn: 'Dining Zone' }),
      el('apt_r3', 'kitchen', 10.0, 0.5, { widthM: 3.5, lengthM: 3.5, labelAr: 'مطبخ حديث', labelEn: 'Modern Kitchen' }),
      el('apt_r4', 'corridor', 6.5, 5.0, { widthM: 7.0, lengthM: 1.4, labelAr: 'طرقة توزيع', labelEn: 'Hallway' }),
      el('apt_r5', 'master_bedroom', 0.5, 5.0, { widthM: 4.5, lengthM: 4.5, labelAr: 'غرفة نوم رئيسية', labelEn: 'Master Bedroom' }),
      el('apt_r6', 'bathroom', 5.0, 6.4, { widthM: 2.5, lengthM: 3.1, labelAr: 'الحمام الرئيسي', labelEn: 'Main Bathroom' }),
      el('apt_r7', 'bedroom', 7.5, 6.4, { widthM: 4.0, lengthM: 3.1, labelAr: 'غرفة نوم 2', labelEn: 'Bedroom 2' }),
      el('apt_r8', 'balcony', 11.5, 6.4, { widthM: 2.0, lengthM: 3.1, labelAr: 'بلكونة جانبية', labelEn: 'Balcony' }),
      // Perimeter Exterior Walls
      el('apt_w1', 'exterior_wall', 0.35, 0.35, { widthM: 13.3, lengthM: 0.25, labelAr: 'حائط واجهة شمالي', labelEn: 'North Exterior Wall' }),
      el('apt_w2', 'exterior_wall', 0.35, 9.45, { widthM: 13.3, lengthM: 0.25, labelAr: 'حائط واجهة جنوبي', labelEn: 'South Exterior Wall' }),
      el('apt_w3', 'exterior_wall', 0.35, 0.6, { widthM: 0.25, lengthM: 8.85, labelAr: 'حائط غربي', labelEn: 'West Exterior Wall' }),
      el('apt_w4', 'exterior_wall', 13.4, 0.6, { widthM: 0.25, lengthM: 8.85, labelAr: 'حائط شرقي', labelEn: 'East Exterior Wall' }),
      // Interior Partition Walls
      el('apt_w5', 'interior_wall', 0.6, 4.95, { widthM: 5.9, lengthM: 0.14 }),
      el('apt_w6', 'interior_wall', 9.95, 0.6, { widthM: 0.14, lengthM: 4.4 }),
      // Doors & Windows
      el('apt_d1', 'main_double_door', 2.4, 0.3, { labelAr: 'باب الشقة الرئيسي', labelEn: 'Main Entrance Door' }),
      el('apt_d2', 'single_door', 4.0, 5.0, { labelAr: 'باب النوم الرئيسية', labelEn: 'Master Door' }),
      el('apt_d3', 'single_door', 5.8, 6.4, { labelAr: 'باب الحمام', labelEn: 'Bath Door' }),
      el('apt_d4', 'single_door', 8.4, 6.4, { labelAr: 'باب غرفة 2', labelEn: 'Bedroom 2 Door' }),
      el('apt_win1', 'window_standard', 7.3, 0.33, { widthM: 2.0 }),
      el('apt_win2', 'window_standard', 1.8, 9.45, { widthM: 1.8 }),
      // MEP Networks
      el('apt_n1', 'electrical_network', 1.0, 0.85, { widthM: 9.0, lengthM: 0.28, labelAr: 'خط كهرباء رئيسي للشقة', labelEn: 'Apartment Main Power Grid' }),
      el('apt_n2', 'plumbing_water', 5.2, 4.1, { widthM: 6.5, lengthM: 0.25, labelAr: 'شبكة مياه مطبخ وحمام', labelEn: 'Kitchen & Bath Water Line' }),
      el('apt_n3', 'hvac_network', 1.2, 5.35, { widthM: 4.2, lengthM: 0.35, labelAr: 'تمديد تكييف الغرف', labelEn: 'Bedroom AC Piping' }),
      // Furniture
      el('apt_f1', 'sofa_set', 1.2, 2.0, { widthM: 2.8, lengthM: 1.0 }),
      el('apt_f2', 'dining_table_item', 7.2, 1.8, { widthM: 2.0, lengthM: 1.1 }),
      el('apt_f3', 'kitchen_counter', 10.6, 1.0, { widthM: 2.6, lengthM: 0.65 }),
      el('apt_f4', 'bed_double_item', 1.5, 6.2, { widthM: 1.9, lengthM: 2.1 }),
      el('apt_f5', 'wardrobe_item', 0.8, 8.6, { widthM: 2.4, lengthM: 0.65 }),
      el('apt_f6', 'bath_fixture', 5.3, 8.3, { widthM: 1.8, lengthM: 0.8 }),
    ];
    return {
      id,
      name: customName || (lang === 'ar' ? 'نموذج شقة سكنية 135 م²' : 'Apartment Floor Plan 135 m²'),
      templateType,
      canvasWidthM: 14.5,
      canvasHeightM: 10.5,
      ceilingHeightM: 3.0,
      elements,
      updatedAt: now,
    };
  }

  if (templateType === 'house') {
    const elements: FloorPlanElement[] = [
      el('hs_r1', 'living_room', 0.6, 0.6, { widthM: 6.5, lengthM: 5.0, labelAr: 'مجلس استقبال الضيوف', labelEn: 'Guest Majlis' }),
      el('hs_r2', 'dining_room', 7.1, 0.6, { widthM: 4.5, lengthM: 5.0, labelAr: 'صالة الطعام العائلية', labelEn: 'Family Dining' }),
      el('hs_r3', 'kitchen', 11.6, 0.6, { widthM: 4.2, lengthM: 4.2, labelAr: 'المطبخ الرئيسي', labelEn: 'Main Kitchen' }),
      el('hs_r4', 'corridor', 5.0, 5.6, { widthM: 10.8, lengthM: 1.6, labelAr: 'موزع الفيلا الداخلي', labelEn: 'Villa Central Hall' }),
      el('hs_r5', 'master_bedroom', 0.6, 7.2, { widthM: 5.2, lengthM: 4.5, labelAr: 'الجناح الرئيسي', labelEn: 'Master Suite' }),
      el('hs_r6', 'bathroom', 5.8, 7.2, { widthM: 2.6, lengthM: 2.6, labelAr: 'حمام الجناح', labelEn: 'Suite Bath' }),
      el('hs_r7', 'bedroom', 8.4, 7.2, { widthM: 4.0, lengthM: 4.5, labelAr: 'غرفة نوم 2', labelEn: 'Bedroom 2' }),
      el('hs_r8', 'bedroom', 12.4, 7.2, { widthM: 3.4, lengthM: 4.5, labelAr: 'غرفة نوم 3 / مكتب منزلي', labelEn: 'Bedroom 3 / Study' }),
      el('hs_r9', 'balcony', 0.6, 11.7, { widthM: 8.0, lengthM: 2.0, labelAr: 'تراس وحديقة أمامية', labelEn: 'Front Terrace' }),
      el('hs_w1', 'exterior_wall', 0.45, 0.45, { widthM: 15.5, lengthM: 0.25 }),
      el('hs_w2', 'exterior_wall', 0.45, 11.65, { widthM: 15.5, lengthM: 0.25 }),
      el('hs_w3', 'exterior_wall', 0.45, 0.7, { widthM: 0.25, lengthM: 10.95 }),
      el('hs_w4', 'exterior_wall', 15.7, 0.7, { widthM: 0.25, lengthM: 10.95 }),
      el('hs_d1', 'main_double_door', 3.0, 0.4, { labelAr: 'بوابة المنزل الرئيسية', labelEn: 'Villa Main Door' }),
      el('hs_d2', 'sliding_door', 3.2, 11.6, { widthM: 2.4, labelAr: 'باب التراس الزجاجي', labelEn: 'Terrace Glass Door' }),
      el('hs_n1', 'electrical_network', 1.0, 0.9, { widthM: 14.0, lengthM: 0.3, labelAr: 'شبكة كهرباء 3 فاز للمنزل', labelEn: 'Villa 3-Phase Power Grid' }),
      el('hs_n2', 'plumbing_water', 6.0, 4.9, { widthM: 8.5, lengthM: 0.28, labelAr: 'خط تغذية وصرف مركزي', labelEn: 'Central Plumbing Loop' }),
      el('hs_n3', 'data_cctv_network', 0.9, 5.9, { widthM: 11.0, lengthM: 0.25, labelAr: 'شبكة كاميرات وإنترنت المنزل', labelEn: 'Home CCTV & WiFi Grid' }),
      el('hs_f1', 'sofa_set', 1.4, 2.2, { widthM: 3.2, lengthM: 1.0 }),
      el('hs_f2', 'dining_table_item', 8.2, 2.3, { widthM: 2.3, lengthM: 1.1 }),
      el('hs_f3', 'kitchen_counter', 12.2, 1.0, { widthM: 3.0, lengthM: 0.7 }),
      el('hs_f4', 'bed_double_item', 1.8, 8.3, { widthM: 2.0, lengthM: 2.1 }),
      el('hs_f5', 'bath_fixture', 6.1, 8.6, { widthM: 1.8, lengthM: 0.8 }),
    ];
    return {
      id,
      name: customName || (lang === 'ar' ? 'نموذج منزل / فيلا 210 م²' : 'House / Villa Plan 210 m²'),
      templateType,
      canvasWidthM: 16.5,
      canvasHeightM: 14.2,
      ceilingHeightM: 3.2,
      elements,
      updatedAt: now,
    };
  }

  if (templateType === 'office') {
    const elements: FloorPlanElement[] = [
      el('off_r1', 'living_room', 0.6, 0.6, { widthM: 4.5, lengthM: 4.0, fillColor: '#E0F2FE', labelAr: 'منطقة الاستقبال والانتظار', labelEn: 'Reception Lounge' }),
      el('off_r2', 'director_office', 5.1, 0.6, { widthM: 4.8, lengthM: 4.0, labelAr: 'مكتب المدير العام', labelEn: 'Managing Director Suite' }),
      el('off_r3', 'meeting_room', 9.9, 0.6, { widthM: 5.0, lengthM: 4.5, labelAr: 'قاعة الاجتماعات والعروض', labelEn: 'Boardroom & Presentations' }),
      el('off_r4', 'open_workspace', 0.6, 4.6, { widthM: 9.3, lengthM: 5.0, labelAr: 'صالة المهندسين والموظفين', labelEn: 'Engineering Open Studio' }),
      el('off_r5', 'kitchen', 9.9, 5.1, { widthM: 2.5, lengthM: 2.4, labelAr: 'أوفيس وبوفيه', labelEn: 'Pantry / Coffee Bar' }),
      el('off_r6', 'bathroom', 12.4, 5.1, { widthM: 2.5, lengthM: 2.4, labelAr: 'دورات المياه', labelEn: 'Restroom' }),
      el('off_w1', 'exterior_wall', 0.45, 0.45, { widthM: 14.6, lengthM: 0.25 }),
      el('off_w2', 'exterior_wall', 0.45, 9.55, { widthM: 14.6, lengthM: 0.25 }),
      el('off_w3', 'exterior_wall', 0.45, 0.7, { widthM: 0.25, lengthM: 8.85 }),
      el('off_w4', 'exterior_wall', 14.8, 0.7, { widthM: 0.25, lengthM: 8.85 }),
      el('off_win1', 'glass_facade', 10.6, 0.42, { widthM: 3.4, labelAr: 'واجهة قاعة الاجتماعات الزجاجية', labelEn: 'Boardroom Glass Facade' }),
      el('off_d1', 'main_double_door', 2.0, 0.4, { labelAr: 'مدخل المكتب الرئيسي', labelEn: 'Office Main Entrance' }),
      el('off_d2', 'single_door', 6.8, 4.55, { labelAr: 'باب مكتب المدير', labelEn: 'Director Office Door' }),
      el('off_n1', 'data_cctv_network', 1.0, 5.0, { widthM: 8.2, lengthM: 0.3, labelAr: 'شبكة كابلات CAT6 وسيرفر المكتب', labelEn: 'Office CAT6 & Server Network' }),
      el('off_n2', 'hvac_network', 1.0, 1.0, { widthM: 12.5, lengthM: 0.4, labelAr: 'مجاري التكييف المركزي', labelEn: 'Central HVAC Ducting' }),
      el('off_n3', 'electrical_network', 0.9, 8.8, { widthM: 9.0, lengthM: 0.28, labelAr: 'تغذية مكاتب المهندسين', labelEn: 'Workstations Power Loop' }),
      el('off_f1', 'office_desk', 6.4, 1.8, { widthM: 2.2, lengthM: 0.95, labelAr: 'مكتب المدير التنفيذي', labelEn: 'Executive Desk' }),
      el('off_f2', 'conference_table', 10.8, 2.0, { widthM: 3.2, lengthM: 1.4 }),
      el('off_f3', 'workstation_desk', 1.4, 6.2, { widthM: 2.0, lengthM: 0.8, labelAr: 'مكتب عمل هندسي 1', labelEn: 'Desk Pod 1' }),
      el('off_f4', 'workstation_desk', 4.6, 6.2, { widthM: 2.0, lengthM: 0.8, labelAr: 'مكتب عمل هندسي 2', labelEn: 'Desk Pod 2' }),
      el('off_f5', 'sofa_set', 1.2, 2.4, { widthM: 2.4, lengthM: 0.9, labelAr: 'كنبة انتظار الضيوف', labelEn: 'Visitor Sofa' }),
    ];
    return {
      id,
      name: customName || (lang === 'ar' ? 'نموذج مكتب هندسي وشركات 110 م²' : 'Engineering Office Plan 110 m²'),
      templateType,
      canvasWidthM: 15.6,
      canvasHeightM: 10.4,
      ceilingHeightM: 3.2,
      elements,
      updatedAt: now,
    };
  }

  if (templateType === 'studio') {
    const elements: FloorPlanElement[] = [
      el('st_r1', 'living_room', 0.6, 0.6, { widthM: 5.5, lengthM: 5.2, labelAr: 'مساحة النوم والمعيشة المفتوحة', labelEn: 'Open Living & Sleep Studio' }),
      el('st_r2', 'kitchen', 6.1, 0.6, { widthM: 2.8, lengthM: 2.6, labelAr: 'كيتشينيت أمريكي', labelEn: 'American Kitchenette' }),
      el('st_r3', 'bathroom', 6.1, 3.2, { widthM: 2.8, lengthM: 2.6, labelAr: 'حمام عصري', labelEn: 'Modern Bath' }),
      el('st_r4', 'balcony', 0.6, 5.8, { widthM: 5.5, lengthM: 1.5, labelAr: 'تراس الاستوديو', labelEn: 'Studio Terrace' }),
      el('st_w1', 'exterior_wall', 0.45, 0.45, { widthM: 8.6, lengthM: 0.25 }),
      el('st_w2', 'exterior_wall', 0.45, 5.75, { widthM: 8.6, lengthM: 0.25 }),
      el('st_w3', 'exterior_wall', 0.45, 0.7, { widthM: 0.25, lengthM: 5.05 }),
      el('st_w4', 'exterior_wall', 8.85, 0.7, { widthM: 0.25, lengthM: 5.05 }),
      el('st_d1', 'single_door', 2.2, 0.45, { labelAr: 'باب الاستوديو', labelEn: 'Studio Door' }),
      el('st_d2', 'sliding_door', 2.5, 5.75, { widthM: 2.0 }),
      el('st_n1', 'electrical_network', 1.0, 0.9, { widthM: 7.0, lengthM: 0.25 }),
      el('st_n2', 'plumbing_water', 6.3, 2.8, { widthM: 2.3, lengthM: 0.25 }),
      el('st_f1', 'bed_double_item', 1.1, 1.3, { widthM: 1.8, lengthM: 2.0 }),
      el('st_f2', 'sofa_set', 3.4, 3.8, { widthM: 2.2, lengthM: 0.9 }),
      el('st_f3', 'kitchen_counter', 6.4, 0.9, { widthM: 2.2, lengthM: 0.6 }),
      el('st_f4', 'bath_fixture', 6.4, 4.4, { widthM: 1.7, lengthM: 0.8 }),
    ];
    return {
      id,
      name: customName || (lang === 'ar' ? 'نموذج استوديو سكني 55 م²' : 'Modern Studio Plan 55 m²'),
      templateType,
      canvasWidthM: 9.8,
      canvasHeightM: 8.0,
      ceilingHeightM: 2.9,
      elements,
      updatedAt: now,
    };
  }

  return {
    id,
    name: customName || (lang === 'ar' ? 'مخطط مخصص جديد' : 'Custom Floor Plan'),
    templateType: 'blank',
    canvasWidthM: 14.0,
    canvasHeightM: 10.0,
    ceilingHeightM: 3.0,
    elements: [],
    updatedAt: now,
  };
}

export function calculateFloorPlanMetrics(plan: FloorPlanProject): FloorPlanMetricsSummary {
  let roomCount = 0;
  let wallCount = 0;
  let doorCount = 0;
  let windowCount = 0;
  let networkCount = 0;
  let furnitureCount = 0;
  let totalRoomAreaM2 = 0;
  let totalWallLengthM = 0;
  let grossWallSurfaceM2 = 0;
  let openingAreaM2 = 0;

  for (const item of plan.elements) {
    const w = Math.max(0, Number(item.widthM) || 0);
    const l = Math.max(0, Number(item.lengthM) || 0);
    const h = Math.max(0, Number(item.heightM) || plan.ceilingHeightM || 3.0);

    switch (item.category) {
      case 'room': {
        roomCount += 1;
        totalRoomAreaM2 += w * l;
        break;
      }
      case 'wall': {
        wallCount += 1;
        const linearLen = item.kind === 'concrete_column' ? 0 : Math.max(w, l);
        totalWallLengthM += linearLen;
        if (item.kind === 'concrete_column') {
          grossWallSurfaceM2 += 2 * (w + l) * h;
        } else {
          grossWallSurfaceM2 += linearLen * h;
        }
        break;
      }
      case 'door': {
        doorCount += 1;
        openingAreaM2 += w * h;
        break;
      }
      case 'window': {
        windowCount += 1;
        openingAreaM2 += w * h;
        break;
      }
      case 'network': {
        networkCount += 1;
        break;
      }
      case 'furniture': {
        furnitureCount += 1;
        break;
      }
    }
  }

  const netWallSurfaceM2 = Math.max(0, grossWallSurfaceM2 - openingAreaM2);

  return {
    roomCount,
    wallCount,
    doorCount,
    windowCount,
    networkCount,
    furnitureCount,
    totalElements: plan.elements.length,
    totalRoomAreaM2: Math.round(totalRoomAreaM2 * 100) / 100,
    totalWallLengthM: Math.round(totalWallLengthM * 100) / 100,
    grossWallSurfaceM2: Math.round(grossWallSurfaceM2 * 100) / 100,
    openingAreaM2: Math.round(openingAreaM2 * 100) / 100,
    netWallSurfaceM2: Math.round(netWallSurfaceM2 * 100) / 100,
  };
}
