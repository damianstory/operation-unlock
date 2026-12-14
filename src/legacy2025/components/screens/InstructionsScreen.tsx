import { useGame } from '../../context/GameContext';
import { PLAYER_NAMES } from '../../../playerNames';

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
        <h1 className="font-pixel text-white-cream text-xl text-center">
          MISSION BRIEFING
        </h1>
        <h2 className="font-pixel text-lg text-center text-white-cream">
          AGENT {PLAYER_NAMES[playerId].toUpperCase()}
        </h2>

        {/* Mission description */}
        <div className="font-terminal text-white-cream text-xl text-center leading-relaxed">
          Guide <span className="font-bold">{content.characterName}</span> through the maze!
        </div>

        {/* Objectives */}
        <div className="font-terminal text-white-cream text-lg space-y-3 text-center">
          <div>* Collect all the <span className="font-bold">{content.collectibles}</span></div>
          <div>* Avoid the <span className="font-bold">{content.enemies}</span></div>
          <div>* Grab <span className="font-bold">POWER-UPS</span> to fight back!</div>
        </div>

        {/* Controls */}
        <div className="text-center space-y-2 mt-2">
          <div className="font-terminal text-white-cream text-lg">CONTROLS</div>
          <div className="font-pixel text-white-cream text-sm">
            ARROW KEYS or WASD
          </div>
        </div>

        {/* Start button */}
        <button
          onClick={() => setScreen('game')}
          className="mt-4 px-8 py-4 bg-bg-primary border-4 border-white-cream font-pixel text-lg
                     text-white-cream transition-all duration-200 hover:scale-105 hover:bg-white-cream hover:text-bg-primary"
        >
          START MISSION
        </button>
      </div>
    </div>
  );
}
