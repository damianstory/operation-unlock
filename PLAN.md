> **Superseded on 2026-12-09.** This plan describes the first pass (a Peggle-style peg game). After play-testing, the author replaced it with four skill mini-games and a bird-call final round. The routing, lobby, phone link and vault reveal parts below are still true; the gameplay parts (sections D4–D14, D20–D21) are not. Current design: see `CLAUDE.md` and `src/game2026/minigames/`.

# PLAN — Operation Unlock 2026 (first pass)

Author's full spec: `extra1/SPEC.md` (given to the reviewer as a read folder). This plan must cover every part of that spec. Where the plan makes a choice the spec leaves open, the choice is in "Key decisions".

## 1. Goal

Ship a playable first pass of **Operation Unlock 2026** at `/`: a TV-hosted, phone-controlled Peggle-style game ("Swish & Boba") for Austin (16) and Maddy (13). Four unlock steps (3 peg stages + a family quiz) reveal a 4-character lock code. Keep the 2025 Pac-Man game fully playable at `/2025`. Static site only. No backend, no API keys.

## 2. Current repo (recon, with sources)

- React 18 + TS 5.6 (strict, `noUnusedLocals`, `noUnusedParameters`) + Vite 6 + Tailwind 3. Sources: `package.json`, `tsconfig.app.json`, `vite.config.ts`.
- The whole 2025 app is in `src/`: `src/App.tsx` (screen switch on `state.currentScreen`), `src/context/GameContext.tsx` (localStorage key `operation-unlock-state`), `src/components/**`, `src/data/**`, `src/hooks/useAudio.ts` (Howler, key `operation-unlock-muted`), `src/utils/**`, `src/types/index.ts`. `src/components/screens/InitSequence.tsx` uses key `operation-unlock-init-seen`.
- 2025 has no URL logic. It never reads `window.location`. All asset URLs are absolute (`/audio/...`, `/sprites/...`), so they still resolve when the page URL is `/2025`.
- `src/index.css` holds the Tailwind directives plus a global `body` rule (black background, VT323 font) and two font classes. `tailwind.config.js` holds 2025 colour names.
- `index.html` loads Google Fonts (Press Start 2P, VT323).
- There is no router, no test runner, no `public/_redirects`, no `vercel.json`. `src/main.tsx` mounts `<App />` in `StrictMode`.
- `npm run lint` fails today (checked on the base commit): 4 `no-unused-vars` errors in `src/data/mazeLayout.ts`, `src/utils/enemyAI.ts`, `src/utils/sprites.ts`, plus 4 warnings.
- `index.html` links `/vite.svg`, but `public/vite.svg` does not exist (a 404 on every load).
- Build command: `npm run build` = `tsc -b && vite build`. Lint: `npm run lint`.

## 3. Folder structure after the build

```
public/_redirects                 # "/*  /index.html  200"
vercel.json                       # {"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}
index.html                        # + 2026 fonts, viewport-fit=cover; favicon becomes an inline SVG data URI (no /vite.svg)
eslint.config.js                  # ignores: ['dist', 'src/legacy2025'] (2025 code stays byte-for-byte)
src/main.tsx                      # mounts <RootRouter/>
src/RootRouter.tsx                # tiny path router; React.lazy for the three apps
src/index.css                     # Tailwind directives only (no body rule)
src/legacy2025/                   # git mv of the whole current src/ tree
  Legacy2025App.tsx               # was src/App.tsx; wraps in <div class="legacy2025-root">
  legacy2025.css                  # the old body rule, scoped to .legacy2025-root; .font-pixel/.font-terminal
  components/ context/ data/ hooks/ types/ utils/   (unchanged files, same relative imports)
src/game2026/
  config.ts                       # the ONE tunable file (code, stages, physics, forgiveness, quiz)
  types.ts                        # shared types (Role, Screen, StageId, ...)
  state/progress.ts               # load/save `operation-unlock-2026-state`, versioned; takes an optional Storage argument
  state/progress.test.ts          # vitest, with an in-memory Storage
  net/transport.ts                # ControllerTransport interface + typed messages
  net/broadcastTransport.ts       # BroadcastChannel implementation
  net/peerTransport.ts            # peerjs implementation
  net/createTransport.ts          # host: listen on both; client: race both
  net/roomCode.ts                 # 4-letter code (no I/O/vowel-word filter), peer id naming
  net/protocol.ts                 # envelope build + receive filter + number guards (pure)
  net/protocol.test.ts            # vitest
  engine/physics.ts               # vectors, circle-circle, circle-segment, integrator
  engine/Game.ts                  # one stage simulation; pure TS, no DOM
  engine/stages.ts                # the 3 board layouts
  engine/preview.ts               # trajectory preview (calls the same step function)
  engine/engine.test.ts           # vitest: headless checks (see section 9)
  render/renderer.ts              # canvas drawing (backdrops, pegs, balls, cannon, catcher, boss)
  render/particles.ts             # particle + confetti pools
  audio/sfx.ts                    # Web Audio synth, no files
  host/HostApp.tsx                # TV app: screen state machine
  host/useHostSession.ts          # transport + roster + input routing + stateSync
  host/screens/{Intro,Lobby,StageScreen,FamilyFinale,VaultReveal}.tsx   # the stage-clear card is an overlay inside StageScreen
  host/{DevToolbar,MuteToggle,SoundBadge,CheerLayer,HypeMeter}.tsx
  controller/ControllerApp.tsx    # phone app
  controller/{RolePicker,ShooterPad,CatcherPad,CheerPad,QuizPad}.tsx
  game2026.css                    # scoped under .ou26-root
CLAUDE.md                         # updated: new layout, routes, config path
```

New runtime dependencies: `peerjs`, `qrcode`. New dev dependencies: `@types/qrcode`, `vitest`. Install the current stable release of each; `package-lock.json` pins them. No router library (see D1). Vitest runs in its default Node environment; no jsdom. Nothing under test touches the DOM or the global `localStorage`.

## 4. Key decisions

**D1 — Routing: a ~40-line path router, no `react-router-dom`.** There are three entry URLs and no in-app navigation between them. `RootRouter` reads `location.pathname` once: `/2025` (and `/2025/`) → `Legacy2025App`; `/join`, `/join/:code` → `ControllerApp` (room code from the path or from `?room=`); anything else → `HostApp`. Trailing slashes are stripped before matching (`/join/`, `/join/ABCD/`). Room codes from the URL or the phone's text box are trimmed and upper-cased. Each app is a `React.lazy` chunk, so Howler stays out of 2026 and peerjs stays out of 2025. Trade-off: no nested routes. We do not need them.

**D2 — 2025 isolation.** Move the files with `git mv` so imports stay relative and unchanged. The global `body` rule moves to `.legacy2025-root { min-height:100vh; background:#0D0D0D; color:#F5F0E6; font-family:'VT323',monospace }`. 2026 styles live under `.ou26-root`. Tailwind stays one shared build (2025 colour names remain in `tailwind.config.js`; 2026 uses CSS variables in `game2026.css`, not new Tailwind theme keys). ESLint ignores `src/legacy2025` so the 2025 files stay unchanged and its old lint errors do not block the 2026 lint gate (`tsc -b` still type-checks them). localStorage keys do not overlap: 2025 keeps its three keys; 2026 uses `operation-unlock-2026-state` (TV) and `operation-unlock-2026-client` (phone id + last role + last room).

**D3 — The TV is the only authority.** The whole simulation runs in the TV tab. Phones send intent only (`aim`, `fire`, ...). The TV sends a small `stateSync` snapshot on every change and at 5 Hz as a heartbeat. `PublicState` = `{ screen, phase, shotId, effectiveShooter, effectiveCatcher, catcherManual, midAirUsed, ballsLeft, hype, unlockedCount, roster:[{clientId, role, connected}], quiz:{ index, total, prompt, options, eliminated:number[], locked:boolean } | null, soundLocked }`. Phones never simulate. A phone picks its pad from this snapshot alone, so a reconnect or a late join shows the right pad. A phone re-sends `join` whenever its link opens and whenever a snapshot's roster does not list its `clientId` (this covers a TV reload, which empties the TV roster).

**D4 — Engine is pure TypeScript with a fixed time step.** `Game.step(dt)` runs at a fixed 1/240 s sub-step from an accumulator fed by `requestAnimationFrame` (max 8 sub-steps per frame, so a slow frame slows the game and never tunnels). Logical board is 1920×1080; the canvas is scaled with `devicePixelRatio` capped at 2 and letterboxed to 16:9. Ball radius 16, speed clamped to 1500 px/s, so the largest move per sub-step is 6.25 px < radius: no tunnelling through pegs (radius 18) or segments. Slow-mo is a `timeScale` multiplier on the accumulator. When several effects are active, `timeScale` is the minimum of them, never the product. Effect timers (slow-mo, clutch, magnet display, boss hit cooldown) count unscaled real time. The engine owns a `time` value; moving parts (stage 3 shield ring) take their position from `time`, so the preview can ask for positions at a future time. The engine emits events (`pegHit`, `vaultHit`, `caught`, `special`, `clutchStart`, `stageCleared`, ...). Renderer, audio and React subscribe. The engine imports nothing from the DOM, so vitest can run it.

**D5 — Collisions.** Ball vs peg: circle-circle, reflect on the contact normal, restitution from config, positional correction. If the centre distance is under 1e-6 the normal falls back to straight up (no 0/0). Ball vs segment (walls, springboards, bumper edges, catcher rim): closest point on segment, same response. Springboards are one-sided: the boost (restitution > 1, speed cap, minimum upward exit speed) applies only when the contact normal points up (`normal.y < 0`); a hit from below is a plain bounce. Moving colliders (the catcher, the stage 3 shield pegs) are resolved in the collider's frame: the response uses relative velocity and only acts when the ball approaches along the normal. After every sub-step the engine checks `Number.isFinite` on each ball's position and velocity; a bad ball is removed and refunded. Hit pegs light up and are removed when the shot ends (Peggle rule), or at once if the anti-stuck rule fires.

**D6 — Trajectory preview** calls the same `stepBall` function on a ghost ball: draw dots along the launch arc to the first contact, then a short segment (about 140 px) along the reflected direction. It ignores special effects. It is recomputed every frame. On stage 3 each ghost step advances the ghost's own copy of `time`, so the shield ring is where it will be when the ball gets there. After a Hype Refill the preview shows a second bounce (forgiveness, config flag).

**D7 — Mid-air move, one per shot.** Austin "SLAM DUNK": set velocity to (0.35 × current vx, +1300), fire trail, small shake. Maddy "GYMNASTICS FLIP": set velocity to (dir × 520, −980) where dir is `vx >= 0 ? 1 : -1`, sparkle trail. With multiball, the move applies to the lowest ball (slam) or the highest ball (flip). The engine rejects a second use in the same shot.

**D8 — Special pegs.** Protein Shake: "MAX GAINS" splits the ball into 2 (max 3 balls alive). Gamer peg: alternates "CLUTCH SLOW-MO" (timeScale 0.45 for 2.5 real seconds) and "+1 ball". Guinea Pig peg: squeak, then for 4 s the ball gets a gentle pull toward the nearest unlit Vault peg within 260 px (stage 3: toward the nearest shield peg, or the boss core when the ring is empty). (Spec says the pegs are pulled toward the ball. Pegs stay fixed here so the preview stays honest; the felt effect is the same.) Springboards are segments, not pegs. All four kinds can appear on any stage; counts per stage are in config.

**D9 — Catcher.** A catcher (hoop on stage 1, boba cup / trampoline on stage 2, both skins alternating on stage 3) moves along the bottom. Its rim ends are small bounce circles, so a rim hit sends the ball back up. A ball that enters the mouth while moving down (`vy > 0`) is "caught": +1 free ball, and one random Vault peg takes a hit (stage 3: boss core −1 HP). Left and right of the catcher path are 4 fixed bonus slots (points, +hype, "lucky bounce" that relaunches the ball upward once per shot, points). **Who controls it:** if the catching role's phone is connected now, the catcher follows that phone (target position, eased, max speed from config). Otherwise it glides on its own (sine sweep) and `A`/`D` on the laptop add a nudge offset. This rule is checked at every frame, so a phone that drops mid-shot hands the catcher back to auto-glide. The "catching role" here is the effective catcher from D10.

**D10 — Turn order and who may shoot.** Preferred shooter: stage 1 Austin, stage 2 Maddy, stage 3 alternates each shot. (Spec text says both "roles swap each shot" and "Austin takes the lead" on stage 1. This plan follows the per-stage text for stages 1–2 and swaps on stage 3. Config flag `swapEveryShot` per stage lets the author change it.) The ball skin and the mid-air move always follow the preferred shooter of that shot.

The TV works out the **effective** roles every frame from live presence (D16), the same way as the catcher rule in D9:

| Phones connected now | Effective shooter (phone) | Effective catcher |
|---|---|---|
| Both players | preferred shooter | the other player (manual) |
| Only one player | that player, on every shot | auto-glide |
| No player | none (laptop only) | auto-glide + `A`/`D` nudge |

So one phone alone can play the whole game, and a phone that sleeps mid-game never blocks the other sibling. When the missing phone returns, the two-phone split comes back at the next shot (the shooter does not change while a ball is in flight). Input permission on the TV: `aim`/`fire`/`midAirAction` are accepted only from the effective shooter's phone; `catcherMove` only from the effective catcher's phone; keyboard and mouse on the TV laptop are always accepted. `stateSync` carries `effectiveShooter` and `effectiveCatcher`, and the phone shows the Shooter pad or the Catcher pad from those.

**D11 — Win rules and length.** Stages 1–2: clear all Vault pegs (stage 1: 8 of about 46 pegs; stage 2: 9 of about 50). Stage 3: the boss core has 6 HP behind a slowly rotating ring of 10 shield pegs; a core hit, or a catch, removes 1 HP; after a core hit the core takes no more damage for 0.4 real seconds (it still bounces the ball), so one wedged contact cannot drain it. Lit shield pegs are removed at end of shot and leave gaps. The core is not a peg: it is never lit, removed or popped. 10 balls per stage. Target: 3–4 minutes per stage, 2 minutes quiz, 1 minute reveal.

**D12 — Forgiveness and end-of-shot order.** A shot ends when no ball is alive, or after 25 s (the balls are removed and one ball is refunded). At the end of every shot, in this order: (1) remove lit pegs and count Vault hits; (2) check the win rule; (3) only if the stage is not won and no balls are left: "HYPE REFILL! +5 BONUS BALLS". No limit on refills; nothing is reset. From the second refill on a stage, each refill also gives guaranteed progress ("vault glitch!"): stages 1–2 clear one random Vault peg; stage 3 removes 1 boss HP. So every stage always ends. Anti-stuck: if a ball's position stays within a 24 px circle for 1.5 s, pop the nearest touching removable peg (a popped Vault or shield peg gets full hit accounting and the win check) and give the ball an impulse away from the contact. If no removable peg is touching (the ball sits on bumpers, a springboard, or the boss core), only the impulse is applied, and it grows on each repeat. Unlocked characters are never removed except by the Dev toolbar reset.

**D13 — Clutch drama.** When exactly 1 Vault peg (or 1 boss HP) is left and a ball is within 170 px of it and closing: timeScale 0.25, camera zoom 1.35 toward the midpoint, rising drumroll. At most 2 triggers per shot and 1.2 real seconds each. The drumroll stops when the clutch ends, on mute, on a stage jump and on unmount. On hit: freeze 120 ms, confetti, fanfare, `stageCleared`. On miss: ease back.

**D14 — Code reveal policy.** After each stage the TV shows "TUMBLER n CRACKED" with a locked tile, not the character. All 4 characters appear only in the final Vault Reveal. Config flag `revealCharactersEarly` (default `false`) shows them per stage instead. The code lives in `config.ts` and so in the public JS bundle; this is the same exposure as 2025 and is accepted for pass 1.

**D15 — Persistence.** `operation-unlock-2026-state` = `{ v:1, unlocked:[b,b,b,b], screen, muted, roomCode }`, where `screen` is one of `'intro' | 'lobby' | 'stage1' | 'stage2' | 'stage3' | 'finale' | 'reveal'`, so the stage is part of the saved screen. The stage-clear card is an overlay, not a screen: at the moment a stage is won the unlock and the next screen are saved together, so a reload during the card lands on the next screen. Peg state inside a stage is not saved: a reload restarts the current stage with its unlocks kept. A bad or old-version value falls back to a fresh state. `loadProgress(storage?)` and `saveProgress(state, storage?)` take an optional `Storage`-like object (default: `globalThis.localStorage` when it exists, inside try/catch), so the tests pass an in-memory one.

**D16 — Transport.** `net/transport.ts`:

```ts
type ClientMsg =
  | { t:'join'; role:Role; name?:string }
  | { t:'aim'; angle:number }            // radians
  | { t:'fire'; angle:number }           // carries the final angle
  | { t:'midAirAction' }
  | { t:'catcherMove'; x:number }        // 0..1 target
  | { t:'cheer'; kind:'swish'|'boba'|'squeak'|'confetti' }
  | { t:'quizAnswer'; q:number; choice:number }
  | { t:'advance' }                      // start / skip card / next
  | { t:'ping'; ts:number };
type HostMsg =
  | { t:'stateSync'; s:PublicState } | { t:'joinResult'; ok:boolean; reason?:string }
  | { t:'pong'; ts:number };
type LinkMsg = { t:'hello' } | { t:'helloAck' };          // transport level, both transports
type Envelope = { v:1; room:string; dir:'c2h'|'h2c'; from:string; to?:string; body:ClientMsg|HostMsg|LinkMsg };

interface ControllerTransport {
  readonly kind:'broadcast'|'peer'|'composite';
  status():LinkStatus;                    // 'connecting'|'open'|'closed'
  send(body, to?:string):void;            // host: to = clientId, omitted = all; client: always to host
  onMessage(cb:(body, from:string)=>void):Unsub;
  onStatus(cb):Unsub;
  onPeerChange?(cb:(clientId:string, up:boolean)=>void):Unsub;   // host side
  close():void;
}
```

Rules for every transport:
- `from` is the phone's `clientId` (or `'host'`). A receiver drops an envelope when `v` or `room` is wrong, when `dir` is its own side's direction (a phone never reads `c2h`; the host never reads `h2c`), or when `to` is set and is not its own id. This stops BroadcastChannel tabs from reading each other's `joinResult`/`pong`.
- Link handshake: a client sends `hello` every 1 s until it gets `helloAck` addressed to it. The link is `open` only after that. This works when the phone page opens before the TV page.
- Numbers from phones (`angle`, `x`, `q`, `choice`, `ts`) are checked with `Number.isFinite` and then clamped on the TV. A bad value drops the message.

Implementations:
- **BroadcastChannel** (`ou2026-<ROOM>`). Works with no network.
- **PeerJS**: host opens `new Peer('ou2026-<ROOM>')` on the default public PeerJS cloud broker; phones connect to that id with `reliable:true`. Nothing is sent on a `DataConnection` before its `open` event. The host keeps a `clientId → DataConnection` map, filled from the `from` of the first valid `hello` on a connection; a new connection with a known `clientId` replaces and closes the old one; `send(body, to)` uses the map. The peer transport does **not** change the room code by itself: on `unavailable-id` it reports status `closed` with reason `id-taken`. Host calls `peer.reconnect()` on `disconnected`. Phone: if no `pong`/`stateSync` arrives for 5 s, or on `peer-unavailable`, the link is `closed` and it retries (every 2 s, backoff to 5 s); on `visibilitychange` to visible it reconnects at once.
- **createTransport**: host listens on both at once and exposes `bcStatus` and `peerStatus` separately. A client starts both; the first one that completes the handshake wins and the other is closed. `?transport=bc|peer` forces one (for tests and the Dev toolbar).

Host session rules (`useHostSession`):
- **Room code life cycle.** The session owns the room code. On start it uses the saved code. If the peer transport reports `id-taken` (the broker may still hold the id for a moment after a reload), it retries the same code 3 times, 1.5 s apart. Only then does it make a new code, and it then rebuilds both transports, saves the new code, and the Lobby QR and code text update from session state. The TV page calls `peer.destroy()` on `pagehide` so the broker frees the id fast.
- **StrictMode.** Transports are created inside an effect whose cleanup closes them. Opening the peer is delayed by one 50 ms timer that the cleanup cancels, so the dev-mode double mount never opens two peers with one id.
- **Roster.** Gameplay messages (`aim`, `fire`, `midAirAction`, `catcherMove`, `cheer`, `quizAnswer`, `advance`) are ignored unless `from` is a joined client. A client is "connected" while a ping arrived in the last 4 s. A player role is held only while its holder is connected: a `join` for Austin or Maddy from a new `clientId` is refused (`joinResult ok:false`) while the holder is connected, and accepted once the holder is not. A joined client may send `join` again to switch role. Crowd phones: up to 12.
- **Lobby link warning.** If `peerStatus` is not `open` after 6 s, the Lobby shows "Phone link is offline. Use the laptop, or check the internet." under the QR code.

Phone send rates: `aim` and `catcherMove` at most 30 per second, latest value wins. The TV eases the cannon toward the target angle so jitter does not show. `fire` carries the phone's exact current angle; the TV snaps the cannon to it and then fires, so a throttled or half-eased aim never sends the shot off target.

To swap in Supabase/PartyKit later: write one more class for the interface and return it from `createTransport`.

**D17 — Lobby and start.** Intro animation (skippable by any key/click, about 6 s) → Lobby: QR code from the `qrcode` package drawn to a canvas, URL `${location.origin}/join/<ROOM>` (the controller also accepts `/join?room=<ROOM>`), big room code, live badges (Austin, Maddy, Family ×n), "START MISSION" (shown when at least one player phone is connected) and "START ON LAPTOP ONLY (KEYBOARD / MOUSE)" (always shown). A player phone may also send `advance` to start. The room code is kept in the saved state so a TV reload keeps the same code (see the room code life cycle in D16). During play the TV HUD shows a small `JOIN: <ROOM>` tag, so a late or returning phone can connect mid-stage.

**Moving on without the laptop.** The stage-clear card auto-advances after 6 s; the quiz fun-fact card after 4 s. Click, Space, or `advance` from a player phone skips the wait. Nobody has to walk to the laptop between stages.

**D18 — Audio.** One `AudioContext`, made on the first TV gesture. Synth voices: peg chime on a rising pentatonic scale per combo step, vault "clang", swish (filtered noise), squeak (fast sine glide), boba pop, crowd cheer (noise swell), drumroll, fanfare, refill jingle, tumbler tick/lock. Master gain → compressor. Mute button on the TV and key `M`; saved. Browsers block audio until a gesture **on the TV page**. On every TV screen, whenever sound is not muted and `AudioContext.state !== 'running'` (a phone started the game, or the TV page was reloaded into a stage), the TV shows a "CLICK ONCE FOR SOUND" badge until the laptop is clicked or a key is pressed. Looping voices (drumroll, crowd swell) are stopped on mute and on screen change.

**D19 — Phone controller.** No game board. Root is `position:fixed; inset:0; height:100dvh; touch-action:none; overscroll-behavior:none; user-select:none`. Screens driven by `stateSync`: connect/enter code → role picker → then by phase: Shooter pad (full-width aim slider with pointer capture, `<` `>` nudge of 0.5°, giant FIRE; during flight a giant SLAM DUNK / GYMNASTICS FLIP that greys out when `stateSync.midAirUsed` is true), Catcher pad (wide slide track + hold-to-move left/right thumb buttons; the hold loop stops on `pointerup`, `pointercancel` and `lostpointercapture`, and on unmount), Wait pad ("eyes up" + cheer buttons), Cheer pad (SWISH, BOBA BOOST, SQUEAK, CONFETTI; local limit 5 taps per second), Quiz pad (answer buttons; eliminated options are greyed from `stateSync.quiz.eliminated`), Reveal pad (confetti button). `navigator.vibrate` and Wake Lock are used when present and skipped silently when not. A banner shows "Reconnecting…" when the link is down.

**D20 — Family Hype Meter.** Each accepted cheer adds `config.hype.perCheer` and spawns an emoji/confetti burst on the TV `CheerLayer` (max 60 live). The meter fills, and a full meter pays out (+1 ball, cheer sound, reset), only while a peg stage is being played. On other screens cheers still show bursts but do not move the meter. TV-side limit: 6 cheers per second per client.

**D21 — Family Finale.** 4 placeholder questions in `config.ts` (`{ prompt, options[4], answer, funFact? }`). TV shows the question; answers come from TV click or keys 1–4, or from any connected phone. The TV accepts a `quizAnswer` only when `q` equals the current question index, the quiz is not `locked`, and the choice is not already eliminated. Wrong: gentle "nope" shake, the option is added to `eliminated`, try again (no restart, never stuck). Right: the quiz is `locked` while the fun-fact card shows (answers are ignored), then the next question. All answered → character 4 unlocks → Vault Reveal.

**D22 — Vault Reveal.** Dim → 4 tumblers spin (canvas or CSS, slot style) → lock one by one (1.2 s apart, tick + clang) → confetti cannons, fanfare, "OPERATION COMPLETE" banner, code stays on screen. "Play again" is only in the Dev toolbar.

**D23 — Dev toolbar.** Shown with `?debug=1` or `Shift+D` (matched as `e.shiftKey && e.code === 'KeyD'`; the catcher nudge ignores `A`/`D` while Shift is held). Jump to Lobby / Stage 1 / Stage 2 / Stage 3 / Family Finale / Final Reveal; "Open mock phone" (opens `/join/<ROOM>?transport=bc` in a new tab); reset 2026 progress; shows FPS, transport status, roster. Extra debug keys only while the toolbar is open: `K` clears one Vault peg (stage 3: removes 1 boss HP).

**D24 — Look.** Canvas-drawn, no image files: velvet curtains and a gold proscenium frame around the board on every stage; stage 1 dark neon hardwood court; stage 2 warm pastel café; stage 3 a mix with the vault door at the centre. Pegs have a soft glow, Vault pegs pulse gold. Particles on every hit; screen shake of at most 6 px, with a `reducedMotion` config flag that turns shake and zoom off. DOM HUD (balls, tumblers, hype, whose turn) is laid over the canvas. Fonts: two Google Fonts added in `index.html` (a chunky display face and a rounded body face) with system fallbacks; the canvas redraws each frame, so late font load is safe.

## 5. Build order

1. `git mv` 2025 into `src/legacy2025/`, add `Legacy2025App`, scoped CSS, `RootRouter`, `_redirects`, `vercel.json`. Check `/2025` in the browser before going on.
2. `config.ts`, `types.ts`, `engine/*` and `engine.test.ts`. Get the tests green.
3. Renderer, particles, audio; `StageScreen` playable with keyboard/mouse.
4. Transport + `useHostSession` + Lobby + `ControllerApp`.
5. Stage clear flow, Family Finale, Vault Reveal, persistence, Dev toolbar.
6. Proof commands, browser checks, update `CLAUDE.md`.

## 6. Non-goals (pass 1)

No backend, accounts, or TURN server. No image or audio asset files for 2026. No background music track. No saved mid-stage peg state. No changes to 2025 gameplay. No link to `/2025` from the 2026 screens. No deployment.

## 7. Risks that stay

- **PeerJS public broker and NAT.** The free broker can be slow or down, and with no TURN server two devices on different or strict networks may fail to connect. On one home Wi-Fi it normally works. Fallback that always works: laptop keyboard/mouse. Pass 2 option: swap transport.
- **Casting lag.** Chrome tab casting adds about 0.2–0.5 s of video delay and can drop to 30 fps. Aiming is turn-based so it is fine; catching is the part that suffers. Catcher speed and mouth width are in config. HDMI is the better choice.
- **Sound needs one click on the TV laptop** (D18).
- **Room code after a fast TV reload.** If the broker still holds the old id after 3 retries (about 5 s), the code changes and phones must re-scan. The HUD tag and Lobby show the new code.
- **The lock code is readable in the JS bundle** (D14).
- **Balance** (stage length, difficulty) is a first guess until a person plays it; all numbers are in `config.ts`.
- **Phone sleep** drops the link; the phone reconnects on wake (D16, D19).

## 8. Acceptance criteria

1. `/2025` boots the unchanged 2025 game; its saved state from before the move still loads; sprites and audio load.
2. `/` shows intro → lobby with a locally drawn QR code, a 4-letter room code, live badges, and both start buttons. No link to `/2025`.
3. `/join`, `/join/ABCD` and `/join?room=ABCD` show the controller. A deep reload of `/2025` and `/join/ABCD` works on `vite preview` and has matching rewrite rules for Netlify and Vercel.
4. Laptop only: mouse/arrow aim with dotted preview (arc + first bounce), click/Space fires, Space/click in flight triggers the mid-air move once, `A`/`D` nudge the catcher, `M` mutes.
5. With two controller tabs open in the same browser (one per player): role pick shows on the TV badge; the phone's aim slider turns the cannon; FIRE shoots; the in-flight button triggers the move; the catcher pad moves the catcher; cheer buttons show bursts and fill the hype meter; a full meter gives a ball.
6. Three different stages with their own layout, look, specials and catcher; stage 3 has the boss core. Each cleared stage marks one tumbler.
7. Running out of balls gives +5 balls and never loses unlocks. A stuck ball is freed within about 1.5 s.
8. The last-Vault-peg approach triggers slow-mo + zoom + drumroll.
9. Family Finale: 4 config questions, answerable on TV and phones, wrong answers do not block.
10. Vault Reveal shows the 4 characters from `config.ts` one by one with confetti and fanfare.
11. A reload on any screen keeps unlocked tumblers (`operation-unlock-2026-state`); 2025 keys are untouched.
12. Dev toolbar opens with `?debug=1` and `Shift+D`, and its jumps, mock phone link and reset all work.
13. `npm run build`, `npm run lint` and `npx vitest run` pass. `/` has zero console errors in the browser (this includes no favicon 404).
14. One phone alone: with only a Maddy controller tab joined, that tab gets the Shooter pad on stage 1 and can aim and fire; the catcher auto-glides. With both tabs joined and one then closed, within about 5 s the other tab gets the Shooter pad for the next shot.
15. A TV reload keeps the room code, and an open controller tab re-joins by itself and gets its role back without a tap.
16. Stage clear and quiz fun-fact cards move on by themselves; a player phone can skip them.

## 9. Verification

Proof commands (run from the repo root):

```
npm run build          # tsc -b && vite build → exit 0
npm run lint           # exit 0
npx vitest run         # all tests pass
```

`engine/engine.test.ts` (headless, seeded random, Node environment):
- 3,000 random shots per stage: no ball ever has a non-finite position or velocity, none leaves the board except through the bottom, and every shot ends in under 25 simulated seconds.
- A random-aim bot with the forgiveness rules on clears each of the 3 stages, stage 3 by boss HP (proves "never hard-stuck").
- A ball pinned in a hand-made 3-peg pocket is freed by the anti-stuck rule within 2 s. A ball resting in a hand-made pocket of two segments (no peg) is also freed.
- Stage 3: a ball held against the boss core for 1 s removes at most 3 HP (cooldown works); the core is never popped.
- A springboard hit from above boosts the ball upward; a hit from below does not pass through and is not boosted.
- A ball moving up through the catcher mouth is not caught; a ball moving down is.
- The mid-air move is accepted once and rejected the second time in one shot; the flip on a ball with `vx = 0` still gets sideways speed.
- Slow-mo and clutch together: `timeScale` is the minimum, and each ends after its real-time length.
- End-of-shot order: a last ball that lights the last Vault peg wins the stage and does not trigger a refill.
- Effective roles: the D10 table, for the 3 presence cases, on each stage.

`state/progress.test.ts` (in-memory Storage): a corrupt or old-version value loads as a fresh state; unlocks and `screen` survive a save/load round trip.

`net/protocol.test.ts` (pure envelope filter function): wrong `room`, wrong `v`, own-side `dir`, and a `to` for another client are all dropped; non-finite `angle`/`x` are dropped.

Browser checks (Vite dev server, built-in browser, two tabs):
- `/2025`: menu shows, start Maddy's game, the maze draws and the player moves, no console errors; with a pre-seeded `operation-unlock-state` value the saved progress shows.
- `/`: intro, lobby, QR drawn; start on laptop; play a shot; console is clean.
- `/join/<ROOM>` in a second and third tab (BroadcastChannel): each control in criterion 5; then criteria 14, 15 and 16.
- The same with `?transport=peer` in both tabs to prove the PeerJS path end to end (needs internet).
- Dev toolbar jump to each screen; finish Finale and Reveal; reload and confirm tumblers persist.
- `npm run preview`: direct load of `/2025` and `/join/ABCD` returns the app.
- Not covered by these checks: two real phones on home Wi-Fi, iOS Safari, and a real Chromecast. The author must try those before Christmas.
