/** Sparks, rings, confetti and floating words. One flat list, capped, drawn on a canvas. */

interface Particle {
  kind: 'spark' | 'confetti' | 'ring' | 'text';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  gravity: number;
  text?: string;
}

const CONFETTI = ['#ff4d6d', '#ffd24a', '#4ade80', '#38bdf8', '#f8fafc', '#c084fc', '#fb923c'];
const MAX = 1100;

export class Particles {
  private list: Particle[] = [];

  get active() { return this.list.length > 0; }

  private add(p: Particle): void {
    if (this.list.length < MAX) this.list.push(p);
  }

  burst(x: number, y: number, color: string, count = 10, speed = 320): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      const life = 0.35 + Math.random() * 0.35;
      this.add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, size: 3 + Math.random() * 4, color, rot: 0, vr: 0, gravity: 500 });
    }
  }

  ring(x: number, y: number, color: string, size = 60): void {
    this.add({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.4, max: 0.4, size, color, rot: 0, vr: 0, gravity: 0 });
  }

  /** A puff that follows a ball (fire or sparkle trail). */
  trail(x: number, y: number, color: string): void {
    const life = 0.3 + Math.random() * 0.2;
    this.add({ kind: 'spark', x: x + (Math.random() - 0.5) * 12, y: y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life, max: life, size: 5 + Math.random() * 6, color, rot: 0, vr: 0, gravity: -80 });
  }

  /** Confetti cannon. `angle` points where it shoots (radians, -PI/2 = up). */
  confetti(x: number, y: number, count = 60, angle = -Math.PI / 2, spread = Math.PI, speed = 900): void {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.3 + Math.random() * 0.7);
      const life = 1.6 + Math.random() * 1.6;
      this.add({
        kind: 'confetti',
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life,
        max: life,
        size: 8 + Math.random() * 10,
        color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 14,
        gravity: 700,
      });
    }
  }

  text(x: number, y: number, text: string, color = '#ffffff', size = 44, life = 1.2): void {
    this.add({ kind: 'text', x, y, vx: 0, vy: -70, life, max: life, size, color, rot: 0, vr: 0, gravity: 0, text });
  }

  update(dt: number): void {
    const list = this.list;
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      if (p.kind === 'confetti') {
        // Air drag makes confetti flutter down.
        p.vx *= 1 - dt * 1.4;
        p.vy = Math.min(p.vy, 420);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      list[w++] = p;
    }
    list.length = w;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.list) {
      const k = p.life / p.max;
      if (p.kind === 'spark') {
        ctx.globalAlpha = k;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = k;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6 * k + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.2 - k), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.globalAlpha = Math.min(1, k * 3);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, (-p.size / 4) * Math.cos(p.rot * 2), p.size, p.size / 2);
        ctx.restore();
      } else if (p.text) {
        const pop = Math.min(1, (p.max - p.life) * 8);
        ctx.globalAlpha = Math.min(1, k * 2.5);
        ctx.font = `${Math.round(p.size * (0.6 + 0.4 * pop))}px "Lilita One", "Arial Black", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(4, p.size / 7);
        ctx.strokeStyle = 'rgba(30, 8, 20, 0.9)';
        ctx.lineJoin = 'round';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }

  clear(): void {
    this.list.length = 0;
  }
}
