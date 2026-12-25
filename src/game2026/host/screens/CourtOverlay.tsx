import { JoinTag } from './JoinCode';
import { ClueReward } from './ClueReward';
import { CONFIG } from '../../config';
import type { MiniHud } from '../../minigames/MiniGame';
import { artUrl } from '../../render/assets';
import type { GameSlot, PlayerRole } from '../../types';
import './court.css';

export interface CourtState {
  streak: number;
  stage: number;
  money: boolean;
  highShot: boolean;
  moreTime: boolean;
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

const locks = {
  1: { art: 'hoops/ball', owner: 'Austin', ordinal: 'First', next: 'Madi', portrait: 'hub/maddy-portrait', title: 'Boba Rush' },
  2: { art: 'boba/cup', owner: 'Madi', ordinal: 'Second', next: 'Austin', portrait: 'hub/austin-portrait', title: 'Protein Invaders' },
  3: { art: 'protein/shaker', owner: 'Austin', ordinal: 'Third', next: 'Madi', portrait: 'guinea/volley-madi', title: 'Cody’s Rally' },
  4: { art: 'guinea/volley-ball', owner: 'Madi', ordinal: 'Fourth', next: null, portrait: null, title: '' },
} as const;

export function LockStrip({ unlocked, slots = [1, 2, 3, 4] }: { unlocked: boolean[]; slots?: GameSlot[] }) {
  return (
    <div className="court-locks" aria-label={unlocked.filter(Boolean).length + ' of 4 locks open'}>
      {slots.map(n => <b key={n} className={unlocked[n - 1] ? 'open' : ''} aria-label={'Lock ' + n + (unlocked[n - 1] ? ' open' : ' closed')}>
        <img src={artUrl(locks[n].art)} alt="" />
        <i>{unlocked[n - 1] ? '✓' : n}</i>
      </b>)}
    </div>
  );
}

export function LockVictory({ slot, unlocked, sharing, clue }: { slot: GameSlot; unlocked: boolean[]; sharing: boolean; clue: string }) {
  const { art, owner, ordinal, next, portrait, title } = locks[slot];
  return (
    <div className="court-victory">
      <div className="court-loot">
        <div className="court-mechanism">
          <div className="court-bolt" />
          <div className="court-dial"><img src={artUrl(art)} alt="" /></div>
        </div>
        <ClueReward letters={clue} />
      </div>
      <div className="court-billing">{owner} · Round complete</div>
      <h2>{ordinal} lock cracked!</h2>
      <LockStrip unlocked={unlocked} />
      {!next && <div className="court-billing">All four locks open…</div>}
      {next && <div className="court-next"><img src={artUrl(portrait)} alt="" /> {next}, you’re up! <span>{title} ▶</span></div>}
      <small>{sharing && next ? 'Pass the phone to ' + next + '.' : 'Tap Continue, click or press Space'}</small>
    </div>
  );
}

export function CourtOverlay({ phase, attempt, controller, hud, court, room, hype }: Props) {
  const phone = controller === 'austin' ? 'Austin’s phone' : controller === 'maddy' ? 'Madi’s phone' : null;
  const seconds = Math.max(0, Math.ceil(hud.timeLeft ?? 0));
  const onFire = court.streak >= 3;
  if (phase === 'brief') return <Introduction phone={phone} />;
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
        <div>Family hype <strong>{court.moreTime ? '+' + rules.hypeSeconds + 's' : '★'}</strong></div>
        <div className="court-bulbs" role="meter" aria-label="Family hype" aria-valuenow={hype}>
          {Array.from({ length: 13 }, (_, i) => <i key={i} className={hype > i * 100 / 13 ? 'lit' : ''} />)}
        </div>
      </div>
      <div className="court-announcement">
        {court.money ? '★ Money ball' : court.stage === 2 ? 'Clutch time' : onFire ? 'Double points' : '3 in a row for 2×'}
      </div>
      <JoinTag theme="court" room={room} />
    </div>
  );
}
