import type { PlayerRole } from '../types';

export interface EffectiveRoles {
  /** The phone that controls the game. null = laptop only. */
  shooter: PlayerRole | null;
  /** The other player's phone, when both are connected (it cheers). */
  catcher: PlayerRole | null;
}

export function otherPlayer(role: PlayerRole): PlayerRole {
  return role === 'austin' ? 'maddy' : 'austin';
}

/**
 * Who holds the controller, from who is connected right now.
 *   the star's phone is here -> the star plays
 *   only the other phone     -> the other sibling plays for them
 *   no phone                 -> laptop only
 * So one phone alone can finish the game, and a phone that drops never blocks play.
 */
export function effectiveRoles(preferred: PlayerRole, present: Record<PlayerRole, boolean>): EffectiveRoles {
  const other = otherPlayer(preferred);
  if (present[preferred] && present[other]) return { shooter: preferred, catcher: other };
  if (present[preferred]) return { shooter: preferred, catcher: null };
  if (present[other]) return { shooter: other, catcher: null };
  return { shooter: null, catcher: null };
}
