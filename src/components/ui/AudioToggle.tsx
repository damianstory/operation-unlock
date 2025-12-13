import { useState, useEffect } from 'react';
import { useAudio } from '../../hooks/useAudio';

export function AudioToggle() {
  const { isMuted, toggleMute } = useAudio();
  const [muted, setMuted] = useState(false);

  // Sync with actual mute state on mount
  useEffect(() => {
    setMuted(isMuted());
  }, [isMuted]);

  const handleToggle = () => {
    const newMuted = toggleMute();
    setMuted(newMuted);
  };

  return (
    <button
      onClick={handleToggle}
      className="fixed top-4 right-4 w-10 h-10 bg-bg-surface border-2 border-white-dim rounded
                 flex items-center justify-center font-pixel text-white-dim text-xs
                 hover:border-white-cream hover:text-white-cream transition-colors z-50"
      title={muted ? 'Unmute' : 'Mute'}
      aria-label={muted ? 'Unmute audio' : 'Mute audio'}
    >
      {muted ? (
        // Muted icon (speaker with X)
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="w-5 h-5"
        >
          <path d="M11 5L6 9H2v6h4l5 4V5z" />
          <line x1="23" y1="9" x2="17" y2="15" />
          <line x1="17" y1="9" x2="23" y2="15" />
        </svg>
      ) : (
        // Unmuted icon (speaker with waves)
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="w-5 h-5"
        >
          <path d="M11 5L6 9H2v6h4l5 4V5z" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      )}
    </button>
  );
}
