import { useEffect, useRef } from 'react';
import { Direction } from '../types';

// Track currently pressed keys
const pressedKeys = new Set<string>();

export function useKeyboard(): React.MutableRefObject<Direction> {
  const directionRef = useRef<Direction>('none');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      pressedKeys.add(e.key);

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          directionRef.current = 'up';
          e.preventDefault();
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          directionRef.current = 'down';
          e.preventDefault();
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          directionRef.current = 'left';
          e.preventDefault();
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          directionRef.current = 'right';
          e.preventDefault();
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return directionRef;
}
