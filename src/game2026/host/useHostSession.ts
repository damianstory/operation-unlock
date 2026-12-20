/**
 * TV side of the phone link: owns the room code, the roster (who holds which role),
 * presence, and the state snapshot the phones draw their pads from.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createHostLink, readForcedTransport, type HostLink } from '../net/createTransport';
import { makeClientId, makeRoomCode } from '../net/roomCode';
import type { ClientMsg, LinkStatus } from '../net/transport';
import type { PlayerRole, PublicState, Role, RosterEntry } from '../types';

const PRESENCE_MS = 4000;
const MAX_CROWD = 12;
const ID_RETRIES = 3;
const ID_RETRY_MS = 1500;

export type InputHandler = (msg: ClientMsg, role: Role, clientId: string) => void;

export interface HostSession {
  room: string;
  /** Joined phones (for badges). Refreshed twice a second. */
  roster: RosterEntry[];
  bcStatus: LinkStatus;
  peerStatus: LinkStatus;
  /** Live check: is this player's phone connected right now? */
  present(role: PlayerRole, clientId?: string): boolean;
  /** One handler gets every gameplay message from joined phones. */
  setInputHandler(handler: InputHandler | null): void;
  /** Change part of the public state. It is sent to phones on the next tick. */
  setPublic(patch: Partial<PublicState>): void;
}

interface Member {
  rosterId: string;
  role: Role;
  lastSeen: number;
}

function basePublic(): PublicState {
  return {
    screen: 'intro',
    phase: 'idle',
    controller: null,
    star: null,
    pad: null,
    gameTitle: '',
    lives: 0,
    hype: 0,
    unlockedCount: 0,
    roster: [],
    quiz: null,
    soundLocked: true,
  };
}

export function useHostSession(initialRoom: string | null, onRoomChange: (room: string) => void): HostSession {
  const [room, setRoom] = useState(() => initialRoom ?? makeRoomCode());
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [bcStatus, setBcStatus] = useState<LinkStatus>('connecting');
  const [peerStatus, setPeerStatus] = useState<LinkStatus>('connecting');

  const members = useRef(new Map<string, Member>());
  const handler = useRef<InputHandler | null>(null);
  const pub = useRef<PublicState>(basePublic());
  const dirty = useRef(true);
  const onRoomChangeRef = useRef(onRoomChange);
  onRoomChangeRef.current = onRoomChange;

  // Tell the owner the room code (it is saved, so a TV reload keeps it).
  useEffect(() => {
    onRoomChangeRef.current(room);
  }, [room]);

  useEffect(() => {
    const forced = readForcedTransport(window.location.search);
    let link: HostLink | null = null;
    let idRetries = 0;
    let relayConflicts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let lastSent = 0;
    members.current.clear();

    const isConnected = (m: Member) => Date.now() - m.lastSeen < PRESENCE_MS;
    const rosterNow = (): RosterEntry[] => [...members.current].map(([clientId, m]) => ({ clientId, role: m.role, connected: isConnected(m) }));

    const onJoin = (from: string, role: Role, l: HostLink) => {
      const map = members.current;
      if (role === 'crowd') {
        const crowd = [...map.values()].filter((m) => m.role === 'crowd' && isConnected(m)).length;
        if (map.get(from)?.role !== 'crowd' && crowd >= MAX_CROWD) {
          l.send({ t: 'joinResult', ok: false, role, reason: 'full' }, from);
          return;
        }
      } else {
        for (const [id, m] of map) {
          if (id === from || m.role !== role) continue;
          // A player role is held only while its phone is connected.
          if (isConnected(m)) {
            l.send({ t: 'joinResult', ok: false, role, reason: 'taken' }, from);
            return;
          }
          map.delete(id);
        }
      }
      const rosterId = map.get(from)?.rosterId ?? makeClientId();
      map.set(from, { role, lastSeen: Date.now(), rosterId });
      l.send({ t: 'joinResult', ok: true, role, rosterId }, from);
      dirty.current = true;
      setRoster(rosterNow());
    };

    const start = () => {
      const l = createHostLink(room, forced);
      link = l;

      const syncStatus = () => {
        setBcStatus(l.bcStatus());
        setPeerStatus(l.relayStatus() === 'open' ? 'open' : l.peerStatus());
      };
      syncStatus();

      l.onStatus((_, why) => {
        syncStatus();
        if (l.relayStatus() === 'open') relayConflicts = 0;
        if (why === 'room-busy' && ++relayConflicts > ID_RETRIES && ![...members.current.values()].some(isConnected)) {
          setRoom(makeRoomCode());
        }
        if (l.peerStatus() === 'open') idRetries = 0;
        if (l.peerStatus() === 'closed' && why === 'id-taken' && !retryTimer) {
          // The broker still holds this room's id, often for a moment after a TV reload.
          // Try the same code a few times before giving up on it.
          retryTimer = setTimeout(() => {
            retryTimer = null;
            if (link !== l) return;
            if (idRetries++ < ID_RETRIES) l.retryPeer();
            else if (l.relayStatus() !== 'open' && ![...members.current.values()].some(isConnected)) setRoom(makeRoomCode());
          }, ID_RETRY_MS);
        }
      });

      l.onPeerChange((id, up) => {
        if (!up && members.current.delete(id)) {
          dirty.current = true;
          setRoster(rosterNow());
        }
      });

      l.onMessage((msg, from) => {
        if (msg.t === 'ping') {
          const m = members.current.get(from);
          if (m) m.lastSeen = Date.now();
          return;
        }
        if (msg.t === 'leave') {
          if (members.current.delete(from)) {
            dirty.current = true;
            setRoster(rosterNow());
          }
          return;
        }
        if (msg.t === 'join') {
          onJoin(from, msg.role, l);
          return;
        }
        // Gameplay messages count only from phones that joined.
        const m = members.current.get(from);
        if (!m) return;
        m.lastSeen = Date.now();
        handler.current?.(msg, m.role, from);
      });
    };

    // StrictMode mounts effects twice in dev. A short delay (cancelled on cleanup)
    // makes sure only one page ever asks the broker for this room's id.
    const startTimer = setTimeout(start, 50);

    const tick = setInterval(() => {
      const now = Date.now();
      if (link && (dirty.current || now - lastSent > 200)) {
        dirty.current = false;
        lastSent = now;
        // Keep raw routing IDs private. Expired seats needn't travel in every snapshot.
        pub.current.roster = [...members.current.values()].filter(isConnected)
          .map(m => ({ clientId: m.rosterId, role: m.role, connected: true }));
        link.send({ t: 'stateSync', s: pub.current });
      }
    }, 50);

    const rosterTick = setInterval(() => {
      // Forget phones that have been gone for a long time.
      for (const [id, m] of members.current) if (Date.now() - m.lastSeen > 60_000) members.current.delete(id);
      setRoster(rosterNow());
    }, 500);

    // Free the room id at the broker fast when the TV page goes away.
    const onPageHide = () => { link?.close(); link = null; };
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted && !link) start(); };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      clearTimeout(startTimer);
      if (retryTimer) clearTimeout(retryTimer);
      clearInterval(tick);
      clearInterval(rosterTick);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      link?.close();
      link = null;
    };
  }, [room]);

  const api = useMemo(
    () => ({
      present(role: PlayerRole, clientId?: string): boolean {
        const now = Date.now();
        for (const [id, m] of members.current) {
          if ((!clientId || id === clientId) && m.role === role && now - m.lastSeen < PRESENCE_MS) return true;
        }
        return false;
      },
      setInputHandler(h: InputHandler | null): void {
        handler.current = h;
      },
      setPublic(patch: Partial<PublicState>): void {
        const state = pub.current as unknown as Record<string, unknown>;
        for (const [key, value] of Object.entries(patch)) {
          const same = key === 'quiz' || key === 'pad' ? JSON.stringify(state[key]) === JSON.stringify(value) : state[key] === value;
          if (!same) {
            state[key] = value;
            dirty.current = true;
          }
        }
      },
    }),
    [],
  );

  return { room, roster, bcStatus, peerStatus, ...api };
}
