import { MAZE_LAYOUT, CELL_SIZE, TUNNEL_ROW } from '../data/mazeLayout';
import { Direction, Position } from '../types';

/**
 * Check if a position (in pixels) is walkable
 */
export function canMoveTo(pixelX: number, pixelY: number): boolean {
  // Convert pixel position to cell coordinates
  const cellX = Math.floor(pixelX / CELL_SIZE);
  const cellY = Math.floor(pixelY / CELL_SIZE);

  // Special handling for tunnel wrap-around: allow movement past edges on tunnel row
  if (cellY === TUNNEL_ROW && (cellX < 0 || cellX >= MAZE_LAYOUT[0].length)) {
    return true; // Allow movement through tunnel edges
  }

  // Check bounds
  if (cellX < 0 || cellX >= MAZE_LAYOUT[0].length) return false;
  if (cellY < 0 || cellY >= MAZE_LAYOUT.length) return false;

  // Check if wall (1 = wall, 0 = path)
  return MAZE_LAYOUT[cellY][cellX] === 0;
}

/**
 * Check if a rectangular entity can move to a position
 * Checks all four corners of the entity's bounding box
 */
export function canMoveEntityTo(
  pixelX: number,
  pixelY: number,
  entitySize: number
): boolean {
  const halfSize = entitySize / 2;
  const margin = 4; // Margin to prevent getting stuck on walls (increased for smoother movement)

  // Check all four corners with a small margin inward
  return (
    canMoveTo(pixelX - halfSize + margin, pixelY - halfSize + margin) && // top-left
    canMoveTo(pixelX + halfSize - margin, pixelY - halfSize + margin) && // top-right
    canMoveTo(pixelX - halfSize + margin, pixelY + halfSize - margin) && // bottom-left
    canMoveTo(pixelX + halfSize - margin, pixelY + halfSize - margin)    // bottom-right
  );
}

/**
 * Get the next position based on direction and speed
 */
export function getNextPosition(
  current: Position,
  direction: Direction,
  speed: number
): Position {
  switch (direction) {
    case 'up':
      return { x: current.x, y: current.y - speed };
    case 'down':
      return { x: current.x, y: current.y + speed };
    case 'left':
      return { x: current.x - speed, y: current.y };
    case 'right':
      return { x: current.x + speed, y: current.y };
    default:
      return current;
  }
}

/**
 * Get the cell coordinates from pixel position
 */
export function pixelToCell(pixelX: number, pixelY: number): Position {
  return {
    x: Math.floor(pixelX / CELL_SIZE),
    y: Math.floor(pixelY / CELL_SIZE),
  };
}

/**
 * Get the center pixel position of a cell
 */
export function cellToPixel(cellX: number, cellY: number): Position {
  return {
    x: cellX * CELL_SIZE + CELL_SIZE / 2,
    y: cellY * CELL_SIZE + CELL_SIZE / 2,
  };
}

/**
 * Check if player can turn with a small positional nudge (corner assist)
 * Returns the nudged position if assist is possible, null otherwise
 */
export function getCornerAssist(
  currentPos: Position,
  desiredDirection: Direction,
  speed: number,
  entitySize: number,
  maxNudge: number = 8
): Position | null {
  // If desired direction is already valid, no assist needed
  const directMove = getNextPosition(currentPos, desiredDirection, speed);
  if (canMoveEntityTo(directMove.x, directMove.y, entitySize)) {
    return null;
  }

  // Try nudging perpendicular to desired direction
  const nudgeDirections: Direction[] =
    desiredDirection === 'up' || desiredDirection === 'down'
      ? ['left', 'right']
      : ['up', 'down'];

  for (const nudgeDir of nudgeDirections) {
    for (let nudge = 1; nudge <= maxNudge; nudge++) {
      const nudgedPos = getNextPosition(currentPos, nudgeDir, nudge);
      const testMove = getNextPosition(nudgedPos, desiredDirection, speed);
      if (canMoveEntityTo(testMove.x, testMove.y, entitySize)) {
        // Return position nudged toward the opening (max 3px per frame)
        return getNextPosition(currentPos, nudgeDir, Math.min(nudge, 3));
      }
    }
  }
  return null;
}
