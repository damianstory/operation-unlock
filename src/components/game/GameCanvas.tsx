import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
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
import {
  spawnEnemies,
  moveEnemy,
  scatterEnemies,
  checkEnemyCollision,
  updateEnemySpeeds,
} from '../../utils/enemyAI';
import { Position, PlayerId, Enemy } from '../../types';

interface GameCanvasProps {
  playerId: PlayerId;
  onCollectiblesChange: (remaining: number, total: number) => void;
  onLivesChange: (lives: number) => void;
  onVictory: () => void;
  onDefeat: () => void;
}

export function GameCanvas({
  playerId,
  onCollectiblesChange,
  onLivesChange,
  onVictory,
  onDefeat,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();

  // Get enemy config for current player
  const enemyConfig = CONFIG.enemies[playerId];

  // Get player-specific colors (memoized to prevent effect re-runs)
  const colors = useMemo(() => ({
    wall: playerId === 'maddy' ? CONFIG.colors.wallMaddy : CONFIG.colors.wallAustin,
    collectible: playerId === 'maddy' ? CONFIG.colors.collectibleMaddy : CONFIG.colors.collectibleAustin,
    player: playerId === 'maddy' ? CONFIG.colors.playerMaddy : CONFIG.colors.playerAustin,
    enemy: playerId === 'maddy' ? CONFIG.colors.enemyMaddy : CONFIG.colors.enemyAustin,
    path: CONFIG.colors.path,
  }), [playerId]);

  // Use refs for game state that changes every frame (avoids effect restarts)
  const playerPosRef = useRef<Position>(cellToPixel(PLAYER_START.x, PLAYER_START.y));
  const enemiesRef = useRef<Enemy[]>([]);
  const collectiblesRef = useRef<boolean[][]>(() => {
    const grid: boolean[][] = [];
    for (let y = 0; y < MAZE_HEIGHT; y++) {
      grid[y] = [];
      for (let x = 0; x < MAZE_WIDTH; x++) {
        grid[y][x] = MAZE_LAYOUT[y][x] === 0;
      }
    }
    return grid;
  });
  const collectiblesRemainingRef = useRef(TOTAL_COLLECTIBLES);
  const livesRef = useRef(CONFIG.lives);
  const isInvincibleRef = useRef(false);
  const invincibilityEndRef = useRef<number>(0);
  const gameOverRef = useRef(false);

  // Initialize collectibles grid
  useEffect(() => {
    const grid: boolean[][] = [];
    for (let y = 0; y < MAZE_HEIGHT; y++) {
      grid[y] = [];
      for (let x = 0; x < MAZE_WIDTH; x++) {
        grid[y][x] = MAZE_LAYOUT[y][x] === 0;
      }
    }
    collectiblesRef.current = grid;
    collectiblesRemainingRef.current = TOTAL_COLLECTIBLES;
    onCollectiblesChange(TOTAL_COLLECTIBLES, TOTAL_COLLECTIBLES);
  }, [onCollectiblesChange]);

  // Initialize enemies
  useEffect(() => {
    const playerPixelPos = cellToPixel(PLAYER_START.x, PLAYER_START.y);
    enemiesRef.current = spawnEnemies(
      enemyConfig.count,
      playerPixelPos,
      enemyConfig.baseSpeed,
      CONFIG.player.size
    );
  }, [enemyConfig.count, enemyConfig.baseSpeed]);

  // Get keyboard input (returns a ref that updates directly)
  const playerDirectionRef = useKeyboard();

  // Collect item at position
  const collectAtPosition = useCallback((pos: Position) => {
    const cell = pixelToCell(pos.x, pos.y);
    if (
      cell.x >= 0 &&
      cell.x < MAZE_WIDTH &&
      cell.y >= 0 &&
      cell.y < MAZE_HEIGHT &&
      collectiblesRef.current[cell.y][cell.x]
    ) {
      collectiblesRef.current[cell.y][cell.x] = false;
      collectiblesRemainingRef.current -= 1;
      onCollectiblesChange(collectiblesRemainingRef.current, TOTAL_COLLECTIBLES);

      // Update enemy speeds based on progress
      const collected = TOTAL_COLLECTIBLES - collectiblesRemainingRef.current;
      enemiesRef.current = updateEnemySpeeds(
        enemiesRef.current,
        enemyConfig.baseSpeed,
        enemyConfig.maxSpeed,
        enemyConfig.speedIncreaseRate,
        collected
      );
    }
  }, [onCollectiblesChange, enemyConfig.baseSpeed, enemyConfig.maxSpeed, enemyConfig.speedIncreaseRate]);

  // Handle player hit
  const handlePlayerHit = useCallback(() => {
    livesRef.current -= 1;
    onLivesChange(livesRef.current);

    if (livesRef.current <= 0) {
      gameOverRef.current = true;
      onDefeat();
      return;
    }

    // Start invincibility (1 second)
    isInvincibleRef.current = true;
    invincibilityEndRef.current = performance.now() + 1000;

    // Reset player to start
    playerPosRef.current = cellToPixel(PLAYER_START.x, PLAYER_START.y);
    playerDirectionRef.current = 'none';

    // Scatter enemies
    enemiesRef.current = scatterEnemies(
      enemiesRef.current,
      playerPosRef.current,
      CONFIG.player.size
    );
  }, [onLivesChange, onDefeat]);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gameLoop = (timestamp: number) => {
      if (gameOverRef.current) return;

      // Move player
      const nextPos = getNextPosition(
        playerPosRef.current,
        playerDirectionRef.current,
        CONFIG.player.speed
      );

      if (canMoveEntityTo(nextPos.x, nextPos.y, CONFIG.player.size)) {
        playerPosRef.current = nextPos;
        collectAtPosition(nextPos);
      }

      // Move enemies
      enemiesRef.current = enemiesRef.current.map(enemy =>
        moveEnemy(enemy, playerPosRef.current, CONFIG.player.size)
      );

      // Check collision (only if not invincible)
      if (!isInvincibleRef.current && checkEnemyCollision(playerPosRef.current, enemiesRef.current, 20)) {
        handlePlayerHit();
      }

      // Check invincibility expiry
      if (isInvincibleRef.current && timestamp > invincibilityEndRef.current) {
        isInvincibleRef.current = false;
      }

      // Check win condition
      if (collectiblesRemainingRef.current === 0) {
        gameOverRef.current = true;
        onVictory();
        return;
      }

      // Render
      render(ctx, timestamp);

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    const render = (ctx: CanvasRenderingContext2D, timestamp: number) => {
      const width = MAZE_WIDTH * CELL_SIZE;
      const height = MAZE_HEIGHT * CELL_SIZE;

      // Clear canvas
      ctx.fillStyle = colors.path;
      ctx.fillRect(0, 0, width, height);

      // Draw maze walls
      ctx.fillStyle = colors.wall;
      for (let y = 0; y < MAZE_HEIGHT; y++) {
        for (let x = 0; x < MAZE_WIDTH; x++) {
          if (MAZE_LAYOUT[y][x] === 1) {
            ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);
          }
        }
      }

      // Draw collectibles
      ctx.fillStyle = colors.collectible;
      for (let y = 0; y < MAZE_HEIGHT; y++) {
        for (let x = 0; x < MAZE_WIDTH; x++) {
          if (collectiblesRef.current[y][x]) {
            const centerX = x * CELL_SIZE + CELL_SIZE / 2;
            const centerY = y * CELL_SIZE + CELL_SIZE / 2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw enemies
      ctx.fillStyle = colors.enemy;
      const halfSize = CONFIG.player.size / 2;
      enemiesRef.current.forEach(enemy => {
        ctx.fillRect(
          enemy.position.x - halfSize,
          enemy.position.y - halfSize,
          CONFIG.player.size,
          CONFIG.player.size
        );
      });

      // Draw player (flashing if invincible)
      const shouldDrawPlayer = !isInvincibleRef.current || Math.floor(timestamp / 100) % 2 === 0;
      if (shouldDrawPlayer) {
        ctx.fillStyle = colors.player;
        ctx.fillRect(
          playerPosRef.current.x - halfSize,
          playerPosRef.current.y - halfSize,
          CONFIG.player.size,
          CONFIG.player.size
        );
      }
    };

    // Start game loop
    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [colors, collectAtPosition, handlePlayerHit, onVictory]);

  return (
    <canvas
      ref={canvasRef}
      width={MAZE_WIDTH * CELL_SIZE}
      height={MAZE_HEIGHT * CELL_SIZE}
      className="border-4 border-white-dim"
    />
  );
}
