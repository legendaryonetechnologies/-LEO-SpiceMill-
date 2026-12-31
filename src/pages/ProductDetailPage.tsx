import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, History, Layers } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import { Badge, Button, PageHeader, prettyStatus, statusTone } from '../components/ui/Primitives';
import { formatDateTime, formatINR } from '../utils/format';

export function ProductDetailPage() {
  const { id } = useParams();
  const { productSpecs, batches, activeRole, approveSpec, settings } = useSpiceMillStore();
  const spec = productSpecs.find((p) => p.id === id);

  if (!spec) {
    return (
      <div className="spice-card p-8 text-center">
        <p className="text-sm font-semibold">Specification not found.</p>
        <Link to="/products" className="text-xs text-burgundy-700 underline mt-2 inline-block">
          Back to Specs
        </Link>
      </div>
    );
  }

  const relatedBatches = batches.filter((b) => b.specId === spec.id);
  const canApprove = hasPermission(activeRole, 'products', 'approve');

  return (
    <div className="space-y-4">
      <Link to="/products" className="inline-flex items-center gap-1 text-xs font-medium text-burgundy-800 dark:text-saffron-400 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Products & Specs
      </Link>

      <PageHeader
        title={`${spec.blendLabel} (${spec.revisionId})`}
        subtitle={`${spec.refCode} • SKU: ${spec.sku} • ${spec.category}`}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(spec.status)}>{prettyStatus(spec.status)}</Badge>
            {canApprove && spec.status !== 'approved' && !spec.archived && (
              <Button size="sm" variant="secondary" onClick={() => approveSpec(spec.id)}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Approved
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="spice-card p-4 lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-ivory-50 dark:bg-[#191316]">
              <p className="text-stone-500">Pack Size</p>
              <p className="font-bold text-sm mt-0.5">{spec.packSizeValue}{spec.packSizeUnit}</p>
            </div>
            <div className="p-3 rounded-lg bg-ivory-50 dark:bg-[#191316]">
              <p className="text-stone-500">Base Batch</p>
              <p className="font-bold text-sm mt-0.5">{spec.baseBatchOutputKg} kg</p>
            </div>
            <div className="p-3 rounded-lg bg-ivory-50 dark:bg-[#191316]">
              <p className="text-stone-500">Ref. Rate</p>
              <p className="font-bold text-sm mt-0.5">{formatINR(spec.suggestedRetailRateInr, settings.currencySymbol)}</p>
            </div>
            <div className="p-3 rounded-lg bg-ivory-50 dark:bg-[#191316]">
              <p className="text-stone-500">Shelf Life (entered)</p>
              <p className="font-bold text-sm mt-0.5">{spec.shelfLifeMonths} mo</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50 mb-2 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-saffron-600" /> Staff-Entered Ingredient Records
            </h3>
            <div className="border border-ivory-200 dark:border-stone-800 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-ivory-100 dark:bg-[#191316] text-stone-600 dark:text-stone-400">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Ingredient Label</th>
                    <th className="px-3 py-2 font-semibold text-right">Qty / Reference Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
                  {spec.ingredients.map((line) => (
                    <tr key={line.id}>
                      <td className="px-3 py-2 font-medium">{line.ingredientLabel}</td>
                      <td className="px-3 py-2 text-right font-mono">{line.qtyPerUnit} {line.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50 mb-2">
              Linked Production Batches ({relatedBatches.length})
            </h3>
            {relatedBatches.length === 0 ? (
              <p className="text-xs text-stone-500">No batches linked to this specification yet.</p>
            ) : (
              <div className="space-y-2">
                {relatedBatches.map((b) => (
                  <Link
                    key={b.id}
                    to={`/batches/${b.id}`}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 hover:border-saffron-400 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-burgundy-800 dark:text-saffron-400">{b.refCode}</span>
                      <span className="text-stone-500 ml-2">Operator: {b.operator}</span>
                    </div>
                    <Badge tone={statusTone(b.stage)}>{prettyStatus(b.stage)}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Version History */}
        <div className="spice-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50 flex items-center gap-1.5">
            <History className="w-4 h-4 text-saffron-600" /> Revision History
          </h3>
          {spec.approvedRefNote && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
              <strong>Approved ref:</strong> {spec.approvedRefNote}
            </div>
          )}
          <div className="space-y-3">
            {spec.versionHistory.map((vh) => (
              <div key={vh.id} className="border-l-2 border-saffron-400 pl-3 text-xs">
                <p className="font-semibold">{vh.revisionId}</p>
                <p className="text-stone-600 dark:text-stone-300">{vh.summary}</p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  {vh.changedBy} • {formatDateTime(vh.changedAt)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
