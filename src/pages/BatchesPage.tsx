import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, LayoutGrid, Table as TableIcon, Search } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import type { BatchStage } from '../types/domain';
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
import { formatDate, formatNumber, todayIso } from '../utils/format';

const KANBAN_STAGES: BatchStage[] = [
  'planned',
  'material_issued',
  'in_record',
  'awaiting_qa',
  'packaged',
  'completed',
];

export function BatchesPage() {
  const {
    activeRole,
    activeBranchId,
    branches,
    productSpecs,
    batches,
    settings,
    addBatch,
  } = useSpiceMillStore();

  const canCreate = hasPermission(activeRole, 'batches', 'create');
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const approvedSpecs = useMemo(
    () => productSpecs.filter((s) => !s.archived && (s.status === 'approved' || s.approvedReference)),
    [productSpecs]
  );

  const [form, setForm] = useState({
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_erode' : activeBranchId,
    specId: approvedSpecs[0]?.id ?? '',
    operator: 'Ramesh K.',
    shiftLabel: 'Morning (A)',
    scheduledDate: todayIso(),
    expectedOutputKg: 100,
    statusNote: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (b.archived) return false;
      if (activeBranchId !== 'all' && b.branchId !== activeBranchId) return false;
      if (stageFilter !== 'all' && b.stage !== stageFilter) return false;
      if (
        q &&
        !(
          b.refCode.toLowerCase().includes(q) ||
          b.sku.toLowerCase().includes(q) ||
          b.blendLabel.toLowerCase().includes(q) ||
          b.operator.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [batches, search, stageFilter, activeBranchId]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.specId) {
      setFormError('Select an approved product specification.');
      return;
    }
    if (form.expectedOutputKg <= 0) {
      setFormError('Expected output must be greater than 0 kg.');
      return;
    }
    const res = addBatch({
      ...form,
      expectedOutputKg: Number(form.expectedOutputKg),
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not create batch.');
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Batch Production Records"
        subtitle="Track recorded material issue, expected vs actual output, loss reconciliation, and batch stage. No processing settings or temperature guidance."
        actions={
          <>
            <div className="flex rounded-lg border border-ivory-300 dark:border-stone-700 overflow-hidden bg-white dark:bg-[#241b20]">
              <button
                onClick={() => setViewMode('kanban')}
                className={`px-2.5 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${viewMode === 'kanban' ? 'bg-burgundy-800 text-white' : 'text-stone-600 dark:text-stone-300'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Board
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${viewMode === 'table' ? 'bg-burgundy-800 text-white' : 'text-stone-600 dark:text-stone-300'}`}
              >
                <TableIcon className="w-3.5 h-3.5" /> Table
              </button>
            </div>
            {canCreate && (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="w-4 h-4" /> New Batch Record
              </Button>
            )}
          </>
        }
      />

      <div className="spice-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search batch ref, SKU, operator..."
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className={`${inputClass} w-auto py-1.5 text-xs`}>
          <option value="all">All Stages</option>
          {[...KANBAN_STAGES, 'hold', 'cancelled'].map((st) => (
            <option key={st} value={st}>{prettyStatus(st)}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No matching batch records"
          description="Create a new batch linked to an approved product specification."
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {KANBAN_STAGES.map((stage) => {
            const items = filtered.filter((b) => b.stage === stage);
            return (
              <div key={stage} className="bg-ivory-200/60 dark:bg-[#191316] border border-ivory-300 dark:border-stone-800 rounded-xl p-2.5 space-y-2 min-h-[220px]">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-burgundy-900 dark:text-saffron-300">
                    {prettyStatus(stage)}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                    {items.length}
                  </span>
                </div>
                {items.map((b) => (
                  <Link
                    key={b.id}
                    to={`/batches/${b.id}`}
                    className="block spice-card p-2.5 hover:border-saffron-400 transition-colors"
                  >
                    <p className="text-xs font-bold text-burgundy-800 dark:text-saffron-400">{b.refCode}</p>
                    <p className="text-[11px] font-medium mt-0.5 leading-snug">{b.blendLabel}</p>
                    <p className="text-[10px] text-stone-500 mt-1">{b.operator} • {b.inputs.length} lot(s)</p>
                    <div className="mt-1.5 pt-1.5 border-t border-ivory-200 dark:border-stone-800 flex justify-between text-[10px]">
                      <span>Out: {formatNumber(b.actualOutputKg)}/{formatNumber(b.expectedOutputKg)} kg</span>
                      {b.lossKg > 0 && <span className="text-amber-700 font-semibold">-{formatNumber(b.lossKg)}</span>}
                    </div>
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="spice-card overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-ivory-100 dark:bg-[#191316] text-stone-600 dark:text-stone-400 border-b border-ivory-200 dark:border-stone-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Batch Ref</th>
                <th className="px-4 py-3 font-semibold">SKU / Revision</th>
                <th className="px-4 py-3 font-semibold">Input Lots</th>
                <th className="px-4 py-3 font-semibold text-right">Expected / Actual</th>
                <th className="px-4 py-3 font-semibold text-right">Loss</th>
                <th className="px-4 py-3 font-semibold">Operator</th>
                <th className="px-4 py-3 font-semibold">Scheduled</th>
                <th className="px-4 py-3 font-semibold">Stage</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-ivory-50 dark:hover:bg-stone-800/40">
                  <td className="px-4 py-3 font-semibold text-burgundy-800 dark:text-saffron-400">
                    <Link to={`/batches/${b.id}`} className="hover:underline">{b.refCode}</Link>
                  </td>
                  <td className="px-4 py-3">{b.sku} <span className="text-stone-400">({b.revisionId})</span></td>
                  <td className="px-4 py-3">{b.inputs.length} lot(s)</td>
                  <td className="px-4 py-3 text-right font-mono">{formatNumber(b.expectedOutputKg)} / {formatNumber(b.actualOutputKg)} kg</td>
                  <td className="px-4 py-3 text-right font-mono text-amber-700 dark:text-amber-400">{formatNumber(b.lossKg)} kg</td>
                  <td className="px-4 py-3">{b.operator}</td>
                  <td className="px-4 py-3 text-stone-500">{formatDate(b.scheduledDate, settings.dateFormat)}</td>
                  <td className="px-4 py-3"><Badge tone={statusTone(b.stage)}>{prettyStatus(b.stage)}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    <Link to={`/batches/${b.id}`} className="text-burgundy-700 dark:text-saffron-400 font-semibold hover:underline">Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Batch Production Record"
        subtitle="Select an approved specification reference to initialize linked batch & cost ledger."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Create Batch</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-3">
          {formError && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
          <Field label="Branch" required>
            <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className={inputClass}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Approved Product Specification" required>
            <select
              value={form.specId}
              onChange={(e) => {
                const sp = approvedSpecs.find((s) => s.id === e.target.value);
                setForm({ ...form, specId: e.target.value, expectedOutputKg: sp?.baseBatchOutputKg ?? 100 });
              }}
              className={inputClass}
            >
              {approvedSpecs.map((s) => (
                <option key={s.id} value={s.id}>{s.refCode} — {s.blendLabel} ({s.sku} • {s.revisionId})</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Operator" required>
              <input value={form.operator} onChange={(e) => setForm({ ...form, operator: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Shift Label" required>
              <input value={form.shiftLabel} onChange={(e) => setForm({ ...form, shiftLabel: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Scheduled Date" required>
              <input type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Expected Output (kg)" required>
            <input type="number" value={form.expectedOutputKg} onChange={(e) => setForm({ ...form, expectedOutputKg: Number(e.target.value) })} className={inputClass} />
          </Field>
          <Field label="Notes">
            <textarea rows={2} value={form.statusNote} onChange={(e) => setForm({ ...form, statusNote: e.target.value })} className={inputClass} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
