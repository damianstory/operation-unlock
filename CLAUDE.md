# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Operation Unlock is a yearly browser-based Christmas gift game for Austin and Madi. The 2026 game ends with a scrambled word pointing to the Christmas surprise. The 2025 game ends with a lock combination. One static site holds two editions:

| URL | What | Code |
|---|---|---|
| `/` | **2026** — TV / host screen. Four skill games, Homework Havoc, Operation Bird Call and a shared vault opening. | `src/game2026/host/` |
| `/join`, `/join/CODE`, `/join?room=CODE` | **2026** phone controller (no game board; big touch pads). | `src/game2026/controller/` |
| `/2025` | **2025** — the Pac-Man-style mini-games and bird quiz. Kept as it shipped. | `src/legacy2025/` |

`src/RootRouter.tsx` + `src/route.ts` are a tiny path router (no router library). Each app is a lazy chunk. Vercel serves the game routes through `index.html` and reserves `/api/relay` for phone connections.

## Technology Stack

- **Framework:** React 18 + TypeScript (strict), Vite
- **Styling:** Tailwind (2025) + scoped plain CSS (`src/game2026/game2026.css`, root classes `.ou26-root` / `.ou26c-root`; 2025 lives under `.legacy2025-root`)
- **2026 game:** HTML5 Canvas 2D mini-games, bespoke Nano Banana 3 cel-shaded sprites & parallax layers + Omni 1.2 Flash 24 fps vault video with an animated brass dial (`public/art2026/`), music, voice and Web Audio effects (plus [12 field recordings and 24 bird illustrations](docs/2026-BIRDS.md)), `peerjs` + `BroadcastChannel` for phones, `qrcode` for the lobby QR
- **2025 game:** Howler.js audio, sprites in `public/`
- Game saves stay in localStorage. The 2026 key is `operation-unlock-2026-state`. The 2025 keys are `operation-unlock-state`, `operation-unlock-init-seen`, `operation-unlock-muted`.
- Vercel serves the static games and a WebSocket relay at youcanjustdothings.ca. See the [relay rehearsal](docs/2026-REHEARSAL.md#phone-relay-check).

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Start development server
npm run build        # Typecheck (tsc -b) + build for production
npm run lint         # ESLint (src/legacy2025 is ignored on purpose)
npx vitest run       # Mini-game, protocol and save tests (2026)
npm run preview      # Preview production build locally
npm run art:gen      # Regenerate 2026 art via Nano Banana 3 + Omni 1.2 Flash (--only / --force)
npm run audio:gen    # Regenerate Lyria 3.5 music + Gemini 3.8 Flash TTS announcer lines
npm run verify:visual # After build. Chrome walkthrough, controller scenarios, startup and masked contact sheet
```

## 2026 Architecture (`src/game2026/`)

Follow [the active roadmap](docs/2026-ROADMAP.md). Keep both surprise rounds off the lobby. The four skill games each open a lock. Each skill game and Homework Havoc allows two tries. A second failure sends the team back to game 1. Bird Call has its own unlimited retries. See [Christmas rehearsal](docs/2026-REHEARSAL.md) for physical checks.

All Blender rendering, including previews, must run on a verified Google Colab L4 using Cycles with OptiX. See [art-source](art-source/README.md). The site uses the illustrated lock with browser animation.

| Round | Screen | Game | Star | Controls | Win / lose |
|---|---|---|---|---|---|
| 1 | `game1` | BUZZER BEATER (`minigames/Hoops.ts`) | Austin | slider = shot power, button = shoot | 20 points in 35 s, up to two 5 s extensions |
| 2 | `game2` | BOBA RUSH (`minigames/Boba.ts`) | Madi | slider = move the cup | serve 9 customers / lose 3 shop stars |
| 3 | `game3` | PROTEIN INVADERS (`minigames/Protein.ts`) | Austin | slider = move, hold button = fire | 3 waves + pizza boss / 3 hearts, or junk food reaches the line |
| 4 | `game4` | Cody’s Rally · Guinea-lympics volleyball (`minigames/Guinea.ts`) | Madi | slide Gerald onto the ring, tap BUMP! (on a touch-only host, slide left side and tap right side) | return 12 volleyballs to Cody before losing 3 hearts |
| 5 | `homework` | HOMEWORK HAVOC (`host/screens/HomeworkRound.tsx`) | Austin and Madi | choose or type on either player phone or the laptop | 8 questions, 3 hearts, 10 s each and 25 s to spell |
| 6 | `birds` | OPERATION BIRD CALL (`host/screens/BirdRound.tsx`) | "Agent" in `CONFIG.birds.agent` | pick 1 of 4 | 3 by sound, 3 by sight / 3 strikes restart only the birds |
| Finale | `reveal` | `host/screens/VaultReveal.tsx` | Both | hold both keys, one shared key, Space or the TV dial | hold 1.5 s, then type or tap the seven letters and check the answer |

- **`config.ts`** sets difficulty, forgiveness and bird pools. **`state/clues.ts`** owns the seven letters, their drop order and the final scramble. Each of the first five wins awards one letter. Bird Call awards two. Team wipeouts keep the same schedule. Only a fresh mission starts a new one.
- **`minigames/`** — pure TypeScript, no React. `MiniGame.ts` is the base class (lives, input, sounds, particles, retry pacing). `registry.ts` holds the order, the how-to card text and the phone pad for each game. `roles.ts` says which phone holds the controller. Tested by `minigames.test.ts` (every game can be lost by doing nothing and won by a simple scripted player).
- **The TV is the only authority.** The whole game runs in the TV tab. Phones send intent (`move`, `action`, `cheer`, `assist`, `quizAnswer`, `quizText`, `advance`, `vaultKey`, `vaultGuess`, `vaultShuffle`). The TV sends a small `stateSync` snapshot (`PublicState` in `types.ts`) that phones draw their pad from. The TV and player phones share one scramble and keep separate drafts.
- **`host/`** — `HostApp.tsx` (screen flow, progress, cheers, hype), `useHostSession.ts` (room code, roster, presence), `screens/` (Intro, Lobby, MiniGameScreen, HomeworkRound, BirdRound, VaultReveal), `DevToolbar.tsx`. `MiniGameScreen` runs any mini-game: how-to card, 3-2-1, play, win card or try-again card.
- **`controller/`** — `ControllerApp.tsx` (link, join, reconnect) and `pads.tsx` (role picker, game pad, cheers, sibling assist, quizzes, vault keys). The game pad is built from the game's `PadSpec`: a slide track and/or one or two buttons.
- **`net/`** — `createTransport.ts` combines BroadcastChannel, direct PeerJS and a same-origin WebSocket relay. The phone keeps the first link that delivers TV state. Use `?transport=relay` to isolate the hosted fallback.
- `render/` holds the illustrated stages, particles and progressive art loading. `VaultReveal.tsx` warms the movie during Birds and synchronizes the dial and audio to playback. `audio/sfx.ts` synthesizes effects. `audio/soundtrack.ts` manages the music and announcer.
- Sibling assists share the crowd's hype meter. Rewards have limits per game. No gameplay bonuses before play or during the secret rounds.
- Screen order: `intro` → `lobby` → `game1` → `game2` → `game3` → `game4` → `homework` → `birds` → `reveal`. A win and the next screen are saved the moment a round is won (`operation-unlock-2026-state`).
- **Dev toolbar:** `?debug=1` or `Shift + D` on the TV: jump to any round, open a mock phone tab, reset progress, `K` = win the current game. `Shift + N` wins the current game without the toolbar (emergency skip). `?transport=bc|peer` forces one transport.
- Controls on the laptop: ← → or mouse to move, Space or click for the button, A–D or 1–4 for options, R to replay birds, J for the join ticket during play, M for mute. Hold Space or the brass dial to open the vault. In the puzzle, M types a letter and Enter checks the answer.
- History: the first 2026 pass was a Peggle-style peg game. It was replaced because it felt too random and too short.

## 2025 Architecture (`src/legacy2025/`)

Do not change gameplay here; it is last year's game, preserved.

- Flow: `init` → `menu` → `instructions` → `game` → `victory`/`defeat` → `finalBoss` → `final`, managed by `context/GameContext.tsx`.
- **Madi's Game:** Gerald the Guinea Pig collects carrots, avoids cat and dog. **Austin's Game:** Professor Protein collects protein shakes, avoids zookeepers. Same 21x21 maze, different theming.
- Tunables: `data/gameConfig.ts`. Bonus round: 5 bird calls in `data/birdQuestions.ts`.
- Look: "Arcade Christmas", Press Start 2P + VT323. See `docs/DESIGN_SPECS.md`.

## 2026 Design Guidelines

- Use the full 16:9 stage. Keep the action clear and instructions readable across a living room. Use Lilita One for display type and Nunito for body copy.
- **People:** Austin (16): basketball, protein shakes, gaming. Madi (13): guinea pigs, boba tea, volleyball.
- Keep the two-try rule and the per-game reward caps. Rehearse changes solo and with help.
