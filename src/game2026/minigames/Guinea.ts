/** Round 4 — Madi and Gerald play volleyball against Cody. */
import { CONFIG } from '../config';
import { drawSprite } from '../render/assets';
import { court, drawCourt, drawMarker, drawShadow, drawSign, drawVolleyBall } from '../render/volleyball';
import type { CheerKind } from '../types';
import { MiniGame, clamp, type MiniHud, type MiniInput } from './MiniGame';

const C = CONFIG.guinea;
const { left, right, floor } = court;
const GERALD_HEIGHT = 700;
const CODY_HEIGHT = 614;
const RETURN_TIME = 1.28;
const SERVE_TIME = 1.05;

export class Guinea extends MiniGame {
  readonly target = C.returns;
  x = (left + right) / 2;
  targetX = this.x;
  phase: 'serve' | 'incoming' | 'return' | 'miss' = 'serve';
  private crossed = false;
  private elapsed = 0;
  private flight: number = C.flight[0];
  private arc = 390;
  private codyX = 1510;
  private previousCodyX = this.codyX;
  private committed = false;
  private whiff = 0;
  private missX = 0;
  private moving = false;
  private boosts = 0;
  private boostReady = 0;
  private sign = '';
  private signUntil = 0;
  reduced = false;
  winAge = 0;

  constructor(attempt: number, seed: number) {
    super(C.lives, attempt, seed);
  }

  static pointerAt(x: number) {
    return clamp((x - left) / (right - left), 0, 1);
  }

  private get difficulty() { return this.score / Math.max(1, this.target - 1); }
  get aligned() { return Math.abs(this.x - this.targetX) <= C.reach; }
  get inWindow() {
    const [start, end] = C.bumpWindow;
    return this.phase === 'incoming' && this.elapsed <= this.flight && this.flight - this.elapsed <= start + (end - start) * this.difficulty;
  }

  get cue() {
    if (this.phase === 'miss') return 'Next serve';
    if (this.phase === 'return') return this.status === 'won' ? 'You did it!' : 'Nice return!';
    if (this.committed) return 'Got it!';
    if (this.phase === 'incoming' && this.elapsed > this.flight) return 'Miss!';
    if (!this.aligned) return this.x < this.targetX ? 'Move right →' : '← Move left';
    if (this.whiff > 0) return 'Too soon!';
    return this.inWindow ? 'BUMP!' : 'In position';
  }

  cheer(kind: CheerKind) {
    this.sign = { swish: 'NICE BUMP!', boba: 'GO MADI!', confetti: 'GO GERALD!', squeak: 'WHEEK! WHEEK!' }[kind];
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
    this.fx.ring(this.x, floor - 54, '#ff4794', 108);
  }

  // Keep the first feed in the middle. Later feeds always require a change of position.
  private nextTarget() {
    const places = [175, 300, 425, 540, 620].filter(x => Math.abs(x - this.targetX) > 190);
    this.targetX = places[Math.floor(this.rng() * places.length)];
  }

  private sendToGerald() {
    this.phase = 'incoming';
    this.whiff = 0;
    this.elapsed = 0;
    const [start, end] = C.flight;
    this.flight = start + (end - start) * this.difficulty;
    // A short ball needs extra height to clear the near post on the way down.
    this.arc = this.targetX > 540 ? 410 + this.rng() * 10 : 375 + this.rng() * 45;
    this.sound('pop');
  }

  private bump() {
    this.committed = false;
    this.crossed = false;
    this.phase = 'return';
    this.elapsed = 0;
    this.previousCodyX = this.codyX;
    this.codyX = this.codyX > 1435 ? 1270 + this.rng() * 110 : 1460 + this.rng() * 90;
    this.sound('hit');
    this.fx.burst(this.targetX + 90, GERALD_HEIGHT, '#ffdc55', 14, 330);
  }

  /** Ball centres meet the players' paws above the court, offset from their feet. */
  get ball() {
    const contact = this.targetX + 90;
    if (this.phase === 'serve') {
      const p = this.elapsed / SERVE_TIME;
      return { x: this.codyX, y: CODY_HEIGHT - 4 * p * (1 - p) * 160 };
    }
    if (this.phase === 'miss') {
      return { x: this.missX, y: floor - 54 - Math.abs(Math.sin(this.elapsed * 9)) * 90 * Math.max(0, 1 - this.elapsed * 2) };
    }
    // Both directions follow the same parabola. Continue the last shot during the lock celebration.
    const age = this.elapsed + this.winAge * this.pace;
    if (this.status === 'won' && age > RETURN_TIME) {
      // Cody gives the winning ball a little victory toss.
      const up = age - RETURN_TIME;
      return { x: this.codyX - up * 260, y: CODY_HEIGHT - 820 * up + 950 * up * up };
    }
    const p = this.phase === 'incoming' ? this.elapsed / this.flight : 1 - age / RETURN_TIME;
    return {
      x: this.codyX + (contact - this.codyX) * p,
      y: CODY_HEIGHT + (GERALD_HEIGHT - CODY_HEIGHT) * p - 4 * this.arc * p * (1 - p),
    };
  }

  protected update(dt: number, input: MiniInput) {
    const previousX = this.x;
    if (this.committed) {
      const step = Math.min(1, dt * 18);
      this.x += (this.targetX - this.x) * step;
    } else {
      this.x = this.steer(this.x, input, 810, dt, left, right);
    }
    this.moving = Math.abs(this.x - previousX) > 1;
    const canBump = this.inWindow && this.aligned && this.whiff === 0;
    this.whiff = Math.max(0, this.whiff - dt);
    this.elapsed += dt * this.pace;

    if (this.phase === 'serve') {
      if (this.elapsed >= SERVE_TIME) this.sendToGerald();
    } else if (this.phase === 'incoming') {
      // Accept a fresh tap, then let Gerald finish the move even if the thumb slides away.
      if (input.pressed && !this.committed) {
        if (canBump) {
          this.committed = true;
          this.sound('jump');
        } else {
          if (this.whiff === 0) this.sound('squeak');
          this.whiff = .28;
        }
      }
      if (this.elapsed >= this.flight && this.committed) {
        this.bump();
      } else if (this.ball.y >= floor - 54) {
        this.missX = this.ball.x;
        this.phase = 'miss';
        this.elapsed = 0;
        this.loseLife(this.targetX, floor - 135, this.aligned ? 'TOO LATE!' : 'OFF TARGET!');
      }
    } else if (this.phase === 'miss') {
      if (this.elapsed >= .7) {
        this.nextTarget();
        this.elapsed = 0;
        this.phase = 'serve';
      }
    } else {
      // Count once, as the ball clears the net. The host saves on this same frame.
      if (!this.crossed && this.ball.x >= court.netRight + 54) {
        this.crossed = true;
        this.score++;
        this.sound('coin', this.score);
        if (this.score === this.target) this.win();
      }
      if (this.elapsed >= RETURN_TIME) {
        this.nextTarget();
        this.sendToGerald();
      }
    }
  }

  hud(): MiniHud {
    return {
      lives: this.lives, maxLives: this.maxLives,
      goalLabel: 'RETURNS', goalValue: this.score + ' / ' + this.target,
      progress: this.score / this.target, timeLeft: null, score: this.score,
    };
  }

  draw(ctx: CanvasRenderingContext2D) {
    const t = this.reduced ? 0 : this.time + this.winAge;
    drawCourt(ctx);
    if (this.time < this.signUntil) drawSign(ctx, this.sign, t);
    if (this.phase === 'serve' || this.phase === 'incoming') {
      drawMarker(ctx, this.targetX, C.reach, this.aligned, this.inWindow, t);
    }
    const returning = this.phase === 'return';
    const age = this.elapsed + this.winAge * this.pace;
    const jump = this.committed ? this.flight - age : returning ? age : 1;
    const lift = Math.max(0, 1 - (jump / .25) ** 2);
    const frame = Math.floor(t * 11) % 2 + 1;
    const running = this.moving && !this.committed && !this.reduced;
    drawShadow(ctx, this.x, 94 - lift * 25);
    if (!drawSprite(ctx, running ? 'guinea/gerald-run' + frame : 'guinea/volley-bump',
      this.x - 27 * lift, floor - 85 - 110 * lift - (this.whiff > 0 ? 18 : 0), 254, { rot: -.23 * lift })) {
      this.emoji(ctx, '🐹', this.x, floor - 95, 148);
    }

    const chase = returning ? Math.min(1, age / (RETURN_TIME - .3)) : 1;
    const dogX = this.previousCodyX + (this.codyX - this.previousCodyX) * chase + 115;
    const toHit = returning ? RETURN_TIME - age : this.phase === 'serve' ? SERVE_TIME - age :
      this.phase === 'incoming' ? age : 1;
    const leap = Math.max(0, 1 - (toHit / .32) ** 2);
    drawShadow(ctx, dogX, 125 - 46 * leap);
    const pose = leap > 0 ? 'guinea/volley-cody' : 'guinea/obs-cody-' + (chase < 1 ? frame : 2);
    if (!drawSprite(ctx, pose, dogX, floor - (leap > 0 ? 126 : 102) - 96 * leap, 313,
      { flipX: chase < 1 && !leap && this.codyX > this.previousCodyX })) {
      this.emoji(ctx, '🐕', dogX, floor - 110, 185);
    }
    const ball = this.ball;
    drawVolleyBall(ctx, ball.x, ball.y, t * (returning ? 4 : -4), this.inWindow);
  }
}
