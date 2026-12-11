/**
 * ROUND 4 — WHEEK-LYMPICS (Maddy).
 * The guinea pig runs a gymnastics course with three levels: floor, beam, high bar.
 * Two buttons: UP and DOWN. Dodge the gym gear, grab carrots for the judges,
 * and reach the finish with a score of 9.0 or more.
 */
import { BOARD, CONFIG } from '../config';
import { drawParallaxX, drawSprite } from '../render/assets';
import { FIELD, MiniGame, clamp, type MiniHud, type MiniInput } from './MiniGame';

const THING_ART: Record<Kind, string> = {
  ball: 'guinea/obs-ball',
  hurdle: 'guinea/obs-hurdle',
  bag: 'guinea/obs-bag',
  carrot: 'guinea/treat-carrot',
  star: 'guinea/treat-star',
  gold: 'guinea/treat-medal',
};

const C = CONFIG.guinea;
/** Feet height of each level: 0 floor, 1 beam, 2 high bar. */
const TIER_Y = [860, 630, 400];
const PLAYER_X = 640;
const BEAT = 440;

type Kind = 'ball' | 'hurdle' | 'bag' | 'carrot' | 'star' | 'gold';

interface Thing {
  /** Distance along the course. */
  at: number;
  tier: number;
  kind: Kind;
  done: boolean;
}

const ICON: Record<Kind, string> = { ball: '🏐', hurdle: '🚧', bag: '🎒', carrot: '🥕', star: '⭐', gold: '🥇' };
const POINTS: Partial<Record<Kind, number>> = { carrot: 1, star: 2, gold: 3 };

export class Guinea extends MiniGame {
  tier = 0;
  /** Distance run so far. */
  distance = 0;
  readonly length: number;
  points = 0;
  /** Points the judges want for a 9.0. */
  readonly target: number;
  things: Thing[] = [];
  /** Drawn height, eased toward the level the pig is on. */
  private y = TIER_Y[0];
  private flip = 0;
  private combo = 0;

  constructor(attempt: number, seed: number) {
    super(C.lives, attempt, seed);
    this.length = (C.seconds * (C.speed[0] + C.speed[1])) / 2;
    this.buildCourse();
    const possible = this.things.reduce((sum, t) => sum + (POINTS[t.kind] ?? 0), 0);
    this.target = Math.round(possible * (this.easy ? C.targetShare - 0.12 : C.targetShare));
  }

  /** The whole course is laid out up front (same seed = same course). */
  private buildCourse(): void {
    let safe = 0;
    for (let at = 1500; at < this.length - 900; at += BEAT) {
      const f = at / this.length;
      const blocks = f < 0.22 ? 1 : this.rng() < (f < 0.62 ? 0.62 : 0.85) ? 2 : 1;
      // The safe level never moves more than one step between beats: one tap is always enough.
      const options = [safe - 1, safe, safe + 1].filter((t) => t >= 0 && t <= 2);
      safe = options[Math.floor(this.rng() * options.length)];
      const others = [0, 1, 2].filter((t) => t !== safe);
      const blocked = blocks === 2 ? others : [others[Math.floor(this.rng() * 2)]];
      for (const tier of blocked) this.things.push({ at, tier, kind: tier === 0 ? (this.rng() < 0.5 ? 'ball' : 'hurdle') : tier === 1 ? 'hurdle' : 'bag', done: false });

      // Carrots: sometimes on the safe level, sometimes on a free level you must choose to visit.
      const free = [0, 1, 2].filter((t) => !blocked.includes(t));
      if (this.rng() < 0.72) {
        const tier = free[Math.floor(this.rng() * free.length)];
        const high = tier === 2;
        const kind: Kind = f > 0.7 && this.rng() < 0.2 ? 'gold' : high && this.rng() < 0.6 ? 'star' : 'carrot';
        this.things.push({ at: at - 130, tier, kind, done: false });
        if (this.rng() < 0.6) this.things.push({ at: at + 130, tier, kind: high ? 'star' : 'carrot', done: false });
      }
    }
    this.things.sort((a, b) => a.at - b.at);
  }

  /** Judges' score: 9.0 exactly at the target. */
  get judges(): number {
    return Math.min(10, 5 + 4 * (this.points / this.target));
  }

  private get speed(): number {
    const f = clamp(this.distance / this.length, 0, 1);
    return (C.speed[0] + (C.speed[1] - C.speed[0]) * f) * this.pace;
  }

  protected update(dt: number, input: MiniInput): void {
    if (input.pressed && this.tier < 2) this.move(1);
    if (input.pressed2 && this.tier > 0) this.move(-1);

    this.distance += this.speed * dt;
    this.y += (TIER_Y[this.tier] - this.y) * Math.min(1, dt * 16);
    if (this.flip > 0) this.flip = Math.max(0, this.flip - dt * 3.2);

    for (const t of this.things) {
      if (t.done) continue;
      const dx = t.at - this.distance;
      if (dx < -90) {
        if (POINTS[t.kind]) this.combo = 0;
        t.done = true;
        continue;
      }
      if (dx > 70 || t.tier !== this.tier) continue;
      const worth = POINTS[t.kind];
      if (worth) {
        t.done = true;
        this.combo++;
        this.points += worth;
        this.score += worth * 100;
        this.fx.burst(PLAYER_X + 40, TIER_Y[t.tier] - 50, t.kind === 'carrot' ? '#fb923c' : '#ffd24a', 8, 300);
        this.sound('coin', this.combo);
        if (this.points >= this.target && this.points - worth < this.target) {
          this.fx.text(FIELD.cx, 330, 'JUDGES: 9.0! NOW STICK THE LANDING', '#7cf26b', 62, 2);
          this.sound('cheer');
        }
      } else if (Math.abs(dx) < 62) {
        t.done = true;
        this.combo = 0;
        this.loseLife(PLAYER_X, TIER_Y[this.tier] - 60, 'CRASH!');
      }
    }

    if (this.distance >= this.length) {
      if (this.points >= this.target) {
        this.fx.text(FIELD.cx, 380, `JUDGES SAY ${this.judges.toFixed(1)}! GOLD MEDAL!`, '#ffd24a', 76, 2);
        this.win();
      } else {
        this.fx.text(FIELD.cx, 380, `JUDGES SAY ${this.judges.toFixed(1)}. NEED 9.0`, '#fca5a5', 70, 2);
        this.status = 'lost';
      }
    }
  }

  private move(step: number): void {
    this.tier += step;
    this.flip = 1;
    this.sound(step > 0 ? 'jump' : 'flip');
    this.fx.burst(PLAYER_X, this.y - 40, '#f0abfc', 6, 240);
  }

  hud(): MiniHud {
    return {
      lives: this.lives,
      maxLives: this.maxLives,
      goalLabel: "JUDGES' SCORE (NEED 9.0)",
      goalValue: this.judges.toFixed(1),
      progress: clamp(this.points / this.target, 0, 1),
      timeLeft: null,
      score: this.score,
    };
  }

  // ---------------------------------------------------------------- drawing

  draw(ctx: CanvasRenderingContext2D): void {
    // 3-plane distance-driven parallax world (scroll-craft depth math synced to this.distance).
    if (!drawParallaxX(ctx, 'guinea/bg-far', this.distance * 0.16, 0, 0, BOARD.width, BOARD.height)) {
      const wall = ctx.createLinearGradient(0, 0, 0, 1080);
      wall.addColorStop(0, '#dbeafe');
      wall.addColorStop(1, '#fbcfe8');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, BOARD.width, 1080);
    }
    drawParallaxX(ctx, 'guinea/bg-mid', this.distance * 0.44, 0, 0, BOARD.width, BOARD.height);

    // Foreground gymnastics apparatus scrolling at 1.0x speed across the full width.
    const near = -this.distance % 120;
    const postScroll = -this.distance % 480;

    // High bar uprights & metallic bar (Tier 2).
    for (let x = postScroll - 480; x < BOARD.width + 480; x += 480) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(x, TIER_Y[2], 16, TIER_Y[0] - TIER_Y[2]);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 3, TIER_Y[2], 5, TIER_Y[0] - TIER_Y[2]);
    }
    ctx.fillStyle = '#181024';
    ctx.fillRect(0, TIER_Y[2] - 2, BOARD.width, 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, TIER_Y[2] + 1, BOARD.width, 11);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, TIER_Y[2] + 2, BOARD.width, 3);

    // Balance beam (Tier 1) — warm oak bevel with cel-shaded outline.
    ctx.fillStyle = '#181024';
    ctx.fillRect(0, TIER_Y[1] - 3, BOARD.width, 32);
    ctx.fillStyle = '#c2691e';
    ctx.fillRect(0, TIER_Y[1], BOARD.width, 26);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(0, TIER_Y[1], BOARD.width, 8);

    // Spring floor mat (Tier 0) — vibrant Olympic royal blue with rhythmic mat seams.
    ctx.fillStyle = '#181024';
    ctx.fillRect(0, TIER_Y[0] - 4, BOARD.width, 6);
    const matGrad = ctx.createLinearGradient(0, TIER_Y[0], 0, 1080);
    matGrad.addColorStop(0, '#2563eb');
    matGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = matGrad;
    ctx.fillRect(0, TIER_Y[0], BOARD.width, 1080 - TIER_Y[0]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (let x = near - 120; x < BOARD.width + 120; x += 120) ctx.fillRect(x, TIER_Y[0], 56, 1080 - TIER_Y[0]);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, TIER_Y[0] + 2, BOARD.width, 5);

    // Clean understated tier pill labels along the left arena edge.
    ctx.font = '21px "Lilita One", "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    (['FLOOR', 'BEAM', 'HIGH BAR'] as const).forEach((name, i) => {
      const ly = TIER_Y[i] - 188 + (i === 0 ? 34 : 0);
      ctx.fillStyle = 'rgba(24, 16, 36, 0.52)';
      ctx.beginPath();
      ctx.roundRect(FIELD.left + 16, ly - 17, 118, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#fff7e6';
      ctx.fillText(name, FIELD.left + 28, ly + 1);
    });

    // Course treats & gym obstacles.
    for (const t of this.things) {
      const x = PLAYER_X + (t.at - this.distance);
      if (x < -120 || x > BOARD.width + 120) continue;
      if (t.done && POINTS[t.kind]) continue;
      const base = TIER_Y[t.tier];
      const art = THING_ART[t.kind];
      if (POINTS[t.kind]) {
        const y = base - 64 + Math.sin(this.time * 6 + t.at) * 8;
        const glow = ctx.createRadialGradient(x, y, 6, x, y, 54);
        glow.addColorStop(0, t.kind === 'carrot' ? 'rgba(251, 146, 60, 0.5)' : 'rgba(255, 210, 74, 0.65)');
        glow.addColorStop(1, 'rgba(255, 210, 74, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 56, y - 56, 112, 112);
        const sz = t.kind === 'gold' ? 92 : t.kind === 'star' ? 84 : 80;
        if (!drawSprite(ctx, art, x, y, sz)) this.emoji(ctx, ICON[t.kind], x, y, t.kind === 'gold' ? 70 : 58);
      } else {
        ctx.globalAlpha = t.done ? 0.35 : 1;
        const y = base - (t.kind === 'bag' ? 60 : 52);
        const sz = t.kind === 'ball' ? 114 : 122;
        const rot = t.kind === 'ball' ? -this.distance * 0.018 : 0;
        if (!drawSprite(ctx, art, x, y, sz, { rot })) this.emoji(ctx, ICON[t.kind], x, y, 88, rot);
        ctx.globalAlpha = 1;
      }
    }

    // Finish line banner.
    const finishX = PLAYER_X + (this.length - this.distance);
    if (finishX < BOARD.width + 120) {
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#181024' : '#fff7e6';
        ctx.fillRect(finishX, TIER_Y[2] - 60 + i * 44, 26, 44);
        ctx.fillStyle = i % 2 === 0 ? '#fff7e6' : '#181024';
        ctx.fillRect(finishX + 26, TIER_Y[2] - 60 + i * 44, 26, 44);
      }
      this.emoji(ctx, '🏁', finishX + 26, TIER_Y[2] - 110, 80);
    }

    // Silky waving gymnastics ribbon trail behind Gerald!
    const blink = this.invulnerable > 0 && Math.floor(this.time * 12) % 2 === 0;
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.85)';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const px = PLAYER_X - 42 - i * 24;
      const py = this.y - 58 + Math.sin(this.time * 10 - i * 0.7) * (8 + i * 1.7);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Soft grounded shadow on Gerald's current apparatus.
    ctx.fillStyle = 'rgba(24, 16, 36, 0.28)';
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, TIER_Y[this.tier] + 4, 52 - this.flip * 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated Gerald the Guinea Pig (2-frame run cycle + midair somersault sprite!).
    ctx.globalAlpha = blink ? 0.4 : 1;
    const hop = this.flip > 0.08 ? 0 : Math.abs(Math.sin(this.time * 12)) * 11;
    const geraldArt =
      this.flip > 0.08
        ? 'guinea/gerald-flip'
        : Math.floor(this.time * 10) % 2 === 0
          ? 'guinea/gerald-run1'
          : 'guinea/gerald-run2';
    const geraldRot = this.flip > 0.08 ? (1 - this.flip) * Math.PI * 2 : Math.sin(this.time * 12) * 0.05;
    const squash = this.flip > 0 && this.flip < 0.25 ? Math.sin((this.flip / 0.25) * Math.PI) * 0.14 : 0;
    ctx.save();
    ctx.translate(PLAYER_X, this.y - 62 - hop);
    ctx.scale(1 + squash, 1 - squash * 0.85);
    const drewGerald = drawSprite(ctx, geraldArt, 0, 0, 156, { rot: geraldRot });
    ctx.restore();
    if (!drewGerald) {
      this.emoji(ctx, '🐹', PLAYER_X, this.y - 56 - hop, 104, this.flip * Math.PI * 2);
    }
    ctx.globalAlpha = 1;

    // Clean top course progress rail.
    const k = clamp(this.distance / this.length, 0, 1);
    const barX = FIELD.left + 160;
    const barW = FIELD.width - 320;
    ctx.fillStyle = 'rgba(24, 16, 36, 0.72)';
    ctx.strokeStyle = 'rgba(255, 247, 230, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(barX, 74, barW, 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.roundRect(barX, 74, Math.max(18, barW * k), 20, 10);
    ctx.fill();
    if (!drawSprite(ctx, 'guinea/gerald-run1', barX + barW * k, 82, 54)) {
      this.emoji(ctx, '🐹', barX + barW * k, 84, 38);
    }
    this.emoji(ctx, '🏁', barX + barW + 24, 84, 38);

    // Three animated Olympic judges holding live score paddles.
    for (let i = 0; i < 3; i++) {
      const x = FIELD.right - 310 + i * 108;
      if (!drawSprite(ctx, 'guinea/judge', x, 198, 96)) {
        this.emoji(ctx, ['🧑‍⚖️', '👩‍⚖️', '👨‍⚖️'][i], x, 210, 64);
      }
      ctx.fillStyle = this.judges >= 9 ? '#16a34a' : '#fffaf0';
      ctx.strokeStyle = '#181024';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x - 42, 236, 84, 48, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.judges >= 9 ? '#ffffff' : '#181024';
      ctx.font = '32px "Lilita One", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(Math.max(0, this.judges - (i === 1 ? 0 : 0.1 * (i + 1))).toFixed(1), x, 261);
    }
  }
}
