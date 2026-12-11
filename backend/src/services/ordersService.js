import { getDb, transaction } from '../db/index.js';
import { badRequest, conflict, notFound } from '../lib/httpError.js';
import { fromMilli, quantityStatus, toMilli } from '../lib/quantities.js';

export function deriveOrderStatus({ itemCount, receivedTotal, underCount, overCount }) {
  if (!itemCount || receivedTotal <= 0) return 'pending';
  if (underCount > 0) return 'partial';
  if (overCount > 0) return 'excess';
  return 'completed';
}

function mapOrderListRow(row) {
  const status = deriveOrderStatus({
    itemCount: row.item_count,
    receivedTotal: row.received_total,
    underCount: row.under_count,
    overCount: row.over_count,
  });
  return {
    id: row.id,
    referenceNo: row.reference_no,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    supplierActive: Boolean(row.supplier_active),
    orderDate: row.order_date,
    expectedDate: row.expected_date,
    notes: row.notes,
    itemCount: row.item_count,
    deliveryCount: row.delivery_count,
    status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const ORDER_LIST_SELECT = `
  SELECT o.*, s.name AS supplier_name, s.active AS supplier_active,
    (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
    (SELECT COUNT(*) FROM deliveries d WHERE d.order_id = o.id) AS delivery_count,
    (SELECT COALESCE(SUM(r.received_milli), 0)
       FROM order_item_received r JOIN order_items oi ON oi.id = r.order_item_id
       WHERE oi.order_id = o.id) AS received_total,
    (SELECT COUNT(*) FROM order_item_received r JOIN order_items oi ON oi.id = r.order_item_id
       WHERE oi.order_id = o.id AND r.received_milli < r.ordered_milli) AS under_count,
    (SELECT COUNT(*) FROM order_item_received r JOIN order_items oi ON oi.id = r.order_item_id
       WHERE oi.order_id = o.id AND r.received_milli > r.ordered_milli) AS over_count
  FROM orders o
  JOIN suppliers s ON s.id = o.supplier_id
`;

export function listOrders({ q, supplierId, status = 'all', from, to } = {}) {
  const conditions = [];
  const params = [];
  if (q) {
    conditions.push('(o.reference_no LIKE ? OR s.name LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (supplierId) {
    conditions.push('o.supplier_id = ?');
    params.push(supplierId);
  }
  if (from) {
    conditions.push('o.order_date >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('o.order_date <= ?');
    params.push(to);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = getDb()
    .prepare(`${ORDER_LIST_SELECT} ${where} ORDER BY o.order_date DESC, o.id DESC`)
    .all(...params)
    .map(mapOrderListRow);

  if (status === 'all') return rows;
  return rows.filter((row) => row.status === status);
}

export function getOrderDetail(id) {
  const db = getDb();
  const order = db.prepare(`${ORDER_LIST_SELECT} WHERE o.id = ?`).get(id);
  if (!order) throw notFound('Order not found.');

  const creator = db
    .prepare(
      `SELECT u.full_name FROM orders o JOIN users u ON u.id = o.created_by WHERE o.id = ?`
    )
    .get(id);

  const items = db
    .prepare(
      `SELECT oi.*, r.ordered_milli, r.received_milli
       FROM order_items oi
       JOIN order_item_received r ON r.order_item_id = oi.id
       WHERE oi.order_id = ?
       ORDER BY oi.id`
    )
    .all(id)
    .map((item) => ({
      id: item.id,
      lumberTypeId: item.lumber_type_id,
      lumberName: item.lumber_name,
      unitId: item.unit_id,
      unitLabel: item.unit_label,
      orderedQty: fromMilli(item.ordered_milli),
      receivedQty: fromMilli(item.received_milli),
      remainingQty: fromMilli(item.ordered_milli - item.received_milli),
      orderedMilli: item.ordered_milli,
      receivedMilli: item.received_milli,
      status: quantityStatus(item.ordered_milli, item.received_milli),
    }));

  const unitTotalsMap = new Map();
  for (const item of items) {
    const current = unitTotalsMap.get(item.unitLabel) || {
      unitLabel: item.unitLabel,
      orderedQty: 0,
      receivedQty: 0,
      itemCount: 0,
    };
    current.orderedQty += item.orderedQty;
    current.receivedQty += item.receivedQty;
    current.itemCount += 1;
    unitTotalsMap.set(item.unitLabel, current);
  }

  const deliveries = db
    .prepare(
      `SELECT d.*, u.full_name AS received_by_name, vu.full_name AS voided_by_name
       FROM deliveries d
       JOIN users u ON u.id = d.received_by
       LEFT JOIN users vu ON vu.id = d.voided_by
       WHERE d.order_id = ?
       ORDER BY d.delivery_date DESC, d.id DESC`
    )
    .all(id)
    .map((delivery) => ({
      id: delivery.id,
      deliveryDate: delivery.delivery_date,
      referenceNo: delivery.reference_no,
      notes: delivery.notes,
      receivedByName: delivery.received_by_name,
      voided: Boolean(delivery.voided_at),
      voidedAt: delivery.voided_at,
      voidedByName: delivery.voided_by_name,
      voidReason: delivery.void_reason,
      createdAt: delivery.created_at,
    }));

  const listRow = mapOrderListRow(order);

  return {
    ...listRow,
    notes: order.notes,
    createdByName: creator?.full_name || null,
    items,
    unitTotals: [...unitTotalsMap.values()],
    deliveries,
    canEdit: deliveries.length === 0,
  };
}

function assertReferenceAvailable(db, referenceNo, ignoreId = null) {
  const row = db
    .prepare('SELECT id FROM orders WHERE reference_no = ? COLLATE NOCASE')
    .get(referenceNo);
  if (row && row.id !== ignoreId) {
    throw conflict('That order reference number is already in use.', [
      { field: 'referenceNo', message: 'That order reference number is already in use.' },
    ]);
  }
}

function generateReference(db, orderDate) {
  const compact = orderDate.replaceAll('-', '');
  let sequence = 1;
  while (sequence < 10000) {
    const reference = `ORD-${compact}-${String(sequence).padStart(3, '0')}`;
    const exists = db
      .prepare('SELECT 1 FROM orders WHERE reference_no = ?')
      .get(reference);
    if (!exists) return reference;
    sequence += 1;
  }
  return `ORD-${compact}-${Date.now()}`;
}

function prepareItems(db, items, { allowedInactiveIds = new Set() } = {}) {
  const prepared = [];
  for (const item of items) {
    const lumber = db
      .prepare(
        `SELECT l.*, u.name AS unit_name
         FROM lumber_types l JOIN units u ON u.id = l.unit_id
         WHERE l.id = ?`
      )
      .get(item.lumberTypeId);
    if (!lumber) {
      throw badRequest('One of the selected lumber types no longer exists.', [
        { field: 'items', message: `Lumber type #${item.lumberTypeId} was not found.` },
      ]);
    }
    if (!lumber.active && !allowedInactiveIds.has(lumber.id)) {
      throw badRequest(`"${lumber.name}" is inactive and cannot be added to an order.`, [
        { field: 'items', message: `"${lumber.name}" is inactive.` },
      ]);
    }
    const quantityMilli = toMilli(item.quantity);
    if (quantityMilli === null || quantityMilli <= 0) {
      throw badRequest('Ordered quantities must be greater than zero.', [
        { field: 'items', message: 'Enter a quantity greater than zero.' },
      ]);
    }
    prepared.push({
      lumberTypeId: lumber.id,
      lumberName: lumber.name,
      unitId: lumber.unit_id,
      unitLabel: lumber.unit_name,
      quantityMilli,
    });
  }
  return prepared;
}

function insertItems(db, orderId, items) {
  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO order_items
      (order_id, lumber_type_id, lumber_name, unit_id, unit_label, quantity_milli, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const item of items) {
    insert.run(
      orderId,
      item.lumberTypeId,
      item.lumberName,
      item.unitId,
      item.unitLabel,
      item.quantityMilli,
      now
    );
  }
}

export function createOrder(data, userId) {
  return transaction((db) => {
    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(data.supplierId);
    if (!supplier) {
      throw badRequest('Choose a valid supplier.', [
        { field: 'supplierId', message: 'Choose a valid supplier.' },
      ]);
    }
    if (!supplier.active) {
      throw badRequest('The selected supplier is inactive. Choose an active supplier.', [
        { field: 'supplierId', message: 'The selected supplier is inactive.' },
      ]);
    }

    const referenceNo = data.referenceNo?.trim() || generateReference(db, data.orderDate);
    assertReferenceAvailable(db, referenceNo);
    const items = prepareItems(db, data.items);

    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO orders
          (reference_no, supplier_id, order_date, expected_date, notes, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        referenceNo,
        data.supplierId,
        data.orderDate,
        data.expectedDate ?? null,
        data.notes ?? null,
        userId,
        now,
        now
      );

    insertItems(db, Number(result.lastInsertRowid), items);
    return getOrderDetail(Number(result.lastInsertRowid));
  });
}

export function updateOrder(id, data) {
  return transaction((db) => {
    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    if (!existing) throw notFound('Order not found.');

    const deliveryCount = db
      .prepare('SELECT COUNT(*) AS count FROM deliveries WHERE order_id = ?')
      .get(id).count;
    if (deliveryCount > 0) {
      throw conflict(
        'This order already has delivery records and cannot be edited. Void the deliveries first if a correction is required.'
      );
    }

    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(data.supplierId);
    if (!supplier) {
      throw badRequest('Choose a valid supplier.', [
        { field: 'supplierId', message: 'Choose a valid supplier.' },
      ]);
    }
    if (!supplier.active && supplier.id !== existing.supplier_id) {
      throw badRequest('Choose an active supplier.', [
        { field: 'supplierId', message: 'Choose an active supplier.' },
      ]);
    }

    const referenceNo = data.referenceNo?.trim() || existing.reference_no;
    assertReferenceAvailable(db, referenceNo, id);
    const existingLumberIds = new Set(
      db
        .prepare('SELECT lumber_type_id FROM order_items WHERE order_id = ?')
        .all(id)
        .map((row) => row.lumber_type_id)
    );
    const items = prepareItems(db, data.items, { allowedInactiveIds: existingLumberIds });

    db.prepare(
      `UPDATE orders
       SET reference_no = ?, supplier_id = ?, order_date = ?, expected_date = ?, notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      referenceNo,
      data.supplierId,
      data.orderDate,
      data.expectedDate ?? null,
      data.notes ?? null,
      new Date().toISOString(),
      id
    );

    db.prepare('DELETE FROM order_items WHERE order_id = ?').run(id);
    insertItems(db, id, items);
    return getOrderDetail(id);
  });
}

export function getOrderStatus(id) {
  const row = getDb().prepare(`${ORDER_LIST_SELECT} WHERE o.id = ?`).get(id);
  if (!row) throw notFound('Order not found.');
  return mapOrderListRow(row).status;
}
