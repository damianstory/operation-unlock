/**
 * Asset loader & drawing helpers for Operation Unlock 2026 art (public/art2026/).
 * Safe in Node/Vitest (no DOM access unless `Image` exists), graceful fallback while loading.
 */

const cache = new Map<string, HTMLImageElement>();
const promises = new Map<string, Promise<void>>();

export const VAULT_FRAME_COUNT = 48;

export function artUrl(id: string): string {
  return `/art2026/${id}.webp`;
}

export function vaultFrameId(index: number): string {
  const clamped = Math.max(1, Math.min(VAULT_FRAME_COUNT, Math.round(index)));
  return `vault/frames/f${String(clamped).padStart(3, '0')}`;
}

/** Return the loaded image if ready; starts loading it on first request. */
export function sprite(id: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = cache.get(id);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    const p = new Promise<void>((resolve) => {
      img!.onload = () => resolve();
      img!.onerror = () => resolve();
    });
    img.src = artUrl(id);
    cache.set(id, img);
    promises.set(id, p);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preload(ids: readonly string[]): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  for (const id of ids) sprite(id);
  return Promise.all(ids.map((id) => promises.get(id) ?? Promise.resolve())).then(() => undefined);
}

export function preloadVaultFrames(): Promise<void> {
  const ids = Array.from({ length: VAULT_FRAME_COUNT }, (_, i) => vaultFrameId(i + 1));
  return preload(['vault/closed', 'vault/open', ...ids]);
}

export const GAME_ART = {
  hub: ['hub/lobby-bg', 'hub/austin-portrait', 'hub/maddy-portrait', 'hub/family-badge'],
  hoops: [
    'hoops/bg',
    'hoops/crowd-mid',
    'hoops/austin-shot-0',
    'hoops/austin-shot-1',
    'hoops/austin-shot-2',
    'hoops/austin-release',
    'hoops/defender-stand',
    'hoops/defender-jump',
    'hoops/ball',
    'hoops/ball-money',
    'hoops/hoop',
  ],
  boba: [
    'boba/bg',
    'boba/dispenser',
    'boba/cup',
    'boba/customer-happy',
    'boba/customer-wait',
    'boba/customer-angry',
    'boba/pearl',
    'boba/pearl-gold',
    'boba/fruit-strawberry',
    'boba/fruit-mango',
    'boba/fruit-peach',
    'boba/fruit-blueberry',
    'boba/fruit-melon',
    'boba/gross-chili',
    'boba/gross-sock',
    'boba/gross-onion',
    'boba/hazard-mascara',
    'boba/splat-mascara',
  ],
  protein: [
    'protein/bg',
    'protein/shaker',
    'protein/dumbbell',
    'protein/enemy-donut',
    'protein/enemy-fries',
    'protein/enemy-burger',
    'protein/boss-pizza',
    'protein/boss-pizza-rage',
    'protein/powerup-bolt',
    'protein/bomb-grease',
    'protein/bomb-cheese',
    'protein/hazard-buzzer',
    'protein/splat-hair',
  ],
  guinea: [
    'guinea/bg-far',
    'guinea/bg-mid',
    'guinea/gerald-run1',
    'guinea/gerald-run2',
    'guinea/gerald-flip',
    'guinea/obs-cody-1',
    'guinea/obs-cody-2',
    'guinea/obs-hurdle',
    'guinea/obs-poop',
    'guinea/treat-carrot',
    'guinea/treat-star',
    'guinea/treat-medal',
    'guinea/judge',
    'guinea/podium',
  ],
  homework: ['homework/bg', 'homework/boss', 'homework/boss-hit'],
  birds: [
    'birds/bg',
    'birds/veery',
    'birds/winter-wren',
    'birds/olive-sided-flycatcher',
    'birds/ovenbird',
    'birds/american-bittern',
  ],
} as const;

let warmed = false;
/** Kick off background loading of core 2026 art once the host mounts. */
export function warm2026Art(): void {
  if (warmed || typeof Image === 'undefined') return;
  warmed = true;
  void preload([
    ...GAME_ART.hub,
    ...GAME_ART.hoops,
    ...GAME_ART.boba,
    ...GAME_ART.protein,
    ...GAME_ART.guinea,
    ...GAME_ART.homework,
    ...GAME_ART.birds,
    'vault/closed',
    'vault/open',
  ]);
}

/**
 * Draw an isolated sprite centered at (cx, cy).
 * If `h` is omitted, preserves aspect ratio from `w`.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  id: string,
  cx: number,
  cy: number,
  w: number,
  opts: { h?: number; rot?: number; flipX?: boolean; anchorY?: number } = {},
): boolean {
  const img = sprite(id);
  if (!img) return false;
  const h = opts.h ?? (w * img.naturalHeight) / img.naturalWidth;
  const ay = opts.anchorY ?? 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  if (opts.rot) ctx.rotate(opts.rot);
  if (opts.flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h * ay, w, h);
  ctx.restore();
  return true;
}

/** Draw a 16:9 backdrop covering the given rectangle, with optional parallax shift. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  shiftX = 0,
  shiftY = 0,
): boolean {
  const img = sprite(id);
  if (!img) return false;
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = x + (w - dw) / 2 + shiftX;
  const dy = y + (h - dh) / 2 + shiftY;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
  return true;
}

/** Draw a horizontally scrolling seamless parallax strip across [x, x + viewW]. */
export function drawParallaxX(
  ctx: CanvasRenderingContext2D,
  id: string,
  scrollPx: number,
  x: number,
  y: number,
  viewW: number,
  viewH: number,
): boolean {
  const img = sprite(id);
  if (!img) return false;
  const tileW = (viewH * img.naturalWidth) / img.naturalHeight;
  const offset = ((scrollPx % tileW) + tileW) % tileW;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, viewW, viewH);
  ctx.clip();
  for (let drawX = x - offset; drawX < x + viewW + tileW; drawX += tileW) {
    ctx.drawImage(img, drawX, y, tileW + 1, viewH);
  }
  ctx.restore();
  return true;
}
