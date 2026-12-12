// Every number that shapes Lanterns of the Sunken Garden, in one place.
export const VIEW = { width: 1280, height: 720, hudHeight: 58, panelX: 972 };
export const TILE = 48;

// Five gardens. Each is bigger, darker and better guarded than the last:
// more lanterns to light, more Gloom Moths on patrol, a longer walk to
// the brass key, and a par time that stops being generous.
export const LEVELS = [
  { name: 'Garden I — The Shallow Steps', cols: 13, rows: 10, lanterns: 3, moths: 1, par: 75,  braid: 0.10 },
  { name: 'Garden II — Fern Hollow',      cols: 15, rows: 11, lanterns: 4, moths: 1, par: 95,  braid: 0.08 },
  { name: 'Garden III — The Drowned Arcade', cols: 17, rows: 13, lanterns: 5, moths: 2, par: 120, braid: 0.07 },
  { name: 'Garden IV — Mothlight Court',  cols: 19, rows: 14, lanterns: 6, moths: 2, par: 145, braid: 0.06 },
  { name: 'Garden V — The Sunken Heart',  cols: 21, rows: 16, lanterns: 7, moths: 3, par: 175, braid: 0.05 },
];

export const PLAYER = {
  radius: 14,
  walkSpeed: 218,        // px per second
  sprintSpeed: 332,
  staminaMax: 100,
  staminaDrain: 34,      // per second of sprinting
  staminaRegen: 22,
  stepLength: 34,        // px of travel counted as one step
};

export const LANTERN = {
  oilMax: 100,
  oilDrain: 0.55,       // per second; a full tank lasts about three minutes
  oilPickup: 45,         // from an oil flask
  pulseCost: 14,         // one echo pulse
  lightRadius: 252,      // px of clear sight on a full tank
  lightRadiusMin: 118,   // px when the tank is nearly dry
};

export const MOTH = {
  radius: 15,
  patrolSpeed: 96,
  chaseSpeed: 188,       // slower than a sprint, faster than a stroll
  sightTiles: 5.2,       // sees the keeper inside this range with clear sight
  catchPenalty: 10,      // seconds added to the run clock when caught
  repathEvery: 0.4,      // seconds between chase-path recomputes
};

export const SCORE = {
  lantern: 250,
  key: 500,
  oilFlask: 60,
  parBonusPerSecond: 12,
  allLanternsBonus: 750,
};

export const CHALK_MAX = 14;

export const COLORS = {
  night: '#0a0e1a',
  panel: '#101830',
  panelEdge: '#2a3a6e',
  floor: '#1d2a4a',
  floorAlt: '#22335a',
  wall: '#3d5a3a',
  wallTop: '#5d8a52',
  wallEdge: '#2c452a',
  hedgeFlower: '#e8a2c8',
  keeper: '#ffd98a',
  keeperCoat: '#e4572e',
  moth: '#b8a7e8',
  mothWing: '#6e5bb5',
  lanternLit: '#ffcf5c',
  lanternDark: '#7a6a4a',
  key: '#f5c542',
  exit: '#3fe0a8',
  exitLocked: '#8a94b8',
  chalk: '#f2f0e4',
  text: '#eef2ff',
  dim: '#93a3cc',
  danger: '#ff6b6b',
};
