import type { Screen } from '../types';
import { PLAYER_NAMES } from '../../playerNames';
import type { HostSession } from './useHostSession';

const JUMPS: [Screen, string][] = [
  ['lobby', 'Lobby'],
  ['game1', '1 Hoops'],
  ['game2', '2 Boba'],
  ['game3', '3 Protein'],
  ['game4', '4 Guinea pig'],
  ['homework', '5 Homework'],
  ['birds', '6 Birds'],
  ['reveal', 'Final Reveal'],
];

interface Props {
  view: Screen;
  session: HostSession;
  onJump(screen: Screen): void;
  onReset(): void;
  onProgress(): void;
  onClose(): void;
}

/** Author tools. Open with ?debug=1 or Shift + D. */
export function DevToolbar({ view, session, onJump, onReset, onProgress, onClose }: Props) {
  const phoneUrl = `/join/${session.room}?transport=bc`;
  const connected = session.roster.filter((r) => r.connected);
  return (
    <div className="ou26-dev">
      <strong>DEV</strong>
      {JUMPS.map(([screen, label]) => (
        <button key={screen} className={view === screen ? 'is-on' : ''} onClick={() => onJump(screen)}>
          {label}
        </button>
      ))}
      <span className="ou26-dev-sep" />
      <button onClick={() => window.open(phoneUrl, '_blank')}>Open mock phone</button>
      <button onClick={onProgress} title="Key: K">
        Win this round (K)
      </button>
      <button onClick={onReset}>Reset 2026 progress</button>
      <span className="ou26-dev-sep" />
      <span className="ou26-dev-info">
        room {session.room} · tab link {session.bcStatus} · phone link {session.peerStatus} · {connected.length} joined
        {connected.length > 0 && ` (${connected.map((r) => r.role === 'crowd' ? 'crowd' : PLAYER_NAMES[r.role]).join(', ')})`}
      </span>
      <button onClick={onClose} aria-label="Close dev toolbar">
        ✕
      </button>
    </div>
  );
}
