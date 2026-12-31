import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Ban, CheckCircle2 } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import {
  Badge,
  Button,
  ConfirmDialog,
  Field,
  PageHeader,
  inputClass,
  prettyStatus,
  statusTone,
} from '../components/ui/Primitives';
import { LineageView } from '../components/LineageView';
import { calcBatchInputTotalKg, calcBatchMaterialCost, calcYieldPct } from '../utils/calculations';
import { formatDate, formatINR, formatNumber } from '../utils/format';

export function BatchDetailPage() {
  const { id } = useParams();
  const {
    batches,
    ingredientLots,
    activeRole,
    settings,
    issueMaterialToBatch,
    updateBatchOutput,
    cancelBatch,
    pushToast,
  } = useSpiceMillStore();

  const batch = batches.find((b) => b.id === id);
  const canEdit = hasPermission(activeRole, 'batches', 'edit');

  const availableLots = useMemo(
    () =>
      ingredientLots.filter(
        (l) => !l.archived && l.status === 'available' && l.availableQty > 0
      ),
    [ingredientLots]
  );

  const [lotId, setLotId] = useState(availableLots[0]?.id ?? '');
  const [issueQty, setIssueQty] = useState(10);
  const [actualOutput, setActualOutput] = useState(batch?.actualOutputKg ?? 0);
  const [lossReason, setLossReason] = useState(batch?.lossReason ?? '');
  const [cancelOpen, setCancelOpen] = useState(false);

  if (!batch) {
    return (
      <div className="spice-card p-8 text-center">
        <p className="text-sm font-semibold">Batch record not found.</p>
        <Link to="/batches" className="text-xs text-burgundy-700 underline mt-2 inline-block">Back to Batches</Link>
      </div>
    );
  }

  const totalInputKg = calcBatchInputTotalKg(batch);
  const totalMaterialCost = calcBatchMaterialCost(batch);
  const yieldPct = calcYieldPct(batch.expectedOutputKg, batch.actualOutputKg);
  const locked = ['completed', 'cancelled'].includes(batch.stage);

  const handleIssue = () => {
    const targetLot = lotId || availableLots[0]?.id;
    if (!targetLot) return;
    const res = issueMaterialToBatch(batch.id, targetLot, Number(issueQty));
    if (!res.ok) pushToast({ type: 'error', title: res.error ?? 'Could not issue lot' });
  };

  const handleSaveOutput = () => {
    const res = updateBatchOutput(batch.id, Number(actualOutput), lossReason);
    if (!res.ok) pushToast({ type: 'error', title: res.error ?? 'Could not save output' });
  };

  return (
    <div className="space-y-4">
      <Link to="/batches" className="inline-flex items-center gap-1 text-xs font-medium text-burgundy-800 dark:text-saffron-400 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Batch Production Records
      </Link>

      <PageHeader
        title={`${batch.refCode} — ${batch.blendLabel}`}
        subtitle={`SKU: ${batch.sku} (${batch.revisionId}) • Operator: ${batch.operator} • Shift: ${batch.shiftLabel} • Scheduled: ${formatDate(batch.scheduledDate, settings.dateFormat)}`}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(batch.stage)}>{prettyStatus(batch.stage)}</Badge>
            {canEdit && !locked && (
              <Button size="sm" variant="danger" onClick={() => setCancelOpen(true)}>
                <Ban className="w-3.5 h-3.5" /> Cancel & Reverse Lots
              </Button>
            )}
          </div>
        }
      />

      {/* Signature Lineage */}
      <LineageView batchId={batch.id} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Issued Input</p>
          <p className="text-lg font-bold">{formatNumber(totalInputKg)} kg</p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Expected / Actual</p>
          <p className="text-lg font-bold">{formatNumber(batch.actualOutputKg)} / {formatNumber(batch.expectedOutputKg)} kg</p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Yield / Loss</p>
          <p className="text-lg font-bold">{yieldPct}% <span className="text-xs font-normal text-amber-700">(-{formatNumber(batch.lossKg)} kg)</span></p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Material Cost</p>
          <p className="text-lg font-bold">{formatINR(totalMaterialCost, settings.currencySymbol)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Issued Lots */}
        <div className="spice-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50">
            Recorded Input Lots ({batch.inputs.length})
          </h3>
          {canEdit && !locked && (
            <div className="flex flex-wrap items-end gap-2 p-3 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800">
              <div className="flex-1 min-w-[180px]">
                <Field label="Select Available Lot">
                  <select value={lotId || availableLots[0]?.id || ''} onChange={(e) => setLotId(e.target.value)} className={`${inputClass} py-1.5 text-xs`}>
                    {availableLots.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.refCode} — {l.ingredientLabel} ({l.availableQty} {l.unit} avail)
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="w-24">
                <Field label="Qty">
                  <input type="number" value={issueQty} onChange={(e) => setIssueQty(Number(e.target.value))} className={`${inputClass} py-1.5 text-xs`} />
                </Field>
              </div>
              <Button size="sm" onClick={handleIssue}>
                <Plus className="w-3.5 h-3.5" /> Issue
              </Button>
            </div>
          )}

          <div className="border border-ivory-200 dark:border-stone-800 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-ivory-100 dark:bg-[#191316]">
                <tr>
                  <th className="px-3 py-2">Lot</th>
                  <th className="px-3 py-2">Ingredient</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
                {batch.inputs.length === 0 ? (
                  <tr><td colSpan={4} className="px-3 py-4 text-center text-stone-400">No material lots issued yet.</td></tr>
                ) : (
                  batch.inputs.map((inp) => (
                    <tr key={inp.id}>
                      <td className="px-3 py-2 font-semibold">
                        <Link to={`/lots/${inp.lotId}`} className="text-burgundy-800 dark:text-saffron-400 hover:underline">{inp.lotRefCode}</Link>
                      </td>
                      <td className="px-3 py-2">{inp.ingredientLabel}</td>
                      <td className="px-3 py-2 text-right font-mono">{inp.qtyIssued} {inp.unit}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatINR(inp.qtyIssued * inp.unitCostInr, settings.currencySymbol)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Output Reconciliation */}
        <div className="spice-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50">
            Output & Loss Reconciliation
          </h3>
          <div className="space-y-3">
            <Field label="Actual Recorded Output (kg)">
              <input
                type="number"
                disabled={!canEdit || locked}
                value={actualOutput}
                onChange={(e) => setActualOutput(Number(e.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Loss / Variance Reason">
              <textarea
                rows={2}
                disabled={!canEdit || locked}
                value={lossReason}
                onChange={(e) => setLossReason(e.target.value)}
                placeholder="e.g., sieve residue / handling loss"
                className={inputClass}
              />
            </Field>
            {canEdit && !locked && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-stone-500">
                  Calculated loss: <strong>{formatNumber(Math.max(0, batch.expectedOutputKg - actualOutput))} kg</strong>
                </span>
                <Button size="sm" variant="secondary" onClick={handleSaveOutput}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Save & Send to QA
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        danger
        title={`Cancel ${batch.refCode}?`}
        description="Cancelling this batch will reverse all issued ingredient lot quantities back to available stock and log an audit entry."
        confirmLabel="Cancel Batch"
        onConfirm={() => cancelBatch(batch.id, 'Cancelled by user — lots reversed.')}
      />
    </div>
  );
}
