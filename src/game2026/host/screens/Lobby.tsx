import { useEffect, useState } from 'react';
import { PLAYER_NAMES } from '../../../playerNames';
import { LockStrip } from './CourtOverlay';
import { JoinCode } from './JoinCode';
import { artUrl } from '../../render/assets';
import type { PlayerRole } from '../../types';
import type { HostSession } from '../useHostSession';

interface Props {
  session: HostSession;
  unlocked: boolean[];
  collected: string;
  homeworkDone?: boolean;
  openingSeen?: boolean;
  onStart(): void;
  onReset(): void;
}

export function Lobby({ session, unlocked, collected, homeworkDone, openingSeen, onStart, onReset }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [linkSlow, setLinkSlow] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setConfirming(false);
      if (e.repeat || confirming || (e.target as HTMLElement)?.closest('button')) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, confirming]);

  useEffect(() => {
    if (session.peerStatus === 'open' || new URLSearchParams(location.search).get('transport') === 'bc') {
      setLinkSlow(false);
      return;
    }
    const timer = setTimeout(() => setLinkSlow(true), 6000);
    return () => clearTimeout(timer);
  }, [session.peerStatus]);

  const here = (role: PlayerRole) => session.roster.some((r) => r.role === role && r.connected);
  const crowd = session.roster.filter((r) => r.role === 'crowd' && r.connected).length;
  const austinIn = here('austin');
  const maddyIn = here('maddy');
  const both = austinIn && maddyIn;
  const sharing = austinIn !== maddyIn;
  const hasProgress = unlocked.some(Boolean) || Boolean(homeworkDone) || Boolean(openingSeen);
  const next = unlocked.indexOf(false);
  const action = hasProgress ? next < 0 ? 'Resume mission' : 'Resume round ' + (next + 1) :
    both ? 'Start mission' : sharing ? 'Start with one phone' : 'Start on laptop';
  const help = both ? 'Both phones ready' : sharing ? 'Pass ' + (austinIn ? 'Austin’s' : 'Madi’s') + ' phone between rounds' : 'Keyboard or mouse · Phones can join anytime';

  return (
    <div className="ou26-screen ou26-lobby" style={{ backgroundImage: 'url(' + artUrl('hub/lobby-bg') + ')' }}>
      <header className="arcade-marquee">
        <div>★ Christmas 2026 ★</div>
        <h1>Operation <em>Unlock</em></h1>
        <p>{collected.length > 0 && collected.length < 7
          ? 'Clues recovered  ·  ' + [...collected].join('   ')
          : 'Crack the locks. Collect the clues. Help Cody!'}</p>
      </header>
      <main className="arcade-lineup">
        {(['austin', 'maddy'] as const).map(id => (
          <section key={id} className={'arcade-agent ' + id + (here(id) ? ' joined' : '')}>
            <img src={artUrl('hub/' + id + '-portrait')} alt="" />
            <div className="arcade-name">
              <b>{PLAYER_NAMES[id]}</b>
              <span>{here(id) ? '✓ Connected' : sharing ? 'Sharing' : 'Laptop'}</span>
            </div>
            <LockStrip unlocked={unlocked} slots={id === 'austin' ? [1, 3] : [2, 4]} />
          </section>
        ))}
        <section className="arcade-ticket">
          <h2>Scan to join</h2>
          <JoinCode room={session.room} />
          <div className="arcade-crowd">
            <img src={artUrl('hub/family-badge')} alt="" />
            {crowd ? crowd + ' cheering' : 'Family can cheer too!'}
          </div>
          {linkSlow && <div className="ou26-warn">Phone link offline · Use the laptop</div>}
        </section>
      </main>
      <footer className="arcade-actions">
        {confirming ? (
          <div className="arcade-confirm">
            Erase progress and return to round 1?
            <button onClick={() => setConfirming(false)}>Keep playing</button>
            <button onClick={onReset}>Reset game</button>
          </div>
        ) : <>
          <button className="arcade-start" onClick={onStart}>{action} ▶</button>
          <small>{help}</small>
          {hasProgress && <button className="arcade-reset" onClick={() => setConfirming(true)}>↺ Start over</button>}
        </>}
      </footer>
    </div>
  );
}
