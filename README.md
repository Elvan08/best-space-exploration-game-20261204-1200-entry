# LASTLIGHT SURVEY

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Elvan08/best-space-exploration-game-20261204-1200-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Elvan08/best-space-exploration-game-20261204-1200-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original top-down space exploration game for the make.fun bounty
[**Make the best space exploration game**](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

One survey ship, the SSV Lanternwing. One fuel tank. Twelve unmapped worlds
on the edge of a dying star, Emberlast. Fly out, scan what you find, and make
it home with a full survey before the tank runs dry.

- **Real flight** — thrust and drift, not rails: the ship keeps its momentum,
  so every approach is a decision about speed and angle.
- **Fuel is the mission clock** — scans cost fuel, hazards drain it, and rare
  fuel caches force the route. Going further pays, but only if the route home
  still closes.
- **Scanning answers** — hold E (or click) near a `?` world and the scan ring
  closes in: ruins, fuel caches, life signs, hazards, barrens. Every find
  lands in the DISCOVERY LOG and the route advice names the next move.
- **The Lastlight Flare** — Emberlast is dying violently. Every half-minute
  the star screams a warning, then a plasma front sweeps the whole Reach:
  caught in open space it burns 8 fuel off the hull, but a ship sheltered in
  a world's lee (the dashed teal ring) rides it out untouched. Routes become
  chains of shelter, and the DISCOVERY LOG records every strike and every
  narrow escape. The scream is literal: a two-tone klaxon sounds for the
  whole warning (its last pulse climbs as the star lets go), and a strike
  lands with a hard sting of its own — no other sound in the game is either,
  so the flare is heard before it is seen. The cover screenshot is the front
  itself, mid-sweep, bearing down on the world the ship shelters behind.
- **Win condition** — reach 100 DATA before the fuel runs out. Hazards punish
  lingering; the far shore only pays on a cache route.

## Play

Open `game/index.html` in a browser, or run `node serve.ts` and visit the
local address. Keyboard (WASD / arrows to thrust, E to scan) + mouse.
WebAudio synth: thrust hum, scan ticks, discovery chime, hazard pulse,
flare klaxon and strike sting.
Vanilla JS, no external assets, no network.

## Structure

- `main.ts` — entrypoint (starter-based, with authored additions)
- `game/src/` — 14 one-job modules: config, random, star-map, ship-controls,
  scan-discoveries, flare, fuel-routes, discovery-log, game-state,
  audio-synth, render, input, shots, main
- `screenshots/` — 4 real headless-Chrome renders of the game, the flare
  front mid-sweep as the cover
