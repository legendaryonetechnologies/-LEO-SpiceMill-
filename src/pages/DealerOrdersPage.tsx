import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, AlertTriangle } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  inputClass,
  prettyStatus,
  statusTone,
} from '../components/ui/Primitives';
import { calcAvailablePacks, calcOrderTotals, isOrderOverdue } from '../utils/calculations';
import { formatDate, formatINR, todayIso } from '../utils/format';

export function DealerOrdersPage() {
  const {
    activeRole,
    activeBranchId,
    branches,
    dealers,
    productSpecs,
    qualityRecords,
    dealerOrders,
    settings,
    addDealerOrder,
  } = useSpiceMillStore();

  const canCreate = hasPermission(activeRole, 'orders', 'create');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const acceptedPacks = useMemo(
    () =>
      qualityRecords.filter(
        (q) => !q.archived && ['accepted', 'partial_accept'].includes(q.reviewStatus) && calcAvailablePacks(q) > 0
      ),
    [qualityRecords]
  );

  const uniqueSpecs = useMemo(() => {
    const map = new Map<string, { sku: string; blendLabel: string; rate: number }>();
    for (const s of productSpecs) {
      if (!s.archived && !map.has(s.sku)) {
        map.set(s.sku, { sku: s.sku, blendLabel: s.blendLabel, rate: s.suggestedRetailRateInr });
      }
    }
    return Array.from(map.values());
  }, [productSpecs]);

  const [form, setForm] = useState({
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_erode' : activeBranchId,
    dealerId: dealers[0]?.id ?? 'dlr_1',
    sku: uniqueSpecs[0]?.sku ?? '',
    packagingId: '',
    orderQtyPacks: 100,
    ratePerPackInr: uniqueSpecs[0]?.rate ?? 55,
    discountPct: 0,
    taxPct: settings.defaultTaxPct,
    orderDate: todayIso(),
    dueDate: todayIso(),
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dealerOrders.filter((o) => {
      if (o.archived) return false;
      if (activeBranchId !== 'all' && o.branchId !== activeBranchId) return false;
      if (statusFilter === 'overdue') {
        if (!isOrderOverdue(o)) return false;
      } else if (statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        !(
          o.refCode.toLowerCase().includes(q) ||
          o.dealerName.toLowerCase().includes(q) ||
          o.sku.toLowerCase().includes(q) ||
          (o.batchRef ?? '').toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [dealerOrders, search, statusFilter, activeBranchId]);

  const previewTotals = calcOrderTotals({
    orderQtyPacks: Number(form.orderQtyPacks) || 0,
    ratePerPackInr: Number(form.ratePerPackInr) || 0,
    discountPct: Number(form.discountPct) || 0,
    taxPct: Number(form.taxPct) || 0,
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (form.dueDate < form.orderDate) {
      setFormError('Due date cannot precede order date.');
      return;
    }
    const specInfo = uniqueSpecs.find((s) => s.sku === form.sku);
    const res = addDealerOrder({
      branchId: form.branchId,
      dealerId: form.dealerId,
      sku: form.sku,
      blendLabel: specInfo?.blendLabel ?? form.sku,
      packagingId: form.packagingId || undefined,
      orderQtyPacks: Number(form.orderQtyPacks),
      ratePerPackInr: Number(form.ratePerPackInr),
      discountPct: Number(form.discountPct),
      taxPct: Number(form.taxPct),
      orderDate: form.orderDate,
      dueDate: form.dueDate,
      notes: form.notes,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not create order.');
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Dealer Orders & Stock"
        subtitle="Allocate accepted packaged lots, dispatch to dealers, and manage credit returns."
        actions={
          canCreate && (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> New Dealer Order
            </Button>
          )
        }
      />

      <div className="spice-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ref, dealer, SKU, batch..."
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputClass} w-auto py-1.5 text-xs`}>
          <option value="all">All Statuses</option>
          <option value="overdue">Overdue Only</option>
          <option value="draft">Draft</option>
          <option value="confirmed">Confirmed</option>
          <option value="allocated">Allocated</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
          <option value="returned">Returned</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No matching dealer orders"
          description="Try clearing filters or create a new dealer order."
        />
      ) : (
        <div className="spice-card overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-ivory-100 dark:bg-[#191316] text-stone-600 dark:text-stone-400 border-b border-ivory-200 dark:border-stone-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Order Ref</th>
                <th className="px-4 py-3 font-semibold">Dealer</th>
                <th className="px-4 py-3 font-semibold">SKU / Lot</th>
                <th className="px-4 py-3 font-semibold text-right">Order / Res / Del</th>
                <th className="px-4 py-3 font-semibold text-right">Rate</th>
                <th className="px-4 py-3 font-semibold text-right">Est. Total</th>
                <th className="px-4 py-3 font-semibold">Due Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
              {filtered.map((o) => {
                const overdue = isOrderOverdue(o);
                const totals = calcOrderTotals(o);
                return (
                  <tr key={o.id} className="hover:bg-ivory-50 dark:hover:bg-stone-800/40">
                    <td className="px-4 py-3 font-semibold text-burgundy-800 dark:text-saffron-400">
                      <Link to={`/orders/${o.id}`} className="hover:underline">{o.refCode}</Link>
                    </td>
                    <td className="px-4 py-3 font-medium max-w-[180px] truncate">{o.dealerName}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono">{o.sku}</span>
                      {o.batchRef && <p className="text-[11px] text-stone-500">{o.batchRef} ({o.packagingRef})</p>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{o.orderQtyPacks} / {o.reservedQtyPacks} / {o.deliveredQtyPacks}</td>
                    <td className="px-4 py-3 text-right">{formatINR(o.ratePerPackInr, settings.currencySymbol)}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(totals.total, settings.currencySymbol)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 ${overdue ? 'text-red-600 font-semibold' : ''}`}>
                        {overdue && <AlertTriangle className="w-3 h-3" />}
                        {formatDate(o.dueDate, settings.dateFormat)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={overdue ? 'red' : statusTone(o.status)}>
                        {overdue ? 'Overdue' : prettyStatus(o.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/orders/${o.id}`} className="text-burgundy-700 dark:text-saffron-400 font-semibold hover:underline">
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Dealer Order"
        subtitle="Optionally allocate an accepted QA packaging lot immediately."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create Order</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          {formError && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Branch" required>
              <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className={inputClass}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="Dealer" required>
              <select value={form.dealerId} onChange={(e) => setForm({ ...form, dealerId: e.target.value })} className={inputClass}>
                {dealers.map((dl) => <option key={dl.id} value={dl.id}>{dl.name} ({dl.city})</option>)}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Product SKU" required>
              <select
                value={form.sku}
                onChange={(e) => {
                  const info = uniqueSpecs.find((s) => s.sku === e.target.value);
                  setForm({ ...form, sku: e.target.value, ratePerPackInr: info?.rate ?? 55 });
                }}
                className={inputClass}
              >
                {uniqueSpecs.map((s) => <option key={s.sku} value={s.sku}>{s.sku} — {s.blendLabel}</option>)}
              </select>
            </Field>
            <Field label="Allocate Accepted Pack Lot (optional)">
              <select value={form.packagingId} onChange={(e) => setForm({ ...form, packagingId: e.target.value })} className={inputClass}>
                <option value="">Allocate later</option>
                {acceptedPacks.map((q) => (
                  <option key={q.id} value={q.id}>{q.refCode} ({q.sku}) — {calcAvailablePacks(q)} avail</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Qty (packs)" required>
              <input type="number" value={form.orderQtyPacks} onChange={(e) => setForm({ ...form, orderQtyPacks: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Rate / pack (₹)" required>
              <input type="number" value={form.ratePerPackInr} onChange={(e) => setForm({ ...form, ratePerPackInr: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Discount %">
              <input type="number" value={form.discountPct} onChange={(e) => setForm({ ...form, discountPct: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Tax % (Demo)">
              <input type="number" value={form.taxPct} onChange={(e) => setForm({ ...form, taxPct: Number(e.target.value) })} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Order Date" required>
              <input type="date" value={form.orderDate} onChange={(e) => setForm({ ...form, orderDate: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Due Date" required>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="p-3 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 text-xs flex justify-between">
            <span>Subtotal: {formatINR(previewTotals.subtotal, settings.currencySymbol)} • Tax: {formatINR(previewTotals.tax, settings.currencySymbol)}</span>
            <span className="font-bold text-burgundy-900 dark:text-saffron-300">Total: {formatINR(previewTotals.total, settings.currencySymbol)}</span>
          </div>
        </form>
      </Modal>
    </div>
  );
}
