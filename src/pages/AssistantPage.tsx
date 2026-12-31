import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, ShieldAlert, ArrowRight } from 'lucide-react';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import { Button, PageHeader, inputClass } from '../components/ui/Primitives';
import {
  calcLotTotalAvailableKg,
  calcTotalBatchCost,
  getExpiryBucket,
  isOrderOverdue,
} from '../utils/calculations';
import { formatINR, formatNumber } from '../utils/format';

interface AssistantReply {
  question: string;
  answer: string;
  appliedFilters: string;
  links: { label: string; to: string; meta?: string }[];
}

const SUGGESTIONS = [
  'Which ingredient lots are expired or expiring soon?',
  'Show overdue or pending dealer orders',
  'How many batches are awaiting QA or on hold?',
  'What is our total ingredient inventory and recorded cost?',
  'Which product specs are pending review?',
];

export function AssistantPage() {
  const {
    activeBranchId,
    productSpecs,
    ingredientLots,
    batches,
    qualityRecords,
    dealerOrders,
    costAccounts,
    settings,
  } = useSpiceMillStore();

  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<AssistantReply[]>([]);

  const scopeLabel = activeBranchId === 'all' ? 'All Branches' : `Branch ${activeBranchId}`;

  const runQuery = (raw: string) => {
    const q = raw.trim().toLowerCase();
    if (!q) return;

    const inScope = <T extends { branchId: string; archived?: boolean }>(arr: T[]) =>
      arr.filter((r) => !r.archived && (activeBranchId === 'all' || r.branchId === activeBranchId));

    const lots = inScope(ingredientLots);
    const brBatches = inScope(batches);
    const qas = inScope(qualityRecords);
    const orders = inScope(dealerOrders);
    const costs = inScope(costAccounts);
    const specs = inScope(productSpecs);

    let reply: AssistantReply;

    if (q.includes('expir')) {
      const flagged = lots.filter((l) => {
        const b = getExpiryBucket(l.expiryDate, settings.expiryWarningDays);
        return b === 'expired' || b === 'expiring_soon';
      });
      reply = {
        question: raw,
        answer: `Found ${flagged.length} ingredient lot(s) that are expired or within the ${settings.expiryWarningDays}-day warning window.`,
        appliedFilters: `Scope: ${scopeLabel} • archived=false • expiry <= today + ${settings.expiryWarningDays}d`,
        links: flagged.map((l) => ({ label: `${l.refCode} — ${l.ingredientLabel}`, to: `/lots/${l.id}`, meta: `exp ${l.expiryDate}` })),
      };
    } else if (q.includes('order') || q.includes('overdue') || q.includes('pending')) {
      const overdue = orders.filter((o) => isOrderOverdue(o));
      const pending = orders.filter((o) => ['draft', 'confirmed', 'allocated'].includes(o.status));
      reply = {
        question: raw,
        answer: `There are ${pending.length} pending dealer order(s), of which ${overdue.length} are overdue past their due date.`,
        appliedFilters: `Scope: ${scopeLabel} • status in [draft, confirmed, allocated]`,
        links: pending.map((o) => ({ label: `${o.refCode} — ${o.dealerName}`, to: `/orders/${o.id}`, meta: `${o.status} • due ${o.dueDate}` })),
      };
    } else if (q.includes('batch') || q.includes('qa') || q.includes('hold')) {
      const attn = brBatches.filter((b) => ['awaiting_qa', 'hold'].includes(b.stage));
      const pendingQa = qas.filter((r) => r.reviewStatus === 'pending');
      reply = {
        question: raw,
        answer: `Found ${attn.length} batch record(s) awaiting QA or on hold, plus ${pendingQa.length} pending QA/packaging entry(ies).`,
        appliedFilters: `Scope: ${scopeLabel} • stage in [awaiting_qa, hold]`,
        links: attn.map((b) => ({ label: `${b.refCode} — ${b.blendLabel}`, to: `/batches/${b.id}`, meta: b.stage })),
      };
    } else if (q.includes('inventory') || q.includes('cost') || q.includes('total')) {
      const invKg = calcLotTotalAvailableKg(lots);
      const totalCost = costs.reduce((s, c) => s + calcTotalBatchCost(c), 0);
      reply = {
        question: raw,
        answer: `Current available ingredient inventory is ${formatNumber(invKg)} kg across ${lots.length} active lot(s). Total recorded batch cost is ${formatINR(totalCost, settings.currencySymbol)}.`,
        appliedFilters: `Scope: ${scopeLabel} • sum(availableQty) excluding expired/archived`,
        links: [
          { label: 'Open Ingredient Lots', to: '/lots' },
          { label: 'Open Costs & Accounts', to: '/accounts' },
        ],
      };
    } else if (q.includes('spec') || q.includes('review')) {
      const pendingSpecs = specs.filter((s) => s.status === 'pending_review' || s.status === 'draft');
      reply = {
        question: raw,
        answer: `Found ${pendingSpecs.length} product specification record(s) in draft or pending review state.`,
        appliedFilters: `Scope: ${scopeLabel} • status in [draft, pending_review]`,
        links: pendingSpecs.map((s) => ({ label: `${s.refCode} — ${s.blendLabel}`, to: `/products/${s.id}`, meta: s.status })),
      };
    } else {
      reply = {
        question: raw,
        answer:
          'I can only summarize verified counts and records from local LEO SpiceMill storage using keyword filters (expiry, orders, overdue, batches, QA, hold, inventory, costs, specs). I do not provide predictions, recipes, food safety advice, or external AI inference.',
        appliedFilters: 'No matching rule-based intent found',
        links: [],
      };
    }

    setHistory((h) => [reply, ...h]);
    setQuery('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Local Assistant (Demo)"
        subtitle="Simulated local assistant — no external AI. Answers come strictly from stored browser records."
      />

      <div className="p-3 rounded-xl bg-saffron-50 dark:bg-saffron-950/30 border border-saffron-200 dark:border-saffron-800 flex items-center gap-2 text-xs text-saffron-900 dark:text-saffron-200">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>
          <strong>Simulated local assistant — no external AI.</strong> Deterministic keyword matching against current store selectors only.
        </span>
      </div>

      <div className="spice-card p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runQuery(query);
          }}
          className="flex gap-2"
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about expiry alerts, overdue orders, pending QA, inventory..."
            className={inputClass}
          />
          <Button type="submit">
            <Send className="w-4 h-4" /> Ask
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => runQuery(s)}
              className="px-2.5 py-1 rounded-full text-[11px] bg-ivory-100 dark:bg-stone-800 border border-ivory-300 dark:border-stone-700 hover:border-saffron-500 cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {history.map((item, idx) => (
          <div key={idx} className="spice-card p-4 space-y-2.5">
            <p className="text-xs font-semibold text-burgundy-800 dark:text-saffron-400">You asked: “{item.question}”</p>
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-lg bg-burgundy-100 dark:bg-burgundy-900/40 text-burgundy-800 dark:text-burgundy-200 shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="space-y-2 flex-1">
                <p className="text-sm text-stone-800 dark:text-ivory-100">{item.answer}</p>
                <p className="text-[11px] text-stone-400">Filter logic: {item.appliedFilters}</p>
                {item.links.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.links.map((lk) => (
                      <Link
                        key={lk.to + lk.label}
                        to={lk.to}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-ivory-100 dark:bg-stone-800 border border-ivory-300 dark:border-stone-700 hover:border-saffron-500"
                      >
                        {lk.label} {lk.meta && <span className="text-stone-400">({lk.meta})</span>}
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
