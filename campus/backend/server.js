import http from 'node:http';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApp } from './app.js';
import { sessionMiddleware } from './config/session.js';
import { setupSocket } from './services/socketService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const p of [
  path.resolve(process.cwd(), 'backend', '.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '..', '.env'),
]) {
  dotenv.config({ path: p });
}

const PORT = Number(process.env.PORT || 4000);
const HOST = '0.0.0.0'; // bind all interfaces so the preview/proxy can reach it

const app = createApp();
const httpServer = http.createServer(app);

// Real-time chat: reuse the session middleware so socket connections are authenticated.
const io = setupSocket(httpServer, sessionMiddleware);

httpServer.listen(PORT, HOST, () => {
  console.log(`\n  CAMPUS CONNECT server running at:`);
  console.log(`    http://localhost:${PORT}`);
  console.log(`    http://${HOST}:${PORT}\n`);
});

// Graceful shutdown.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`\n${signal} received, shutting down...`);
    io.close();
    httpServer.close(() => process.exit(0));
  });
}
