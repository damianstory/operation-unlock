/**
 * OPERATION UNLOCK 2026 — the one file to tune.
 *
 * Everything a person may want to change is here:
 *   1. The lock code              -> CONFIG.code
 *   2. Each mini-game's difficulty -> CONFIG.hoops / boba / protein / guinea
 *   3. What happens after a fail   -> CONFIG.forgiveness
 *   4. The bird-call final round   -> CONFIG.birds
 */

export interface BirdClip {
  /** The right answer. */
  name: string;
  /** Audio file in public/ (about 3 seconds). */
  audio: string;
}

export const CONFIG = {
  // ---------------------------------------------------------------------------
  // 1. THE LOCK CODE
  // >>> SWAP IN THE REAL 4-CHARACTER LOCK COMBINATION HERE BEFORE CHRISTMAS. <<<
  // One character per mini-game: [Basketball, Boba, Protein, Guinea pig].
  // The bird round is the last lock before the vault opens.
  // Note: this value ships inside the public JavaScript bundle.
  // ---------------------------------------------------------------------------
  code: ['2', '0', '2', '6'] as [string, string, string, string],

  /** false = characters stay hidden until the final Vault Reveal. true = show each one when its game is won. */
  revealCharactersEarly: false,

  /** true = no screen shake. */
  reducedMotion: false,

  // ---------------------------------------------------------------------------
  // 2. THE FOUR MINI-GAMES (played in this order: Austin, Maddy, Austin, Maddy)
  // ---------------------------------------------------------------------------

  /** Round 1 — Austin — BUZZER BEATER. Slider = shot power, button = shoot. */
  hoops: {
    /** Points needed to win. */
    targetPoints: 25,
    /** Seconds on the game clock. */
    seconds: 90,
    /** Half the width of the rim opening. Bigger = easier. */
    rimHalfWidth: 62,
    /** Hoop slide speed in the first, middle and last third of the game (pixels per second). */
    hoopSpeed: [0, 130, 210] as [number, number, number],
    /** Seconds between defender jumps. */
    defenderBeat: 2.5,
    /** Every Nth shot is a gold "money ball" worth 5. */
    moneyBallEvery: 5,
    /** Seconds added when the Family Hype Meter fills up. */
    hypeSeconds: 8,
  },

  /** Round 2 — Maddy — BOBA RUSH. Slider = move the cup. */
  boba: {
    /** Customers to serve to win. */
    orders: 8,
    /** Shop stars (lives). */
    lives: 3,
    /** Good catches needed for order 1; later orders need a few more. */
    firstOrderSize: 5,
    /** Seconds a customer waits for order 1; later customers are less patient. */
    patience: 17,
    /** How fast things fall at the start (pixels per second). */
    fallSpeed: 360,
    cupWidth: 170,
    cupSpeed: 1500,
  },

  /** Round 3 — Austin — PROTEIN INVADERS. Slider = move, hold the button = fire. */
  protein: {
    lives: 3,
    /** Shots per second while the button is held. */
    fireRate: 3.2,
    shakerSpeed: 1300,
    /** Hit points of the pizza boss in wave 3. */
    bossHp: 30,
    /** How fast the rows march at the start of wave 1 (pixels per second). */
    marchSpeed: 70,
    /** Seconds of triple shot from a power-up. */
    powerSeconds: 6,
  },

  /** Round 4 — Maddy — WHEEK-LYMPICS. Two buttons: up and down between floor, beam and high bar. */
  guinea: {
    lives: 3,
    /** Seconds from start to the finish line. */
    seconds: 85,
    /** Share of all carrot points on the course that the judges want for a 9.0 (0.5 = half). */
    targetShare: 0.5,
    /** Scroll speed at the start and at the end (pixels per second). */
    speed: [430, 640] as [number, number],
  },

  // ---------------------------------------------------------------------------
  // 3. AFTER A FAIL
  // A fail is real: the game starts again from zero. Each retry is a little kinder,
  // so the family is never stuck for long on Christmas morning.
  // ---------------------------------------------------------------------------
  forgiveness: {
    /** Each retry slows the game by this much (0.08 = 8%). */
    slowPerRetry: 0.08,
    /** The most it can slow down in total. */
    maxSlow: 0.2,
    /** From this try on, the player also gets extra lives (or extra clock). */
    assistFromAttempt: 3,
    assistExtraLives: 1,
  },

  hype: {
    /** Meter is 0-100. Each family cheer adds this much. */
    perCheer: 4,
    /** Most cheers the TV accepts per phone per second. */
    maxCheersPerSecond: 6,
  },

  timing: {
    stageClearSeconds: 6,
    funFactSeconds: 3.5,
    revealLockSeconds: 1.2,
  },

  // ---------------------------------------------------------------------------
  // 4. ROUND 5 — THE BIRD-CALL FINALE
  // A family member is "called in" to name five birds from their calls.
  // ---------------------------------------------------------------------------
  birds: {
    /** Who gets called in. Change the name here. */
    agent: 'MEREDITH',
    /** Wrong answers before the birds fly off and the round restarts. */
    strikes: 3,
    clips: [
      { name: 'Cardinal', audio: '/audio/birds/cardinal.mp3' },
      { name: 'Chickadee', audio: '/audio/birds/chickadee.mp3' },
      { name: 'Common Loon', audio: '/audio/birds/common-loon.mp3' },
      { name: 'White-throated Sparrow', audio: '/audio/birds/white-throated-sparrow.mp3' },
      { name: 'Red-winged Blackbird', audio: '/audio/birds/red-winged-blackbird.mp3' },
    ] as BirdClip[],
    /** Wrong answers to mix in. */
    decoys: ['Blue Jay', 'Robin', 'Mourning Dove', 'Canada Goose', 'Crow', 'Goldfinch', 'Great Horned Owl', 'House Sparrow', 'Wood Thrush', 'Eastern Bluebird'],
  },
} as const;

/** Logical screen size. All game coordinates use this space. */
export const BOARD = {
  width: 1920,
  height: 1080,
  /** Play field (inside the curtains). */
  left: 340,
  right: 1580,
} as const;

/** How much slower a retry runs: 1 on the first try, down to (1 - maxSlow). */
export function retrySpeed(attempt: number): number {
  const f = CONFIG.forgiveness;
  return 1 - Math.min(f.maxSlow, Math.max(0, attempt - 1) * f.slowPerRetry);
}
