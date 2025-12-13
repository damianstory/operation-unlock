# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Operation Unlock is a browser-based Christmas gift experience—two Pac-Man-style mini-games plus a bird call quiz that together reveal a 4-digit lock combination. Two players (Maddy and Austin) each complete their themed maze game to unlock their portion of the code, then a bonus round involving bird call identification reveals the final sequence.

## Technology Stack

- **Framework:** React 18+ with TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS + CSS Modules
- **Audio:** Howler.js
- **State:** React Context + localStorage (no backend)
- **Hosting:** Netlify or Vercel at OperationUnlock.ca

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build locally
```

## Architecture

### Game Flow
The app progresses through screens: `init` → `menu` → `instructions` → `game` → `victory`/`defeat` → `bonus` → `final`

State is managed via `GameContext` and persisted to localStorage under key `operation-unlock-state`.

### Two Player Games
- **Maddy's Game:** Gerald the Guinea Pig collects carrots, avoids cat and dog (2 enemies)
- **Austin's Game:** Professor Protein (gorilla) collects protein shakes, avoids zookeepers (3 enemies, faster)

Both use the same 21x21 maze layout but different theming. Turn-taking logic alternates players on win or loss.

### Key Configuration
All tunable game parameters live in `src/data/gameConfig.ts`:
- Lock code digits (update `CONFIG.code` when real combination is known)
- Collectible count, enemy speeds, power-up duration
- Timing for animations and transitions

### Game Loop
Uses `requestAnimationFrame` with canvas-based rendering for the maze game. Enemy AI uses simple chase/flee pathfinding based on Euclidean distance.

### Bonus Round
5 bird call audio questions (Cardinal, Chickadee, Common Loon, White-throated Sparrow, Red-winged Blackbird). All 5 must be answered correctly; any wrong answer restarts.

## Design Guidelines

- **Aesthetic:** "Arcade Christmas"—dark backgrounds, warm Christmas palette (deep reds, forest greens, cream whites), chunky pixel art
- **Typography:** Press Start 2P for titles/buttons, VT323 for body text
- **Effects:** CRT glow on text, optional scanlines
- **Characters:** Main characters (Gerald, Professor Protein) are smooth cartoon; enemies and collectibles are pixelated

See `docs/DESIGN_SPECS.md` for full color palette and component specifications.

## Assets Required

Sprites and audio must be sourced/created:
- Character sprites (4 directional frames each)
- Collectible and power-up sprites (pixelated style)
- Chiptune background music and SFX
- 5 bird call audio clips (~3s each) from Cornell Lab's Macaulay Library
