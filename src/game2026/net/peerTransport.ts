/**
 * WebRTC transport through PeerJS and its free public broker. No keys, no server of ours.
 * The TV takes a peer id made from the room code; phones connect to that id.
 * This is the transport real phones use after they scan the QR code.
 */
import Peer, { type DataConnection } from 'peerjs';
import { HOST_ID, acceptEnvelope, cleanClientMsg, makeEnvelope } from './protocol';
import { hostPeerId } from './roomCode';
import { Emitter, type ClientMsg, type ClientTransport, type HostMsg, type HostTransport, type LinkStatus } from './transport';

const SOFT_ERRORS = ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'];
// PeerJS's bundled public TURN servers have been retired. The same-origin
// WebSocket transport covers networks where a direct ICE path isn't available.
const options = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] } };

export function createPeerHost(room: string): HostTransport {
  let status: LinkStatus = 'connecting';
  let reason: string | undefined;
  let closed = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  const messages = new Emitter<[ClientMsg, string]>();
  const peers = new Emitter<[string, boolean]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  /** clientId -> the connection that proved it owns that id with a hello. */
  const conns = new Map<string, DataConnection>();

  const setStatus = (s: LinkStatus, why?: string) => {
    if (closed || (status === s && reason === why)) return;
    status = s;
    reason = why;
    statuses.emit(s, why);
  };

  const peer = new Peer(hostPeerId(room), options);

  const scheduleReconnect = () => {
    if (closed || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (!closed && !peer.destroyed && peer.disconnected) peer.reconnect();
    }, 2000);
  };

  const drop = (conn: DataConnection) => {
    for (const [id, c] of conns) {
      if (c === conn) {
        conns.delete(id);
        peers.emit(id, false);
      }
    }
  };

  peer.on('open', () => setStatus('open'));
  peer.on('disconnected', () => {
    setStatus('connecting', 'disconnected');
    scheduleReconnect();
  });
  peer.on('error', (err) => {
    if (err.type === 'unavailable-id') {
      // Another page holds this room's id (often our own page from before a reload).
      // The session decides: retry the same code, or make a new one.
      setStatus('closed', 'id-taken');
      peer.destroy();
    } else if (SOFT_ERRORS.includes(err.type)) {
      setStatus('connecting', err.type);
      scheduleReconnect();
    }
  });

  peer.on('connection', (conn) => {
    conn.on('data', (raw) => {
      const env = acceptEnvelope(raw, room, 'host', HOST_ID);
      if (!env) return;
      if (env.body.t === 'hello') {
        const old = conns.get(env.from);
        if (old && old !== conn) old.close();
        conns.set(env.from, conn);
        conn.send(makeEnvelope(room, 'host', HOST_ID, { t: 'helloAck' }, env.from));
        peers.emit(env.from, true);
        return;
      }
      // Only the connection that said hello for this id may speak for it.
      if (conns.get(env.from) !== conn) return;
      const msg = cleanClientMsg(env.body);
      if (msg) messages.emit(msg, env.from);
    });
    conn.on('close', () => drop(conn));
    conn.on('error', () => drop(conn));
  });

  return {
    kind: 'peer',
    status: () => status,
    reason: () => reason,
    onStatus: (cb) => statuses.on(cb),
    send(body: HostMsg, to?: string) {
      if (to !== undefined) {
        const conn = conns.get(to);
        if (conn?.open) conn.send(makeEnvelope(room, 'host', HOST_ID, body, to));
        return;
      }
      const env = makeEnvelope(room, 'host', HOST_ID, body);
      for (const conn of conns.values()) if (conn.open) conn.send(env);
    },
    onMessage: (cb) => messages.on(cb),
    onPeerChange: (cb) => peers.on(cb),
    close() {
      closed = true;
      status = 'closed';
      if (reconnectTimer) clearTimeout(reconnectTimer);
      conns.clear();
      if (!peer.destroyed) peer.destroy();
      messages.clear();
      peers.clear();
      statuses.clear();
    },
  };
}

export function createPeerClient(room: string, clientId: string): ClientTransport {
  let status: LinkStatus = 'connecting';
  let reason: string | undefined;
  let closed = false;
  let conn: DataConnection | null = null;
  let helloTimer: ReturnType<typeof setInterval> | null = null;
  const messages = new Emitter<[HostMsg]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();

  const setStatus = (s: LinkStatus, why?: string) => {
    if (closed || status === s) return;
    status = s;
    reason = why;
    if (s !== 'connecting' && helloTimer) {
      clearInterval(helloTimer);
      helloTimer = null;
    }
    statuses.emit(s, why);
  };

  const peer = new Peer(options);

  peer.on('open', () => {
    if (closed) return;
    const c = peer.connect(hostPeerId(room), { reliable: true, serialization: 'json' });
    conn = c;
    // Nothing is sent before the data channel is open.
    c.on('open', () => {
      if (closed) return;
      const hello = () => c.open && c.send(makeEnvelope(room, 'client', clientId, { t: 'hello' }));
      hello();
      helloTimer = setInterval(hello, 1000);
    });
    c.on('data', (raw) => {
      const env = acceptEnvelope(raw, room, 'client', clientId);
      if (!env) return;
      if (env.body.t === 'helloAck') {
        if (env.to === clientId) setStatus('open');
        return;
      }
      if (status === 'open' && env.body.t !== 'hello') messages.emit(env.body as HostMsg);
    });
    c.on('close', () => setStatus('closed', 'connection-closed'));
    c.on('error', () => setStatus('closed', 'connection-error'));
  });
  // 'peer-unavailable' = no TV with this room code is online.
  peer.on('error', (err) => setStatus('closed', err.type));

  return {
    kind: 'peer',
    status: () => status,
    reason: () => reason,
    onStatus: (cb) => statuses.on(cb),
    send(body: ClientMsg) {
      if (status === 'open' && conn?.open) conn.send(makeEnvelope(room, 'client', clientId, body));
    },
    onMessage: (cb) => messages.on(cb),
    close() {
      closed = true;
      status = 'closed';
      if (helloTimer) clearInterval(helloTimer);
      if (!peer.destroyed) peer.destroy();
      messages.clear();
      statuses.clear();
    },
  };
}
