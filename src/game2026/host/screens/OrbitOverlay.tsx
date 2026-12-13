import { JoinTag } from './JoinCode';
import { CONFIG } from '../../config';
import type { MiniHud } from '../../minigames/MiniGame';
import { artUrl } from '../../render/assets';
import type { PlayerRole } from '../../types';
import './orbit.css';

export interface OrbitState {
  wave: number;
  power: number;
  hair: number;
}

interface Props {
  phase: string;
  attempt: number;
  controller: PlayerRole | null;
  room: string;
  hud: MiniHud;
  orbit: OrbitState;
  rewardLabel?: string;
  hype: number;
}

export function OrbitOverlay({ phase, attempt, controller, room, hud, orbit, rewardLabel, hype }: Props) {
  const phone = controller === 'austin' ? 'Austin’s phone' : controller === 'maddy' ? 'Maddy’s phone' : null;
  if (phase === 'brief') {
    return (
      <div className="court-intro orbit-intro">
        <div className="court-poster">
          <div className="court-number">26</div>
          <img src={artUrl('hub/austin-portrait')} alt="" />
          <img className="orbit-visitor" src={artUrl('protein/enemy-donut')} alt="" />
          <strong>Austin</strong>
        </div>
        <div className="court-instructions">
          <div className="court-billing">★ Mission 03 · Christmas 2026 ★</div>
          <h2>Protein<br /><span>Invaders</span></h2>
          <p>Clear <b>3 waves</b> of junk food.<br />Then take down <b>Mega Pizza!</b></p>
          <div className="court-playbook">
            <div>{phone ? 'Hold FIRE with one thumb. Slide with the other.' : 'Move with ← → or the mouse. Hold Space or click to fire.'}</div>
            <div>Dodge grease and cheese. Hide behind the dumbbells.</div>
          </div>
          <div className="court-values">
            <img src={artUrl('protein/powerup-bolt')} alt="Lightning" /> Triple Scoop
            <img src={artUrl('protein/hazard-buzzer')} alt="Clippers" /> Wiggle to clear hair
          </div>
          <div className="court-ready">{phone ? 'Tap ready on ' + phone : 'Press Space or click to play'} <span>▶</span></div>
        </div>
      </div>
    );
  }
  if (phase === 'lost' || phase === 'wipeout') return null;
  return (
    <div className="orbit-hud">
      <div className="orbit-pilot">
        <strong>Austin</strong>
        <small>Try {attempt}/{CONFIG.team.maxTriesPerRound} · {phone ?? 'Laptop'}</small>
        <div aria-label={hud.lives + ' hearts left'}>{Array.from({ length: hud.maxLives }, (_, i) =>
          <span key={i} className={i < hud.lives ? 'lit' : ''}>♥</span>)}</div>
      </div>
      <div className="orbit-wave">
        {orbit.wave === 4 ? 'Boss wave' : 'Wave ' + orbit.wave + ' / 4'}
        <div>{[1, 2, 3, 4].map(n => <i key={n} className={n <= orbit.wave ? 'lit' : ''} />)}</div>
      </div>
      {orbit.hair > 0 && <div className="orbit-wipe">
        <img src={artUrl('protein/hazard-buzzer')} alt="" />
        Wiggle ↔<small>Brush off the hair!</small>
        <div className="orbit-meter"><i style={{ width: orbit.hair + '%' }} /></div>
      </div>}
      {orbit.power > 0 && <div className="orbit-power">
        <img src={artUrl('protein/powerup-bolt')} alt="" />
        Triple Scoop <strong>{orbit.power}s</strong>
      </div>}
      <div className="orbit-hype">Family hype
        <div className="orbit-meter"><i style={{ width: hype + '%' }} /></div>
        <small>{rewardLabel}</small>
      </div>
      <JoinTag theme="orbit" room={room} />
    </div>
  );
}
