import { useState, useEffect } from 'react';
import { useGame } from '../../context/GameContext';

const INIT_LINES = [
  { text: 'INITIALIZING OPERATION UNLOCK...', delay: 500 },
  { text: 'SCANNING FOR AGENTS...', delay: 2000 },
  { text: 'AGENT MADDY DETECTED', delay: 3500, hasCheck: true },
  { text: 'AGENT AUSTIN DETECTED', delay: 4500, hasCheck: true },
  { text: 'MISSION PARAMETERS LOADED...', delay: 6000 },
  { text: 'STANDBY FOR BRIEFING...', delay: 7000 },
];

const STORAGE_KEY = 'operation-unlock-init-seen';

export function InitSequence() {
  const { setScreen } = useGame();
  const [visibleLines, setVisibleLines] = useState<number>(0);
  const [typedChars, setTypedChars] = useState<number>(0);
  const [showFlash, setShowFlash] = useState(false);

  // Check if we've already seen the init sequence
  useEffect(() => {
    const hasSeenInit = localStorage.getItem(STORAGE_KEY);
    if (hasSeenInit) {
      setScreen('menu');
    }
  }, [setScreen]);

  // Show each line at its scheduled time
  useEffect(() => {
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    INIT_LINES.forEach((line, index) => {
      const timeout = setTimeout(() => {
        setVisibleLines(index + 1);
        setTypedChars(0);
      }, line.delay);
      timeouts.push(timeout);
    });

    // Flash and transition to menu after 8 seconds
    const flashTimeout = setTimeout(() => {
      setShowFlash(true);
    }, 7800);
    timeouts.push(flashTimeout);

    const menuTimeout = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, 'true');
      setScreen('menu');
    }, 8000);
    timeouts.push(menuTimeout);

    return () => {
      timeouts.forEach(clearTimeout);
    };
  }, [setScreen]);

  // Typewriter effect for the current line
  useEffect(() => {
    if (visibleLines === 0) return;

    const currentLine = INIT_LINES[visibleLines - 1];
    if (!currentLine) return;

    const targetLength = currentLine.text.length;
    if (typedChars >= targetLength) return;

    const typeInterval = setInterval(() => {
      setTypedChars(prev => {
        if (prev >= targetLength) {
          clearInterval(typeInterval);
          return prev;
        }
        return prev + 1;
      });
    }, 30);

    return () => clearInterval(typeInterval);
  }, [visibleLines, typedChars]);

  return (
    <div className={`min-h-screen bg-black flex flex-col items-start justify-center p-8 md:p-16 transition-all duration-200 ${showFlash ? 'bg-white' : ''}`}>
      <div className="max-w-2xl w-full">
        {INIT_LINES.slice(0, visibleLines).map((line, index) => {
          const isCurrentLine = index === visibleLines - 1;
          const displayText = isCurrentLine
            ? line.text.slice(0, typedChars)
            : line.text;
          const showCheck = line.hasCheck && (!isCurrentLine || typedChars >= line.text.length);

          return (
            <div
              key={index}
              className="font-terminal text-lg md:text-2xl mb-4 flex items-center gap-4"
              style={{
                color: '#40916C',
                textShadow: '0 0 10px #40916C, 0 0 20px #40916C',
              }}
            >
              <span>&gt; {displayText}</span>
              {isCurrentLine && typedChars < line.text.length && (
                <span className="animate-pulse">_</span>
              )}
              {showCheck && (
                <span
                  className="text-green-400 animate-pulse"
                  style={{
                    textShadow: '0 0 15px #4ade80, 0 0 30px #4ade80',
                  }}
                >
                  [OK]
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* CRT scanline overlay effect */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.1) 0px, rgba(0,0,0,0.1) 1px, transparent 1px, transparent 2px)',
        }}
      />
    </div>
  );
}
