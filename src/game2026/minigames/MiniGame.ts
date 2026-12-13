/**
 * Base for the four mini-games. A mini-game is plain TypeScript: it gets input and
 * real time, moves its own things, and draws itself on a 1920 x 1080 canvas.
 * It does not know about React, phones or sound hardware.
 */
import { BOARD, CONFIG, retrySpeed } from '../config';
import { Particles } from '../render/particles';

/** Input for one frame. The TV merges keyboard, mouse and the active phone into this. */
export interface MiniInput {
  /** Wanted position across the field, 0 (left) to 1 (right), from a phone slider or the mouse. null = not used. */
  pointer: number | null;
  /** Keyboard: -1 left, 0 none, 1 right. */
  axis: number;
  /** The action button is held now. */
  down: boolean;
  /** The action button went down this frame. */
  pressed: boolean;
  /** The action button came up this frame. */
  released: boolean;
  /** The second button went down this frame (games with two buttons). */
  pressed2: boolean;
}

export interface MiniHud {
  lives: number;
  maxLives: number;
  /** Short label + value for the goal, e.g. "BASKETS" and "7 / 12". */
  goalLabel: string;
  goalValue: string;
  /** 0..1 toward the win. */
  progress: number;
  /** Seconds left, or null when the game has no clock. */
  timeLeft: number | null;
  score: number;
}

/** Names of sounds a mini-game can ask for (see audio/sfx.ts). */
export type SoundName =
  | 'shoot'
  | 'hit'
  | 'hurt'
  | 'jump'
  | 'coin'
  | 'pop'
  | 'swish'
  | 'rim'
  | 'squeak'
  | 'bumper'
  | 'spring'
  | 'buzzer'
  | 'wave'
  | 'extraBall'
  | 'cheer'
  | 'slam'
  | 'flip'
  | 'wall';

/** Play field between the curtains. */
export const FIELD = {
  left: BOARD.left,
  right: BOARD.right,
  top: 40,
  bottom: BOARD.height,
  width: BOARD.right - BOARD.left,
  cx: (BOARD.left + BOARD.right) / 2,
} as const;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Seeded random numbers, so tests can replay a game. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export abstract class MiniGame {
  status: 'playing' | 'won' | 'lost' = 'playing';
  lives: number;
  maxLives: number;
  score = 0;
  /** Seconds of play so far. */
  time = 0;
  /** Screen shake, in pixels. The screen applies it. */
  shake = 0;
  readonly fx = new Particles();
  /** true from the third try on: the game is a little kinder (see CONFIG.forgiveness). */
  protected readonly easy: boolean;
  protected readonly rng: () => number;
  private sounds: { name: SoundName; arg?: number }[] = [];
  /** Seconds of "just got hit" protection left. */
  protected invulnerable = 0;

  /** 1 on the first try; a little under 1 on retries. Games multiply their speeds by it. */
  protected readonly pace: number;

  constructor(lives: number, attempt: number, seed: number) {
    this.pace = retrySpeed(attempt);
    this.easy = attempt >= CONFIG.forgiveness.assistFromAttempt;
    this.maxLives = lives > 0 && this.easy ? lives + CONFIG.forgiveness.assistExtraLives : lives;
    this.lives = this.maxLives;
    this.rng = mulberry32(seed);
  }

  /** Advance by real seconds. */
  tick(dt: number, input: MiniInput): void {
    const step = Math.min(dt, 0.05);
    this.fx.update(step);
    this.shake *= Math.max(0, 1 - step * 9);
    if (this.status !== 'playing') return;
    this.time += step;
    if (this.invulnerable > 0) this.invulnerable -= step;
    this.update(step, input);
  }

  protected abstract update(dt: number, input: MiniInput): void;
  /** Draw the play field (the screen draws the curtains on top). */
  abstract draw(ctx: CanvasRenderingContext2D): void;
  abstract hud(): MiniHud;

  get canUseHype(): boolean {
    return this.lives < this.maxLives + 1;
  }

  /** Family Hype Meter is full: one more life (never above the start amount + 1). */
  addLife(): void {
    if (this.status !== 'playing') return;
    this.lives = Math.min(this.maxLives + 1, this.lives + 1);
    this.fx.text(FIELD.cx, 300, 'FAMILY HYPE! +1 LIFE', '#ff8fd0', 70, 2);
    this.fx.confetti(FIELD.cx, 200, 60, Math.PI / 2, Math.PI * 2, 600);
    this.sound('extraBall');
    this.sound('cheer');
  }

  drainSounds(): { name: SoundName; arg?: number }[] {
    const out = this.sounds;
    this.sounds = [];
    return out;
  }

  protected sound(name: SoundName, arg?: number): void {
    this.sounds.push({ name, arg });
  }

  /** Lose one life. Returns true when that was the last one. */
  protected loseLife(x: number, y: number, why: string): boolean {
    if (this.status !== 'playing' || this.invulnerable > 0) return false;
    this.lives--;
    this.invulnerable = 1.2;
    this.shake = CONFIG.reducedMotion ? 0 : 8;
    this.fx.burst(x, y, '#ff4d6d', 22, 520);
    this.fx.text(x, y - 60, why, '#ff8a8a', 48, 1.1);
    this.sound('hurt');
    if (this.lives <= 0) {
      this.lives = 0;
      this.status = 'lost';
      return true;
    }
    return false;
  }

  protected win(): void {
    if (this.status !== 'playing') return;
    this.status = 'won';
    this.fx.confetti(FIELD.left + 60, 1000, 110, -1.05, 0.8, 1700);
    this.fx.confetti(FIELD.right - 60, 1000, 110, -2.09, 0.8, 1700);
    this.fx.confetti(FIELD.cx, 80, 90, Math.PI / 2, Math.PI, 700);
  }

  /**
   * Move something left-right from the input.
   * Keyboard: steady speed. Phone slider / mouse: glide to the wanted spot (never faster than `speed`).
   */
  protected steer(x: number, input: MiniInput, speed: number, dt: number, min: number, max: number): number {
    if (input.axis !== 0) return clamp(x + input.axis * speed * dt, min, max);
    if (input.pointer !== null) {
      const target = min + clamp(input.pointer, 0, 1) * (max - min);
      const step = clamp((target - x) * 14 * dt, -speed * dt, speed * dt);
      return clamp(x + step, min, max);
    }
    return x;
  }

  /** Helper for drawing emoji as sprites. */
  protected emoji(ctx: CanvasRenderingContext2D, icon: string, x: number, y: number, size: number, rot = 0): void {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.font = `${size}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 0, size * 0.06);
    ctx.restore();
  }
}
