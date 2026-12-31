import { z } from 'zod';

export const specIngredientLineSchema = z.object({
  id: z.string().min(1),
  ingredientLabel: z.string().trim().min(2, 'Ingredient label is required'),
  qtyPerUnit: z.number().positive('Quantity must be greater than 0'),
  unit: z.enum(['kg', 'g', 'MT', 'packs', 'boxes', 'L']),
  notes: z.string().optional(),
});

export const productSpecSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  sku: z.string().trim().min(3, 'SKU must be at least 3 characters'),
  blendLabel: z.string().trim().min(3, 'Spice blend label is required'),
  category: z.string().trim().min(2, 'Category is required'),
  packSizeValue: z.number().positive('Pack size must be > 0').max(10000),
  packSizeUnit: z.enum(['g', 'kg']),
  revisionId: z.string().trim().min(1, 'Revision ID is required'),
  baseBatchOutputKg: z.number().positive('Base batch output must be > 0'),
  ingredients: z.array(specIngredientLineSchema).min(1, 'Add at least one staff-entered ingredient record'),
  approvedReference: z.boolean(),
  approvedRefNote: z.string().optional(),
  status: z.enum(['draft', 'pending_review', 'approved', 'superseded', 'archived']),
  suggestedRetailRateInr: z.number().nonnegative('Rate cannot be negative'),
  targetMarginPct: z.number().min(0).max(95),
  shelfLifeMonths: z.number().int().min(1).max(60),
  notes: z.string().optional(),
});

export const ingredientLotSchema = z
  .object({
    branchId: z.string().min(1, 'Branch is required'),
    ingredientLabel: z.string().trim().min(2, 'Ingredient label is required'),
    supplierId: z.string().min(1, 'Supplier is required'),
    lotNumber: z.string().trim().min(2, 'Lot number is required'),
    receivedDate: z.string().min(8, 'Received date is required'),
    expiryDate: z.string().min(8, 'Expiry date is required'),
    receivedQty: z.number().positive('Received quantity must be > 0'),
    unit: z.enum(['kg', 'g']),
    unitCostInr: z.number().positive('Unit cost must be > 0'),
    status: z.enum(['available', 'reserved', 'hold', 'depleted', 'expired', 'archived']),
    holdReason: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine((data) => data.expiryDate >= data.receivedDate, {
    message: 'Expiry date cannot be earlier than received date',
    path: ['expiryDate'],
  });

export const batchSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  specId: z.string().min(1, 'Product specification is required'),
  operator: z.string().trim().min(2, 'Operator name is required'),
  shiftLabel: z.string().trim().min(1, 'Shift is required'),
  scheduledDate: z.string().min(8, 'Scheduled date is required'),
  expectedOutputKg: z.number().positive('Expected output must be > 0'),
  actualOutputKg: z.number().nonnegative('Actual output cannot be negative'),
  lossReason: z.string().optional(),
  stage: z.enum([
    'planned',
    'material_issued',
    'in_record',
    'awaiting_qa',
    'packaged',
    'completed',
    'hold',
    'cancelled',
  ]),
  statusNote: z.string().optional(),
});

export const qualityPackagingSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  batchId: z.string().min(1, 'Batch is required'),
  observation: z.string().trim().min(4, 'Enter manual observation summary'),
  reviewStatus: z.enum(['pending', 'accepted', 'partial_accept', 'rejected', 'hold']),
  acceptedQtyKg: z.number().nonnegative('Cannot be negative'),
  rejectedQtyKg: z.number().nonnegative('Cannot be negative'),
  packSizeValue: z.number().positive('Pack size must be > 0'),
  packSizeUnit: z.enum(['g', 'kg']),
  packCount: z.number().int().nonnegative('Pack count cannot be negative'),
  expiryAsEntered: z.string().min(8, 'Expiry date as entered is required'),
  barcode: z.string().trim().min(4, 'Barcode reference is required'),
  notes: z.string().optional(),
});

export const dealerOrderSchema = z
  .object({
    branchId: z.string().min(1, 'Branch is required'),
    dealerId: z.string().min(1, 'Dealer is required'),
    sku: z.string().trim().min(2, 'SKU is required'),
    packagingId: z.string().optional(),
    orderQtyPacks: z.number().int().positive('Order quantity must be > 0'),
    ratePerPackInr: z.number().positive('Rate must be > 0'),
    discountPct: z.number().min(0).max(50),
    taxPct: z.number().min(0).max(28),
    orderDate: z.string().min(8, 'Order date is required'),
    dueDate: z.string().min(8, 'Due date is required'),
    notes: z.string().optional(),
  })
  .refine((d) => d.dueDate >= d.orderDate, {
    message: 'Due date cannot be earlier than order date',
    path: ['dueDate'],
  });

export const backupDatabaseSchema = z.object({
  schemaVersion: z.number().int().positive(),
  branches: z.array(z.object({ id: z.string() }).passthrough()).min(1),
  suppliers: z.array(z.object({ id: z.string() }).passthrough()),
  dealers: z.array(z.object({ id: z.string() }).passthrough()),
  productSpecs: z.array(z.object({ id: z.string(), branchId: z.string() }).passthrough()),
  ingredientLots: z.array(z.object({ id: z.string(), branchId: z.string() }).passthrough()),
  stockMovements: z.array(z.object({ id: z.string() }).passthrough()),
  batches: z.array(z.object({ id: z.string(), branchId: z.string(), specId: z.string() }).passthrough()),
  qualityRecords: z.array(z.object({ id: z.string(), batchId: z.string() }).passthrough()),
  dealerOrders: z.array(z.object({ id: z.string(), dealerId: z.string() }).passthrough()),
  costAccounts: z.array(z.object({ id: z.string(), batchId: z.string() }).passthrough()),
  auditLogs: z.array(z.object({ id: z.string() }).passthrough()),
  communications: z.array(z.object({ id: z.string() }).passthrough()),
  settings: z.object({ companyName: z.string() }).passthrough(),
});

export function validateRelationalIntegrity(db: {
  branches: { id: string }[];
  suppliers: { id: string }[];
  dealers: { id: string }[];
  productSpecs: { id: string; branchId: string }[];
  ingredientLots: { id: string; branchId: string; supplierId: string }[];
  batches: { id: string; branchId: string; specId: string }[];
  qualityRecords: { id: string; batchId: string }[];
  dealerOrders: { id: string; dealerId: string; packagingId?: string }[];
  costAccounts: { id: string; batchId: string }[];
}): string[] {
  const errors: string[] = [];
  const branchIds = new Set(db.branches.map((b) => b.id));
  const supplierIds = new Set(db.suppliers.map((s) => s.id));
  const dealerIds = new Set(db.dealers.map((d) => d.id));
  const specIds = new Set(db.productSpecs.map((s) => s.id));
  const batchIds = new Set(db.batches.map((b) => b.id));
  const qpkIds = new Set(db.qualityRecords.map((q) => q.id));

  for (const s of db.productSpecs) {
    if (!branchIds.has(s.branchId)) errors.push(`Spec ${s.id} references unknown branch ${s.branchId}`);
  }
  for (const l of db.ingredientLots) {
    if (!branchIds.has(l.branchId)) errors.push(`Lot ${l.id} references unknown branch ${l.branchId}`);
    if (!supplierIds.has(l.supplierId)) errors.push(`Lot ${l.id} references unknown supplier ${l.supplierId}`);
  }
  for (const b of db.batches) {
    if (!specIds.has(b.specId)) errors.push(`Batch ${b.id} references unknown spec ${b.specId}`);
  }
  for (const q of db.qualityRecords) {
    if (!batchIds.has(q.batchId)) errors.push(`Quality record ${q.id} references unknown batch ${q.batchId}`);
  }
  for (const o of db.dealerOrders) {
    if (!dealerIds.has(o.dealerId)) errors.push(`Order ${o.id} references unknown dealer ${o.dealerId}`);
    if (o.packagingId && !qpkIds.has(o.packagingId)) {
      errors.push(`Order ${o.id} references unknown packaging record ${o.packagingId}`);
    }
  }
  for (const c of db.costAccounts) {
    if (!batchIds.has(c.batchId)) errors.push(`Cost record ${c.id} references unknown batch ${c.batchId}`);
  }
  return errors;
}
