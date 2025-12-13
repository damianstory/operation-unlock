# Operation Unlock - Technical Specifications

## Technology Stack

### Core Technologies
- **Framework:** React 18+ (for component-based architecture and state management)
- **Language:** TypeScript (type safety for game logic)
- **Build Tool:** Vite (fast development and optimized production builds)
- **Styling:** Tailwind CSS + CSS Modules (utility-first with scoped custom styles)
- **Audio:** Howler.js (reliable cross-browser audio playback)
- **State Management:** React Context + localStorage (simple, no external dependencies)

### Hosting & Deployment
- **Domain:** OperationUnlock.ca
- **Hosting:** Netlify or Vercel (free tier sufficient)
- **SSL:** Automatic via hosting provider

### Development Tools
- **Package Manager:** npm or pnpm
- **Linting:** ESLint + Prettier
- **Testing:** Manual testing sufficient for scope

---

## Project Structure

```
operation-unlock/
├── public/
│   ├── audio/
│   │   ├── music/
│   │   │   └── background-theme.mp3
│   │   ├── sfx/
│   │   │   ├── chomp.mp3
│   │   │   ├── gulp.mp3
│   │   │   ├── powerup.mp3
│   │   │   ├── victory.mp3
│   │   │   ├── death.mp3
│   │   │   └── gameover.mp3
│   │   └── birds/
│   │       ├── cardinal.mp3
│   │       ├── chickadee.mp3
│   │       ├── common-loon.mp3
│   │       ├── white-throated-sparrow.mp3
│   │       └── red-winged-blackbird.mp3
│   └── sprites/
│       ├── characters/
│       │   ├── gerald.png (guinea pig - smooth cartoon)
│       │   ├── professor-protein.png (gorilla - smooth cartoon)
│       │   ├── cat.png (pixelated)
│       │   ├── dog.png (pixelated)
│       │   └── zookeeper.png (pixelated)
│       ├── collectibles/
│       │   ├── carrot.png (pixelated)
│       │   ├── mega-carrot.png (pixelated, glowing)
│       │   ├── protein-shake.png (pixelated)
│       │   └── mega-shake.png (pixelated, glowing)
│       └── ui/
│           ├── life-guinea-pig.png
│           └── life-gorilla.png
├── src/
│   ├── components/
│   │   ├── InitSequence/
│   │   ├── MainMenu/
│   │   ├── InstructionScreen/
│   │   ├── Game/
│   │   │   ├── Maze.tsx
│   │   │   ├── Player.tsx
│   │   │   ├── Enemy.tsx
│   │   │   ├── Collectible.tsx
│   │   │   ├── PowerUp.tsx
│   │   │   └── HUD.tsx
│   │   ├── VictoryScreen/
│   │   ├── DefeatScreen/
│   │   ├── BonusRound/
│   │   └── FinalReveal/
│   ├── hooks/
│   │   ├── useGameState.ts
│   │   ├── useKeyboard.ts
│   │   ├── useAudio.ts
│   │   └── useLocalStorage.ts
│   ├── context/
│   │   └── GameContext.tsx
│   ├── utils/
│   │   ├── maze.ts
│   │   ├── pathfinding.ts
│   │   └── collision.ts
│   ├── data/
│   │   ├── mazeLayout.ts
│   │   ├── gameConfig.ts
│   │   └── birdQuestions.ts
│   ├── types/
│   │   └── index.ts
│   ├── App.tsx
│   └── main.tsx
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── vite.config.ts
```

---

## Data Structures

### Game Configuration
```typescript
// src/data/gameConfig.ts

export const CONFIG = {
  // Code configuration (UPDATE THESE WITH REAL CODE)
  code: {
    full: [1, 1, 1, 1],      // Complete 4-digit code
    maddy: [1, 1],            // First two digits
    austin: [1, 1],           // Last two digits
  },

  // Collectibles (tune during testing)
  collectibles: {
    total: 75,
    powerUps: 4,
  },

  // Power-up settings
  powerUp: {
    durationMs: 5000,         // 5 seconds
  },

  // Lives
  lives: 3,

  // Enemy settings
  enemies: {
    maddy: {
      count: 2,
      baseSpeed: 2.0,         // pixels per frame
      maxSpeed: 3.5,
      speedIncreaseRate: 0.02, // per collectible
    },
    austin: {
      count: 3,
      baseSpeed: 2.5,         // faster than Maddy
      maxSpeed: 4.0,
      speedIncreaseRate: 0.025,
    },
  },

  // Player settings
  player: {
    speed: 3.0,               // pixels per frame
  },

  // Timing
  timing: {
    initSequenceDuration: 8000, // ms
    digitRevealDelay: 2000,     // ms per digit in slot machine
    defeatScreenDelay: 2000,    // ms before switching players
  },
} as const;
```

### Type Definitions
```typescript
// src/types/index.ts

export type PlayerId = 'maddy' | 'austin';

export type GameScreen =
  | 'init'
  | 'menu'
  | 'instructions'
  | 'game'
  | 'victory'
  | 'defeat'
  | 'bonus'
  | 'final';

export interface PlayerState {
  complete: boolean;
  revealedDigits: number[] | null;
}

export interface GameState {
  currentScreen: GameScreen;
  currentPlayer: PlayerId | null;
  maddy: PlayerState;
  austin: PlayerState;
  bonusComplete: boolean;
}

export interface Position {
  x: number;
  y: number;
}

export interface Entity {
  position: Position;
  direction: Direction;
  speed: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right' | 'none';

export interface MazeCell {
  x: number;
  y: number;
  isWall: boolean;
  hasCollectible: boolean;
  hasPowerUp: boolean;
}

export interface GameSession {
  player: Entity;
  enemies: Entity[];
  maze: MazeCell[][];
  collectiblesRemaining: number;
  lives: number;
  powerUpActive: boolean;
  powerUpEndTime: number | null;
}

export interface BirdQuestion {
  id: string;
  correctBird: string;
  audioFile: string;
}
```

### Maze Layout
```typescript
// src/data/mazeLayout.ts

// 0 = path, 1 = wall
// Maze should be approximately 21x21 cells for 90-120 second gameplay
export const MAZE_LAYOUT: number[][] = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1],
  [1,0,1,1,0,1,1,1,1,0,1,0,1,1,1,1,0,1,1,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,1,1,0,1,0,1,1,1,1,1,1,1,0,1,0,1,1,0,1],
  [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
  [1,1,1,1,0,1,1,1,1,0,1,0,1,1,1,1,0,1,1,1,1],
  [1,1,1,1,0,1,0,0,0,0,0,0,0,0,0,1,0,1,1,1,1],
  [1,1,1,1,0,1,0,1,1,0,0,0,1,1,0,1,0,1,1,1,1],
  [0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,0],
  [1,1,1,1,0,1,0,1,1,1,1,1,1,1,0,1,0,1,1,1,1],
  [1,1,1,1,0,1,0,0,0,0,0,0,0,0,0,1,0,1,1,1,1],
  [1,1,1,1,0,1,0,1,1,1,1,1,1,1,0,1,0,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1],
  [1,0,1,1,0,1,1,1,1,0,1,0,1,1,1,1,0,1,1,0,1],
  [1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1],
  [1,1,0,1,0,1,0,1,1,1,1,1,1,1,0,1,0,1,0,1,1],
  [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
  [1,0,1,1,1,1,1,1,1,0,1,0,1,1,1,1,1,1,1,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
];

// Power-up positions (corners)
export const POWER_UP_POSITIONS: Position[] = [
  { x: 1, y: 1 },      // Top-left
  { x: 19, y: 1 },     // Top-right
  { x: 1, y: 19 },     // Bottom-left
  { x: 19, y: 19 },    // Bottom-right
];

// Player start position (center)
export const PLAYER_START: Position = { x: 10, y: 10 };

// Enemy spawn zones (will be randomized within these areas)
export const ENEMY_SPAWN_ZONES: Position[][] = [
  [{ x: 1, y: 5 }, { x: 5, y: 9 }],      // Top-left quadrant
  [{ x: 15, y: 5 }, { x: 19, y: 9 }],    // Top-right quadrant
  [{ x: 1, y: 11 }, { x: 5, y: 15 }],    // Bottom-left quadrant
  [{ x: 15, y: 11 }, { x: 19, y: 15 }],  // Bottom-right quadrant
];
```

### Bird Questions
```typescript
// src/data/birdQuestions.ts

export interface BirdData {
  id: string;
  name: string;
  audioFile: string;
  isCorrectAnswer: boolean;  // true = one of the 5 questions
}

export const BIRDS: BirdData[] = [
  // Correct answers (these 5 birds ARE the questions)
  { id: 'cardinal', name: 'Cardinal', audioFile: '/audio/birds/cardinal.mp3', isCorrectAnswer: true },
  { id: 'chickadee', name: 'Chickadee', audioFile: '/audio/birds/chickadee.mp3', isCorrectAnswer: true },
  { id: 'common-loon', name: 'Common Loon', audioFile: '/audio/birds/common-loon.mp3', isCorrectAnswer: true },
  { id: 'white-throated-sparrow', name: 'White-throated Sparrow', audioFile: '/audio/birds/white-throated-sparrow.mp3', isCorrectAnswer: true },
  { id: 'red-winged-blackbird', name: 'Red-winged Blackbird', audioFile: '/audio/birds/red-winged-blackbird.mp3', isCorrectAnswer: true },

  // Wrong answer options only
  { id: 'blue-jay', name: 'Blue Jay', audioFile: '', isCorrectAnswer: false },
  { id: 'robin', name: 'Robin', audioFile: '', isCorrectAnswer: false },
  { id: 'mourning-dove', name: 'Mourning Dove', audioFile: '', isCorrectAnswer: false },
  { id: 'canada-goose', name: 'Canada Goose', audioFile: '', isCorrectAnswer: false },
  { id: 'crow', name: 'Crow', audioFile: '', isCorrectAnswer: false },
  { id: 'goldfinch', name: 'Goldfinch', audioFile: '', isCorrectAnswer: false },
  { id: 'great-horned-owl', name: 'Great Horned Owl', audioFile: '', isCorrectAnswer: false },
];

export function generateQuestions(): BirdQuestion[] {
  const correctBirds = BIRDS.filter(b => b.isCorrectAnswer);
  // Shuffle the correct birds for random question order
  return shuffleArray(correctBirds).map(bird => ({
    id: bird.id,
    correctBird: bird.name,
    audioFile: bird.audioFile,
  }));
}

export function generateOptions(correctBirdId: string): string[] {
  const correctBird = BIRDS.find(b => b.id === correctBirdId)!;
  const otherBirds = BIRDS.filter(b => b.id !== correctBirdId);
  const wrongOptions = shuffleArray(otherBirds).slice(0, 3);
  const allOptions = [correctBird, ...wrongOptions];
  return shuffleArray(allOptions).map(b => b.name);
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
```

---

## Core Game Logic

### Game Loop
```typescript
// src/hooks/useGameLoop.ts

export function useGameLoop(
  gameSession: GameSession,
  playerId: PlayerId,
  onCollect: () => void,
  onPowerUp: () => void,
  onDeath: () => void,
  onWin: () => void
) {
  const frameRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    const gameLoop = (timestamp: number) => {
      const deltaTime = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      // Update player position based on input
      updatePlayerPosition(gameSession.player, deltaTime);

      // Update enemy positions (chase AI)
      gameSession.enemies.forEach(enemy => {
        updateEnemyPosition(enemy, gameSession.player.position, gameSession.maze, deltaTime);
      });

      // Check collisions with collectibles
      const collected = checkCollectibleCollision(gameSession.player.position, gameSession.maze);
      if (collected) {
        onCollect();
        // Increase enemy speed based on config
        increaseEnemySpeed(gameSession.enemies, playerId);
      }

      // Check power-up collision
      const gotPowerUp = checkPowerUpCollision(gameSession.player.position, gameSession.maze);
      if (gotPowerUp) {
        onPowerUp();
      }

      // Check enemy collision (only if power-up not active)
      if (!gameSession.powerUpActive) {
        const hitEnemy = checkEnemyCollision(gameSession.player.position, gameSession.enemies);
        if (hitEnemy) {
          onDeath();
        }
      }

      // Check win condition
      if (gameSession.collectiblesRemaining === 0) {
        onWin();
        return; // Stop loop
      }

      frameRef.current = requestAnimationFrame(gameLoop);
    };

    frameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [gameSession]);
}
```

### Enemy AI (Chase Behavior)
```typescript
// src/utils/pathfinding.ts

export function calculateChaseDirection(
  enemyPos: Position,
  playerPos: Position,
  maze: MazeCell[][],
  isPowerUpActive: boolean
): Direction {
  if (isPowerUpActive) {
    // Flee: move away from player
    return calculateFleeDirection(enemyPos, playerPos, maze);
  }

  // Simple chase: prefer direction that reduces distance to player
  const possibleDirections = getValidDirections(enemyPos, maze);

  let bestDirection: Direction = 'none';
  let bestDistance = Infinity;

  for (const dir of possibleDirections) {
    const newPos = getNextPosition(enemyPos, dir);
    const distance = getDistance(newPos, playerPos);

    // Add some randomness to prevent predictable patterns
    const randomizedDistance = distance + (Math.random() * 0.5);

    if (randomizedDistance < bestDistance) {
      bestDistance = randomizedDistance;
      bestDirection = dir;
    }
  }

  return bestDirection;
}

function calculateFleeDirection(
  enemyPos: Position,
  playerPos: Position,
  maze: MazeCell[][]
): Direction {
  const possibleDirections = getValidDirections(enemyPos, maze);

  let bestDirection: Direction = 'none';
  let bestDistance = 0;

  for (const dir of possibleDirections) {
    const newPos = getNextPosition(enemyPos, dir);
    const distance = getDistance(newPos, playerPos);

    if (distance > bestDistance) {
      bestDistance = distance;
      bestDirection = dir;
    }
  }

  return bestDirection;
}

function getDistance(a: Position, b: Position): number {
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
}

function getValidDirections(pos: Position, maze: MazeCell[][]): Direction[] {
  const directions: Direction[] = [];

  if (!maze[pos.y - 1]?.[pos.x]?.isWall) directions.push('up');
  if (!maze[pos.y + 1]?.[pos.x]?.isWall) directions.push('down');
  if (!maze[pos.y]?.[pos.x - 1]?.isWall) directions.push('left');
  if (!maze[pos.y]?.[pos.x + 1]?.isWall) directions.push('right');

  return directions;
}
```

### Collision Detection
```typescript
// src/utils/collision.ts

const COLLISION_THRESHOLD = 0.5; // cell units

export function checkCollision(a: Position, b: Position): boolean {
  const distance = Math.sqrt(
    Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2)
  );
  return distance < COLLISION_THRESHOLD;
}

export function checkEnemyCollision(
  playerPos: Position,
  enemies: Entity[]
): boolean {
  return enemies.some(enemy => checkCollision(playerPos, enemy.position));
}

export function checkCollectibleCollision(
  playerPos: Position,
  maze: MazeCell[][]
): boolean {
  const cellX = Math.round(playerPos.x);
  const cellY = Math.round(playerPos.y);

  if (maze[cellY]?.[cellX]?.hasCollectible) {
    maze[cellY][cellX].hasCollectible = false;
    return true;
  }
  return false;
}
```

---

## State Management

### Game Context
```typescript
// src/context/GameContext.tsx

interface GameContextType {
  state: GameState;
  startGame: (player: PlayerId) => void;
  completeGame: (player: PlayerId) => void;
  failGame: (player: PlayerId) => void;
  completeBonusRound: () => void;
  resetToMenu: () => void;
}

const STORAGE_KEY = 'operation-unlock-state';

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GameState>(() => {
    // Load from localStorage on init
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
    return initialState;
  });

  // Persist to localStorage on every state change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const startGame = (player: PlayerId) => {
    setState(prev => ({
      ...prev,
      currentScreen: 'instructions',
      currentPlayer: player,
    }));
  };

  const completeGame = (player: PlayerId) => {
    const digits = player === 'maddy'
      ? CONFIG.code.maddy
      : CONFIG.code.austin;

    setState(prev => ({
      ...prev,
      [player]: {
        complete: true,
        revealedDigits: digits,
      },
      currentScreen: 'victory',
    }));
  };

  const failGame = (player: PlayerId) => {
    setState(prev => {
      const otherPlayer = player === 'maddy' ? 'austin' : 'maddy';
      const otherComplete = prev[otherPlayer].complete;

      return {
        ...prev,
        currentScreen: 'defeat',
        // Next player determined by defeat screen after delay
      };
    });
  };

  // ... more methods
}
```

### Turn-Taking Logic
```typescript
// src/utils/turnLogic.ts

export function getNextPlayer(
  current: PlayerId,
  maddyComplete: boolean,
  austinComplete: boolean
): PlayerId | null {
  // If both complete, no next player (go to bonus)
  if (maddyComplete && austinComplete) {
    return null;
  }

  // If only one is complete, return the incomplete one
  if (maddyComplete) return 'austin';
  if (austinComplete) return 'maddy';

  // If neither complete, alternate
  return current === 'maddy' ? 'austin' : 'maddy';
}

export function shouldShowBonusRound(
  maddyComplete: boolean,
  austinComplete: boolean
): boolean {
  return maddyComplete && austinComplete;
}
```

---

## Audio System

### Audio Manager
```typescript
// src/hooks/useAudio.ts

import { Howl, Howler } from 'howler';

const sounds = {
  background: new Howl({
    src: ['/audio/music/background-theme.mp3'],
    loop: true,
    volume: 0.3,
  }),
  chomp: new Howl({
    src: ['/audio/sfx/chomp.mp3'],
    volume: 0.5,
  }),
  gulp: new Howl({
    src: ['/audio/sfx/gulp.mp3'],
    volume: 0.5,
  }),
  powerup: new Howl({
    src: ['/audio/sfx/powerup.mp3'],
    volume: 0.6,
  }),
  victory: new Howl({
    src: ['/audio/sfx/victory.mp3'],
    volume: 0.7,
  }),
  death: new Howl({
    src: ['/audio/sfx/death.mp3'],
    volume: 0.5,
  }),
  gameover: new Howl({
    src: ['/audio/sfx/gameover.mp3'],
    volume: 0.6,
  }),
};

export function useAudio() {
  const playSound = (soundName: keyof typeof sounds) => {
    sounds[soundName].play();
  };

  const startBackgroundMusic = () => {
    sounds.background.play();
  };

  const stopBackgroundMusic = () => {
    sounds.background.stop();
  };

  return { playSound, startBackgroundMusic, stopBackgroundMusic };
}
```

### Bird Call Audio
```typescript
// src/hooks/useBirdAudio.ts

export function useBirdAudio() {
  const currentSound = useRef<Howl | null>(null);

  const playBirdCall = (audioFile: string) => {
    if (currentSound.current) {
      currentSound.current.stop();
    }

    currentSound.current = new Howl({
      src: [audioFile],
      volume: 0.8,
    });

    currentSound.current.play();
  };

  const replayBirdCall = () => {
    if (currentSound.current) {
      currentSound.current.stop();
      currentSound.current.play();
    }
  };

  return { playBirdCall, replayBirdCall };
}
```

---

## Keyboard Input

```typescript
// src/hooks/useKeyboard.ts

export function useKeyboard() {
  const [direction, setDirection] = useState<Direction>('none');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp':
          setDirection('up');
          e.preventDefault();
          break;
        case 'ArrowDown':
          setDirection('down');
          e.preventDefault();
          break;
        case 'ArrowLeft':
          setDirection('left');
          e.preventDefault();
          break;
        case 'ArrowRight':
          setDirection('right');
          e.preventDefault();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return direction;
}
```

---

## Asset Requirements

### Sprites (to be generated/sourced)

| Asset | Style | Dimensions | Notes |
|-------|-------|------------|-------|
| Gerald (guinea pig) | Smooth cartoon | 32x32 or 64x64 | Main character, 4 directional frames |
| Professor Protein (gorilla) | Smooth cartoon | 32x32 or 64x64 | Main character, 4 directional frames |
| Cat | Pixelated | 32x32 | Enemy, 4 directional frames |
| Dog | Pixelated | 32x32 | Enemy, 4 directional frames |
| Zookeeper | Pixelated | 32x32 | Enemy, 4 directional frames |
| Carrot | Pixelated | 16x16 | Collectible |
| Mega Carrot | Pixelated + glow | 24x24 | Power-up |
| Protein Shake | Pixelated | 16x16 | Collectible |
| Mega Shake | Pixelated + glow | 24x24 | Power-up |
| Maze walls | Pixelated | Tileable | Christmas-themed colors |
| Life icons | Match character | 24x24 | HUD elements |

### Audio (to be sourced)

| Audio | Type | Duration | Source |
|-------|------|----------|--------|
| Background music | Chiptune/Mario-style | Looping | Generate or license-free |
| Chomp sound | SFX | <0.5s | Generate or license-free |
| Gulp sound | SFX | <0.5s | Generate or license-free |
| Power-up sound | SFX | <1s | Generate or license-free |
| Victory jingle | SFX | 2-3s | Generate or license-free |
| Death sound | SFX | <1s | Sad trombone |
| Game over sound | SFX | 1-2s | Generate or license-free |
| Bird calls (5) | Nature recording | ~3s each | Cornell Lab Macaulay Library |

---

## Performance Considerations

### Rendering
- Use `requestAnimationFrame` for game loop
- Canvas-based rendering for game (better performance than DOM)
- React for UI elements (menus, HUD)

### Asset Loading
- Preload all assets during initialization sequence
- Show loading progress if needed
- Cache aggressively

### Memory
- Clean up game session when returning to menu
- Dispose audio instances properly

---

## Testing Checklist

### Functionality
- [ ] Init sequence plays correctly
- [ ] Player selection works
- [ ] Both games playable start to finish
- [ ] Win condition triggers correctly
- [ ] Loss condition triggers correctly
- [ ] Turn-taking logic works
- [ ] Persistence across refresh
- [ ] Bonus round unlocks at right time
- [ ] Bird audio plays correctly
- [ ] Final reveal animation works

### Tuning
- [ ] Game length feels right (90-120 sec target)
- [ ] Difficulty appropriate for ages
- [ ] Austin's game noticeably harder
- [ ] Power-ups feel impactful

### Edge Cases
- [ ] Rapid key pressing handled
- [ ] Browser refresh mid-game
- [ ] Multiple tabs (should work independently)

---

## Deployment Steps

1. Build production bundle: `npm run build`
2. Test production build locally: `npm run preview`
3. Deploy to Netlify/Vercel
4. Configure domain: OperationUnlock.ca
5. Verify SSL working
6. Test on target device (laptop + TV cast)
7. Final playthrough before Christmas

---

## Document History

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 1.0 | December 2024 | Claude | Initial technical specs |
