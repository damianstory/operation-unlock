# Operation Unlock - Design Specifications

## Design Philosophy

### Core Aesthetic: Arcade Christmas
This game blends two visual worlds: the authentic look of 1980s arcade cabinets and a festive Christmas palette. The result should feel like stepping into a dimly lit arcade on Christmas Eve—glowing screens, pixelated nostalgia, and holiday warmth.

**What we ARE going for:**
- Dark, moody backgrounds that make colors pop (like arcade cabinet screens in dim rooms)
- Limited, intentional color palette (authentic 8-bit constraint feel)
- Chunky pixel art for game elements with smooth cartoon heroes
- Warm Christmas colors (deep reds, forest greens, cream whites) instead of neon
- CRT-inspired glow effects and scanline textures
- Typography that looks hand-crafted for arcade cabinets

**What we are AVOIDING:**
- Generic AI aesthetic (purple/pink gradients, glass morphism)
- Overly polished, corporate look
- Neon synthwave colors (cyan, magenta, electric blue)
- Clean minimalism—we want texture and warmth
- Inter, Roboto, or any generic sans-serif fonts

---

## Color System

### Primary Palette: Arcade Christmas

```css
:root {
  /* Deep Background - The arcade darkness */
  --bg-primary: #0D0D0D;        /* Near black, like an unlit arcade */
  --bg-secondary: #1A1A1A;      /* Slightly lighter for depth */
  --bg-surface: #242424;        /* Card/panel backgrounds */

  /* Christmas Reds - Warm, not neon */
  --red-deep: #8B1E1E;          /* Deep cranberry */
  --red-primary: #C41E3A;       /* Cardinal red (classic arcade) */
  --red-bright: #E63946;        /* Bright holly red */
  --red-glow: rgba(196, 30, 58, 0.4);  /* For glow effects */

  /* Christmas Greens - Forest, not lime */
  --green-deep: #1B4332;        /* Deep pine */
  --green-primary: #2D6A4F;     /* Forest green */
  --green-bright: #40916C;      /* Fresh evergreen */
  --green-glow: rgba(64, 145, 108, 0.4);

  /* Warm Whites & Creams - Holiday warmth */
  --white-pure: #FFFEF5;        /* Slightly warm white */
  --white-cream: #F5F0E6;       /* Cream (like old CRT whites) */
  --white-dim: #C9C5B8;         /* Aged paper, low emphasis */

  /* Accent: Gold - Gift ribbon energy */
  --gold-deep: #B8860B;         /* Dark gold */
  --gold-primary: #DAA520;      /* Goldenrod */
  --gold-bright: #FFD700;       /* Bright gold for highlights */
  --gold-glow: rgba(218, 165, 32, 0.4);

  /* Game-Specific: Maddy's Theme */
  --carrot-orange: #E67E22;     /* Carrot collectibles */
  --guinea-pig-brown: #8B7355;  /* Gerald's fur */

  /* Game-Specific: Austin's Theme */
  --shake-purple: #6B4BA3;      /* Protein shake */
  --gorilla-gray: #4A4A4A;      /* Professor Protein */
}
```

### Color Usage Guidelines

| Element | Color | Notes |
|---------|-------|-------|
| Page background | `--bg-primary` | Always dark, arcade feel |
| Cards/Panels | `--bg-surface` | Subtle elevation |
| Primary text | `--white-cream` | Never pure white—too harsh |
| Secondary text | `--white-dim` | Subdued information |
| Primary buttons | `--red-primary` | Main CTAs |
| Button hover | `--red-bright` | Energetic feedback |
| Success states | `--green-bright` | Mission complete |
| Gold accents | `--gold-primary` | Special emphasis, numbers |
| Glows & highlights | Use `-glow` variants | Soft, not overpowering |

---

## Typography

### Font Stack

**Primary Display Font:** Press Start 2P (Google Fonts)
- Used for: Titles, buttons, important UI text
- Authentic 8-bit pixel font, no smoothing
- All caps for best legibility

**Secondary Display Font:** VT323 (Google Fonts)
- Used for: Body text, instructions, longer reads
- Monospace pixel font, more readable than Press Start 2P
- Good for terminal/init sequence text

**Fallback:** 'Courier New', monospace
- System fallback maintaining the aesthetic

```css
/* Typography implementation */
@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap');

.title {
  font-family: 'Press Start 2P', cursive;
  text-transform: uppercase;
  letter-spacing: 2px;
}

.body-text {
  font-family: 'VT323', monospace;
  font-size: 1.5rem; /* VT323 needs larger size for readability */
  letter-spacing: 1px;
}
```

### Type Scale

```css
--text-xs: 0.75rem;     /* 12px - Fine print */
--text-sm: 0.875rem;    /* 14px - Secondary info */
--text-base: 1rem;      /* 16px - Standard body (use VT323 at 1.5x) */
--text-lg: 1.25rem;     /* 20px - Emphasis */
--text-xl: 1.5rem;      /* 24px - Subheadings */
--text-2xl: 2rem;       /* 32px - Section titles */
--text-3xl: 2.5rem;     /* 40px - Main title */
--text-4xl: 3.5rem;     /* 56px - Hero text */
```

---

## Visual Effects

### CRT Glow Effect
Apply to text and UI elements for authentic arcade screen feel:

```css
.crt-glow {
  text-shadow:
    0 0 5px currentColor,
    0 0 10px currentColor,
    0 0 20px currentColor,
    0 0 40px currentColor;
}

/* Subtle version for body text */
.crt-glow-subtle {
  text-shadow:
    0 0 2px currentColor,
    0 0 5px currentColor;
}
```

### Scanline Overlay
Optional subtle effect for authentic CRT feel:

```css
.scanlines::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.15),
    rgba(0, 0, 0, 0.15) 1px,
    transparent 1px,
    transparent 2px
  );
  pointer-events: none;
  opacity: 0.3;
}
```

### Pixel Border
For buttons and cards:

```css
.pixel-border {
  border: 4px solid var(--white-cream);
  box-shadow:
    inset -4px -4px 0 0 var(--white-dim),
    inset 4px 4px 0 0 var(--white-pure);
}

/* On dark backgrounds, use colored borders */
.pixel-border-red {
  border: 4px solid var(--red-primary);
  box-shadow:
    inset -4px -4px 0 0 var(--red-deep),
    inset 4px 4px 0 0 var(--red-bright);
}
```

---

## Component Specifications

### 1. Initialization Sequence

**Visual Treatment:**
- Full black background (`--bg-primary`)
- VT323 font in `--green-bright` (terminal green)
- Text appears character by character (typewriter effect)
- Subtle CRT glow on text
- Optional: faint scanline overlay

**Animation Sequence:**
```
[0.0s] Black screen
[0.5s] "INITIALIZING OPERATION UNLOCK..." types out
[2.0s] "SCANNING FOR AGENTS..." types out
[3.5s] "AGENT MADDY DETECTED ✓" - checkmark appears with flash
[4.5s] "AGENT AUSTIN DETECTED ✓" - checkmark appears with flash
[6.0s] "MISSION PARAMETERS LOADED..."
[7.0s] "STANDBY FOR BRIEFING..."
[8.0s] Screen flickers, transitions to main menu
```

**Transition:** Quick flash of white (50ms), then fade into main menu

### 2. Main Menu (Hero Screen)

**Layout:**
```
┌────────────────────────────────────────────┐
│                                            │
│           OPERATION UNLOCK                 │  ← Title with gold glow
│              ★ ★ ★ ★                       │  ← Decorative stars
│                                            │
│    ┌─────────────┐    ┌─────────────┐     │
│    │             │    │             │     │
│    │   MADDY     │    │   AUSTIN    │     │  ← Player buttons
│    │             │    │             │     │
│    └─────────────┘    └─────────────┘     │
│                                            │
│         [ BONUS MISSION ]                  │  ← Appears when both complete
│            (locked)                        │
│                                            │
└────────────────────────────────────────────┘
```

**Title Treatment:**
- "OPERATION UNLOCK" in Press Start 2P
- Color: `--gold-primary` with `--gold-glow` effect
- Size: `--text-3xl` to `--text-4xl`
- Subtle pulse animation (opacity 0.9 to 1.0)

**Player Buttons:**

*Default State:*
- Background: `--bg-surface`
- Border: `pixel-border` style
- Text: Player name in `--white-cream`
- Hover: Background shifts to `--red-deep`, glow appears

*Complete State:*
- Background: `--green-deep`
- "MISSION COMPLETE" badge above name
- Revealed digits displayed prominently in `--gold-bright`
- Smaller "PLAY AGAIN" link below

*Button Size:* Large and chunky—minimum 200px wide, 120px tall

### 3. Instruction Screen

**Layout:**
```
┌────────────────────────────────────────────┐
│                                            │
│     MISSION BRIEFING: AGENT [NAME]         │
│                                            │
│  ┌──────────────────────────────────────┐  │
│  │                                      │  │
│  │    [Character sprite - large]        │  │
│  │                                      │  │
│  └──────────────────────────────────────┘  │
│                                            │
│  Guide [CHARACTER NAME] through the maze!  │
│                                            │
│  • Collect all the [COLLECTIBLES]          │
│  • Avoid the [ENEMIES]                     │
│  • Grab [POWER-UPS] to fight back!         │
│                                            │
│     USE ARROW KEYS TO MOVE                 │
│                                            │
│          [ START MISSION ]                 │
│                                            │
└────────────────────────────────────────────┘
```

**Visual Elements:**
- Character sprite displayed large (128px+) in center
- Brief animated preview of the character moving
- Enemy sprites shown small next to their mention
- Collectible sprite shown small next to its mention

**Text:**
- VT323 for body text, Press Start 2P for heading
- Warm, encouraging tone

### 4. Game Screen (HUD)

**HUD Layout:**
```
┌────────────────────────────────────────────┐
│  ♥ ♥ ♥                          32/75 🥕   │  ← Lives left, Progress
├────────────────────────────────────────────┤
│                                            │
│                                            │
│                                            │
│               [MAZE AREA]                  │
│                                            │
│                                            │
│                                            │
└────────────────────────────────────────────┘
```

**HUD Elements:**
- **Lives:** 3 small character sprites (guinea pig or gorilla), grayed out when lost
- **Progress:** Counter showing "X/75" with small collectible icon
- Both elements use Press Start 2P font, `--white-cream` color
- Position: Fixed at top, doesn't scroll with maze

**Maze Visual Treatment:**
- Dark background (`--bg-primary`)
- Walls: Chunky pixel blocks in Christmas colors
  - Maddy's maze: `--red-deep` walls with `--red-primary` highlights
  - Austin's maze: `--green-deep` walls with `--green-primary` highlights
- Paths: Slightly lighter than background (`--bg-secondary`)
- Collectibles: Bright and visible against dark paths
- Power-ups: Larger, glowing animation (pulse effect)

### 5. Victory Screen

**Sequence:**
1. **Confetti burst** - Animated particles in gold, red, green
2. **"MISSION COMPLETE!" text** - Appears with CRT glow in `--green-bright`
3. **Fade to black** (500ms transition)
4. **Message appears** (VT323, `--white-cream`):
   ```
   Great work, [NAME]!

   It's important you write these down.
   You'll need these numbers.
   ```
5. **Number reveal** - Two large digits in `--gold-bright` with heavy glow
6. **"RETURN TO BASE" button** - After 3 second delay

**Number Display:**
- Font: Press Start 2P at `--text-4xl` size
- Color: `--gold-bright` with strong `--gold-glow`
- Animation: Fade in with slight scale up (0.8 to 1.0)

### 6. Defeat Screen

**Visual:**
- Dark overlay on game
- "MISSION FAILED" in `--red-primary` with red glow
- Simple, quick—don't dwell on the loss
- Auto-transitions after 2 seconds

### 7. Bonus Round (Bird Quiz)

**Question Layout:**
```
┌────────────────────────────────────────────┐
│                                            │
│         FINAL MISSION: BIRD CALL           │
│              Question 3/5                  │
│                                            │
│            🔊 [PLAY SOUND]                 │  ← Large play button
│                                            │
│     Which bird makes this call?            │
│                                            │
│  ┌─────────────────┐  ┌─────────────────┐  │
│  │    Cardinal     │  │    Chickadee    │  │
│  └─────────────────┘  └─────────────────┘  │
│  ┌─────────────────┐  ┌─────────────────┐  │
│  │   Common Loon   │  │     Robin       │  │
│  └─────────────────┘  └─────────────────┘  │
│                                            │
│             [ REPLAY SOUND ]               │
│                                            │
└────────────────────────────────────────────┘
```

**Interaction:**
- Sound auto-plays when question loads
- Large visible "Replay Sound" button
- Options are large, chunky buttons (easy to click while watching TV)
- Correct answer: Brief green flash, advance to next
- Wrong answer: Red flash, "INCORRECT" text, return to question 1

**Progress Indicator:**
- "Question X/5" at top
- Small dots or stars showing progress

### 8. Final Reveal

**Sequence:**
1. Screen fades to black
2. "OPERATION COMPLETE" fades in (Press Start 2P, `--gold-bright`, centered)
3. 4 placeholder boxes appear: `[ ? ] [ ? ] [ ? ] [ ? ]`
4. First digit animates: Numbers 0-9 cycle rapidly, then slow and land on correct digit
5. Repeat for digits 2, 3, 4 (each takes ~2 seconds)
6. All 4 digits displayed prominently
7. "🤝💰" appears below
8. Screen holds indefinitely

**Slot Machine Animation:**
```css
@keyframes slot-spin {
  0% { transform: translateY(-100%); }
  100% { transform: translateY(100%); }
}

/* Numbers cycle through, then ease out to final number */
```

**Final Display:**
- Digits: Press Start 2P at largest size (`--text-4xl`+)
- Color: `--gold-bright` with maximum glow effect
- Background: Pure `--bg-primary` for maximum contrast
- Emojis: Large, centered below code

---

## Sprite & Asset Guidelines

### Main Characters (Gerald & Professor Protein)

**Style:** Smooth cartoon, NOT pixelated
- Clear outlines
- Friendly, expressive faces
- Simple but recognizable silhouettes
- Should read well at 32px and 64px sizes

**Gerald the Guinea Pig:**
- Brown/tan fur (`--guinea-pig-brown`)
- Round body, small ears
- Alert, happy expression
- 4 directional frames (or smooth rotation)

**Professor Protein:**
- Dark gray fur (`--gorilla-gray`)
- Muscular but cartoonish
- Friendly/determined expression
- Maybe wearing something small (sweatband?) for personality

### Enemies (Pixelated)

**Style:** Chunky 8-bit pixel art
- Limited colors (3-4 per sprite)
- Clear silhouettes
- Should look slightly menacing but not scary

**Cat (Maddy's enemy):**
- Orange tabby or black cat
- Hunting pose, eyes focused
- 4 directional frames

**Dog (Maddy's enemy):**
- Generic dog shape (maybe cartoon bulldog style)
- Playful but threatening
- 4 directional frames

**Zookeeper (Austin's enemy):**
- Safari/zoo uniform colors (khaki, green)
- Net or catching pose
- 3 similar designs for the 3 zookeepers (color variations)

### Collectibles (Pixelated)

**Carrot:**
- Bright orange (`--carrot-orange`)
- Classic carrot shape, green top
- 16x16px base size
- Subtle bob animation

**Mega Carrot:**
- Same shape, larger (24px)
- Glowing outline effect
- Pulsing animation

**Protein Shake:**
- Purple/blue (`--shake-purple`) shaker cup
- Recognizable gym bottle shape
- 16x16px base size

**Mega Shake:**
- Same shape, larger (24px)
- Glowing/sparkling effect

### Maze Walls

**Style:** Chunky pixel blocks
- Tileable pattern
- Christmas color variations per game
- Should feel solid and retro

---

## Animation Guidelines

### Micro-interactions

**Button Hover:**
```css
.button:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 0 var(--red-deep);
  transition: all 0.1s ease;
}

.button:active {
  transform: translateY(0);
  box-shadow: 0 2px 0 var(--red-deep);
}
```

**Screen Transitions:**
- Use quick fades (300ms) or hard cuts
- Avoid smooth slides—keep it snappy like arcade games

**Text Appearance:**
- Important text should "pop" in with slight scale
- Use typewriter effect for init sequence only

**Collectible Pickup:**
- Quick scale up (1.0 to 1.3) and fade out
- Total duration: 200ms

**Enemy Flee (during power-up):**
- Enemies turn blue/pale
- Move erratically (not just reverse)
- Visual "scared" indicator

---

## Responsive Considerations

**Primary Target:** 1920x1080 (laptop/TV cast)

**Scaling Strategy:**
- Game canvas fixed at optimal size (e.g., 800x600)
- Centered on screen with dark margins
- UI elements scale with viewport but maintain readability

**Minimum Support:** 1280x720

**Not Supported:** Mobile (card will direct to laptop)

---

## Accessibility

### Color Contrast
- All text meets WCAG AA standards against backgrounds
- Game elements have sufficient contrast for visibility
- Don't rely solely on color for state (use icons, text, position)

### Motion
- No auto-playing animations on main menu (except subtle glows)
- Game animations are functional, not just decorative

### Audio
- All gameplay possible without audio (visual cues for everything)
- Sound effects supplement but don't replace visual feedback

---

## Asset Checklist

### Sprites Needed
- [ ] Gerald the Guinea Pig (4 directions, smooth cartoon)
- [ ] Professor Protein (4 directions, smooth cartoon)
- [ ] Cat enemy (4 directions, pixelated)
- [ ] Dog enemy (4 directions, pixelated)
- [ ] Zookeeper enemy x3 color variants (4 directions, pixelated)
- [ ] Carrot collectible (pixelated)
- [ ] Mega Carrot power-up (pixelated + glow)
- [ ] Protein Shake collectible (pixelated)
- [ ] Mega Shake power-up (pixelated + glow)
- [ ] Life icon - guinea pig (small)
- [ ] Life icon - gorilla (small)
- [ ] Maze wall tiles (Christmas red and green variants)

### Audio Needed
- [ ] Background chiptune music (looping)
- [ ] Chomp sound effect
- [ ] Gulp sound effect
- [ ] Power-up activation sound
- [ ] Victory jingle
- [ ] Death/hit sound
- [ ] Game over (sad trombone)
- [ ] Cardinal bird call (~3s)
- [ ] Chickadee bird call (~3s)
- [ ] Common Loon bird call (~3s)
- [ ] White-throated Sparrow bird call (~3s)
- [ ] Red-winged Blackbird bird call (~3s)

### Fonts to Load
- [ ] Press Start 2P (Google Fonts)
- [ ] VT323 (Google Fonts)

---

## Design Principles Summary

1. **Dark first** - Everything sits on near-black backgrounds
2. **Warm colors** - Christmas palette, not neon synthwave
3. **Pixel authenticity** - 8-bit constraints, but don't sacrifice clarity
4. **Glow with restraint** - CRT effects enhance, don't overwhelm
5. **Chunky interactions** - Big buttons, clear feedback, arcade tactility
6. **Typography with personality** - Pixel fonts only, no generic sans-serif
7. **Contrast for readability** - Heroes should pop, collectibles should shine
8. **Fun over polish** - This is a Christmas game, not a corporate product

---

## Document History

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 1.0 | December 2024 | Claude | Initial design specs with arcade Christmas aesthetic |
