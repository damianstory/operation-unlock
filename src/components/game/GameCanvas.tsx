import { useRef, useEffect, useState, useCallback } from 'react';
import { useKeyboard } from '../../hooks/useKeyboard';
import {
  MAZE_LAYOUT,
  CELL_SIZE,
  MAZE_WIDTH,
  MAZE_HEIGHT,
  PLAYER_START,
  TOTAL_COLLECTIBLES,
} from '../../data/mazeLayout';
import { CONFIG } from '../../data/gameConfig';
import { canMoveEntityTo, getNextPosition, pixelToCell, cellToPixel } from '../../utils/collision';
import { Position, Direction } from '../../types';

interface GameCanvasProps {
  onCollectiblesChange: (remaining: number, total: number) => void;
}

export function GameCanvas({ onCollectiblesChange }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();

  // Player state
  const [playerPos, setPlayerPos] = useState<Position>(() =>
    cellToPixel(PLAYER_START.x, PLAYER_START.y)
  );
  const [playerDirection, setPlayerDirection] = useState<Direction>('none');

  // Collectibles state - 2D array of booleans (true = collectible present)
  const [collectibles, setCollectibles] = useState<boolean[][]>(() => {
    const grid: boolean[][] = [];
    for (let y = 0; y < MAZE_HEIGHT; y++) {
      grid[y] = [];
      for (let x = 0; x < MAZE_WIDTH; x++) {
        // Place collectible on every path cell
        grid[y][x] = MAZE_LAYOUT[y][x] === 0;
      }
    }
    return grid;
  });

  const [collectiblesRemaining, setCollectiblesRemaining] = useState(TOTAL_COLLECTIBLES);

  // Get keyboard input
  const keyDirection = useKeyboard();

  // Update player direction when key is pressed
  useEffect(() => {
    if (keyDirection !== 'none') {
      setPlayerDirection(keyDirection);
    }
  }, [keyDirection]);

  // Notify parent of collectibles change
  useEffect(() => {
    onCollectiblesChange(collectiblesRemaining, TOTAL_COLLECTIBLES);
  }, [collectiblesRemaining, onCollectiblesChange]);

  // Collect item at current position
  const collectAtPosition = useCallback((pos: Position) => {
    const cell = pixelToCell(pos.x, pos.y);
    if (
      cell.x >= 0 &&
      cell.x < MAZE_WIDTH &&
      cell.y >= 0 &&
      cell.y < MAZE_HEIGHT &&
      collectibles[cell.y][cell.x]
    ) {
      setCollectibles(prev => {
        const newGrid = prev.map(row => [...row]);
        newGrid[cell.y][cell.x] = false;
        return newGrid;
      });
      setCollectiblesRemaining(prev => prev - 1);
    }
  }, [collectibles]);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTime = 0;

    const gameLoop = (timestamp: number) => {
      const deltaTime = timestamp - lastTime;
      lastTime = timestamp;

      // Only update if enough time has passed (cap at 60fps)
      if (deltaTime > 0) {
        // Calculate next position based on direction
        const nextPos = getNextPosition(
          playerPos,
          playerDirection,
          CONFIG.player.speed
        );

        // Check if we can move to the new position
        if (canMoveEntityTo(nextPos.x, nextPos.y, CONFIG.player.size)) {
          setPlayerPos(nextPos);
          // Check for collectible pickup
          collectAtPosition(nextPos);
        }
      }

      // Render
      render(ctx);

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    const render = (ctx: CanvasRenderingContext2D) => {
      const width = MAZE_WIDTH * CELL_SIZE;
      const height = MAZE_HEIGHT * CELL_SIZE;

      // Clear canvas
      ctx.fillStyle = CONFIG.colors.path;
      ctx.fillRect(0, 0, width, height);

      // Draw maze walls
      ctx.fillStyle = CONFIG.colors.wall;
      for (let y = 0; y < MAZE_HEIGHT; y++) {
        for (let x = 0; x < MAZE_WIDTH; x++) {
          if (MAZE_LAYOUT[y][x] === 1) {
            ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
          }
        }
      }

      // Draw collectibles
      ctx.fillStyle = CONFIG.colors.collectible;
      for (let y = 0; y < MAZE_HEIGHT; y++) {
        for (let x = 0; x < MAZE_WIDTH; x++) {
          if (collectibles[y][x]) {
            const centerX = x * CELL_SIZE + CELL_SIZE / 2;
            const centerY = y * CELL_SIZE + CELL_SIZE / 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw player
      ctx.fillStyle = CONFIG.colors.player;
      const halfSize = CONFIG.player.size / 2;
      ctx.fillRect(
        playerPos.x - halfSize,
        playerPos.y - halfSize,
        CONFIG.player.size,
        CONFIG.player.size
      );
    };

    // Initial render
    render(ctx);

    // Start game loop
    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [playerPos, playerDirection, collectibles, collectAtPosition]);

  return (
    <canvas
      ref={canvasRef}
      width={MAZE_WIDTH * CELL_SIZE}
      height={MAZE_HEIGHT * CELL_SIZE}
      className="border-4 border-white-dim"
    />
  );
}
