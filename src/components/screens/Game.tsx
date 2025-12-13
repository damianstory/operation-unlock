import { useState, useCallback } from 'react';
import { useGame } from '../../context/GameContext';
import { GameCanvas } from '../game/GameCanvas';
import { HUD } from '../game/HUD';
import { MAZE_WIDTH, CELL_SIZE } from '../../data/mazeLayout';
import { CONFIG } from '../../data/gameConfig';

export function Game() {
  const { state, returnToMenu, completeGame, failGame } = useGame();
  const [collectiblesRemaining, setCollectiblesRemaining] = useState(0);
  const [totalCollectibles, setTotalCollectibles] = useState(0);
  const [lives, setLives] = useState(CONFIG.lives);

  const handleCollectiblesChange = useCallback((remaining: number, total: number) => {
    setCollectiblesRemaining(remaining);
    setTotalCollectibles(total);
  }, []);

  const handleLivesChange = useCallback((newLives: number) => {
    setLives(newLives);
  }, []);

  const handleVictory = useCallback(() => {
    if (state.currentPlayer) {
      const digits = CONFIG.code[state.currentPlayer];
      completeGame(state.currentPlayer, digits);
    }
  }, [state.currentPlayer, completeGame]);

  const handleDefeat = useCallback(() => {
    failGame();
  }, [failGame]);

  const playerName = state.currentPlayer || 'AGENT';

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4">
      {/* Game container with fixed width matching canvas */}
      <div style={{ width: MAZE_WIDTH * CELL_SIZE }}>
        <HUD
          playerName={playerName}
          collectiblesRemaining={collectiblesRemaining}
          totalCollectibles={totalCollectibles}
          lives={lives}
        />

        <GameCanvas
          playerId={state.currentPlayer || 'maddy'}
          onCollectiblesChange={handleCollectiblesChange}
          onLivesChange={handleLivesChange}
          onVictory={handleVictory}
          onDefeat={handleDefeat}
        />

        <div className="mt-4 flex justify-center">
          <button
            onClick={returnToMenu}
            className="px-4 py-2 bg-bg-surface border-2 border-white-dim font-pixel text-white-dim text-xs
                       hover:bg-red-deep hover:border-red-primary hover:text-white-cream transition-colors"
          >
            ABORT MISSION
          </button>
        </div>
      </div>
    </div>
  );
}
