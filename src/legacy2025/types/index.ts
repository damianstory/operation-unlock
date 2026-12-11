export type PlayerId = 'maddy' | 'austin';

export type GameScreen =
  | 'init'
  | 'menu'
  | 'instructions'
  | 'game'
  | 'victory'
  | 'defeat'
  | 'finalBoss'
  | 'finalBossReveal'
  | 'final';

export type Direction = 'up' | 'down' | 'left' | 'right' | 'none';

export interface Position {
  x: number;
  y: number;
}

export interface Enemy {
  id: number;
  position: Position;
  direction: Direction;
  speed: number;
}

export interface PlayerState {
  complete: boolean;
  revealedLetters: string[] | null;
}

export interface GameState {
  currentScreen: GameScreen;
  currentPlayer: PlayerId | null;
  maddy: PlayerState;
  austin: PlayerState;
  finalBossComplete: boolean;
  finalBossRevealedLetters: string[] | null;
}
