// Boot and the frame loop: size the canvas, gather input, advance the
// run, draw it. Phase changes that need a human (start, next garden,
// walk again) live here, where clicks and confirm keys arrive.
import { VIEW } from './config.js';
import { makeInput } from './input.js';
import { makeRun, startLevel, updateRun, dropChalkAt, say } from './world.js';
import { drawGame, BUTTONS } from './render.js';
import { ensureAudio, toggleMute } from './audio.js';
import { shotFromQuery, poseShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - VIEW.width * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - VIEW.height * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const shot = shotFromQuery();
const runSeed = shot ? shot.seed : Math.floor(Math.random() * 0xffffff);
const run = makeRun(runSeed);
startLevel(run, 0);
run.phase = 'title';
run.message = '';
if (shot) poseShot(run, shot.shot);

const input = makeInput(canvas, VIEW);

function inside(button, point) {
  return point &&
    point.x >= button.x && point.x <= button.x + button.w &&
    point.y >= button.y && point.y <= button.y + button.h;
}

function beginRun() {
  ensureAudio();
  run.totalTime = 0;
  run.totalSteps = 0;
  run.totalScore = 0;
  run.lanternsLitTotal = 0;
  run.lanternsTotal = 0;
  run.catches = 0;
  startLevel(run, 0);
  status.textContent = 'Garden one. Find the brass key, light the lanterns, reach the exit gate.';
}

function handleMetaInput() {
  if (input.muteQueued) {
    input.muteQueued = false;
    say(run, toggleMute() ? 'Sound off.' : 'Sound on.', 2);
  }
  if (input.pauseQueued) {
    input.pauseQueued = false;
    if (run.phase === 'playing') run.phase = 'paused';
    else if (run.phase === 'paused') run.phase = 'playing';
  }
  if (input.restartQueued) {
    input.restartQueued = false;
    if (run.phase === 'playing' || run.phase === 'paused') {
      startLevel(run, run.levelIndex);
      say(run, 'Garden replanted. The clock starts again.', 3);
    }
  }

  const confirmed = input.confirmQueued;
  input.confirmQueued = false;
  const click = input.click;
  input.click = null;

  if (run.phase === 'title' && (confirmed || inside(BUTTONS.start, click))) beginRun();
  else if (run.phase === 'levelClear' && (confirmed || inside(BUTTONS.next, click))) {
    ensureAudio();
    startLevel(run, run.levelIndex + 1);
  } else if (run.phase === 'victory' && (confirmed || inside(BUTTONS.again, click))) {
    run.seed = Math.floor(Math.random() * 0xffffff);
    beginRun();
  } else if (run.phase === 'paused' && confirmed) {
    run.phase = 'playing';
  } else if (run.phase === 'playing' && click && click.x < VIEW.panelX && click.y > VIEW.hudHeight) {
    ensureAudio();
    dropChalkAt(run);
  }
  if (input.anyKey) {
    input.anyKey = false;
    if (!shot) ensureAudio();
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  handleMetaInput();
  updateRun(run, input, dt);
  drawGame(ctx, run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
