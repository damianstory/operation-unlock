import { useRef, useEffect, useCallback, useMemo } from 'react';
import { useKeyboard } from '../../hooks/useKeyboard';
import {
  MAZE_LAYOUT,
  CELL_SIZE,
  MAZE_WIDTH,
  MAZE_HEIGHT,
  PLAYER_START,
  TOTAL_COLLECTIBLES,
  COLLECTIBLE_GRID,
  TUNNEL_ROW,
  generatePowerUpPositions,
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
import { SPRITE_CONFIG, preloadSprites, getImage, drawStar, drawMuscle, drawEmoji } from '../../utils/sprites';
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
  onEnemyKill?: () => void;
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
  onEnemyKill,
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
  // Clone COLLECTIBLE_GRID for tracking which collectibles remain
  const collectiblesRef = useRef<boolean[][]>(
    COLLECTIBLE_GRID.map(row => [...row])
  );
  const collectiblesRemainingRef = useRef(TOTAL_COLLECTIBLES);
  const livesRef = useRef(CONFIG.lives);
  const isInvincibleRef = useRef(false);
  const invincibilityEndRef = useRef<number>(0);
  const gameOverRef = useRef(false);

  // Power-up state refs (Maddy: 5, Austin: 6 power-ups)
  const powerUpPositionsRef = useRef<Position[]>(generatePowerUpPositions(playerId));
  const powerUpsRemainingRef = useRef<boolean[]>(
    generatePowerUpPositions(playerId).map(() => true)
  );
  const powerUpActiveRef = useRef<boolean>(false);
  const powerUpEndTimeRef = useRef<number>(0);

  // Sprite loading state
  const spritesLoadedRef = useRef(false);
  const spriteConfigRef = useRef(SPRITE_CONFIG[playerId]);

  // Initialize collectibles grid from sparse COLLECTIBLE_GRID
  useEffect(() => {
    collectiblesRef.current = COLLECTIBLE_GRID.map(row => [...row]);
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

  // Reset power-ups on mount (Maddy: 5, Austin: 6 with random positions)
  useEffect(() => {
    const positions = generatePowerUpPositions(playerId);
    powerUpPositionsRef.current = positions;
    powerUpsRemainingRef.current = positions.map(() => true);
    powerUpActiveRef.current = false;
    powerUpEndTimeRef.current = 0;
  }, [playerId]);

  // Preload sprites
  useEffect(() => {
    spriteConfigRef.current = SPRITE_CONFIG[playerId];
    preloadSprites(playerId)
      .then(() => {
        spritesLoadedRef.current = true;
      })
      .catch((err) => {
        console.warn('[GameCanvas] Failed to load sprites, using fallback colors:', err);
        spritesLoadedRef.current = false;
      });
  }, [playerId]);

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

    powerUpPositionsRef.current.forEach((powerUpPos, index) => {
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

      // Tunnel wrap-around: check if player is on tunnel row and needs to wrap
      const playerCell = pixelToCell(playerPosRef.current.x, playerPosRef.current.y);
      if (playerCell.y === TUNNEL_ROW) {
        const mazePixelWidth = MAZE_WIDTH * CELL_SIZE;
        // Wrap from left to right
        if (playerPosRef.current.x < CELL_SIZE / 2) {
          playerPosRef.current = {
            x: mazePixelWidth - CELL_SIZE / 2,
            y: playerPosRef.current.y
          };
        }
        // Wrap from right to left
        else if (playerPosRef.current.x > mazePixelWidth - CELL_SIZE / 2) {
          playerPosRef.current = {
            x: CELL_SIZE / 2,
            y: playerPosRef.current.y
          };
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
          let killedEnemy = false;
          enemiesRef.current = enemiesRef.current.map(enemy => {
            if (getDistance(playerPosRef.current, enemy.position) < 20) {
              killedEnemy = true;
              const validPositions = getValidSpawnPositions(playerPosRef.current, 8);
              if (validPositions.length > 0) {
                const newPos = validPositions[Math.floor(Math.random() * validPositions.length)];
                return { ...enemy, position: newPos };
              }
            }
            return enemy;
          });
          if (killedEnemy) {
            onEnemyKill?.();
          }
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

      // Draw maze walls with snowflake pattern
      for (let y = 0; y < MAZE_HEIGHT; y++) {
        for (let x = 0; x < MAZE_WIDTH; x++) {
          if (MAZE_LAYOUT[y][x] === 1) {
            // Draw base wall color
            ctx.fillStyle = colors.wall;
            ctx.fillRect(x * CELL_SIZE, y * CELL_SIZE, CELL_SIZE, CELL_SIZE);

            // Add snowflakes on some wall cells (using deterministic pattern)
            const cellKey = x * 31 + y * 17;
            if (cellKey % 5 === 0) {
              const centerX = x * CELL_SIZE + CELL_SIZE / 2;
              const centerY = y * CELL_SIZE + CELL_SIZE / 2;

              ctx.save();
              ctx.globalAlpha = 0.5;
              ctx.font = '14px serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('❄️', centerX, centerY);
              ctx.restore();
            }
          }
        }
      }

      // Draw collectibles (sprites or emojis at 24x24)
      const collectibleConfig = spriteConfigRef.current.collectible;
      const collectibleSize = 24;
      const halfCollectible = collectibleSize / 2;

      for (let y = 0; y < MAZE_HEIGHT; y++) {
        for (let x = 0; x < MAZE_WIDTH; x++) {
          if (collectiblesRef.current[y][x]) {
            const centerX = x * CELL_SIZE + CELL_SIZE / 2;
            const centerY = y * CELL_SIZE + CELL_SIZE / 2;

            if (collectibleConfig.type === 'emoji') {
              // Draw emoji collectible with background
              drawEmoji(ctx, collectibleConfig.emoji, centerX, centerY, collectibleSize, collectibleConfig.backgroundColor);
            } else {
              // Draw sprite collectible
              const collectibleSheet = spritesLoadedRef.current ? getImage(collectibleConfig.sheet) : null;
              if (collectibleSheet) {
                ctx.drawImage(
                  collectibleSheet,
                  collectibleConfig.x, collectibleConfig.y, collectibleConfig.size, collectibleConfig.size,
                  centerX - halfCollectible, centerY - halfCollectible,
                  collectibleSize, collectibleSize
                );
              } else {
                // Fallback to colored dot
                ctx.fillStyle = colors.collectible;
                ctx.beginPath();
                ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
      }

      // Draw power-ups (canvas-drawn stars/muscles with pulsing animation)
      const pulseScale = 1 + 0.2 * Math.sin(timestamp / 200);
      const powerUpConfig = spriteConfigRef.current.powerUp;

      powerUpPositionsRef.current.forEach((pos, index) => {
        if (powerUpsRemainingRef.current[index]) {
          const centerX = pos.x * CELL_SIZE + CELL_SIZE / 2;
          const centerY = pos.y * CELL_SIZE + CELL_SIZE / 2;
          const powerUpSize = 32 * pulseScale; // Base 32px with pulse
          const halfPowerUp = powerUpSize / 2;

          // Glow effect behind power-up
          const glowColor = powerUpConfig.color === '#FFD700'
            ? 'rgba(255, 215, 0, 0.3)'   // Gold glow for Maddy
            : 'rgba(107, 75, 163, 0.3)'; // Purple glow for Austin
          ctx.fillStyle = glowColor;
          ctx.beginPath();
          ctx.arc(centerX, centerY, halfPowerUp + 4, 0, Math.PI * 2);
          ctx.fill();

          // Draw power-up shape based on player
          if (powerUpConfig.shape === 'star') {
            drawStar(ctx, centerX, centerY, powerUpSize, powerUpConfig.color);
          } else if (powerUpConfig.shape === 'emoji' && powerUpConfig.emoji) {
            const powerUpBg = playerId === 'maddy' ? '#2D5A2D' : '#4A2D6A';
            drawEmoji(ctx, powerUpConfig.emoji, centerX, centerY, powerUpSize, powerUpBg);
          } else {
            drawMuscle(ctx, centerX, centerY, powerUpSize, powerUpConfig.color);
          }
        }
      });

      // Draw enemies (with glow when power-up is active)
      const spriteSize = 32; // Render size
      const halfSprite = spriteSize / 2;

      enemiesRef.current.forEach((enemy, index) => {
        const config = spriteConfigRef.current;
        const enemyEmoji = config.enemyEmojis[index % config.enemyEmojis.length];

        // Draw blue glow behind enemies when power-up is active (vulnerable state)
        if (powerUpActiveRef.current) {
          const isFlashing = timestamp > powerUpEndTimeRef.current - 1500 && Math.floor(timestamp / 150) % 2 === 0;

          // Blue glow circle behind enemy
          ctx.fillStyle = isFlashing ? 'rgba(255, 100, 100, 0.6)' : 'rgba(65, 105, 225, 0.7)';
          ctx.beginPath();
          ctx.arc(enemy.position.x, enemy.position.y, halfSprite + 6, 0, Math.PI * 2);
          ctx.fill();

          // Inner glow
          ctx.fillStyle = isFlashing ? 'rgba(255, 150, 150, 0.4)' : 'rgba(100, 149, 237, 0.5)';
          ctx.beginPath();
          ctx.arc(enemy.position.x, enemy.position.y, halfSprite + 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw enemy emoji with background for visibility
        const enemyBg = playerId === 'maddy' ? '#2D2D2D' : '#1A3D1A';
        drawEmoji(ctx, enemyEmoji, enemy.position.x, enemy.position.y, spriteSize, enemyBg);
      });

      // Draw player (flashing if invincible)
      const shouldDrawPlayer = !isInvincibleRef.current || Math.floor(timestamp / 100) % 2 === 0;
      if (shouldDrawPlayer) {
        const config = spriteConfigRef.current;
        const playerBg = playerId === 'maddy' ? '#4A3728' : '#2D4A2D';
        drawEmoji(ctx, config.playerEmoji, playerPosRef.current.x, playerPosRef.current.y, spriteSize, playerBg);
      }
    };

    // Start game loop
    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [colors, collectAtPosition, collectPowerUp, handlePlayerHit, onVictory, onEnemyKill]);

  return (
    <canvas
      ref={canvasRef}
      width={MAZE_WIDTH * CELL_SIZE}
      height={MAZE_HEIGHT * CELL_SIZE}
      className="border-4 border-white-dim"
    />
  );
}
