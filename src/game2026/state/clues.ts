/** Private to the host. Only the scrambled board is sent to phones, after the vault opens. */
export const ANSWER = 'MAILBOX';

export interface Clues {
  drops: string;
  board: string;
}

// Seven distinct letters. Enumerate the small set once instead of retrying a
// random shuffle indefinitely (including when randomness is fixed in rehearsal).
function permutations(letters: string): string[] {
  if (letters.length < 2) return [letters];
  return [...letters].flatMap(c => permutations(letters.replace(c, '')).map(rest => c + rest));
}

const drops = ['XM', 'MX', 'XL', 'LX'].flatMap(pair =>
  ['B', 'O'].flatMap(fifth => {
    const firstFour = [...ANSWER].filter(c => !(pair + fifth).includes(c)).join('');
    return permutations(firstFour).map(first => first + fifth + pair);
  }),
).filter(order => !/MAI|AIL|BOX|BAIL/.test(order));

const boards = permutations(ANSWER).filter(word => !/XO|OB/.test(word) && [...word].every((c, i) =>
  c !== ANSWER[i] && (i === 0 || !ANSWER.includes(word.slice(i - 1, i + 1))),
));

function pick(words: string[]): string {
  return words[Math.floor(Math.random() * words.length)];
}

export function shuffleBoard(clues: Clues): Clues {
  return { ...clues, board: pick(boards.filter(b => b !== clues.board && b !== clues.drops)) };
}

export function createClues(previous?: Clues): Clues {
  const order = pick(drops.filter(d => d !== previous?.drops));
  return shuffleBoard({ drops: order, board: previous?.board ?? '' });
}

export function restoreClues(saved?: Clues): Clues {
  if (!saved || !drops.includes(saved.drops)) return createClues();
  const { drops: order, board } = saved;
  return boards.includes(board) && board !== order ? { drops: order, board } : shuffleBoard({ drops: order, board });
}

export function isTileWord(word: string): boolean {
  return word.length === ANSWER.length && [...ANSWER].every(c => word.includes(c));
}
