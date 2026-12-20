import assert from 'node:assert/strict';
import path from 'node:path';

function trackUnexpectedErrors(ctx, allowedFailUrls = []) {
  const errors = [];
  const failedAssets = [];
  const isAllowed = (url) => allowedFailUrls.some((frag) => url.includes(frag));
  ctx.on('page', (page) => {
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (allowedFailUrls.length && /404|ERR_FAILED|Failed to load resource/i.test(text)) return;
        errors.push('console: ' + text);
      }
    });
    page.on('requestfailed', (req) => {
      const errText = req.failure()?.errorText ?? '';
      // Page reloads, context close, and streaming <video> seeks abort in-flight fetches with ERR_ABORTED.
      if (errText === 'net::ERR_ABORTED') return;
      if (!isAllowed(req.url())) failedAssets.push(`requestfailed ${req.url()} (${errText})`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !isAllowed(res.url())) failedAssets.push(`http ${res.status()} ${res.url()}`);
    });
  });
  return {
    assertClean(label) {
      assert.deepEqual(errors, [], `${label} unexpected errors`);
      assert.deepEqual(failedAssets, [], `${label} unexpected asset failures`);
    },
  };
}

async function openLobby(context, base, query = '?transport=bc') {
  const tv = await context.newPage();
  await tv.goto(base + '/' + query);
  await tv.locator('.arcade-curtain').click();
  await tv.waitForSelector('.ou26-intro .ou26-skip');
  await tv.keyboard.press('Space');
  await tv.waitForSelector('.ou26-room b');
  return tv;
}

async function joinPhone(context, base, room, role) {
  const phone = await context.newPage();
  await phone.setViewportSize({ width: 375, height: 700 });
  await phone.goto(base + '/join/' + room + '?transport=bc');
  await phone.locator('.ou26c-role.is-' + role).click();
  await phone.waitForSelector('.ou26c-chip');
  return phone;
}

/** Regression checks for Agent Cody's opening film: rehearsal skip, captions, phone toast, recovery & natural ended. */
export async function verifyOpening(browser, base, out) {
  // 1. Rehearsal (?debug=1) Shift+N skip + held-key safety (must NOT win Round 1)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    ctx.setDefaultTimeout(10_000);
    const guard = trackUnexpectedErrors(ctx);
    try {
      const tv = await openLobby(ctx, base, '?transport=bc&debug=1');
      await tv.locator('.arcade-start').click();
      await tv.waitForSelector('.ou26-opening video');
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return Boolean(v && v.currentTime > 0);
      });
      await tv.keyboard.press('Shift+D');
      assert.equal(await tv.locator('.ou26-dev').count(), 0);
      await tv.keyboard.down('Shift');
      await tv.keyboard.down('KeyN');
      await tv.waitForSelector('.court-intro');
      await tv.evaluate(() => {
        for (let i = 0; i < 4; i++) {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', key: 'N', shiftKey: true, repeat: true, bubbles: true }));
        }
      });
      await tv.keyboard.up('KeyN');
      await tv.keyboard.up('Shift');
      await tv.waitForTimeout(350);
      const saved = await tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
      assert.equal(saved.openingSeen, true);
      assert.deepEqual(saved.unlocked, [false, false, false, false]);
      assert.equal(await tv.locator('.court-victory').count(), 0);
      guard.assertClean('rehearsal-skip');
    } finally {
      await ctx.close();
    }
  }

  // 2. Captions (C/M preference, reset on exit, cue count, vault and handoff timing) + VTT 404 isolation
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    ctx.setDefaultTimeout(12_000);
    const guard = trackUnexpectedErrors(ctx);
    try {
      const tv = await openLobby(ctx, base, '?transport=bc');
      await tv.locator('.arcade-start').click();
      await tv.waitForSelector('.ou26-opening video');
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return v?.textTracks[0]?.cues?.length === 20 && Number.isFinite(v.duration);
      });
      const duration = await tv.locator('.ou26-opening video').evaluate(v => v.duration);
      assert.ok(Math.abs(duration - 1108 / 24) < 1 / 24, 'Expected the full V7 opening');
      assert.equal(await tv.locator('.ou26-opening video').evaluate(v => v.textTracks[0].mode), 'hidden');
      await tv.keyboard.press('KeyC');
      assert.equal(await tv.locator('.ou26-opening video').evaluate(v => v.textTracks[0].mode), 'showing');
      await tv.keyboard.press('KeyM');
      assert.equal(await tv.locator('.ou26-opening video').evaluate(v => v.muted && v.textTracks[0].mode === 'showing'), true);
      await tv.keyboard.press('KeyM');
      assert.equal(await tv.locator('.ou26-opening video').evaluate(v => !v.muted && v.textTracks[0].mode === 'showing'), true);

      for (const [sec, name, expectText] of [
        [27.8, 'opening-cap-scanner.png', /place both of your paws/i],
        [30.0, 'opening-cap-access.png', /Access granted/i],
        [33.6, 'opening-cap-cat.png', /cat meows/i],
        [34.45, 'opening-cap-hatch.png', /hatch clicks shut/i],
        [35.1, 'opening-cap-growl.png', /Cody growls/i],
        [36.0, 'opening-cap-money.png', /money’s gone/i],
        [37.1, 'opening-cap-whimper.png', /Cody whimpers/i],
        [39.5, 'opening-cap-mission.png', /Cody needs your help to find it/i],
        [45.0, 'opening-cap-bounce.png', /ball bounces/i],
      ]) {
        const activeText = await tv.locator('.ou26-opening video').evaluate((v, t) => {
          v.currentTime = t;
          return [...(v.textTracks[0].activeCues ?? [])].map(c => c.text).join(' ');
        }, sec);
        await tv.waitForTimeout(180);
        const textAfter = await tv.locator('.ou26-opening video').evaluate(v =>
          [...(v.textTracks[0].activeCues ?? [])].map(c => c.text).join(' '),
        );
        assert.match(textAfter || activeText, expectText);
        await tv.screenshot({ path: path.join(out, name) });
      }
      guard.assertClean('captions');
    } finally {
      await ctx.close();
    }

    const vttCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    vttCtx.setDefaultTimeout(10_000);
    const vttGuard = trackUnexpectedErrors(vttCtx, ['agent-cody.vtt']);
    try {
      await vttCtx.route('**/art2026/opening/agent-cody.vtt', route => route.fulfill({ status: 404, body: '' }));
      const tv = await openLobby(vttCtx, base, '?transport=bc');
      await tv.locator('.arcade-start').click();
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return Boolean(v && v.currentTime > 0.4);
      });
      assert.equal(await tv.locator('.ou26-opening-recovery, .ou26-opening-status').count(), 0);
      vttGuard.assertClean('vtt-404');
    } finally {
      await vttCtx.close();
    }
  }

  // 3. Genuine soundLocked=true phone toast suppression during film
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    ctx.setDefaultTimeout(10_000);
    const guard = trackUnexpectedErrors(ctx);
    try {
      const tv = await ctx.newPage();
      await tv.addInitScript(() => {
        const OrigAC = window.AudioContext || window.webkitAudioContext;
        if (!OrigAC) return;
        class LockedAudioContext extends OrigAC {
          get state() { return 'suspended'; }
          resume() { return Promise.resolve(); }
        }
        window.AudioContext = LockedAudioContext;
      });
      await tv.goto(base + '/?transport=bc');
      await tv.locator('.arcade-curtain').click();
      await tv.waitForSelector('.ou26-intro .ou26-skip');
      await tv.keyboard.press('Space');
      const room = await tv.locator('.ou26-room b').innerText();
      const austin = await joinPhone(ctx, base, room, 'austin');
      await austin.waitForSelector('.ou26c-toast');
      await tv.locator('.arcade-start').click();
      await austin.waitForSelector('.ou26c-film');
      await austin.waitForSelector('.ou26c-toast', { state: 'hidden' });
      guard.assertClean('sound-locked-toast');
    } finally {
      await ctx.close();
    }
  }

  // 4. Terminal 404 failure -> Return to Lobby (!openingSeen, fresh Start at 0) -> Continue -> post-completion reload
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    ctx.setDefaultTimeout(12_000);
    const guard = trackUnexpectedErrors(ctx, ['agent-cody.mp4']);
    try {
      let failVideo = true;
      await ctx.route('**/art2026/opening/agent-cody.mp4', route =>
        failVideo ? route.fulfill({ status: 404, body: '' }) : route.continue(),
      );
      const tv = await openLobby(ctx, base, '?transport=bc');
      const room = await tv.locator('.ou26-room b').innerText();
      const austin = await joinPhone(ctx, base, room, 'austin');

      await tv.locator('.arcade-start').click();
      await tv.waitForSelector('.ou26-opening-recovery');
      await tv.getByRole('button', { name: 'Retry movie' }).waitFor();
      await tv.getByRole('button', { name: 'Continue to Round 1' }).waitFor();
      await tv.getByRole('button', { name: 'Return to Lobby' }).waitFor();
      await austin.getByText('Stay connected. The movie is loading.').waitFor();
      assert.equal(await austin.locator('.ou26c-pad button').count(), 0);

      // Turn C on during recovery, then Return to Lobby must reset filmCaptions and preserve !openingSeen.
      await tv.keyboard.press('KeyC');
      await tv.getByRole('button', { name: 'Return to Lobby' }).click();
      await tv.waitForSelector('.arcade-start');
      assert.equal(await tv.locator('.ou26-room b').innerText(), room);
      await tv.waitForSelector('.arcade-agent.austin.joined');
      const savedAfterReturn = await tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
      assert.ok(!savedAfterReturn?.openingSeen);

      // Fresh Start plays cleanly from 0 with captions reset to hidden.
      failVideo = false;
      await tv.locator('.arcade-start').click();
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return Boolean(v && v.currentTime > 0.1 && v.currentTime < 3);
      });
      assert.equal(await tv.locator('.ou26-opening video').evaluate(v => v.textTracks[0].mode), 'hidden');
      assert.equal(await tv.locator('.ou26-opening-recovery').count(), 0);
      await austin.getByText('Your controls will appear after the movie.').waitFor();

      // Reload mid-movie leaves mission available from Lobby; trigger 404 on reload and Continue to Round 1.
      failVideo = true;
      await tv.reload();
      await tv.waitForSelector('.arcade-start');
      const savedBeforeFinish = await tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
      assert.ok(!savedBeforeFinish?.openingSeen);

      await tv.locator('.arcade-start').click();
      await tv.getByRole('button', { name: 'Continue to Round 1' }).click();
      await tv.waitForSelector('.court-intro');
      const savedAfterContinue = await tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
      assert.equal(savedAfterContinue.openingSeen, true);

      // Post-completion reload stays in Round 1 and does not replay the opening film.
      await tv.reload();
      await tv.waitForSelector('.court-intro');
      assert.equal(await tv.locator('.ou26-opening').count(), 0);
      guard.assertClean('terminal-404');
    } finally {
      await ctx.close();
    }
  }

  // 5. Four P0 recovery edge cases + mid-film reload seek restoration + stale play() rejection
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    ctx.setDefaultTimeout(20_000);
    const guard = trackUnexpectedErrors(ctx, ['agent-cody.mp4']);
    try {
      const tv = await openLobby(ctx, base, '?transport=bc');
      await tv.locator('.arcade-start').click();
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return Boolean(v && v.currentTime > 0.2 && Number.isFinite(v.duration));
      });

      // (a) Unexpected pause recovery must be bounded to 1 automatic play() call when pauses repeat without progress.
      const pausePlays = await tv.locator('.ou26-opening video').evaluate(async (v) => {
        const origPlay = v.play.bind(v);
        let calls = 0;
        v.play = () => {
          calls += 1;
          return Promise.resolve();
        };
        try {
          v.pause(); // triggers 1st unexpected pause recovery
          for (let i = 0; i < 4; i++) {
            v.dispatchEvent(new Event('pause'));
          }
          await new Promise((r) => setTimeout(r, 80));
          return calls;
        } finally {
          v.play = origPlay;
          await origPlay();
        }
      });
      assert.equal(pausePlays, 1, 'Expected at most 1 automatic unexpected-pause recovery');

      // (b) Mid-film decode failure at ~12s -> Return to Lobby -> fresh Start must begin near 0 (not 12s).
      await tv.locator('.ou26-opening video').evaluate((v) => {
        v.currentTime = 12;
        v.pause();
        const origLoad = v.load.bind(v);
        Object.defineProperty(v, 'error', { configurable: true, get: () => ({ code: 3 }) });
        v.load = () => {
          delete v.error;
          v.load = origLoad;
          return origLoad();
        };
        v.dispatchEvent(new Event('error'));
      });
      await tv.getByRole('button', { name: 'Return to Lobby' }).click();
      await tv.waitForSelector('.arcade-start');
      await tv.locator('.arcade-start').click();
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return Boolean(v && v.currentTime > 0.1 && v.currentTime < 3);
      });

      // (c) Mid-film Retry restores saved position (~12s) and ignores stale rejected play() promises.
      await tv.locator('.ou26-opening video').evaluate((v) => {
        v.currentTime = 12;
        v.dispatchEvent(new Event('timeupdate'));
        v.pause();
        const origPlay = v.play.bind(v);
        window.__staleReject = null;
        let first = true;
        v.play = () => {
          if (first) {
            first = false;
            return new Promise((_, reject) => {
              window.__staleReject = () => reject(Object.assign(new Error('stale'), { name: 'NetworkError' }));
            });
          }
          v.play = origPlay;
          return origPlay();
        };
        // Trigger non-terminal network error (code 2) to enter Retry state.
        Object.defineProperty(v, 'error', { configurable: true, get: () => ({ code: 2 }) });
        v.dispatchEvent(new Event('error'));
        delete v.error;
      });
      await tv.getByRole('button', { name: 'Retry movie' }).click(); // fires deferred pending play()
      // Trigger another non-terminal error to retry again and resolve normally, then reject the stale promise.
      await tv.locator('.ou26-opening video').evaluate((v) => {
        v.pause();
        Object.defineProperty(v, 'error', { configurable: true, get: () => ({ code: 2 }) });
        v.dispatchEvent(new Event('error'));
        delete v.error;
      });
      await tv.getByRole('button', { name: 'Retry movie' }).click();
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return Boolean(v && !v.paused && v.currentTime >= 11.5);
      });
      await tv.evaluate(() => window.__staleReject?.());
      await tv.waitForTimeout(150);
      assert.equal(await tv.locator('.ou26-opening-recovery').count(), 0);

      // (d) Repeated NotAllowedError rejections must escalate after the first gesture prompt.
      await tv.locator('.ou26-opening video').evaluate((v) => {
        v.__origPlay = v.play.bind(v);
        v.play = () => Promise.reject(Object.assign(new Error('blocked'), { name: 'NotAllowedError' }));
        v.pause();
        Object.defineProperty(v, 'error', { configurable: true, get: () => ({ code: 3 }) });
        v.dispatchEvent(new Event('error'));
        delete v.error;
      });
      await tv.getByRole('button', { name: 'Return to Lobby' }).click();
      await tv.waitForSelector('.arcade-start');
      await tv.locator('.arcade-start').click();
      // 1st automatic NotAllowedError -> Retry only.
      await tv.getByRole('button', { name: 'Retry movie' }).waitFor();
      assert.equal(await tv.getByRole('button', { name: 'Continue to Round 1' }).count(), 0);
      // 2nd NotAllowedError (1st explicit Retry) -> still Retry.
      await tv.getByRole('button', { name: 'Retry movie' }).click();
      await tv.waitForTimeout(100);
      assert.equal(await tv.getByRole('button', { name: 'Continue to Round 1' }).count(), 0);
      // 3rd NotAllowedError (2nd explicit Retry) -> escalates to Continue / Return to Lobby.
      await tv.getByRole('button', { name: 'Retry movie' }).click();
      await tv.getByRole('button', { name: 'Continue to Round 1' }).waitFor();
      await tv.locator('.ou26-opening video').evaluate((v) => {
        if (v.__origPlay) v.play = v.__origPlay;
      });
      guard.assertClean('p0-recovery-edges');
    } finally {
      await ctx.close();
    }
  }

  // 6. Sustained stall -> 2s loading -> 6.5s Retry -> spontaneous resume -> 2nd stall still escalates -> Retry resumes
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    ctx.setDefaultTimeout(25_000);
    const guard = trackUnexpectedErrors(ctx, ['agent-cody.mp4']);
    const pendingRoutes = [];
    let stallVideo = true;
    try {
      await ctx.route('**/art2026/opening/agent-cody.mp4', route => {
        if (stallVideo) pendingRoutes.push(route);
        else void route.continue();
      });
      const tv = await openLobby(ctx, base, '?transport=bc');
      const room = await tv.locator('.ou26-room b').innerText();
      const austin = await joinPhone(ctx, base, room, 'austin');

      await tv.locator('.arcade-start').click();
      await tv.waitForSelector('.ou26-opening-status', { timeout: 4500 });
      await austin.getByText('Stay connected. The movie is loading.').waitFor();

      // First stall (~6.5s) surfaces Retry only.
      await tv.getByRole('button', { name: 'Retry movie' }).waitFor({ timeout: 8000 });
      assert.equal(await tv.getByRole('button', { name: 'Continue to Round 1' }).count(), 0);

      // Spontaneous recovery clears Retry; a second stall on the same attempt must still re-trigger & escalate.
      await tv.locator('.ou26-opening video').evaluate((v) => {
        Object.defineProperty(v, 'currentTime', { configurable: true, writable: true, value: 0.5 });
        v.dispatchEvent(new Event('timeupdate'));
      });
      await tv.waitForSelector('.ou26-opening-recovery', { state: 'hidden' });
      // Wait for second stall (~6.5s without further progress) -> must escalate to failed (not strand on Loading!).
      await tv.getByRole('button', { name: 'Continue to Round 1' }).waitFor({ timeout: 9500 });
      await tv.getByRole('button', { name: 'Return to Lobby' }).waitFor();

      // Restore native currentTime, un-stall network, and confirm Retry resumes playback cleanly.
      await tv.locator('.ou26-opening video').evaluate((v) => {
        delete v.currentTime;
      });
      stallVideo = false;
      for (const r of pendingRoutes.splice(0)) await r.abort().catch(() => undefined);
      await tv.getByRole('button', { name: 'Retry movie' }).click();
      await tv.waitForFunction(() => {
        const v = document.querySelector('.ou26-opening video');
        return Boolean(v && !v.paused && v.currentTime > 0.2);
      }, null, { timeout: 10_000 });
      assert.equal(await tv.locator('.ou26-opening-recovery, .ou26-opening-status').count(), 0);
      await austin.getByText('Your controls will appear after the movie.').waitFor();
      guard.assertClean('sustained-stall');
    } finally {
      for (const r of pendingRoutes.splice(0)) await r.abort().catch(() => undefined);
      await ctx.close();
    }
  }

  // 7. One full uninterrupted local screening through natural `ended` (verifying late Round 1 warming DURING playback)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    ctx.setDefaultTimeout(55_000);
    const guard = trackUnexpectedErrors(ctx);
    try {
      const warmedDuringFilm = [];
      const tv = await openLobby(ctx, base, '?transport=bc');
      tv.on('request', req => {
        if (req.url().includes('/audio/2026/')) warmedDuringFilm.push(req.url());
      });
      await tv.locator('.arcade-start').click();
      await tv.waitForSelector('.ou26-opening video');
      // Verify Round 1 audio warms during the film, once enough video is buffered.
      const warmedAt = await tv.waitForFunction(
        () => {
          const v = document.querySelector('.ou26-opening video');
          const entries = performance.getEntriesByType('resource').map((e) => e.name);
          const hasHoops = entries.some((u) => u.includes('/audio/2026/music/hoops.mp3'));
          const hasRound1 = entries.some((u) => u.includes('/audio/2026/voice/round1.mp3'));
          return v && hasHoops && hasRound1 ? { t: v.currentTime, ended: v.ended } : null;
        },
        null,
        { timeout: 35_000 },
      );
      const { t: warmTime, ended: warmEnded } = await warmedAt.jsonValue();
      assert.equal(warmEnded, false, 'Round 1 audio must warm before film ends');
      assert.ok(warmTime >= 20 && warmTime < 38, `Expected warming between 20s and 38s, got ${warmTime}s`);
      assert.ok(warmedDuringFilm.some(u => u.includes('/audio/2026/music/hoops.mp3')));
      assert.ok(warmedDuringFilm.some(u => u.includes('/audio/2026/voice/round1.mp3')));
      await tv.waitForSelector('.court-intro', { timeout: 30_000 });
      const saved = await tv.evaluate(() => JSON.parse(localStorage.getItem('operation-unlock-2026-state')));
      assert.equal(saved.openingSeen, true);
      assert.equal(saved.screen, 'game1');
      guard.assertClean('natural-playback');
    } finally {
      await ctx.close();
    }
  }

  console.log('  [opening] rehearsal skip, captions, soundLocked toast, 404/stall/P0 recovery and natural playback passed');
}
