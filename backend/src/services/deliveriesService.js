import { getDb, transaction } from '../db/index.js';
import { badRequest, conflict, notFound } from '../lib/httpError.js';
import { fromMilli, quantityStatus, toMilli } from '../lib/quantities.js';
import { getOrderStatus } from './ordersService.js';

function mapDeliveryListRow(row, orderStatus) {
  return {
    id: row.id,
    orderId: row.order_id,
    orderReference: row.order_reference,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    deliveryDate: row.delivery_date,
    referenceNo: row.reference_no,
    notes: row.notes,
    receivedById: row.received_by,
    receivedByName: row.received_by_name,
    lineCount: row.line_count,
    createdAt: row.created_at,
    voided: Boolean(row.voided_at),
    voidedAt: row.voided_at,
    voidedByName: row.voided_by_name,
    voidReason: row.void_reason,
    orderStatus,
  };
}

const DELIVERY_LIST_SELECT = `
  SELECT d.*, o.reference_no AS order_reference, o.supplier_id,
    s.name AS supplier_name, u.full_name AS received_by_name, vu.full_name AS voided_by_name,
    (SELECT COUNT(*) FROM delivery_items di WHERE di.delivery_id = d.id) AS line_count
  FROM deliveries d
  JOIN orders o ON o.id = d.order_id
  JOIN suppliers s ON s.id = o.supplier_id
  JOIN users u ON u.id = d.received_by
  LEFT JOIN users vu ON vu.id = d.voided_by
`;

export function listDeliveries({
  q,
  supplierId,
  lumberTypeId,
  from,
  to,
  includeVoided = false,
} = {}) {
  const conditions = [];
  const params = [];
  if (!includeVoided) conditions.push('d.voided_at IS NULL');
  if (q) {
    conditions.push('(o.reference_no LIKE ? OR d.reference_no LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (supplierId) {
    conditions.push('o.supplier_id = ?');
    params.push(supplierId);
  }
  if (lumberTypeId) {
    conditions.push(
      'EXISTS (SELECT 1 FROM delivery_items di JOIN order_items oi ON oi.id = di.order_item_id WHERE di.delivery_id = d.id AND oi.lumber_type_id = ?)'
    );
    params.push(lumberTypeId);
  }
  if (from) {
    conditions.push('d.delivery_date >= ?');
    params.push(from);
  }
  if (to) {
    conditions.push('d.delivery_date <= ?');
    params.push(to);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = getDb()
    .prepare(`${DELIVERY_LIST_SELECT} ${where} ORDER BY d.delivery_date DESC, d.id DESC`)
    .all(...params);

  const statusCache = new Map();
  return rows.map((row) => {
    if (!statusCache.has(row.order_id)) {
      statusCache.set(row.order_id, getOrderStatus(row.order_id));
    }
    return mapDeliveryListRow(row, statusCache.get(row.order_id));
  });
}

export function getDeliveryDetail(id) {
  const db = getDb();
  const row = db.prepare(`${DELIVERY_LIST_SELECT} WHERE d.id = ?`).get(id);
  if (!row) throw notFound('Delivery not found.');

  const items = db
    .prepare(
      `SELECT di.*, oi.lumber_name, oi.unit_label, oi.quantity_milli AS ordered_milli,
        (SELECT COALESCE(SUM(di2.quantity_milli), 0)
           FROM delivery_items di2
           JOIN deliveries d2 ON d2.id = di2.delivery_id
           WHERE di2.order_item_id = oi.id AND d2.voided_at IS NULL) AS received_milli
       FROM delivery_items di
       JOIN order_items oi ON oi.id = di.order_item_id
       WHERE di.delivery_id = ?
       ORDER BY di.id`
    )
    .all(id)
    .map((item) => ({
      id: item.id,
      orderItemId: item.order_item_id,
      lumberName: item.lumber_name,
      unitLabel: item.unit_label,
      deliveredQty: fromMilli(item.quantity_milli),
      orderedQty: fromMilli(item.ordered_milli),
      receivedQty: fromMilli(item.received_milli),
      remainingQty: fromMilli(item.ordered_milli - item.received_milli),
      status: quantityStatus(item.ordered_milli, item.received_milli),
    }));

  return {
    ...mapDeliveryListRow(row, getOrderStatus(row.order_id)),
    items,
  };
}

export function createDelivery(data, userId) {
  const db = getDb();

  const existingByKey = db
    .prepare('SELECT id FROM deliveries WHERE idempotency_key = ?')
    .get(data.idempotencyKey);
  if (existingByKey) {
    return { delivery: getDeliveryDetail(existingByKey.id), duplicate: true };
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(data.orderId);
  if (!order) {
    throw badRequest('Choose a valid order.', [
      { field: 'orderId', message: 'Choose a valid order.' },
    ]);
  }

  const preparedItems = [];
  for (const item of data.items) {
    const orderItem = db
      .prepare('SELECT * FROM order_items WHERE id = ? AND order_id = ?')
      .get(item.orderItemId, data.orderId);
    if (!orderItem) {
      throw badRequest('One of the delivery lines does not belong to the selected order.', [
        { field: 'items', message: 'A delivery line does not belong to this order.' },
      ]);
    }
    const quantityMilli = toMilli(item.quantity);
    if (quantityMilli === null || quantityMilli < 0) {
      throw badRequest('Received quantities must be zero or greater.', [
        { field: 'items', message: 'Enter a quantity of zero or greater.' },
      ]);
    }
    preparedItems.push({ orderItemId: orderItem.id, quantityMilli });
  }

  const now = new Date().toISOString();
  try {
    const result = transaction((tx) => {
      const inserted = tx
        .prepare(
          `INSERT INTO deliveries
            (order_id, delivery_date, reference_no, notes, received_by, idempotency_key, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.orderId,
          data.deliveryDate,
          data.referenceNo ?? null,
          data.notes ?? null,
          userId,
          data.idempotencyKey,
          now
        );

      const deliveryId = Number(inserted.lastInsertRowid);
      const insertItem = tx.prepare(
        `INSERT INTO delivery_items (delivery_id, order_item_id, quantity_milli, created_at)
         VALUES (?, ?, ?, ?)`
      );
      for (const item of preparedItems) {
        insertItem.run(deliveryId, item.orderItemId, item.quantityMilli, now);
      }
      return deliveryId;
    });

    return { delivery: getDeliveryDetail(result), duplicate: false };
  } catch (error) {
    if (error?.code === 'SQLITE_CONSTRAINT_UNIQUE' && /idempotency/i.test(error.message || '')) {
      const raced = db
        .prepare('SELECT id FROM deliveries WHERE idempotency_key = ?')
        .get(data.idempotencyKey);
      if (raced) return { delivery: getDeliveryDetail(raced.id), duplicate: true };
    }
    throw error;
  }
}

export function voidDelivery(id, userId, reason) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(id);
  if (!row) throw notFound('Delivery not found.');
  if (row.voided_at) throw conflict('This delivery has already been voided.');

  db.prepare(
    'UPDATE deliveries SET voided_at = ?, voided_by = ?, void_reason = ? WHERE id = ?'
  ).run(new Date().toISOString(), userId, reason, id);

  return getDeliveryDetail(id);
}
