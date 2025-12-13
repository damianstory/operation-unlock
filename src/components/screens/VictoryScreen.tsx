import { useGame } from '../../context/GameContext';

export function VictoryScreen() {
  const { returnToMenu, state } = useGame();

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center gap-8">
      <h1 className="font-pixel text-green-bright text-2xl">MISSION COMPLETE!</h1>

      {state.currentPlayer && state[state.currentPlayer].revealedDigits && (
        <div className="font-pixel text-gold-bright text-6xl">
          {state[state.currentPlayer].revealedDigits?.join(' ')}
        </div>
      )}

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
