/**
 * Adaptive 2026 soundtrack (Lyria 3.5 looping arcade tracks) + spy-show announcer
 * callouts (Gemini 3.8 Flash TTS). Ducks background music cleanly while the announcer
 * speaks, mutes cleanly during Operation Bird Call, and respects TV mute / gesture lock.
 */

export type MusicTrack = 'lobby' | 'hoops' | 'boba' | 'protein' | 'guinea' | 'homework' | 'vault';
export type VoiceLine =
  | 'intro'
  | 'round1'
  | 'round2'
  | 'round3'
  | 'round4'
  | 'homework'
  | 'round5'
  | 'tumbler'
  | 'try-again'
  | 'wipeout'
  | 'cody'
  | 'vault';

const MUSIC_VOL = 0.34;
const DUCKED_VOL = 0.13;
const VOICE_VOL = 0.92;
const UNDUCK_MS = 300;

interface VolumeRamp {
  audio: HTMLAudioElement;
  raf: number;
  start: number;
  duration: number;
  from: number;
  to: number;
  pauseOnEnd: boolean;
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export class Soundtrack {
  private muted = false;
  private unlocked = false;
  private wantTrack: MusicTrack | null = null;
  private playingTrack: MusicTrack | null = null;
  private music: HTMLAudioElement | null = null;
  private voice: HTMLAudioElement | null = null;
  private pendingVoice: { line: VoiceLine; followUp?: VoiceLine } | null = null;
  private fading: VolumeRamp | null = null;
  private unduck: VolumeRamp | null = null;
  private warmedMusic = new Map<MusicTrack, HTMLAudioElement>();
  private warmedVoice = new Map<VoiceLine, HTMLAudioElement>();

  unlock(): void {
    if (this.unlocked) {
      this.syncMusic();
      return;
    }
    this.unlocked = true;
    this.syncMusic();
    if (this.pendingVoice && !this.muted) {
      const line = this.pendingVoice;
      this.pendingVoice = null;
      this.say(line.line, line.followUp);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.cancelFade();
      this.cancelUnduck();
      this.music?.pause();
      this.stopVoice();
    } else {
      this.syncMusic();
    }
  }

  setTrack(track: MusicTrack | null): void {
    this.cancelFade();
    this.wantTrack = track;
    this.syncMusic();
  }

  /**
   * Smoothly ramp out the active track independently of any new media playback.
   * Immediately clears desired/active track state so gesture unlock() cannot revive it.
   */
  fadeOut(durationMs = 200): void {
    this.cancelFade();
    this.cancelUnduck();
    this.wantTrack = null;
    this.playingTrack = null;
    const audio = this.music;
    this.music = null;
    if (!audio) return;
    if (audio.paused || this.muted || durationMs <= 0 || typeof requestAnimationFrame === 'undefined') {
      audio.pause();
      return;
    }
    const from = audio.volume;
    if (from <= 0.001) {
      audio.pause();
      return;
    }
    const ramp: VolumeRamp = {
      audio,
      raf: 0,
      start: nowMs(),
      duration: durationMs,
      from,
      to: 0,
      pauseOnEnd: true,
    };
    this.fading = ramp;
    const step = () => {
      if (this.fading !== ramp) return;
      const t = Math.min(1, (nowMs() - ramp.start) / ramp.duration);
      ramp.audio.volume = Math.max(0, ramp.from * (1 - t));
      if (t >= 1) {
        this.fading = null;
        ramp.audio.pause();
        return;
      }
      ramp.raf = requestAnimationFrame(step);
    };
    ramp.raf = requestAnimationFrame(step);
  }

  /** Best-effort preload for upcoming audio without autoplaying. Consumed once on use. */
  warm(track?: MusicTrack, voice?: VoiceLine): void {
    if (typeof Audio === 'undefined') return;
    if (track && this.playingTrack !== track && !this.warmedMusic.has(track)) {
      const audio = new Audio(`/audio/2026/music/${track}.mp3`);
      audio.loop = true;
      audio.preload = 'auto';
      audio.onerror = () => {
        if (this.warmedMusic.get(track) === audio) this.warmedMusic.delete(track);
      };
      this.warmedMusic.set(track, audio);
      audio.load?.();
    }
    if (voice && !this.warmedVoice.has(voice)) {
      const audio = new Audio(`/audio/2026/voice/${voice}.mp3`);
      audio.preload = 'auto';
      audio.onerror = () => {
        if (this.warmedVoice.get(voice) === audio) this.warmedVoice.delete(voice);
      };
      this.warmedVoice.set(voice, audio);
      audio.load?.();
    }
  }

  stopVoice(): void {
    const hadVoice = this.voice !== null;
    if (this.voice) {
      this.voice.pause();
      this.voice = null;
    }
    this.pendingVoice = null;
    if (this.music) {
      if (hadVoice && !this.muted && !this.music.paused) this.startUnduck(this.music);
      else {
        this.cancelUnduck();
        this.music.volume = MUSIC_VOL;
      }
    }
  }

  say(line: VoiceLine, followUp?: VoiceLine): void {
    if (typeof Audio === 'undefined' || this.muted) return;
    if (!this.unlocked) {
      this.pendingVoice = { line, followUp };
      return;
    }
    this.cancelUnduck();
    if (this.voice) {
      this.voice.pause();
      this.voice = null;
    }
    this.pendingVoice = null;
    const cached = this.warmedVoice.get(line);
    if (cached) this.warmedVoice.delete(line);
    const audio = cached && !cached.error ? cached : new Audio(`/audio/2026/voice/${line}.mp3`);
    try {
      audio.currentTime = 0;
    } catch {
      // Ignore if media hasn't initialized metadata yet.
    }
    audio.volume = VOICE_VOL;
    this.voice = audio;
    if (this.music) this.music.volume = DUCKED_VOL;
    const restore = () => {
      if (this.voice === audio) {
        this.voice = null;
        if (followUp) {
          this.say(followUp);
          return;
        }
        if (this.music && !this.muted && !this.music.paused) this.startUnduck(this.music);
        else if (this.music) this.music.volume = MUSIC_VOL;
      }
    };
    audio.onended = restore;
    audio.onerror = restore;
    Promise.resolve(audio.play()).catch(restore);
  }

  private cancelFade(): void {
    if (!this.fading) return;
    if (typeof cancelAnimationFrame !== 'undefined' && this.fading.raf) cancelAnimationFrame(this.fading.raf);
    this.fading.audio.pause();
    this.fading = null;
  }

  private cancelUnduck(): void {
    if (!this.unduck) return;
    if (typeof cancelAnimationFrame !== 'undefined' && this.unduck.raf) cancelAnimationFrame(this.unduck.raf);
    this.unduck = null;
  }

  private startUnduck(audio: HTMLAudioElement): void {
    this.cancelUnduck();
    const from = audio.volume;
    if (from >= MUSIC_VOL - 0.005 || typeof requestAnimationFrame === 'undefined') {
      audio.volume = MUSIC_VOL;
      return;
    }
    const ramp: VolumeRamp = {
      audio,
      raf: 0,
      start: nowMs(),
      duration: UNDUCK_MS,
      from,
      to: MUSIC_VOL,
      pauseOnEnd: false,
    };
    this.unduck = ramp;
    const step = () => {
      if (this.unduck !== ramp || this.music !== ramp.audio || this.muted || this.voice) {
        if (this.unduck === ramp) this.unduck = null;
        return;
      }
      const t = Math.min(1, (nowMs() - ramp.start) / ramp.duration);
      ramp.audio.volume = ramp.from + (ramp.to - ramp.from) * t;
      if (t >= 1) {
        this.unduck = null;
        return;
      }
      ramp.raf = requestAnimationFrame(step);
    };
    ramp.raf = requestAnimationFrame(step);
  }

  private syncMusic(): void {
    if (typeof Audio === 'undefined') return;
    if (!this.wantTrack) {
      this.cancelUnduck();
      if (this.music) {
        this.music.pause();
        this.music = null;
        this.playingTrack = null;
      }
      return;
    }
    if (this.playingTrack !== this.wantTrack) {
      this.cancelUnduck();
      this.music?.pause();
      const cached = this.warmedMusic.get(this.wantTrack);
      if (cached) this.warmedMusic.delete(this.wantTrack);
      const audio = cached && !cached.error ? cached : new Audio(`/audio/2026/music/${this.wantTrack}.mp3`);
      audio.loop = true;
      audio.onerror = null;
      audio.volume = this.voice ? DUCKED_VOL : MUSIC_VOL;
      this.music = audio;
      this.playingTrack = this.wantTrack;
    }
    if (!this.muted && this.unlocked && this.music && this.music.paused) {
      this.cancelUnduck();
      this.music.volume = this.voice ? DUCKED_VOL : MUSIC_VOL;
      Promise.resolve(this.music.play()).catch(() => undefined);
    }
  }
}

export const soundtrack = new Soundtrack();
