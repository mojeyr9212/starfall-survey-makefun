# Starfall Survey

An original space exploration game for the make.fun bounty
["Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the survey ship **Kestrel-9** across a procedurally generated sector of
nine worlds. Survey every planet, keep her fuelled, keep her hull whole, and
bring the data home.

## Play it

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. The game is plain static
files — no build step, no network requests, no external assets. Every visual
is drawn with canvas paths and gradients; every sound is synthesized with
WebAudio.

## How to play

| Input | Action |
|---|---|
| Mouse | Steer the ship |
| `W` / `↑` or mouse button | Thrust |
| `Shift` | Boost (burns fuel faster) |
| `S` / `↓` | Brake |
| `E` (hold) | Survey a planet in range |
| `P` / `Esc` | Pause |
| `M` | Sound on/off |
| `R` | New sector (on the end screens) |

- **Goal:** survey all 9 planets before the ship is destroyed or stranded.
- **Fuel** drains as you thrust. Yellow pods scattered through the sector
  refuel you; white kits with a red cross repair the hull.
- **Hazards:** drifting asteroids (impacts damage the hull and knock you off
  course) and the radiation shell of the star Aether Prime at the sector's
  heart.
- **Score:** data cores and salvage credits from each survey, plus time,
  fuel and hull bonuses for a completed survey.
- The **survey log** (right panel) records everything you find, the
  **sector map** (bottom right) tracks your progress, and edge arrows point
  to worlds still unsurveyed.

Each sector is generated from a seed, so every run charts a different mix of
verdant, oceanic, volcanic, crystal and other worlds — each with its own
yields and its own line for the log.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the make.fun kit's dossier library, unchanged.
- `game/` — the playable game (`index.html` + ES modules under `src/`:
  `config`, `random`, `world`, `game`, `render`, `input`, `audio`, `shots`,
  `main` — one job each).
- `screenshots/` — real renders of the game, staged by `game/src/shots.js`
  through the scenes named in `shots.json`.
- `serve.ts` — a tiny local server for `game/` (development only).

## License

MIT — see `LICENSE`.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) [![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mojeyr9212/starfall-survey-makefun/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) [![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mojeyr9212/starfall-survey-makefun/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
