/**
 * Sleek theatrical stage overlay painted once and drawn over every mini-game.
 * Unlike opaque heavy curtains, this lets each round's full-bleed 1920 x 1080
 * illustrated world breathe edge-to-edge while gently framing the 340..1580
 * playfield and keeping the left/right HUD rails high-contrast and legible.
 */
import { BOARD } from '../config';

const W = BOARD.width;
const H = BOARD.height;
let cached: HTMLCanvasElement | null = null;

export function theatreFrame(): HTMLCanvasElement {
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Soft editorial side vignettes behind the left & right HUD rails (0..340, 1580..1920)
  const leftGrad = ctx.createLinearGradient(0, 0, BOARD.left + 44, 0);
  leftGrad.addColorStop(0, 'rgba(12, 8, 22, 0.78)');
  leftGrad.addColorStop(0.78, 'rgba(12, 8, 22, 0.52)');
  leftGrad.addColorStop(1, 'rgba(12, 8, 22, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, BOARD.left + 44, H);

  const rightGrad = ctx.createLinearGradient(W, 0, BOARD.right - 44, 0);
  rightGrad.addColorStop(0, 'rgba(12, 8, 22, 0.78)');
  rightGrad.addColorStop(0.78, 'rgba(12, 8, 22, 0.52)');
  rightGrad.addColorStop(1, 'rgba(12, 8, 22, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(BOARD.right - 44, 0, W - BOARD.right + 44, H);

  // Subtle top proscenium shade so upper HUD / lights pop cleanly
  const topGrad = ctx.createLinearGradient(0, 0, 0, 76);
  topGrad.addColorStop(0, 'rgba(14, 8, 24, 0.72)');
  topGrad.addColorStop(1, 'rgba(14, 8, 24, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 76);

  // Thin crisp gilded arena rails marking the exact playable field boundaries
  for (const x of [BOARD.left - 3, BOARD.right]) {
    const rail = ctx.createLinearGradient(0, 0, 0, H);
    rail.addColorStop(0, 'rgba(255, 210, 74, 0.65)');
    rail.addColorStop(0.5, 'rgba(255, 224, 138, 0.28)');
    rail.addColorStop(1, 'rgba(255, 210, 74, 0.55)');
    ctx.fillStyle = rail;
    ctx.fillRect(x, 26, 3, H - 52);
  }

  // Minimal festive string-light cord tucked cleanly along the very top edge
  ctx.strokeStyle = 'rgba(255, 210, 74, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const bulbs = 16;
  const span = BOARD.right - BOARD.left;
  const step = span / bulbs;
  for (let i = 0; i < bulbs; i++) {
    const x0 = BOARD.left + i * step;
    const x1 = x0 + step;
    ctx.moveTo(x0, 6);
    ctx.quadraticCurveTo((x0 + x1) / 2, 22, x1, 6);
  }
  ctx.stroke();

  const colors = ['#ff5a79', '#4ade80', '#ffd24a', '#38bdf8'];
  for (let i = 0; i < bulbs; i++) {
    const bx = BOARD.left + (i + 0.5) * step;
    const by = 16;
    const col = colors[i % colors.length];
    const glow = ctx.createRadialGradient(bx, by, 1, bx, by, 15);
    glow.addColorStop(0, col);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  cached = canvas;
  return canvas;
}
