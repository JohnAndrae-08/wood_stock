import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const serverRoot = path.resolve(currentDir, '..');

dotenv.config({ path: process.env.ENV_FILE || path.join(serverRoot, '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProduction) {
    throw new Error(
      'JWT_SECRET is required in production. Copy backend/.env.example to backend/.env and set a long random value.'
    );
  }
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn(
    '[config] JWT_SECRET is not set. Using a temporary development secret; logins will reset when the server restarts.'
  );
}

const rawDbPath = process.env.DB_PATH || './data/woodstock.db';
const dbPath = path.isAbsolute(rawDbPath) ? rawDbPath : path.resolve(serverRoot, rawDbPath);

export const config = {
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT || 4000),
  dbPath,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  serveClient: process.env.SERVE_CLIENT === 'true' || isProduction,
};
