import bcrypt from 'bcryptjs';
import { getDb, transaction } from '../db/index.js';
import { conflict, notFound, badRequest } from '../lib/httpError.js';
import {
  ALL_PERMISSIONS,
  normalizePermissions,
  serializePermissions,
} from '../lib/permissions.js';
import { mapUser } from '../lib/userMapper.js';

const BCRYPT_ROUNDS = 10;

export function listUsers() {
  return getDb()
    .prepare('SELECT * FROM users ORDER BY active DESC, role, full_name COLLATE NOCASE')
    .all()
    .map(mapUser);
}

export function getUser(id) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!row) throw notFound('User not found.');
  return mapUser(row);
}

function assertUsernameAvailable(username, ignoreId = null) {
  const db = getDb();
  const row = db
    .prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE')
    .get(username);
  if (row && row.id !== ignoreId) {
    throw conflict('That username is already in use.', [
      { field: 'username', message: 'That username is already in use.' },
    ]);
  }
}

function countActiveOwners(ignoreId = null) {
  const db = getDb();
  if (ignoreId) {
    return db
      .prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'owner' AND active = 1 AND id <> ?"
      )
      .get(ignoreId).count;
  }
  return db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'owner' AND active = 1")
    .get().count;
}

export function createUser({ fullName, username, password, role, permissions }) {
  const db = getDb();
  assertUsernameAvailable(username);
  const finalPermissions = normalizePermissions(role, permissions);
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO users (username, full_name, password_hash, role, permissions, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    )
    .run(
      username.trim(),
      fullName,
      bcrypt.hashSync(password, BCRYPT_ROUNDS),
      role,
      serializePermissions(finalPermissions),
      now,
      now
    );
  return getUser(Number(result.lastInsertRowid));
}

export function updateUser(id, actingUserId, changes) {
  return transaction((db) => {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!row) throw notFound('User not found.');

    if (id === actingUserId && changes.active === false) {
      throw conflict('You cannot deactivate your own account.');
    }

    const role = changes.role || row.role;
    let permissions;
    if (changes.role || changes.permissions !== undefined) {
      permissions = normalizePermissions(role, changes.permissions);
    } else {
      permissions = JSON.parse(row.permissions || '[]');
    }

    const active = changes.active === undefined ? Boolean(row.active) : changes.active;

    const ownerDowngrade =
      row.role === 'owner' && (role !== 'owner' || active === false);
    if (ownerDowngrade) {
      if (countActiveOwners(id) === 0) {
        throw conflict(
          'At least one active owner account must remain. Create or activate another owner first.'
        );
      }
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE users
       SET full_name = ?, role = ?, permissions = ?, active = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      changes.fullName ?? row.full_name,
      role,
      serializePermissions(permissions),
      active ? 1 : 0,
      now,
      id
    );

    return mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  });
}

export function changeOwnUsername(id, username) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!row) throw notFound('Your account could not be found.');
  const next = username.trim();
  assertUsernameAvailable(next, id);
  db.prepare('UPDATE users SET username = ?, updated_at = ? WHERE id = ?').run(
    next,
    new Date().toISOString(),
    id
  );
  return { message: 'Username updated.', user: getUser(id) };
}

export function resetUserPassword(id, password) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!row) throw notFound('User not found.');
  if (!row.active) {
    throw badRequest('Activate this account before resetting its password.');
  }
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    bcrypt.hashSync(password, BCRYPT_ROUNDS),
    new Date().toISOString(),
    id
  );
  return { message: 'Password reset.' };
}

export function validatePermissionsForRole(role, permissions) {
  if (role === 'owner') return [...ALL_PERMISSIONS];
  return normalizePermissions(role, permissions);
}
