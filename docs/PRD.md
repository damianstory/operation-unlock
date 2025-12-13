# Operation Unlock - Product Requirements Document

## Executive Summary

**Operation Unlock** is a browser-based Christmas gift experience that combines two Pac-Man-style mini-games with a family trivia challenge to reveal a 4-digit lock combination. The experience is designed for two players (Maddy, age 12, and Austin, age 15) to complete together on Christmas morning, with family members watching and participating in the final bonus round.

### The Physical Setup
- A locked bag containing collectible coins (a shared cash gift)
- A card directing players to visit OperationUnlock.ca
- Players complete their missions to reveal code digits
- The bonus round involves a family member (their aunt) to unlock the final sequence

---

## Product Vision

### The Magic Moment
On Christmas morning, after opening smaller gifts, the kids discover a mysterious locked bag. A card attached reads: *"To unlock this gift, visit OperationUnlock.ca and complete the mission."*

The website builds suspense with a dramatic initialization sequence before launching into arcade-style games that feel like a genuine Christmas adventure—not just a digital card.

### Target Audience
- **Primary Players:** Maddy (12, Grade 7) and Austin (15, Grade 10)
- **Secondary Participant:** Aunt (bird enthusiast, completes bonus round)
- **Observers:** Parents and extended family watching the fun unfold

### Core Experience Goals
1. Create anticipation and excitement through theatrical presentation
2. Deliver fun, appropriately challenging gameplay for both age groups
3. Involve the whole family through the bonus round
4. Reveal the lock combination in a memorable, dramatic way

---

## User Journey

### Phase 1: Discovery & Initialization
1. Players scan/visit OperationUnlock.ca
2. Dramatic "initialization sequence" plays (fake system boot, agent detection)
3. Main menu appears with "OPERATION UNLOCK" title and player selection

### Phase 2: Gameplay Loop
1. Player selects their name (Maddy or Austin)
2. Brief instruction screen explains controls and objectives
3. Player completes their Pac-Man-style maze game
4. **On Win:** Dramatic reveal of their 2 code digits, return to main menu with "Mission Complete" status
5. **On Loss:** "Mission Failed" screen, automatic switch to other player's game (if incomplete)

### Phase 3: Turn-Taking Logic
- Games alternate on any completion (win or loss)
- If both games are incomplete: Always switch to the other player
- If one game is complete: Only the incomplete game is available
- Same player cannot play twice in a row until one game is complete

### Phase 4: Bonus Round
1. Unlocks only after both Maddy and Austin complete their games
2. Bird call identification quiz (5 questions, multiple choice)
3. Must get all 5 correct; any wrong answer restarts
4. Aunt's expertise is needed (kids won't know the bird calls)

### Phase 5: Final Reveal
1. Screen fades to black
2. Slot-machine-style number reveal (digits spin, then lock in one by one)
3. Final screen shows complete code with "Operation Complete 🤝💰"
4. Players use code to unlock the physical bag

---

## Feature Specifications

### 1. Landing Page & Initialization Sequence

**Initialization Sequence (plays once on first visit)**
- Dark screen, retro terminal-style text appearing line by line
- Sample sequence:
  ```
  INITIALIZING OPERATION UNLOCK...
  SCANNING FOR AGENTS...
  AGENT MADDY DETECTED ✓
  AGENT AUSTIN DETECTED ✓
  MISSION PARAMETERS LOADED...
  STANDBY FOR BRIEFING...
  ```
- Duration: ~8-10 seconds
- Ends with dramatic transition to main menu

**Main Menu (Hero Screen)**
- Title: "OPERATION UNLOCK" in retro arcade styling
- Two large buttons: "MADDY" and "AUSTIN"
- Buttons show status:
  - **Not started:** Button is active, ready to play
  - **Complete:** "MISSION COMPLETE" badge with revealed digits displayed, smaller "Play Again" option
- Bonus round button appears (grayed out) once both games are complete

### 2. Maddy's Game: Gerald the Guinea Pig

**Character & Theme**
- Protagonist: Gerald the Guinea Pig (smooth cartoon style)
- Collectibles: Carrots (75 total, pixelated style)
- Power-ups: Mega Carrots (4 total, placed in corners)
- Enemies: Cat and Dog (2 enemies, pixelated style)

**Narrative Introduction**
- "Agent Maddy, your mission: Guide Gerald the Guinea Pig through the maze!"
- "Collect all the carrots while avoiding the cat and dog."
- "Grab the Mega Carrots to scare them away!"
- Controls: Arrow keys to move

**Gameplay Parameters**
- Target completion time: 90-120 seconds
- Collectibles: 75 carrots (configurable for tuning)
- Power-ups: 4 mega carrots (one in each corner)
- Power-up effect: Enemies flee to opposite side of maze for 5 seconds
- Enemies: 2 (cat, dog) - chase player at varying speeds
- Lives: 3
- Difficulty progression: Enemies speed up as more carrots are collected

**Win Condition**
- Collect all 75 carrots
- Remaining lives don't matter for victory

**Loss Condition**
- Lose all 3 lives (contact with enemy = lose 1 life)

### 3. Austin's Game: Professor Protein

**Character & Theme**
- Protagonist: Professor Protein the Gorilla (smooth cartoon style)
- Collectibles: Protein Shakes (75 total, pixelated style)
- Power-ups: Mega Shakes (4 total, placed in corners)
- Enemies: Zookeepers (3 enemies, pixelated style)

**Narrative Introduction**
- "Agent Austin, your mission: Professor Protein has escaped the zoo!"
- "Fuel up by collecting protein shakes before the zookeepers catch you."
- "Grab the Mega Shakes to send them running!"
- Controls: Arrow keys to move

**Gameplay Parameters**
- Target completion time: 90-120 seconds
- Collectibles: 75 protein shakes (configurable for tuning)
- Power-ups: 4 mega shakes (one in each corner)
- Power-up effect: Enemies flee to opposite side of maze for 5 seconds
- Enemies: 3 zookeepers - chase player at varying speeds (FASTER than Maddy's enemies)
- Lives: 3
- Difficulty progression: Enemies speed up as more shakes are collected

**Difficulty Difference from Maddy**
- 3 enemies vs. 2 enemies
- Base enemy speed is higher
- Austin is older (15) and games more frequently

### 4. Shared Game Mechanics

**Maze**
- Single maze layout used for both games (different visual theming)
- Size appropriate for 90-120 second completion
- Multiple pathways, dead ends, and strategic routes
- Corners contain power-ups

**Controls**
- Arrow keys only (Up, Down, Left, Right)
- No pause functionality

**Enemy AI**
- All enemies use "chase" behavior (pathfind toward player)
- Different speeds for variety (one slower, one medium, one faster for Austin)
- Random spawn positions at game start (not fixed locations)
- After power-up: Flee to opposite side of maze from player
- After power-up expires: Resume chasing

**HUD Elements**
- Lives indicator: 3 small character icons (guinea pig or gorilla)
- Progress counter: "32/75" style display
- Minimal design—no score, no timer visible to player

**Audio**
- Background: Mario-style retro chiptune music
- Chomping/gulping sound on collectible pickup
- Different sound for power-up pickup
- Triumphant jingle on win
- Sad trombone on death/game over

### 5. Victory & Defeat Screens

**Victory Screen (Mission Complete)**
1. Confetti animation
2. Fade to black
3. Retro-style text appears: "Great work, [Name]!"
4. "It's important you write these down. You'll need these numbers."
5. Two digits revealed dramatically
6. Return to main menu button

**Defeat Screen (Mission Failed)**
1. "MISSION FAILED" text
2. Brief pause (~2 seconds)
3. Automatic transition to other player's game (if incomplete)
4. If other game is complete, shows "Try Again" for same game

### 6. Bonus Round: Bird Call Challenge

**Unlock Condition**
- Both Maddy and Austin must have "Mission Complete" status

**Instructions Screen**
- "Final Mission: Identify the Bird Call"
- "Listen to each bird call and select the correct species."
- "Get all 5 correct to unlock the final code."
- "One wrong answer and you start over."
- "Start" button to begin

**Question Format**
- Audio plays automatically when question loads
- Bird call plays once (3 seconds or less), does not loop
- "Replay" button available
- 4 multiple choice options displayed as buttons
- Immediate feedback on selection (correct/incorrect)

**Birds (Correct Answers)**
1. Cardinal
2. Chickadee
3. Common Loon
4. White-throated Sparrow
5. Red-winged Blackbird

**Additional Birds (Wrong Answer Options)**
- Blue Jay
- Robin
- Mourning Dove
- Canada Goose
- Crow
- Goldfinch
- Great Horned Owl

All birds are native to Eastern Canada/Ontario.

**Question Generation**
- All 5 questions asked every time
- Order is randomized on each attempt
- Each question has 1 correct answer + 3 random wrong answers
- Wrong answers can include other "correct" birds that aren't the answer for that question

**Pass/Fail Logic**
- Correct answer: Proceed to next question
- Wrong answer: "Incorrect!" message, restart from question 1
- All 5 correct: Proceed to final reveal

**Audio Source**
- Cornell Lab's Macaulay Library (royalty-free bird recordings)
- Short clips (~3 seconds each)

### 7. Final Code Reveal

**Sequence**
1. Screen fades to black
2. Large retro-style text: "OPERATION COMPLETE"
3. Slot machine animation: Each digit spins through random numbers
4. Digits lock in one by one (left to right), ~2 seconds per digit
5. Final display shows all 4 digits
6. Below the code: "🤝💰"
7. Screen remains static (no further navigation needed)

**Code Configuration**
- Placeholder: 1111
- Easy to change in codebase when actual lock combination is known
- Maddy's digits: First 2
- Austin's digits: Last 2
- Order determined by bonus round reveal

---

## Persistence & State Management

**Technology**
- Browser localStorage (no backend required)
- Single device expected (laptop cast to TV)

**Stored State**
- Maddy: complete/incomplete, revealed digits (if complete)
- Austin: complete/incomplete, revealed digits (if complete)
- Bonus: complete/incomplete

**Behavior**
- State persists across browser refresh
- Closing and reopening maintains progress
- No cross-device sync (not required for use case)

**Reset**
- No explicit reset button for players
- Developer can clear localStorage for testing

---

## Non-Functional Requirements

### Performance
- Instant load after initial assets cached
- Smooth 60fps gameplay
- No lag on arrow key input

### Browser Support
- Primary: Chrome (latest) on laptop
- Secondary: Safari, Firefox
- Mobile: Not required (card will direct to laptop)

### Accessibility
- High contrast visuals
- Clear, readable text
- Audio not required for gameplay (visual cues sufficient)

### Hosting
- Domain: OperationUnlock.ca
- Static hosting (GitHub Pages, Netlify, or similar)
- SSL required (https)

---

## Success Criteria

1. **Completion:** Both kids successfully complete their games
2. **Engagement:** Family is entertained and engaged throughout
3. **Clarity:** Code is clearly revealed and understood
4. **Timing:** Full experience takes 10-20 minutes
5. **Reliability:** No crashes or bugs during Christmas morning play

---

## Open Items & Configurables

| Item | Default Value | Notes |
|------|---------------|-------|
| Lock code | 1111 | Update when physical lock is opened |
| Maddy's digits | 1, 1 | First two digits |
| Austin's digits | 1, 1 | Last two digits |
| Collectible count | 75 | Tune based on testing |
| Enemy speed (Maddy) | TBD | Tune based on testing |
| Enemy speed (Austin) | TBD | Faster than Maddy |
| Power-up duration | 5 seconds | |

---

## Document History

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 1.0 | December 2024 | Claude | Initial PRD based on brainstorming session |
