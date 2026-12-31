import type { DemoRole, ModuleKey, PermissionAction } from '../types/domain';

export interface RoleDefinition {
  id: DemoRole;
  label: string;
  shortLabel: string;
  description: string;
  allowedModules: ModuleKey[];
  permissions: Record<ModuleKey, PermissionAction[]>;
}

const ALL_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'approve',
  'review',
  'archive',
  'export',
  'configure',
];

const ALL_MODULES: ModuleKey[] = [
  'dashboard',
  'products',
  'lots',
  'batches',
  'quality',
  'orders',
  'accounts',
  'reports',
  'assistant',
  'communications',
  'settings',
];

export const ROLE_DEFINITIONS: Record<DemoRole, RoleDefinition> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Full access across all branches, settings, approvals, and demo data controls.',
    allowedModules: ALL_MODULES,
    permissions: Object.fromEntries(ALL_MODULES.map((m) => [m, ALL_ACTIONS])) as Record<
      ModuleKey,
      PermissionAction[]
    >,
  },
  business_admin: {
    id: 'business_admin',
    label: 'Business Admin',
    shortLabel: 'Bus. Admin',
    description: 'Manages operations, reviews, financials, reports, and business settings.',
    allowedModules: ALL_MODULES,
    permissions: {
      dashboard: ['view', 'export'],
      products: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      lots: ['view', 'create', 'edit', 'review', 'archive', 'export'],
      batches: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
      quality: ['view', 'create', 'edit', 'approve', 'review', 'export'],
      orders: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
      accounts: ['view', 'create', 'edit', 'approve', 'export'],
      reports: ['view', 'export'],
      assistant: ['view'],
      communications: ['view', 'create', 'edit'],
      settings: ['view', 'configure'],
    },
  },
  factory_manager: {
    id: 'factory_manager',
    label: 'Factory Manager',
    shortLabel: 'Factory Mgr',
    description: 'Oversees production batches, spec approvals, QA handoffs, and branch performance.',
    allowedModules: [
      'dashboard',
      'products',
      'lots',
      'batches',
      'quality',
      'orders',
      'accounts',
      'reports',
      'assistant',
      'communications',
    ],
    permissions: {
      dashboard: ['view', 'export'],
      products: ['view', 'create', 'edit', 'approve', 'export'],
      lots: ['view', 'create', 'edit', 'review', 'export'],
      batches: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
      quality: ['view', 'approve', 'review', 'export'],
      orders: ['view', 'approve', 'export'],
      accounts: ['view', 'export'],
      reports: ['view', 'export'],
      assistant: ['view'],
      communications: ['view', 'create', 'edit'],
      settings: [],
    },
  },
  product_registrar: {
    id: 'product_registrar',
    label: 'Product Registrar',
    shortLabel: 'Registrar',
    description: 'Maintains spice blend specification metadata and revision history.',
    allowedModules: ['dashboard', 'products', 'lots', 'reports', 'assistant'],
    permissions: {
      dashboard: ['view'],
      products: ['view', 'create', 'edit', 'archive', 'export'],
      lots: ['view'],
      batches: [],
      quality: [],
      orders: [],
      accounts: [],
      reports: ['view', 'export'],
      assistant: ['view'],
      communications: [],
      settings: [],
    },
  },
  purchasing_clerk: {
    id: 'purchasing_clerk',
    label: 'Purchasing Clerk',
    shortLabel: 'Purchasing',
    description: 'Logs incoming ingredient lots, supplier references, expiry dates, and dues.',
    allowedModules: ['dashboard', 'lots', 'accounts', 'reports', 'assistant', 'communications'],
    permissions: {
      dashboard: ['view'],
      products: ['view'],
      lots: ['view', 'create', 'edit', 'export'],
      batches: [],
      quality: [],
      orders: [],
      accounts: ['view', 'create', 'edit', 'export'],
      reports: ['view', 'export'],
      assistant: ['view'],
      communications: ['view', 'create'],
      settings: [],
    },
  },
  production_recorder: {
    id: 'production_recorder',
    label: 'Production Recorder',
    shortLabel: 'Prod. Recorder',
    description: 'Creates batch records, issues reserved lots, and logs output reconciliation.',
    allowedModules: ['dashboard', 'products', 'lots', 'batches', 'quality', 'assistant'],
    permissions: {
      dashboard: ['view'],
      products: ['view'],
      lots: ['view', 'edit'],
      batches: ['view', 'create', 'edit', 'export'],
      quality: ['view'],
      orders: [],
      accounts: [],
      reports: [],
      assistant: ['view'],
      communications: [],
      settings: [],
    },
  },
  quality_reviewer: {
    id: 'quality_reviewer',
    label: 'Quality Reviewer',
    shortLabel: 'QA Reviewer',
    description: 'Reviews documented batch outputs, enters dispositions, and reconciles packs.',
    allowedModules: ['dashboard', 'products', 'lots', 'batches', 'quality', 'reports', 'assistant'],
    permissions: {
      dashboard: ['view'],
      products: ['view'],
      lots: ['view', 'review'],
      batches: ['view', 'review'],
      quality: ['view', 'create', 'edit', 'approve', 'review', 'export'],
      orders: [],
      accounts: [],
      reports: ['view', 'export'],
      assistant: ['view'],
      communications: [],
      settings: [],
    },
  },
  dispatcher: {
    id: 'dispatcher',
    label: 'Dispatcher',
    shortLabel: 'Dispatcher',
    description: 'Allocates accepted packed lots to dealer orders, dispatches, and logs returns.',
    allowedModules: ['dashboard', 'quality', 'orders', 'accounts', 'reports', 'assistant', 'communications'],
    permissions: {
      dashboard: ['view'],
      products: ['view'],
      lots: [],
      batches: ['view'],
      quality: ['view'],
      orders: ['view', 'create', 'edit', 'approve', 'export'],
      accounts: ['view', 'create', 'edit'],
      reports: ['view', 'export'],
      assistant: ['view'],
      communications: ['view', 'create', 'edit'],
      settings: [],
    },
  },
  employee: {
    id: 'employee',
    label: 'Employee (Read-Only)',
    shortLabel: 'Employee',
    description: 'Read-only access to assigned operational views without edits or exports.',
    allowedModules: ['dashboard', 'products', 'lots', 'batches', 'quality', 'orders', 'assistant'],
    permissions: {
      dashboard: ['view'],
      products: ['view'],
      lots: ['view'],
      batches: ['view'],
      quality: ['view'],
      orders: ['view'],
      accounts: [],
      reports: [],
      assistant: ['view'],
      communications: [],
      settings: [],
    },
  },
};

export function hasPermission(
  role: DemoRole,
  module: ModuleKey,
  action: PermissionAction
): boolean {
  const def = ROLE_DEFINITIONS[role];
  if (!def) return false;
  return def.permissions[module]?.includes(action) ?? false;
}

export function canAccessModule(role: DemoRole, module: ModuleKey): boolean {
  const def = ROLE_DEFINITIONS[role];
  if (!def) return false;
  return def.allowedModules.includes(module);
}
