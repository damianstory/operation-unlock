import { PlayerId } from '../types';

// Sprite configuration for collectibles (from sprite sheet)
export interface SpriteSheetConfig {
  type: 'sprite';
  sheet: string;
  x: number;
  y: number;
  size: number;
}

// Emoji configuration for collectibles
export interface EmojiCollectibleConfig {
  type: 'emoji';
  emoji: string;
  backgroundColor: string;
}

// Canvas-drawn power-up configuration
export interface CanvasPowerUpConfig {
  type: 'canvas';
  shape: 'star' | 'muscle' | 'emoji';
  color: string;
  emoji?: string;
}

// Sprite configuration for each player
export interface SpriteConfig {
  playerEmoji: string;
  enemyEmojis: string[];
  collectible: SpriteSheetConfig | EmojiCollectibleConfig;
  powerUp: CanvasPowerUpConfig;
}

// Emoji-based sprite configurations per player
export const SPRITE_CONFIG: Record<PlayerId, SpriteConfig> = {
  maddy: {
    playerEmoji: '🐹', // Hamster (closest to guinea pig)
    enemyEmojis: ['🐱', '🐶'], // Cat and dog
    collectible: {
      type: 'sprite',
      // Carrot from food-icons.png (row 3, col 3 in 5x5 grid, 32px each)
      sheet: '/sprites/shared/food-icons.png',
      x: 96, // 3 * 32
      y: 96, // 3 * 32
      size: 32,
    },
    powerUp: {
      type: 'canvas',
      shape: 'emoji',
      color: '#90EE90', // Light green
      emoji: '🥬', // Lettuce
    },
  },
  austin: {
    playerEmoji: '🦍', // Gorilla
    enemyEmojis: ['☠️'], // Skull and crossbones
    collectible: {
      type: 'emoji',
      emoji: '🥤', // Cup with straw (protein shake)
      backgroundColor: '#4A2D1A', // Warm brown background
    },
    powerUp: {
      type: 'canvas',
      shape: 'muscle',
      color: '#6B4BA3', // Purple
    },
  },
};

// Cache for loaded images
const imageCache: Map<string, HTMLImageElement> = new Map();

/**
 * Load an image and cache it
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      console.warn(`[Sprites] Failed to load: ${src}`);
      reject(new Error(`Failed to load image: ${src}`));
    };
    img.src = src;
  });
}

/**
 * Preload all sprites for a player (only collectible sheet if using sprites)
 */
export async function preloadSprites(playerId: PlayerId): Promise<void> {
  const config = SPRITE_CONFIG[playerId];

  // Only preload if collectible uses a sprite sheet
  if (config.collectible.type === 'sprite') {
    await loadImage(config.collectible.sheet);
  }
}

/**
 * Draw an emoji on canvas with optional background circle
 */
export function drawEmoji(
  ctx: CanvasRenderingContext2D,
  emoji: string,
  centerX: number,
  centerY: number,
  size: number,
  backgroundColor?: string
): void {
  ctx.save();
  ctx.globalAlpha = 1.0;

  // Draw background circle if specified
  if (backgroundColor) {
    ctx.fillStyle = backgroundColor;
    ctx.beginPath();
    ctx.arc(centerX, centerY, size / 2 + 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.font = `${size}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, centerX, centerY);
  ctx.restore();
}

/**
 * Get a cached image (must be preloaded first)
 */
export function getImage(src: string): HTMLImageElement | null {
  return imageCache.get(src) || null;
}

/**
 * Draw a sprite from a spritesheet
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  sx: number,
  sy: number,
  sWidth: number,
  sHeight: number,
  dx: number,
  dy: number,
  dWidth: number,
  dHeight: number
): void {
  ctx.drawImage(sheet, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight);
}

/**
 * Draw a single image sprite (not from spritesheet)
 */
export function drawImageSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  ctx.drawImage(img, x, y, width, height);
}

/**
 * Draw a 5-pointed star (for Maddy's power-ups)
 */
export function drawStar(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.globalAlpha = 1.0;

  const spikes = 5;
  const outerRadius = size / 2;
  const innerRadius = outerRadius * 0.4;

  ctx.fillStyle = color;
  ctx.beginPath();

  for (let i = 0; i < spikes * 2; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const px = centerX + Math.cos(angle) * radius;
    const py = centerY + Math.sin(angle) * radius;

    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }

  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draw a flexing arm/muscle emoji (for Austin's power-ups)
 */
export function drawMuscle(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  size: number,
  _color: string
): void {
  ctx.save();
  ctx.globalAlpha = 1.0;

  // Draw solid background circle for visibility
  ctx.fillStyle = '#8B4513'; // Warm brown to match the arm
  ctx.beginPath();
  ctx.arc(centerX, centerY, size / 2 + 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `${size}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('💪', centerX, centerY);
  ctx.restore();
}
