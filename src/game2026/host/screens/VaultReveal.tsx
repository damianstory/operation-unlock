import { useEffect, useRef, useState } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack } from '../../audio/soundtrack';
import { BOARD, CONFIG } from '../../config';
import { VAULT_FRAME_COUNT, drawCover, preloadVaultFrames, sprite, vaultFrameId } from '../../render/assets';
import { ConfettiCanvas, type ConfettiHandle } from '../ConfettiCanvas';

const SPIN_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
const START_DELAY = 2000;
/** Target scrubbed video frame (1..48) as each tumbler locks in. */
const LOCK_FRAMES = [1, 6, 12, 18, VAULT_FRAME_COUNT];

/**
 * The big finish: a state-scrubbed 48-frame Nano Banana 3 + Omni 1.2 Flash
 * brass Christmas Vault Door. Each tumbler lock cranks the gears & bolts;
 * lock #4 smoothly swings the colossal vault door wide open into golden light!
 */
export function VaultReveal({ onRestart }: { onRestart(): void }) {
  const [locked, setLocked] = useState(0);
  const [opened, setOpened] = useState(false);
  const [spin, setSpin] = useState(['?', '?', '?', '?']);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const confetti = useRef<ConfettiHandle>(null);
  const lockedRef = useRef(0);
  lockedRef.current = locked;
  const done = locked >= 4;

  // Preload all 48 scrubbed frames (also warmed earlier in HostApp).
  useEffect(() => {
    void preloadVaultFrames();
  }, []);

  // Deterministic canvas frame-scrubber (scroll-craft engine driven by tumbler lock state).
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let raf = 0;
    let last = performance.now();
    let currentFrame = 1;
    let openedFired = false;

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const stage = Math.min(4, lockedRef.current);
      const target = LOCK_FRAMES[stage];
      if (currentFrame < target) {
        // Tumblers 1-3 crank crisply; door swing (18 -> 48) glides dramatically over ~2.1s.
        const rate = stage === 4 ? 14.5 : 18;
        currentFrame = Math.min(target, currentFrame + rate * dt);
      }
      if (stage === 4 && currentFrame >= VAULT_FRAME_COUNT - 2 && !openedFired) {
        openedFired = true;
        setOpened(true);
      }

      const idx = Math.max(1, Math.min(VAULT_FRAME_COUNT, Math.round(currentFrame)));
      const frameId = vaultFrameId(idx);
      const drew =
        drawCover(ctx, frameId, 0, 0, BOARD.width, BOARD.height) ||
        drawCover(ctx, stage >= 4 && currentFrame > 32 ? 'vault/open' : 'vault/closed', 0, 0, BOARD.width, BOARD.height);

      if (!drew) {
        ctx.fillStyle = '#140812';
        ctx.fillRect(0, 0, BOARD.width, BOARD.height);
      }

      // Subtle golden treasure bloom as the vault door swings open past frame 22.
      if (currentFrame > 22) {
        const k = Math.min(1, (currentFrame - 22) / (VAULT_FRAME_COUNT - 22));
        const glow = ctx.createRadialGradient(BOARD.width / 2, BOARD.height * 0.52, 60, BOARD.width / 2, BOARD.height * 0.52, 760);
        glow.addColorStop(0, `rgba(255, 224, 120, ${0.32 * k})`);
        glow.addColorStop(0.55, `rgba(255, 175, 45, ${0.14 * k})`);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, BOARD.width, BOARD.height);
      }

      // Gentle dark edge vignette so the gleaming tumblers pop with Taste-Vault contrast.
      const vig = ctx.createRadialGradient(BOARD.width / 2, BOARD.height / 2, 340, BOARD.width / 2, BOARD.height / 2, 1140);
      vig.addColorStop(0, 'rgba(10, 6, 16, 0.14)');
      vig.addColorStop(1, 'rgba(10, 6, 16, 0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, BOARD.width, BOARD.height);

      // Keep frame pre-touch warm.
      sprite(vaultFrameId(Math.min(VAULT_FRAME_COUNT, idx + 1)));

      raf = requestAnimationFrame(drawFrame);
    };
    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Lock tumblers one by one.
  useEffect(() => {
    sfx.whoosh();
    const lockMs = CONFIG.timing.revealLockSeconds * 1000;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 0; i < 4; i++) {
      timers.push(
        setTimeout(() => {
          setLocked(i + 1);
          sfx.lock();
          if (i === 3) {
            timers.push(
              setTimeout(() => {
                sfx.fanfare();
                soundtrack.say('vault');
                confetti.current?.cannons();
              }, 700),
            );
          }
        }, START_DELAY + i * lockMs),
      );
    }
    return () => timers.forEach(clearTimeout);
  }, []);

  // Slot-machine spin for the tumblers that are still turning.
  useEffect(() => {
    if (done) return;
    const id = setInterval(() => {
      setSpin((prev) => prev.map(() => SPIN_CHARS[Math.floor(Math.random() * SPIN_CHARS.length)]));
      sfx.tick();
    }, 70);
    return () => clearInterval(id);
  }, [done]);

  // Keep the celebration going once the vault has swung open.
  useEffect(() => {
    if (!done) return;
    const id = setInterval(() => confetti.current?.cannons(), 4400);
    return () => clearInterval(id);
  }, [done]);

  return (
    <div className={`ou26-screen ou26-reveal${done ? ' is-done' : ''}${opened ? ' is-opened' : ''}`}>
      <canvas ref={canvasRef} className="ou26-vault-canvas" width={BOARD.width} height={BOARD.height} aria-hidden />
      <ConfettiCanvas ref={confetti} />
      <button className="ou26-corner-btn" onClick={onRestart}>
        ↺ Play Again
      </button>
      <div className="ou26-reveal-inner">
        <div className="ou26-kicker">{done ? 'VAULT UNLOCKED · MISSION REPORT' : 'CRACKING THE VAULT…'}</div>
        <h1 className={`ou26-title${done ? '' : ' is-dim'}`}>{done ? 'OPERATION COMPLETE' : 'STAND BY'}</h1>
        <div className="ou26-vault">
          {CONFIG.code.map((char, i) => (
            <div key={i} className={`ou26-vault-tumbler${i < locked ? ' is-locked' : ''}`}>
              <span>{i < locked ? char : spin[i]}</span>
            </div>
          ))}
        </div>
        <div className="ou26-sub ou26-reveal-sub">{done ? 'That is your lock code! Go open your present! 🎁' : 'Four tumblers. One code.'}</div>
        {done && (
          <div className="ou26-reveal-actions">
            <div className="ou26-banner">🎄 MERRY CHRISTMAS, AUSTIN &amp; MADDY 🎄</div>
            <button className="ou26-restart-btn" onClick={onRestart}>
              ↺ PLAY AGAIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
