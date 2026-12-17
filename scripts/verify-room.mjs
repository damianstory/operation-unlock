import assert from 'node:assert/strict';
import path from 'node:path';

/** Real controller tabs and the built host. BroadcastChannel deliberately avoids the public broker. */
export async function verifyRoom(browser, base, out) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  context.setDefaultTimeout(7500);
  const errors = [];
  context.on('page', p => p.on('pageerror', e => errors.push(String(e))));
  const shot = (p, name) => p.screenshot({ path: path.join(out, name + '.png') });
  try {
    const tv = await context.newPage();
    await tv.goto(base + '/?transport=bc');
    await tv.locator('.arcade-curtain').click();
    await tv.waitForSelector('.ou26-intro .ou26-skip');
    await tv.keyboard.press('Space');
    const room = await tv.locator('.ou26-room b').innerText();
    async function join(role) {
      const p = await context.newPage();
      await p.setViewportSize({ width: 375, height: 700 });
      await p.goto(base + '/join/' + room + '?transport=bc');
      await p.locator('.ou26c-role.is-' + role).click();
      await p.waitForSelector('.ou26c-chip');
      return p;
    }
    const austin = await join('austin');
    await tv.waitForSelector('.arcade-agent.austin.joined');
    await shot(tv, 'room-shared');
    const maddy = await join('maddy');
    const crowd = await join('crowd');
    await tv.waitForSelector('.arcade-agent.maddy.joined');
    await shot(tv, 'room-both');
    assert.match(await tv.locator('.arcade-start').innerText(), /start mission/i);
    await tv.keyboard.press('Enter');
    await tv.waitForSelector('.ou26-opening video');
    for (const phone of [austin, maddy, crowd]) {
      await phone.waitForSelector('.ou26c-film');
      assert.equal(await phone.locator('.ou26c-pad button').count(), 0);
    }
    await shot(austin, 'room-film');
    await tv.keyboard.press('Space');
    await tv.keyboard.press('Shift+N');
    await tv.mouse.click(410, 250);
    assert.equal(await tv.locator('.ou26-stage, .ou26-skip, .ou26-dev, .arcade-start:visible').count(), 0);
    await tv.waitForFunction(() => {
      const v = document.querySelector('.ou26-opening video');
      return Boolean(v && v.currentTime > 0 && Number.isFinite(v.duration));
    });
    await tv.locator('.ou26-opening video').evaluate(video => {
      if (video.paused || video.controls) throw Error('The movie must be playing without controls');
      video.currentTime = video.duration - 1.25;
    });
    await austin.waitForSelector('.ou26c-game.is-hoops');
    await maddy.waitForSelector('.ou26c-assist:disabled');
    assert.equal(await crowd.locator('.ou26c-assist').count(), 0);
    assert.equal(await crowd.locator('.ou26c-cheerbtn:disabled').count(), 4);
    await tv.waitForTimeout(600);
    await austin.locator('.ou26c-big').click();
    await maddy.waitForSelector('.ou26c-assist:enabled');
    const meter = tv.locator('.court-bulbs');
    assert.equal(await meter.getAttribute('aria-valuenow'), '0');
    await maddy.locator('.ou26c-assist').click();
    await tv.waitForSelector('.court-bulbs[aria-valuenow="12"]');
    await maddy.waitForSelector('.ou26c-assist:disabled');
    await shot(maddy, 'room-sibling');
    await maddy.setViewportSize({ width: 710, height: 320 });
    await shot(maddy, 'room-sibling-wide');
    assert.ok(await maddy.locator('.ou26c-hype').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
    await maddy.setViewportSize({ width: 375, height: 700 });
    await crowd.locator('.ou26c-cheerbtn.is-swish').click();
    await tv.waitForSelector('.court-bulbs[aria-valuenow="16"]');
    await tv.locator('.arcade-join-tag').click();
    await tv.waitForSelector('.arcade-late canvas');
    await shot(tv, 'room-late-join');
    await tv.keyboard.press('Escape');
    await austin.locator('.ou26c-chip').click();
    await maddy.waitForSelector('.ou26c-game.is-hoops');
    await tv.waitForSelector('.arcade-handoff');
    await austin.waitForSelector('.ou26c-role.is-austin:enabled');
    await austin.locator('.ou26c-role.is-austin').click();
    await austin.waitForSelector('.ou26c-game');
    await tv.waitForSelector('.arcade-handoff', { state: 'hidden' });
    await tv.keyboard.press('Shift+N');
    await tv.waitForSelector('.court-victory');
    assert.doesNotMatch(await tv.locator('.court-victory').innerText(), /Pass (it|the phone)/i);
    await tv.locator('.ou26-home-btn').click();
    await tv.reload();
    await tv.waitForSelector('.arcade-agent.austin.joined');
    await tv.waitForSelector('.arcade-agent.maddy.joined');
    assert.equal(await tv.locator('.court-locks .open').count(), 1);
    await tv.locator('.arcade-reset').click();
    await tv.keyboard.press('Escape');
    await tv.getByText('Resume round 2', { exact: false }).click();
    await maddy.waitForSelector('.ou26c-game.is-boba');
    await maddy.close();
    await austin.waitForSelector('.ou26c-game.is-boba');
    await austin.reload();
    await austin.waitForSelector('.ou26c-game.is-boba');
    // Madi just played on Austin's device. It still needs to go back to him.
    await tv.keyboard.press('Shift+N');
    await tv.waitForSelector('.court-victory');
    assert.match(await tv.locator('.court-victory').innerText(), /Pass the phone to Austin/i);
    await shot(tv, 'room-pass-back');
    await tv.locator('.ou26-home-btn').click();
    await tv.locator('.arcade-reset').click();
    await tv.getByRole('button', { name: 'Reset game' }).click();
    await tv.waitForSelector('.ou26-opening video', { state: 'attached' });
    assert.equal(await tv.locator('.court-locks .open').count(), 0);
    assert.equal(await tv.locator('.ou26-room b').innerText(), room);
    assert.deepEqual(errors, []);
    console.log('  [room] shared phone, assists, handoffs, loss of contact, rejoin, refresh and reset passed');
  } finally {
    await context.close();
  }
}
