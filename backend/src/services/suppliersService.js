import { getDb } from '../db/index.js';
import { conflict, notFound } from '../lib/httpError.js';

function mapSupplier(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    contactPerson: row.contact_person,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    active: Boolean(row.active),
    orderCount: row.order_count === undefined ? undefined : Number(row.order_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listSuppliers({ q, active = 'all' }) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (q) {
    conditions.push(
      '(s.name LIKE ? OR s.contact_person LIKE ? OR s.phone LIKE ? OR s.address LIKE ?)'
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (active === '1') conditions.push('s.active = 1');
  if (active === '0') conditions.push('s.active = 0');

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT s.*,
        (SELECT COUNT(*) FROM orders o WHERE o.supplier_id = s.id) AS order_count
       FROM suppliers s
       ${where}
       ORDER BY s.active DESC, s.name COLLATE NOCASE`
    )
    .all(...params)
    .map(mapSupplier);
}

export function getSupplier(id) {
  const row = getDb()
    .prepare(
      `SELECT s.*,
        (SELECT COUNT(*) FROM orders o WHERE o.supplier_id = s.id) AS order_count
       FROM suppliers s WHERE s.id = ?`
    )
    .get(id);
  if (!row) throw notFound('Supplier not found.');
  return mapSupplier(row);
}

function assertNameAvailable(name, ignoreId = null) {
  const row = getDb()
    .prepare('SELECT id FROM suppliers WHERE active = 1 AND name = ? COLLATE NOCASE')
    .get(name);
  if (row && row.id !== ignoreId) {
    throw conflict('An active supplier with this name already exists.', [
      { field: 'name', message: 'An active supplier with this name already exists.' },
    ]);
  }
}

export function createSupplier(data) {
  const db = getDb();
  assertNameAvailable(data.name);
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO suppliers (name, contact_person, phone, address, notes, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    )
    .run(
      data.name,
      data.contactPerson ?? null,
      data.phone ?? null,
      data.address ?? null,
      data.notes ?? null,
      now,
      now
    );
  return getSupplier(Number(result.lastInsertRowid));
}

export function updateSupplier(id, data) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id);
  if (!existing) throw notFound('Supplier not found.');

  const nextName = data.name ?? existing.name;
  const nextActive = data.active === undefined ? Boolean(existing.active) : data.active;

  if (nextActive) {
    assertNameAvailable(nextName, id);
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE suppliers
     SET name = ?, contact_person = ?, phone = ?, address = ?, notes = ?, active = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextName,
    data.contactPerson !== undefined ? data.contactPerson : existing.contact_person,
    data.phone !== undefined ? data.phone : existing.phone,
    data.address !== undefined ? data.address : existing.address,
    data.notes !== undefined ? data.notes : existing.notes,
    nextActive ? 1 : 0,
    now,
    id
  );
  return getSupplier(id);
}
