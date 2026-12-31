import React, { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Boxes,
  Factory,
  PackageCheck,
  Truck,
  IndianRupee,
  BarChart3,
  Bot,
  MessageSquare,
  Settings,
  Search,
  Bell,
  Menu,
  X,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight,
  Building2,
  ShieldAlert,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { canAccessModule, ROLE_DEFINITIONS } from '../../config/rbac';
import { useSpiceMillStore } from '../../store/useSpiceMillStore';
import type { DemoRole, ModuleKey } from '../../types/domain';
import { cn } from '../../utils/format';
import { BrandLogo } from '../BrandLogo';
import { ToastContainer } from '../ui/Primitives';
import { getExpiryBucket, isOrderOverdue } from '../../utils/calculations';

interface NavItem {
  key: ModuleKey;
  label: string;
  to: string;
  icon: React.ReactNode;
  group: 'Overview' | 'Operations' | 'Intelligence & Admin';
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', to: '/', icon: <LayoutDashboard className="w-4 h-4" />, group: 'Overview' },
  { key: 'products', label: 'Specs & Versions', to: '/products', icon: <BookOpen className="w-4 h-4" />, group: 'Operations' },
  { key: 'lots', label: 'Ingredient Lots', to: '/lots', icon: <Boxes className="w-4 h-4" />, group: 'Operations' },
  { key: 'batches', label: 'Batch Records', to: '/batches', icon: <Factory className="w-4 h-4" />, group: 'Operations' },
  { key: 'quality', label: 'Quality & Packs', to: '/quality', icon: <PackageCheck className="w-4 h-4" />, group: 'Operations' },
  { key: 'orders', label: 'Dealer Orders', to: '/orders', icon: <Truck className="w-4 h-4" />, group: 'Operations' },
  { key: 'accounts', label: 'Costs & Accounts', to: '/accounts', icon: <IndianRupee className="w-4 h-4" />, group: 'Operations' },
  { key: 'reports', label: 'Report Centre', to: '/reports', icon: <BarChart3 className="w-4 h-4" />, group: 'Intelligence & Admin' },
  { key: 'assistant', label: 'Local Assistant', to: '/assistant', icon: <Bot className="w-4 h-4" />, group: 'Intelligence & Admin' },
  { key: 'communications', label: 'Communications', to: '/communications', icon: <MessageSquare className="w-4 h-4" />, group: 'Intelligence & Admin' },
  { key: 'settings', label: 'Settings & Data', to: '/settings', icon: <Settings className="w-4 h-4" />, group: 'Intelligence & Admin' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const {
    activeRole,
    setActiveRole,
    activeBranchId,
    setActiveBranch,
    branches,
    settings,
    toggleTheme,
    productSpecs,
    ingredientLots,
    batches,
    dealerOrders,
    qualityRecords,
  } = useSpiceMillStore();

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => canAccessModule(activeRole, item.key)),
    [activeRole]
  );

  const groups: NavItem['group'][] = ['Overview', 'Operations', 'Intelligence & Admin'];

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: { label: string; sub: string; to: string; type: string }[] = [];
    for (const s of productSpecs) {
      if (s.refCode.toLowerCase().includes(q) || s.sku.toLowerCase().includes(q) || s.blendLabel.toLowerCase().includes(q)) {
        results.push({ label: `${s.refCode} — ${s.blendLabel}`, sub: `${s.sku} • ${s.revisionId}`, to: `/products/${s.id}`, type: 'Spec' });
      }
    }
    for (const l of ingredientLots) {
      if (l.refCode.toLowerCase().includes(q) || l.ingredientLabel.toLowerCase().includes(q) || l.lotNumber.toLowerCase().includes(q)) {
        results.push({ label: `${l.refCode} — ${l.ingredientLabel}`, sub: `Lot ${l.lotNumber} • ${l.availableQty} ${l.unit}`, to: `/lots/${l.id}`, type: 'Lot' });
      }
    }
    for (const b of batches) {
      if (b.refCode.toLowerCase().includes(q) || b.blendLabel.toLowerCase().includes(q) || b.operator.toLowerCase().includes(q)) {
        results.push({ label: `${b.refCode} — ${b.blendLabel}`, sub: `${b.stage} • ${b.operator}`, to: `/batches/${b.id}`, type: 'Batch' });
      }
    }
    for (const o of dealerOrders) {
      if (o.refCode.toLowerCase().includes(q) || o.dealerName.toLowerCase().includes(q) || o.sku.toLowerCase().includes(q)) {
        results.push({ label: `${o.refCode} — ${o.dealerName}`, sub: `${o.orderQtyPacks} packs • ${o.status}`, to: `/orders/${o.id}`, type: 'Order' });
      }
    }
    return results.slice(0, 8);
  }, [globalQuery, productSpecs, ingredientLots, batches, dealerOrders]);

  const notifications = useMemo(() => {
    const items: { id: string; title: string; sub: string; to: string; tone: 'red' | 'amber' }[] = [];
    for (const l of ingredientLots) {
      if (l.archived) continue;
      const bucket = getExpiryBucket(l.expiryDate, settings.expiryWarningDays);
      if (bucket === 'expired') {
        items.push({ id: `exp_${l.id}`, title: `Expired lot: ${l.refCode}`, sub: `${l.ingredientLabel} (${l.expiryDate})`, to: `/lots/${l.id}`, tone: 'red' });
      } else if (bucket === 'expiring_soon') {
        items.push({ id: `soon_${l.id}`, title: `Expiring soon: ${l.refCode}`, sub: `${l.ingredientLabel} (${l.expiryDate})`, to: `/lots/${l.id}`, tone: 'amber' });
      }
    }
    for (const q of qualityRecords) {
      if (!q.archived && q.reviewStatus === 'pending') {
        items.push({ id: `qa_${q.id}`, title: `QA Review pending: ${q.refCode}`, sub: `${q.batchRefCode} • ${q.blendLabel}`, to: '/quality', tone: 'amber' });
      }
    }
    for (const o of dealerOrders) {
      if (!o.archived && isOrderOverdue(o)) {
        items.push({ id: `od_${o.id}`, title: `Overdue order: ${o.refCode}`, sub: `${o.dealerName} (due ${o.dueDate})`, to: `/orders/${o.id}`, tone: 'red' });
      }
    }
    return items;
  }, [ingredientLots, qualityRecords, dealerOrders, settings.expiryWarningDays]);

  const activeNav = NAV_ITEMS.find((n) =>
    n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-burgundy-900 text-ivory-100 select-none">
      {/* Brand header */}
      <div className={cn('flex items-center gap-2.5 px-3.5 py-4 border-b border-burgundy-800', collapsed && 'justify-center px-2')}>
        <BrandLogo size="sm" />
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white truncate font-display">
              {settings.companyName || BRAND.productName}
            </p>
            <p className="text-[10px] text-saffron-300 truncate">{BRAND.tagline}</p>
          </div>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Primary Navigation">
        {groups.map((grp) => {
          const items = visibleNav.filter((i) => i.group === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp}>
              {!collapsed && (
                <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-burgundy-300">
                  {grp}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors',
                        collapsed && 'justify-center',
                        isActive
                          ? 'bg-saffron-500 text-burgundy-950 font-semibold shadow-xs'
                          : 'text-ivory-200 hover:bg-burgundy-800 hover:text-white'
                      )
                    }
                  >
                    {item.icon}
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-burgundy-800 space-y-2">
        {!collapsed && (
          <div className="rounded-lg bg-burgundy-950/60 p-2 text-[10px] text-burgundy-200 leading-relaxed">
            <div className="flex items-center gap-1 font-semibold text-saffron-300 mb-0.5">
              <ShieldAlert className="w-3 h-3" /> Demo Session
            </div>
            {BRAND.poweredBy}
            <br />
            <a
              href={BRAND.website}
              target="_blank"
              rel="noreferrer"
              className="underline text-saffron-200 hover:text-white"
            >
              legendaryone.in
            </a>
          </div>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex w-full items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] text-burgundy-200 hover:bg-burgundy-800 hover:text-white cursor-pointer"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /> Collapse</>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-ivory-100 dark:bg-[#161114] text-stone-900 dark:text-ivory-50">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200 no-print',
          collapsed ? 'w-[68px]' : 'w-60'
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            {sidebarContent}
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-burgundy-800 text-ivory-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#20181c]/95 backdrop-blur border-b border-ivory-200 dark:border-stone-800 px-3 sm:px-5 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-stone-700 dark:text-ivory-100 hover:bg-ivory-200 dark:hover:bg-stone-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 truncate">
              <Link to="/" className="hover:text-burgundy-700 dark:hover:text-saffron-400 font-medium">
                LEO SpiceMill
              </Link>
              <span>/</span>
              <span className="font-semibold text-stone-800 dark:text-ivory-100 truncate">
                {activeNav?.label ?? 'Workspace'}
              </span>
            </div>
          </div>

          {/* Global search */}
          <div className="relative flex-1 max-w-xs md:max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Search SKU, lot, batch, order..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-ivory-300 dark:border-stone-700 bg-ivory-50 dark:bg-[#161114] focus:outline-none focus:ring-2 focus:ring-saffron-500/40"
            />
            {searchFocused && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-[#241b20] border border-ivory-300 dark:border-stone-700 rounded-xl shadow-xl overflow-hidden z-40">
                {searchResults.map((r) => (
                  <button
                    key={r.to}
                    type="button"
                    onMouseDown={() => {
                      navigate(r.to);
                      setGlobalQuery('');
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-ivory-100 dark:hover:bg-stone-800 flex items-center justify-between gap-2 border-b last:border-b-0 border-ivory-200/70 dark:border-stone-800 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-stone-900 dark:text-ivory-50 truncate">{r.label}</p>
                      <p className="text-[11px] text-stone-500 truncate">{r.sub}</p>
                    </div>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-burgundy-100 text-burgundy-800 dark:bg-burgundy-900/50 dark:text-burgundy-200 shrink-0">
                      {r.type}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Branch selector */}
            <div className="hidden md:flex items-center gap-1 bg-ivory-100 dark:bg-[#161114] border border-ivory-300 dark:border-stone-700 rounded-lg px-2 py-1">
              <Building2 className="w-3.5 h-3.5 text-burgundy-700 dark:text-saffron-400" />
              <select
                aria-label="Active branch"
                value={activeBranchId}
                onChange={(e) => setActiveBranch(e.target.value)}
                className="bg-transparent text-xs font-medium text-stone-800 dark:text-ivory-100 focus:outline-none cursor-pointer"
              >
                <option value="all">All Branches</option>
                {branches.filter((b) => b.active).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Demo Role switcher */}
            <select
              aria-label="Demo role switcher"
              title={BRAND.demoRoleNotice}
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as DemoRole)}
              className="hidden sm:block text-xs font-medium rounded-lg border border-saffron-300 dark:border-saffron-800 bg-saffron-50 dark:bg-saffron-900/30 text-saffron-900 dark:text-saffron-200 px-2 py-1.5 focus:outline-none cursor-pointer"
            >
              {Object.values(ROLE_DEFINITIONS).map((r) => (
                <option key={r.id} value={r.id}>
                  Role: {r.shortLabel}
                </option>
              ))}
            </select>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative p-2 rounded-lg text-stone-700 dark:text-ivory-100 hover:bg-ivory-200 dark:hover:bg-stone-800 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 max-w-[90vw] bg-white dark:bg-[#241b20] border border-ivory-300 dark:border-stone-700 rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-ivory-200 dark:border-stone-800 flex items-center justify-between">
                    <span className="text-xs font-semibold">Local Alerts ({notifications.length})</span>
                    <button onClick={() => setNotifOpen(false)} className="text-[11px] text-burgundy-700 dark:text-saffron-400 cursor-pointer">
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-ivory-200/70 dark:divide-stone-800">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-stone-500 text-center">No active alerts.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            navigate(n.to);
                            setNotifOpen(false);
                          }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-ivory-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <p className={cn('text-xs font-semibold', n.tone === 'red' ? 'text-red-700 dark:text-red-400' : 'text-saffron-700 dark:text-saffron-300')}>
                            {n.title}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400">{n.sub}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle light or dark mode"
              className="p-2 rounded-lg text-stone-700 dark:text-ivory-100 hover:bg-ivory-200 dark:hover:bg-stone-800 cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Subtle demo banner */}
        <div className="bg-saffron-50/90 dark:bg-saffron-950/30 border-b border-saffron-200/70 dark:border-saffron-900/50 px-4 py-1 text-[11px] text-saffron-900 dark:text-saffron-200 flex items-center justify-between gap-2 no-print">
          <span className="truncate">
            <strong>{BRAND.demoRoleNotice}</strong> — Active: {ROLE_DEFINITIONS[activeRole].label} • Scope: {activeBranchId === 'all' ? 'All Branches' : branches.find((b) => b.id === activeBranchId)?.name}
          </span>
          <span className="hidden sm:inline shrink-0 text-saffron-700 dark:text-saffron-400">
            Local browser storage • Synthetic demo data
          </span>
        </div>

        {/* Main view */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
      <ToastContainer />
    </div>
  );
}
