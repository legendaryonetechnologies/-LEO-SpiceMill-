import { useMemo, useState } from 'react';
import { Download, Printer, FileSpreadsheet } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { Badge, Button, PageHeader, prettyStatus, statusTone } from '../components/ui/Primitives';
import {
  calcCostPerAcceptedPack,
  calcOrderTotals,
  calcTotalBatchCost,
  calcYieldPct,
  getExpiryBucket,
} from '../utils/calculations';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/exporters';
import { formatINR, formatNumber } from '../utils/format';

type ReportTab = 'inventory' | 'batches' | 'orders' | 'costs';

export function ReportsPage() {
  const { activeBranchId, ingredientLots, batches, dealerOrders, costAccounts, settings } =
    useSpiceMillStore();
  const [tab, setTab] = useState<ReportTab>('inventory');

  const lots = useMemo(
    () => ingredientLots.filter((l) => !l.archived && (activeBranchId === 'all' || l.branchId === activeBranchId)),
    [ingredientLots, activeBranchId]
  );
  const bRows = useMemo(
    () => batches.filter((b) => !b.archived && (activeBranchId === 'all' || b.branchId === activeBranchId)),
    [batches, activeBranchId]
  );
  const oRows = useMemo(
    () => dealerOrders.filter((o) => !o.archived && (activeBranchId === 'all' || o.branchId === activeBranchId)),
    [dealerOrders, activeBranchId]
  );
  const cRows = useMemo(
    () => costAccounts.filter((c) => !c.archived && (activeBranchId === 'all' || c.branchId === activeBranchId)),
    [costAccounts, activeBranchId]
  );

  const exportData = useMemo(() => {
    if (tab === 'inventory') {
      return lots.map((l) => ({
        Ref: l.refCode,
        Ingredient: l.ingredientLabel,
        Supplier: l.supplierName,
        AvailableQty: l.availableQty,
        Unit: l.unit,
        ExpiryDate: l.expiryDate,
        ExpiryStatus: getExpiryBucket(l.expiryDate, settings.expiryWarningDays),
        ValueINR: l.availableQty * l.unitCostInr,
        Status: l.status,
      }));
    }
    if (tab === 'batches') {
      return bRows.map((b) => ({
        BatchRef: b.refCode,
        SKU: b.sku,
        Blend: b.blendLabel,
        ExpectedKg: b.expectedOutputKg,
        ActualKg: b.actualOutputKg,
        LossKg: b.lossKg,
        YieldPct: calcYieldPct(b.expectedOutputKg, b.actualOutputKg),
        Stage: b.stage,
      }));
    }
    if (tab === 'orders') {
      return oRows.map((o) => ({
        OrderRef: o.refCode,
        Dealer: o.dealerName,
        SKU: o.sku,
        QtyPacks: o.orderQtyPacks,
        DeliveredPacks: o.deliveredQtyPacks,
        TotalINR: calcOrderTotals(o).total,
        DueDate: o.dueDate,
        Status: o.status,
      }));
    }
    return cRows.map((c) => ({
      Ref: c.refCode,
      BatchRef: c.batchRefCode,
      MaterialINR: c.materialCostInr,
      LabourOverheadINR: c.labourOverheadInr,
      PackagingINR: c.packagingCostInr,
      TotalBatchCostINR: calcTotalBatchCost(c),
      PackCount: c.packCount,
      CostPerPackINR: calcCostPerAcceptedPack(c),
      InvoiceNumber: c.invoiceNumber ?? '',
      InvoiceTotalINR: c.totalInvoiceInr,
      PaidINR: c.localPaidInr,
    }));
  }, [tab, lots, bRows, oRows, cRows, settings.expiryWarningDays]);

  const chartData = useMemo(() => {
    if (tab === 'inventory') {
      return lots.slice(0, 8).map((l) => ({ name: l.ingredientLabel.split(' ')[0], Value: l.availableQty }));
    }
    if (tab === 'batches') {
      return bRows.slice(0, 8).map((b) => ({ name: b.refCode.slice(-3), Value: b.actualOutputKg }));
    }
    if (tab === 'orders') {
      return oRows.slice(0, 8).map((o) => ({ name: o.refCode.slice(-3), Value: calcOrderTotals(o).total }));
    }
    return cRows.slice(0, 8).map((c) => ({ name: c.batchRefCode.slice(-3), Value: calcCostPerAcceptedPack(c) }));
  }, [tab, lots, bRows, oRows, cRows]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Report Centre"
        subtitle="Filterable operational, traceability, order, and cost reports. Exports match the visible rows."
        actions={
          <div className="flex flex-wrap gap-2 no-print">
            <Button variant="outline" size="sm" onClick={() => exportRowsToCsv(`leo-spicemill-${tab}.csv`, exportData)}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportRowsToExcel(`leo-spicemill-${tab}.xlsx`, tab, exportData)}>
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 no-print">
        {[
          { id: 'inventory', label: 'Ingredient Inventory & Expiry' },
          { id: 'batches', label: 'Batch Output & Yield' },
          { id: 'orders', label: 'Dealer Orders & Value' },
          { id: 'costs', label: 'Cost per Accepted Pack' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as ReportTab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              tab === t.id
                ? 'bg-burgundy-800 text-white border-burgundy-800'
                : 'bg-white dark:bg-[#241b20] border-ivory-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="spice-card p-4">
        <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-3">
          {tab === 'inventory' && 'Available Quantity by Lot (kg)'}
          {tab === 'batches' && 'Actual Output by Batch (kg)'}
          {tab === 'orders' && 'Order Value (₹ incl. demo tax)'}
          {tab === 'costs' && 'Cost per Accepted Pack (₹)'}
        </h3>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5d9c6" opacity={0.5} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="Value" fill={tab === 'costs' ? '#761b3a' : '#d97706'} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="spice-card overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-ivory-100 dark:bg-[#191316] border-b border-ivory-200 dark:border-stone-800">
            <tr>
              {exportData[0] &&
                Object.keys(exportData[0]).map((col) => (
                  <th key={col} className="px-4 py-2.5 font-semibold whitespace-nowrap">{col}</th>
                ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
            {exportData.map((row, i) => (
              <tr key={i} className="hover:bg-ivory-50 dark:hover:bg-stone-800/40">
                {Object.entries(row).map(([k, v]) => (
                  <td key={k} className="px-4 py-2 whitespace-nowrap">
                    {k.toLowerCase().includes('status') || k === 'Stage' ? (
                      <Badge tone={statusTone(String(v))}>{prettyStatus(String(v))}</Badge>
                    ) : k.endsWith('INR') ? (
                      formatINR(Number(v), settings.currencySymbol)
                    ) : typeof v === 'number' ? (
                      formatNumber(v)
                    ) : (
                      String(v)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
