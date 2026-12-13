import { BOARD } from '../config';
import { drawCover } from './assets';

const tau = Math.PI * 2;

// Keep all decorative rocks at the edges. Nothing the player can hit lives there.
function asteroid(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(r, r);
  ctx.beginPath();
  ctx.moveTo(-1, -.14);
  ctx.lineTo(-.56, -.81);
  ctx.lineTo(.24, -.74);
  ctx.lineTo(.88, -.22);
  ctx.lineTo(.73, .58);
  ctx.lineTo(-.19, .87);
  ctx.lineTo(-.87, .5);
  ctx.closePath();
  ctx.fillStyle = '#302950';
  ctx.fill();
  ctx.strokeStyle = '#100f2e';
  ctx.lineWidth = .08;
  ctx.stroke();
  ctx.fillStyle = '#765b98';
  ctx.beginPath();
  ctx.moveTo(-1, -.14);
  ctx.lineTo(-.56, -.81);
  ctx.lineTo(.24, -.74);
  ctx.lineTo(.67, -.39);
  ctx.lineTo(-.3, -.45);
  ctx.lineTo(-.76, .21);
  ctx.fill();
  ctx.fillStyle = '#1b183f';
  ctx.beginPath();
  ctx.ellipse(.29, .18, .25, .19, .4, 0, tau);
  ctx.fill();
  ctx.restore();
}

function planet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rage: boolean) {
  ctx.save();
  ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, 0, r * .94, 0, 0, r * 1.7);
  halo.addColorStop(0, rage ? '#ff855da8' : '#52c7ffad');
  halo.addColorStop(.18, rage ? '#ee334449' : '#3f70ef43');
  halo.addColorStop(1, '#15154600');
  ctx.fillStyle = halo;
  ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4);
  const ocean = ctx.createRadialGradient(-r * .33, -r * .45, 0, r * .18, r * .24, r * 1.28);
  ocean.addColorStop(0, rage ? '#faad57' : '#74c8f2');
  ocean.addColorStop(.64, rage ? '#a03f54' : '#394595');
  ocean.addColorStop(.76, '#20204c');
  ocean.addColorStop(1, '#100e2e');
  ctx.fillStyle = ocean;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, tau);
  ctx.fill();
  ctx.strokeStyle = rage ? '#ffd388' : '#8debff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();
  ctx.rotate(-.42);
  for (const offset of [-.75, -.32, -.12, .45]) {
    ctx.beginPath();
    ctx.ellipse(0, r * (offset - .36), r * 1.28, r * .44, 0, 0, Math.PI);
    ctx.strokeStyle = '#fff4cd38';
    ctx.lineWidth = r * (offset === -.32 ? .14 : .045);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawOrbit(ctx: CanvasRenderingContext2D, time: number, offset: number, boss: boolean, rage: boolean) {
  const { width, height } = BOARD;
  ctx.fillStyle = '#111431';
  ctx.fillRect(0, 0, width, height);
  drawCover(ctx, 'protein/bg', -20, -11, width + 40, height + 22, offset * .026);
  // Fade the painted sky behind the moving layers without hiding the court floor.
  const night = ctx.createLinearGradient(0, 0, 0, 680);
  night.addColorStop(0, '#090b24aa');
  night.addColorStop(.48, boss ? '#090b24eb' : '#1016306b');
  night.addColorStop(.8, '#18113c46');
  night.addColorStop(1, '#110d3300');
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, width, 680);
  for (let i = 0; i < 94; i++) {
    const depth = (i % 5) + 1;
    const x = ((i * 7919 + offset * .014 * depth + width) % width);
    const y = ((i * 4133 + time * (5 + depth * 4)) % 682);
    const size = 1 + depth * .47;
    ctx.fillStyle = i % 3 ? '#fcdfbd9c' : '#85e7ffa6';
    ctx.fillRect(x, y, size, size);
  }
  if (boss) planet(ctx, 960 + offset * .05, 230, 95, rage);
  else planet(ctx, 1100 + offset * .055, 62, 40, false);
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const x = 960 + side * (735 + i * 77 % 194) + offset * .098;
    asteroid(ctx, x, (i * 239 + time * (18 + i * 3)) % 912 - 114, 18 + i * 5, time * .21 + i);
  }
}
