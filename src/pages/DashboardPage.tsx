import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Boxes,
  Factory,
  PackageCheck,
  AlertTriangle,
  Truck,
  IndianRupee,
  ArrowRight,
  Clock,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { useSpiceMillStore } from '../store/useSpiceMillStore';
import {
  calcLotTotalAvailableKg,
  calcLotTotalValueInr,
  calcTotalBatchCost,
  getExpiryBucket,
  isOrderOverdue,
} from '../utils/calculations';
import { formatDate, formatINR, formatNumber } from '../utils/format';
import { Badge, PageHeader, prettyStatus, statusTone } from '../components/ui/Primitives';
import { LineageView } from '../components/LineageView';

const PIE_COLORS = ['#059669', '#d97706', '#2563eb', '#dc2626', '#761b3a'];

export function DashboardPage() {
  const {
    activeBranchId,
    productSpecs,
    ingredientLots,
    batches,
    qualityRecords,
    dealerOrders,
    costAccounts,
    auditLogs,
    settings,
  } = useSpiceMillStore();

  const inBranch = <T extends { branchId: string; archived?: boolean }>(arr: T[]) =>
    arr.filter((r) => !r.archived && (activeBranchId === 'all' || r.branchId === activeBranchId));

  const lots = useMemo(() => inBranch(ingredientLots), [ingredientLots, activeBranchId]);
  const branchBatches = useMemo(() => inBranch(batches), [batches, activeBranchId]);
  const qas = useMemo(() => inBranch(qualityRecords), [qualityRecords, activeBranchId]);
  const orders = useMemo(() => inBranch(dealerOrders), [dealerOrders, activeBranchId]);
  const costs = useMemo(() => inBranch(costAccounts), [costAccounts, activeBranchId]);
  const specs = useMemo(() => inBranch(productSpecs), [productSpecs, activeBranchId]);

  const totalInventoryKg = calcLotTotalAvailableKg(lots);
  const totalInventoryValue = calcLotTotalValueInr(lots);
  const activeBatches = branchBatches.filter((b) => !['completed', 'cancelled'].includes(b.stage));
  const completedBatches = branchBatches.filter((b) => b.stage === 'completed');
  const totalAcceptedPacks = qas.reduce((s, q) => s + q.packCount, 0);
  const expiringOrExpiredLots = lots.filter((l) => {
    const bucket = getExpiryBucket(l.expiryDate, settings.expiryWarningDays);
    return bucket === 'expired' || bucket === 'expiring_soon';
  });
  const pendingOrders = orders.filter((o) =>
    ['draft', 'confirmed', 'allocated'].includes(o.status)
  );
  const overdueOrders = orders.filter((o) => isOrderOverdue(o));
  const totalRecordedCost = costs.reduce((s, c) => s + calcTotalBatchCost(c), 0);
  const pendingQa = qas.filter((q) => q.reviewStatus === 'pending');

  const batchChartData = useMemo(
    () =>
      branchBatches
        .filter((b) => b.stage !== 'cancelled')
        .slice(0, 7)
        .map((b) => ({
          name: b.refCode.replace('BAT-2026-', 'B-'),
          Expected: b.expectedOutputKg,
          Actual: b.actualOutputKg,
        })),
    [branchBatches]
  );

  const orderStatusData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of orders) {
      counts[o.status] = (counts[o.status] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({
      name: prettyStatus(name),
      value,
    }));
  }, [orders]);

  const featuredBatch =
    branchBatches.find((b) => b.stage === 'completed' && b.inputs.length > 0) ?? branchBatches[0];

  const kpis = [
    {
      label: 'Ingredient Inventory',
      value: `${formatNumber(totalInventoryKg)} kg`,
      sub: `Est. ${formatINR(totalInventoryValue, settings.currencySymbol)} on hand`,
      to: '/lots',
      icon: <Boxes className="w-4 h-4" />,
      tone: 'text-burgundy-800 bg-burgundy-100 dark:bg-burgundy-900/40 dark:text-burgundy-200',
    },
    {
      label: 'Batch Progress',
      value: `${activeBatches.length} Active`,
      sub: `${completedBatches.length} completed • ${branchBatches.length} total`,
      to: '/batches',
      icon: <Factory className="w-4 h-4" />,
      tone: 'text-saffron-800 bg-saffron-100 dark:bg-saffron-900/40 dark:text-saffron-200',
    },
    {
      label: 'Accepted Packs',
      value: formatNumber(totalAcceptedPacks),
      sub: `${pendingQa.length} QA review(s) pending`,
      to: '/quality',
      icon: <PackageCheck className="w-4 h-4" />,
      tone: 'text-emerald-800 bg-emerald-100 dark:bg-emerald-900/40 dark:text-emerald-200',
    },
    {
      label: 'Expiry Alerts',
      value: String(expiringOrExpiredLots.length),
      sub: `Within ${settings.expiryWarningDays} days or expired`,
      to: '/lots',
      icon: <AlertTriangle className="w-4 h-4" />,
      tone: expiringOrExpiredLots.length > 0
        ? 'text-red-800 bg-red-100 dark:bg-red-900/40 dark:text-red-200'
        : 'text-emerald-800 bg-emerald-100',
    },
    {
      label: 'Pending Orders',
      value: String(pendingOrders.length),
      sub: `${overdueOrders.length} overdue dispatch`,
      to: '/orders',
      icon: <Truck className="w-4 h-4" />,
      tone: 'text-sky-800 bg-sky-100 dark:bg-sky-900/40 dark:text-sky-200',
    },
    {
      label: 'Recorded Costs',
      value: formatINR(totalRecordedCost, settings.currencySymbol),
      sub: `${costs.length} batch cost ledger(s)`,
      to: '/accounts',
      icon: <IndianRupee className="w-4 h-4" />,
      tone: 'text-burgundy-800 bg-saffron-100 dark:bg-saffron-900/40 dark:text-saffron-200',
    },
  ];

  const recentAudit = auditLogs
    .filter((a) => activeBranchId === 'all' || a.branchId === activeBranchId)
    .slice(0, 6);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Dashboard"
        subtitle="Live snapshot derived from local records — masala specs, lots, batches, QA packs, dealer orders & costs."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#241b20] border border-ivory-300 dark:border-stone-700 hover:bg-ivory-200/70"
            >
              <BookOpen className="w-3.5 h-3.5 text-burgundy-700 dark:text-saffron-400" /> {specs.length} Specs
            </Link>
            <Link
              to="/batches"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-burgundy-800 text-ivory-50 hover:bg-burgundy-700"
            >
              <Factory className="w-3.5 h-3.5" /> New Batch Record
            </Link>
          </div>
        }
      />

      {/* Workflow Strip */}
      <div className="spice-card px-4 py-3 flex items-center gap-2 overflow-x-auto text-xs">
        <span className="font-semibold text-burgundy-900 dark:text-saffron-300 shrink-0 mr-1">
          Primary Flow:
        </span>
        {[
          { label: '1. Approved Spec', to: '/products' },
          { label: '2. Receive Lot', to: '/lots' },
          { label: '3. Issue to Batch', to: '/batches' },
          { label: '4. QA & Pack', to: '/quality' },
          { label: '5. Dispatch Order', to: '/orders' },
          { label: '6. Cost & Invoice', to: '/accounts' },
        ].map((step, idx) => (
          <div key={step.to} className="flex items-center gap-2 shrink-0">
            <Link
              to={step.to}
              className="px-2.5 py-1 rounded-full bg-ivory-100 dark:bg-stone-800 border border-ivory-300 dark:border-stone-700 hover:border-saffron-500 hover:bg-saffron-50 dark:hover:bg-saffron-900/20 font-medium transition-colors"
            >
              {step.label}
            </Link>
            {idx < 5 && <ArrowRight className="w-3 h-3 text-saffron-500" />}
          </div>
        ))}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            to={kpi.to}
            className="spice-card p-4 hover:border-saffron-400 transition-colors group"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{kpi.label}</p>
                <p className="text-2xl font-bold text-stone-900 dark:text-ivory-50 mt-1 tracking-tight">
                  {kpi.value}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">{kpi.sub}</p>
              </div>
              <div className={`p-2.5 rounded-xl ${kpi.tone}`}>{kpi.icon}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Featured Interactive Batch Lineage */}
      {featuredBatch && <LineageView batchId={featuredBatch.id} />}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="spice-card p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50">
                Batch Expected vs Actual Output (kg)
              </h3>
              <p className="text-[11px] text-stone-500">Derived from recorded batch production logs</p>
            </div>
            <Link to="/reports" className="text-xs text-burgundy-700 dark:text-saffron-400 hover:underline font-medium">
              Full Reports →
            </Link>
          </div>
          <div className="h-64 w-full">
            {batchChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">
                No batches in selected branch scope.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={batchChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5d9c6" opacity={0.5} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Expected" fill="#761b3a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Actual" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="spice-card p-4">
          <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50">
            Order Status Mix
          </h3>
          <p className="text-[11px] text-stone-500 mb-3">Share of {orders.length} dealer orders</p>
          <div className="h-64 w-full">
            {orderStatusData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">
                No orders in selected branch.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={orderStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {orderStatusData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Actionable Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Expiry Alerts */}
        <div className="spice-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-saffron-600" /> Expiry Alerts
            </h3>
            <Link to="/lots" className="text-[11px] text-burgundy-700 dark:text-saffron-400 hover:underline">
              View Lots
            </Link>
          </div>
          <div className="space-y-2">
            {expiringOrExpiredLots.length === 0 ? (
              <p className="text-xs text-stone-500">All lots are outside the warning window.</p>
            ) : (
              expiringOrExpiredLots.slice(0, 5).map((lot) => {
                const bucket = getExpiryBucket(lot.expiryDate, settings.expiryWarningDays);
                return (
                  <Link
                    key={lot.id}
                    to={`/lots/${lot.id}`}
                    className="flex items-center justify-between p-2 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 hover:border-saffron-400"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{lot.ingredientLabel}</p>
                      <p className="text-[11px] text-stone-500">
                        {lot.refCode} • {formatDate(lot.expiryDate, settings.dateFormat)}
                      </p>
                    </div>
                    <Badge tone={bucket === 'expired' ? 'red' : 'amber'}>
                      {bucket === 'expired' ? 'Expired' : 'Soon'}
                    </Badge>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Pending & Overdue Orders */}
        <div className="spice-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-sky-600" /> Dispatch Queue
            </h3>
            <Link to="/orders" className="text-[11px] text-burgundy-700 dark:text-saffron-400 hover:underline">
              View Orders
            </Link>
          </div>
          <div className="space-y-2">
            {pendingOrders.length === 0 ? (
              <p className="text-xs text-stone-500">No pending dealer orders.</p>
            ) : (
              pendingOrders.slice(0, 5).map((ord) => {
                const overdue = isOrderOverdue(ord);
                return (
                  <Link
                    key={ord.id}
                    to={`/orders/${ord.id}`}
                    className="flex items-center justify-between p-2 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800 hover:border-saffron-400"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{ord.dealerName}</p>
                      <p className="text-[11px] text-stone-500">
                        {ord.refCode} • {ord.orderQtyPacks} pk • due {formatDate(ord.dueDate, settings.dateFormat)}
                      </p>
                    </div>
                    <Badge tone={overdue ? 'red' : statusTone(ord.status)}>
                      {overdue ? 'Overdue' : prettyStatus(ord.status)}
                    </Badge>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="spice-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-burgundy-900 dark:text-ivory-50 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-burgundy-600 dark:text-saffron-400" /> Recent Activity
            </h3>
            <Link to="/settings" className="text-[11px] text-burgundy-700 dark:text-saffron-400 hover:underline">
              Audit Log
            </Link>
          </div>
          <div className="space-y-2">
            {recentAudit.map((aud) => (
              <div
                key={aud.id}
                className="p-2 rounded-lg bg-ivory-50 dark:bg-[#191316] border border-ivory-200 dark:border-stone-800"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-burgundy-800 dark:text-saffron-300">
                    {aud.entityRef}
                  </span>
                  <span className="text-stone-400">{aud.module}</span>
                </div>
                <p className="text-xs text-stone-700 dark:text-stone-300 mt-0.5 line-clamp-2">
                  {aud.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
