import { getDb } from './index.js';
import { createInitialOwner } from '../services/authService.js';
import { createUser } from '../services/usersService.js';
import { createSupplier } from '../services/suppliersService.js';
import { createLumberType } from '../services/lumberService.js';
import { createOrder } from '../services/ordersService.js';
import { createDelivery, voidDelivery } from '../services/deliveriesService.js';

const db = getDb();
const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;

if (existingUsers > 0) {
  console.log('Seed skipped: the database already contains users.');
  console.log('Use "npm run db:reset" first if you want to rebuild the demo data.');
  process.exit(0);
}

console.log('Creating demo data (clearly marked as demo only)...');

const ownerAuth = createInitialOwner({
  fullName: 'Demo Owner',
  username: 'owner',
  password: 'Woodstock#2026',
});
const owner = ownerAuth.user;

createUser({
  fullName: 'Demo Inventory Staff',
  username: 'inventory',
  password: 'Inventory#2026',
  role: 'inventory_staff',
});
const receiving = createUser({
  fullName: 'Demo Receiving Staff',
  username: 'receiving',
  password: 'Receiving#2026',
  role: 'receiving_personnel',
});
createUser({
  fullName: 'Demo Authorized Staff',
  username: 'staff',
  password: 'Staff#2026',
  role: 'authorized_staff',
});

const agusan = createSupplier({
  name: 'Agusan Timber Supply',
  contactPerson: 'Demo Contact A',
  phone: '0917-000-0001',
  address: 'Butuan City (demo address)',
  notes: 'Demo supplier record.',
});
const davao = createSupplier({
  name: 'Davao Hardwood Trading',
  contactPerson: 'Demo Contact B',
  phone: '0917-000-0002',
  address: 'Davao City (demo address)',
  notes: 'Demo supplier record.',
});
const surigao = createSupplier({
  name: 'Surigao Lumber Depot',
  contactPerson: 'Demo Contact C',
  phone: '0917-000-0003',
  address: 'Surigao City (demo address)',
  notes: 'Demo supplier record.',
});
const inactiveSupplier = createSupplier({
  name: 'Old Peak Sawmill',
  contactPerson: 'Demo Contact D',
  phone: '0917-000-0004',
  address: 'Demo address',
  notes: 'Demo inactive supplier record.',
});
const { updateSupplier } = await import('../services/suppliersService.js');
updateSupplier(inactiveSupplier.id, { active: false });

const units = Object.fromEntries(
  db.prepare('SELECT * FROM units').all().map((unit) => [unit.name, unit])
);

const mahogany = createLumberType({
  name: 'Mahogany',
  description: 'Demo lumber type. Confirm real categories with the client.',
  unitId: units['Board Feet'].id,
});
const coco = createLumberType({
  name: 'Coco Lumber',
  description: 'Demo lumber type. Confirm real categories with the client.',
  unitId: units.Pieces.id,
});
const gmelina = createLumberType({
  name: 'Gmelina',
  description: 'Demo lumber type. Confirm real categories with the client.',
  unitId: units['Board Feet'].id,
});
const yakal = createLumberType({
  name: 'Yakal',
  description: 'Demo lumber type. Confirm real categories with the client.',
  unitId: units.Pieces.id,
});
const plywood = createLumberType({
  name: 'Plywood',
  description: 'Demo lumber type. Confirm real categories with the client.',
  unitId: units.Pieces.id,
});

const today = new Date();
const daysAgo = (days) =>
  new Date(today.getTime() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const order1 = createOrder(
  {
    referenceNo: 'DEMO-ORD-001',
    supplierId: agusan.id,
    orderDate: daysAgo(20),
    expectedDate: daysAgo(12),
    notes: 'Demo order showing a partial delivery.',
    items: [
      { lumberTypeId: mahogany.id, quantity: 100 },
      { lumberTypeId: coco.id, quantity: 50 },
    ],
  },
  owner.id
);

createDelivery(
  {
    orderId: order1.id,
    deliveryDate: daysAgo(14),
    referenceNo: 'DR-1001',
    notes: 'Demo partial delivery.',
    idempotencyKey: 'demo-delivery-001',
    items: [
      { orderItemId: order1.items[0].id, quantity: 100 },
      { orderItemId: order1.items[1].id, quantity: 30 },
    ],
  },
  receiving.id
);

const order2 = createOrder(
  {
    referenceNo: 'DEMO-ORD-002',
    supplierId: davao.id,
    orderDate: daysAgo(18),
    expectedDate: daysAgo(9),
    notes: 'Demo order completed in two deliveries.',
    items: [
      { lumberTypeId: gmelina.id, quantity: 80 },
      { lumberTypeId: plywood.id, quantity: 20 },
    ],
  },
  owner.id
);

createDelivery(
  {
    orderId: order2.id,
    deliveryDate: daysAgo(10),
    referenceNo: 'DR-1002',
    notes: 'Demo first partial delivery.',
    idempotencyKey: 'demo-delivery-002',
    items: [{ orderItemId: order2.items[0].id, quantity: 40 }],
  },
  receiving.id
);

createDelivery(
  {
    orderId: order2.id,
    deliveryDate: daysAgo(6),
    referenceNo: 'DR-1003',
    notes: 'Demo second delivery completes the order.',
    idempotencyKey: 'demo-delivery-003',
    items: [
      { orderItemId: order2.items[0].id, quantity: 40 },
      { orderItemId: order2.items[1].id, quantity: 20 },
    ],
  },
  receiving.id
);

const order3 = createOrder(
  {
    referenceNo: 'DEMO-ORD-003',
    supplierId: agusan.id,
    orderDate: daysAgo(15),
    expectedDate: daysAgo(8),
    notes: 'Demo order showing an excess delivery.',
    items: [{ lumberTypeId: yakal.id, quantity: 40 }],
  },
  owner.id
);

createDelivery(
  {
    orderId: order3.id,
    deliveryDate: daysAgo(7),
    referenceNo: 'DR-1004',
    notes: 'Demo excess delivery (45 received against 40 ordered).',
    idempotencyKey: 'demo-delivery-004',
    items: [{ orderItemId: order3.items[0].id, quantity: 45 }],
  },
  receiving.id
);

createOrder(
  {
    referenceNo: 'DEMO-ORD-004',
    supplierId: surigao.id,
    orderDate: daysAgo(4),
    expectedDate: daysAgo(-3),
    notes: 'Demo pending order with no delivery yet.',
    items: [{ lumberTypeId: mahogany.id, quantity: 60 }],
  },
  owner.id
);

const order5 = createOrder(
  {
    referenceNo: 'DEMO-ORD-005',
    supplierId: davao.id,
    orderDate: daysAgo(12),
    notes: 'Demo order with one voided delivery for correction history.',
    items: [{ lumberTypeId: mahogany.id, quantity: 30 }],
  },
  owner.id
);

const voided = createDelivery(
  {
    orderId: order5.id,
    deliveryDate: daysAgo(5),
    referenceNo: 'DR-1005',
    notes: 'Demo delivery voided because the reference was wrong.',
    idempotencyKey: 'demo-delivery-005',
    items: [{ orderItemId: order5.items[0].id, quantity: 30 }],
  },
  receiving.id
);
voidDelivery(voided.delivery.id, owner.id, 'Demo correction: delivery note reference was entered incorrectly.');

createOrder(
  {
    referenceNo: 'DEMO-ORD-006',
    supplierId: agusan.id,
    orderDate: daysAgo(2),
    notes: 'Demo recently created pending order.',
    items: [
      { lumberTypeId: gmelina.id, quantity: 25 },
      { lumberTypeId: coco.id, quantity: 10 },
    ],
  },
  owner.id
);

console.log('');
console.log('Demo data created. These accounts are for demonstration only:');
console.log('  owner      / Woodstock#2026   (Owner / Manager)');
console.log('  inventory  / Inventory#2026   (Inventory Staff)');
console.log('  receiving  / Receiving#2026   (Receiving Personnel)');
console.log('  staff      / Staff#2026       (Authorized Staff)');
console.log('');
console.log('Change or remove these demo accounts before any real deployment.');
