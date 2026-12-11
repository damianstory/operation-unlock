import { useEffect } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack } from '../../audio/soundtrack';
import { artUrl } from '../../render/assets';

const LINES = ['INCOMING TRANSMISSION…', 'OPERATION UNLOCK', '// 2026 EDITION //', 'AUSTIN  &  MADDY', 'YOUR MISSION: CRACK THE VAULT'];

/** Full-bleed theatrical welcome over Christmas Spy HQ. Any key or click skips it. */
export function Intro({ onDone }: { onDone(): void }) {
  useEffect(() => {
    soundtrack.say('intro');
    const done = () => onDone();
    const timer = setTimeout(done, 7200);
    const beeps = LINES.map((_, i) => setTimeout(() => sfx.tick(), 400 + i * 1100));
    window.addEventListener('keydown', done);
    window.addEventListener('pointerdown', done);
    return () => {
      clearTimeout(timer);
      beeps.forEach(clearTimeout);
      window.removeEventListener('keydown', done);
      window.removeEventListener('pointerdown', done);
    };
  }, [onDone]);

  return (
    <div className="ou26-screen ou26-intro">
      <div className="ou26-intro-backdrop" style={{ backgroundImage: `url(${artUrl('hub/lobby-bg')})` }} aria-hidden />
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
      <div className="ou26-skip">press any key to skip</div>
    </div>
  );
}
