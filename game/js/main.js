// main.js — The Ninth Bell, wired together: game state, the keeper's
// movement and noise, doors and the gate, pickups and notes, the breaker
// lever, lantern oil and sanity, the Listener's wake and hunt, screens,
// and the frame loop. The abbey is in map.js, its face in render.js,
// its voice in audio.js, and the thing in the dark in entity.js.

import { PLAYER, LANTERN, SANITY, LISTENER, OBJECTIVE, DIFFICULTIES, gradeFor } from './config.js';
import {
  DOORS, PROPS, PICKUPS, NOTES, SPAWN, BREAKER,
  circleHitsWall, isFlood, isExit, roomAt,
} from './map.js';
import { makeTextures } from './textures.js';
import { Renderer } from './render.js';
import { Input, KEYS } from './input.js';
import { AbbeyAudio } from './audio.js';
import { Listener } from './entity.js';
import {
  drawTitle, drawHelp, drawPause, drawNote, drawDeath, drawEscape,
  drawJumpscare, hitButton,
} from './screens.js';
import { applyShot } from './shots.js';
import { makeRng, clamp } from './rng.js';

const canvas = document.getElementById('game');
const textures = makeTextures();
const renderer = new Renderer(canvas, textures);
const input = new Input(canvas);
const audio = new AbbeyAudio();
const rng = makeRng(20261221);

const game = {
  screen: 'title',
  difficultyKey: 'keeper',
  difficulty: DIFFICULTIES.keeper,
  time: 0,
  elapsed: 0,
  player: {
    x: SPAWN.x, y: SPAWN.y, angle: SPAWN.angle,
    bobPhase: 0, bobAmp: 0, moving: false, running: false,
    crouching: false, noise: 0, stepAccum: 0,
  },
  lampOn: true,
  oil: 100,
  sanity: 100,
  fuses: 0,
  powerOn: false,
  gateOpen: 0,
  leverProgress: 0,
  doors: new Map(),
  pickups: [],
  notes: [],
  explored: new Set(),
  listener: new Listener(rng),
  wakeTimer: LISTENER.wakeAfterSeconds,
  whisperTimer: 8,
  banner: null,
  toast: null,
  interactLabel: null,
  openNote: null,
  jumpscareT: 0,
  deathTitle: '',
  deathSub: '',
  stats: { notesRead: 0, banished: 0 },
  muted: false,
  best: loadBest(),
  shot: null,
  buttons: [],

  objectiveText() {
    if (this.fuses < OBJECTIVE.fusesNeeded) {
      return `Gather the brass fuses — ${this.fuses} of ${OBJECTIVE.fusesNeeded}`;
    }
    if (!this.powerOn) return 'Seat the fuses — hold E at the breaker';
    return 'Escape through the iron gate';
  },

  titlePose() {
    this.player.x = 10.15; this.player.y = 13.5;
    this.player.angle = Math.PI;
    this.lampOn = true; this.oil = 82; this.sanity = 88;
    this.fuses = 0; this.powerOn = false; this.gateOpen = 0;
    this.listener.active = true;
    this.listener.x = 4.6; this.listener.y = 12.1;
    this.listener.distance = Math.hypot(10.15 - 4.6, 13.5 - 12.1);
    this.listener.seen = false; this.listener.frozen = false;
    for (const door of this.doors.values()) { door.open = 0; door.target = 0; }
    const chapelDoor = this.doors.get('11,12');
    if (chapelDoor) { chapelDoor.open = 1; chapelDoor.target = 1; }
  },
};

function loadBest() {
  try {
    const raw = window.localStorage.getItem('ninth-bell-best');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveBest() {
  const grade = gradeFor(game.elapsed, game.sanity).grade;
  const entry = {
    seconds: Math.floor(game.elapsed), grade,
    difficulty: game.difficulty.label,
  };
  if (!game.best || entry.seconds < game.best.seconds) {
    game.best = entry;
    try { window.localStorage.setItem('ninth-bell-best', JSON.stringify(entry)); } catch { /* private mode */ }
  }
}

function resetRun() {
  game.difficulty = DIFFICULTIES[game.difficultyKey];
  game.elapsed = 0;
  game.player.x = SPAWN.x; game.player.y = SPAWN.y; game.player.angle = SPAWN.angle;
  game.player.noise = 0; game.player.moving = false;
  game.lampOn = true;
  game.oil = game.difficulty.startOil;
  game.sanity = SANITY.max;
  game.fuses = 0;
  game.powerOn = false;
  game.gateOpen = 0;
  game.leverProgress = 0;
  game.doors = new Map(DOORS.map((d) => [d.id, { ...d, open: 0, target: 0, creaked: false }]));
  game.pickups = PICKUPS.map((p) => ({ ...p, taken: false }));
  game.notes = NOTES.map((n) => ({ ...n, read: false }));
  game.explored = new Set();
  game.listener.reset();
  game.wakeTimer = LISTENER.wakeAfterSeconds;
  game.whisperTimer = 9;
  game.banner = null; game.toast = null;
  game.interactLabel = null; game.openNote = null;
  game.stats = { notesRead: 0, banished: 0 };
  markExplored();
}

function banner(title, sub, seconds = 3.4) {
  game.banner = { title, sub, until: game.time + seconds };
}
function toast(text, seconds = 3.2) {
  game.toast = { text, until: game.time + seconds };
}

function markExplored() {
  const { x, y } = game.player;
  for (let ty = Math.floor(y) - 4; ty <= Math.floor(y) + 4; ty++) {
    for (let tx = Math.floor(x) - 4; tx <= Math.floor(x) + 4; tx++) {
      if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) <= 4.2) {
        game.explored.add(tx + ',' + ty);
      }
    }
  }
}

function wakeListener(reason) {
  if (game.listener.active) return;
  game.listener.wake(game.player, game.doors, game.gateOpen);
  audio.whisper(game.listener.whisperPan(), 1.2);
  banner('SOMETHING IS LISTENING', reason, 3.6);
}

function die(title, sub) {
  game.deathTitle = title;
  game.deathSub = sub;
  game.screen = 'death';
  input.unlockPointer();
}

function startRun() {
  resetRun();
  game.screen = 'playing';
  audio.start();
  audio.bell(1);
  banner('THE NINTH BELL', 'Five fuses. One breaker. Do not let it hear you run.', 4.2);
  input.lockPointer();
}

// ---- Per-frame updates -----------------------------------------------------

function updateDoors(dt) {
  for (const door of game.doors.values()) {
    const dist = Math.hypot(door.x + 0.5 - game.player.x, door.y + 0.5 - game.player.y);
    const listenerNear = game.listener.active
      && Math.hypot(door.x + 0.5 - game.listener.x, door.y + 0.5 - game.listener.y) < 1.3;
    door.target = (dist < 1.75 || listenerNear) ? 1 : 0;
    if (door.target === 1 && door.open < 0.05 && dist < 3.2 && !door.creaked) {
      door.creaked = true;
      audio.doorCreak();
    }
    if (door.target === 0) door.creaked = false;
    const speed = door.target > door.open ? 1.7 : 1.1;
    door.open = clamp(door.open + Math.sign(door.target - door.open) * speed * dt, 0, 1);
  }
  const gateTarget = game.powerOn ? 1 : 0;
  game.gateOpen = clamp(
    game.gateOpen + Math.sign(gateTarget - game.gateOpen) * 0.32 * dt, 0, 1);
}

function updateMovement(dt) {
  const p = game.player;
  p.angle += input.takeMouseDX() * PLAYER.mouseSensitivity;
  if (input.held(...KEYS.turnLeft)) p.angle -= PLAYER.turnSpeed * dt;
  if (input.held(...KEYS.turnRight)) p.angle += PLAYER.turnSpeed * dt;

  let forward = 0, strafe = 0;
  if (input.held(...KEYS.forward)) forward += 1;
  if (input.held(...KEYS.back)) forward -= 1;
  if (input.held(...KEYS.strafeLeft)) strafe -= 1;
  if (input.held(...KEYS.strafeRight)) strafe += 1;
  const length = Math.hypot(forward, strafe);
  p.moving = length > 0;
  p.crouching = input.held(...KEYS.crouch);
  p.running = input.held(...KEYS.run) && !p.crouching && p.moving;

  const flooded = isFlood(p.x, p.y);
  let speed = p.crouching ? PLAYER.crouchSpeed
    : p.running ? PLAYER.runSpeed : PLAYER.walkSpeed;
  if (flooded) speed *= PLAYER.floodFactor;

  if (p.moving) {
    const dirX = Math.cos(p.angle), dirY = Math.sin(p.angle);
    const moveX = (dirX * forward - dirY * strafe) / length * speed * dt;
    const moveY = (dirY * forward + dirX * strafe) / length * speed * dt;
    if (!circleHitsWall(p.x + moveX, p.y, PLAYER.radius, game.doors, game.gateOpen, PROPS)) {
      p.x += moveX;
    }
    if (!circleHitsWall(p.x, p.y + moveY, PLAYER.radius, game.doors, game.gateOpen, PROPS)) {
      p.y += moveY;
    }
    p.bobPhase += dt * (p.running ? 11.5 : p.crouching ? 5.5 : 8);
    p.bobAmp = p.running ? PLAYER.bobRun : p.crouching ? 0.012 : PLAYER.bobWalk;
    p.stepAccum += speed * dt;
    const stride = p.running ? 1.9 : 1.45;
    if (p.stepAccum >= stride) {
      p.stepAccum = 0;
      audio.footstep(p.running, flooded, p.crouching);
      if (p.noise > 0.4) game.listener.hearNoise(p.x, p.y, p.noise, game.elapsed);
    }
  } else {
    p.bobAmp *= Math.max(0, 1 - dt * 6);
  }

  p.noise = !p.moving ? 0.02
    : p.crouching ? 0.08
      : p.running ? 0.92 : 0.36;
  if (flooded && p.moving) p.noise = clamp(p.noise + (p.crouching ? 0.12 : 0.3), 0, 1);
}

function nearestInteract() {
  const p = game.player;
  const breakerDist = Math.hypot(BREAKER.x - p.x, BREAKER.y - p.y);
  if (breakerDist < 1.65 && !game.powerOn) {
    return { kind: 'breaker', dist: breakerDist };
  }
  let best = null;
  for (const pickup of game.pickups) {
    if (pickup.taken) continue;
    const dist = Math.hypot(pickup.x - p.x, pickup.y - p.y);
    if (dist < 1.15 && (!best || dist < best.dist)) {
      best = { kind: 'pickup', pickup, dist };
    }
  }
  for (const note of game.notes) {
    if (note.read) continue;
    const dist = Math.hypot(note.x - p.x, note.y - p.y);
    if (dist < 1.15 && (!best || dist < best.dist)) {
      best = { kind: 'note', note, dist };
    }
  }
  return best;
}

function takePickup(pickup) {
  pickup.taken = true;
  audio.pickup(pickup.kind);
  if (pickup.kind === 'fuse') {
    game.fuses++;
    if (game.fuses >= OBJECTIVE.fusesNeeded) {
      banner('ALL FIVE FUSES', 'North, to the breaker. It knows. Run soft.', 4);
    } else {
      banner(`FUSE ${game.fuses} OF 5`, pickup.label.replace('Brass fuse — ', ''), 3.2);
    }
    if (!game.listener.active) {
      wakeListener('The bell tolls for the fuse you took');
    } else {
      audio.whisper(game.listener.whisperPan(), 1);
    }
  } else if (pickup.kind === 'oil') {
    game.oil = clamp(game.oil + LANTERN.canRefill, 0, LANTERN.oilMax);
    if (!game.lampOn && game.oil > 0) game.lampOn = true;
    toast(`Lantern oil — ${Math.ceil(game.oil)}%`);
  } else {
    game.sanity = clamp(game.sanity + SANITY.tonicRestore, 0, SANITY.max);
    toast('Keeper’s tonic — your hands steady');
  }
}

function updateInteract(dt) {
  const found = nearestInteract();
  game.interactLabel = null;
  const pressed = input.wasPressed(...KEYS.interact);
  const held = input.held(...KEYS.interact);

  if (!found) {
    game.leverProgress = Math.max(0, game.leverProgress - dt * 0.5);
    return;
  }
  if (found.kind === 'breaker') {
    if (game.fuses < OBJECTIVE.fusesNeeded) {
      game.interactLabel = `Main breaker — ${game.fuses} of 5 fuse sockets filled`;
      if (pressed) {
        audio.denied();
        toast('Five brass fuses, then the lever. The keeper’s note said so.');
      }
    } else {
      game.interactLabel = 'Hold E — throw the main breaker';
      if (held) {
        game.leverProgress += dt / OBJECTIVE.leverHoldSeconds;
        if (game.leverProgress >= 1) {
          game.leverProgress = 0;
          game.powerOn = true;
          audio.lever();
          banner('THE CURRENT RETURNS', 'The iron gate is opening. Go. Go now.', 4.4);
          if (game.listener.active) {
            game.listener.hearNoise(game.player.x, game.player.y, 1, game.elapsed);
          }
        }
      } else {
        game.leverProgress = Math.max(0, game.leverProgress - dt * 0.4);
      }
    }
    return;
  }
  game.leverProgress = Math.max(0, game.leverProgress - dt * 0.5);
  if (found.kind === 'pickup') {
    const names = { fuse: 'Take the brass fuse', oil: 'Take the lantern oil', tonic: 'Drink the keeper’s tonic' };
    game.interactLabel = `E — ${names[found.pickup.kind]}`;
    if (pressed || found.dist < 0.42) takePickup(found.pickup);
  } else if (found.kind === 'note') {
    game.interactLabel = 'E — Read the keeper’s note';
    if (pressed) {
      found.note.read = true;
      game.stats.notesRead++;
      game.sanity = clamp(game.sanity + SANITY.noteRestore, 0, SANITY.max);
      game.openNote = found.note;
      game.screen = 'note';
      audio.notePage();
      input.unlockPointer();
    }
  }
}

function updateResources(dt) {
  if (game.lampOn) {
    let drain = LANTERN.drainPerSecond * game.difficulty.oilDrain;
    if (game.listener.active && game.listener.frozen) drain += LANTERN.stareDrainBonus;
    game.oil -= drain * dt;
    if (game.oil <= 0) {
      game.oil = 0;
      game.lampOn = false;
      audio.lampClick(false);
      toast('The lantern dies. Find oil — or learn the dark.', 4);
    }
  }
  let sanityDelta = 0;
  if (!game.lampOn) sanityDelta -= SANITY.darkDrain;
  if (game.listener.active) {
    if (game.listener.frozen) sanityDelta -= SANITY.stareDrain;
    else if (game.listener.distance < 4.5) {
      sanityDelta -= SANITY.nearDrain * (1 - game.listener.distance / 4.5);
    }
  }
  if (sanityDelta === 0 && game.lampOn) sanityDelta = SANITY.recoverInLight;
  game.sanity = clamp(
    game.sanity + sanityDelta * game.difficulty.sanityDrain * dt, 0, SANITY.max);
  if (game.sanity <= 0) {
    audio.screech();
    die('YOUR MIND GOES OUT LIKE THE LAMP', 'The abbey keeps what it unmakes.');
  }
}

function updatePlaying(dt) {
  game.elapsed += dt;

  if (input.wasPressed(...KEYS.pause)) {
    game.screen = 'paused';
    input.unlockPointer();
    return;
  }
  if (input.wasPressed(...KEYS.lantern)) {
    if (game.lampOn) {
      game.lampOn = false;
      audio.lampClick(false);
    } else if (game.oil > 0.5) {
      game.lampOn = true;
      audio.lampClick(true);
    } else {
      audio.denied();
      toast('No oil. The dark it is.');
    }
  }

  updateMovement(dt);
  updateDoors(dt);
  updateInteract(dt);
  if (game.screen !== 'playing') return; // a note opened, or death
  updateResources(dt);
  if (game.screen !== 'playing') return;
  markExplored();

  if (!game.listener.active) {
    game.wakeTimer -= dt;
    if (game.wakeTimer <= 0) wakeListener('Forty seconds of trespass is enough');
  } else {
    const event = game.listener.update(dt, {
      player: game.player,
      doors: game.doors,
      gateOpen: game.gateOpen,
      fuses: game.fuses,
      lampOn: game.lampOn,
      difficulty: game.difficulty,
      now: game.elapsed,
    });
    if (event === 'caught') {
      game.screen = 'jumpscare';
      game.jumpscareT = 0;
      audio.screech();
      input.unlockPointer();
      return;
    }
    if (event === 'vanished') {
      game.stats.banished++;
      audio.vanish();
      toast('It is gone. It is not gone far.', 3);
    }
    if (event === 'relocated') {
      audio.whisper(game.listener.whisperPan(), 0.9);
    }
    game.whisperTimer -= dt;
    if (game.whisperTimer <= 0) {
      game.whisperTimer = 7 + rng.next() * 9;
      if (game.listener.distance < 13) {
        audio.whisper(game.listener.whisperPan(),
          clamp(1.15 - game.listener.distance / 13, 0.25, 1));
      }
    }
  }

  audio.update(dt, game.listener.active ? game.listener.distance : Infinity, game.sanity);

  if (game.powerOn && isExit(game.player.x, game.player.y)) {
    game.screen = 'escape';
    saveBest();
    audio.bell(3);
    input.unlockPointer();
  }
}

// ---- Screen wiring -----------------------------------------------------------

function handleClicks() {
  const click = input.takeClick();
  if (game.screen === 'playing') {
    if (click) input.lockPointer();
    return;
  }
  const label = hitButton(game.buttons, click);
  if (!label) return;
  audio.start();
  audio.uiClick();
  if (label === 'BEGIN THE NIGHT') startRun();
  else if (label.startsWith('DIFFICULTY')) {
    game.difficultyKey = game.difficultyKey === 'keeper' ? 'penitent' : 'keeper';
    game.difficulty = DIFFICULTIES[game.difficultyKey];
  } else if (label === 'HOW TO PLAY') game.screen = 'help';
  else if (label === 'BACK') game.screen = 'title';
  else if (label === 'RESUME') { game.screen = 'playing'; input.lockPointer(); }
  else if (label === 'RESTART THE NIGHT' || label === 'TRY THE NIGHT AGAIN'
    || label === 'KEEP ANOTHER NIGHT') startRun();
  else if (label === 'ABANDON TO TITLE') { game.screen = 'title'; game.titlePose(); }
  else if (label === 'CLOSE NOTE') { game.screen = 'playing'; game.openNote = null; input.lockPointer(); }
}

function update(dt) {
  game.time += dt;
  if (input.wasPressed(...KEYS.mute)) {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
  }
  handleClicks();

  switch (game.screen) {
    case 'title':
      game.player.angle = Math.PI + Math.sin(game.time * 0.11) * 0.14;
      if (input.wasPressed(...KEYS.confirm)) startRun();
      break;
    case 'help':
      if (input.wasPressed(...KEYS.pause) || input.wasPressed(...KEYS.confirm)) {
        game.screen = 'title';
      }
      break;
    case 'playing':
      updatePlaying(dt);
      break;
    case 'paused':
      if (input.wasPressed(...KEYS.pause)) { game.screen = 'playing'; input.lockPointer(); }
      if (input.wasPressed(...KEYS.restart)) startRun();
      break;
    case 'note':
      if (input.wasPressed(...KEYS.interact) || input.wasPressed(...KEYS.pause)) {
        game.screen = 'playing';
        game.openNote = null;
        input.lockPointer();
      }
      break;
    case 'jumpscare':
      game.jumpscareT += dt / 1.15;
      if (game.jumpscareT >= 1) {
        die('THE BELL TOLLS FOR YOU', 'It was listening the whole time.');
      }
      break;
    case 'death':
    case 'escape':
      if (input.wasPressed(...KEYS.restart) || input.wasPressed(...KEYS.confirm)) startRun();
      break;
    default:
      break;
  }
  input.endFrame();
}

function draw() {
  const ctx = renderer.ctx;
  renderer.drawScene(game);
  game.buttons = [];
  switch (game.screen) {
    case 'title':
      game.buttons = drawTitle(ctx, game, input.hover);
      break;
    case 'help':
      game.buttons = drawHelp(ctx, game, input.hover);
      break;
    case 'playing':
      renderer.drawHUD(game);
      break;
    case 'paused':
      renderer.drawHUD(game);
      game.buttons = drawPause(ctx, game, input.hover);
      break;
    case 'note':
      renderer.drawHUD(game);
      game.buttons = drawNote(ctx, game);
      break;
    case 'jumpscare':
      drawJumpscare(ctx, game, textures.sprites.listener);
      break;
    case 'death':
      game.buttons = drawDeath(ctx, game, input.hover, textures.sprites.listener);
      break;
    case 'escape':
      game.buttons = drawEscape(ctx, game, input.hover);
      break;
    default:
      break;
  }
}

// ---- Boot --------------------------------------------------------------------

resetRun();
game.screen = 'title';
game.titlePose();

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  resetRun();
  applyShot(game, shotName);
}

window.__ninthBell = game;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.shot) {
    draw();
    window.__shotReady = true;
  } else {
    update(dt);
    draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export { game, roomAt };
