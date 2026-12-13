/**
 * ROUND 4 — WHEEK-LYMPICS (Maddy).
 * The guinea pig sprints a fast-paced gymnastics course with three levels: floor, beam, high bar.
 * Two buttons: UP and DOWN. Keep moving — dodge Cody the golden retriever sprinting toward you,
 * hurdles, and guinea pig poops while grabbing carrots for a 9.0 judges' score!
 */
import { BOARD, CONFIG } from '../config';
import { drawParallaxX, drawSprite } from '../render/assets';
import { drawJudges, drawMat, drawSigns, pawDust, pose } from '../render/gym';
import type { CheerKind } from '../types';
import { MiniGame, clamp, type MiniHud, type MiniInput } from './MiniGame';

const THING_ART: Record<Kind, string> = {
  cody: 'guinea/obs-cody-1',
  hurdle: 'guinea/obs-hurdle',
  poop: 'guinea/obs-poop',
  carrot: 'guinea/treat-carrot',
  star: 'guinea/treat-star',
  gold: 'guinea/treat-medal',
};

const C = CONFIG.guinea;
/** Feet height of each level: 0 floor, 1 beam, 2 high bar. */
const TIER_Y = [860, 630, 400];
const PLAYER_X = 640;
/** Tight Chrome-Dino-style beat spacing so you have to dodge constantly. */
const BEAT = 380;
/** Extra leftward sprint speed for Cody the golden retriever once he enters the screen. */
const CODY_RUN = 230;
/** Horizontal lead distance from PLAYER_X where Cody starts charging into view. */
const CODY_TRIGGER_DX = 1380;
const CHARGE = 550;
const TROT = 38;

type Kind = 'cody' | 'hurdle' | 'poop' | 'carrot' | 'star' | 'gold';

interface Thing {
  /** Current distance along the course (Cody actively decreases this as he sprints left!). */
  at: number;
  /** Intended beat distance where this thing meets PLAYER_X. */
  beatAt: number;
  tier: number;
  kind: Kind;
  done: boolean;
}

const ICON: Record<Kind, string> = { cody: '🐕', hurdle: '🚧', poop: '💩', carrot: '🥕', star: '⭐', gold: '🥇' };
const POINTS: Partial<Record<Kind, number>> = { carrot: 1, star: 2, gold: 3 };

export class Guinea extends MiniGame {
  tier = 0;
  /** Distance run so far. */
  distance = 0;
  readonly length: number;
  points = 0;
  private penaltyTenths = 0;
  /** Treat points needed for a clean 9.0. */
  readonly target: number;
  things: Thing[] = [];
  /** Drawn height, eased toward the level the pig is on. */
  private y = TIER_Y[0];
  private flip = 0;
  private combo = 0;
  private direction = 1;
  private changeGrace = 0;
  private boosts = 0;
  private boostReady = 0;
  private sign = '';
  private signUntil = 0;
  reduced = false;
  finishAge = 0;

  get atFinish() { return this.distance >= this.length; }

  get secondsLeft() {
    // Integral of 1 / speed over the remaining course, accounting for acceleration.
    const [start, end] = C.speed;
    if (start === end) return Math.ceil((this.length - this.distance) / this.speed);
    return Math.ceil(Math.log(end * this.pace / this.speed) * this.length / ((end - start) * this.pace));
  }

  cheer(kind: CheerKind) {
    this.sign = { swish: 'AUSTIN SAYS 10!', boba: 'GO MADDY!', confetti: 'GO GERALD!', squeak: 'WHEEK! WHEEK!' }[kind];
    this.signUntil = this.time + 1.6;
  }

  override get canUseHype() {
    return this.boosts < 2 && this.time >= this.boostReady && this.lives < this.maxLives + 1;
  }

  get rewardLabel() {
    if (this.boosts >= 2) return 'Raise a sign!';
    if (this.lives > this.maxLives) return 'Full hearts · Raise a sign!';
    if (this.boostReady > this.time) return 'Ready in ' + Math.ceil(this.boostReady - this.time) + 's';
    return '+1 heart';
  }

  override addLife() {
    if (this.status !== 'playing' || !this.canUseHype) return;
    this.boosts++;
    this.boostReady = this.time + 15;
    this.lives++;
    this.sign = '+1 HEART!';
    this.signUntil = this.time + 1.5;
    this.sound('extraBall');
    this.fx.ring(PLAYER_X, this.y - 54, '#ff4794', 108);
  }

  constructor(attempt: number, seed: number) {
    super(C.lives, attempt, seed);
    this.length = (C.seconds * (C.speed[0] + C.speed[1])) / 2;
    this.buildCourse();
    const possible = this.things.reduce((sum, t) => sum + (POINTS[t.kind] ?? 0), 0);
    this.target = Math.round(possible * C.targetShare);
  }

  /**
   * The whole course is laid out up front (same seed = same course).
   * Enforces Chrome-Dino-style frequent switching so you can never coast in one lane!
   */
  private buildCourse(): void {
    let safe = 0;
    let sameSafe = 0;
    const clearStreak = [0, 0, 0];

    for (let beatAt = 1350; beatAt < this.length - 850; beatAt += BEAT) {
      const f = beatAt / this.length;
      const neighbors = [safe - 1, safe, safe + 1].filter((t) => t >= 0 && t <= 2);
      const switched = neighbors.filter((t) => t !== safe);
      // Force frequent lane switches (never allow the safe lane to stay put twice in a row).
      const mustSwitch = sameSafe >= 1 || this.rng() < 0.78;
      const pool = mustSwitch && switched.length > 0 ? switched : neighbors;
      const nextSafe = pool[Math.floor(this.rng() * pool.length)];
      sameSafe = nextSafe === safe ? sameSafe + 1 : 0;
      safe = nextSafe;

      const others = [0, 1, 2].filter((t) => t !== safe);
      const twoBlocks = f >= 0.08 && this.rng() < (f < 0.5 ? 0.74 : 0.88);
      let blocked: number[];
      if (twoBlocks) {
        blocked = others;
      } else {
        // Block whichever other lane has stayed clear longest so no lane stays open for long.
        const sorted = [...others].sort((a, b) => clearStreak[b] - clearStreak[a]);
        blocked = [sorted[0]];
      }
      for (let t = 0; t < 3; t++) clearStreak[t] = blocked.includes(t) ? 0 : clearStreak[t] + 1;

      const localV = C.speed[0] + (C.speed[1] - C.speed[0]) * f;
      // A slow entrance then a short sprint keeps Cody separate from the next beat.
      const codyLead = (CODY_TRIGGER_DX - CHARGE) * TROT / (localV + TROT) + CHARGE * CODY_RUN / (localV + CODY_RUN);

      for (const tier of blocked) {
        let kind: Kind;
        if (tier === 0) {
          const r = this.rng();
          kind = r < 0.62 ? 'cody' : r < 0.85 ? 'hurdle' : 'poop';
        } else if (tier === 1) {
          const r = this.rng();
          kind = r < 0.24 ? 'cody' : r < 0.62 ? 'hurdle' : 'poop';
        } else {
          kind = this.rng() < 0.68 ? 'poop' : 'hurdle';
        }
        const at = kind === 'cody' ? beatAt + codyLead : beatAt;
        this.things.push({ at, beatAt, tier, kind, done: false });
      }

      // Carrots, stars, and medals on open lanes reward active dodging.
      const free = [0, 1, 2].filter((t) => !blocked.includes(t));
      if (this.rng() < 0.76) {
        const tier = free[Math.floor(this.rng() * free.length)];
        const high = tier === 2;
        const kind: Kind = f > 0.68 && this.rng() < 0.22 ? 'gold' : high && this.rng() < 0.6 ? 'star' : 'carrot';
        this.things.push({ at: beatAt - 110, beatAt: beatAt - 110, tier, kind, done: false });
        if (this.rng() < 0.56) {
          this.things.push({ at: beatAt + 110, beatAt: beatAt + 110, tier, kind: high ? 'star' : 'carrot', done: false });
        }
      }
    }
    this.things.sort((a, b) => a.beatAt - b.beatAt);
  }

  // Deduct after capping, so surplus treats and restored hearts cannot erase a fall.
  get bestMark() { return (100 - this.penaltyTenths) / 10; }

  get judges(): number {
    const earned = Math.floor(40 * this.points / this.target);
    return (Math.min(100, 50 + earned) - this.penaltyTenths) / 10;
  }

  get pointsNeeded() {
    return Math.max(0, Math.ceil(this.target * (40 + this.penaltyTenths) / 40) - this.points);
  }

  private get speed(): number {
    const f = clamp(this.distance / this.length, 0, 1);
    return (C.speed[0] + (C.speed[1] - C.speed[0]) * f) * this.pace;
  }

  protected update(dt: number, input: MiniInput): void {
    this.changeGrace = Math.max(0, this.changeGrace - dt);
    if (input.pressed && this.tier < 2) this.move(1);
    else if (input.pressed2 && this.tier > 0) this.move(-1);

    this.distance += this.speed * dt;
    this.y += (TIER_Y[this.tier] - this.y) * Math.min(1, dt * 18);
    if (this.flip > 0) this.flip = Math.max(0, this.flip - dt * 3.5);

    for (const t of this.things) {
      if (t.done) continue;
      // Cody actively sprints LEFT toward the guinea pig once he enters view!
      if (t.kind === 'cody' && t.at - this.distance <= CODY_TRIGGER_DX) {
        t.at -= (t.at - this.distance > CHARGE ? TROT : CODY_RUN) * this.pace * dt;
      }
      const dx = t.at - this.distance;
      if (dx < -90) {
        if (POINTS[t.kind]) this.combo = 0;
        t.done = true;
        continue;
      }
      if (dx > 72 || t.tier !== this.tier) continue;
      const worth = POINTS[t.kind];
      if (worth) {
        t.done = true;
        this.combo++;
        const needed = this.pointsNeeded;
        this.points += worth;
        this.score += worth * 100;
        this.fx.burst(PLAYER_X + 40, TIER_Y[t.tier] - 50, t.kind === 'carrot' ? '#fb923c' : '#ffd24a', 8, 300);
        this.sound('coin', this.combo);
        if (needed > 0 && this.pointsNeeded === 0) {
          this.sign = '9.0! KEEP GOING!';
          this.signUntil = this.time + 2;
          this.sound('cheer');
        }
      } else if (this.changeGrace <= 0 && Math.abs(dx) < (t.kind === 'cody' ? 68 : 60)) {
        t.done = true;
        this.combo = 0;
        const why = t.kind === 'cody' ? 'CODY GOT YOU!' : t.kind === 'poop' ? 'EW! POOP!' : 'CRASH!';
        if (this.invulnerable > 0) continue;
        this.penaltyTenths += C.deductionTenths;
        this.signUntil = 0;
        if (this.loseLife(PLAYER_X, TIER_Y[this.tier] - 60, why + ' −' + (C.deductionTenths / 10).toFixed(1))) return;
      }
    }

    if (this.atFinish) {
      if (this.judges >= 9) this.win();
      else this.status = 'lost';
    }
  }

  private move(step: number): void {
    this.direction = step;
    this.changeGrace = .05;
    this.tier += step;
    this.flip = 1;
    this.sound(step > 0 ? 'jump' : 'flip');
    if (!this.reduced) this.fx.burst(PLAYER_X, this.y - 6, '#fffaee', 9, 185);
  }

  hud(): MiniHud {
    return {
      lives: this.lives,
      maxLives: this.maxLives,
      goalLabel: "JUDGES' SCORE (NEED 9.0)",
      goalValue: this.judges.toFixed(1),
      progress: this.points / (this.points + this.pointsNeeded),
      timeLeft: null,
      score: this.score,
    };
  }

  // ---------------------------------------------------------------- drawing

  draw(ctx: CanvasRenderingContext2D): void {
    const time = this.reduced ? 0 : this.time;
    const travel = this.reduced ? 0 : this.distance;
    // 3-plane distance-driven parallax world synced to this.distance.
    if (!drawParallaxX(ctx, 'guinea/bg-far', travel * 0.16, 0, 0, BOARD.width, BOARD.height)) {
      const wall = ctx.createLinearGradient(0, 0, 0, 1080);
      wall.addColorStop(0, '#dbeafe');
      wall.addColorStop(1, '#fbcfe8');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, BOARD.width, 1080);
    }
    ctx.globalAlpha = .64;
    drawParallaxX(ctx, 'guinea/bg-mid', travel * 0.44, 0, 0, BOARD.width, BOARD.height);
    ctx.globalAlpha = 1;
    for (const y of TIER_Y) {
      const shade = ctx.createLinearGradient(0, y - 205, 0, y);
      shade.addColorStop(0, '#fffada12');
      shade.addColorStop(.67, '#fff8e2a1');
      shade.addColorStop(1, '#fff8e2b6');
      ctx.fillStyle = shade;
      ctx.fillRect(0, y - 205, BOARD.width, 205);
    }

    // Foreground gymnastics apparatus scrolling at 1.0x speed across the full width.
    const postScroll = -travel % 480;
    ctx.globalAlpha = .38;

    // High bar uprights & metallic bar (Tier 2).
    for (let x = postScroll - 480; x < BOARD.width + 480; x += 480) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(x, TIER_Y[2], 16, TIER_Y[0] - TIER_Y[2]);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 3, TIER_Y[2], 5, TIER_Y[0] - TIER_Y[2]);
    }
    ctx.globalAlpha = 1;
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

    drawMat(ctx, TIER_Y[0], travel);

    // Course treats, Cody the running golden retriever, hurdles & guinea pig poops.
    for (const t of this.things) {
      const x = PLAYER_X + (t.at - this.distance);
      if (x < -160 || x > BOARD.width + 160) continue;
      if (t.done && POINTS[t.kind]) continue;
      const base = TIER_Y[t.tier];
      if (POINTS[t.kind]) {
        const y = base - 64 + Math.sin(time * 6 + t.beatAt) * 8;
        const glow = ctx.createRadialGradient(x, y, 6, x, y, 54);
        glow.addColorStop(0, t.kind === 'carrot' ? 'rgba(251, 146, 60, 0.5)' : 'rgba(255, 210, 74, 0.65)');
        glow.addColorStop(1, 'rgba(255, 210, 74, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 56, y - 56, 112, 112);
        const sz = t.kind === 'gold' ? 92 : t.kind === 'star' ? 84 : 80;
        if (!drawSprite(ctx, THING_ART[t.kind], x, y, sz)) this.emoji(ctx, ICON[t.kind], x, y, t.kind === 'gold' ? 70 : 58);
      } else if (t.kind === 'cody') {
        ctx.globalAlpha = t.done ? 0.35 : 1;
        const stride = Math.floor(time * 10 + t.beatAt * 0.01) % 2;
        const hop = this.reduced ? 0 : Math.abs(Math.sin(time * 16 + t.beatAt)) * 12;
        if (!this.reduced && !t.done) pawDust(ctx, x + 41, base - 4, time + t.beatAt);
        // Ground shadow under Cody.
        ctx.fillStyle = 'rgba(24, 16, 36, 0.28)';
        ctx.beginPath();
        ctx.ellipse(x, base + 3, 56 - hop * 0.8, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        const codyArt = stride === 0 ? 'guinea/obs-cody-1' : 'guinea/obs-cody-2';
        if (!drawSprite(ctx, codyArt, x, base - 64 - hop, 174, { rot: stride === 0 ? -0.05 : 0.04 })) {
          this.emoji(ctx, ICON.cody, x, base - 58 - hop, 96);
        }
        // Crisp floating nametag so Cody is unmistakably recognized!
        if (!t.done) {
          ctx.fillStyle = 'rgba(185, 28, 28, 0.9)';
          ctx.strokeStyle = '#ffd24a';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(x - 42, base - 154 - hop, 84, 28, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff7e6';
          ctx.font = '19px "Lilita One", "Arial Black", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('CODY!', x, base - 139 - hop);
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = t.done ? 0.35 : 1;
        const isPoop = t.kind === 'poop';
        const y = base - (isPoop ? 44 : 52);
        const sz = isPoop ? 106 : 122;
        if (!drawSprite(ctx, THING_ART[t.kind], x, y, sz)) this.emoji(ctx, ICON[t.kind], x, y, 82);
        ctx.globalAlpha = 1;
      }
    }

    // Finish line banner.
    const finishX = PLAYER_X + (this.length - this.distance) - this.finishAge * 730;
    if (finishX < BOARD.width + 120 && finishX > -120 && !(this.reduced && this.finishAge)) {
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#181024' : '#fff7e6';
        ctx.fillRect(finishX, TIER_Y[2] - 60 + i * 44, 26, 44);
        ctx.fillStyle = i % 2 === 0 ? '#fff7e6' : '#181024';
        ctx.fillRect(finishX + 26, TIER_Y[2] - 60 + i * 44, 26, 44);
      }
      this.emoji(ctx, '🏁', finishX + 26, TIER_Y[2] - 110, 80);
    }

    if (this.finishAge > 0) this.dismount(ctx);
    else this.run(ctx, time);
    if (this.signUntil > this.time && !this.finishAge) {
      drawSigns(ctx, this.sign, this.reduced ? 1 : Math.min(1, (this.signUntil - this.time) * 5), time);
    }
    drawJudges(ctx, this.judges, this.finishAge, this.reduced);
  }

  private run(ctx: CanvasRenderingContext2D, time: number) {
    const flip = this.reduced ? 0 : this.flip;
    const panic = this.invulnerable > .8 || this.things.some(t =>
      !t.done && t.tier === this.tier && t.kind === 'cody' && t.at - this.distance < 310 && t.at >= this.distance);
    const stride = Math.sin(time * 16);
    const hop = flip > 0 ? 22 * Math.sin(flip * Math.PI) : Math.abs(stride) * 11;
    const squash = flip > 0 && flip < .26 ? Math.sin(flip / .26 * Math.PI) * .19 : -.055 * Math.abs(stride);
    const air = flip > .22 && flip < .91;
    const rot = air ? -this.direction * (.91 - flip) / .69 * Math.PI * 2 : stride * .05;
    ctx.fillStyle = '#24133556';
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, TIER_Y[this.tier] + 4, 57 - flip * 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    if (!this.reduced && this.invulnerable > 0 && !panic && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = .48;
    ctx.translate(PLAYER_X, (this.reduced ? TIER_Y[this.tier] : this.y) - hop);
    ctx.scale(1 + squash, 1 - squash);
    if (air || !panic || !pose(ctx, 0, 0, -66, 178)) {
      const art = air ? 'guinea/gerald-flip' : stride >= 0 ? 'guinea/gerald-run1' : 'guinea/gerald-run2';
      if (!drawSprite(ctx, art, 0, -61, 171, { rot })) this.emoji(ctx, '🐹', 0, -60, 104, rot);
    }
    ctx.restore();
  }

  private dismount(ctx: CanvasRenderingContext2D) {
    const k = this.reduced ? 1 : Math.min(1, this.finishAge / .76);
    const x = PLAYER_X - k * 246;
    const base = this.y + (TIER_Y[0] - this.y) * k;
    const height = (this.tier === 2 ? 150 : 280) * 4 * k * (1 - k);
    const size = 174 + 155 * k;
    ctx.fillStyle = '#23183255';
    ctx.beginPath();
    ctx.ellipse(x, TIER_Y[0] + 6, 110 - height / 4, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    if (k < 1 || !pose(ctx, this.status === 'won' ? 1 : 0, x, base - 136, size)) {
      drawSprite(ctx, 'guinea/gerald-flip', x, base - size * .42 - height, size, { rot: k * Math.PI * 2 });
    }
  }
}
