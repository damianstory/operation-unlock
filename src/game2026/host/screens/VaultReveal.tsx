import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack } from '../../audio/soundtrack';
import { BOARD, CONFIG } from '../../config';
import { artUrl, VAULT_FRAME_COUNT } from '../../render/assets';
import type { VaultFilm } from '../../render/vaultFilm';
import type { VaultKeys } from '../../types';
import { ConfettiCanvas, type ConfettiHandle } from '../ConfettiCanvas';
import type { HostSession, InputHandler } from '../useHostSession';
import { VaultHold } from '../vaultKeys';
import type { GameApi } from './MiniGameScreen';
import './vault.css';

interface Props {
  session: HostSession;
  film: MutableRefObject<VaultFilm | null>;
  inputRef: MutableRefObject<InputHandler | null>;
  apiRef: MutableRefObject<GameApi | null>;
  onRestart(): void;
}

const BOLTS = [6, 12, 18, VAULT_FRAME_COUNT];
const BOLT_MS = CONFIG.timing.revealLockSeconds * 1000;
type Stage = 'keys' | 'opening' | 'gifts' | 'code';

export function VaultReveal({ session: { present, setPublic }, film, inputRef, apiRef, onRestart }: Props) {
  const [stage, setStage] = useState<Stage>('keys');
  const [keys, setKeys] = useState<VaultKeys>({ mode: 'host', percent: 0, austin: false, maddy: false });
  const [confirming, setConfirming] = useState(false);
  const confetti = useRef<ConfettiHandle>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const host = useRef(false);

  const waiting = stage === 'keys';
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
    setPublic({ phase: stage === 'keys' ? 'ready' : stage === 'code' ? 'card' : 'playing', vault: stage === 'keys' ? keys : null });
  }, [keys, stage, setPublic]);

  useEffect(() => {
    return () => {
      setPublic({ vault: null });
      soundtrack.setTrack(null);
    };
  }, [setPublic]);

  useEffect(() => {
    if (stage !== 'opening') return;
    const ctx = canvas.current?.getContext('2d');
    const start = performance.now();
    const movie = film.current;
    let animate = false;
    let raf = 0, bolt = -1, drawn = 0;
    const play = (now: number) => {
      const age = now - start - 700;
      const step = Math.min(3, Math.floor(age / BOLT_MS));
      if (bolt === -1 && step >= 0) {
        animate = !!movie?.playable;
        if (!animate) movie?.dispose();
      }
      if (step > bolt) {
        bolt = step;
        sfx.lock();
        if (bolt === 3) {
          sfx.whoosh();
          soundtrack.setTrack('vault');
        }
      }
      const from = BOLTS[bolt - 1] ?? 1;
      const duration = bolt === 3 ? (animate ? 2100 : 180) : 360;
      const t = Math.min(1, (age - bolt * BOLT_MS) / duration);
      const frame = bolt < 0 ? 1 : Math.round(from + (BOLTS[bolt] - from) * t);
      const image = animate ? movie?.at(frame) : null;
      if (ctx && image && frame !== drawn) {
        ctx.drawImage(image, 0, 0, BOARD.width, BOARD.height);
        drawn = frame;
        ctx.canvas.dataset.frame = String(frame);
      }
      if (bolt === 3 && t >= 1) {
        movie?.dispose();
        setStage('gifts');
        return;
      }
      raf = requestAnimationFrame(play);
    };
    raf = requestAnimationFrame(play);
    return () => cancelAnimationFrame(raf);
  }, [stage, film]);

  useEffect(() => {
    if (stage !== 'gifts') return;
    sfx.fanfare();
    const timer = setTimeout(() => {
      setStage('code');
      soundtrack.say('vault');
      confetti.current?.cannons();
    }, 1950);
    return () => clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (!confirming) return;
    const cancel = (e: KeyboardEvent) => { if (e.code === 'Escape') setConfirming(false); };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [confirming]);

  const hint = keys.mode === 'dual' ? 'Hold both phone keys together' :
    keys.mode === 'shared' ? 'Share one phone and hold its key together' : 'Hold Space together';
  return (
    <div className={'ou26-screen ou26-reveal vault-' + stage} style={{ backgroundImage: 'url(' + artUrl('vault/closed') + ')' }}>
      {stage !== 'code' && <canvas className="vault-film" ref={canvas} width={BOARD.width} height={BOARD.height} aria-hidden />}
      <div className="vault-light" style={{ backgroundImage: 'url(' + artUrl('vault/open') + ')' }} />
      <ConfettiCanvas ref={confetti} />
      {stage === 'keys' && <>
        {(['austin', 'maddy'] as const).map(name => (
          <div key={name} className={'vault-player ' + name + (keys[name] ? ' held' : '')}>
            <img src={artUrl('hub/' + name + '-portrait')} alt="" />
            <strong>{name}</strong>
            <span>{keys[name] ? '✓ Ready' : 'Hold key'}</span>
          </div>
        ))}
        <button className="vault-hold"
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
      </>}
      {stage === 'code' && <>
        <div className="vault-letter">
          <p>★ Christmas 2026 ★</p>
          <h1>Merry Christmas,<br /><em>Austin &amp; Maddy!</em></h1>
          <div className="vault-combination" aria-label="Your lock combination">
            {CONFIG.code.map((char, i) => <b key={i}>{char}</b>)}
          </div>
          <strong>Use this code to open your present together.</strong>
        </div>
        <div className="vault-restart">
          {confirming ? <>
            <span>Reset all four locks?</span>
            <button onClick={() => setConfirming(false)}>Keep code</button>
            <button onClick={onRestart}>Reset game</button>
          </> : <button onClick={() => setConfirming(true)}>↻ Play again</button>}
        </div>
      </>}
    </div>
  );
}
