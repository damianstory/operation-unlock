export const CONFIG = {
  // Code configuration - Letters spelling B-O-L-T
  code: {
    full: ['B', 'O', 'L', 'T'],   // Complete 4-letter code in correct order
    maddy: ['B'],                  // Maddy reveals B
    austin: ['L'],                 // Austin reveals L
    finalBoss: ['O', 'T'],         // Final Boss reveals O and T (scrambled - not in order!)
  },

  // Player settings
  player: {
    speed: 3.0,               // pixels per frame
    size: 22,                 // player square size in pixels (reduced for easier corner navigation)
  },

  // Enemy settings
  enemies: {
    maddy: {
      count: 2,
      baseSpeed: 1.5,         // Slowed from 2.0
      maxSpeed: 2.5,          // Slowed from 3.5
      speedIncreaseRate: 0.015,
    },
    austin: {
      count: 3,
      baseSpeed: 1.8,         // Slowed from 2.5
      maxSpeed: 3.0,          // Slowed from 4.0
      speedIncreaseRate: 0.02,
    },
  },

  // Power-up settings
  powerUp: {
    durationMs: 5000,         // 5 seconds
  },

  // Lives
  lives: 5,                   // Increased from 3

  // Timing
  timing: {
    initSequenceDuration: 8000,
    digitRevealDelay: 2000,
    defeatScreenDelay: 2000,
  },

  // Colors (matching Tailwind config for canvas rendering)
  colors: {
    wall: '#C41E3A',           // red-primary (default)
    path: '#1A1A1A',           // bg-secondary
    collectible: '#FFD700',    // gold-bright (default)
    player: '#FFD700',         // gold-bright (default)
    // Player-specific theming
    wallMaddy: '#C41E3A',      // red walls for Maddy
    wallAustin: '#228B22',     // forest green walls for Austin
    collectibleMaddy: '#E67E22', // orange (carrots)
    collectibleAustin: '#6B4BA3', // purple (protein shakes)
    playerMaddy: '#E67E22',    // carrot-orange
    playerAustin: '#6B4BA3',   // shake-purple
    enemyMaddy: '#8B0000',     // dark red enemies
    enemyAustin: '#006400',    // dark green enemies
  },
} as const;
