import { getDb } from '../db/index.js';
import { notFound } from '../lib/httpError.js';

export function getSettings() {
  const rows = getDb().prepare('SELECT key, value FROM settings').all();
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return {
    companyName: values.company_name || 'WOODSTOCK Lumberyard',
    inventoryTrackingEnabled: values.inventory_tracking_enabled === 'true',
    inventoryNote:
      'The optional stock-on-hand module is disabled until the lumberyard owner confirms how inventory is measured and updated.',
    application: 'WOODSTOCK Lumber Inventory, Supplier, and Delivery Management System',
    version: '1.0.0',
  };
}

export function updateSettings({ companyName }) {
  const db = getDb();
  db.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
  ).run('company_name', companyName, new Date().toISOString());

  const settings = getSettings();
  if (!settings) throw notFound('Settings could not be saved.');
  return settings;
}
