import { JoinTag } from './JoinCode';
import { CONFIG } from '../../config';
import type { MiniHud } from '../../minigames/MiniGame';
import { artUrl } from '../../render/assets';
import type { PlayerRole } from '../../types';
import './gym.css';

export interface GymState {
  progress: number;
  needed: number;
  bestMark: number;
  seconds: number;
  tier: number;
}

interface Props {
  phase: string;
  attempt: number;
  controller: PlayerRole | null;
  room: string;
  hud: MiniHud;
  gym: GymState;
  rewardLabel?: string;
  hype: number;
}

export function GymOverlay({ phase, attempt, controller, room, hud, gym, rewardLabel, hype }: Props) {
  const phone = controller === 'austin' ? 'Austin’s phone' : controller === 'maddy' ? 'Maddy’s phone' : null;
  if (phase === 'brief') return (
    <div className="court-intro gym-intro">
      <div className="court-poster">
        <img src={artUrl('hub/maddy-portrait')} alt="" />
        <strong>Maddy</strong>
      </div>
      <div className="court-instructions">
        <div className="court-billing">★ Mission 04 · Christmas 2026 ★</div>
        <h2>Wheek-<br /><span>lympics</span></h2>
        <p>Get Gerald to the finish with a <b>9.0 or higher!</b></p>
        <div className="court-playbook">
          <div>{phone ? 'Tap UP and DOWN' : 'Use ↑ and ↓'} to switch between the floor, beam and high bar. Grab treats to raise your score.</div>
          <div>Dodge Cody, hurdles and poop. Each lost heart costs {(CONFIG.guinea.deductionTenths / 10).toFixed(1)}.</div>
        </div>
        <div className="court-values">
          <img src={artUrl('guinea/treat-carrot')} alt="Carrot" /> +1
          <img src={artUrl('guinea/treat-star')} alt="Star" /> +2
          <img src={artUrl('guinea/treat-medal')} alt="Medal" /> +3
          <img src={artUrl('guinea/obs-cody-1')} alt="Cody" /> −1 heart
        </div>
        <div className="court-ready">{phone ? 'Tap ready on ' + phone : 'Press Space or click to play'} <span>▶</span></div>
      </div>
    </div>
  );
  if (phase !== 'playing' && phase !== 'ready') return null;

  const call = gym.seconds <= 5 ? 'Dismount in ' + gym.seconds + 's' :
    gym.needed ? gym.needed + (gym.needed === 1 ? ' point' : ' points') + ' to 9.0' :
    hud.goalValue === '10.0' ? 'Perfect 10! Keep going!' :
    gym.bestMark === 10 ? 'Go for a perfect 10!' :
    Number(hud.goalValue) === gym.bestMark ? 'Hold that ' + hud.goalValue + '!' : 'Go for ' + gym.bestMark.toFixed(1) + '!';
  return (
    <div className="gym-hud">
      <div className="gym-player">
        <strong>Maddy</strong>
        <span aria-label={hud.lives + ' hearts left'}>{'♥'.repeat(hud.lives)}</span>
        <small>Try {attempt}/{CONFIG.team.maxTriesPerRound} · {phone ?? 'Laptop'}</small>
      </div>
      <div className="gym-course">
        <small>{call}</small>
        <div className="gym-bar"><i style={{ width: gym.progress + '%' }} />
          <img src={artUrl('guinea/gerald-run1')} alt="" style={{ left: gym.progress + '%' }} />
        </div>
      </div>
      <div className={'gym-score' + (gym.needed ? '' : ' qualified')}>
        <b>{hud.goalValue}</b>
        <small>{gym.needed ? 'Need 9.0' : 'Finish the run!'}</small>
      </div>
      {['Floor', 'Beam', 'High bar'].map((name, tier) =>
        <div key={tier} className={'gym-tier' + (tier === gym.tier ? ' active' : '')} style={{ top: 803 - tier * 230 }}>
          {name}{tier === gym.tier && ' ▶'}
        </div>)}
      <div className="gym-hype">
        Family hype
        <div className="gym-bar"><i style={{ width: hype + '%' }} /></div>
        <small>{rewardLabel}</small>
      </div>
      <JoinTag theme="gym" room={room} />
    </div>
  );
}
