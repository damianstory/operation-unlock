import { drawSprite, sprite } from './assets';

type Pen = CanvasRenderingContext2D;
const ink = '#231832';
const cream = '#fff8df';
const gold = '#ffca55';
const font = (size: number) => size + 'px "Lilita One", sans-serif';

// Two Gerald reactions across the top, two judges below them.
export function pose(ctx: Pen, cell: 0 | 1 | 2 | 3, x: number, y: number, size: number) {
  const sheet = sprite('guinea/podium');
  if (!sheet) return false;
  const side = sheet.naturalWidth / 2;
  ctx.drawImage(sheet, cell % 2 * side, cell < 2 ? 0 : side, side, side, x - size / 2, y - size / 2, size, size);
  return true;
}

function panel(ctx: Pen, x: number, y: number, w: number, h: number, fill: string, radius = 12) {
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.stroke();
}

export function drawMat(ctx: Pen, y: number, scroll: number) {
  const mat = ctx.createLinearGradient(0, y, 0, 1080);
  mat.addColorStop(0, '#4cace9');
  mat.addColorStop(.63, '#2c69c6');
  mat.addColorStop(1, '#233f87');
  ctx.fillStyle = mat;
  ctx.fillRect(0, y, 1920, 1080 - y);
  ctx.fillStyle = ink;
  ctx.fillRect(0, y - 4, 1920, 6);
  ctx.fillStyle = cream;
  ctx.fillRect(0, y + 2, 1920, 6);
  ctx.fillRect(0, y + 110, 1920, 9);
  ctx.fillStyle = '#16286540';
  for (let x = -scroll % 245; x < 2165; x += 245) {
    const near = x + (x - 960) * .38;
    ctx.beginPath();
    ctx.moveTo(x, y + 9);
    ctx.lineTo(x + 3, y + 9);
    ctx.lineTo(near + 8, 1080);
    ctx.lineTo(near, 1080);
    ctx.fill();
  }
}

export function drawSigns(ctx: Pen, label: string, lift: number, t: number) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(32);
  ctx.translate(266, 711 - 36 * lift);
  ctx.rotate(-.07 + Math.sin(t * 9) * .05);
  ctx.fillStyle = ink;
  ctx.fillRect(-6, 0, 12, 90);
  panel(ctx, 0, 0, 312, 71, gold);
  ctx.fillStyle = ink;
  ctx.fillText(label, 0, 0, 284);
  ctx.restore();
}

export function pawDust(ctx: Pen, x: number, y: number, t: number) {
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const age = (t * 2.6 + i / 5) % 1;
    ctx.globalAlpha = .78 * (1 - age);
    ctx.fillStyle = cream;
    ctx.beginPath();
    ctx.ellipse(x + age * 75, y - age * age * 28 - 3, 7 + 15 * age, 6 + age * 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Keep faces and paddles in the foreground apron until the last hazard is past.
export function drawJudges(ctx: Pen, score: number, age: number, reduced: boolean) {
  const final = age > 0;
  const pass = score >= 9;
  const lift = final ? reduced ? 1 : Math.min(1, age / .67) : 0;
  const scale = 1 + lift;
  ctx.save();
  ctx.translate(960 + lift * 339, 957 - lift * 410);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (final) {
    panel(ctx, 0, 4, 560, 309, '#241638ee', 28);
    ctx.fillStyle = gold;
    ctx.font = font(32);
    ctx.fillText('JUDGES’ SCORES', 0, -113);
  }
  panel(ctx, 0, 86, 517, final ? 110 : 80, '#8b2751');
  const delta = score > 5 && score < 10 ? .1 : 0;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 163;
    const show = !final || reduced || age >= .76 + i * .18;
    const rise = show && final && !reduced ? Math.max(0, 1 - (age - .76 - i * .18) * 7) : 0;
    if (i === 1 || !pose(ctx, i === 0 ? 2 : 3, x, -15, 141)) drawSprite(ctx, 'guinea/judge', x, -15, 139);
    const y = 64 + rise * 13;
    panel(ctx, x, y, 136, 63, show && pass ? '#10614f' : cream);
    ctx.fillStyle = show && pass ? cream : ink;
    ctx.font = font(48);
    ctx.fillText(show ? (score + (i - 1) * delta).toFixed(1) : '?', x, y);
  }
  if (final && (reduced || age > 1.27)) {
    ctx.fillStyle = cream;
    ctx.font = font(30);
    ctx.fillText(score.toFixed(1) + (pass ? score === 10 ? ' · PERFECT!' : ' · GOLD MEDAL!' : ' · NEEDED 9.0'), 0, 124);
  }
  ctx.restore();
}
