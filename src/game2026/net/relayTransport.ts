import { acceptEnvelope, cleanClientMsg, HOST_ID } from './protocol';
import { Emitter, type Body, type ClientMsg, type ClientTransport, type HostMsg, type HostTransport, type LinkStatus } from './transport';

// Only the TV presents the key. A scanned QR pins the expected TV even after
// a reconnect. Manual entry uses the relay's exclusive room reservation.
const keys = new Map<string, string>();
const hex = (bytes: Uint8Array) => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
function hostKey(room: string) {
  const name = 'ou26-host-' + room;
  let key = keys.get(room);
  if (!key) {
    key = hex(crypto.getRandomValues(new Uint8Array(16)));
    try {
      key = localStorage.getItem(name) || key;
      localStorage.setItem(name, key);
    } catch { /* Storage may be disabled. */ }
    keys.set(room, key);
  }
  return key;
}

export async function qrFragment(room: string) {
  if (!crypto.subtle) return '';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hostKey(room)));
  return '#tv=' + hex(new Uint8Array(hash, 0, 16));
}

function connect(room: string, id: string, onReady: () => void, onPacket: (body: Body, from: string) => void,
  onClose: (reason: string) => void) {
  const host = id === HOST_ID;
  const tag = location.hash.match(/^#tv=([a-f0-9]{32})$/)?.[1];
  const url = new URL('/api/relay', location.origin);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url);
  let ready = false;
  let lastSeen = Date.now();
  function close() {
    clearInterval(timeout);
    socket.onmessage = socket.onopen = socket.onclose = null;
    socket.close();
  }
  const timeout = setInterval(() => {
    if (Date.now() - lastSeen <= (ready ? 10000 : 8500)) return;
    // A half-open TCP socket might never complete its close handshake.
    close();
    onClose('relay-offline');
  }, 1000);
  socket.onopen = () => socket.send(JSON.stringify({ room, id, ...(host ? { key: hostKey(room) } : { tag }) }));
  socket.onmessage = e => {
    lastSeen = Date.now();
    if (e.data === 'alive') return;
    if (e.data === 'ready') {
      ready = true;
      onReady();
      return;
    }
    const packet = acceptEnvelope(JSON.parse(e.data), room, host ? 'host' : 'client', id);
    if (ready && packet) onPacket(packet.body, packet.from);
  };
  socket.onclose = e => {
    clearInterval(timeout);
    onClose(e.code === 4001 ? 'room-busy' : e.code === 4002 ? 'replaced' : 'relay-offline');
  };
  return {
    send(body: Body, to?: string) {
      if (ready && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ body, to }));
    },
    close,
  };
}

export function createRelayHost(room: string): HostTransport {
  const messages = new Emitter<[ClientMsg, string]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  let status: LinkStatus = 'connecting';
  let socket: ReturnType<typeof connect> | undefined;
  let retry: ReturnType<typeof setTimeout>;
  let delay = 150;
  let lastPhone = 0;
  let lastActivity = Date.now();

  function disconnected(why: string) {
    if (why === 'replaced') {
      status = 'closed';
      statuses.emit(status, why);
      return;
    }
    status = 'connecting';
    statuses.emit(status, why);
    retry = setTimeout(start, delay);
    delay = Math.min(15000, Math.max(1000, delay * 2));
  }

  function start() {
    try {
      socket = connect(room, HOST_ID, () => {
        status = 'open';
        delay = 150;
        statuses.emit(status, undefined);
      }, (body, from) => {
        lastActivity = lastPhone = Date.now();
        if (body.t === 'hello') return socket?.send({ t: 'helloAck' }, from);
        const msg = cleanClientMsg(body);
        if (msg) messages.emit(msg, from);
      }, disconnected);
    } catch { disconnected('relay-offline'); }
  }

  function wake() {
    lastActivity = Date.now();
    if (status === 'closed') {
      status = 'connecting';
      start();
    }
  }
  const idle = setInterval(() => {
    if (!document.hidden || status === 'closed' || Date.now() - lastActivity < 30 * 60000) return;
    clearTimeout(retry);
    socket?.close();
    status = 'closed';
    statuses.emit(status, 'idle');
  }, 30000);
  const events = ['focus', 'online', 'pointerdown', 'keydown'];
  const visible = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', visible);
  for (const name of events) window.addEventListener(name, wake);
  start();
  return {
    kind: 'relay',
    status: () => status,
    reason: () => undefined,
    onStatus: cb => statuses.on(cb),
    // Relay presence is tracked by the TV's existing heartbeat, including during rotations.
    onPeerChange: () => () => {},
    onMessage: cb => messages.on(cb),
    send(body, to) {
      if (to || Date.now() - lastPhone < 6000) socket?.send(body, to);
    },
    close() {
      clearTimeout(retry);
      clearInterval(idle);
      document.removeEventListener('visibilitychange', visible);
      for (const name of events) window.removeEventListener(name, wake);
      socket?.close();
      status = 'closed';
      messages.clear();
      statuses.clear();
    },
  };
}

export function createRelayClient(room: string, clientId: string): ClientTransport {
  const messages = new Emitter<[HostMsg]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  let status: LinkStatus = 'connecting';
  let timer: ReturnType<typeof setInterval>;
  const hello = () => socket.send({ t: 'hello' });
  const socket = connect(room, clientId, () => {
    hello();
    timer = setInterval(hello, 650);
  }, (body) => {
    if (body.t === 'helloAck') {
      clearInterval(timer);
      status = 'open';
      statuses.emit(status, undefined);
    } else if (status === 'open' && body.t !== 'hello') messages.emit(body as HostMsg);
  }, why => {
    clearInterval(timer);
    status = 'closed';
    statuses.emit(status, why);
  });
  return {
    kind: 'relay',
    status: () => status,
    reason: () => undefined,
    onStatus: cb => statuses.on(cb),
    onMessage: cb => messages.on(cb),
    send: body => socket.send(body),
    close() {
      clearInterval(timer);
      socket.close();
      status = 'closed';
      messages.clear();
      statuses.clear();
    },
  };
}
