import { getDb } from './index.js';

const db = getDb();
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((row) => row.name);

console.log('Database schema is ready.');
console.log(`Tables: ${tables.join(', ')}`);
console.log(`Units available: ${db.prepare('SELECT COUNT(*) AS count FROM units').get().count}`);
