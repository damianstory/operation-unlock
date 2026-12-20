import { useEffect } from 'react';
import { GoldTile } from '../../ClueBoard';
import { sfx } from '../../audio/sfx';

export function ClueReward({ letters }: { letters: string }) {
  useEffect(() => {
    const sound = setTimeout(() => sfx.vault(), 270);
    return () => clearTimeout(sound);
  }, []);

  return (
    <span className="clue-reward">
      <span className="clue-loot">
        {[...letters].map(c => <GoldTile letter={c} key={c} />)}
      </span>
      <span className="clue-ribbon">{letters.length === 1 ? 'Clue recovered' : 'Two clues recovered'}</span>
    </span>
  );
}
