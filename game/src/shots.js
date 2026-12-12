// Deterministic screenshot scenes (?shot=title|play|gate|end&seed=N):
// the game's own code, posed mid-run — a charted map, a lit trail of
// lanterns and chalk, a moth mid-chase — so screenshots show the real
// game at its most complete instead of an empty first second.
import { startLevel, cellCenter, say } from './world.js';
import { pathBetween } from './maze.js';

export function shotFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed')) || 7 };
}

// Chart the map along a route the keeper plausibly walked, lighting
// lanterns and dropping chalk as she went.
function walkTheRoute(run, fraction, lanternsToLight) {
  const level = run.level;
  const route = [
    ...pathBetween(level.maze, level.startCell, level.keyCell),
    ...pathBetween(level.maze, level.keyCell, level.exitCell).slice(1),
  ];
  const walked = Math.max(2, Math.floor(route.length * fraction));
  for (let i = 0; i < walked; i++) {
    const cell = route[i];
    level.explored.add(cell);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const near = level.maze.at(cell.x + dx, cell.y + dy);
      if (near) level.explored.add(near);
    }
    if (i % 5 === 2) {
      const { x, y } = cellCenter(cell);
      level.chalk.push({ x: x + 9, y: y + 10, cell });
      if (level.chalk.length > 12) level.chalk.shift();
    }
  }
  const here = route[walked - 1];
  const pos = cellCenter(here);
  level.player.x = pos.x;
  level.player.y = pos.y;
  level.player.facing = -0.6;
  level.lanterns.slice(0, lanternsToLight).forEach((lantern) => {
    lantern.lit = true;
    level.explored.add(lantern.cell);
  });
  run.lanternsLitTotal = lanternsToLight;
  return route;
}

export function poseShot(run, shot) {
  if (shot === 'title') {
    startLevel(run, 1);
    walkTheRoute(run, 0.62, 2);
    run.level.keyTaken = false;
    run.level.time = 41;
    run.totalTime = 41;
    run.level.steps = 96;
    run.totalSteps = 96;
    run.totalScore = 500;
    run.phase = 'title';
    run.message = '';
    return;
  }
  if (shot === 'play') {
    startLevel(run, 2);
    walkTheRoute(run, 0.55, 3);
    const level = run.level;
    level.time = 68;
    run.totalTime = 68 + 95;
    level.steps = 154;
    run.totalSteps = 154 + 210;
    run.totalScore = 1750;
    level.player.oil = 72;
    level.pulse = { x: level.player.x, y: level.player.y, age: 0.55 };
    level.exitPingUntil = run.clock + 3;
    // a moth close behind, mid-chase, wings up
    const moth = level.moths[0];
    moth.x = level.player.x - 118;
    moth.y = level.player.y + 66;
    moth.state = 'chase';
    moth.facing = Math.atan2(level.player.y - moth.y, level.player.x - moth.x);
    say(run, 'A Gloom Moth has your scent — sprint, or break its line of sight!', 99);
    run.phase = 'playing';
    return;
  }
  if (shot === 'gate') {
    startLevel(run, 1);
    walkTheRoute(run, 0.97, 4);
    const level = run.level;
    level.keyTaken = true;
    level.gateOpen = true;
    level.explored.add(level.exitCell);
    const exit = cellCenter(level.exitCell);
    level.player.x = exit.x - 52;
    level.player.y = exit.y + 30;
    level.player.facing = -0.5;
    level.time = 88;
    run.totalTime = 88 + 71;
    level.steps = 203;
    run.totalSteps = 203 + 168;
    run.totalScore = 2900;
    say(run, 'The brass key! Somewhere, the exit gate swings open — check the map.', 99);
    run.phase = 'playing';
    return;
  }
  if (shot === 'end') {
    startLevel(run, 4);
    walkTheRoute(run, 1, 6);
    const level = run.level;
    level.keyTaken = true;
    level.gateOpen = true;
    level.explored.add(level.exitCell);
    const exit = cellCenter(level.exitCell);
    level.player.x = exit.x - 40;
    level.player.y = exit.y + 18;
    run.totalTime = 512;
    run.totalSteps = 1184;
    run.totalScore = 8450;
    run.lanternsLitTotal = 23;
    run.lanternsTotal = 25;
    run.catches = 1;
    level.time = 154;
    level.steps = 318;
    run.phase = 'victory';
    run.message = '';
  }
}
