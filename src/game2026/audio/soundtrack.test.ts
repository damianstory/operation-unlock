import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Soundtrack } from './soundtrack';

class MockAudio {
  static instances: MockAudio[] = [];
  src: string;
  loop = false;
  preload = '';
  volume = 1;
  currentTime = 0;
  paused = true;
  error: { code: number } | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  loadCalls = 0;
  playCalls = 0;
  pauseCalls = 0;
  deferredPlay = false;
  resolvePlay: (() => void) | null = null;
  rejectPlayFn: ((err: Error) => void) | null = null;

  constructor(src: string) {
    this.src = src;
    MockAudio.instances.push(this);
  }

  load(): void {
    this.loadCalls += 1;
  }

  play(): Promise<void> {
    this.playCalls += 1;
    if (this.deferredPlay) {
      return new Promise<void>((resolve, reject) => {
        this.resolvePlay = () => {
          this.paused = false;
          resolve();
        };
        this.rejectPlayFn = reject;
      });
    }
    this.paused = false;
    return Promise.resolve();
  }

  pause(): void {
    this.pauseCalls += 1;
    this.paused = true;
  }
}

describe('Soundtrack', () => {
  const origAudio = globalThis.Audio;
  const origRaf = globalThis.requestAnimationFrame;
  const origCancelRaf = globalThis.cancelAnimationFrame;
  const origPerf = globalThis.performance;

  let now = 0;
  let nextRafId = 1;
  let rafQueue = new Map<number, FrameRequestCallback>();

  function stepFrames(deltaMs: number, steps = 1): void {
    const inc = deltaMs / steps;
    for (let i = 0; i < steps; i++) {
      now += inc;
      const batch = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of batch) cb(now);
    }
  }

  beforeEach(() => {
    MockAudio.instances = [];
    now = 1000;
    nextRafId = 1;
    rafQueue = new Map();
    (globalThis as unknown as { Audio: typeof MockAudio }).Audio = MockAudio;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    }) as typeof requestAnimationFrame;
    globalThis.cancelAnimationFrame = ((id: number) => {
      rafQueue.delete(id);
    }) as typeof cancelAnimationFrame;
    Object.defineProperty(globalThis, 'performance', {
      configurable: true,
      value: { now: () => now },
    });
  });

  afterEach(() => {
    globalThis.Audio = origAudio;
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCancelRaf;
    Object.defineProperty(globalThis, 'performance', { configurable: true, value: origPerf });
  });

  it('queues the bark and mission callout together and plays the callout only once', () => {
    const s = new Soundtrack();
    s.say('cody', 'vault');
    expect(MockAudio.instances).toHaveLength(0);
    s.unlock();
    const [bark] = MockAudio.instances;
    expect(bark.src).toMatch(/voice\/cody\.mp3$/);
    expect(bark.playCalls).toBe(1);
    bark.onended?.();
    bark.onerror?.();
    s.unlock();
    expect(MockAudio.instances).toHaveLength(2);
    expect(MockAudio.instances[1].src).toMatch(/voice\/vault\.mp3$/);
    expect(MockAudio.instances[1].playCalls).toBe(1);
  });

  it('cancels the follow-up message when muted during the bark', () => {
    const s = new Soundtrack();
    s.unlock();
    s.say('cody', 'vault');
    s.setMuted(true);
    MockAudio.instances[0].onended?.();
    expect(MockAudio.instances).toHaveLength(1);
  });

  it('fades out lobby music independently and prevents unlock() from reviving it', () => {
    const s = new Soundtrack();
    s.unlock();
    s.setTrack('lobby');
    const lobby = MockAudio.instances[0];
    expect(lobby.paused).toBe(false);
    expect(lobby.volume).toBeCloseTo(0.34, 4);

    s.fadeOut(200);
    // Repeated unlock gestures during the movie must not restart lobby music.
    s.unlock();
    expect(MockAudio.instances).toHaveLength(1);

    stepFrames(100, 1);
    expect(lobby.volume).toBeCloseTo(0.17, 2);
    expect(lobby.paused).toBe(false);

    stepFrames(100, 1);
    expect(lobby.volume).toBe(0);
    expect(lobby.paused).toBe(true);
    expect(rafQueue.size).toBe(0);
  });

  it('cancels fade immediately on mute or immediate track replacement', () => {
    const s = new Soundtrack();
    s.unlock();
    s.setTrack('lobby');
    const lobby = MockAudio.instances[0];

    s.fadeOut(200);
    s.setMuted(true);
    expect(lobby.paused).toBe(true);
    expect(rafQueue.size).toBe(0);

    s.setMuted(false);
    s.setTrack('lobby');
    const lobby2 = MockAudio.instances[1];
    s.fadeOut(200);
    s.setTrack('hoops');
    expect(lobby2.paused).toBe(true);
    const hoops = MockAudio.instances[2];
    expect(hoops.src).toContain('/music/hoops.mp3');
    expect(hoops.paused).toBe(false);
  });

  it('consumes warmed music and voice once, and falls back cold if warmup errored', () => {
    const s = new Soundtrack();
    s.unlock();
    s.warm('hoops', 'round1');
    const warmedHoops = MockAudio.instances[0];
    const warmedVoice = MockAudio.instances[1];
    expect(warmedHoops.loadCalls).toBe(1);
    expect(warmedVoice.loadCalls).toBe(1);
    expect(warmedHoops.playCalls).toBe(0);
    expect(warmedVoice.playCalls).toBe(0);

    // Duplicate warm calls do not create duplicate loads.
    s.warm('hoops', 'round1');
    expect(MockAudio.instances).toHaveLength(2);

    // First use consumes the warmed elements.
    s.setTrack('hoops');
    s.say('round1');
    expect(warmedHoops.playCalls).toBe(1);
    expect(warmedVoice.playCalls).toBe(1);

    // StrictMode-style second say('round1') allocates a fresh cold element.
    s.say('round1');
    expect(MockAudio.instances).toHaveLength(3);
    expect(MockAudio.instances[2].playCalls).toBe(1);

    // Failed warmed entry is discarded and falls back cold.
    s.warm('boba', 'round2');
    const badBoba = MockAudio.instances[3];
    const badVoice = MockAudio.instances[4];
    badBoba.error = { code: 4 };
    badBoba.onerror?.();
    badVoice.error = { code: 4 };
    badVoice.onerror?.();
    s.setTrack('boba');
    s.say('round2');
    expect(badBoba.playCalls).toBe(0);
    expect(badVoice.playCalls).toBe(0);
    expect(MockAudio.instances).toHaveLength(7);
  });

  it('ignores late rejection of a replaced voice and cancels un-duck on mute or track switch', async () => {
    const s = new Soundtrack();
    s.unlock();
    s.setTrack('hoops');
    const hoops = MockAudio.instances[0];

    // Warm a voice whose play() stays pending so it can reject after being replaced.
    s.warm(undefined, 'round1');
    const v1 = MockAudio.instances[1];
    v1.deferredPlay = true;
    s.say('round1');
    expect(hoops.volume).toBeCloseTo(0.13, 4);

    // Replace v1 with v2 while v1 is still pending, then reject v1 late.
    s.say('round2');
    const v2 = MockAudio.instances[2];
    expect(v1.paused).toBe(true);
    expect(hoops.volume).toBeCloseTo(0.13, 4);

    v1.rejectPlayFn?.(new Error('AbortError'));
    await Promise.resolve();
    await Promise.resolve();
    // Replaced voice's late rejection must NOT start un-ducking while v2 is active.
    expect(hoops.volume).toBeCloseTo(0.13, 4);
    expect(rafQueue.size).toBe(0);

    // Ending v2 starts the un-duck ramp; muting mid-ramp cancels it cleanly.
    v2.onended?.();
    stepFrames(150, 1);
    expect(hoops.volume).toBeGreaterThan(0.2);
    expect(hoops.volume).toBeLessThan(0.34);
    s.setMuted(true);
    expect(rafQueue.size).toBe(0);
    expect(hoops.paused).toBe(true);

    // Unmuting restores hoops cleanly; switching tracks mid-un-duck cancels the old ramp.
    s.setMuted(false);
    s.say('tumbler');
    const v3 = MockAudio.instances[3];
    v3.onended?.();
    stepFrames(100, 1);
    expect(rafQueue.size).toBe(1);
    s.setTrack('boba');
    const boba = MockAudio.instances[4];
    expect(rafQueue.size).toBe(0);
    expect(hoops.paused).toBe(true);
    expect(boba.volume).toBeCloseTo(0.34, 4);

    // Active voice's own rejection restores volume smoothly via un-duck.
    s.warm(undefined, 'try-again');
    const v4 = MockAudio.instances[5];
    v4.deferredPlay = true;
    s.say('try-again');
    expect(boba.volume).toBeCloseTo(0.13, 4);
    v4.rejectPlayFn?.(new Error('NotAllowedError'));
    await Promise.resolve();
    await Promise.resolve();
    stepFrames(300, 2);
    expect(boba.volume).toBeCloseTo(0.34, 4);
  });
});
