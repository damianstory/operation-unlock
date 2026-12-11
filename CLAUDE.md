# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Operation Unlock is a yearly browser-based Christmas gift game for Austin and Maddy. Beating it reveals a lock combination that opens a real present. One static site holds two editions:

| URL | What | Code |
|---|---|---|
| `/` | **2026** — TV / host screen. Four skill mini-games (basketball, boba, protein, guinea pig), then a bird-call final round, then the vault reveal. | `src/game2026/host/` |
| `/join`, `/join/CODE`, `/join?room=CODE` | **2026** phone controller (no game board; big touch pads). | `src/game2026/controller/` |
| `/2025` | **2025** — the Pac-Man-style mini-games and bird quiz. Kept as it shipped. | `src/legacy2025/` |

`src/RootRouter.tsx` + `src/route.ts` are a tiny path router (no router library). Each app is a lazy chunk. `public/_redirects` (Netlify) and `vercel.json` (Vercel) send every path to `index.html`.

## Technology Stack

- **Framework:** React 18 + TypeScript (strict), Vite
- **Styling:** Tailwind (2025) + scoped plain CSS (`src/game2026/game2026.css`, root classes `.ou26-root` / `.ou26c-root`; 2025 lives under `.legacy2025-root`)
- **2026 game:** HTML5 Canvas 2D mini-games, bespoke Nano Banana 3 cel-shaded sprites & parallax layers + Omni 1.2 Flash 48-frame scrubbed Vault Reveal (`public/art2026/`, built via `npm run art:gen`), Web Audio synth (plus the 5 bird calls in `public/audio/birds`), `peerjs` + `BroadcastChannel` for phones, `qrcode` for the lobby QR
- **2025 game:** Howler.js audio, sprites in `public/`
- **State:** localStorage only, no backend. 2026 key: `operation-unlock-2026-state`. 2025 keys: `operation-unlock-state`, `operation-unlock-init-seen`, `operation-unlock-muted`.
- **Hosting:** static site at operationunlock.ca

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
npm run verify:visual # Headless Chrome screenshot + contact-sheet check (.cache/visual-check/)
```

## 2026 Architecture (`src/game2026/`)

**The game:** rounds go Austin, Maddy, Austin, Maddy, then a family member. Each mini-game has one clear goal, needs skill, and can be lost (then it restarts from zero; each retry is a little easier). Each win cracks one code tumbler.

| Round | Screen | Game | Star | Controls | Win / lose |
|---|---|---|---|---|---|
| 1 | `game1` | BUZZER BEATER (`minigames/Hoops.ts`) | Austin | slider = shot power, button = shoot | 25 points before the 90 s buzzer |
| 2 | `game2` | BOBA RUSH (`minigames/Boba.ts`) | Maddy | slider = move the cup | serve 8 customers / lose 3 shop stars |
| 3 | `game3` | PROTEIN INVADERS (`minigames/Protein.ts`) | Austin | slider = move, hold button = fire | 2 waves + pizza boss / 3 hearts, or junk food reaches the line |
| 4 | `game4` | WHEEK-LYMPICS (`minigames/Guinea.ts`) | Maddy | two buttons: up / down between 3 levels | finish with judges' 9.0 / 3 crashes or a low score |
| 5 | `birds` | OPERATION BIRD CALL (`host/screens/BirdRound.tsx`) | "Agent" in `CONFIG.birds.agent` | pick 1 of 4 | name 5 bird calls / 3 wrong answers restarts the round |

- **`config.ts` is the one file to tune:** lock code (`CONFIG.code`), each game's difficulty, what happens after a fail (`CONFIG.forgiveness`), the bird round (agent name, clips, decoys).
- **`minigames/`** — pure TypeScript, no React. `MiniGame.ts` is the base class (lives, input, sounds, particles, retry pacing). `registry.ts` holds the order, the how-to card text and the phone pad for each game. `roles.ts` says which phone holds the controller. Tested by `minigames.test.ts` (every game can be lost by doing nothing and won by a simple scripted player).
- **The TV is the only authority.** The whole game runs in the TV tab. Phones send intent (`move`, `action`, `cheer`, `quizAnswer`, `advance`); the TV sends a small `stateSync` snapshot (`PublicState` in `types.ts`) that phones draw their pad from.
- **`host/`** — `HostApp.tsx` (screen flow, progress, cheers, hype), `useHostSession.ts` (room code, roster, presence), `screens/` (Intro, Lobby, MiniGameScreen, BirdRound, VaultReveal), `DevToolbar.tsx`. `MiniGameScreen` runs any mini-game: how-to card, 3-2-1, play, win card or try-again card.
- **`controller/`** — `ControllerApp.tsx` (link, join, reconnect) and `pads.tsx` (role picker, game pad, cheer pad, quiz pad). The game pad is built from the game's `PadSpec`: a slide track and/or one or two buttons.
- **`net/`** — `transport.ts` (the `ControllerTransport` interfaces and message types), `protocol.ts` (envelope filter + input checks), `broadcastTransport.ts`, `peerTransport.ts`, `createTransport.ts` (TV listens on both; a phone races both). Swap in another transport in `createTransport.ts`.
- **`render/`** — `particles.ts`, `theatre.ts` (the curtain frame drawn over every game). **`audio/sfx.ts`** — every sound, synthesized.
- The family's cheer buttons fill a hype meter: full = +1 life (more clock in basketball).
- Screen order: `intro` → `lobby` → `game1` → `game2` → `game3` → `game4` → `birds` → `reveal`. A win and the next screen are saved the moment a round is won (`operation-unlock-2026-state`).
- **Dev toolbar:** `?debug=1` or `Shift + D` on the TV: jump to any round, open a mock phone tab, reset progress, `K` = win the current game. `Shift + N` wins the current game without the toolbar (emergency skip). `?transport=bc|peer` forces one transport.
- Controls on the laptop: ← → or mouse to move, Space or click for the button, ↑ ↓ in the guinea pig game, 1 – 4 and R (replay) in the bird round, M mute.
- History: the first 2026 pass was a Peggle-style peg game. It was replaced because it felt too random and too short.

## 2025 Architecture (`src/legacy2025/`)

Do not change gameplay here; it is last year's game, preserved.

- Flow: `init` → `menu` → `instructions` → `game` → `victory`/`defeat` → `finalBoss` → `final`, managed by `context/GameContext.tsx`.
- **Maddy's Game:** Gerald the Guinea Pig collects carrots, avoids cat and dog. **Austin's Game:** Professor Protein collects protein shakes, avoids zookeepers. Same 21x21 maze, different theming.
- Tunables: `data/gameConfig.ts`. Bonus round: 5 bird calls in `data/birdQuestions.ts`.
- Look: "Arcade Christmas", Press Start 2P + VT323. See `docs/DESIGN_SPECS.md`.

## 2026 Design Guidelines

- **Look:** "Tactile Arcade Stage": red velvet curtains, gold frame, Christmas lights, 16:9. Fonts: Lilita One (display), Nunito (body).
- **People:** Austin (16): basketball, protein shakes, gaming. Maddy (13): guinea pigs, boba tea, gymnastics.
- **Risk is on purpose:** every round can be lost. Do not remove that. The family is never stuck for long because each retry gets a little easier.
