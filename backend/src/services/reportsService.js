import { getDb } from '../db/index.js';
import { fromMilli, formatQuantity, quantityStatus } from '../lib/quantities.js';
import { listOrders } from './ordersService.js';
import { listDeliveries } from './deliveriesService.js';

const STATUS_LABELS = {
  pending: 'Pending',
  shortage: 'Shortage',
  complete: 'Complete',
  excess: 'Excess',
  partial: 'Partially received',
  completed: 'Completed',
};

function meta(title, filters, extra = {}) {
  return {
    title,
    from: filters.from || null,
    to: filters.to || null,
    supplierId: filters.supplierId || null,
    generatedAt: new Date().toISOString(),
    ...extra,
  };
}

function comparisonRows({ supplierId, from, to, status = 'all' } = {}) {
  const conditions = [];
  const params = [];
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
    .prepare(
      `SELECT o.id AS order_id, o.reference_no, o.order_date, s.name AS supplier_name,
        oi.lumber_name, oi.unit_label, r.ordered_milli, r.received_milli
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN suppliers s ON s.id = o.supplier_id
       JOIN order_item_received r ON r.order_item_id = oi.id
       ${where}
       ORDER BY o.order_date DESC, o.reference_no, oi.id`
    )
    .all(...params)
    .map((row) => {
      const itemStatus = quantityStatus(row.ordered_milli, row.received_milli);
      return {
        orderId: row.order_id,
        referenceNo: row.reference_no,
        supplierName: row.supplier_name,
        orderDate: row.order_date,
        lumberName: row.lumber_name,
        unitLabel: row.unit_label,
        orderedMilli: row.ordered_milli,
        receivedMilli: row.received_milli,
        orderedQty: fromMilli(row.ordered_milli),
        receivedQty: fromMilli(row.received_milli),
        remainingQty: fromMilli(row.ordered_milli - row.received_milli),
        status: itemStatus,
        statusLabel: STATUS_LABELS[itemStatus],
      };
    });

  if (status === 'all') return rows;
  return rows.filter((row) => row.status === status);
}

const COMPARISON_COLUMNS = [
  { key: 'referenceNo', label: 'Order Reference' },
  { key: 'supplierName', label: 'Supplier' },
  { key: 'orderDate', label: 'Order Date' },
  { key: 'lumberName', label: 'Lumber Type' },
  { key: 'unitLabel', label: 'Unit' },
  { key: 'orderedQty', label: 'Ordered Quantity', align: 'right' },
  { key: 'receivedQty', label: 'Received Quantity', align: 'right' },
  { key: 'remainingQty', label: 'Remaining / Difference', align: 'right' },
  { key: 'statusLabel', label: 'Status' },
];

export function comparisonReport(filters) {
  const rows = comparisonRows(filters);
  return {
    meta: meta('Ordered versus Received Quantity Comparison', filters, {
      note: 'A negative remaining quantity indicates an excess delivery.',
    }),
    columns: COMPARISON_COLUMNS,
    rows,
  };
}

function ordersReportRows(filters) {
  return listOrders({
    supplierId: filters.supplierId,
    from: filters.from,
    to: filters.to,
  }).map((order) => ({
    referenceNo: order.referenceNo,
    supplierName: order.supplierName,
    orderDate: order.orderDate,
    expectedDate: order.expectedDate || '',
    statusLabel: STATUS_LABELS[order.status] || order.status,
    itemCount: order.itemCount,
  }));
}

export function ordersReport(filters) {
  return {
    meta: meta('Orders Report', filters),
    columns: [
      { key: 'referenceNo', label: 'Order Reference' },
      { key: 'supplierName', label: 'Supplier' },
      { key: 'orderDate', label: 'Order Date' },
      { key: 'expectedDate', label: 'Expected Delivery' },
      { key: 'statusLabel', label: 'Status' },
      { key: 'itemCount', label: 'Line Items', align: 'right' },
    ],
    rows: ordersReportRows(filters),
  };
}

export function deliveriesReport(filters) {
  const rows = listDeliveries({
    supplierId: filters.supplierId,
    from: filters.from,
    to: filters.to,
    includeVoided: Boolean(filters.includeVoided),
  }).map((delivery) => ({
    deliveryDate: delivery.deliveryDate,
    orderReference: delivery.orderReference,
    supplierName: delivery.supplierName,
    referenceNo: delivery.referenceNo || '',
    receivedByName: delivery.receivedByName,
    lineCount: delivery.lineCount,
    orderStatusLabel: STATUS_LABELS[delivery.orderStatus] || delivery.orderStatus,
    voidedLabel: delivery.voided ? 'Voided' : 'Recorded',
  }));

  return {
    meta: meta('Delivery History Report', filters),
    columns: [
      { key: 'deliveryDate', label: 'Delivery Date' },
      { key: 'orderReference', label: 'Order Reference' },
      { key: 'supplierName', label: 'Supplier' },
      { key: 'referenceNo', label: 'Delivery Reference' },
      { key: 'receivedByName', label: 'Received By' },
      { key: 'lineCount', label: 'Lines', align: 'right' },
      { key: 'orderStatusLabel', label: 'Order Status' },
      { key: 'voidedLabel', label: 'Record' },
    ],
    rows,
  };
}

export function discrepanciesReport(filters) {
  const rows = comparisonRows(filters).filter(
    (row) => row.status === 'shortage' || row.status === 'excess'
  );
  return {
    meta: meta('Shortage and Excess Report', filters, {
      note: 'Only lines with a recorded quantity different from the ordered quantity are shown.',
    }),
    columns: COMPARISON_COLUMNS,
    rows,
  };
}

export function pendingReport(filters) {
  const rows = listOrders({
    supplierId: filters.supplierId,
    from: filters.from,
    to: filters.to,
  })
    .filter((order) => order.status === 'pending' || order.status === 'partial')
    .map((order) => ({
      referenceNo: order.referenceNo,
      supplierName: order.supplierName,
      orderDate: order.orderDate,
      expectedDate: order.expectedDate || '',
      statusLabel: STATUS_LABELS[order.status] || order.status,
      itemCount: order.itemCount,
      deliveryCount: order.deliveryCount,
    }));

  return {
    meta: meta('Pending and Partially Received Orders', filters),
    columns: [
      { key: 'referenceNo', label: 'Order Reference' },
      { key: 'supplierName', label: 'Supplier' },
      { key: 'orderDate', label: 'Order Date' },
      { key: 'expectedDate', label: 'Expected Delivery' },
      { key: 'statusLabel', label: 'Status' },
      { key: 'itemCount', label: 'Line Items', align: 'right' },
      { key: 'deliveryCount', label: 'Deliveries', align: 'right' },
    ],
    rows,
  };
}

function unitSummaryText(unitMap) {
  return [...unitMap.entries()]
    .map(
      ([unit, totals]) =>
        `${unit}: ${formatQuantity(totals.orderedQty)} ordered / ${formatQuantity(
          totals.receivedQty
        )} received`
    )
    .join('; ');
}

export function supplierSummaryReport(filters) {
  const db = getDb();
  const orders = listOrders({
    supplierId: filters.supplierId,
    from: filters.from,
    to: filters.to,
  });
  const deliveries = listDeliveries({
    supplierId: filters.supplierId,
    from: filters.from,
    to: filters.to,
  });
  const comparisons = comparisonRows({
    supplierId: filters.supplierId,
    from: filters.from,
    to: filters.to,
  });

  const supplierIds = new Set([
    ...orders.map((order) => order.supplierId),
    ...deliveries.map((delivery) => delivery.supplierId),
  ]);

  const suppliers = supplierIds.size
    ? db
        .prepare(
          `SELECT * FROM suppliers WHERE id IN (${[...supplierIds].map(() => '?').join(',')})`
        )
        .all(...supplierIds)
    : [];

  const rows = suppliers
    .map((supplier) => {
      const supplierOrders = orders.filter((order) => order.supplierId === supplier.id);
      const supplierDeliveries = deliveries.filter(
        (delivery) => delivery.supplierId === supplier.id
      );
      const supplierItems = comparisons.filter(
        (item) => item.supplierName === supplier.name
      );
      const unitMap = new Map();
      for (const item of supplierItems) {
        const totals = unitMap.get(item.unitLabel) || { orderedQty: 0, receivedQty: 0 };
        totals.orderedQty += item.orderedQty;
        totals.receivedQty += item.receivedQty;
        unitMap.set(item.unitLabel, totals);
      }
      return {
        supplierName: supplier.name,
        supplierStatus: supplier.active ? 'Active' : 'Inactive',
        orderCount: supplierOrders.length,
        deliveryCount: supplierDeliveries.length,
        completedOrders: supplierOrders.filter((order) => order.status === 'completed').length,
        shortageItems: supplierItems.filter((item) => item.status === 'shortage').length,
        excessItems: supplierItems.filter((item) => item.status === 'excess').length,
        unitSummary: unitSummaryText(unitMap),
      };
    })
    .sort((a, b) => a.supplierName.localeCompare(b.supplierName));

  return {
    meta: meta('Supplier Delivery Summary', filters, {
      note: 'Order counts use order dates; delivery counts use delivery dates. Voided deliveries are excluded.',
    }),
    columns: [
      { key: 'supplierName', label: 'Supplier' },
      { key: 'supplierStatus', label: 'Supplier Status' },
      { key: 'orderCount', label: 'Orders', align: 'right' },
      { key: 'deliveryCount', label: 'Deliveries', align: 'right' },
      { key: 'completedOrders', label: 'Completed Orders', align: 'right' },
      { key: 'shortageItems', label: 'Lines Short', align: 'right' },
      { key: 'excessItems', label: 'Lines Excess', align: 'right' },
      { key: 'unitSummary', label: 'Ordered vs Received by Unit' },
    ],
    rows,
  };
}
