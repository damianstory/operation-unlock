import { useState, useEffect } from 'react';
import { useGame } from '../../context/GameContext';

export function FinalBossReveal() {
  const { state, setScreen } = useGame();
  const [phase, setPhase] = useState(0);

  const letters = state.finalBossRevealedLetters || [];

  // Phased reveal animation
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    // Phase 1: "You did it!" (1s)
    timers.push(setTimeout(() => setPhase(1), 1000));

    // Phase 2: "The final letters are..." (2s)
    timers.push(setTimeout(() => setPhase(2), 2000));

    // Phase 3: Letters revealed (3s)
    timers.push(setTimeout(() => setPhase(3), 3000));

    // Phase 4: "But wait..." message (4.5s)
    timers.push(setTimeout(() => setPhase(4), 4500));

    return () => timers.forEach(clearTimeout);
  }, []);

  const handleContinue = () => {
    setScreen('final');
  };

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center gap-6 p-4">
      {/* Main title */}
      <h1
        className="font-pixel text-2xl md:text-3xl text-center animate-pulse"
        style={{
          color: '#4ade80',
          textShadow: '0 0 20px #4ade80, 0 0 40px #22c55e',
        }}
      >
        FINAL BOSS DEFEATED!
      </h1>

      {/* Phase 1: Congratulations */}
      <div
        className={`font-terminal text-white-cream text-xl md:text-2xl text-center transition-all duration-500 ${
          phase >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        You conquered the bird calls!
      </div>

      {/* Phase 2: The final letters message */}
      <div
        className={`font-terminal text-gold-primary text-lg md:text-xl text-center transition-all duration-500 ${
          phase >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        The final letters are...
      </div>

      {/* Phase 3: Letters */}
      {letters.length > 0 && (
        <div
          className={`transition-all duration-700 ${
            phase >= 3 ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
          }`}
        >
          <div className="flex gap-4 justify-center">
            {letters.map((letter, index) => (
              <div
                key={index}
                className="w-16 h-20 md:w-20 md:h-24 border-4 border-gold-primary bg-bg-surface
                          flex items-center justify-center font-pixel text-4xl md:text-5xl"
                style={{
                  color: '#FFD700',
                  textShadow: '0 0 15px #FFD700, 0 0 30px #FFB800',
                  boxShadow: '0 0 20px rgba(255, 215, 0, 0.4)',
                  animation: phase >= 3 ? `pulse 2s ease-in-out infinite ${index * 0.2}s` : 'none',
                }}
              >
                {letter}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Phase 4: "But wait" message */}
      <div
        className={`mt-4 font-terminal text-white-cream text-lg md:text-xl text-center transition-all duration-500 ${
          phase >= 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        Now you have all the letters... but what's the correct order?
      </div>

      {/* Continue button */}
      <button
        onClick={handleContinue}
        className={`mt-6 px-6 py-4 bg-gold-deep border-4 border-gold-primary font-pixel text-white-cream text-sm
                   hover:bg-gold-primary transition-all duration-300 ${
                     phase >= 4 ? 'opacity-100' : 'opacity-0 pointer-events-none'
                   }`}
        style={{
          textShadow: '0 0 10px #FFD700',
        }}
      >
        REVEAL THE CODE
      </button>

      {/* Subtle particle effect background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute w-2 h-2 bg-gold-primary rounded-full opacity-30"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animation: `float ${3 + Math.random() * 4}s ease-in-out infinite ${Math.random() * 2}s`,
            }}
          />
        ))}
      </div>

      {/* CSS animations */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) scale(1); opacity: 0.3; }
          50% { transform: translateY(-20px) scale(1.2); opacity: 0.6; }
        }
      `}</style>
    </div>
  );
}
