import assert from 'node:assert/strict';
import path from 'node:path';

// Keep even the inspection contact sheet safe to share around the family.
export const maskClues = `
  .clue-gold b { font-size:0 !important }
  .clue-gold b::before { content:"★";font-size:calc(var(--tile) * .62) }
  .clue-answer input, .vault-solved strong, .clue-answer button { visibility:hidden !important }
`;

const saved = tv => tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
const bank = async p => (await p.locator('.clue-bank b').allTextContents()).join('');
const tap = async (p, letters) => {
  for (const c of letters) await p.getByRole('button', { name: 'Add ' + c, exact: true }).click();
};

function trackVaultErrors(ctx, getTv, expectSharedAbort) {
  const errors = [];
  const failedAssets = [];
  let sharedRouteAborts = 0;
  let sharedFailedHits = 0;
  ctx.on('page', page => {
    page.on('pageerror', e => errors.push('pageerror: ' + String(e)));
    page.on('console', msg => {
      if (msg.type() !== 'error') return;
      const loc = msg.location()?.url ?? '';
      const text = msg.text();
      if (
        expectSharedAbort &&
        page === getTv() &&
        sharedRouteAborts > 0 &&
        loc.includes('/art2026/vault/reveal.mp4') &&
        /ERR_FAILED|Failed to load resource/i.test(text)
      ) {
        return;
      }
      errors.push('console: ' + text + (loc ? ` (${loc})` : ''));
    });
    page.on('response', res => {
      if (res.status() >= 400 && !res.url().includes('peerjs')) {
        failedAssets.push(`http ${res.status()} ${res.url()}`);
      }
    });
    page.on('requestfailed', req => {
      const errText = req.failure()?.errorText ?? '';
      // Page reloads, context close, and media preload cancellations abort fetches with ERR_ABORTED.
      if (errText === 'net::ERR_ABORTED') return;
      if (
        expectSharedAbort &&
        page === getTv() &&
        req.url().includes('/art2026/vault/reveal.mp4') &&
        errText === 'net::ERR_FAILED'
      ) {
        sharedFailedHits++;
        return;
      }
      failedAssets.push(`requestfailed ${req.url()} (${errText})`);
    });
  });
  return {
    noteSharedAbort() {
      sharedRouteAborts++;
    },
    assertClean(label) {
      assert.deepEqual(errors, [], `${label} unexpected errors`);
      assert.deepEqual(failedAssets, [], `${label} unexpected asset failures`);
      if (expectSharedAbort) {
        assert.ok(sharedRouteAborts > 0 && sharedFailedHits > 0, `${label} expected shared-mode reveal.mp4 abort`);
      }
    },
  };
}

async function verifyPuzzle({ tv, a, m, family, room, shot }) {
  const before = await saved(tv);
  const original = before.clues.board;
  assert.equal(before.vault, 'puzzle');
  assert.equal(await bank(tv), original);
  assert.equal([...original].sort().join(''), 'ABILMOX');
  assert.doesNotMatch(await tv.locator('.vault-letter').innerText(), /mailbox|hint/i);
  assert.equal(await tv.locator('.clue-check').isDisabled(), true);
  await family.getByText(/solving the final clue/).waitFor();
  assert.equal(await family.locator('.clue-board').count(), 0);
  // Send valid messages under a spectator's own ID, even though it has no controls.
  await family.evaluate(room => new Promise(resolve => {
    const ch = new BroadcastChannel('ou2026-' + room);
    const from = JSON.parse(sessionStorage.getItem('operation-unlock-2026-client')).clientId;
    ch.onmessage = ({ data: { body } }) => {
      if (!body.s?.puzzle) return;
      const { id } = body.s.puzzle;
      for (const t of ['vaultShuffle', 'vaultGuess']) {
        ch.postMessage({ v: 1, room, dir: 'c2h', from, body: { t, id, word: 'MAILBOX' } });
      }
      ch.close();
      resolve();
    };
  }), room);
  await tv.waitForTimeout(250);
  assert.equal(await bank(tv), original);
  await shot(tv, 'vault-masked');
  if (a) {
    const dual = m && !m.isClosed();
    await a.waitForSelector('.clue-bank');
    assert.equal(await bank(a), original);
    await shot(a, 'vault-tiles-phone');
    if (dual) {
      assert.equal(await bank(m), original);
      await tap(m, 'MA');
    }
    await tap(a, original);
    await a.locator('.clue-check').click();
    await a.waitForSelector('.clue-board.is-wrong');
    assert.equal(await tv.locator('.is-wrong').count(), 0);
    await a.getByRole('button', { name: 'Remove ' + original[2] }).click();
    assert.equal(await a.locator('.clue-check').isDisabled(), true);
    await a.getByText('Undo', { exact: true }).click();
    await a.getByText('Shuffle', { exact: true }).click();
    await tv.waitForFunction(initial => document.querySelector('.clue-bank').textContent !== initial, original);
    const shuffled = await bank(tv);
    assert.equal((await saved(tv)).clues.board, shuffled);
    await a.waitForFunction(order => document.querySelector('.clue-bank').textContent === order, shuffled);
    assert.equal(await a.locator('.clue-answer button').count(), 5);
    await a.getByText('Clear', { exact: true }).click();
    if (dual) {
      await tap(a, 'MAILBOX');
      assert.equal(await bank(m), shuffled);
      assert.equal(await m.locator('.clue-answer').textContent(), 'MA');
      assert.equal(await m.locator('.is-wrong').count(), 0);
      await tap(m, 'ILBOX');
      await Promise.all([a, m].map(p => p.locator('.clue-check').evaluate(b => b.click())));
      await a.getByText(/Check the mailbox together/).waitFor();
    } else {
      await a.evaluate(room => {
        window.austinMiss = { count: 0, seq: '' };
        window.holdGuesses = false;
        window.heldGuesses = [];
        const orig = BroadcastChannel.prototype.postMessage;
        const observer = new BroadcastChannel('ou2026-' + room);
        observer.onmessage = ({ data: { body } }) => {
          if (body?.t === 'stateSync' && body.s?.puzzle?.misses?.austin) {
            window.austinMiss = body.s.puzzle.misses.austin;
          }
        };
        window.releaseHeldGuess = (index = 0) => {
          const [item] = window.heldGuesses.splice(index, 1);
          if (!item) throw new Error('No held guess at index ' + index);
          orig.call(item.channel, item.data);
          return item.data.body;
        };
        window.restoreGuessHook = () => {
          window.holdGuesses = false;
          BroadcastChannel.prototype.postMessage = orig;
          observer.close();
        };
        BroadcastChannel.prototype.postMessage = function (data) {
          if (window.holdGuesses && data?.dir === 'c2h' && data?.body?.t === 'vaultGuess') {
            window.heldGuesses.push({ channel: this, data });
            return;
          }
          return orig.call(this, data);
        };
      }, room);
      try {
        // Delayed rejection arriving after Undo must not flag the edited draft or remount role="status".
        await tap(a, shuffled);
        await a.evaluate(() => { window.holdGuesses = true; });
        await a.locator('.clue-check').click();
        const seqUndo = await a.evaluate(() => {
          if (window.heldGuesses.length !== 1) throw new Error('Expected 1 held guess for Undo race');
          return window.heldGuesses[0].data.body.seq;
        });
        await a.getByText('Undo', { exact: true }).click();
        assert.equal(await a.locator('.clue-answer button').count(), 6);
        await a.evaluate(() => {
          window.stableStatus = document.querySelector('.clue-instruction');
          window.releaseHeldGuess(0);
          window.holdGuesses = false;
        });
        assert.equal(await a.evaluate(() => window.heldGuesses.length), 0);
        await a.waitForFunction(seq => {
          const cur = document.querySelector('.clue-instruction');
          return Boolean(cur && cur.getAttribute('data-miss-seq') === seq && window.austinMiss?.seq === seq);
        }, seqUndo);
        assert.equal(await a.evaluate(() => document.querySelector('.clue-instruction') === window.stableStatus), true);
        assert.equal(await a.locator('.clue-answer button').count(), 6);
        assert.equal(await a.locator('.clue-board.is-wrong').count(), 0);

        // Delayed rejection arriving after Clear must not flag the empty draft.
        await tap(a, shuffled[6]);
        await a.evaluate(() => { window.holdGuesses = true; });
        await a.locator('.clue-check').click();
        const seqClear = await a.evaluate(() => {
          if (window.heldGuesses.length !== 1) throw new Error('Expected 1 held guess for Clear race');
          return window.heldGuesses[0].data.body.seq;
        });
        await a.getByText('Clear', { exact: true }).click();
        assert.equal(await a.locator('.clue-answer button').count(), 0);
        await a.evaluate(() => {
          window.releaseHeldGuess(0);
          window.holdGuesses = false;
        });
        assert.equal(await a.evaluate(() => window.heldGuesses.length), 0);
        await a.waitForFunction(seq => {
          const cur = document.querySelector('.clue-instruction');
          return Boolean(cur && cur.getAttribute('data-miss-seq') === seq && window.austinMiss?.seq === seq);
        }, seqClear);
        assert.equal(await a.locator('.clue-answer button').count(), 0);
        assert.equal(await a.locator('.clue-board.is-wrong').count(), 0);

        // A max-length 64-char seq rejection must not block normal submissions or role reassignment.
        assert.equal(await a.evaluate(() => window.holdGuesses === false && window.heldGuesses.length === 0), true);
        const maxSeq = 's'.repeat(64);
        await a.evaluate(({ room, word, seq }) => new Promise(resolve => {
          const ch = new BroadcastChannel('ou2026-' + room);
          const from = JSON.parse(sessionStorage.getItem('operation-unlock-2026-client')).clientId;
          ch.onmessage = ({ data: { body } }) => {
            if (!body?.s?.puzzle) return;
            ch.postMessage({ v: 1, room, dir: 'c2h', from, body: { t: 'vaultGuess', id: body.s.puzzle.id, word, seq } });
            ch.close();
            resolve();
          };
        }), { room, word: shuffled, seq: maxSeq });
        await a.waitForFunction(seq => window.austinMiss?.seq === seq, maxSeq);
        await a.locator('.ou26c-chip').click();
        await a.locator('.ou26c-role.is-austin').click();
        await a.waitForSelector('.clue-bank');

        // Delayed rejection for a prior wrong guess must not flash retry on a newer MAILBOX submission.
        await tap(a, shuffled);
        await a.evaluate(() => { window.holdGuesses = true; });
        await a.locator('.clue-check').click();
        await a.getByText('Clear', { exact: true }).click();
        await tap(a, 'MAILBOX');
        await a.locator('.clue-check').click();
        const [seqWrong, seqRight] = await a.evaluate(wrongWord => {
          if (window.heldGuesses.length !== 2) throw new Error('Expected 2 held guesses, got ' + window.heldGuesses.length);
          const [first, second] = window.heldGuesses.map(item => item.data.body);
          if (first.word !== wrongWord || second.word !== 'MAILBOX') throw new Error('Unexpected held guess words');
          if (!first.seq || !second.seq || first.seq === second.seq) throw new Error('Expected distinct seq tokens');
          return [first.seq, second.seq];
        }, shuffled);
        await a.evaluate(() => {
          window.releaseHeldGuess(0);
        });
        await a.waitForFunction(seq => {
          const cur = document.querySelector('.clue-instruction');
          return Boolean(cur && cur.getAttribute('data-miss-seq') === seq && window.austinMiss?.seq === seq);
        }, seqWrong);
        assert.equal(await a.locator('.clue-board.is-wrong').count(), 0);
        assert.equal(await a.locator('.clue-answer').textContent(), 'MAILBOX');
        assert.ok(seqRight);
        await a.evaluate(() => {
          window.releaseHeldGuess(0);
          window.holdGuesses = false;
        });
        assert.equal(await a.evaluate(() => window.heldGuesses.length), 0);
        await a.getByText(/Check the mailbox together/).waitFor();
      } finally {
        await a.evaluate(() => window.restoreGuessHook?.()).catch(() => {});
      }
    }
  } else {
    await tv.reload();
    await tv.waitForSelector('.vault-puzzle');
    assert.equal(await bank(tv), original);
    const input = tv.locator('.clue-answer input');
    const shuffle = tv.getByText('Shuffle', { exact: true });
    const clear = tv.getByText('Clear', { exact: true });

    // Actual TV mute button blur: pressing M must type M without toggling mute back.
    await tv.locator('.ou26-mute').click();
    await tv.waitForFunction(prev => JSON.parse(localStorage.getItem('operation-unlock-2026-state')).muted !== prev, before.muted);
    const mutedAfterClick = (await saved(tv)).muted;
    await tv.keyboard.type('m');
    assert.equal(await input.inputValue(), 'M');
    assert.equal((await saved(tv)).muted, mutedAfterClick);
    await tv.locator('.ou26-mute').click();
    await tv.waitForFunction(prev => JSON.parse(localStorage.getItem('operation-unlock-2026-state')).muted === prev, before.muted);
    await clear.click();

    await shuffle.click();
    await tv.keyboard.type('mmz');
    assert.equal(await input.inputValue(), 'M');
    assert.equal((await saved(tv)).muted, before.muted);
    await tv.keyboard.type('a');

    // Case A: blurred mid-word duplicate keeps caret at M|A, then consecutive lowercase 'il' inserts as MILA.
    await tv.keyboard.press('ArrowLeft');
    await tv.locator('.vault-letter h1').click();
    await tv.keyboard.press('m');
    assert.equal(await input.inputValue(), 'MA');
    await tv.keyboard.type('il');
    assert.equal(await input.inputValue(), 'MILA');

    // Case B: replacing selected 'I' in 'MIA' with lowercase 'i' (same normalized value) keeps caret before 'l'.
    await clear.click();
    await tv.keyboard.type('mia');
    assert.equal(await input.inputValue(), 'MIA');
    await input.evaluate(el => el.setSelectionRange(1, 2));
    await tv.keyboard.type('il');
    assert.equal(await input.inputValue(), 'MILA');

    await clear.click();
    await tv.keyboard.type('ma');
    await shuffle.click();
    await tv.keyboard.press('Backspace');
    assert.equal(await input.inputValue(), 'M');
    await tv.locator('.vault-letter h1').click();
    await tv.keyboard.press('Backspace');
    assert.equal(await input.inputValue(), '');
    await tap(tv, 'B');
    await tv.keyboard.type('oxmail');
    await tv.keyboard.press('Enter');
    await tv.waitForSelector('.clue-board.is-wrong');
    assert.equal(await tv.locator('.clue-instruction span').evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.equal(await tv.locator('.clue-answer').evaluate(el => getComputedStyle(el).animationName), 'none');
    // A rejected key must leave the wrong draft selected for replacement.
    await tv.keyboard.type('nthe box mail');
    assert.equal(await input.inputValue(), 'BOXMAIL');
    assert.equal(await tv.locator('.clue-board.is-wrong').count(), 0);
    const check = tv.locator('.clue-check');
    await check.click();
    await tv.waitForSelector('.clue-board.is-wrong');
    await input.press('End');
    await check.click();
    await tv.keyboard.type('the box mail');
    assert.equal(await input.inputValue(), 'BOXMAIL');
    await check.click();
    await tv.waitForSelector('.clue-board.is-wrong');
    // Blurring a wrong draft after moving caret must still replace cleanly on next puzzle key.
    await input.press('End');
    await tv.locator('.vault-letter h1').click();
    await tv.keyboard.type('m');
    assert.equal(await input.inputValue(), 'M');
    await clear.click();
    await tv.keyboard.type('boxmail');
    await check.click();
    await tv.waitForSelector('.clue-board.is-wrong');
    // Shuffle after moving caret on a wrong draft re-selects for real clipboard paste, and Enter submits.
    await input.press('End');
    await shuffle.click();
    await tv.evaluate(() => navigator.clipboard.writeText('the mailbox!'));
    await tv.keyboard.press(process.platform === 'darwin' ? 'Meta+v' : 'Control+v');
    assert.equal(await input.inputValue(), 'MAILBOX');
    await shuffle.click();
    await tv.keyboard.press('Enter');
  }
  await tv.waitForSelector('.vault-solved');
  await tv.waitForFunction(() => window.endVoices.length >= 2);
  assert.deepEqual(await tv.evaluate(() => window.endVoices), ['cody.mp3', 'vault.mp3']);
  assert.equal(await tv.getByRole('img', { name: 'MAILBOX' }).textContent(), 'MAILBOX');
  assert.equal((await saved(tv)).vault, 'solved');
  await family.getByText(/Check the mailbox together/).waitFor();
  await tv.waitForTimeout(900);
  await shot(tv, 'vault-solved');
  if (!a) {
    await tv.reload();
    await tv.waitForSelector('.vault-solved');
    await tv.locator('.vault-letter').click();
    assert.deepEqual(await tv.evaluate(() => window.endVoices), []);
  }
}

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
    if (mode === 'host') await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    let tv;
    const tracker = trackVaultErrors(ctx, () => tv, mode === 'shared');
    tv = await ctx.newPage();
    const shot = (p, name) => p.screenshot({ path: path.join(out, name + '.png'), style: maskClues });
    try {
      await tv.addInitScript(() => {
        const play = HTMLMediaElement.prototype.play;
        window.endVoices = [];
        HTMLMediaElement.prototype.play = function () {
          if (/\/voice\/(cody|vault)\.mp3$/.test(this.src)) window.endVoices.push(this.src.split('/').pop());
          return play.call(this);
        };
      });
      const requests = [];
      tv.on('request', req => {
        if (req.url().includes('/art2026/')) requests.push(req.url().split('/art2026/')[1]);
      });
      if (mode === 'shared') {
        await tv.route('**/vault/reveal.mp4', route => {
          tracker.noteSharedAbort();
          route.abort();
        });
      }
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
      // Simulate a second click landing just as the last bird disappears.
      await handoff.evaluate(card => card.click());
      assert.equal(await tv.locator('.vault-keys').count(), 0);
      const cue = mode === 'dual' ? /both phone keys/i : mode === 'shared' ? /shared phone key/i : /hold space.*brass dial/i;
      assert.match(await handoff.innerText(), cue);
      if (!a) assert.doesNotMatch(await handoff.innerText(), /phone/i);
      await tv.waitForTimeout(700);
      assert.equal(await handoff.locator('.clue-gold').count(), 2);
      await shot(tv, 'bird-handoff-' + mode);
      await handoff.locator('.ou26-clear-tile').click();
      await tv.waitForSelector('.vault-keys', { timeout: 1500 });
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
      if (a) await a.mouse.up();
      if (m && !m.isClosed()) await m.mouse.up();
      await tv.keyboard.up('Space');
      assert.equal(await tv.locator('.clue-board').count(), 0);
      await family.getByText('The vault is opening!', { exact: true }).waitFor();
      if (a) await a.getByText('The vault is opening!', { exact: true }).waitFor();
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
      assert.equal(await tv.locator('.clue-board').count(), 0);
      await family.getByText('The vault is opening!', { exact: true }).waitFor();
      if (a) await a.getByText('The vault is opening!', { exact: true }).waitFor();
      await tv.waitForTimeout(1200);
      if (mode === 'dual') await shot(tv, 'vault-gifts');
      await tv.waitForSelector('.vault-puzzle');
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
      const previous = await saved(tv);
      await verifyPuzzle({ tv, a, m, family, room, shot });
      assert.equal(await tv.locator('.vault-restart button').count(), 1);
      await tv.locator('.vault-restart button').click();
      await tv.keyboard.press('Escape');
      await tv.waitForSelector('.vault-solved');
      await tv.locator('.vault-restart button').click();
      await tv.getByText('Reset game', { exact: true }).click();
      await tv.waitForSelector('.ou26-lobby');
      assert.equal(await tv.locator('.court-locks .open').count(), 0);
      assert.notEqual((await saved(tv)).clues.drops, previous.clues.drops);
      assert.equal((await saved(tv)).vault, undefined);
      tracker.assertClean('vault-' + mode);
      console.log('  [vault]', mode, count, 'video requests', film ?? 'reduced motion');
    } finally { await ctx.close(); }
  }
}
