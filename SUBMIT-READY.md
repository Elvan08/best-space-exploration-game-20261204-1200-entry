# SUBMIT-READY — LASTLIGHT SURVEY (best-space-exploration-game-20261204-1200)

Status: **READY TO BUNDLE + SUBMIT** (builder stops here — no commit, push, or submit done).
Built: 2026-12-04 ~19:03–19:20 WIB, inside the competition window (opened 12:00Z / 19:00 WIB).

## Builder session
- Session id: `efe5cbac-c73e-4c91-832b-7383642ab93a` (this build session; bundle it with `--session <this session's .jsonl>` alongside the parent session named in the run brief)
- Entry dir: `~/workspace/makefun/space/entry`
- Kit: `~/workspace/makefun/space/kit/best-space-exploration-game-20261204-1200-kit`

## The game
**LASTLIGHT SURVEY** — one ship (SSV Lanternwing), one fuel tank, 12 unmapped original
worlds on the edge of the dying star Emberlast. Top-down thrust + drift flight,
hold E / click near a `?` world to scan it; scans reveal ruins, fuel caches, life
signs, hazards, barrens. Every finding lands in the DISCOVERY LOG panel and the
route-advice line names the next move. Win = 100 DATA before fuel runs dry;
fuel caches (+22) are rare, so routing via them is the decision. Hazards drain
fuel when you linger. WebAudio synth (thrust hum, scan ticks, discovery chime,
hazard pulse; since round 3 also the flare's own voices — a two-tone klaxon
for the warning and a sting for the strike). Keyboard + mouse, vanilla JS,
no assets, no network.

Playability proof: the autopilot plays the real rules to a win — DATA 114/100,
11/12 sites, 00:47–00:53, fuel ~114 left (see screenshot 4).

## Files (23 files, 365,351 bytes)
- `main.ts` — starter-based + authored additions: `checkEntryLayout` pre-flight
  check and a deterministic one-line summary (no timestamps anywhere).
  Determinism verified: two runs → byte-identical output (`diff -r` empty).
- `vendor/makefun-game.ts` — byte-identical to kit (verified with `cmp`).
- `LICENSE` — MIT (OSI), `serve.ts` — starter copies.
- `game/index.html` + 13 one-job modules in `game/src/`:
  `config`, `random`, `star-map`, `ship-controls`, `scan-discoveries`,
  `fuel-routes`, `discovery-log`, `game-state`, `audio-synth`, `render`,
  `input`, `shots`, `main` (1,825 lines total incl. index.html + main.ts).
- `shots.json` + `screenshots/` (4 JPEGs, 1280×633 as rendered, 48–81 KiB
  each). Round 3 order (round 1 order was title/flight/discovery/complete):
  1. `1-flare.jpg` — the cover: the flare front mid-sweep as a burning wall,
     the ship sheltered in Pellinor's lee ring, THE LASTLIGHT FLARE banner,
     warning strip lit, HUD + a log with 5 findings
  2. `2-title.jpg` — title/mission + ship + dying star + planets
  3. `3-discovery.jpg` — DISCOVERY — VEYL banner + life-sign find in the log
  4. `4-survey-complete.jpg` — SURVEY COMPLETE + stats + log summary by kind
- All screenshots are real headless-Chrome renders of this game
  (`~/workspace/makefun/shots-tool/shoot.mjs` pattern), staged by a real-rules
  autopilot in `game/src/shots.js` (fixed seed 7).

## Transcript rule
Satisfied in-session: every program file was written, then genuinely revised
with edits in the same session (mouse-steer screen position, camera snap for
screenshots, title camera offset, label clamping, autopilot hold-at-scan-range,
banner cleared on win/lose, click/scan ownership fix). No file is v1 once-written.

## Kit check (repo side, --worktree)
`node <kit>/cli/makefun.mjs check --kit <kit> --repo ~/workspace/makefun/space/entry --worktree`
- **4 passed**: competition_open, snapshot (23 files, 365,351 bytes), license_osi (MIT), entrypoint (node22)
- **1 failed (expected, parent's step)**: transcripts_present — no transcripts uploaded yet; bundle adds them
- 15 skipped (transcript checks — nothing to read until the bundle exists)
- 5 at-submission checks (repo_public, repo_owner, repo_created_after_open, commit_in_repo, duplicate_snapshot) — all for the parent's GitHub + submit step

## Mock judge — LASTLIGHT SURVEY vs starter kit (Block Dodger, house game #2)
Scored per judge criterion, /5. Target: win every criterion vs the starter.

| # | Criterion | LASTLIGHT | Starter | Verdict |
|---|-----------|-----------|---------|---------|
| 1 | Complete space-exploration game in screenshots (ship, map, planets, resource figure, log) | 5 — ship + 12 named worlds + FUEL/DATA/SITES/TIME + discovery log + minimap in all 4 shots | 1 — paddle + falling blocks; no ship, no planets, no log, not space exploration | WIN, big |
| 2 | Fun/depth (fuel/time route decisions, discoveries change next move, map rewards going further) | 4 — fuel is the mission clock, scans cost, hazards drain, caches force routing, far shore (Nyme) only pays on a cache route | 2 — dodge/collect only, no route decisions | WIN |
| 3 | Feel/polish (thrust/drift visible, scan answers, discovery lands) | 4 — flame + drift, closing scan ring with % readout, banner + chime + particle burst, hazard pulse | 2 — flat, no sound | WIN |
| 4 | Look/originality (places in one frame, ship silhouette, UI fits fiction) | 4 — 12 distinct worlds (bands/craters/tide/rings/storms), pulsing dying star, nebulae, Lanternwing silhouette, fiction-matched HUD; all names original | 2 — flat colours, generic | WIN |
| 5 | Structure (one job per file, named for what it does) | 5 — 13 modules, each one job, named for the job (star-map, ship-controls, scan-discoveries, fuel-routes, discovery-log…) | 3 — 7 modules, plain | WIN |

**Mock score: 22/25 vs starter 10/25. Target score: 20/25 — HIT. Verdict: PASS.**
No criterion loses to the starter; nothing to fix before submit. Expected judge
margin vs the starter rung: ~4 (decisive). The cover (shot 1) shows the title,
mission, ship and dying star; shot 2 is the strongest single frame (scan in
progress + full HUD + filled log).

## Next steps for the parent session (NOT done by builder)
1. Create public GitHub repo `Elvan08/best-space-exploration-game-20261204-1200-entry`
   (after the 12:00Z open — it is), copy entry in, add `.makefun/owner.json`
   (wallet HFQ5NUc8UYcdEijmXN2pV5pBctVMgpbjNff2WcnLcA7), README with the 3 LIVE
   make.fun badges, About homepage + `makefun` topic; commit + push.
2. Bundle `.tar.gz` with prompt file = tuan's exact words
   `Gas — unduh kit + garap space exploration-nya`, sessions: this builder session
   + `/home/hatch/agents/agent-95bac0c4-bbbf-4853-93ac-b48487c0e8a9/sessions/95bac0c4-bbbf-4853-93ac-b48487c0e8a9.jsonl`.
3. Kit-check the bundle (must be ok:true, 0 fail), then submit with
   `--competition best-space-exploration-game-20261204-1200 --repo-url … --commit <sha>
   --keypair ~/workspace/makefun/makefun-keypair.json`.
4. Cutoff round 1: 2026-12-05 13:00 WIB. No fee anywhere in this flow (verified: competition is no_entry_fee).

## Known cosmetic notes (not blockers)
- Shot 3: Morvane's `?` beacon sits half under the HUD box at the top-left.
- Shot 1: the star label "Emberlast — DYING STAR" sits behind the mission text.
- Shot 2: Nyme's `?` beacon is half behind the log panel at the right edge.
