import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Truck, CheckCircle2, FileText, RotateCcw, Ban } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import type { ReturnDisposition } from '../types/domain';
import { Badge, Button, Field, PageHeader, inputClass, prettyStatus, statusTone } from '../components/ui/Primitives';
import { calcAvailablePacks, calcOrderTotals } from '../utils/calculations';
import { formatDate, formatINR } from '../utils/format';

export function OrderDetailPage() {
  const { id } = useParams();
  const {
    dealerOrders,
    qualityRecords,
    activeRole,
    settings,
    allocateOrderStock,
    dispatchOrder,
    markOrderDelivered,
    recordOrderReturn,
    postInvoiceFromOrder,
    cancelOrder,
    pushToast,
  } = useSpiceMillStore();

  const order = dealerOrders.find((o) => o.id === id);
  const canEdit = hasPermission(activeRole, 'orders', 'edit');
  const eligibleQpk = qualityRecords.filter(
    (q) => !q.archived && ['accepted', 'partial_accept'].includes(q.reviewStatus) && calcAvailablePacks(q) >= (order?.orderQtyPacks ?? 0)
  );

  const [selectedQpk, setSelectedQpk] = useState(eligibleQpk[0]?.id ?? '');
  const [retQty, setRetQty] = useState(10);
  const [retDisp, setRetDisp] = useState<ReturnDisposition>('credit_note');
  const [retReason, setRetReason] = useState('');

  if (!order) {
    return (
      <div className="spice-card p-8 text-center">
        <p className="text-sm font-semibold">Order not found.</p>
        <Link to="/orders" className="text-xs text-burgundy-700 underline mt-2 inline-block">Back to Orders</Link>
      </div>
    );
  }

  const totals = calcOrderTotals(order);

  return (
    <div className="space-y-4">
      <Link to="/orders" className="inline-flex items-center gap-1 text-xs font-medium text-burgundy-800 dark:text-saffron-400 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Dealer Orders
      </Link>

      <PageHeader
        title={`${order.refCode} — ${order.dealerName}`}
        subtitle={`${order.sku} • ${order.blendLabel} • Order Date: ${formatDate(order.orderDate, settings.dateFormat)} • Due: ${formatDate(order.dueDate, settings.dateFormat)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(order.status)}>{prettyStatus(order.status)}</Badge>
            {canEdit && order.status === 'allocated' && (
              <Button size="sm" variant="secondary" onClick={() => dispatchOrder(order.id)}>
                <Truck className="w-3.5 h-3.5" /> Dispatch Order
              </Button>
            )}
            {canEdit && order.status === 'dispatched' && (
              <Button size="sm" onClick={() => markOrderDelivered(order.id)}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
              </Button>
            )}
            {!order.invoiceId && !['cancelled', 'draft'].includes(order.status) && (
              <Button size="sm" variant="outline" onClick={() => postInvoiceFromOrder(order.id)}>
                <FileText className="w-3.5 h-3.5" /> Post Demo Invoice
              </Button>
            )}
            {canEdit && ['draft', 'confirmed', 'allocated'].includes(order.status) && (
              <Button size="sm" variant="danger" onClick={() => cancelOrder(order.id, 'Cancelled by dispatcher')}>
                <Ban className="w-3.5 h-3.5" /> Cancel
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Order Qty</p>
          <p className="text-lg font-bold">{order.orderQtyPacks} packs</p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Reserved / Delivered</p>
          <p className="text-lg font-bold">{order.reservedQtyPacks} / {order.deliveredQtyPacks}</p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Linked Batch / Pack</p>
          <p className="text-sm font-bold">{order.batchRef ?? 'Unallocated'} <span className="text-xs font-normal text-stone-500">{order.packagingRef}</span></p>
        </div>
        <div className="spice-card p-3.5">
          <p className="text-[11px] text-stone-500">Order Value (incl. demo tax)</p>
          <p className="text-lg font-bold text-burgundy-900 dark:text-saffron-300">{formatINR(totals.total, settings.currencySymbol)}</p>
        </div>
      </div>

      {/* Allocation panel */}
      {canEdit && ['draft', 'confirmed'].includes(order.status) && !order.packagingId && (
        <div className="spice-card p-4 space-y-2">
          <h3 className="text-sm font-semibold">Allocate Accepted Packaging Lot</h3>
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[240px]">
              <Field label="Accepted QPK Lot">
                <select value={selectedQpk} onChange={(e) => setSelectedQpk(e.target.value)} className={inputClass}>
                  {eligibleQpk.length === 0 ? (
                    <option value="">No packaging lots with {order.orderQtyPacks}+ packs available</option>
                  ) : (
                    eligibleQpk.map((q) => (
                      <option key={q.id} value={q.id}>{q.refCode} — {q.sku} ({calcAvailablePacks(q)} avail)</option>
                    ))
                  )}
                </select>
              </Field>
            </div>
            <Button
              disabled={!selectedQpk}
              onClick={() => {
                const res = allocateOrderStock(order.id, selectedQpk);
                if (!res.ok) pushToast({ type: 'error', title: res.error ?? 'Allocation failed' });
              }}
            >
              Reserve Stock
            </Button>
          </div>
        </div>
      )}

      {/* Return panel */}
      {canEdit && ['dispatched', 'delivered'].includes(order.status) && order.deliveredQtyPacks > 0 && (
        <div className="spice-card p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4 text-saffron-600" /> Record Credit Return
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={`Return Qty (max ${order.deliveredQtyPacks})`}>
              <input type="number" value={retQty} onChange={(e) => setRetQty(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Return Disposition">
              <select value={retDisp} onChange={(e) => setRetDisp(e.target.value as ReturnDisposition)} className={inputClass}>
                <option value="credit_note">Credit Note</option>
                <option value="restock_review">Restock Review</option>
                <option value="discard_log">Discard Log</option>
              </select>
            </Field>
            <Field label="Reason">
              <input value={retReason} onChange={(e) => setRetReason(e.target.value)} placeholder="Damaged outer carton" className={inputClass} />
            </Field>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const res = recordOrderReturn(order.id, Number(retQty), retDisp, retReason || 'Return entered');
              if (!res.ok) pushToast({ type: 'error', title: res.error ?? 'Return failed' });
            }}
          >
            Submit Return Record
          </Button>
        </div>
      )}

      {/* Invoice Summary */}
      <div className="spice-card p-4 text-xs space-y-2">
        <div className="flex justify-between"><span>Line Total ({order.orderQtyPacks} × {formatINR(order.ratePerPackInr, settings.currencySymbol)})</span><span className="font-mono">{formatINR(totals.subtotal, settings.currencySymbol)}</span></div>
        <div className="flex justify-between text-stone-500"><span>Discount ({order.discountPct}%)</span><span className="font-mono">-{formatINR(totals.discount, settings.currencySymbol)}</span></div>
        <div className="flex justify-between text-stone-500"><span>{settings.defaultTaxLabel} ({order.taxPct}%)</span><span className="font-mono">{formatINR(totals.tax, settings.currencySymbol)}</span></div>
        <div className="flex justify-between font-bold text-sm border-t border-ivory-200 dark:border-stone-800 pt-2"><span>Estimated Total (Demo)</span><span className="font-mono">{formatINR(totals.total, settings.currencySymbol)}</span></div>
      </div>
    </div>
  );
}
