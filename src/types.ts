export type Lang = 'ar' | 'en';

export type TabId =
  | 'dashboard'
  | 'projects'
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
  | 'geology';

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
  reminderEnabled: boolean;
  reminderNextAt: number;
  reminderSound: boolean;
  reminderBrowserNotif: boolean;
  contractAlertsEnabled?: boolean;
  cloudBackupEmail: string;
  lastCloudSyncAt: number | null;
  lastCloudSyncFileName: string;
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
  settings: SystemSettings;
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
