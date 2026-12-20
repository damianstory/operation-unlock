/**
 * Envelope rules. Pure functions, tested in protocol.test.ts.
 * Every transport uses these, so a tab never reads a message meant for another tab.
 */
import type { Body, ClientMsg, Envelope } from './transport';

export type Side = 'host' | 'client';
export const HOST_ID = 'host';

export function makeEnvelope(room: string, side: Side, from: string, body: Body, to?: string): Envelope {
  const env: Envelope = { v: 1, room, dir: side === 'host' ? 'h2c' : 'c2h', from, body };
  if (to !== undefined) env.to = to;
  return env;
}

/**
 * Should this side read this envelope? Returns the envelope, or null to drop it.
 * Drops: wrong version, wrong room, own-side direction, and a `to` for someone else.
 */
export function acceptEnvelope(raw: unknown, room: string, side: Side, selfId: string): Envelope | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const env = raw as Partial<Envelope>;
  if (env.v !== 1 || env.room !== room) return null;
  if (env.dir !== (side === 'host' ? 'c2h' : 'h2c')) return null;
  if (typeof env.from !== 'string' || env.from.length === 0 || env.from.length > 64) return null;
  if (env.to !== undefined && env.to !== selfId) return null;
  const body = env.body as { t?: unknown } | undefined;
  if (typeof body !== 'object' || body === null || typeof body.t !== 'string') return null;
  return env as Envelope;
}

const ROLES = ['austin', 'maddy', 'crowd'];
const CHEERS = ['swish', 'boba', 'squeak', 'confetti'];

/**
 * Check a phone message before the TV uses it. Returns null for anything malformed.
 * Numbers must be finite here; the game clamps them to their range afterwards.
 */
export function cleanClientMsg(body: Body): ClientMsg | null {
  const b = body as Record<string, unknown> & { t: string };
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  switch (b.t) {
    case 'join':
      return typeof b.role === 'string' && ROLES.includes(b.role) ? (body as ClientMsg) : null;
    case 'move':
      return num(b.x) ? (body as ClientMsg) : null;
    case 'vaultKey':
      return typeof b.down === 'boolean' ? (body as ClientMsg) : null;
    case 'vaultGuess':
    case 'vaultShuffle':
      if (typeof b.id !== 'string' || !b.id || b.id.length > 64) return null;
      if (b.t === 'vaultGuess') {
        if (typeof b.word !== 'string' || !/^[A-Z]{7}$/.test(b.word)) return null;
        if (b.seq !== undefined && (typeof b.seq !== 'string' || !b.seq || b.seq.length > 64)) return null;
      }
      return body as ClientMsg;
    case 'action':
      return typeof b.down === 'boolean' && (b.b === undefined || b.b === 2) ? (body as ClientMsg) : null;
    case 'cheer':
      return typeof b.kind === 'string' && CHEERS.includes(b.kind) ? (body as ClientMsg) : null;
    case 'quizAnswer':
      return num(b.q) && num(b.choice) && Number.isInteger(b.q) && Number.isInteger(b.choice) ? (body as ClientMsg) : null;
    case 'quizText':
      return num(b.q) && Number.isInteger(b.q) && typeof b.text === 'string' && b.text.length <= 40 ? (body as ClientMsg) : null;
    case 'ping':
      return num(b.ts) ? (body as ClientMsg) : null;
    case 'leave':
    case 'assist':
    case 'advance':
      return body as ClientMsg;
    default:
      return null;
  }
}
