import { getDb } from '../db/index.js';
import { conflict, notFound } from '../lib/httpError.js';

function mapUnit(row) {
  return {
    id: row.id,
    name: row.name,
    abbreviation: row.abbreviation,
    active: Boolean(row.active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listUnits({ active = 'all' } = {}) {
  const conditions = [];
  if (active === '1') conditions.push('active = 1');
  if (active === '0') conditions.push('active = 0');
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return getDb()
    .prepare(`SELECT * FROM units ${where} ORDER BY active DESC, name COLLATE NOCASE`)
    .all()
    .map(mapUnit);
}

export function getUnit(id) {
  const row = getDb().prepare('SELECT * FROM units WHERE id = ?').get(id);
  if (!row) throw notFound('Unit not found.');
  return mapUnit(row);
}

function assertNameAvailable(name, ignoreId = null) {
  const row = getDb().prepare('SELECT id FROM units WHERE name = ? COLLATE NOCASE').get(name);
  if (row && row.id !== ignoreId) {
    throw conflict('A unit with this name already exists.', [
      { field: 'name', message: 'A unit with this name already exists.' },
    ]);
  }
}

export function createUnit(data) {
  const db = getDb();
  assertNameAvailable(data.name);
  const now = new Date().toISOString();
  const result = db
    .prepare(
      'INSERT INTO units (name, abbreviation, active, created_at, updated_at) VALUES (?, ?, 1, ?, ?)'
    )
    .run(data.name, data.abbreviation, now, now);
  return getUnit(Number(result.lastInsertRowid));
}

export function updateUnit(id, data) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM units WHERE id = ?').get(id);
  if (!existing) throw notFound('Unit not found.');

  const nextName = data.name ?? existing.name;
  const nextActive = data.active === undefined ? Boolean(existing.active) : data.active;

  if (data.name !== undefined) assertNameAvailable(nextName, id);

  if (existing.active && nextActive === false) {
    const used = db
      .prepare('SELECT COUNT(*) AS count FROM lumber_types WHERE unit_id = ? AND active = 1')
      .get(id).count;
    if (used > 0) {
      throw conflict(
        'This unit is used by active lumber types. Deactivate or change those lumber types first.'
      );
    }
  }

  db.prepare('UPDATE units SET name = ?, abbreviation = ?, active = ?, updated_at = ? WHERE id = ?').run(
    nextName,
    data.abbreviation ?? existing.abbreviation,
    nextActive ? 1 : 0,
    new Date().toISOString(),
    id
  );
  return getUnit(id);
}
