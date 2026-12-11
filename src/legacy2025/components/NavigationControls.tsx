import { useGame } from '../context/GameContext';

export function NavigationControls() {
  const { returnToMenu, resetGame } = useGame();

  return (
    <div className="fixed top-4 left-4 flex flex-col gap-2 z-50">
      {/* Home button - preserves progress */}
      <button
        onClick={returnToMenu}
        className="text-2xl opacity-30 hover:opacity-60 transition-opacity"
        title="Return to menu"
      >
        🏠
      </button>

      {/* Reset button - clears all progress */}
      <button
        onClick={resetGame}
        className="text-2xl opacity-30 hover:opacity-60 transition-opacity"
        title="Reset game"
      >
        🔄
      </button>
    </div>
  );
}
