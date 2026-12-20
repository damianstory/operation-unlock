// Stateless across function instances. Only active sockets hold locks. No game data is saved.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import pg from 'pg';
import { WebSocketServer, WebSocket } from 'ws';

const server = createServer((_, res) => res.writeHead(426).end());
const wss = new WebSocketServer({ noServer: true, maxPayload: 7500, perMessageDeflate: false });
const channel = process.env.VERCEL_ENV === 'production' ? 'ou26_live' : 'ou26_test';
const hosts = new Map();
const starts = new Map();
const digest = (text) => createHash('sha256').update(text).digest('hex').slice(0, 32);
let bus;

server.on('upgrade', (req, socket, head) => {
  const { host, origin } = req.headers;
  const local = !process.env.VERCEL && /^(localhost|127\.0\.0\.1):\d+$/.test(host);
  const ip = req.headers['x-real-ip'] || socket.remoteAddress;
  const now = Date.now();
  for (const [key, val] of starts) if (val.until < now) starts.delete(key);
  const limit = starts.get(ip) || { count: 0, until: now + 60000 };
  starts.set(ip, limit);
  if (origin !== (local ? 'http://' : 'https://') + host || ++limit.count > 120 ||
      wss.clients.size >= 64 || (!local && !process.env.DATABASE_URL_UNPOOLED)) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    return;
  }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws));
});

// One LISTEN connection per instance. Tear down every dependent socket on a lost
// subscription so browsers re-register, including when TCP goes silently stale.
function openBus() {
  const db = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED, keepAlive: true,
    connectionTimeoutMillis: 5000, query_timeout: 4000,
  });
  const close = () => {
    if (bus?.db !== db) return;
    bus = undefined;
    clearInterval(heartbeat);
    for (const ws of wss.clients) ws.terminate();
    hosts.clear();
    void db.end().catch(() => {});
  };
  db.on('error', close);
  db.on('end', close);
  db.on('notification', ({ payload }) => {
    const { packet, tag, reclaim } = JSON.parse(payload);
    if (reclaim) {
      const previous = hosts.get(reclaim);
      if (previous?.owner === tag) previous.retire();
      return;
    }
    for (const ws of wss.clients) {
      const p = ws.profile;
      if (!p || p.room !== packet.room || p.host !== (packet.dir === 'c2h')) continue;
      if (tag && p.tag && tag !== p.tag) continue;
      if (packet.to && packet.to !== p.id) continue;
      if (ws.bufferedAmount > 65536) ws.terminate();
      else ws.send(JSON.stringify(packet));
    }
  });
  const ready = db.connect().then(() => db.query('LISTEN ' + channel));
  const heartbeat = setInterval(() => {
    if (!wss.clients.size) return close();
    db.query('SELECT 1').catch(close);
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate();
      else { ws.alive = false; ws.ping(); ws.send('alive'); }
    }
  }, 4000);

  // Flush the first input immediately. Combine anything that arrived during
  // that round trip in one ordered query. Postgres folds identical notifications
  // within a transaction, so each press/release needs its own sequence number.
  let sequence = 0, sending = false;
  const queue = [];
  async function flush() {
    sending = true;
    try {
      while (queue.length && bus?.db === db) {
        await db.query('SELECT pg_notify($1, msg) FROM unnest($2::text[]) AS msg', [channel, queue.splice(0)]);
      }
    } catch { close(); }
    sending = false;
  }
  function publish(ws, packet, tag) {
    const payload = JSON.stringify({ packet, tag, sequence: ++sequence });
    if (Buffer.byteLength(payload) > 7500) return ws.close(1009);
    if (queue.length >= 512) return ws.close(1013);
    queue.push(payload);
    if (!sending) void flush();
  }
  return { db, ready, close, publish };
}

async function register(ws, msg) {
  const { room, id, key, tag } = msg;
  const host = id === 'host';
  if (typeof room !== 'string' || !/^[A-Z]{4}$/.test(room) || typeof id !== 'string' ||
      (!host && !/^p-[a-z0-9]{4,40}$/.test(id)) ||
      (host && (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key))) ||
      (tag !== undefined && (typeof tag !== 'string' || !/^[a-f0-9]{32}$/.test(tag)))) {
    return ws.close(1008);
  }
  const link = bus ??= openBus();
  const { db } = link;
  try {
    await link.ready;
    if (ws.readyState !== WebSocket.OPEN) return;
    // Only TVs reserve a room. A phone with its private tab ID can wake up
    // without waiting for the old TCP socket to expire.
    if (host) {
      const name = channel + '/' + room;
      ws.owner = digest(key);
      const previous = hosts.get(name);
      if (previous && previous.owner !== ws.owner) return ws.close(4001);
      previous?.retire();
      hosts.set(name, ws);
      let reserved = true;
      function release() {
        if (hosts.get(name) !== ws) return;
        hosts.delete(name);
        ws.profile = undefined;
        if (reserved && bus === link) db.query('SELECT pg_advisory_unlock(hashtextextended($1,0))', [name]).catch(link.close);
      }
      ws.retire = () => { release(); ws.close(4002); };
      ws.once('close', release);
      const result = await db.query('SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS ok', [name]);
      reserved = result.rows[0].ok;
      if (!reserved) {
        release();
        // A stale TV on another instance only releases for the same private key.
        await db.query('SELECT pg_notify($1,$2)', [channel, JSON.stringify({ reclaim: name, tag: ws.owner })]);
        return ws.close(4001);
      }
    }
    if (ws.readyState !== WebSocket.OPEN) return;
    ws.profile = { room, id, host, tag: host ? ws.owner : tag };
    ws.send('ready');
  } catch { link.close(); }
}

wss.on('connection', ws => {
  let count = 0, since = Date.now(), registering = false;
  ws.alive = true;
  const deadline = setTimeout(() => { if (!ws.profile) ws.terminate(); }, 7500);
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    clearTimeout(deadline);
    // A serverless instance can freeze immediately after the last socket closes.
    if (!wss.clients.size) bus?.close();
  });
  ws.on('message', (raw, binary) => {
    if (Date.now() - since >= 1000) { since = Date.now(); count = 0; }
    if (binary || ++count > 120) return ws.close(1008);
    let msg;
    try { msg = JSON.parse(raw); } catch { return ws.close(1008); }
    if (!msg || typeof msg !== 'object') return ws.close(1008);
    if (!registering) {
      registering = true;
      void register(ws, msg);
      return;
    }
    if (!ws.profile || !bus || typeof msg.body?.t !== 'string') return ws.close(1008);
    const { room, id, host, tag } = ws.profile;
    // Sender, direction and room are fixed at registration. Phones never address each other.
    const packet = { v: 1, room, dir: host ? 'h2c' : 'c2h', from: id, body: msg.body };
    if (host && typeof msg.to === 'string') packet.to = msg.to;
    bus.publish(ws, packet, tag);
  });
});

export default server;
