# Kestrel Reach — Survey of the Ilyra System

[![Make.fun Bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Leaderboard](https://make.fun/badge/best-space-exploration-game-20261204-1200/llonelyboys-gif/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/llonelyboys-gif/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game, built for the [Make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no network, no build step, no libraries.

## The game

Pilot the survey ship **SV Kestrel** across the Ilyra system. Your mission: scan all six
targets — the desert world **Veyl**, the ocean world **Thessa**, the volcanic world **Karg**,
the ice world **Mirell**, the derelict ship **SS Meridian**, and the signal known as
**The Whisper** — collect twelve samples with your rover, and bring the survey home to
**Halcyon Gate**.

Fuel is finite, asteroids drift through the belt, and Ilyra's flares bite. A route is a
decision: thrust costs fuel, the star can refill your tanks if you dare fly close, and
Halcyon Gate sells your samples, refuels and repairs — for credits.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server).

| Input | Action |
|---|---|
| W / ↑ | Thrust |
| S / ↓ | Brake |
| A / D or ← / → | Steer |
| Click a world or anywhere | Autopilot to target / waypoint |
| Mouse wheel | Zoom the star map |
| E | Scan a nearby world or site |
| L | Land on a scanned planet |
| A / D (on surface) | Drive the rover |
| W / Space (on surface) | Hop |
| X | Lift off |
| F | Dock at Halcyon Gate (refuel · repair · sell) |
| P | Pause · M mute · R restart after the end |

**Win:** survey 6/6 targets, collect 12 samples, and return to Halcyon Gate.
**Lose:** hull reaches 0, or fuel reaches 0 with fewer than 20 credits for a rescue.

The HUD shows fuel, hull, credits, samples, survey progress, speed, target and mission
time; the discovery log on the right records everything you find. All sound is
synthesized live with WebAudio — no audio files. The system is seeded and deterministic:
the same build always deals the same stars, asteroids and terrain.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, `src/` (one file per job:
  `rng`, `data`, `audio`, `input`, `ship`, `world`, `surface`, `render`, `main`)
- `screenshots/` — real renders of the game's own code (title, orbit, surface, victory)
- `main.ts` — Node 22 entry program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged

## Verify locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
