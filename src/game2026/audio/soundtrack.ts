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
  | 'vault';

const MUSIC_VOL = 0.34;
const DUCKED_VOL = 0.13;
const VOICE_VOL = 0.92;

class Soundtrack {
  private muted = false;
  private unlocked = false;
  private wantTrack: MusicTrack | null = null;
  private playingTrack: MusicTrack | null = null;
  private music: HTMLAudioElement | null = null;
  private voice: HTMLAudioElement | null = null;
  private pendingVoice: VoiceLine | null = null;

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
      this.say(line);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.music?.pause();
      this.stopVoice();
    } else {
      this.syncMusic();
    }
  }

  setTrack(track: MusicTrack | null): void {
    this.wantTrack = track;
    this.syncMusic();
  }

  stopVoice(): void {
    if (this.voice) {
      this.voice.pause();
      this.voice = null;
    }
    this.pendingVoice = null;
    if (this.music) this.music.volume = MUSIC_VOL;
  }

  say(line: VoiceLine): void {
    if (typeof Audio === 'undefined' || this.muted) return;
    if (!this.unlocked) {
      this.pendingVoice = line;
      return;
    }
    this.stopVoice();
    const audio = new Audio(`/audio/2026/voice/${line}.mp3`);
    audio.volume = VOICE_VOL;
    this.voice = audio;
    if (this.music) this.music.volume = DUCKED_VOL;
    const restore = () => {
      if (this.voice === audio) {
        this.voice = null;
        if (this.music) this.music.volume = MUSIC_VOL;
      }
    };
    audio.onended = restore;
    audio.onerror = restore;
    audio.play().catch(restore);
  }

  private syncMusic(): void {
    if (typeof Audio === 'undefined') return;
    if (!this.wantTrack) {
      if (this.music) {
        this.music.pause();
        this.music = null;
        this.playingTrack = null;
      }
      return;
    }
    if (this.playingTrack !== this.wantTrack) {
      this.music?.pause();
      const audio = new Audio(`/audio/2026/music/${this.wantTrack}.mp3`);
      audio.loop = true;
      audio.volume = this.voice ? DUCKED_VOL : MUSIC_VOL;
      this.music = audio;
      this.playingTrack = this.wantTrack;
    }
    if (!this.muted && this.unlocked && this.music && this.music.paused) {
      this.music.volume = this.voice ? DUCKED_VOL : MUSIC_VOL;
      this.music.play().catch(() => undefined);
    }
  }
}

export const soundtrack = new Soundtrack();
