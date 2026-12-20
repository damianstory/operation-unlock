/** Shared types for the TV app, the phone app and the transport. */

export type PlayerRole = 'austin' | 'maddy';
export type Role = PlayerRole | 'crowd';

/** Saved screens, in play order. */
export type Screen = 'intro' | 'lobby' | 'game1' | 'game2' | 'game3' | 'game4' | 'homework' | 'birds' | 'reveal';
export type GameSlot = 1 | 2 | 3 | 4;

export type CheerKind = 'swish' | 'boba' | 'squeak' | 'confetti';

/** What the phone of the active player shows during a mini-game. */
export interface PadSpec {
  /** Label over the slide track, or null for no track. */
  move: string | null;
  /** Label of the big button, or null for no button. */
  action: string | null;
  /** Label of a second button, or null. */
  action2: string | null;
  /** true = holding the button matters (charge, auto-fire). */
  hold: boolean;
}

export interface VaultKeys {
  mode: 'dual' | 'shared' | 'host';
  austin: boolean;
  maddy: boolean;
  percent: number;
}

export interface VaultMiss {
  count: number;
  seq: string;
}

/** What a phone needs to draw its pad. Sent by the TV in every stateSync. */
export interface PublicState {
  vault?: VaultKeys | null;
  puzzle?: { id: string; board: string; misses: Record<PlayerRole, VaultMiss> } | null;
  screen: Screen;
  /** brief = how-to card, ready = countdown, playing, card = win / lose card, idle = no game. */
  phase: 'idle' | 'film' | 'brief' | 'ready' | 'playing' | 'judging' | 'card';
  /** True only when the opening film is buffering or in host recovery. */
  filmRecovering?: boolean;
  tier?: number;
  support?: PlayerRole | null;
  assistWait?: number;
  /** The phone that controls the mini-game right now (null = laptop only). */
  controller: PlayerRole | null;
  /** Whose mini-game it is. */
  star: PlayerRole | null;
  pad: PadSpec | null;
  gameTitle: string;
  /** Only supplied by Buzzer Beater. The TV owns the shot cooldown. */
  canShoot?: boolean;
  rewardLabel?: string;
  lives: number;
  hype: number;
  unlockedCount: number;
  roster: RosterEntry[];
  quiz: QuizPublic | null;
  soundLocked: boolean;
}

export interface RosterEntry {
  clientId: string;
  role: Role;
  connected: boolean;
}

export interface QuizPublic {
  kind?: 'birds' | 'homework';
  birdMode?: 'sound' | 'sight';
  mode?: 'choice' | 'text';
  index: number;
  total: number;
  prompt: string;
  options: string[];
  eliminated: number[];
  locked: boolean;
  strikes: number;
  maxStrikes: number;
  placeholder?: string;
  seconds?: number;
  feedback?: string;
  correctChoice?: number;
}

export function screenGame(screen: Screen): GameSlot | null {
  if (screen === 'game1') return 1;
  if (screen === 'game2') return 2;
  if (screen === 'game3') return 3;
  if (screen === 'game4') return 4;
  return null;
}

export const SCREEN_ORDER: Screen[] = ['intro', 'lobby', 'game1', 'game2', 'game3', 'game4', 'homework', 'birds', 'reveal'];
