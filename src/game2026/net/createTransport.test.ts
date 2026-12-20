import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicState } from '../types';
import { createClientLink } from './createTransport';
import { createBroadcastClient } from './broadcastTransport';
import { createPeerClient } from './peerTransport';
import { createRelayClient } from './relayTransport';
import { Emitter, type ClientTransport, type HostMsg, type LinkStatus } from './transport';

vi.mock('./broadcastTransport', () => ({ createBroadcastClient: vi.fn() }));
vi.mock('./peerTransport', () => ({ createPeerClient: vi.fn() }));
vi.mock('./relayTransport', () => ({ createRelayClient: vi.fn() }));

function fake(kind: ClientTransport['kind']) {
  let status: LinkStatus = 'connecting';
  const messages = new Emitter<[HostMsg]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  return {
    kind,
    status: () => status, reason: () => undefined,
    onMessage: messages.on.bind(messages), onStatus: statuses.on.bind(statuses),
    send: vi.fn(), close: vi.fn(),
    ack() { status = 'open'; statuses.emit(status, undefined); },
    sync() { messages.emit({ t: 'stateSync', s: {} as PublicState }); },
    pong() { messages.emit({ t: 'pong', ts: Date.now() }); },
    fail() { status = 'closed'; statuses.emit(status, 'offline'); },
  };
}

describe('phone connection race', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { RTCPeerConnection: class {} });
    vi.mocked(createBroadcastClient).mockImplementation(() => fake('broadcast'));
    vi.mocked(createPeerClient).mockImplementation(() => fake('peer'));
    vi.mocked(createRelayClient).mockImplementation(() => fake('relay'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('does not start a relay when a direct path already delivers TV state', () => {
    const direct = fake('peer');
    vi.mocked(createPeerClient).mockReturnValueOnce(direct);
    const link = createClientLink('KJXJ', 'p-test');
    direct.ack();
    direct.sync();
    vi.advanceTimersByTime(2000);
    expect(createRelayClient).not.toHaveBeenCalled();
    expect(link.via()).toBe('peer');
    link.close();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('requires the TV snapshot, ignores late events and drops movement before the winner', () => {
    const direct = fake('peer'), backup = fake('relay');
    vi.mocked(createPeerClient).mockReturnValueOnce(direct);
    vi.mocked(createRelayClient).mockReturnValueOnce(backup);
    const link = createClientLink('KJXJ', 'p-test');
    direct.ack();
    direct.pong();
    link.send({ t: 'move', x: 0.5 });
    expect(link.status()).toBe('connecting');
    vi.advanceTimersByTime(1500);
    expect(createRelayClient).toHaveBeenCalledOnce();
    backup.ack();
    backup.sync();
    expect(direct.close).toHaveBeenCalledOnce();
    direct.sync();
    direct.fail();
    expect(link.via()).toBe('relay');
    link.send({ t: 'action', down: true });
    expect(direct.send).not.toHaveBeenCalled();
    expect(backup.send.mock.calls).toEqual([[{ t: 'action', down: true }]]);
    link.close();
  });

  it('keeps the one pending relay when a direct attempt fails late', () => {
    const direct = fake('peer'), backup = fake('relay');
    vi.mocked(createPeerClient).mockReturnValueOnce(direct);
    vi.mocked(createRelayClient).mockReturnValueOnce(backup);
    const link = createClientLink('KJXJ', 'p-test');
    vi.advanceTimersByTime(1750);
    direct.fail();
    vi.advanceTimersByTime(3000);
    expect(createRelayClient).toHaveBeenCalledOnce();
    backup.ack();
    backup.sync();
    expect(link.via()).toBe('relay');
    link.close();
  });

  it('keeps a slow direct handshake alive if the relay is offline', () => {
    const direct = fake('peer'), backup = fake('relay');
    vi.mocked(createPeerClient).mockReturnValueOnce(direct);
    vi.mocked(createRelayClient).mockReturnValueOnce(backup);
    const link = createClientLink('KJXJ', 'p-test');
    vi.advanceTimersByTime(1500);
    backup.fail();
    vi.advanceTimersByTime(3000);
    direct.ack();
    direct.sync();
    expect(link.via()).toBe('peer');
    expect(createRelayClient).toHaveBeenCalledTimes(2);
    expect(createPeerClient).toHaveBeenCalledOnce();
    link.close();
  });

  it('recovers from hung setup and missing snapshots even when pongs keep arriving', () => {
    const backup = fake('relay');
    vi.mocked(createRelayClient).mockReturnValueOnce(backup);
    const link = createClientLink('KJXJ', 'p-test', 'relay');
    backup.ack();
    backup.sync();
    vi.advanceTimersByTime(4500);
    backup.pong();
    vi.advanceTimersByTime(1000);
    expect(link.status()).toBe('connecting');
    expect(createRelayClient).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(10000);
    expect(createRelayClient).toHaveBeenCalledTimes(3);
    link.retry();
    expect(createRelayClient).toHaveBeenCalledTimes(4);
    expect(createPeerClient).not.toHaveBeenCalled();
    link.close();
    expect(vi.getTimerCount()).toBe(0);
  });
});
