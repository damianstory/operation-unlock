import type { PlayerRole, VaultKeys } from '../types';

type Present = (role: PlayerRole, id?: string) => boolean;
const LEASE_MS = 650;
const HOLD_MS = 1500;

/** Phone pads renew every 200ms. A missed release must never leave a key held. */
export class VaultHold {
  private keys = new Map<PlayerRole, { id: string; expires: number }>();
  private since = 0;
  private source = '';

  phone(role: PlayerRole, id: string, down: boolean, now: number) {
    const old = this.keys.get(role);
    if (!down && old?.id !== id) return;
    if (this.source !== 'host' && (!down || old?.id !== id || old.expires <= now)) this.source = '';
    if (down) this.keys.set(role, { id, expires: now + LEASE_MS });
    else this.keys.delete(role);
  }

  read(now: number, present: Present, host: boolean): VaultKeys {
    for (const [role, key] of this.keys) {
      if (key.expires <= now || !present(role, key.id)) this.keys.delete(role);
    }
    const a = present('austin'), m = present('maddy');
    const mode = a && m ? 'dual' : a || m ? 'shared' : 'host';
    const together = host || (mode === 'dual' ? this.keys.size === 2 : mode === 'shared' && this.keys.size === 1);
    const source = host ? 'host' : together ? mode : '';
    if (source !== this.source) {
      this.source = source;
      this.since = now;
    }
    const percent = together ? Math.min(100, Math.floor((now - this.since) * 100 / HOLD_MS)) : 0;
    return {
      mode, percent,
      austin: host || together || this.keys.has('austin'),
      maddy: host || together || this.keys.has('maddy'),
    };
  }
}
