export const ROLE_LABELS = {
  owner: 'Owner / Manager',
  inventory_staff: 'Inventory Staff',
  receiving_personnel: 'Receiving Personnel',
  authorized_staff: 'Authorized Staff',
};

export const PERMISSION_LABELS = {
  'dashboard.view': 'View dashboard',
  'suppliers.view': 'View suppliers',
  'suppliers.manage': 'Create and update suppliers',
  'lumber.view': 'View lumber types',
  'lumber.manage': 'Create and update lumber types',
  'orders.view': 'View orders',
  'orders.manage': 'Create and update orders',
  'deliveries.view': 'View deliveries and history',
  'deliveries.create': 'Record incoming deliveries',
  'deliveries.void': 'Void a delivery with a reason',
  'reports.view': 'View and export reports',
  'users.manage': 'Manage user accounts',
  'settings.manage': 'Manage settings and units',
};

export const ASSIGNABLE_PERMISSIONS = Object.keys(PERMISSION_LABELS).filter(
  (key) => !['users.manage', 'settings.manage', 'deliveries.void'].includes(key)
);

export const ROLE_OPTIONS = Object.keys(ROLE_LABELS).map((value) => ({
  value,
  label: ROLE_LABELS[value],
}));

export const PERMISSION_DEPENDENCIES = {
  'suppliers.manage': ['suppliers.view'],
  'lumber.manage': ['lumber.view'],
  'orders.manage': ['orders.view'],
  'deliveries.create': ['deliveries.view', 'orders.view'],
};

export const ROLE_DEFAULT_PERMISSIONS = {
  owner: Object.keys(PERMISSION_LABELS),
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

export const STATUS_LABELS = {
  pending: 'Pending',
  partial: 'Partially received',
  shortage: 'Shortage',
  complete: 'Complete',
  completed: 'Completed',
  excess: 'Excess',
  active: 'Active',
  inactive: 'Inactive',
  voided: 'Voided',
  recorded: 'Recorded',
};

export const ORDER_STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'partial', label: 'Partially received' },
  { value: 'completed', label: 'Completed' },
  { value: 'excess', label: 'Excess' },
];

export const ITEM_STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'shortage', label: 'Shortage' },
  { value: 'complete', label: 'Complete' },
  { value: 'excess', label: 'Excess' },
];
