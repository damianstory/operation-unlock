# Christmas 2026 rehearsal

**Keep this guide away from the players.** It describes both surprise rounds.
The [roadmap](2026-ROADMAP.md) tracks the build. The game runs from the
`codex/buzzer-beater-2026` branch. No production deployment is part of this rehearsal.

## Before the family arrives

1. With the gift still open, compare the four characters in `CONFIG.code` in
   [config.ts](../src/game2026/config.ts) with the physical lock in order.
   The source flags this value for replacement. Prove it twice with the lock
   off the gift. Keep the combination out of screenshots, logs and messages.
   The static app includes the value in its JavaScript. Treat it as a Christmas
   surprise, never as a security credential.
2. For a laptop-only check, open the local preview. For a physical rehearsal,
   use a trusted home network. From the game worktree, build and start the
   temporary preview below. Use the **Network** address it prints on the
   laptop so the QR encodes that same address. A QR containing `127.0.0.1`
   or `localhost` only works on the original computer.

   ```sh
   npm run build
   npm run preview -- --host 0.0.0.0 --port 4197 --strictPort
   ```

3. Mirror the laptop to the TV, go full screen, set audio output to the TV and
   keep the laptop awake. The phone connection uses an internet signalling
   service. Bring the laptop keyboard within reach. If mirroring adds too much
   delay, try a wired display connection.
4. Run the dress rehearsal in a separate browser profile. Saves follow the
   browser and address. Before the real game, confirm the starting profile
   shows the opening curtain and no unlocked locks. Close the rehearsal TV
   tab and stop the temporary preview with Control+C when finished.

## Physical checks still open

- [ ] Confirm the real lock and the final on-screen characters match. If the
      configured value changes, rebuild and repeat the check on that revision.
- [ ] Sit at the farthest seat. Read the clock, lane warnings and judge scores.
      Check the TV edges and make sure the room QR scans from the couch.
- [ ] One gesture starts the intro with sound. M toggles mute. Check the voices,
      music balance and the [12 bird recordings](2026-BIRDS.md) on the TV speakers.
- [ ] Connect Austin, Madi and one spectator over the actual home Wi-Fi.
      Verify the turn switches, sibling assist, family cheers and J for late joining.
- [ ] Wait for both names to show Connected, then select **Start mission** on
      the TV. The same opening plays for shared phone and laptop starts. Check
      that phones stay quiet, the film fills the stage, and the ball bounces
      into Austin’s instructions. M toggles mute and film captions. Return Home
      and resume without replaying the film. Reset for a fresh screening.
- [ ] Try a shot, a quick cup switch, two-finger fire and steering, and rapid
      lane changes. Check that casting latency feels fair.
- [ ] Check Gerald's score on a late hit. A 10.0 should drop to 9.8 and
      stay there even if the family restores the heart.
- [ ] Sleep one phone mid-round. Try the shared controller, then reconnect.
      Refresh the TV after a win and confirm the saved locks. Close both
      controller tabs and try a round with just the laptop.
- [ ] On an iPhone, focus the spelling field, select and correct a typo, and
      submit with the software keyboard open. Check portrait and landscape.
- [ ] Hand a player phone to Meredith. Replay a sound in questions 1–3.
      In questions 4–6, check that the bird is visible in colour from the couch,
      the phone has no replay button and R stays silent. Check the three-strike
      retry and return to the two players. Hold both keys for 1.5 seconds. Check
      the shared key or hold Space if a phone goes away.
- [ ] With only the laptop, choose **Go to the vault** after the birds.
      Hold Space or press and hold the brass dial. Watch for two turns,
      the bolts releasing and the door swinging clear. Reduced motion
      uses a still transition instead.
- [ ] Read the final combination from the couch. Leave it up while opening
      the gift. Play Again asks for confirmation. Escape cancels the reset.

## Private shortcuts

Use Shift+D on the TV to jump to a screen during rehearsal. Shift+N completes
a round outside a text field. Both can affect saved progress. Keep them away
from the players. Normal laptop play uses arrows or mouse for movement, Space
or click for action, up/down for Gerald, A–D or 1–4 for answers, and R to
replay a call. Hold Space or the centre dial to open the vault.

## Repeatable software checks

Run from this worktree with Chrome, Playwright and ffmpeg available.

```sh
npm run build
npm run lint
npx vitest run
npm run verify:visual
```

The visual check serves the build on loopback port 4179. It writes local
captures to `.cache/visual-check/`. The contact sheet masks the combination
but still shows the surprises. The skill game captures use a real first
basket and control gestures, then the win shortcut. Unit tests play the game
simulations. The loss checks accelerate the browser clock. Quiz checks solve
the questions, attempt simultaneous and spectator answers, and retry the birds.
The vault tests exercise laptop and phone prompts, independent holds, dropped input, movie playback, a failed download,
reduced motion and confirmed reset. Use `VERIFY_PEER=1 npm run verify:visual`
to also connect separate local Chrome contexts through the live PeerJS broker.
That extra check needs internet access. It cannot measure home casting latency.
