import { artUrl } from '../render/assets';
import type { Screen } from '../types';

interface Stop {
  screen: Screen;
  label: string;
  art: string;
  slot?: number;
}

const STOPS: Stop[] = [
  { screen: 'game1', label: 'HOOPS', art: 'hoops/ball', slot: 0 },
  { screen: 'game2', label: 'BOBA', art: 'boba/cup', slot: 1 },
  { screen: 'game3', label: 'PROTEIN', art: 'protein/shaker', slot: 2 },
  { screen: 'game4', label: 'GYM', art: 'guinea/gerald-run1', slot: 3 },
  { screen: 'homework', label: 'QUIZ', art: 'homework/boss' },
  { screen: 'birds', label: 'BIRDS', art: 'birds/veery' },
  { screen: 'reveal', label: 'VAULT', art: 'vault/closed' },
];

/** Horizontal chapter trail showing where the family is on the journey to the Vault. */
export function MissionRail({ current, unlocked, homeworkDone }: { current: Screen; unlocked: boolean[]; homeworkDone?: boolean }) {
  const currentIdx = STOPS.findIndex((s) => s.screen === current);
  return (
    <div className="ou26-rail" aria-label="Mission progress">
      {STOPS.map((stop, i) => {
        const cleared =
          stop.slot !== undefined
            ? unlocked[stop.slot]
            : stop.screen === 'homework'
              ? Boolean(homeworkDone || current === 'birds' || current === 'reveal')
              : current === 'reveal';
        const active = stop.screen === current;
        return (
          <div key={stop.screen} className={`ou26-rail-step${cleared ? ' is-done' : ''}${active ? ' is-now' : ''}`}>
            {i > 0 && <span className={`ou26-rail-line${i <= currentIdx || cleared ? ' is-lit' : ''}`} />}
            <div className="ou26-rail-node">
              <img src={artUrl(stop.art)} alt="" className={stop.screen === 'reveal' ? 'is-cover' : ''} />
              {cleared && <span className="ou26-rail-check">✓</span>}
            </div>
            <small>{stop.label}</small>
          </div>
        );
      })}
    </div>
  );
}
