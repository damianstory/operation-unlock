import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack } from '../../audio/soundtrack';
import { BOARD, CONFIG } from '../../config';
import { birdSlug, makeBirdDeck } from '../../birds';
import { artUrl } from '../../render/assets';
import { ConfettiCanvas, type ConfettiHandle } from '../ConfettiCanvas';
import { LockStrip } from './CourtOverlay';
import { ClueReward } from './ClueReward';
import type { HostSession, InputHandler } from '../useHostSession';
import type { GameApi } from './MiniGameScreen';

interface Props {
  session: HostSession;
  unlocked: boolean[];
  clue: string;
  muted: boolean;
  inputRef: MutableRefObject<InputHandler | null>;
  apiRef: MutableRefObject<GameApi | null>;
  debugOpen: boolean;
  /** All birds named: the last lock is open (saved right away). */
  onWin(): void;
  /** The last card is done: go to the Vault Reveal. */
  onDone(): void;
}

const B = CONFIG.birds;
const LETTERS = ['A', 'B', 'C', 'D'];

/** Gentle drifting snow over the winter twilight bird sanctuary. */
function SnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const flakes = Array.from({ length: 75 }, (_, i) => ({
      x: ((i * 257) % BOARD.width),
      y: ((i * 193) % BOARD.height),
      r: 2 + (i % 4) * 1.1,
      vy: 28 + (i % 5) * 14,
      vx: -12 + (i % 7) * 4,
      phase: i * 0.7,
    }));
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, BOARD.width, BOARD.height);
      ctx.fillStyle = 'rgba(255, 250, 240, 0.75)';
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(now * 0.001 + f.phase) * 16) * dt;
        if (f.y > BOARD.height + 10) {
          f.y = -10;
          f.x = (f.x + BOARD.width) % BOARD.width;
        }
        ctx.beginPath();
        ctx.arc((f.x + BOARD.width) % BOARD.width, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="ou26-snow" width={BOARD.width} height={BOARD.height} aria-hidden />;
}

type Phase = 'call' | 'quiz' | 'flewOff' | 'done';

/** Round 6: identify three birds by ear, then three by sight. */
export function BirdRound({ session, unlocked, clue, muted, inputRef, apiRef, debugOpen, onWin, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>('call');
  const [deck, setDeck] = useState(makeBirdDeck);
  const questions = deck[0];
  const [index, setIndex] = useState(0);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [strikes, setStrikes] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const autoPlay = useRef<ReturnType<typeof setTimeout> | null>(null);
  const protectedUntil = useRef(0);
  const advanceAfter = useRef(performance.now() + 650);
  const confetti = useRef<ConfettiHandle>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doneCalled = useRef(false);
  const state = useRef({ phase, questions, index, eliminated, locked, strikes });
  state.current = { phase, questions, index, eliminated, locked, strikes };
  const live = useRef({ onWin, onDone, muted, debugOpen });
  live.current = { onWin, onDone, muted, debugOpen };
  const question = questions[index];
  const bySight = question.mode === 'sight';
  const prompt = bySight ? 'Which bird do you see?' : 'Which bird do you hear?';
  const phones = Number(session.present('austin')) + Number(session.present('maddy'));
  const vaultHint = phones === 2 ? 'Hold both phone keys together or hold Space on the laptop.' :
    phones === 1 ? 'Hold the shared phone key together or hold Space on the laptop.' :
    'Hold Space or press and hold the brass dial with the mouse.';

  const stopAudio = useCallback(() => {
    if (autoPlay.current) clearTimeout(autoPlay.current);
    if (audio.current) {
      audio.current.onplaying = audio.current.onended = audio.current.onerror = null;
      audio.current.pause();
    }
    audio.current = null;
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (muted) stopAudio();
  }, [muted, stopAudio]);

  const playCall = useCallback(() => {
    const s = state.current;
    const src = s.questions[s.index].audio;
    if (s.phase !== 'quiz' || s.locked || !src) return;
    setAudioError(false);
    stopAudio();
    if (live.current.muted || sfx.isMuted()) return;
    const a = new Audio(src);
    audio.current = a;
    a.onplaying = () => setPlaying(true);
    a.onended = () => setPlaying(false);
    const fail = () => {
      if (audio.current !== a) return;
      setPlaying(false);
      setAudioError(true);
    };
    a.onerror = fail;
    a.play().catch(fail);
  }, [stopAudio]);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const finish = useCallback(() => {
    if (doneCalled.current) return;
    doneCalled.current = true;
    clearTimer();
    live.current.onDone();
  }, []);

  const winRound = useCallback(() => {
    if (state.current.phase === 'done') return;
    clearTimer();
    stopAudio();
    advanceAfter.current = performance.now() + 600;
    setPhase('done');
    state.current = { ...state.current, phase: 'done' };
    live.current.onWin();
    sfx.fanfare();
    confetti.current?.cannons();
    timer.current = setTimeout(finish, CONFIG.timing.stageClearSeconds * 1000);
  }, [finish, stopAudio]);

  useEffect(() => {
    soundtrack.say('round5');
    return () => soundtrack.stopVoice();
  }, []);

  const next = useCallback(() => {
    const s = state.current;
    if (performance.now() < advanceAfter.current) return;
    if (s.phase === 'flewOff') {
      setDeck(deck.length > 1 ? deck.slice(1) : makeBirdDeck());
      setIndex(0);
      setEliminated([]);
      setLocked(false);
      setStrikes(0);
      protectedUntil.current = 0;
      setPhase('quiz');
      return;
    }
    if (s.phase === 'call') {
      soundtrack.stopVoice();
      setPhase('quiz');
      return;
    }
    if (s.phase === 'done') {
      finish();
      return;
    }
    if (s.phase !== 'quiz' || !s.locked) return;
    clearTimer();
    if (s.index + 1 < s.questions.length) {
      protectedUntil.current = 0;
      setIndex(s.index + 1);
      setEliminated([]);
      setLocked(false);
    } else {
      winRound();
    }
  }, [deck, finish, winRound]);

  const answer = useCallback(
    (choice: number, q: number) => {
      const s = state.current;
      if (s.phase !== 'quiz' || s.locked || q !== s.index) return;
      if (!Number.isInteger(choice) || choice < 0 || choice > 3 || s.eliminated.includes(choice)) return;
      const current = s.questions[s.index];
      if (choice === current.answer) {
        advanceAfter.current = performance.now() + 550;
        stopAudio();
        if (current.audio) sfx.correct();
        setLocked(true);
        state.current = { ...s, locked: true };
        timer.current = setTimeout(next, CONFIG.timing.birdRevealSeconds * 1000);
        return;
      }
      if (performance.now() < protectedUntil.current) return;
      protectedUntil.current = performance.now() + 1000;
      stopAudio();
      if (current.audio) sfx.nope();
      const total = s.strikes + 1;
      s.strikes = total;
      s.eliminated = [...s.eliminated, choice];
      setStrikes(total);
      setEliminated(s.eliminated);
      if (total >= B.strikes) {
        advanceAfter.current = performance.now() + 600;
        if (current.audio) sfx.fail();
        setPhase('flewOff');
        state.current = { ...s, phase: 'flewOff' };
      }
    },
    [next, stopAudio],
  );

  useEffect(() => {
    if (phase !== 'quiz' || locked || muted || !question.audio) return;
    setAudioError(false);
    autoPlay.current = setTimeout(playCall, 600);
    return () => { if (autoPlay.current) clearTimeout(autoPlay.current); };
  }, [phase, question.audio, playCall, locked, muted]);

  useEffect(() => {
    inputRef.current = (msg, role) => {
      if (role === 'crowd') return;
      if (msg.t === 'quizAnswer') answer(msg.choice, msg.q);
      else if (msg.t === 'action' && msg.down) playCall();
      else if (msg.t === 'advance') next();
    };
    apiRef.current = {
      debugWin: winRound,
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const n = LETTERS.findIndex((letter, i) => e.code === 'Key' + letter || e.code === 'Digit' + (i + 1));
      if (n >= 0) answer(n, state.current.index);
      else if (e.code === 'KeyR') playCall();
      else if (e.code === 'KeyK' && live.current.debugOpen) winRound();
      else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      inputRef.current = null;
      apiRef.current = null;
      window.removeEventListener('keydown', onKey);
    };
  }, [answer, next, playCall, winRound, inputRef, apiRef]);

  useEffect(
    () => () => {
      clearTimer();
      stopAudio();
    },
    [stopAudio],
  );

  useEffect(() => {
    session.setPublic({
      phase: phase === 'quiz' ? 'idle' : 'card',
      controller: null,
      star: null,
      pad: null,
      quiz:
        phase === 'quiz'
          ? {
              kind: 'birds', birdMode: question.mode, index, total: questions.length, prompt: locked ? question.name : prompt,
              options: question.options, eliminated, locked, strikes, maxStrikes: B.strikes,
              correctChoice: locked ? question.answer : undefined,
            }
          : null,
    });
  }, [session, phase, index, eliminated, locked, strikes, questions, question, prompt]);

  return (
    <div className="ou26-screen ou26-finale ou26-birds" style={{ backgroundImage: `url(${artUrl('birds/bg')})` }}>
      <SnowCanvas />
      <ConfettiCanvas ref={confetti} />
      <header className="ou26-finale-head">
        <div className="ou26-kicker">WINTER FIELD GUIDE</div>
        <h1 className="ou26-title is-small">OPERATION BIRD CALL</h1>
        <div className="ou26-sub">On assignment with {B.agent}</div>
      </header>

      {phase === 'call' && (
        <button className="ou26-clearcard is-inline is-call" onClick={next}>
          <div className="ou26-bird-flock" aria-hidden>
            {B.sight.slice(0, questions.length).map((name, i) => (
              <img key={name} src={artUrl(`birds/${birdSlug(name)}`)} alt="" style={{ animationDelay: `${i * 0.12}s` }} />
            ))}
          </div>
          <h2>CALLING {B.agent}…</h2>
          <p>
            Name {B.perMode} birds by sound, then {B.perMode} by sight. The pictures are silent.
            <br />
            Use {phones ? 'a player phone or the laptop' : 'the laptop'}. {B.strikes} strikes restart only the birds.
          </p>
          <div className="ou26-skip">Press Space or click to listen{phones > 0 && ' · Or tap Continue on a player phone'}</div>
        </button>
      )}

      {phase === 'quiz' && (
        <div className="ou26-quiz ou26-bird-quiz" key={question.slug}>
          <div className="ou26-quiz-count">
            BIRD {index + 1} OF {questions.length} · BY {bySight ? 'SIGHT' : 'SOUND'}
            <span className="ou26-strikes">STRIKES {strikes} / {B.strikes}</span>
          </div>

          <div className={`ou26-bird-stage is-${question.mode}${playing ? ' is-playing' : ''}${locked ? ' is-revealed' : ''}`}>
            {locked ? (
              <button className="ou26-bird-perch" onClick={next} aria-label="Next">
                <img src={artUrl(`birds/${question.slug}`)} alt={question.name} className="ou26-bird-img" />
              </button>
            ) : bySight ? (
              <div className="ou26-bird-perch">
                <img src={artUrl(`birds/${question.slug}`)} alt="Mystery bird" className="ou26-bird-img" />
              </div>
            ) : (
              <button className="ou26-bird-perch" onClick={playCall} aria-label="Replay bird sound (R)">
                <span className="ou26-bird-waves" aria-hidden />
                <span className="ou26-waveform" aria-hidden>
                  {[32, 72, 108, 56, 144, 94, 124, 62, 32].map((height, i) =>
                    <i key={i} style={{ height, animationDelay: `${-i * 0.17}s` }} />)}
                </span>
              </button>
            )}
            {bySight && !locked ? (
              <div className="ou26-bird-banner">
                <span><b>{prompt}</b><small>Look at the colours, markings and shape.</small></span>
              </div>
            ) : (
              <button className={`ou26-bird-banner${playing ? ' is-playing' : ''}`} onClick={locked ? next : playCall}>
                <span className="ou26-speaker">{locked ? '✓' : playing ? '🔊' : '🔈'}</span>
                <span>
                  <b>{locked ? question.name : prompt}</b>
                  <small>{locked ? 'Identified! Click or press Space to continue' : muted ? 'Sound is muted. Press M to hear the birds.' : audioError ? 'Sound unavailable. Click here on the laptop to retry.' : playing ? 'Listening…' : 'Click or press R to replay the sound'}</small>
                </span>
              </button>
            )}
          </div>

          <div className="ou26-quiz-options">
            {question.options.map((option, i) => {
              const right = locked && i === question.answer;
              const out = eliminated.includes(i);
              return (
                <button key={i} className={`ou26-option${right ? ' is-right' : ''}${out ? ' is-out' : ''}`} disabled={out || locked} onClick={() => answer(i, index)}>
                  <span className="ou26-option-key">{LETTERS[i]}</span>
                  {option}
                </button>
              );
            })}
          </div>
          <div className="ou26-quiz-foot">{locked ? <span className="ou26-fact">Nicely spotted, Meredith!</span> : <span>Click or press A–D or 1–4.{phones > 0 && ' You can also tap a player phone.'}</span>}</div>
        </div>
      )}

      {phase === 'flewOff' && (
        <button className="ou26-clearcard is-inline is-call is-lost" onClick={next}>
          <div className="ou26-bird-flyoff">
            <img src={artUrl(`birds/${question.slug}`)} alt="" />
          </div>
          <div className="ou26-kicker">{B.strikes} WRONG ANSWERS</div>
          <h2>THE BIRDS FLEW OFF!</h2>
          <p>All four locks are safe. Professor Crunch stays defeated.</p>
          <div className="ou26-skip">Press Space or click to try again{phones > 0 && ' · Or tap Continue'}</div>
        </button>
      )}

      {phase === 'done' && (
        <button className="ou26-clearcard is-inline is-call bird-handoff" onClick={next}>
          <div className="ou26-kicker">{B.agent} NAMED ALL {questions.length} BIRDS!</div>
          <ClueReward letters={clue} />
          <h2>AUSTIN &amp; MADI, YOU’RE UP!</h2>
          <p>On the next screen, open the vault together.<br />{vaultHint}</p>
          <span className="ou26-clear-tile">Go to the vault <b>▶</b></span>
          <small>Click or press Space to continue{phones > 0 && ' · Or tap Continue'}</small>
        </button>
      )}

      <div className="ou26-finale-tumblers">
        <LockStrip unlocked={unlocked} />
      </div>
    </div>
  );
}
