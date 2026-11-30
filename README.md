# Glimmer Reef

A 2D survival game: Wren, a lantern-keeper, is stranded on a small island after a storm takes her tower, her boat, and the way home. Gather driftwood, stone, berries and fiber, build a campfire, a shelter and spike traps, survive the murk wisps that rise at night, and light the Signal Pyre to go home.

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Freshaaaa/survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Freshaaaa/survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

## How to play

- **WASD / arrows** — move
- **E (hold)** — gather driftwood, stone, berries, fiber
- **Click** — swing the lantern at murk wisps
- **B** — crafting menu, **1–4** — build campfire / shelter / spike trap / signal pyre
- **Q** — eat berries, **M** — sound on / off

Hunger drains over time; starving hurts. Wisps rise at night and hunt the lantern light — campfire glow slows and repels them, the shelter mends wounds, spike traps hurt them. Build the Signal Pyre (12 wood · 6 fiber) and light it to win.

## Run it

Static files, no build step, no network requests. Serve `game/` and open it:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

Deterministic screenshot scenes live at `?shot=1` (day, cover), `?shot=2` (night), `?shot=3` (gathering), `?shot=4` (building).

## Layout

- `game/index.html` — the page, one canvas
- `game/src/main.js` — loop and mode machine
- `game/src/config.js` — tuning and shared math
- `game/src/random.js` — seeded RNG (the island is the same every load)
- `game/src/input.js` — keyboard and mouse state
- `game/src/world.js` — island, resources, weather, day/night light
- `game/src/player.js` — Wren: move, gather, eat, lantern swing
- `game/src/creatures.js` — the murk wisps
- `game/src/craft.js` — the four recipes and placement
- `game/src/render.js` — all canvas drawing and night lighting
- `game/src/hud.js` — bars, inventory, hotbar, menus, screens
- `game/src/audio.js` — WebAudio synth bleeps (no audio files)
- `game/src/shots.js` — the deterministic `?shot=` scenes

Original idea, art, names and sounds — nothing copied from any commercial game. MIT licensed.
