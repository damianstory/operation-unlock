import { useCallback, useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type RefObject } from 'react';
import { ClueBoard, GoldTile, Paw } from '../../ClueBoard';
import { ANSWER, isTileWord } from '../../state/clues';
import { makeClientId } from '../../net/roomCode';
import { sfx } from '../../audio/sfx';
import { PLAYER_NAMES } from '../../../playerNames';
import { soundtrack } from '../../audio/soundtrack';
import { CONFIG } from '../../config';
import { artUrl } from '../../render/assets';
import type { PlayerRole, VaultKeys, VaultMiss } from '../../types';
import { ConfettiCanvas, type ConfettiHandle } from '../ConfettiCanvas';
import type { HostSession, InputHandler } from '../useHostSession';
import { VaultHold } from '../vaultKeys';
import type { GameApi } from './MiniGameScreen';
import './vault.css';

interface Props {
  session: HostSession;
  inputRef: MutableRefObject<InputHandler | null>;
  apiRef: MutableRefObject<GameApi | null>;
  resume?: 'keys' | 'puzzle' | 'solved';
  board: string;
  onCheckpoint(stage: 'puzzle' | 'solved'): void;
  onShuffle(): void;
  onRestart(): void;
}

const BOLTS = [0.38, 0.88, 1.38, 1.9];
type Stage = 'keys' | 'opening' | 'gifts' | 'puzzle' | 'solved';

// Warm the movie during Birds. Only mount the vault controls after the handoff.
export function VaultReveal({ active, ...props }: Props & { active: boolean }) {
  const film = useRef<HTMLVideoElement>(null);
  const [reduced] = useState(() => CONFIG.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <div className={'ou26-screen ou26-reveal' + (reduced ? ' is-still' : '')} hidden={!active}
      style={{ backgroundImage: 'url(' + artUrl('vault/closed') + ')' }}>
      {!reduced && <video className="vault-film" ref={film} src="/art2026/vault/reveal.mp4" preload="auto" muted playsInline aria-hidden />}
      {active && <VaultSequence {...props} film={film} reduced={reduced} />}
    </div>
  );
}

function VaultSequence({ session: { present, setPublic }, film, reduced, inputRef, apiRef, onRestart,
  resume, board, onCheckpoint, onShuffle }:
  Props & { film: RefObject<HTMLVideoElement>; reduced: boolean }) {
  const [stage, setStage] = useState<Stage>(resume ?? 'keys');
  const [id] = useState(makeClientId);
  const [misses, setMisses] = useState<Record<PlayerRole | 'host', VaultMiss>>({
    austin: { count: 0, seq: '' },
    maddy: { count: 0, seq: '' },
    host: { count: 0, seq: '' },
  });
  const solved = useRef(resume === 'solved');
  const [celebrating] = useState(resume !== 'solved');
  const [keys, setKeys] = useState<VaultKeys>({ mode: 'host', percent: 0, austin: false, maddy: false });
  const [confirming, setConfirming] = useState(false);
  const confetti = useRef<ConfettiHandle>(null);
  const dial = useRef<HTMLDivElement>(null);
  const host = useRef(false);

  const waiting = stage === 'keys';
  useEffect(() => {
    if (waiting) film.current?.classList.remove('visible');
  }, [waiting, film]);

  useEffect(() => {
    if (!waiting) return;
    const hold = new VaultHold();
    const settle = performance.now() + 500;
    const open = () => setStage('opening');
    const release = () => { host.current = false; };
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || (e.target instanceof HTMLButtonElement && !e.target.matches('.vault-hold'))) return;
      e.preventDefault();
      host.current = true;
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') release(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    inputRef.current = (msg, role, id) => {
      if (role !== 'crowd' && msg.t === 'vaultKey') hold.phone(role, id, msg.down, performance.now());
    };
    apiRef.current = { debugWin: open };
    const tick = setInterval(() => {
      const now = performance.now();
      const value = hold.read(now, present, host.current && now >= settle);
      setKeys(prev => prev.mode === value.mode && prev.percent === value.percent && prev.austin === value.austin && prev.maddy === value.maddy ? prev : value);
      if (value.percent === 100) open();
    }, 40);
    return () => {
      clearInterval(tick);
      inputRef.current = null;
      apiRef.current = null;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [waiting, apiRef, inputRef, present]);

  useEffect(() => {
    setPublic({
      phase: stage === 'keys' ? 'ready' : stage === 'solved' ? 'card' : 'playing',
      vault: stage === 'keys' ? keys : null,
      puzzle: stage === 'puzzle' ? { id, board, misses: { austin: misses.austin, maddy: misses.maddy } } : null,
    });
  }, [keys, stage, setPublic, board, id, misses]);

  useEffect(() => {
    return () => {
      setPublic({ vault: null, puzzle: null });
      soundtrack.setTrack(null);
    };
  }, [setPublic]);

  useEffect(() => {
    if (stage !== 'opening') return;
    const video = film.current;
    const wheel = dial.current;
    let playing = !!video && !video.error;
    let lastAdvance = performance.now();
    let elapsed = 0, bolt = 0, raf = 0;
    if (video && playing) {
      video.currentTime = 0;
      video.play().catch(() => { playing = false; });
    }

    // Follow the media clock through the bolt release. If playback fails or
    // stalls, finish from the same point on a wall clock using the two stills.
    const tick = (now: number) => {
      if (playing && video) {
        if (video.currentTime > elapsed) {
          elapsed = video.currentTime;
          lastAdvance = now;
          video.classList.add('visible');
        } else if (video.error || now - lastAdvance > 850) {
          playing = false;
          lastAdvance = now;
          video.pause();
        }
      }
      if (!playing) {
        elapsed += (now - lastAdvance) / 1000;
        lastAdvance = now;
      }
      if (wheel && !reduced) {
        // Wind back under the player's hand, then spin twice, brake and
        // retract flush with the door just before it swings out at 2.2s.
        const t = Math.min(1, elapsed / 1.9);
        const retract = Math.min(1, Math.max(0, (elapsed - 1.9) / 0.3));
        const angle = -60 + 360 * (1 - Math.cos(Math.PI * t));
        wheel.style.transform = `rotate(${angle}deg) scale(${1 - 0.12 * retract})`;
        wheel.style.opacity = String(1 - retract);
      }
      if (bolt < BOLTS.length && elapsed >= BOLTS[bolt]) {
        sfx.lock();
        bolt++;
      }
      if (bolt === BOLTS.length && elapsed >= 2.2) {
        sfx.whoosh();
        soundtrack.setTrack('vault');
        bolt++;
      }
      if (playing ? video?.ended : elapsed >= 2.6) {
        setStage('gifts');
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      video?.pause();
    };
  }, [stage, film, reduced]);

  useEffect(() => {
    if (stage !== 'gifts') return;
    sfx.vault();
    const timer = setTimeout(() => {
      setStage('puzzle');
      onCheckpoint('puzzle');
    }, 1950);
    return () => clearTimeout(timer);
  }, [stage, onCheckpoint]);

  const check = useCallback((word: string, who: PlayerRole | 'host', seq?: string) => {
    if (stage !== 'puzzle' || solved.current || !isTileWord(word)) return;
    if (word !== ANSWER) {
      setMisses(prev => ({ ...prev, [who]: { count: prev[who].count + 1, seq: seq ?? '' } }));
      if (who === 'host') sfx.bumper();
      return;
    }
    // Two phones can submit in the same React batch. Latch before any effects.
    solved.current = true;
    onCheckpoint('solved');
    setStage('solved');
    if (!reduced) confetti.current?.cannons();
    sfx.fanfare();
    soundtrack.say('cody', 'vault');
  }, [stage, reduced, onCheckpoint]);

  useEffect(() => {
    if (stage !== 'puzzle') return;
    soundtrack.warm(undefined, 'cody');
    soundtrack.warm(undefined, 'vault');
    inputRef.current = (msg, role, clientId) => {
      if (role === 'crowd' || solved.current || !present(role, clientId)) return;
      if (msg.t === 'vaultGuess' && msg.id === id) check(msg.word, role, msg.seq);
      if (msg.t === 'vaultShuffle' && msg.id === id) onShuffle();
    };
    return () => { inputRef.current = null; };
  }, [stage, id, check, onShuffle, inputRef, present]);

  useEffect(() => {
    if (!confirming) return;
    const cancel = (e: KeyboardEvent) => { if (e.code === 'Escape') setConfirming(false); };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [confirming]);

  const hint = keys.mode === 'dual' ? 'Hold both phone keys together' :
    keys.mode === 'shared' ? 'Share one phone and hold its key together' : 'Hold Space to unlock';
  return (
    <div className={'ou26-screen vault-' + stage}>
      <div className="vault-light" style={{ backgroundImage: 'url(' + artUrl('vault/open') + ')' }} />
      <ConfettiCanvas ref={confetti} />
      {(waiting || stage === 'opening') && !reduced && (
        <div ref={dial} className="vault-dial" aria-hidden
          style={{ transform: 'rotate(' + (-0.6 * keys.percent) + 'deg)' }}>
          {[0, 120, 240].map(angle => <i key={angle} style={{ transform: 'rotate(' + angle + 'deg)' }} />)}
          <b>★</b>
        </div>
      )}
      {(waiting || stage === 'opening') && <div className="vault-controls" aria-hidden={!waiting}>
        {(['austin', 'maddy'] as const).map(name => (
          <div key={name} className={'vault-player ' + name + (keys[name] ? ' held' : '')}>
            <img src={artUrl('hub/' + name + '-portrait')} alt="" />
            <strong>{PLAYER_NAMES[name]}</strong>
            <span>{keys[name] ? '✓ Ready' : keys.mode === 'host' ? 'Team key' : 'Hold key'}</span>
          </div>
        ))}
        <button className="vault-hold" disabled={!waiting}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            host.current = true;
          }}
          onLostPointerCapture={() => { host.current = false; }}
          onPointerCancel={() => { host.current = false; }}
          onPointerUp={() => { host.current = false; }}>
          <svg viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="47" pathLength="100" strokeDasharray={keys.percent + ' 100'} />
          </svg>
          <small>★ 26 ★</small>
          <strong>{keys.percent ? 'Hold on!' : 'Unlock'}</strong>
          <span>{keys.percent ? keys.percent + '%' : 'Hold here'}</span>
        </button>
        <div className="vault-hint">{hint}<small>{keys.mode === 'host' ? 'Or press and hold the brass dial' : 'Or hold Space on the laptop'}</small></div>
      </div>}
      {stage === 'puzzle' && (
        <div className="vault-letter">
          <p className="clue-eyebrow"><Paw /> The final clue <Paw /></p>
          <h1>Where should Cody look next?</h1>
          <ClueBoard board={board} miss={misses.host} onShuffle={onShuffle} onCheck={(word, seq) => check(word, 'host', seq)} />
        </div>
      )}
      {stage === 'solved' && <>
        <div className="vault-letter" role="status">
          <img className="clue-cody" src={artUrl('guinea/obs-cody-2')} alt="" />
          <p className="clue-eyebrow">★ Mission accomplished ★</p>
          <h1>You cracked the case!</h1>
          <div className={'clue-solution' + (celebrating ? ' celebrating' : '')} role="img" aria-label={ANSWER}>
            {[...ANSWER].map((c, i) => (
              <span key={c} style={{ '--travel': board.indexOf(c) - i } as CSSProperties}><GoldTile letter={c} /></span>
            ))}
          </div>
          <strong>Austin &amp; Madi, go check the mailbox together!</strong>
          <p className="clue-christmas">Merry Christmas!</p>
        </div>
        <div className="vault-restart">
          {confirming ? <>
            <span>Start a new mission?</span>
            <button onClick={() => setConfirming(false)}>Keep answer</button>
            <button onClick={onRestart}>Reset game</button>
          </> : <button onClick={() => setConfirming(true)}>↻ Play again</button>}
        </div>
      </>}
    </div>
  );
}
