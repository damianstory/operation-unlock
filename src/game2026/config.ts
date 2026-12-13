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
    targetPoints: 20,
    /** Seconds on the game clock. */
    seconds: 35,
    /** Seconds elapsed before the hoop starts moving and the defender jumps in. */
    defenderAtSeconds: 8,
    /** Seconds elapsed before clutch time (faster hoop + faster defender). */
    clutchAtSeconds: 22,
    /** Half the width of the rim opening. Bigger = easier. */
    rimHalfWidth: 57,
    /** Hoop slide speed in the first, middle and last third of the game (pixels per second). */
    hoopSpeed: [0, 150, 240] as [number, number, number],
    /** Seconds between defender jumps. */
    defenderBeat: 2.2,
    /** Every Nth shot is a gold "money ball" worth 5. */
    moneyBallEvery: 5,
    /** Seconds added when the Family Hype Meter fills up. */
    hypeSeconds: 5,
    maxTimeBonuses: 2,
  },

  /** Round 2 — Maddy — BOBA RUSH. Slider = move the cup. */
  boba: {
    /** Customers to serve to win. */
    orders: 9,
    /** Shop stars (lives). */
    lives: 3,
    /** Good catches needed for order 1; later orders need a few more. */
    firstOrderSize: 5,
    /** Seconds a customer waits for order 1; later customers are less patient. */
    patience: 16.5,
    /** How fast things fall at the start (pixels per second). */
    fallSpeed: 440,
    cupWidth: 164,
    cupSpeed: 1620,
  },

  /** Round 3 — Austin — PROTEIN INVADERS. Slider = move, hold the button = fire. */
  protein: {
    lives: 3,
    /** Shots per second while the button is held. */
    fireRate: 3.5,
    shakerSpeed: 1350,
    /** Hit points of the pizza boss in wave 4. */
    bossHp: 34,
    /** How fast the rows march at the start of wave 1 (pixels per second). */
    marchSpeed: 77,
    /** Seconds of triple shot from a power-up. */
    powerSeconds: 6,
    familyPowerSeconds: 4.5,
    familyCooldown: 15,
  },

  /** Round 4 — Maddy — WHEEK-LYMPICS. Two buttons: up and down between floor, beam and high bar. */
  guinea: {
    lives: 3,
    /** Seconds from start to the finish line. */
    seconds: 75,
    /** Share of all carrot points on the course that the judges want for a 9.0 (0.52 = 52%). */
    targetShare: 0.52,
    /** Scroll speed at the start and at the end (pixels per second). */
    speed: [485, 725] as [number, number],
  },

  /** Round 5 — Austin & Maddy (Shared Boss) — HOMEWORK HAVOC vs. PROFESSOR CRUNCH. */
  homework: {
    bossName: 'PROFESSOR CRUNCH',
    /** Wrong answers before a try is lost. */
    lives: 3,
    /** Total questions to defeat the Homework Monster. */
    questions: 8,
    /** Visual countdown seconds per question (silent — no ticking audio). */
    questionSeconds: 10,
  },

  // ---------------------------------------------------------------------------
  // 3. TEAM STAKES & RETRIES
  // Each round before Birds allows 1 retry (2 tries total). Losing both tries
  // resets Austin & Maddy back to Round 1 as a team! Bird Call is excluded.
  // ---------------------------------------------------------------------------
  team: {
    /** Total tries per round before a Team Wipeout resets back to Round 1. */
    maxTriesPerRound: 2,
  },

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
      { name: 'Veery', audio: '/audio/2026/birds/veery.mp3' },
      { name: 'Winter Wren', audio: '/audio/2026/birds/winter-wren.mp3' },
      { name: 'Olive-sided Flycatcher', audio: '/audio/2026/birds/olive-sided-flycatcher.mp3' },
      { name: 'Ovenbird', audio: '/audio/2026/birds/ovenbird.mp3' },
      { name: 'American Bittern', audio: '/audio/2026/birds/american-bittern.mp3' },
    ] as BirdClip[],
    /** Wrong answers to mix in (credible Canadian species). */
    decoys: [
      'Hermit Thrush',
      "Swainson's Thrush",
      'Eastern Wood-Pewee',
      'Least Flycatcher',
      'Great Crested Flycatcher',
      'Scarlet Tanager',
      'Bobolink',
      'House Wren',
      'Sora',
      'Belted Kingfisher',
      'Northern Saw-whet Owl',
      'Rose-breasted Grosbeak',
    ],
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
