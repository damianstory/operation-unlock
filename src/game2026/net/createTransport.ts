/**
 * Picks and combines the transports.
 *   TV:    listens on BroadcastChannel AND PeerJS at the same time.
 *   Phone: tries both; the first one that finishes the handshake wins.
 *
 * To move to Supabase Realtime or PartyKit later, build that transport in the two
 * places marked SWAP below. Nothing else in the game needs to change.
 */
import { createBroadcastClient, createBroadcastHost } from './broadcastTransport';
import { createPeerClient, createPeerHost } from './peerTransport';
import { Emitter, type ClientMsg, type ClientTransport, type HostMsg, type HostTransport, type LinkStatus } from './transport';

/** `?transport=bc` or `?transport=peer` forces one transport (tests, Dev toolbar). */
export type ForcedTransport = 'bc' | 'peer' | null;

export function readForcedTransport(search: string): ForcedTransport {
  const v = new URLSearchParams(search).get('transport');
  return v === 'bc' || v === 'peer' ? v : null;
}

export interface HostLink extends HostTransport {
  bcStatus(): LinkStatus;
  peerStatus(): LinkStatus;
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
      if (up) routes.set(id, t);
      else if (routes.get(id) !== t) return;
      else routes.delete(id);
      peers.emit(id, up);
    });
    t.onStatus((_, why) => statuses.emit(link.status(), why));
    return t;
  };

  // SWAP: add or replace host transports here.
  const bc = forced === 'peer' ? null : wire(createBroadcastHost(room));
  let peer = forced === 'bc' ? null : wire(createPeerHost(room));

  const link: HostLink = {
    kind: 'composite',
    status: () => (bc?.status() === 'open' || peer?.status() === 'open' ? 'open' : 'connecting'),
    reason: () => peer?.reason(),
    bcStatus: () => bc?.status() ?? 'closed',
    peerStatus: () => peer?.status() ?? 'closed',
    onStatus: (cb) => statuses.on(cb),
    send(body: HostMsg, to?: string) {
      if (to !== undefined) {
        routes.get(to)?.send(body, to);
        return;
      }
      bc?.send(body);
      peer?.send(body);
    },
    onMessage: (cb) => messages.on(cb),
    onPeerChange: (cb) => peers.on(cb),
    retryPeer() {
      if (closed || forced === 'bc') return;
      const old = peer;
      for (const [id, t] of routes) if (t === old) routes.delete(id);
      old?.close();
      peer = wire(createPeerHost(room));
      statuses.emit(link.status(), undefined);
    },
    close() {
      closed = true;
      bc?.close();
      peer?.close();
      messages.clear();
      peers.clear();
      statuses.clear();
    },
  };
  return link;
}

export interface ClientLink extends ClientTransport {
  /** Which transport won: 'broadcast', 'peer', or null while connecting. */
  via(): 'broadcast' | 'peer' | null;
  /** Reconnect now if the link is down (the phone woke up). */
  kick(): void;
}

const SILENCE_MS = 5000;

export function createClientLink(room: string, clientId: string, forced: ForcedTransport = null): ClientLink {
  const messages = new Emitter<[HostMsg]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  let status: LinkStatus = 'connecting';
  let reason: string | undefined;
  let closed = false;
  let winner: ClientTransport | null = null;
  let bc: ClientTransport | null = null;
  let peer: ClientTransport | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryDelay = 2000;
  let lastHeard = Date.now();

  const setStatus = (s: LinkStatus, why?: string) => {
    if (status === s && reason === why) return;
    status = s;
    reason = why;
    statuses.emit(s, why);
  };

  const attach = (t: ClientTransport) => {
    t.onMessage((body) => {
      if (t !== winner) return;
      lastHeard = Date.now();
      messages.emit(body);
    });
    t.onStatus((s, why) => {
      if (closed) return;
      if (s === 'open' && !winner) {
        // First transport to finish the handshake wins. Close the other one.
        winner = t;
        lastHeard = Date.now();
        retryDelay = 2000;
        if (t === bc) {
          peer?.close();
          peer = null;
        } else {
          bc?.close();
          bc = null;
        }
        setStatus('open');
      } else if (s === 'closed') {
        if (t === winner) restart(why);
        else if (t === peer) {
          // PeerJS could not reach the TV yet. Try again soon; BroadcastChannel keeps trying by itself.
          peer = null;
          reason = why;
          statuses.emit(status, why);
          scheduleRetry();
        }
      }
    });
    return t;
  };

  const startPeer = () => {
    if (closed || winner || peer || forced === 'bc') return;
    // SWAP: build the phone side of another transport here.
    peer = attach(createPeerClient(room, clientId));
  };

  const scheduleRetry = () => {
    if (closed || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      startPeer();
    }, retryDelay);
    retryDelay = Math.min(5000, retryDelay + 1000);
  };

  const start = () => {
    if (closed) return;
    if (forced !== 'peer' && !bc) {
      const t = createBroadcastClient(room, clientId);
      if (t.status() !== 'closed') bc = attach(t);
    }
    startPeer();
  };

  function restart(why?: string) {
    if (closed) return;
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    winner = null;
    bc?.close();
    peer?.close();
    bc = null;
    peer = null;
    setStatus('connecting', why);
    start();
  }

  // The TV sends state 5 times a second. Long silence = the link is dead even if nobody told us.
  const watchdog = setInterval(() => {
    if (status === 'open' && Date.now() - lastHeard > SILENCE_MS) restart('silence');
  }, 1000);

  start();

  return {
    kind: 'composite',
    status: () => status,
    reason: () => reason,
    via: () => (winner ? (winner.kind as 'broadcast' | 'peer') : null),
    onStatus: (cb) => statuses.on(cb),
    send(body: ClientMsg) {
      winner?.send(body);
    },
    onMessage: (cb) => messages.on(cb),
    kick() {
      if (status !== 'open') restart('kick');
    },
    close() {
      closed = true;
      clearInterval(watchdog);
      if (retryTimer) clearTimeout(retryTimer);
      bc?.close();
      peer?.close();
      messages.clear();
      statuses.clear();
    },
  };
}
