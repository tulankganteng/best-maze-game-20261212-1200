// Maze growing and maze questions: generation, distances, pathfinding,
// line of sight. The grid is cells; each cell knows its four walls, and
// rendering and collision both read that one truth.
import { makeRandom } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, opposite: 'south' },
  { name: 'east', dx: 1, dy: 0, opposite: 'west' },
  { name: 'south', dx: 0, dy: 1, opposite: 'north' },
  { name: 'west', dx: -1, dy: 0, opposite: 'east' },
];

export function growMaze(cols, rows, seed, braid) {
  const rand = makeRandom(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({
        x, y, visited: false,
        walls: { north: true, east: true, south: true, west: true },
      });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Recursive backtracker: carve a perfect maze (exactly one route
  // between any two cells), then braid a few dead ends into loops so a
  // moth chase has escape routes and wrong turns are a choice, not a trap.
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: at(cell.x + dir.dx, cell.y + dir.dy) }))
      .filter(({ next }) => next && !next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { dir, next } = rand.pick(options);
    cell.walls[dir.name] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  let loops = 0;
  for (const cell of cells) {
    const open = DIRS.filter((dir) => !cell.walls[dir.name]).length;
    if (open !== 1 || rand.next() > braid) continue;
    const closed = DIRS
      .map((dir) => ({ dir, next: at(cell.x + dir.dx, cell.y + dir.dy) }))
      .filter(({ dir, next }) => next && cell.walls[dir.name]);
    if (!closed.length) continue;
    const { dir, next } = rand.pick(closed);
    cell.walls[dir.name] = false;
    next.walls[dir.opposite] = false;
    loops++;
  }

  return { cols, rows, cells, at, loops, seed };
}

// Breadth-first distances from one cell: the backbone of placement
// (key far from start, exit farthest of all) and of moth pathfinding.
export function distancesFrom(maze, start) {
  const dist = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const cell = queue.shift();
    for (const dir of DIRS) {
      if (cell.walls[dir.name]) continue;
      const next = maze.at(cell.x + dir.dx, cell.y + dir.dy);
      if (next && !dist.has(next)) {
        dist.set(next, dist.get(cell) + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

export function pathBetween(maze, from, to) {
  if (from === to) return [from];
  const cameFrom = new Map([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const cell = queue.shift();
    if (cell === to) break;
    for (const dir of DIRS) {
      if (cell.walls[dir.name]) continue;
      const next = maze.at(cell.x + dir.dx, cell.y + dir.dy);
      if (next && !cameFrom.has(next)) {
        cameFrom.set(next, cell);
        queue.push(next);
      }
    }
  }
  if (!cameFrom.has(to)) return [];
  const path = [];
  for (let cell = to; cell; cell = cameFrom.get(cell)) path.push(cell);
  return path.reverse();
}

// Grid line of sight: sample along the segment; a wall face crossed
// anywhere blocks the view. Used for moth sight and lantern spill.
export function hasLineOfSight(maze, ax, ay, bx, by, tile) {
  const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / (tile / 4)));
  let prevX = Math.floor(ax / tile);
  let prevY = Math.floor(ay / tile);
  for (let i = 1; i <= steps; i++) {
    const x = ax + ((bx - ax) * i) / steps;
    const y = ay + ((by - ay) * i) / steps;
    const cx = Math.floor(x / tile);
    const cy = Math.floor(y / tile);
    if (cx === prevX && cy === prevY) continue;
    const from = maze.at(prevX, prevY);
    if (!from) return false;
    if (cx > prevX && from.walls.east) return false;
    if (cx < prevX && from.walls.west) return false;
    if (cy > prevY && from.walls.south) return false;
    if (cy < prevY && from.walls.north) return false;
    prevX = cx; prevY = cy;
  }
  return true;
}

// Cells sorted farthest-first from the start, for placing the exit,
// the key and the lanterns where the walk actually costs something.
export function farthestCells(maze, start, count, minGap) {
  const dist = distancesFrom(maze, start);
  const sorted = [...dist.entries()].sort((a, b) => b[1] - a[1]).map(([cell]) => cell);
  const chosen = [];
  for (const cell of sorted) {
    if (chosen.length >= count) break;
    if (cell === start) continue;
    if (chosen.every((other) => Math.abs(other.x - cell.x) + Math.abs(other.y - cell.y) >= minGap)) {
      chosen.push(cell);
    }
  }
  return chosen;
}
