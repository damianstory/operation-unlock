import { lazy, Suspense } from 'react';
import { parseRoute } from './route';

// Each app is its own chunk, so 2025 code never loads on / and 2026 code never loads on /2025.
const Legacy2025App = lazy(() => import('./legacy2025/Legacy2025App'));
const HostApp = lazy(() => import('./game2026/host/HostApp'));
const ControllerApp = lazy(() => import('./game2026/controller/ControllerApp'));

/**
 * Tiny path router. The site has three entry URLs and no links between them:
 *   /            -> Operation Unlock 2026 (TV / host screen)
 *   /join[/CODE] -> phone controller (also /join?room=CODE)
 *   /2025        -> the 2025 game
 */
export function RootRouter() {
  const route = parseRoute(window.location.pathname, window.location.search);

  return (
    <Suspense fallback={null}>
      {route.app === 'legacy2025' && <Legacy2025App />}
      {route.app === 'controller' && <ControllerApp initialRoom={route.room} />}
      {route.app === 'host' && <HostApp />}
    </Suspense>
  );
}
