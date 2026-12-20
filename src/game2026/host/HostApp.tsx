import { useCallback, useEffect, useRef, useState } from 'react';
import '../game2026.css';
import { sfx } from '../audio/sfx';
import { soundtrack, type MusicTrack } from '../audio/soundtrack';
import { BOARD, CONFIG } from '../config';
import { preload, warmScene } from '../render/assets';
import { clearProgress, earnedClues, freshProgress, loadProgress, restartRounds, saveProgress, type Progress } from '../state/progress';
import { createClues, shuffleBoard } from '../state/clues';
import { GAMES } from '../minigames/registry';
import { SCREEN_ORDER, screenGame, type Screen } from '../types';
import { CheerLayer, type CheerLayerHandle } from './CheerLayer';
import { DevToolbar } from './DevToolbar';
import { BirdRound } from './screens/BirdRound';
import { HomeworkRound } from './screens/HomeworkRound';
import { Intro } from './screens/Intro';
import { Lobby } from './screens/Lobby';
import { OpeningFilm, type OpeningHandle } from './screens/OpeningFilm';
import { MiniGameScreen, type GameApi } from './screens/MiniGameScreen';
import { VaultReveal } from './screens/VaultReveal';
import { useHostSession, type InputHandler } from './useHostSession';

type Round = 'game1' | 'game2' | 'game3' | 'game4' | 'homework' | 'birds';
const NEXT: Record<Round, Screen> = {
  game1: 'game2',
  game2: 'game3',
  game3: 'game4',
  game4: 'homework',
  homework: 'birds',
  birds: 'reveal',
};
const SCREEN_TRACK: Record<Screen, MusicTrack | null> = {
  intro: 'lobby',
  lobby: 'lobby',
  game1: 'hoops',
  game2: 'boba',
  game3: 'protein',
  game4: 'guinea',
  homework: 'homework',
  birds: null,
  reveal: null,
};

/** Scale the 1920 x 1080 stage to fit the window (letterboxed 16:9). */
function useStageScale(): number {
  const [scale, setScale] = useState(() => Math.min(window.innerWidth / BOARD.width, window.innerHeight / BOARD.height));
  useEffect(() => {
    const onResize = () => setScale(Math.min(window.innerWidth / BOARD.width, window.innerHeight / BOARD.height));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

/** Operation Unlock 2026: the TV / host screen at "/". */
export default function HostApp() {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  /** What is on screen. It can trail `progress.screen` while a "cleared" card shows. */
  const [view, setView] = useState<Screen>(progress.screen);
  const [viewKey, setViewKey] = useState(0);
  const [opening, setOpening] = useState<'idle' | 'playing' | 'arrival'>('idle');
  const [filmCaptions, setFilmCaptions] = useState(false);
  const film = useRef<OpeningHandle>(null);
  const screeningActiveRef = useRef(false);
  const rehearsalFilmRef = useRef(false);
  const watching = opening === 'playing';
  const [debug, setDebug] = useState(() => new URLSearchParams(window.location.search).get('debug') === '1');
  const [soundLocked, setSoundLocked] = useState(true);
  const [hype, setHype] = useState(0);
  const scale = useStageScale();

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const viewRef = useRef(view);
  viewRef.current = view;
  const hypeRef = useRef(0);
  const cheerLayer = useRef<CheerLayerHandle>(null);
  const screenInput = useRef<InputHandler | null>(null);
  const gameApi = useRef<GameApi | null>(null);
  const cheerTimes = useRef(new Map<string, number[]>());

  const onRoomChange = useCallback((room: string) => setProgress((p) => (p.roomCode === room ? p : { ...p, roomCode: room })), []);
  const session = useHostSession(progress.roomCode, onRoomChange);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => saveProgress(progress), [progress]);

  const nearVault = view === 'birds' || view === 'reveal';
  useEffect(() => warmScene(SCREEN_ORDER.indexOf(view)), [view]);
  useEffect(() => {
    if (!nearVault) return;
    void preload(['vault/closed', 'vault/open']);
  }, [nearVault]);

  const addHype = useCallback((amount: number) => {
    if (screenGame(viewRef.current) === null || !gameApi.current) return;
    hypeRef.current = Math.min(100, hypeRef.current + amount);
    setHype(hypeRef.current);
  }, []);

  // Keep a full meter banked until the round can actually use its reward.
  const spendHype = useCallback(() => {
    if (hypeRef.current < 100) return false;
    hypeRef.current = 0;
    setHype(0);
    return true;
  }, []);

  const go = useCallback((screen: Screen) => {
    sfx.stopLoops();
    soundtrack.stopVoice();
    sessionRef.current.setPublic({ screen, phase: 'idle', filmRecovering: false, controller: null, star: null, pad: null, quiz: null });
    hypeRef.current = 0;
    setHype(0);
    setProgress((p) => ({ ...p, screen }));
    setView(screen);
    setViewKey((k) => k + 1);
  }, []);

  /** A round was won: save the unlock and the next screen NOW. The view follows when the card ends. */
  const win = useCallback((round: Round) => {
    setProgress((p) => {
      const unlocked = [...p.unlocked] as Progress['unlocked'];
      const slot = screenGame(round);
      if (slot !== null) unlocked[slot - 1] = true;
      const next: Progress = { ...p, unlocked, screen: NEXT[round] };
      if (round === 'homework') next.homeworkDone = true;
      if (round === 'birds') next.vault = 'keys';
      return next;
    });
    hypeRef.current = 0;
    setHype(0);
  }, []);
  const cardDone = useCallback(() => go(progressRef.current.screen), [go]);
  const introDone = useCallback(() => go('lobby'), [go]);

  /** Both tries failed on Rounds 1–5: reset team progress back to Round 1 while keeping phones connected! */
  const teamWipeout = useCallback(() => {
    sfx.stopLoops();
    soundtrack.stopVoice();
    hypeRef.current = 0;
    setHype(0);
    setProgress(restartRounds);
    sessionRef.current.setPublic({ screen: 'game1', phase: 'idle', controller: null, star: null, pad: null, quiz: null });
    setView('game1');
    setViewKey((k) => k + 1);
  }, []);

  // Only active stages award hype. Keep the quiz and listening rounds quiet.
  useEffect(() => {
    session.setInputHandler((msg, role, clientId) => {
      if (watching) return;
      if (msg.t === 'cheer' || msg.t === 'assist') {
        const kind = msg.t === 'cheer' ? msg.kind : role === 'maddy' ? 'boba' : 'swish';
        const now = Date.now();
        const times = (cheerTimes.current.get(clientId) ?? []).filter((t) => now - t < 1000);
        if (times.length >= CONFIG.hype.maxCheersPerSecond) return;
        const value = screenGame(viewRef.current) ? gameApi.current?.cheer?.(kind, role, msg.t === 'assist') : 0;
        if (!value && (viewRef.current !== 'lobby' || msg.t === 'assist')) return;
        times.push(now);
        cheerTimes.current.set(clientId, times);
        // In the arena the stands and scoreboard respond. Keep flying props off the shot line.
        if (viewRef.current === 'lobby') cheerLayer.current?.spawn(kind);
        if (kind === 'swish') sfx.swish();
        else if (kind === 'boba') sfx.pop();
        else if (kind === 'squeak') sfx.squeak();
        else sfx.cheer();
        if (value) addHype(value);
        return;
      }
      screenInput.current?.(msg, role, clientId);
    });
    return () => session.setInputHandler(null);
    // The session's methods are stable; `session` itself is a new object each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.setInputHandler, addHype, watching]);

  // Sound: browsers need one click or key press on THIS page before audio can start.
  useEffect(() => {
    sfx.setMuted(progress.muted);
    soundtrack.setMuted(progress.muted);
  }, [progress.muted]);
  useEffect(() => {
    const vaultOpen = view === 'reveal' && (progress.vault === 'puzzle' || progress.vault === 'solved');
    if (!watching) soundtrack.setTrack(vaultOpen ? 'vault' : SCREEN_TRACK[view]);
  }, [view, watching, progress.vault]);
  useEffect(() => {
    const unlock = () => {
      sfx.unlock();
      soundtrack.unlock();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    const poll = setInterval(() => setSoundLocked(sfx.locked()), 400);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      clearInterval(poll);
      sfx.stopLoops();
      soundtrack.setTrack(null);
      soundtrack.stopVoice();
    };
  }, []);

  const filmDone = useCallback(() => {
    if (!screeningActiveRef.current) return;
    screeningActiveRef.current = false;
    rehearsalFilmRef.current = false;
    film.current?.stop();
    setFilmCaptions(false);
    sessionRef.current.setPublic({ filmRecovering: false });
    setOpening('arrival');
    setProgress((p) => ({ ...p, openingSeen: true }));
    go('game1');
  }, [go]);

  const filmReturnToLobby = useCallback(() => {
    if (!screeningActiveRef.current) return;
    screeningActiveRef.current = false;
    rehearsalFilmRef.current = false;
    film.current?.stop();
    setFilmCaptions(false);
    setOpening('idle');
    sessionRef.current.setPublic({ screen: 'lobby', phase: 'idle', filmRecovering: false });
  }, []);

  const onFilmRecovering = useCallback((recovering: boolean) => {
    sessionRef.current.setPublic({ filmRecovering: recovering });
  }, []);

  const onWarmRound1 = useCallback(() => {
    soundtrack.warm('hoops', 'round1');
  }, []);

  // Fallback cleanup if arrival CSS animationend is skipped (e.g. cancelled animation or reduced motion).
  useEffect(() => {
    if (opening !== 'arrival') return;
    const t = window.setTimeout(() => setOpening((cur) => (cur === 'arrival' ? 'idle' : cur)), 700);
    return () => window.clearTimeout(t);
  }, [opening]);

  // Global keys: M = mute, C = film captions, Shift + D = dev toolbar, Shift + N = emergency "win this round" (or rehearsal film skip).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyM') {
        if (!e.repeat) setProgress((p) => ({ ...p, muted: !p.muted }));
        return;
      }
      if (watching) {
        if (e.code === 'KeyC' && !e.repeat && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
          setFilmCaptions((c) => !c);
          return;
        }
        if (rehearsalFilmRef.current && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && e.code === 'KeyN') {
          e.preventDefault();
          filmDone();
        }
        return;
      }
      if (e.shiftKey && !e.repeat && e.code === 'KeyD') setDebug((d) => !d);
      else if (e.shiftKey && !e.repeat && e.code === 'KeyN') gameApi.current?.debugWin();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [watching, filmDone]);

  const unlockedCount = progress.unlocked.filter(Boolean).length;
  useEffect(() => {
    session.setPublic({ screen: view, unlockedCount, hype, soundLocked: soundLocked && !progress.muted });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.setPublic, view, unlockedCount, hype, soundLocked, progress.muted]);

  // A new phone joined: little chime.
  const joined = session.roster.filter((r) => r.connected).length;
  const joinedBefore = useRef(0);
  useEffect(() => {
    if (!watching && view !== 'birds' && view !== 'reveal' && joined > joinedBefore.current) sfx.join();
    joinedBefore.current = joined;
  }, [joined, view, watching]);

  const reset = () => {
    sfx.stopLoops();
    soundtrack.stopVoice();
    screeningActiveRef.current = false;
    rehearsalFilmRef.current = false;
    film.current?.stop();
    setFilmCaptions(false);
    clearProgress();
    hypeRef.current = 0;
    setHype(0);
    setOpening('idle');
    setProgress({ ...freshProgress(createClues(progress.clues)), roomCode: progress.roomCode, muted: progress.muted, screen: 'lobby' });
    sessionRef.current.setPublic({ screen: 'lobby', phase: 'idle', filmRecovering: false, controller: null, star: null, pad: null, quiz: null });
    setView('lobby');
    setViewKey((k) => k + 1);
  };

  const checkpoint = useCallback((vault: 'puzzle' | 'solved') => {
    setProgress(p => ({ ...p, vault }));
  }, []);
  const shuffle = useCallback(() => {
    setProgress(p => p.vault === 'puzzle' ? { ...p, clues: shuffleBoard(p.clues) } : p);
  }, []);
  const nextIdx = progress.unlocked.findIndex((done) => !done);
  const resumeScreen: Screen = progress.vault ? 'reveal' : nextIdx === -1
    ? (progress.homeworkDone ? 'birds' : 'homework') : (`game${nextIdx + 1}` as Screen);
  const { drops, board } = progress.clues;
  const slot = screenGame(view);
  const showOpening = view === 'lobby' && resumeScreen === 'game1' && !progress.openingSeen;

  // Keep the save in the lobby until the last frame, so a reload can't skip the mission.
  const start = () => {
    if (!showOpening) return go(resumeScreen);
    rehearsalFilmRef.current = debug;
    screeningActiveRef.current = true;
    soundtrack.fadeOut(200);
    session.setPublic({ phase: 'film', filmRecovering: false });
    setOpening('playing');
    film.current?.play();
  };

  return (
    <div className="ou26-root">
      <div className="ou26-fit" style={{ width: BOARD.width * scale, height: BOARD.height * scale }}>
        <div className="ou26-frame" style={{ transform: `scale(${scale})` }}>
          {view === 'intro' && <Intro key={viewKey} onDone={introDone} />}
          {view === 'lobby' && !watching && (
            <Lobby
              key={viewKey}
              session={session}
              unlocked={progress.unlocked}
              homeworkDone={progress.homeworkDone}
              collected={earnedClues(progress)}
              openingSeen={progress.openingSeen}
              onStart={start}
              onReset={reset}
            />
          )}
          {showOpening && (
            <OpeningFilm
              ref={film}
              active={watching}
              muted={progress.muted}
              captions={progress.muted || filmCaptions}
              onWarmNext={onWarmRound1}
              onRecoveringChange={onFilmRecovering}
              onReturnToLobby={filmReturnToLobby}
              onDone={filmDone}
            />
          )}
          {slot !== null && (
            <MiniGameScreen
              key={viewKey}
              info={GAMES[slot]}
              clue={drops[slot - 1]}
              session={session}
              unlocked={progress.unlocked}
              hype={hype}
              spendHype={spendHype}
              inputRef={screenInput}
              apiRef={gameApi}
              debugOpen={debug}
              onWin={() => win(view as Round)}
              onDone={cardDone}
              onTeamWipeout={teamWipeout}
            />
          )}
          {view === 'homework' && (
            <HomeworkRound
              clue={drops[4]}
              key={viewKey}
              session={session}
              unlocked={progress.unlocked}
              inputRef={screenInput}
              apiRef={gameApi}
              debugOpen={debug}
              onWin={() => win('homework')}
              onDone={cardDone}
              onTeamWipeout={teamWipeout}
            />
          )}
          {view === 'birds' && (
            <BirdRound
              clue={drops.slice(5)}
              key={viewKey}
              session={session}
              unlocked={progress.unlocked}
              muted={progress.muted}
              inputRef={screenInput}
              apiRef={gameApi}
              debugOpen={debug}
              onWin={() => win('birds')}
              onDone={cardDone}
            />
          )}
          {nearVault && <VaultReveal active={view === 'reveal'} session={session} inputRef={screenInput} apiRef={gameApi}
            board={board} resume={progress.vault} onCheckpoint={checkpoint} onShuffle={shuffle} onRestart={reset} />}

          {!watching && <CheerLayer ref={cheerLayer} />}
          {opening === 'arrival' && (
            <div className="ou26-screen ou26-arrival" aria-hidden onAnimationEnd={() => setOpening('idle')} />
          )}

          {(slot !== null || view === 'homework' || view === 'birds') && (
            <button className="ou26-home-btn" onClick={() => go('lobby')} title="Back to Home / Lobby">
              ← Home
            </button>
          )}

          {!watching && <button className="ou26-mute" onClick={() => setProgress((p) => ({ ...p, muted: !p.muted }))} title="Mute (M)">
            {progress.muted ? '🔇' : '🔊'}
          </button>}
          {!watching && view !== 'intro' && soundLocked && !progress.muted && (
            <button
              className="ou26-soundbadge"
              onClick={() => {
                sfx.unlock();
                soundtrack.unlock();
              }}
            >
              🔈 CLICK ONCE FOR SOUND
            </button>
          )}
        </div>
      </div>

      {debug && !watching && (
        <DevToolbar view={view} session={session} onJump={go} onReset={reset} onProgress={() => gameApi.current?.debugWin()} onClose={() => setDebug(false)} />
      )}
    </div>
  );
}
