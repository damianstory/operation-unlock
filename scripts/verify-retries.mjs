import assert from 'node:assert/strict';
import path from 'node:path';

/** Use the real simulation with an accelerated clock and no player input after each start. */
export async function verifyRetries(browser, base, out) {
  for (const slot of [1, 2, 3, 4]) {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 }, reducedMotion: 'reduce' });
    const tv = await context.newPage();
    const errors = [];
    tv.on('pageerror', error => errors.push(String(error)));
    try {
      await tv.addInitScript(n => {
        if (localStorage.getItem('operation-unlock-2026-state')) return;
        localStorage.setItem('operation-unlock-2026-state', JSON.stringify({
          v: 1, screen: 'game' + n, unlocked: [1,2,3,4].map(i => i < n), muted: true, openingSeen: true,
        }));
      }, slot);
      await tv.clock.install();
      await tv.goto(base + '/?transport=bc');
      await tv.waitForSelector('.court-intro', { timeout: 6000 });
      await tv.waitForTimeout(800);
      await tv.clock.pauseAt(new Date(await tv.evaluate(() => Date.now() + 350)));
      const progress = () => tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
      const original = await progress();
      assert.equal(original.screen, 'game' + slot);
      assert.deepEqual(original.unlocked, [1, 2, 3, 4].map(i => i < slot));
      for (const attempt of [1, 2]) {
        await tv.keyboard.press('Space');
        await tv.clock.fastForward(120);
        const card = tv.locator('.ou26-clearcard.is-lost');
        for (let seconds = 0; seconds < 180 && !(await card.count()); seconds++) {
          for (let tick = 0; tick < 20; tick++) await tv.clock.fastForward(50);
        }
        assert.deepEqual(errors, []);
        assert.equal(await card.count(), 1, 'Game ' + slot + ' missing retry ' + attempt);
        assert.match(await card.innerText(), new RegExp('TRY ' + attempt + ' '));
        assert.deepEqual(await progress(), original);
        await tv.clock.fastForward(1500);
        await tv.screenshot({ path: path.join(out, 'game-' + slot + '-loss-' + attempt + '.png') });
      }
      await tv.keyboard.press('Space');
      await tv.clock.fastForward(120);
      assert.equal(await tv.locator('.ou26-countdown').count(), 1);
      assert.match(await tv.locator('.ou26-root').innerText(), /Try 3/i);
      assert.deepEqual(await progress(), original);
      await tv.clock.resume();
      await tv.reload();
      await tv.waitForSelector('.court-intro', { timeout: 6000 });
      assert.deepEqual(await progress(), original);
      assert.deepEqual(errors, []);
      console.log('  [retry] game', slot, 'third attempt and reload keep the same round, locks and letters');
    } finally {
      await context.close();
    }
  }
}

export async function verifyLegacy(browser, base) {
  const context = await browser.newContext();
  try {
    const tv = await context.newPage();
    const errors = [];
    tv.on('pageerror', e => errors.push(String(e)));
    await tv.goto(base + '/2025');
    await tv.waitForSelector('.legacy2025-root', { timeout: 6000 });
    assert.equal(await tv.locator('.ou26-root,.ou26c-root').count(), 0);
    assert.equal(await tv.evaluate(() => localStorage.getItem('operation-unlock-2026-state')), null);
    assert.deepEqual(errors, []);
    console.log('  [ok] 2025 mounts independently');
  } finally { await context.close(); }
}
