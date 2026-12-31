import { useState } from 'react';
import { Download, Upload, RotateCcw, Save, ShieldAlert, History } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { ROLE_DEFINITIONS } from '../config/rbac';
import { BRAND } from '../config/brand';
import { localRepository } from '../repositories/localStorageAdapter';
import { exportJsonBackup } from '../utils/exporters';
import { formatDateTime } from '../utils/format';
import {
  Badge,
  Button,
  ConfirmDialog,
  Field,
  PageHeader,
  inputClass,
} from '../components/ui/Primitives';
import { BrandLogo } from '../components/BrandLogo';

export function SettingsPage() {
  const {
    settings,
    branches,
    auditLogs,
    updateSettings,
    restoreFromBackupJson,
    resetDemoData,
    pushToast,
  } = useSpiceMillStore();

  const [tab, setTab] = useState<'brand' | 'roles' | 'backup' | 'audit'>('brand');
  const [form, setForm] = useState(settings);
  const [resetOpen, setResetOpen] = useState(false);

  const handleBackup = () => {
    const raw = localRepository.exportBackup();
    exportJsonBackup('leo-spicemill-backup.json', JSON.parse(raw));
    pushToast({ type: 'success', title: 'JSON backup downloaded' });
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    restoreFromBackupJson(text);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Data Governance"
        subtitle="Brand profile, branches, demo RBAC permissions matrix, JSON backup/restore, audit log, and reset controls."
      />

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'brand', label: 'Brand & Operational Policies' },
          { id: 'roles', label: 'Demo Roles & Matrix' },
          { id: 'backup', label: 'Backup, Restore & Reset' },
          { id: 'audit', label: `Audit History (${auditLogs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              tab === t.id
                ? 'bg-burgundy-800 text-white border-burgundy-800'
                : 'bg-white dark:bg-[#241b20] border-ivory-300 dark:border-stone-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'brand' && (
        <div className="spice-card p-5 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-ivory-200 dark:border-stone-800">
            <BrandLogo size="lg" />
            <div>
              <h3 className="text-base font-bold font-display text-burgundy-900 dark:text-ivory-50">
                {BRAND.productName}
              </h3>
              <p className="text-xs text-stone-500">{BRAND.companyName} • {BRAND.tagline}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Company / Display Name">
              <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className={inputClass} />
            </Field>
            <Field label="GSTIN (Demo Placeholder)">
              <input value={form.gstinDemo} onChange={(e) => setForm({ ...form, gstinDemo: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Address (appears on printouts)">
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Working Hours">
              <input value={form.workingHours} onChange={(e) => setForm({ ...form, workingHours: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Default Tax Label (Demo)">
              <input value={form.defaultTaxLabel} onChange={(e) => setForm({ ...form, defaultTaxLabel: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Default Tax %">
              <input type="number" value={form.defaultTaxPct} onChange={(e) => setForm({ ...form, defaultTaxPct: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Expiry Warning Window (days)">
              <input type="number" value={form.expiryWarningDays} onChange={(e) => setForm({ ...form, expiryWarningDays: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="Low Stock Threshold (kg)">
              <input type="number" value={form.lowStockThresholdKg} onChange={(e) => setForm({ ...form, lowStockThresholdKg: Number(e.target.value) })} className={inputClass} />
            </Field>
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              onClick={() => {
                updateSettings(form);
                pushToast({ type: 'success', title: 'Settings saved locally' });
              }}
            >
              <Save className="w-4 h-4" /> Save Settings
            </Button>
          </div>

          <div className="border-t border-ivory-200 dark:border-stone-800 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wide text-stone-500 mb-2">
              Configured Branches ({branches.length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {branches.map((b) => (
                <div key={b.id} className="p-3 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 text-xs">
                  <p className="font-bold text-burgundy-900 dark:text-saffron-300">{b.name} ({b.code})</p>
                  <p className="text-stone-500">{b.address}</p>
                  <p className="text-stone-400 mt-0.5">GSTIN (Demo): {b.gstinDemo}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="spice-card p-5 space-y-3 overflow-x-auto">
          <div className="p-3 rounded-lg bg-saffron-50 dark:bg-saffron-950/30 border border-saffron-200 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-saffron-700" />
            <strong>{BRAND.demoRoleNotice}</strong> — Use the header switcher to preview role scoping immediately.
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-ivory-100 dark:bg-[#191316] border-b border-ivory-200 dark:border-stone-800">
              <tr>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Description</th>
                <th className="px-3 py-2.5">Allowed Modules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200/70 dark:divide-stone-800">
              {Object.values(ROLE_DEFINITIONS).map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2.5 font-semibold whitespace-nowrap">{r.label}</td>
                  <td className="px-3 py-2.5 text-stone-600 dark:text-stone-300">{r.description}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {r.allowedModules.map((m) => (
                        <Badge key={m} tone="neutral">{m}</Badge>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'backup' && (
        <div className="spice-card p-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-ivory-100 dark:bg-[#191316] border border-ivory-300 dark:border-stone-700 text-xs text-stone-700 dark:text-stone-300">
            <strong>Local Data Notice:</strong> {BRAND.localDataNotice}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-ivory-300 dark:border-stone-700 space-y-2">
              <h4 className="text-sm font-bold">Export JSON Backup</h4>
              <p className="text-xs text-stone-500">Download a complete snapshot of all local records and settings.</p>
              <Button size="sm" onClick={handleBackup}><Download className="w-3.5 h-3.5" /> Export Backup</Button>
            </div>
            <div className="p-4 rounded-xl border border-ivory-300 dark:border-stone-700 space-y-2">
              <h4 className="text-sm font-bold">Restore from JSON</h4>
              <p className="text-xs text-stone-500">Schema & relationship integrity are validated before overwriting.</p>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-ivory-300 dark:border-stone-700 bg-white dark:bg-[#241b20] hover:bg-ivory-100 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Choose JSON File
                <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
              </label>
            </div>
            <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20 space-y-2">
              <h4 className="text-sm font-bold text-red-800 dark:text-red-300">Reset Demo Data</h4>
              <p className="text-xs text-red-700/80 dark:text-red-300/80">Replaces all current browser changes with initial fictional fixtures.</p>
              <Button size="sm" variant="danger" onClick={() => setResetOpen(true)}>
                <RotateCcw className="w-3.5 h-3.5" /> Reset Data
              </Button>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="spice-card p-4 space-y-2">
          <h3 className="text-sm font-semibold flex items-center gap-1.5 mb-2">
            <History className="w-4 h-4 text-saffron-600" /> Local Audit Trail
          </h3>
          {auditLogs.map((a) => (
            <div key={a.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-2.5 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 text-xs gap-1">
              <div>
                <span className="font-semibold text-burgundy-800 dark:text-saffron-400">{a.entityRef}</span>
                <span className="mx-1.5 text-stone-400">•</span>
                <span className="uppercase text-[10px] font-semibold text-stone-500">{a.module} / {a.action}</span>
                <p className="text-stone-700 dark:text-stone-300">{a.summary}</p>
              </div>
              <div className="text-[11px] text-stone-400 sm:text-right shrink-0">
                <p>{a.actor} ({a.role})</p>
                <p>{formatDateTime(a.timestamp)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        danger
        title="Reset all demo data?"
        description="This will erase any locally created specs, lots, batches, orders, invoices, and settings and restore the default LEO SpiceMill fixtures."
        confirmLabel="Yes, Reset Data"
        onConfirm={resetDemoData}
      />
    </div>
  );
}
