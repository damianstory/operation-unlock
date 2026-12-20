import { describe, expect, it } from 'vitest';
import { PROGRESS_KEY, earnedClues, freshProgress, loadProgress, restartRounds, saveProgress, type StorageLike } from './progress';
import { isTileWord, restoreClues } from './clues';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  };
}

function expectFresh(store: StorageLike | null) {
  const p = loadProgress(store);
  expect(p).toEqual(freshProgress(p.clues));
  expect(isTileWord(p.clues.drops)).toBe(true);
  expect(restoreClues(p.clues)).toEqual(p.clues);
}

describe('2026 progress', () => {
  it('starts fresh with nothing saved', () => {
    expectFresh(memoryStorage());
  });

  it('remembers the opening before any locks are earned and clears it on a fresh start', () => {
    const store = memoryStorage();
    saveProgress({ ...freshProgress(), screen: 'lobby', openingSeen: true }, store);
    expect(loadProgress(store).openingSeen).toBe(true);
    saveProgress(freshProgress(), store);
    expect(loadProgress(store).openingSeen).toBeUndefined();
  });

  it('sends a pre-opening Round 1 save back to the intro, but keeps Round 1 once the opening was seen', () => {
    const preOpening = memoryStorage({
      [PROGRESS_KEY]: JSON.stringify({ v: 1, unlocked: [false, false, false, false], screen: 'game1', muted: false, roomCode: 'BCDF' }),
    });
    expect(loadProgress(preOpening).screen).toBe('intro');

    const postOpening = memoryStorage({
      [PROGRESS_KEY]: JSON.stringify({ v: 1, unlocked: [false, false, false, false], screen: 'game1', muted: false, roomCode: 'BCDF', openingSeen: true }),
    });
    expect(loadProgress(postOpening).screen).toBe('game1');
  });

  it('keeps unlocks and the screen through save and load', () => {
    const store = memoryStorage();
    const { clues } = freshProgress();
    saveProgress({ v: 1, clues, unlocked: [true, true, false, false], screen: 'game3', muted: true, roomCode: 'BCDF' }, store);
    expect(loadProgress(store)).toEqual({ v: 1, clues, unlocked: [true, true, false, false], screen: 'game3', muted: true, roomCode: 'BCDF' });
    saveProgress({ v: 1, clues, unlocked: [true, true, true, true], screen: 'birds', muted: false, roomCode: 'BCDF', homeworkDone: true }, store);
    expect(loadProgress(store).homeworkDone).toBe(true);
  });

  it('falls back to fresh on corrupt, old-version or odd values', () => {
    expectFresh(memoryStorage({ [PROGRESS_KEY]: '{not json' }));
    expectFresh(memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 0, unlocked: [true, true, true, true], screen: 'reveal' }) }));
    expectFresh(memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 1, unlocked: [true], screen: 'stage1' }) }));
    expectFresh(memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 1, unlocked: [true, false, false, false], screen: 'stage1' }) }));
  });

  it('awards legacy wins once and keeps the same letters after a team reset', () => {
    for (let n = 0; n <= 6; n++) {
      const legacy = { v: 1, unlocked: [1,2,3,4].map(i => i <= n), roomCode: 'BCDF',
        screen: ['game1','game2','game3','game4','homework','birds','reveal'][n], homeworkDone: n >= 5 };
      const store = memoryStorage({ [PROGRESS_KEY]: JSON.stringify(legacy) });
      const p = loadProgress(store);
      expect(earnedClues(p)).toBe(p.clues.drops.slice(0, n === 6 ? 7 : n));
      expect(p.vault).toBe(n === 6 ? 'keys' : undefined);
      saveProgress(p, store);
      expect(loadProgress(store)).toEqual(p);
      const reset = restartRounds(p);
      expect(earnedClues(reset)).toBe('');
      expect(reset.clues).toEqual(p.clues);
      expect(reset.roomCode).toBe('BCDF');
    }
  });

  it('keeps the exact puzzle and solved checkpoints', () => {
    const store = memoryStorage();
    for (const vault of ['puzzle', 'solved'] as const) {
      saveProgress({ ...freshProgress(), unlocked: [true,true,true,true], homeworkDone: true, screen: 'reveal', vault }, store);
      const p = loadProgress(store);
      expect(p.vault).toBe(vault);
      expect(earnedClues(p)).toBe(p.clues.drops);
      expect(loadProgress(store).clues).toEqual(p.clues);
    }
  });

  it('does not touch the 2025 keys', () => {
    const store = memoryStorage({ 'operation-unlock-state': 'legacy' });
    saveProgress(freshProgress(), store);
    expect(store.data['operation-unlock-state']).toBe('legacy');
  });

  it('works with no storage at all', () => {
    expectFresh(null);
    expect(() => saveProgress(freshProgress(), null)).not.toThrow();
  });
});
