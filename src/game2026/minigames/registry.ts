/** Round order, phone controls, retry objectives and game constructors. */
import { CONFIG } from '../config';
import type { GameSlot, PadSpec, PlayerRole } from '../types';
import { Boba } from './Boba';
import { Guinea } from './Guinea';
import { Hoops } from './Hoops';
import type { MiniGame } from './MiniGame';
import { Protein } from './Protein';

export interface GameInfo {
  slot: GameSlot;
  id: 'hoops' | 'boba' | 'protein' | 'guinea';
  /** Whose game it is. */
  star: PlayerRole;
  title: string;
  /** One sentence a spectator understands in three seconds. */
  objective: string;
  pad: PadSpec;
  create(attempt: number, seed: number): MiniGame;
}

export const GAMES: Record<GameSlot, GameInfo> = {
  1: {
    slot: 1,
    id: 'hoops',
    star: 'austin',
    title: 'BUZZER BEATER',
    objective: `Score ${CONFIG.hoops.targetPoints} points before the ${CONFIG.hoops.seconds}-second buzzer.`,
    pad: { move: 'SHOT POWER', action: 'SHOOT!', action2: null, hold: false },
    create: (attempt, seed) => new Hoops(attempt, seed),
  },
  2: {
    slot: 2,
    id: 'boba',
    star: 'maddy',
    title: 'BOBA RUSH',
    objective: `Serve ${CONFIG.boba.orders} customers. Lose all ${CONFIG.boba.lives} shop stars and the shop closes.`,
    pad: { move: 'SLIDE THE CUP', action: null, action2: null, hold: false },
    create: (attempt, seed) => new Boba(attempt, seed),
  },
  3: {
    slot: 3,
    id: 'protein',
    star: 'austin',
    title: 'PROTEIN INVADERS',
    objective: 'Blast 3 waves of junk food, then beat the Mega Pizza. You have 3 hearts.',
    pad: { move: 'MOVE THE SHAKER', action: 'FIRE!', action2: null, hold: true },
    create: (attempt, seed) => new Protein(attempt, seed),
  },
  4: {
    slot: 4,
    id: 'guinea',
    star: 'maddy',
    title: 'CODY’S RALLY',
    objective: `Move Gerald onto the ring and bump ${CONFIG.guinea.returns} volleyballs back over the net before you run out of hearts.`,
    pad: { move: 'SLIDE GERALD', action: 'BUMP!', action2: null, hold: false },
    create: (attempt, seed) => new Guinea(attempt, seed),
  },
};
