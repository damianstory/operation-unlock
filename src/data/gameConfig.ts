export const CONFIG = {
  // Code configuration (UPDATE THESE WITH REAL CODE)
  code: {
    full: [1, 1, 1, 1],      // Complete 4-digit code
    maddy: [1, 1],            // First two digits
    austin: [1, 1],           // Last two digits
  },

  // Player settings
  player: {
    speed: 3.0,               // pixels per frame
    size: 28,                 // player square size in pixels
  },

  // Enemy settings (for future phases)
  enemies: {
    maddy: {
      count: 2,
      baseSpeed: 2.0,
      maxSpeed: 3.5,
      speedIncreaseRate: 0.02,
    },
    austin: {
      count: 3,
      baseSpeed: 2.5,
      maxSpeed: 4.0,
      speedIncreaseRate: 0.025,
    },
  },

  // Power-up settings (for future phases)
  powerUp: {
    durationMs: 5000,         // 5 seconds
  },

  // Lives
  lives: 3,

  // Timing
  timing: {
    initSequenceDuration: 8000,
    digitRevealDelay: 2000,
    defeatScreenDelay: 2000,
  },

  // Colors (matching Tailwind config for canvas rendering)
  colors: {
    wall: '#C41E3A',           // red-primary
    path: '#1A1A1A',           // bg-secondary
    collectible: '#FFD700',    // gold-bright
    player: '#FFD700',         // gold-bright (temporary)
    playerMaddy: '#E67E22',    // carrot-orange (future)
    playerAustin: '#6B4BA3',   // shake-purple (future)
  },
} as const;
