/**
 * Question deck for Round 5 — HOMEWORK HAVOC vs. PROFESSOR CRUNCH (shared team battle).
 * Generates 8 fresh questions every run:
 *   - 5 guaranteed-fresh 12×12 arithmetic questions (addition, subtraction, multiplication, division)
 *     that never repeat any math prompt already seen in earlier retries
 *   - Keyboard/phone spelling challenge: Meredith & Damian's daughter ("Aubrey")
 *   - Fun family True/False questions (Damian = strongest & most handsome, Homework vs. Christmas)
 */
import { mulberry32 } from './MiniGame';

export type HomeworkKind = 'math' | 'truefalse' | 'spelling';

export interface HomeworkQuestion {
  id: string;
  kind: HomeworkKind;
  mode: 'choice' | 'text';
  tag: string;
  prompt: string;
  /** Answer choices for `mode === 'choice'`; empty array for `mode === 'text'`. */
  options: string[];
  /** Correct option index for `mode === 'choice'`. */
  answer: number;
  /** Normalized accepted answer(s) for `mode === 'text'`. */
  acceptedText?: string[];
  placeholder?: string;
  rightText: string;
  wrongText: string;
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function int(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function makeNumericOptions(correct: number, candidates: number[], rng: () => number): { options: string[]; answer: number } {
  const wrong = new Set<number>();
  for (const c of shuffle(candidates, rng)) {
    if (c > 0 && c !== correct && Number.isInteger(c)) wrong.add(c);
    if (wrong.size >= 3) break;
  }
  let step = 1;
  while (wrong.size < 3) {
    if (correct + step !== correct) wrong.add(correct + step);
    if (wrong.size < 3 && correct - step > 0) wrong.add(correct - step);
    step++;
  }
  const nums = shuffle([correct, ...[...wrong].slice(0, 3)], rng);
  return { options: nums.map(String), answer: nums.indexOf(correct) };
}

function makeAddSub(rng: () => number, id: string, used: Set<string>): HomeworkQuestion {
  for (let attempt = 0; attempt < 80; attempt++) {
    const isAdd = rng() < 0.5;
    if (isAdd) {
      const a = int(rng, 13, 74);
      const b = int(rng, 12, 54);
      const prompt = `${a} + ${b} = ?`;
      if (used.has(prompt) && attempt < 79) continue;
      used.add(prompt);
      const ans = a + b;
      const { options, answer } = makeNumericOptions(ans, [ans - 10, ans + 10, ans - 2, ans + 2, ans - 1, ans + 1], rng);
      return {
        id,
        kind: 'math',
        mode: 'choice',
        tag: 'ADDITION',
        prompt,
        options,
        answer,
        rightText: `BOOM! ${a} + ${b} = ${ans}!`,
        wrongText: 'Professor Crunch cackles! Try again!',
      };
    }
    const b = int(rng, 13, 49);
    const ans = int(rng, 14, 68);
    const a = ans + b;
    const prompt = `${a} − ${b} = ?`;
    if (used.has(prompt) && attempt < 79) continue;
    used.add(prompt);
    const { options, answer } = makeNumericOptions(ans, [ans - 10, ans + 10, ans - 2, ans + 2, ans - 1, ans + 1], rng);
    return {
      id,
      kind: 'math',
      mode: 'choice',
      tag: 'SUBTRACTION',
      prompt,
      options,
      answer,
      rightText: `DIRECT HIT! ${a} − ${b} = ${ans}!`,
      wrongText: 'Oof! Watch that borrow and try again!',
    };
  }
  // Unreachable fallback
  return makeAddSub(rng, id, new Set());
}

function makeMultiply(rng: () => number, id: string, minFactor: number, used: Set<string>): HomeworkQuestion {
  let a = int(rng, minFactor, 12);
  let b = int(rng, minFactor, 12);
  for (let attempt = 0; attempt < 80; attempt++) {
    a = int(rng, minFactor, 12);
    b = int(rng, minFactor, 12);
    if ((a === 10 || b === 10) && attempt < 40) continue;
    const prompt = `${a} × ${b} = ?`;
    const swapped = `${b} × ${a} = ?`;
    if ((used.has(prompt) || used.has(swapped)) && attempt < 79) continue;
    used.add(prompt);
    used.add(swapped);
    const ans = a * b;
    const { options, answer } = makeNumericOptions(ans, [ans - a, ans + a, ans - b, ans + b, ans - 2, ans + 2, ans + 10], rng);
    return {
      id,
      kind: 'math',
      mode: 'choice',
      tag: '12×12 MULTIPLICATION',
      prompt,
      options,
      answer,
      rightText: `A+ CRIT! ${a} × ${b} = ${ans}!`,
      wrongText: 'Professor Crunch swings his pencil! Try again!',
    };
  }
  const ans = a * b;
  const { options, answer } = makeNumericOptions(ans, [ans - a, ans + a, ans - 2, ans + 2], rng);
  return {
    id,
    kind: 'math',
    mode: 'choice',
    tag: '12×12 MULTIPLICATION',
    prompt: `${a} × ${b} = ?`,
    options,
    answer,
    rightText: `A+ CRIT! ${a} × ${b} = ${ans}!`,
    wrongText: 'Professor Crunch swings his pencil! Try again!',
  };
}

function makeDivide(rng: () => number, id: string, minFactor: number, used: Set<string>): HomeworkQuestion {
  let divisor = int(rng, minFactor, 12);
  let quotient = int(rng, minFactor, 12);
  for (let attempt = 0; attempt < 80; attempt++) {
    divisor = int(rng, minFactor, 12);
    quotient = int(rng, minFactor, 12);
    const dividend = divisor * quotient;
    const prompt = `${dividend} ÷ ${divisor} = ?`;
    if (used.has(prompt) && attempt < 79) continue;
    used.add(prompt);
    const { options, answer } = makeNumericOptions(quotient, [quotient - 1, quotient + 1, quotient - 2, quotient + 2, quotient + 3], rng);
    return {
      id,
      kind: 'math',
      mode: 'choice',
      tag: '12×12 DIVISION',
      prompt,
      options,
      answer,
      rightText: `CLEAN SPLIT! ${dividend} ÷ ${divisor} = ${quotient}!`,
      wrongText: 'Not quite! Divide again!',
    };
  }
  const dividend = divisor * quotient;
  const { options, answer } = makeNumericOptions(quotient, [quotient - 1, quotient + 1, quotient + 2], rng);
  return {
    id,
    kind: 'math',
    mode: 'choice',
    tag: '12×12 DIVISION',
    prompt: `${dividend} ÷ ${divisor} = ?`,
    options,
    answer,
    rightText: `CLEAN SPLIT! ${dividend} ÷ ${divisor} = ${quotient}!`,
    wrongText: 'Not quite! Divide again!',
  };
}

/** Check a typed spelling answer cleanly (case-insensitive, trims extra spaces). */
export function isTextAnswerCorrect(q: HomeworkQuestion, raw: string): boolean {
  if (q.mode !== 'text' || !q.acceptedText) return false;
  const clean = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return q.acceptedText.includes(clean);
}

/**
 * Build the 8-question boss deck for Professor Crunch.
 * Pass `excludePrompts` from earlier attempts to guarantee brand-new math questions on every retry!
 */
export function makeHomeworkDeck(seed = Date.now(), excludePrompts?: ReadonlySet<string>): HomeworkQuestion[] {
  const rng = mulberry32(seed);
  const used = new Set<string>(excludePrompts ?? []);

  const q1 = makeAddSub(rng, 'q1-addsub', used);
  const q2 = makeMultiply(rng, 'q2-mul1', 3, used);
  const q3: HomeworkQuestion = {
    id: 'q3-damian-tf',
    kind: 'truefalse',
    mode: 'choice',
    tag: 'TRUE OR FALSE',
    prompt: 'Damian is the strongest, most handsome person in the world.',
    options: ['TRUE', 'FALSE'],
    answer: 0,
    rightText: '100% SCIENTIFICALLY VERIFIED FACT! 💪✨',
    wrongText: 'Even Professor Crunch knows THAT is true!',
  };
  const q4 = makeDivide(rng, 'q4-div1', 3, used);
  const q5: HomeworkQuestion = {
    id: 'q5-aubrey-spell',
    kind: 'spelling',
    mode: 'text',
    tag: 'SPELLING CHALLENGE · TYPE IT!',
    prompt: "Spell the name of Meredith and Damian's daughter:",
    options: [],
    answer: 0,
    acceptedText: ['aubrey'],
    placeholder: 'Type her name…',
    rightText: 'A-U-B-R-E-Y! PERFECT SPELLING! 💖',
    wrongText: 'Check the spelling and try again!',
  };
  const q6 = rng() < 0.65 ? makeMultiply(rng, 'q6-mul2', 6, used) : makeAddSub(rng, 'q6-addsub2', used);
  const q7: HomeworkQuestion = {
    id: 'q7-christmas-tf',
    kind: 'truefalse',
    mode: 'choice',
    tag: 'TRUE OR FALSE',
    prompt: 'Doing extra homework is WAY more fun than opening Christmas presents.',
    options: ['TRUE', 'FALSE'],
    answer: 1,
    rightText: 'OBVIOUSLY FALSE! NICE ONE! 🎁',
    wrongText: 'Wait… you WANT more homework on Christmas?!',
  };
  const q8 = rng() < 0.7 ? makeDivide(rng, 'q8-div2', 6, used) : makeMultiply(rng, 'q8-mul3', 7, used);

  return [q1, q2, q3, q4, q5, q6, q7, q8];
}
