import { describe, expect, it, vi } from 'vitest';
import { ANSWER, createClues, isTileWord, restoreClues, shuffleBoard } from './clues';

describe('the seven clues', () => {
  it('protects the two surprises, changes each mission and never shuffles into the answer', () => {
    let previous = createClues();
    for (let i = 0; i < 150; i++) {
      const clues = createClues(previous);
      expect(clues.drops).not.toEqual(previous.drops);
      expect(clues.board).not.toEqual(previous.board);
      expect(isTileWord(clues.drops)).toBe(true);
      expect(clues.drops.slice(4)).toMatch(/^[BO](?:X[ML]|[ML]X)$/);
      expect(clues.drops).not.toMatch(/MAI|AIL|BOX|BAIL/);
      const next = shuffleBoard(clues);
      expect(next.drops).toEqual(clues.drops);
      expect(next.board).not.toEqual(clues.board);
      for (const word of [clues.board, next.board]) {
        expect(isTileWord(word)).toBe(true);
        expect(word).not.toBe(clues.drops);
        expect(word).not.toMatch(/MA|AI|IL|LB|BO|OX|XO|OB/);
        expect([...word].some((c, index) => c === ANSWER[index])).toBe(false);
      }
      previous = next;
    }
  });

  it('repairs a bad board without changing rewards, even with fixed randomness', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const clues = createClues();
      expect(restoreClues({ ...clues, board: ANSWER })).toEqual(clues);
      expect(shuffleBoard(clues).board).not.toBe(clues.board);
      expect(isTileWord('MMMILOX')).toBe(false);
      expect(isTileWord('MAILBOXX')).toBe(false);
    } finally { random.mockRestore(); }
  });
});
