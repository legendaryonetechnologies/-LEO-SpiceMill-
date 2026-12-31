import { create } from 'zustand';
import type {
  AppSettings,
  AuditLogEntry,
  BatchInputLine,
  BatchProductionRecord,
  BatchStage,
  Branch,
  CommNotificationDraft,
  CostAccountRecord,
  DealerOrder,
  DemoRole,
  IngredientLot,
  ModuleKey,
  PaymentRecord,
  ProductSpecVersion,
  QualityPackagingRecord,
  ReturnDisposition,
  SpiceMillDatabase,
} from '../types/domain';
import { createSeedDatabase } from '../data/seed';
import { localRepository } from '../repositories/localStorageAdapter';
import { generateId, nextRefCode, round2, todayIso } from '../utils/format';
import {
  calcAvailablePacks,
  calcBatchLossKg,
  calcBatchMaterialCost,
  calcOrderTotals,
} from '../utils/calculations';
import { ROLE_DEFINITIONS } from '../config/rbac';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface SpiceMillStore extends SpiceMillDatabase {
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Session & context
  setActiveRole: (role: DemoRole) => void;
  setActiveBranch: (branchId: string | 'all') => void;
  toggleTheme: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => ActionResult<Branch>;
  updateBranch: (id: string, patch: Partial<Branch>) => void;

  // Module 01: Specs
  addSpec: (
    spec: Omit<ProductSpecVersion, 'id' | 'refCode' | 'versionHistory' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<ProductSpecVersion>;
  updateSpec: (id: string, patch: Partial<ProductSpecVersion>, summary?: string) => ActionResult;
  approveSpec: (id: string, refNote?: string) => ActionResult;
  duplicateSpec: (id: string) => ActionResult<ProductSpecVersion>;
  archiveSpec: (id: string, archived: boolean) => ActionResult;

  // Module 02: Ingredient Lots
  addLot: (
    lot: Omit<IngredientLot, 'id' | 'refCode' | 'supplierName' | 'availableQty' | 'reservedQty' | 'issuedQty' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<IngredientLot>;
  updateLot: (id: string, patch: Partial<IngredientLot>) => ActionResult;
  setLotHold: (id: string, hold: boolean, reason?: string) => ActionResult;
  archiveLot: (id: string, archived: boolean) => ActionResult;
  importLotsBulk: (
    lots: Array<{
      branchId: string;
      ingredientLabel: string;
      supplierId: string;
      lotNumber: string;
      receivedDate: string;
      expiryDate: string;
      receivedQty: number;
      unit: 'kg' | 'g';
      unitCostInr: number;
    }>
  ) => ActionResult<{ added: number }>;

  // Module 03: Batches
  addBatch: (input: {
    branchId: string;
    specId: string;
    operator: string;
    shiftLabel: string;
    scheduledDate: string;
    expectedOutputKg: number;
    statusNote?: string;
  }) => ActionResult<BatchProductionRecord>;
  issueMaterialToBatch: (
    batchId: string,
    lotId: string,
    qty: number
  ) => ActionResult;
  updateBatchOutput: (
    batchId: string,
    actualOutputKg: number,
    lossReason?: string
  ) => ActionResult;
  setBatchStage: (batchId: string, stage: BatchStage, note?: string) => ActionResult;
  cancelBatch: (batchId: string, reason: string) => ActionResult;

  // Module 04: Quality & Packaging
  addQualityRecord: (
    input: Omit<
      QualityPackagingRecord,
      'id' | 'refCode' | 'batchRefCode' | 'sku' | 'blendLabel' | 'dispatchedPackCount' | 'reservedPackCount' | 'returnedPackCount' | 'archived' | 'createdAt' | 'updatedAt'
    >
  ) => ActionResult<QualityPackagingRecord>;
  reviewQualityRecord: (
    id: string,
    patch: {
      reviewStatus: QualityPackagingRecord['reviewStatus'];
      observation: string;
      acceptedQtyKg: number;
      rejectedQtyKg: number;
      packCount: number;
      expiryAsEntered: string;
      barcode: string;
    }
  ) => ActionResult;

  // Module 05: Dealer Orders
  addDealerOrder: (input: {
    branchId: string;
    dealerId: string;
    sku: string;
    blendLabel: string;
    packagingId?: string;
    orderQtyPacks: number;
    ratePerPackInr: number;
    discountPct: number;
    taxPct: number;
    orderDate: string;
    dueDate: string;
    notes?: string;
  }) => ActionResult<DealerOrder>;
  allocateOrderStock: (orderId: string, packagingId: string) => ActionResult;
  dispatchOrder: (orderId: string) => ActionResult;
  markOrderDelivered: (orderId: string) => ActionResult;
  recordOrderReturn: (
    orderId: string,
    returnQtyPacks: number,
    disposition: ReturnDisposition,
    reason: string
  ) => ActionResult;
  cancelOrder: (orderId: string, reason: string) => ActionResult;

  // Module 06: Costs & Accounts
  updateCostAccount: (id: string, patch: Partial<CostAccountRecord>) => ActionResult;
  postInvoiceFromOrder: (orderId: string) => ActionResult<CostAccountRecord>;
  recordPayment: (
    costAccountId: string,
    payment: Omit<PaymentRecord, 'id' | 'recordedBy'>
  ) => ActionResult;
  voidInvoice: (costAccountId: string, reason: string) => ActionResult;

  // Communications
  addCommDraft: (draft: Omit<CommNotificationDraft, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateCommDraft: (id: string, patch: Partial<CommNotificationDraft>) => void;

  // Data management
  restoreFromBackupJson: (rawJson: string) => ActionResult;
  resetDemoData: () => void;
}

function loadInitialDb(): SpiceMillDatabase {
  const existing = localRepository.load();
  if (existing) return existing;
  const seed = createSeedDatabase();
  localRepository.save(seed);
  return seed;
}

function makeAudit(
  state: SpiceMillDatabase,
  module: ModuleKey,
  action: string,
  entityRef: string,
  summary: string,
  branchId: string,
  reason?: string
): AuditLogEntry {
  return {
    id: generateId('aud'),
    timestamp: new Date().toISOString(),
    branchId,
    actor: state.settings.demoSessionName,
    role: state.activeRole,
    module,
    action,
    entityRef,
    summary,
    reason,
  };
}

function persistState(next: SpiceMillDatabase): void {
  localRepository.save({
    ...next,
    lastUpdatedAt: new Date().toISOString(),
  });
}

function snapshotDb(state: SpiceMillStore): SpiceMillDatabase {
  return {
    schemaVersion: state.schemaVersion,
    lastUpdatedAt: state.lastUpdatedAt,
    activeBranchId: state.activeBranchId,
    activeRole: state.activeRole,
    branches: state.branches,
    suppliers: state.suppliers,
    dealers: state.dealers,
    productSpecs: state.productSpecs,
    ingredientLots: state.ingredientLots,
    stockMovements: state.stockMovements,
    batches: state.batches,
    qualityRecords: state.qualityRecords,
    dealerOrders: state.dealerOrders,
    costAccounts: state.costAccounts,
    auditLogs: state.auditLogs,
    communications: state.communications,
    settings: state.settings,
  };
}

export const useSpiceMillStore = create<SpiceMillStore>((set, get) => ({
  ...loadInitialDb(),
  toasts: [],

  pushToast: (toast) => {
    const id = generateId('toast');
    set((s) => ({ toasts: [...s.toasts.slice(-4), { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4500);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setActiveRole: (role) =>
    set((s) => {
      const next = { ...snapshotDb(s), activeRole: role };
      persistState(next);
      return {
        activeRole: role,
        toasts: [
          ...s.toasts.slice(-3),
          {
            id: generateId('toast'),
            type: 'info',
            title: `Switched demo role to ${ROLE_DEFINITIONS[role].label}`,
            description: 'Permissions and visible modules updated (demo mode).',
          },
        ],
      };
    }),

  setActiveBranch: (branchId) =>
    set((s) => {
      const next = { ...snapshotDb(s), activeBranchId: branchId };
      persistState(next);
      return { activeBranchId: branchId };
    }),

  toggleTheme: () =>
    set((s) => {
      const theme: 'light' | 'dark' = s.settings.theme === 'dark' ? 'light' : 'dark';
      const settings = { ...s.settings, theme };
      const next = { ...snapshotDb(s), settings };
      persistState(next);
      return { settings };
    }),

  updateSettings: (patch) =>
    set((s) => {
      const settings = { ...s.settings, ...patch };
      const next = { ...snapshotDb(s), settings };
      persistState(next);
      return {
        settings,
        auditLogs: [
          makeAudit(s, 'settings', 'configure', 'SETTINGS', 'Updated application settings.', s.branches[0]?.id ?? 'br_erode'),
          ...s.auditLogs,
        ],
      };
    }),

  addBranch: (branchInput) => {
    const s = get();
    if (s.branches.some((b) => b.code.toLowerCase() === branchInput.code.toLowerCase())) {
      return { ok: false, error: 'Branch code already exists.' };
    }
    const branch: Branch = { ...branchInput, id: generateId('br') };
    const nextBranches = [...s.branches, branch];
    const next = { ...snapshotDb(s), branches: nextBranches };
    persistState(next);
    set({ branches: nextBranches });
    return { ok: true, data: branch };
  },

  updateBranch: (id, patch) =>
    set((s) => {
      const branches = s.branches.map((b) => (b.id === id ? { ...b, ...patch } : b));
      persistState({ ...snapshotDb(s), branches });
      return { branches };
    }),

  // ================= MODULE 01: PRODUCT SPECS =================
  addSpec: (input) => {
    const s = get();
    const duplicate = s.productSpecs.find(
      (p) =>
        !p.archived &&
        p.sku.toLowerCase() === input.sku.toLowerCase() &&
        p.revisionId.toLowerCase() === input.revisionId.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `SKU ${input.sku} with ${input.revisionId} already exists.` };
    }
    const now = new Date().toISOString();
    const refCode = nextRefCode(
      s.settings.numberPrefixes.spec,
      s.productSpecs.map((p) => p.refCode)
    );
    const created: ProductSpecVersion = {
      ...input,
      id: generateId('spec'),
      refCode,
      versionHistory: [
        {
          id: generateId('vh'),
          revisionId: input.revisionId,
          changedBy: s.settings.demoSessionName,
          changedAt: now,
          summary: 'Created product specification metadata record.',
        },
      ],
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const productSpecs = [created, ...s.productSpecs];
    const auditLogs = [
      makeAudit(s, 'products', 'create', refCode, `Created spec ${input.sku} (${input.revisionId}).`, input.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), productSpecs, auditLogs });
    set({ productSpecs, auditLogs });
    s.pushToast({ type: 'success', title: `Specification ${refCode} created` });
    return { ok: true, data: created };
  },

  updateSpec: (id, patch, summary = 'Updated specification metadata.') => {
    const s = get();
    const target = s.productSpecs.find((p) => p.id === id);
    if (!target) return { ok: false, error: 'Specification not found.' };
    const now = new Date().toISOString();
    const updated: ProductSpecVersion = {
      ...target,
      ...patch,
      updatedAt: now,
      versionHistory: [
        {
          id: generateId('vh'),
          revisionId: patch.revisionId ?? target.revisionId,
          changedBy: s.settings.demoSessionName,
          changedAt: now,
          summary,
        },
        ...target.versionHistory,
      ],
    };
    const productSpecs = s.productSpecs.map((p) => (p.id === id ? updated : p));
    const auditLogs = [
      makeAudit(s, 'products', 'edit', target.refCode, summary, target.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), productSpecs, auditLogs });
    set({ productSpecs, auditLogs });
    s.pushToast({ type: 'success', title: `Updated ${target.refCode}` });
    return { ok: true };
  },

  approveSpec: (id, refNote) => {
    const s = get();
    const target = s.productSpecs.find((p) => p.id === id);
    if (!target) return { ok: false, error: 'Specification not found.' };
    const now = new Date().toISOString();
    const productSpecs = s.productSpecs.map((p) => {
      if (p.id === id) {
        return {
          ...p,
          status: 'approved' as const,
          approvedReference: true,
          approvedRefNote: refNote || p.approvedRefNote || 'Manually approved in demo register',
          approvedBy: s.settings.demoSessionName,
          approvedAt: now,
          updatedAt: now,
          versionHistory: [
            {
              id: generateId('vh'),
              revisionId: p.revisionId,
              changedBy: s.settings.demoSessionName,
              changedAt: now,
              summary: 'Marked approved reference.',
            },
            ...p.versionHistory,
          ],
        };
      }
      if (p.sku === target.sku && p.status === 'approved') {
        return { ...p, status: 'superseded' as const, updatedAt: now };
      }
      return p;
    });
    const auditLogs = [
      makeAudit(s, 'products', 'approve', target.refCode, `Approved ${target.sku} ${target.revisionId}.`, target.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), productSpecs, auditLogs });
    set({ productSpecs, auditLogs });
    s.pushToast({ type: 'success', title: `${target.refCode} approved`, description: 'Any older approved revision for this SKU was marked superseded.' });
    return { ok: true };
  },

  duplicateSpec: (id) => {
    const s = get();
    const target = s.productSpecs.find((p) => p.id === id);
    if (!target) return { ok: false, error: 'Specification not found.' };
    return s.addSpec({
      branchId: target.branchId,
      sku: target.sku,
      blendLabel: target.blendLabel,
      category: target.category,
      packSizeValue: target.packSizeValue,
      packSizeUnit: target.packSizeUnit,
      revisionId: `${target.revisionId}-Copy`,
      baseBatchOutputKg: target.baseBatchOutputKg,
      ingredients: target.ingredients.map((i) => ({ ...i, id: generateId('si') })),
      approvedReference: false,
      status: 'draft',
      suggestedRetailRateInr: target.suggestedRetailRateInr,
      targetMarginPct: target.targetMarginPct,
      shelfLifeMonths: target.shelfLifeMonths,
      notes: target.notes,
    });
  },

  archiveSpec: (id, archived) => {
    const s = get();
    const target = s.productSpecs.find((p) => p.id === id);
    if (!target) return { ok: false, error: 'Specification not found.' };
    const usedByActiveBatch = s.batches.some(
      (b) => b.specId === id && !['completed', 'cancelled'].includes(b.stage)
    );
    if (archived && usedByActiveBatch) {
      return { ok: false, error: 'Cannot archive a specification linked to an active batch.' };
    }
    const productSpecs = s.productSpecs.map((p) =>
      p.id === id ? { ...p, archived, status: archived ? ('archived' as const) : ('draft' as const), updatedAt: new Date().toISOString() } : p
    );
    const auditLogs = [
      makeAudit(s, 'products', archived ? 'archive' : 'restore', target.refCode, `${archived ? 'Archived' : 'Restored'} ${target.refCode}.`, target.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), productSpecs, auditLogs });
    set({ productSpecs, auditLogs });
    s.pushToast({ type: 'info', title: `${target.refCode} ${archived ? 'archived' : 'restored'}` });
    return { ok: true };
  },

  // ================= MODULE 02: INGREDIENT LOTS =================
  addLot: (input) => {
    const s = get();
    if (input.expiryDate < input.receivedDate) {
      return { ok: false, error: 'Expiry date cannot precede received date.' };
    }
    if (s.ingredientLots.some((l) => l.lotNumber.toLowerCase() === input.lotNumber.toLowerCase())) {
      return { ok: false, error: `Lot number ${input.lotNumber} already exists.` };
    }
    const supplier = s.suppliers.find((sp) => sp.id === input.supplierId);
    const now = new Date().toISOString();
    const refCode = nextRefCode(
      s.settings.numberPrefixes.lot,
      s.ingredientLots.map((l) => l.refCode)
    );
    const isExpired = input.expiryDate < todayIso();
    const created: IngredientLot = {
      ...input,
      id: generateId('lot'),
      refCode,
      supplierName: supplier?.name ?? 'Unknown Supplier',
      availableQty: input.receivedQty,
      reservedQty: 0,
      issuedQty: 0,
      status: isExpired ? 'expired' : input.status,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const movRef = nextRefCode('MOV', s.stockMovements.map((m) => m.refCode));
    const stockMovements = [
      {
        id: generateId('mov'),
        refCode: movRef,
        branchId: input.branchId,
        date: input.receivedDate,
        movementType: 'receipt' as const,
        entityType: 'ingredient_lot' as const,
        entityId: created.id,
        entityRef: refCode,
        qtyDelta: input.receivedQty,
        unit: input.unit,
        note: `Received from ${created.supplierName}`,
        actor: s.settings.demoSessionName,
        createdAt: now,
      },
      ...s.stockMovements,
    ];
    const ingredientLots = [created, ...s.ingredientLots];
    const auditLogs = [
      makeAudit(s, 'lots', 'create', refCode, `Received ${input.receivedQty} ${input.unit} of ${input.ingredientLabel}.`, input.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), ingredientLots, stockMovements, auditLogs });
    set({ ingredientLots, stockMovements, auditLogs });
    s.pushToast({ type: 'success', title: `Lot ${refCode} received` });
    return { ok: true, data: created };
  },

  updateLot: (id, patch) => {
    const s = get();
    const target = s.ingredientLots.find((l) => l.id === id);
    if (!target) return { ok: false, error: 'Lot not found.' };
    const supplier = patch.supplierId
      ? s.suppliers.find((sp) => sp.id === patch.supplierId)
      : undefined;
    const ingredientLots = s.ingredientLots.map((l) =>
      l.id === id
        ? {
            ...l,
            ...patch,
            supplierName: supplier ? supplier.name : l.supplierName,
            updatedAt: new Date().toISOString(),
          }
        : l
    );
    const auditLogs = [
      makeAudit(s, 'lots', 'edit', target.refCode, `Updated lot ${target.refCode}.`, target.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), ingredientLots, auditLogs });
    set({ ingredientLots, auditLogs });
    s.pushToast({ type: 'success', title: `Lot ${target.refCode} updated` });
    return { ok: true };
  },

  setLotHold: (id, hold, reason) => {
    const s = get();
    const target = s.ingredientLots.find((l) => l.id === id);
    if (!target) return { ok: false, error: 'Lot not found.' };
    const ingredientLots = s.ingredientLots.map((l) =>
      l.id === id
        ? {
            ...l,
            status: hold ? ('hold' as const) : l.availableQty > 0 ? ('available' as const) : ('depleted' as const),
            holdReason: hold ? reason || 'Placed on manual hold' : undefined,
            updatedAt: new Date().toISOString(),
          }
        : l
    );
    const auditLogs = [
      makeAudit(s, 'lots', hold ? 'hold' : 'release', target.refCode, `${hold ? 'Held' : 'Released'} lot ${target.refCode}.`, target.branchId, reason),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), ingredientLots, auditLogs });
    set({ ingredientLots, auditLogs });
    s.pushToast({ type: hold ? 'warning' : 'success', title: `${target.refCode} ${hold ? 'placed on hold' : 'released'}` });
    return { ok: true };
  },

  archiveLot: (id, archived) => {
    const s = get();
    const target = s.ingredientLots.find((l) => l.id === id);
    if (!target) return { ok: false, error: 'Lot not found.' };
    if (archived && target.reservedQty > 0) {
      return { ok: false, error: 'Cannot archive a lot with reserved quantities.' };
    }
    const ingredientLots = s.ingredientLots.map((l) =>
      l.id === id ? { ...l, archived, status: archived ? ('archived' as const) : l.availableQty > 0 ? ('available' as const) : ('depleted' as const) } : l
    );
    persistState({ ...snapshotDb(s), ingredientLots });
    set({ ingredientLots });
    s.pushToast({ type: 'info', title: `${target.refCode} ${archived ? 'archived' : 'restored'}` });
    return { ok: true };
  },

  importLotsBulk: (rows) => {
    let added = 0;
    for (const row of rows) {
      const res = get().addLot({
        branchId: row.branchId,
        ingredientLabel: row.ingredientLabel,
        supplierId: row.supplierId,
        lotNumber: row.lotNumber,
        receivedDate: row.receivedDate,
        expiryDate: row.expiryDate,
        receivedQty: row.receivedQty,
        unit: row.unit,
        unitCostInr: row.unitCostInr,
        status: 'available',
      });
      if (res.ok) added++;
    }
    return { ok: true, data: { added } };
  },

  // ================= MODULE 03: BATCH PRODUCTION =================
  addBatch: (input) => {
    const s = get();
    const spec = s.productSpecs.find((p) => p.id === input.specId);
    if (!spec) return { ok: false, error: 'Linked specification not found.' };
    if (spec.status !== 'approved' && !spec.approvedReference) {
      return { ok: false, error: 'Select an approved specification reference before creating a batch.' };
    }
    const now = new Date().toISOString();
    const refCode = nextRefCode(
      s.settings.numberPrefixes.batch,
      s.batches.map((b) => b.refCode)
    );
    const created: BatchProductionRecord = {
      id: generateId('bat'),
      refCode,
      branchId: input.branchId,
      specId: spec.id,
      sku: spec.sku,
      blendLabel: spec.blendLabel,
      revisionId: spec.revisionId,
      operator: input.operator,
      shiftLabel: input.shiftLabel,
      scheduledDate: input.scheduledDate,
      inputs: [],
      expectedOutputKg: input.expectedOutputKg,
      actualOutputKg: 0,
      lossKg: 0,
      stage: 'planned',
      statusNote: input.statusNote,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    // Auto-create linked CostAccount shell so reconciliation stays atomic
    const costRef = nextRefCode(
      s.settings.numberPrefixes.cost,
      s.costAccounts.map((c) => c.refCode)
    );
    const costShell: CostAccountRecord = {
      id: generateId('cst'),
      refCode: costRef,
      branchId: input.branchId,
      batchId: created.id,
      batchRefCode: refCode,
      sku: spec.sku,
      blendLabel: spec.blendLabel,
      materialCostInr: 0,
      labourOverheadInr: 0,
      packagingCostInr: 0,
      packCount: 0,
      invoiceStatus: 'draft',
      invoiceLineSnapshots: [],
      subtotalInr: 0,
      discountInr: 0,
      taxPct: s.settings.defaultTaxPct,
      taxLabel: s.settings.defaultTaxLabel,
      taxAmountInr: 0,
      totalInvoiceInr: 0,
      localPaidInr: 0,
      supplierDueInr: 0,
      supplierDueStatus: 'clear',
      payments: [],
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const batches = [created, ...s.batches];
    const costAccounts = [costShell, ...s.costAccounts];
    const auditLogs = [
      makeAudit(s, 'batches', 'create', refCode, `Planned batch ${refCode} for ${spec.sku} (${spec.revisionId}).`, input.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), batches, costAccounts, auditLogs });
    set({ batches, costAccounts, auditLogs });
    s.pushToast({ type: 'success', title: `Batch ${refCode} created` });
    return { ok: true, data: created };
  },

  issueMaterialToBatch: (batchId, lotId, qty) => {
    const s = get();
    const batch = s.batches.find((b) => b.id === batchId);
    const lot = s.ingredientLots.find((l) => l.id === lotId);
    if (!batch || !lot) return { ok: false, error: 'Batch or lot not found.' };
    if (['cancelled', 'completed'].includes(batch.stage)) {
      return { ok: false, error: `Cannot issue material to a ${batch.stage} batch.` };
    }
    if (lot.status === 'hold' || lot.status === 'expired' || lot.archived) {
      return { ok: false, error: `Lot ${lot.refCode} is ${lot.status} and cannot be issued.` };
    }
    if (qty <= 0) return { ok: false, error: 'Issue quantity must be greater than 0.' };
    if (qty > lot.availableQty) {
      return { ok: false, error: `Insufficient stock: only ${lot.availableQty} ${lot.unit} available in ${lot.refCode}.` };
    }
    const now = new Date().toISOString();
    const newLine: BatchInputLine = {
      id: generateId('bi'),
      lotId: lot.id,
      lotRefCode: lot.refCode,
      ingredientLabel: lot.ingredientLabel,
      qtyIssued: qty,
      unit: lot.unit,
      unitCostInr: lot.unitCostInr,
    };
    const updatedBatch: BatchProductionRecord = {
      ...batch,
      inputs: [...batch.inputs, newLine],
      stage: batch.stage === 'planned' ? 'material_issued' : batch.stage,
      updatedAt: now,
    };
    const remaining = round2(lot.availableQty - qty);
    const ingredientLots = s.ingredientLots.map((l) =>
      l.id === lotId
        ? {
            ...l,
            availableQty: remaining,
            issuedQty: round2(l.issuedQty + qty),
            status: remaining <= 0 ? ('depleted' as const) : l.status,
            updatedAt: now,
          }
        : l
    );
    const batches = s.batches.map((b) => (b.id === batchId ? updatedBatch : b));
    const materialCost = calcBatchMaterialCost(updatedBatch);
    const costAccounts = s.costAccounts.map((c) =>
      c.batchId === batchId ? { ...c, materialCostInr: materialCost, updatedAt: now } : c
    );
    const movRef = nextRefCode('MOV', s.stockMovements.map((m) => m.refCode));
    const stockMovements = [
      {
        id: generateId('mov'),
        refCode: movRef,
        branchId: batch.branchId,
        date: todayIso(),
        movementType: 'issue_to_batch' as const,
        entityType: 'ingredient_lot' as const,
        entityId: lot.id,
        entityRef: lot.refCode,
        qtyDelta: -qty,
        unit: lot.unit,
        relatedRef: batch.refCode,
        note: `Issued to ${batch.refCode}`,
        actor: s.settings.demoSessionName,
        createdAt: now,
      },
      ...s.stockMovements,
    ];
    const auditLogs = [
      makeAudit(s, 'batches', 'issue', batch.refCode, `Issued ${qty} ${lot.unit} from ${lot.refCode} to ${batch.refCode}.`, batch.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), batches, ingredientLots, costAccounts, stockMovements, auditLogs });
    set({ batches, ingredientLots, costAccounts, stockMovements, auditLogs });
    s.pushToast({ type: 'success', title: `Issued ${qty} ${lot.unit} from ${lot.refCode}` });
    return { ok: true };
  },

  updateBatchOutput: (batchId, actualOutputKg, lossReason) => {
    const s = get();
    const batch = s.batches.find((b) => b.id === batchId);
    if (!batch) return { ok: false, error: 'Batch not found.' };
    if (actualOutputKg < 0) return { ok: false, error: 'Actual output cannot be negative.' };
    const lossKg = calcBatchLossKg(batch.expectedOutputKg, actualOutputKg);
    const now = new Date().toISOString();
    const batches = s.batches.map((b) =>
      b.id === batchId
        ? {
            ...b,
            actualOutputKg: round2(actualOutputKg),
            lossKg,
            lossReason: lossReason ?? b.lossReason,
            stage: ['planned', 'material_issued', 'in_record'].includes(b.stage) ? 'awaiting_qa' : b.stage,
            updatedAt: now,
          }
        : b
    );
    const auditLogs = [
      makeAudit(s, 'batches', 'output', batch.refCode, `Recorded actual output ${actualOutputKg} kg (loss ${lossKg} kg).`, batch.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), batches, auditLogs });
    set({ batches, auditLogs });
    s.pushToast({ type: 'success', title: `Output recorded for ${batch.refCode}` });
    return { ok: true };
  },

  setBatchStage: (batchId, stage, note) => {
    const s = get();
    const batch = s.batches.find((b) => b.id === batchId);
    if (!batch) return { ok: false, error: 'Batch not found.' };
    const now = new Date().toISOString();
    const batches = s.batches.map((b) =>
      b.id === batchId
        ? {
            ...b,
            stage,
            statusNote: note ?? b.statusNote,
            completedDate: stage === 'completed' ? todayIso() : b.completedDate,
            updatedAt: now,
          }
        : b
    );
    const auditLogs = [
      makeAudit(s, 'batches', 'stage', batch.refCode, `Stage changed to ${stage}.`, batch.branchId, note),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), batches, auditLogs });
    set({ batches, auditLogs });
    return { ok: true };
  },

  cancelBatch: (batchId, reason) => {
    const s = get();
    const batch = s.batches.find((b) => b.id === batchId);
    if (!batch) return { ok: false, error: 'Batch not found.' };
    if (batch.stage === 'completed' || batch.stage === 'cancelled') {
      return { ok: false, error: `Cannot cancel a ${batch.stage} batch.` };
    }
    const now = new Date().toISOString();
    // Reverse issued quantities back to ingredient lots
    let ingredientLots = [...s.ingredientLots];
    const newMovs = [...s.stockMovements];
    for (const line of batch.inputs) {
      ingredientLots = ingredientLots.map((l) => {
        if (l.id !== line.lotId) return l;
        const avail = round2(l.availableQty + line.qtyIssued);
        return {
          ...l,
          availableQty: avail,
          issuedQty: round2(Math.max(0, l.issuedQty - line.qtyIssued)),
          status: l.status === 'depleted' && avail > 0 ? ('available' as const) : l.status,
          updatedAt: now,
        };
      });
      newMovs.unshift({
        id: generateId('mov'),
        refCode: nextRefCode('MOV', newMovs.map((m) => m.refCode)),
        branchId: batch.branchId,
        date: todayIso(),
        movementType: 'return_from_batch',
        entityType: 'ingredient_lot',
        entityId: line.lotId,
        entityRef: line.lotRefCode,
        qtyDelta: line.qtyIssued,
        unit: line.unit,
        relatedRef: batch.refCode,
        note: `Reversed on batch cancel: ${reason}`,
        actor: s.settings.demoSessionName,
        createdAt: now,
      });
    }
    const batches = s.batches.map((b) =>
      b.id === batchId ? { ...b, stage: 'cancelled' as const, statusNote: reason, updatedAt: now } : b
    );
    const auditLogs = [
      makeAudit(s, 'batches', 'cancel', batch.refCode, `Cancelled batch and reversed ${batch.inputs.length} lot issues.`, batch.branchId, reason),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), batches, ingredientLots, stockMovements: newMovs, auditLogs });
    set({ batches, ingredientLots, stockMovements: newMovs, auditLogs });
    s.pushToast({ type: 'warning', title: `${batch.refCode} cancelled`, description: 'Issued ingredient lots were restored.' });
    return { ok: true };
  },

  // ================= MODULE 04: QUALITY & PACKAGING =================
  addQualityRecord: (input) => {
    const s = get();
    const batch = s.batches.find((b) => b.id === input.batchId);
    if (!batch) return { ok: false, error: 'Linked batch not found.' };
    if (s.qualityRecords.some((q) => q.batchId === input.batchId && !q.archived)) {
      return { ok: false, error: `Batch ${batch.refCode} already has a QA/Packaging record.` };
    }
    const now = new Date().toISOString();
    const refCode = nextRefCode(
      s.settings.numberPrefixes.quality,
      s.qualityRecords.map((q) => q.refCode)
    );
    const created: QualityPackagingRecord = {
      ...input,
      id: generateId('qpk'),
      refCode,
      batchRefCode: batch.refCode,
      sku: batch.sku,
      blendLabel: batch.blendLabel,
      dispatchedPackCount: 0,
      reservedPackCount: 0,
      returnedPackCount: 0,
      reviewedBy: input.reviewStatus !== 'pending' ? s.settings.demoSessionName : undefined,
      reviewedAt: input.reviewStatus !== 'pending' ? now : undefined,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const qualityRecords = [created, ...s.qualityRecords];
    const batches = s.batches.map((b) =>
      b.id === batch.id
        ? {
            ...b,
            stage:
              input.reviewStatus === 'accepted' || input.reviewStatus === 'partial_accept'
                ? ('packaged' as const)
                : input.reviewStatus === 'hold'
                  ? ('hold' as const)
                  : ('awaiting_qa' as const),
            updatedAt: now,
          }
        : b
    );
    const costAccounts = s.costAccounts.map((c) =>
      c.batchId === batch.id ? { ...c, packCount: input.packCount, updatedAt: now } : c
    );
    const stockMovements =
      input.packCount > 0
        ? [
            {
              id: generateId('mov'),
              refCode: nextRefCode('MOV', s.stockMovements.map((m) => m.refCode)),
              branchId: input.branchId,
              date: todayIso(),
              movementType: 'pack_output' as const,
              entityType: 'finished_pack' as const,
              entityId: created.id,
              entityRef: refCode,
              qtyDelta: input.packCount,
              unit: 'packs' as const,
              relatedRef: batch.refCode,
              note: 'Accepted pack count logged',
              actor: s.settings.demoSessionName,
              createdAt: now,
            },
            ...s.stockMovements,
          ]
        : s.stockMovements;
    const auditLogs = [
      makeAudit(s, 'quality', 'create', refCode, `Logged QA/packaging record for ${batch.refCode} (${input.packCount} packs).`, input.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), qualityRecords, batches, costAccounts, stockMovements, auditLogs });
    set({ qualityRecords, batches, costAccounts, stockMovements, auditLogs });
    s.pushToast({ type: 'success', title: `Quality record ${refCode} saved` });
    return { ok: true, data: created };
  },

  reviewQualityRecord: (id, patch) => {
    const s = get();
    const target = s.qualityRecords.find((q) => q.id === id);
    if (!target) return { ok: false, error: 'Record not found.' };
    const now = new Date().toISOString();
    const qualityRecords = s.qualityRecords.map((q) =>
      q.id === id
        ? {
            ...q,
            ...patch,
            reviewedBy: s.settings.demoSessionName,
            reviewedAt: now,
            updatedAt: now,
          }
        : q
    );
    const batches = s.batches.map((b) => {
      if (b.id !== target.batchId) return b;
      const nextStage: BatchStage =
        patch.reviewStatus === 'accepted' || patch.reviewStatus === 'partial_accept'
          ? 'packaged'
          : patch.reviewStatus === 'hold' || patch.reviewStatus === 'rejected'
            ? 'hold'
            : 'awaiting_qa';
      return { ...b, stage: nextStage, updatedAt: now };
    });
    const costAccounts = s.costAccounts.map((c) =>
      c.batchId === target.batchId ? { ...c, packCount: patch.packCount, updatedAt: now } : c
    );
    const auditLogs = [
      makeAudit(s, 'quality', 'review', target.refCode, `Reviewed as ${patch.reviewStatus} with ${patch.packCount} packs.`, target.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), qualityRecords, batches, costAccounts, auditLogs });
    set({ qualityRecords, batches, costAccounts, auditLogs });
    s.pushToast({ type: 'success', title: `${target.refCode} reviewed (${patch.reviewStatus})` });
    return { ok: true };
  },

  // ================= MODULE 05: DEALER ORDERS =================
  addDealerOrder: (input) => {
    const s = get();
    const dealer = s.dealers.find((dl) => dl.id === input.dealerId);
    if (!dealer) return { ok: false, error: 'Dealer not found.' };
    const now = new Date().toISOString();
    const refCode = nextRefCode(
      s.settings.numberPrefixes.order,
      s.dealerOrders.map((o) => o.refCode)
    );
    let qpk: QualityPackagingRecord | undefined;
    if (input.packagingId) {
      qpk = s.qualityRecords.find((q) => q.id === input.packagingId);
      if (!qpk || !['accepted', 'partial_accept'].includes(qpk.reviewStatus)) {
        return { ok: false, error: 'Only accepted packaging lots can be linked.' };
      }
      if (calcAvailablePacks(qpk) < input.orderQtyPacks) {
        return {
          ok: false,
          error: `Only ${calcAvailablePacks(qpk)} packs available in ${qpk.refCode}.`,
        };
      }
    }
    const created: DealerOrder = {
      id: generateId('ord'),
      refCode,
      branchId: input.branchId,
      dealerId: dealer.id,
      dealerName: dealer.name,
      sku: input.sku,
      blendLabel: input.blendLabel,
      packagingId: qpk?.id,
      packagingRef: qpk?.refCode,
      batchRef: qpk?.batchRefCode,
      orderQtyPacks: input.orderQtyPacks,
      reservedQtyPacks: qpk ? input.orderQtyPacks : 0,
      deliveredQtyPacks: 0,
      ratePerPackInr: input.ratePerPackInr,
      discountPct: input.discountPct,
      taxPct: input.taxPct,
      orderDate: input.orderDate,
      dueDate: input.dueDate,
      status: qpk ? 'allocated' : 'confirmed',
      returnDisposition: 'none',
      returnQtyPacks: 0,
      notes: input.notes,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const qualityRecords = qpk
      ? s.qualityRecords.map((q) =>
          q.id === qpk!.id
            ? { ...q, reservedPackCount: q.reservedPackCount + input.orderQtyPacks, updatedAt: now }
            : q
        )
      : s.qualityRecords;
    const dealerOrders = [created, ...s.dealerOrders];
    const auditLogs = [
      makeAudit(s, 'orders', 'create', refCode, `Created order for ${dealer.name} (${input.orderQtyPacks} packs).`, input.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), dealerOrders, qualityRecords, auditLogs });
    set({ dealerOrders, qualityRecords, auditLogs });
    s.pushToast({ type: 'success', title: `Dealer order ${refCode} created` });
    return { ok: true, data: created };
  },

  allocateOrderStock: (orderId, packagingId) => {
    const s = get();
    const order = s.dealerOrders.find((o) => o.id === orderId);
    const qpk = s.qualityRecords.find((q) => q.id === packagingId);
    if (!order || !qpk) return { ok: false, error: 'Order or packaging record not found.' };
    if (!['accepted', 'partial_accept'].includes(qpk.reviewStatus)) {
      return { ok: false, error: 'Packaging lot is not QA-accepted.' };
    }
    const available = calcAvailablePacks(qpk);
    if (available < order.orderQtyPacks) {
      return { ok: false, error: `Insufficient packs: ${available} available in ${qpk.refCode}.` };
    }
    const now = new Date().toISOString();
    const qualityRecords = s.qualityRecords.map((q) =>
      q.id === qpk.id
        ? { ...q, reservedPackCount: q.reservedPackCount + order.orderQtyPacks, updatedAt: now }
        : q
    );
    const dealerOrders = s.dealerOrders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            packagingId: qpk.id,
            packagingRef: qpk.refCode,
            batchRef: qpk.batchRefCode,
            reservedQtyPacks: o.orderQtyPacks,
            status: 'allocated' as const,
            updatedAt: now,
          }
        : o
    );
    const auditLogs = [
      makeAudit(s, 'orders', 'allocate', order.refCode, `Allocated ${order.orderQtyPacks} packs from ${qpk.refCode}.`, order.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), dealerOrders, qualityRecords, auditLogs });
    set({ dealerOrders, qualityRecords, auditLogs });
    s.pushToast({ type: 'success', title: `Allocated ${order.orderQtyPacks} packs to ${order.refCode}` });
    return { ok: true };
  },

  dispatchOrder: (orderId) => {
    const s = get();
    const order = s.dealerOrders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (!order.packagingId) {
      return { ok: false, error: 'Allocate an accepted packaging lot before dispatching.' };
    }
    if (['dispatched', 'delivered', 'cancelled'].includes(order.status)) {
      return { ok: false, error: `Order is already ${order.status}.` };
    }
    const now = new Date().toISOString();
    const qualityRecords = s.qualityRecords.map((q) =>
      q.id === order.packagingId
        ? {
            ...q,
            reservedPackCount: Math.max(0, q.reservedPackCount - order.reservedQtyPacks),
            dispatchedPackCount: q.dispatchedPackCount + order.orderQtyPacks,
            updatedAt: now,
          }
        : q
    );
    const dealerOrders = s.dealerOrders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            reservedQtyPacks: 0,
            deliveredQtyPacks: o.orderQtyPacks,
            status: 'dispatched' as const,
            updatedAt: now,
          }
        : o
    );
    const stockMovements = [
      {
        id: generateId('mov'),
        refCode: nextRefCode('MOV', s.stockMovements.map((m) => m.refCode)),
        branchId: order.branchId,
        date: todayIso(),
        movementType: 'dispatch' as const,
        entityType: 'finished_pack' as const,
        entityId: order.packagingId,
        entityRef: order.packagingRef ?? 'QPK',
        qtyDelta: -order.orderQtyPacks,
        unit: 'packs' as const,
        relatedRef: order.refCode,
        note: `Dispatched to ${order.dealerName}`,
        actor: s.settings.demoSessionName,
        createdAt: now,
      },
      ...s.stockMovements,
    ];
    const auditLogs = [
      makeAudit(s, 'orders', 'dispatch', order.refCode, `Dispatched ${order.orderQtyPacks} packs to ${order.dealerName}.`, order.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), dealerOrders, qualityRecords, stockMovements, auditLogs });
    set({ dealerOrders, qualityRecords, stockMovements, auditLogs });
    s.pushToast({ type: 'success', title: `${order.refCode} dispatched` });
    return { ok: true };
  },

  markOrderDelivered: (orderId) => {
    const s = get();
    const order = s.dealerOrders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    const dealerOrders = s.dealerOrders.map((o) =>
      o.id === orderId ? { ...o, status: 'delivered' as const, updatedAt: new Date().toISOString() } : o
    );
    const auditLogs = [
      makeAudit(s, 'orders', 'deliver', order.refCode, `Marked delivered to ${order.dealerName}.`, order.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), dealerOrders, auditLogs });
    set({ dealerOrders, auditLogs });
    s.pushToast({ type: 'success', title: `${order.refCode} marked delivered` });
    return { ok: true };
  },

  recordOrderReturn: (orderId, returnQtyPacks, disposition, reason) => {
    const s = get();
    const order = s.dealerOrders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (returnQtyPacks <= 0 || returnQtyPacks > order.deliveredQtyPacks) {
      return { ok: false, error: `Return quantity must be between 1 and ${order.deliveredQtyPacks}.` };
    }
    const now = new Date().toISOString();
    const dealerOrders = s.dealerOrders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            returnQtyPacks,
            deliveredQtyPacks: o.deliveredQtyPacks - returnQtyPacks,
            returnDisposition: disposition,
            returnReason: reason,
            status: 'returned' as const,
            updatedAt: now,
          }
        : o
    );
    const qualityRecords =
      order.packagingId && disposition === 'restock_review'
        ? s.qualityRecords.map((q) =>
            q.id === order.packagingId
              ? { ...q, returnedPackCount: q.returnedPackCount + returnQtyPacks, updatedAt: now }
              : q
          )
        : s.qualityRecords;
    const auditLogs = [
      makeAudit(s, 'orders', 'return', order.refCode, `Recorded return of ${returnQtyPacks} packs (${disposition}).`, order.branchId, reason),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), dealerOrders, qualityRecords, auditLogs });
    set({ dealerOrders, qualityRecords, auditLogs });
    s.pushToast({ type: 'warning', title: `Return recorded for ${order.refCode}` });
    return { ok: true };
  },

  cancelOrder: (orderId, reason) => {
    const s = get();
    const order = s.dealerOrders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (order.status === 'delivered') return { ok: false, error: 'Delivered orders cannot be cancelled; record a return instead.' };
    const now = new Date().toISOString();
    const qualityRecords =
      order.packagingId && order.reservedQtyPacks > 0
        ? s.qualityRecords.map((q) =>
            q.id === order.packagingId
              ? { ...q, reservedPackCount: Math.max(0, q.reservedPackCount - order.reservedQtyPacks), updatedAt: now }
              : q
          )
        : s.qualityRecords;
    const dealerOrders = s.dealerOrders.map((o) =>
      o.id === orderId ? { ...o, status: 'cancelled' as const, reservedQtyPacks: 0, notes: reason, updatedAt: now } : o
    );
    const auditLogs = [
      makeAudit(s, 'orders', 'cancel', order.refCode, `Cancelled order ${order.refCode}.`, order.branchId, reason),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), dealerOrders, qualityRecords, auditLogs });
    set({ dealerOrders, qualityRecords, auditLogs });
    s.pushToast({ type: 'info', title: `${order.refCode} cancelled` });
    return { ok: true };
  },

  // ================= MODULE 06: COSTS & ACCOUNTS =================
  updateCostAccount: (id, patch) => {
    const s = get();
    const target = s.costAccounts.find((c) => c.id === id);
    if (!target) return { ok: false, error: 'Cost record not found.' };
    const costAccounts = s.costAccounts.map((c) =>
      c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
    );
    persistState({ ...snapshotDb(s), costAccounts });
    set({ costAccounts });
    s.pushToast({ type: 'success', title: `Updated ${target.refCode}` });
    return { ok: true };
  },

  postInvoiceFromOrder: (orderId) => {
    const s = get();
    const order = s.dealerOrders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: 'Order not found.' };
    if (order.invoiceId) return { ok: false, error: 'An invoice has already been posted for this order.' };
    const totals = calcOrderTotals(order);
    const now = new Date().toISOString();
    const invoiceNumber = nextRefCode(
      s.settings.numberPrefixes.invoice,
      s.costAccounts.map((c) => c.invoiceNumber || '')
    );
    const linkedBatch = s.batches.find((b) => b.refCode === order.batchRef);
    const existingCost = linkedBatch ? s.costAccounts.find((c) => c.batchId === linkedBatch.id && !c.invoiceNumber) : undefined;

    let savedRecord: CostAccountRecord;
    let costAccounts: CostAccountRecord[];
    if (existingCost) {
      savedRecord = {
        ...existingCost,
        invoiceNumber,
        invoiceStatus: 'posted',
        invoiceDate: todayIso(),
        dealerOrderId: order.id,
        dealerName: order.dealerName,
        invoiceLineSnapshots: [
          {
            description: `${order.blendLabel}`,
            sku: order.sku,
            batchRef: order.batchRef,
            qty: order.orderQtyPacks,
            unit: 'packs',
            rateInr: order.ratePerPackInr,
            lineTotalInr: totals.subtotal,
          },
        ],
        subtotalInr: totals.subtotal,
        discountInr: totals.discount,
        taxPct: order.taxPct,
        taxLabel: `${s.settings.defaultTaxLabel}`,
        taxAmountInr: totals.tax,
        totalInvoiceInr: totals.total,
        updatedAt: now,
      };
      costAccounts = s.costAccounts.map((c) => (c.id === existingCost.id ? savedRecord : c));
    } else {
      savedRecord = {
        id: generateId('cst'),
        refCode: nextRefCode(s.settings.numberPrefixes.cost, s.costAccounts.map((c) => c.refCode)),
        branchId: order.branchId,
        batchId: linkedBatch?.id ?? s.batches[0]?.id ?? 'bat_1',
        batchRefCode: order.batchRef ?? 'N/A',
        sku: order.sku,
        blendLabel: order.blendLabel,
        materialCostInr: 0,
        labourOverheadInr: 0,
        packagingCostInr: 0,
        packCount: order.orderQtyPacks,
        invoiceNumber,
        invoiceStatus: 'posted',
        invoiceDate: todayIso(),
        dealerOrderId: order.id,
        dealerName: order.dealerName,
        invoiceLineSnapshots: [
          {
            description: `${order.blendLabel}`,
            sku: order.sku,
            batchRef: order.batchRef,
            qty: order.orderQtyPacks,
            unit: 'packs',
            rateInr: order.ratePerPackInr,
            lineTotalInr: totals.subtotal,
          },
        ],
        subtotalInr: totals.subtotal,
        discountInr: totals.discount,
        taxPct: order.taxPct,
        taxLabel: s.settings.defaultTaxLabel,
        taxAmountInr: totals.tax,
        totalInvoiceInr: totals.total,
        localPaidInr: 0,
        supplierDueInr: 0,
        supplierDueStatus: 'clear',
        payments: [],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      costAccounts = [savedRecord, ...s.costAccounts];
    }

    const dealerOrders = s.dealerOrders.map((o) =>
      o.id === order.id ? { ...o, invoiceId: savedRecord.id, updatedAt: now } : o
    );
    const auditLogs = [
      makeAudit(s, 'accounts', 'invoice', invoiceNumber, `Posted demo invoice ${invoiceNumber} for ${order.refCode} (${totals.total}).`, order.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), costAccounts, dealerOrders, auditLogs });
    set({ costAccounts, dealerOrders, auditLogs });
    s.pushToast({ type: 'success', title: `Demo invoice ${invoiceNumber} posted` });
    return { ok: true, data: savedRecord };
  },

  recordPayment: (costAccountId, payment) => {
    const s = get();
    const target = s.costAccounts.find((c) => c.id === costAccountId);
    if (!target) return { ok: false, error: 'Account record not found.' };
    if (payment.amountInr <= 0) return { ok: false, error: 'Payment amount must be > 0.' };
    const balance = round2(target.totalInvoiceInr - target.localPaidInr);
    if (payment.amountInr > balance + 0.01) {
      return { ok: false, error: `Amount exceeds remaining balance (${balance}).` };
    }
    const newPaid = round2(target.localPaidInr + payment.amountInr);
    const nextStatus = newPaid >= target.totalInvoiceInr - 0.01 ? 'paid' : 'partially_paid';
    const newPayment: PaymentRecord = {
      ...payment,
      id: generateId('pay'),
      recordedBy: s.settings.demoSessionName,
    };
    const costAccounts = s.costAccounts.map((c) =>
      c.id === costAccountId
        ? {
            ...c,
            localPaidInr: newPaid,
            invoiceStatus: nextStatus as CostAccountRecord['invoiceStatus'],
            payments: [newPayment, ...c.payments],
            updatedAt: new Date().toISOString(),
          }
        : c
    );
    const auditLogs = [
      makeAudit(s, 'accounts', 'payment', target.invoiceNumber || target.refCode, `Recorded demo payment of ${payment.amountInr} (${payment.method}).`, target.branchId),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), costAccounts, auditLogs });
    set({ costAccounts, auditLogs });
    s.pushToast({ type: 'success', title: 'Demo payment recorded' });
    return { ok: true };
  },

  voidInvoice: (costAccountId, reason) => {
    const s = get();
    const target = s.costAccounts.find((c) => c.id === costAccountId);
    if (!target) return { ok: false, error: 'Invoice not found.' };
    const costAccounts = s.costAccounts.map((c) =>
      c.id === costAccountId
        ? { ...c, invoiceStatus: 'void' as const, notes: `Voided: ${reason}`, updatedAt: new Date().toISOString() }
        : c
    );
    const auditLogs = [
      makeAudit(s, 'accounts', 'void', target.invoiceNumber || target.refCode, `Voided demo invoice.`, target.branchId, reason),
      ...s.auditLogs,
    ];
    persistState({ ...snapshotDb(s), costAccounts, auditLogs });
    set({ costAccounts, auditLogs });
    s.pushToast({ type: 'warning', title: `${target.invoiceNumber || target.refCode} voided` });
    return { ok: true };
  },

  // ================= COMMUNICATIONS =================
  addCommDraft: (draft) =>
    set((s) => {
      const now = new Date().toISOString();
      const created: CommNotificationDraft = {
        ...draft,
        id: generateId('com'),
        createdAt: now,
        updatedAt: now,
      };
      const communications = [created, ...s.communications];
      persistState({ ...snapshotDb(s), communications });
      return { communications };
    }),

  updateCommDraft: (id, patch) =>
    set((s) => {
      const communications = s.communications.map((c) =>
        c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
      );
      persistState({ ...snapshotDb(s), communications });
      return { communications };
    }),

  // ================= BACKUP / RESTORE / RESET =================
  restoreFromBackupJson: (rawJson) => {
    const result = localRepository.importBackup(rawJson);
    if (!result.ok) {
      get().pushToast({ type: 'error', title: 'Restore failed', description: result.error });
      return result;
    }
    localRepository.save(result.data);
    set({ ...result.data });
    get().pushToast({ type: 'success', title: 'Backup restored successfully' });
    return { ok: true };
  },

  resetDemoData: () => {
    const seed = createSeedDatabase();
    localRepository.save(seed);
    set({ ...seed });
    get().pushToast({ type: 'info', title: 'Demo data reset to initial fixtures' });
  },
}));
