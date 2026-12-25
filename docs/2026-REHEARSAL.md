# Christmas 2026 rehearsal

**Keep this guide away from the players.** It describes both surprise rounds.
The [roadmap](2026-ROADMAP.md) tracks the build. This rehearsal runs locally.

## Before the family arrives

1. Privately solve the final word and prepare a surprise at the location
   Cody sends the players to. The [clue rules](../src/game2026/state/clues.ts)
   contain the answer. Keep rehearsal screenshots away from the players.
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
   keep the laptop awake. The local preview supports direct WebRTC with
   internet signalling. Rehearse on the deployed game to exercise the
   automatic relay as well. Bring the laptop keyboard within reach. If
   mirroring adds too much delay, try a wired display connection.
4. Run the dress rehearsal in a separate browser profile. Saves follow the
   browser and address. Before the real game, confirm the starting profile
   shows the opening curtain and no unlocked locks. Close the rehearsal TV
   tab and stop the temporary preview with Control+C when finished.

## Physical checks still open

- [ ] Confirm the surprise is ready before starting the game.
- [ ] Check that each of the first five wins shows one readable letter.
      Look for two different letters on Meredith’s final handoff.
- [ ] Sit at the farthest seat. Read the clock, order tickets and volleyball cues.
      Check the TV edges and make sure the room QR scans from the couch.
- [ ] One gesture starts the intro with sound. M toggles mute. Check the voices,
      music balance and the [12 bird recordings](2026-BIRDS.md) on the TV speakers.
- [ ] Connect Austin, Madi and one spectator over the actual home Wi-Fi.
      Scan and pick a name right away. The phone should highlight the choice
      until the TV confirms it. Try a second phone on cellular data and have
      the spectator type the code at `/join`. If a phone is still waiting
      after seven seconds, check the room number, then tap **Try again**.
      Verify the turn switches, sibling assist, family cheers and J for late joining.
- [ ] Wait for both names to show Connected, then select **Start mission** on
      the TV. The same opening plays for shared phone and laptop starts. Check
      that phones stay quiet, the film fills the stage, and the ball bounces
      into Austin’s instructions. M toggles mute and film captions. Return Home
      and resume without replaying the film. Reset for a fresh screening.
- [ ] Try a shot, a quick cup switch, two-finger fire and steering, and a volleyball
      return. Check that casting latency feels fair.
- [ ] Lose twice in a later round. Continue from a phone, check the third try
      starts on that round, then return Home and check the saved letters and locks.
- [ ] In **Cody’s Rally**, slide Gerald onto the ring. Keep one thumb on the
      slider and tap **BUMP!** with the other when the TV cue turns green.
      Rotate the phone and try again. Miss once and check that you lose one
      heart and keep your earlier returns. Return 12 balls to open lock four.
- [ ] Try the same round directly on a touch screen in landscape. Slide on
      the left half of the court and tap the right half to bump. On a laptop,
      use ← → and Space, or aim with the mouse and click.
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
- [ ] Read all seven scrambled tiles from the couch. Tap them on one phone
      while building a different answer on the other. Try a wrong order.
      Only the submitting phone should show the retry message. Shuffle
      should change the order on all screens and keep both drafts.
- [ ] On the TV laptop, type the word and press Enter. M enters a letter here.
      Listen for Cody’s bark and the mission callout. Refresh the TV and check
      the answer stays up without another bark. Play Again asks for confirmation.
      Escape cancels the reset.

## Private shortcuts

Use Shift+D on the TV to jump to a screen during rehearsal. Shift+N completes
a round outside a text field. Both can affect saved progress. Keep them away
from the players. Normal laptop play uses arrows or mouse for movement, Space
or click for action, A–D or 1–4 for answers, and R to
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
captures to `.cache/visual-check/`. The contact sheet masks the final answer
but still shows the surprises. The skill game captures use a real first
basket and control gestures, then the win shortcut. Unit tests play the game
simulations. The loss checks accelerate the browser clock. Quiz checks solve
the questions, attempt simultaneous and spectator answers, and retry the birds.
The vault tests exercise laptop and phone prompts, independent holds, dropped input, movie playback, a failed download,
reduced motion, simultaneous submissions, separate drafts, spectator rejection,
saved checkpoints and confirmed reset. Use `VERIFY_PEER=1 npm run verify:visual`
to also connect separate local Chrome contexts through the live PeerJS broker.
That extra check needs internet access. It cannot measure home casting latency.

## Phone relay check

The deployment uses a Node WebSocket function at `/api/relay` and a dedicated
unpooled Postgres connection per active function instance. Configure
`DATABASE_URL_UNPOOLED` only on the server. The relay shares live messages
through Postgres notifications and reserves room identities with advisory
locks. No migrations or game tables are needed. Both ends can reconnect
after a function restart. The TV still owns the game and all saves.

To test with WebRTC disabled, build the app and run `npm run verify:join`
with Playwright Chromium and WebKit installed. Set `PGHOST` to a local
Postgres socket directory, `PGUSER` and `PGDATABASE` to a local test user
and database, and leave `DATABASE_URL_UNPOOLED` unset. The test uses two
independent relay instances, checks competing role requests, and drops
connections on purpose. Use `?transport=relay` on a hosted TV or phone
to force that path during a rehearsal.

With the same setup, run `npm run verify:join -- --volleyball` for full
rounds with an emulated iPhone SE and Pixel 7. This tests both orientations,
a reconnect during a bump, shared-phone play, the fourth lock and the
transition to Homework. Screenshots go in `.cache/visual-volleyball/`.
Use the actual phones and TV for the casting latency check.
