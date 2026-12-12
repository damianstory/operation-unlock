/**
 * ROUND 1 — BUZZER BEATER (Austin).
 * Side view. The slider sets shot power, the button shoots. Lead the moving hoop,
 * shoot when the defender is down, and reach the target score before the buzzer.
 */
import { BOARD, CONFIG } from '../config';
import { drawCover, drawSprite } from '../render/assets';
import { FIELD, MiniGame, clamp, type MiniHud, type MiniInput } from './MiniGame';

const C = CONFIG.hoops;
const FLOOR = 940;
const RELEASE = { x: 530, y: 690 };
const ANGLE = (60 * Math.PI) / 180;
const GRAVITY = 1700;
const V_MIN = 1100;
const V_MAX = 1560;
const BALL_R = 24;
const HOOP_Y = 440;
const HOOP_MIN = 1030;
const HOOP_MAX = 1400;
const DEF_X = 800;
const DEF_HALF = 34;
const DEF_STAND_TOP = 610;
const DEF_JUMP = 310;
const DEF_AIR = 0.95;

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  touched: boolean;
  money: boolean;
  scored: boolean;
  dead: boolean;
  spin: number;
}

export class Hoops extends MiniGame {
  /** Slider value 0..1. */
  power = 0.5;
  points = 0;
  readonly target: number;
  timeLeft: number;
  hoopX = 1200;
  hoopDir = 1;
  /** 0 = warm-up (hoop stands still), 1 = hoop slides + defender, 2 = clutch time. */
  stage = 0;
  defenderUp = 0; // 0..1 jump height right now
  ball: Ball | null = null;
  streak = 0;
  shots = 0;
  private rimHalf: number;
  private defClock = 0;
  private cooldown = 0;
  private flash = 0;

  constructor(attempt: number, seed: number) {
    super(0, attempt, seed);
    this.target = this.easy ? C.targetPoints - 5 : C.targetPoints;
    this.rimHalf = C.rimHalfWidth + (this.easy ? 12 : 0);
    this.timeLeft = C.seconds;
  }

  /** Launch speed for a slider value. */
  static speedFor(power: number): number {
    return V_MIN + clamp(power, 0, 1) * (V_MAX - V_MIN);
  }

  /** The slider value that lands a shot in a hoop at x (used by the aim helper and the tests). */
  static powerFor(hoopX: number): number {
    const d = hoopX - RELEASE.x;
    const rise = RELEASE.y - HOOP_Y;
    const cos2 = Math.cos(ANGLE) ** 2;
    const v = Math.sqrt((GRAVITY * d * d) / (2 * cos2 * (d * Math.tan(ANGLE) - rise)));
    return (v - V_MIN) / (V_MAX - V_MIN);
  }

  get onFire(): boolean {
    return this.streak >= 3;
  }

  get nextIsMoney(): boolean {
    return (this.shots + 1) % C.moneyBallEvery === 0;
  }

  /** Family Hype Meter: more time on the clock. */
  override addLife(): void {
    if (this.status !== 'playing') return;
    this.timeLeft += C.hypeSeconds;
    this.fx.text(FIELD.cx, 300, `FAMILY HYPE! +${C.hypeSeconds} SECONDS`, '#ff8fd0', 70, 2);
    this.fx.confetti(FIELD.cx, 200, 60, Math.PI / 2, Math.PI * 2, 600);
    this.sound('extraBall');
    this.sound('cheer');
  }

  protected update(realDt: number, input: MiniInput): void {
    // Buzzer beater: when the clock is out but a shot is in the air, time slows down.
    const dt = this.timeLeft <= 0 && this.ball ? realDt * 0.4 : realDt;

    if (input.axis !== 0) this.power = clamp(this.power + input.axis * 0.45 * dt, 0, 1);
    else if (input.pointer !== null) this.power = clamp(input.pointer, 0, 1);

    if (this.timeLeft > 0) {
      this.timeLeft -= realDt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.sound('buzzer');
      }
    }
    const elapsed = C.seconds - this.timeLeft;
    const rawStage = elapsed < C.seconds / 3 ? 0 : elapsed < (C.seconds * 2) / 3 ? 1 : 2;
    const stage = this.timeLeft <= 0 ? this.stage : Math.max(this.stage, rawStage);
    if (stage > this.stage) {
      this.stage = stage;
      this.fx.text(FIELD.cx, 250, stage === 1 ? 'THE DEFENCE IS HERE!' : 'CLUTCH TIME!', '#ffd24a', 74, 1.8);
      this.sound('wave');
    }

    // Hoop slides in stages 1 and 2.
    const speed = C.hoopSpeed[this.stage] * this.pace;
    this.hoopX += this.hoopDir * speed * dt;
    if (this.hoopX > HOOP_MAX) {
      this.hoopX = HOOP_MAX;
      this.hoopDir = -1;
    } else if (this.hoopX < HOOP_MIN) {
      this.hoopX = HOOP_MIN;
      this.hoopDir = 1;
    }

    // Defender jumps on a steady beat (from stage 1).
    if (this.stage >= 1) {
      const beat = (C.defenderBeat * (this.stage === 2 ? 0.8 : 1)) / this.pace;
      this.defClock = (this.defClock + dt) % beat;
      this.defenderUp = this.defClock < DEF_AIR ? Math.sin((this.defClock / DEF_AIR) * Math.PI) : 0;
    } else {
      this.defenderUp = 0;
    }

    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (input.pressed && !this.ball && this.cooldown <= 0 && this.timeLeft > 0) this.shoot();
    if (this.ball) this.moveBall(this.ball, dt);

    if (this.points >= this.target) this.win();
    else if (this.timeLeft <= 0 && !this.ball) this.status = 'lost';
  }

  private shoot(): void {
    const v = Hoops.speedFor(this.power);
    this.shots++;
    this.ball = {
      x: RELEASE.x,
      y: RELEASE.y,
      vx: Math.cos(ANGLE) * v,
      vy: -Math.sin(ANGLE) * v,
      touched: false,
      money: this.shots % C.moneyBallEvery === 0,
      scored: false,
      dead: false,
      spin: 0,
    };
    this.sound('shoot');
  }

  private moveBall(b: Ball, dt: number): void {
    const steps = 4;
    const h = dt / steps;
    for (let i = 0; i < steps && !b.dead; i++) {
      const prevX = b.x;
      const prevY = b.y;
      b.vy += GRAVITY * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.spin += b.vx * h * 0.02;

      if (!b.scored) {
        // Defender: a jumping wall in the lane.
        const top = DEF_STAND_TOP - this.defenderUp * DEF_JUMP;
        if (this.stage >= 1 && Math.abs(b.x - DEF_X) < DEF_HALF + BALL_R * 0.6 && b.y + BALL_R * 0.6 > top && b.vx > 0) {
          b.vx = -260;
          b.vy = Math.abs(b.vy) * 0.3 + 200;
          b.touched = true;
          this.streak = 0;
          this.shake = CONFIG.reducedMotion ? 0 : 7;
          this.fx.text(DEF_X, top - 70, 'BLOCKED!', '#ff8a8a', 64, 1.1);
          this.fx.burst(b.x, b.y, '#ffffff', 16, 420);
          this.sound('bumper');
        }

        // Backboard: only bounce shots that actually hit the FRONT glass face (never balls sailing over the top!).
        const boardX = this.hoopX + this.rimHalf + 26;
        const boardTop = HOOP_Y - 72;
        if (
          b.vx > 0 &&
          prevX + BALL_R <= boardX + 6 &&
          b.x + BALL_R > boardX &&
          b.y >= boardTop &&
          b.y < HOOP_Y + 18
        ) {
          b.x = boardX - BALL_R;
          b.vx = -b.vx * 0.78;
          b.touched = true;
          this.sound('wall');
        } else if (
          b.vy > 0 &&
          prevY + BALL_R <= boardTop + 8 &&
          b.y + BALL_R > boardTop &&
          b.x > boardX - BALL_R * 0.4 &&
          b.x < boardX + 26
        ) {
          // Ball clipping the very top edge of the backboard deflects up and over (out of play).
          b.y = boardTop - BALL_R;
          b.vy = -Math.abs(b.vy) * 0.45;
          b.vx = Math.max(b.vx * 0.7, 140);
          b.touched = true;
          this.sound('wall');
        }

        // The two ends of the rim.
        for (const side of [-1, 1]) {
          const rx = this.hoopX + side * this.rimHalf;
          const dx = b.x - rx;
          const dy = b.y - HOOP_Y;
          const dist = Math.hypot(dx, dy);
          const reach = BALL_R + 7;
          if (dist < reach && dist > 1e-6) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.x = rx + nx * reach;
            b.y = HOOP_Y + ny * reach;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 1.55 * vn * nx;
              b.vy -= 1.55 * vn * ny;
              if (!b.touched) this.sound('rim');
              b.touched = true;
            }
          }
        }

        // Through the hoop, moving down.
        if (b.vy > 0 && prevY < HOOP_Y && b.y >= HOOP_Y && Math.abs(b.x - this.hoopX) < this.rimHalf - 4) this.basket(b);
      }

      if (b.y > FLOOR - BALL_R || b.x < FIELD.left - 60 || b.x > FIELD.right + 60) {
        b.dead = true;
        if (!b.scored) {
          this.streak = 0;
          this.fx.text(clamp(b.x, FIELD.left + 120, FIELD.right - 120), FLOOR - 90, 'MISS', '#cbd5e1', 40, 0.7);
        }
      }
    }
    if (b.dead) {
      this.ball = null;
      this.cooldown = 0.25;
    }
  }

  private basket(b: Ball): void {
    b.scored = true;
    b.vx *= 0.2;
    this.streak++;
    let pts = b.money ? 5 : b.touched ? 2 : 3;
    if (this.onFire) pts *= 2;
    this.points += pts;
    this.score += pts * 100;
    this.flash = 0.5;
    const label = b.money ? 'MONEY BALL!' : b.touched ? 'IT COUNTS!' : 'SWISH!';
    this.fx.text(this.hoopX, HOOP_Y - 120, `${label} +${pts}`, b.money ? '#ffd24a' : '#7cf26b', 62, 1.3);
    if (this.streak === 3) this.fx.text(FIELD.cx, 330, 'ON FIRE! DOUBLE POINTS', '#ff9d3a', 70, 1.8);
    this.fx.confetti(this.hoopX, HOOP_Y, b.money ? 60 : 30, -Math.PI / 2, 1.8, 700);
    this.sound('swish');
    if (this.onFire || b.money) this.sound('cheer');
    // Warm-up: the hoop jumps to a new spot after each basket, so every shot is a new read.
    if (this.stage === 0) {
      let next = this.hoopX;
      while (Math.abs(next - this.hoopX) < 140) next = HOOP_MIN + this.rng() * (HOOP_MAX - HOOP_MIN);
      this.hoopX = next;
    }
  }

  hud(): MiniHud {
    return {
      lives: 0,
      maxLives: 0,
      goalLabel: 'POINTS',
      goalValue: `${this.points} / ${this.target}`,
      progress: clamp(this.points / this.target, 0, 1),
      timeLeft: this.timeLeft,
      score: this.score,
    };
  }

  // ---------------------------------------------------------------- drawing

  draw(ctx: CanvasRenderingContext2D): void {
    const camShift = -(this.hoopX - 1200) * 0.035;
    // Full-bleed illustrated arena backdrop with subtle parallax breathing.
    if (!drawCover(ctx, 'hoops/bg', 0, 0, BOARD.width, BOARD.height, camShift, 0)) {
      const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
      wall.addColorStop(0, '#0b1030');
      wall.addColorStop(1, '#27175a');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, BOARD.width, FLOOR);
      const wood = ctx.createLinearGradient(0, FLOOR, 0, 1080);
      wood.addColorStop(0, '#c98a4b');
      wood.addColorStop(1, '#8a5524');
      ctx.fillStyle = wood;
      ctx.fillRect(0, FLOOR, BOARD.width, 140);
    }

    // Midground cheering crowd plane (bobs steadily; jumps on baskets).
    const crowdBob = Math.sin(this.time * (this.flash > 0 ? 16 : 4.5)) * (this.flash > 0 ? 14 : 4);
    drawCover(ctx, 'hoops/crowd-mid', 0, 0, BOARD.width, BOARD.height, camShift * 2.1, crowdBob);

    // Crisp court baseline accent.
    ctx.strokeStyle = 'rgba(255, 245, 220, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(FIELD.left, FLOOR + 2);
    ctx.lineTo(FIELD.right, FLOOR + 2);
    ctx.stroke();

    // Clean arcade jumbotron scoreboard.
    ctx.save();
    ctx.fillStyle = 'rgba(13, 10, 28, 0.88)';
    ctx.strokeStyle = this.timeLeft <= 10 ? '#ff4d6d' : '#ffd24a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(FIELD.cx - 260, 62, 520, 74, 18);
    ctx.fill();
    ctx.stroke();
    ctx.font = '44px "Lilita One", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = this.onFire ? '#ff9d3a' : '#fff7e6';
    ctx.fillText(`${this.points} / ${this.target} PTS`, FIELD.cx - 90, 101);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(FIELD.cx + 58, 78, 3, 42);
    ctx.fillStyle = this.timeLeft <= 10 ? '#ff4d6d' : '#7cf26b';
    ctx.fillText(`${Math.ceil(this.timeLeft)}s`, FIELD.cx + 152, 101);
    ctx.restore();

    this.drawHoop(ctx);
    if (this.stage >= 1) this.drawDefender(ctx);
    this.drawShooter(ctx);
    if (!this.ball && this.timeLeft > 0) this.drawPreview(ctx);
    if (this.ball) this.drawBall(ctx, this.ball.x, this.ball.y, this.ball.money, this.ball.spin);
  }

  private drawHoop(ctx: CanvasRenderingContext2D): void {
    const x = this.hoopX;
    const boardX = x + this.rimHalf + 30;
    // Sturdy stanchion pole down to the hardwood.
    const poleGrad = ctx.createLinearGradient(boardX + 10, 0, boardX + 34, 0);
    poleGrad.addColorStop(0, '#334155');
    poleGrad.addColorStop(0.5, '#94a3b8');
    poleGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = poleGrad;
    ctx.fillRect(boardX + 12, HOOP_Y - 56, 20, FLOOR - HOOP_Y + 58);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(boardX - 4, FLOOR - 26, 54, 28, 8);
    ctx.fill();

    // Subtle celebration spotlight behind the rim when scoring.
    if (this.flash > 0) {
      const glow = ctx.createRadialGradient(x, HOOP_Y, 10, x, HOOP_Y, 140);
      glow.addColorStop(0, 'rgba(255, 210, 74, 0.55)');
      glow.addColorStop(1, 'rgba(255, 210, 74, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 140, HOOP_Y - 140, 280, 280);
    }

    // Illustrated hoop sprite aligned so its rim sits directly on HOOP_Y, with a snappy swish bounce!
    const bounce = this.flash > 0 ? Math.sin(this.flash * Math.PI * 4) * 0.06 : 0;
    const drew = drawSprite(ctx, 'hoops/hoop', x + 16, HOOP_Y - 8 + bounce * 30, (this.rimHalf * 2 + 88) * 1.15 * (1 + bounce * 0.6));
    if (!drew) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(boardX, HOOP_Y - 96, 16, 116);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.strokeRect(boardX, HOOP_Y - 96, 16, 116);
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        ctx.beginPath();
        ctx.moveTo(x - this.rimHalf + t * this.rimHalf * 2, HOOP_Y + 2);
        ctx.lineTo(x - this.rimHalf * 0.52 + t * this.rimHalf * 1.04, HOOP_Y + 78);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ff5a1f';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - this.rimHalf, HOOP_Y);
      ctx.lineTo(boardX, HOOP_Y);
      ctx.stroke();
    } else if (this.flash > 0) {
      // Golden celebratory rim flash on bucket.
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - this.rimHalf, HOOP_Y);
      ctx.lineTo(boardX - 10, HOOP_Y);
      ctx.stroke();
    }
  }

  private drawDefender(ctx: CanvasRenderingContext2D): void {
    const lift = this.defenderUp * DEF_JUMP;
    const top = DEF_STAND_TOP - lift;
    ctx.fillStyle = 'rgba(10, 6, 20, 0.38)';
    ctx.beginPath();
    ctx.ellipse(DEF_X, FLOOR + 8, 66 - this.defenderUp * 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    const id = this.defenderUp > 0.12 ? 'hoops/defender-jump' : 'hoops/defender-stand';
    const footY = FLOOR + 12 - lift;
    const drew = drawSprite(ctx, id, DEF_X, footY, 310, { anchorY: 0.94 });
    if (!drew) {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(DEF_X - 30, top + 110, 60, 150);
      this.emoji(ctx, '😤', DEF_X, top + 78, 64);
    }
  }

  private drawShooter(ctx: CanvasRenderingContext2D): void {
    const x = RELEASE.x - 44;
    // On-Fire aura behind Austin!
    if (this.onFire) {
      const aura = ctx.createRadialGradient(x, FLOOR - 120, 20, x, FLOOR - 120, 175);
      aura.addColorStop(0, 'rgba(255, 130, 30, 0.55)');
      aura.addColorStop(0.6, 'rgba(255, 210, 74, 0.22)');
      aura.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(x - 180, FLOOR - 300, 360, 320);
    }

    ctx.fillStyle = 'rgba(10, 6, 20, 0.4)';
    ctx.beginPath();
    ctx.ellipse(x, FLOOR + 8, 68, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // State-scrubbed jump-shot windup bound directly to the power slider (0..1)!
    let pose = 'hoops/austin-release';
    let liftY = 0;
    if (!this.ball) {
      pose = this.power < 0.34 ? 'hoops/austin-shot-0' : this.power < 0.68 ? 'hoops/austin-shot-1' : 'hoops/austin-shot-2';
      liftY = (this.power - 0.35) * 14;
    } else {
      liftY = 18;
    }

    const drew = drawSprite(ctx, pose, x, FLOOR + 10 - liftY, 290, { anchorY: 0.94 });
    if (!drew) {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(x - 32, 760, 64, 120);
      this.emoji(ctx, '😎', x, 725, 72);
    }
    if (!this.ball && (!drew || this.nextIsMoney)) {
      this.drawBall(ctx, RELEASE.x, RELEASE.y, this.nextIsMoney, 0);
    }

    // Sleek segmented shot-power gauge next to Austin.
    const gx = FIELD.left + 32;
    const gy = 556;
    const gw = 28;
    const gh = 360;
    ctx.fillStyle = 'rgba(12, 8, 26, 0.72)';
    ctx.beginPath();
    ctx.roundRect(gx - 4, gy - 4, gw + 8, gh + 8, 14);
    ctx.fill();
    const g = ctx.createLinearGradient(0, gy + gh, 0, gy);
    g.addColorStop(0, '#4ade80');
    g.addColorStop(0.55, '#facc15');
    g.addColorStop(1, '#ff4d6d');
    ctx.fillStyle = g;
    const fillH = Math.max(8, this.power * gh);
    ctx.beginPath();
    ctx.roundRect(gx, gy + gh - fillH, gw, fillH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 247, 230, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, 10);
    ctx.stroke();
    ctx.font = '22px "Lilita One", sans-serif';
    ctx.fillStyle = '#fff7e6';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', gx + gw / 2, gy - 20);
  }

  /** A few crisp dots show the start of the arc. The player judges the rest. */
  private drawPreview(ctx: CanvasRenderingContext2D): void {
    const v = Hoops.speedFor(this.power);
    const vx = Math.cos(ANGLE) * v;
    const vy = -Math.sin(ANGLE) * v;
    for (let i = 1; i <= 7; i++) {
      const t = i * 0.075;
      const x = RELEASE.x + vx * t;
      const y = RELEASE.y + vy * t + 0.5 * GRAVITY * t * t;
      ctx.fillStyle = 'rgba(18, 10, 32, 0.72)';
      ctx.beginPath();
      ctx.arc(x, y, 10.5 - i * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.nextIsMoney ? '#ffd24a' : '#fff7e6';
      ctx.beginPath();
      ctx.arc(x, y, 7.5 - i * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, money: boolean, spin: number): void {
    if (this.onFire || money) {
      const glow = ctx.createRadialGradient(x, y, 8, x, y, 74);
      glow.addColorStop(0, money ? 'rgba(255, 210, 74, 0.85)' : 'rgba(255, 120, 30, 0.85)');
      glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 74, y - 74, 148, 148);
      if (this.ball && this.onFire) this.fx.trail(x, y, Math.random() < 0.5 ? '#ff7a1a' : '#ffd24a');
    }
    const id = money ? 'hoops/ball-money' : 'hoops/ball';
    if (drawSprite(ctx, id, x, y, BALL_R * 2.35, { rot: spin })) return;

    const g = ctx.createRadialGradient(x - 8, y - 9, 2, x, y, BALL_R);
    g.addColorStop(0, money ? '#fff7c2' : '#ffc27a');
    g.addColorStop(0.5, money ? '#facc15' : '#f97316');
    g.addColorStop(1, money ? '#a16207' : '#9a3412');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
  }
}
