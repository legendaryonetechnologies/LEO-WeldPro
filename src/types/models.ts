export type UserRole =
  | 'Workshop Owner'
  | 'Estimator'
  | 'Fabrication Lead'
  | 'Welder'
  | 'Storekeeper';

export type ModuleKey =
  | 'dashboard'
  | 'jobs'
  | 'estimates'
  | 'materials'
  | 'fabrication'
  | 'quality'
  | 'billing'
  | 'reports'
  | 'settings';

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'archive' | 'export';

export type PermissionsMatrix = Record<UserRole, Record<ModuleKey, PermissionAction[]>>;

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: UserRole;
  phone: string;
  email: string;
  branchId: string;
  hourlyRate: number;
  specialty: string;
  active: boolean;
}

export interface Client {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  taxLabel: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  materialsSupplied: string;
}

export interface Workstation {
  id: string;
  code: string;
  name: string;
  bayType: string;
  branchId: string;
  status: 'Active' | 'Maintenance' | 'Idle';
}

export type DimensionUnit = 'mm' | 'cm' | 'm' | 'ft' | 'in';

export type JobStage =
  | 'Draft'
  | 'Measured'
  | 'Spec Approved'
  | 'Quoted'
  | 'Approved'
  | 'Material Reserved'
  | 'In Fabrication'
  | 'Inspection'
  | 'Ready for Handover'
  | 'Handed Over'
  | 'Cancelled';

export type ItemType =
  | 'Main Gate'
  | 'Window Grill'
  | 'Roof Truss'
  | 'Staircase'
  | 'Mezzanine Frame'
  | 'Tank Stand'
  | 'Machine Enclosure'
  | 'Handrail & Balustrade'
  | 'Canopy / Shed'
  | 'Conveyor Frame'
  | 'Industrial Rack'
  | 'Custom Assembly';

export interface RevisionEntry {
  version: number;
  note: string;
  length: number;
  width: number;
  height: number;
  unit: DimensionUnit;
  updatedBy: string;
  timestamp: string;
}

export interface LocalAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
  uploadedAt: string;
}

export interface JobMeasurement {
  id: string;
  refId: string;
  jobName: string;
  clientId: string;
  itemType: ItemType;
  length: number;
  width: number;
  height: number;
  unit: DimensionUnit;
  drawingNote: string;
  installationSite: string;
  branchId: string;
  version: number;
  stage: JobStage;
  priority: 'Low' | 'Normal' | 'High' | 'Urgent';
  dueDate: string;
  acceptedQty: number;
  rejectedQty: number;
  heldQty: number;
  targetQty: number;
  reservedMaterialIds: string[];
  attachments: LocalAttachment[];
  revisions: RevisionEntry[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type EstimateStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Sent'
  | 'Approved'
  | 'Rejected'
  | 'Superseded';

export type FinishType =
  | 'Raw Mill'
  | 'Red Oxide Primer'
  | 'Enamel Paint'
  | 'Powder Coating'
  | 'Hot-Dip Galvanized'
  | 'Brushed SS Finish';

export interface EstimateLineItem {
  id: string;
  category: 'Material' | 'Labour' | 'Finish' | 'Transport' | 'Other';
  description: string;
  qty: number;
  unit: string;
  rate: number;
}

export interface Estimate {
  id: string;
  refId: string;
  jobId: string;
  materialQty: number;
  materialUnit: 'kg' | 'm' | 'ft' | 'pcs';
  quantity: number;
  rate: number;
  labourHours: number;
  labourRate: number;
  finish: FinishType;
  finishCost: number;
  transport: number;
  discount: number;
  taxRate: number;
  validUntil: string;
  status: EstimateStatus;
  notes: string;
  lineItems: EstimateLineItem[];
  approvedSnapshot?: {
    total: number;
    subtotal: number;
    taxAmount: number;
    approvedAt: string;
    approvedBy: string;
  };
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type GradeLabel =
  | 'MS IS-2062'
  | 'SS-304'
  | 'SS-316'
  | 'GI Sheet'
  | 'Aluminium 6061'
  | 'Cast Iron'
  | 'Chequered Plate';

export type ProfileType =
  | 'Square Hollow'
  | 'Rect Hollow'
  | 'Angle'
  | 'Channel (ISMC)'
  | 'I-Beam (ISMB)'
  | 'Flat Bar'
  | 'Round Pipe'
  | 'Sheet / Plate'
  | 'Solid Rod';

export type StockStatus = 'In Stock' | 'Low Stock' | 'Reserved' | 'Depleted';

export interface MaterialStock {
  id: string;
  refId: string;
  metalSku: string;
  gradeLabel: GradeLabel;
  profile: ProfileType;
  size: string;
  lengthWeight: number;
  unit: 'kg' | 'm' | 'sheets';
  available: number;
  reserved: number;
  scrap: number;
  offcutQty: number;
  minReorder: number;
  unitCost: number;
  supplierId: string;
  branchId: string;
  batchLot: string;
  status: StockStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LedgerMovementType =
  | 'Receipt'
  | 'Reserve'
  | 'Release'
  | 'Issue'
  | 'Return'
  | 'Offcut'
  | 'Scrap'
  | 'Adjustment';

export interface StockLedgerEntry {
  id: string;
  materialId: string;
  jobId?: string;
  type: LedgerMovementType;
  qty: number;
  unit: string;
  batchLot: string;
  note: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
}

export type FabricationStage =
  | 'Queued'
  | 'Cutting'
  | 'Assembly'
  | 'Finishing'
  | 'Inspection'
  | 'Rework'
  | 'Completed'
  | 'On Hold';

export interface FabricationTask {
  id: string;
  refId: string;
  jobId: string;
  operation:
    | 'Cutting'
    | 'Drilling & Punching'
    | 'Fit-Up & Assembly'
    | 'Joining / Welding'
    | 'Grinding'
    | 'Surface Finishing'
    | 'Rework';
  workerId: string;
  workstationId: string;
  plannedDate: string;
  plannedHours: number;
  actualHours: number;
  acceptedQty: number;
  rejectedQty: number;
  heldQty: number;
  stage: FabricationStage;
  batchLot: string;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type HandoverStatus =
  | 'Pending Check'
  | 'In Inspection'
  | 'Rework Required'
  | 'Cleared for Dispatch'
  | 'Scheduled'
  | 'In Transit'
  | 'Installed'
  | 'Handed Over';

export interface ChecklistItem {
  id: string;
  label: string;
  result: 'pass' | 'fail' | 'pending';
  note: string;
}

export interface QualityRecord {
  id: string;
  refId: string;
  jobId: string;
  checklist: ChecklistItem[];
  visualInspectionNotes: string;
  installerId: string;
  appointmentDate: string;
  appointmentWindow: string;
  siteContact: string;
  handoverStatus: HandoverStatus;
  acceptedQty: number;
  rejectedQty: number;
  heldQty: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BillingRecordType = 'Supplier Purchase' | 'Client Invoice';
export type BillingStatus =
  | 'Draft'
  | 'Posted'
  | 'Partial'
  | 'Paid'
  | 'Overdue'
  | 'Voided'
  | 'Refunded';

export interface BillingLineItem {
  id: string;
  description: string;
  qty: number;
  unit: string;
  rate: number;
}

export interface PaymentEntry {
  id: string;
  amount: number;
  mode: 'Bank Transfer (Demo)' | 'UPI (Demo)' | 'Cash Ledger' | 'Cheque Ledger';
  reference: string;
  note: string;
  date: string;
  type: 'Payment' | 'Deposit' | 'Refund';
}

export interface PurchaseBillingRecord {
  id: string;
  refId: string;
  recordType: BillingRecordType;
  supplierId?: string;
  clientId?: string;
  jobId?: string;
  estimateId?: string;
  materials: string;
  lineItems: BillingLineItem[];
  purchaseCost: number;
  discount: number;
  taxRate: number;
  clientInvoiceRef: string;
  deposit: number;
  paid: number;
  balance: number;
  dueDate: string;
  status: BillingStatus;
  payments: PaymentEntry[];
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  entityType: ModuleKey | 'system';
  entityId: string;
  refId: string;
  action: string;
  summary: string;
  actorRole: UserRole;
  actorName: string;
  timestamp: string;
}

export interface AppSettings {
  businessName: string;
  tagline: string;
  website: string;
  gstDemoLabel: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  currency: 'INR';
  dateFormat: 'dd MMM yyyy' | 'dd/MM/yyyy' | 'yyyy-MM-dd';
  defaultTaxRate: number;
  defaultLabourRate: number;
  defaultReorderThreshold: number;
  operatingHours: string;
  weeklyOff: string;
  holidays: string[];
  refPrefixes: {
    job: string;
    estimate: string;
    material: string;
    fabrication: string;
    quality: string;
    purchase: string;
    invoice: string;
  };
  theme: 'light' | 'dark';
  compactMode: boolean;
  language: 'en-IN';
  notifications: {
    dueSoonDays: number;
    lowStockAlerts: boolean;
    overdueBillingAlerts: boolean;
    reworkAlerts: boolean;
  };
  permissions: PermissionsMatrix;
}

export interface WeldProState {
  schemaVersion: number;
  activeRole: UserRole;
  activeBranchId: string; // 'ALL' or branch id
  settings: AppSettings;
  branches: Branch[];
  staff: StaffMember[];
  clients: Client[];
  suppliers: Supplier[];
  workstations: Workstation[];
  jobs: JobMeasurement[];
  estimates: Estimate[];
  materials: MaterialStock[];
  stockLedger: StockLedgerEntry[];
  fabricationTasks: FabricationTask[];
  qualityRecords: QualityRecord[];
  billingRecords: PurchaseBillingRecord[];
  activityLog: ActivityEntry[];
}
