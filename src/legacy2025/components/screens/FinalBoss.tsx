import { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from '../../context/GameContext';
import { generateQuestions, BirdQuestion, TOTAL_QUESTIONS } from '../../data/birdQuestions';
import { CONFIG } from '../../data/gameConfig';

type FeedbackState = 'correct' | 'incorrect' | null;

export function FinalBoss() {
  const { completeFinalBoss, returnToMenu } = useGame();
  const [questions, setQuestions] = useState<BirdQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Generate questions on mount
  useEffect(() => {
    setQuestions(generateQuestions());
  }, []);

  const currentQuestion = questions[currentIndex];

  // Play audio for current question
  const playAudio = useCallback(() => {
    if (!currentQuestion) return;

    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(currentQuestion.bird.audioFile);
    audioRef.current = audio;

    audio.onplay = () => setIsPlaying(true);
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => {
      console.log('[AUDIO] Failed to play:', currentQuestion.bird.audioFile);
      setIsPlaying(false);
    };

    audio.play().catch(err => {
      console.log('[AUDIO] Playback error:', err);
      setIsPlaying(false);
    });
  }, [currentQuestion]);

  // Auto-play audio when question changes
  useEffect(() => {
    if (currentQuestion && feedback === null) {
      const timer = setTimeout(playAudio, 500);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, currentQuestion, feedback, playAudio]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleAnswer = (selectedId: string) => {
    if (feedback !== null || !currentQuestion) return;

    const isCorrect = selectedId === currentQuestion.bird.id;

    if (isCorrect) {
      setFeedback('correct');

      setTimeout(() => {
        if (currentIndex >= TOTAL_QUESTIONS - 1) {
          // All questions answered correctly - reveal final boss letters
          completeFinalBoss([...CONFIG.code.finalBoss]);
        } else {
          // Next question
          setCurrentIndex(prev => prev + 1);
          setFeedback(null);
        }
      }, 800);
    } else {
      setFeedback('incorrect');

      setTimeout(() => {
        // Restart from beginning
        setQuestions(generateQuestions());
        setCurrentIndex(0);
        setFeedback(null);
      }, 1500);
    }
  };

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <div className="font-terminal text-white-cream text-2xl animate-pulse">
          LOADING FINAL BOSS...
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen bg-bg-primary flex flex-col items-center justify-center p-4 transition-colors duration-300 ${
        feedback === 'correct' ? 'bg-green-900/30' : ''
      } ${feedback === 'incorrect' ? 'bg-red-900/50' : ''}`}
    >
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="font-pixel text-gold-primary text-xl mb-2">FINAL BOSS</h1>
        <div className="font-terminal text-white-dim text-lg">
          BIRD CALL IDENTIFICATION
        </div>
      </div>

      {/* Progress */}
      <div className="font-pixel text-white-cream text-sm mb-8">
        QUESTION {currentIndex + 1} / {TOTAL_QUESTIONS}
      </div>

      {/* Question prompt */}
      <div className="font-terminal text-white-cream text-2xl mb-4 text-center">
        Which bird is making this call?
      </div>

      {/* Audio controls */}
      <button
        onClick={playAudio}
        disabled={isPlaying}
        className={`mb-8 px-8 py-4 border-4 font-pixel text-lg transition-all
                   ${isPlaying
                     ? 'bg-gold-primary border-gold-bright text-bg-primary animate-pulse'
                     : 'bg-bg-surface border-gold-primary text-gold-primary hover:bg-gold-deep'
                   }`}
      >
        {isPlaying ? 'PLAYING...' : 'REPLAY AUDIO'}
      </button>

      {/* Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl w-full">
        {currentQuestion.options.map((bird) => (
          <button
            key={bird.id}
            onClick={() => handleAnswer(bird.id)}
            disabled={feedback !== null}
            className={`px-6 py-4 border-4 font-terminal text-xl transition-all
                       ${feedback !== null
                         ? bird.id === currentQuestion.bird.id
                           ? 'bg-green-800 border-green-400 text-green-100'
                           : 'bg-bg-surface border-white-dim text-white-dim opacity-50'
                         : 'bg-bg-surface border-white-cream text-white-cream hover:bg-red-deep hover:border-red-primary'
                       }`}
          >
            {bird.name}
          </button>
        ))}
      </div>

      {/* Feedback message */}
      {feedback === 'incorrect' && (
        <div className="mt-8 font-pixel text-red-primary text-xl animate-pulse">
          INCORRECT! RESTARTING...
        </div>
      )}

      {feedback === 'correct' && currentIndex < TOTAL_QUESTIONS - 1 && (
        <div className="mt-8 font-pixel text-green-bright text-xl">
          CORRECT!
        </div>
      )}

      {/* Return to menu button */}
      <button
        onClick={returnToMenu}
        className="mt-12 px-4 py-2 font-terminal text-white-dim text-sm hover:text-white-cream transition-colors"
      >
        ABORT MISSION
      </button>
    </div>
  );
}
