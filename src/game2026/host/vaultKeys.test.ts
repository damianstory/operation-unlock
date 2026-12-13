import { expect, it } from 'vitest';
import { cleanClientMsg } from '../net/protocol';
import { VaultHold } from './vaultKeys';

it('requires two continuous leases and restarts when a hold expires or changes owner', () => {
  const keys = new VaultHold();
  const both = () => true;
  keys.phone('austin', 'a', true, 0);
  expect(keys.read(0, both, false)).toMatchObject({ mode: 'dual', austin: true, maddy: false, percent: 0 });
  keys.phone('maddy', 'm', true, 10);
  keys.read(10, both, false);
  expect(keys.read(610, both, false).percent).toBe(40);
  expect(keys.read(651, both, false).percent).toBe(0);
  for (let time = 800; time <= 2400; time += 200) {
    keys.phone('austin', 'a', true, time);
    keys.phone('maddy', 'm', true, time);
    keys.read(time, both, false);
  }
  expect(keys.read(2400, both, false).percent).toBe(100);
  expect(keys.read(2401, (_, id) => id !== 'a', false).percent).toBe(0);
});

it('requires a fresh hold after a disconnect and permits a laptop escape from stale presence', () => {
  const keys = new VaultHold();
  const one = (name: string) => name === 'austin';
  keys.phone('austin', 'a', true, 0);
  keys.phone('maddy', 'm', true, 0);
  keys.read(0, () => true, false);
  expect(keys.read(420, one, false)).toMatchObject({ mode: 'shared', percent: 0 });
  expect(keys.read(600, one, false).percent).toBeGreaterThan(0);
  keys.phone('austin', 'a', false, 601);
  expect(keys.read(602, one, false).percent).toBe(0);
  keys.read(700, () => true, true);
  expect(keys.read(2200, () => true, true).percent).toBe(100);
  expect(keys.read(2201, () => false, false)).toMatchObject({ mode: 'host', percent: 0 });
  expect(cleanClientMsg({ t: 'vaultKey', down: 'yes' as never })).toBeNull();
});
