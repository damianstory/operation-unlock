import assert from 'node:assert/strict';
import path from 'node:path';

/** Fresh Chrome contexts keep earlier test caches out of this cold start check. */
export async function verifyStartup(browser, base, out) {
  for (const slow of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    try {
      const tv = await context.newPage();
      const cdp = await context.newCDPSession(tv);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      if (slow) await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 120, downloadThroughput: 500000, uploadThroughput: 125000,
      });
      const requests = [];
      tv.on('request', req => { if (req.url().includes('/art2026/')) requests.push(req.url()); });
      await tv.goto(base + '/?transport=bc', { waitUntil: 'commit' });
      await tv.waitForSelector('.arcade-curtain');
      const ready = await tv.evaluate(() => Math.round(performance.now()));
      await tv.waitForFunction(() => performance.getEntriesByType('resource')
        .some(entry => entry.name.includes('/hub/lobby-bg.webp')));
      const [backdrop, bytes] = await tv.evaluate(() => {
        const assets = performance.getEntriesByType('resource').filter(e => e.name.includes('/art2026/'));
        return [Math.round(assets.find(e => e.name.includes('/hub/lobby-bg.webp')).responseEnd),
          assets.reduce((n, a) => n + a.encodedBodySize, 0)];
      });
      assert.ok(requests.every(url => url.includes('/art2026/hub/')));
      assert.equal(new Set(requests).size, 4);
      await tv.keyboard.press('Space');
      await tv.waitForSelector('.ou26-intro .ou26-skip');
      await tv.keyboard.press('Space');
      await tv.waitForSelector('.ou26-room b');
      await tv.waitForFunction(() => document.fonts.status === 'loaded' && [...document.images].every(img => img.naturalWidth > 0));
      if (slow) await tv.screenshot({ path: path.join(out, 'cold-lobby.png') });
      assert.ok(requests.every(url => /\/(hub|hoops)\/|\/(cup|shaker|volley-ball)\.webp|\/opening\/agent-cody\.(mp4|vtt)$/.test(url)));
      console.log('  [startup]', slow ? '4 Mbps + 120ms' : 'local', 'start control', ready, 'ms, backdrop', backdrop, 'ms, art delivered by then', bytes, 'bytes');
    } finally { await context.close(); }
  }
}
