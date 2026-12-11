/**
 * BroadcastChannel transport: TV tab and phone tabs in the same browser.
 * No network needed. Open / in one tab and /join/CODE in another and they connect.
 */
import { HOST_ID, acceptEnvelope, cleanClientMsg, makeEnvelope } from './protocol';
import { channelName } from './roomCode';
import { Emitter, type ClientMsg, type ClientTransport, type HostMsg, type HostTransport, type LinkStatus } from './transport';

function openChannel(room: string): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(channelName(room));
  } catch {
    return null;
  }
}

export function createBroadcastHost(room: string): HostTransport {
  const channel = openChannel(room);
  let status: LinkStatus = channel ? 'open' : 'closed';
  const messages = new Emitter<[ClientMsg, string]>();
  const peers = new Emitter<[string, boolean]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();

  if (channel) {
    channel.onmessage = (e: MessageEvent) => {
      const env = acceptEnvelope(e.data, room, 'host', HOST_ID);
      if (!env) return;
      if (env.body.t === 'hello') {
        channel.postMessage(makeEnvelope(room, 'host', HOST_ID, { t: 'helloAck' }, env.from));
        peers.emit(env.from, true);
        return;
      }
      const msg = cleanClientMsg(env.body);
      if (msg) messages.emit(msg, env.from);
    };
  }

  return {
    kind: 'broadcast',
    status: () => status,
    reason: () => (channel ? undefined : 'unsupported'),
    onStatus: (cb) => statuses.on(cb),
    send(body: HostMsg, to?: string) {
      if (status === 'open') channel?.postMessage(makeEnvelope(room, 'host', HOST_ID, body, to));
    },
    onMessage: (cb) => messages.on(cb),
    onPeerChange: (cb) => peers.on(cb),
    close() {
      status = 'closed';
      channel?.close();
      messages.clear();
      peers.clear();
      statuses.clear();
    },
  };
}

export function createBroadcastClient(room: string, clientId: string): ClientTransport {
  const channel = openChannel(room);
  let status: LinkStatus = channel ? 'connecting' : 'closed';
  const messages = new Emitter<[HostMsg]>();
  const statuses = new Emitter<[LinkStatus, string | undefined]>();
  let helloTimer: ReturnType<typeof setInterval> | null = null;

  const hello = () => channel?.postMessage(makeEnvelope(room, 'client', clientId, { t: 'hello' }));

  if (channel) {
    channel.onmessage = (e: MessageEvent) => {
      const env = acceptEnvelope(e.data, room, 'client', clientId);
      if (!env) return;
      if (env.body.t === 'helloAck') {
        if (status === 'connecting' && env.to === clientId) {
          status = 'open';
          if (helloTimer) clearInterval(helloTimer);
          helloTimer = null;
          statuses.emit(status, undefined);
        }
        return;
      }
      if (status === 'open' && env.body.t !== 'hello') messages.emit(env.body as HostMsg);
    };
    // The phone page may open before the TV page: keep saying hello until the TV answers.
    hello();
    helloTimer = setInterval(hello, 1000);
  }

  return {
    kind: 'broadcast',
    status: () => status,
    reason: () => (channel ? undefined : 'unsupported'),
    onStatus: (cb) => statuses.on(cb),
    send(body: ClientMsg) {
      if (status === 'open') channel?.postMessage(makeEnvelope(room, 'client', clientId, body));
    },
    onMessage: (cb) => messages.on(cb),
    close() {
      status = 'closed';
      if (helloTimer) clearInterval(helloTimer);
      channel?.close();
      messages.clear();
      statuses.clear();
    },
  };
}
