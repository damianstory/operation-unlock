import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';

interface Props {
  active: boolean;
  muted: boolean;
  captions: boolean;
  onWarmNext?(): void;
  onRecoveringChange?(recovering: boolean): void;
  onReturnToLobby(): void;
  onDone(): void;
}

export interface OpeningHandle {
  play(): void;
  stop(): void;
}

type UiState = 'playing' | 'loading' | 'retry' | 'failed';

const LOADING_STALL_MS = 2000;
const RETRY_STALL_MS = 6500;
const WARM_AT_SECONDS = 20;
const WARM_BUFFER_RUNWAY_SECONDS = 6;

function hasBufferedRunway(video: HTMLVideoElement, cur: number): boolean {
  if (video.readyState < 3) return false;
  const { buffered, duration } = video;
  for (let i = 0; i < buffered.length; i++) {
    if (buffered.start(i) <= cur + 0.1 && buffered.end(i) >= cur) {
      const end = buffered.end(i);
      return end - cur >= WARM_BUFFER_RUNWAY_SECONDS || (Number.isFinite(duration) && end >= duration - 0.5);
    }
  }
  return false;
}

/** Preload in a fresh lobby. Only the host gesture starts playback, never a roster update. */
export const OpeningFilm = forwardRef<OpeningHandle, Props>(function OpeningFilm(
  { active, muted, captions, onWarmNext, onRecoveringChange, onReturnToLobby, onDone },
  ref,
) {
  const film = useRef<HTMLVideoElement>(null);
  const [ui, setUi] = useState<UiState>('playing');
  const uiRef = useRef<UiState>('playing');
  const activeRef = useRef(active);
  activeRef.current = active;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const captionsRef = useRef(captions);
  captionsRef.current = captions;
  const propsRef = useRef({ onWarmNext, onRecoveringChange, onReturnToLobby, onDone });
  propsRef.current = { onWarmNext, onRecoveringChange, onReturnToLobby, onDone };

  const attemptRef = useRef(0);
  const failedAttemptRef = useRef<{ id: number; terminal: boolean } | null>(null);
  const failuresRef = useRef(0);
  const autoplayPromptedRef = useRef(false);
  const stoppedRef = useRef(true);
  const reloadingRef = useRef(false);
  const pauseRecoveredRef = useRef(false);
  const warmedRef = useRef(false);
  const recoveringRef = useRef(false);
  const lastObservedTimeRef = useRef(0);
  const lastGoodPosRef = useRef(0);
  const lastProgressAtRef = useRef(0);
  const pendingSeekRef = useRef<{ attempt: number; time: number } | null>(null);

  const setUiState = useCallback((next: UiState) => {
    uiRef.current = next;
    setUi(next);
  }, []);

  const setRecovering = useCallback((next: boolean) => {
    if (recoveringRef.current === next) return;
    recoveringRef.current = next;
    propsRef.current.onRecoveringChange?.(next);
  }, []);

  const syncTrackMode = useCallback((isActive: boolean, showCaptions: boolean) => {
    const track = film.current?.textTracks?.[0];
    if (!track) return;
    track.mode = isActive ? (showCaptions ? 'showing' : 'hidden') : 'disabled';
  }, []);

  const markProgress = useCallback(
    (video: HTMLVideoElement, cur: number) => {
      lastObservedTimeRef.current = cur;
      lastGoodPosRef.current = cur;
      lastProgressAtRef.current = performance.now();
      pauseRecoveredRef.current = false;
      // Rearm failure reporting after genuine resumed progress so a later stall/error still recovers.
      failedAttemptRef.current = null;
      if (uiRef.current !== 'playing') setUiState('playing');
      setRecovering(false);
      if (!warmedRef.current && cur >= WARM_AT_SECONDS && hasBufferedRunway(video, cur)) {
        warmedRef.current = true;
        propsRef.current.onWarmNext?.();
      }
    },
    [setRecovering, setUiState],
  );

  const failAttempt = useCallback(
    (attemptId: number, opts: { terminal?: boolean; autoplay?: boolean } = {}) => {
      if (stoppedRef.current || !activeRef.current) return;
      if (attemptId !== attemptRef.current) return;
      const terminal = Boolean(opts.terminal);
      const prev = failedAttemptRef.current;
      if (prev && prev.id === attemptId) {
        // Allow a terminal decode/source error to upgrade an existing non-terminal failure without double-counting.
        if (terminal && !prev.terminal) {
          prev.terminal = true;
          setUiState('failed');
          setRecovering(true);
        }
        return;
      }
      failedAttemptRef.current = { id: attemptId, terminal };
      if (opts.autoplay && !autoplayPromptedRef.current) {
        autoplayPromptedRef.current = true;
      } else {
        failuresRef.current += 1;
      }
      const escalated = terminal || failuresRef.current >= 2;
      setUiState(escalated ? 'failed' : 'retry');
      setRecovering(true);
    },
    [setRecovering, setUiState],
  );

  const startAttempt = useCallback(
    (opts: { reload: boolean; preservePosition: boolean; resetPauseGuard: boolean }) => {
      const video = film.current;
      if (!video) return;
      const attemptId = ++attemptRef.current;
      stoppedRef.current = false;
      activeRef.current = true;
      failedAttemptRef.current = null;
      if (opts.resetPauseGuard) pauseRecoveredRef.current = false;
      lastProgressAtRef.current = performance.now();
      setUiState('playing');

      if (!opts.preservePosition) {
        lastGoodPosRef.current = 0;
        lastObservedTimeRef.current = 0;
        pendingSeekRef.current = null;
        if (opts.reload || video.error) {
          reloadingRef.current = true;
          try {
            video.load();
          } finally {
            reloadingRef.current = false;
          }
        } else if (video.currentTime > 0) {
          try {
            video.currentTime = 0;
          } catch {
            // Ignore seek failure before metadata is ready.
          }
        }
      } else if (opts.reload || video.error) {
        const savedPos =
          Number.isFinite(video.currentTime) && video.currentTime > 0 ? video.currentTime : lastGoodPosRef.current;
        if (savedPos > 0) lastGoodPosRef.current = savedPos;
        pendingSeekRef.current = lastGoodPosRef.current > 0 ? { attempt: attemptId, time: lastGoodPosRef.current } : null;
        lastObservedTimeRef.current = lastGoodPosRef.current;
        reloadingRef.current = true;
        try {
          video.load();
        } finally {
          reloadingRef.current = false;
        }
      } else {
        lastObservedTimeRef.current = Number.isFinite(video.currentTime) ? video.currentTime : lastGoodPosRef.current;
      }

      video.muted = mutedRef.current;
      syncTrackMode(true, captionsRef.current);

      const maybePlay = video.play();
      if (maybePlay && typeof maybePlay.catch === 'function') {
        void maybePlay.catch((err: unknown) => {
          if (stoppedRef.current || attemptId !== attemptRef.current) return;
          const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
          if (name === 'AbortError') return;
          failAttempt(attemptId, { autoplay: name === 'NotAllowedError' });
        });
      }
    },
    [failAttempt, setUiState, syncTrackMode],
  );

  const stopInternal = useCallback(() => {
    stoppedRef.current = true;
    activeRef.current = false;
    attemptRef.current += 1;
    pendingSeekRef.current = null;
    setRecovering(false);
    const video = film.current;
    if (video) {
      video.pause();
      syncTrackMode(false, false);
    }
  }, [setRecovering, syncTrackMode]);

  useImperativeHandle(
    ref,
    () => ({
      play() {
        const video = film.current;
        // Reset all per-screening state synchronously so Return -> fresh Start always begins at 0.
        failuresRef.current = 0;
        failedAttemptRef.current = null;
        autoplayPromptedRef.current = false;
        warmedRef.current = false;
        lastGoodPosRef.current = 0;
        lastObservedTimeRef.current = 0;
        pendingSeekRef.current = null;
        setRecovering(false);
        const needsReload = Boolean(video?.error) || (video ? video.readyState === 0 : false);
        // Both calls need the original Start gesture. Keep the stage fullscreen into round one.
        startAttempt({ reload: needsReload, preservePosition: false, resetPauseGuard: true });
        if (document.fullscreenEnabled && !document.fullscreenElement) {
          void document.documentElement.requestFullscreen().catch(() => {
            // Embedded browsers can still use the full, letterboxed game stage.
          });
        }
      },
      stop() {
        stopInternal();
      },
    }),
    [setRecovering, startAttempt, stopInternal],
  );

  useEffect(() => {
    const video = film.current;
    if (video) video.muted = muted;
    syncTrackMode(active, captions);
  }, [active, muted, captions, syncTrackMode]);

  useEffect(() => {
    if (!active) {
      stoppedRef.current = true;
      setRecovering(false);
      setUiState('playing');
      return;
    }
    const tick = window.setInterval(() => {
      const video = film.current;
      if (!video || stoppedRef.current || !activeRef.current) return;
      if (video.ended || uiRef.current === 'retry' || uiRef.current === 'failed') return;
      if (document.visibilityState !== 'visible') {
        lastProgressAtRef.current = performance.now();
        return;
      }
      const now = performance.now();
      const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      if (cur > lastObservedTimeRef.current + 0.01) {
        markProgress(video, cur);
        return;
      }
      const stalledFor = now - lastProgressAtRef.current;
      if (stalledFor >= RETRY_STALL_MS) {
        failAttempt(attemptRef.current, { terminal: false });
      } else if (stalledFor >= LOADING_STALL_MS && uiRef.current === 'playing') {
        setUiState('loading');
        setRecovering(true);
      }
    }, 500);
    return () => window.clearInterval(tick);
  }, [active, failAttempt, markProgress, setRecovering, setUiState]);

  const handleLoadedMetadata = () => {
    const video = film.current;
    if (!video) return;
    syncTrackMode(activeRef.current, captionsRef.current);
    const pending = pendingSeekRef.current;
    if (!pending || pending.attempt !== attemptRef.current) return;
    pendingSeekRef.current = null;
    if (pending.time > 0) {
      const clamped = Number.isFinite(video.duration) && video.duration > 0.5
        ? Math.min(pending.time, video.duration - 0.25)
        : pending.time;
      if (clamped > 0) {
        try {
          video.currentTime = clamped;
          lastObservedTimeRef.current = clamped;
        } catch {
          // Keep playing from start if browser refuses seek.
        }
      }
    }
  };

  const handleTimeUpdate = () => {
    const video = film.current;
    if (!video || stoppedRef.current || !activeRef.current) return;
    const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    if (cur > lastObservedTimeRef.current + 0.01) {
      markProgress(video, cur);
    }
  };

  const handleError = () => {
    const video = film.current;
    if (!video || stoppedRef.current || !activeRef.current) return;
    const code = video.error?.code;
    const terminal = code === 3 /* MEDIA_ERR_DECODE */ || code === 4 /* MEDIA_ERR_SRC_NOT_SUPPORTED */;
    failAttempt(attemptRef.current, { terminal });
  };

  const handlePause = () => {
    const video = film.current;
    if (!video || !activeRef.current || stoppedRef.current || reloadingRef.current) return;
    if (video.ended || video.error || !video.paused) return;
    if (uiRef.current !== 'playing' || pauseRecoveredRef.current) return;
    pauseRecoveredRef.current = true;
    startAttempt({ reload: false, preservePosition: true, resetPauseGuard: false });
  };

  const handleEnded = () => {
    if (stoppedRef.current || !activeRef.current) return;
    propsRef.current.onDone();
  };

  return (
    <div
      className={`ou26-screen ou26-opening${ui === 'retry' || ui === 'failed' ? ' is-recovering' : ''}`}
      hidden={!active}
      onContextMenu={(e) => e.preventDefault()}
    >
      <video
        ref={film}
        src="/art2026/opening/agent-cody.mp4"
        preload="auto"
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        muted={muted}
        tabIndex={-1}
        aria-label="Agent Cody’s Christmas mission"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onPause={handlePause}
        onError={handleError}
        onEnded={handleEnded}
      >
        <track kind="captions" src="/art2026/opening/agent-cody.vtt" srcLang="en" label="English" />
      </video>

      {active && ui === 'loading' && (
        <div className="ou26-opening-status" role="status" aria-live="polite">
          Loading movie…
        </div>
      )}

      {active && (ui === 'retry' || ui === 'failed') && (
        <div className="ou26-opening-recovery" role="alert">
          <p>{ui === 'failed' ? 'The movie could not finish loading.' : 'Playback paused while loading.'}</p>
          <div className="ou26-opening-actions">
            <button
              type="button"
              className="is-primary"
              autoFocus
              onClick={() => startAttempt({ reload: true, preservePosition: true, resetPauseGuard: true })}
            >
              Retry movie
            </button>
            {ui === 'failed' && (
              <>
                <button type="button" onClick={() => propsRef.current.onDone()}>
                  Continue to Round 1
                </button>
                <button type="button" onClick={() => propsRef.current.onReturnToLobby()}>
                  Return to Lobby
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
