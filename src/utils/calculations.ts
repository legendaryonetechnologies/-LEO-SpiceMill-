import { differenceInCalendarDays, parseISO, isValid } from 'date-fns';
import type {
  BatchProductionRecord,
  CostAccountRecord,
  DealerOrder,
  IngredientLot,
  QualityPackagingRecord,
} from '../types/domain';
import { packSizeToKg, round2, toKg } from './format';

export function daysUntilExpiry(expiryDate: string, refDate = new Date()): number | null {
  if (!expiryDate) return null;
  const parsed = parseISO(expiryDate);
  if (!isValid(parsed)) return null;
  return differenceInCalendarDays(parsed, refDate);
}

export function getExpiryBucket(
  expiryDate: string,
  warningDays = 30
): 'expired' | 'expiring_soon' | 'ok' | 'unknown' {
  const days = daysUntilExpiry(expiryDate);
  if (days === null) return 'unknown';
  if (days < 0) return 'expired';
  if (days <= warningDays) return 'expiring_soon';
  return 'ok';
}

export function calcBatchInputTotalKg(batch: Pick<BatchProductionRecord, 'inputs'>): number {
  return round2(batch.inputs.reduce((sum, line) => sum + toKg(line.qtyIssued, line.unit), 0));
}

export function calcBatchMaterialCost(batch: Pick<BatchProductionRecord, 'inputs'>): number {
  return round2(batch.inputs.reduce((sum, line) => sum + line.qtyIssued * line.unitCostInr, 0));
}

export function calcBatchLossKg(expectedOutputKg: number, actualOutputKg: number): number {
  return round2(Math.max(0, expectedOutputKg - actualOutputKg));
}

export function calcYieldPct(expectedOutputKg: number, actualOutputKg: number): number {
  if (expectedOutputKg <= 0) return 0;
  return round2((actualOutputKg / expectedOutputKg) * 100);
}

export function calcMaxPacksFromWeight(
  acceptedQtyKg: number,
  packSizeValue: number,
  packSizeUnit: 'g' | 'kg'
): number {
  const unitKg = packSizeToKg(packSizeValue, packSizeUnit);
  if (unitKg <= 0 || acceptedQtyKg <= 0) return 0;
  return Math.floor(acceptedQtyKg / unitKg);
}

export function calcAvailablePacks(qpk: QualityPackagingRecord): number {
  return Math.max(
    0,
    qpk.packCount - qpk.dispatchedPackCount - qpk.reservedPackCount + qpk.returnedPackCount
  );
}

export function calcOrderTotals(order: {
  orderQtyPacks: number;
  ratePerPackInr: number;
  discountPct: number;
  taxPct: number;
}) {
  const subtotal = round2(order.orderQtyPacks * order.ratePerPackInr);
  const discount = round2(subtotal * (order.discountPct / 100));
  const taxable = round2(subtotal - discount);
  const tax = round2(taxable * (order.taxPct / 100));
  const total = round2(taxable + tax);
  return { subtotal, discount, taxable, tax, total };
}

export function calcCostPerAcceptedPack(cost: Pick<
  CostAccountRecord,
  'materialCostInr' | 'labourOverheadInr' | 'packagingCostInr' | 'packCount'
>): number {
  if (cost.packCount <= 0) return 0;
  const totalCost = cost.materialCostInr + cost.labourOverheadInr + cost.packagingCostInr;
  return round2(totalCost / cost.packCount);
}

export function calcTotalBatchCost(cost: Pick<
  CostAccountRecord,
  'materialCostInr' | 'labourOverheadInr' | 'packagingCostInr'
>): number {
  return round2(cost.materialCostInr + cost.labourOverheadInr + cost.packagingCostInr);
}

export function calcInvoiceBalance(cost: Pick<CostAccountRecord, 'totalInvoiceInr' | 'localPaidInr'>): number {
  return round2(Math.max(0, cost.totalInvoiceInr - cost.localPaidInr));
}

export function calcLotTotalAvailableKg(lots: IngredientLot[]): number {
  return round2(
    lots
      .filter((l) => !l.archived && l.status !== 'expired')
      .reduce((sum, l) => sum + toKg(l.availableQty, l.unit), 0)
  );
}

export function calcLotTotalValueInr(lots: IngredientLot[]): number {
  return round2(
    lots
      .filter((l) => !l.archived)
      .reduce((sum, l) => sum + (l.availableQty + l.reservedQty) * l.unitCostInr, 0)
  );
}

export function isOrderOverdue(order: DealerOrder, refDate = new Date()): boolean {
  if (['delivered', 'cancelled', 'returned'].includes(order.status)) return false;
  const parsed = parseISO(order.dueDate);
  if (!isValid(parsed)) return false;
  return differenceInCalendarDays(parsed, refDate) < 0;
}
