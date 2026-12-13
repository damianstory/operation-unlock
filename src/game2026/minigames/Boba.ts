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
  family?: boolean;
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
  private waitingAge = 0;
  private tilt = 0;
  private tiltSpeed = 0;
  private drought = 0;
  private giftPending = false;
  private giftThisOrder = false;
  private nextGiftTime = 0;
  reduced = false;
  winAge = 0;

  static pointerFor(lane: number): number {
    return lane / (LANES.length - 1);
  }

  static pointerAt(x: number): number {
    return clamp((x - LANES[0]) / (LANES[LANES.length - 1] - LANES[0]), 0, 1);
  }

  override get canUseHype(): boolean {
    return this.time >= this.nextGiftTime && !this.giftPending &&
      (this.lives <= this.maxLives || !this.giftThisOrder || this.pause > 0);
  }

  get rewardLabel(): string {
    if (this.giftPending) return 'Gold incoming';
    if (this.time < this.nextGiftTime) return 'Bonus in ' + Math.ceil(this.nextGiftTime - this.time) + 's';
    if (this.lives <= this.maxLives) return '+1 shop star';
    if (this.giftThisOrder && !this.pause) return 'Next order';
    return 'Family gold +2';
  }

  override addLife(): void {
    if (this.status !== 'playing' || !this.canUseHype) return;
    this.nextGiftTime = this.time + 10;
    if (this.lives <= this.maxLives) {
      this.lives++;
      this.fx.text(222, 780, '+1 SHOP STAR', '#ffdf72', 42, 1.3);
    } else {
      this.giftPending = true;
    }
    this.sound('extraBall');
  }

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
    this.waitingAge = 0;
    this.drought = 0;
    this.giftThisOrder = false;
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
    this.cupX = this.steer(this.cupX, input, C.cupSpeed, dt, LANES[0], LANES[LANES.length - 1]);
    const push = clamp((prevCupX - this.cupX) / Math.max(dt, .001) / C.cupSpeed, -1, 1);
    this.tiltSpeed += ((push - this.tilt) * 160 - this.tiltSpeed * 13) * dt;
    this.tilt = clamp(this.tilt + this.tiltSpeed * dt, -1.3, 1.3);
    if (this.mascara > 0) {
      const dx = Math.abs(this.cupX - prevCupX);
      this.mascara = Math.max(0, this.mascara - dt * 0.19 - dx / 1800);
    }
    if (this.lid > 0) this.lid = Math.max(0, this.lid - dt);
    if (this.cupBounce > 0) this.cupBounce = Math.max(0, this.cupBounce - dt * 5);

    if (this.pause > 0) {
      this.pause = Math.max(0, this.pause - dt);
      if (this.pause <= 0) this.nextOrder();
      return;
    }
    this.waitingAge += dt;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawnIn = this.spawn() ? (0.45 - 0.18 * this.progress) / this.pace : .12;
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
        d.y = 9999;
        this.catchDrop(d);
        if (this.pause > 0 || this.status !== 'playing') return;
      } else if (d.y > FLOOR_Y && before <= FLOOR_Y) {
        const splatColor = d.kind === 'gross' ? '#84cc16' : d.kind === 'mascara' ? '#181024' : '#5a3520';
        this.fx.burst(LANES[d.lane], FLOOR_Y, splatColor, 5, 180);
      }
    }
    this.drops = this.drops.filter((d) => d.y < FLOOR_Y + 40);
    // A catch crossing the rim on the final tick beats the timeout.
    this.patience -= dt;
    if (this.patience <= 0) {
      this.loseLife(this.cupX, CUP_Y - 40, 'TOO SLOW! THEY LEFT');
      this.invulnerable = 0;
      if (this.status === 'playing') this.changeCustomer(1);
    }
  }

  private changeCustomer(seconds: number): void {
    this.drops = this.drops.filter(d => d.warn > 0 && (d.kind === 'pearl' || d.kind === 'gold') && !d.family);
    this.pause = seconds;
    this.spawnIn = .05;
  }

  private spawn(): boolean {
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
    else kind = this.rng() < 0.5 ? 'pearl' : 'fruit';

    const urgent = this.got >= this.need - 2 || this.patience < 4.5;
    const good = kind === 'pearl' || kind === 'fruit' || kind === 'gold';
    const family = this.giftPending;
    if (family) kind = this.gotPearls > 0 && !this.gotFruits ? 'fruit' : 'gold';
    else if (good || this.drought >= 3) {
      if (urgent && !this.gotFruits && this.gotPearls) kind = 'fruit';
      else if (urgent && !this.gotPearls && this.gotFruits) kind = 'pearl';
      else if (!good) kind = this.rng() < .5 ? 'pearl' : 'fruit';
    }
    const useful = kind === 'pearl' || kind === 'fruit' || kind === 'gold';
    const open = LANES.map((_, i) => i).filter(i =>
      !this.drops.some(d => d.lane === i && d.y < NOZZLE_Y + 160));
    const candidates = open.filter(i => family ? Math.abs(LANES[i] - this.cupX) <= 440 :
      !useful || Math.abs(i - this.lastGoodLane) <= 2);
    if (!candidates.length) return false;
    const lane = candidates[Math.floor(this.rng() * candidates.length)];
    if (useful) this.lastGoodLane = lane;
    this.drought = useful ? 0 : this.drought + 1;
    if (family) {
      this.giftPending = false;
      this.giftThisOrder = true;
      this.nextGiftTime = this.time + 10;
      this.fx.text(1700, 613, 'GOLD +2!', '#ffeb91', 45, 1.5);
    }

    let icon = '⚫';
    if (kind === 'fruit') icon = this.flavor;
    else if (kind === 'gold') icon = '⭐';
    else if (kind === 'mascara') icon = '💄';
    else if (kind === 'gross') icon = GROSS[Math.floor(this.rng() * GROSS.length)];
    else if (kind === 'wrong') {
      const others = FRUITS.filter((f) => f !== this.flavor);
      icon = others[Math.floor(this.rng() * others.length)];
    }
    this.drops.push({ lane, y: NOZZLE_Y, kind, icon, warn: family ? .75 : WARN, spin: 0, family });
    return true;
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
    const gain = d.family ? 2 : d.kind === 'gold' ? 3 : 1;
    if (d.kind === 'fruit') this.gotFruits += 1;
    else this.gotPearls += 1;
    this.got = Math.min(this.need, this.got + gain);
    this.cupBounce = 1;
    this.score += 100 * gain;
    this.fx.burst(x, CUP_Y - 10, d.kind === 'gold' ? '#ffd24a' : '#f0abfc', 8, 260);
    if (d.family) this.fx.text(x, CUP_Y - 70, 'FAMILY GOLD! +2', '#ffd24a', 44, 0.9);
    else if (d.kind === 'gold') this.fx.text(x, CUP_Y - 70, 'GOLDEN PEARL! +3', '#ffd24a', 44, 0.9);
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
      this.drops = [];
      this.mascara = 0;
      this.win();
      return;
    }
    if (this.served === C.orders - 2) {
      this.fx.text(FIELD.cx, 330, 'RUSH HOUR!', '#ff9d3a', 80, 1.8);
      this.sound('wave');
    }
    this.changeCustomer(.9);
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
    const camShift = this.reduced ? 0 : -(this.cupX - FIELD.cx) * 0.025;
    if (!drawCover(ctx, 'boba/bg', -16, -9, BOARD.width + 32, BOARD.height + 18, camShift, 0)) {
      const wall = ctx.createLinearGradient(0, 0, 0, 1080);
      wall.addColorStop(0, '#fff3e2');
      wall.addColorStop(1, '#ffcfe0');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, BOARD.width, 1080);
      ctx.fillStyle = '#9a6b4a';
      ctx.fillRect(0, FLOOR_Y - 26, BOARD.width, 100);
    }

    // The five centres span 61.5% of the illustrated machine.
    const width = (LANES[4] - LANES[0]) / .615;
    drawSprite(ctx, 'boba/dispenser', FIELD.cx, 111, width, { h: 177 });
    LANES.forEach((x, i) => {
      const pending = this.drops.find(d => d.lane === i && d.warn > 0);
      const open = pending && !this.reduced ? clamp(1 - pending.warn / .18, 0, 1) : 0;
      const danger = pending?.kind === 'gross' || pending?.kind === 'wrong' || pending?.kind === 'mascara';
      const bonus = pending?.family || pending?.kind === 'gold';
      const glow = danger ? '#fa535b' : bonus ? '#ffcc27' : '#35ebad';
      ctx.save();
      ctx.translate(x, 112);
      ctx.fillStyle = '#34172b';
      ctx.fillRect(-36, 40, 72, 32);
      for (const side of [-1, 1]) {
        ctx.fillStyle = pending ? glow : '#ffcd7b';
        ctx.strokeStyle = '#41152c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(side * (18 + 26 * open) - 18, 58, 36, 14, 5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, 68, 43, 0, 0, Math.PI * 2);
      ctx.fillStyle = pending ? danger ? '#57122a' : '#fffcdf' : '#46152e';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = pending ? glow : '#ffcc77';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (pending) {
        this.drawDrop(ctx, pending, 0, 0, 66);
        ctx.fillStyle = '#371226';
        ctx.beginPath();
        ctx.arc(52, -29, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '28px "Lilita One", sans-serif';
        ctx.fillStyle = glow;
        ctx.fillText(danger ? '×' : bonus ? pending.family ? '+2' : '+3' : '+', 52, -29);
      } else {
        ctx.fillStyle = '#da9375';
        ctx.font = '40px "Lilita One", sans-serif';
        ctx.fillText(String(i + 1), 0, 0);
      }
      ctx.restore();
    });

    this.drawTicket(ctx);
    for (const d of this.drops) if (d.warn <= 0) this.drawDrop(ctx, d, LANES[d.lane], d.y, 74);
    this.drawCup(ctx);
    if (this.mascara > 0.01) this.drawMascaraSplat(ctx);
  }

  private drawDrop(ctx: CanvasRenderingContext2D, d: Drop, x: number, y: number, size: number): void {
    if (d.family) {
      ctx.beginPath();
      ctx.arc(x, y, size * .58, 0, Math.PI * 2);
      ctx.fillStyle = '#ffdf6e';
      ctx.fill();
      ctx.strokeStyle = '#b26011';
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (d.kind === 'gross') {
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
    const cx = 215;
    const f = clamp(this.patience / this.maxPatience, 0, 1);
    const serving = this.lid > 0 || this.status === 'won';
    const leaving = this.pause > 0 || this.status === 'won';
    const travel = this.reduced ? 0 : leaving
      ? clamp((this.status === 'won' ? this.winAge : .9 - this.pause) * 3 - 1.7, 0, 1)
      : clamp(1 - this.waitingAge * 2.5, 0, 1) ** 2;
    const hop = this.reduced ? 0 : Math.sin(this.time * (f < .25 ? 14 : 4)) * 5;
    const mood = serving || f > .55 ? 'happy' : f > .25 ? 'wait' : 'angry';
    drawSprite(ctx, 'boba/customer-' + mood, cx - 340 * travel, 303 + hop, 241);
    ctx.save();
    ctx.translate(cx, 366);
    ctx.fillStyle = '#44213b99';
    ctx.beginPath();
    ctx.roundRect(-179, 12, 358, 365, 19);
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.strokeStyle = '#381930';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-179, 0, 358, 365, 19);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#9d174d';
    ctx.font = '40px "Lilita One", sans-serif';
    const order = Math.min(C.orders, this.served + (serving ? 0 : 1));
    ctx.fillText(serving ? 'SERVED!' : leaving ? 'TIME UP' : 'ORDER ' + order + ' / ' + C.orders, 0, 44);
    ctx.setLineDash([10, 7]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ca9b83';
    ctx.beginPath();
    ctx.moveTo(-155, 82);
    ctx.lineTo(155, 82);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#321831';
    ctx.fillText('+', 0, 154);
    drawSprite(ctx, 'boba/pearl', -88, 156, 92);
    drawSprite(ctx, DROP_ART[this.flavor], 88, 156, 105);
    if (this.gotPearls) this.drawCheckBadge(ctx, -58, 185);
    if (this.gotFruits) this.drawCheckBadge(ctx, 122, 185);
    ctx.font = '32px "Lilita One", sans-serif';
    const full = this.got >= this.need;
    const label = full && !this.gotPearls ? 'NEED A PEARL' : full && !this.gotFruits ? 'NEED THE FRUIT' :
      this.got + ' / ' + this.need + ' IN CUP';
    ctx.fillText(label, 0, 236);
    ctx.fillStyle = '#49233c';
    ctx.beginPath();
    ctx.roundRect(-151, 290, 302, 28, 14);
    ctx.fill();
    ctx.fillStyle = f > .5 ? '#36c599' : f > .25 ? '#ffbd42' : '#fc4c59';
    ctx.beginPath();
    ctx.roundRect(-146, 295, f * 292, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#783151';
    ctx.font = '23px "Lilita One", sans-serif';
    ctx.fillText('PATIENCE', 0, 340);
    ctx.restore();
  }

  private drawCheckBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    ctx.save();
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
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
    const sinceSeal = this.status === 'won' ? this.winAge : .9 - this.lid;
    const travel = this.lid > 0 && !this.reduced ? clamp((sinceSeal - .25) / .47, 0, 1) : 0;
    ctx.save();
    if (travel > 0) {
      const t = travel * travel * (3 - 2 * travel);
      ctx.translate((235 - x) * t, -207 * t - 48 * Math.sin(t * Math.PI));
    }
    const blink = this.invulnerable > 0 && Math.floor(this.time * 12) % 2 === 0;
    ctx.globalAlpha = (blink ? 0.45 : 1) * (1 - clamp((travel - .92) / .08, 0, 1));

    // Ground shadow on the café counter.
    ctx.fillStyle = 'rgba(24, 12, 8,' + .25 * (1 - travel) + ')';
    ctx.beginPath();
    ctx.ellipse(x, bottom + 4, half * 0.82, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Apply the same impact offset to the glass, contents and lid.
    const sq = this.reduced ? 0 : Math.sin(this.cupBounce * Math.PI) * 0.12;
    ctx.translate(x, bottom);
    ctx.scale(1 + sq, 1 - sq * 0.85);
    ctx.translate(-x, -bottom);
    const drewCup = drawSprite(ctx, 'boba/cup', x, CUP_Y + 52, C.cupWidth * 1.52, { h: 190 });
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

    // Dynamic rising milk-tea liquid + dark pearls clipped inside the cup silhouette.
    const level = clamp(this.got / this.need, 0, 1);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - half * .74, CUP_Y + 21);
    ctx.lineTo(x + half * .74, CUP_Y + 21);
    ctx.lineTo(x + half * .51, bottom - 5);
    ctx.lineTo(x - half * .51, bottom - 5);
    ctx.closePath();
    ctx.clip();
    const teaGrad = ctx.createLinearGradient(0, bottom - 114, 0, bottom);
    teaGrad.addColorStop(0, '#f3c39b');
    teaGrad.addColorStop(1, '#c68453');
    ctx.globalAlpha *= .78;
    ctx.fillStyle = teaGrad;
    const tilt = this.reduced || this.lid ? 0 : this.tilt * 20 * level;
    const surface = bottom - 5 - 98 * level;
    ctx.beginPath();
    ctx.moveTo(x - half, bottom);
    ctx.lineTo(x - half, surface + tilt);
    ctx.quadraticCurveTo(x, surface - 10 * this.cupBounce, x + half, surface - tilt);
    ctx.lineTo(x + half, bottom);
    ctx.fill();
    ctx.fillStyle = '#241008';
    for (let i = 0; i < Math.min(this.got, 10); i++) {
      ctx.beginPath();
      const bounce = i === this.got - 1 && !this.reduced ? 66 * this.cupBounce ** 2 : 0;
      ctx.arc(x - 32 + (i % 5) * 16, bottom - 15 - Math.floor(i / 5) * 16 - bounce, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.lid > 0) {
      if (!this.reduced) ctx.translate(0, -45 * clamp(1 - sinceSeal / .14, 0, 1));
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
    ctx.restore();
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
