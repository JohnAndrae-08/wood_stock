import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { unauthorized, forbidden } from '../lib/httpError.js';
import { mapUser } from '../lib/userMapper.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user.id) }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized('Please sign in to continue.'));
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return next(unauthorized('Your session has expired or is invalid. Please sign in again.'));
  }

  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(Number(payload.sub));
  if (!row || !row.active) {
    return next(unauthorized('This account is no longer active.'));
  }

  req.user = mapUser(row);
  return next();
}

export function requirePermission(permission) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role === 'owner') return next();
    if (!req.user.permissions.includes(permission)) {
      return next(forbidden());
    }
    return next();
  };
}
