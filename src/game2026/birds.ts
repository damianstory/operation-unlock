import { CONFIG } from './config';

const { sound, sight, perMode } = CONFIG.birds;

export function birdSlug(name: string) {
  return name.toLowerCase().replace(/ /g, '-');
}

function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function questions(pool: string[], start: number, mode: 'sound' | 'sight') {
  const targets = pool.slice(start, start + perMode);
  const decoys = shuffle(pool.filter(name => !targets.includes(name)));
  return targets.map((name, i) => {
    const slug = birdSlug(name);
    const options = shuffle([name, ...decoys.slice(i * 3, i * 3 + 3)]);
    return {
      name, slug, mode, options, answer: options.indexOf(name),
      audio: mode === 'sound' ? `/audio/2026/birds/${slug}.mp3` : null,
    };
  });
}

/** Deal fresh targets on retries. Each species appears once as an option per round. */
export function makeBirdDeck() {
  const byEar = shuffle(sound);
  const bySight = shuffle(sight);
  return Array.from({ length: byEar.length / perMode }, (_, i) => [
    ...questions(byEar, i * perMode, 'sound'),
    ...questions(bySight, i * perMode, 'sight'),
  ]);
}
