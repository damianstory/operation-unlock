import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack, type VoiceLine } from '../../audio/soundtrack';
import { BOARD, CONFIG } from '../../config';
import { effectiveRoles } from '../../minigames/roles';
import { Hoops } from '../../minigames/Hoops';
import { Boba } from '../../minigames/Boba';
import { CourtOverlay, LockVictory, type CourtState } from './CourtOverlay';
import { Protein } from '../../minigames/Protein';
import { OrbitOverlay, type OrbitState } from './OrbitOverlay';
import { CafeOverlay } from './CafeOverlay';
import type { GameInfo } from '../../minigames/registry';
import type { MiniGame, MiniHud, MiniInput } from '../../minigames/MiniGame';
import { artUrl } from '../../render/assets';
import { theatreFrame } from '../../render/theatre';
import type { PlayerRole, Screen } from '../../types';
import { MissionRail } from '../MissionRail';
import { Tumblers } from '../Tumblers';
import type { HostSession, InputHandler } from '../useHostSession';

/** What HostApp can ask the running mini-game to do. */
export interface GameApi {
  /** Dev toolbar: win now. */
  debugWin(): void;
}

interface Props {
  info: GameInfo;
  session: HostSession;
  unlocked: boolean[];
  hype: number;
  spendHype(): boolean;
  /** The screen puts its phone-input handler here; HostApp forwards messages to it. */
  inputRef: MutableRefObject<InputHandler | null>;
  apiRef: MutableRefObject<GameApi | null>;
  debugOpen: boolean;
  /** Called at the moment the game is won (progress is saved right away). */
  onWin(): void;
  /** Called when the win card is done. */
  onDone(): void;
  /** Called when both tries on this round fail: reset Austin & Maddy back to Round 1! */
  onTeamWipeout(): void;
}

type Phase = 'brief' | 'ready' | 'playing' | 'won' | 'lost' | 'wipeout';

interface View {
  phase: Phase;
  count: number;
  attempt: number;
  controller: PlayerRole | null;
  hud: MiniHud;
  court?: CourtState;
  orbit?: OrbitState;
  celebration: boolean;
  rewardLabel?: string;
}

const NAME: Record<PlayerRole, string> = { austin: 'AUSTIN', maddy: 'MADDY' };
const PORTRAIT: Record<PlayerRole, string> = { austin: 'hub/austin-portrait', maddy: 'hub/maddy-portrait' };
const MAX_TRIES = CONFIG.team.maxTriesPerRound;

/** One mini-game on the TV: how-to card, countdown, play, then a win, 1 retry, or team wipeout. */
export function MiniGameScreen({ info, session, unlocked, hype, spendHype, inputRef, apiRef, debugOpen, onWin, onDone, onTeamWipeout }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<View | null>(null);

  // Props that change often are read through refs, so the game loop is created once per game.
  const live = useRef({ session, onWin, onDone, onTeamWipeout, debugOpen, hype });
  live.current = { session, onWin, onDone, onTeamWipeout, debugOpen, hype };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let attempt = 1;
    let game: MiniGame = info.create(attempt, Date.now());
    let phase: Phase = 'brief';
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lockPlayed = false;
    soundtrack.say(`round${info.slot}` as VoiceLine);
    let phaseStart = performance.now();
    let lastBeep = 4;
    let controller: PlayerRole | null = null;
    let viewKey = '';
    let raf = 0;
    let last = performance.now();
    let doneCalled = false;
    let wipeoutCalled = false;

    const keys = { left: false, right: false };
    const input: MiniInput = { pointer: null, axis: 0, down: false, pressed: false, released: false, pressed2: false };
    // Button edges arrive between frames; they are kept here until the next frame uses them.
    let pendingPress = false;
    let pendingRelease = false;
    let pendingPress2 = false;

    const setPhase = (next: Phase, now = performance.now()) => {
      phase = next;
      phaseStart = now;
      if (next === 'ready') lastBeep = 4;
    };

    const press = () => {
      if (!input.down) pendingPress = true;
      input.down = true;
    };
    const release = () => {
      if (input.down) pendingRelease = true;
      input.down = false;
    };

    const retry = () => {
      attempt++;
      game = info.create(attempt, Date.now());
      input.pointer = null;
      setPhase('ready');
    };

    const finish = () => {
      if (doneCalled) return;
      doneCalled = true;
      live.current.onDone();
    };

    const wipeout = () => {
      if (wipeoutCalled) return;
      wipeoutCalled = true;
      live.current.onTeamWipeout();
    };

    /** Space, click, phone button or phone "advance" while a card shows. Returns true if it was used. */
    const advance = (): boolean => {
      const age = performance.now() - phaseStart;
      if (phase === 'brief' && age > 500) {
        setPhase('ready');
        return true;
      }
      if (phase === 'lost' && age > 900) {
        retry();
        return true;
      }
      if (phase === 'wipeout' && age > 1200) {
        wipeout();
        return true;
      }
      if (phase === 'won' && age > (info.id === 'hoops' ? 1200 : 1550)) {
        finish();
        return true;
      }
      return phase !== 'playing';
    };

    // ---- phone input (already filtered to joined phones by the session)
    inputRef.current = (msg, role) => {
      if (role === 'crowd' || role !== controller) return;
      if (msg.t === 'advance') {
        advance();
      } else if (msg.t === 'move') {
        input.pointer = msg.x;
      } else if (msg.t === 'action') {
        if (msg.b === 2) {
          if (msg.down && !advance()) pendingPress2 = true;
        } else if (msg.down) {
          if (!advance()) press();
        } else {
          release();
        }
      }
    };

    apiRef.current = {
      debugWin: () => {
        if (phase === 'playing' || phase === 'ready' || phase === 'brief') {
          setPhase('playing');
          game.status = 'won';
        }
      },
    };

    // ---- laptop input (always on)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'ArrowLeft' || (e.code === 'KeyA' && !e.shiftKey)) keys.left = true;
      else if (e.code === 'ArrowRight' || (e.code === 'KeyD' && !e.shiftKey)) keys.right = true;
      else if (e.code === 'KeyK' && live.current.debugOpen) apiRef.current?.debugWin();
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!advance()) press();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        if (!advance()) pendingPress2 = true;
      }
      if (keys.left || keys.right) input.pointer = null; // the keyboard takes over from the mouse / phone
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp' || e.code === 'KeyW') release();
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * BOARD.width;
      input.pointer = game instanceof Boba ? Boba.pointerAt(x) :
        Math.max(0, Math.min(1, (x - BOARD.left) / (BOARD.right - BOARD.left)));
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (!advance()) {
        onPointerMove(e);
        press();
      }
    };
    const onPointerUp = () => release();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    // ---- the loop
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { session: s } = live.current;
      const age = (now - phaseStart) / 1000;

      // Who holds the controller: the star of this game, or the other sibling if the star's phone is away.
      controller = effectiveRoles(info.star, { austin: s.present('austin'), maddy: s.present('maddy') }).shooter;

      let count = 0;
      if (phase === 'ready') {
        count = 3 - Math.floor(age);
        if (count < lastBeep && count > 0) {
          lastBeep = count;
          sfx.beep();
        }
        if (age >= 3) {
          sfx.go();
          setPhase('playing', now);
        }
      }
      if (phase === 'won' && age > CONFIG.timing.stageClearSeconds) finish();

      input.axis = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      input.pressed = pendingPress;
      input.released = pendingRelease;
      input.pressed2 = pendingPress2;
      pendingPress = false;
      pendingRelease = false;
      pendingPress2 = false;

      if (phase === 'playing') {
        if (game.canUseHype && spendHype()) game.addLife();
        game.tick(dt, input);
        if (game.status === 'won') {
          sfx.fanfare();
          if (info.id === 'guinea') soundtrack.say('tumbler');
          setPhase('won', now);
          live.current.onWin();
        } else if (game.status === 'lost') {
          sfx.fail();
          if (attempt >= MAX_TRIES) {
            soundtrack.say('wipeout');
            setPhase('wipeout', now);
          } else {
            soundtrack.say('try-again');
            setPhase('lost', now);
          }
        }
      } else {
        // Keep confetti and sparks moving behind the cards.
        game.fx.update(dt);
      }
      for (const snd of game.drainSounds()) {
        if (snd.name === 'coin') sfx.coin(snd.arg);
        else sfx[snd.name]();
      }

      const k = canvas.width / BOARD.width;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.save();
      const reduced = CONFIG.reducedMotion || motion.matches;
      const winAge = phase === 'won' ? (now - phaseStart) / 1000 : 0;
      const celebration = winAge >= (game instanceof Hoops ? .7 : .9);
      if (game instanceof Hoops) game.frameCourt(ctx, dt, live.current.hype, winAge, reduced);
      if (game instanceof Protein) game.reduced = reduced;
      if (game instanceof Boba) {
        game.reduced = reduced;
        game.winAge = winAge;
      }
      if (info.id !== 'guinea' && !lockPlayed && winAge >= (game instanceof Hoops ? 1.13 : 1.33)) {
        lockPlayed = true;
        sfx.lock();
        soundtrack.say('tumbler');
      }
      if (!reduced && game.shake > 0.3) ctx.translate((Math.random() - 0.5) * game.shake * 2, (Math.random() - 0.5) * game.shake * 2);
      if (game instanceof Protein && phase === 'brief') game.drawBackdrop(ctx);
      else game.draw(ctx);
      game.fx.draw(ctx);
      ctx.restore();
      if (info.id === 'guinea') ctx.drawImage(theatreFrame(), 0, 0);

      const hud = game.hud();
      const court = game instanceof Hoops ? {
        streak: game.streak, money: game.nextIsMoney && !game.ball, moreTime: game.moreTime,
        stage: game.stage, highShot: !!game.ball && game.ball.y < 235,
      } : undefined;
      const orbit = game instanceof Protein ? {
        wave: game.wave, power: Math.ceil(game.power), hair: Math.ceil(game.hairSplat * 20) * 5,
      } : undefined;
      const rewardLabel = game instanceof Boba || game instanceof Protein ? game.rewardLabel :
        game instanceof Hoops && !game.moreTime ? 'Time boosts used · Light up the stands!' : undefined;
      const next: View = { phase, count, attempt, controller, hud, court, orbit, celebration, rewardLabel };
      const key = [
        phase, count, attempt, controller, hud.lives, hud.maxLives, hud.goalValue,
        hud.timeLeft === null ? '' : Math.ceil(hud.timeLeft), hud.score, Math.round(hud.progress * 100),
        court?.streak, court?.money, court?.stage, celebration, court?.highShot, rewardLabel, orbit?.power, orbit?.hair,
      ].join('|');
      if (key !== viewKey) {
        viewKey = key;
        setView(next);
      }
      s.setPublic({
        phase: phase === 'playing' ? 'playing' : phase === 'ready' ? 'ready' : phase === 'brief' ? 'brief' : 'card',
        controller,
        star: info.star,
        pad: info.pad,
        gameTitle: info.title,
        canShoot: game instanceof Hoops ? game.canShoot : undefined,
        rewardLabel,
        lives: hud.lives,
      });

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // Keep the canvas sharp at the size it is shown (capped for speed).
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(2, Math.max(0.5, (rect.width / BOARD.width) * (window.devicePixelRatio || 1)));
      canvas.width = Math.round(BOARD.width * scale);
      canvas.height = Math.round(BOARD.height * scale);
    };
    resize();
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(raf);
      sfx.stopLoops();
      inputRef.current = null;
      apiRef.current = null;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }, [info, inputRef, apiRef, spendHype]);

  const hud = view?.hud;
  const phase = view?.phase ?? 'brief';
  const other: PlayerRole = info.star === 'austin' ? 'maddy' : 'austin';

  return (
    <div className={`ou26-screen ou26-stage is-${info.id}`}>
      <canvas ref={canvasRef} className="ou26-canvas" width={BOARD.width} height={BOARD.height} />

      {view && info.id !== 'guinea' && (view.celebration
        ? <LockVictory slot={info.slot} controller={view.controller} />
        : <>
            {view.court && <CourtOverlay {...view} court={view.court} room={session.room} hype={hype} />}
            {info.id === 'boba' && <CafeOverlay {...view} lives={view.hud.lives} room={session.room} hype={hype} />}
            {view.orbit && <OrbitOverlay {...view} orbit={view.orbit} room={session.room} hype={hype} />}
          </>)}

      {info.id === 'guinea' && <>
      <aside className="ou26-hud is-left">
        <div className="ou26-hud-stage">ROUND {info.slot} / 5</div>
        <div className={`ou26-try-pill${(view?.attempt ?? 1) >= MAX_TRIES ? ' is-final' : ''}`}>
          {(view?.attempt ?? 1) >= MAX_TRIES ? `FINAL TRY · ${MAX_TRIES} / ${MAX_TRIES}` : `TRY ${view?.attempt ?? 1} / ${MAX_TRIES}`}
        </div>
        <div className={`ou26-turn is-${info.star}`}>
          <img src={artUrl(PORTRAIT[info.star])} alt={NAME[info.star]} className="ou26-turn-art" />
          <b>{NAME[info.star]}</b>
          <small>{info.short}</small>
          <em>{view?.controller ? `${NAME[view.controller]}'s phone` : 'Laptop controls'}</em>
        </div>
        {hud && hud.maxLives > 0 && (
          <div className="ou26-lives">
            <small>LIVES</small>
            <div className="ou26-hearts">
              {Array.from({ length: Math.max(hud.maxLives, hud.lives) }, (_, i) => (
                <span key={i}>{i < hud.lives ? '❤️' : '🖤'}</span>
              ))}
            </div>
          </div>
        )}
        <div className="ou26-howto">
          <small>CONTROLS</small>
          {info.pad.move && <em>Slide or ← → / mouse: {info.pad.move.toLowerCase()}</em>}
          {info.pad.action && (
            <em>
              {info.pad.action2 ? 'Button / ↑' : 'Button / Space / click'}: {info.pad.action.replace(/[▲▼] /, '').toLowerCase()}
            </em>
          )}
          {info.pad.action2 && <em>Button / ↓: {info.pad.action2.replace(/[▲▼] /, '').toLowerCase()}</em>}
        </div>
        <div className="ou26-catch">
          <small>{NAME[other]} &amp; FAMILY</small>
          <em>cheer on your phones: a full hype meter = +1 life</em>
        </div>
      </aside>

      <aside className="ou26-hud is-right">
        <div className="ou26-hud-stage">THE VAULT</div>
        <Tumblers unlocked={unlocked} compact />
        <div className="ou26-remaining">
          <small>{hud?.goalLabel ?? 'GOAL'}</small>
          <b>{hud?.goalValue ?? ''}</b>
          <div className="ou26-goal-bar">
            <div style={{ width: `${Math.round((hud?.progress ?? 0) * 100)}%` }} />
          </div>
        </div>
        {hud && hud.timeLeft !== null && (
          <div className={`ou26-clock${hud.timeLeft <= 10 ? ' is-low' : ''}`}>
            <small>TIME</small>
            <b>{Math.max(0, Math.ceil(hud.timeLeft))}</b>
          </div>
        )}
        <div className="ou26-hype">
          <small>FAMILY HYPE</small>
          <div className="ou26-hype-bar">
            <div style={{ width: `${Math.min(100, hype)}%` }} />
          </div>
          <em>full meter = +1 life</em>
        </div>
        <div className="ou26-jointag">
          JOIN: <b>{session.room}</b>
        </div>
      </aside>

      {phase === 'brief' && (
        <div className="ou26-titlecard is-brief">
          <MissionRail current={`game${info.slot}` as Screen} unlocked={unlocked} />
          <div className="ou26-brief-head">
            <img src={artUrl(PORTRAIT[info.star])} alt={NAME[info.star]} className="ou26-brief-portrait" />
            <div>
              <div className="ou26-kicker">
                ROUND {info.slot} · {NAME[info.star]}&apos;S MISSION
              </div>
              <h2>{info.title}</h2>
            </div>
          </div>
          <p className="ou26-objective">{info.objective}</p>
          <div className="ou26-legend">
            {info.legend.map((item) => (
              <div key={item.label} className={`ou26-legend-chip${item.tone ? ` is-${item.tone}` : ''}`}>
                <img src={artUrl(item.art)} alt="" />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
          <ul className="ou26-rules">
            {info.howTo.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="ou26-skip">{NAME[info.star]}: press your button (or Space) when you are ready</div>
        </div>
      )}

      </>}

      {phase === 'ready' && view && (
        <div className="ou26-countdown" key={view.count}>
          {view.count > 0 ? view.count : 'GO!'}
        </div>
      )}

      {phase === 'lost' && view && (
        <div className="ou26-clearcard is-lost">
          <div className="ou26-kicker">
            TRY {view.attempt} OF {MAX_TRIES} FAILED · FINAL CHANCE NEXT
          </div>
          <h2>SO CLOSE!</h2>
          <p className="ou26-objective">{info.objective}</p>
          <p>One retry left! Lose again and Austin &amp; Maddy start back at Round 1 as a team.</p>
          <div className="ou26-skip">Press your button, click, or press Space for your FINAL TRY</div>
        </div>
      )}

      {phase === 'wipeout' && (
        <div className="ou26-clearcard is-lost is-wipeout">
          <div className="ou26-kicker">BOTH TRIES USED · TEAM WIPEOUT</div>
          <h2>BACK TO ROUND 1!</h2>
          <p className="ou26-objective">Each round allows 1 retry before a full team reset.</p>
          <p>Shake it off — Austin &amp; Maddy start over from Round 1 together!</p>
          <div className="ou26-skip">Press your button, click, or press Space to restart from Round 1</div>
        </div>
      )}

      {phase === 'won' && info.id === 'guinea' && (
        <div className="ou26-clearcard">
          <MissionRail current={(info.slot === 4 ? 'birds' : `game${info.slot + 1}`) as Screen} unlocked={unlocked} />
          <div className="ou26-kicker">ROUND {info.slot} CLEAR</div>
          <h2>TUMBLER {info.slot} CRACKED!</h2>
          <div className="ou26-clear-tile">{CONFIG.revealCharactersEarly ? CONFIG.code[info.slot - 1] : '🔓'}</div>
          <p>{info.slot === 4 ? 'All four tumblers are open! Next up: the mystery final lock…' : `Next up: ${NAME[other]}!`}</p>
          <div className="ou26-skip">Space, click or phone to continue</div>
        </div>
      )}
    </div>
  );
}
