import { BOARD } from '../config';
import { drawCover, drawSprite } from './assets';

type Context = CanvasRenderingContext2D;

/** The foreground stays in physics coordinates. The far stands move less than the court. */
export function arena(ctx: Context, shift: number, crowdLift: number, heat: number, cheer: number) {
  const {width, height} = BOARD;
  ctx.fillStyle = '#182034';
  ctx.fillRect(-20, -20, width + 40, height + 40);
  drawCover(ctx, 'hoops/bg', -18 + shift, -10, width + 36, height + 20);
  drawCover(ctx, 'hoops/crowd-mid', -24 + shift * 2, -14 - crowdLift, width + 48, height + 28);

  // Pull the busy stands back from the silhouettes. Leave the wood bright.
  const shade = ctx.createLinearGradient(0, 290, 0, 930);
  shade.addColorStop(0, 'rgba(14, 21, 47, 0)');
  shade.addColorStop(0.6, 'rgba(14, 21, 47, .44)');
  shade.addColorStop(1, 'rgba(14, 21, 47, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 290, width, 640);
  if (heat || cheer) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const x of [145, 550, 1360, 1775]) {
      const glow = ctx.createRadialGradient(x, 0, 0, x, 0, 710);
      glow.addColorStop(0, `rgba(255, 64, 12, ${heat * 0.53})`);
      glow.addColorStop(.55, `rgba(255, 175, 45, ${cheer * .34 + heat * .08})`);
      glow.addColorStop(1, 'rgba(255, 100, 25, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 710, 0, 1420, 710);
    }
    ctx.restore();
  }
}

export function reflection(ctx: Context, id: string, x: number, floor: number, width: number, lift: number) {
  ctx.save();
  ctx.translate(x, floor + 4);
  ctx.scale(1, -.46);
  ctx.globalAlpha = .19;
  drawSprite(ctx, id, 0, -lift, width, {anchorY: .94});
  ctx.restore();
}

/** Back iron and metalwork sit behind the ball. Clip off the painted static net. */
export function basketBack(ctx: Context, x: number, y: number, radius: number) {
  const post = x + radius + 50;
  const pole = ctx.createLinearGradient(post - 15, 0, post + 15, 0);
  pole.addColorStop(0, '#15213b');
  pole.addColorStop(.46, '#b2bcd3');
  pole.addColorStop(1, '#19243a');
  ctx.fillStyle = pole;
  ctx.fillRect(post - 14, y - 52, 28, 940 - y + 52);
  ctx.fillStyle = '#10132a';
  ctx.beginPath();
  ctx.roundRect(post - 40, 909, 80, 36, 10);
  ctx.fill();
  ctx.fillStyle = '#df4b24';
  ctx.fillRect(post - 30, 916, 60, 5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 180, y - 190, 360, 194);
  ctx.rect(x + radius + 5, y, 90, 44);
  ctx.clip();
  // Artwork's mouth is centred at (157, 239) within the 420px square.
  const scale = radius / 93;
  if (!drawSprite(ctx, 'hoops/hoop', x + 53 * scale, y - 29 * scale, 420 * scale)) {
    ctx.fillStyle = '#fff7de';
    ctx.fillRect(x + radius + 30, y - 115, 19, 130);
  }
  ctx.restore();
}

/** Connected diamond mesh. A make stretches the bottom of the net, then it springs back. */
export function basketFront(ctx: Context, x: number, y: number, radius: number, impact: number) {
  ctx.save();
  ctx.translate(x, y);
  const elapsed = .5 - impact;
  const pull = Math.sin(elapsed * Math.PI * 5) * impact * impact * 155;
  const mesh = new Path2D();
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      for (let row = 0; row <= 6; row++) {
        const t = row / 6;
        const a = (i + dir * row * .5) * Math.PI / 10;
        if (a < 0 || a > Math.PI) break;
        const r = radius * (1 - t * .43);
        const px = Math.cos(a) * r + t * pull * .24;
        const py = Math.sin(a) * 8 + t * (82 + pull);
        if (!row) mesh.moveTo(px, py);
        else mesh.lineTo(px, py);
      }
    }
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#10132999';
  ctx.lineWidth = 4.8;
  ctx.stroke(mesh);
  ctx.strokeStyle = '#fff4dc';
  ctx.lineWidth = 2.2;
  ctx.stroke(mesh);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, 8, 0, 0, Math.PI);
  ctx.strokeStyle = '#351329';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = impact > .2 ? '#ffe278' : '#ff6228';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();
}
