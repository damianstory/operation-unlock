/**
 * ROUND 2 — BOBA RUSH (Maddy).
 * Slide the cup under five dispensers. Catch pearls and the fruit on the ticket.
 * Never catch the gross stuff. Serve every customer before they give up.
 */
import { BOARD, CONFIG } from '../config';
import { drawCover, drawSprite } from '../render/assets';
import { FIELD, MiniGame, clamp, type MiniHud, type MiniInput } from './MiniGame';

const C = CONFIG.boba;
const LANES = [520, 740, 960, 1180, 1400];
const NOZZLE_Y = 170;
const CUP_Y = 880;
const FLOOR_Y = 1010;
const WARN = 0.62;
const FRUITS = ['🍓', '🥭', '🍑', '🫐', '🍈'];
const GROSS = ['🌶️', '🧦', '🧅'];

const DROP_ART: Record<string, string> = {
  '⚫': 'boba/pearl',
  '⭐': 'boba/pearl-gold',
  '🍓': 'boba/fruit-strawberry',
  '🥭': 'boba/fruit-mango',
  '🍑': 'boba/fruit-peach',
  '🫐': 'boba/fruit-blueberry',
  '🍈': 'boba/fruit-melon',
  '🌶️': 'boba/gross-chili',
  '🧦': 'boba/gross-sock',
  '🧅': 'boba/gross-onion',
  '💄': 'boba/hazard-mascara',
};

type Kind = 'pearl' | 'fruit' | 'wrong' | 'gross' | 'gold' | 'mascara';

interface Drop {
  lane: number;
  y: number;
  kind: Kind;
  icon: string;
  /** Seconds the nozzle still glows before the drop falls. */
  warn: number;
  spin: number;
}

export class Boba extends MiniGame {
  cupX = FIELD.cx;
  served = 0;
  /** Good catches in the cup now, and how many this customer wants. */
  got = 0;
  /** Pearls (including golden pearls) caught for the current order — need at least 1. */
  gotPearls = 0;
  /** Matching fruit caught for the current order — need at least 1. */
  gotFruits = 0;
  need: number = C.firstOrderSize;
  flavor = FRUITS[0];
  patience: number = C.patience;
  maxPatience: number = C.patience;
  drops: Drop[] = [];
  /** 0..1 mascara smudge blocking the view; wiggling the cup wipes it away faster. */
  mascara = 0;
  /** Seconds until the next customer walks up (a short pause after each order). */
  private pause = 0;
  private spawnIn = 0.6;
  private lastGoodLane = 2;
  private lid = 0;
  private cupBounce = 0;

  constructor(attempt: number, seed: number) {
    super(C.lives, attempt, seed);
    this.nextOrder(true);
  }

  private get progress(): number {
    return this.served / C.orders;
  }

  private nextOrder(first = false): void {
    let flavor = this.flavor;
    while (flavor === this.flavor && !first) flavor = FRUITS[Math.floor(this.rng() * FRUITS.length)];
    this.flavor = first ? FRUITS[Math.floor(this.rng() * FRUITS.length)] : flavor;
    this.got = 0;
    this.gotPearls = 0;
    this.gotFruits = 0;
    this.need = C.firstOrderSize + Math.floor(this.served / 3);
    this.maxPatience = (C.patience - this.served * 0.6) / this.pace;
    this.patience = this.maxPatience;
  }

  protected update(dt: number, input: MiniInput): void {
    const half = C.cupWidth / 2;
    const prevCupX = this.cupX;
    this.cupX = this.steer(this.cupX, input, C.cupSpeed, dt, FIELD.left + half + 10, FIELD.right - half - 10);
    if (this.mascara > 0) {
      const dx = Math.abs(this.cupX - prevCupX);
      this.mascara = Math.max(0, this.mascara - dt * 0.19 - dx / 1800);
    }
    if (this.lid > 0) this.lid -= dt;
    if (this.cupBounce > 0) this.cupBounce = Math.max(0, this.cupBounce - dt * 5);

    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0) this.nextOrder();
    } else {
      this.patience -= dt;
      if (this.patience <= 0) {
        this.loseLife(this.cupX, CUP_Y - 40, 'TOO SLOW! THEY LEFT');
        this.invulnerable = 0;
        if (this.status === 'playing') {
          this.drops = this.drops.filter((d) => d.warn > 0 && d.kind !== 'fruit' && d.kind !== 'wrong');
          this.pause = 1;
        }
      }
    }

    // Dispensers.
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.pause <= 0) {
      this.spawn();
      this.spawnIn = (0.45 - 0.18 * this.progress) / this.pace;
    }

    const speed = C.fallSpeed * (1 + 0.5 * this.progress) * this.pace;
    for (const d of this.drops) {
      if (d.warn > 0) {
        d.warn -= dt;
        continue;
      }
      const before = d.y;
      d.y += speed * dt;
      d.spin += dt * 3;
      // Into the cup?
      if (before < CUP_Y && d.y >= CUP_Y && Math.abs(LANES[d.lane] - this.cupX) < half - 8) {
        this.catchDrop(d);
        d.y = 9999;
      } else if (d.y > FLOOR_Y && before <= FLOOR_Y) {
        const splatColor = d.kind === 'gross' ? '#84cc16' : d.kind === 'mascara' ? '#181024' : '#5a3520';
        this.fx.burst(LANES[d.lane], FLOOR_Y, splatColor, 5, 180);
      }
    }
    this.drops = this.drops.filter((d) => d.y < FLOOR_Y + 40);
  }

  private spawn(): void {
    const r = this.rng();
    const grossShare = this.served >= 1 ? 0.28 + 0.09 * this.progress : 0.18;
    const canMascara = this.served >= 1 && this.mascara <= 0.1 && !this.drops.some((d) => d.kind === 'mascara');
    const mascaraShare = canMascara ? 0.12 : 0;
    const wrongShare = canMascara ? 0.15 : 0.21;
    let kind: Kind;
    if (r < grossShare) kind = 'gross';
    else if (r < grossShare + mascaraShare) kind = 'mascara';
    else if (r < grossShare + mascaraShare + wrongShare) kind = 'wrong';
    else if (r < grossShare + mascaraShare + wrongShare + 0.04 && this.served >= 3) kind = 'gold';
    else if (this.got >= this.need - 1 && this.gotFruits < 1) kind = this.rng() < 0.8 ? 'fruit' : 'pearl';
    else if (this.got >= this.need - 1 && this.gotPearls < 1) kind = this.rng() < 0.8 ? 'pearl' : 'fruit';
    else kind = this.rng() < 0.5 ? 'pearl' : 'fruit';

    let lane: number;
    if (kind === 'pearl' || kind === 'fruit' || kind === 'gold') {
      // Fair play: the next good thing is never more than two chutes from the last one.
      lane = clamp(this.lastGoodLane + Math.floor(this.rng() * 5) - 2, 0, LANES.length - 1);
      this.lastGoodLane = lane;
    } else {
      lane = Math.floor(this.rng() * LANES.length);
    }
    // One thing per chute at a time near the top.
    if (this.drops.some((d) => d.lane === lane && d.y < NOZZLE_Y + 160)) return;

    let icon = '⚫';
    if (kind === 'fruit') icon = this.flavor;
    else if (kind === 'gold') icon = '⭐';
    else if (kind === 'mascara') icon = '💄';
    else if (kind === 'gross') icon = GROSS[Math.floor(this.rng() * GROSS.length)];
    else if (kind === 'wrong') {
      const others = FRUITS.filter((f) => f !== this.flavor);
      icon = others[Math.floor(this.rng() * others.length)];
    }
    this.drops.push({ lane, y: NOZZLE_Y, kind, icon, warn: WARN, spin: 0 });
  }

  private catchDrop(d: Drop): void {
    const x = this.cupX;
    if (d.kind === 'gross') {
      this.loseLife(x, CUP_Y - 40, 'EWW! GROSS!');
      return;
    }
    if (d.kind === 'mascara') {
      this.mascara = 1;
      this.shake = CONFIG.reducedMotion ? 0 : 6;
      this.fx.burst(x, CUP_Y - 20, '#181024', 14, 340);
      this.fx.text(x, CUP_Y - 90, 'MASCARA SMUDGE! WIGGLE!', '#f472b6', 48, 1.35);
      this.sound('bumper');
      return;
    }
    if (this.pause > 0) return;
    if (d.kind === 'wrong') {
      this.got = Math.max(0, this.got - 2);
      if (this.got === 0) {
        this.gotPearls = 0;
        this.gotFruits = 0;
      }
      this.fx.text(x, CUP_Y - 70, 'WRONG FRUIT! -2', '#fca5a5', 44, 0.9);
      this.sound('bumper');
      return;
    }
    const gain = d.kind === 'gold' ? 3 : 1;
    if (d.kind === 'fruit') this.gotFruits += 1;
    else this.gotPearls += 1;
    this.got = Math.min(this.need, this.got + gain);
    this.cupBounce = 1;
    this.score += 100 * gain;
    this.fx.burst(x, CUP_Y - 10, d.kind === 'gold' ? '#ffd24a' : '#f0abfc', 8, 260);
    if (d.kind === 'gold') this.fx.text(x, CUP_Y - 70, 'GOLDEN PEARL! +3', '#ffd24a', 44, 0.9);
    this.sound('coin', this.got);
    if (this.got >= this.need && this.gotPearls >= 1 && this.gotFruits >= 1) {
      this.serve();
    } else if (this.got >= this.need) {
      const missing = this.gotFruits < 1 ? 'NEED MATCHING FRUIT!' : 'NEED A BOBA PEARL!';
      this.fx.text(x, CUP_Y - 100, missing, '#fde047', 40, 1.0);
    }
  }

  private serve(): void {
    this.served++;
    this.score += 500;
    this.lid = 0.9;
    this.fx.text(this.cupX, CUP_Y - 150, this.served >= C.orders ? 'LAST ORDER UP!' : 'ORDER UP!', '#7cf26b', 64, 1.2);
    this.fx.confetti(this.cupX, CUP_Y - 60, 45, -Math.PI / 2, 1.6, 800);
    this.sound('pop');
    this.sound('cheer');
    if (this.served >= C.orders) {
      this.mascara = 0;
      this.win();
      return;
    }
    if (this.served === C.orders - 2) {
      this.fx.text(FIELD.cx, 330, 'RUSH HOUR!', '#ff9d3a', 80, 1.8);
      this.sound('wave');
    }
    // Clear the falling things so the next customer starts clean.
    this.drops = this.drops.filter((d) => d.warn > 0 && d.kind !== 'fruit' && d.kind !== 'wrong');
    this.pause = 0.9;
  }

  hud(): MiniHud {
    return {
      lives: this.lives,
      maxLives: this.maxLives,
      goalLabel: 'CUSTOMERS SERVED',
      goalValue: `${this.served} / ${C.orders}`,
      progress: clamp((this.served + this.got / this.need) / C.orders, 0, 1),
      timeLeft: null,
      score: this.score,
    };
  }

  // ---------------------------------------------------------------- drawing

  draw(ctx: CanvasRenderingContext2D): void {
    // Full-bleed illustrated pastel boba café with gentle parallax sway.
    const camShift = -(this.cupX - FIELD.cx) * 0.025;
    if (!drawCover(ctx, 'boba/bg', 0, 0, BOARD.width, BOARD.height, camShift, 0)) {
      const wall = ctx.createLinearGradient(0, 0, 0, 1080);
      wall.addColorStop(0, '#fff3e2');
      wall.addColorStop(1, '#ffcfe0');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, BOARD.width, 1080);
      ctx.fillStyle = '#9a6b4a';
      ctx.fillRect(0, FLOOR_Y - 26, BOARD.width, 100);
    }

    // Overhead pneumatic 5-chute dispenser bar.
    const drewBar = drawSprite(ctx, 'boba/dispenser', FIELD.cx, 118, FIELD.width + 60, { h: 175 });
    if (!drewBar) {
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(FIELD.left, 60, FIELD.width, 84);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(FIELD.left, 60, FIELD.width, 14);
    }
    for (let i = 0; i < LANES.length; i++) {
      const pending = this.drops.find((d) => d.lane === i && d.warn > 0);
      if (!drewBar) {
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(LANES[i] - 34, 144, 68, 46);
      }
      if (pending) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 22);
        const bad = pending.kind === 'gross';
        const goo = pending.kind === 'mascara';
        ctx.fillStyle = bad
          ? `rgba(239, 68, 68, ${0.55 + pulse * 0.45})`
          : goo
            ? `rgba(236, 72, 153, ${0.55 + pulse * 0.45})`
            : `rgba(250, 204, 21, ${0.55 + pulse * 0.45})`;
        ctx.beginPath();
        ctx.roundRect(LANES[i] - 42, 178, 84, 14, 7);
        ctx.fill();
        ctx.fillStyle = bad ? 'rgba(127, 29, 29, 0.85)' : goo ? 'rgba(131, 24, 67, 0.88)' : 'rgba(255, 250, 240, 0.92)';
        ctx.strokeStyle = bad ? '#ef4444' : goo ? '#ec4899' : '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(LANES[i], 116, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawDrop(ctx, pending, LANES[i], 116, 56);
      }
    }

    // Draw the order ticket behind falling drops so Lane 1 drops are always 100% visible!
    this.drawTicket(ctx);
    for (const d of this.drops) if (d.warn <= 0) this.drawDrop(ctx, d, LANES[d.lane], d.y, 74);
    this.drawCup(ctx);
    if (this.mascara > 0.01) this.drawMascaraSplat(ctx);
  }

  private drawDrop(ctx: CanvasRenderingContext2D, d: Drop, x: number, y: number, size: number): void {
    if (d.kind === 'gross') {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 16);
      ctx.fillStyle = `rgba(132, 204, 22, ${0.28 + pulse * 0.18})`;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (d.kind === 'mascara') {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 18);
      ctx.fillStyle = `rgba(236, 72, 153, ${0.26 + pulse * 0.22})`;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(24, 16, 36, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (d.kind === 'gold') {
      const glow = ctx.createRadialGradient(x, y, 6, x, y, size * 0.72);
      glow.addColorStop(0, 'rgba(255, 210, 74, 0.75)');
      glow.addColorStop(1, 'rgba(255, 210, 74, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }

    const art = DROP_ART[d.icon];
    const rot =
      d.kind === 'gross'
        ? Math.sin(d.spin) * 0.28
        : d.kind === 'mascara'
          ? Math.sin(d.spin) * 0.24
          : d.kind === 'pearl'
            ? 0
            : Math.sin(d.spin * 0.5) * 0.12;
    if (art && drawSprite(ctx, art, x, y, size * 1.08, { rot })) return;
    this.emoji(ctx, d.icon, x, y, size * 0.85, rot);
  }

  /** The customer's ticket + illustrated polar-bear customer reacting live to patience. */
  private drawTicket(ctx: CanvasRenderingContext2D): void {
    const x = FIELD.left + 28;
    const y = 264;
    const waiting = this.pause <= 0;
    const k = waiting ? clamp(this.patience / this.maxPatience, 0, 1) : 1;

    // Expressive café customer peeking right above the right side of the order ticket.
    const customerArt = k > 0.5 ? 'boba/customer-happy' : k > 0.25 ? 'boba/customer-wait' : 'boba/customer-angry';
    const hop = k <= 0.25 ? Math.sin(this.time * 24) * 3 : Math.sin(this.time * 4) * 4;
    drawSprite(ctx, customerArt, x + 264, y - 34 + hop, 132);

    ctx.fillStyle = 'rgba(255, 250, 240, 0.96)';
    ctx.strokeStyle = '#181024';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(x, y, 336, 188, 20);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#9d174d';
    ctx.font = '24px "Lilita One", "Arial Black", sans-serif';
    ctx.fillText(`ORDER ${Math.min(C.orders, this.served + 1)} OF ${C.orders}`, x + 20, y + 30);

    ctx.fillStyle = '#181024';
    ctx.font = '32px "Lilita One", "Arial Black", sans-serif';
    ctx.fillText('CATCH', x + 20, y + 80);

    const missingPearl = this.got >= this.need && this.gotPearls < 1;
    const missingFruit = this.got >= this.need && this.gotFruits < 1;
    const ringPulse = 0.55 + 0.45 * Math.sin(this.time * 18);

    if (missingPearl) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${ringPulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + 156, y + 78, 30, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!drawSprite(ctx, 'boba/pearl', x + 156, y + 78, 52)) this.emoji(ctx, '⚫', x + 156, y + 78, 44);
    if (this.gotPearls >= 1) this.drawCheckBadge(ctx, x + 178, y + 96);

    ctx.fillStyle = '#181024';
    ctx.fillText('+', x + 194, y + 80);

    if (missingFruit) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${ringPulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + 256, y + 76, 33, 0, Math.PI * 2);
      ctx.stroke();
    }
    const fruitArt = DROP_ART[this.flavor];
    if (!fruitArt || !drawSprite(ctx, fruitArt, x + 256, y + 76, 62)) this.emoji(ctx, this.flavor, x + 256, y + 76, 54);
    if (this.gotFruits >= 1) this.drawCheckBadge(ctx, x + 282, y + 96);

    ctx.font = '22px "Lilita One", "Arial Black", sans-serif';
    if (missingFruit || missingPearl) {
      ctx.fillStyle = '#dc2626';
      ctx.fillText(missingFruit ? 'NEED AT LEAST 1 FRUIT!' : 'NEED AT LEAST 1 PEARL!', x + 20, y + 126);
    } else {
      ctx.fillStyle = '#9d174d';
      ctx.fillText(`${this.got} / ${this.need} (NEED BOTH!)`, x + 20, y + 126);
    }

    // Patience bar.
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.roundRect(x + 20, y + 148, 296, 20, 10);
    ctx.fill();
    ctx.fillStyle = k > 0.5 ? '#22c55e' : k > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(x + 20, y + 148, Math.max(12, 296 * k), 20, 10);
    ctx.fill();

    // Compact "AVOID" badge showing gross sprites + mascara wand.
    ctx.fillStyle = 'rgba(24, 16, 36, 0.88)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y + 202, 336, 62, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.font = '24px "Lilita One", "Arial Black", sans-serif';
    ctx.fillText('AVOID', x + 18, y + 234);
    [...GROSS, '💄'].forEach((g, i) => {
      const gx = x + 138 + i * 52;
      const art = DROP_ART[g];
      if (!art || !drawSprite(ctx, art, gx, y + 232, 44)) this.emoji(ctx, g, gx, y + 232, 32);
    });
  }

  private drawCheckBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    ctx.save();
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 0.5);
    ctx.lineTo(cx - 1.5, cy + 4);
    ctx.lineTo(cx + 5.5, cy - 4);
    ctx.stroke();
    ctx.restore();
  }

  private drawCup(ctx: CanvasRenderingContext2D): void {
    const x = this.cupX;
    const half = C.cupWidth / 2;
    const bottom = CUP_Y + 124;
    const blink = this.invulnerable > 0 && Math.floor(this.time * 12) % 2 === 0;
    ctx.globalAlpha = blink ? 0.45 : 1;

    // Ground shadow on the café counter.
    ctx.fillStyle = 'rgba(24, 12, 8, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, bottom + 4, half * 0.82, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dynamic rising milk-tea liquid + dark pearls clipped inside the cup silhouette.
    const level = clamp(this.got / this.need, 0, 1);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - half * 0.86, CUP_Y + 8);
    ctx.lineTo(x + half * 0.86, CUP_Y + 8);
    ctx.lineTo(x + half * 0.64, bottom - 6);
    ctx.lineTo(x - half * 0.64, bottom - 6);
    ctx.closePath();
    ctx.clip();
    const teaGrad = ctx.createLinearGradient(0, bottom - 114, 0, bottom);
    teaGrad.addColorStop(0, '#f3c39b');
    teaGrad.addColorStop(1, '#c68453');
    ctx.fillStyle = teaGrad;
    ctx.fillRect(x - half, bottom - 114 * level, half * 2, 114 * level);
    ctx.fillStyle = '#241008';
    for (let i = 0; i < Math.min(this.got, 10); i++) {
      ctx.beginPath();
      ctx.arc(x - half * 0.46 + (i % 5) * half * 0.23, bottom - 16 - Math.floor(i / 5) * 20, 9.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Glossy Nano Banana 3 illustrated glass cup with snappy elastic catch squash-and-stretch!
    const sq = Math.sin(this.cupBounce * Math.PI) * 0.12;
    ctx.save();
    ctx.translate(x, bottom);
    ctx.scale(1 + sq, 1 - sq * 0.85);
    ctx.translate(-x, -bottom);
    const drewCup = drawSprite(ctx, 'boba/cup', x, CUP_Y + 60, C.cupWidth * 1.18, { h: 158 });
    ctx.restore();
    if (!drewCup) {
      ctx.strokeStyle = '#e98bbd';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x - half, CUP_Y);
      ctx.lineTo(x - half * 0.74, bottom);
      ctx.lineTo(x + half * 0.74, bottom);
      ctx.lineTo(x + half, CUP_Y);
      ctx.stroke();
      ctx.strokeStyle = '#ff5fa2';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - half, CUP_Y);
      ctx.lineTo(x + half, CUP_Y);
      ctx.stroke();
    }

    if (this.lid > 0) {
      // Order done: crisp cel-shaded dome lid + fat emerald straw!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.strokeStyle = '#181024';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, CUP_Y + 4, half * 0.92, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 22, CUP_Y - 146);
      ctx.lineTo(x - 6, bottom - 24);
      ctx.stroke();
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x + 17, CUP_Y - 144);
      ctx.lineTo(x - 10, bottom - 28);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Mario-Kart-style mascara smudge across the screen; wiggling the slider scrubs it away! */
  private drawMascaraSplat(ctx: CanvasRenderingContext2D): void {
    const k = clamp(this.mascara, 0, 1);
    const drip = (1 - k) * 34;
    ctx.save();
    ctx.globalAlpha = Math.min(0.95, k * 1.15);
    if (!drawCover(ctx, 'boba/splat-mascara', FIELD.left, 40, FIELD.width, 980, 0, drip)) {
      ctx.fillStyle = '#120b18';
      for (const [ox, oy, rx, ry] of [
        [-220, -40, 220, 130],
        [210, -20, 240, 145],
        [10, 110, 280, 120],
        [-120, 210, 190, 95],
      ]) {
        ctx.beginPath();
        ctx.ellipse(FIELD.cx + ox, 500 + oy + drip, rx, ry, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Pulsing wipe-it-off banner with live remaining-goo gauge.
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 16);
    const bw = 660;
    const bh = 86;
    const bx = FIELD.cx - bw / 2;
    const by = 198;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.2);
    ctx.fillStyle = 'rgba(24, 16, 36, 0.92)';
    ctx.strokeStyle = pulse > 0.5 ? '#f472b6' : '#fdf2f8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbcfe8';
    ctx.font = '32px "Lilita One", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MASCARA IN YOUR EYES! WIGGLE TO WIPE!', FIELD.cx, by + 32);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.roundRect(bx + 36, by + 58, bw - 72, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.roundRect(bx + 36, by + 58, Math.max(12, (bw - 72) * k), 14, 7);
    ctx.fill();
    ctx.restore();
  }
}
