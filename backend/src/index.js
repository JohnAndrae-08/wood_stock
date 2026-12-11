import { createApp } from './app.js';
import { config } from './config.js';
import { closeDb, getDb } from './db/index.js';

getDb();
const app = createApp();

const server = app.listen(config.port, () => {
  console.log('');
  console.log('WOODSTOCK API is running');
  console.log(`  URL:        http://localhost:${config.port}`);
  console.log(`  Health:     http://localhost:${config.port}/api/health`);
  console.log(`  Database:   ${config.dbPath}`);
  console.log(`  Frontend:   ${config.clientOrigins.join(', ')}`);
  console.log('');
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
