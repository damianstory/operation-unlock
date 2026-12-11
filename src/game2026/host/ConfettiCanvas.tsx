import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { BOARD } from '../config';
import { Particles } from '../render/particles';

export interface ConfettiHandle {
  /** Fire the two side cannons and a shower from the top. */
  cannons(): void;
}

/** A see-through canvas over a screen, for confetti (lobby start, finale, vault reveal). */
export const ConfettiCanvas = forwardRef<ConfettiHandle>(function ConfettiCanvas(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef(new Particles());

  useImperativeHandle(ref, () => ({
    cannons() {
      const p = particles.current;
      p.confetti(40, BOARD.height - 20, 140, -1.0, 0.7, 2100);
      p.confetti(BOARD.width - 40, BOARD.height - 20, 140, -2.14, 0.7, 2100);
      p.confetti(BOARD.width / 2, -20, 120, Math.PI / 2, Math.PI, 900);
    },
  }));

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      particles.current.update(dt);
      ctx.clearRect(0, 0, BOARD.width, BOARD.height);
      particles.current.draw(ctx);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} className="ou26-confetti" width={BOARD.width} height={BOARD.height} aria-hidden />;
});
