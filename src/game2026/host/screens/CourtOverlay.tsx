import { CONFIG } from '../../config';
import type { MiniHud } from '../../minigames/MiniGame';
import { artUrl } from '../../render/assets';
import type { PlayerRole } from '../../types';
import './court.css';

export interface CourtState {
  streak: number;
  stage: number;
  money: boolean;
  highShot: boolean;
  celebrate: boolean;
}

interface Props {
  phase: string;
  attempt: number;
  controller: PlayerRole | null;
  hud: MiniHud;
  court: CourtState;
  room: string;
  hype: number;
}

const rules = CONFIG.hoops;

function Introduction({ phone }: { phone: string | null }) {
  return (
    <div className="court-intro">
      <div className="court-poster">
        <div className="court-number">26</div>
        <img src={artUrl('hub/austin-portrait')} alt="" />
        <strong>Austin</strong>
      </div>
      <div className="court-instructions">
        <div className="court-billing">★ Mission 01 · Christmas 2026 ★</div>
        <h2>Buzzer<br /><span>Beater</span></h2>
        <p>Score <b>{rules.targetPoints} points</b> in <b>{rules.seconds} seconds.</b></p>
        <div className="court-playbook">
          <div>{phone ? 'Slide to set power. Tap SHOOT!' : 'Aim with ← → or the mouse. Space or click to shoot.'}</div>
          <div>Lead the moving hoop. Shoot when the defender lands.</div>
        </div>
        <div className="court-values">
          <img src={artUrl('hoops/ball')} alt="" /> Swish +3 · Rim +2
          <img src={artUrl('hoops/ball-money')} alt="" /> Gold +5
        </div>
        <div className="court-ready">{phone ? 'Tap ready on ' + phone : 'Press Space or click to play'} <span>▶</span></div>
      </div>
    </div>
  );
}

function FirstLock() {
  return (
    <div className="court-victory">
      <div className="court-mechanism">
        <div className="court-bolt" />
        <div className="court-dial"><img src={artUrl('hoops/ball')} alt="" /></div>
      </div>
      <div className="court-billing">Austin · Mission complete</div>
      <h2>First lock cracked!</h2>
      <div className="court-locks" aria-label="1 of 4 locks open"><b>✓</b><b>?</b><b>?</b><b>?</b></div>
      <div className="court-next"><img src={artUrl('hub/maddy-portrait')} alt="" /> Maddy, you’re up! <span>Boba Rush ▶</span></div>
      <small>Tap Continue, click or press Space</small>
    </div>
  );
}

export function CourtOverlay({ phase, attempt, controller, hud, court, room, hype }: Props) {
  const phone = controller === 'austin' ? 'Austin’s phone' : controller === 'maddy' ? 'Maddy’s phone' : null;
  const seconds = Math.max(0, Math.ceil(hud.timeLeft ?? 0));
  const onFire = court.streak >= 3;
  if (phase === 'brief') return <Introduction phone={phone} />;
  if (court.celebrate) return <FirstLock />;
  return (
    <div className={court.highShot ? 'court-hud high-shot' : 'court-hud'}>
      <div className="court-player">
        <img src={artUrl('hub/austin-portrait')} alt="" />
        <div><b>Austin</b><span>{attempt === CONFIG.team.maxTriesPerRound ? 'Final try' : 'Try ' + attempt + ' / ' + CONFIG.team.maxTriesPerRound} · {phone ?? 'Laptop'}</span></div>
      </div>
      <div className={'court-board' + (seconds <= 10 ? ' urgent' : '')}>
        <div className="court-points"><span>Points</span><b>{hud.goalValue}</b></div>
        <div className="court-clock"><span>Time</span><b>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</b></div>
        <div className="court-streak">
          <span>{onFire ? 'On fire!' : 'Streak'}</span>
          {onFire ? <b>2×</b> : <div aria-label={court.streak + ' in a row'}>{[1, 2, 3].map(n => <i key={n} className={court.streak >= n ? 'lit' : ''} />)}</div>}
        </div>
      </div>
      <div className="court-family">
        <div>Family hype <strong>+{rules.hypeSeconds}s</strong></div>
        <div className="court-bulbs" role="meter" aria-label="Family hype" aria-valuenow={hype}>
          {Array.from({ length: 13 }, (_, i) => <i key={i} className={hype > i * 100 / 13 ? 'lit' : ''} />)}
        </div>
      </div>
      <div className="court-announcement">
        {court.money ? '★ Money ball' : court.stage === 2 ? 'Clutch time' : onFire ? 'Double points' : '3 in a row for 2×'}
      </div>
      <div className="court-room">Join <b>{room}</b></div>
    </div>
  );
}
