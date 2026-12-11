import fs from 'node:fs';
import { config } from '../config.js';

for (const suffix of ['', '-wal', '-shm']) {
  const target = `${config.dbPath}${suffix}`;
  if (fs.existsSync(target)) {
    fs.rmSync(target, { force: true });
  }
}

console.log(`Removed local database at ${config.dbPath}`);
console.log('Run "npm run db:migrate" and optionally "npm run db:seed" to rebuild it.');
