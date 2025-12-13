import { Position, Direction, Enemy } from '../types';
import { MAZE_LAYOUT, MAZE_WIDTH, MAZE_HEIGHT, CELL_SIZE } from '../data/mazeLayout';
import { canMoveEntityTo, getNextPosition, cellToPixel } from './collision';

// All four cardinal directions
const DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

/**
 * Calculate Euclidean distance between two positions
 */
export function getDistance(a: Position, b: Position): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

/**
 * Find valid spawn positions at least minDistance cells from player
 */
export function getValidSpawnPositions(
  playerPos: Position,
  minDistanceCells: number
): Position[] {
  const validPositions: Position[] = [];
  const minDistancePixels = minDistanceCells * CELL_SIZE;

  for (let y = 0; y < MAZE_HEIGHT; y++) {
    for (let x = 0; x < MAZE_WIDTH; x++) {
      if (MAZE_LAYOUT[y][x] === 0) {
        const cellCenter = cellToPixel(x, y);
        if (getDistance(cellCenter, playerPos) >= minDistancePixels) {
          validPositions.push(cellCenter);
        }
      }
    }
  }
  return validPositions;
}

/**
 * Spawn enemies at random valid positions away from player
 */
export function spawnEnemies(
  count: number,
  playerPos: Position,
  baseSpeed: number,
  _entitySize: number
): Enemy[] {
  const validPositions = getValidSpawnPositions(playerPos, 5);
  const enemies: Enemy[] = [];

  for (let i = 0; i < count; i++) {
    if (validPositions.length === 0) break;

    // Pick random position and remove it from available
    const index = Math.floor(Math.random() * validPositions.length);
    const position = validPositions.splice(index, 1)[0];

    enemies.push({
      id: i,
      position,
      direction: DIRECTIONS[Math.floor(Math.random() * 4)],
      speed: baseSpeed,
    });
  }

  return enemies;
}

/**
 * Choose next direction for enemy - chase player with randomness
 */
export function chooseEnemyDirection(
  enemy: Enemy,
  playerPos: Position,
  entitySize: number,
  randomChance: number = 0.15
): Direction {
  // 15% chance to move randomly (prevents predictable patterns)
  if (Math.random() < randomChance) {
    const validDirs = DIRECTIONS.filter(dir => {
      const nextPos = getNextPosition(enemy.position, dir, enemy.speed);
      return canMoveEntityTo(nextPos.x, nextPos.y, entitySize);
    });
    if (validDirs.length > 0) {
      return validDirs[Math.floor(Math.random() * validDirs.length)];
    }
  }

  // Otherwise, choose direction that minimizes distance to player
  let bestDirection: Direction = enemy.direction;
  let bestDistance = Infinity;

  for (const dir of DIRECTIONS) {
    const nextPos = getNextPosition(enemy.position, dir, enemy.speed);
    if (canMoveEntityTo(nextPos.x, nextPos.y, entitySize)) {
      const distance = getDistance(nextPos, playerPos);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestDirection = dir;
      }
    }
  }

  return bestDirection;
}

/**
 * Choose direction that maximizes distance from player (flee behavior)
 */
export function chooseFleeDirection(
  enemy: Enemy,
  playerPos: Position,
  entitySize: number
): Direction {
  let bestDirection: Direction = enemy.direction;
  let bestDistance = 0;

  for (const dir of DIRECTIONS) {
    const nextPos = getNextPosition(enemy.position, dir, enemy.speed);
    if (canMoveEntityTo(nextPos.x, nextPos.y, entitySize)) {
      const distance = getDistance(nextPos, playerPos);
      // Add randomness to prevent predictable flee patterns
      const randomizedDistance = distance + Math.random() * 20;
      if (randomizedDistance > bestDistance) {
        bestDistance = randomizedDistance;
        bestDirection = dir;
      }
    }
  }
  return bestDirection;
}

/**
 * Move enemy toward player, choosing new direction if blocked
 * When isPowerUpActive is true, enemy flees from player instead
 */
export function moveEnemy(
  enemy: Enemy,
  playerPos: Position,
  entitySize: number,
  isPowerUpActive: boolean = false
): Enemy {
  // Try current direction first
  let nextPos = getNextPosition(enemy.position, enemy.direction, enemy.speed);

  // Choose appropriate direction function based on power-up state
  const chooseDirection = isPowerUpActive
    ? () => chooseFleeDirection(enemy, playerPos, entitySize)
    : () => chooseEnemyDirection(enemy, playerPos, entitySize);

  // More frequent direction changes when fleeing (0.08 vs 0.03)
  const reconsiderChance = isPowerUpActive ? 0.08 : 0.03;

  if (!canMoveEntityTo(nextPos.x, nextPos.y, entitySize)) {
    // Current direction blocked, choose new direction
    const newDirection = chooseDirection();
    nextPos = getNextPosition(enemy.position, newDirection, enemy.speed);

    if (canMoveEntityTo(nextPos.x, nextPos.y, entitySize)) {
      return { ...enemy, position: nextPos, direction: newDirection };
    }
    // Completely stuck, don't move
    return enemy;
  }

  // Periodically reconsider direction even if not blocked
  if (Math.random() < reconsiderChance) {
    const newDirection = chooseDirection();
    return { ...enemy, position: nextPos, direction: newDirection };
  }

  return { ...enemy, position: nextPos };
}

/**
 * Scatter enemies to random positions away from player
 */
export function scatterEnemies(
  enemies: Enemy[],
  playerPos: Position,
  _entitySize: number
): Enemy[] {
  const validPositions = getValidSpawnPositions(playerPos, 7);

  return enemies.map(enemy => {
    if (validPositions.length === 0) return enemy;
    const index = Math.floor(Math.random() * validPositions.length);
    const position = validPositions.splice(index, 1)[0];
    return {
      ...enemy,
      position,
      direction: DIRECTIONS[Math.floor(Math.random() * 4)],
    };
  });
}

/**
 * Check if player collides with any enemy
 */
export function checkEnemyCollision(
  playerPos: Position,
  enemies: Enemy[],
  collisionThreshold: number = 20
): boolean {
  return enemies.some(
    enemy => getDistance(playerPos, enemy.position) < collisionThreshold
  );
}

/**
 * Update enemy speeds based on collectibles progress
 */
export function updateEnemySpeeds(
  enemies: Enemy[],
  baseSpeed: number,
  maxSpeed: number,
  speedIncreaseRate: number,
  collectiblesCollected: number
): Enemy[] {
  const newSpeed = Math.min(
    maxSpeed,
    baseSpeed + speedIncreaseRate * collectiblesCollected
  );
  return enemies.map(enemy => ({ ...enemy, speed: newSpeed }));
}
