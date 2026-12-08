export type Lang = 'ar' | 'en';

export type TabId =
  | 'dashboard'
  | 'projects'
  | 'floorplan'
  | 'specs'
  | 'woodwork'
  | 'drawings'
  | 'site'
  | 'expenses'
  | 'payments'
  | 'purchases'
  | 'labor'
  | 'invoice'
  | 'items'
  | 'contractors'
  | 'search'
  | 'geology'
  | 'reports'
  | 'security';

export type ProjectNoteCategory =
  | 'site'
  | 'client'
  | 'design'
  | 'supervision'
  | 'finance'
  | 'materials'
  | 'general';

export type ProjectNotePriority = 'normal' | 'important' | 'urgent';

export interface ProjectChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ProjectNote {
  id: string;
  projectId: string;
  title: string;
  content: string;
  category: ProjectNoteCategory;
  priority: ProjectNotePriority;
  date: string;
  createdAt: number;
  updatedAt?: number;
  author?: string;
  pinned?: boolean;
  checklist?: ProjectChecklistItem[];
  colorTag?: string;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  location: string;
  budget: number;
  startDate: string;
  startTimestamp: number;
  endDate?: string;
  endTimestamp?: number | null;
  status: 'active' | 'planning' | 'hold' | 'completed';
  progress: number;
  notes?: string;
  notesList?: ProjectNote[];
  createdAt: number;
  updatedAt?: number;
  correctionNote?: string;
}

export type DrawingDiscipline =
  | 'arch'
  | 'str'
  | 'elec'
  | 'plumb'
  | 'hvac'
  | 'shop'
  | 'asbuilt'
  | 'permit';

export type DrawingStatus = 'approved' | 'review' | 'revision';

export interface Drawing {
  id: string;
  projectId: string;
  title: string;
  code: string;
  rev: string;
  discipline: DrawingDiscipline;
  status: DrawingStatus;
  date: string;
  notes?: string;
  fileData?: string;
  fileName?: string;
  fileType?: string;
  createdAt: number;
}

export type SiteLogType = 'daily' | 'wir' | 'rfi' | 'ncr';
export type ContractingPhase =
  | 'excavation'
  | 'structure'
  | 'masonry'
  | 'mep_rough'
  | 'waterproofing'
  | 'finishing'
  | 'handover';

export interface SiteLog {
  id: string;
  projectId: string;
  type: SiteLogType;
  phase: ContractingPhase;
  refNo: string;
  title: string;
  date: string;
  status: 'open' | 'approved' | 'rejected' | 'closed';
  inspector?: string;
  notes?: string;
  fileData?: string;
  fileName?: string;
  fileType?: string;
  createdAt: number;
}

export type ExpenseType = 'admin' | 'operational';

export interface Expense {
  id: string;
  projectId: string;
  type: ExpenseType;
  subCategory: string;
  title: string;
  amount: number;
  date: string;
  paidBy?: string;
  method: string;
  notes?: string;
  receiptData?: string;
  receiptName?: string;
  receiptType?: string;
  createdAt: number;
  updatedAt?: number;
  correctionNote?: string;
}

export type PaymentStage = 'advance' | 'full_project' | 'progress' | 'final';

export interface Payment {
  id: string;
  voucherNo: string;
  projectId: string;
  paymentStage?: PaymentStage;
  payer: string;
  amount: number;
  date: string;
  method: string;
  reference?: string;
  notes?: string;
  receiptData: string;
  receiptName: string;
  receiptType: string;
  createdAt: number;
  updatedAt?: number;
  correctionNote?: string;
}

export type PurchaseCategory =
  | 'steel'
  | 'cement'
  | 'concrete'
  | 'blocks'
  | 'mep'
  | 'finishing'
  | 'equipment'
  | 'subcontract'
  | 'other';

export interface Purchase {
  id: string;
  projectId: string;
  category: PurchaseCategory;
  itemName: string;
  supplier: string;
  unit: string;
  qty: number;
  unitPrice: number;
  date: string;
  paid: boolean;
  notes?: string;
  receiptData?: string;
  receiptName?: string;
  receiptType?: string;
  createdAt: number;
  updatedAt?: number;
  correctionNote?: string;
}

export interface Worker {
  id: string;
  name: string;
  trade: string;
  phone: string;
  dailyRate: number;
  defaultShiftId: string;
  notes?: string;
  updatedAt?: number;
  correctionNote?: string;
}

export interface Shift {
  id: string;
  nameAr: string;
  nameEn: string;
  startTime: string;
  endTime: string;
  hours: number;
  premiumPct: number;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  projectId: string;
  workerId: string;
  shiftId: string;
  present: boolean;
  hours: number;
  overtimeHours: number;
  notes?: string;
}

export interface InvoiceLineItem {
  id: string;
  desc: string;
  unit: string;
  qty: number;
  price: number;
}

export type InvoiceDocType = 'invoice' | 'certificate' | 'quotation';

export interface InvoiceDoc {
  id: string;
  number: string;
  docType: InvoiceDocType;
  projectId: string;
  date: string;
  clientName: string;
  clientPhone: string;
  clientAddress: string;
  notes: string;
  items: InvoiceLineItem[];
  showSignatureOnPrint: boolean;
  showStampOnPrint: boolean;
  updatedAt: number;
}

export interface ConstructionItem {
  id: string;
  category: string;
  nameAr: string;
  nameEn: string;
  unit: string;
  price: number;
  brand?: string;
  updatedAt?: string;
  priceSource?: string;
  marketPrice?: number;
  marketBrand?: string;
  marketSource?: string;
  marketCheckedAt?: string;
  actualPrice?: number;
  estimatedQty?: number;
}

export interface PriceVarianceAnalysis {
  currentPrice: number;
  marketPrice: number;
  diffAmount: number;
  absPct: number;
  signedPct: number;
  direction: 'higher' | 'lower' | 'equal';
  severity: 'critical' | 'warning' | 'aligned';
}

export interface BoqCostVarianceAnalysis {
  marketUnitPrice: number;
  actualUnitPrice: number;
  qty: number;
  marketTotal: number;
  actualTotal: number;
  unitDiff: number;
  totalDiff: number;
  variancePct: number;
  absVariancePct: number;
  exceedsThreshold: boolean;
  status: 'overrun' | 'saving' | 'aligned';
  severity: 'critical' | 'warning' | 'aligned';
}

export type ContractAgreementType = 'contract' | 'supply' | 'both';

export interface Contractor {
  id: string;
  name: string;
  role: string;
  specialty: string;
  phone: string;
  email: string;
  instagram?: string;
  address?: string;
  featured?: boolean;
  agreementType?: ContractAgreementType;
  contractRef?: string;
  contractStartDate?: string;
  contractEndDate?: string;
  supplyEndDate?: string;
  alertDaysBefore?: number;
  contractNotes?: string;
}

export type ContractAlertSeverity = 'expired' | 'critical' | 'upcoming' | 'active';

export interface ContractAlertItem {
  id: string;
  contractorId: string;
  contractorName: string;
  contractorRole: string;
  contractorPhone: string;
  contractRef?: string;
  kind: 'contract' | 'supply';
  endDate: string;
  daysRemaining: number;
  alertDaysBefore: number;
  severity: ContractAlertSeverity;
}

export interface ContractAlertsSummary {
  alerts: ContractAlertItem[];
  expiredCount: number;
  criticalCount: number;
  upcomingCount: number;
  activeCount: number;
  urgentCount: number;
  worstSeverityByContractor: Record<string, ContractAlertSeverity>;
}

export interface TabLabelOverride {
  ar: string;
  en: string;
}

export interface SystemSettings {
  lang: Lang;
  brandName: string;
  brandSubtitle: string;
  companyPhone: string;
  companyEmail: string;
  companyInstagram: string;
  companyMessengerUrl: string;
  greetingAr: string;
  greetingEn: string;
  companyLogoData: string;
  makLogoData: string;
  signatureData: string;
  stampData: string;
  messengerQrData: string;
  tabLabels: Partial<Record<TabId, TabLabelOverride>>;
  hiddenTabs?: TabId[];
  reminderEnabled: boolean;
  reminderNextAt: number;
  reminderSound: boolean;
  reminderBrowserNotif: boolean;
  contractAlertsEnabled?: boolean;
  themePreset?: ThemePalettePreset;
  cloudBackupEmail: string;
  lastCloudSyncAt: number | null;
  lastCloudSyncFileName: string;
}

export type ThemePalettePreset = 'twilight_horizon' | 'architectural_crimson' | 'classic_navy';

// Paint and Colors Library Types
export type PaintFinishType = 'matt' | 'eggshell' | 'semi_gloss' | 'high_gloss';
export type PaintBrand = 'jotun' | 'ral' | 'caparol' | 'sipes' | 'custom_extracted';
export type PaintFamily = 'crimson_red' | 'neutral_greige' | 'charcoal_black' | 'sky_cyan' | 'earth_green' | 'sunset_gold' | 'royal_violet';

export interface PaintColorShade {
  labelAr: string;
  labelEn: string;
  hex: string;
  lightnessPct: number;
}

export interface PaintColorItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  brand: PaintBrand;
  brandNameAr: string;
  brandNameEn: string;
  collection: string;
  family: PaintFamily;
  hex: string;
  rgb: string;
  cmyk?: string;
  descriptionAr: string;
  descriptionEn: string;
  recommendedRoomsAr: string;
  recommendedRoomsEn: string;
  defaultFinish: PaintFinishType;
  availableFinishes: PaintFinishType[];
  shades: PaintColorShade[];
  isFromUploadedImage?: boolean;
}

// Fabrics Catalog Types (Upholstery, Curtains, Linens)
export type FabricCategory = 'upholstery' | 'curtains' | 'linens_cushions';

export interface FabricItem {
  id: string;
  code: string;
  tradeNameAr: string;
  tradeNameEn: string;
  category: FabricCategory;
  rawMaterialAr: string; // الخام ومكونات النسيج
  rawMaterialEn: string;
  compositionAr: string;
  compositionEn: string;
  widthCm: number;
  weightGsm: number;
  martindaleRubs?: number; // مقاومة الاحتكاك
  hexColor: string;
  patternTypeAr: string;
  patternTypeEn: string;
  textureAr: string;
  textureEn: string;
  featuresAr: string[];
  featuresEn: string[];
  careInstructionsAr: string;
  careInstructionsEn: string;
  bestUseAr: string;
  bestUseEn: string;
  isFromUploadedImage?: boolean;
}

// Electrical Specifications & Frequencies Types
export type ElectricalPhaseType = 'single_phase_220v' | 'three_phase_380v';

export interface CableSpecGuide {
  crossSectionMm2: number;
  typicalUseAr: string;
  typicalUseEn: string;
  recommendedBreakerA: number;
  maxCurrentA: number;
  maxPowerKwSinglePhase: number;
  maxPowerKwThreePhase: number;
  insulationTypeAr: string;
  standardColorAr: string;
}

export interface ElectricalSpecData {
  phaseGuides: {
    singlePhase: {
      voltage: string;
      frequency: string;
      lineTypeAr: string;
      lineTypeEn: string;
      conductorsAr: string;
      usageAr: string;
      colorCodeAr: string;
    };
    threePhase: {
      voltage: string;
      frequency: string;
      lineTypeAr: string;
      lineTypeEn: string;
      conductorsAr: string;
      usageAr: string;
      colorCodeAr: string;
    };
  };
  frequencyGuide: {
    hz50: {
      hz: number;
      regionAr: string;
      motorRpm2Pole: number;
      notesAr: string;
    };
    hz60: {
      hz: number;
      regionAr: string;
      motorRpm2Pole: number;
      notesAr: string;
    };
    conversionWarningAr: string;
  };
  cableGuides: CableSpecGuide[];
}

// System Security, Users, Roles & Lock Screen Types
export type UserRole = 'admin' | 'site_engineer' | 'accountant' | 'supervisor';

export interface UserPermissions {
  canManageSecurity: boolean;
  canManageFinances: boolean;
  canDeleteRecords: boolean;
  canEditSettings: boolean;
  canExportData: boolean;
}

export interface SystemUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  avatarColor: string;
  pinCode: string;
  password?: string;
  isActive: boolean;
  email?: string;
  phone?: string;
  lastLoginAt?: number;
  createdAt: number;
  permissions: UserPermissions;
}

export interface SecuritySettings {
  isLockEnabled: boolean;
  autoLockMinutes: number;
  masterPin: string;
  masterPassword: string;
  requirePinOnResume: boolean;
  failedAttemptsLimit: number;
  lockoutDurationMinutes: number;
  encryptLocalStorage: boolean;
  encryptionAlgorithm?: 'AES-256-GCM';
  lastEncryptedAt?: number | null;
  systemPasswordSetAt?: number | null;
  hasCustomSystemPassword?: boolean;
}

export type SecurityAuditAction =
  | 'login_success'
  | 'login_failed'
  | 'system_locked'
  | 'system_unlocked'
  | 'password_changed'
  | 'pin_changed'
  | 'user_created'
  | 'user_updated'
  | 'user_deleted'
  | 'security_settings_updated'
  | 'user_switched'
  | 'encryption_enabled'
  | 'encryption_disabled'
  | 'encryption_rekeyed';

export interface SecurityAuditLog {
  id: string;
  timestamp: number;
  action: SecurityAuditAction;
  userId?: string;
  username: string;
  detailsAr: string;
  detailsEn: string;
  status: 'success' | 'warning' | 'danger';
}

export interface SecurityState {
  users: SystemUser[];
  activeUserId: string;
  securitySettings: SecuritySettings;
  auditLogs: SecurityAuditLog[];
}

// Carpentry, Timber, Engineered Boards & Office/Home Furniture Types
export type WoodCategory =
  | 'engineered_boards'
  | 'natural_timber'
  | 'office_furniture'
  | 'home_furniture';

export type WoodQualityTier = 'premium' | 'high' | 'economy';
export type WoodPriceTier = 'best_value' | 'competitive' | 'luxury';

export interface WoodAgentCompany {
  id: string;
  nameAr: string;
  nameEn: string;
  agencyBrandAr: string;
  agencyBrandEn: string;
  specialtyAr: string;
  specialtyEn: string;
  qualityRank: string;
  priceRank: string;
  cityAr: string;
  addressAr: string;
  phone: string;
  website?: string;
  strengthsAr: string[];
  isTopQuality?: boolean;
  isLowestPrice?: boolean;
}

export interface WoodTimberItem {
  id: string;
  category: WoodCategory;
  woodTypeAr: string;
  woodTypeEn: string;
  code: string;
  originAr: string;
  originEn: string;
  dimensionsAr: string;
  thicknessMm: number;
  densityKgM3?: number;
  moistureResistant?: boolean;
  swatchHex: string;
  grainHex: string;
  agentId: string;
  agentNameAr: string;
  agentNameEn: string;
  agentAddressAr: string;
  agentPhone: string;
  agentWebsite?: string;
  qualityTier: WoodQualityTier;
  priceTier: WoodPriceTier;
  priceMinEgp: number;
  priceMaxEgp: number;
  unitAr: string;
  unitEn: string;
  applicationsAr: string;
  technicalNotesAr: string;
  isCustom?: boolean;
  createdAt?: number;
}

// Interactive Interior Floor Plan, Room Assembly, Measurements & Coloring Types
export type FloorPlanElementCategory =
  | 'room'
  | 'wall'
  | 'door'
  | 'window'
  | 'network'
  | 'furniture';

export type FloorPlanTemplateType =
  | 'apartment'
  | 'house'
  | 'office'
  | 'studio'
  | 'blank';

export interface FloorPlanElement {
  id: string;
  category: FloorPlanElementCategory;
  kind: string;
  labelAr: string;
  labelEn: string;
  xM: number;
  yM: number;
  widthM: number;
  lengthM: number;
  heightM: number;
  thicknessM?: number;
  rotationDeg: number;
  fillColor: string;
  strokeColor: string;
  opacity?: number;
  notes?: string;
}

export interface FloorPlanProject {
  id: string;
  name: string;
  templateType: FloorPlanTemplateType;
  projectId?: string;
  canvasWidthM: number;
  canvasHeightM: number;
  ceilingHeightM: number;
  elements: FloorPlanElement[];
  updatedAt: number;
}

export interface AppState {
  projects: Project[];
  drawings: Drawing[];
  siteLogs: SiteLog[];
  expenses: Expense[];
  payments: Payment[];
  purchases: Purchase[];
  workers: Worker[];
  shifts: Shift[];
  attendance: AttendanceRecord[];
  savedInvoices: InvoiceDoc[];
  currentInvoice: InvoiceDoc;
  items: ConstructionItem[];
  contractors: Contractor[];
  woodItems?: WoodTimberItem[];
  floorPlans?: FloorPlanProject[];
  settings: SystemSettings;
  security?: SecurityState;
}

export interface ProjectPerformance {
  score: number;
  gradeAr: string;
  gradeEn: string;
  colorClass: string;
  budgetRatio: number;
  summaryAr: string;
  summaryEn: string;
}

export interface ProjectFinancials {
  purchases: number;
  labor: number;
  expenses: number;
  totalSpent: number;
  paymentsReceived: number;
  netBalance: number;
  remainingBudget: number;
  budgetUsedPct: number;
  workingDays: number;
  manDays: number;
}

export type VoucherKind = 'receipt' | 'payment' | 'purchase';

export interface VoucherLineItem {
  desc: string;
  qty: number;
  unit: string;
  unitPrice: number;
  total: number;
}

export interface VoucherPayload {
  id: string;
  kind: VoucherKind;
  voucherNo: string;
  date: string;
  projectId: string;
  partyName: string;
  amount: number;
  method: string;
  reference?: string;
  purpose?: string;
  subCategoryLabel?: string;
  statusLabel?: string;
  paid?: boolean;
  lineItems?: VoucherLineItem[];
  receiptData?: string;
  receiptName?: string;
  receiptType?: string;
}

export interface ConcreteClimateRisk {
  level: 'safe' | 'caution' | 'critical';
  evaporationRateKgM2Hr: number;
  concreteStatusAr: string;
  concreteStatusEn: string;
  craneSafe: boolean;
  craneNoteAr: string;
  craneNoteEn: string;
  coatingSafe: boolean;
  coatingNoteAr: string;
  coatingNoteEn: string;
  recommendationsAr: string[];
  recommendationsEn: string[];
}

export interface ClimateDailyForecast {
  date: string;
  tempMax: number;
  tempMin: number;
  rainSum: number;
  windMax: number;
}

export interface ClimateTelemetry {
  locationName: string;
  lat: number;
  lon: number;
  fetchedAt: string;
  timezone: string;
  current: {
    temperatureC: number;
    apparentTempC: number;
    humidityPct: number;
    windKmh: number;
    precipitationMm: number;
    cloudCoverPct: number;
    pressureHpa: number;
    soilTemp0cm: number | null;
    soilMoisture0to1: number | null;
  };
  daily: ClimateDailyForecast[];
}

export interface GeologyZoneProfile {
  id: string;
  nameAr: string;
  nameEn: string;
  lat: number;
  lon: number;
  soilTypeAr: string;
  soilTypeEn: string;
  bearingCapacityKpa: string;
  groundwaterDepthAr: string;
  groundwaterDepthEn: string;
  sulfateClass: string;
  recommendedCementAr: string;
  recommendedCementEn: string;
  foundationSystemAr: string;
  foundationSystemEn: string;
  shoringNoteAr: string;
  shoringNoteEn: string;
}

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  sources?: Array<{ title: string; uri: string }>;
}
