import assert from 'node:assert/strict';

/** Optional live check. Uses the same public signalling broker as a real phone.
 * Separate contexts cannot communicate by BroadcastChannel. Keep the room ephemeral. */
export async function verifyPeer(browser, base) {
  const pages = [];
  async function open(path, width, height) {
    const page = await browser.newPage({ viewport: { width, height } });
    pages.push(page);
    page.setDefaultTimeout(18000);
    await page.goto(base + path + '?transport=peer');
    return page;
  }
  try {
    const tv = await open('/', 1280, 720);
    await tv.locator('.arcade-curtain').click();
    await tv.waitForSelector('.ou26-intro .ou26-skip');
    await tv.keyboard.press('Space');
    await tv.keyboard.press('Shift+D');
    await tv.locator('.ou26-dev-info').filter({ hasText: 'phone link open' }).waitFor();
    await tv.keyboard.press('Shift+D');
    const room = await tv.locator('.ou26-room b').innerText();
    async function join(role) {
      const page = await open('/join/' + room, 390, 780);
      await page.locator('.ou26c-role.is-' + role).click();
      await page.waitForSelector('.ou26c-chip');
      return page;
    }
    const austin = await join('austin');
    const maddy = await join('maddy');
    const family = await join('crowd');
    await tv.waitForSelector('.arcade-agent.maddy.joined');
    await tv.keyboard.press('Enter');
    await austin.waitForSelector('.ou26c-film');
    await tv.waitForSelector('.court-intro', { timeout: 60000 });
    await austin.waitForSelector('.ou26c-game.is-hoops');
    await tv.waitForTimeout(750);
    await austin.locator('.ou26c-game .ou26c-big').click();
    await maddy.waitForSelector('.ou26c-assist:enabled');
    await family.locator('.ou26c-cheerbtn.is-swish').click();
    await tv.waitForSelector('.court-bulbs[aria-valuenow="4"]');
    await austin.close();
    await maddy.waitForSelector('.ou26c-game.is-hoops');
    const replacement = await join('austin');
    await replacement.waitForSelector('.ou26c-game.is-hoops');
    assert.equal(await family.locator('.ou26c-game').count(), 0);
    console.log('  [peer] isolated Chrome contexts joined, played, cheered, took over and reclaimed the controller');
  } finally {
    for (const p of pages.reverse()) if (!p.isClosed()) await p.close();
  }
}
