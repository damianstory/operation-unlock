# Operation Unlock 2026 | Christmas arcade roadmap

Base 5d98738 · December 12, 2026 · Work through one playable round at a time.
Use this checklist for current work. The original PLAN.md covers a retired peg game.
The actual sequence is Hoops → Boba → Protein → Gym → Homework → Birds → Vault.
Keep the last two challenges secret until their entrances. Preserve the 2025 route.

## 1. Buzzer Beater · first playable pass

Design for people watching together across the room. Use the character and court art already
in the game. A hanging stadium scoreboard owns the clock and points. Orange #ff812e,
midnight #13192d, brass #ffc453, cream #fff5de, pine #16604a and red #b52c34.
Lilita One for scores and names, Nunito for instructions. Keep the aim line clear.

~~~
     Austin + try        hanging scoreboard       family lights
                              shot arc
              power   Austin    defender       rim
     Home                   hardwood                     Join
~~~

The repeated side panels hid the arena. Move the rules to a player introduction, leave
the court open during play and use the existing victory window for the first lock.

- [x] Give Austin a personal introduction, an explicit first action and a condensed scoring guide.
- [x] Remove the rails and duplicate stats in Hoops. Keep score, time, attempt, controller,
      hype, late join, mute, Home and four-lock progress accessible.
- [x] Give the rim, net, moving ball and hardwood believable contact, shadows and reflections.
- [x] Follow the shot subtly. Signal the defender, clutch, streak, money ball and buzzer.
      Give a winning shot its own close-up without delaying the save. Respect reduced motion.
- [x] Connect cheers to the audience and lights. Keep the ball clear and show the +5s reward.
- [x] Make the slider comfortable on phones and distinguish the current player from the device.
- [x] Celebrate with a basketball lock, mechanical sound and a clear handoff to Madi.
- [x] Test phone, laptop, spectator, no-input loss, retry, wipeout, win, save and next round.
      Keep the 20 point target, 35s clock, 8s defence, 22s clutch and two-try rules.

### Verification on December 12

The production build, lint, 42 tests and visual checks passed. Repeat with
`npm run build`, `npm run lint`, `npx vitest run` and `npm run verify:visual`.
An additional browser playthrough with a simulated phone and spectator reached the target
in five shots, saved the next round and handed off to Madi automatically. Physical phones
and the living-room TV are still untested.

## 2. Small 3D experiment · separate from gameplay

- [x] Install and verify Blender 5.3.1 for Apple silicon. Locate Antigravity's colab-mcp configuration.
- [x] Author one reusable brass and evergreen mechanism with a basketball centre, rotating
      dial, spring settle and retracting bolt. Save without a preview. Keep the game independent.
- [x] Render and inspect [frame 22](../art-source/proofs/basketball-lock-frame-22.png)
      on Colab. Verified Cycles with OptiX on an NVIDIA L4, 4.79 seconds at 768 × 768,
      1,318 MiB sampled peak GPU memory. Verified the PNG checksum and zero active sessions.
      See [render notes](../art-source/README.md) for the next run.

**All Blender rendering, including test frames and previews, runs on Colab only.**
Verify the GPU and OptiX each session. Stop if unavailable. Disconnect after download.

- [x] Compare both locks at equal size on the 1920 × 1080 victory screen. Keep the
      illustrated basketball and use the Blender study's fixed brass case, alignment stud
      and spring movement in CSS. No frame sequence to preload. Physical TV check remains in §7.
- [x] Review each subsequent round with Gemini Neon Extra High before implementing it.
      Use Nano Banana 3 with the style bible for new characters, poses and background layers.

## 3. Madi · Boba Rush

- [x] Move the order ticket and avoid list clear of drops. Align all five chutes with lane centres.
- [x] Add café depth around a quiet drop area, customers arriving, reacting and leaving,
      animated gates, sloshing tea, settling pearls and a crisp seal and handoff.
- [x] Keep nine orders, both ingredients and the mascara wiggle. Reconcile shop stars and hearts.
- [x] Try family-triggered golden ingredients. Test fairness, last-order timing and one-phone play.

Gemini Neon Extra High flagged slider overshoot and competing cheer sprites. The five
slider stops now align with catch centres. A full meter grants one shop star up to
the existing bonus cap. Further cheers can earn one +2 ingredient per order. Bonuses
are at least 10 seconds apart. A full meter waits until the next eligible moment.

The scripted player cleared all nine orders across 100 seeds without cheers. With
decisions every 200 ms it cleared 93/100 solo and 100/100 with frequent rewards.
These are simulations. A single simulated Austin phone started Madi's round and
moved the cup in Chrome. The last-tick catch and all five lane stops have unit tests.

## 4. Austin · Protein Invaders

- [x] Separate stars, planets and asteroid layers. Fly formations in from depth before play.
- [x] Show wear on dumbbells, powder bursts, power-up duration and hair recovery clearly.
- [x] Stage Mega Pizza eclipsing a planet, then transform at half health. Preserve all four waves.
- [x] Try a family-charged temporary boost and verify boss balance with and without spectators.

Gemini Neon Extra High caught a jump in the boss position at half health and a
spread that missed the boss. The new orbit keeps its position through the change.
One family reward per wave, at least 15 seconds apart, restores a missing heart
or gives 4.5 seconds of Triple Scoop. A full meter waits through an active boost.

Across 180 seeded plays per condition the scripted player won 84 solo and
118 with frequent boosts. All reached the boss. An idle run lost despite help.
Chrome touch emulation confirmed holding Fire through a second finger's drag
and release, then stopping on the firing finger's release. Inspected the briefing,
formations, boss transformation, portrait and landscape pads and third lock.
Lint, build and 48 tests passed. Real device checks remain in §7.

## 5. Madi · Guinea-lympics

- [x] Extend Gerald's run, takeoff, flip, landing and panic poses. Add dust to Cody's chase.
- [x] Give the mat depth, separate the three lanes, keep incoming hazards clear of UI,
      retain the personal gags and test visibility at maximum speed.
- [x] Add distinct judges, a final dismount and score reveal. Keep the 9.0 goal unambiguous.
- [x] Let family cheers lift personalized signs in the audience.

One Nano Banana 3 sprite sheet adds two judges and Gerald's panic and salute.
Gemini Neon Extra High recommended foreground judges, a clear sprint lane and a
score reveal on both outcomes. Scores now use earned tenths. A one-point miss
incorrectly displayed 9.0 on 57 of 60 courses before the change and zero afterward.
Cheers lift signs and can add two hearts per attempt, at least 15 seconds apart.

In 60 first-try simulations at 200 ms between decisions the player won 59.
At 250 ms it won 44. Chrome verified the shared phone's up/down controls, a forced
one-point miss and retry, a full 82.6-second keyboard retry to 10.0, save before
the fourth lock, and a spectator's GO MADI sign. Inspected the fast final stretch,
judges, phone orientations and fourth lock. Lint, build, 51 tests and the visual
walkthrough passed without console errors or failed assets.

## 6. The whole room

- [x] Turn the lobby into a living Christmas arcade. Let the gesture enabling sound start the
      introduction without skipping it. Keep QR, joining, resume and laptop fallback obvious.
- [x] Carry the four themed locks between rounds. Keep the final answer out of early visuals.
      Hand off with the next portrait and explicit instructions if sharing a device.
- [x] Try distinct sibling assists and useful audience reactions per world. Check rapid cheering,
      unused rewards at the life cap and the impact of repeat time bonuses on difficulty.
      Buzzer Beater now limits time rewards to two per attempt. Continuous cheers kept an
      idle game running past 240 seconds before this change. It now ends at 45 seconds.
      Later cheers still move the stands. No bonus can restart an expired clock.
- [x] Preserve real risk. Decide how extra help should work given the current third-attempt
      assistance and two-try reset. Playtest before changing tuning.

Gemini Neon Extra High flagged the false pass-phone prompt with two controllers,
the stuck role after Change, silent control transfers and pre-game hype. The
entrance now waits for a gesture. Use Space or click again to skip. Join with
the QR ticket or press J during play to display it again. The QR uses the TV
page's origin. A loopback address is only for tabs on that computer.

Both phones can play their own rounds. The other sibling can add 12 hype every
four seconds using the same capped rewards as the audience. Active play pauses
for 1.8 seconds when control changes. The two-try rule stays, with the existing
8% retry slowdown where applicable. Removed unreachable third-try bonuses.
The room check in `npm run verify:visual` exercises late join, sibling boost,
shared control, leaving, a closed phone, refresh, resume and confirmed reset in
Chrome tabs with reduced motion. With one phone the TV also prompts Madi
to pass it back to Austin even if the device is registered as Austin’s. Lint, build, 51 tests and the room check passed.

- [x] Interrupt the fourth win with Professor Crunch. Keep team answers with Austin and Madi,
      give typing enough time, test text selection and keyboard in WebKit, and retain the silent clock.
- [x] Give Meredith a clear handoff, quiet listening, high-contrast strikes, replay and a
      full-colour bird reveal. Retain independent bird retries.

Gemini Neon Extra High caught spectator input, double strikes, timer and audio races.
The team gets one second of protection after a miss, at least four seconds to recover
and 25 seconds for spelling. Quiz pads retain typos. Either sibling can hand a phone
to Meredith. A correct answer silences the call and reveals the bird for six seconds.
Chrome and WebKit passed four handoffs, all eight questions, a short 375×350 spelling
viewport, rejected spectator input, a bird retry and all five identifications. Chrome
also passed a silent timeout, two losses and team reset. The four game wins in this
specific test use the debug shortcut. Lint, build and 51 unit tests passed.

- [ ] Check typing, selecting and correcting with the actual iPhone software keyboard.
- [x] Give both players keys to hold together. Include single-device, disconnect and host alternatives.
- [x] Sequence hush, bolts, unobstructed vault opening, light, gift close-up, seven scrambled
      letters and a personal greeting after the solve. Keep one confirmed restart.

Gemini Neon Extra High reviewed the hold, loading and fallback plan. Two separate
player phones hold for 1.5 seconds. One connected player gets a shared key. The
brass dial and Space always work. Phones renew every 200 ms and a missing release
expires after 650 ms. Letting go before the latch cancels progress. After it
latches the vault continues even if both phones leave.

The first five wins each award a letter. Bird Call awards the last two.
The TV keeps the same drops on retries and team resets. A fresh mission gets a new
order. After the gift close-up, players can type on the laptop or tap the tiles
on either phone. Shuffle keeps each draft intact. There are unlimited guesses
and no hints. The puzzle and solved screens each have a saved checkpoint.

## 7. Rehearsal and release

- [x] Prioritize initial assets, load upcoming scenes progressively, check memory and smoothness
      during the vault opening. Check cold and slow starts.
- [x] Extend repeatable captures to all briefings, victories, wipeouts, phone pads, quizzes,
      revealed bird and vault. Check saved progress, controls, audio and reduced motion.
- [ ] Rehearse on the actual TV with two physical phones and a spectator on home Wi-Fi.
      Test reconnect, shared phone, laptop-only, refresh, sound and casting latency.
- [ ] Prepare the surprise at the destination named by the solved clue.
- [x] Update the project notes, retire the old plan and prepare [the physical rehearsal](2026-REHEARSAL.md).
- [ ] Verify the chosen Christmas release revision on the actual setup if it changes after rehearsal.

### Automated rehearsal · December 12

The production build, ESLint and 53 unit tests passed. Chrome tested the lobby,
four handoffs, two player tabs, a spectator, retries and reset. Separate browser
contexts also joined through the real PeerJS broker. Austin disconnected, Madi
took over, and a replacement Austin rejoined. No physical phone was involved.
The full Chrome walkthrough reported zero console errors and zero unexpected
asset failures. The 2025 route loaded independently. Each skill game showed a
retry, then a team wipeout, and reset the saved locks in accelerated-clock tests.

The initial art preload fell from 71 WebPs (3,839,788 bytes before this loading
change) to four (510,988 bytes). The lobby then warms the court. Each round
warms the next in batches. Two cold Chrome runs showed the start control
at 198–204 ms locally and 929–943 ms at a simulated 4 Mbps with 120 ms latency.
The backdrop finished at 121–136 ms and 2,674–2,679 ms respectively.

The original 48 vault frames totalled 6,189,350 compressed bytes. Chrome displayed all
48 in both two-phone runs. The longest measured swing interval was 85 ms.
WebKit showed 47 frames and passed all three vault paths.
The peak of eight live 1280 × 720 bitmaps represents about 28 MiB of RGBA
pixels, down from about 169 MiB if all 48 were decoded together. The estimate
covers pixel storage alone. Zero live film bitmaps remained at the greeting. With 20 missing frames, the first test froze for nearly two
seconds mid-opening. The revised fallback checks the sequence before playback
and uses the two full-size stills if a run of frames is missing. Reduced motion
skips all frame requests. Both routes reached the greeting and confirmed reset.

### Playtest follow-up · December 13

- [x] Deduct 0.2 per heart lost after capping the judges’ mark at 10.0.
      A restored heart keeps Gerald in play and leaves the deduction intact.
      The target stays at 9.0. A late hurdle in Chrome turned 10.0 into
      9.7 / 9.8 / 9.9 on the paddles and a 9.8 gold medal. The same 240
      simulated courses produced unchanged win counts at four reaction speeds.
- [x] Show **Go to the vault** after Meredith’s last bird. The laptop, one
      player phone and two player phones each get their own instructions.
      Spectators never count as a player phone.
- [x] Replace the stepped WebPs with the original six-second, 24 fps movie.
      Removing its audio and moving the MP4 index to the front produced a
      3,499,077-byte file. It preloads during Birds. The dial winds back,
      spins twice and retracts at the door swing. The game supplies the
      sounds. The video and spin are skipped under reduced motion.
      Chrome and WebKit reached the end of the 144-frame clip and also
      finished with the movie blocked. Separate Chrome checks covered
      denied playback and a stall mid-spin. Check casting on the actual TV.

The contact sheet masks the final answer. It still spoils the two surprise rounds.
Only share it with people helping to prepare the game. See the rehearsal guide
for exact commands, coverage and what remains to check in the room.
