# Lanterns of the Sunken Garden

An original maze game for the make.fun bounty
**best-maze-game-20261212-1200** ("Make the best maze game").

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/tulankganteng/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/tulankganteng/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

## The game

Five hedge mazes sunk under one long night. You are the keeper, and
your lantern is the only honest light: the garden is dark beyond its
glow, explored ground stays dimly remembered, and the map on the
right fills only where you have actually walked.

- **A complete maze game** — a visible hedge maze, a brass key hidden
  far from the start, an EXIT gate that stays locked until the key is
  in hand, garden lanterns to light, a map that fills as you explore,
  and every garden timed against par with every step counted.
- **Depth** — gardens grow bigger, darker and better guarded (more
  lanterns, more Gloom Moths). Tools change the route: an echo pulse
  spends lantern oil to ping the exit on the map, chalk marks record
  the path you trust, oil flasks widen your light, and each lit
  lantern becomes a checkpoint. A wrong turn costs time, oil, and
  possibly a moth: Gloom Moths patrol, hunt by line of sight, and a
  catch adds +10 seconds and wakes you at your last lit lantern.
- **Feel** — smooth movement with wall sliding, sprint on stamina,
  flickering lantern light, particles, a red flash on a catch, and a
  gate that lands with light and chimes when it opens.
- **Original** — its own garden, keeper, moths, names, art and sounds,
  all drawn and synthesised in code. No commercial game's names,
  characters, art or music.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with
any static server — `node serve.ts` opens it at
http://localhost:8080). No build step, no network requests.

- **Move:** WASD or arrow keys. **Sprint:** hold Shift (stamina).
- **Echo pulse:** Space — spends oil, pings the EXIT on the map.
- **Chalk:** C or click — drop a ✕ mark (14 at a time).
- **P** pause · **M** mute · **R** replant the garden.
- Sounds are tiny WebAudio syntheses generated in code — no audio files.

## Files

- `game/index.html` — the page; `game/src/` holds one file per job:
  `main.js` (boot and loop), `world.js` (gardens, keeper, moths,
  clock, steps, score), `maze.js` (maze growing, distances,
  pathfinding, line of sight), `render.js` (hedges, lantern light,
  map, HUD, screens), `input.js` (keyboard and mouse), `audio.js`
  (synthesised sounds), `config.js` (every number that shapes the
  game), `random.js` (seeded random), `shots.js` (deterministic
  screenshot scenes).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `/output/dossier.json`.
- `screenshots/` — 4 real renders of the game's own code: title,
  mid-maze play with a moth chase, the open exit gate, and dawn.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
