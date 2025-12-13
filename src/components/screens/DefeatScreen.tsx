import { useGame } from '../../context/GameContext';

export function DefeatScreen() {
  const { returnToMenu } = useGame();

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center gap-8">
      <h1 className="font-pixel text-red-primary text-2xl">MISSION FAILED</h1>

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
