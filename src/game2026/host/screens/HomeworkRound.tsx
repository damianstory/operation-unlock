import { useCallback, useEffect, useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { sfx } from '../../audio/sfx';
import { soundtrack } from '../../audio/soundtrack';
import { CONFIG } from '../../config';
import { isTextAnswerCorrect, makeHomeworkDeck, type HomeworkQuestion } from '../../minigames/homeworkQuestions';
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
  inputRef: MutableRefObject<InputHandler | null>;
  apiRef: MutableRefObject<GameApi | null>;
  debugOpen: boolean;
  /** Professor Crunch is defeated: saved immediately. */
  onWin(): void;
  /** Victory card finished: move to Round 6 (Bird Call). */
  onDone(): void;
  /** Both tries failed: reset Austin & Madi back to Round 1 as a team! */
  onTeamWipeout(): void;
}

type Phase = 'brief' | 'battle' | 'lost' | 'wipeout' | 'done';

const H = CONFIG.homework;
const MAX_TRIES = CONFIG.team.maxTriesPerRound;
const LETTERS = ['A', 'B', 'C', 'D'];
/** Remembers math prompts already shown this session so every retry gets brand-new math! */
const seenMathPrompts = new Set<string>();

function nextFreshDeck(): HomeworkQuestion[] {
  if (seenMathPrompts.size > 160) seenMathPrompts.clear();
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  const deck = makeHomeworkDeck(seed, seenMathPrompts);
  for (const q of deck) {
    if (q.kind === 'math') seenMathPrompts.add(q.prompt);
  }
  return deck;
}

/**
 * Surprise Shared Boss Round — HOMEWORK HAVOC vs. PROFESSOR CRUNCH.
 * Austin & Madi team up against the Homework Monster: 12×12 math (fresh every try!),
 * spelling Meredith & Damian's daughter ("Aubrey"), and hilarious family True/False.
 * Uses the same 2-try team wipeout rule as Rounds 1–4.
 */
export function HomeworkRound({ session, unlocked, clue, inputRef, apiRef, debugOpen, onWin, onDone, onTeamWipeout }: Props) {
  const [phase, setPhase] = useState<Phase>('brief');
  const [attempt, setAttempt] = useState(1);
  const [questions, setQuestions] = useState<HomeworkQuestion[]>(() => nextFreshDeck());
  const [index, setIndex] = useState(0);
  const [eliminated, setEliminated] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [strikes, setStrikes] = useState(0);
  const [bossHit, setBossHit] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [timeLeft, setTimeLeft] = useState<number>(H.questionSeconds);

  const [answerBy, setAnswerBy] = useState('');
  const protectedUntil = useRef(0);
  const advanceAfter = useRef(performance.now() + 700);
  const deadline = useRef(0);
  const confetti = useRef<ConfettiHandle>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const doneCalled = useRef(false);
  const wipeoutCalled = useRef(false);

  const state = useRef({ phase, attempt, questions, index, eliminated, locked, strikes });
  state.current = { phase, attempt, questions, index, eliminated, locked, strikes };
  const live = useRef({ onWin, onDone, onTeamWipeout, debugOpen });
  live.current = { onWin, onDone, onTeamWipeout, debugOpen };

  const question = questions[index];
  const seconds = question.mode === 'text' ? H.spellingSeconds : H.questionSeconds;
  const bossHp = Math.max(0, questions.length - index - (locked ? 1 : 0));
  const livesLeft = Math.max(0, H.lives - strikes);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => {
    soundtrack.say('homework');
    return () => soundtrack.stopVoice();
  }, []);

  useEffect(() => {
    if (phase === 'battle' && question?.mode === 'text' && !locked) {
      const focus = setTimeout(() => textInputRef.current?.focus(), 60);
      return () => clearTimeout(focus);
    }
  }, [phase, index, question?.mode, locked]);

  const finish = useCallback(() => {
    if (doneCalled.current) return;
    doneCalled.current = true;
    clearTimer();
    live.current.onDone();
  }, []);

  const triggerWipeout = useCallback(() => {
    if (wipeoutCalled.current) return;
    wipeoutCalled.current = true;
    clearTimer();
    live.current.onTeamWipeout();
  }, []);

  const winRound = useCallback(() => {
    if (state.current.phase === 'done') return;
    clearTimer();
    setBossHit(true);
    advanceAfter.current = performance.now() + 700;
    setPhase('done');
    state.current = { ...state.current, phase: 'done' };
    live.current.onWin();
    sfx.slam();
    sfx.fanfare();
    confetti.current?.cannons();
    timer.current = setTimeout(finish, CONFIG.timing.stageClearSeconds * 1000);
  }, [finish]);

  const startRetry = useCallback(() => {
    clearTimer();
    const nextAttempt = state.current.attempt + 1;
    protectedUntil.current = 0;
    setAttempt(nextAttempt);
    setQuestions(nextFreshDeck());
    setIndex(0);
    setEliminated([]);
    setLocked(false);
    setStrikes(0);
    setBossHit(false);
    setFeedback(null);
    setTyped('');
    setTimeLeft(H.questionSeconds);
    setPhase('battle');
  }, []);

  const next = useCallback(() => {
    const s = state.current;
    if (performance.now() < advanceAfter.current) return;
    if (s.phase === 'brief') {
      soundtrack.stopVoice();
      setTimeLeft(H.questionSeconds);
      setPhase('battle');
      return;
    }
    if (s.phase === 'lost') {
      startRetry();
      return;
    }
    if (s.phase === 'wipeout') {
      triggerWipeout();
      return;
    }
    if (s.phase === 'done') {
      finish();
      return;
    }
    if (s.phase !== 'battle' || !s.locked) return;
    clearTimer();
    if (s.index + 1 < s.questions.length) {
      protectedUntil.current = 0;
      setIndex(s.index + 1);
      setEliminated([]);
      setLocked(false);
      setBossHit(false);
      setFeedback(null);
      setTyped('');
      setTimeLeft(H.questionSeconds);
    } else {
      winRound();
    }
  }, [finish, startRetry, triggerWipeout, winRound]);

  const takeStrike = useCallback((wrongMessage: string, by: string, choice?: number) => {
    const s = state.current;
    const now = performance.now();
    if (now < protectedUntil.current) return;
    protectedUntil.current = now + 1000;
    // Give the team time to recover from a last-second miss without a second penalty.
    deadline.current = Math.max(deadline.current, now + 4000);
    if (choice !== undefined) {
      s.eliminated = [...s.eliminated, choice];
      setEliminated(s.eliminated);
    }
    setAnswerBy(by);
    sfx.nope();
    setShakeCount((n) => n + 1);
    setFeedback(wrongMessage);
    const total = s.strikes + 1;
    s.strikes = total;
    setStrikes(total);
    if (total >= H.lives) {
      clearTimer();
      advanceAfter.current = now + 650;
      sfx.fail();
      if (s.attempt >= MAX_TRIES) {
        soundtrack.say('wipeout');
        setPhase('wipeout');
        state.current = { ...s, phase: 'wipeout', strikes: total };
      } else {
        soundtrack.say('try-again');
        setPhase('lost');
        state.current = { ...s, phase: 'lost', strikes: total };
      }
    }
  }, []);

  const markCorrect = useCallback(
    (q: HomeworkQuestion, by: string) => {
      setAnswerBy(by);
      advanceAfter.current = performance.now() + 400;
      const s = state.current;
      sfx.correct();
      sfx.hit();
      sfx.cheer();
      setLocked(true);
      setBossHit(true);
      setFeedback(q.rightText);
      state.current = { ...s, locked: true };
      clearTimer();
      timer.current = setTimeout(next, 2400);
    },
    [next],
  );

  const answerChoice = useCallback(
    (choice: number, qIdx: number, by = 'Laptop') => {
      const s = state.current;
      if (s.phase !== 'battle' || s.locked || qIdx !== s.index) return;
      const q = s.questions[s.index];
      if (q.mode !== 'choice') return;
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length || s.eliminated.includes(choice)) return;
      if (choice === q.answer) {
        markCorrect(q, by);
        return;
      }
      takeStrike(q.wrongText, by, choice);
    },
    [markCorrect, takeStrike],
  );

  const answerText = useCallback(
    (raw: string, qIdx: number, by = 'Laptop') => {
      const s = state.current;
      if (s.phase !== 'battle' || s.locked || qIdx !== s.index) return;
      const q = s.questions[s.index];
      if (q.mode !== 'text') return;
      if (!raw.trim()) return;
      if (isTextAnswerCorrect(q, raw)) {
        setTyped(raw.trim());
        markCorrect(q, by);
        return;
      }
      takeStrike(q.wrongText, by);
    },
    [markCorrect, takeStrike],
  );

  useEffect(() => {
    inputRef.current = (msg, role) => {
      if (role === 'crowd') return;
      const by = role === 'austin' ? 'Austin' : 'Madi';
      if (msg.t === 'quizAnswer') answerChoice(msg.choice, msg.q, by);
      else if (msg.t === 'quizText') answerText(msg.text, msg.q, by);
      else if (msg.t === 'advance') next();
    };
    apiRef.current = {
      debugWin: winRound,
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.shiftKey && e.code !== 'KeyK')) return;
      const s = state.current;
      const q = s.questions[s.index];
      const typing = s.phase === 'battle' && q?.mode === 'text' && !s.locked;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (typing || activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (e.code === 'KeyK' && e.shiftKey && live.current.debugOpen) winRound();
        return;
      }
      if (s.phase === 'battle' && q?.mode === 'choice' && !s.locked) {
        const n = LETTERS.findIndex((letter, i) => e.code === 'Key' + letter || e.code === 'Digit' + (i + 1));
        if (n >= 0 && n < q.options.length) {
          answerChoice(n, s.index);
          return;
        }
        if (q.kind === 'truefalse') {
          if (e.code === 'KeyT') {
            answerChoice(0, s.index);
            return;
          }
          if (e.code === 'KeyF') {
            answerChoice(1, s.index);
            return;
          }
        }
      }
      if (e.code === 'KeyK' && live.current.debugOpen) {
        winRound();
      } else if (e.code === 'Space' || e.code === 'Enter') {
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
  }, [answerChoice, answerText, next, winRound, inputRef, apiRef]);

  useEffect(() => () => clearTimer(), []);

  // Silent visual countdown per question for urgency (no ticking audio).
  useEffect(() => {
    if (phase !== 'battle' || locked) return;
    deadline.current = performance.now() + seconds * 1000;
    setTimeLeft(seconds);
    const id = setInterval(() => {
      const s = state.current;
      if (s.phase !== 'battle' || s.locked) return;
      const rem = (deadline.current - performance.now()) / 1000;
      if (rem <= 0) {
        takeStrike("TIME'S UP! PROFESSOR CRUNCH LAUGHS!", 'Time up');
        if (state.current.phase === 'battle') {
          deadline.current = performance.now() + seconds * 1000;
          setTimeLeft(seconds);
        } else {
          setTimeLeft(0);
        }
      } else {
        setTimeLeft(rem);
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, index, attempt, locked, seconds, takeStrike]);

  useEffect(() => {
    session.setPublic({
      phase: phase === 'battle' ? 'idle' : 'card',
      controller: null,
      star: null,
      pad: null,
      quiz:
        phase === 'battle' && question
          ? {
              kind: 'homework',
              mode: question.mode,
              index,
              total: questions.length,
              prompt: question.prompt,
              options: question.options,
              eliminated,
              locked,
              strikes,
              maxStrikes: H.lives,
              placeholder: question.placeholder,
              seconds: Math.ceil(timeLeft),
              feedback: feedback ? answerBy + (locked ? ' got it!' : ' · Try again') : undefined,
              correctChoice: locked && question.mode === 'choice' ? question.answer : undefined,
            }
          : null,
    });
  }, [session, phase, index, eliminated, locked, strikes, questions, question, timeLeft, feedback, answerBy]);

  const onSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    answerText(typed, index);
  };

  return (
    <div className="ou26-screen ou26-finale ou26-homework" style={{ backgroundImage: `url(${artUrl('homework/bg')})` }}>
      <ConfettiCanvas ref={confetti} />
      <header className="ou26-finale-head">
        <div className="ou26-kicker">POP QUIZ · CHRISTMAS EDITION</div>
        <h1 className="ou26-title is-small">HOMEWORK HAVOC</h1>
        <div className="ou26-sub">
          Austin &amp; Madi vs. {H.bossName} ·{' '}
          <span className={`ou26-try-inline${attempt >= MAX_TRIES ? ' is-final' : ''}`}>
            {attempt >= MAX_TRIES ? 'FINAL TRY (2 OF 2)' : `TRY ${attempt} OF ${MAX_TRIES}`}
          </span>
        </div>
      </header>

      {phase === 'brief' && (
        <button className="ou26-clearcard is-inline is-call ou26-hw-brief" onClick={next}>
          <span className="crunch-stamp" aria-hidden>F−</span>
          <div className="ou26-hw-versus">
            <img src={artUrl('hub/austin-portrait')} alt="Austin" className="ou26-hw-hero" />
            <img src={artUrl('hub/maddy-portrait')} alt="Madi" className="ou26-hw-hero" />
            <span className="ou26-hw-vs">VS</span>
            <img src={artUrl('homework/boss')} alt={H.bossName} className="ou26-hw-boss-preview" />
          </div>
          <h2>{H.bossName}!</h2>
          <p>
            “Nobody opens presents until the homework is done!”
            <br />
            Beat {questions.length} challenges together. You get 10 seconds each and 25 for spelling.
            <br />
            <b>{H.lives} hearts per try · 2 tries max before a team reset!</b>
          </p>
          <div className="ou26-skip">Austin &amp; Madi: press Space, click, or tap CONTINUE on your phone</div>
        </button>
      )}

      {phase === 'battle' && question && (
        <div className="ou26-hw-arena" key={`${attempt}-${index}`}>
          <div className="ou26-hw-topbar">
            <div className="ou26-hw-hpwrap">
              <div className="ou26-hw-hplabel">
                <span>👹 {H.bossName}</span>
                <b>
                  {bossHp} / {questions.length} HP
                </b>
              </div>
              <div className="ou26-hw-hpbar">
                <div style={{ width: `${Math.round((bossHp / questions.length) * 100)}%` }} />
              </div>
            </div>
            <div className="ou26-hw-hearts" aria-label={`${livesLeft} hearts remaining`}>
              <small>TEAM HEARTS</small>
              <div>
                {Array.from({ length: H.lives }, (_, i) => (
                  <span key={i}>{i < livesLeft ? '❤️' : '🖤'}</span>
                ))}
              </div>
            </div>
            <div
              className={`ou26-hw-timer${timeLeft <= 3 ? ' is-urgent' : timeLeft <= 5 ? ' is-warn' : ''}`}
              aria-label={`${Math.ceil(timeLeft)} seconds remaining`}
            >
              <small>TIME</small>
              <b>{Math.max(0, Math.ceil(timeLeft))}</b>
              <div className="ou26-hw-timerbar">
                <div style={{ width: `${Math.max(0, Math.min(100, (timeLeft / seconds) * 100))}%` }} />
              </div>
            </div>
          </div>

          <div className="ou26-hw-stage">
            <div className={`ou26-hw-boss${bossHit ? ' is-hit' : ''}`}>
              <img src={artUrl(bossHit ? 'homework/boss-hit' : 'homework/boss')} alt={H.bossName} />
              {bossHit && <div className="ou26-hw-pow">POW! −1 HP</div>}
            </div>

            <div className="ou26-hw-board">
              <div className="ou26-hw-tag">
                CHALLENGE {index + 1} OF {questions.length} · {question.tag}
              </div>
              <div className={`ou26-quiz-prompt ou26-hw-prompt${shakeCount > 0 ? (shakeCount % 2 === 0 ? ' is-shake-a' : ' is-shake-b') : ''}`}>
                {question.prompt}
              </div>

              {question.mode === 'choice' ? (
                <div className={`ou26-quiz-options${question.kind === 'truefalse' ? ' is-tf' : ''}`}>
                  {question.options.map((option, i) => {
                    const right = locked && i === question.answer;
                    const out = eliminated.includes(i);
                    const tfTone = question.kind === 'truefalse' ? (i === 0 ? ' is-tf-true' : ' is-tf-false') : '';
                    return (
                      <button
                        key={i}
                        className={`ou26-option${tfTone}${right ? ' is-right' : ''}${out ? ' is-out' : ''}`}
                        disabled={out || locked}
                        onClick={() => answerChoice(i, index)}
                      >
                        <span className="ou26-option-key">{question.kind === 'truefalse' ? (i === 0 ? 'T' : 'F') : LETTERS[i]}</span>
                        {option}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <form className="ou26-hw-spell" onSubmit={onSubmitForm}>
                  <input
                    ref={textInputRef}
                    type="text"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value.slice(0, 32))}
                    placeholder={question.placeholder ?? 'Type your answer…'}
                    disabled={locked}
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label="Type your spelling answer"
                  />
                  <button type="submit" className="ou26-btn is-go" disabled={locked || !typed.trim()}>
                    LOCK IN ANSWER!
                  </button>
                </form>
              )}

              <div className="ou26-quiz-foot">
                {feedback ? (
                  <span className={locked ? 'ou26-fact' : 'ou26-hw-nope'}>{feedback}</span>
                ) : question.mode === 'text' ? (
                  <span>Type on the laptop keyboard (or on Austin/Madi&apos;s phone) and press Enter!</span>
                ) : (
                  <span>Use either player phone, click or press {question.kind === 'truefalse' ? 'T / F (or 1 – 2)' : 'A – D or 1 – 4'}.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {phase === 'lost' && (
        <button className="ou26-clearcard is-inline is-lost is-call" onClick={next}>
          <div className="ou26-kicker">
            TRY {attempt} OF {MAX_TRIES} FAILED · FINAL CHANCE NEXT
          </div>
          <h2>PROFESSOR CRUNCH GOT YOU!</h2>
          <p>
            One retry left! Lose again and Austin &amp; Madi start back at Round 1 as a team.
          </p>
          <div className="ou26-skip">Press Space, click, or tap CONTINUE on your phone for your FINAL TRY</div>
        </button>
      )}

      {phase === 'wipeout' && (
        <button className="ou26-clearcard is-inline is-lost is-wipeout is-call" onClick={next}>
          <div className="ou26-kicker">BOTH TRIES USED · TEAM WIPEOUT</div>
          <h2>BACK TO ROUND 1!</h2>
          <p>
            Professor Crunch sent the whole squad back to the start!
            <br />
            Shake it off — Austin &amp; Madi restart from Round 1 as a team!
          </p>
          <div className="ou26-skip">Press Space, click, or tap CONTINUE to restart from Round 1</div>
        </button>
      )}

      {phase === 'done' && (
        <button className="ou26-clearcard is-inline is-call" onClick={next}>
          <div className="ou26-kicker">AMBUSH CLEARED · TEAM VICTORY</div>
          <h2>{H.bossName} DEFEATED!</h2>
          <div className="ou26-clear-tile"><ClueReward letters={clue} /></div>
          <p>No more homework on Christmas! Wait… did you hear that?</p>
          <div className="ou26-skip">Space, click, or phone to continue</div>
        </button>
      )}

      <div className="ou26-finale-tumblers">
        <LockStrip unlocked={unlocked} />
      </div>
    </div>
  );
}
