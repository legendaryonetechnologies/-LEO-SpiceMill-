import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Upload, Download, AlertTriangle, PauseCircle, PlayCircle } from 'lucide-react';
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
import { formatDate, formatINR, formatNumber, todayIso } from '../utils/format';
import { getExpiryBucket } from '../utils/calculations';
import { ingredientLotSchema } from '../validation/schemas';
import { exportRowsToCsv, parseSpreadsheetFile } from '../utils/exporters';

export function IngredientLotsPage() {
  const {
    activeRole,
    activeBranchId,
    branches,
    suppliers,
    ingredientLots,
    settings,
    addLot,
    setLotHold,
    importLotsBulk,
    pushToast,
  } = useSpiceMillStore();

  const canCreate = hasPermission(activeRole, 'lots', 'create');
  const canEdit = hasPermission(activeRole, 'lots', 'edit');
  const canExport = hasPermission(activeRole, 'lots', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState<'all' | 'expired' | 'expiring_soon' | 'ok'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<Array<{ row: number; data: Record<string, string>; error?: string }>>([]);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_erode' : activeBranchId,
    ingredientLabel: '',
    supplierId: suppliers[0]?.id ?? 'sup_1',
    lotNumber: '',
    receivedDate: todayIso(),
    expiryDate: '',
    receivedQty: 50,
    unit: 'kg' as 'kg' | 'g',
    unitCostInr: 180,
    status: 'available' as const,
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredientLots.filter((l) => {
      if (l.archived) return false;
      if (activeBranchId !== 'all' && l.branchId !== activeBranchId) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (expiryFilter !== 'all') {
        const b = getExpiryBucket(l.expiryDate, settings.expiryWarningDays);
        if (b !== expiryFilter) return false;
      }
      if (
        q &&
        !(
          l.refCode.toLowerCase().includes(q) ||
          l.ingredientLabel.toLowerCase().includes(q) ||
          l.supplierName.toLowerCase().includes(q) ||
          l.lotNumber.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [ingredientLots, search, statusFilter, expiryFilter, activeBranchId, settings.expiryWarningDays]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsed = ingredientLotSchema.safeParse({
      ...form,
      receivedQty: Number(form.receivedQty),
      unitCostInr: Number(form.unitCostInr),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid lot fields.');
      return;
    }
    const res = addLot(parsed.data);
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to add lot.');
      return;
    }
    setModalOpen(false);
    setForm((f) => ({ ...f, ingredientLabel: '', lotNumber: '', expiryDate: '', notes: '' }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { rows } = await parseSpreadsheetFile(file);
    const preview = rows.map((r, idx) => {
      const label = r.ingredientLabel || r.ingredient || '';
      const lotNo = r.lotNumber || r.lot || '';
      const qty = Number(r.receivedQty || r.qty || 0);
      const cost = Number(r.unitCostInr || r.cost || 0);
      const rec = r.receivedDate || todayIso();
      const exp = r.expiryDate || '';
      let error: string | undefined;
      if (!label) error = 'Missing ingredientLabel';
      else if (!lotNo) error = 'Missing lotNumber';
      else if (!(qty > 0)) error = 'Invalid receivedQty';
      else if (!(cost > 0)) error = 'Invalid unitCostInr';
      else if (!exp) error = 'Missing expiryDate';
      else if (exp < rec) error = 'expiryDate < receivedDate';
      return { row: idx + 2, data: { ingredientLabel: label, lotNumber: lotNo, receivedQty: String(qty), unit: r.unit === 'g' ? 'g' : 'kg', unitCostInr: String(cost), receivedDate: rec, expiryDate: exp }, error };
    });
    setImportRows(preview);
  };

  const confirmImport = () => {
    const valid = importRows.filter((r) => !r.error);
    if (valid.length === 0) return;
    const branchId = activeBranchId === 'all' ? branches[0]?.id ?? 'br_erode' : activeBranchId;
    const res = importLotsBulk(
      valid.map((v) => ({
        branchId,
        ingredientLabel: v.data.ingredientLabel,
        supplierId: suppliers[0]?.id ?? 'sup_1',
        lotNumber: v.data.lotNumber,
        receivedDate: v.data.receivedDate,
        expiryDate: v.data.expiryDate,
        receivedQty: Number(v.data.receivedQty),
        unit: v.data.unit as 'kg' | 'g',
        unitCostInr: Number(v.data.unitCostInr),
      }))
    );
    pushToast({
      type: 'success',
      title: `Imported ${res.data?.added ?? 0} ingredient lot(s)`,
      description: `${importRows.length - valid.length} row(s) skipped due to validation errors.`,
    });
    setImportRows([]);
    setImportOpen(false);
  };

  const handleExport = () => {
    exportRowsToCsv(
      'leo-spicemill-ingredient-lots.csv',
      filtered.map((l) => ({
        Reference: l.refCode,
        Ingredient: l.ingredientLabel,
        Supplier: l.supplierName,
        LotNumber: l.lotNumber,
        ReceivedDate: l.receivedDate,
        ExpiryDate: l.expiryDate,
        AvailableQty: l.availableQty,
        Unit: l.unit,
        UnitCostINR: l.unitCostInr,
        Status: l.status,
      }))
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Ingredient Lots"
        subtitle="Trace incoming raw spice stock by lot, entry date, entered expiry, hold status, and unit cost."
        actions={
          <>
            {canExport && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            )}
            {canCreate && (
              <>
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                  <Upload className="w-3.5 h-3.5" /> Import CSV/Excel
                </Button>
                <Button onClick={() => setModalOpen(true)}>
                  <Plus className="w-4 h-4" /> Receive Lot
                </Button>
              </>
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
            placeholder="Search ingredient, supplier, lot number..."
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto py-1.5 text-xs`}
        >
          <option value="all">All Statuses</option>
          <option value="available">Available</option>
          <option value="hold">Hold</option>
          <option value="expired">Expired</option>
          <option value="depleted">Depleted</option>
        </select>
        <select
          value={expiryFilter}
          onChange={(e) => setExpiryFilter(e.target.value as typeof expiryFilter)}
          className={`${inputClass} w-auto py-1.5 text-xs`}
        >
          <option value="all">All Expiry Windows</option>
          <option value="expired">Expired</option>
          <option value="expiring_soon">Expiring ≤ {settings.expiryWarningDays}d</option>
          <option value="ok">Within Shelf Life</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No matching ingredient lots"
          description="Adjust your filters or receive a new ingredient lot."
        />
      ) : (
        <div className="spice-card overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-ivory-100 dark:bg-[#191316] text-stone-600 dark:text-stone-400 border-b border-ivory-200 dark:border-stone-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Ref</th>
                <th className="px-4 py-3 font-semibold">Ingredient</th>
                <th className="px-4 py-3 font-semibold">Supplier</th>
                <th className="px-4 py-3 font-semibold">Lot #</th>
                <th className="px-4 py-3 font-semibold">Received</th>
                <th className="px-4 py-3 font-semibold text-right">Available / Total</th>
                <th className="px-4 py-3 font-semibold">Expiry</th>
                <th className="px-4 py-3 font-semibold text-right">Cost / Unit</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
              {filtered.map((lot) => {
                const bucket = getExpiryBucket(lot.expiryDate, settings.expiryWarningDays);
                return (
                  <tr key={lot.id} className="hover:bg-ivory-50 dark:hover:bg-stone-800/40">
                    <td className="px-4 py-3 font-semibold text-burgundy-800 dark:text-saffron-400">
                      <Link to={`/lots/${lot.id}`} className="hover:underline">{lot.refCode}</Link>
                    </td>
                    <td className="px-4 py-3 font-medium">{lot.ingredientLabel}</td>
                    <td className="px-4 py-3 text-stone-600 dark:text-stone-400 max-w-[180px] truncate">{lot.supplierName}</td>
                    <td className="px-4 py-3 font-mono">{lot.lotNumber}</td>
                    <td className="px-4 py-3 text-stone-500 whitespace-nowrap">{formatDate(lot.receivedDate, settings.dateFormat)}</td>
                    <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                      {formatNumber(lot.availableQty)} / {formatNumber(lot.receivedQty)} {lot.unit}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 ${bucket === 'expired' ? 'text-red-600 font-semibold' : bucket === 'expiring_soon' ? 'text-amber-700 dark:text-amber-400 font-semibold' : ''}`}>
                        {(bucket === 'expired' || bucket === 'expiring_soon') && <AlertTriangle className="w-3 h-3" />}
                        {formatDate(lot.expiryDate, settings.dateFormat)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">{formatINR(lot.unitCostInr, settings.currencySymbol)}</td>
                    <td className="px-4 py-3"><Badge tone={statusTone(lot.status)}>{prettyStatus(lot.status)}</Badge></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link to={`/lots/${lot.id}`} className="text-burgundy-700 dark:text-saffron-400 font-semibold hover:underline mr-2">
                        View
                      </Link>
                      {canEdit && lot.status !== 'expired' && lot.status !== 'depleted' && (
                        <button
                          onClick={() => setLotHold(lot.id, lot.status !== 'hold', lot.status !== 'hold' ? 'Manual QA hold' : undefined)}
                          title={lot.status === 'hold' ? 'Release hold' : 'Place on hold'}
                          className="inline-flex items-center text-stone-600 hover:text-saffron-700 cursor-pointer"
                        >
                          {lot.status === 'hold' ? <PlayCircle className="w-3.5 h-3.5 text-emerald-700" /> : <PauseCircle className="w-3.5 h-3.5 text-amber-700" />}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Receive Lot Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Receive Ingredient Lot"
        subtitle="Record supplier delivery, unit cost, and entered expiry date."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit}>Save Lot Receipt</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{formError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Branch" required>
              <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className={inputClass}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
            <Field label="Supplier" required>
              <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className={inputClass}>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Ingredient Label" required>
              <input value={form.ingredientLabel} onChange={(e) => setForm({ ...form, ingredientLabel: e.target.value })} placeholder="Coriander Seeds" className={inputClass} />
            </Field>
            <Field label="Supplier Lot Number" required>
              <input value={form.lotNumber} onChange={(e) => setForm({ ...form, lotNumber: e.target.value })} placeholder="KDP-26C-09" className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Received Qty" required>
              <input type="number" value={form.receivedQty} onChange={(e) => setForm({ ...form, receivedQty: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Unit" required>
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as 'kg' | 'g' })} className={inputClass}>
                <option value="kg">kg</option>
                <option value="g">g</option>
              </select>
            </Field>
            <Field label="Cost / Unit (₹)" required>
              <input type="number" value={form.unitCostInr} onChange={(e) => setForm({ ...form, unitCostInr: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Initial Status">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as typeof form.status })} className={inputClass}>
                <option value="available">Available</option>
                <option value="hold">Hold</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Received Date" required>
              <input type="date" value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Expiry Date (as entered)" required>
              <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Notes">
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputClass} />
          </Field>
        </form>
      </Modal>

      {/* CSV/Excel Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => { setImportOpen(false); setImportRows([]); }}
        title="Import Ingredient Lots (CSV / Excel)"
        subtitle="Expected columns: ingredientLabel, lotNumber, receivedQty, unit, unitCostInr, receivedDate, expiryDate"
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button disabled={importRows.filter((r) => !r.error).length === 0} onClick={confirmImport}>
              Import {importRows.filter((r) => !r.error).length} Valid Row(s)
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFileChange} className="text-xs" />
          {importRows.length > 0 && (
            <div className="border border-ivory-200 dark:border-stone-800 rounded-xl overflow-x-auto max-h-72">
              <table className="w-full text-xs text-left">
                <thead className="bg-ivory-100 dark:bg-[#191316]">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Ingredient</th>
                    <th className="px-3 py-2">Lot #</th>
                    <th className="px-3 py-2">Qty</th>
                    <th className="px-3 py-2">Expiry</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
                  {importRows.map((r) => (
                    <tr key={r.row} className={r.error ? 'bg-red-50/70 dark:bg-red-950/20' : ''}>
                      <td className="px-3 py-1.5">{r.row}</td>
                      <td className="px-3 py-1.5">{r.data.ingredientLabel}</td>
                      <td className="px-3 py-1.5 font-mono">{r.data.lotNumber}</td>
                      <td className="px-3 py-1.5">{r.data.receivedQty} {r.data.unit}</td>
                      <td className="px-3 py-1.5">{r.data.expiryDate}</td>
                      <td className="px-3 py-1.5">
                        {r.error ? <span className="text-red-700 font-medium">{r.error}</span> : <Badge tone="emerald">Valid</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
