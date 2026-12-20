import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { makeClientId } from './net/roomCode';
import type { VaultMiss } from './types';
import './clues.css';

function normalizeInput(raw: string): string {
  return raw.toUpperCase().replace(/^\s*THE\b/, '').replace(/[\s.,!?-]/g, '');
}

export function Paw() {
  return (
    <svg aria-hidden="true" viewBox="0 0 50 45" fill="currentColor" className="clue-paw">
      <ellipse cx="17.8" cy="9.2" rx="5.6" ry="8.6" transform="rotate(-9 18 9)" />
      <ellipse cx="32.2" cy="9.2" rx="5.6" ry="8.6" transform="rotate(9 32 9)" />
      <ellipse cx="7" cy="20.3" rx="5" ry="7.7" transform="rotate(-23 7 20)" />
      <ellipse cx="43" cy="20.3" rx="5" ry="7.7" transform="rotate(23 43 20)" />
      <path d="M25 19c-6 0-8 5-12 10-8 9-3 16 5 14 5-2 9-2 14 0 8 2 13-5 5-14-4-5-6-10-12-10Z" />
    </svg>
  );
}

export function GoldTile({ letter }: { letter: string }) {
  return <span className="clue-gold"><Paw /><b>{letter}</b></span>;
}

interface BoardProps {
  board: string;
  miss: VaultMiss;
  phone?: boolean;
  onCheck(word: string, seq: string): void;
  onShuffle(): void;
}

/** Only the bank is shared. Never send unfinished guesses to the other players. */
export function ClueBoard({ board, phone, miss, onShuffle, onCheck }: BoardProps) {
  const [word, setWord] = useState('');
  const [nonce] = useState(makeClientId);
  const [pending, setPending] = useState<{ seq: string; word: string } | null>(null);
  const attempt = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const wrong = pending !== null && pending.word === word && miss.count > 0 && miss.seq === pending.seq;
  const full = word.length === board.length;

  const focusInput = useCallback((selectAll = false) => {
    const el = input.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (selectAll) el.select();
  }, []);

  const edit = useCallback((next: string) => {
    setPending(null);
    setWord(next);
    focusInput(false);
  }, [focusInput]);
  const undo = useCallback(() => edit(word.slice(0, -1)), [edit, word]);

  const canInsertLetter = useCallback((letter: string, replacingAll: boolean) => {
    if (!board.includes(letter)) return false;
    if (replacingAll) return true;
    const el = input.current;
    const start = el?.selectionStart ?? word.length;
    const end = el?.selectionEnd ?? word.length;
    const kept = word.slice(0, start) + word.slice(end);
    return !kept.includes(letter);
  }, [board, word]);

  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return;
    const pos = caret.current;
    caret.current = null;
    input.current.setSelectionRange(pos, pos);
  });

  // Keep typing available after clicking a tile, Shuffle or the TV mute button.
  // M is a puzzle letter here. The actual text field handles selection and paste.
  useEffect(() => {
    if (phone) return;
    const focus = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target === input.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Backspace') {
        // WebKit can navigate away when Backspace starts outside the field.
        e.preventDefault();
        undo();
      } else if (e.key.length === 1 && board.includes(e.key.toUpperCase())) {
        const upper = e.key.toUpperCase();
        e.stopPropagation();
        focusInput(wrong);
        if (!canInsertLetter(upper, wrong)) e.preventDefault();
      }
    };
    window.addEventListener('keydown', focus, true);
    return () => window.removeEventListener('keydown', focus, true);
  }, [phone, board, undo, wrong, focusInput, canInsertLetter]);

  useEffect(() => {
    if (!wrong) return;
    focusInput(true);
  }, [wrong, miss.count, focusInput]);

  return (
    <form className={'clue-board' + (wrong ? ' is-wrong' : '')} onSubmit={e => {
      e.preventDefault();
      if (!full) return;
      const seq = `${nonce}-${++attempt.current}`;
      setPending({ seq, word });
      onCheck(word, seq);
    }}>
      <div className="clue-bank" role="group" aria-label="Scrambled letters">
        {[...board].map(letter => (
          <button type="button" key={letter} aria-label={'Add ' + letter} disabled={word.includes(letter)}
            onClick={() => edit(word + letter)}><GoldTile letter={letter} /></button>
        ))}
      </div>
      <div className="clue-instruction" role="status" data-miss-seq={miss.seq}>
        <span key={wrong ? miss.count : 0}>
          {wrong ? '✕ Not quite! Try another order.' : phone ? 'Tap the letters to build your answer.' : 'Type or tap all seven letters to make one word.'}
        </span>
      </div>
      <div className={'clue-answer' + (wrong ? (miss.count % 2 === 0 ? ' is-shake-a' : ' is-shake-b') : '')}>
        {[...board].map((_, i) => (
          phone && word[i]
            ? <button type="button" key={i} aria-label={'Remove ' + word[i]} onClick={() => edit(word.slice(0, i) + word.slice(i + 1))}>{word[i]}</button>
            : <span key={i} aria-hidden="true" className={i === word.length ? 'is-next' : ''} />
        ))}
        {!phone && <input ref={input} type="text" aria-label="Your answer" autoFocus autoComplete="off" spellCheck={false}
          autoCorrect="off" value={word} onKeyDown={e => {
            // Preserve selection and caret on invalid or duplicate keys.
            if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.nativeEvent.isComposing) {
              if (!canInsertLetter(e.key.toUpperCase(), false)) e.preventDefault();
            }
          }} onChange={e => {
            const raw = e.target.value;
            const next = normalizeInput(raw);
            if (![...next].every(c => board.includes(c)) || new Set(next).size !== next.length) return;
            const rawStart = e.target.selectionStart;
            const pos = rawStart === null ? null : Math.min(next.length, normalizeInput(raw.slice(0, rawStart)).length);
            if (next !== word) {
              caret.current = pos;
              edit(next);
            } else {
              if (pos !== null) {
                e.target.value = next;
                e.target.setSelectionRange(pos, pos);
              }
              if (pending !== null) {
                caret.current = pos;
                edit(next);
              }
            }
          }} />}
      </div>
      <div className="clue-actions">
        <button type="button" onClick={() => {
          onShuffle();
          focusInput(wrong);
        }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3" />
          </svg>Shuffle
        </button>
        <button type="button" disabled={!word} onClick={undo}>Undo</button>
        <button type="button" disabled={!word} onClick={() => edit('')}>Clear</button>
        <button className="clue-check" type="submit" disabled={!full}>Check answer</button>
      </div>
    </form>
  );
}
