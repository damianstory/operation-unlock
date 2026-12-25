import { drawCover, drawSprite } from './assets';

type Pen = CanvasRenderingContext2D;
const ink = '#231832';
const cream = '#fff8df';
const gold = '#ffcd48';
export const court = { left: 145, right: 705, floor: 911, netLeft: 925, netRight: 1049 };

function line(ctx: Pen, x: number, y: number, x2: number, y2: number, color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function oval(ctx: Pen, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function post(ctx: Pen, x: number, y: number, foot: number) {
  oval(ctx, x, foot, 56, 11, '#48173c66');
  line(ctx, x, y - 50, x, foot, ink, 26);
  line(ctx, x, y - 46, x, foot, cream, 17);
  ctx.fillStyle = '#db214d';
  for (let i = 0; i < 3; i++) ctx.fillRect(x - 9, y - 46 + i * 24, 18, 13);
  ctx.beginPath();
  ctx.roundRect(x - 24, foot - 158, 48, 156, 11);
  ctx.fillStyle = '#c22559';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#ff7697';
  ctx.fillRect(x - 16, foot - 149, 7, 135);
  ctx.fillStyle = gold;
  ctx.fillRect(x - 21, foot - 135, 42, 9);
  ctx.fillRect(x - 21, foot - 33, 42, 9);
}

export function drawCourt(ctx: Pen) {
  if (!drawCover(ctx, 'guinea/bg-far', 0, 0, 1920, 1080)) {
    ctx.fillStyle = '#b7e4ff';
    ctx.fillRect(0, 0, 1920, 1080);
  }
  drawCover(ctx, 'guinea/bg-mid', 0, 0, 1920, 1080);
  // A cool apron frames the varnished wood. Keep the left baseline clear for Gerald.
  ctx.fillStyle = '#17546b';
  ctx.fillRect(0, 821, 1920, 259);
  ctx.fillStyle = '#308e99';
  ctx.fillRect(0, 835, 1920, 174);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(104, 840);
  ctx.lineTo(1802, 840);
  ctx.lineTo(1940, 983);
  ctx.lineTo(-20, 983);
  ctx.closePath();
  const wood = ctx.createLinearGradient(0, 840, 0, 983);
  wood.addColorStop(0, '#efa15b');
  wood.addColorStop(.42, '#ffe59e');
  wood.addColorStop(1, '#f5b263');
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = cream;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.clip();
  for (let i = -1; i < 20; i++) {
    const x = 102 * i;
    line(ctx, x, 840, x + (x - 960) * .17, 983, '#ab521c40', 3);
    if (i % 3 === 1) line(ctx, x, 840, x + (x - 960) * .17, 983, '#fff7bc45', 34);
  }
  for (let y = 868; y < 975; y += 36) line(ctx, 0, y, 1920, y, '#b4652936', 2);
  for (const x of [610, 1230]) line(ctx, x, 840, x + (x - 960) * .17, 983, cream, 10);
  const { netLeft: l, netRight: r } = court;
  line(ctx, l, 840, r, 983, cream, 10);
  ctx.restore();

  // The net recedes toward the stands so its mesh is visible from the side.
  post(ctx, l, 540, 833);
  ctx.save();
  ctx.translate(l, 540);
  ctx.transform(1, .28, 0, 1, 0, 0);
  ctx.fillStyle = '#28173a55';
  ctx.fillRect(0, 0, r - l, 185);
  for (let i = 1; i < 8; i++) line(ctx, i * 15.5, 0, i * 15.5, 185, ink, 4);
  for (let y = 10; y < 185; y += 22) line(ctx, 0, y, r - l, y, ink, 4);
  for (const y of [0, 185]) {
    line(ctx, 0, y, r - l, y, ink, 23);
    line(ctx, 0, y, r - l, y, cream, 14);
  }
  ctx.restore();
  post(ctx, r, 575, 993);
}

export function drawShadow(ctx: Pen, x: number, radius: number) {
  oval(ctx, x, court.floor + 2, radius, 16, '#48203c60');
}

export function drawMarker(ctx: Pen, x: number, reach: number, aligned: boolean, ready: boolean, t: number) {
  const color = ready && aligned ? '#84ffac' : gold;
  const size = ready ? 35 + 3 * Math.sin(t * 12) : 31;
  oval(ctx, x, court.floor, reach, size, aligned ? '#009581b8' : '#d93462ae');
  ctx.lineWidth = 18;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.strokeStyle = color;
  ctx.stroke();
  if (aligned) return;
  for (const dir of [-1, 1]) {
    const edge = x + dir * (reach + 17);
    for (const width of [17, 9]) {
      for (const dy of [-16, 16]) {
        line(ctx, edge + dir * 22, court.floor + dy, edge, court.floor, width === 17 ? ink : cream, width);
      }
    }
  }
}

export function drawVolleyBall(ctx: Pen, x: number, y: number, spin: number, glow: boolean) {
  oval(ctx, x, y, 58, 58, glow ? '#93ffac' : cream);
  ctx.lineWidth = 5;
  ctx.strokeStyle = ink;
  ctx.stroke();
  if (!drawSprite(ctx, 'guinea/volley-ball', x, y, 126, { rot: spin })) {
    oval(ctx, x, y, 50, 50, gold);
    ctx.stroke();
  }
}

export function drawSign(ctx: Pen, label: string, t: number) {
  ctx.save();
  ctx.translate(1650, 596);
  ctx.rotate(-.06 + Math.sin(t * 8) * .035);
  ctx.fillStyle = ink;
  ctx.fillRect(-6, 0, 12, 90);
  ctx.beginPath();
  ctx.roundRect(-162, -35, 324, 70, 13);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '34px "Lilita One", sans-serif';
  ctx.fillText(label, 0, 0, 294);
  ctx.restore();
}
