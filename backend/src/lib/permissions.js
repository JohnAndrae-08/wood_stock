export const PERMISSIONS = {
  'dashboard.view': 'View dashboard',
  'suppliers.view': 'View suppliers',
  'suppliers.manage': 'Create and update suppliers',
  'lumber.view': 'View lumber types',
  'lumber.manage': 'Create and update lumber types',
  'orders.view': 'View orders',
  'orders.manage': 'Create and update orders',
  'deliveries.view': 'View incoming deliveries and history',
  'deliveries.create': 'Record incoming deliveries',
  'deliveries.void': 'Void a delivery with a reason',
  'reports.view': 'View and export reports',
  'users.manage': 'Manage user accounts',
  'settings.manage': 'Manage settings and units',
};

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS);

export const ROLE_LABELS = {
  owner: 'Owner / Manager',
  inventory_staff: 'Inventory Staff',
  receiving_personnel: 'Receiving Personnel',
  authorized_staff: 'Authorized Staff',
};

export const ROLE_DEFAULT_PERMISSIONS = {
  owner: ALL_PERMISSIONS,
  inventory_staff: [
    'dashboard.view',
    'suppliers.view',
    'lumber.view',
    'lumber.manage',
    'orders.view',
    'deliveries.view',
    'reports.view',
  ],
  receiving_personnel: [
    'dashboard.view',
    'orders.view',
    'deliveries.view',
    'deliveries.create',
  ],
  authorized_staff: [
    'dashboard.view',
    'suppliers.view',
    'lumber.view',
    'orders.view',
    'deliveries.view',
    'reports.view',
  ],
};

const OWNER_ONLY_PERMISSIONS = new Set(['users.manage', 'settings.manage', 'deliveries.void']);

const PERMISSION_DEPENDENCIES = {
  'suppliers.manage': ['suppliers.view'],
  'lumber.manage': ['lumber.view'],
  'orders.manage': ['orders.view'],
  'deliveries.create': ['deliveries.view', 'orders.view'],
};

export function defaultPermissions(role) {
  return [...(ROLE_DEFAULT_PERMISSIONS[role] || [])];
}

function withDependencies(permissions) {
  const expanded = new Set(permissions);
  for (const permission of [...expanded]) {
    for (const dependency of PERMISSION_DEPENDENCIES[permission] || []) {
      expanded.add(dependency);
    }
  }
  return [...expanded];
}

export function normalizePermissions(role, requested) {
  if (role === 'owner') return [...ALL_PERMISSIONS];
  const defaults = defaultPermissions(role);
  if (role !== 'authorized_staff') return defaults;

  const allowed = new Set(ALL_PERMISSIONS.filter((key) => !OWNER_ONLY_PERMISSIONS.has(key)));
  const list = Array.isArray(requested) ? requested : defaults;
  return withDependencies([...new Set(list)].filter((key) => allowed.has(key)));
}

export function serializePermissions(permissions) {
  return JSON.stringify(permissions);
}

export function parsePermissions(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
