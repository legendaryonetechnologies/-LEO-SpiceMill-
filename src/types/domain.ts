export type ID = string;

export type UnitOfMeasure = 'kg' | 'g' | 'MT' | 'packs' | 'boxes' | 'L';

export type DemoRole =
  | 'super_admin'
  | 'business_admin'
  | 'factory_manager'
  | 'product_registrar'
  | 'purchasing_clerk'
  | 'production_recorder'
  | 'quality_reviewer'
  | 'dispatcher'
  | 'employee';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'review'
  | 'archive'
  | 'export'
  | 'configure';

export type ModuleKey =
  | 'dashboard'
  | 'products'
  | 'lots'
  | 'batches'
  | 'quality'
  | 'orders'
  | 'accounts'
  | 'reports'
  | 'assistant'
  | 'communications'
  | 'settings';

export interface Branch {
  id: ID;
  code: string;
  name: string;
  city: string;
  state: string;
  gstinDemo: string;
  address: string;
  phonePlaceholder: string;
  active: boolean;
}

export interface Supplier {
  id: ID;
  code: string;
  name: string;
  city: string;
  state: string;
  contactAlias: string;
  phonePlaceholder: string;
  gstinDemo: string;
  active: boolean;
}

export interface Dealer {
  id: ID;
  code: string;
  name: string;
  city: string;
  state: string;
  contactAlias: string;
  phonePlaceholder: string;
  gstinDemo: string;
  creditLimitInr: number;
  active: boolean;
}

export interface SpecIngredientLine {
  id: ID;
  ingredientLabel: string;
  qtyPerUnit: number;
  unit: UnitOfMeasure;
  notes?: string;
}

export type SpecStatus = 'draft' | 'pending_review' | 'approved' | 'superseded' | 'archived';

export interface ProductSpecVersion {
  id: ID;
  refCode: string; // e.g., SPEC-2026-001
  branchId: ID;
  sku: string; // e.g., LS-SAMB-100G
  blendLabel: string; // e.g., Kongu Sambar Masala
  category: string; // e.g., Curry Blends, Single Spices, Biryani Masala
  packSizeValue: number; // numeric value
  packSizeUnit: 'g' | 'kg';
  revisionId: string; // e.g., Rev 2.1
  baseBatchOutputKg: number;
  ingredients: SpecIngredientLine[];
  approvedReference: boolean;
  approvedRefNote?: string;
  approvedBy?: string;
  approvedAt?: string;
  status: SpecStatus;
  suggestedRetailRateInr: number;
  targetMarginPct: number;
  shelfLifeMonths: number;
  notes?: string;
  versionHistory: {
    id: ID;
    revisionId: string;
    changedBy: string;
    changedAt: string;
    summary: string;
  }[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LotStatus = 'available' | 'reserved' | 'hold' | 'depleted' | 'expired' | 'archived';

export interface IngredientLot {
  id: ID;
  refCode: string; // e.g., LOT-2026-101
  branchId: ID;
  ingredientLabel: string;
  supplierId: ID;
  supplierName: string;
  lotNumber: string; // supplier/internal lot identifier
  receivedDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  receivedQty: number;
  availableQty: number;
  reservedQty: number;
  issuedQty: number;
  unit: 'kg' | 'g';
  unitCostInr: number; // cost per unit
  status: LotStatus;
  holdReason?: string;
  notes?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StockMovementType =
  | 'receipt'
  | 'reserve'
  | 'release'
  | 'issue_to_batch'
  | 'return_from_batch'
  | 'adjustment'
  | 'pack_output'
  | 'dispatch'
  | 'dealer_return';

export interface StockMovement {
  id: ID;
  refCode: string;
  branchId: ID;
  date: string;
  movementType: StockMovementType;
  entityType: 'ingredient_lot' | 'finished_pack';
  entityId: ID;
  entityRef: string;
  qtyDelta: number;
  unit: UnitOfMeasure;
  relatedRef?: string;
  note: string;
  actor: string;
  createdAt: string;
}

export interface BatchInputLine {
  id: ID;
  lotId: ID;
  lotRefCode: string;
  ingredientLabel: string;
  qtyIssued: number;
  unit: 'kg' | 'g';
  unitCostInr: number;
}

export type BatchStage =
  | 'planned'
  | 'material_issued'
  | 'in_record'
  | 'awaiting_qa'
  | 'packaged'
  | 'completed'
  | 'hold'
  | 'cancelled';

export interface BatchProductionRecord {
  id: ID;
  refCode: string; // e.g., BAT-2026-041
  branchId: ID;
  specId: ID;
  sku: string;
  blendLabel: string;
  revisionId: string;
  operator: string;
  shiftLabel: string;
  scheduledDate: string;
  completedDate?: string;
  inputs: BatchInputLine[];
  expectedOutputKg: number;
  actualOutputKg: number;
  lossKg: number;
  lossReason?: string;
  stage: BatchStage;
  statusNote?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type QAReviewStatus = 'pending' | 'accepted' | 'partial_accept' | 'rejected' | 'hold';

export interface QualityPackagingRecord {
  id: ID;
  refCode: string; // e.g., QPK-2026-031
  branchId: ID;
  batchId: ID;
  batchRefCode: string;
  sku: string;
  blendLabel: string;
  observation: string; // manually entered observation only
  reviewStatus: QAReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  acceptedQtyKg: number;
  rejectedQtyKg: number;
  packSizeValue: number;
  packSizeUnit: 'g' | 'kg';
  packCount: number; // total accepted packs produced
  dispatchedPackCount: number;
  reservedPackCount: number;
  returnedPackCount: number;
  expiryAsEntered: string; // YYYY-MM-DD
  barcode: string;
  notes?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'draft'
  | 'confirmed'
  | 'allocated'
  | 'dispatched'
  | 'delivered'
  | 'returned'
  | 'cancelled';

export type ReturnDisposition = 'none' | 'restock_review' | 'credit_note' | 'discard_log';

export interface DealerOrder {
  id: ID;
  refCode: string; // e.g., ORD-2026-081
  branchId: ID;
  dealerId: ID;
  dealerName: string;
  sku: string;
  blendLabel: string;
  packagingId?: ID; // linked accepted QPK record
  packagingRef?: string;
  batchRef?: string;
  orderQtyPacks: number;
  reservedQtyPacks: number;
  deliveredQtyPacks: number;
  ratePerPackInr: number;
  discountPct: number;
  taxPct: number;
  dueDate: string;
  orderDate: string;
  status: OrderStatus;
  returnDisposition: ReturnDisposition;
  returnQtyPacks: number;
  returnReason?: string;
  invoiceId?: ID;
  notes?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceStatus = 'draft' | 'posted' | 'partially_paid' | 'paid' | 'void';

export interface InvoiceLineSnapshot {
  description: string;
  sku: string;
  batchRef?: string;
  qty: number;
  unit: string;
  rateInr: number;
  lineTotalInr: number;
}

export interface PaymentRecord {
  id: ID;
  date: string;
  amountInr: number;
  method: 'bank_transfer_demo' | 'upi_demo' | 'cheque_demo' | 'cash_demo';
  reference: string;
  recordedBy: string;
  note?: string;
}

export interface CostAccountRecord {
  id: ID;
  refCode: string; // e.g., CST-2026-051
  branchId: ID;
  batchId: ID;
  batchRefCode: string;
  sku: string;
  blendLabel: string;
  materialCostInr: number;
  labourOverheadInr: number;
  packagingCostInr: number;
  packCount: number;
  invoiceNumber?: string;
  invoiceStatus: InvoiceStatus;
  invoiceDate?: string;
  dealerOrderId?: ID;
  dealerName?: string;
  invoiceLineSnapshots: InvoiceLineSnapshot[];
  subtotalInr: number;
  discountInr: number;
  taxPct: number;
  taxLabel: string;
  taxAmountInr: number;
  totalInvoiceInr: number;
  localPaidInr: number;
  supplierDueInr: number;
  supplierDueStatus: 'clear' | 'pending' | 'overdue';
  payments: PaymentRecord[];
  notes?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: ID;
  timestamp: string;
  branchId: ID;
  actor: string;
  role: DemoRole;
  module: ModuleKey;
  action: string;
  entityRef: string;
  summary: string;
  reason?: string;
}

export interface CommNotificationDraft {
  id: ID;
  branchId: ID;
  eventType:
    | 'lot_expiry_alert'
    | 'batch_qa_pending'
    | 'order_confirmed'
    | 'order_dispatched'
    | 'invoice_summary'
    | 'dealer_followup';
  recipientAlias: string;
  channel: 'whatsapp_demo' | 'local_reminder';
  subject: string;
  message: string;
  relatedRef?: string;
  status: 'draft' | 'reviewed' | 'marked_sent_demo';
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  companyName: string;
  brandTagline: string;
  gstinDemo: string;
  address: string;
  phonePlaceholder: string;
  emailPlaceholder: string;
  currencySymbol: string;
  currencyCode: string;
  defaultTaxLabel: string;
  defaultTaxPct: number;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd';
  expiryWarningDays: number;
  lowStockThresholdKg: number;
  workingHours: string;
  theme: 'light' | 'dark';
  numberPrefixes: {
    spec: string;
    lot: string;
    batch: string;
    quality: string;
    order: string;
    cost: string;
    invoice: string;
  };
  whatsappTemplates: Record<CommNotificationDraft['eventType'], string>;
  demoSessionName: string;
}

export interface SpiceMillDatabase {
  schemaVersion: number;
  lastUpdatedAt: string;
  activeBranchId: ID | 'all';
  activeRole: DemoRole;
  branches: Branch[];
  suppliers: Supplier[];
  dealers: Dealer[];
  productSpecs: ProductSpecVersion[];
  ingredientLots: IngredientLot[];
  stockMovements: StockMovement[];
  batches: BatchProductionRecord[];
  qualityRecords: QualityPackagingRecord[];
  dealerOrders: DealerOrder[];
  costAccounts: CostAccountRecord[];
  auditLogs: AuditLogEntry[];
  communications: CommNotificationDraft[];
  settings: AppSettings;
}
