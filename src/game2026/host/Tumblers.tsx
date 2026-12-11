import { CONFIG } from '../config';

/** The four vault tumblers. A cracked one shows a check (or its character, if the config says so). */
export function Tumblers({ unlocked, compact = false }: { unlocked: boolean[]; compact?: boolean }) {
  return (
    <div className={`ou26-tumblers${compact ? ' is-compact' : ''}`}>
      {unlocked.map((open, i) => (
        <div key={i} className={`ou26-tumbler${open ? ' is-open' : ''}`}>
          <span>{open ? (CONFIG.revealCharactersEarly ? CONFIG.code[i] : '✓') : '?'}</span>
        </div>
      ))}
    </div>
  );
}
