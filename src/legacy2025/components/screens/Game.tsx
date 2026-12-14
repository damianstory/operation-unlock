import { useState, useCallback, useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { useAudio } from '../../hooks/useAudio';
import { GameCanvas } from '../game/GameCanvas';
import { HUD } from '../game/HUD';
import { AudioToggle } from '../ui/AudioToggle';
import { MAZE_WIDTH, CELL_SIZE } from '../../data/mazeLayout';
import { CONFIG } from '../../data/gameConfig';
import { PLAYER_NAMES } from '../../../playerNames';

export function Game() {
  const { state, returnToMenu, completeGame, failGame } = useGame();
  const { playSound, startMusic, stopMusic } = useAudio();
  const [collectiblesRemaining, setCollectiblesRemaining] = useState(0);
  const [totalCollectibles, setTotalCollectibles] = useState(0);
  const [lives, setLives] = useState<number>(CONFIG.lives);

  // Start background music on mount, stop on unmount
  useEffect(() => {
    startMusic('gameplay');
    return () => {
      stopMusic();
    };
  }, [startMusic, stopMusic]);

  const handleCollectiblesChange = useCallback((remaining: number, total: number) => {
    setCollectiblesRemaining(remaining);
    setTotalCollectibles(total);
  }, []);

  const handleLivesChange = useCallback((newLives: number) => {
    setLives(newLives);
  }, []);

  // Audio event handlers
  const handleCollect = useCallback(() => {
    playSound('chomp');
  }, [playSound]);

  const handlePowerUpCollect = useCallback(() => {
    playSound('powerup');
  }, [playSound]);

  const handlePlayerHit = useCallback(() => {
    playSound('hit');
  }, [playSound]);

  const handleEnemyKill = useCallback(() => {
    playSound('enemyKill');
  }, [playSound]);

  const handleVictory = useCallback(() => {
    stopMusic();
    playSound('victory');
    if (state.currentPlayer) {
      const digits = [...CONFIG.code[state.currentPlayer]];
      completeGame(state.currentPlayer, digits);
    }
  }, [state.currentPlayer, completeGame, playSound, stopMusic]);

  const handleDefeat = useCallback(() => {
    stopMusic();
    playSound('defeat');
    failGame();
  }, [failGame, playSound, stopMusic]);

  const playerName = state.currentPlayer ? PLAYER_NAMES[state.currentPlayer] : 'AGENT';

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4">
      <AudioToggle />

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
          onCollect={handleCollect}
          onPowerUpCollect={handlePowerUpCollect}
          onPlayerHit={handlePlayerHit}
          onEnemyKill={handleEnemyKill}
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
