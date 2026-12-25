/**
 * The phone pads. Big touch targets, no game board: eyes stay on the TV.
 * Each pad gets the TV's public state and a `send` function.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ClientMsg } from '../net/transport';
import { CONFIG } from '../config';
import { PLAYER_NAMES } from '../../playerNames';
import { artUrl } from '../render/assets';
import type { CheerKind, PlayerRole, PublicState, Role, VaultKeys } from '../types';

type Send = (msg: ClientMsg) => void;

function buzz(ms = 15): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // No haptics on this phone. Fine.
  }
}

/** Send the newest value at most 30 times a second. */
function useThrottledSend<T>(send: (value: T) => void): (value: T) => void {
  const latest = useRef<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (value: T) => {
    latest.current = value;
    if (timer.current) return;
    sendRef.current(value);
    latest.current = null;
    timer.current = setTimeout(() => {
      timer.current = null;
      if (latest.current !== null) {
        sendRef.current(latest.current);
        latest.current = null;
      }
    }, 33);
  };
}

/** A horizontal drag track. Value goes from 0 (left) to 1 (right). */
function Track({ value, onChange, className, children }: { value: number; onChange(v: number): void; className: string; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);
  const end = (e: ReactPointerEvent) => {
    if (dragging.current === e.pointerId) dragging.current = null;
  };
  const read = (e: ReactPointerEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    const pad = 36;
    onChange(Math.max(0, Math.min(1, (e.clientX - rect.left - pad) / (rect.width - pad * 2))));
  };
  return (
    <div
      ref={ref}
      className={`ou26c-track ${className}`}
      onPointerDown={(e) => {
        // A cancelled gesture may have lost capture while the reconnect overlay was up.
        if (dragging.current !== null && e.currentTarget.hasPointerCapture(dragging.current)) return;
        dragging.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        read(e);
      }}
      onPointerMove={(e) => dragging.current === e.pointerId && read(e)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div className="ou26c-track-line" />
      <div className="ou26c-thumb" style={{ left: `calc(36px + (100% - 72px) * ${value})` }}>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- role picker

const ROLE_INFO: { role: Role; name: string; art: string; line: string }[] = [
  { role: 'austin', name: 'AUSTIN', art: 'hub/austin-portrait', line: 'Basketball · Protein' },
  { role: 'maddy', name: 'MADI', art: 'hub/maddy-portrait', line: 'Boba · Guinea pigs · Volleyball' },
  { role: 'crowd', name: 'FAMILY CHEER SQUAD', art: 'hub/family-badge', line: 'Cheer for Austin and Madi' },
];

export function RolePicker({ state, clientId, choice, onPick, children }: {
  state: PublicState | null; clientId: string | null; choice: Role | null; onPick(role: Role): void; children: React.ReactNode;
}) {
  const taken = (role: Role) => role !== 'crowd' && !!state?.roster.some((r) => r.role === role && r.connected && r.clientId !== clientId);
  return (
    <div className="ou26c-pad ou26c-roles">
      <h1>WHO ARE YOU?</h1>
      {ROLE_INFO.map((r) => (
        <button key={r.role} className={`ou26c-role is-${r.role}`} aria-pressed={choice === r.role} disabled={taken(r.role)} onClick={() => onPick(r.role)}>
          <img src={artUrl(r.art)} alt="" className="ou26c-role-art" />
          <span>
            <b>{r.name}</b>
            <small>{taken(r.role) ? 'Already taken' : choice === r.role ? 'Joining… Tap to cancel' : r.line}</small>
          </span>
        </button>
      ))}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- mini-game pad

const PLAYER_ART: Record<string, string> = { austin: 'hub/austin-portrait', maddy: 'hub/maddy-portrait' };

/** The active player's pad: one slide track and one big button, labelled by the mini-game. */
export function GamePad({ state, role, send }: { state: PublicState; role: Role; send: Send }) {
  const [x, setX] = useState(0.5);
  const sendX = useThrottledSend<number>((value) => send({ t: 'move', x: value }));
  const set = (value: number) => {
    const clamped = Math.max(0, Math.min(1, value));
    setX(clamped);
    sendX(clamped);
  };
  const held = useRef<number | null>(null);
  const waitingForBall = state.screen === 'game1' && state.phase === 'playing' && state.canShoot === false;
  const down = (e: ReactPointerEvent<HTMLElement>) => {
    e.preventDefault();
    if (state.screen === 'game4') {
      // A bump (or ready tap) has no hold duration and needs no matching release.
      buzz(20);
      send({ t: 'action', down: true });
      return;
    }
    if (waitingForBall || held.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    held.current = e.pointerId;
    buzz(20);
    send({ t: 'action', down: true });
  };
  const up = (e?: ReactPointerEvent) => {
    if (held.current === null || (e && held.current !== e.pointerId)) return;
    held.current = null;
    send({ t: 'action', down: false });
  };
  const tap2 = (e: ReactPointerEvent<HTMLElement>) => {
    e.preventDefault();
    buzz(20);
    send({ t: 'action', down: true, b: 2 });
  };
  // Never leave the button "held" on the TV if this pad goes away.
  useEffect(() => up, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pad = state.pad;
  const hoops = state.screen === 'game1';
  const boba = state.screen === 'game2';
  const protein = state.screen === 'game3';
  const guinea = state.screen === 'game4';
  const playing = state.phase === 'playing';
  let label = pad?.action ?? 'GO!';
  let sub = guinea ? 'when the TV says BUMP!' : pad?.hold ? 'tap or hold' : 'tap';
  if (state.phase === 'brief') {
    label = "I'M READY!";
    sub = role !== state.star && state.star ? 'Pass the phone to ' + PLAYER_NAMES[state.star].toUpperCase() : 'read the mission on the TV first';
  } else if (state.phase === 'ready') {
    label = 'GET SET…';
    sub = '';
  } else if (state.phase === 'card') {
    label = 'CONTINUE ▶';
    sub = '';
  } else if (waitingForBall) {
    label = 'GET READY';
    sub = 'set your next shot';
  }

  return (
    <div className={`ou26c-pad ou26c-game is-${role}${hoops ? ' is-hoops' : boba ? ' is-boba' : protein ? ' is-protein' : guinea ? ' is-guinea' : ''}`}>
      <div className="ou26c-hint">
        {state.star && PLAYER_NAMES[state.star].toUpperCase()} · {state.gameTitle}
        {state.lives > 0 && <> · {(boba ? '⭐' : '❤️').repeat(Math.min(6, state.lives))}</>}
      </div>
      {(pad?.action || !playing) && (
        <button className={`ou26c-big ${playing ? 'is-move is-slam' : 'is-fire'}`} disabled={state.phase === 'ready'} aria-disabled={waitingForBall} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
          {label}
          {sub && <small>{sub}</small>}
        </button>
      )}
      {pad?.action2 && playing && (
        <button className="ou26c-big is-move is-flip" onPointerDown={tap2}>
          {pad.action2}
          <small>tap</small>
        </button>
      )}
      {pad?.move && ((!boba && !guinea) || playing) && (
        <div className="ou26c-aim">
          <div className="ou26c-label">{pad.move}</div>
          <Track value={x} onChange={set} className={pad.action ? 'is-aim is-tall' : 'is-catch'}>
            {boba ? <img src={artUrl('boba/cup')} alt="" className="ou26c-thumb-art" /> :
              hoops ? <img src={artUrl('hoops/ball')} alt="" className="ou26c-thumb-art" /> :
              protein ? <img src={artUrl('protein/shaker')} alt="" className="ou26c-thumb-art" /> :
              guinea ? <img src={artUrl('guinea/volley-bump')} alt="Gerald" className="ou26c-thumb-art" /> :
              PLAYER_ART[role] ? <img src={artUrl(PLAYER_ART[role])} alt="" className="ou26c-thumb-art" /> : '🎯'}
          </Track>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- cheer

const CHEERS: { kind: CheerKind; label: string; art: string }[] = [
  { kind: 'swish', label: 'SWISH!', art: 'hoops/ball' },
  { kind: 'boba', label: 'BOBA BOOST!', art: 'boba/cup' },
  { kind: 'squeak', label: 'SQUEAK!', art: 'guinea/gerald-run1' },
  { kind: 'confetti', label: 'CONFETTI!', art: 'hub/family-badge' },
];

export function CheerPad({ state, send, title, children, support }: { support?: boolean; state: PublicState; send: Send; title: string; children?: React.ReactNode }) {
  const taps = useRef<number[]>([]);
  const cheer = (kind: CheerKind) => {
    const now = Date.now();
    taps.current = taps.current.filter((t) => now - t < 1000);
    if (taps.current.length >= 5) return;
    taps.current.push(now);
    buzz();
    send({ t: 'cheer', kind });
  };
  const inStage = state.screen.startsWith('game');
  return (
    <div className="ou26c-pad ou26c-cheer">
      <div className="ou26c-hint">{title}</div>
      {children}
      {support && (
        <button className="ou26c-assist" disabled={state.phase !== 'playing' || !!state.assistWait || state.hype >= 100}
          onClick={() => { buzz(25); send({ t: 'assist' }); }}>
          {state.phase !== 'playing' ? 'Watch the TV' : state.hype >= 100 ? 'Meter full!' : state.assistWait ? 'Ready in ' + state.assistWait + 's' :
            state.star === 'austin' ? 'Madi’s Boba Boost' : 'Austin’s Alley-oop'}
          <small>+{CONFIG.hype.siblingBoost} family hype</small>
        </button>
      )}
      <div className="ou26c-cheers">
        {CHEERS.map((c) => (
          <button key={c.kind} disabled={inStage && state.phase !== 'playing'} className={`ou26c-cheerbtn is-${c.kind}`} onPointerDown={() => cheer(c.kind)}>
            <img src={artUrl(c.art)} alt="" className="ou26c-cheer-art" />
            {c.label}
          </button>
        ))}
      </div>
      {inStage && (
        <div className="ou26c-hype">
          <div className="ou26c-label">FAMILY HYPE METER</div>
          <div className="ou26c-hypebar">
            <div style={{ width: `${Math.min(100, state.hype)}%` }} />
          </div>
          <small>{state.phase !== 'playing' ? 'Cheers open during play' : state.rewardLabel ?? 'Fill the meter for extra time!'}</small>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- quiz

export function QuizPad({ state, send }: { state: PublicState; send: Send }) {
  const quiz = state.quiz;
  const [text, setText] = useState('');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = form.current?.closest<HTMLElement>('.ou26c-root');
    if (!root || !viewport) return;
    const resize = () => { root.style.height = viewport.height + 'px'; };
    resize();
    viewport.addEventListener('resize', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      root.style.removeProperty('height');
    };
  }, []);

  if (!quiz) return null;
  const isHomework = quiz.kind === 'homework';
  const heartsLeft = Math.max(0, quiz.maxStrikes - quiz.strikes);

  return (
    <div className="ou26c-pad ou26c-quiz">
      <div className="ou26c-hint">
        {isHomework ? 'QUIZ' : 'BIRD'} {quiz.index + 1} / {quiz.total} · {isHomework
          ? heartsLeft + ' ♥ · ' + quiz.seconds + 's'
          : 'STRIKES ' + quiz.strikes + ' / ' + quiz.maxStrikes}
      </div>
      <div className="ou26c-prompt">{quiz.prompt}</div>

      {quiz.mode === 'text' ? (
        <form
          ref={form}
          className="ou26c-textform"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim() || quiz.locked) return;
            buzz();
            send({ t: 'quizText', q: quiz.index, text: text.trim() });
          }}
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 32))}
            placeholder={quiz.placeholder ?? 'Type your answer…'}
            disabled={quiz.locked}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Spelling answer"
            enterKeyHint="send"
          />
          <button className="ou26c-big is-fire" type="submit" disabled={quiz.locked || !text.trim()}>
            SUBMIT ANSWER!
          </button>
        </form>
      ) : (
        <div className="ou26c-answers">
          {quiz.options.map((option, i) => (
            <button
              key={`${quiz.index}-${i}`}
              className={'ou26c-answer' + (quiz.correctChoice === i ? ' is-right' : '')}
              disabled={quiz.locked || quiz.eliminated.includes(i)}
              onClick={() => {
                buzz();
                send({ t: 'quizAnswer', q: quiz.index, choice: i });
              }}
            >
              <b>{quiz.options.length === 2 ? (i === 0 ? 'T' : 'F') : 'ABCD'[i]}</b>
              {option}
            </button>
          ))}
        </div>
      )}

      {quiz.locked ? (
        <div className="ou26c-correct">
          {quiz.feedback ?? 'Correct!'}
          <button className="ou26c-small" onClick={() => send({ t: 'advance' })}>
            NEXT ▶
          </button>
        </div>
      ) : isHomework ? (
        <div className="ou26c-miss" role="status">{quiz.feedback}</div>
      ) : quiz.birdMode === 'sight' ? (
        <div className="ou26c-dim">Look at the bird on the TV.</div>
      ) : (
        <button className="ou26c-small" onClick={() => send({ t: 'action', down: true })}>
          🔊 PLAY THE SOUND AGAIN
        </button>
      )}
    </div>
  );
}

export function VaultPad({ keys, role, send }: { keys: VaultKeys; role: PlayerRole; send: Send }) {
  const sendRef = useRef(send);
  sendRef.current = send;
  const pointer = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>();
  const release = () => {
    if (pointer.current === null) return;
    pointer.current = null;
    clearInterval(timer.current);
    sendRef.current({ t: 'vaultKey', down: false });
  };
  useEffect(() => {
    window.addEventListener('blur', release);
    window.addEventListener('pagehide', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      release();
      window.removeEventListener('blur', release);
      window.removeEventListener('pagehide', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, []);
  const other = role === 'austin' ? 'Madi' : 'Austin';
  return (
    <div className="ou26c-pad ou26c-vault">
      <h1>{keys.mode === 'dual' ? role + '’s key' : 'Shared key'}</h1>
      <button className="ou26c-key"
        onPointerDown={e => {
          if (pointer.current !== null || e.button !== 0) return;
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          buzz();
          const renew = () => sendRef.current({ t: 'vaultKey', down: true });
          renew();
          timer.current = setInterval(renew, 200);
        }}
        onPointerUp={e => { if (pointer.current === e.pointerId) release(); }}
        onLostPointerCapture={e => { if (pointer.current === e.pointerId) release(); }}
        onPointerCancel={release}
        onContextMenu={e => e.preventDefault()}>
        <svg viewBox="0 0 120 120" aria-hidden>
          <path fillRule="evenodd" d="M51 58a31 31 0 1 1 15 12L51 85l8 8-10 10-8-8-9 9 7 7-6 6H12V97zM68 40a12 12 0 1 0 24 0 12 12 0 0 0-24 0" />
        </svg>
        {keys[role] ? 'Keep holding!' : 'Hold to unlock'}
        <span><i style={{ width: keys.percent + '%' }} /></span>
      </button>
      <p>{keys.mode === 'dual' ? 'Hold at the same time as ' + other + '.' : 'Austin & Madi, hold the key together.'}</p>
    </div>
  );
}
