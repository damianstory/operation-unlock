#!/usr/bin/env node
/**
 * Scroll-craft-style automated visual verification harness for Operation Unlock 2026.
 *
 * Boots `vite preview`, opens headless Chrome across every 16:9 TV screen and
 * a connected mobile phone controller (390x844 over BroadcastChannel), checks for zero
 * console errors and zero failed asset requests, saves individual screenshots, and stitches
 * an inspection contact sheet at `.cache/visual-check/contact-sheet.png`.
 */
import { birdAnswer, trackBirdAudio, verifyChallenges, verifyHomeworkRetries } from './verify-challenges.mjs';
import { verifyStartup } from './verify-startup.mjs';
import { verifyVault, maskClues } from './verify-vault.mjs';
import { verifyPeer } from './verify-peer.mjs';
import { verifyLegacy, verifyRetries } from './verify-retries.mjs';
import { verifyRoom } from './verify-room.mjs';
import { verifyOpening } from './verify-opening.mjs';
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.cache', 'visual-check');
const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const candidates = [
    'playwright',
    '@playwright/test',
    '/Users/damianmatheson/.npm-global/lib/node_modules/@playwright/test',
    '/Users/damianmatheson/.npm-global/lib/node_modules/playwright',
    '/opt/homebrew/lib/node_modules/@playwright/test',
    '/opt/homebrew/lib/node_modules/playwright',
  ];
  for (const p of candidates) {
    try {
      return require(p);
    } catch {
      // try next
    }
  }
  throw new Error('Playwright not found. Install playwright globally or locally.');
}

async function waitForServer(url, timeoutMs = 15_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

// Observe actual outbound messages while two independent fingers operate the pad.
async function checkShaker(context, phone, room) {
  const touch = await context.newCDPSession(phone);
  const point = async (selector, ratio, id) => {
    const box = await phone.locator(selector).boundingBox();
    if (!box) throw new Error('Missing touch control ' + selector);
    return { id, x: box.x + ratio * box.width, y: box.y + box.height / 2 };
  };
  const fire = await point('.is-protein .ou26c-big', .5, 1);
  const left = await point('.is-protein .ou26c-track', .2, 2);
  const right = await point('.is-protein .ou26c-track', .8, 2);
  const dispatch = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  await phone.evaluate(code => {
    const channel = new BroadcastChannel('ou2026-' + code);
    window.actions = [];
    channel.onmessage = ({ data: { body } }) => {
      if (body.t === 'action' || body.t === 'move') window.actions.push(body);
    };
    window.closeCheck = () => channel.close();
  }, room);
  try {
    await dispatch('touchStart', fire);
    await dispatch('touchStart', fire, left);
    await dispatch('touchMove', fire, right);
    await phone.waitForFunction(() => window.actions.some(msg => msg.t === 'move' && msg.x > .75), null, { timeout: 1500 });
    await dispatch('touchEnd', right);
    await phone.waitForTimeout(200);
    const held = await phone.evaluate(() => window.actions.filter(msg => msg.t === 'action').map(msg => msg.down));
    if (held.length !== 1 || !held[0]) throw new Error('Releasing the shaker also released Fire');
    await dispatch('touchEnd');
    await phone.waitForFunction(() => window.actions.some(msg => msg.t === 'action' && !msg.down), null, { timeout: 1500 });
  } finally {
    await phone.evaluate(() => window.closeCheck());
    await touch.detach();
  }
}

async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });

  const errors = [];
  const failedAssets = [];

  try {
    await waitForServer(BASE);
    const { chromium } = loadPlaywright();
    const browser = await chromium.launch({
      headless: true,
      executablePath: existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
        ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
        : undefined,
    });

    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, hasTouch: true });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    context.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('peerjs')) failedAssets.push(`${res.status()} ${res.url()}`);
    });

    const waitImages = () =>
      page.evaluate(async () => {
        const imgs = [...document.querySelectorAll('img')];
        await Promise.all(
          imgs.map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise((r) => {
                  img.onload = r;
                  img.onerror = r;
                }),
          ),
        );
      });

    // 1. Lobby (with debug toolbar hidden cleanly after jump)
    await page.goto(`${BASE}/?debug=1&transport=bc`, { waitUntil: 'networkidle' });
    // First gesture starts the intro. Muting must never skip it.
    await page.waitForSelector('.arcade-curtain');
    await page.keyboard.press('Space');
    await page.waitForSelector('.ou26-intro .ou26-skip');
    await page.keyboard.press('m');
    await page.waitForSelector('.ou26-intro-lines');
    await page.keyboard.press('m');
    await page.keyboard.press('Space');
    await page.waitForSelector('.ou26-lobby', { timeout: 5000 });
    await page.waitForTimeout(700);
    await waitImages();
    const room = (await page.locator('.ou26-room b').textContent())?.trim() ?? 'ABCD';
    // Hide dev toolbar for clean TV screenshot
    await page.keyboard.press('Shift+D');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, '01-lobby.png') });
    console.log('  [cap] 01-lobby.png (room:', room, ')');

    // Open mobile phone controller tab over BroadcastChannel
    const phone = await context.newPage();
    await phone.setViewportSize({ width: 390, height: 844 });
    phone.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`phone console.error: ${msg.text()}`);
    });
    phone.on('pageerror', (err) => errors.push(`phone pageerror: ${err.message}`));
    await phone.goto(`${BASE}/join/${room}?transport=bc`, { waitUntil: 'networkidle' });
    await phone.waitForSelector('.ou26c-roles', { timeout: 8000 });
    await phone.waitForTimeout(500);
    await phone.screenshot({ path: path.join(OUT, '08-phone-roles.png') });
    console.log('  [cap] 08-phone-roles.png');
    await phone.locator('.ou26c-role.is-austin').click();
    await phone.waitForTimeout(400);

    // Helper: jump to a screen via dev toolbar, close dev toolbar, start play, and capture
    const jumpAndCapture = async (btnLabel, filename, opts = {}) => {
      await page.keyboard.press('Shift+D');
      await page.waitForSelector('.ou26-dev', { timeout: 4000 });
      await page.locator('.ou26-dev button', { hasText: btnLabel }).click();
      await page.keyboard.press('Shift+D');
      await page.waitForTimeout(900);
      if (opts.skipBrief) {
        const id = filename.replace('.png', '');
        await page.screenshot({ path: path.join(OUT, id + '-brief.png') });
        await phone.locator('.ou26c-game .ou26c-big').filter({ hasText: 'READY!' }).click({ timeout: 5000 });
        await page.waitForSelector('.ou26-countdown');
        await page.waitForSelector('.ou26-countdown', { state: 'hidden', timeout: 6000 });
        await phone.waitForTimeout(350);
        await phone.screenshot({ path: path.join(OUT, id + '-phone.png') });
      }
      if (opts.after) await opts.after();
      await waitImages();
      await page.screenshot({ path: path.join(OUT, filename), style: maskClues });
      console.log('  [cap]', filename);
      if (opts.skipBrief) {
        await page.keyboard.press('Shift+N');
        await page.waitForSelector('.court-victory', { timeout: 4000 });
        await page.waitForTimeout(660);
        await page.screenshot({ path: path.join(OUT, filename.replace('.png', '-win.png')), style: maskClues });
      }
    };

    // 2. Start from the phone and verify a real basket before exercising the win shortcut.
    await jumpAndCapture('1 Hoops', '02a-hoops-intro.png');
    await phone.locator('.ou26c-game.is-hoops .ou26c-big').click();
    await phone.getByText('SHOOT!', { exact: false }).waitFor({ timeout: 8000 });
    const slider = phone.locator('.ou26c-track');
    const track = await slider.boundingBox();
    if (!track) throw new Error('Shot power slider missing');
    // First stationary hoop at 42.3% power, with 36px of padding on either side.
    await phone.mouse.click(track.x + 36 + .423 * (track.width - 72), track.y + track.height / 2);
    await page.waitForTimeout(250);
    await phone.locator('.ou26c-game.is-hoops .ou26c-big').click();
    await phone.getByText('GET READY', { exact: false }).waitFor({ timeout: 2000 });
    await page.waitForTimeout(420);
    await page.screenshot({ path: path.join(OUT, '02-hoops.png') });
    await page.waitForFunction(() => Number.parseInt(document.querySelector('.court-points b')?.textContent ?? '') > 0, null, { timeout: 3000 });

    // Capture live phone pad during Hoops too
    await phone.getByText('SHOOT!', { exact: false }).waitFor({ timeout: 3000 });
    await phone.screenshot({ path: path.join(OUT, '09-phone-gamepad.png') });
    console.log('  [cap] 09-phone-gamepad.png');
    await page.keyboard.press('Shift+N');
    await page.waitForSelector('.court-victory');
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(OUT, '02b-hoops-lock.png'), style: maskClues });

    // 3. Round 2 — Boba Rush (drops falling, customer ticket visible)
    await jumpAndCapture('2 Boba', '03-boba.png', {
      skipBrief: true,
      after: async () => {
        await page.waitForTimeout(1600);
      },
    });

    // 4. Round 3 — Protein Invaders (firing bolts at junk food armada)
    await jumpAndCapture('3 Protein', '04-protein.png', {
      skipBrief: true,
      after: async () => {
        await page.waitForTimeout(1400);
        await checkShaker(context, phone, room);
      },
    });

    // 5. Round 4 — receive Cody's first serve on Austin's shared phone.
    await page.waitForFunction(() => document.querySelector('.court-next img')?.naturalWidth > 0);
    await jumpAndCapture('4 Guinea pig', '05-guinea.png', {
      skipBrief: true,
      after: async () => {
        const pad = phone.locator('.is-guinea.ou26c-game');
        const button = pad.getByRole('button', { name: /BUMP!/ });
        const track = pad.locator('.ou26c-track');
        await pad.getByAltText('Gerald').waitFor();
        if (await pad.getByRole('button').count() !== 1) throw new Error('Expected a single bump button');
        const touch = await context.newCDPSession(phone);
        const point = async (locator, fraction, id) => {
          const box = await locator.boundingBox();
          return { id, x: box.x + fraction * box.width, y: box.y + box.height / 2 };
        };
        const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
        try {
          const left = await point(track, .1, 1);
          const centre = await point(track, .5, 1);
          const bump = await point(button, .5, 2);
          await send('touchStart', left);
          await page.locator('.volley-cue', { hasText: 'Move right' }).waitFor({ timeout: 1800 });
          await send('touchMove', centre);
          await page.locator('.volley-cue.ready').waitFor({ timeout: 4000 });
          await send('touchStart', centre, bump);
          await send('touchEnd', bump);
          await page.locator('.volley-score b', { hasText: /^1 \/ 12$/ }).waitFor({ timeout: 3000 });
          await send('touchEnd');
        } finally {
          await touch.detach();
        }
        await phone.setViewportSize({ width: 710, height: 320 });
        await phone.screenshot({ path: path.join(OUT, '05-guinea-wide.png') });
        for (const el of [button, track]) {
          if (!await el.evaluate(e => e.getBoundingClientRect().bottom <= innerHeight))
            throw new Error('Volleyball controls overflow the phone');
        }
        await phone.setViewportSize({ width: 390, height: 844 });
      },
    });

    // 6. Round 5 — Homework Havoc vs. Professor Crunch (take mission, capture boss battle!)
    await jumpAndCapture('5 Homework', '06-homework.png', {
      after: async () => {
        await page.keyboard.press('Space'); // brief -> battle
        await page.waitForTimeout(800);
      },
    });

    // 7. Round 6 — Bird Call (listen, then reveal the bird)
    await trackBirdAudio(page);
    await jumpAndCapture('6 Birds', '07-birds-sound.png', {
      after: async () => {
        await page.keyboard.press('Space'); // call -> quiz
        await page.waitForSelector('.ou26-bird-stage.is-playing');
      },
    });
    await page.keyboard.press('ABCD'[await birdAnswer(page)]);
    await page.waitForSelector('.ou26-bird-stage.is-revealed', { timeout: 2000 });
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(OUT, '07b-birds-revealed.png') });
    console.log('  [cap] 07b-birds-revealed.png');

    // 8. Vault Reveal — wait for tumblers to lock + vault door to swing open!
    await jumpAndCapture('Final Reveal', '08-vault-open.png', {
      after: async () => {
        await page.waitForSelector('.vault-hold');
        await page.keyboard.down('Space');
        await page.waitForSelector('.vault-opening', { timeout: 3500 });
        await page.keyboard.up('Space');
        await page.waitForSelector('.vault-puzzle', { timeout: 10000 });
        await page.waitForTimeout(1900);
      },
    });

    await context.close();
    await verifyRoom(browser, BASE, OUT);
    await verifyOpening(browser, BASE, OUT);
    await verifyChallenges(browser, BASE, OUT);
    await verifyHomeworkRetries(browser, BASE, OUT);
    await verifyVault(browser, BASE, OUT);
    await verifyStartup(browser, BASE, OUT);
    await verifyRetries(browser, BASE, OUT);
    await verifyLegacy(browser, BASE);
    if (process.env.VERIFY_PEER === '1') await verifyPeer(browser, BASE);
    await browser.close();

    // Stitch 8 TV/showcase screens into a crisp 4x2 contact sheet for human/agent review
    await execFileAsync('ffmpeg', [
      '-y',
      '-i', path.join(OUT, '01-lobby.png'),
      '-i', path.join(OUT, '02-hoops.png'),
      '-i', path.join(OUT, '03-boba.png'),
      '-i', path.join(OUT, '04-protein.png'),
      '-i', path.join(OUT, '05-guinea.png'),
      '-i', path.join(OUT, '06-homework.png'),
      '-i', path.join(OUT, '07-birds-sound.png'),
      '-i', path.join(OUT, '08-vault-open.png'),
      '-filter_complex',
      '[0:v]scale=640:360[v0];[1:v]scale=640:360[v1];[2:v]scale=640:360[v2];[3:v]scale=640:360[v3];[4:v]scale=640:360[v4];[5:v]scale=640:360[v5];[6:v]scale=640:360[v6];[7:v]scale=640:360[v7];[v0][v1][v2][v3]hstack=inputs=4[top];[v4][v5][v6][v7]hstack=inputs=4[bot];[top][bot]vstack=inputs=2',
      path.join(OUT, 'contact-sheet.png'),
    ]);

    console.log('\nContact sheet written to:', path.join(OUT, 'contact-sheet.png'));
    console.log('Console errors:', errors.length);
    console.log('Failed assets:', failedAssets.length);
    if (errors.length) console.error(errors.join('\n'));
    if (failedAssets.length) console.error(failedAssets.join('\n'));
    if (errors.length || failedAssets.length) process.exitCode = 1;
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
