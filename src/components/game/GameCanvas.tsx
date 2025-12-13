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
import {
  spawnEnemies,
  moveEnemy,
  scatterEnemies,
  checkEnemyCollision,
  updateEnemySpeeds,
} from '../../utils/enemyAI';
import { Position, Direction, PlayerId, Enemy } from '../../types';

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

  // Enemy state
  const [enemies, setEnemies] = useState<Enemy[]>([]);

  // Lives and invincibility
  const [lives, setLives] = useState(CONFIG.lives);
  const [isInvincible, setIsInvincible] = useState(false);
  const invincibilityEndRef = useRef<number>(0);

  // Game over flag to stop the loop
  const gameOverRef = useRef(false);

  // Get enemy config for current player
  const enemyConfig = CONFIG.enemies[playerId];

  // Get player-specific colors
  const colors = {
    wall: playerId === 'maddy' ? CONFIG.colors.wallMaddy : CONFIG.colors.wallAustin,
    collectible: playerId === 'maddy' ? CONFIG.colors.collectibleMaddy : CONFIG.colors.collectibleAustin,
    player: playerId === 'maddy' ? CONFIG.colors.playerMaddy : CONFIG.colors.playerAustin,
    enemy: playerId === 'maddy' ? CONFIG.colors.enemyMaddy : CONFIG.colors.enemyAustin,
    path: CONFIG.colors.path,
  };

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

  // Initialize enemies on mount
  useEffect(() => {
    const playerPixelPos = cellToPixel(PLAYER_START.x, PLAYER_START.y);
    const initialEnemies = spawnEnemies(
      enemyConfig.count,
      playerPixelPos,
      enemyConfig.baseSpeed,
      CONFIG.player.size
    );
    setEnemies(initialEnemies);
  }, [enemyConfig.count, enemyConfig.baseSpeed]);

  // Update enemy speeds as collectibles are gathered
  useEffect(() => {
    const collected = TOTAL_COLLECTIBLES - collectiblesRemaining;
    setEnemies(prev =>
      updateEnemySpeeds(
        prev,
        enemyConfig.baseSpeed,
        enemyConfig.maxSpeed,
        enemyConfig.speedIncreaseRate,
        collected
      )
    );
  }, [collectiblesRemaining, enemyConfig.baseSpeed, enemyConfig.maxSpeed, enemyConfig.speedIncreaseRate]);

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

  // Handle player hit by enemy
  const handlePlayerHit = useCallback(() => {
    const newLives = lives - 1;
    setLives(newLives);
    onLivesChange(newLives);

    if (newLives <= 0) {
      gameOverRef.current = true;
      onDefeat();
      return;
    }

    // Start invincibility period (1 second)
    setIsInvincible(true);
    invincibilityEndRef.current = performance.now() + 1000;

    // Reset player to start position
    const startPos = cellToPixel(PLAYER_START.x, PLAYER_START.y);
    setPlayerPos(startPos);
    setPlayerDirection('none');

    // Scatter enemies away from player
    setEnemies(prev => scatterEnemies(prev, startPos, CONFIG.player.size));
  }, [lives, onLivesChange, onDefeat]);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastTime = 0;
    // Store current state in refs for the game loop closure
    let currentPlayerPos = playerPos;
    let currentPlayerDirection = playerDirection;
    let currentEnemies = enemies;
    let currentCollectibles = collectibles;
    let currentCollectiblesRemaining = collectiblesRemaining;
    let currentIsInvincible = isInvincible;

    const gameLoop = (timestamp: number) => {
      if (gameOverRef.current) return;

      const deltaTime = timestamp - lastTime;
      lastTime = timestamp;

      // Only update if enough time has passed (cap at 60fps)
      if (deltaTime > 0) {
        // Move player
        const nextPos = getNextPosition(
          currentPlayerPos,
          currentPlayerDirection,
          CONFIG.player.speed
        );

        if (canMoveEntityTo(nextPos.x, nextPos.y, CONFIG.player.size)) {
          currentPlayerPos = nextPos;
          setPlayerPos(nextPos);
          // Check for collectible pickup
          collectAtPosition(nextPos);
        }

        // Move enemies
        currentEnemies = currentEnemies.map(enemy =>
          moveEnemy(enemy, currentPlayerPos, CONFIG.player.size)
        );
        setEnemies(currentEnemies);

        // Check collision (only if not invincible)
        if (!currentIsInvincible && checkEnemyCollision(currentPlayerPos, currentEnemies, 20)) {
          handlePlayerHit();
          return; // Stop this frame, will restart after state update
        }

        // Check invincibility expiry
        if (currentIsInvincible && timestamp > invincibilityEndRef.current) {
          currentIsInvincible = false;
          setIsInvincible(false);
        }

        // Check win condition
        if (currentCollectiblesRemaining === 0) {
          gameOverRef.current = true;
          onVictory();
          return;
        }
      }

      // Render
      render(ctx, currentPlayerPos, currentEnemies, currentCollectibles, currentIsInvincible, timestamp);

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    const render = (
      ctx: CanvasRenderingContext2D,
      playerPosition: Position,
      enemyList: Enemy[],
      collectibleGrid: boolean[][],
      invincible: boolean,
      timestamp: number
    ) => {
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
          if (collectibleGrid[y][x]) {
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
      enemyList.forEach(enemy => {
        ctx.fillRect(
          enemy.position.x - halfSize,
          enemy.position.y - halfSize,
          CONFIG.player.size,
          CONFIG.player.size
        );
      });

      // Draw player (flashing if invincible)
      const shouldDrawPlayer = !invincible || Math.floor(timestamp / 100) % 2 === 0;
      if (shouldDrawPlayer) {
        ctx.fillStyle = colors.player;
        ctx.fillRect(
          playerPosition.x - halfSize,
          playerPosition.y - halfSize,
          CONFIG.player.size,
          CONFIG.player.size
        );
      }
    };

    // Initial render
    render(ctx, playerPos, enemies, collectibles, isInvincible, 0);

    // Start game loop
    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [
    playerPos,
    playerDirection,
    collectibles,
    collectAtPosition,
    enemies,
    isInvincible,
    collectiblesRemaining,
    colors,
    handlePlayerHit,
    onVictory,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={MAZE_WIDTH * CELL_SIZE}
      height={MAZE_HEIGHT * CELL_SIZE}
      className="border-4 border-white-dim"
    />
  );
}
