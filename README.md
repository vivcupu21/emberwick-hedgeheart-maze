# Emberwick — The Hedgeheart Labyrinth

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=emberwick)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/vivcupu21/emberwick-hedgeheart-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=emberwick)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/vivcupu21/emberwick-hedgeheart-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=emberwick)

Three hedge gardens, one lantern. Walk each maze by lantern light, gather the
sunseeds that unbar the exit gate, and finish with the fewest steps in the
least time. The lantern map inks in as you walk, thorn beds add 5 seconds,
oil flasks keep your light wide, and every run is timed and counted.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step.

- **WASD / arrow keys** — walk
- **Mouse click** — pathfind to a tile (any key takes back control)
- **Shift** — hurry (drains breath)
- **P** pause · **R** restart garden · **M** sound on/off

Add `?seed=anything` to the URL to regrow the gardens from a chosen seed and
race a friend on the same hedge.

## Layout

- `main.ts` — entrypoint: copies `game/` + `screenshots/` to the output and
  writes `dossier.json` via `vendor/makefun-game.ts`
- `game/` — the playable game (HTML/CSS/JS, canvas-drawn, synthesized audio)
  - `game/src/maze.js` — seeded hedge generation, sunseeds, thorns, pathfinding
  - `game/src/render.js` — lantern-lit scene + filling map
  - `game/src/game.js` — run state, input, timer, scoring
  - `game/src/audio.js` — WebAudio sound, no audio files
  - `game/src/rng.js` — deterministic seeded randomness
- `screenshots/` — real renders of the game

Built for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=emberwick).
MIT licensed.
