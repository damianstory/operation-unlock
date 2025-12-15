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

function App() {
  return (
    <GameProvider>
      <NavigationControls />
      <ScreenRouter />
    </GameProvider>
  );
}

export default App;
