/**
 * ROUND 3 — PROTEIN INVADERS (Austin).
 * Slide the shaker, hold the button to fire scoops. Clear three waves of junk food,
 * then beat the Mega Pizza boss. Dodge buzzing hair clippers or wiggle to brush hair off.
 */
import { drawOrbit } from '../render/orbit';
import { CONFIG } from '../config';
import { drawCover, drawSprite } from '../render/assets';
import { FIELD, MiniGame, clamp, type MiniHud, type MiniInput } from './MiniGame';

const ENEMY_ART: Record<string, string> = {
  '🍩': 'protein/enemy-donut',
  '🍟': 'protein/enemy-fries',
  '🍔': 'protein/enemy-burger',
};
const BOMB_ART: Record<string, string> = {
  '💧': 'protein/bomb-grease',
  '🧀': 'protein/bomb-cheese',
  '🍩': 'protein/enemy-donut',
  '💈': 'protein/hazard-buzzer',
};

const C = CONFIG.protein;
const SHAKER_Y = 960;
const SHAKER_HALF = 46;
const LOSE_LINE = 770;
const COLS = 7;
const GAP_X = 124;
const GAP_Y = 96;
const ENEMY_R = 38;

interface Enemy {
  col: number;
  row: number;
  hp: number;
  icon: string;
  alive: boolean;
  flash: number;
}
interface Shot {
  x: number;
  y: number;
  vx: number;
}
interface Bomb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  icon: string;
  r: number;
  /** Minions can be shot down. */
  hp: number;
  /** Hair buzzer/clipper: covers the screen in snipped hair clippings instead of costing a heart. */
  goo?: boolean;
}
interface Shield {
  x: number;
  hp: number;
}

export class Protein extends MiniGame {
  x = FIELD.cx;
  wave = 1;
  enemies: Enemy[] = [];
  /** Top-left of the marching grid. */
  gridX = 0;
  gridY = 0;
  dir = 1;
  shots: Shot[] = [];
  bombs: Bomb[] = [];
  shields: Shield[] = [];
  boss: { x: number; y: number; hp: number; maxHp: number; flash: number; t: number } | null = null;
  /** Seconds of triple shot left. */
  power = 0;
  private powerDuration: number = C.powerSeconds;
  /** 0..1 hair clippings covering the view after a buzzer hit; wiggling brushes them off faster. */
  hairSplat = 0;
  powerUps: { x: number; y: number }[] = [];
  /** Seconds of "WAVE n" banner before the wave moves. */
  private intro = 1.6;
  private fireIn = 0;
  private bombIn = 1.5;
  private minionIn = 5;
  private total = 0;
  private tilt = 0;
  private muzzle = 0;
  private orbit = 0;
  private transformLeft = 0;
  private volley = 0;
  private bonusWave = 0;
  private bonusReady = 0;
  reduced = false;

  get enraged(): boolean {
    return !!this.boss && this.boss.hp <= this.boss.maxHp / 2;
  }

  override get canUseHype(): boolean {
    return this.intro <= 0 && this.power <= 0 && this.bonusWave !== this.wave && this.time >= this.bonusReady;
  }

  get rewardLabel(): string {
    if (this.bonusWave === this.wave) return this.wave === 4 ? 'Boost used' : 'Next wave';
    if (this.bonusReady > this.time) return 'Ready in ' + Math.ceil(this.bonusReady - this.time) + 's';
    if (this.power > 0) return 'After Triple Scoop';
    return this.lives < this.maxLives ? '+1 heart' : 'Triple Scoop';
  }

  override addLife(): void {
    if (this.status !== 'playing' || !this.canUseHype) return;
    this.bonusWave = this.wave;
    this.bonusReady = this.time + C.familyCooldown;
    if (this.lives < this.maxLives) {
      super.addLife();
      return;
    }
    this.power = this.powerDuration = C.familyPowerSeconds;
    this.fx.ring(this.x, SHAKER_Y, '#70ffc6', 160);
    this.sound('extraBall');
  }

  constructor(attempt: number, seed: number) {
    super(C.lives, attempt, seed);
    this.shields = [560, 960, 1360].map((x) => ({ x, hp: 6 }));
    this.startWave(1);
  }

  private startWave(wave: number): void {
    this.wave = wave;
    this.intro = 1.6;
    this.shots = [];
    this.bombs = [];
    this.enemies = [];
    this.dir = 1;
    if (wave === 4) {
      const hp = this.easy ? Math.round(C.bossHp * 0.75) : C.bossHp;
      this.boss = { x: FIELD.cx, y: 230, hp, maxHp: hp, flash: 0, t: 0 };
      return;
    }
    const rows = wave === 3 ? 4 : 3;
    const toughRows = wave === 1 ? 0 : 2;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < COLS; col++) {
        const tough = row < toughRows;
        this.enemies.push({ col, row, hp: tough ? 2 : 1, icon: tough ? '🍔' : row % 2 === 0 ? '🍩' : '🍟', alive: true, flash: 0 });
      }
    }
    this.total = this.enemies.length;
    this.gridX = FIELD.cx - ((COLS - 1) * GAP_X) / 2;
    this.gridY = 170;
  }

  private ex(e: Enemy): number {
    return this.gridX + e.col * GAP_X;
  }
  private ey(e: Enemy): number {
    return this.gridY + e.row * GAP_Y;
  }

  protected update(dt: number, input: MiniInput): void {
    const prevX = this.x;
    this.x = this.steer(this.x, input, C.shakerSpeed, dt, FIELD.left + SHAKER_HALF + 8, FIELD.right - SHAKER_HALF - 8);
    if (this.hairSplat > 0) {
      const dx = Math.abs(this.x - prevX);
      this.hairSplat = Math.max(0, this.hairSplat - dt * 0.19 - dx / 1800);
    }
    const vx = dt > 0 ? (this.x - prevX) / dt : 0;
    this.tilt += (clamp(vx / 1400, -0.22, 0.22) - this.tilt) * Math.min(1, dt * 14);
    if (this.muzzle > 0) this.muzzle = Math.max(0, this.muzzle - dt * 10);
    if (this.power > 0) this.power = Math.max(0, this.power - dt);

    // Hold to fire.
    this.fireIn -= dt;
    if ((input.down || input.pressed) && this.fireIn <= 0 && this.intro <= 0.6) {
      this.fireIn = 1 / C.fireRate;
      this.muzzle = 1;
      this.shots.push({ x: this.x, y: SHAKER_Y - 60, vx: 0 });
      if (this.power > 0) {
        const spread = this.boss ? 185 : 260;
        this.shots.push({ x: this.x, y: SHAKER_Y - 60, vx: -spread }, { x: this.x, y: SHAKER_Y - 60, vx: spread });
      }
      if (!this.reduced) this.fx.burst(this.x, SHAKER_Y - 86, '#fff9dc', 7, 135);
      this.sound('shoot');
    }

    if (this.intro > 0) {
      this.intro -= dt;
    } else if (this.boss) {
      this.updateBoss(dt);
    } else {
      this.updateGrid(dt);
    }

    this.moveShots(dt);
    this.moveBombs(dt);

    // Power-ups drift down; catch them with the shaker.
    for (const p of this.powerUps) p.y += 260 * dt;
    this.powerUps = this.powerUps.filter((p) => {
      if (p.y > SHAKER_Y - 50 && p.y < SHAKER_Y + 40 && Math.abs(p.x - this.x) < SHAKER_HALF + 30) {
        this.power = this.powerDuration = C.powerSeconds;
        this.fx.text(this.x, SHAKER_Y - 130, 'TRIPLE SCOOP!', '#7cf26b', 56, 1.3);
        this.fx.ring(this.x, SHAKER_Y, '#7cf26b', 160);
        this.sound('extraBall');
        return false;
      }
      return p.y < 1100;
    });
  }

  private updateGrid(dt: number): void {
    const alive = this.enemies.filter((e) => e.alive);
    if (alive.length === 0) {
      this.sound('wave');
      this.startWave(this.wave + 1);
      return;
    }
    // Fewer left = faster march, like the classic.
    const waveMult = this.wave === 3 ? 1.32 : this.wave === 2 ? 1.2 : 1;
    const speed = C.marchSpeed * waveMult * (1 + 2.2 * (1 - alive.length / this.total)) * this.pace;
    this.gridX += this.dir * speed * dt;
    let minX = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const e of alive) {
      minX = Math.min(minX, this.ex(e));
      maxX = Math.max(maxX, this.ex(e));
      maxY = Math.max(maxY, this.ey(e));
      if (e.flash > 0) e.flash -= dt;
    }
    if ((this.dir > 0 && maxX > FIELD.right - 60) || (this.dir < 0 && minX < FIELD.left + 60)) {
      this.dir = -this.dir;
      this.gridY += 30;
    }
    if (maxY + ENEMY_R > LOSE_LINE) {
      // They got past the defence: the round is lost at once.
      this.invulnerable = 0;
      this.lives = 1;
      this.loseLife(this.x, SHAKER_Y - 60, 'THE JUNK FOOD GOT THROUGH!');
      return;
    }

    // The lowest enemy of a random column drops grease (or a buzzing hair clipper!).
    this.bombIn -= dt;
    if (this.bombIn <= 0) {
      const baseGap = this.wave === 3 ? 0.92 : this.wave === 2 ? 1.05 : 1.4;
      this.bombIn = (baseGap + this.rng() * 0.5) / this.pace;
      const cols = [...new Set(alive.map((e) => e.col))];
      const col = cols[Math.floor(this.rng() * cols.length)];
      const shooter = alive.filter((e) => e.col === col).sort((a, b) => b.row - a.row)[0];
      const dropBuzzer =
        this.wave >= 2 && this.hairSplat <= 0.1 && !this.bombs.some((b) => b.goo) && this.rng() < 0.18;
      if (dropBuzzer) {
        this.bombs.push({ x: this.ex(shooter), y: this.ey(shooter) + 30, vx: 0, vy: 295 * this.pace, icon: '💈', r: 24, hp: 0, goo: true });
      } else {
        this.bombs.push({ x: this.ex(shooter), y: this.ey(shooter) + 30, vx: 0, vy: 355 * this.pace, icon: '💧', r: 16, hp: 0 });
      }
    }
  }

  private updateBoss(dt: number): void {
    const boss = this.boss!;
    boss.t += dt;
    if (boss.flash > 0) boss.flash -= dt;
    const rage = this.enraged ? 1.25 : 1;
    // Integrate speed, so changing phase never teleports the boss across the screen.
    this.orbit += dt * .95 * rage * this.pace;
    boss.x = FIELD.cx + Math.sin(this.orbit) * 430;
    boss.y = 230 + Math.sin(boss.t * 2.1) * 26;
    if (this.transformLeft > 0) {
      this.transformLeft = Math.max(0, this.transformLeft - dt);
      return;
    }

    this.bombIn -= dt;
    if (this.bombIn <= 0) {
      this.bombIn = (1.75 / rage) / this.pace;
      const tossBuzzer = this.hairSplat <= 0.1 && !this.bombs.some((b) => b.goo) && this.rng() < 0.22;
      const wide = this.enraged && this.volley++ % 2 === 0;
      for (const vx of wide ? [-235, 0, 235] : [-180, 0, 180]) {
        if (vx === 0 && tossBuzzer) {
          this.bombs.push({ x: boss.x, y: boss.y + 80, vx: 0, vy: 295 * this.pace, icon: '💈', r: 24, hp: 0, goo: true });
        } else {
          this.bombs.push({ x: boss.x, y: boss.y + 80, vx, vy: 310 * this.pace, icon: '🧀', r: 20, hp: 0 });
        }
      }
    }
    this.minionIn -= dt;
    if (this.minionIn <= 0) {
      this.minionIn = 6.0 / this.pace;
      for (const side of [-1, 1]) this.bombs.push({ x: clamp(boss.x + side * 200, FIELD.left + 60, FIELD.right - 60), y: boss.y, vx: 0, vy: 200 * this.pace, icon: '🍩', r: 32, hp: 2 });
    }
  }

  private moveShots(dt: number): void {
    for (const s of this.shots) {
      s.y -= 1150 * dt;
      s.x += s.vx * dt;
    }
    this.shots = this.shots.filter((s) => {
      if (s.y < (this.boss ? 125 : 50) || s.x < FIELD.left || s.x > FIELD.right) return false;
      // Minions.
      for (const b of this.bombs) {
        if (b.hp > 0 && Math.hypot(b.x - s.x, b.y - s.y) < b.r + 10) {
          b.hp--;
          this.fx.burst(s.x, s.y, '#f9a8d4', 6, 260);
          this.sound('hit');
          if (b.hp <= 0) {
            if (this.power <= 0 && !this.powerUps.length && this.rng() < .15) this.powerUps.push({ x: b.x, y: b.y });
            b.y = 9999;
          }
          return false;
        }
      }
      const boss = this.boss;
      if (boss && boss.hp > 0 && this.intro <= 0 && Math.hypot(boss.x - s.x, boss.y - s.y) < 120) {
        boss.hp--;
        if (boss.hp === Math.floor(boss.maxHp / 2)) {
          this.transformLeft = .6;
          this.fx.ring(boss.x, boss.y, '#ff633f', 286);
          this.sound('wave');
        }
        boss.flash = 0.12;
        this.score += 150;
        this.fx.burst(s.x, s.y, '#fde047', 7, 320);
        this.sound('hit');
        if (boss.hp <= 0) this.killBoss();
        return false;
      }
      for (const e of this.enemies) {
        if (this.intro > .6 || !e.alive || Math.hypot(this.ex(e) - s.x, this.ey(e) - s.y) > ENEMY_R + 8) continue;
        e.hp--;
        e.flash = 0.12;
        this.sound('hit');
        if (e.hp <= 0) {
          e.alive = false;
          this.score += 100;
          this.fx.burst(this.ex(e), this.ey(e), '#fde047', 14, 420);
          if (this.rng() < 0.11 && this.power <= 0 && this.powerUps.length === 0) this.powerUps.push({ x: this.ex(e), y: this.ey(e) });
        } else {
          this.fx.burst(s.x, s.y, '#ffffff', 5, 240);
        }
        return false;
      }
      return true;
    });
  }

  private moveBombs(dt: number): void {
    for (const b of this.bombs) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < FIELD.left + b.r || b.x > FIELD.right - b.r) b.vx = -b.vx;
    }
    this.bombs = this.bombs.filter((b) => {
      if (b.y > 1100) return false;
      // Dumbbell shields soak up hits until they break.
      for (const sh of this.shields) {
        if (sh.hp > 0 && Math.abs(b.x - sh.x) < 78 && b.y > 792 && b.y < 850) {
          sh.hp = Math.max(0, sh.hp - (b.hp > 0 ? 2 : 1));
          this.fx.burst(b.x, 800, '#94a3b8', 8, 260);
          this.sound('wall');
          return false;
        }
      }
      if (Math.abs(b.x - this.x) < SHAKER_HALF + b.r - 8 && b.y > SHAKER_Y - 62 && b.y < SHAKER_Y + 40) {
        if (b.goo) {
          this.hairSplat = 1;
          this.shake = CONFIG.reducedMotion ? 0 : 6;
          this.fx.burst(this.x, SHAKER_Y - 30, '#a16207', 14, 340);
          this.fx.text(170, 605, 'BUZZ CUT!', '#fde047', 42, 1.4);
          this.sound('bumper');
          return false;
        }
        this.loseLife(this.x, SHAKER_Y - 40, b.hp > 0 ? 'DONUT CRASH!' : 'SPLAT!');
        return false;
      }
      return true;
    });
  }

  private killBoss(): void {
    const boss = this.boss!;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.fx.burst(boss.x + Math.cos(a) * 90, boss.y + Math.sin(a) * 70, i % 2 ? '#fde047' : '#ef4444', 22, 700);
    }
    this.fx.text(FIELD.cx, 420, 'MEGA PIZZA DESTROYED!', '#ffd24a', 84, 2);
    this.shake = CONFIG.reducedMotion ? 0 : 8;
    this.score += 3000;
    this.bombs = [];
    this.hairSplat = 0;
    this.sound('slam');
    this.win();
  }

  hud(): MiniHud {
    let part = 0;
    if (this.boss) part = 1 - this.boss.hp / this.boss.maxHp;
    else if (this.total > 0) part = 1 - this.enemies.filter((e) => e.alive).length / this.total;
    return {
      lives: this.lives,
      maxLives: this.maxLives,
      goalLabel: this.wave === 4 ? 'BOSS WAVE' : 'WAVE',
      goalValue: `${this.wave} / 4`,
      progress: this.status === 'won' ? 1 : clamp((this.wave - 1 + part) / 4, 0, 1),
      timeLeft: null,
      score: this.score,
    };
  }

  // ---------------------------------------------------------------- drawing

  drawBackdrop(ctx: CanvasRenderingContext2D): void {
    drawOrbit(ctx, this.reduced ? 0 : this.time, this.reduced ? 0 : FIELD.cx - this.x, !!this.boss, this.enraged);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const t = this.reduced ? 0 : this.time;
    this.drawBackdrop(ctx);
    const danger = this.enemies.some(e => e.alive && this.ey(e) + ENEMY_R > LOSE_LINE - 100);
    ctx.strokeStyle = danger ? '#ff365c' : 'rgba(255, 77, 109, 0.65)';
    ctx.lineWidth = danger ? 8 + Math.sin(t * 13) * 3 : 4;
    ctx.setLineDash([18, 14]);
    ctx.beginPath();
    ctx.moveTo(FIELD.left, LOSE_LINE);
    ctx.lineTo(FIELD.right, LOSE_LINE);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const x of [FIELD.left, FIELD.right]) {
      ctx.fillStyle = '#65edff77';
      ctx.fillRect(x - 3, LOSE_LINE, 6, 267);
    }

    // The dumbbells wear down in three visible stages.
    for (const sh of this.shields) {
      if (sh.hp <= 0) continue;
      ctx.globalAlpha = 1;
      const drewShield = drawSprite(ctx, 'protein/dumbbell', sh.x, 820, 196);
      if (!drewShield) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(sh.x - 60, 812, 120, 16);
        ctx.fillStyle = '#94a3b8';
        for (const side of [-1, 1]) {
          ctx.fillRect(sh.x + side * 60 - 14, 790, 28, 60);
          ctx.fillRect(sh.x + side * 84 - 10, 798, 20, 44);
        }
      }
      if (sh.hp <= 4) {
        ctx.strokeStyle = sh.hp > 2 ? '#f7d57f' : '#ff754e';
        ctx.lineWidth = 4;
        for (const side of sh.hp <= 2 ? [-1, 1] : [-1]) {
          const x = sh.x + side * 50;
          ctx.beginPath();
          ctx.moveTo(x - 7, 780);
          ctx.lineTo(x + 3, 800);
          ctx.lineTo(x - 7, 809);
          ctx.lineTo(x + 4, 831);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#081028';
      ctx.fillRect(sh.x - 61, 868, 122, 14);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i >= sh.hp ? '#403859' : sh.hp <= 2 ? '#ff6558' : '#59e6ff';
        ctx.fillRect(sh.x - 57 + i * 19.5, 871, 16, 8);
      }
    }

    // Junk food armada.
    for (const e of this.enemies) {
      if (!e.alive) continue;
      // Land every row before the first shot can reach it.
      const depth = this.reduced ? 1 : clamp((1.6 - this.intro - .08 * e.row) / .75, 0, 1);
      const approach = 1 - (1 - depth) ** 3;
      const ex = FIELD.cx + (this.ex(e) - FIELD.cx) * approach;
      const ey = 105 + (this.ey(e) - 105) * approach + Math.sin(t * 5 + e.col) * 5;
      if (depth === 0) continue;
      if (e.flash > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(ex, ey, ENEMY_R + 10, 0, Math.PI * 2);
        ctx.fill();
      }
      const art = ENEMY_ART[e.icon];
      const sz = (e.icon === '🍔' ? 104 : 92) * approach;
      if (!art || !drawSprite(ctx, art, ex, ey, sz, { rot: Math.sin(t * 4 + e.row + e.col) * 0.07 })) {
        this.emoji(ctx, e.icon, ex, ey, 66);
      }
      if (e.icon === '🍔' && e.hp === 1) {
        ctx.strokeStyle = '#ffd24a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ex, ey, ENEMY_R + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Mega Pizza Boss (calm vs below-50% rage phase!).
    const boss = this.boss;
    if (boss && boss.hp > 0) {
      const enraged = this.enraged;
      const approach = this.reduced ? 1 : clamp((1.6 - this.intro) / 1.12, .03, 1);
      const scale = .12 + .88 * approach + (this.reduced ? 0 : Math.sin(this.transformLeft * Math.PI / .6) * .22);
      if (enraged) {
        const rageAura = ctx.createRadialGradient(boss.x, boss.y, 40, boss.x, boss.y, 200);
        rageAura.addColorStop(0, 'rgba(255, 90, 20, 0.5)');
        rageAura.addColorStop(1, 'rgba(255, 50, 20, 0)');
        ctx.fillStyle = rageAura;
        ctx.fillRect(boss.x - 200, boss.y - 200, 400, 400);
      }
      if (boss.flash > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, 146, 0, Math.PI * 2);
        ctx.fill();
      }
      const bossArt = enraged ? 'protein/boss-pizza-rage' : 'protein/boss-pizza';
      const drewBoss = drawSprite(ctx, bossArt, boss.x, boss.y, 300 * scale, { rot: this.reduced ? 0 : Math.sin(boss.t * (enraged ? 4 : 2)) * .13 + (1 - approach) * .8 });
      if (!drewBoss) {
        this.emoji(ctx, '🍕', boss.x, boss.y, 220, Math.sin(boss.t * 2) * 0.15);
        this.emoji(ctx, enraged ? '😡' : '😈', boss.x, boss.y + 10, 70);
      }

      // Clean arcade boss health bar.
      ctx.fillStyle = 'rgba(13, 10, 28, 0.85)';
      ctx.beginPath();
      ctx.roundRect(FIELD.cx - 310, 62, 620, 36, 14);
      ctx.fill();
      const hpW = Math.max(12, 608 * clamp(boss.hp / boss.maxHp, 0, 1));
      const barG = ctx.createLinearGradient(FIELD.cx - 304, 0, FIELD.cx + 304, 0);
      barG.addColorStop(0, enraged ? '#ff4d6d' : '#f97316');
      barG.addColorStop(1, '#facc15');
      ctx.fillStyle = barG;
      ctx.beginPath();
      ctx.roundRect(FIELD.cx - 304, 68, hpW, 24, 10);
      ctx.fill();
      ctx.strokeStyle = '#fff7e6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(FIELD.cx - 310, 62, 620, 36, 14);
      ctx.stroke();
      ctx.fillStyle = '#fff8df';
      ctx.font = '30px "Lilita One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(enraged ? 'MEGA PIZZA · ENRAGED!' : 'MEGA PIZZA', FIELD.cx, 37);
    }

    // Incoming bombs, buzzing hair clippers & donut minions.
    for (const b of this.bombs) {
      if (b.goo) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 22);
        ctx.fillStyle = `rgba(250, 204, 21, ${0.24 + pulse * 0.24})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      const art = BOMB_ART[b.icon];
      const sz = b.goo ? 96 : b.hp > 0 ? 82 : b.r * 3.1;
      const rot = b.goo ? Math.sin(this.time * 28) * 0.14 : b.hp > 0 ? this.time * 3.2 : 0;
      if (!art || !drawSprite(ctx, art, b.x, b.y, sz, { rot })) {
        this.emoji(ctx, b.icon, b.x, b.y, b.r * 2.3, rot);
      }
    }

    // Triple-scoop lightning power-ups.
    for (const p of this.powerUps) {
      const pulse = 38 + Math.sin(this.time * 10) * 5;
      const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, pulse + 16);
      glow.addColorStop(0, 'rgba(124, 242, 107, 0.7)');
      glow.addColorStop(1, 'rgba(124, 242, 107, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - 60, p.y - 60, 120, 120);
      if (!drawSprite(ctx, 'protein/powerup-bolt', p.x, p.y, 76, { rot: Math.sin(this.time * 6) * 0.14 })) {
        this.emoji(ctx, '⚡', p.x, p.y, 48);
      }
    }

    // Glowing protein scoop laser bolts.
    for (const s of this.shots) {
      ctx.fillStyle = this.power > 0 ? 'rgba(124, 242, 107, 0.35)' : 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 15, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9db';
      ctx.strokeStyle = this.power > 0 ? '#4ade80' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 8, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Realistic Gym Protein Shaker Bottle!
    const blink = this.invulnerable > 0 && Math.floor(this.time * 12) % 2 === 0;
    ctx.globalAlpha = blink ? 0.4 : 1;
    if (this.power > 0) {
      const aura = ctx.createRadialGradient(this.x, SHAKER_Y, 12, this.x, SHAKER_Y, 96);
      aura.addColorStop(0, 'rgba(124, 242, 107, 0.5)');
      aura.addColorStop(1, 'rgba(124, 242, 107, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(this.x - 100, SHAKER_Y - 100, 200, 200);
    }
    if (this.power > 0) {
      ctx.beginPath();
      ctx.arc(this.x, SHAKER_Y - 9, 82, -Math.PI / 2, -Math.PI / 2 + this.power / this.powerDuration * 2 * Math.PI);
      ctx.lineWidth = 8;
      ctx.strokeStyle = this.power < 1.5 ? '#ffcf69' : '#80ffbb';
      ctx.stroke();
    }
    // Crisp athletic ground shadow / neon base pad under the shaker bottle.
    ctx.fillStyle = this.power > 0 ? 'rgba(124, 242, 107, 0.35)' : 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, SHAKER_Y + 56, 52, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const recoilY = this.muzzle * 9;
    if (this.muzzle > 0.15) {
      const mf = ctx.createRadialGradient(this.x, SHAKER_Y - 88, 4, this.x, SHAKER_Y - 88, 44 * this.muzzle);
      mf.addColorStop(0, '#ffffff');
      mf.addColorStop(0.45, this.power > 0 ? 'rgba(124, 242, 107, 0.85)' : 'rgba(56, 189, 248, 0.85)');
      mf.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = mf;
      ctx.fillRect(this.x - 50, SHAKER_Y - 138, 100, 100);
    }
    const drewShaker = drawSprite(ctx, 'protein/shaker', this.x, SHAKER_Y - 12 + recoilY, 166, { rot: this.tilt });
    if (!drewShaker) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(this.x - 34, SHAKER_Y - 40, 68, 96, 12);
      ctx.fill();
      this.emoji(ctx, '💪', this.x, SHAKER_Y + 12, 28);
    }
    ctx.globalAlpha = 1;

    if (this.hairSplat > 0.01) this.drawHairSplat(ctx);

    if (this.intro > 0) {
      ctx.font = '106px "Lilita One", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(24, 16, 36, 0.94)';
      ctx.lineJoin = 'round';
      const label = this.wave === 4 ? 'BOSS WAVE' : `WAVE ${this.wave}`;
      ctx.strokeText(label, FIELD.cx, 510);
      ctx.fillStyle = '#ffd24a';
      ctx.fillText(label, FIELD.cx, 510);
    }
  }

  /** Snipped hair clippings covering the screen after a buzzer hit; wiggling brushes them off! */
  private drawHairSplat(ctx: CanvasRenderingContext2D): void {
    const k = clamp(this.hairSplat, 0, 1);
    const drift = (1 - k) * 34;
    ctx.save();
    ctx.globalAlpha = Math.min(0.96, k * 1.15);
    if (!drawCover(ctx, 'protein/splat-hair', FIELD.left, 155, FIELD.width, 640, 0, drift)) {
      ctx.fillStyle = '#5c3317';
      for (const [ox, oy, rx, ry] of [
        [-210, -40, 230, 140],
        [200, -10, 250, 150],
        [0, 120, 280, 130],
        [-110, 230, 200, 100],
      ]) {
        ctx.beginPath();
        ctx.ellipse(FIELD.cx + ox, 480 + oy + drift, rx, ry, -0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
