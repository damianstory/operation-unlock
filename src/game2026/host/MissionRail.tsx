import { artUrl } from '../render/assets';
import type { Screen } from '../types';

interface Stop {
  screen: Screen;
  label: string;
  art: string;
  slot?: number;
}

const BASE_STOPS: Stop[] = [
  { screen: 'game1', label: 'HOOPS', art: 'hoops/ball', slot: 0 },
  { screen: 'game2', label: 'BOBA', art: 'boba/cup', slot: 1 },
  { screen: 'game3', label: 'PROTEIN', art: 'protein/shaker', slot: 2 },
  { screen: 'game4', label: 'GYM', art: 'guinea/gerald-run1', slot: 3 },
];

const QUIZ_STOP: Stop = { screen: 'homework', label: 'QUIZ', art: 'homework/boss' };
const FINAL_STOP: Stop = { screen: 'birds', label: 'BIRDS', art: 'birds/veery' };
const VAULT_STOP: Stop = { screen: 'reveal', label: 'VAULT', art: 'vault/closed' };

interface Props {
  current: Screen;
  unlocked: boolean[];
  homeworkDone?: boolean;
  /** Only reveal the bird icon/name once the final lock screen itself has been reached. */
  revealFinal?: boolean;
}

/**
 * Horizontal chapter trail showing the journey to the Vault.
 * Keeps Professor Crunch (QUIZ) completely hidden as a surprise until reached,
 * and masks the final lock behind a mystery "?" until Bird Call actually begins!
 */
export function MissionRail({ current, unlocked, homeworkDone, revealFinal }: Props) {
  const showQuiz = current === 'homework' || Boolean(homeworkDone) || Boolean(revealFinal) || current === 'reveal';
  const showBirds = Boolean(revealFinal) || current === 'reveal';
  const stops: Stop[] = showQuiz ? [...BASE_STOPS, QUIZ_STOP, FINAL_STOP, VAULT_STOP] : [...BASE_STOPS, FINAL_STOP, VAULT_STOP];
  const currentIdx = stops.findIndex((s) => s.screen === current);

  return (
    <div className="ou26-rail" aria-label="Mission progress">
      {stops.map((stop, i) => {
        const isMysteryFinal = stop.screen === 'birds' && !showBirds;
        const cleared =
          stop.slot !== undefined
            ? unlocked[stop.slot]
            : stop.screen === 'homework'
              ? Boolean(homeworkDone || current === 'birds' || current === 'reveal')
              : current === 'reveal';
        const active = stop.screen === current;
        return (
          <div key={stop.screen} className={`ou26-rail-step${cleared ? ' is-done' : ''}${active ? ' is-now' : ''}${isMysteryFinal ? ' is-mystery' : ''}`}>
            {i > 0 && <span className={`ou26-rail-line${i <= currentIdx || cleared ? ' is-lit' : ''}`} />}
            <div className="ou26-rail-node">
              {isMysteryFinal ? (
                <span className="ou26-rail-mystery" aria-label="Mystery final boss">
                  ?
                </span>
              ) : (
                <img src={artUrl(stop.art)} alt="" className={stop.screen === 'reveal' ? 'is-cover' : ''} />
              )}
              {cleared && <span className="ou26-rail-check">✓</span>}
            </div>
            <small>{isMysteryFinal ? '???' : stop.label}</small>
          </div>
        );
      })}
    </div>
  );
}
