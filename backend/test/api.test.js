import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const dbPath = path.join(
  os.tmpdir(),
  `woodstock-test-${Date.now()}-${Math.random().toString(16).slice(2)}.db`
);
process.env.NODE_ENV = 'test';
process.env.DB_PATH = dbPath;
process.env.JWT_SECRET = 'test-secret-for-woodstock';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const { createApp } = await import('../src/app.js');
const { closeDb } = await import('../src/db/index.js');
const request = (await import('supertest')).default;

const app = createApp();

const state = {};
const auth = (token) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
});

afterAll(() => {
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(`${dbPath}${suffix}`)) fs.rmSync(`${dbPath}${suffix}`, { force: true });
  }
});

describe('WOODSTOCK acceptance tests', () => {
  it('reports setup is required before an owner exists', async () => {
    const response = await request(app).get('/api/setup/status');
    expect(response.status).toBe(200);
    expect(response.body.needsSetup).toBe(true);
  });

  it('creates the initial owner safely and blocks a second setup', async () => {
    const response = await request(app).post('/api/setup/owner').send({
      fullName: 'Test Owner',
      username: 'owner',
      password: 'OwnerPass#2026',
    });
    expect(response.status).toBe(201);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user.role).toBe('owner');
    state.ownerToken = response.body.token;
    state.ownerId = response.body.user.id;

    const second = await request(app).post('/api/setup/owner').send({
      fullName: 'Another Owner',
      username: 'owner2',
      password: 'OwnerPass#2026',
    });
    expect(second.status).toBe(409);
  });

  it('signs in the owner and rejects a wrong password', async () => {
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ username: 'owner', password: 'OwnerPass#2026' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ username: 'owner', password: 'wrong-password' });
    expect(bad.status).toBe(401);
  });

  it('blocks protected endpoints without a token', async () => {
    const response = await request(app).get('/api/suppliers');
    expect(response.status).toBe(401);
  });

  it('lets the owner create staff accounts', async () => {
    const inventory = await request(app)
      .post('/api/users')
      .set(auth(state.ownerToken))
      .send({
        fullName: 'Test Inventory',
        username: 'inventory',
        password: 'Inventory#2026',
        role: 'inventory_staff',
      });
    expect(inventory.status).toBe(201);
    state.inventoryId = inventory.body.user.id;

    const receiving = await request(app)
      .post('/api/users')
      .set(auth(state.ownerToken))
      .send({
        fullName: 'Test Receiving',
        username: 'receiving',
        password: 'Receiving#2026',
        role: 'receiving_personnel',
      });
    expect(receiving.status).toBe(201);
    state.receivingId = receiving.body.user.id;

    const authorized = await request(app)
      .post('/api/users')
      .set(auth(state.ownerToken))
      .send({
        fullName: 'Test Authorized',
        username: 'staff',
        password: 'StaffPass#2026',
        role: 'authorized_staff',
        permissions: ['dashboard.view', 'orders.view', 'users.manage'],
      });
    expect(authorized.status).toBe(201);
    expect(authorized.body.user.permissions).not.toContain('users.manage');
    state.staffId = authorized.body.user.id;

    for (const [key, username, password] of [
      ['inventory', 'inventory', 'Inventory#2026'],
      ['receiving', 'receiving', 'Receiving#2026'],
      ['staff', 'staff', 'StaffPass#2026'],
    ]) {
      const login = await request(app).post('/api/auth/login').send({ username, password });
      expect(login.status).toBe(200);
      state[`${key}Token`] = login.body.token;
    }
  });

  it('enforces least-privilege permissions on the backend', async () => {
    const receivingSuppliers = await request(app)
      .get('/api/suppliers')
      .set(auth(state.receivingToken));
    expect(receivingSuppliers.status).toBe(403);

    const receivingCreate = await request(app)
      .post('/api/suppliers')
      .set(auth(state.receivingToken))
      .send({ name: 'Not Allowed Supplier' });
    expect(receivingCreate.status).toBe(403);

    const inventoryUsers = await request(app)
      .get('/api/users')
      .set(auth(state.inventoryToken));
    expect(inventoryUsers.status).toBe(403);

    const staffUsers = await request(app).get('/api/users').set(auth(state.staffToken));
    expect(staffUsers.status).toBe(403);
  });

  it('creates, updates, searches, and deactivates suppliers without permanent deletion', async () => {
    const created = await request(app)
      .post('/api/suppliers')
      .set(auth(state.ownerToken))
      .send({
        name: 'Agusan Timber Supply',
        contactPerson: 'Contact A',
        phone: '0917-111-1111',
        address: 'Butuan City',
        notes: 'Demo',
      });
    expect(created.status).toBe(201);
    state.supplierId = created.body.supplier.id;

    const duplicate = await request(app)
      .post('/api/suppliers')
      .set(auth(state.ownerToken))
      .send({ name: 'agusan timber supply' });
    expect(duplicate.status).toBe(409);

    const updated = await request(app)
      .patch(`/api/suppliers/${state.supplierId}`)
      .set(auth(state.ownerToken))
      .send({ phone: '0917-222-2222' });
    expect(updated.status).toBe(200);
    expect(updated.body.supplier.phone).toBe('0917-222-2222');

    const second = await request(app)
      .post('/api/suppliers')
      .set(auth(state.ownerToken))
      .send({ name: 'Davao Hardwood Trading', contactPerson: 'Contact B' });
    expect(second.status).toBe(201);
    state.supplier2Id = second.body.supplier.id;

    const inactive = await request(app)
      .patch(`/api/suppliers/${state.supplier2Id}`)
      .set(auth(state.ownerToken))
      .send({ active: false });
    expect(inactive.status).toBe(200);
    expect(inactive.body.supplier.active).toBe(false);

    const search = await request(app)
      .get('/api/suppliers?q=davao&active=0')
      .set(auth(state.ownerToken));
    expect(search.status).toBe(200);
    expect(search.body.suppliers).toHaveLength(1);

    const reactivate = await request(app)
      .patch(`/api/suppliers/${state.supplier2Id}`)
      .set(auth(state.ownerToken))
      .send({ active: true });
    expect(reactivate.status).toBe(200);

    const missingName = await request(app)
      .post('/api/suppliers')
      .set(auth(state.ownerToken))
      .send({ phone: '0917' });
    expect(missingName.status).toBe(422);
    expect(missingName.body.error.details[0].field).toBe('name');
  });

  it('manages units and lumber types according to permissions', async () => {
    const units = await request(app).get('/api/units?active=1').set(auth(state.ownerToken));
    expect(units.status).toBe(200);
    expect(units.body.units.length).toBeGreaterThanOrEqual(5);
    state.units = Object.fromEntries(units.body.units.map((unit) => [unit.name, unit]));

    const mahogany = await request(app)
      .post('/api/lumber-types')
      .set(auth(state.ownerToken))
      .send({
        name: 'Mahogany',
        description: 'Demo lumber type',
        unitId: state.units['Board Feet'].id,
      });
    expect(mahogany.status).toBe(201);
    state.mahoganyId = mahogany.body.lumberType.id;

    const coco = await request(app)
      .post('/api/lumber-types')
      .set(auth(state.inventoryToken))
      .send({ name: 'Coco Lumber', unitId: state.units.Pieces.id });
    expect(coco.status).toBe(201);
    state.cocoId = coco.body.lumberType.id;

    const receivingCreate = await request(app)
      .post('/api/lumber-types')
      .set(auth(state.receivingToken))
      .send({ name: 'Not Allowed', unitId: state.units.Pieces.id });
    expect(receivingCreate.status).toBe(403);

    const search = await request(app)
      .get('/api/lumber-types?q=maho&active=1')
      .set(auth(state.ownerToken));
    expect(search.status).toBe(200);
    expect(search.body.lumberTypes).toHaveLength(1);
    expect(search.body.lumberTypes[0].unit.name).toBe('Board Feet');

    const gmelina = await request(app)
      .post('/api/lumber-types')
      .set(auth(state.ownerToken))
      .send({ name: 'Gmelina', unitId: state.units['Board Feet'].id });
    expect(gmelina.status).toBe(201);
    state.gmelinaId = gmelina.body.lumberType.id;
  });

  it('creates orders with multiple line items and keeps units separate', async () => {
    const created = await request(app)
      .post('/api/orders')
      .set(auth(state.ownerToken))
      .send({
        referenceNo: 'TEST-ORD-001',
        supplierId: state.supplierId,
        orderDate: '2026-01-05',
        expectedDate: '2026-01-12',
        notes: 'First test order',
        items: [
          { lumberTypeId: state.mahoganyId, quantity: 100 },
          { lumberTypeId: state.cocoId, quantity: 50 },
        ],
      });
    expect(created.status).toBe(201);
    expect(created.body.order.items).toHaveLength(2);
    expect(created.body.order.unitTotals).toHaveLength(2);
    expect(created.body.order.status).toBe('pending');
    state.order1Id = created.body.order.id;
    state.order1Items = created.body.order.items;

    const receivingView = await request(app)
      .get(`/api/orders/${state.order1Id}`)
      .set(auth(state.receivingToken));
    expect(receivingView.status).toBe(200);

    const receivingCreate = await request(app)
      .post('/api/orders')
      .set(auth(state.receivingToken))
      .send({
        referenceNo: 'TEST-ORD-BLOCKED',
        supplierId: state.supplierId,
        orderDate: '2026-01-05',
        items: [{ lumberTypeId: state.mahoganyId, quantity: 5 }],
      });
    expect(receivingCreate.status).toBe(403);

    const inventoryCreate = await request(app)
      .post('/api/orders')
      .set(auth(state.inventoryToken))
      .send({
        referenceNo: 'TEST-ORD-BLOCKED-2',
        supplierId: state.supplierId,
        orderDate: '2026-01-05',
        items: [{ lumberTypeId: state.mahoganyId, quantity: 5 }],
      });
    expect(inventoryCreate.status).toBe(403);

    const badQuantity = await request(app)
      .post('/api/orders')
      .set(auth(state.ownerToken))
      .send({
        supplierId: state.supplierId,
        orderDate: '2026-01-05',
        items: [{ lumberTypeId: state.mahoganyId, quantity: -1 }],
      });
    expect(badQuantity.status).toBe(422);
  });

  it('records a first partial delivery and compares quantities correctly', async () => {
    const response = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId: state.order1Id,
        deliveryDate: '2026-01-10',
        referenceNo: 'DR-001',
        idempotencyKey: 'idem-order1-first',
        items: [
          { orderItemId: state.order1Items[0].id, quantity: 100 },
          { orderItemId: state.order1Items[1].id, quantity: 30 },
        ],
      });
    expect(response.status).toBe(201);
    expect(response.body.delivery.orderStatus).toBe('partial');
    state.delivery1Id = response.body.delivery.id;

    const detail = await request(app)
      .get(`/api/orders/${state.order1Id}`)
      .set(auth(state.receivingToken));
    expect(detail.status).toBe(200);
    expect(detail.body.order.status).toBe('partial');

    const mahogany = detail.body.order.items.find(
      (item) => item.lumberTypeId === state.mahoganyId
    );
    const coco = detail.body.order.items.find((item) => item.lumberTypeId === state.cocoId);
    expect(mahogany.status).toBe('complete');
    expect(mahogany.receivedQty).toBe(100);
    expect(coco.status).toBe('shortage');
    expect(coco.receivedQty).toBe(30);
    expect(coco.remainingQty).toBe(20);
  });

  it('does not double-count an idempotent delivery retry', async () => {
    const retry = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId: state.order1Id,
        deliveryDate: '2026-01-10',
        referenceNo: 'DR-001',
        idempotencyKey: 'idem-order1-first',
        items: [
          { orderItemId: state.order1Items[0].id, quantity: 100 },
          { orderItemId: state.order1Items[1].id, quantity: 30 },
        ],
      });
    expect(retry.status).toBe(200);
    expect(retry.body.duplicate).toBe(true);

    const detail = await request(app)
      .get(`/api/orders/${state.order1Id}`)
      .set(auth(state.ownerToken));
    const coco = detail.body.order.items.find((item) => item.lumberTypeId === state.cocoId);
    expect(coco.receivedQty).toBe(30);
    expect(detail.body.order.deliveries).toHaveLength(1);
  });

  it('rejects negative and all-zero deliveries', async () => {
    const negative = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId: state.order1Id,
        deliveryDate: '2026-01-11',
        idempotencyKey: 'idem-negative',
        items: [{ orderItemId: state.order1Items[1].id, quantity: -5 }],
      });
    expect(negative.status).toBe(422);

    const zero = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId: state.order1Id,
        deliveryDate: '2026-01-11',
        idempotencyKey: 'idem-zero',
        items: [{ orderItemId: state.order1Items[1].id, quantity: 0 }],
      });
    expect(zero.status).toBe(422);
  });

  it('locks an order after a delivery exists', async () => {
    const response = await request(app)
      .patch(`/api/orders/${state.order1Id}`)
      .set(auth(state.ownerToken))
      .send({
        supplierId: state.supplierId,
        orderDate: '2026-01-05',
        items: [{ lumberTypeId: state.mahoganyId, quantity: 99 }],
      });
    expect(response.status).toBe(409);
  });

  it('completes an order when cumulative received quantity equals ordered quantity', async () => {
    const response = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId: state.order1Id,
        deliveryDate: '2026-01-15',
        referenceNo: 'DR-002',
        idempotencyKey: 'idem-order1-second',
        items: [{ orderItemId: state.order1Items[1].id, quantity: 20 }],
      });
    expect(response.status).toBe(201);
    expect(response.body.delivery.orderStatus).toBe('completed');
    state.delivery2Id = response.body.delivery.id;
  });

  it('detects an excess delivery and lets only an owner void it', async () => {
    const excess = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId: state.order1Id,
        deliveryDate: '2026-01-18',
        referenceNo: 'DR-003',
        idempotencyKey: 'idem-order1-excess',
        items: [{ orderItemId: state.order1Items[0].id, quantity: 5 }],
      });
    expect(excess.status).toBe(201);
    expect(excess.body.delivery.orderStatus).toBe('excess');
    state.excessDeliveryId = excess.body.delivery.id;

    const forbidden = await request(app)
      .post(`/api/deliveries/${state.excessDeliveryId}/void`)
      .set(auth(state.receivingToken))
      .send({ reason: 'Trying to void without permission.' });
    expect(forbidden.status).toBe(403);

    const voided = await request(app)
      .post(`/api/deliveries/${state.excessDeliveryId}/void`)
      .set(auth(state.ownerToken))
      .send({ reason: 'Correction: excess recorded against the wrong line.' });
    expect(voided.status).toBe(200);
    expect(voided.body.delivery.voided).toBe(true);

    const again = await request(app)
      .post(`/api/deliveries/${state.excessDeliveryId}/void`)
      .set(auth(state.ownerToken))
      .send({ reason: 'Duplicate void attempt.' });
    expect(again.status).toBe(409);

    const detail = await request(app)
      .get(`/api/orders/${state.order1Id}`)
      .set(auth(state.ownerToken));
    expect(detail.body.order.status).toBe('completed');

    const voidedHistory = await request(app)
      .get(`/api/deliveries/${state.excessDeliveryId}`)
      .set(auth(state.ownerToken));
    expect(voidedHistory.status).toBe(200);
    expect(voidedHistory.body.delivery.voided).toBe(true);
    expect(voidedHistory.body.delivery.voidReason).toContain('Correction');
  });

  it('adds multiple partial deliveries cumulatively', async () => {
    const order = await request(app)
      .post('/api/orders')
      .set(auth(state.ownerToken))
      .send({
        referenceNo: 'TEST-ORD-002',
        supplierId: state.supplierId,
        orderDate: '2026-02-01',
        items: [{ lumberTypeId: state.gmelinaId, quantity: 10 }],
      });
    expect(order.status).toBe(201);
    const orderId = order.body.order.id;
    const itemId = order.body.order.items[0].id;

    const first = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId,
        deliveryDate: '2026-02-02',
        idempotencyKey: 'idem-multi-1',
        items: [{ orderItemId: itemId, quantity: 4 }],
      });
    expect(first.status).toBe(201);
    expect(first.body.delivery.orderStatus).toBe('partial');

    const second = await request(app)
      .post('/api/deliveries')
      .set(auth(state.receivingToken))
      .send({
        orderId,
        deliveryDate: '2026-02-03',
        idempotencyKey: 'idem-multi-2',
        items: [{ orderItemId: itemId, quantity: 6 }],
      });
    expect(second.status).toBe(201);
    expect(second.body.delivery.orderStatus).toBe('completed');

    const detail = await request(app).get(`/api/orders/${orderId}`).set(auth(state.ownerToken));
    expect(detail.body.order.items[0].receivedQty).toBe(10);
    expect(detail.body.order.items[0].status).toBe('complete');
    expect(detail.body.order.deliveries).toHaveLength(2);
  });

  it('keeps deactivated suppliers and lumber types in historical records', async () => {
    const order = await request(app)
      .post('/api/orders')
      .set(auth(state.ownerToken))
      .send({
        referenceNo: 'TEST-ORD-HISTORY',
        supplierId: state.supplier2Id,
        orderDate: '2026-02-05',
        items: [{ lumberTypeId: state.gmelinaId, quantity: 8 }],
      });
    expect(order.status).toBe(201);

    await request(app)
      .patch(`/api/suppliers/${state.supplier2Id}`)
      .set(auth(state.ownerToken))
      .send({ active: false });
    await request(app)
      .patch(`/api/lumber-types/${state.gmelinaId}`)
      .set(auth(state.ownerToken))
      .send({ active: false });

    const detail = await request(app)
      .get(`/api/orders/${order.body.order.id}`)
      .set(auth(state.ownerToken));
    expect(detail.status).toBe(200);
    expect(detail.body.order.supplierName).toBe('Davao Hardwood Trading');
    expect(detail.body.order.supplierActive).toBe(false);
    expect(detail.body.order.items[0].lumberName).toBe('Gmelina');

    const blocked = await request(app)
      .post('/api/orders')
      .set(auth(state.ownerToken))
      .send({
        supplierId: state.supplier2Id,
        orderDate: '2026-02-06',
        items: [{ lumberTypeId: state.mahoganyId, quantity: 1 }],
      });
    expect(blocked.status).toBe(400);
  });

  it('filters delivery history by supplier, order reference, lumber type, and date', async () => {
    const bySupplier = await request(app)
      .get(`/api/deliveries?supplierId=${state.supplierId}`)
      .set(auth(state.ownerToken));
    expect(bySupplier.status).toBe(200);
    expect(bySupplier.body.deliveries.length).toBeGreaterThanOrEqual(3);

    const byReference = await request(app)
      .get('/api/deliveries?q=TEST-ORD-001')
      .set(auth(state.ownerToken));
    expect(byReference.status).toBe(200);
    expect(byReference.body.deliveries.length).toBeGreaterThanOrEqual(2);

    const byLumber = await request(app)
      .get(`/api/deliveries?lumberTypeId=${state.cocoId}`)
      .set(auth(state.ownerToken));
    expect(byLumber.status).toBe(200);
    expect(byLumber.body.deliveries.length).toBeGreaterThanOrEqual(1);

    const byDate = await request(app)
      .get('/api/deliveries?from=2026-01-01&to=2026-01-12')
      .set(auth(state.ownerToken));
    expect(byDate.status).toBe(200);
    expect(
      byDate.body.deliveries.every(
        (delivery) => delivery.deliveryDate >= '2026-01-01' && delivery.deliveryDate <= '2026-01-12'
      )
    ).toBe(true);

    const withVoided = await request(app)
      .get('/api/deliveries?includeVoided=true')
      .set(auth(state.ownerToken));
    expect(withVoided.status).toBe(200);
    expect(withVoided.body.deliveries.some((delivery) => delivery.voided)).toBe(true);
  });

  it('builds reports from saved records and applies filters', async () => {
    const comparison = await request(app)
      .get(`/api/reports/comparison?supplierId=${state.supplierId}`)
      .set(auth(state.ownerToken));
    expect(comparison.status).toBe(200);
    expect(comparison.body.rows.length).toBeGreaterThan(0);
    expect(comparison.body.columns.some((column) => column.key === 'unitLabel')).toBe(true);

    const shortage = await request(app)
      .get('/api/reports/comparison?status=shortage')
      .set(auth(state.ownerToken));
    expect(shortage.status).toBe(200);
    expect(shortage.body.rows.every((row) => row.status === 'shortage')).toBe(true);

    const pending = await request(app)
      .get('/api/reports/pending')
      .set(auth(state.ownerToken));
    expect(pending.status).toBe(200);
    expect(pending.body.rows.length).toBeGreaterThan(0);

    const discrepancies = await request(app)
      .get('/api/reports/discrepancies')
      .set(auth(state.ownerToken));
    expect(discrepancies.status).toBe(200);
    expect(
      discrepancies.body.rows.every((row) => ['shortage', 'excess'].includes(row.status))
    ).toBe(true);

    const summary = await request(app)
      .get('/api/reports/supplier-summary')
      .set(auth(state.ownerToken));
    expect(summary.status).toBe(200);
    expect(summary.body.rows.length).toBeGreaterThan(0);

    const ordersReport = await request(app)
      .get('/api/reports/orders?from=2026-01-01&to=2026-01-31')
      .set(auth(state.ownerToken));
    expect(ordersReport.status).toBe(200);
    expect(
      ordersReport.body.rows.every(
        (row) => row.orderDate >= '2026-01-01' && row.orderDate <= '2026-01-31'
      )
    ).toBe(true);

    const csv = await request(app)
      .get('/api/reports/orders?format=csv')
      .set(auth(state.ownerToken));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('Order Reference');

    const forbidden = await request(app)
      .get('/api/reports/orders')
      .set(auth(state.receivingToken));
    expect(forbidden.status).toBe(403);
  });

  it('derives dashboard figures from saved records', async () => {
    const response = await request(app)
      .get('/api/dashboard')
      .set(auth(state.ownerToken));
    expect(response.status).toBe(200);
    const { cards } = response.body;
    expect(cards.activeSuppliers).toBeGreaterThanOrEqual(1);
    expect(cards.totalOrders).toBeGreaterThanOrEqual(3);
    expect(cards.totalDeliveries).toBeGreaterThanOrEqual(3);
    expect(cards.completedOrders).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(response.body.recentOrders)).toBe(true);
    expect(Array.isArray(response.body.recentDeliveries)).toBe(true);
  });

  it('protects the last owner account and updates settings', async () => {
    const deactivateSelf = await request(app)
      .patch(`/api/users/${state.ownerId}`)
      .set(auth(state.ownerToken))
      .send({ active: false });
    expect(deactivateSelf.status).toBe(409);

    const demoteSelf = await request(app)
      .patch(`/api/users/${state.ownerId}`)
      .set(auth(state.ownerToken))
      .send({ role: 'authorized_staff' });
    expect(demoteSelf.status).toBe(409);

    const settings = await request(app)
      .get('/api/settings')
      .set(auth(state.receivingToken));
    expect(settings.status).toBe(200);
    expect(settings.body.settings.inventoryTrackingEnabled).toBe(false);

    const updateSettings = await request(app)
      .patch('/api/settings')
      .set(auth(state.ownerToken))
      .send({ companyName: 'WoodStock Demo Yard' });
    expect(updateSettings.status).toBe(200);
    expect(updateSettings.body.settings.companyName).toBe('WoodStock Demo Yard');

    const forbidden = await request(app)
      .patch('/api/settings')
      .set(auth(state.receivingToken))
      .send({ companyName: 'Not Allowed' });
    expect(forbidden.status).toBe(403);
  });

  it('allows staff to change their own password', async () => {
    const wrong = await request(app)
      .post('/api/auth/change-password')
      .set(auth(state.staffToken))
      .send({ currentPassword: 'wrong', newPassword: 'NewStaff#2026' });
    expect(wrong.status).toBe(400);

    const changed = await request(app)
      .post('/api/auth/change-password')
      .set(auth(state.staffToken))
      .send({ currentPassword: 'StaffPass#2026', newPassword: 'NewStaff#2026' });
    expect(changed.status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff', password: 'StaffPass#2026' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff', password: 'NewStaff#2026' });
    expect(newLogin.status).toBe(200);
  });

  it('rejects invalid usernames when changing the login username', async () => {
    const tooShort = await request(app)
      .post('/api/auth/change-username')
      .set(auth(state.staffToken))
      .send({ username: 'ab' });
    expect(tooShort.status).toBe(422);
    expect(tooShort.body.error.details[0].field).toBe('username');

    const badCharacters = await request(app)
      .post('/api/auth/change-username')
      .set(auth(state.staffToken))
      .send({ username: 'not a username!' });
    expect(badCharacters.status).toBe(422);
    expect(badCharacters.body.error.details[0].field).toBe('username');

    const missing = await request(app)
      .post('/api/auth/change-username')
      .set(auth(state.staffToken))
      .send({});
    expect(missing.status).toBe(422);
    expect(missing.body.error.details[0].field).toBe('username');

    const unauthenticated = await request(app)
      .post('/api/auth/change-username')
      .send({ username: 'newname' });
    expect(unauthenticated.status).toBe(401);
  });

  it('rejects a duplicate username when changing the login username', async () => {
    const duplicate = await request(app)
      .post('/api/auth/change-username')
      .set(auth(state.staffToken))
      .send({ username: 'owner' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.details[0].field).toBe('username');

    const caseVariant = await request(app)
      .post('/api/auth/change-username')
      .set(auth(state.staffToken))
      .send({ username: 'OWNER' });
    expect(caseVariant.status).toBe(409);
    expect(caseVariant.body.error.details[0].field).toBe('username');
  });

  it('changes the login username and signs in with it afterwards', async () => {
    const changed = await request(app)
      .post('/api/auth/change-username')
      .set(auth(state.staffToken))
      .send({ username: 'staff.renamed' });
    expect(changed.status).toBe(200);
    expect(changed.body.user.username).toBe('staff.renamed');
    expect(changed.body.user.fullName).toBe('Test Authorized');
    expect(changed.body.user.role).toBe('authorized_staff');

    const me = await request(app)
      .get('/api/auth/me')
      .set(auth(state.staffToken));
    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe('staff.renamed');

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff', password: 'NewStaff#2026' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'staff.renamed', password: 'NewStaff#2026' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.user.username).toBe('staff.renamed');

    const users = await request(app)
      .get('/api/users')
      .set(auth(state.ownerToken));
    const listed = users.body.users.find((item) => item.id === state.staffId);
    expect(listed.username).toBe('staff.renamed');
  });
});
