import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { qrFragment } from '../../net/relayTransport';

export function JoinCode({ room }: { room: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const url = window.location.origin + '/join/' + room;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void qrFragment(room).catch(() => '').then(fragment => {
      if (!cancelled && canvas.current) return QRCode.toCanvas(canvas.current, url + fragment, {
        width: 512, margin: 4, color: { dark: '#171329', light: '#fffaf0' },
      });
    }).catch(() => setFailed(true));
    return () => { cancelled = true; };
  }, [url, room]);
  return (
    <div className="arcade-code">
      {!failed && <canvas ref={canvas} className="ou26-qr" aria-label={'Scan to join ' + room} />}
      <div className="ou26-room"><span>Room</span><b>{room}</b></div>
      <div className="ou26-url">{url.replace(/^https?:\/\//, '')}</div>
    </div>
  );
}

export function JoinTag({ room, theme }: { room: string; theme: 'court' | 'cafe' | 'orbit' | 'volley' }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyJ') setOpen(value => !value);
      if (e.code === 'Escape') setOpen(false);
    };
    const timer = open ? setTimeout(() => setOpen(false), 15000) : undefined;
    window.addEventListener('keydown', key);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <>
      <button className={theme + '-room arcade-join-tag'} aria-expanded={open} title="Show phone QR code (J)"
        onClick={e => { e.currentTarget.blur(); setOpen(!open); }}>
        {open ? 'Close ×' : <>Join <b>{room}</b></>}
      </button>
      {open && <aside className="arcade-late"><JoinCode room={room} /></aside>}
    </>
  );
}
