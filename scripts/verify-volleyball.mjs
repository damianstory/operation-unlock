/** Exercise Round 4 through a real, separate phone connection. See verify-join.mjs. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const out = '.cache/visual-volleyball';
const saveKey = 'operation-unlock-2026-state';

async function checkPad(phone, playing, name) {
  const pad = phone.locator('.ou26c-game.is-guinea');
  const button = pad.locator('button');
  await button.waitFor();
  if (playing) {
    await pad.getByAltText('Gerald').waitFor();
    await phone.waitForFunction(() => document.querySelector('.is-guinea .ou26c-thumb img')?.naturalWidth > 0);
    assert.match(await button.innerText(), /BUMP!/);
  } else {
    assert.equal(await pad.locator('.ou26c-track').count(), 0);
  }
  // Wait for the rotated viewport to paint before recording the pad.
  await phone.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const problems = await pad.evaluate(el => {
    const nodes = el.querySelectorAll('button, .ou26c-track, .ou26c-thumb, .ou26c-hint');
    return [...nodes].filter(node => {
      const r = node.getBoundingClientRect();
      if (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight) return true;
      if (node.matches('.ou26c-hint, .ou26c-thumb')) return false;
      return r.height < 44 || r.width < 44 || !node.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    }).map(node => node.className);
  });
  await phone.screenshot({ path: out + '/' + name + '.png', scale: 'css' });
  assert.deepEqual(problems, [], name + ' has clipped or covered controls');
}

async function openRound(tv, tvBase, room) {
  await tv.addInitScript(({ room, saveKey }) => {
    localStorage.setItem(saveKey, JSON.stringify({ v: 1, screen: 'game4', openingSeen: true,
      roomCode: room, unlocked: [true, true, true, false], muted: true }));
  }, { room, saveKey });
  await tv.goto(tvBase + '/?transport=relay');
  await tv.locator('.volley-intro').waitFor();
}

// On a single touch screen, browser panning mustn't cancel a drag before the second finger bumps.
export async function verifyTouchCourt(tv, tvBase) {
  // In portrait, a long drag can easily move outside the short court.
  await tv.setViewportSize({ width: 390, height: 844 });
  await openRound(tv, tvBase, 'RTVK');
  const canvas = tv.locator('.is-guinea .ou26-canvas');
  await tv.waitForTimeout(600);
  await canvas.tap();
  await tv.locator('.ou26-countdown').waitFor();
  await tv.locator('.ou26-countdown').waitFor({ state: 'hidden' });
  const court = await canvas.boundingBox();
  const steer = fraction => ({ id: 1, x: court.x + court.width * fraction, y: court.y + court.height * .65 });
  const centre = { ...steer(425 / 1920), y: court.y - 20 };
  const touch = await tv.context().newCDPSession(tv);
  const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  try {
    await send('touchStart', steer(.08));
    await tv.locator('.volley-cue', { hasText: 'Move right' }).waitFor();
    await send('touchMove', { ...steer(.08), y: centre.y });
    await send('touchMove', centre);
    const prompt = tv.getByText('BUMP!', { exact: true });
    await prompt.waitFor();
    const tap = await prompt.boundingBox();
    assert.ok(tap.x > court.x + court.width / 2, 'Only the right court can bump');
    const bump = { id: 2, x: tap.x + tap.width / 2, y: tap.y + tap.height / 2 };
    await send('touchStart', centre, bump);
    await send('touchEnd');
    await tv.locator('.volley-score b', { hasText: '1 / 12' }).waitFor({ timeout: 3000 });
    console.log('  [rally] touch court drag and simultaneous second-finger bump passed');
  } finally {
    await touch.detach();
    await tv.context().close();
  }
}

export async function verifyVolleyball({ tv, phone, tvBase, phoneBase, device, room, shared }) {
  mkdirSync(out, { recursive: true });
  const role = shared ? 'austin' : 'maddy';
  await openRound(tv, tvBase, room);
  await phone.goto(phoneBase + '/join/' + room + '?transport=relay');
  await phone.locator('.ou26c-role.is-' + role).tap();
  await phone.locator('.ou26c-game.is-guinea.is-' + role).waitFor();
  const portrait = phone.viewportSize();
  const landscape = { width: portrait.height, height: portrait.width };
  await phone.setViewportSize(landscape);
  await checkPad(phone, false, device + '-ready');
  await phone.setViewportSize(portrait);
  await tv.waitForTimeout(600);
  // Hold through the transition that disables Ready. Chromium uses a real touch
  // stream. WebKit exposes single taps, so send the two edges separately here.
  const touch = shared ? await phone.context().newCDPSession(phone) : null;
  const hold = async button => {
    const { x, y, width, height } = await button.boundingBox();
    if (!touch) return button.dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch' });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + width/2, y: y + height/2, id: 9 }] });
  };
  const lift = async () => {
    if (!touch) return phone.evaluate(() => document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, pointerType: 'touch' })));
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await hold(phone.locator('.is-guinea .is-fire'));
  await phone.locator('.is-guinea .is-fire:disabled').waitFor();
  await lift();
  const track = phone.locator('.is-guinea .ou26c-track');
  const bump = phone.getByRole('button', { name: /BUMP!/ });
  await track.waitFor();
  await checkPad(phone, true, device + '-portrait');
  await phone.setViewportSize(landscape);
  await checkPad(phone, true, device + '-landscape');
  if (!shared) await phone.setViewportSize(portrait);

  const rect = await track.boundingBox();
  let aim = .5, last = '', reconnect = false;
  const started = Date.now();
  // Follow only the TV's visible cues. Never move a sprite or change the score directly.
  while (Date.now() - started < 90000) {
    const [cue, score] = await tv.evaluate(() => ['.volley-cue', '.volley-score b'].map(s => document.querySelector(s)?.textContent));
    if (!cue) break;
    last = score;
    if (score === '12 / 12') break;
    if (cue === 'Nice return!' && !reconnect) {
      reconnect = true;
      // A finger lifts during the outage. No release reaches the TV.
      await phone.evaluate(() => { window.holdState = true; window.relay.close(); });
      await phone.locator('.ou26c-rejoining').waitFor();
      await lift();
      await phone.evaluate(() => { window.holdState = false; });
      await phone.waitForFunction(() => window.relay.readyState === 1);
      await phone.locator('.ou26c-root:not([inert]) .is-guinea .ou26c-track').waitFor();
    } else if (cue.includes('left') || cue.includes('right')) {
      aim = Math.max(0, Math.min(1, aim + (cue.includes('left') ? -.15 : .15)));
      await phone.touchscreen.tap(rect.x + 36 + (rect.width - 72) * aim, rect.y + rect.height / 2);
      await phone.waitForTimeout(135);
    } else if (cue === 'BUMP!') {
      await phone.waitForTimeout(100);
      if (!reconnect) await hold(bump);
      else await bump.tap();
      await phone.waitForTimeout(100);
    }
    await tv.waitForTimeout(35);
  }
  assert.equal(last, '12 / 12', device + ' failed to return 12 balls');
  assert.ok(reconnect);
  assert.equal(await tv.locator('.volley-player span').innerText(), '♥♥♥', 'No tap should be lost during recovery');
  await touch?.detach();
  const saved = await tv.evaluate(key => JSON.parse(localStorage.getItem(key)), saveKey);
  assert.deepEqual(saved.unlocked, [true, true, true, true]);
  assert.equal(saved.screen, 'homework');
  await tv.locator('.court-victory').waitFor();
  await checkPad(phone, false, device + '-won');
  await tv.waitForTimeout(900);
  await phone.locator('.is-guinea .is-fire').tap();
  await tv.locator('.court-victory').waitFor({ state: 'detached', timeout: 2000 });
  console.log('  [rally]', device, role, 'portrait, landscape, reconnect, 12/12, fourth lock and advance passed');
}
