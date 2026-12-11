import bcrypt from 'bcryptjs';
import { getDb, transaction } from '../db/index.js';
import { defaultPermissions, serializePermissions } from '../lib/permissions.js';
import { mapUser } from '../lib/userMapper.js';
import { badRequest, conflict, notFound, unauthorized } from '../lib/httpError.js';
import { signToken } from '../middleware/auth.js';

const BCRYPT_ROUNDS = 10;

export function getSetupStatus() {
  const count = getDb().prepare('SELECT COUNT(*) AS count FROM users').get().count;
  return { needsSetup: count === 0 };
}

export function createInitialOwner({ fullName, username, password }) {
  return transaction((db) => {
    const existing = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    if (existing > 0) {
      throw conflict('Setup has already been completed. Please sign in instead.');
    }
    const now = new Date().toISOString();
    const permissions = defaultPermissions('owner');
    const result = db
      .prepare(
        `INSERT INTO users (username, full_name, password_hash, role, permissions, active, created_at, updated_at)
         VALUES (?, ?, ?, 'owner', ?, 1, ?, ?)`
      )
      .run(
        username,
        fullName,
        bcrypt.hashSync(password, BCRYPT_ROUNDS),
        serializePermissions(permissions),
        now,
        now
      );
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const user = mapUser(row);
    return { token: signToken(user), user };
  });
}

export function login({ username, password }) {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE')
    .get(username.trim());
  if (!row || !row.active || !bcrypt.compareSync(password, row.password_hash)) {
    throw unauthorized('Incorrect username or password.');
  }
  const user = mapUser(row);
  return { token: signToken(user), user };
}

export function changePassword(userId, { currentPassword, newPassword }) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) throw notFound('Your account could not be found.');
  if (!bcrypt.compareSync(currentPassword, row.password_hash)) {
    throw badRequest('The current password is incorrect.', [
      { field: 'currentPassword', message: 'The current password is incorrect.' },
    ]);
  }
  if (bcrypt.compareSync(newPassword, row.password_hash)) {
    throw badRequest('Choose a new password that is different from the current one.', [
      { field: 'newPassword', message: 'The new password must be different.' },
    ]);
  }
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    bcrypt.hashSync(newPassword, BCRYPT_ROUNDS),
    new Date().toISOString(),
    userId
  );
  return { message: 'Password updated.' };
}
