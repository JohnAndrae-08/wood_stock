import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = fs.readFileSync(path.join(currentDir, 'schema.sql'), 'utf8');

let database = null;

export const DEFAULT_UNITS = [
  { name: 'Pieces', abbreviation: 'pc' },
  { name: 'Board Feet', abbreviation: 'bd ft' },
  { name: 'Cubic Feet', abbreviation: 'cu ft' },
  { name: 'Linear Meter', abbreviation: 'lm' },
  { name: 'Cubic Meter', abbreviation: 'cu m' },
];

function seedDefaults(db) {
  const now = new Date().toISOString();
  const insertUnit = db.prepare(
    'INSERT OR IGNORE INTO units (name, abbreviation, active, created_at, updated_at) VALUES (?, ?, 1, ?, ?)'
  );
  for (const unit of DEFAULT_UNITS) {
    insertUnit.run(unit.name, unit.abbreviation, now, now);
  }

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)'
  );
  insertSetting.run('company_name', 'WOODSTOCK Lumberyard', now);
  insertSetting.run('inventory_tracking_enabled', 'false', now);
}

export function getDb() {
  if (database) return database;

  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  database = new DatabaseSync(config.dbPath);
  database.exec('PRAGMA foreign_keys = ON;');
  database.exec('PRAGMA journal_mode = WAL;');
  database.exec(schemaSql);
  seedDefaults(database);
  return database;
}

export function transaction(work) {
  const db = getDb();
  db.exec('BEGIN');
  try {
    const result = work(db);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback failures; the original error is more useful.
    }
    throw error;
  }
}

export function closeDb() {
  if (database) {
    database.close();
    database = null;
  }
}
