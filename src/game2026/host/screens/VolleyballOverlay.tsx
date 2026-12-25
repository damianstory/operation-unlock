import { JoinTag } from './JoinCode';
import { CONFIG } from '../../config';
import type { MiniHud } from '../../minigames/MiniGame';
import { artUrl } from '../../render/assets';
import type { PlayerRole } from '../../types';
import './volleyball.css';

interface Props {
  phase: string;
  attempt: number;
  controller: PlayerRole | null;
  room: string;
  hud: MiniHud;
  cue?: string;
  rewardLabel?: string;
  hype: number;
}

export function VolleyballOverlay({ phase, attempt, controller, room, hud, cue, rewardLabel, hype }: Props) {
  const phone = controller === 'austin' ? 'Austin’s phone' : controller === 'maddy' ? 'Madi’s phone' : null;
  const touch = !phone && window.matchMedia('(pointer: coarse)').matches;
  if (phase === 'brief') return (
    <div className="court-intro volley-intro">
      <div className="court-poster">
        <img src={artUrl('guinea/volley-madi')} alt="" />
        <strong>Madi</strong>
      </div>
      <div className="court-instructions">
        <div className="court-billing">★ Guinea-lympics · Volleyball ★</div>
        <h2>Cody’s<br /><span>Rally</span></h2>
        <p>Help Gerald return <b>{CONFIG.guinea.returns} balls</b><br />over the net to Cody!</p>
        <div className="court-playbook">
          <div>{touch ? 'Slide on the left to move Gerald onto the ring.' :
            phone ? 'Slide Gerald onto the ring.' : 'Move Gerald onto the ring with ← → or the mouse.'}</div>
          <div>When you see <b>BUMP!</b> {touch ? 'tap the right side.' : phone ? 'tap the button.' : 'press Space or click.'}</div>
        </div>
        <div className="court-values">
          <img src={artUrl('guinea/volley-bump')} alt="" /> {CONFIG.guinea.lives} hearts
          <img src={artUrl('guinea/volley-ball')} alt="" /> Miss a ball, lose a heart
        </div>
        <div className="court-ready">{touch ? 'Tap to play' : phone ? 'Tap ready on ' + phone : 'Press Space or click to play'} <span>▶</span></div>
      </div>
    </div>
  );
  if (phase === 'lost' || phase === 'wipeout') return null;
  const ready = cue === 'BUMP!';
  return (
    <div className="volley-hud">
      <div className="volley-player">
        Madi <span aria-label={hud.lives + ' hearts left'}>{'♥'.repeat(hud.lives)}</span>
        <small>Try {attempt}/{CONFIG.team.maxTriesPerRound} · {touch ? 'Touch' : phone ?? 'Laptop'}</small>
      </div>
      <div className="volley-score">
        <img src={artUrl('guinea/volley-ball')} alt="" />
        <div><small>Returns</small><b>{hud.goalValue}</b></div>
      </div>
      <div className="volley-hype">
        Family hype
        <div className="volley-bar" role="meter" aria-label="Family hype" aria-valuenow={hype} aria-valuemin={0} aria-valuemax={100}><i style={{ width: hype + '%' }} /></div>
        <small>{rewardLabel}</small>
      </div>
      <div className={'volley-cue' + (ready && !touch ? ' ready' : '')}>
        {touch && ready ? 'In position' : cue}
      </div>
      {touch && <div className={'volley-tap' + (ready ? ' ready' : '')}>{ready ? cue : 'Tap here to bump'}</div>}
      <JoinTag theme="volley" room={room} />
    </div>
  );
}
