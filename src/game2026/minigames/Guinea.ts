/**
 * ROUND 4 — WHEEK-LYMPICS (Maddy).
 * The guinea pig sprints a fast-paced gymnastics course with three levels: floor, beam, high bar.
 * Two buttons: UP and DOWN. Keep moving — dodge Cody the golden retriever sprinting toward you,
 * hurdles, and guinea pig poops while grabbing carrots for a 9.0 judges' score!
 */
import { BOARD, CONFIG } from '../config';
import { drawParallaxX, drawSprite } from '../render/assets';
import { FIELD, MiniGame, clamp, type MiniHud, type MiniInput } from './MiniGame';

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
const CODY_TRIGGER_DX = 1320;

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
      const codyLead = CODY_TRIGGER_DX * (CODY_RUN / (localV + CODY_RUN));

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
    this.y += (TIER_Y[this.tier] - this.y) * Math.min(1, dt * 18);
    if (this.flip > 0) this.flip = Math.max(0, this.flip - dt * 3.5);

    for (const t of this.things) {
      if (t.done) continue;
      // Cody actively sprints LEFT toward the guinea pig once he enters view!
      if (t.kind === 'cody' && t.at - this.distance <= CODY_TRIGGER_DX) {
        t.at -= CODY_RUN * this.pace * dt;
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
        this.points += worth;
        this.score += worth * 100;
        this.fx.burst(PLAYER_X + 40, TIER_Y[t.tier] - 50, t.kind === 'carrot' ? '#fb923c' : '#ffd24a', 8, 300);
        this.sound('coin', this.combo);
        if (this.points >= this.target && this.points - worth < this.target) {
          this.fx.text(FIELD.cx, 330, 'JUDGES: 9.0! NOW STICK THE LANDING', '#7cf26b', 62, 2);
          this.sound('cheer');
        }
      } else if (Math.abs(dx) < (t.kind === 'cody' ? 68 : 60)) {
        t.done = true;
        this.combo = 0;
        const why = t.kind === 'cody' ? 'CODY GOT YOU!' : t.kind === 'poop' ? 'EW! POOP!' : 'CRASH!';
        this.loseLife(PLAYER_X, TIER_Y[this.tier] - 60, why);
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
    // 3-plane distance-driven parallax world synced to this.distance.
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

    // Course treats, Cody the running golden retriever, hurdles & guinea pig poops.
    for (const t of this.things) {
      const x = PLAYER_X + (t.at - this.distance);
      if (x < -160 || x > BOARD.width + 160) continue;
      if (t.done && POINTS[t.kind]) continue;
      const base = TIER_Y[t.tier];
      if (POINTS[t.kind]) {
        const y = base - 64 + Math.sin(this.time * 6 + t.beatAt) * 8;
        const glow = ctx.createRadialGradient(x, y, 6, x, y, 54);
        glow.addColorStop(0, t.kind === 'carrot' ? 'rgba(251, 146, 60, 0.5)' : 'rgba(255, 210, 74, 0.65)');
        glow.addColorStop(1, 'rgba(255, 210, 74, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 56, y - 56, 112, 112);
        const sz = t.kind === 'gold' ? 92 : t.kind === 'star' ? 84 : 80;
        if (!drawSprite(ctx, THING_ART[t.kind], x, y, sz)) this.emoji(ctx, ICON[t.kind], x, y, t.kind === 'gold' ? 70 : 58);
      } else if (t.kind === 'cody') {
        ctx.globalAlpha = t.done ? 0.35 : 1;
        const stride = Math.floor(this.time * 10 + t.beatAt * 0.01) % 2;
        const hop = Math.abs(Math.sin(this.time * 16 + t.beatAt)) * 12;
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

    // Silky waving gymnastics ribbon trail behind the guinea pig!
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

    // Soft grounded shadow on the current apparatus.
    ctx.fillStyle = 'rgba(24, 16, 36, 0.28)';
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, TIER_Y[this.tier] + 4, 52 - this.flip * 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated Guinea Pig Gymnast (2-frame run cycle + midair somersault sprite).
    ctx.globalAlpha = blink ? 0.4 : 1;
    const hop = this.flip > 0.08 ? 0 : Math.abs(Math.sin(this.time * 12)) * 11;
    const pigArt =
      this.flip > 0.08
        ? 'guinea/gerald-flip'
        : Math.floor(this.time * 10) % 2 === 0
          ? 'guinea/gerald-run1'
          : 'guinea/gerald-run2';
    const pigRot = this.flip > 0.08 ? (1 - this.flip) * Math.PI * 2 : Math.sin(this.time * 12) * 0.05;
    const squash = this.flip > 0 && this.flip < 0.25 ? Math.sin((this.flip / 0.25) * Math.PI) * 0.14 : 0;
    ctx.save();
    ctx.translate(PLAYER_X, this.y - 62 - hop);
    ctx.scale(1 + squash, 1 - squash * 0.85);
    const drewPig = drawSprite(ctx, pigArt, 0, 0, 156, { rot: pigRot });
    ctx.restore();
    if (!drewPig) {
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
