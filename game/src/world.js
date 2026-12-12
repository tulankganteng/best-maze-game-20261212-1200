// The run itself: gardens, the keeper, lanterns, the brass key, the
// exit gate, Gloom Moths, chalk, oil, the clock and the step counter.
// Rendering reads this state; input nudges it; nothing here draws.
import { LEVELS, TILE, PLAYER, LANTERN, MOTH, SCORE, CHALK_MAX } from './config.js';
import { growMaze, distancesFrom, pathBetween, hasLineOfSight, farthestCells } from './maze.js';
import { makeRandom, levelSeed } from './random.js';
import { sfx } from './audio.js';

export const cellCenter = (cell) => ({
  x: cell.x * TILE + TILE / 2,
  y: cell.y * TILE + TILE / 2,
});

export function makeRun(runSeed) {
  return {
    seed: runSeed,
    phase: 'title', // title | playing | paused | levelClear | victory
    levelIndex: 0,
    level: null,
    totalTime: 0,
    totalSteps: 0,
    totalScore: 0,
    lanternsLitTotal: 0,
    lanternsTotal: 0,
    catches: 0,
    message: '',
    messageUntil: 0,
    clock: 0,
    lastClear: null,
  };
}

export function startLevel(run, levelIndex) {
  const spec = LEVELS[levelIndex];
  const seed = levelSeed(run.seed, levelIndex);
  const maze = growMaze(spec.cols, spec.rows, seed, spec.braid);
  const rand = makeRandom(seed ^ 0x51ab);

  const startCell = maze.at(0, spec.rows - 1);
  const dist = distancesFrom(maze, startCell);
  const byDistance = [...dist.entries()].sort((a, b) => b[1] - a[1]).map(([cell]) => cell);

  // The exit is the farthest cell in the garden. The brass key hides in
  // a far cell that is not on the exit's doorstep, so the route bends.
  const exitCell = byDistance[0];
  const keyCell = byDistance.find((cell) =>
    cell !== exitCell &&
    Math.abs(cell.x - exitCell.x) + Math.abs(cell.y - exitCell.y) >= 4 &&
    dist.get(cell) >= dist.get(exitCell) * 0.55) || byDistance[2];

  const lanternCells = farthestCells(maze, startCell, spec.lanterns + 2, 3)
    .filter((cell) => cell !== exitCell && cell !== keyCell)
    .slice(0, spec.lanterns);
  const oilCells = farthestCells(maze, exitCell, 3, 4)
    .filter((cell) => cell !== startCell && cell !== keyCell && !lanternCells.includes(cell))
    .slice(0, 2);

  const moths = [];
  for (let i = 0; i < spec.moths; i++) {
    const home = byDistance[Math.floor(byDistance.length * (0.35 + i * 0.18))] || exitCell;
    moths.push(makeMoth(home, rand));
  }

  run.levelIndex = levelIndex;
  run.level = {
    spec, maze, seed, rand,
    startCell, exitCell, keyCell,
    lanterns: lanternCells.map((cell) => ({ cell, lit: false, ...cellCenter(cell) })),
    oilFlasks: oilCells.map((cell) => ({ cell, taken: false, ...cellCenter(cell) })),
    keyTaken: false,
    gateOpen: false,
    moths,
    chalk: [],
    explored: new Set([startCell]),
    player: {
      ...cellCenter(startCell),
      vx: 0, vy: 0, facing: -Math.PI / 2,
      stamina: PLAYER.staminaMax, oil: LANTERN.oilMax,
      stepCarry: 0, walkPhase: 0, moving: false,
    },
    checkpoint: { ...cellCenter(startCell) },
    time: 0, steps: 0, score: 0,
    pulse: null,       // {x, y, age} while an echo ring expands
    exitPingUntil: 0,  // minimap shows the exit until this clock time
    flashUntil: 0,     // red edge flash after a catch
    particles: [],
    mothWarnedAt: -9,
  };
  run.phase = 'playing';
  say(run, `${spec.name} — find the brass key, light the lanterns, reach the gate.`);
  return run.level;
}

function makeMoth(homeCell, rand) {
  return {
    home: homeCell,
    ...cellCenter(homeCell),
    target: null, path: [], repathIn: rand.range(0, MOTH.repathEvery),
    state: 'patrol', wingPhase: rand.range(0, Math.PI * 2),
    facing: 0,
  };
}

export function say(run, text, seconds = 4.5) {
  run.message = text;
  run.messageUntil = run.clock + seconds;
}

export function playerCell(level) {
  return level.maze.at(
    Math.floor(level.player.x / TILE),
    Math.floor(level.player.y / TILE),
  );
}

// Circle against the maze walls: try each axis alone so the keeper
// slides along hedges instead of sticking to them.
function moveWithWalls(level, body, dx, dy, radius) {
  const tryMove = (nx, ny) => {
    const minCx = Math.floor((nx - radius) / TILE);
    const maxCx = Math.floor((nx + radius) / TILE);
    const minCy = Math.floor((ny - radius) / TILE);
    const maxCy = Math.floor((ny + radius) / TILE);
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const cell = level.maze.at(cx, cy);
        if (!cell) return false;
        const left = cx * TILE, right = left + TILE;
        const top = cy * TILE, bottom = top + TILE;
        const wall = 7; // hedge thickness in px
        if (cell.walls.west && nx - radius < left + wall && nx > left - radius && ny + radius > top && ny - radius < bottom) return false;
        if (cell.walls.east && nx + radius > right - wall && nx < right + radius && ny + radius > top && ny - radius < bottom) return false;
        if (cell.walls.north && ny - radius < top + wall && ny > top - radius && nx + radius > left && nx - radius < right) return false;
        if (cell.walls.south && ny + radius > bottom - wall && ny < bottom + radius && nx + radius > left && nx - radius < right) return false;
      }
    }
    return true;
  };
  if (tryMove(body.x + dx, body.y)) body.x += dx;
  if (tryMove(body.x, body.y + dy)) body.y += dy;
}

function burst(level, x, y, color, count = 18, speed = 130) {
  for (let i = 0; i < count; i++) {
    const angle = level.rand.range(0, Math.PI * 2);
    const v = level.rand.range(speed * 0.3, speed);
    level.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 30,
      life: level.rand.range(0.4, 0.95), age: 0, color,
      size: level.rand.range(2, 4.5),
    });
  }
}

export function updateRun(run, input, dt) {
  run.clock += dt;
  const level = run.level;
  if (!level) return;
  updateParticles(level, dt);
  if (run.phase !== 'playing') return;

  const player = level.player;
  level.time += dt;
  run.totalTime += dt;
  player.oil = Math.max(0, player.oil - LANTERN.oilDrain * dt);

  // --- movement, stamina, steps -------------------------------------
  const wantsSprint = input.sprint && player.stamina > 1 && (input.moveX || input.moveY);
  const speed = wantsSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (wantsSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);

  const beforeX = player.x, beforeY = player.y;
  moveWithWalls(level, player, input.moveX * speed * dt, input.moveY * speed * dt, PLAYER.radius);
  const travelled = Math.hypot(player.x - beforeX, player.y - beforeY);
  player.moving = travelled > 0.4;
  if (player.moving) {
    player.facing = Math.atan2(player.y - beforeY, player.x - beforeX);
    player.walkPhase += travelled * 0.09;
    player.stepCarry += travelled;
    while (player.stepCarry >= PLAYER.stepLength) {
      player.stepCarry -= PLAYER.stepLength;
      level.steps++;
      run.totalSteps++;
      if (level.steps % 2 === 0) sfx.step();
    }
  }

  // --- the map fills as you go --------------------------------------
  const here = playerCell(level);
  if (here) {
    level.explored.add(here);
    for (const dir of [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }]) {
      const near = level.maze.at(here.x + dir.dx, here.y + dir.dy);
      if (near) level.explored.add(near);
    }
  }

  // --- tools: echo pulse and chalk ----------------------------------
  if (input.pulseQueued) {
    input.pulseQueued = false;
    if (player.oil >= LANTERN.pulseCost) {
      player.oil -= LANTERN.pulseCost;
      level.pulse = { x: player.x, y: player.y, age: 0 };
      level.exitPingUntil = run.clock + 3.2;
      sfx.pulse();
      say(run, 'The echo answers: the gate glows on your map for a moment.', 3);
    } else {
      say(run, 'Not enough oil for an echo pulse. Find a flask.', 3);
    }
  }
  if (level.pulse) {
    level.pulse.age += dt;
    if (level.pulse.age > 1.4) level.pulse = null;
  }
  if (input.chalkQueued) {
    input.chalkQueued = false;
    dropChalk(run);
  }

  // --- pickups --------------------------------------------------------
  for (const lantern of level.lanterns) {
    if (!lantern.lit && Math.hypot(player.x - lantern.x, player.y - lantern.y) < 34) {
      lantern.lit = true;
      level.score += SCORE.lantern;
      run.totalScore += SCORE.lantern;
      run.lanternsLitTotal++;
      level.checkpoint = { x: lantern.x, y: lantern.y };
      burst(level, lantern.x, lantern.y, '#ffcf5c', 22, 150);
      sfx.lantern();
      const lit = level.lanterns.filter((l) => l.lit).length;
      say(run, `Lantern lit (${lit}/${level.lanterns.length}). This spot is your checkpoint now.`, 3.5);
    }
  }
  for (const flask of level.oilFlasks) {
    if (!flask.taken && Math.hypot(player.x - flask.x, player.y - flask.y) < 30) {
      flask.taken = true;
      player.oil = Math.min(LANTERN.oilMax, player.oil + LANTERN.oilPickup);
      level.score += SCORE.oilFlask;
      run.totalScore += SCORE.oilFlask;
      burst(level, flask.x, flask.y, '#7fd4ff', 12, 100);
      sfx.oil();
      say(run, 'Oil flask: your lantern burns brighter.', 3);
    }
  }
  if (!level.keyTaken) {
    const key = cellCenter(level.keyCell);
    if (Math.hypot(player.x - key.x, player.y - key.y) < 32) {
      level.keyTaken = true;
      level.gateOpen = true;
      level.score += SCORE.key;
      run.totalScore += SCORE.key;
      level.exitPingUntil = run.clock + 5;
      burst(level, key.x, key.y, '#f5c542', 26, 170);
      sfx.key();
      setTimeout(() => sfx.gateOpen(), 180);
      say(run, 'The brass key! Somewhere, the exit gate swings open — check the map.', 4.5);
    }
  }

  // --- the exit -------------------------------------------------------
  const exit = cellCenter(level.exitCell);
  if (Math.hypot(player.x - exit.x, player.y - exit.y) < 30) {
    if (level.gateOpen) {
      clearLevel(run);
      return;
    }
    if (run.clock - (level.lockedWarnedAt || -9) > 3) {
      level.lockedWarnedAt = run.clock;
      sfx.gateLocked();
      say(run, 'The gate is locked. It wants the brass key first.', 3.5);
    }
  }

  updateMoths(run, dt);
}

function dropChalk(run) {
  const level = run.level;
  const player = level.player;
  level.chalk.push({ x: player.x, y: player.y, cell: playerCell(level) });
  if (level.chalk.length > CHALK_MAX) level.chalk.shift();
  sfx.chalk();
  say(run, `Chalk mark dropped (${level.chalk.length}/${CHALK_MAX} on the path).`, 2.2);
}

export function dropChalkAt(run) { dropChalk(run); }

function updateMoths(run, dt) {
  const level = run.level;
  const player = level.player;
  for (const moth of level.moths) {
    moth.wingPhase += dt * (moth.state === 'chase' ? 26 : 15);
    const distPx = Math.hypot(player.x - moth.x, player.y - moth.y);
    const seesPlayer =
      distPx < MOTH.sightTiles * TILE &&
      hasLineOfSight(level.maze, moth.x, moth.y, player.x, player.y, TILE);

    if (seesPlayer && moth.state !== 'chase') {
      moth.state = 'chase';
      moth.repathIn = 0;
      if (run.clock - level.mothWarnedAt > 4) {
        level.mothWarnedAt = run.clock;
        sfx.mothNear();
        say(run, 'A Gloom Moth has your scent — sprint, or break its line of sight!', 3.5);
      }
    } else if (!seesPlayer && moth.state === 'chase' && distPx > MOTH.sightTiles * TILE * 1.5) {
      moth.state = 'patrol';
      moth.path = [];
      moth.target = null;
    }

    moth.repathIn -= dt;
    if (moth.state === 'chase' && moth.repathIn <= 0) {
      moth.repathIn = MOTH.repathEvery;
      const from = level.maze.at(Math.floor(moth.x / TILE), Math.floor(moth.y / TILE));
      const to = playerCell(level);
      if (from && to) moth.path = pathBetween(level.maze, from, to).slice(1);
    }
    if (moth.state === 'patrol' && !moth.path.length) {
      const from = level.maze.at(Math.floor(moth.x / TILE), Math.floor(moth.y / TILE));
      const wander = level.maze.cells[level.rand.int(0, level.maze.cells.length - 1)];
      if (from) moth.path = pathBetween(level.maze, from, wander).slice(1, 9);
    }

    let goal = null;
    if (moth.state === 'chase' && seesPlayer) goal = { x: player.x, y: player.y };
    else if (moth.path.length) goal = cellCenter(moth.path[0]);

    if (goal) {
      const dx = goal.x - moth.x, dy = goal.y - moth.y;
      const length = Math.hypot(dx, dy);
      const speed = moth.state === 'chase' ? MOTH.chaseSpeed : MOTH.patrolSpeed;
      if (length > 4) {
        moth.facing = Math.atan2(dy, dx);
        moveWithWalls(level, moth, (dx / length) * speed * dt, (dy / length) * speed * dt, MOTH.radius);
      } else if (moth.path.length) {
        moth.path.shift();
      }
    }

    if (distPx < PLAYER.radius + MOTH.radius + 2) {
      run.catches++;
      level.time += MOTH.catchPenalty;
      run.totalTime += MOTH.catchPenalty;
      level.flashUntil = run.clock + 0.55;
      burst(level, player.x, player.y, '#b8a7e8', 24, 160);
      sfx.caught();
      player.x = level.checkpoint.x;
      player.y = level.checkpoint.y;
      player.stamina = PLAYER.staminaMax;
      moth.state = 'patrol';
      moth.path = [];
      const home = cellCenter(moth.home);
      moth.x = home.x; moth.y = home.y;
      say(run, `Caught! +${MOTH.catchPenalty}s on the clock. You wake at your last lit lantern.`, 4.5);
    }
  }
}

function updateParticles(level, dt) {
  for (const particle of level.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 160 * dt;
    particle.vx *= 0.96;
  }
  level.particles = level.particles.filter((p) => p.age < p.life);
}

function clearLevel(run) {
  const level = run.level;
  const lit = level.lanterns.filter((l) => l.lit).length;
  const parBonus = Math.max(0, Math.round((level.spec.par - level.time) * SCORE.parBonusPerSecond));
  const allLit = lit === level.lanterns.length;
  const bonus = parBonus + (allLit ? SCORE.allLanternsBonus : 0);
  level.score += bonus;
  run.totalScore += bonus;
  run.lanternsTotal += level.lanterns.length;
  run.lastClear = {
    levelName: level.spec.name,
    time: level.time, par: level.spec.par, steps: level.steps,
    lanternsLit: lit, lanterns: level.lanterns.length,
    parBonus, allLit, score: level.score,
    isFinal: run.levelIndex >= LEVELS.length - 1,
  };
  burst(level, level.player.x, level.player.y, '#3fe0a8', 42, 220);
  burst(level, level.player.x, level.player.y, '#ffcf5c', 30, 170);
  if (run.lastClear.isFinal) {
    run.phase = 'victory';
    sfx.victory();
  } else {
    run.phase = 'levelClear';
    sfx.levelClear();
  }
}

export function finalRank(run) {
  const parTotal = LEVELS.reduce((sum, level) => sum + level.par, 0);
  const lanternShare = run.lanternsTotal ? run.lanternsLitTotal / run.lanternsTotal : 0;
  if (run.totalTime <= parTotal && lanternShare >= 0.85 && run.catches === 0) return 'S — Keeper of the Sunken Garden';
  if (run.totalTime <= parTotal * 1.25 && lanternShare >= 0.6) return 'A — Lantern Bearer';
  if (run.totalTime <= parTotal * 1.6) return 'B — Hedge Walker';
  return 'C — Out of the dark, and that counts';
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
