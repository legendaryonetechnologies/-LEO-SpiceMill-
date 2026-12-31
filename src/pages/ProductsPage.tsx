import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  LayoutGrid,
  Table as TableIcon,
  Search,
  CheckCircle2,
  Copy,
  Archive,
  Trash2,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import type { ProductSpecVersion, SpecIngredientLine, SpecStatus } from '../types/domain';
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
import { formatDate, formatINR, generateId } from '../utils/format';
import { productSpecSchema } from '../validation/schemas';

export function ProductsPage() {
  const {
    activeRole,
    activeBranchId,
    branches,
    productSpecs,
    settings,
    addSpec,
    approveSpec,
    duplicateSpec,
    archiveSpec,
  } = useSpiceMillStore();

  const canCreate = hasPermission(activeRole, 'products', 'create');
  const canApprove = hasPermission(activeRole, 'products', 'approve');
  const canArchive = hasPermission(activeRole, 'products', 'archive');

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_erode' : activeBranchId,
    sku: '',
    blendLabel: '',
    category: 'Curry Blends',
    packSizeValue: 100,
    packSizeUnit: 'g' as 'g' | 'kg',
    revisionId: 'Rev 1.0',
    baseBatchOutputKg: 100,
    suggestedRetailRateInr: 60,
    targetMarginPct: 28,
    shelfLifeMonths: 12,
    approvedReference: false,
    approvedRefNote: '',
    status: 'pending_review' as SpecStatus,
    notes: '',
  });
  const [ingredients, setIngredients] = useState<SpecIngredientLine[]>([
    { id: generateId('si'), ingredientLabel: 'Coriander Seeds', qtyPerUnit: 40, unit: 'kg' },
    { id: generateId('si'), ingredientLabel: 'Guntur Red Chilli', qtyPerUnit: 30, unit: 'kg' },
  ]);

  const categories = useMemo(
    () => Array.from(new Set(productSpecs.map((p) => p.category))),
    [productSpecs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return productSpecs.filter((p) => {
      if (!showArchived && p.archived) return false;
      if (activeBranchId !== 'all' && p.branchId !== activeBranchId) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (
        q &&
        !(
          p.refCode.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.blendLabel.toLowerCase().includes(q) ||
          p.revisionId.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [productSpecs, search, statusFilter, categoryFilter, showArchived, activeBranchId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsed = productSpecSchema.safeParse({
      ...form,
      packSizeValue: Number(form.packSizeValue),
      baseBatchOutputKg: Number(form.baseBatchOutputKg),
      suggestedRetailRateInr: Number(form.suggestedRetailRateInr),
      targetMarginPct: Number(form.targetMarginPct),
      shelfLifeMonths: Number(form.shelfLifeMonths),
      ingredients: ingredients.map((i) => ({ ...i, qtyPerUnit: Number(i.qtyPerUnit) })),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check required fields.');
      return;
    }
    const res = addSpec(parsed.data);
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save specification.');
      return;
    }
    setModalOpen(false);
    setForm((f) => ({ ...f, sku: '', blendLabel: '', revisionId: 'Rev 1.0', approvedRefNote: '', notes: '' }));
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Products & Specification Versions"
        subtitle="Record-only formulation version metadata. Does not generate recipes, processing instructions, or health claims."
        actions={
          <>
            <div className="flex rounded-lg border border-ivory-300 dark:border-stone-700 overflow-hidden bg-white dark:bg-[#241b20]">
              <button
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
                  viewMode === 'cards' ? 'bg-burgundy-800 text-white' : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Cards
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
                  viewMode === 'table' ? 'bg-burgundy-800 text-white' : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" /> Table
              </button>
            </div>
            {canCreate && (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="w-4 h-4" /> New Spec Record
              </Button>
            )}
          </>
        }
      />

      {/* Filters */}
      <div className="spice-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, blend label, revision..."
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto py-1.5 text-xs`}
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="approved">Approved</option>
          <option value="pending_review">Pending Review</option>
          <option value="draft">Draft</option>
          <option value="superseded">Superseded</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={`${inputClass} w-auto py-1.5 text-xs`}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400 cursor-pointer">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No matching specification records"
          description="Try clearing your filters or create a new product specification record."
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((spec: ProductSpecVersion) => (
            <div key={spec.id} className="spice-card p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-saffron-700 dark:text-saffron-400">
                      {spec.refCode} • {spec.revisionId}
                    </span>
                    <h3 className="text-base font-bold text-burgundy-900 dark:text-ivory-50 leading-snug mt-0.5">
                      {spec.blendLabel}
                    </h3>
                    <p className="text-xs text-stone-500 font-mono">{spec.sku}</p>
                  </div>
                  <Badge tone={statusTone(spec.status)}>{prettyStatus(spec.status)}</Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3 p-2.5 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 text-xs">
                  <div>
                    <p className="text-[10px] text-stone-500">Pack Size</p>
                    <p className="font-semibold">{spec.packSizeValue}{spec.packSizeUnit}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-stone-500">Base Output</p>
                    <p className="font-semibold">{spec.baseBatchOutputKg} kg</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-stone-500">Ref. Rate</p>
                    <p className="font-semibold">{formatINR(spec.suggestedRetailRateInr, settings.currencySymbol)}</p>
                  </div>
                </div>

                <p className="text-[11px] text-stone-600 dark:text-stone-400 mt-2.5">
                  <strong>{spec.ingredients.length}</strong> staff-entered ingredient record(s) •{' '}
                  {spec.approvedReference ? 'Approved ref on file' : 'Pending approval ref'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-ivory-200 dark:border-stone-800">
                <Link
                  to={`/products/${spec.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-800 dark:text-saffron-400 hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" /> Details & History
                </Link>
                <div className="flex items-center gap-1">
                  {canApprove && spec.status !== 'approved' && !spec.archived && (
                    <Button size="sm" variant="secondary" onClick={() => approveSpec(spec.id)}>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </Button>
                  )}
                  {canCreate && (
                    <button
                      onClick={() => duplicateSpec(spec.id)}
                      title="Duplicate spec"
                      className="p-1.5 rounded-lg hover:bg-ivory-200 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {canArchive && (
                    <button
                      onClick={() => archiveSpec(spec.id, !spec.archived)}
                      title={spec.archived ? 'Restore' : 'Archive'}
                      className="p-1.5 rounded-lg hover:bg-ivory-200 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 cursor-pointer"
                    >
                      {spec.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="spice-card overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-ivory-100 dark:bg-[#191316] text-stone-600 dark:text-stone-400 border-b border-ivory-200 dark:border-stone-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">SKU</th>
                <th className="px-4 py-3 font-semibold">Blend Label</th>
                <th className="px-4 py-3 font-semibold">Pack Size</th>
                <th className="px-4 py-3 font-semibold">Revision</th>
                <th className="px-4 py-3 font-semibold">Ingredients</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-ivory-50 dark:hover:bg-stone-800/40">
                  <td className="px-4 py-3 font-semibold text-burgundy-800 dark:text-saffron-400">{s.refCode}</td>
                  <td className="px-4 py-3 font-mono">{s.sku}</td>
                  <td className="px-4 py-3 font-medium">{s.blendLabel}</td>
                  <td className="px-4 py-3">{s.packSizeValue}{s.packSizeUnit}</td>
                  <td className="px-4 py-3">{s.revisionId}</td>
                  <td className="px-4 py-3">{s.ingredients.length} line(s)</td>
                  <td className="px-4 py-3"><Badge tone={statusTone(s.status)}>{prettyStatus(s.status)}</Badge></td>
                  <td className="px-4 py-3 text-stone-500">{formatDate(s.updatedAt, settings.dateFormat)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Link to={`/products/${s.id}`} className="text-burgundy-700 dark:text-saffron-400 font-semibold hover:underline mr-2">
                      View
                    </Link>
                    {canApprove && s.status !== 'approved' && !s.archived && (
                      <button onClick={() => approveSpec(s.id)} className="text-emerald-700 font-semibold hover:underline cursor-pointer">
                        Approve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Spec Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Product Specification Record"
        subtitle="Administrative metadata only — entered by staff."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit}>Save Spec Record</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Branch" required>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                className={inputClass}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </Field>
            <Field label="SKU" required>
              <input
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="LS-KARA-100G"
                className={inputClass}
              />
            </Field>
            <Field label="Revision ID" required>
              <input
                value={form.revisionId}
                onChange={(e) => setForm({ ...form, revisionId: e.target.value })}
                placeholder="Rev 1.0"
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Spice Blend Label" required>
              <input
                value={form.blendLabel}
                onChange={(e) => setForm({ ...form, blendLabel: e.target.value })}
                placeholder="Madurai Kara Masala"
                className={inputClass}
              />
            </Field>
            <Field label="Category" required>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Curry Blends"
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Pack Size" required>
              <div className="flex gap-1">
                <input
                  type="number"
                  value={form.packSizeValue}
                  onChange={(e) => setForm({ ...form, packSizeValue: Number(e.target.value) })}
                  className={inputClass}
                />
                <select
                  value={form.packSizeUnit}
                  onChange={(e) => setForm({ ...form, packSizeUnit: e.target.value as 'g' | 'kg' })}
                  className={`${inputClass} w-16 px-1.5`}
                >
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </Field>
            <Field label="Base Output (kg)" required>
              <input
                type="number"
                value={form.baseBatchOutputKg}
                onChange={(e) => setForm({ ...form, baseBatchOutputKg: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
            <Field label="Ref. Rate (₹)">
              <input
                type="number"
                value={form.suggestedRetailRateInr}
                onChange={(e) => setForm({ ...form, suggestedRetailRateInr: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as SpecStatus })}
                className={inputClass}
              >
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
              </select>
            </Field>
          </div>

          {/* Staff-entered ingredient lines */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                Staff-Entered Ingredient List / Quantity Records
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setIngredients((prev) => [
                    ...prev,
                    { id: generateId('si'), ingredientLabel: '', qtyPerUnit: 10, unit: 'kg' },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" /> Add Line
              </Button>
            </div>
            <div className="space-y-2">
              {ingredients.map((line, idx) => (
                <div key={line.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    className={`${inputClass} col-span-6 py-1.5 text-xs`}
                    placeholder="Ingredient label"
                    value={line.ingredientLabel}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, ingredientLabel: e.target.value } : l))
                      )
                    }
                  />
                  <input
                    type="number"
                    className={`${inputClass} col-span-3 py-1.5 text-xs`}
                    value={line.qtyPerUnit}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, qtyPerUnit: Number(e.target.value) } : l))
                      )
                    }
                  />
                  <select
                    className={`${inputClass} col-span-2 py-1.5 text-xs`}
                    value={line.unit}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((l, i) =>
                          i === idx ? { ...l, unit: e.target.value as SpecIngredientLine['unit'] } : l
                        )
                      )
                    }
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="packs">packs</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setIngredients((prev) => prev.filter((_, i) => i !== idx))}
                    disabled={ingredients.length <= 1}
                    className="col-span-1 flex justify-center text-stone-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="approvedRefChk"
              type="checkbox"
              checked={form.approvedReference}
              onChange={(e) => setForm({ ...form, approvedReference: e.target.checked })}
            />
            <label htmlFor="approvedRefChk" className="text-xs text-stone-700 dark:text-stone-300">
              Manually approved reference on file
            </label>
          </div>
          <Field label="Notes">
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputClass}
              placeholder="Administrative reference note..."
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
