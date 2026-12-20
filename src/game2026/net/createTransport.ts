/**
 * Picks and combines the transports.
 * The TV listens on all available transports. Phones prefer a direct path,
 * then race the relay without waiting for WebRTC to time out.
 */
import { createBroadcastClient, createBroadcastHost } from './broadcastTransport';
import { createPeerClient, createPeerHost } from './peerTransport';
import { createRelayClient, createRelayHost } from './relayTransport';
import { Emitter, type ClientMsg, type ClientTransport, type HostMsg, type HostTransport, type LinkStatus } from './transport';

export type ForcedTransport = 'bc' | 'peer' | 'relay' | null;

export function readForcedTransport(search: string): ForcedTransport {
  const v = new URLSearchParams(search).get('transport');
  return v === 'bc' || v === 'peer' || v === 'relay' ? v : null;
}

export interface HostLink extends HostTransport {
  bcStatus(): LinkStatus;
  peerStatus(): LinkStatus;
  relayStatus(): LinkStatus;
  /** Build the PeerJS side again with the same room code (after 'id-taken'). */
  retryPeer(): void;
}

export function createHostLink(room: string, forced: ForcedTransport = null): HostLink {
  const messages = new Emitter<[ClientMsg, string]>();
  const peers = new Emitter<[string, boolean]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  /** Which transport each phone last spoke on. */
  const routes = new Map<string, HostTransport>();
  let closed = false;

  const wire = (t: HostTransport): HostTransport => {
    t.onMessage((body, from) => {
      routes.set(from, t);
      messages.emit(body, from);
    });
    t.onPeerChange((id, up) => {
      // A losing handshake must never steal the route or evict a joined player.
      if (up || routes.get(id) !== t) return;
      routes.delete(id);
      peers.emit(id, up);
    });
    t.onStatus((_, why) => statuses.emit(link.status(), why));
    return t;
  };

  const bc = !forced || forced === 'bc' ? wire(createBroadcastHost(room)) : null;
  const relay = !forced || forced === 'relay' ? wire(createRelayHost(room)) : null;
  function direct() {
    if ((forced && forced !== 'peer') || !window.RTCPeerConnection) return null;
    try { return wire(createPeerHost(room)); } catch { return null; }
  }
  let peer = direct();

  const link: HostLink = {
    kind: 'composite',
    status: () => ([bc, peer, relay].some(t => t?.status() === 'open') ? 'open' : 'connecting'),
    reason: () => peer?.reason(),
    bcStatus: () => bc?.status() ?? 'closed',
    peerStatus: () => peer?.status() ?? 'closed',
    relayStatus: () => relay?.status() ?? 'closed',
    onStatus: (cb) => statuses.on(cb),
    send(body: HostMsg, to?: string) {
      if (to !== undefined) {
        routes.get(to)?.send(body, to);
        return;
      }
      bc?.send(body);
      peer?.send(body);
      relay?.send(body);
    },
    onMessage: (cb) => messages.on(cb),
    onPeerChange: (cb) => peers.on(cb),
    retryPeer() {
      if (closed || forced === 'bc') return;
      const old = peer;
      for (const [id, t] of routes) if (t === old) routes.delete(id);
      old?.close();
      peer = direct();
      statuses.emit(link.status(), undefined);
    },
    close() {
      closed = true;
      bc?.close();
      peer?.close();
      relay?.close();
      messages.clear();
      peers.clear();
      statuses.clear();
    },
  };
  return link;
}

export interface ClientLink extends ClientTransport {
  via(): ClientTransport['kind'] | null;
  kick(): void;
  retry(): void;
}

const SILENCE_MS = 5000;
const RELAY_GRACE_MS = 1500;
const ATTEMPT_MS = 10000;

export function createClientLink(room: string, clientId: string, forced: ForcedTransport = null): ClientLink {
  const messages = new Emitter<[HostMsg]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  const candidates = new Set<ClientTransport>();
  let winner: ClientTransport | null = null;
  let closed = false;
  let reason: string | undefined;
  let started = 0;
  let lastSync = 0;
  let relayAt = Infinity;
  let restartAt = Infinity;

  function drop(t: ClientTransport) {
    candidates.delete(t);
    t.close();
  }

  function tryLink(create: () => ClientTransport) {
    let t: ClientTransport;
    try { t = create(); } catch { return; } // WebRTC or WebSocket unavailable
    if (t.status() === 'closed') return t.close();
    candidates.add(t);
    t.onMessage(body => {
      if (!candidates.has(t) || t.status() !== 'open') return;
      // A broker, socket, or even a helloAck alone doesn't prove the TV is sending state.
      if (body.t === 'stateSync') {
        lastSync = Date.now();
        if (!winner) {
          winner = t;
          relayAt = restartAt = Infinity;
          for (const other of candidates) if (other !== t) drop(other);
          reason = undefined;
          statuses.emit('open', undefined);
        }
      }
      if (winner === t) messages.emit(body);
    });
    t.onStatus((status, why) => {
      if (status !== 'closed' || !candidates.has(t)) return;
      drop(t);
      if (t === winner) return restart(why);
      if (forced) restartAt = Math.min(restartAt, Date.now() + 2500);
      else if (t.kind === 'relay') relayAt = Date.now() + 2500;
      else if (t.kind === 'peer' && ![...candidates].some(c => c.kind === 'relay')) relayAt = Date.now();
    });
  }

  function restart(why?: string) {
    if (closed) return;
    const wasRelay = winner?.kind === 'relay';
    winner = null;
    for (const t of candidates) drop(t);
    reason = why;
    statuses.emit('connecting', why);
    started = Date.now();
    restartAt = started + ATTEMPT_MS;
    relayAt = Infinity;
    if (!forced || forced === 'bc') tryLink(() => createBroadcastClient(room, clientId));
    if ((!forced || forced === 'peer') && window.RTCPeerConnection) tryLink(() => createPeerClient(room, clientId));
    if (forced === 'relay' || (!forced && (wasRelay || !window.RTCPeerConnection))) startRelay();
    else if (!forced) relayAt = started + RELAY_GRACE_MS;
  }

  function startRelay() {
    relayAt = Infinity;
    tryLink(() => createRelayClient(room, clientId));
  }

  const watchdog = setInterval(() => {
    const now = Date.now();
    if (winner) {
      if (now - lastSync > SILENCE_MS) restart('silence');
    } else if (now >= restartAt) restart('timeout');
    else if (now >= relayAt) startRelay();
  }, 250);
  restart();

  return {
    kind: 'composite',
    status: () => closed ? 'closed' : winner ? 'open' : 'connecting',
    reason: () => reason,
    via: () => winner?.kind ?? null,
    onStatus: cb => statuses.on(cb),
    send(body: ClientMsg) { winner?.send(body); },
    onMessage: cb => messages.on(cb),
    kick() {
      if (winner ? Date.now() - lastSync > SILENCE_MS : Date.now() - started > 500) restart('wake');
    },
    retry: () => restart('manual'),
    close() {
      closed = true;
      clearInterval(watchdog);
      winner = null;
      for (const t of candidates) drop(t);
      messages.clear();
      statuses.clear();
    },
  };
}
