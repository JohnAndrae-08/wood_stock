import { getDb } from '../db/index.js';
import { listOrders } from './ordersService.js';
import { listDeliveries } from './deliveriesService.js';

export function getDashboard() {
  const db = getDb();
  const activeSuppliers = db
    .prepare('SELECT COUNT(*) AS count FROM suppliers WHERE active = 1')
    .get().count;
  const lumberTypes = db
    .prepare('SELECT COUNT(*) AS count FROM lumber_types WHERE active = 1')
    .get().count;
  const totalOrders = db.prepare('SELECT COUNT(*) AS count FROM orders').get().count;
  const totalDeliveries = db
    .prepare('SELECT COUNT(*) AS count FROM deliveries WHERE voided_at IS NULL')
    .get().count;

  const orders = listOrders();
  const statusCounts = orders.reduce(
    (accumulator, order) => {
      accumulator[order.status] = (accumulator[order.status] || 0) + 1;
      return accumulator;
    },
    { pending: 0, partial: 0, completed: 0, excess: 0 }
  );

  const shortageItems = db
    .prepare(
      'SELECT COUNT(*) AS count FROM order_item_received WHERE received_milli > 0 AND received_milli < ordered_milli'
    )
    .get().count;
  const excessItems = db
    .prepare(
      'SELECT COUNT(*) AS count FROM order_item_received WHERE received_milli > ordered_milli'
    )
    .get().count;

  const recentOrders = orders.slice(0, 5);
  const recentDeliveries = listDeliveries().slice(0, 5);

  return {
    cards: {
      activeSuppliers,
      lumberTypes,
      totalOrders,
      totalDeliveries,
      pendingOrders: statusCounts.pending,
      partiallyReceivedOrders: statusCounts.partial,
      completedOrders: statusCounts.completed,
      excessOrders: statusCounts.excess,
      shortageItems,
      excessItems,
      discrepancyItems: shortageItems + excessItems,
    },
    recentOrders,
    recentDeliveries,
  };
}
