// Drawing the garden: hedges and stone paths, the keeper and her
// lantern light, Gloom Moths, the exit gate, the map that fills as
// you explore, and every screen around the run. Canvas 2D, all art
// drawn in code — no images, no fonts to load.
import { VIEW, TILE, COLORS, LANTERN, CHALK_MAX } from './config.js';
import { cellCenter, formatTime, finalRank } from './world.js';

export const BUTTONS = {
  start: { x: 296, y: 548, w: 380, h: 62, label: '▶  ENTER THE GARDEN' },
  next: { x: 296, y: 520, w: 380, h: 60, label: '▶  NEXT GARDEN' },
  again: { x: 296, y: 548, w: 380, h: 60, label: '▶  WALK IT AGAIN' },
};

const darkness = document.createElement('canvas');
darkness.width = VIEW.width;
darkness.height = VIEW.height;

function hash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function cameraFor(level) {
  const viewW = VIEW.panelX;
  const viewH = VIEW.height - VIEW.hudHeight;
  const mazeW = level.maze.cols * TILE;
  const mazeH = level.maze.rows * TILE;
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  return {
    x: mazeW <= viewW ? (mazeW - viewW) / 2 : clamp(level.player.x - viewW / 2, 0, mazeW - viewW),
    y: mazeH <= viewH ? (mazeH - viewH) / 2 : clamp(level.player.y - viewH / 2, 0, mazeH - viewH),
  };
}

export function drawGame(ctx, run) {
  const level = run.level;
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (!level) return;
  const camera = cameraFor(level);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  ctx.clip();
  ctx.translate(-camera.x, VIEW.hudHeight - camera.y);
  drawMazeFloor(ctx, level);
  drawChalk(ctx, level);
  drawExitGate(ctx, run, level);
  drawLanterns(ctx, run, level);
  drawPickups(ctx, run, level);
  for (const moth of level.moths) drawMoth(ctx, moth);
  drawKeeper(ctx, run, level);
  drawParticles(ctx, level);
  if (level.pulse) drawPulse(ctx, level);
  ctx.restore();

  drawDarkness(ctx, run, level, camera);
  drawHud(ctx, run, level);
  drawPanel(ctx, run, level);
  drawMessage(ctx, run);

  if (run.phase === 'title') drawTitle(ctx, run, level);
  if (run.phase === 'paused') drawPaused(ctx);
  if (run.phase === 'levelClear') drawLevelClear(ctx, run);
  if (run.phase === 'victory') drawVictory(ctx, run);
  if (run.clock < level.flashUntil) {
    ctx.fillStyle = 'rgba(255,70,70,0.20)';
    ctx.fillRect(0, 0, VIEW.panelX, VIEW.height);
  }
}

function drawMazeFloor(ctx, level) {
  const { cols, rows } = level.maze;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      ctx.fillStyle = (x + y) % 2 ? COLORS.floor : COLORS.floorAlt;
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      // worn stepping stones, placed by hash so they never move
      if (hash(x, y, 3) > 0.55) {
        ctx.fillStyle = 'rgba(190,205,240,0.13)';
        ctx.beginPath();
        ctx.ellipse(
          x * TILE + 12 + hash(x, y, 4) * 24,
          y * TILE + 12 + hash(x, y, 5) * 24,
          7 + hash(x, y, 6) * 5, 5 + hash(x, y, 7) * 4,
          hash(x, y, 8) * 3, 0, Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }
  // hedges: every wall drawn once, as a thick leafy bar with a lit top
  ctx.lineCap = 'round';
  for (const cell of level.maze.cells) {
    const left = cell.x * TILE, top = cell.y * TILE;
    const segments = [];
    if (cell.walls.north) segments.push([left, top, left + TILE, top]);
    if (cell.walls.west) segments.push([left, top, left, top + TILE]);
    if (cell.y === rows - 1 && cell.walls.south) segments.push([left, top + TILE, left + TILE, top + TILE]);
    if (cell.x === cols - 1 && cell.walls.east) segments.push([left + TILE, top, left + TILE, top + TILE]);
    for (const [x1, y1, x2, y2] of segments) {
      ctx.strokeStyle = COLORS.wallEdge;
      ctx.lineWidth = 15;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = COLORS.wall;
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = COLORS.wallTop;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x1, y1 - 2); ctx.lineTo(x2, y2 - 2); ctx.stroke();
      // night flowers dotted along the hedge
      const blooms = Math.floor(hash(cell.x, cell.y, x1 + y1) * 3);
      for (let i = 0; i < blooms; i++) {
        const t = hash(cell.x, cell.y, 20 + i + x1);
        ctx.fillStyle = i % 2 ? COLORS.hedgeFlower : '#f5e6a8';
        ctx.beginPath();
        ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - 3, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawExitGate(ctx, run, level) {
  const { x, y } = cellCenter(level.exitCell);
  const open = level.gateOpen;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 74);
  glow.addColorStop(0, open ? 'rgba(63,224,168,0.55)' : 'rgba(138,148,184,0.30)');
  glow.addColorStop(1, 'rgba(63,224,168,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 78, y - 78, 156, 156);

  // stone arch with two pillars and a hanging sign
  ctx.fillStyle = '#46538a';
  roundRect(ctx, x - 21, y - 16, 9, 38, 3); ctx.fill();
  roundRect(ctx, x + 12, y - 16, 9, 38, 3); ctx.fill();
  ctx.fillStyle = '#5a6cb0';
  roundRect(ctx, x - 25, y - 27, 50, 13, 6); ctx.fill();
  ctx.fillStyle = open ? 'rgba(63,224,168,0.85)' : 'rgba(20,26,48,0.92)';
  roundRect(ctx, x - 12, y - 14, 24, 36, 10); ctx.fill();
  if (open) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    roundRect(ctx, x - 5, y - 8, 10, 30, 5); ctx.fill();
  } else {
    // padlock
    ctx.strokeStyle = COLORS.key;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y + 1, 6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = COLORS.key;
    roundRect(ctx, x - 7, y + 1, 14, 12, 3); ctx.fill();
    ctx.fillStyle = '#5a4300';
    ctx.beginPath(); ctx.arc(x, y + 7, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = open ? COLORS.exit : COLORS.exitLocked;
  ctx.fillText(open ? 'EXIT — OPEN' : 'EXIT — LOCKED', x, y - 34);
}

function drawLanterns(ctx, run, level) {
  for (const lantern of level.lanterns) {
    const { x, y } = lantern;
    if (lantern.lit) {
      const glow = ctx.createRadialGradient(x, y - 8, 3, x, y - 8, 62);
      glow.addColorStop(0, 'rgba(255,207,92,0.5)');
      glow.addColorStop(1, 'rgba(255,207,92,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 64, y - 72, 128, 128);
    }
    ctx.strokeStyle = '#2c3556';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x, y - 14); ctx.stroke();
    ctx.fillStyle = lantern.lit ? COLORS.lanternLit : COLORS.lanternDark;
    roundRect(ctx, x - 8, y - 26, 16, 20, 5); ctx.fill();
    ctx.fillStyle = lantern.lit ? '#fff3cf' : '#4a4232';
    roundRect(ctx, x - 4, y - 22, 8, 12, 3); ctx.fill();
    ctx.fillStyle = '#2c3556';
    roundRect(ctx, x - 10, y - 30, 20, 6, 3); ctx.fill();
    if (!lantern.lit && Math.sin(run.clock * 3 + x) > 0.2) {
      ctx.fillStyle = 'rgba(255,207,92,0.8)';
      ctx.beginPath(); ctx.arc(x, y - 16, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPickups(ctx, run, level) {
  if (!level.keyTaken) {
    const { x, y } = cellCenter(level.keyCell);
    const bob = Math.sin(run.clock * 2.6) * 4;
    const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 44);
    glow.addColorStop(0, 'rgba(245,197,66,0.55)');
    glow.addColorStop(1, 'rgba(245,197,66,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 46, y + bob - 46, 92, 92);
    ctx.strokeStyle = COLORS.key;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x - 9, y + bob, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 2, y + bob); ctx.lineTo(x + 17, y + bob);
    ctx.moveTo(x + 11, y + bob); ctx.lineTo(x + 11, y + bob + 8);
    ctx.moveTo(x + 17, y + bob); ctx.lineTo(x + 17, y + bob + 10);
    ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.key;
    ctx.fillText('BRASS KEY', x, y + bob - 20);
  }
  for (const flask of level.oilFlasks) {
    if (flask.taken) continue;
    const bob = Math.sin(run.clock * 2.2 + flask.x) * 3;
    ctx.fillStyle = '#7fd4ff';
    roundRect(ctx, flask.x - 6, flask.y - 8 + bob, 12, 17, 5); ctx.fill();
    ctx.fillStyle = '#dff4ff';
    roundRect(ctx, flask.x - 3, flask.y - 14 + bob, 6, 7, 2); ctx.fill();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#aee6ff';
    ctx.fillText('OIL', flask.x, flask.y + 24 + bob);
  }
}

function drawChalk(ctx, level) {
  ctx.strokeStyle = COLORS.chalk;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const mark of level.chalk) {
    ctx.beginPath();
    ctx.moveTo(mark.x - 7, mark.y - 7); ctx.lineTo(mark.x + 7, mark.y + 7);
    ctx.moveTo(mark.x + 7, mark.y - 7); ctx.lineTo(mark.x - 7, mark.y + 7);
    ctx.stroke();
  }
}

function drawMoth(ctx, moth) {
  const flap = Math.sin(moth.wingPhase) * 0.75;
  ctx.save();
  ctx.translate(moth.x, moth.y);
  ctx.rotate(moth.facing + Math.PI / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.55 + flap * 0.5));
    ctx.fillStyle = COLORS.mothWing;
    ctx.beginPath();
    ctx.ellipse(side * 15, -4, 16, 8, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,162,200,0.65)';
    ctx.beginPath();
    ctx.ellipse(side * 18, -5, 6, 3.4, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = COLORS.moth;
  ctx.beginPath(); ctx.ellipse(0, 0, 8, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1e4e';
  ctx.beginPath();
  ctx.arc(-3.4, -9, 2.6, 0, Math.PI * 2);
  ctx.arc(3.4, -9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (moth.state === 'chase') {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.danger;
    ctx.fillText('!', moth.x, moth.y - 26);
  }
}

function drawKeeper(ctx, run, level) {
  const player = level.player;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : Math.sin(run.clock * 2) * 1.2;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // coat
  ctx.fillStyle = COLORS.keeperCoat;
  ctx.beginPath();
  ctx.moveTo(-10, 13 - bob);
  ctx.quadraticCurveTo(-12, -6 - bob, 0, -8 - bob);
  ctx.quadraticCurveTo(12, -6 - bob, 10, 13 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-2, -4 - bob, 4, 15);
  // head and hat
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -14 - bob, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e6e5e';
  ctx.beginPath(); ctx.ellipse(0, -19 - bob, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  roundRect(ctx, -7, -28 - bob, 14, 10, 4); ctx.fill();
  // the hand lantern, swung toward the facing direction
  const handX = Math.cos(player.facing) * 17;
  const handY = Math.sin(player.facing) * 10 + 2 - bob;
  const glow = ctx.createRadialGradient(handX, handY, 2, handX, handY, 46);
  glow.addColorStop(0, 'rgba(255,217,138,0.85)');
  glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(handX - 48, handY - 48, 96, 96);
  ctx.fillStyle = COLORS.lanternLit;
  roundRect(ctx, handX - 6, handY - 8, 12, 15, 4); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  roundRect(ctx, handX - 3, handY - 5, 6, 9, 2); ctx.fill();
  ctx.restore();
}

function drawPulse(ctx, level) {
  const radius = 30 + level.pulse.age * 340;
  ctx.strokeStyle = `rgba(127,212,255,${Math.max(0, 0.8 - level.pulse.age * 0.55)})`;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(level.pulse.x, level.pulse.y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(level.pulse.x, level.pulse.y, radius * 0.72, 0, Math.PI * 2); ctx.stroke();
}

function drawParticles(ctx, level) {
  for (const particle of level.particles) {
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Night over the garden: explored ground stays dimly remembered, the
// keeper's lantern and every lit garden lantern cut real light, and
// the title screen lifts the dark so the whole maze can be admired.
function drawDarkness(ctx, run, level, camera) {
  const dctx = darkness.getContext('2d');
  dctx.clearRect(0, 0, VIEW.width, VIEW.height);
  const titleLift = run.phase === 'title' || run.phase === 'victory';
  dctx.fillStyle = titleLift ? 'rgba(6,9,22,0.14)' : 'rgba(6,9,22,0.90)';
  dctx.fillRect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  dctx.globalCompositeOperation = 'destination-out';

  if (!titleLift) {
    dctx.fillStyle = 'rgba(0,0,0,0.42)';
    for (const cell of level.explored) {
      dctx.fillRect(
        cell.x * TILE - camera.x, VIEW.hudHeight + cell.y * TILE - camera.y, TILE, TILE,
      );
    }
  }
  const cutLight = (x, y, radius, strength) => {
    const sx = x - camera.x, sy = VIEW.hudHeight + y - camera.y;
    const gradient = dctx.createRadialGradient(sx, sy, radius * 0.25, sx, sy, radius);
    gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = gradient;
    dctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
  };
  const oilShare = level.player.oil / LANTERN.oilMax;
  const flicker = Math.sin(run.clock * 11) * 5 + Math.sin(run.clock * 23) * 3;
  cutLight(level.player.x, level.player.y,
    LANTERN.lightRadiusMin + (LANTERN.lightRadius - LANTERN.lightRadiusMin) * oilShare + flicker, 1);
  for (const lantern of level.lanterns) {
    if (lantern.lit) cutLight(lantern.x, lantern.y, 118, 0.92);
  }
  if (level.gateOpen || run.clock < level.exitPingUntil) {
    const exit = cellCenter(level.exitCell);
    cutLight(exit.x, exit.y, 104, 0.85);
  }
  if (level.pulse) cutLight(level.pulse.x, level.pulse.y, 60 + level.pulse.age * 340, 0.35);
  dctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkness, 0, 0);
}

function statBlock(ctx, x, label, value, color = COLORS.text) {
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(label, x, 22);
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(value, x, 50);
}

function drawHud(ctx, run, level) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, VIEW.hudHeight - 2, VIEW.width, 2);
  const lit = level.lanterns.filter((l) => l.lit).length;
  statBlock(ctx, 18, 'TIME', formatTime(level.time), COLORS.keeper);
  statBlock(ctx, 128, 'PAR', formatTime(level.spec.par), level.time <= level.spec.par ? COLORS.exit : COLORS.danger);
  statBlock(ctx, 218, 'STEPS', String(level.steps));
  statBlock(ctx, 330, 'SCORE', String(run.totalScore), COLORS.lanternLit);
  statBlock(ctx, 468, 'LANTERNS', `${lit}/${level.lanterns.length}`, COLORS.lanternLit);
  statBlock(ctx, 612, 'KEY', level.keyTaken ? 'IN HAND' : 'HIDDEN', level.keyTaken ? COLORS.key : COLORS.dim);
  statBlock(ctx, 742, 'GATE', level.gateOpen ? 'OPEN' : 'LOCKED', level.gateOpen ? COLORS.exit : COLORS.exitLocked);
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(level.spec.name, VIEW.width - 18, 26);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`Garden ${run.levelIndex + 1} of 5 · run ${formatTime(run.totalTime)} · ${run.totalSteps} steps`, VIEW.width - 18, 47);
}

function drawPanel(ctx, run, level) {
  const x = VIEW.panelX;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, VIEW.hudHeight, VIEW.width - x, VIEW.height - VIEW.hudHeight);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(x, VIEW.hudHeight, 2, VIEW.height - VIEW.hudHeight);

  ctx.textAlign = 'left';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('MAP', x + 18, VIEW.hudHeight + 28);
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  const exploredShare = Math.round((level.explored.size / level.maze.cells.length) * 100);
  ctx.fillText(`fills as you explore — ${exploredShare}% charted`, x + 62, VIEW.hudHeight + 28);

  // minimap: only charted cells are drawn, walls and all
  const mapX = x + 18, mapY = VIEW.hudHeight + 40;
  const mapW = VIEW.width - x - 36;
  const cell = Math.min(mapW / level.maze.cols, 252 / level.maze.rows);
  const mapH = cell * level.maze.rows;
  ctx.fillStyle = '#0b1126';
  roundRect(ctx, mapX - 6, mapY - 6, cell * level.maze.cols + 12, mapH + 12, 10); ctx.fill();
  for (const explored of level.explored) {
    ctx.fillStyle = '#2a3d75';
    ctx.fillRect(mapX + explored.x * cell, mapY + explored.y * cell, cell, cell);
  }
  ctx.strokeStyle = '#7fae72';
  ctx.lineWidth = Math.max(1.6, cell * 0.16);
  ctx.beginPath();
  for (const explored of level.explored) {
    const cx = mapX + explored.x * cell, cy = mapY + explored.y * cell;
    if (explored.walls.north) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cell, cy); }
    if (explored.walls.west) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cell); }
    if (explored.walls.south) { ctx.moveTo(cx, cy + cell); ctx.lineTo(cx + cell, cy + cell); }
    if (explored.walls.east) { ctx.moveTo(cx + cell, cy); ctx.lineTo(cx + cell, cy + cell); }
  }
  ctx.stroke();

  const dot = (cellX, cellY, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mapX + (cellX + 0.5) * cell, mapY + (cellY + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const mark of level.chalk) if (mark.cell) dot(mark.cell.x, mark.cell.y, COLORS.chalk, 2.4);
  for (const lantern of level.lanterns) {
    if (level.explored.has(lantern.cell)) {
      dot(lantern.cell.x, lantern.cell.y, lantern.lit ? COLORS.lanternLit : '#8a7a52', 4);
    }
  }
  if (!level.keyTaken && level.explored.has(level.keyCell)) {
    dot(level.keyCell.x, level.keyCell.y, COLORS.key, 4.6);
  }
  const exitKnown = level.explored.has(level.exitCell) || run.clock < level.exitPingUntil || level.gateOpen;
  if (exitKnown) {
    const ex = mapX + (level.exitCell.x + 0.5) * cell;
    const ey = mapY + (level.exitCell.y + 0.5) * cell;
    ctx.fillStyle = level.gateOpen ? COLORS.exit : COLORS.exitLocked;
    ctx.beginPath();
    ctx.moveTo(ex, ey - 8); ctx.lineTo(ex + 7, ey + 6); ctx.lineTo(ex - 7, ey + 6);
    ctx.closePath(); ctx.fill();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ex, ey - 12 < mapY + 10 ? ey + 22 : ey - 12);
  }
  const playerCellX = level.player.x / TILE - 0.5;
  const playerCellY = level.player.y / TILE - 0.5;
  const pulse = 4.6 + Math.sin(run.clock * 5) * 1.1;
  dot(playerCellX, playerCellY, '#ffffff', pulse + 2.4);
  dot(playerCellX, playerCellY, COLORS.keeperCoat, pulse);

  // meters and controls under the map
  let y = mapY + mapH + 34;
  const meter = (label, share, color) => {
    ctx.textAlign = 'left';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(label, x + 18, y);
    ctx.fillStyle = '#0b1126';
    roundRect(ctx, x + 18, y + 7, mapW, 13, 6); ctx.fill();
    ctx.fillStyle = color;
    if (share > 0.01) { roundRect(ctx, x + 18, y + 7, mapW * share, 13, 6); ctx.fill(); }
    y += 42;
  };
  meter(`LANTERN OIL  ${Math.round(level.player.oil)}%`, level.player.oil / LANTERN.oilMax, COLORS.lanternLit);
  meter('SPRINT STAMINA', level.player.stamina / 100, COLORS.exit);
  ctx.font = 'bold 12.5px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`CHALK MARKS  ${level.chalk.length}/${CHALK_MAX}`, x + 18, y);
  y += 24;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  const lines = [
    'WASD / arrows — walk',
    'Shift — sprint (stamina)',
    'Space — echo pulse (oil):',
    '   pings the exit on the map',
    'C or click — drop a chalk ✕',
    'P pause · M mute · R restart',
  ];
  for (const line of lines) { ctx.fillText(line, x + 18, y); y += 21; }
  y += 4;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('● you   ● lantern   ▲ exit', x + 18, y);
}

function drawMessage(ctx, run) {
  if (!run.message || run.clock > run.messageUntil) return;
  ctx.font = '600 17px system-ui, sans-serif';
  const width = Math.min(VIEW.panelX - 48, ctx.measureText(run.message).width + 36);
  const x = (VIEW.panelX - width) / 2;
  const y = VIEW.height - 54;
  ctx.fillStyle = 'rgba(10,14,30,0.88)';
  roundRect(ctx, x, y, width, 38, 12); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, width, 38, 12); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(run.message, VIEW.panelX / 2, y + 25);
}

function drawButton(ctx, button) {
  ctx.fillStyle = '#1f7a5c';
  roundRect(ctx, button.x, button.y, button.w, button.h, 14); ctx.fill();
  ctx.strokeStyle = COLORS.exit;
  ctx.lineWidth = 2.5;
  roundRect(ctx, button.x, button.y, button.w, button.h, 14); ctx.stroke();
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 8);
}

function overlayCard(ctx, title, titleColor) {
  ctx.fillStyle = 'rgba(7,10,22,0.38)';
  ctx.fillRect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  ctx.fillStyle = 'rgba(13,19,42,0.90)';
  roundRect(ctx, 156, 108, 660, 520, 22); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, 156, 108, 660, 520, 22); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 47px Georgia, serif';
  ctx.fillStyle = titleColor;
  ctx.fillText(title, VIEW.panelX / 2, 178);
}

function drawTitle(ctx, run, level) {
  overlayCard(ctx, 'Lanterns of the', COLORS.keeper);
  ctx.font = 'bold 47px Georgia, serif';
  ctx.fillStyle = COLORS.lanternLit;
  ctx.fillText('Sunken Garden', VIEW.panelX / 2, 230);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  const lines = [
    'Five hedge mazes sunk under one long night.',
    'You are the keeper. Your lantern is the only honest light.',
    '',
    '🏮  Light every garden lantern — each is a checkpoint.',
    '🗝  Take the brass key to open the EXIT gate.',
    '🦋  Gloom Moths hunt by sight: a catch costs +10 seconds.',
    '🗺  The map fills only where you have walked.',
    '⏱  Every garden is timed and every step is counted.',
    '',
    'WASD walk · Shift sprint · Space echo pulse · C chalk',
  ];
  let y = 278;
  for (const line of lines) { ctx.fillText(line, VIEW.panelX / 2, y); y += 27; }
  drawButton(ctx, BUTTONS.start);
}

function drawPaused(ctx) {
  overlayCard(ctx, 'Paused', COLORS.text);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('The garden holds its breath.', VIEW.panelX / 2, 300);
  ctx.fillText('Press P or Enter to keep walking.', VIEW.panelX / 2, 336);
}

function statLines(ctx, lines, startY) {
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  let y = startY;
  for (const line of lines) { ctx.fillText(line, VIEW.panelX / 2, y); y += 36; }
  return y;
}

function drawLevelClear(ctx, run) {
  const clear = run.lastClear;
  overlayCard(ctx, 'Gate Passed!', COLORS.exit);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(clear.levelName, VIEW.panelX / 2, 214);
  statLines(ctx, [
    `⏱  Time ${formatTime(clear.time)}   ·   par ${formatTime(clear.par)}   ·   ${clear.steps} steps`,
    `🏮  Lanterns lit ${clear.lanternsLit}/${clear.lanterns}${clear.allLit ? ' — every one! +750' : ''}`,
    `✦  Par bonus +${clear.parBonus}      Garden score ${clear.score}`,
    `Run so far: ${formatTime(run.totalTime)} · ${run.totalSteps} steps · ${run.totalScore} pts`,
  ], 282);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('The next garden is bigger, darker, and better guarded.', VIEW.panelX / 2, 452);
  drawButton(ctx, BUTTONS.next);
}

function drawVictory(ctx, run) {
  overlayCard(ctx, 'Dawn, At Last', COLORS.lanternLit);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('All five gardens walked. Every gate opened.', VIEW.panelX / 2, 214);
  statLines(ctx, [
    `⏱  Total time ${formatTime(run.totalTime)}   ·   ${run.totalSteps} steps`,
    `🏮  Lanterns lit ${run.lanternsLitTotal}/${run.lanternsTotal}   ·   moth catches ${run.catches}`,
    `✦  Final score ${run.totalScore} pts`,
    `Rank: ${finalRank(run)}`,
  ], 282);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('A new night grows a new garden — same keeper, fresh hedges.', VIEW.panelX / 2, 452);
  drawButton(ctx, BUTTONS.again);
}
