import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { canAccessModule, ROLE_DEFINITIONS } from './config/rbac';
import { useSpiceMillStore } from './store/useSpiceMillStore';
import type { ModuleKey } from './types/domain';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { IngredientLotsPage } from './pages/IngredientLotsPage';
import { LotDetailPage } from './pages/LotDetailPage';
import { BatchesPage } from './pages/BatchesPage';
import { BatchDetailPage } from './pages/BatchDetailPage';
import { QualityPackagingPage } from './pages/QualityPackagingPage';
import { DealerOrdersPage } from './pages/DealerOrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { CostsAccountsPage } from './pages/CostsAccountsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AssistantPage } from './pages/AssistantPage';
import { CommunicationsPage } from './pages/CommunicationsPage';
import { SettingsPage } from './pages/SettingsPage';

function RouteGuard({ module, children }: { module: ModuleKey; children: React.ReactNode }) {
  const activeRole = useSpiceMillStore((s) => s.activeRole);
  if (!canAccessModule(activeRole, module)) {
    return (
      <div className="spice-card p-8 max-w-lg mx-auto text-center space-y-2 mt-8">
        <div className="w-10 h-10 rounded-full bg-saffron-100 text-saffron-800 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <h2 className="text-base font-bold text-burgundy-900 dark:text-ivory-50">
          Module Restricted for Current Demo Role
        </h2>
        <p className="text-xs text-stone-500">
          Active role <strong>{ROLE_DEFINITIONS[activeRole].label}</strong> does not have access to the{' '}
          <strong>{module}</strong> module. Switch roles in the header bar to preview it (demo roles — not secure authentication).
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export default function App() {
  const theme = useSpiceMillStore((s) => s.settings.theme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<RouteGuard module="dashboard"><DashboardPage /></RouteGuard>} />
          <Route path="/products" element={<RouteGuard module="products"><ProductsPage /></RouteGuard>} />
          <Route path="/products/:id" element={<RouteGuard module="products"><ProductDetailPage /></RouteGuard>} />
          <Route path="/lots" element={<RouteGuard module="lots"><IngredientLotsPage /></RouteGuard>} />
          <Route path="/lots/:id" element={<RouteGuard module="lots"><LotDetailPage /></RouteGuard>} />
          <Route path="/batches" element={<RouteGuard module="batches"><BatchesPage /></RouteGuard>} />
          <Route path="/batches/:id" element={<RouteGuard module="batches"><BatchDetailPage /></RouteGuard>} />
          <Route path="/quality" element={<RouteGuard module="quality"><QualityPackagingPage /></RouteGuard>} />
          <Route path="/orders" element={<RouteGuard module="orders"><DealerOrdersPage /></RouteGuard>} />
          <Route path="/orders/:id" element={<RouteGuard module="orders"><OrderDetailPage /></RouteGuard>} />
          <Route path="/accounts" element={<RouteGuard module="accounts"><CostsAccountsPage /></RouteGuard>} />
          <Route path="/reports" element={<RouteGuard module="reports"><ReportsPage /></RouteGuard>} />
          <Route path="/assistant" element={<RouteGuard module="assistant"><AssistantPage /></RouteGuard>} />
          <Route path="/communications" element={<RouteGuard module="communications"><CommunicationsPage /></RouteGuard>} />
          <Route path="/settings" element={<RouteGuard module="settings"><SettingsPage /></RouteGuard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
