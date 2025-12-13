import { useState, useEffect, useMemo } from 'react';
import { useGame } from '../../context/GameContext';
import { CONFIG } from '../../data/gameConfig';

type AnimationPhase = 'fade-in' | 'title' | 'boxes' | 'spinning' | 'complete';

export function FinalReveal() {
  const { state } = useGame();
  const [phase, setPhase] = useState<AnimationPhase>('fade-in');
  const [currentDigitIndex, setCurrentDigitIndex] = useState(-1);
  const [displayedDigits, setDisplayedDigits] = useState<(number | null)[]>([null, null, null, null]);
  const [spinningValue, setSpinningValue] = useState(0);
  const [showEmoji, setShowEmoji] = useState(false);

  // Assemble full code from both players (memoized to prevent effect re-runs)
  const fullCode = useMemo(() => [
    ...(state.maddy.revealedDigits || CONFIG.code.maddy),
    ...(state.austin.revealedDigits || CONFIG.code.austin),
  ], [state.maddy.revealedDigits, state.austin.revealedDigits]);

  // Animation sequence
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    // Phase 1: Fade in (0-1s)
    timers.push(setTimeout(() => setPhase('title'), 1000));

    // Phase 2: Title visible (1-2s)
    timers.push(setTimeout(() => setPhase('boxes'), 2000));

    // Phase 3: Show boxes (2-3s)
    timers.push(setTimeout(() => {
      setPhase('spinning');
      setCurrentDigitIndex(0);
    }, 3000));

    return () => timers.forEach(clearTimeout);
  }, []);

  // Spin animation for each digit
  useEffect(() => {
    if (phase !== 'spinning' || currentDigitIndex < 0 || currentDigitIndex >= 4) return;

    const targetDigit = fullCode[currentDigitIndex];
    let spinCount = 0;
    const maxSpins = 20; // Number of random digits before landing
    const baseInterval = 50;

    const spinInterval = setInterval(() => {
      spinCount++;

      // Gradually slow down
      if (spinCount < maxSpins) {
        setSpinningValue(Math.floor(Math.random() * 10));
      } else {
        // Lock in the correct digit
        clearInterval(spinInterval);
        setDisplayedDigits(prev => {
          const newDigits = [...prev];
          newDigits[currentDigitIndex] = targetDigit;
          return newDigits;
        });

        // Move to next digit or complete
        setTimeout(() => {
          if (currentDigitIndex < 3) {
            setCurrentDigitIndex(prev => prev + 1);
          } else {
            setPhase('complete');
            setTimeout(() => setShowEmoji(true), 500);
          }
        }, 500);
      }
    }, baseInterval + (spinCount * 10)); // Slow down over time

    return () => clearInterval(spinInterval);
  }, [phase, currentDigitIndex, fullCode]);

  return (
    <div
      className={`min-h-screen bg-black flex flex-col items-center justify-center transition-opacity duration-1000 ${
        phase === 'fade-in' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Title */}
      <h1
        className={`font-pixel text-2xl md:text-4xl text-center mb-12 transition-all duration-1000 ${
          phase === 'fade-in' || phase === 'title' && 'opacity-0'
        } ${phase !== 'fade-in' ? 'opacity-100' : ''}`}
        style={{
          color: '#FFD700',
          textShadow: '0 0 20px #FFD700, 0 0 40px #FFD700, 0 0 60px #FFB800',
        }}
      >
        OPERATION COMPLETE
      </h1>

      {/* Digit boxes */}
      <div
        className={`flex gap-4 md:gap-6 transition-opacity duration-500 ${
          phase === 'fade-in' || phase === 'title' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {[0, 1, 2, 3].map((index) => {
          const digit = displayedDigits[index];
          const isCurrentlySpinning = phase === 'spinning' && index === currentDigitIndex;
          const isLocked = digit !== null;

          return (
            <div
              key={index}
              className={`w-16 h-20 md:w-20 md:h-24 border-4 flex items-center justify-center
                         font-pixel text-4xl md:text-5xl transition-all duration-200 ${
                           isLocked
                             ? 'border-gold-primary bg-bg-surface'
                             : 'border-white-dim bg-bg-primary'
                         } ${isCurrentlySpinning ? 'border-gold-bright' : ''}`}
              style={isLocked ? {
                boxShadow: '0 0 20px rgba(255, 215, 0, 0.5)',
              } : {}}
            >
              <span
                className={isLocked ? 'text-gold-bright' : 'text-white-dim'}
                style={isLocked ? {
                  textShadow: '0 0 10px #FFD700',
                } : {}}
              >
                {isLocked ? digit : isCurrentlySpinning ? spinningValue : '?'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Emoji reveal */}
      {showEmoji && (
        <div
          className="mt-12 text-6xl animate-bounce"
          style={{
            animation: 'bounce 1s ease-in-out infinite, fadeIn 0.5s ease-out',
          }}
        >
          <span role="img" aria-label="celebration">
            Merry Christmas
          </span>
        </div>
      )}

      {/* Subtitle when complete */}
      {phase === 'complete' && (
        <div
          className="mt-8 font-terminal text-white-dim text-lg text-center animate-pulse"
        >
          You may claim your prize!
        </div>
      )}

      {/* Glow effect overlay */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at center, rgba(255, 215, 0, 0.05) 0%, transparent 70%)',
        }}
      />
    </div>
  );
}
