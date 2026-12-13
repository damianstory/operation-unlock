import assert from 'node:assert/strict';
import path from 'node:path';

// Keep even the inspection contact sheet safe to share around the family.
export const maskCode = '.vault-combination b { font-size:0 !important } .vault-combination b::before { content:"★";font-size:132px }';

async function hold(page, selector) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box, selector);
  await page.mouse.move(box.x + box.width/2, box.y + box.height/2);
  await page.mouse.down();
}

export async function verifyVault(browser, base, out) {
  for (const mode of ['dual', 'shared', 'host']) {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, reducedMotion: mode === 'host' ? 'reduce' : 'no-preference' });
    ctx.setDefaultTimeout(8500);
    const errors = [];
    ctx.on('page', page => page.on('pageerror', e => errors.push(String(e))));
    const tv = await ctx.newPage();
    const shot = (p, name) => p.screenshot({ path: path.join(out, name + '.png'), style: maskCode });
    try {
      const requests = [];
      tv.on('request', req => {
        if (req.url().includes('/art2026/')) requests.push(req.url().split('/art2026/')[1]);
      });
      if (mode === 'shared') await tv.route('**/vault/reveal.mp4', route => route.abort());
      await tv.goto(base + '/?transport=bc');
      await tv.locator('.arcade-curtain').click();
      await tv.waitForSelector('.ou26-intro .ou26-skip');
      await tv.keyboard.press('Space');
      const room = await tv.locator('.ou26-room b').innerText();
      async function join(role) {
        const p = await ctx.newPage();
        await p.setViewportSize({ width: 375, height: 700 });
        await p.goto(base + '/join/' + room + '?transport=bc');
        await p.locator('.ou26c-role.is-' + role).click();
        await p.waitForSelector('.ou26c-chip');
        return p;
      }
      const a = mode === 'host' ? null : await join('austin');
      let m = mode === 'dual' ? await join('maddy') : null;
      const family = await join('crowd');
      assert.equal(requests.some(r => /^(vault|birds|homework)\/|^(boba|protein|guinea)\/bg/.test(r)), false);
      await tv.keyboard.press('Shift+D');
      await tv.locator('.ou26-dev button', { hasText: '6 Birds' }).click();
      await tv.keyboard.press('Shift+D');
      await tv.waitForSelector('.ou26-bird-flock');
      if (!a) assert.doesNotMatch(await tv.locator('.ou26-birds').innerText(), /phone/i);
      await tv.keyboard.press('Shift+N');
      const handoff = tv.locator('.bird-handoff');
      await handoff.waitFor();
      const cue = mode === 'dual' ? /both phone keys/i : mode === 'shared' ? /shared phone key/i : /hold space.*brass dial/i;
      assert.match(await handoff.innerText(), cue);
      if (!a) assert.doesNotMatch(await handoff.innerText(), /phone/i);
      await tv.waitForTimeout(700);
      await shot(tv, 'bird-handoff-' + mode);
      await handoff.locator('.ou26-clear-tile').click();
      await tv.waitForSelector('.vault-keys');
      await family.waitForSelector('.ou26c-quiet');
      assert.equal(await family.locator('.ou26c-key').count(), 0);
      await tv.waitForTimeout(700);
      if (mode === 'shared') {
        assert.match(await tv.locator('.vault-hint').innerText(), /share one phone/i);
        m = await join('maddy');
      } else if (!a) {
        assert.doesNotMatch(await tv.locator('.vault-keys').innerText(), /phone/i);
        await shot(tv, 'vault-laptop');
      }
      if (a && m) {
        await a.getByText('austin’s key', { exact: true }).waitFor();
        await m.waitForSelector('.ou26c-key');
        await shot(tv, 'vault-keys');
        await shot(a, 'vault-phone');
        await hold(a, '.ou26c-key');
        await tv.waitForSelector('.vault-player.austin.held');
        await tv.waitForTimeout(1600);
        assert.equal(await tv.locator('.vault-opening').count(), 0);
        await hold(m, '.ou26c-key');
        await tv.waitForSelector('.vault-player.maddy.held');
        await tv.waitForTimeout(300);
        if (mode === 'shared') {
          await m.close();
          await a.mouse.up();
          await a.getByText('Shared key').waitFor();
          await hold(a, '.ou26c-key');
        } else {
          await m.mouse.up();
          await tv.waitForSelector('.vault-player.maddy.held', { state: 'hidden' });
          await hold(m, '.ou26c-key');
        }
      } else {
        await tv.keyboard.down('Space');
        await tv.waitForTimeout(500);
        await tv.evaluate(() => window.dispatchEvent(new Event('blur')));
        await tv.keyboard.up('Space');
        await tv.waitForTimeout(1200);
        await tv.waitForSelector('.vault-keys');
        await tv.keyboard.down('Space');
      }
      await tv.waitForSelector('.vault-opening');
      if (a) await a.close();
      if (m && !m.isClosed()) await m.close();
      await tv.keyboard.up('Space');
      assert.equal(await tv.locator('.vault-combination').count(), 0);
      if (mode === 'dual') {
        const spin = () => tv.locator('.vault-dial').evaluate(el => getComputedStyle(el).transform);
        const first = await spin();
        await tv.waitForFunction(() => document.querySelector('.vault-film').currentTime > 0.75);
        assert.notEqual(await spin(), first);
        await shot(tv, 'vault-spin');
        await tv.waitForFunction(() => document.querySelector('.vault-film').currentTime > 2.6);
        assert.equal(await tv.locator('.vault-dial').evaluate(el => el.style.opacity), '0');
        await shot(tv, 'vault-swing');
      }
      await tv.waitForSelector('.vault-gifts');
      assert.equal(await tv.locator('.vault-combination').count(), 0);
      await tv.waitForTimeout(1200);
      if (mode === 'dual') await shot(tv, 'vault-gifts');
      await tv.waitForSelector('.vault-code');
      await tv.waitForTimeout(850);
      const count = requests.filter(r => r.endsWith('vault/reveal.mp4')).length;
      assert.equal(count > 0, mode !== 'host');
      const film = await tv.locator('.vault-film').evaluateAll(([v]) => {
        if (!v) return;
        const quality = v.getVideoPlaybackQuality?.();
        return {
          ended: v.ended, seconds: v.currentTime,
          frames: quality?.totalVideoFrames, dropped: quality?.droppedVideoFrames,
        };
      });
      if (mode === 'dual') {
        assert.ok(film.ended && film.seconds > 5.9, 'The entire movie should play');
        if (film.frames) assert.ok(film.frames - film.dropped > 100, 'Too few visible frames during the opening');
      } else if (mode === 'shared') assert.equal(film.seconds, 0);
      else assert.equal(film, undefined);
      assert.equal(await tv.locator('.vault-combination b').count(), 4);
      assert.ok(await tv.locator('.vault-combination b').evaluateAll(tiles =>
        tiles.every(tile => tile.textContent.length === 1 && tile.scrollWidth <= tile.clientWidth)));
      assert.equal(await tv.locator('.vault-restart button').count(), 1);
      await shot(tv, 'vault-masked');
      await tv.locator('.vault-restart button').click();
      await tv.keyboard.press('Escape');
      await tv.waitForSelector('.vault-combination');
      await tv.locator('.vault-restart button').click();
      await tv.getByText('Reset game', { exact: true }).click();
      await tv.waitForSelector('.ou26-lobby');
      assert.equal(await tv.locator('.court-locks .open').count(), 0);
      assert.deepEqual(errors, []);
      console.log('  [vault]', mode, count, 'video requests', film ?? 'reduced motion');
    } finally { await ctx.close(); }
  }
}
