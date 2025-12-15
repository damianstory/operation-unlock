import { useState, useEffect, useMemo } from 'react';
import { CONFIG } from '../../data/gameConfig';
import { useAudio } from '../../hooks/useAudio';

type AnimationPhase = 'fade-in' | 'title' | 'boxes' | 'spinning' | 'complete';

// Letters to cycle through during spin animation
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Christmas colors for pixel confetti
const CONFETTI_COLORS = ['#C41E3A', '#228B22', '#FFD700', '#FFFEF5', '#E63946', '#2E8B57'];

// Generate confetti pieces with random properties
function generateConfetti(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: Math.random() * 100, // percentage across screen
    size: 4 + Math.random() * 8, // 4-12px squares
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    delay: Math.random() * 2, // staggered start
    duration: 3 + Math.random() * 2, // 3-5 seconds to fall
    wobble: Math.random() * 30 - 15, // horizontal wobble range
  }));
}

export function FinalReveal() {
  const { playSound } = useAudio();
  const [phase, setPhase] = useState<AnimationPhase>('fade-in');
  const [currentLetterIndex, setCurrentLetterIndex] = useState(-1);
  const [displayedLetters, setDisplayedLetters] = useState<(string | null)[]>([null, null, null, null]);
  const [spinningValue, setSpinningValue] = useState('A');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  // Generate confetti pieces once
  const confettiPieces = useMemo(() => generateConfetti(60), []);

  // The full code in correct order: B-O-L-T
  const fullCode = CONFIG.code.full;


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
      setCurrentLetterIndex(0);
    }, 3000));

    return () => timers.forEach(clearTimeout);
  }, []);

  // Spin animation for each letter
  useEffect(() => {
    if (phase !== 'spinning' || currentLetterIndex < 0 || currentLetterIndex >= 4) return;

    const targetLetter = fullCode[currentLetterIndex];
    let spinCount = 0;
    const maxSpins = 20; // Number of random letters before landing
    const baseInterval = 50;

    const spinInterval = setInterval(() => {
      spinCount++;

      // Gradually slow down
      if (spinCount < maxSpins) {
        setSpinningValue(ALPHABET[Math.floor(Math.random() * ALPHABET.length)]);
      } else {
        // Lock in the correct letter
        clearInterval(spinInterval);
        setDisplayedLetters(prev => {
          const newLetters = [...prev];
          newLetters[currentLetterIndex] = targetLetter;
          return newLetters;
        });

        // Move to next letter or complete
        setTimeout(() => {
          if (currentLetterIndex < 3) {
            setCurrentLetterIndex(prev => prev + 1);
          } else {
            setPhase('complete');
            setShowConfetti(true);
            playSound('finalVictory');
            setTimeout(() => setShowEmoji(true), 500);
          }
        }, 500);
      }
    }, baseInterval + (spinCount * 10)); // Slow down over time

    return () => clearInterval(spinInterval);
  }, [phase, currentLetterIndex, fullCode]);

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

      {/* Letter boxes */}
      <div
        className={`flex gap-4 md:gap-6 transition-opacity duration-500 ${
          phase === 'fade-in' || phase === 'title' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {[0, 1, 2, 3].map((index) => {
          const letter = displayedLetters[index];
          const isCurrentlySpinning = phase === 'spinning' && index === currentLetterIndex;
          const isLocked = letter !== null;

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
                {isLocked ? letter : isCurrentlySpinning ? spinningValue : '?'}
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

      {/* Pixel Confetti */}
      {showConfetti && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          {confettiPieces.map((piece) => (
            <div
              key={piece.id}
              className="absolute"
              style={{
                left: `${piece.x}%`,
                top: '-20px',
                width: `${piece.size}px`,
                height: `${piece.size}px`,
                backgroundColor: piece.color,
                animation: `confettiFall ${piece.duration}s ease-in ${piece.delay}s infinite`,
                boxShadow: `0 0 ${piece.size / 2}px ${piece.color}`,
              }}
            />
          ))}
        </div>
      )}

      {/* CSS animations */}
      <style>{`
        @keyframes confettiFall {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0.7;
          }
        }
      `}</style>
    </div>
  );
}
