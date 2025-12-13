import { useGame } from '../../context/GameContext';

const PLAYER_CONTENT = {
  maddy: {
    characterName: 'GERALD THE GUINEA PIG',
    collectibles: 'CARROTS',
    enemies: 'CAT & DOG',
    color: '#E67E22',
  },
  austin: {
    characterName: 'PROFESSOR PROTEIN',
    collectibles: 'PROTEIN SHAKES',
    enemies: 'ZOOKEEPERS',
    color: '#6B4BA3',
  },
};

export function InstructionsScreen() {
  const { state, setScreen } = useGame();
  const playerId = state.currentPlayer;

  if (!playerId) {
    return null;
  }

  const content = PLAYER_CONTENT[playerId];

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4">
      <div className="max-w-lg w-full bg-bg-surface border-4 border-white-dim p-8 flex flex-col gap-6">
        {/* Header */}
        <h1 className="font-pixel text-gold-primary text-xl text-center">
          MISSION BRIEFING
        </h1>
        <h2
          className="font-pixel text-lg text-center"
          style={{ color: content.color }}
        >
          AGENT {playerId.toUpperCase()}
        </h2>

        {/* Mission description */}
        <div className="font-terminal text-white-cream text-xl text-center leading-relaxed">
          Guide <span style={{ color: content.color }}>{content.characterName}</span> through the maze!
        </div>

        {/* Objectives */}
        <div className="font-terminal text-white-dim text-lg space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-gold-primary">*</span>
            <span>Collect all the <span style={{ color: content.color }}>{content.collectibles}</span></span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-red-primary">*</span>
            <span>Avoid the <span className="text-red-primary">{content.enemies}</span></span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-gold-bright">*</span>
            <span>Grab <span className="text-gold-bright">POWER-UPS</span> to fight back!</span>
          </div>
        </div>

        {/* Controls */}
        <div className="text-center space-y-2 mt-2">
          <div className="font-terminal text-white-dim text-lg">CONTROLS</div>
          <div className="font-pixel text-white-cream text-sm">
            ARROW KEYS or WASD
          </div>
        </div>

        {/* Start button */}
        <button
          onClick={() => setScreen('game')}
          className="mt-4 px-8 py-4 bg-bg-primary border-4 font-pixel text-lg
                     transition-all duration-200 hover:scale-105"
          style={{
            borderColor: content.color,
            color: content.color,
          }}
        >
          START MISSION
        </button>
      </div>
    </div>
  );
}
