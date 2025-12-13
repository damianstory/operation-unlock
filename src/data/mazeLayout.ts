import { Position, PlayerId } from '../types';

// 0 = path, 1 = wall
// 21x21 maze for 90-120 second gameplay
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

export const CELL_SIZE = 32;
export const MAZE_WIDTH = MAZE_LAYOUT[0].length;
export const MAZE_HEIGHT = MAZE_LAYOUT.length;

// Player start position (center of maze, in cell coordinates)
// Note: y=9 is the horizontal tunnel, y=10 was a wall
export const PLAYER_START: Position = { x: 10, y: 9 };

// Corner power-up positions (always included)
const CORNER_POWER_UPS: Position[] = [
  { x: 1, y: 1 },      // Top-left
  { x: 19, y: 1 },     // Top-right
  { x: 1, y: 19 },     // Bottom-left
  { x: 19, y: 19 },    // Bottom-right
];

// Tunnel entrance options (randomly pick one per game)
const TUNNEL_POWER_UPS: Position[] = [
  { x: 1, y: 9 },      // Left tunnel
  { x: 19, y: 9 },     // Right tunnel
];

// Get all valid path positions (excluding tunnel row and power-up corners)
function getRandomPathPositions(excludePositions: Position[]): Position[] {
  const validPositions: Position[] = [];

  for (let y = 0; y < MAZE_HEIGHT; y++) {
    // Skip tunnel row
    if (y === TUNNEL_ROW) continue;

    for (let x = 0; x < MAZE_WIDTH; x++) {
      // Only path cells
      if (MAZE_LAYOUT[y][x] !== 0) continue;

      // Skip if it's an excluded position
      const isExcluded = excludePositions.some(p => p.x === x && p.y === y);
      if (isExcluded) continue;

      validPositions.push({ x, y });
    }
  }

  return validPositions;
}

// Generate power-up positions (both get 5: 4 corners + 1 extra)
// Maddy: 4 corners + 1 random tunnel
// Austin: 4 corners + 1 random (not on tunnel row)
export function generatePowerUpPositions(playerId: PlayerId): Position[] {
  if (playerId === 'austin') {
    // Austin: 4 corners + 1 random position (not on tunnel row)
    const validPositions = getRandomPathPositions(CORNER_POWER_UPS);
    if (validPositions.length > 0) {
      const randomPos = validPositions[Math.floor(Math.random() * validPositions.length)];
      return [...CORNER_POWER_UPS, randomPos];
    }
    return [...CORNER_POWER_UPS];
  }

  // Maddy: 4 corners + 1 random tunnel entrance
  const randomTunnel = TUNNEL_POWER_UPS[Math.floor(Math.random() * 2)];
  return [...CORNER_POWER_UPS, randomTunnel];
}

// Static export for backwards compatibility (used by collectible grid generation)
export const POWER_UP_POSITIONS: Position[] = [...CORNER_POWER_UPS, ...TUNNEL_POWER_UPS];

// Tunnel row for wrap-around (y coordinate where tunnels exist)
export const TUNNEL_ROW = 9;

// Generate sparse collectible positions (~75 items instead of all path cells)
// Uses a pattern that places collectibles at regular intervals along paths
export function generateCollectibleGrid(): boolean[][] {
  const grid: boolean[][] = [];
  let count = 0;

  for (let y = 0; y < MAZE_HEIGHT; y++) {
    grid[y] = [];
    for (let x = 0; x < MAZE_WIDTH; x++) {
      // Only place on path cells, skip power-up positions
      const isPath = MAZE_LAYOUT[y][x] === 0;
      const isPowerUp = POWER_UP_POSITIONS.some(p => p.x === x && p.y === y);

      // Use a sparse pattern to get ~75 collectibles
      // Place collectible if (x + y) % 3 === 0 (skip the secondary pattern)
      const isCollectibleCell = isPath && !isPowerUp && (x + y) % 3 === 0;

      grid[y][x] = isCollectibleCell;
      if (isCollectibleCell) count++;
    }
  }

  return grid;
}

// Pre-generated collectible grid
export const COLLECTIBLE_GRID = generateCollectibleGrid();

// Count total collectibles
export function countCollectibles(): number {
  let count = 0;
  for (let y = 0; y < MAZE_HEIGHT; y++) {
    for (let x = 0; x < MAZE_WIDTH; x++) {
      if (COLLECTIBLE_GRID[y][x]) {
        count++;
      }
    }
  }
  return count;
}

// Total collectibles in the maze
export const TOTAL_COLLECTIBLES = countCollectibles();
