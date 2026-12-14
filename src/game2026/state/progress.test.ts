import { describe, expect, it } from 'vitest';
import { PROGRESS_KEY, freshProgress, loadProgress, saveProgress, type StorageLike } from './progress';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  };
}

describe('2026 progress', () => {
  it('starts fresh with nothing saved', () => {
    expect(loadProgress(memoryStorage())).toEqual(freshProgress());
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
    saveProgress({ v: 1, unlocked: [true, true, false, false], screen: 'game3', muted: true, roomCode: 'BCDF' }, store);
    expect(loadProgress(store)).toEqual({ v: 1, unlocked: [true, true, false, false], screen: 'game3', muted: true, roomCode: 'BCDF' });
    saveProgress({ v: 1, unlocked: [true, true, true, true], screen: 'birds', muted: false, roomCode: 'BCDF', homeworkDone: true }, store);
    expect(loadProgress(store).homeworkDone).toBe(true);
  });

  it('falls back to fresh on corrupt, old-version or odd values', () => {
    expect(loadProgress(memoryStorage({ [PROGRESS_KEY]: '{not json' }))).toEqual(freshProgress());
    expect(loadProgress(memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 0, unlocked: [true, true, true, true], screen: 'reveal' }) }))).toEqual(freshProgress());
    expect(loadProgress(memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 1, unlocked: [true], screen: 'stage1' }) }))).toEqual(freshProgress());
    expect(loadProgress(memoryStorage({ [PROGRESS_KEY]: JSON.stringify({ v: 1, unlocked: [true, false, false, false], screen: 'stage1' }) }))).toEqual(freshProgress());
  });

  it('does not touch the 2025 keys', () => {
    const store = memoryStorage({ 'operation-unlock-state': 'legacy' });
    saveProgress(freshProgress(), store);
    expect(store.data['operation-unlock-state']).toBe('legacy');
  });

  it('works with no storage at all', () => {
    expect(loadProgress(null)).toEqual(freshProgress());
    expect(() => saveProgress(freshProgress(), null)).not.toThrow();
  });
});
