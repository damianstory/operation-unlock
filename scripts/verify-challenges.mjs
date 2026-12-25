import assert from 'node:assert/strict';
import path from 'node:path';

function homeworkAnswer(prompt, options) {
  if (prompt.startsWith('Damian')) return 0;
  if (prompt.startsWith('Doing extra')) return 1;
  const [, left, op, right] = prompt.match(/(\d+) ([+−×÷]) (\d+)/);
  const a = Number(left), b = Number(right);
  const result = { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[op];
  const i = options.findIndex(option => Number(option.slice(1).trim()) === result);
  assert.ok(i >= 0);
  return i;
}

// Observe the actual media played, including attempts to replay a silent clue.
export async function trackBirdAudio(tv) {
  await tv.evaluate(() => {
    window.birdPlays = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes('/audio/2026/birds/')) window.birdPlays.push(this.src);
      return play.call(this);
    };
  });
}

export async function birdAnswer(tv) {
  const slug = await tv.locator('.ou26-bird-stage.is-sound').count()
    ? await tv.evaluate(() => window.birdPlays.at(-1))
    : await tv.locator('.ou26-bird-perch img').getAttribute('src');
  const normalize = s => s.toLowerCase().replace(/[^a-z]/g, '');
  const key = normalize(slug.split('/').pop().split('.')[0]);
  const options = await tv.locator('.ou26-option').allTextContents();
  const i = options.findIndex(s => normalize(s.slice(1)) === key);
  assert.ok(i >= 0, 'Every mystery bird must have a matching answer');
  return i;
}

export async function verifyChallenges(browser, base, out) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  ctx.setDefaultTimeout(6500);
  const errors = [];
  ctx.on('page', p => p.on('pageerror', e => errors.push(String(e))));
  const shot = (p, name) => p.screenshot({ path: path.join(out, name + '.png') });
  const tv = await ctx.newPage();
  const saved = () => tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
  try {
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
    const a = await join('austin'), m = await join('maddy'), crowd = await join('crowd');
    const { clues } = await saved();
    const reward = async n => {
      const letters = await tv.locator('.clue-reward b').allTextContents();
      assert.equal(letters.join(''), n === 6 ? clues.drops.slice(5) : clues.drops[n - 1]);
      assert.equal(await tv.locator('.clue-answer').count(), 0);
      assert.deepEqual((await saved()).clues, clues);
    };
    await crowd.evaluate(room => {
      const channel = new BroadcastChannel('ou2026-' + room);
      window.earlyClues = [];
      channel.onmessage = ({ data: { body } }) => {
        if (body.t === 'stateSync' && (body.s.puzzle || body.s.clues || body.s.answer)) window.earlyClues.push(body.s.screen);
      };
    }, room);
    const attemptFromCrowd = async (q, choice) => {
      await crowd.waitForSelector('.ou26c-quiet');
      assert.equal(await crowd.locator('.ou26c-pad button').count(), 0);
      await crowd.evaluate(({ room, q, choice }) => {
        const channel = new BroadcastChannel('ou2026-' + room);
        const from = JSON.parse(sessionStorage.getItem('operation-unlock-2026-client')).clientId;
        channel.postMessage({ v: 1, room, dir: 'c2h', from, body: { t: 'quizAnswer', q, choice } });
        channel.close();
      }, { room, q, choice });
      await tv.waitForTimeout(180);
      assert.equal(await tv.locator('.ou26-option.is-right').count(), 0);
    };
    // Keep the same roster through all four victories and both surprise rounds.
    await tv.keyboard.press('Enter');
    await tv.waitForSelector('.ou26-opening video');
    await tv.waitForFunction(() => document.querySelector('.ou26-opening video')?.currentTime > 0);
    await tv.locator('.ou26-opening video').evaluate(video => { video.currentTime = video.duration - 0.5; });
    await tv.waitForSelector('.court-intro');
    for (let n = 1; n <= 4; n++) {
      await tv.waitForSelector('.court-victory', { state: 'hidden' });
      await tv.waitForTimeout(450);
      await tv.keyboard.press('Shift+N');
      await tv.waitForSelector('.court-victory');
      assert.equal((await saved()).unlocked.filter(Boolean).length, n);
      await reward(n);
      await tv.waitForTimeout(800);
      await tv.keyboard.press('Space');
    }
    await tv.waitForSelector('.ou26-hw-brief');
    await tv.waitForTimeout(900);
    await shot(tv, 'crunch-ambush');
    await a.locator('.ou26c-quiet button').click();
    for (let q = 0; q < 8; q++) {
      await tv.locator('.ou26-hw-tag').filter({ hasText: 'CHALLENGE ' + (q + 1) }).waitFor();
      await a.locator('.ou26c-hint').filter({ hasText: 'QUIZ ' + (q + 1) }).waitFor();
      if (q === 4) {
        const input = m.locator('.ou26c-textform input');
        await input.fill('Aubry');
        await m.setViewportSize({ width: 375, height: 350 });
        await input.press('Enter');
        await m.getByText('Madi · Try again').waitFor();
        assert.equal(await input.inputValue(), 'Aubry');
        assert.equal(await input.evaluate(el => getComputedStyle(el).userSelect || getComputedStyle(el).webkitUserSelect), 'text');
        assert.ok(await m.locator('.ou26c-textform button').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
        assert.ok(Number(await tv.locator('.ou26-hw-timer b').innerText()) > 20);
        await shot(m, 'spelling-short');
        await shot(tv, 'spelling-tv');
        await input.press('End');
        await input.press('ArrowLeft');
        await input.press('e');
        await input.press('Enter');
        await m.setViewportSize({ width: 375, height: 700 });
      } else {
        const answer = homeworkAnswer(await tv.locator('.ou26-hw-prompt').innerText(), await tv.locator('.ou26-option').allTextContents());
        if (q === 0) {
          await attemptFromCrowd(q, answer);
          await Promise.all([a.locator('.ou26c-answer').nth((answer+1)%4).click(), m.locator('.ou26c-answer').nth((answer+2)%4).click()]);
          await tv.waitForSelector('.ou26-hw-hearts[aria-label="2 hearts remaining"]');
          await tv.waitForTimeout(250);
          assert.equal(await tv.locator('.ou26-option.is-out').count(), 1);
          await shot(a, 'quiz-player');
          await shot(crowd, 'quiz-crowd');
        }
        if (q % 2) await tv.keyboard.press('ABCD'[answer]);
        else await a.locator('.ou26c-answer').nth(answer).click();
      }
      await a.waitForSelector('.ou26c-correct');
      await tv.waitForTimeout(500);
      await a.locator('.ou26c-correct button').click();
      await a.waitForSelector('.ou26c-correct', { state: 'hidden' });
    }
    await tv.waitForSelector('.ou26-clear-tile');
    assert.equal((await saved()).homeworkDone, true);
    await reward(5);
    await tv.waitForTimeout(750);
    await tv.keyboard.press('Space');
    await tv.waitForSelector('.ou26-bird-flock');
    await tv.waitForTimeout(850);
    await shot(tv, 'meredith-handoff');
    await trackBirdAudio(tv);
    await tv.keyboard.press('Space');
    await tv.waitForSelector('.ou26-bird-stage.is-playing');
    const first = await birdAnswer(tv);
    await attemptFromCrowd(0, first);
    await tv.keyboard.press('m');
    await tv.waitForSelector('.ou26-bird-stage.is-playing', { state: 'hidden' });
    await tv.keyboard.press('m');
    await a.locator('.ou26c-quiz .ou26c-small').click();
    await tv.waitForSelector('.ou26-bird-stage.is-playing');
    for (let k = 1; k <= 3; k++) {
      await tv.keyboard.press('ABCD'[(first + k) % 4]);
      await tv.waitForTimeout(1100);
    }
    await tv.waitForSelector('.ou26-bird-flyoff');
    await shot(tv, 'birds-retry');
    const before = await saved();
    assert.deepEqual(before.unlocked, [true,true,true,true]);
    assert.ok(before.homeworkDone && before.screen === 'birds');
    assert.deepEqual(before.clues, clues);
    assert.equal(before.vault, undefined);
    await tv.keyboard.press('Space');
    const played = () => tv.evaluate(() => window.birdPlays.length);
    const beforeRetry = await played();
    const targets = new Set();
    for (let n = 1; n <= 6; n++) {
      await m.locator('.ou26c-hint').filter({ hasText: 'BIRD ' + n + ' / 6' }).waitFor();
      if (n <= 3) {
        await tv.waitForSelector('.ou26-bird-stage.is-sound.is-playing');
        assert.equal(await tv.locator('.ou26-bird-img').count(), 0);
        assert.equal(await played(), beforeRetry + n);
        await m.getByText('PLAY THE SOUND AGAIN', { exact: false }).waitFor();
      } else {
        await tv.waitForSelector('.ou26-bird-stage.is-sight .ou26-bird-img');
        assert.equal(await m.locator('.ou26c-quiz .ou26c-small').count(), 0);
        await tv.keyboard.press('r');
        if (n === 4) {
          await tv.keyboard.press('m');
          await tv.keyboard.press('m');
          await shot(m, 'bird-sight-phone');
        }
        await tv.waitForTimeout(750);
        assert.equal(await played(), beforeRetry + 3);
        await shot(tv, 'bird-sight-' + n);
      }
      const choice = await birdAnswer(tv);
      const name = (await tv.locator('.ou26-option').nth(choice).textContent()).slice(1);
      targets.add(name);
      await m.locator('.ou26c-answer').nth(choice).click();
      await tv.waitForSelector('.ou26-bird-stage.is-revealed');
      assert.equal(await tv.locator('.ou26-bird-img').getAttribute('alt'), name);
      await m.waitForSelector('.ou26c-answer.is-right');
      await tv.waitForTimeout(730);
      assert.equal(await tv.locator('.ou26-bird-stage.is-playing').count(), 0);
      if (n === 1) await shot(m, 'bird-phone');
      await m.locator('.ou26c-correct button').click();
    }
    assert.equal(targets.size, 6);
    assert.equal(await played(), beforeRetry + 3);
    await tv.waitForSelector('.ou26-clear-tile');
    assert.equal((await saved()).screen, 'reveal');
    await reward(6);
    assert.equal((await saved()).vault, 'keys');
    await tv.waitForTimeout(700);
    await tv.locator('.ou26-birds .ou26-clearcard').click();
    await tv.waitForSelector('.vault-keys');
    await a.waitForSelector('.ou26c-key');
    await m.waitForSelector('.ou26c-key');
    await crowd.waitForSelector('.ou26c-quiet');
    assert.equal(await tv.locator('.clue-board').count(), 0);
    assert.deepEqual(await crowd.evaluate(() => window.earlyClues), []);
    assert.deepEqual(errors, []);
    console.log('  [ok] four handoffs, spectator rejection, shared strikes, spelling edit, audio replay, bird retry, three sound and three silent clues');
  } finally { await ctx.close(); }
}

/** Exercise the real silent clock and both losses without a phone. */
export async function verifyHomeworkRetries(browser, base, out) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, reducedMotion: 'reduce' });
  ctx.setDefaultTimeout(7000);
  const tv = await ctx.newPage();
  try {
    await tv.addInitScript(() => localStorage.setItem('operation-unlock-2026-state', JSON.stringify({
      v: 1, screen: 'homework', unlocked: [true, true, true, true], muted: true,
    })));
    await tv.goto(base + '/?transport=bc');
    await tv.waitForSelector('.ou26-hw-brief');
    const schedule = () => tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')).clues);
    const original = await schedule();
    await tv.waitForTimeout(800);
    await tv.keyboard.press('Space');
    for (let attempt = 1; attempt <= 2; attempt++) {
      await tv.waitForSelector('.ou26-hw-prompt');
      const right = homeworkAnswer(await tv.locator('.ou26-hw-prompt').innerText(), await tv.locator('.ou26-option').allTextContents());
      if (attempt === 1) {
        await tv.waitForSelector('.ou26-hw-hearts[aria-label="2 hearts remaining"]', { timeout: 12000 });
        await tv.waitForTimeout(1100);
      }
      for (let strike = attempt === 1 ? 2 : 1; strike <= 3; strike++) {
        await tv.keyboard.press('ABCD'[(right + strike) % 4]);
        await tv.waitForTimeout(1100);
      }
      await tv.waitForSelector('.ou26-clearcard.is-lost');
      await tv.screenshot({ path: path.join(out, attempt === 1 ? 'quiz-lost.png' : 'quiz-lost-again.png') });
      await tv.keyboard.press('Space');
    }
    await tv.waitForSelector('.ou26-hw-hearts[aria-label="3 hearts remaining"]');
    assert.equal(await tv.locator('.ou26-try-inline').innerText(), 'TRY 3');
    const saved = await tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
    assert.equal(saved.screen, 'homework');
    assert.deepEqual(saved.unlocked, [true, true, true, true]);
    assert.deepEqual(await schedule(), original);
    console.log('  [ok] timeout and two losses restore hearts and keep all four locks and letters');
  } finally { await ctx.close(); }
}
