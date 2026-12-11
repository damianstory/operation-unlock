# Plan review log — Operation Unlock 2026

Append-only.

## Setup (2026-12-09)

- Host / planner / coordinator: Claude Code (model `claude-fable-5-2`).
- Plan reviewer: Gemini through the Antigravity CLI (`agy` 1.5.24), on the user's explicit request ("review the plan with gemini neon extra-high").
- Requested reviewer model: `gemini-4-neon-xhigh` (listed by `agy models`). Effort is the slug's last part.
- Builder: Claude (host). Final inspector: default (fresh Codex session), not yet run.
- Plan: `PLAN.md`. Log: `PLAN-REVIEW-LOG.md`. Max plan-review rounds: 5.
- Read folder for the reviewer: `/private/tmp/claude-501/s/027493039015/scratchpad/spec` (the author's spec, `SPEC.md`).
- Data note: the plan, the spec and every repo file the reviewer opens go to Google.
- Scope: plan review before any build. The pasted spec asks for the build after the review.
- Note: the skill's Gemini path was tested on `agy` 1.5.14/1.5.15. This Mac has 1.5.24. The live probe script is not installed here, so it was not run. The runner's own checks still fail closed.
- Run artifacts: `/private/tmp/claude-501/s/027493039015/scratchpad/claudex` (outside the checkout).

## Round 1 — Gemini (`gemini-4-neon-xhigh`, observed `gemini-4-neon-xhigh`, agy 1.5.27) — verdict REVISE

- Plan SHA256: 89675d60fbc1db784357875a3e22ec6cd6f23479c2a5d928595ef41955b84278
- Result: `/private/tmp/claude-501/s/027493039015/scratchpad/claudex/claudex-bkqyxp9h/result.json` (full response kept there; 42 file reads, 420 s, no refused tools).
- Coverage reported: PLAN.md, SPEC.md, all config files, all 2025 source files, docs/TECH_SPECS.md.
- Limitations reported: static review only; binary assets, package-lock, docs/PRD.md, docs/DESIGN_SPECS.md not read; package versions not pinned.

Findings and host dispositions:

| ID | Sev | Finding (short) | Disposition |
|---|---|---|---|
| F-01 | high | One phone alone, or a dropped phone, cannot shoot (no shooter fallback) | Accepted. D10 effective-roles table. |
| F-02 | high | Envelope has no `to`/direction; no clientId→connection map; hello/helloAck not typed; unjoined peers not rejected | Accepted. D16 rewritten; `net/protocol.ts`. |
| F-03 | high | Room-code rotation inside peer transport; StrictMode/reload id race; no re-join; roles never released; one merged status | Accepted. Session-owned room life cycle, re-join, role release, split status. |
| F-04 | high | Stage 3 boss missing from refill, guinea pull, K key, anti-stuck; no core hit cooldown; moving shield physics; preview | Accepted. D5, D6, D8, D11, D12, D23. |
| F-05 | medium | `npm run lint` fails on unchanged 2025 files | Accepted (verified on base commit). ESLint ignores `src/legacy2025`. |
| F-06 | medium | Springboard underside, upward catch, NaN guards, fire/aim race, slow-mo clocks, end-of-shot order, hold-button cleanup | Accepted, all parts. |
| F-07 | medium | localStorage in Node tests; stage not persisted; stateSync gaps; quiz guards; auto-advance; hype gating; sound badge | Accepted, except `catcherX` in stateSync (not needed: catcher pad sends an absolute target). |
| F-08 | low | Missing `/vite.svg` (404); trailing slashes; Shift+D vs D | Accepted (verified). |

## Round 2 — Gemini (`gemini-4-neon-xhigh`, same conversation, resumed) — verdict APPROVED

- Plan SHA256: 70048480f1fdec30b38c6d13f8b6645a857c63e5f47d9d87dce84e14603ab629
- Result: `/private/tmp/claude-501/s/027493039015/scratchpad/claudex/claudex-e5aadc78/result.json` (97 s, 1 file read).
- Reviewer summary: all 8 round-1 findings resolved, no material regressions.
- F-09 (low, non-blocking): `PublicState` should also carry the shot's mid-air move (`midAirMove: 'slam' | 'flip'`), so a lone phone labels the in-flight button correctly. Disposition: accepted as a build detail. The plan text is not changed, so the approval hash stays valid; the build adds the field.
- Limitations reported: static review only; binary assets, package-lock, docs/PRD.md, docs/DESIGN_SPECS.md not read.
- Rounds used: 2 of 5.

## Build

- Authorization: the user's spec asks for the build after the plan review.
- Builder: Claude (host), in the checkout. Pre-build commit: fac1610.
- Build done by Claude in the checkout (not committed). Proof run by the host on the final tree:
  `npm run build` exit 0; `npm run lint` exit 0; `npx vitest run` 3 files, 34 tests passed.
- Browser checks done (Vite dev server, built-in browser): `/` intro, lobby with QR, all 3 stages, mouse + Space, stage-clear auto-advance, Family Finale (TV keys and phone taps, wrong answer does not block), Vault Reveal, zero console errors; `/join/CODE`, `/join?room=code`, `/join/CODE/` controller tabs over BroadcastChannel: role pick, aim, fire, mid-air move, catcher, cheers, hype meter bonus ball; one-phone fallback (criterion 14); TV reload keeps the room and phones re-join (criterion 15); the PeerJS path with `?transport=peer` in both tabs; `/2025` menu, briefing, maze, sprites, movement. `vite preview`: `/`, `/2025`, `/2025/`, `/join/ABCD`, `/join?room=ABCD`, `/join/ABCD/` all return the app.
- Not checked: two real phones on Wi-Fi, iOS Safari, a real Chromecast.
- Deviations from the plan text (no change to behaviour the plan promises, unless noted):
  1. The phone pads are in one file, `controller/pads.tsx`, not five files.
  2. The phone's id and role are kept in `sessionStorage` (per tab), not `localStorage`, under the same key name. Reason: two controller tabs in one browser must be two different phones (the plan's own local test). Effect on a real phone: a closed tab that is opened again picks its role again.
  3. `engine/preview.ts` is a method (`Game.getPreview`). `HypeMeter`, `MuteToggle`, `SoundBadge` are inline; `Tumblers.tsx` and `ConfettiCanvas.tsx` were added.
  4. `PublicState` also has `midAirMove` (F-09) and `aimMax`.

## Final inspection — NOT DONE

- Fresh Codex inspection was started (`inspect --host claude --builder claude --base fac1610`). It failed before any review: Codex CLI 0.175.0 reported "You've hit your usage limit ... try again at Dec 10th, 2026 8:19 AM". Run folder: `/private/tmp/claude-501/s/027493039015/scratchpad/claudex/claudex-wxm58vw8`.
- No other provider was used in its place (no silent fallback). The built code has had no independent inspection. Options for the user: run the Codex inspection after the quota resets, or name Gemini as the inspector.

## Redesign after play-test (2026-12-09) — not reviewed

- User feedback on the Peggle first pass: too quick, too much chance, unclear objective, no risk of failing. Asked for separate skill mini-games (basketball, boba, guinea pigs, protein) played back and forth, then a final bird-call round, and said to build without waiting for approval.
- The Peggle version is kept as `git stash` entry "Operation Unlock 2026 first pass: Peggle version".
- Gemini (`gemini-4-neon-xhigh`, Antigravity CLI, print mode, no file access, run from an empty folder) was asked for design ideas, not for a review. The prompt used "Player A / Player B", not the children's names. Its main advice, all taken: keep the Space-Invaders game; make basketball a slider-for-power shot against a clock; give boba customer orders; replace the jump-runner with three gym levels and up/down buttons; make each retry a little kinder.
- Built by Claude: `src/game2026/minigames/*`, `host/screens/MiniGameScreen.tsx`, `host/screens/BirdRound.tsx`, new phone game pad, new `move` / `action` messages. Removed: the peg engine, renderer, stage screen and family quiz.
- Proof on the final tree: `npm run build` exit 0, `npm run lint` exit 0, `npx vitest run` 3 files / 28 tests passed.
- Browser checks: each mini-game draws and takes laptop input with zero console errors; phone pad (two-button) moves the guinea pig; bird round: 3 wrong answers restart it, 5 right answers open the vault reveal; bird audio file is requested.
- Not checked in the browser: play at full speed, and the "mission failed / try again" card (the preview pane was hidden, so the page clock almost stopped). Losing is covered by the unit tests only.
- This redesign has had no independent plan review and no independent code inspection.
