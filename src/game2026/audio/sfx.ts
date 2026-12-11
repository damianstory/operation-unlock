/**
 * All sound is made with the Web Audio API. There are no audio files.
 * To change a sound in Pass 2: edit its method here, or swap the body for an <audio> clip.
 *
 * Browsers start audio only after a click or key press ON THE TV PAGE.
 * `locked()` is true until that happens; the TV shows a "click once for sound" badge.
 */

// Rising scale for peg combos (C major pentatonic, two and a half octaves).
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private noiseBuf: AudioBuffer | null = null;
  private drum: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;

  /** Call from a click / key handler. Safe to call many times. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        const comp = this.ctx.createDynamicsCompressor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.8;
        this.master.connect(comp).connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      // No audio on this device. The game still works.
    }
  }

  locked(): boolean {
    return !this.ctx || this.ctx.state !== 'running';
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
    if (muted) this.stopLoops();
  }

  /** Stop looping sounds (drumroll). Called on mute, screen change and unmount. */
  stopLoops(): void {
    this.drumrollStop();
  }

  // ------------------------------------------------------------ building blocks

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.master };
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, opts: { to?: number; delay?: number; attack?: number } = {}): void {
    const a = this.ready();
    if (!a) return;
    const t0 = a.ctx.currentTime + (opts.delay ?? 0);
    const osc = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (opts.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(a.out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuf) {
      this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuf;
  }

  private hiss(dur: number, vol: number, f0: number, f1: number, opts: { delay?: number; q?: number; type?: BiquadFilterType; attack?: number } = {}): void {
    const a = this.ready();
    if (!a) return;
    const t0 = a.ctx.currentTime + (opts.delay ?? 0);
    const src = a.ctx.createBufferSource();
    src.buffer = this.noise(a.ctx);
    src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.Q.value = opts.q ?? 1;
    filter.frequency.setValueAtTime(f0, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (opts.attack ?? 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(a.out);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
  }

  private note(semitone: number, base = 523.25): number {
    return base * Math.pow(2, semitone / 12);
  }

  // ------------------------------------------------------------ game sounds

  /** Peg hit. The pitch climbs with the combo, like classic peg games. */
  peg(combo: number): void {
    const f = this.note(SCALE[Math.min(combo - 1, SCALE.length - 1)] ?? 0);
    this.tone(f, 0.22, 'triangle', 0.22);
    this.tone(f * 2, 0.12, 'sine', 0.08);
  }

  vault(): void {
    this.tone(880, 0.5, 'triangle', 0.22);
    this.tone(1320, 0.6, 'sine', 0.16, { delay: 0.03 });
    this.tone(1760, 0.7, 'sine', 0.1, { delay: 0.06 });
  }

  bumper(): void {
    this.tone(180, 0.16, 'square', 0.14, { to: 90 });
  }

  pearl(): void {
    this.pop();
  }

  spring(): void {
    this.tone(220, 0.28, 'sine', 0.25, { to: 880 });
  }

  wall(): void {
    this.tone(140, 0.06, 'sine', 0.08, { to: 80 });
  }

  fire(): void {
    this.tone(320, 0.18, 'sawtooth', 0.12, { to: 90 });
    this.hiss(0.14, 0.12, 1800, 500);
  }

  swish(): void {
    this.hiss(0.34, 0.3, 5200, 900, { q: 0.8 });
    this.tone(660, 0.18, 'sine', 0.12, { delay: 0.12 });
    this.tone(990, 0.3, 'sine', 0.12, { delay: 0.2 });
  }

  rim(): void {
    this.tone(520, 0.12, 'square', 0.08, { to: 380 });
  }

  /** Cute guinea pig "wheek". */
  squeak(): void {
    this.tone(1400, 0.12, 'sine', 0.2, { to: 2600 });
    this.tone(1700, 0.14, 'sine', 0.2, { to: 3000, delay: 0.14 });
  }

  pop(): void {
    this.tone(300, 0.09, 'sine', 0.28, { to: 1100 });
  }

  slam(): void {
    this.tone(260, 0.32, 'sawtooth', 0.2, { to: 50 });
    this.hiss(0.3, 0.2, 2400, 200, { type: 'lowpass' });
  }

  flip(): void {
    for (let i = 0; i < 5; i++) this.tone(this.note([0, 4, 7, 12, 16][i], 784), 0.14, 'sine', 0.12, { delay: i * 0.045 });
  }

  maxGains(): void {
    this.tone(196, 0.14, 'square', 0.14);
    this.tone(294, 0.14, 'square', 0.14, { delay: 0.1 });
    this.tone(392, 0.3, 'square', 0.14, { delay: 0.2 });
  }

  slowmo(): void {
    this.tone(900, 0.7, 'sine', 0.16, { to: 180 });
  }

  extraBall(): void {
    this.tone(784, 0.1, 'square', 0.12);
    this.tone(1175, 0.24, 'square', 0.12, { delay: 0.1 });
  }

  bossHit(): void {
    this.tone(110, 0.5, 'sawtooth', 0.22, { to: 55 });
    this.tone(660, 0.4, 'triangle', 0.14);
    this.hiss(0.25, 0.18, 900, 200, { type: 'lowpass' });
  }

  ballLost(): void {
    this.tone(330, 0.3, 'sine', 0.1, { to: 150 });
  }

  /** Crowd cheer: a swell of filtered noise. */
  cheer(big = false): void {
    const dur = big ? 2.2 : 1.1;
    this.hiss(dur, big ? 0.3 : 0.2, 900, 2600, { q: 0.4, attack: dur * 0.35 });
    this.hiss(dur, big ? 0.18 : 0.1, 2500, 5000, { q: 0.6, attack: dur * 0.5 });
  }

  refill(): void {
    [0, 4, 7, 12, 16].forEach((s, i) => this.tone(this.note(s), 0.2, 'square', 0.1, { delay: i * 0.08 }));
    this.cheer();
  }

  fanfare(): void {
    const seq: [number, number, number][] = [
      [0, 0, 0.16],
      [0, 0.16, 0.16],
      [0, 0.32, 0.16],
      [4, 0.48, 0.4],
      [2, 0.9, 0.16],
      [4, 1.06, 0.16],
      [7, 1.24, 0.9],
    ];
    for (const [s, delay, dur] of seq) {
      this.tone(this.note(s), dur, 'square', 0.12, { delay });
      this.tone(this.note(s - 12), dur, 'triangle', 0.14, { delay });
      this.tone(this.note(s + 7), dur, 'sine', 0.06, { delay });
    }
    this.cheer(true);
  }

  tick(): void {
    this.tone(1200, 0.03, 'square', 0.05);
  }

  /** A vault tumbler locks in. */
  lock(): void {
    this.tone(90, 0.3, 'square', 0.22, { to: 45 });
    this.tone(1568, 0.5, 'triangle', 0.14, { delay: 0.02 });
    this.hiss(0.1, 0.2, 3000, 800);
  }

  correct(): void {
    this.tone(784, 0.12, 'triangle', 0.18);
    this.tone(1047, 0.3, 'triangle', 0.18, { delay: 0.1 });
  }

  nope(): void {
    this.tone(220, 0.18, 'sawtooth', 0.1, { to: 160 });
  }

  join(): void {
    this.tone(660, 0.1, 'sine', 0.16);
    this.tone(880, 0.2, 'sine', 0.16, { delay: 0.09 });
  }

  whoosh(): void {
    this.hiss(0.5, 0.18, 300, 3000, { q: 0.7, attack: 0.3 });
  }

  // ------------------------------------------------------------ mini-game sounds

  shoot(): void {
    this.tone(880, 0.12, 'square', 0.1, { to: 220 });
  }

  hit(): void {
    this.tone(300, 0.1, 'square', 0.14, { to: 700 });
    this.hiss(0.08, 0.12, 2400, 900);
  }

  hurt(): void {
    this.tone(220, 0.35, 'sawtooth', 0.2, { to: 70 });
    this.hiss(0.2, 0.18, 800, 150, { type: 'lowpass' });
  }

  jump(): void {
    this.tone(330, 0.16, 'sine', 0.2, { to: 760 });
  }

  coin(combo = 1): void {
    const f = this.note(SCALE[Math.min(Math.max(combo, 1) - 1, SCALE.length - 1)] ?? 0, 659.25);
    this.tone(f, 0.08, 'square', 0.1);
    this.tone(f * 1.5, 0.18, 'square', 0.1, { delay: 0.07 });
  }

  buzzer(): void {
    this.tone(155, 0.7, 'sawtooth', 0.2);
    this.tone(163, 0.7, 'square', 0.12);
  }

  /** A new wave or level starts. */
  wave(): void {
    [0, 5, 9].forEach((s, i) => this.tone(this.note(s, 392), 0.16, 'triangle', 0.16, { delay: i * 0.09 }));
  }

  /** Countdown beeps: 3, 2, 1 ... */
  beep(): void {
    this.tone(660, 0.14, 'square', 0.12);
  }

  go(): void {
    this.tone(1320, 0.4, 'square', 0.14);
  }

  /** Round lost. Sad, but short. */
  fail(): void {
    [7, 4, 2, 0].forEach((s, i) => this.tone(this.note(s, 261.63), 0.26, 'triangle', 0.18, { delay: i * 0.2 }));
  }

  /** Rising drumroll for the clutch moment. Loops until drumrollStop(). */
  drumrollStart(): void {
    const a = this.ready();
    if (!a || this.drum) return;
    const src = a.ctx.createBufferSource();
    src.buffer = this.noise(a.ctx);
    src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, a.ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(700, a.ctx.currentTime + 1.4);
    const gain = a.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, a.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.5, a.ctx.currentTime + 1.2);
    // A fast tremolo turns the noise into drum strokes.
    const lfo = a.ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 26;
    const trem = a.ctx.createGain();
    trem.gain.value = 0.5;
    const lfoGain = a.ctx.createGain();
    lfoGain.gain.value = 0.5;
    lfo.connect(lfoGain).connect(trem.gain);
    src.connect(filter).connect(trem).connect(gain).connect(a.out);
    src.start();
    lfo.start();
    this.drum = { src, gain, lfo };
  }

  drumrollStop(): void {
    if (!this.drum || !this.ctx) return;
    const { src, gain, lfo } = this.drum;
    this.drum = null;
    const t = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0.0001, t, 0.03);
    src.stop(t + 0.15);
    lfo.stop(t + 0.15);
  }
}

/** One shared sound engine for the TV page. */
export const sfx = new Sfx();
