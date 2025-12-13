import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { useAudio } from '../../hooks/useAudio';
import { CONFIG } from '../../data/gameConfig';

export function DefeatScreen() {
  const { state, startGame, returnToMenu } = useGame();
  const { playSound } = useAudio();
  const [countdown, setCountdown] = useState(CONFIG.timing.defeatScreenDelay / 1000);
  const [showFlash, setShowFlash] = useState(true);

  // Determine next action
  const currentPlayer = state.currentPlayer;
  const otherPlayer = currentPlayer === 'maddy' ? 'austin' : 'maddy';
  const otherPlayerComplete = state[otherPlayer].complete;
  const showNextPlayer = currentPlayer && !otherPlayerComplete;

  // Initial red flash effect
  useEffect(() => {
    const flashTimer = setTimeout(() => {
      setShowFlash(false);
    }, 200);

    return () => clearTimeout(flashTimer);
  }, []);

  useEffect(() => {
    // Countdown timer with tick sound
    const countdownInterval = setInterval(() => {
      setCountdown(prev => {
        const newValue = Math.max(0, prev - 1);
        if (newValue > 0 && newValue < prev) {
          playSound('countdown');
        }
        return newValue;
      });
    }, 1000);

    // Auto-transition after delay
    const timeout = setTimeout(() => {
      if (showNextPlayer) {
        // Switch to other player's turn
        startGame(otherPlayer);
      } else {
        // Both have played or only one was needed, return to menu
        returnToMenu();
      }
    }, CONFIG.timing.defeatScreenDelay);

    return () => {
      clearInterval(countdownInterval);
      clearTimeout(timeout);
    };
  }, [showNextPlayer, otherPlayer, startGame, returnToMenu, playSound]);

  const otherPlayerName = otherPlayer === 'maddy' ? 'MADDY' : 'AUSTIN';

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center gap-8 p-4 transition-colors duration-200 ${
        showFlash ? 'bg-red-900' : 'bg-bg-primary'
      }`}
    >
      {/* Main title with shake animation */}
      <h1
        className="font-pixel text-2xl md:text-3xl animate-pulse"
        style={{
          color: '#ef4444',
          textShadow: '0 0 20px #ef4444, 0 0 40px #dc2626',
          animation: 'shake 0.5s ease-in-out',
        }}
      >
        MISSION FAILED
      </h1>

      {/* Message */}
      <p className="font-terminal text-white-dim text-lg md:text-xl text-center">
        {showNextPlayer
          ? `Switching to Agent ${otherPlayerName}...`
          : 'Returning to base...'}
      </p>

      {/* Countdown display */}
      <div
        className="w-20 h-20 border-4 border-red-primary rounded-full flex items-center justify-center
                   font-pixel text-4xl text-red-primary"
        style={{
          animation: 'pulse 1s ease-in-out infinite',
          boxShadow: '0 0 20px rgba(239, 68, 68, 0.5)',
        }}
      >
        {countdown}
      </div>

      {/* Skip button */}
      <button
        onClick={() => {
          if (showNextPlayer) {
            startGame(otherPlayer);
          } else {
            returnToMenu();
          }
        }}
        className="mt-4 px-6 py-4 bg-bg-surface border-4 border-white-dim font-pixel text-white-dim text-sm
                   hover:bg-red-deep hover:border-red-primary hover:text-white-cream transition-colors"
      >
        {showNextPlayer ? 'SKIP' : 'RETURN TO BASE'}
      </button>

      {/* CSS animation for shake */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
          20%, 40%, 60%, 80% { transform: translateX(5px); }
        }
      `}</style>
    </div>
  );
}
