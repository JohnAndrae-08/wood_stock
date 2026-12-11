import { getDb } from '../db/index.js';
import { badRequest, conflict, notFound } from '../lib/httpError.js';

function mapLumber(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    active: Boolean(row.active),
    unit: {
      id: row.unit_id,
      name: row.unit_name,
      abbreviation: row.unit_abbreviation,
      active: Boolean(row.unit_active),
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SELECT_LUMBER = `
  SELECT l.*, u.name AS unit_name, u.abbreviation AS unit_abbreviation, u.active AS unit_active
  FROM lumber_types l
  JOIN units u ON u.id = l.unit_id
`;

export function listLumberTypes({ q, active = 'all', unitId } = {}) {
  const conditions = [];
  const params = [];
  if (q) {
    conditions.push('(l.name LIKE ? OR l.description LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (active === '1') conditions.push('l.active = 1');
  if (active === '0') conditions.push('l.active = 0');
  if (unitId) {
    conditions.push('l.unit_id = ?');
    params.push(unitId);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return getDb()
    .prepare(`${SELECT_LUMBER} ${where} ORDER BY l.active DESC, l.name COLLATE NOCASE`)
    .all(...params)
    .map(mapLumber);
}

export function getLumberType(id) {
  const row = getDb().prepare(`${SELECT_LUMBER} WHERE l.id = ?`).get(id);
  if (!row) throw notFound('Lumber type not found.');
  return mapLumber(row);
}

function getUnitOrThrow(unitId) {
  const unit = getDb().prepare('SELECT * FROM units WHERE id = ?').get(unitId);
  if (!unit) {
    throw badRequest('Choose a valid unit of measurement.', [
      { field: 'unitId', message: 'Choose a valid unit of measurement.' },
    ]);
  }
  return unit;
}

function assertNameAvailable(name, unitId, ignoreId = null) {
  const row = getDb()
    .prepare(
      'SELECT id FROM lumber_types WHERE active = 1 AND name = ? COLLATE NOCASE AND unit_id = ?'
    )
    .get(name, unitId);
  if (row && row.id !== ignoreId) {
    throw conflict('An active lumber type with this name and unit already exists.', [
      { field: 'name', message: 'An active lumber type with this name and unit already exists.' },
    ]);
  }
}

export function createLumberType(data) {
  const db = getDb();
  const unit = getUnitOrThrow(data.unitId);
  if (!unit.active) {
    throw badRequest('The selected unit is inactive. Choose an active unit.', [
      { field: 'unitId', message: 'The selected unit is inactive.' },
    ]);
  }
  assertNameAvailable(data.name, data.unitId);
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO lumber_types (name, description, unit_id, active, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`
    )
    .run(data.name, data.description ?? null, data.unitId, now, now);
  return getLumberType(Number(result.lastInsertRowid));
}

export function updateLumberType(id, data) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM lumber_types WHERE id = ?').get(id);
  if (!existing) throw notFound('Lumber type not found.');

  const nextName = data.name ?? existing.name;
  const nextUnitId = data.unitId ?? existing.unit_id;
  const nextActive = data.active === undefined ? Boolean(existing.active) : data.active;

  const unit = getUnitOrThrow(nextUnitId);
  if (nextActive && !unit.active) {
    throw badRequest('The selected unit is inactive. Choose an active unit.', [
      { field: 'unitId', message: 'The selected unit is inactive.' },
    ]);
  }
  if (nextActive) {
    assertNameAvailable(nextName, nextUnitId, id);
  }

  db.prepare(
    `UPDATE lumber_types
     SET name = ?, description = ?, unit_id = ?, active = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextName,
    data.description !== undefined ? data.description : existing.description,
    nextUnitId,
    nextActive ? 1 : 0,
    new Date().toISOString(),
    id
  );
  return getLumberType(id);
}
