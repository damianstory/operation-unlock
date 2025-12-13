import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { CONFIG } from '../../data/gameConfig';

export function DefeatScreen() {
  const { state, startGame, returnToMenu } = useGame();
  const [countdown, setCountdown] = useState(CONFIG.timing.defeatScreenDelay / 1000);

  // Determine next action
  const currentPlayer = state.currentPlayer;
  const otherPlayer = currentPlayer === 'maddy' ? 'austin' : 'maddy';
  const otherPlayerComplete = state[otherPlayer].complete;
  const showNextPlayer = currentPlayer && !otherPlayerComplete;

  useEffect(() => {
    // Countdown timer
    const countdownInterval = setInterval(() => {
      setCountdown(prev => Math.max(0, prev - 1));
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
  }, [showNextPlayer, otherPlayer, startGame, returnToMenu]);

  const otherPlayerName = otherPlayer === 'maddy' ? 'Maddy' : 'Austin';

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center gap-8">
      <h1 className="font-pixel text-red-primary text-2xl">MISSION FAILED</h1>

      <p className="font-body text-white-dim text-lg">
        {showNextPlayer
          ? `${otherPlayerName}'s turn in ${countdown}...`
          : `Returning to base in ${countdown}...`}
      </p>

      <button
        onClick={returnToMenu}
        className="px-6 py-4 bg-bg-surface border-4 border-white-cream font-pixel text-white-cream text-sm
                   hover:bg-red-deep hover:border-red-primary transition-colors"
      >
        RETURN TO BASE
      </button>
    </div>
  );
}
