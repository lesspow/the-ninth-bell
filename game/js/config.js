// config.js — every tuning number for The Ninth Bell in one place:
// render buffer, player speeds, lantern economy, the Listener's pace,
// difficulty presets and the palette the whole game is painted in.

export const VIEW = {
  width: 1280,          // display canvas (HUD is drawn at this size)
  height: 720,
  bufferWidth: 640,     // raycast buffer, scaled up 2x for a soft film look
  bufferHeight: 360,
  fovPlane: 0.66,       // camera plane half-width (~66 degrees)
  maxDepth: 24,         // ray distance cap, in tiles
};

export const PALETTE = {
  ink: '#05070a',
  bone: '#d8cdb4',
  boneDim: '#9a8f74',
  amber: '#e0a83c',     // the one colour: lantern light
  amberBright: '#ffd98a',
  blood: '#8e2f26',     // used only for danger readouts
  teal: '#33565a',      // floodwater and moonlight
  panel: 'rgba(8,10,14,0.72)',
  panelEdge: 'rgba(216,205,180,0.28)',
};

export const PLAYER = {
  radius: 0.22,
  walkSpeed: 2.55,      // tiles per second
  runSpeed: 4.15,
  crouchSpeed: 1.25,
  floodFactor: 0.62,    // wading is slow, and loud
  turnSpeed: 2.4,       // radians per second on arrow keys
  mouseSensitivity: 0.0021,
  bobWalk: 0.028,
  bobRun: 0.05,
};

export const LANTERN = {
  oilMax: 100,
  drainPerSecond: 0.42,        // ~4 minutes of light on a full tank
  stareDrainBonus: 0.55,       // holding the Listener in the beam burns oil
  flickerDepth: 0.10,
  lowOilAt: 22,                // below this the flame sputters
  canRefill: 38,
};

export const SANITY = {
  max: 100,
  darkDrain: 0.55,             // per second with the lantern out
  stareDrain: 7.5,             // per second while looking at it
  nearDrain: 3.2,              // per second at arm's length, scaled
  recoverInLight: 0.35,        // slow recovery, lit and calm
  tonicRestore: 42,
  noteRestore: 6,              // understanding steadies the hand
};

export const LISTENER = {
  baseSpeed: 1.28,             // tiles per second, before any fuse
  speedPerFuse: 0.17,          // it quickens as the abbey wakes
  darkSpeedBonus: 0.55,        // faster when your lantern is out
  freezeRange: 10.5,           // lit, seen and inside this: it cannot move
  vanishAfterStare: 2.6,       // seconds of held gaze banishes it, for now
  catchRange: 0.58,
  relocateFar: 17,             // unseen and farther than this, it drifts closer
  relocateNear: 8.5,
  relocateFarBand: 12.5,
  wakeAfterSeconds: 40,        // or on the first fuse, whichever comes first
};

export const OBJECTIVE = {
  fusesNeeded: 5,
  leverHoldSeconds: 2.4,
};

export const DIFFICULTIES = {
  keeper: {
    label: 'KEEPER',
    blurb: 'The night as it was meant to be survived.',
    listenerSpeed: 1.0,
    oilDrain: 1.0,
    sanityDrain: 1.0,
    startOil: 100,
  },
  penitent: {
    label: 'PENITENT',
    blurb: 'Less oil. A quicker listener. No mercy asked.',
    listenerSpeed: 1.22,
    oilDrain: 1.35,
    sanityDrain: 1.3,
    startOil: 72,
  },
};

export const GRADE_BANDS = [
  { grade: 'S', label: 'Dawn Keeper', maxSeconds: 330, minSanity: 55 },
  { grade: 'A', label: 'Bell Ringer', maxSeconds: 480, minSanity: 35 },
  { grade: 'B', label: 'Lantern Bearer', maxSeconds: 720, minSanity: 15 },
  { grade: 'C', label: 'Still Breathing', maxSeconds: Infinity, minSanity: 0 },
];

export function gradeFor(seconds, sanity) {
  for (const band of GRADE_BANDS) {
    if (seconds <= band.maxSeconds && sanity >= band.minSanity) return band;
  }
  return GRADE_BANDS[GRADE_BANDS.length - 1];
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}
