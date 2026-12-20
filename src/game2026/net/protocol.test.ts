import { describe, expect, it } from 'vitest';
import { acceptEnvelope, cleanClientMsg, makeEnvelope } from './protocol';

describe('envelope filter', () => {
  const ok = makeEnvelope('ABCD', 'client', 'phone-1', { t: 'action', down: true });

  it('accepts a good phone message on the TV', () => {
    expect(acceptEnvelope(ok, 'ABCD', 'host', 'host')).not.toBeNull();
  });

  it('drops a wrong room and a wrong version', () => {
    expect(acceptEnvelope(ok, 'WXYZ', 'host', 'host')).toBeNull();
    expect(acceptEnvelope({ ...ok, v: 2 }, 'ABCD', 'host', 'host')).toBeNull();
  });

  it('drops messages going the same direction as the reader', () => {
    // Another phone tab must not read a phone message.
    expect(acceptEnvelope(ok, 'ABCD', 'client', 'phone-2')).toBeNull();
    const fromHost = makeEnvelope('ABCD', 'host', 'host', { t: 'pong', ts: 1 });
    expect(acceptEnvelope(fromHost, 'ABCD', 'host', 'host')).toBeNull();
  });

  it('drops a message addressed to another phone, keeps one for this phone or for all', () => {
    const toOne = makeEnvelope('ABCD', 'host', 'host', { t: 'joinResult', ok: false }, 'phone-1');
    expect(acceptEnvelope(toOne, 'ABCD', 'client', 'phone-2')).toBeNull();
    expect(acceptEnvelope(toOne, 'ABCD', 'client', 'phone-1')).not.toBeNull();
    const toAll = makeEnvelope('ABCD', 'host', 'host', { t: 'pong', ts: 1 });
    expect(acceptEnvelope(toAll, 'ABCD', 'client', 'phone-2')).not.toBeNull();
  });

  it('drops junk', () => {
    expect(acceptEnvelope(null, 'ABCD', 'host', 'host')).toBeNull();
    expect(acceptEnvelope('hello', 'ABCD', 'host', 'host')).toBeNull();
    expect(acceptEnvelope({ ...ok, body: undefined }, 'ABCD', 'host', 'host')).toBeNull();
    expect(acceptEnvelope({ ...ok, from: '' }, 'ABCD', 'host', 'host')).toBeNull();
  });
});

describe('phone message checks', () => {
  it('requires a current puzzle identifier and a complete seven-letter guess', () => {
    const guess = { t: 'vaultGuess', id: 'round', word: 'IXOMABL' } as const;
    expect(cleanClientMsg(guess)).toEqual(guess);
    expect(cleanClientMsg({ ...guess, seq: 'p-abc-1' })).toEqual({ ...guess, seq: 'p-abc-1' });
    expect(cleanClientMsg({ ...guess, seq: 's'.repeat(64) })).toEqual({ ...guess, seq: 's'.repeat(64) });
    expect(cleanClientMsg({ ...guess, seq: '' })).toBeNull();
    expect(cleanClientMsg({ ...guess, seq: 's'.repeat(65) })).toBeNull();
    expect(cleanClientMsg({ ...guess, seq: 1 as unknown as string })).toBeNull();
    expect(cleanClientMsg({ ...guess, word: 'ABC' })).toBeNull();
    expect(cleanClientMsg({ ...guess, word: 'ABCDEF!' })).toBeNull();
    expect(cleanClientMsg({ ...guess, id: '' })).toBeNull();
    expect(cleanClientMsg({ t: 'vaultShuffle', id: 'round' })).not.toBeNull();
    expect(cleanClientMsg({ t: 'vaultShuffle', id: 'a'.repeat(65) })).toBeNull();
  });

  it('drops numbers that are not finite and wrong types', () => {
    expect(cleanClientMsg({ t: 'move', x: NaN })).toBeNull();
    expect(cleanClientMsg({ t: 'move', x: Infinity })).toBeNull();
    expect(cleanClientMsg({ t: 'move', x: 'left' as unknown as number })).toBeNull();
    expect(cleanClientMsg({ t: 'action', down: 1 as unknown as boolean })).toBeNull();
    expect(cleanClientMsg({ t: 'quizAnswer', q: 0.5, choice: 1 })).toBeNull();
  });

  it('keeps good messages and drops unknown types', () => {
    expect(cleanClientMsg({ t: 'move', x: 0.4 })).toEqual({ t: 'move', x: 0.4 });
    expect(cleanClientMsg({ t: 'assist' })).toEqual({ t: 'assist' });
    expect(cleanClientMsg({ t: 'leave' })).toEqual({ t: 'leave' });
    expect(cleanClientMsg({ t: 'action', down: false })).not.toBeNull();
    expect(cleanClientMsg({ t: 'join', role: 'maddy' })).not.toBeNull();
    expect(cleanClientMsg({ t: 'join', role: 'santa' as never })).toBeNull();
    expect(cleanClientMsg({ t: 'cheer', kind: 'squeak' })).not.toBeNull();
    expect(cleanClientMsg({ t: 'quizText', q: 4, text: 'Aubrey' })).toEqual({ t: 'quizText', q: 4, text: 'Aubrey' });
    expect(cleanClientMsg({ t: 'quizText', q: 4, text: 'x'.repeat(50) })).toBeNull();
    expect(cleanClientMsg({ t: 'helloAck' })).toBeNull();
    expect(cleanClientMsg({ t: 'selfDestruct' } as never)).toBeNull();
  });
});
