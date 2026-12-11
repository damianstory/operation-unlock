import './legacy2025.css';
import { GameProvider, useGame } from './context/GameContext';
import { InitSequence } from './components/screens/InitSequence';
import { MainMenu } from './components/screens/MainMenu';
import { InstructionsScreen } from './components/screens/InstructionsScreen';
import { Game } from './components/screens/Game';
import { VictoryScreen } from './components/screens/VictoryScreen';
import { DefeatScreen } from './components/screens/DefeatScreen';
import { FinalBoss } from './components/screens/FinalBoss';
import { FinalBossReveal } from './components/screens/FinalBossReveal';
import { FinalReveal } from './components/screens/FinalReveal';
import { NavigationControls } from './components/NavigationControls';

function ScreenRouter() {
  const { state } = useGame();

  switch (state.currentScreen) {
    case 'init':
      return <InitSequence />;
    case 'menu':
      return <MainMenu />;
    case 'instructions':
      return <InstructionsScreen />;
    case 'game':
      return <Game />;
    case 'victory':
      return <VictoryScreen />;
    case 'defeat':
      return <DefeatScreen />;
    case 'finalBoss':
      return <FinalBoss />;
    case 'finalBossReveal':
      return <FinalBossReveal />;
    case 'final':
      return <FinalReveal />;
    default:
      return <MainMenu />;
  }
}

/** Operation Unlock 2025 (the Pac-Man game), served at /2025. */
function Legacy2025App() {
  return (
    <div className="legacy2025-root">
      <GameProvider>
        <NavigationControls />
        <ScreenRouter />
      </GameProvider>
    </div>
  );
}

export default Legacy2025App;
