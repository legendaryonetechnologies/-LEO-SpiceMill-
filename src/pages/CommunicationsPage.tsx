import { useState } from 'react';
import { Copy, CheckCircle2, MessageSquare, Plus, ShieldAlert } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import type { CommNotificationDraft } from '../types/domain';
import { Badge, Button, Field, Modal, PageHeader, inputClass, prettyStatus } from '../components/ui/Primitives';
import { formatDateTime } from '../utils/format';

export function CommunicationsPage() {
  const { activeBranchId, branches, communications, settings, addCommDraft, updateCommDraft, pushToast } =
    useSpiceMillStore();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    eventType: 'order_dispatched' as CommNotificationDraft['eventType'],
    recipientAlias: 'Dealer Desk (Demo)',
    channel: 'whatsapp_demo' as CommNotificationDraft['channel'],
    relatedRef: 'ORD-2026-082',
    subject: 'Dispatch Update (Demo)',
    message: settings.whatsappTemplates.order_dispatched.replace('{{ref}}', 'ORD-2026-082'),
  });

  const filtered = communications.filter(
    (c) => activeBranchId === 'all' || c.branchId === activeBranchId
  );

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ type: 'success', title: 'Draft copied to clipboard' });
    } catch {
      pushToast({ type: 'warning', title: 'Clipboard unavailable' });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Communications (WhatsApp Notification Demo)"
        subtitle="Draft preview workspace for local reminders and simulated notification logs. No external messages are sent."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" /> New Draft Preview
          </Button>
        }
      />

      <div className="p-3 rounded-xl bg-saffron-50 dark:bg-saffron-950/30 border border-saffron-200 dark:border-saffron-800 flex items-center gap-2 text-xs text-saffron-900 dark:text-saffron-200">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>
          <strong>Simulated only:</strong> WhatsApp notification demo never connects to WhatsApp, collects phone credentials, or delivers real messages.
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((c) => (
          <div key={c.id} className="spice-card p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-saffron-700 dark:text-saffron-400">
                  <MessageSquare className="w-3.5 h-3.5" /> {c.channel === 'whatsapp_demo' ? 'WhatsApp Demo' : 'Local Reminder'}
                </span>
                <h3 className="text-sm font-bold mt-0.5">{c.subject}</h3>
                <p className="text-[11px] text-stone-500">To: {c.recipientAlias} {c.relatedRef ? `• Ref: ${c.relatedRef}` : ''}</p>
              </div>
              <Badge tone={c.status === 'marked_sent_demo' ? 'emerald' : c.status === 'reviewed' ? 'blue' : 'saffron'}>
                {prettyStatus(c.status)}
              </Badge>
            </div>
            <p className="text-xs text-stone-700 dark:text-stone-300 bg-ivory-50 dark:bg-[#191316] p-3 rounded-lg border border-ivory-200 dark:border-stone-800">
              {c.message}
            </p>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] text-stone-400">{formatDateTime(c.updatedAt)}</span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => handleCopy(c.message)}>
                  <Copy className="w-3 h-3" /> Copy
                </Button>
                {c.status !== 'marked_sent_demo' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      updateCommDraft(c.id, { status: 'marked_sent_demo' });
                      pushToast({ type: 'info', title: 'Marked as sent (demo only)', description: 'No external message was dispatched.' });
                    }}
                  >
                    <CheckCircle2 className="w-3 h-3" /> Mark Sent (Demo)
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New WhatsApp Notification Demo Draft"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                addCommDraft({
                  branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_erode' : activeBranchId,
                  ...form,
                  status: 'draft',
                });
                setOpen(false);
                pushToast({ type: 'success', title: 'Draft preview saved locally' });
              }}
            >
              Save Draft
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Event Type">
              <select
                value={form.eventType}
                onChange={(e) => {
                  const et = e.target.value as CommNotificationDraft['eventType'];
                  setForm({
                    ...form,
                    eventType: et,
                    message: settings.whatsappTemplates[et].replace('{{ref}}', form.relatedRef || 'REF'),
                  });
                }}
                className={inputClass}
              >
                <option value="lot_expiry_alert">Lot Expiry Alert</option>
                <option value="batch_qa_pending">Batch QA Pending</option>
                <option value="order_confirmed">Order Confirmed</option>
                <option value="order_dispatched">Order Dispatched</option>
                <option value="invoice_summary">Invoice Summary</option>
                <option value="dealer_followup">Dealer Follow-Up</option>
              </select>
            </Field>
            <Field label="Recipient Alias (fictional)">
              <input value={form.recipientAlias} onChange={(e) => setForm({ ...form, recipientAlias: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="Related Reference">
            <input value={form.relatedRef} onChange={(e) => setForm({ ...form, relatedRef: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Subject">
            <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Message Body">
            <textarea rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={inputClass} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
