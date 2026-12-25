/** npm run build && npm run verify:join. Needs a local Postgres Unix socket and Playwright. */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { preview } from 'vite';
import WebSocket from 'ws';

assert.ok(process.env.PGHOST?.startsWith('/') && !process.env.DATABASE_URL_UNPOOLED,
  'Set PGHOST to a local Postgres socket directory and unset DATABASE_URL_UNPOOLED.');
const require = createRequire(import.meta.url);
const { chromium, webkit, devices } = (() => {
  for (const name of ['playwright', '@playwright/test', '/Users/damianmatheson/.npm-global/lib/node_modules/@playwright/test']) {
    try { return require(name); } catch { /* try the next install */ }
  }
  throw Error('Install Playwright with Chromium and WebKit.');
})();
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const servers = [], browsers = [], errors = [];

// Load independent function instances with separate LISTEN connections.
async function instance(name) {
  const { default: relay } = await import('../api/relay.js?instance=' + name);
  const app = await preview({
    build: { outDir: process.env.TEST_DIST || 'dist' },
    preview: { host: '127.0.0.1', port: 0, open: false },
  });
  servers.push(app);
  app.httpServer.on('upgrade', (...args) => relay.emit('upgrade', ...args));
  return 'http://127.0.0.1:' + app.httpServer.address().port;
}

async function checkWire(a, b) {
  const sockets = [];
  async function register(base, id, extra) {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/api/relay', { origin: base });
    sockets.push(ws);
    await once(ws, 'open');
    ws.send(JSON.stringify({ room: 'BXMV', id, ...extra }));
    return ws;
  }
  const message = async ws => (await once(ws, 'message', { signal: AbortSignal.timeout(4000) }))[0].toString();
  try {
    const bad = new WebSocket(a.replace('http:', 'ws:') + '/api/relay', { origin: 'https://example.org' });
    const [err] = await once(bad, 'error');
    assert.match(err.message, /403/);
    const key = randomBytes(16).toString('hex');
    const tag = createHash('sha256').update(key).digest('hex').slice(0, 32);
    const tv = await register(a, 'host', { key });
    assert.equal(await message(tv), 'ready');
    const duplicate = await register(b, 'host', { key: tag });
    assert.equal((await once(duplicate, 'close'))[0], 4001);
    const phone = await register(b, 'p-test1', { tag });
    assert.equal(await message(phone), 'ready');
    const other = await register(b, 'p-test2', { tag: 'a'.repeat(32) });
    assert.equal(await message(other), 'ready');
    const unexpected = [];
    other.on('message', raw => unexpected.push(raw.toString()));
    phone.send(JSON.stringify({ from: 'host', dir: 'h2c', room: 'AAAA', body: { t: 'hello' } }));
    assert.deepEqual(JSON.parse(await message(tv)), { v: 1, from: 'p-test1', room: 'BXMV', dir: 'c2h', body: { t: 'hello' } });
    const body = { t: 'stateSync', s: { prompt: '🍵'.repeat(1800) } };
    tv.send(JSON.stringify({ body }));
    assert.deepEqual(JSON.parse(await message(phone)).body, body);
    assert.deepEqual(unexpected, []);
    console.log('  [relay] origin, TV reservation, sender routing, QR binding and 7.2 KB snapshot passed');
    const retired = once(tv, 'close', { signal: AbortSignal.timeout(4000) });
    const reclaim = await register(b, 'host', { key });
    assert.equal((await once(reclaim, 'close'))[0], 4001);
    assert.equal((await retired)[0], 4002);
    const replacement = await register(b, 'host', { key });
    assert.equal(await message(replacement), 'ready');
    const resumed = await register(a, 'p-test1', { tag });
    assert.equal(await message(resumed), 'ready');
    const actions = Array.from({ length: 80 }, (_, i) => i % 3 === 0
      ? { t: 'move', x: i / 80 } : { t: 'action', down: i % 3 === 1 });
    const received = [];
    const finished = new Promise(resolve => replacement.on('message', raw => {
      if (raw.toString() === 'alive') return;
      received.push(JSON.parse(raw).body);
      if (received.length === actions.length) resolve();
    }));
    for (const action of actions) resumed.send(JSON.stringify({ body: action }));
    await Promise.race([finished, new Promise((_, reject) => setTimeout(() => reject(Error('Burst timed out')), 4000).unref())]);
    assert.deepEqual(received, actions);
    console.log('  [relay] stale TV and phone recovery, 80 ordered move and repeated button events passed');
  } finally { sockets.forEach(s => s.close()); }
}

async function page(browser, mobile = true, profile = {}) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, ...profile } : {});
  const p = await ctx.newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', err => errors.push(err.message));
  await p.addInitScript(() => {
    window.RTCPeerConnection = window.webkitRTCPeerConnection = undefined;
    const WS = window.WebSocket;
    window.WebSocket = class extends WS {
      constructor(...args) {
        super(...args);
        if (this.url.includes('/api/relay')) {
          window.relay = this;
          this.addEventListener('message', e => {
            if (window.holdState && e.data.includes('stateSync')) e.stopImmediatePropagation();
          });
        }
      }
    };
  });
  return p;
}

try {
  const a = await instance('tv'), b = await instance('phone');
  await checkWire(a, b);
  const desktop = await chromium.launch(existsSync(chrome) ? { executablePath: chrome } : {});
  browsers.push(desktop);
  const safari = await webkit.launch();
  browsers.push(safari);
  const tv = await page(desktop, false), one = await page(safari), two = await page(desktop);
  const room = 'KJXJ';
  await one.goto(b + '/join/' + room);
  await one.waitForSelector('.ou26c-roles', { timeout: 1500 });
  assert.equal(await one.locator('.ou26c-role:enabled').count(), 3);
  await one.locator('.ou26c-role.is-austin').tap();
  const retry = one.getByRole('button', { name: 'Try again' });
  await retry.waitFor();
  assert.equal(await one.locator('.ou26c-chip').count(), 0);
  assert.ok(await retry.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await one.setViewportSize({ width: 568, height: 320 });
  assert.ok(await retry.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  assert.ok(await one.locator('.ou26c-role').evaluateAll(cards => cards.every(el => {
    const r = el.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
  })));
  await retry.tap();
  await two.goto(b + '/join/XXXX');
  await two.getByRole('button', { name: 'Change room code' }).tap();
  await two.locator('input').fill(room);
  await two.getByText('JOIN', { exact: true }).tap();
  await two.locator('.ou26c-role.is-austin').tap();
  await tv.addInitScript(roomCode => {
    if (!localStorage.getItem('operation-unlock-2026-state')) localStorage.setItem('operation-unlock-2026-state',
      JSON.stringify({ v: 1, unlocked: [false, false, false, false], roomCode, screen: 'lobby' }));
  }, room);
  await tv.goto(a);
  await tv.waitForSelector('.arcade-agent.austin.joined');
  const winner = await Promise.race([one, two].map(async p => { await p.waitForSelector('.ou26c-chip'); return p; }));
  const other = winner === one ? two : one;
  await other.waitForSelector('.ou26c-error');
  await other.waitForSelector('.ou26c-role.is-austin:disabled');
  await other.locator('.ou26c-role.is-maddy').tap();
  await other.waitForSelector('.ou26c-chip');
  await tv.waitForSelector('.arcade-agent.maddy.joined');
  console.log('  [join] no WebRTC, tap before TV, slow retry, manual entry and exclusive seats passed');
  await winner.evaluate(() => window.relay.close());
  await winner.waitForFunction(() => window.relay.readyState === 1);
  await winner.waitForSelector('.ou26c-root:not([inert]) .ou26c-chip');
  await other.reload();
  await other.waitForSelector('.ou26c-chip');
  await tv.reload();
  await tv.waitForSelector('.arcade-agent.austin.joined');
  await tv.waitForSelector('.arcade-agent.maddy.joined');
  await winner.locator('.ou26c-chip').tap();
  await tv.waitForSelector('.arcade-agent.austin.joined', { state: 'detached' });
  assert.deepEqual(errors, []);
  console.log('  [join] socket loss, phone and TV reloads, rejoin and change role passed');
  await tv.evaluate(() => {
    const name = 'operation-unlock-2026-state';
    localStorage.setItem(name, JSON.stringify({ ...JSON.parse(localStorage.getItem(name)),
      unlocked: [true, true, true, true], homeworkDone: true, screen: 'reveal', vault: 'puzzle' }));
  });
  const nextTv = await tv.context().newPage();
  const tag = createHash('sha256').update(await tv.evaluate(() => localStorage.getItem('ou26-host-KJXJ'))).digest('hex').slice(0, 32);
  await tv.close();
  await nextTv.goto(a);
  await other.goto(b + '/join/' + room + '#tv=' + tag);
  await other.reload();
  await other.locator('.clue-bank button').first().tap();
  const draft = await other.locator('.clue-answer button').innerText();
  await other.evaluate(() => { window.holdState = true; window.relay.close(); });
  await other.waitForSelector('.ou26c-rejoining');
  assert.equal(await other.locator('.ou26c-roles').count(), 0);
  assert.ok(await other.locator('.clue-board').evaluate(el => !!el.closest('[inert]')));
  await other.touchscreen.tap(150, 210);
  await other.evaluate(() => { window.holdState = false; });
  await other.waitForSelector('.ou26c-rejoining', { state: 'detached' });
  assert.equal(await other.locator('.clue-answer button').innerText(), draft);
  assert.deepEqual(errors, []);
  console.log('  [join] QR survived reopening the TV, draft and role survived a mid-tap reconnect');

  if (process.argv.includes('--volleyball')) {
    const { verifyVolleyball, verifyTouchCourt } = await import('./verify-volleyball.mjs');
    await Promise.all([
      verifyTouchCourt(await page(desktop, true, devices['Pixel 7']), a),
      verifyVolleyball({ tv: await page(desktop, false), phone: await page(safari, true, devices['iPhone SE']),
        tvBase: a, phoneBase: b, device: 'webkit', room: 'MJVR', shared: false }),
      verifyVolleyball({ tv: await page(desktop, false), phone: await page(desktop, true, devices['Pixel 7']),
        tvBase: a, phoneBase: b, device: 'chromium', room: 'ACVB', shared: true }),
    ]);
    assert.deepEqual(errors, []);
  }
} finally {
  await Promise.all(browsers.map(browser => browser.close()));
  await Promise.all(servers.map(app => app.close()));
}
