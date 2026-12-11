#!/usr/bin/env node
/**
 * Operation Unlock 2026 — Lyria 3.5 arcade soundtracks + Gemini 3.8 Flash TTS announcer callouts.
 *
 * Raw files are cached in `.cache/audio2026-raw/`; optimized, loudness-normalized MP3s are
 * written to `public/audio/2026/music/` and `public/audio/2026/voice/`.
 *
 * Usage:
 *   node scripts/generate-2026-audio.mjs            # generate all missing tracks & callouts
 *   node scripts/generate-2026-audio.mjs --force    # regenerate everything
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = path.join(ROOT, '.cache', 'audio2026-raw');
const OUT_DIR = path.join(ROOT, 'public', 'audio', '2026');
const FORCE = process.argv.includes('--force');

const MUSIC = [
  {
    id: 'lobby',
    prompt:
      'Playful upbeat Nintendo Switch Christmas spy-heist lounge groove. Sneaky pizzicato strings, jazzy marimba, warm walking upright bass, light festive sleigh bells, cheerful holiday arcade mischief. Instrumental only, no vocals, clean steady tempo.',
  },
  {
    id: 'hoops',
    prompt:
      'High-energy 90s Nintendo arcade basketball arena groove. Funky brass stabs, bouncy hip-hop drums, bright electric piano chords, festive sleigh-bell hi-hats, upbeat stadium hype. Instrumental only, no vocals, crisp steady beat.',
  },
  {
    id: 'boba',
    prompt:
      'Joyful sunny pastel Tokyo café arcade pop. Bouncy bright marimba, sparkling glockenspiel, groovy upbeat bassline, energetic Mario Party kitchen rush energy. Instrumental only, no vocals, lively cheerful rhythm.',
  },
  {
    id: 'protein',
    prompt:
      'Heroic retro-modern Nintendo arcade synthwave space-invaders theme. Punchy driving synth arpeggios, upbeat chiptune lead, crisp electronic drums, exciting sci-fi boss action energy. Instrumental only, no vocals.',
  },
  {
    id: 'guinea',
    prompt:
      'Cheerful bouncy Olympic gymnastics arcade march. Bright celebratory brass melody, playful xylophone runs, driving upbeat rhythm like Mario and Sonic Olympics or Kirby. Instrumental only, no vocals.',
  },
  {
    id: 'homework',
    prompt:
      'Quirky mischievous Nintendo Switch game-show boss battle groove. Bouncy staccato tuba and pizzicato bass, playful xylophone runs, snappy snare drum march, cheeky brass accents, Mario Party quiz boss energy with light festive sleigh bells. Instrumental only, no vocals, crisp steady tempo.',
  },
  {
    id: 'vault',
    prompt:
      'Triumphant magical Christmas victory celebration music. Warm lush orchestral brass fanfare, shimmering sleigh bells, sparkling harp glissandos, joyful festive holiday finale. Instrumental only, no vocals.',
  },
];

const VOICE = [
  {
    id: 'intro',
    style: 'Charismatic, playful Nintendo game-show host delivering an exciting holiday mission briefing',
    text: 'Incoming transmission! Austin and Maddy, your mission: crack the Christmas vault!',
  },
  {
    id: 'round1',
    style: 'Energetic upbeat sports-arcade announcer hyping up the crowd',
    text: 'Round one! Austin, step to the line for Buzzer Beater!',
  },
  {
    id: 'round2',
    style: 'Cheerful, bright, fast-paced arcade game-show host',
    text: 'Round two! Maddy, open the café for Boba Rush!',
  },
  {
    id: 'round3',
    style: 'Heroic retro arcade announcer with exciting comic-book punch',
    text: 'Round three! Austin, lock and load for Protein Invaders!',
  },
  {
    id: 'round4',
    style: 'Joyful, enthusiastic Olympic stadium announcer',
    text: 'Round four! Maddy, hit the floor for the Wheek-lympics!',
  },
  {
    id: 'homework',
    style: 'Playful, dramatic Nintendo game-show boss announcer introducing a mischievous classroom monster',
    text: 'Hold everything! Before the final lock, Austin and Maddy must team up to defeat Professor Crunch, the Homework Monster!',
  },
  {
    id: 'round5',
    style: 'Intrigued, warm, dramatic game-show host summoning a secret bird specialist',
    text: 'Professor Crunch is defeated! One last lock remains — calling in our bird specialist, Meredith!',
  },
  {
    id: 'tumbler',
    style: 'Celebratory upbeat game-show announcer cheering a big win',
    text: 'Tumbler cracked! Nice work!',
  },
  {
    id: 'try-again',
    style: 'Encouraging, warm, upbeat arcade host cheering the player on for another try',
    text: 'Ooh, so close! One try left — shake it off and run it back!',
  },
  {
    id: 'wipeout',
    style: 'Playful dramatic arcade game-show host rallying a team for a full comeback',
    text: 'Ooh, both tries used! Team wipeout — back to round one together!',
  },
  {
    id: 'vault',
    style: 'Triumphant, joyous, warm Christmas morning finale celebration',
    text: 'Operation complete! The vault is open! Merry Christmas, Austin and Maddy!',
  },
];

function ensureDir(p) {
  mkdirSync(path.dirname(p), { recursive: true });
}

async function runPool(items, worker, concurrency) {
  let i = 0;
  const errors = [];
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (i < items.length) {
        const item = items[i++];
        try {
          await worker(item);
        } catch (err) {
          errors.push(err);
        }
      }
    }),
  );
  if (errors.length) throw new Error(errors.map((e) => e.message).join('\n'));
}

async function genMusic(track) {
  const outMp3 = path.join(OUT_DIR, 'music', `${track.id}.mp3`);
  const rawBase = path.join(RAW_DIR, 'music', `${track.id}.mp3`);
  if (!FORCE && existsSync(outMp3)) {
    console.log(`  [skip] music/${track.id}.mp3`);
    return;
  }
  ensureDir(rawBase);
  ensureDir(outMp3);
  const t0 = Date.now();
  const { stdout } = await execFileAsync('gemini-api', ['music', track.prompt, '-m', 'lyria-3.5', '--out', rawBase], {
    maxBuffer: 20 * 1024 * 1024,
    timeout: 240_000,
  });
  const src = stdout.trim().split('\n').pop()?.trim() || rawBase;
  // Cap to 32s, normalize volume gently for background playback, smooth edge fades for clean looping.
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i',
      src,
      '-t',
      '32',
      '-af',
      'afade=t=in:st=0:d=0.4,afade=t=out:st=30.8:d=1.2,loudnorm=I=-18:TP=-2:LRA=11',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      outMp3,
    ],
    { timeout: 60_000 },
  );
  const kb = Math.round(statSync(outMp3).size / 1024);
  console.log(`  [ok]   music/${track.id}.mp3 (${kb} KB, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

async function genVoice(line) {
  const outMp3 = path.join(OUT_DIR, 'voice', `${line.id}.mp3`);
  const rawWav = path.join(RAW_DIR, 'voice', `${line.id}.wav`);
  if (!FORCE && existsSync(outMp3)) {
    console.log(`  [skip] voice/${line.id}.mp3`);
    return;
  }
  ensureDir(rawWav);
  ensureDir(outMp3);
  const t0 = Date.now();
  const { stdout } = await execFileAsync(
    'gemini-api',
    ['tts', line.text, '-m', 'gemini-3.8-flash-tts', '--voice', 'Puck', '--style', line.style, '--out', rawWav],
    { maxBuffer: 20 * 1024 * 1024, timeout: 120_000 },
  );
  const src = stdout.trim().split('\n').pop()?.trim() || rawWav;
  await execFileAsync(
    'ffmpeg',
    ['-y', '-i', src, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-14:TP=-1.5:LRA=9', '-c:a', 'libmp3lame', '-b:a', '128k', outMp3],
    { timeout: 60_000 },
  );
  const kb = Math.round(statSync(outMp3).size / 1024);
  console.log(`  [ok]   voice/${line.id}.mp3 (${kb} KB, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

async function main() {
  console.log(`\n=== Generating ${MUSIC.length} Lyria 3.5 Arcade Tracks ===`);
  await runPool(MUSIC, genMusic, 3);
  console.log(`\n=== Generating ${VOICE.length} Gemini 3.8 Flash TTS Callouts ===`);
  await runPool(VOICE, genVoice, 4);
  console.log('\nAll 2026 audio assets generated.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
