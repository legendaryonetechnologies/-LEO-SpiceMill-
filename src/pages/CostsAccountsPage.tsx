import { useMemo, useState } from 'react';
import { Printer, Plus, Search, IndianRupee } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { hasPermission } from '../config/rbac';
import type { CostAccountRecord, PaymentRecord } from '../types/domain';
import {
  Badge,
  Button,
  Field,
  Modal,
  PageHeader,
  inputClass,
  prettyStatus,
  statusTone,
} from '../components/ui/Primitives';
import {
  calcCostPerAcceptedPack,
  calcInvoiceBalance,
  calcTotalBatchCost,
} from '../utils/calculations';
import { formatDate, formatINR, todayIso } from '../utils/format';
import { BrandLogo } from '../components/BrandLogo';
import { BRAND } from '../config/brand';

export function CostsAccountsPage() {
  const {
    activeRole,
    activeBranchId,
    costAccounts,
    settings,
    updateCostAccount,
    recordPayment,
  } = useSpiceMillStore();

  const canEdit = hasPermission(activeRole, 'accounts', 'edit');
  const [search, setSearch] = useState('');
  const [payTarget, setPayTarget] = useState<CostAccountRecord | null>(null);
  const [printTarget, setPrintTarget] = useState<CostAccountRecord | null>(null);
  const [editTarget, setEditTarget] = useState<CostAccountRecord | null>(null);

  const [payForm, setPayForm] = useState({
    amountInr: 0,
    date: todayIso(),
    method: 'bank_transfer_demo' as PaymentRecord['method'],
    reference: 'NEFT-DEMO-',
    note: '',
  });
  const [costForm, setCostForm] = useState({
    labourOverheadInr: 0,
    packagingCostInr: 0,
    supplierDueInr: 0,
    supplierDueStatus: 'clear' as CostAccountRecord['supplierDueStatus'],
  });
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return costAccounts.filter((c) => {
      if (c.archived) return false;
      if (activeBranchId !== 'all' && c.branchId !== activeBranchId) return false;
      if (
        q &&
        !(
          c.refCode.toLowerCase().includes(q) ||
          c.batchRefCode.toLowerCase().includes(q) ||
          (c.invoiceNumber ?? '').toLowerCase().includes(q) ||
          (c.dealerName ?? '').toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [costAccounts, search, activeBranchId]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, c) => ({
        batchCost: acc.batchCost + calcTotalBatchCost(c),
        invoiced: acc.invoiced + c.totalInvoiceInr,
        paid: acc.paid + c.localPaidInr,
        balance: acc.balance + calcInvoiceBalance(c),
        supplierDue: acc.supplierDue + c.supplierDueInr,
      }),
      { batchCost: 0, invoiced: 0, paid: 0, balance: 0, supplierDue: 0 }
    );
  }, [filtered]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Costs & Accounts"
        subtitle="Cost per accepted pack, demo GST-style invoices, local payments, and supplier dues. Synthetic demo documents only."
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="spice-card p-3.5"><p className="text-[11px] text-stone-500">Total Batch Cost</p><p className="text-lg font-bold">{formatINR(totals.batchCost, settings.currencySymbol)}</p></div>
        <div className="spice-card p-3.5"><p className="text-[11px] text-stone-500">Demo Invoiced</p><p className="text-lg font-bold">{formatINR(totals.invoiced, settings.currencySymbol)}</p></div>
        <div className="spice-card p-3.5"><p className="text-[11px] text-stone-500">Local Paid</p><p className="text-lg font-bold text-emerald-700">{formatINR(totals.paid, settings.currencySymbol)}</p></div>
        <div className="spice-card p-3.5"><p className="text-[11px] text-stone-500">Receivable Bal.</p><p className="text-lg font-bold text-amber-700">{formatINR(totals.balance, settings.currencySymbol)}</p></div>
        <div className="spice-card p-3.5"><p className="text-[11px] text-stone-500">Supplier Due</p><p className="text-lg font-bold text-red-700">{formatINR(totals.supplierDue, settings.currencySymbol)}</p></div>
      </div>

      <div className="spice-card p-3">
        <div className="relative max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search cost ref, batch, invoice, dealer..."
            className={`${inputClass} pl-8 py-1.5 text-xs`}
          />
        </div>
      </div>

      <div className="spice-card overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-ivory-100 dark:bg-[#191316] text-stone-600 dark:text-stone-400 border-b border-ivory-200 dark:border-stone-800">
            <tr>
              <th className="px-4 py-3 font-semibold">Ref / Batch</th>
              <th className="px-4 py-3 font-semibold text-right">Material</th>
              <th className="px-4 py-3 font-semibold text-right">Labour+Pack</th>
              <th className="px-4 py-3 font-semibold text-right">Cost / Pack</th>
              <th className="px-4 py-3 font-semibold">Demo Invoice</th>
              <th className="px-4 py-3 font-semibold text-right">Paid / Bal</th>
              <th className="px-4 py-3 font-semibold text-right">Supplier Due</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
            {filtered.map((c) => {
              const costPerPack = calcCostPerAcceptedPack(c);
              const balance = calcInvoiceBalance(c);
              return (
                <tr key={c.id} className="hover:bg-ivory-50 dark:hover:bg-stone-800/40">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-burgundy-800 dark:text-saffron-400">{c.refCode}</p>
                    <p className="text-[11px] text-stone-500">{c.batchRefCode} • {c.packCount} pk</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{formatINR(c.materialCostInr, settings.currencySymbol)}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatINR(c.labourOverheadInr + c.packagingCostInr, settings.currencySymbol)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{c.packCount > 0 ? formatINR(costPerPack, settings.currencySymbol) : '—'}</td>
                  <td className="px-4 py-3">
                    {c.invoiceNumber ? (
                      <>
                        <p className="font-semibold font-mono">{c.invoiceNumber}</p>
                        <p className="text-[11px] text-stone-500">{c.dealerName}</p>
                      </>
                    ) : <span className="text-stone-400">Draft</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {c.totalInvoiceInr > 0 ? `${formatINR(c.localPaidInr, settings.currencySymbol)} / ${formatINR(balance, settings.currencySymbol)}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className={c.supplierDueStatus === 'overdue' ? 'text-red-600 font-semibold' : ''}>
                      {formatINR(c.supplierDueInr, settings.currencySymbol)}
                    </span>
                  </td>
                  <td className="px-4 py-3"><Badge tone={statusTone(c.invoiceStatus)}>{prettyStatus(c.invoiceStatus)}</Badge></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    {canEdit && (
                      <button
                        onClick={() => {
                          setEditTarget(c);
                          setCostForm({
                            labourOverheadInr: c.labourOverheadInr,
                            packagingCostInr: c.packagingCostInr,
                            supplierDueInr: c.supplierDueInr,
                            supplierDueStatus: c.supplierDueStatus,
                          });
                        }}
                        className="text-burgundy-700 dark:text-saffron-400 font-semibold hover:underline cursor-pointer"
                      >
                        Costs
                      </button>
                    )}
                    {canEdit && balance > 0 && c.invoiceStatus !== 'void' && (
                      <button
                        onClick={() => {
                          setError('');
                          setPayTarget(c);
                          setPayForm((f) => ({ ...f, amountInr: balance }));
                        }}
                        className="text-emerald-700 font-semibold hover:underline cursor-pointer inline-flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" /> Pay
                      </button>
                    )}
                    {c.invoiceNumber && (
                      <button
                        onClick={() => setPrintTarget(c)}
                        title="Print demo invoice"
                        className="text-stone-600 hover:text-burgundy-800 cursor-pointer inline-flex items-center"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit Costs Modal */}
      <Modal
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={`Edit Costs — ${editTarget?.refCode}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (editTarget) updateCostAccount(editTarget.id, costForm);
                setEditTarget(null);
              }}
            >
              Save Costs
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Entered Labour / Overhead (₹)">
            <input type="number" value={costForm.labourOverheadInr} onChange={(e) => setCostForm({ ...costForm, labourOverheadInr: Number(e.target.value) })} className={inputClass} />
          </Field>
          <Field label="Packaging Material Cost (₹)">
            <input type="number" value={costForm.packagingCostInr} onChange={(e) => setCostForm({ ...costForm, packagingCostInr: Number(e.target.value) })} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Supplier Due (₹)">
              <input type="number" value={costForm.supplierDueInr} onChange={(e) => setCostForm({ ...costForm, supplierDueInr: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Supplier Due Status">
              <select value={costForm.supplierDueStatus} onChange={(e) => setCostForm({ ...costForm, supplierDueStatus: e.target.value as CostAccountRecord['supplierDueStatus'] })} className={inputClass}>
                <option value="clear">Clear</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
              </select>
            </Field>
          </div>
        </div>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Record Local Demo Payment — ${payTarget?.invoiceNumber}`}
        subtitle="Simulated payment log only. No real payment gateway is called."
        footer={
          <>
            <Button variant="outline" onClick={() => setPayTarget(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!payTarget) return;
                const res = recordPayment(payTarget.id, {
                  amountInr: Number(payForm.amountInr),
                  date: payForm.date,
                  method: payForm.method,
                  reference: payForm.reference,
                  note: payForm.note,
                });
                if (!res.ok) {
                  setError(res.error ?? 'Payment failed');
                  return;
                }
                setPayTarget(null);
              }}
            >
              <IndianRupee className="w-3.5 h-3.5" /> Record Payment
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
          <Field label="Amount (₹)" required>
            <input type="number" value={payForm.amountInr} onChange={(e) => setPayForm({ ...payForm, amountInr: Number(e.target.value) })} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date">
              <input type="date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Method (Demo)">
              <select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentRecord['method'] })} className={inputClass}>
                <option value="bank_transfer_demo">Bank Transfer (Demo)</option>
                <option value="upi_demo">UPI (Demo)</option>
                <option value="cheque_demo">Cheque (Demo)</option>
                <option value="cash_demo">Cash (Demo)</option>
              </select>
            </Field>
          </div>
          <Field label="Reference #">
            <input value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} className={inputClass} />
          </Field>
        </div>
      </Modal>

      {/* Printable Demo Invoice Modal */}
      <Modal
        open={!!printTarget}
        onClose={() => setPrintTarget(null)}
        title={`Demo Invoice Preview — ${printTarget?.invoiceNumber}`}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setPrintTarget(null)}>Close</Button>
            <Button onClick={() => window.print()}><Printer className="w-4 h-4" /> Print / Save PDF</Button>
          </>
        }
      >
        {printTarget && (
          <div className="space-y-4 text-xs border border-ivory-300 rounded-xl p-5 bg-white text-stone-900">
            <div className="flex items-start justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="md" />
                <div>
                  <h3 className="text-base font-bold text-burgundy-900 font-display">{settings.companyName}</h3>
                  <p className="text-[11px] text-stone-500">{settings.address}</p>
                  <p className="text-[11px] text-stone-500">GSTIN (Demo): {settings.gstinDemo}</p>
                </div>
              </div>
              <div className="text-right">
                <span className="px-2 py-0.5 rounded bg-saffron-100 text-saffron-900 font-bold text-[10px] uppercase">
                  Demo Invoice — Synthetic Data
                </span>
                <p className="font-bold text-sm mt-1">{printTarget.invoiceNumber}</p>
                <p className="text-stone-500">Date: {formatDate(printTarget.invoiceDate, settings.dateFormat)}</p>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-stone-500">Billed To (Demo Alias)</p>
              <p className="font-semibold text-sm">{printTarget.dealerName}</p>
            </div>
            <table className="w-full text-xs border border-stone-200">
              <thead className="bg-stone-100">
                <tr>
                  <th className="px-3 py-2 text-left">Description</th>
                  <th className="px-3 py-2 text-left">Batch</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Rate</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {printTarget.invoiceLineSnapshots.map((ln, idx) => (
                  <tr key={idx} className="border-t border-stone-200">
                    <td className="px-3 py-2">{ln.description} ({ln.sku})</td>
                    <td className="px-3 py-2">{ln.batchRef ?? '—'}</td>
                    <td className="px-3 py-2 text-right">{ln.qty} {ln.unit}</td>
                    <td className="px-3 py-2 text-right">{formatINR(ln.rateInr, settings.currencySymbol)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(ln.lineTotalInr, settings.currencySymbol)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end">
              <div className="w-64 space-y-1">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(printTarget.subtotalInr, settings.currencySymbol)}</span></div>
                <div className="flex justify-between text-stone-500"><span>Discount</span><span>-{formatINR(printTarget.discountInr, settings.currencySymbol)}</span></div>
                <div className="flex justify-between text-stone-500"><span>{printTarget.taxLabel}</span><span>{formatINR(printTarget.taxAmountInr, settings.currencySymbol)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t pt-1"><span>Total</span><span>{formatINR(printTarget.totalInvoiceInr, settings.currencySymbol)}</span></div>
                <div className="flex justify-between text-emerald-700"><span>Paid (Local Demo)</span><span>{formatINR(printTarget.localPaidInr, settings.currencySymbol)}</span></div>
                <div className="flex justify-between font-semibold text-burgundy-800"><span>Balance</span><span>{formatINR(calcInvoiceBalance(printTarget), settings.currencySymbol)}</span></div>
              </div>
            </div>
            <p className="text-[10px] text-center text-stone-400 border-t pt-2">
              {BRAND.poweredBy} • {BRAND.tagline} • Not a valid tax invoice or official compliance document.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
