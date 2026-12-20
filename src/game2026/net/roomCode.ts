/** Letters that are easy to read on a TV and to say out loud (no I, O, or vowels: no accidental words). */
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';

export function makeRoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += LETTERS[Math.floor(random() * LETTERS.length)];
  return code;
}

/** PeerJS id of the TV for a room. Phones connect to this id. */
export function hostPeerId(room: string): string {
  return `operation-unlock-2026-${room}`;
}

export function channelName(room: string): string {
  return `ou2026-${room}`;
}

export function makeClientId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return 'p-' + Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
}
