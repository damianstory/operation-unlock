import { useEffect, useRef, useState } from 'react';
import '../game2026.css';
import { ClueBoard, Paw } from '../ClueBoard';
import { cleanRoomCode } from '../../route';
import { createClientLink, readForcedTransport, type ClientLink } from '../net/createTransport';
import { makeClientId } from '../net/roomCode';
import type { ClientMsg, LinkStatus } from '../net/transport';
import type { PublicState, Role } from '../types';
import { CheerPad, GamePad, QuizPad, RolePicker, VaultPad } from './pads';

// Kept in sessionStorage (one value per browser tab), so two controller tabs in one
// browser are two different phones. A reload of the tab keeps its id and role.
const CLIENT_KEY = 'operation-unlock-2026-client';

interface ClientStore {
  clientId: string;
  room: string | null;
  role: Role | null;
}

function loadStore(): ClientStore {
  try {
    const raw = JSON.parse(sessionStorage.getItem(CLIENT_KEY) ?? 'null') as Partial<ClientStore> | null;
    if (raw && typeof raw.clientId === 'string') {
      const role = raw.role === 'austin' || raw.role === 'maddy' || raw.role === 'crowd' ? raw.role : null;
      return { clientId: raw.clientId, room: cleanRoomCode(raw.room), role };
    }
  } catch {
    // fall through to a new id
  }
  return { clientId: makeClientId(), room: null, role: null };
}

function saveStore(store: ClientStore): void {
  try {
    sessionStorage.setItem(CLIENT_KEY, JSON.stringify(store));
  } catch {
    // Private mode: the phone still works, it just will not remember its role.
  }
}

const ROLE_NAME: Record<Role, string> = { austin: '🏀 AUSTIN', maddy: '🧋 MADI', crowd: '🎉 CHEER SQUAD' };

/** The phone controller at /join. */
export default function ControllerApp({ initialRoom }: { initialRoom: string | null }) {
  const [store] = useState(loadStore);
  const [room, setRoom] = useState<string | null>(initialRoom ?? store.room);

  // A controller is a fixed pad: no page scroll, no pull-to-refresh, no pinch zoom.
  useEffect(() => {
    document.documentElement.classList.add('ou26c-lock');
    return () => document.documentElement.classList.remove('ou26c-lock');
  }, []);

  if (!room) return <RoomEntry onRoom={setRoom} />;
  return <Controller key={room} room={room} clientId={store.clientId} savedRole={store.room === room ? store.role : null} onChangeRoom={() => setRoom(null)} />;
}

function RoomEntry({ onRoom }: { onRoom(room: string): void }) {
  const [text, setText] = useState('');
  const code = cleanRoomCode(text);
  return (
    <div className="ou26c-root">
      <form
        className="ou26c-pad ou26c-entry"
        onSubmit={(e) => {
          e.preventDefault();
          if (code) onRoom(code);
        }}
      >
        <h1>OPERATION UNLOCK</h1>
        <p>Type the 4-letter ROOM code from the TV.</p>
        <input value={text} onChange={(e) => setText(e.target.value.toUpperCase().slice(0, 4))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" autoCorrect="off" maxLength={4} aria-label="Room code" />
        <button className="ou26c-big is-fire" type="submit" disabled={!code}>
          JOIN
        </button>
      </form>
    </div>
  );
}

interface ControllerProps {
  room: string;
  clientId: string;
  savedRole: Role | null;
  onChangeRoom(): void;
}

function Controller({ room, clientId, savedRole, onChangeRoom }: ControllerProps) {
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const [reason, setReason] = useState<string | undefined>();
  const [state, setState] = useState<PublicState | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);
  const linkRef = useRef<ClientLink | null>(null);
  /** The role this phone wants. It asks for it again after any reconnect or TV reload. */
  const wanted = useRef<Role | null>(savedRole);
  const lastJoin = useRef(0);

  useEffect(() => {
    const link = createClientLink(room, clientId, readForcedTransport(window.location.search));
    linkRef.current = link;

    const askJoin = () => {
      if (!wanted.current || Date.now() - lastJoin.current < 1000) return;
      lastJoin.current = Date.now();
      link.send({ t: 'join', role: wanted.current });
    };

    link.onStatus((s, why) => {
      setStatus(s);
      setReason(why);
      if (s === 'open') {
        lastJoin.current = 0;
        askJoin();
      }
    });
    link.onMessage((msg) => {
      if (msg.t === 'stateSync') {
        setState(msg.s);
        // The TV does not list this phone (TV reload, or we were away too long): join again.
        const listed = msg.s.roster.some((r) => r.clientId === clientId);
        if (!listed) {
          setRole(null);
          askJoin();
        }
      } else if (msg.t === 'joinResult') {
        if (!wanted.current || (msg.ok && msg.role !== wanted.current)) return;
        if (msg.ok && msg.role) {
          setRole(msg.role);
          setError(null);
          saveStore({ clientId, room, role: msg.role });
        } else {
          wanted.current = null;
          setRole(null);
          setError(msg.reason === 'taken' ? 'Another phone already picked that player. Pick again.' : 'The cheer squad is full.');
        }
      }
    });

    const ping = setInterval(() => link.send({ t: 'ping', ts: Date.now() }), 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') link.kick();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(ping);
      document.removeEventListener('visibilitychange', onVisible);
      link.close();
      linkRef.current = null;
    };
  }, [room, clientId]);

  // Keep the phone awake while it is a controller (where the browser allows it).
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    const request = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock;
        if (wl && document.visibilityState === 'visible') lock = await wl.request('screen');
      } catch {
        // Not allowed here. The phone may sleep; it reconnects when it wakes.
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  const send = (msg: ClientMsg) => linkRef.current?.send(msg);
  const pick = (r: Role) => {
    wanted.current = r;
    setError(null);
    lastJoin.current = Date.now();
    send({ t: 'join', role: r });
  };
  const changeRole = () => {
    wanted.current = null;
    send({ t: 'leave' });
    saveStore({ clientId, room, role: null });
    setRole(null);
  };

  let body: React.ReactNode;
  if (status !== 'open' || !state) {
    body = (
      <div className="ou26c-pad ou26c-wait">
        <div className="ou26c-spinner" />
        <h1>{state ? 'RECONNECTING…' : 'CONNECTING TO THE TV…'}</h1>
        <p>
          ROOM <b>{room}</b>
        </p>
        {reason === 'peer-unavailable' && <p className="ou26c-dim">No TV found with this code yet. Is the TV on {window.location.host}?</p>}
        <button className="ou26c-small" onClick={onChangeRoom}>
          Change room code
        </button>
      </div>
    );
  } else if (!role && wanted.current) {
    body = (
      <div className="ou26c-pad ou26c-wait">
        <div className="ou26c-spinner" />
        <h1>JOINING…</h1>
      </div>
    );
  } else if (!role) {
    body = <RolePicker state={state} clientId={clientId} error={error} onPick={pick} />;
  } else {
    const player = role !== 'crowd';
    const inGame = state.screen.startsWith('game');
    if (state.phase === 'film') {
      body = (
        <div className="ou26c-pad ou26c-quiet ou26c-film">
          <h1>Eyes on the TV</h1>
          <p>{state.filmRecovering ? 'Stay connected. The movie is loading.' : 'Stay connected. Your controls will appear after the movie.'}</p>
        </div>
      );
    } else if (state.screen === 'birds' || state.screen === 'homework') {
      const birds = state.screen === 'birds';
      body = player && state.quiz ? <QuizPad key={state.quiz.index} state={state} send={send} /> : (
        <div className="ou26c-pad ou26c-quiet">
          <h1>{birds ? 'Quiet in the room' : 'Austin & Madi'}</h1>
          <p>{!player ? (birds ? 'Follow along with Meredith on the TV.' : 'Let the team answer together.') :
            birds ? 'Meredith’s turn. Follow the TV.' : 'Team up and watch the TV.'}</p>
          {player && state.phase === 'card' && <button className="ou26c-big is-skip" onClick={() => send({ t: 'advance' })}>CONTINUE ▶</button>}
        </div>
      );
    } else if (inGame && role === state.controller) {
      body = <GamePad key={state.screen} state={state} role={role} send={send} />;
    } else if (state.screen === 'intro' || state.screen === 'lobby') {
      const austinIn = state.roster.some((r) => r.role === 'austin' && r.connected);
      const maddyIn = state.roster.some((r) => r.role === 'maddy' && r.connected);
      const otherName = role === 'austin' ? 'Madi' : 'Austin';
      const waitMsg = !player ? 'Cheer for Austin and Madi. Watch the TV for the start!' :
        austinIn && maddyIn ? 'Both phones ready. Start on the TV!' :
        'Ready to share this phone. ' + otherName + ' can also join separately.';
      body = (
        <CheerPad state={state} send={send} title={`YOU ARE IN, ${ROLE_NAME[role]}!`}>
          <p className="ou26c-dim">{waitMsg}</p>
        </CheerPad>
      );
    } else if (state.screen === 'reveal' && state.puzzle && role !== 'crowd') {
      const { id, board, misses } = state.puzzle;
      body = (
        <div className="ou26c-pad clue-phone">
          <p className="clue-eyebrow"><Paw /> The final clue <Paw /></p>
          <h1>Where should Cody look next?</h1>
          <ClueBoard key={id} phone board={board} miss={misses[role]}
            onCheck={(word, seq) => send({ t: 'vaultGuess', id, word, seq })}
            onShuffle={() => send({ t: 'vaultShuffle', id })} />
        </div>
      );
    } else if (state.screen === 'reveal') {
      body = role !== 'crowd' && state.vault ? <VaultPad role={role} keys={state.vault} send={send} /> :
        <div className="ou26c-pad ou26c-quiet">
          <h1>{state.phase === 'card' ? 'Merry Christmas!' : 'Eyes on the TV'}</h1>
          <p>{state.phase === 'card' ? 'You cracked the case! Check the mailbox together.' :
            state.puzzle ? 'Austin & Madi are solving the final clue.' :
            state.phase === 'playing' ? 'The vault is opening!' : 'Austin & Madi have the keys.'}</p>
        </div>;
    } else {
      const starName = state.star ? ROLE_NAME[state.star] : 'THEM';
      body = <CheerPad state={state} send={send} title={state.support === role ? 'TEAM UP WITH ' + starName : 'CHEER FOR ' + starName + '!'} support={state.support === role} />;
    }
  }

  return (
    <div className={`ou26c-root${role ? ` is-${role}` : ''}`}>
      <header className="ou26c-bar">
        <span className={`ou26c-dot is-${status}`} />
        <span className="ou26c-bar-room">ROOM {room}</span>
        {role && (
          <button className="ou26c-chip" onClick={changeRole}>
            {ROLE_NAME[role]} · change
          </button>
        )}
      </header>
      {body}
      {state?.soundLocked && state.phase !== 'film' && role && role !== 'crowd' && <div className="ou26c-toast">🔈 No sound yet: click once on the TV laptop.</div>}
    </div>
  );
}
