import { useEffect, useState } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack } from '../../audio/soundtrack';
import { artUrl } from '../../render/assets';
import './arcade.css';

const LINES = ['INCOMING TRANSMISSION…', 'OPERATION UNLOCK', 'CHRISTMAS 2026', 'AUSTIN & MADDY', 'CRACK THE CHRISTMAS VAULT!'];

/** The opening cue always starts on a gesture, even when the TV is muted. */
export function Intro({ onDone }: { onDone(): void }) {
  const [started, setStarted] = useState(false);
  const [canSkip, setCanSkip] = useState(false);
  useEffect(() => {
    const advance = (e: KeyboardEvent) => {
      if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter') || (e.target as HTMLElement)?.closest('button')) return;
      e.preventDefault();
      if (!started) setStarted(true);
      else if (canSkip) onDone();
    };
    window.addEventListener('keydown', advance);
    return () => window.removeEventListener('keydown', advance);
  }, [started, canSkip, onDone]);

  useEffect(() => {
    if (!started) return;
    soundtrack.say('intro');
    const done = () => onDone();
    const skip = setTimeout(() => setCanSkip(true), 450);
    const timer = setTimeout(done, 7200);
    const beeps = LINES.map((_, i) => setTimeout(() => sfx.tick(), 400 + i * 1100));
    return () => {
      clearTimeout(skip);
      clearTimeout(timer);
      beeps.forEach(clearTimeout);
    };
  }, [onDone, started]);

  return (
    <div className="ou26-screen ou26-intro" onClick={() => {
      if (!started) setStarted(true);
      else if (canSkip) onDone();
    }}>
      <div className="ou26-intro-backdrop" style={{ backgroundImage: `url(${artUrl('hub/lobby-bg')})` }} aria-hidden />
      {!started ? (
        <button className="arcade-curtain">
          <span>★ Christmas 2026 ★</span>
          <strong>Operation<br /><em>Unlock</em></strong>
          <b>Press Space or click to begin ▶</b>
        </button>
      ) : <>
        <div className="ou26-intro-agents" aria-hidden>
          <img src={artUrl('hub/austin-portrait')} alt="" className="ou26-intro-portrait is-left" />
          <img src={artUrl('hub/maddy-portrait')} alt="" className="ou26-intro-portrait is-right" />
        </div>
        <div className="ou26-intro-lines">
          {LINES.map((line, i) => (
            <div key={line} className={`ou26-intro-line is-${i}`} style={{ animationDelay: `${0.3 + i * 1.1}s` }}>
              {line}
            </div>
          ))}
        </div>
        {canSkip && <div className="ou26-skip">Space or click to skip</div>}
      </>}
    </div>
  );
}
