import { JoinTag } from './JoinCode';
import { CONFIG } from '../../config';
import { artUrl } from '../../render/assets';
import type { PlayerRole } from '../../types';
import './cafe.css';

interface Props {
  phase: string;
  attempt: number;
  controller: PlayerRole | null;
  room: string;
  lives: number;
  rewardLabel?: string;
  hype: number;
}

export function CafeOverlay({ phase, attempt, controller, room, lives, rewardLabel, hype }: Props) {
  const phone = controller === 'austin' ? 'Austin’s phone' : controller === 'maddy' ? 'Maddy’s phone' : null;
  if (phase === 'brief') {
    return (
      <div className="court-intro cafe-intro">
        <div className="court-poster">
          <img src={artUrl('hub/maddy-portrait')} alt="" />
          <strong>Maddy</strong>
        </div>
        <div className="court-instructions">
          <div className="court-billing">★ Mission 02 · Christmas 2026 ★</div>
          <h2>Boba <span>Rush</span></h2>
          <p>Serve <b>{CONFIG.boba.orders} customers</b> before you lose all {CONFIG.boba.lives} shop stars.</p>
          <div className="court-playbook">
            <div>{phone ? 'Slide the cup on your phone.' : 'Move the cup with ← → or the mouse.'}</div>
            <div>Fill each cup before the bear leaves. Catch at least one pearl and one fruit matching the ticket.</div>
          </div>
          <div className="court-values">
            <img src={artUrl('boba/pearl-gold')} alt="Gold pearl" /> +3
            <img src={artUrl('boba/fruit-mango')} alt="" /> Wrong fruit −2
            <img src={artUrl('boba/hazard-mascara')} alt="Mascara" /> Wiggle to clean
          </div>
          <div className="court-ready">{phone ? 'Tap ready on ' + phone : 'Press Space or click to play'} <span>▶</span></div>
        </div>
      </div>
    );
  }
  if (phase === 'lost' || phase === 'wipeout') return null;
  return (
    <div className="cafe-hud">
      <div className="cafe-name">
        <strong>Maddy’s Boba</strong>
        <span>Try {attempt}/{CONFIG.team.maxTriesPerRound} · {phone ?? 'Laptop'}</span>
      </div>
      <div className="cafe-stars" aria-label={lives + ' shop stars left'}>
        <span>Shop stars</span>
        {Array.from({ length: Math.max(lives, CONFIG.boba.lives) }, (_, i) =>
          <b key={i} className={i < lives ? 'lit' : ''}>★</b>)}
      </div>
      <div className="cafe-menu">
        <strong>Keep out!</strong>
        <div>{['gross-chili', 'gross-sock', 'gross-onion'].map(id =>
          <img key={id} src={artUrl('boba/' + id)} alt={id.split('-')[1]} />)}</div>
        <span>Lose 1 star</span>
        <hr />
        <div><img src={artUrl('boba/hazard-mascara')} alt="Mascara" />Wiggle to<br />wipe it off</div>
      </div>
      <div className="cafe-cheers">
        Family hype
        <div role="meter" aria-label="Family hype" aria-valuenow={hype}>
          <i style={{ width: hype + '%' }} />
        </div>
        <span>{rewardLabel}</span>
      </div>
      <JoinTag theme="cafe" room={room} />
    </div>
  );
}
