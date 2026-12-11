import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { artUrl } from '../../render/assets';
import type { PlayerRole } from '../../types';
import { MissionRail } from '../MissionRail';
import type { HostSession } from '../useHostSession';

interface Props {
  session: HostSession;
  unlocked: boolean[];
  homeworkDone?: boolean;
  onStart(): void;
  onReset(): void;
}

/** Full-bleed Christmas Spy HQ Lobby: QR code, illustrated player cards, mission trail, start controls. */
export function Lobby({ session, unlocked, homeworkDone, onStart, onReset }: Props) {
  const qrRef = useRef<HTMLCanvasElement>(null);
  const [linkSlow, setLinkSlow] = useState(false);
  const joinUrl = `${window.location.origin}/join/${session.room}`;

  useEffect(() => {
    if (qrRef.current) void QRCode.toCanvas(qrRef.current, joinUrl, { width: 360, margin: 1, color: { dark: '#181024', light: '#fffaf0' } });
  }, [joinUrl]);

  useEffect(() => {
    if (session.peerStatus === 'open') {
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
  const bothPlayers = austinIn && maddyIn;
  const anyPlayer = austinIn || maddyIn;
  const missingName = austinIn ? 'MADDY' : 'AUSTIN';
  const soloName = austinIn ? 'Austin' : 'Maddy';
  const hasProgress = unlocked.some(Boolean) || Boolean(homeworkDone);
  const nextIdx = unlocked.findIndex((done) => !done);
  const resumeLabel = nextIdx === -1 ? (homeworkDone ? 'RESUME BIRD CALL' : 'RESUME HOMEWORK BOSS') : `RESUME ROUND ${nextIdx + 1}`;

  return (
    <div className="ou26-screen ou26-lobby" style={{ backgroundImage: `url(${artUrl('hub/lobby-bg')})` }}>
      <header className="ou26-lobby-head">
        <div className="ou26-kicker">CHRISTMAS 2026 · TOP SECRET</div>
        <h1 className="ou26-title">OPERATION UNLOCK</h1>
        <div className="ou26-sub">Austin &amp; Maddy: win 4 missions, beat Professor Crunch, then crack the Bird Call. 2 tries per round!</div>
      </header>

      <div className="ou26-lobby-body">
        <section className="ou26-card ou26-join">
          <div className="ou26-card-label">GRAB YOUR PHONE · SCAN TO JOIN</div>
          <canvas ref={qrRef} className="ou26-qr" width={360} height={360} />
          <div className="ou26-room">
            <span>ROOM</span>
            <b>{session.room}</b>
          </div>
          <div className="ou26-url">{joinUrl.replace(/^https?:\/\//, '')}</div>
          {linkSlow && <div className="ou26-warn">Phone link is offline. Use the laptop, or check the internet.</div>}
        </section>

        <section className="ou26-lobby-side">
          <MissionRail current="lobby" unlocked={unlocked} homeworkDone={homeworkDone} />

          <div className="ou26-badges">
            <div className={`ou26-badge is-austin${here('austin') ? ' is-on' : ''}`}>
              <img src={artUrl('hub/austin-portrait')} alt="Austin" className="ou26-badge-art" />
              <div>
                <b>AUSTIN</b>
                <small>{here('austin') ? 'CONNECTED · READY' : 'waiting for phone…'}</small>
              </div>
            </div>
            <div className={`ou26-badge is-maddy${here('maddy') ? ' is-on' : ''}`}>
              <img src={artUrl('hub/maddy-portrait')} alt="Maddy" className="ou26-badge-art" />
              <div>
                <b>MADDY</b>
                <small>{here('maddy') ? 'CONNECTED · READY' : 'waiting for phone…'}</small>
              </div>
            </div>
            <div className={`ou26-badge is-crowd${crowd > 0 ? ' is-on' : ''}`}>
              <img src={artUrl('hub/family-badge')} alt="Family Cheer Squad" className="ou26-badge-art" />
              <div>
                <b>FAMILY CHEER SQUAD</b>
                <small>{crowd > 0 ? `${crowd} CHEERING` : 'optional · cheer for extra lives'}</small>
              </div>
            </div>
          </div>

          <div className="ou26-start">
            {bothPlayers ? (
              <button className="ou26-btn is-gold" onClick={onStart}>
                {hasProgress ? resumeLabel : 'START MISSION'}
                <small>Austin &amp; Maddy both ready!</small>
              </button>
            ) : anyPlayer ? (
              <>
                <button className="ou26-btn is-waiting" disabled>
                  WAITING FOR {missingName}…
                  <small>scan the QR code so both phones are in</small>
                </button>
                <button className="ou26-btn is-ghost is-slim" onClick={onStart}>
                  {hasProgress ? `${resumeLabel} (1 PHONE)` : 'START WITH 1 PHONE'}
                  <small>{soloName}&apos;s phone will play all rounds</small>
                </button>
              </>
            ) : (
              <button className="ou26-btn is-gold" onClick={onStart}>
                {hasProgress ? resumeLabel : 'START ON LAPTOP ONLY'}
                <small>{hasProgress ? 'keep unlocked tumblers' : 'keyboard / mouse'}</small>
              </button>
            )}
            {hasProgress && (
              <button className="ou26-btn is-ghost is-slim" onClick={onReset}>
                ↺ START OVER FROM ROUND 1
              </button>
            )}
            <div className="ou26-keys">
              Laptop: <b>← →</b> or <b>mouse</b> to move · <b>Space</b> or <b>click</b> for action · <b>↑ ↓</b> in the gym · <b>M</b> mute
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
