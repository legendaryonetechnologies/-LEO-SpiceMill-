import { describe, expect, it } from 'vitest';
import {
  calcBatchLossKg,
  calcCostPerAcceptedPack,
  calcMaxPacksFromWeight,
  calcOrderTotals,
  calcYieldPct,
} from '../utils/calculations';
import { canAccessModule, hasPermission } from '../config/rbac';
import { createSeedDatabase } from '../data/seed';
import { backupDatabaseSchema, validateRelationalIntegrity } from '../validation/schemas';

describe('LEO SpiceMill domain calculations', () => {
  it('computes batch loss and yield accurately', () => {
    expect(calcBatchLossKg(100, 97.5)).toBe(2.5);
    expect(calcBatchLossKg(100, 102)).toBe(0);
    expect(calcYieldPct(100, 97.5)).toBe(97.5);
  });

  it('computes max pack count from accepted weight', () => {
    expect(calcMaxPacksFromWeight(96, 100, 'g')).toBe(960);
    expect(calcMaxPacksFromWeight(57, 50, 'g')).toBe(1140);
    expect(calcMaxPacksFromWeight(10, 1, 'kg')).toBe(10);
  });

  it('computes order totals with discount and tax rounding', () => {
    const totals = calcOrderTotals({
      orderQtyPacks: 400,
      ratePerPackInr: 52,
      discountPct: 5,
      taxPct: 5,
    });
    expect(totals.subtotal).toBe(20800);
    expect(totals.discount).toBe(1040);
    expect(totals.taxable).toBe(19760);
    expect(totals.tax).toBe(988);
    expect(totals.total).toBe(20748);
  });

  it('computes cost per accepted pack safely', () => {
    expect(
      calcCostPerAcceptedPack({
        materialCostInr: 19024,
        labourOverheadInr: 4200,
        packagingCostInr: 2880,
        packCount: 960,
      })
    ).toBe(27.19);
    expect(
      calcCostPerAcceptedPack({
        materialCostInr: 1000,
        labourOverheadInr: 0,
        packagingCostInr: 0,
        packCount: 0,
      })
    ).toBe(0);
  });
});

describe('RBAC demo permissions matrix', () => {
  it('enforces specialized role module scopes', () => {
    expect(canAccessModule('super_admin', 'settings')).toBe(true);
    expect(canAccessModule('product_registrar', 'products')).toBe(true);
    expect(canAccessModule('product_registrar', 'accounts')).toBe(false);
    expect(hasPermission('quality_reviewer', 'quality', 'approve')).toBe(true);
    expect(hasPermission('employee', 'batches', 'create')).toBe(false);
  });
});

describe('Seed data integrity', () => {
  it('passes backup schema and relational integrity checks', () => {
    const seed = createSeedDatabase();
    const schemaCheck = backupDatabaseSchema.safeParse(seed);
    expect(schemaCheck.success).toBe(true);
    expect(validateRelationalIntegrity(seed)).toEqual([]);
  });
});
