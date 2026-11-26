# Skylark Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Stalkerindie/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Stalkerindie/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Skylark Run is an original offline flight game for a desktop browser. You fly a small prop plane over a seeded coast of fields, water, ridges, and a home runway. The job is simple to read and hard to finish cleanly: thread five glowing target rings in order, manage throttle and attitude, then bring the Skylark back to the runway before the clock and your nerve run out.

The view is a chase camera with the aircraft always in frame. The instrument panel stays lit with an artificial horizon, altitude, airspeed, heading, throttle, vertical speed, and a compass/minimap, so the screenshots show the same information the pilot uses in play. Everything is drawn by the game's own canvas code and every sound is synthesized with WebAudio; there are no external assets, libraries, fonts, or network requests.

## What is in the game

- **Complete flight loop** — title/start, takeoff-ready approach, five ordered rings, score and timer, landing evaluation, crash/game-over, pause, and restart.
- **Recognisable terrain** — coast water, patchwork fields, roads, trees, villages, mountain ridges, clouds, and a marked runway with threshold stripes and approach lights.
- **Readable instruments** — HUD altitude/speed/heading, artificial horizon, throttle bar, vertical-speed readout, objective arrow, minimap, and compass.
- **Keyboard and mouse control** — pitch, roll, yaw, throttle, brake/boost, pause, restart, and optional mouse steering while the pointer is held.
- **Deterministic screenshot scenes** — `?shot=start|play|end&seed=N` renders repeatable start, ring-flight, and landed scenes and sets `window.__shotReady` when the frame is ready.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Any static server for `game/` also works.

## Controls

| Input | Does |
| --- | --- |
| W / S | Increase / decrease throttle; hold W to take off |
| Arrow Up / Arrow Down | Pitch down / pitch up; pitch up at speed to lift off |
| Arrow Left / Arrow Right | Roll left / roll right |
| A / D | Yaw left / right |
| Hold mouse and move | Gentle steering |
| Space | Brake |
| Shift | Boost |
| P | Pause |
| R | Restart |
| Enter | Start / confirm |

## Entry layout

`game/index.html` is the playable static game. `main.ts` stages `game/` and `screenshots/` into the output directory and writes `dossier.json` through `vendor/makefun-game.ts`. `shots.json` names the three deterministic screenshot scenes used for the entry renders.
