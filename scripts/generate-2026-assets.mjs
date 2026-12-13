#!/usr/bin/env node
/**
 * Operation Unlock 2026 — Full Nano Banana 3 + Omni 1.2 Flash + FFmpeg asset pipeline.
 *
 * Art direction: Bold Nintendo / WarioWare Cel-Shaded Arcade with clean Taste-Vault
 * editorial framing (crisp dark-ink outlines, punchy 2-tone cel shading, rich full-bleed
 * environments, zero muddy UI clutter).
 *
 * Usage:
 *   node scripts/generate-2026-assets.mjs                  # build all missing assets
 *   node scripts/generate-2026-assets.mjs --tier 0         # only generate master style bible
 *   node scripts/generate-2026-assets.mjs --only hoops/    # filter by prefix
 *   node scripts/generate-2026-assets.mjs --force          # regenerate matched assets
 *   node scripts/generate-2026-assets.mjs --no-video       # skip Omni 1.2 Flash vault clip
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = path.join(ROOT, '.cache', 'art2026-raw');
const OUT_DIR = path.join(ROOT, 'public', 'art2026');
const CONCURRENCY = 6;

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const NO_VIDEO = args.includes('--no-video');
const ONLY = (() => {
  const i = args.indexOf('--only');
  return i >= 0 ? args[i + 1] : null;
})();
const MAX_TIER = (() => {
  const i = args.indexOf('--tier');
  return i >= 0 ? Number(args[i + 1]) : 99;
})();

const STYLE_LOCK =
  'Match the exact bold Nintendo Switch / WarioWare cel-shaded 2D arcade art style of the first reference image: clean confident deep-indigo ink outlines (#181024), crisp 2-tone cel shading with bright warm highlights, saturated joyful arcade colors, playful chunky proportions, zero photorealism, zero muddy gradients, zero text or labels.';

const SPRITE_RULES =
  'Single isolated game sprite centered with generous clear margin around all edges so nothing is clipped, fully transparent background, no ground shadow, no pedestal, no border, no text.';

/**
 * @typedef {Object} AssetSpec
 * @property {string} id          Relative path without extension (e.g. 'hoops/ball')
 * @property {number} tier        Dependency wave: 0 = style bible, 1 = anchors, 2 = variants/props
 * @property {'opaque'|'transparent'} background
 * @property {'1:1'|'16:9'|'4:1'} aspect
 * @property {'1K'|'2K'} size
 * @property {number} outW        Final WebP width in public/art2026/
 * @property {number} [outH]      Optional exact height (crops/fits for 16:9 backdrops)
 * @property {string[]} [refs]    Earlier asset IDs passed as -i reference images
 * @property {string} prompt
 */

/** @type {AssetSpec[]} */
const ASSETS = [
  // ===========================================================================
  // TIER 0 — MASTER STYLE BIBLE (anchors the entire game's visual identity)
  // ===========================================================================
  {
    id: 'style-bible',
    tier: 0,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1280,
    outH: 720,
    refs: [],
    prompt:
      'A clean Nintendo Switch / WarioWare style 2D arcade game art direction sheet on a warm cream paper board. Bold crisp deep-indigo ink outlines (#181024), punchy 2-tone cel shading, bright joyful lighting, chunky expressive cartoon silhouettes, zero photorealism, zero text or words anywhere. Show four cohesive character/prop vignettes neatly spaced: (1) A cool athletic 16-year-old teenage boy with short brown hair in an orange-and-navy basketball jersey #26 spinning a basketball with a confident grin; (2) An energetic 13-year-old teenage girl with dark hair in a high ponytail wearing a bright strawberry-pink café apron holding a sparkling boba tea; (3) An adorable chubby tricolor calico guinea pig wearing a tiny pink-and-gold Olympic gymnastics headband and singlet mid-leap; (4) An ornate festive brass-and-evergreen Christmas spy vault door with gold gears and pine garlands. Unified holiday arcade palette of warm crimson, gold, pine green, tangerine, berry pink, cream, and deep midnight indigo.',
  },

  // ===========================================================================
  // TIER 1 — HERO BACKDROPS & CHARACTER ANCHORS (reference style-bible)
  // ===========================================================================
  {
    id: 'hub/lobby-bg',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 wide environmental illustration of a cozy, grand Christmas Spy Arcade Headquarters at night. Deep emerald-pine and warm mahogany architecture, festive evergreen garlands with warm golden fairy lights draped across the top rafters, subtle glowing holiday snowflakes outside tall arched winter windows on the far edges, and a clean dark-warm atmospheric center and side space with calm visual restraint so floating UI cards and typography read effortlessly. No characters, no text, no logos.`,
  },

  // Round 1 — Hoops anchors
  {
    id: 'hoops/bg',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 side-view 2D basketball arena backdrop for an arcade shooting game. Warm golden polished hardwood court floor occupying strictly the bottom 13% of the frame with a crisp horizontal baseline at 87% height. Behind the court, deep midnight-navy stadium architecture, dramatic warm spotlights from the rafters, festive red-and-gold Christmas lights strung along the upper balcony, and soft stylized dark stadium seating tiers. Keep the middle sky/arena wall dark, spacious, and uncluttered so an orange basketball and white aim dots stand out with maximum contrast. Do NOT draw any players, basketballs, hoops, scoreboards, or text.`,
  },
  {
    id: 'hoops/austin-shot-1',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 360,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Full-body side-profile sprite facing RIGHT of the athletic 16-year-old boy from the reference sheet (short brown hair, bright orange-and-navy basketball jersey #26, dark athletic shorts, orange high-top sneakers). Mid-power jump-shot gathering pose: knees bent athletically, hands holding an orange basketball at chest/chin level, determined confident smile looking up and right toward an offscreen hoop.`,
  },
  {
    id: 'hoops/defender-stand',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 360,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Full-body side-profile sprite facing LEFT of a tall, goofy rival basketball defender cartoon character in a bright royal-blue-and-white jersey (#99), sweatband, and navy sneakers. Wide defensive crouch stance, knees bent, hands held out ready to block, competitive furrowed eyebrows.`,
  },
  {
    id: 'hoops/ball',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 160,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A classic orange arcade basketball with crisp deep-ink seams, bright warm cel highlight on the top-left, and punchy vibrant orange color.`,
  },
  {
    id: 'hoops/ball-money',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 160,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A gleaming metallic-gold championship "money ball" basketball with crisp dark seams, radiant golden-yellow cel shine, and subtle white star glint.`,
  },
  {
    id: 'hoops/hoop',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 420,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-view arcade basketball hoop assembly facing LEFT: translucent crystal-clear glass backboard with a bold red frame on the right side, sturdy orange steel rim extending to the left from the lower third of the backboard, and a crisp white braided net hanging neatly below the rim. No pole below, no basketball.`,
  },

  // Round 2 — Boba anchors
  {
    id: 'boba/bg',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 front-view interior of a sunlit, cozy pastel holiday boba tea café. Soft warm cream and blush-pink subway tiles across a clean open center wall (keep the center calm and uncluttered so falling fruit and dark pearls stand out sharply!). On the far left and far right margins only: warm oak café shelves with cute teapots, winter potted plants, and twinkling warm fairy lights. A clean horizontal warm honey-oak service counter spans the bottom 8% of the image. No characters, no cups, no dispenser machine, no text.`,
  },
  {
    id: 'boba/dispenser',
    tier: 1,
    background: 'transparent',
    aspect: '4:1',
    size: '2K',
    outW: 1320,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Wide horizontal retro-modern café boba ingredient dispenser bar, front view, isolated on a fully transparent background with no text. Sleek glossy berry-purple and polished brass housing spanning horizontally with 5 evenly spaced round chrome-and-glass dispensing nozzles protruding cleanly downward along the bottom edge. Crisp cel shading, clean edges, centered horizontally.`,
  },
  {
    id: 'boba/cup',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 280,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Front-view empty crystal-clear plastic boba tea cup with wide open top rim accented in hot strawberry pink, crisp glossy cel-shaded glass specular highlights down the sides, and a cute tiny smiling star decal near the center. Keep the interior translucent/empty so milk tea drawn behind it shows through. No lid, no straw, no text.`,
  },
  {
    id: 'boba/customer-happy',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 280,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Waist-up front-view cartoon café customer character: an adorable cheerful cozy white polar-bear-cub character wearing a chunky red-and-cream knitted winter scarf and pine-green beanie, beaming happily with sparkling excited eyes and paws clasped together waiting for boba tea.`,
  },

  // Round 3 — Protein anchors
  {
    id: 'protein/bg',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 retro-modern arcade cosmic gym outer-space backdrop. Deep midnight indigo and royal cosmos sky with crisp stylized cel-shaded starfields, two distant glowing stylized ringed planets on the far left and far right horizons, subtle warm gold & teal cosmic nebula ribbons near the edges, and a calm dark clean central combat zone so colorful junk food invaders and glowing shots pop with crystal clarity. No characters, no spaceships, no food, no text.`,
  },
  {
    id: 'protein/shaker',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 240,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Straight-on upright view of ONE unmistakable classic realistic gym protein shaker bottle (classic BlenderBottle style): tapered translucent matte-charcoal-black plastic shaker cup with clear side ounce measurement tick marks, bold snap-on cobalt-blue and black screw lid with an iconic angled flip-top drinking spout on top and a small hinged carry loop on the side, creamy sky-blue protein shake visible halfway up inside with a gleaming silver wire whisk ball visible inside. Clean bold Nintendo cel-shading and glossy specular highlights, NO spaceship wings, NO rocket thrusters, NO eyes, NO text or brand logo.`,
  },
  {
    id: 'protein/boss-pizza',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 440,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Front-view hilarious menacing arcade final boss: MEGA PIZZA, a colossal round whole pepperoni pizza flying saucer wearing a tiny golden king crown, cool villainous dark sunglasses, and a cocky toothy melted-cheese grin, with golden bubbly crust and bright red pepperoni armor plates.`,
  },

  // Round 4 — Guinea anchors
  {
    id: 'guinea/bg-far',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 side-view bright joyful Olympic gymnastics arena interior designed to tile seamlessly left-to-right. Grand sunlit arched winter stadium windows across the upper wall showing crisp blue morning sky and soft snow-capped peaks outside, warm cream stadium arches, festive subtle pastel pennants high up near the ceiling, and open soft sky-blue/blush atmospheric midground space so foreground gymnastics apparatus, guinea pig, obstacles, and carrots pop sharply. Keep the left and right edges visually matching in height and color for horizontal scrolling. No characters, no gym equipment, no text.`,
  },
  {
    id: 'guinea/gerald-run1',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 240,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-view sprite facing RIGHT of the adorable chubby tricolor calico guinea pig (warm ginger, cream white, and chocolate brown patches) from the reference sheet, wearing a bright strawberry-pink-and-gold Olympic gymnastics headband and tiny athletic singlet. Energetic running stride pose #1: tiny front and back paws stretched outward mid-sprint, floppy ears streaming back, joyful determined smile.`,
  },
  {
    id: 'guinea/judge',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 220,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Bust-up front-view friendly cartoon Olympic gymnastics judge character wearing round glasses, a crisp navy blazer with gold holiday lapel pin, and a beaming impressed smile, looking straight ahead.`,
  },

  {
    id: 'guinea/obs-cody-1',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 260,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-view sprite facing LEFT of an adorable, energetic fluffy golden retriever dog running excitedly toward the left: warm honey-gold feathered fur, joyful happy panting pink tongue out, floppy golden ears flying back, bright red collar with a gleaming round gold tag, fluffy plumed tail streaming behind. Dynamic full-gallop stride pose #1 with front and back paws stretched wide apart.`,
  },
  {
    id: 'homework/bg',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 playful festive arcade classroom boss arena at Christmas night. A grand warm-oak framed deep-forest-green chalkboard wall spanning the background, draped along the upper rafters with cozy evergreen pine garlands and glowing warm golden Christmas fairy lights. On the far left and far right margins only: whimsical stacks of colorful textbooks, giant oversized yellow #2 pencils, and tiny subtle chalk sparkles. Keep the entire center and lower half calm, dark emerald chalkboard, and clean so floating boss quiz cards and answer buttons read with maximum contrast. No characters, no readable words or equations.`,
  },
  {
    id: 'homework/boss',
    tier: 1,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 440,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Front-view hilarious Nintendo / WarioWare cartoon boss character: PROFESSOR CRUNCH, the goofy Homework Monster! A chunky, fuzzy deep-purple and chalkboard-teal friendly monster wearing oversized crooked round gold glasses, a jaunty black graduation mortarboard cap with a bright yellow tassel, and a crimson holiday bow tie, grinning mischievously with big goofy white teeth while holding a giant yellow #2 pencil like a wizard staff with a couple of fluttering notebook pages around him. Charming expressive arcade villain, no text.`,
  },

  // Round 5 — Bird sanctuary anchor
  {
    id: 'birds/bg',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 serene magical Canadian winter twilight pine forest clearing. Soft glowing midnight-blue and warm golden-apricot winter dusk sky, gently glowing distant snowy evergreens, frosted dark pine boughs framing the far left and far right corners, and one prominent graceful snow-dusted pine branch curving gently across the upper-center clearing as a quiet perch for a bird. Calm, monumental, sparse editorial mood with plenty of dark-blue breathing room in the lower half for clean UI answer buttons. No birds, no people, no text.`,
  },

  // Chapter 6 — Vault Closed anchor
  {
    id: 'vault/closed',
    tier: 1,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} Full-bleed 16:9 dramatic front-facing straight-on symmetrical shot of a colossal, ornate Christmas Spy Bank Vault Door set into a dark emerald-and-mahogany stone chamber wall. The massive circular brushed-brass and deep-forest-steel vault door is centered in frame, locked tight with four gleaming heavy steel radial locking bolts, visible brass clockwork gears around the rim, festive pine garlands and warm glowing gold fairy lights draped across the stone archway above, and dramatic golden rim lighting. Keep the very center of the circular door clean, flat brushed dark bronze so glowing lock tumblers can sit cleanly over it. No people, no text, no numbers.`,
  },

  // ===========================================================================
  // TIER 2 — CONSISTENT POSE VARIANTS, PARALLAX PLANES, PROPS, BIRDS, VAULT OPEN
  // ===========================================================================

  // Hub portraits
  {
    id: 'hub/austin-portrait',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 720, // TV-size player introduction, also reused on small badges.
    refs: ['style-bible', 'hoops/austin-shot-1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Bust-up 3/4 hero portrait of the EXACT 16-year-old boy from the second reference image (short brown hair, bright orange-and-navy basketball jersey #26), smiling warmly and giving a confident heroic grin while holding a basketball tucked under one arm.`,
  },
  {
    id: 'hub/maddy-portrait',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 720,
    refs: ['style-bible', 'guinea/gerald-run1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Bust-up 3/4 hero portrait of the energetic 13-year-old girl from the first reference sheet (dark hair in a high ponytail, bright strawberry-pink café apron over cream sweater), smiling brightly while holding a sparkling boba tea cup with the adorable calico guinea pig from the second reference peeking playfully over her shoulder.`,
  },
  {
    id: 'hub/family-badge',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 240,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Festive arcade cheer emblem: a glossy crimson-and-gold stadium megaphone bursting with sparkling gold stars, holly leaves, and colorful confetti streamers.`,
  },

  // Round 1 — Hoops pose sequence & parallax
  {
    id: 'hoops/crowd-mid',
    tier: 2,
    background: 'transparent',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible', 'hoops/bg'],
    prompt:
      `${STYLE_LOCK} A 16:9 transparent RGBA midground layer matching the basketball arena in the second reference image. Paint ONLY a lively stylized cheering arcade spectator crowd (silhouetted colorful cartoon fans waving foam fingers and holiday scarves) seated neatly in a horizontal band across the lower-middle background (between 52% and 78% from the top), leaving the entire upper 50% and bottom 20% completely empty and transparent. No court floor, no hoops, no players, no text.`,
  },
  {
    id: 'hoops/austin-shot-0',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 360,
    refs: ['style-bible', 'hoops/austin-shot-1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same 16-year-old boy from the second reference image (same face, hair, orange-and-navy jersey #26, shorts, orange sneakers), same scale and side-profile facing RIGHT, now in a LOW crouch power-load pose: knees deeply bent, gripping the orange basketball low near his waist/hip ready to coil upward.`,
  },
  {
    id: 'hoops/austin-shot-2',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 360,
    refs: ['style-bible', 'hoops/austin-shot-1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same 16-year-old boy from the second reference image (same face, hair, orange-and-navy jersey #26, shorts, orange sneakers), same scale and side-profile facing RIGHT, now at PEAK launch power: rising tall up on his tiptoes, holding the orange basketball high above his forehead cocked back for a long deep three-pointer.`,
  },
  {
    id: 'hoops/austin-release',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 360,
    refs: ['style-bible', 'hoops/austin-shot-1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same 16-year-old boy from the second reference image (same face, hair, orange-and-navy jersey #26, shorts, orange sneakers), same scale and side-profile facing RIGHT, now in a stylish jump-shot FOLLOW-THROUGH pose with NO basketball in his hands: feet lightly off the ground, shooting arm fully extended high to the right with wrist snapped in textbook gooseneck form, grinning triumphantly.`,
  },
  {
    id: 'hoops/defender-jump',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 360,
    refs: ['style-bible', 'hoops/defender-stand'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same tall blue-jersey #99 rival basketball defender from the second reference image, same scale and facing LEFT, now leaping straight up at maximum vertical height: legs stretched downward in midair, both arms thrust straight skyward with wide open palms trying to swat a basketball.`,
  },

  // Round 2 — Boba reactions & drops
  {
    id: 'boba/customer-wait',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 280,
    refs: ['style-bible', 'boba/customer-happy'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same cute winter-scarf polar bear cub café customer from the second reference image (same red-and-cream scarf and pine-green beanie), now looking impatiently sideways with raised eyebrow and tapping one paw nervously while waiting.`,
  },
  {
    id: 'boba/customer-angry',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 280,
    refs: ['style-bible', 'boba/customer-happy'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same cute winter-scarf polar bear cub café customer from the second reference image (same red-and-cream scarf and pine-green beanie), now comically grumpy and hangry with puffed-out cheeks, furrowed eyebrows, and two tiny cartoon puffs of steam coming from its ears.`,
  },
  {
    id: 'boba/pearl',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 128,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A single glossy dark-caramel-brown tapioca boba pearl orb with a juicy bright white crescent shine and subtle warm amber rim glow.`,
  },
  {
    id: 'boba/pearl-gold',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A radiant golden-honey magic star boba pearl glowing warmly with a crisp four-point white sparkle emblem at its center.`,
  },
  {
    id: 'boba/fruit-strawberry',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A plump glossy vibrant-red cartoon strawberry with bright leafy green crown and crisp yellow seeds.`,
  },
  {
    id: 'boba/fruit-mango',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A juicy glossy golden-orange ripe tropical mango with warm sunset-red blush and a crisp green leaf.`,
  },
  {
    id: 'boba/fruit-peach',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A plump glossy soft-coral-and-pink ripe peach with two cute emerald leaves on top.`,
  },
  {
    id: 'boba/fruit-blueberry',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A cheerful cluster of three glossy vibrant cobalt-blue blueberries with a crisp green leaf.`,
  },
  {
    id: 'boba/fruit-melon',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A fresh crisp smiling wedge of bright mint-green honeydew melon with glossy cel highlights.`,
  },
  {
    id: 'boba/gross-chili',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A fiery angry crimson-red jalapeno chili pepper cartoon hazard with mischievous squinting eyebrows and tiny orange flame wisps.`,
  },
  {
    id: 'boba/gross-sock',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A hilarious smelly striped athletic gym sock hazard with wavy cartoon lime-green stink lines rising off it.`,
  },
  {
    id: 'boba/gross-onion',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A pungent raw purple-and-white cut onion cartoon hazard with tiny green stink curls so it clearly reads as gross for boba tea.`,
  },
  {
    id: 'boba/hazard-mascara',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 164,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A glossy hot-pink-and-black makeup mascara wand pulled out of its sleek tube at a diagonal angle, featuring an unmistakable bristled jet-black mascara brush tip loaded with shiny dripping black mascara blobs. Playful arcade hazard icon, unmistakable silhouette, no text.`,
  },
  {
    id: 'boba/splat-mascara',
    tier: 2,
    background: 'transparent',
    aspect: '16:9',
    size: '2K',
    outW: 1600,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} A 16:9 transparent RGBA foreground screen-splatter overlay (like Mario Kart Blooper ink!). Paint ONLY big comical glossy jet-black mascara wand smudges, smudged black lash smears, spiky brush-stroke streaks, and shiny black mascara droplets splattered heavily across the central 65% of the frame so it looks like mascara smeared across a glass screen. Leave the outer corners and gaps between smears completely transparent. No faces, no eyes, no text.`,
  },

  // Round 3 — Protein enemies, props & raged boss
  {
    id: 'protein/boss-pizza-rage',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 440,
    refs: ['style-bible', 'protein/boss-pizza'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same crowned MEGA PIZZA flying saucer boss from the second reference image, now ENRAGED and battle-damaged: sunglasses cracked showing blazing furious fiery eyes, crust scorched with bright orange flame aura, bubbling molten cheese oozing dramatically.`,
  },
  {
    id: 'protein/dumbbell',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 260,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Straight-on horizontal side view of one unmistakable classic realistic gym hex dumbbell: two big chunky matte-charcoal-black hexagonal rubber weight heads on the left and right ends connected by a clean gleaming silver knurled steel grip bar in the middle. Simple iconic recognizable gym dumbbell silhouette with crisp dark-ink cel shading and bright highlights, no extra gears, no glowing tech, no text or numbers.`,
  },
  {
    id: 'protein/hazard-buzzer',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 180,
    refs: ['style-bible', 'refs/hair-buzzer-ref'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Render the EXACT sleek cordless matte-and-glossy-black electric hair clipper / buzzer with snap-on comb guard teeth, gleaming silver trimmer blade, power button, and tiny white spade icon from the second reference image in our bold Nintendo / WarioWare cel-shaded 2D arcade style! Tilt it playfully at a slight dynamic angle with crisp comic electric yellow-and-cyan buzzing vibration lines radiating off the top trimmer comb so it clearly reads as a buzzing hair clipper falling down as a hilarious arcade hazard. Clean bold ink outlines, zero text.`,
  },
  {
    id: 'protein/splat-hair',
    tier: 2,
    background: 'transparent',
    aspect: '16:9',
    size: '2K',
    outW: 1600,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} A 16:9 transparent RGBA foreground screen-obstruction overlay (like Mario Kart screen splatter!). Paint ONLY comical clumps, fluffy tufts, wavy snipped locks, and scattered short brown hair clippings (like an accidental buzz cut!) stuck heavily across the central 65% of the glass screen so it partially blocks the player's view. Leave the outer edges and gaps between hair tufts completely transparent. Crisp bold cel-shaded outlines, rich warm chestnut-brown hair with bright highlights, no faces, no heads, no clippers, no text.`,
  },
  {
    id: 'protein/enemy-donut',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 160,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Mischievous arcade space-invader cartoon pink-frosted sprinkle donut with cheeky villainous eyes and rainbow sprinkles.`,
  },
  {
    id: 'protein/enemy-fries',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 160,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Mischievous arcade space-invader bright-red cardboard box of crispy golden French fries with cheeky cartoon villain eyes on the carton.`,
  },
  {
    id: 'protein/enemy-burger',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 176,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Tough armored arcade space-invader giant double cheeseburger with sesame-seed helmet bun, dripping yellow cheese, pickles, and determined grumpy villain eyes.`,
  },
  {
    id: 'protein/powerup-bolt',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Glowing neon-emerald and electric-gold arcade power-up orb containing a bold jagged lightning bolt icon inside a glossy capsule.`,
  },
  {
    id: 'protein/bomb-grease',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 112,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Sizzling bright neon-cyan-and-oil-slick downward falling arcade droplet projectile with a fiery glowing trail tip pointing UP.`,
  },
  {
    id: 'protein/bomb-cheese',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 120,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Molten glowing golden-orange melted cheese fireball meteor projectile falling downward with bubbly arcade edges.`,
  },

  // Round 4 — Guinea pig animation frames, parallax midground, obstacles & treats
  {
    id: 'guinea/bg-mid',
    tier: 2,
    background: 'transparent',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible', 'guinea/bg-far'],
    prompt:
      `${STYLE_LOCK} A 16:9 horizontally seamless transparent RGBA midground parallax layer matching the Olympic gymnastics arena in the second reference image. Paint ONLY festive triangular colorful bunting flags strung cleanly across the top 18% and low cheering stadium spectator railings along the lower band (62% to 82% height), keeping the center and bottom completely transparent so gameplay apparatus and characters stay 100% unobstructed. Left and right edges match seamlessly. No text.`,
  },
  {
    id: 'guinea/podium',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 640,
    refs: ['style-bible', 'guinea/gerald-run1', 'guinea/judge'],
    prompt:
      `${STYLE_LOCK} One transparent square sprite sheet with exactly four isolated characters in a precise 2 by 2 grid. Keep each character completely within its own quadrant centered at 25% or 75% of width and height, 12% clear padding in each cell. No text, no panel lines, no scorecards, no shadows. Top left is the same calico guinea pig from reference two in a comically panicked skid facing RIGHT, wild eyes, forepaws outstretched, one sweat drop. Top right is the same calico guinea pig facing slightly right, triumphant gymnastics landing salute with its tiny paws high and happy eyes, same headband and pink singlet. Bottom left is an original dark-skinned female adult gymnastics judge with high puff hair and a pink hairband, navy blazer and gold pin, eyes wide and clapping delightedly, front facing bust in the same style and framing as reference three. Bottom right is an original elderly female judge, silver hair bun, red cat-eye glasses and navy blazer, amused one eyebrow raised, gold lapel pin, front facing bust. Four distinct cutouts, each readable at small size.`,
  },
  {
    id: 'guinea/gerald-run2',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 240,
    refs: ['style-bible', 'guinea/gerald-run1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same tricolor calico guinea pig from the second reference image (same fur markings, same pink-and-gold Olympic headband and singlet), same scale and facing RIGHT, now in running stride pose #2: bouncy upbeat hop with paws tucked closer underneath, ears perked higher, joyful smile.`,
  },
  {
    id: 'guinea/gerald-flip',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 240,
    refs: ['style-bible', 'guinea/gerald-run1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same tricolor calico guinea pig from the second reference image (same fur markings, same pink-and-gold Olympic headband and singlet), tucked neatly into an ecstatic mid-air gymnastics somersault ball with sparkling pink ribbon energy trailing around it.`,
  },
  {
    id: 'guinea/obs-cody-2',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 260,
    refs: ['style-bible', 'guinea/obs-cody-1'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same fluffy honey-gold golden retriever dog from the second reference image (same warm golden fur, happy panting tongue, red collar with gold tag), same scale and side-profile facing LEFT, now in mid-gallop stride pose #2: front and hind paws gathered tucked underneath mid-bound, ears bouncing happily, plumed tail wagging high.`,
  },
  {
    id: 'guinea/obs-hurdle',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 190,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-3/4 view of a chunky red-and-white diagonally striped gymnastics/track hurdle obstacle with sturdy white metal L-feet.`,
  },
  {
    id: 'guinea/obs-poop',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 180,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A hilarious comical little pile of 4 small oval dark-chocolate-brown guinea pig poop pellets (tiny bean-shaped rodent turds stacked in a neat little cluster) with crisp glossy cel-shaded highlights and two tiny playful green cartoon stink curls rising above. Instantly readable cheeky arcade obstacle, no text.`,
  },
  {
    id: 'homework/boss-hit',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 440,
    refs: ['style-bible', 'homework/boss'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} The EXACT same goofy purple-and-teal Homework Monster (Professor Crunch) from the second reference image (same fur, crimson bow tie, graduation cap, round gold glasses, giant #2 pencil), now hilariously BONKED and stunned by a correct answer! Glasses knocked lopsided, goofy wide shocked dizzy eyes, graduation cap popping slightly upward off his head, puffs of white chalk dust and bright spinning gold cartoon stars bursting around him. No text.`,
  },
  {
    id: 'guinea/treat-carrot',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 144,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A super crisp, gleaming bright-orange cartoon carrot with lush bouncy green leafy crown and warm shiny highlight.`,
  },
  {
    id: 'guinea/treat-star',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 152,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A plump glossy Nintendo-style 5-point golden arcade gymnastics star with dazzling white highlight glint.`,
  },
  {
    id: 'guinea/treat-medal',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 164,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} A radiant gleaming gold Olympic championship medal embossed with a star, hanging from a crisp crimson-and-white V-ribbon.`,
  },

  // Round 5 — 5 Challenging Canadian Birds (field-guide accurate cel-shaded arcade art)
  {
    id: 'birds/veery',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 420,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-profile perched illustration of an unmistakable Canadian Veery thrush: rich warm cinnamon-tawny back, wings, and tail, creamy-white breast with soft faint tawny spots only on the upper chest, large gentle dark eye, slender upright thrush posture perched on a mossy twig facing right. Field-guide accurate markings rendered in bold clean cel-shaded arcade style.`,
  },
  {
    id: 'birds/winter-wren',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 420,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-profile perched illustration of an unmistakable Canadian Winter Wren: adorable tiny plump round dark-cinnamon-brown body, crisp fine dark barring across the wings and belly, pale buff eyebrow stripe, tiny needle bill, and its signature stubby tail cocked steeply straight up! Perched on a mossy twig facing right. Field-guide accurate markings rendered in bold clean cel-shaded arcade style.`,
  },
  {
    id: 'birds/olive-sided-flycatcher',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 420,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-profile perched illustration of an unmistakable Canadian Olive-sided Flycatcher: stocky big-headed dark olive-gray silhouette with a subtle peaked crown, unmistakable dark olive-brown "unbuttoned vest" side patches framing a crisp bright white stripe straight down the center of the chest and belly, perched upright on a spruce twig facing right. Field-guide accurate markings rendered in bold clean cel-shaded arcade style.`,
  },
  {
    id: 'birds/ovenbird',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 420,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-profile perched illustration of an unmistakable Canadian Ovenbird: plump olive-brown warbler with its signature bright fiery-orange crown stripe bordered cleanly by two bold black stripes, crisp bright white eye-ring, pink legs, and snowy white breast heavily streaked with neat bold black spots, perched on a woodland twig facing right. Field-guide accurate markings rendered in bold clean cel-shaded arcade style.`,
  },
  {
    id: 'birds/american-bittern',
    tier: 2,
    background: 'transparent',
    aspect: '1:1',
    size: '1K',
    outW: 420,
    refs: ['style-bible'],
    prompt:
      `${STYLE_LOCK} ${SPRITE_RULES} Side-profile standing illustration of an unmistakable Canadian American Bittern: stocky golden-brown and buff marsh heron with rich brown-and-cream vertical neck streaks, its signature bold thick jet-black stripe running down the side of the neck, piercing yellow eye, sharp yellow-olive dagger bill tilted slightly upward, and greenish legs. Field-guide accurate markings rendered in bold clean cel-shaded arcade style.`,
  },

  // Chapter 6 — Vault Open keyframe (pixel-locked edit from vault/closed!)
  {
    id: 'vault/open',
    tier: 2,
    background: 'opaque',
    aspect: '16:9',
    size: '2K',
    outW: 1920,
    outH: 1080,
    refs: ['style-bible', 'vault/closed'],
    prompt:
      `${STYLE_LOCK} Keep the EXACT same camera angle, stone chamber walls, arched Christmas pine garlands, warm fairy lights, floor, and framing from the second reference image pixel-locked. Now the colossal circular brushed-brass vault door has UNLOCKED and swung wide open to the left on its heavy hinges with all steel bolts retracted, revealing a radiant glowing warm-golden treasure vault chamber inside overflowing with festively wrapped Christmas presents tied with red and gold ribbons and swirling magical sparkles. No people, no text, no numbers.`,
  },
];

function rawPathFor(id) {
  return path.join(RAW_DIR, `${id}.png`);
}
function outPathFor(id) {
  return path.join(OUT_DIR, `${id}.webp`);
}

function ensureDir(filePath) {
  mkdirSync(path.dirname(filePath), { recursive: true });
}

async function generateImage(spec) {
  const outPath = outPathFor(spec.id);
  const rawPath = rawPathFor(spec.id);
  if (!FORCE && existsSync(outPath) && existsSync(rawPath)) {
    console.log(`  [skip] ${spec.id}`);
    return;
  }
  ensureDir(rawPath);
  ensureDir(outPath);

  const body = {
    generation_config: { thinking_level: 'medium' },
    response_format: {
      type: 'image',
      background: spec.background,
      mime_type: 'image/png',
      aspect_ratio: spec.aspect,
      image_size: spec.size,
    },
  };

  const cliArgs = ['image', spec.prompt, '-m', 'gemini-nano-banana-3', '--out', rawPath, '--body', JSON.stringify(body)];
  for (const ref of spec.refs ?? []) {
    const refRaw = rawPathFor(ref);
    if (!existsSync(refRaw)) throw new Error(`Missing ref raw image for ${spec.id}: ${refRaw}`);
    cliArgs.push('-i', refRaw);
  }

  const t0 = Date.now();
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const { stdout } = await execFileAsync('gemini-api', cliArgs, { maxBuffer: 20 * 1024 * 1024, timeout: 240_000 });
      const written = stdout.trim().split('\n').pop()?.trim() || rawPath;
      const src = existsSync(written) ? written : rawPath;
      if (!existsSync(src)) throw new Error(`Expected image output not found at ${src}`);

      // Convert raw PNG -> optimized WebP (cleaning faint alpha noise on transparent cutouts)
      const vf =
        spec.background === 'transparent'
          ? `format=rgba,lutrgb=a='if(lt(val,18),0,val)',scale=${spec.outW}:-1:flags=lanczos`
          : spec.outH
            ? `scale=${spec.outW}:${spec.outH}:force_original_aspect_ratio=increase,crop=${spec.outW}:${spec.outH}`
            : `scale=${spec.outW}:-1:flags=lanczos`;

      const ffArgs =
        spec.background === 'transparent'
          ? ['-y', '-i', src, '-vf', vf, '-c:v', 'libwebp', '-quality', '88', '-alpha_quality', '100', '-compression_level', '5', outPath]
          : ['-y', '-i', src, '-vf', vf, '-c:v', 'libwebp', '-quality', '84', '-compression_level', '5', outPath];

      await execFileAsync('ffmpeg', ffArgs, { timeout: 60_000 });
      const kb = Math.round(statSync(outPath).size / 1024);
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`  [ok]   ${spec.id} (${kb} KB, ${sec}s)`);
      return;
    } catch (err) {
      lastErr = err;
      const msg = err?.stderr || err?.message || String(err);
      console.warn(`  [retry ${attempt}/3] ${spec.id}: ${msg.slice(0, 220)}`);
      if (attempt < 3) await new Promise((r) => setTimeout(r, 2500 * attempt));
    }
  }
  throw new Error(`Failed ${spec.id}: ${lastErr?.stderr || lastErr?.message || lastErr}`);
}

async function generateVaultSequence() {
  const framesDir = path.join(OUT_DIR, 'vault', 'frames');
  const lastFrame = path.join(framesDir, 'f048.webp');
  if (!FORCE && existsSync(lastFrame)) {
    console.log('  [skip] vault/frames (48 WebP frames already exist)');
    return;
  }
  const closedRaw = rawPathFor('vault/closed');
  const openRaw = rawPathFor('vault/open');
  if (!existsSync(closedRaw) || !existsSync(openRaw)) {
    throw new Error('Cannot generate vault video: missing vault/closed or vault/open raw PNG');
  }

  const rawMp4 = path.join(RAW_DIR, 'vault', 'reveal.mp4');
  ensureDir(rawMp4);
  if (FORCE || !existsSync(rawMp4)) {
    console.log('  [vid]  Generating 6s Vault Door opening clip via gemini-omni-1.2-flash...');
    const t0 = Date.now();
    const prompt =
      'Smooth, dramatic, locked-camera 2D Nintendo cel-shaded animation transitioning seamlessly from the first image (sealed Christmas brass vault door) to the second image (the exact same vault door swung wide open into golden Christmas light). First, the brass gears spin and the four steel radial locking bolts retract crisply with tiny golden sparks; then the heavy circular brass vault door swings smoothly wide open to the left, flooding the chamber with warm golden holiday light and swirling sparkles. Camera stays completely locked and steady throughout. No text, no people.';
    const body = {
      generation_config: { video_config: { task: 'image_to_video' } },
      response_format: { type: 'video', aspect_ratio: '16:9', resolution: '720p', duration: '6s' },
    };
    await execFileAsync(
      'gemini-api',
      ['video', prompt, '-m', 'gemini-omni-1.2-flash', '-i', closedRaw, '-i', openRaw, '--out', rawMp4, '--poll-timeout', '8m', '--body', JSON.stringify(body)],
      { maxBuffer: 20 * 1024 * 1024, timeout: 540_000 },
    );
    console.log(`  [vid]  vault/reveal.mp4 ready (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }

  if (existsSync(framesDir)) rmSync(framesDir, { recursive: true, force: true });
  mkdirSync(framesDir, { recursive: true });

  // Extract 48 evenly-spaced crisp 1280x720 WebP frames across the 6s clip (8 fps -> 48 frames)
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i',
      rawMp4,
      '-vf',
      'fps=8,scale=1280:720:flags=lanczos',
      '-vframes',
      '48',
      '-c:v',
      'libwebp',
      '-quality',
      '82',
      '-compression_level',
      '5',
      path.join(framesDir, 'f%03d.webp'),
    ],
    { timeout: 120_000 },
  );
  console.log('  [ok]   vault/frames (48 scrubbable WebP frames extracted)');
}

async function runPool(items, worker, concurrency) {
  let next = 0;
  const errors = [];
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      try {
        await worker(item);
      } catch (err) {
        errors.push(err);
      }
    }
  });
  await Promise.all(runners);
  if (errors.length > 0) {
    throw new Error(`${errors.length} asset(s) failed:\n${errors.map((e) => e.message).join('\n')}`);
  }
}

async function main() {
  const tiers = [0, 1, 2].filter((t) => t <= MAX_TIER);
  for (const tier of tiers) {
    const batch = ASSETS.filter((a) => a.tier === tier && (!ONLY || a.id.startsWith(ONLY)));
    if (batch.length === 0) continue;
    console.log(`\n=== Tier ${tier} (${batch.length} asset${batch.length === 1 ? '' : 's'}) ===`);
    await runPool(batch, generateImage, tier === 0 ? 1 : CONCURRENCY);
  }
  if (!NO_VIDEO && MAX_TIER >= 3 && (!ONLY || 'vault/frames'.startsWith(ONLY) || ONLY === 'vault/')) {
    console.log('\n=== Tier 3 (Vault Door frame-scrubbing sequence) ===');
    await generateVaultSequence();
  }
  console.log('\nAll requested 2026 assets generated.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
