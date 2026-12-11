/**
 * The four mini-games, in play order. Each entry has what the TV shows on the
 * how-to card, what the phone pad looks like, and how to start the game.
 * To change wording, edit here. To change difficulty, edit CONFIG (config.ts).
 */
import { CONFIG } from '../config';
import type { GameSlot, PadSpec, PlayerRole } from '../types';
import { Boba } from './Boba';
import { Guinea } from './Guinea';
import { Hoops } from './Hoops';
import type { MiniGame } from './MiniGame';
import { Protein } from './Protein';

export interface LegendItem {
  art: string;
  label: string;
  tone?: 'good' | 'bad' | 'bonus';
}

export interface GameInfo {
  slot: GameSlot;
  id: 'hoops' | 'boba' | 'protein' | 'guinea';
  /** Whose game it is. */
  star: PlayerRole;
  icon: string;
  title: string;
  /** Two or three words under the player's name. */
  short: string;
  /** One sentence a spectator understands in three seconds. */
  objective: string;
  howTo: string[];
  legend: LegendItem[];
  pad: PadSpec;
  create(attempt: number, seed: number): MiniGame;
}

export const GAMES: Record<GameSlot, GameInfo> = {
  1: {
    slot: 1,
    id: 'hoops',
    star: 'austin',
    icon: '🏀',
    title: 'BUZZER BEATER',
    short: 'BASKETBALL',
    objective: `Score ${CONFIG.hoops.targetPoints} points before the ${CONFIG.hoops.seconds}-second buzzer.`,
    howTo: [
      'Slide to set your shot POWER. Austin loads the shot live as you slide.',
      'Press SHOOT. Swish = 3, off the rim = 2, gold money ball = 5.',
      'The hoop starts to move, then the defender jumps. Shoot when he is down.',
      '3 in a row = ON FIRE: double points.',
    ],
    legend: [
      { art: 'hoops/ball', label: 'Swish +3', tone: 'good' },
      { art: 'hoops/ball-money', label: 'Money Ball +5', tone: 'bonus' },
      { art: 'hoops/defender-jump', label: 'Dodge Blocks', tone: 'bad' },
    ],
    pad: { move: 'SHOT POWER', action: 'SHOOT!', action2: null, hold: false },
    create: (attempt, seed) => new Hoops(attempt, seed),
  },
  2: {
    slot: 2,
    id: 'boba',
    star: 'maddy',
    icon: '🧋',
    title: 'BOBA RUSH',
    short: 'BOBA TEA',
    objective: `Serve ${CONFIG.boba.orders} customers. Lose all ${CONFIG.boba.lives} shop stars and the shop closes.`,
    howTo: [
      'Slide the cup under the chutes. Each chute glows with what drops next.',
      'Every order needs at least 1 boba pearl AND at least 1 matching fruit!',
      'Wrong fruit knocks 2 out of the cup. Chili, sock, or onion costs a star.',
      'Catch a mascara wand and it smudges your screen — wiggle fast to wipe it off!',
    ],
    legend: [
      { art: 'boba/pearl', label: 'Catch Pearls', tone: 'good' },
      { art: 'boba/pearl-gold', label: 'Gold Pearl +3', tone: 'bonus' },
      { art: 'boba/hazard-mascara', label: 'Mascara Smudge!', tone: 'bad' },
      { art: 'boba/gross-chili', label: 'Avoid Gross', tone: 'bad' },
    ],
    pad: { move: 'SLIDE THE CUP', action: null, action2: null, hold: false },
    create: (attempt, seed) => new Boba(attempt, seed),
  },
  3: {
    slot: 3,
    id: 'protein',
    star: 'austin',
    icon: '🥤',
    title: 'PROTEIN INVADERS',
    short: 'PROTEIN',
    objective: 'Blast 3 waves of junk food, then beat the Mega Pizza. You have 3 hearts.',
    howTo: [
      'Slide to move the shaker. HOLD the button to fire protein scoops.',
      'Grease drops and molten cheese cost a heart. Dumbbells give cover.',
      'Dodge hair conditioner bottles — if they hit you, wiggle to wipe the screen!',
      'Catch glowing lightning bolts for triple-scoop rapid fire.',
    ],
    legend: [
      { art: 'protein/enemy-burger', label: 'Armored (2 HP)', tone: 'bad' },
      { art: 'protein/hazard-conditioner', label: 'Conditioner Spill!', tone: 'bad' },
      { art: 'protein/boss-pizza', label: 'Mega Pizza Boss', tone: 'bad' },
      { art: 'protein/powerup-bolt', label: 'Triple Scoop', tone: 'bonus' },
    ],
    pad: { move: 'MOVE THE SHAKER', action: 'FIRE!', action2: null, hold: true },
    create: (attempt, seed) => new Protein(attempt, seed),
  },
  4: {
    slot: 4,
    id: 'guinea',
    star: 'maddy',
    icon: '🐹',
    title: 'WHEEK-LYMPICS',
    short: 'GUINEA PIG GYMNASTICS',
    objective: "Reach the finish with a judges' score of 9.0. Three crashes and you are out.",
    howTo: [
      'Three levels: FLOOR, BEAM, HIGH BAR. Tap UP or DOWN constantly — never stay in one lane!',
      'Watch out for Cody the golden retriever sprinting toward you, hurdles, and guinea pig poops!',
      'Grab carrots (+1), stars (+2), and Olympic medals (+3) to impress the judges.',
    ],
    legend: [
      { art: 'guinea/obs-cody-1', label: 'Dodge Cody!', tone: 'bad' },
      { art: 'guinea/obs-poop', label: 'Dodge Poops!', tone: 'bad' },
      { art: 'guinea/treat-carrot', label: '+1 Pt', tone: 'good' },
      { art: 'guinea/treat-medal', label: '+3 Pts', tone: 'bonus' },
    ],
    pad: { move: null, action: '▲ UP', action2: '▼ DOWN', hold: false },
    create: (attempt, seed) => new Guinea(attempt, seed),
  },
};
