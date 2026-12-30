import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import type { RawData, WebSocket } from 'ws';
import { parseClientMessage } from '@card-game/protocol';
import { RoomManager } from './rooms';

const PORT = Number(process.env.PORT ?? 3001);
const MAX_MESSAGES_PER_SEC = 15;
const HEARTBEAT_MS = 30_000;

const rooms = new RoomManager();
const rateLimits = new Map<WebSocket, { count: number; windowStart: number }>();
const aliveSockets = new WeakMap<WebSocket, boolean>();

function rawDataToString(data: RawData): string {
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return Buffer.from(data).toString('utf8');
}

function isRateLimited(ws: WebSocket): boolean {
  const now = Date.now();
  const entry = rateLimits.get(ws);
  if (!entry || now - entry.windowStart >= 1000) {
    rateLimits.set(ws, { count: 1, windowStart: now });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_MESSAGES_PER_SEC;
}

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, ...rooms.getStats() }));
    return;
  }
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: false, error: 'Not found' }));
});

const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 16 * 1024,
});

wss.on('connection', (ws) => {
  aliveSockets.set(ws, true);
  ws.on('pong', () => {
    aliveSockets.set(ws, true);
  });

  ws.on('message', (data) => {
    if (isRateLimited(ws)) {
      rooms.send(ws, { type: 'ERROR', code: 'RATE_LIMITED', message: 'Too many messages' });
      return;
    }
    let decoded: unknown;
    try {
      decoded = JSON.parse(rawDataToString(data));
    } catch {
      rooms.send(ws, { type: 'ERROR', code: 'INVALID_JSON', message: 'Malformed JSON' });
      return;
    }
    const msg = parseClientMessage(decoded);
    if (!msg) {
      rooms.send(ws, { type: 'ERROR', code: 'INVALID_MESSAGE', message: 'Invalid message schema' });
      return;
    }
    rooms.handleMessage(ws, msg);
  });

  ws.on('error', () => {
    rateLimits.delete(ws);
    rooms.handleDisconnect(ws);
  });

  ws.on('close', () => {
    rateLimits.delete(ws);
    rooms.handleDisconnect(ws);
  });
});

const heartbeat = setInterval(() => {
  for (const client of wss.clients) {
    if (aliveSockets.get(client) === false) {
      client.terminate();
      continue;
    }
    aliveSockets.set(client, false);
    if (client.readyState === client.OPEN) {
      client.ping();
    }
  }
}, HEARTBEAT_MS);

wss.on('close', () => {
  clearInterval(heartbeat);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`game-server listening on http://localhost:${PORT} (ws://localhost:${PORT}/ws)`);
});
