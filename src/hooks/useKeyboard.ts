import { useState, useEffect } from 'react';
import { Direction } from '../types';

export function useKeyboard(): Direction {
  const [direction, setDirection] = useState<Direction>('none');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp':
          setDirection('up');
          e.preventDefault();
          break;
        case 'ArrowDown':
          setDirection('down');
          e.preventDefault();
          break;
        case 'ArrowLeft':
          setDirection('left');
          e.preventDefault();
          break;
        case 'ArrowRight':
          setDirection('right');
          e.preventDefault();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return direction;
}
