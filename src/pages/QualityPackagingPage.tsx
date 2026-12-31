import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, CheckCircle2, Barcode } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import type { QAReviewStatus, QualityPackagingRecord } from '../types/domain';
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
import { calcAvailablePacks, calcMaxPacksFromWeight } from '../utils/calculations';
import { formatDate, formatNumber, todayIso } from '../utils/format';

export function QualityPackagingPage() {
  const {
    activeRole,
    activeBranchId,
    batches,
    qualityRecords,
    settings,
    addQualityRecord,
    reviewQualityRecord,
    pushToast,
  } = useSpiceMillStore();

  const canCreate = hasPermission(activeRole, 'quality', 'create');
  const canReview = hasPermission(activeRole, 'quality', 'review');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<QualityPackagingRecord | null>(null);
  const [formError, setFormError] = useState('');

  const eligibleBatches = useMemo(
    () =>
      batches.filter(
        (b) =>
          !b.archived &&
          b.stage !== 'cancelled' &&
          !qualityRecords.some((q) => q.batchId === b.id && !q.archived)
      ),
    [batches, qualityRecords]
  );

  const [form, setForm] = useState({
    batchId: eligibleBatches[0]?.id ?? '',
    observation: '',
    reviewStatus: 'pending' as QAReviewStatus,
    acceptedQtyKg: 0,
    rejectedQtyKg: 0,
    packSizeValue: 100,
    packSizeUnit: 'g' as 'g' | 'kg',
    packCount: 0,
    expiryAsEntered: todayIso(),
    barcode: '8901640090010',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return qualityRecords.filter((r) => {
      if (r.archived) return false;
      if (activeBranchId !== 'all' && r.branchId !== activeBranchId) return false;
      if (statusFilter !== 'all' && r.reviewStatus !== statusFilter) return false;
      if (
        q &&
        !(
          r.refCode.toLowerCase().includes(q) ||
          r.batchRefCode.toLowerCase().includes(q) ||
          r.blendLabel.toLowerCase().includes(q) ||
          r.barcode.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [qualityRecords, search, statusFilter, activeBranchId]);

  const openReviewModal = (rec: QualityPackagingRecord) => {
    setEditing(rec);
    setFormError('');
    setForm({
      batchId: rec.batchId,
      observation: rec.observation,
      reviewStatus: rec.reviewStatus === 'pending' ? 'accepted' : rec.reviewStatus,
      acceptedQtyKg: rec.acceptedQtyKg,
      rejectedQtyKg: rec.rejectedQtyKg,
      packSizeValue: rec.packSizeValue,
      packSizeUnit: rec.packSizeUnit,
      packCount: rec.packCount,
      expiryAsEntered: rec.expiryAsEntered,
      barcode: rec.barcode,
      notes: rec.notes ?? '',
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const maxPacks = calcMaxPacksFromWeight(
      Number(form.acceptedQtyKg),
      Number(form.packSizeValue),
      form.packSizeUnit
    );
    if (Number(form.packCount) > maxPacks && Number(form.acceptedQtyKg) > 0) {
      setFormError(`Pack count (${form.packCount}) exceeds theoretical max (${maxPacks}) for ${form.acceptedQtyKg} kg.`);
      return;
    }
    if (editing) {
      const res = reviewQualityRecord(editing.id, {
        reviewStatus: form.reviewStatus,
        observation: form.observation,
        acceptedQtyKg: Number(form.acceptedQtyKg),
        rejectedQtyKg: Number(form.rejectedQtyKg),
        packCount: Number(form.packCount),
        expiryAsEntered: form.expiryAsEntered,
        barcode: form.barcode,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to update review.');
        return;
      }
      setEditing(null);
      return;
    }

    const batch = batches.find((b) => b.id === (form.batchId || eligibleBatches[0]?.id));
    if (!batch) {
      setFormError('Select a valid batch.');
      return;
    }
    const res = addQualityRecord({
      branchId: batch.branchId,
      batchId: batch.id,
      observation: form.observation || 'Manual observation entered.',
      reviewStatus: form.reviewStatus,
      acceptedQtyKg: Number(form.acceptedQtyKg),
      rejectedQtyKg: Number(form.rejectedQtyKg),
      packSizeValue: Number(form.packSizeValue),
      packSizeUnit: form.packSizeUnit,
      packCount: Number(form.packCount),
      expiryAsEntered: form.expiryAsEntered,
      barcode: form.barcode,
      notes: form.notes,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save record.');
      return;
    }
    setCreateOpen(false);
    pushToast({ type: 'success', title: 'Packaging & QA record saved' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Quality & Packaging"
        subtitle="Reconcile accepted/rejected quantities, pack counts, barcodes, and entered expiry dates. Not a food safety certification."
        actions={
          canCreate && eligibleBatches.length > 0 && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormError('');
                setForm((f) => ({
                  ...f,
                  batchId: eligibleBatches[0]?.id ?? '',
                  observation: '',
                  acceptedQtyKg: eligibleBatches[0]?.actualOutputKg ?? 0,
                  packCount: calcMaxPacksFromWeight(eligibleBatches[0]?.actualOutputKg ?? 0, f.packSizeValue, f.packSizeUnit),
                }));
                setCreateOpen(true);
              }}
            >
              <Plus className="w-4 h-4" /> Log QA & Packs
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
            placeholder="Search QPK ref, batch, barcode..."
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputClass} w-auto py-1.5 text-xs`}>
          <option value="all">All Review Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="partial_accept">Partial Accept</option>
          <option value="hold">Hold</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-5 h-5" />}
          title="No QA & packaging records match"
          description="Try clearing filters or log a QA record for a batch awaiting review."
        />
      ) : (
        <div className="spice-card overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-ivory-100 dark:bg-[#191316] text-stone-600 dark:text-stone-400 border-b border-ivory-200 dark:border-stone-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Ref</th>
                <th className="px-4 py-3 font-semibold">Batch / Blend</th>
                <th className="px-4 py-3 font-semibold">Observation</th>
                <th className="px-4 py-3 font-semibold text-right">Accepted / Rej (kg)</th>
                <th className="px-4 py-3 font-semibold text-right">Total / Avail Packs</th>
                <th className="px-4 py-3 font-semibold">Barcode</th>
                <th className="px-4 py-3 font-semibold">Expiry</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
              {filtered.map((q) => (
                <tr key={q.id} className="hover:bg-ivory-50 dark:hover:bg-stone-800/40">
                  <td className="px-4 py-3 font-semibold text-burgundy-800 dark:text-saffron-400">{q.refCode}</td>
                  <td className="px-4 py-3">
                    <Link to={`/batches/${q.batchId}`} className="font-semibold hover:underline">{q.batchRefCode}</Link>
                    <p className="text-[11px] text-stone-500">{q.blendLabel} ({q.packSizeValue}{q.packSizeUnit})</p>
                  </td>
                  <td className="px-4 py-3 max-w-[220px] truncate text-stone-600 dark:text-stone-300">{q.observation}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatNumber(q.acceptedQtyKg)} / <span className="text-red-600">{formatNumber(q.rejectedQtyKg)}</span></td>
                  <td className="px-4 py-3 text-right font-semibold">{q.packCount} / <span className="text-emerald-700 dark:text-emerald-400">{calcAvailablePacks(q)}</span></td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1"><Barcode className="w-3.5 h-3.5 text-stone-400" /> {q.barcode}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(q.expiryAsEntered, settings.dateFormat)}</td>
                  <td className="px-4 py-3"><Badge tone={statusTone(q.reviewStatus)}>{prettyStatus(q.reviewStatus)}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    {canReview && (
                      <Button size="sm" variant="outline" onClick={() => openReviewModal(q)}>
                        Review
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={createOpen || !!editing}
        onClose={() => { setCreateOpen(false); setEditing(null); }}
        title={editing ? `Manual Review — ${editing.refCode}` : 'Log Quality & Packaging Record'}
        subtitle="Record manual observation and reconcile pack counts."
        footer={
          <>
            <Button variant="outline" onClick={() => { setCreateOpen(false); setEditing(null); }}>Cancel</Button>
            <Button onClick={handleSave}>Save Disposition</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-3">
          {formError && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
          {!editing && (
            <Field label="Batch Record" required>
              <select value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })} className={inputClass}>
                {eligibleBatches.map((b) => (
                  <option key={b.id} value={b.id}>{b.refCode} — {b.blendLabel} ({b.actualOutputKg} kg)</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Manual Observation / Documented Log" required>
            <textarea rows={2} value={form.observation} onChange={(e) => setForm({ ...form, observation: e.target.value })} className={inputClass} placeholder="Recorded seal check and weight tally..." />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Review Status" required>
              <select value={form.reviewStatus} onChange={(e) => setForm({ ...form, reviewStatus: e.target.value as QAReviewStatus })} className={inputClass}>
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="partial_accept">Partial Accept</option>
                <option value="hold">Hold</option>
                <option value="rejected">Rejected</option>
              </select>
            </Field>
            <Field label="Accepted Qty (kg)">
              <input
                type="number"
                value={form.acceptedQtyKg}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setForm((f) => ({ ...f, acceptedQtyKg: val, packCount: calcMaxPacksFromWeight(val, f.packSizeValue, f.packSizeUnit) }));
                }}
                className={inputClass}
              />
            </Field>
            <Field label="Rejected Qty (kg)">
              <input type="number" value={form.rejectedQtyKg} onChange={(e) => setForm({ ...form, rejectedQtyKg: Number(e.target.value) })} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Pack Size">
              <div className="flex gap-1">
                <input type="number" value={form.packSizeValue} onChange={(e) => setForm({ ...form, packSizeValue: Number(e.target.value) })} className={inputClass} />
                <select value={form.packSizeUnit} onChange={(e) => setForm({ ...form, packSizeUnit: e.target.value as 'g' | 'kg' })} className={`${inputClass} w-14 px-1`}>
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </Field>
            <Field label="Pack Count" hint={`Max: ${calcMaxPacksFromWeight(form.acceptedQtyKg, form.packSizeValue, form.packSizeUnit)}`}>
              <input type="number" value={form.packCount} onChange={(e) => setForm({ ...form, packCount: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Expiry as Entered" required>
              <input type="date" value={form.expiryAsEntered} onChange={(e) => setForm({ ...form, expiryAsEntered: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Barcode" required>
              <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className={inputClass} />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
