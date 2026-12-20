/**
 * Saved progress for the 2026 game (TV side).
 * Key: operation-unlock-2026-state. The 2025 game uses other keys and is never touched.
 */
import { SCREEN_ORDER, type Screen } from '../types';
import { createClues, restoreClues, type Clues } from './clues';

export const PROGRESS_KEY = 'operation-unlock-2026-state';

export interface Progress {
  v: 1;
  /** The four visible arcade locks. Each win earns its assigned letter once. */
  unlocked: [boolean, boolean, boolean, boolean];
  clues: Clues;
  /** Present after Bird Call. Resume the puzzle or victory without replaying the film. */
  vault?: 'keys' | 'puzzle' | 'solved';
  screen: Screen;
  muted: boolean;
  roomCode: string | null;
  /** Completed this mission's opening, even if the team has no locks yet. */
  openingSeen?: boolean;
  /** Set once Austin & Madi defeat Professor Crunch (Round 5). */
  homeworkDone?: boolean;
}

/** The part of the Web Storage API we use. Tests pass an in-memory one. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function freshProgress(clues = createClues()): Progress {
  return { v: 1, unlocked: [false, false, false, false], clues, screen: 'intro', muted: false, roomCode: null };
}

export function restartRounds(p: Progress): Progress {
  return { ...freshProgress(p.clues), roomCode: p.roomCode, muted: p.muted, screen: 'game1', openingSeen: true };
}

export function earnedClues(p: Progress): string {
  const { drops } = p.clues;
  return p.unlocked.map((open, i) => open ? drops[i] : '').join('')
    + (p.homeworkDone ? drops[4] : '') + (p.vault ? drops.slice(5) : '');
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadProgress(storage: StorageLike | null = defaultStorage()): Progress {
  if (!storage) return freshProgress();
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return freshProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    const okUnlocked = Array.isArray(p.unlocked) && p.unlocked.length === 4 && p.unlocked.every((u) => typeof u === 'boolean');
    if (p.v !== 1 || !okUnlocked || !SCREEN_ORDER.includes(p.screen as Screen)) return freshProgress();
    const out: Progress = {
      v: 1,
      clues: restoreClues(p.clues),
      unlocked: p.unlocked as Progress['unlocked'],
      screen: p.screen as Screen,
      muted: p.muted === true,
      roomCode: typeof p.roomCode === 'string' && /^[A-Z]{4}$/.test(p.roomCode) ? p.roomCode : null,
    };
    if (p.homeworkDone === true) out.homeworkDone = true;
    if (p.openingSeen === true) out.openingSeen = true;
    if (p.vault === 'keys' || p.vault === 'puzzle' || p.vault === 'solved') out.vault = p.vault;
    else if (out.screen === 'reveal') out.vault = 'keys'; // Legacy saves only recorded reaching the vault.
    // A pre-film save sitting on Round 1 with no locks never showed the opening.
    if (out.screen === 'game1' && !out.openingSeen && !out.unlocked.some(Boolean) && !out.homeworkDone) {
      out.screen = 'intro';
    }
    return out;
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress: Progress, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Storage full or blocked: the game still runs, it just does not remember.
  }
}

export function clearProgress(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(PROGRESS_KEY);
  } catch {
    // ignore
  }
}
