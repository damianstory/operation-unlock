import { Howl, Howler } from 'howler';
import { useCallback, useEffect, useRef } from 'react';

// Storage key for mute preference
const MUTE_STORAGE_KEY = 'operation-unlock-muted';

// Sound effect definitions (using WAV for browser compatibility)
const SFX_CONFIG = {
  chomp: { src: '/audio/sfx/chomp.wav', volume: 0.4 },
  powerup: { src: '/audio/sfx/powerup.wav', volume: 0.5 },
  hit: { src: '/audio/sfx/hit.wav', volume: 0.5 },
  victory: { src: '/audio/sfx/victory.wav', volume: 0.6 },
  defeat: { src: '/audio/sfx/defeat.wav', volume: 0.5 },
  countdown: { src: '/audio/sfx/countdown.wav', volume: 0.3 },
  enemyKill: { src: '/audio/sfx/enemy-kill.mp3', volume: 0.6 },
  finalVictory: { src: '/audio/sfx/final-victory.mp3', volume: 0.7 },
} as const;

// Background music config
const MUSIC_CONFIG = {
  gameplay: { src: '/audio/music/gameplay.mp3', volume: 0.3, loop: true },
} as const;

export type SoundEffect = keyof typeof SFX_CONFIG;
export type MusicTrack = keyof typeof MUSIC_CONFIG;

// Singleton sound instances (created once, reused)
let sfxInstances: Record<SoundEffect, Howl> | null = null;
let musicInstances: Record<MusicTrack, Howl> | null = null;
let isInitialized = false;

// Initialize all sounds
function initializeSounds() {
  if (isInitialized) return;

  // Check mute preference
  const isMuted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  Howler.mute(isMuted);

  // Create SFX instances
  sfxInstances = {} as Record<SoundEffect, Howl>;
  for (const [key, config] of Object.entries(SFX_CONFIG)) {
    sfxInstances[key as SoundEffect] = new Howl({
      src: [config.src],
      volume: config.volume,
      preload: true,
      onloaderror: (_id, err) => {
        console.warn(`[Audio] Failed to load ${key}:`, err);
      },
    });
  }

  // Create music instances
  musicInstances = {} as Record<MusicTrack, Howl>;
  for (const [key, config] of Object.entries(MUSIC_CONFIG)) {
    musicInstances[key as MusicTrack] = new Howl({
      src: [config.src],
      volume: config.volume,
      loop: config.loop,
      preload: true,
      onloaderror: (_id, err) => {
        console.warn(`[Audio] Failed to load ${key}:`, err);
      },
    });
  }

  isInitialized = true;
}

/**
 * Audio hook for game sounds and music
 */
export function useAudio() {
  const currentMusicRef = useRef<MusicTrack | null>(null);

  // Initialize on first use
  useEffect(() => {
    initializeSounds();
  }, []);

  // Play a sound effect
  const playSound = useCallback((sound: SoundEffect) => {
    if (!sfxInstances) {
      initializeSounds();
    }
    sfxInstances?.[sound]?.play();
  }, []);

  // Start background music
  const startMusic = useCallback((track: MusicTrack = 'gameplay') => {
    if (!musicInstances) {
      initializeSounds();
    }

    // Stop any current music first
    if (currentMusicRef.current && musicInstances) {
      musicInstances[currentMusicRef.current].stop();
    }

    musicInstances?.[track]?.play();
    currentMusicRef.current = track;
  }, []);

  // Stop background music
  const stopMusic = useCallback(() => {
    if (currentMusicRef.current && musicInstances) {
      musicInstances[currentMusicRef.current].stop();
      currentMusicRef.current = null;
    }
  }, []);

  // Check if muted
  const isMuted = useCallback(() => {
    return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  }, []);

  // Toggle mute state
  const toggleMute = useCallback(() => {
    const newMuted = !isMuted();
    localStorage.setItem(MUTE_STORAGE_KEY, String(newMuted));
    Howler.mute(newMuted);
    return newMuted;
  }, [isMuted]);

  // Set mute state directly
  const setMuted = useCallback((muted: boolean) => {
    localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    Howler.mute(muted);
  }, []);

  return {
    playSound,
    startMusic,
    stopMusic,
    isMuted,
    toggleMute,
    setMuted,
  };
}

/**
 * Standalone function to play sounds (for use outside React components)
 */
export function playGameSound(sound: SoundEffect) {
  if (!sfxInstances) {
    initializeSounds();
  }
  sfxInstances?.[sound]?.play();
}
