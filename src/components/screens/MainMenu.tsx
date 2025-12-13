import { useGame } from '../../context/GameContext';

export function MainMenu() {
  const { startGame, setScreen, state } = useGame();

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center gap-12">
      <h1 className="font-pixel text-gold-primary text-2xl md:text-4xl text-center leading-relaxed">
        OPERATION<br />💰 UNLOCK 💰
      </h1>

      <div className="flex flex-col md:flex-row gap-6">
        <button
          onClick={() => startGame('maddy')}
          className="px-8 py-6 bg-bg-surface border-4 border-white-cream font-pixel text-white-cream text-lg
                     hover:bg-red-deep hover:border-red-primary transition-colors
                     shadow-[inset_-4px_-4px_0_0_#C9C5B8,inset_4px_4px_0_0_#FFFEF5]
                     hover:shadow-[inset_-4px_-4px_0_0_#8B1E1E,inset_4px_4px_0_0_#E63946]"
        >
          MADDY
          {state.maddy.complete && (
            <div className="text-green-bright text-xs mt-2">COMPLETE</div>
          )}
        </button>

        <button
          onClick={() => startGame('austin')}
          className="px-8 py-6 bg-bg-surface border-4 border-white-cream font-pixel text-white-cream text-lg
                     hover:bg-red-deep hover:border-red-primary transition-colors
                     shadow-[inset_-4px_-4px_0_0_#C9C5B8,inset_4px_4px_0_0_#FFFEF5]
                     hover:shadow-[inset_-4px_-4px_0_0_#8B1E1E,inset_4px_4px_0_0_#E63946]"
        >
          AUSTIN
          {state.austin.complete && (
            <div className="text-green-bright text-xs mt-2">COMPLETE</div>
          )}
        </button>
      </div>

      {state.maddy.complete && state.austin.complete && (
        <div className="flex flex-col items-center gap-6 max-w-xl text-center">
          <p className="font-body text-white-cream text-xl leading-relaxed">
            Great, now you have all four numbers... but do you know the order?
          </p>
          <p className="font-body text-white-cream text-xl leading-relaxed">
            You could try all possible variations... OR you could complete the bonus mission to get the exact order.
          </p>
          <button
            onClick={() => setScreen('bonus')}
            className="px-6 py-4 bg-gold-deep border-4 border-gold-primary font-pixel text-white-cream text-sm
                       hover:bg-gold-primary transition-colors"
          >
            BONUS MISSION
          </button>
        </div>
      )}
    </div>
  );
}
