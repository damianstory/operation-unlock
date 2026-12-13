import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

interface Props {
  active: boolean;
  muted: boolean;
  onDone(): void;
}

export interface OpeningHandle {
  play(): void;
}

/** Preload in a fresh lobby. Only the host gesture starts playback, never a roster update. */
export const OpeningFilm = forwardRef<OpeningHandle, Props>(function OpeningFilm({ active, muted, onDone }, ref) {
  const film = useRef<HTMLVideoElement>(null);
  const [retry, setRetry] = useState(false);

  function play(reload = false) {
    const video = film.current!;
    setRetry(false);
    if (video.error || reload) {
      const position = video.currentTime;
      video.load();
      if (position > 0) video.currentTime = position;
    }
    video.muted = muted;
    void video.play().catch(() => setRetry(true));
  }

  useImperativeHandle(ref, () => ({
    play() {
      // Both calls need the original Start gesture. Keep the stage fullscreen into round one.
      play();
      if (document.fullscreenEnabled && !document.fullscreenElement) {
        void document.documentElement.requestFullscreen().catch(() => {
          // Embedded browsers can still use the full, letterboxed game stage.
        });
      }
    },
  }));

  useEffect(() => {
    const captions = film.current?.textTracks[0];
    if (captions) captions.mode = muted ? 'showing' : 'disabled';
  }, [muted, active]);

  useEffect(() => {
    if (!active) return;
    const video = film.current!;
    let last = video.currentTime;
    const watchdog = window.setInterval(() => {
      if (video.currentTime === last && !video.ended) setRetry(true);
      last = video.currentTime;
    }, 12000);
    return () => clearInterval(watchdog);
  }, [active]);

  return (
    <div className="ou26-screen ou26-opening" hidden={!active} onContextMenu={e => e.preventDefault()}>
      <video
        ref={film} src="/art2026/opening/agent-cody.mp4" preload="auto" playsInline
        disablePictureInPicture disableRemotePlayback muted={muted} tabIndex={-1}
        aria-label="Agent Cody’s Christmas mission"
        onPlaying={() => setRetry(false)}
        onPause={e => { if (active && !e.currentTarget.ended && !e.currentTarget.error) play(); }}
        onError={() => setRetry(true)}
        onEnded={onDone}
      >
        <track kind="captions" src="/art2026/opening/agent-cody.vtt" srcLang="en" label="English" />
      </video>
      {active && retry && <button onClick={() => play(true)}>Retry movie</button>}
    </div>
  );
});
