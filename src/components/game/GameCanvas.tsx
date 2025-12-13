import { useRef, useEffect, useCallback, useMemo } from 'react';
import { useKeyboard } from '../../hooks/useKeyboard';
import {
  MAZE_LAYOUT,
  CELL_SIZE,
  MAZE_WIDTH,
  MAZE_HEIGHT,
  PLAYER_START,
  TOTAL_COLLECTIBLES,
  POWER_UP_POSITIONS,
} from '../../data/mazeLayout';
import { CONFIG } from '../../data/gameConfig';
import { canMoveEntityTo, getNextPosition, pixelToCell, cellToPixel, getCornerAssist } from '../../utils/collision';
import {
  spawnEnemies,
  moveEnemy,
  scatterEnemies,
  checkEnemyCollision,
  updateEnemySpeeds,
  getDistance,
  getValidSpawnPositions,
} from '../../utils/enemyAI';
import { Position, PlayerId, Enemy } from '../../types';

interface GameCanvasProps {
  playerId: PlayerId;
  onCollectiblesChange: (remaining: number, total: number) => void;
  onLivesChange: (lives: number) => void;
  onVictory: () => void;
  onDefeat: () => void;
  onCollect?: () => void;
  onPowerUpCollect?: () => void;
  onPlayerHit?: () => void;
}

export function GameCanvas({
  playerId,
  onCollectiblesChange,
  onLivesChange,
  onVictory,
  onDefeat,
  onCollect,
  onPowerUpCollect,
  onPlayerHit,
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
  const collectiblesRef = useRef<boolean[][]>((() => {
    const grid: boolean[][] = [];
    for (let y = 0; y < MAZE_HEIGHT; y++) {
      grid[y] = [];
      for (let x = 0; x < MAZE_WIDTH; x++) {
        grid[y][x] = MAZE_LAYOUT[y][x] === 0;
      }
    }
    return grid;
  })());
  const collectiblesRemainingRef = useRef(TOTAL_COLLECTIBLES);
  const livesRef = useRef(CONFIG.lives);
  const isInvincibleRef = useRef(false);
  const invincibilityEndRef = useRef<number>(0);
  const gameOverRef = useRef(false);

  // Power-up state refs
  const powerUpsRemainingRef = useRef<boolean[]>([true, true, true, true]);
  const powerUpActiveRef = useRef<boolean>(false);
  const powerUpEndTimeRef = useRef<number>(0);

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

  // Reset power-ups on mount
  useEffect(() => {
    powerUpsRemainingRef.current = [true, true, true, true];
    powerUpActiveRef.current = false;
    powerUpEndTimeRef.current = 0;
  }, []);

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
      onCollect?.();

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
  }, [onCollectiblesChange, onCollect, enemyConfig.baseSpeed, enemyConfig.maxSpeed, enemyConfig.speedIncreaseRate]);

  // Collect power-up at position
  const collectPowerUp = useCallback((pos: Position) => {
    const cell = pixelToCell(pos.x, pos.y);

    POWER_UP_POSITIONS.forEach((powerUpPos, index) => {
      if (
        powerUpsRemainingRef.current[index] &&
        cell.x === powerUpPos.x &&
        cell.y === powerUpPos.y
      ) {
        powerUpsRemainingRef.current[index] = false;
        powerUpActiveRef.current = true;
        powerUpEndTimeRef.current = performance.now() + CONFIG.powerUp.durationMs;
        onPowerUpCollect?.();
      }
    });
  }, [onPowerUpCollect]);

  // Handle player hit
  const handlePlayerHit = useCallback(() => {
    livesRef.current -= 1;
    onLivesChange(livesRef.current);
    onPlayerHit?.();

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
  }, [onLivesChange, onDefeat, onPlayerHit]);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gameLoop = (timestamp: number) => {
      if (gameOverRef.current) return;

      // Move player with corner assist
      const nextPos = getNextPosition(
        playerPosRef.current,
        playerDirectionRef.current,
        CONFIG.player.speed
      );

      if (canMoveEntityTo(nextPos.x, nextPos.y, CONFIG.player.size)) {
        playerPosRef.current = nextPos;
        collectAtPosition(nextPos);
        collectPowerUp(nextPos);
      } else {
        // Try corner assist - nudge player toward openings
        const assistedPos = getCornerAssist(
          playerPosRef.current,
          playerDirectionRef.current,
          CONFIG.player.speed,
          CONFIG.player.size
        );
        if (assistedPos) {
          playerPosRef.current = assistedPos;
          collectAtPosition(assistedPos);
          collectPowerUp(assistedPos);
        }
      }

      // Move enemies (pass power-up state for flee behavior)
      enemiesRef.current = enemiesRef.current.map(enemy =>
        moveEnemy(enemy, playerPosRef.current, CONFIG.player.size, powerUpActiveRef.current)
      );

      // Check power-up expiration
      if (powerUpActiveRef.current && timestamp > powerUpEndTimeRef.current) {
        powerUpActiveRef.current = false;
      }

      // Check collision with enemies
      if (checkEnemyCollision(playerPosRef.current, enemiesRef.current, 20)) {
        if (powerUpActiveRef.current) {
          // Eat the enemy - respawn them away from player
          enemiesRef.current = enemiesRef.current.map(enemy => {
            if (getDistance(playerPosRef.current, enemy.position) < 20) {
              const validPositions = getValidSpawnPositions(playerPosRef.current, 8);
              if (validPositions.length > 0) {
                const newPos = validPositions[Math.floor(Math.random() * validPositions.length)];
                return { ...enemy, position: newPos };
              }
            }
            return enemy;
          });
        } else if (!isInvincibleRef.current) {
          handlePlayerHit();
        }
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

      // Draw power-ups (larger, pulsing)
      const pulseScale = 1 + 0.3 * Math.sin(timestamp / 200);
      POWER_UP_POSITIONS.forEach((pos, index) => {
        if (powerUpsRemainingRef.current[index]) {
          const centerX = pos.x * CELL_SIZE + CELL_SIZE / 2;
          const centerY = pos.y * CELL_SIZE + CELL_SIZE / 2;

          // Glow effect
          ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
          ctx.beginPath();
          ctx.arc(centerX, centerY, 14 * pulseScale, 0, Math.PI * 2);
          ctx.fill();

          // Core
          ctx.fillStyle = '#FFD700';
          ctx.beginPath();
          ctx.arc(centerX, centerY, 10 * pulseScale, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw enemies (blue when fleeing, flashing when power-up almost expired)
      const enemyColor = powerUpActiveRef.current
        ? (timestamp > powerUpEndTimeRef.current - 1500 && Math.floor(timestamp / 150) % 2 === 0
            ? colors.enemy
            : '#4169E1')  // Royal blue when fleeing
        : colors.enemy;

      ctx.fillStyle = enemyColor;
      if (powerUpActiveRef.current) {
        ctx.globalAlpha = 0.8;
      }
      const halfSize = CONFIG.player.size / 2;
      enemiesRef.current.forEach(enemy => {
        ctx.fillRect(
          enemy.position.x - halfSize,
          enemy.position.y - halfSize,
          CONFIG.player.size,
          CONFIG.player.size
        );
      });
      ctx.globalAlpha = 1.0;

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
  }, [colors, collectAtPosition, collectPowerUp, handlePlayerHit, onVictory]);

  return (
    <canvas
      ref={canvasRef}
      width={MAZE_WIDTH * CELL_SIZE}
      height={MAZE_HEIGHT * CELL_SIZE}
      className="border-4 border-white-dim"
    />
  );
}
