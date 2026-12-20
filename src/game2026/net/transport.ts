/**
 * TV <-> phone messaging. Everything goes through ControllerTransport, so the
 * wire can be swapped later (Supabase Realtime, PartyKit, ...) without touching the game.
 *
 * Pass 1 ships two transports with no backend and no keys:
 *   - broadcastTransport.ts : BroadcastChannel, same browser, works offline
 *   - peerTransport.ts      : WebRTC through the public PeerJS broker, real phones
 * links.ts combines them. To add a transport: implement HostTransport / ClientTransport
 * and return it from links.ts.
 */
import type { CheerKind, PublicState, Role } from '../types';

/** Phone -> TV. Phones send intent only; the TV owns the game. */
export type ClientMsg =
  | { t: 'leave' }
  | { t: 'assist' }
  | { t: 'vaultKey'; down: boolean }
  | { t: 'vaultGuess'; id: string; word: string; seq?: string }
  | { t: 'vaultShuffle'; id: string }
  | { t: 'join'; role: Role; name?: string }
  /** Slide track position, 0 (left) to 1 (right). */
  | { t: 'move'; x: number }
  /** A pad button went down or came up. `b: 2` = the second button. */
  | { t: 'action'; down: boolean; b?: 2 }
  | { t: 'cheer'; kind: CheerKind }
  | { t: 'quizAnswer'; q: number; choice: number }
  | { t: 'quizText'; q: number; text: string }
  /** Start / ready / skip a card. */
  | { t: 'advance' }
  | { t: 'ping'; ts: number };

/** TV -> phone. */
export type HostMsg =
  | { t: 'stateSync'; s: PublicState }
  | { t: 'joinResult'; ok: boolean; role?: Role; reason?: string }
  | { t: 'pong'; ts: number };

/** Link handshake, used by every transport. */
export type LinkMsg = { t: 'hello' } | { t: 'helloAck' };

export type Body = ClientMsg | HostMsg | LinkMsg;

export interface Envelope {
  v: 1;
  room: string;
  /** c2h = phone to TV, h2c = TV to phone. */
  dir: 'c2h' | 'h2c';
  /** Sender: a phone's clientId, or 'host'. */
  from: string;
  /** Receiver clientId. Missing = everyone on that side. */
  to?: string;
  body: Body;
}

export type LinkStatus = 'connecting' | 'open' | 'closed';
export type Unsub = () => void;

export interface ControllerTransport {
  readonly kind: 'broadcast' | 'peer' | 'composite';
  status(): LinkStatus;
  /** Why the link is closed, when known (for example 'id-taken'). */
  reason(): string | undefined;
  onStatus(cb: (status: LinkStatus, reason?: string) => void): Unsub;
  close(): void;
}

/** TV side. */
export interface HostTransport extends ControllerTransport {
  /** `to` = one phone. No `to` = all phones. */
  send(body: HostMsg, to?: string): void;
  onMessage(cb: (body: ClientMsg, from: string) => void): Unsub;
  /** A phone finished (or lost) the link handshake. */
  onPeerChange(cb: (clientId: string, up: boolean) => void): Unsub;
}

/** Phone side. */
export interface ClientTransport extends ControllerTransport {
  send(body: ClientMsg): void;
  onMessage(cb: (body: HostMsg) => void): Unsub;
}

/** Tiny event helper shared by the transports. */
export class Emitter<A extends unknown[]> {
  private subs = new Set<(...args: A) => void>();
  on(cb: (...args: A) => void): Unsub {
    this.subs.add(cb);
    return () => this.subs.delete(cb);
  }
  emit(...args: A): void {
    for (const cb of [...this.subs]) cb(...args);
  }
  clear(): void {
    this.subs.clear();
  }
}
