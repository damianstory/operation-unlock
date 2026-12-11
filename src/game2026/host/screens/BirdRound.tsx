import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack } from '../../audio/soundtrack';
import { BOARD, CONFIG, type BirdClip } from '../../config';
import { artUrl } from '../../render/assets';
import { ConfettiCanvas, type ConfettiHandle } from '../ConfettiCanvas';
import { MissionRail } from '../MissionRail';
import { Tumblers } from '../Tumblers';
import type { HostSession, InputHandler } from '../useHostSession';
import type { GameApi } from './MiniGameScreen';

interface Props {
  session: HostSession;
  unlocked: boolean[];
  muted: boolean;
  inputRef: MutableRefObject<InputHandler | null>;
  apiRef: MutableRefObject<GameApi | null>;
  debugOpen: boolean;
  /** All five birds named: the last lock is open (saved right away). */
  onWin(): void;
  /** The last card is done: go to the Vault Reveal. */
  onDone(): void;
}

interface Question {
  clip: BirdClip;
  slug: string;
  options: string[];
  answer: number;
}

const B = CONFIG.birds;
const LETTERS = ['A', 'B', 'C', 'D'];

function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function birdSlug(clip: BirdClip): string {
  const file = clip.audio.split('/').pop() ?? '';
  return file.replace(/\.[^.]+$/, '');
}

function makeQuestions(): Question[] {
  return shuffle(B.clips).map((clip) => {
    const options = shuffle([clip.name, ...shuffle(B.decoys.filter((d) => d !== clip.name)).slice(0, 3)]);
    return { clip, slug: birdSlug(clip), options, answer: options.indexOf(clip.name) };
  });
}

/** Gentle drifting snow over the winter twilight bird sanctuary. */
function SnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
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

/**
 * Round 5: a family member is called in to name five birds from their calls.
 * Each bird perches as a glowing twilight silhouette on the snowy branch, then blooms
 * into a full painted field-guide illustration when named! Three strikes and they fly off.
 */
export function BirdRound({ session, unlocked, muted, inputRef, apiRef, debugOpen, onWin, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>('call');
  const [questions, setQuestions] = useState<Question[]>(makeQuestions);
  const [index, setIndex] = useState(0);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [strikes, setStrikes] = useState(0);
  const [playing, setPlaying] = useState(false);
  const confetti = useRef<ConfettiHandle>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doneCalled = useRef(false);
  const state = useRef({ phase, questions, index, eliminated, locked, strikes });
  state.current = { phase, questions, index, eliminated, locked, strikes };
  const live = useRef({ onWin, onDone, muted, debugOpen });
  live.current = { onWin, onDone, muted, debugOpen };
  const question = questions[index];

  const stopAudio = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (muted) stopAudio();
  }, [muted, stopAudio]);

  const playCall = useCallback(() => {
    const s = state.current;
    if (s.phase !== 'quiz') return;
    stopAudio();
    if (live.current.muted || sfx.isMuted()) return;
    const a = new Audio(s.questions[s.index].clip.audio);
    audio.current = a;
    a.onplay = () => setPlaying(true);
    a.onended = () => setPlaying(false);
    a.onerror = () => setPlaying(false);
    a.play().catch(() => setPlaying(false));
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
      setIndex(s.index + 1);
      setEliminated([]);
      setLocked(false);
    } else {
      winRound();
    }
  }, [finish, winRound]);

  const answer = useCallback(
    (choice: number, q: number) => {
      const s = state.current;
      if (s.phase !== 'quiz' || s.locked || q !== s.index) return;
      if (!Number.isInteger(choice) || choice < 0 || choice > 3 || s.eliminated.includes(choice)) return;
      if (choice === s.questions[s.index].answer) {
        sfx.correct();
        sfx.cheer();
        setLocked(true);
        state.current = { ...s, locked: true };
        timer.current = setTimeout(next, CONFIG.timing.funFactSeconds * 1000);
        return;
      }
      sfx.nope();
      const total = s.strikes + 1;
      setStrikes(total);
      setEliminated([...s.eliminated, choice]);
      if (total >= B.strikes) {
        stopAudio();
        sfx.fail();
        setPhase('flewOff');
        state.current = { ...s, phase: 'flewOff' };
        timer.current = setTimeout(() => {
          setQuestions(makeQuestions());
          setIndex(0);
          setEliminated([]);
          setLocked(false);
          setStrikes(0);
          setPhase('quiz');
        }, 4200);
      }
    },
    [next, stopAudio],
  );

  useEffect(() => {
    if (phase !== 'quiz') return;
    const t = setTimeout(playCall, 600);
    return () => clearTimeout(t);
  }, [phase, index, questions, playCall]);

  useEffect(() => {
    inputRef.current = (msg, role) => {
      if (msg.t === 'quizAnswer') answer(msg.choice, msg.q);
      else if (msg.t === 'action' && msg.down) playCall();
      else if (msg.t === 'advance' && role !== 'crowd') next();
    };
    apiRef.current = {
      addLife: () => undefined,
      debugWin: winRound,
    };
    const onKey = (e: KeyboardEvent) => {
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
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
      audio.current?.pause();
    },
    [],
  );

  useEffect(() => {
    session.setPublic({
      phase: phase === 'quiz' ? 'idle' : 'card',
      controller: null,
      star: null,
      pad: null,
      quiz:
        phase === 'quiz'
          ? { index, total: questions.length, prompt: 'Which bird is calling?', options: question.options, eliminated, locked, strikes, maxStrikes: B.strikes }
          : null,
    });
  }, [session, phase, index, eliminated, locked, strikes, questions, question]);

  return (
    <div className="ou26-screen ou26-finale ou26-birds" style={{ backgroundImage: `url(${artUrl('birds/bg')})` }}>
      <SnowCanvas />
      <ConfettiCanvas ref={confetti} />
      <header className="ou26-finale-head">
        <div className="ou26-kicker">THE FINAL LOCK · SECRET SPECIALIST</div>
        <h1 className="ou26-title is-small">OPERATION BIRD CALL</h1>
        <div className="ou26-sub">Calling in a specialist: {B.agent}</div>
      </header>

      {phase === 'call' && (
        <button className="ou26-clearcard is-inline is-call" onClick={next}>
          <MissionRail current="birds" unlocked={unlocked} homeworkDone revealFinal />
          <div className="ou26-bird-flock" aria-hidden>
            {['winter-wren', 'veery', 'olive-sided-flycatcher', 'ovenbird', 'american-bittern'].map((slug, i) => (
              <img key={slug} src={artUrl(`birds/${slug}`)} alt="" style={{ animationDelay: `${i * 0.12}s` }} />
            ))}
          </div>
          <h2>CALLING {B.agent}…</h2>
          <p>
            Four tumblers cracked and Professor Crunch is defeated! The last lock opens only for someone who knows birds by ear.
            <br />
            Name all {B.clips.length} birds. {B.strikes} wrong answers and they fly off (no team penalty — just try the birds again!).
          </p>
          <div className="ou26-skip">{B.agent}: press Space or click to take the mission</div>
        </button>
      )}

      {phase === 'quiz' && (
        <div className="ou26-quiz ou26-bird-quiz" key={`${questions[0].clip.name}-${index}`}>
          <div className="ou26-quiz-count">
            BIRD {index + 1} OF {questions.length}
            <span className="ou26-strikes">
              {Array.from({ length: B.strikes }, (_, i) => (
                <i key={i} className={i < strikes ? 'is-hit' : ''}>
                  {i < strikes ? '❌' : '🪶'}
                </i>
              ))}
            </span>
          </div>

          <div className={`ou26-bird-stage${playing ? ' is-playing' : ''}${locked ? ' is-revealed' : ''}`}>
            <button className="ou26-bird-perch" onClick={playCall} title="Replay bird call (R)">
              <span className="ou26-bird-waves" aria-hidden />
              <img src={artUrl(`birds/${question.slug}`)} alt={locked ? question.clip.name : 'Mystery bird silhouette'} className="ou26-bird-img" />
            </button>
            <button className={`ou26-bird-banner${playing ? ' is-playing' : ''}`} onClick={playCall}>
              <span className="ou26-speaker">{playing ? '🔊' : '🔈'}</span>
              <span>
                <b>{locked ? `It is the ${question.clip.name}!` : 'Which bird is calling?'}</b>
                <small>{muted ? 'Sound is muted. Press M to hear the birds.' : 'click here or press R to hear it again'}</small>
              </span>
            </button>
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
          <div className="ou26-quiz-foot">{locked ? <span className="ou26-fact">✅ Correct!</span> : <span>Click an answer, press 1 – 4, or tap it on any phone.</span>}</div>
        </div>
      )}

      {phase === 'flewOff' && (
        <div className="ou26-clearcard is-inline is-lost">
          <div className="ou26-bird-flyoff">
            <img src={artUrl(`birds/${question.slug}`)} alt="" />
          </div>
          <div className="ou26-kicker">{B.strikes} WRONG ANSWERS</div>
          <h2>THE BIRDS FLEW OFF!</h2>
          <p>New birds are landing on the branch. The round starts again…</p>
        </div>
      )}

      {phase === 'done' && (
        <div className="ou26-clearcard is-inline">
          <div className="ou26-kicker">{B.agent} DID IT</div>
          <h2>THE LAST LOCK IS OPEN!</h2>
          <div className="ou26-clear-tile">🔓</div>
          <p>To the vault!</p>
        </div>
      )}

      <div className="ou26-finale-tumblers">
        <Tumblers unlocked={unlocked} compact />
      </div>
    </div>
  );
}
