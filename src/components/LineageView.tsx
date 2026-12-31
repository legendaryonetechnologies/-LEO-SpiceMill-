import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Boxes, Factory, PackageCheck, Truck, IndianRupee } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { Badge, statusTone, prettyStatus } from './ui/Primitives';
import { formatNumber } from '../utils/format';

/**
 * Signature visual surface for LEO SpiceMill:
 * Interactive end-to-end Batch Lineage & Traceability diagram.
 */
export function LineageView({ batchId }: { batchId: string }) {
  const batches = useSpiceMillStore((s) => s.batches);
  const specs = useSpiceMillStore((s) => s.productSpecs);
  const qualityRecords = useSpiceMillStore((s) => s.qualityRecords);
  const orders = useSpiceMillStore((s) => s.dealerOrders);
  const costs = useSpiceMillStore((s) => s.costAccounts);

  const batch = batches.find((b) => b.id === batchId);
  if (!batch) return null;

  const spec = specs.find((s) => s.id === batch.specId);
  const qpk = qualityRecords.find((q) => q.batchId === batch.id);
  const linkedOrders = orders.filter(
    (o) => o.batchRef === batch.refCode || (qpk && o.packagingId === qpk.id)
  );
  const cost = costs.find((c) => c.batchId === batch.id);

  return (
    <div className="spice-card p-4 overflow-x-auto">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50">
            Batch Traceability Lineage
          </h3>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            Spec → Ingredient Lots → Batch → QA & Packs → Dealer Orders → Costs
          </p>
        </div>
        <Badge tone={statusTone(batch.stage)}>{prettyStatus(batch.stage)}</Badge>
      </div>

      <div className="flex items-stretch gap-2 min-w-[820px]">
        {/* 1. Spec */}
        <div className="flex-1 rounded-xl border border-ivory-300 dark:border-stone-700 bg-ivory-50 dark:bg-[#191316] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-burgundy-700 dark:text-saffron-400 uppercase tracking-wide">
            <BookOpen className="w-3.5 h-3.5" /> Spec
          </div>
          {spec ? (
            <Link to={`/products/${spec.id}`} className="block mt-1.5 group">
              <p className="text-xs font-bold text-stone-900 dark:text-ivory-50 group-hover:text-burgundy-700">
                {spec.refCode}
              </p>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">{spec.sku} • {spec.revisionId}</p>
            </Link>
          ) : (
            <p className="text-xs text-stone-400 mt-1.5">Not linked</p>
          )}
        </div>

        <div className="flex items-center text-saffron-500"><ArrowRight className="w-4 h-4" /></div>

        {/* 2. Lots */}
        <div className="flex-1 rounded-xl border border-ivory-300 dark:border-stone-700 bg-ivory-50 dark:bg-[#191316] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-burgundy-700 dark:text-saffron-400 uppercase tracking-wide">
            <Boxes className="w-3.5 h-3.5" /> Input Lots ({batch.inputs.length})
          </div>
          <div className="mt-1.5 space-y-1 max-h-24 overflow-y-auto">
            {batch.inputs.length === 0 ? (
              <p className="text-xs text-stone-400">No lots issued yet</p>
            ) : (
              batch.inputs.map((inp) => (
                <Link
                  key={inp.id}
                  to={`/lots/${inp.lotId}`}
                  className="flex justify-between text-[11px] text-stone-700 dark:text-stone-300 hover:text-burgundy-700"
                >
                  <span className="truncate font-medium">{inp.lotRefCode}</span>
                  <span className="ml-1 shrink-0">{formatNumber(inp.qtyIssued)} {inp.unit}</span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="flex items-center text-saffron-500"><ArrowRight className="w-4 h-4" /></div>

        {/* 3. Batch */}
        <div className="flex-1 rounded-xl border-2 border-saffron-400 bg-saffron-50/70 dark:bg-saffron-900/20 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-saffron-800 dark:text-saffron-300 uppercase tracking-wide">
            <Factory className="w-3.5 h-3.5" /> Batch
          </div>
          <p className="text-xs font-bold text-stone-900 dark:text-ivory-50 mt-1.5">{batch.refCode}</p>
          <p className="text-[11px] text-stone-600 dark:text-stone-300">
            Out: {formatNumber(batch.actualOutputKg)} / {formatNumber(batch.expectedOutputKg)} kg
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">Loss: {formatNumber(batch.lossKg)} kg</p>
        </div>

        <div className="flex items-center text-saffron-500"><ArrowRight className="w-4 h-4" /></div>

        {/* 4. QA & Packaging */}
        <div className="flex-1 rounded-xl border border-ivory-300 dark:border-stone-700 bg-ivory-50 dark:bg-[#191316] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-burgundy-700 dark:text-saffron-400 uppercase tracking-wide">
            <PackageCheck className="w-3.5 h-3.5" /> QA & Packs
          </div>
          {qpk ? (
            <Link to="/quality" className="block mt-1.5 hover:text-burgundy-700">
              <p className="text-xs font-bold text-stone-900 dark:text-ivory-50">{qpk.refCode}</p>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">{qpk.packCount} packs • {prettyStatus(qpk.reviewStatus)}</p>
            </Link>
          ) : (
            <p className="text-xs text-stone-400 mt-1.5">Pending QA record</p>
          )}
        </div>

        <div className="flex items-center text-saffron-500"><ArrowRight className="w-4 h-4" /></div>

        {/* 5. Dealer Orders */}
        <div className="flex-1 rounded-xl border border-ivory-300 dark:border-stone-700 bg-ivory-50 dark:bg-[#191316] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-burgundy-700 dark:text-saffron-400 uppercase tracking-wide">
            <Truck className="w-3.5 h-3.5" /> Orders ({linkedOrders.length})
          </div>
          <div className="mt-1.5 space-y-1">
            {linkedOrders.length === 0 ? (
              <p className="text-xs text-stone-400">No orders allocated</p>
            ) : (
              linkedOrders.map((o) => (
                <Link
                  key={o.id}
                  to={`/orders/${o.id}`}
                  className="flex justify-between text-[11px] text-stone-700 dark:text-stone-300 hover:text-burgundy-700"
                >
                  <span className="font-medium">{o.refCode}</span>
                  <span>{o.orderQtyPacks} pk</span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="flex items-center text-saffron-500"><ArrowRight className="w-4 h-4" /></div>

        {/* 6. Costs */}
        <div className="flex-1 rounded-xl border border-ivory-300 dark:border-stone-700 bg-ivory-50 dark:bg-[#191316] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-burgundy-700 dark:text-saffron-400 uppercase tracking-wide">
            <IndianRupee className="w-3.5 h-3.5" /> Accounts
          </div>
          {cost ? (
            <Link to="/accounts" className="block mt-1.5 hover:text-burgundy-700">
              <p className="text-xs font-bold text-stone-900 dark:text-ivory-50">{cost.refCode}</p>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">
                {cost.invoiceNumber ?? 'No invoice yet'}
              </p>
            </Link>
          ) : (
            <p className="text-xs text-stone-400 mt-1.5">Not linked</p>
          )}
        </div>
      </div>
    </div>
  );
}
