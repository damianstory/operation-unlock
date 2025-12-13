import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { GameState, GameScreen, PlayerId } from '../types';

const STORAGE_KEY = 'operation-unlock-state';

const initialState: GameState = {
  currentScreen: 'menu',
  currentPlayer: null,
  maddy: { complete: false, revealedDigits: null },
  austin: { complete: false, revealedDigits: null },
  bonusComplete: false,
};

interface GameContextType {
  state: GameState;
  setScreen: (screen: GameScreen) => void;
  setCurrentPlayer: (player: PlayerId | null) => void;
  startGame: (player: PlayerId) => void;
  returnToMenu: () => void;
  resetGame: () => void;
  completeGame: (player: PlayerId, digits: number[]) => void;
  failGame: () => void;
  completeBonusRound: () => void;
}

const GameContext = createContext<GameContextType | null>(null);

function loadState(): GameState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Failed to load game state:', e);
  }
  return initialState;
}

function saveState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save game state:', e);
  }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(loadState);

  // Persist to localStorage on every state change
  useEffect(() => {
    saveState(state);
  }, [state]);

  const setScreen = (screen: GameScreen) => {
    setState(prev => ({ ...prev, currentScreen: screen }));
  };

  const setCurrentPlayer = (player: PlayerId | null) => {
    setState(prev => ({ ...prev, currentPlayer: player }));
  };

  const startGame = (player: PlayerId) => {
    setState(prev => ({
      ...prev,
      currentPlayer: player,
      currentScreen: 'instructions',
    }));
  };

  const returnToMenu = () => {
    setState(prev => ({
      ...prev,
      currentPlayer: null,
      currentScreen: 'menu',
    }));
  };

  const resetGame = () => {
    setState(initialState);
  };

  const completeGame = (player: PlayerId, digits: number[]) => {
    setState(prev => ({
      ...prev,
      [player]: {
        complete: true,
        revealedDigits: digits,
      },
      currentScreen: 'victory',
    }));
  };

  const failGame = () => {
    setState(prev => ({
      ...prev,
      currentScreen: 'defeat',
    }));
  };

  const completeBonusRound = () => {
    setState(prev => ({
      ...prev,
      bonusComplete: true,
      currentScreen: 'final',
    }));
  };

  return (
    <GameContext.Provider value={{
      state,
      setScreen,
      setCurrentPlayer,
      startGame,
      returnToMenu,
      resetGame,
      completeGame,
      failGame,
      completeBonusRound,
    }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
