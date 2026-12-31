import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, PauseCircle, PlayCircle, History } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import { Badge, Button, PageHeader, prettyStatus, statusTone } from '../components/ui/Primitives';
import { formatDate, formatINR, formatNumber } from '../utils/format';

export function LotDetailPage() {
  const { id } = useParams();
  const { ingredientLots, stockMovements, batches, activeRole, setLotHold, settings } = useSpiceMillStore();
  const lot = ingredientLots.find((l) => l.id === id);

  if (!lot) {
    return (
      <div className="spice-card p-8 text-center">
        <p className="text-sm font-semibold">Ingredient lot not found.</p>
        <Link to="/lots" className="text-xs text-burgundy-700 underline mt-2 inline-block">Back to Lots</Link>
      </div>
    );
  }

  const movements = stockMovements.filter((m) => m.entityId === lot.id);
  const usedInBatches = batches.filter((b) => b.inputs.some((i) => i.lotId === lot.id));
  const canEdit = hasPermission(activeRole, 'lots', 'edit');

  return (
    <div className="space-y-4">
      <Link to="/lots" className="inline-flex items-center gap-1 text-xs font-medium text-burgundy-800 dark:text-saffron-400 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Ingredient Lots
      </Link>

      <PageHeader
        title={`${lot.ingredientLabel} — ${lot.refCode}`}
        subtitle={`Supplier: ${lot.supplierName} • Lot #: ${lot.lotNumber}`}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(lot.status)}>{prettyStatus(lot.status)}</Badge>
            {canEdit && lot.status !== 'expired' && lot.status !== 'depleted' && (
              <Button
                size="sm"
                variant={lot.status === 'hold' ? 'secondary' : 'outline'}
                onClick={() => setLotHold(lot.id, lot.status !== 'hold', lot.status !== 'hold' ? 'Manual hold from detail view' : undefined)}
              >
                {lot.status === 'hold' ? <><PlayCircle className="w-3.5 h-3.5" /> Release Hold</> : <><PauseCircle className="w-3.5 h-3.5" /> Place on Hold</>}
              </Button>
            )}
          </div>
        }
      />

      {lot.holdReason && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-300">
          <strong>Hold / Lock Note:</strong> {lot.holdReason}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Available</p>
          <p className="text-lg font-bold text-burgundy-900 dark:text-ivory-50">{formatNumber(lot.availableQty)} {lot.unit}</p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Issued to Batches</p>
          <p className="text-lg font-bold">{formatNumber(lot.issuedQty)} {lot.unit}</p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Unit Cost</p>
          <p className="text-lg font-bold">{formatINR(lot.unitCostInr, settings.currencySymbol)}</p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Expiry (entered)</p>
          <p className="text-lg font-bold">{formatDate(lot.expiryDate, settings.dateFormat)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="spice-card p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
            <History className="w-4 h-4 text-saffron-600" /> Stock Movement Journal
          </h3>
          {movements.length === 0 ? (
            <p className="text-xs text-stone-500">No movement entries recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {movements.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-2.5 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 text-xs">
                  <div>
                    <p className="font-semibold">{prettyStatus(m.movementType)} {m.relatedRef ? `• ${m.relatedRef}` : ''}</p>
                    <p className="text-[11px] text-stone-500">{m.note} • {formatDate(m.date, settings.dateFormat)}</p>
                  </div>
                  <span className={`font-bold font-mono ${m.qtyDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {m.qtyDelta >= 0 ? '+' : ''}{m.qtyDelta} {m.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="spice-card p-4">
          <h3 className="text-sm font-semibold mb-3">Consumed in Batches ({usedInBatches.length})</h3>
          {usedInBatches.length === 0 ? (
            <p className="text-xs text-stone-500">This lot has not been issued to any batch yet.</p>
          ) : (
            <div className="space-y-2">
              {usedInBatches.map((b) => (
                <Link key={b.id} to={`/batches/${b.id}`} className="flex items-center justify-between p-2.5 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 hover:border-saffron-400 text-xs">
                  <div>
                    <p className="font-semibold text-burgundy-800 dark:text-saffron-400">{b.refCode} — {b.blendLabel}</p>
                    <p className="text-[11px] text-stone-500">Operator: {b.operator}</p>
                  </div>
                  <Badge tone={statusTone(b.stage)}>{prettyStatus(b.stage)}</Badge>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
