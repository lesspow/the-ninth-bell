// shots.js — deterministic poses for the entry screenshots. Each pose
// puts the keeper, the Listener, the resources and the objective exactly
// where a real moment of the game would: the chapel with something
// half-seen between the pews, the cloister stare-down, the flooded crypt
// shrine, and the walk out at dawn. Real renders, no compositing.

import { MAP_W, MAP_H } from './map.js';

function exploreRect(game, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) game.explored.add(x + ',' + y);
  }
}

function exploreAround(game, cx, cy, r) {
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) game.explored.add(x + ',' + y);
    }
  }
}

function openDoorsNear(game, cx, cy, r) {
  for (const door of game.doors.values()) {
    if (Math.hypot(door.x + 0.5 - cx, door.y + 0.5 - cy) <= r) {
      door.open = 1; door.target = 1;
    }
  }
}

function placeListener(game, x, y, frozen) {
  const listener = game.listener;
  listener.active = true;
  listener.x = x; listener.y = y;
  listener.distance = Math.hypot(x - game.player.x, y - game.player.y);
  listener.seen = true;
  listener.frozen = frozen;
  listener.stareTime = frozen ? 0.9 : 0;
  let b = Math.atan2(y - game.player.y, x - game.player.x) - game.player.angle;
  while (b > Math.PI) b -= Math.PI * 2;
  while (b < -Math.PI) b += Math.PI * 2;
  listener.bearing = b;
}

export const SHOT_NAMES = ['cover', 'listener', 'crypt', 'escape', 'title', 'death'];

export function applyShot(game, name) {
  game.shot = name;
  game.time = 42.5;
  game.lampOn = true;
  game.banner = null;
  game.toast = null;
  game.interactLabel = null;
  game.leverProgress = 0;

  if (name === 'cover') {
    // The chapel from the east door: altar, candles, pews — and it,
    // half-seen in the dark between the ranks.
    game.screen = 'playing';
    game.player.x = 9.3; game.player.y = 13.15;
    game.player.angle = 3.02;
    game.fuses = 2; game.oil = 58; game.sanity = 71;
    game.elapsed = 214;
    placeListener(game, 6.05, 13.95, false);
    game.listener.stareTime = 0;
    exploreRect(game, 1, 11, 10, 15);
    exploreRect(game, 11, 17, 20, 22);
    exploreRect(game, 1, 17, 30, 17);
    openDoorsNear(game, 10.5, 13.5, 2);
    game.toast = { text: 'It has heard you. Do not run.', until: game.time + 99 };
  } else if (name === 'listener') {
    // The north cloister: caught in the lantern cone, unable to move.
    game.screen = 'playing';
    game.player.x = 10.6; game.player.y = 9.5;
    game.player.angle = 0.02;
    game.fuses = 3; game.oil = 34; game.sanity = 52;
    game.elapsed = 331;
    placeListener(game, 13.85, 9.42, true);
    exploreRect(game, 1, 9, 30, 9);
    exploreRect(game, 1, 11, 10, 15);
    exploreRect(game, 11, 17, 20, 22);
    exploreAround(game, 15.5, 13.5, 4.5);
    openDoorsNear(game, 13.5, 10.5, 2.5);
  } else if (name === 'crypt') {
    // Wading the flooded crypt toward the shrine and its fuse.
    game.screen = 'playing';
    game.player.x = 12.9; game.player.y = 14.7;
    game.player.angle = -0.34;
    game.fuses = 4; game.oil = 31; game.sanity = 46;
    game.elapsed = 447;
    placeListener(game, 16.85, 12.55, false);
    game.player.noise = 0.74; game.player.moving = true; game.player.running = true;
    game.interactLabel = null;
    exploreRect(game, 12, 11, 19, 15);
    exploreRect(game, 1, 11, 10, 15);
    exploreRect(game, 21, 11, 30, 15);
    exploreRect(game, 1, 17, 30, 17);
    exploreRect(game, 11, 19, 20, 22);
    openDoorsNear(game, 11.5, 12.5, 2.5);
    game.toast = { text: 'The water is cold. It carries every sound you make.', until: game.time + 99 };
  } else if (name === 'escape') {
    game.screen = 'escape';
    game.player.x = 15.5; game.player.y = 5.6;
    game.player.angle = -Math.PI / 2;
    game.fuses = 5; game.oil = 41; game.sanity = 63;
    game.elapsed = 402;
    game.powerOn = true; game.gateOpen = 1;
    game.stats.notesRead = 4; game.stats.banished = 2;
    game.listener.active = false;
    exploreAround(game, 15.5, 5, 7);
  } else if (name === 'death') {
    game.screen = 'death';
    game.player.x = 15.5; game.player.y = 9.5;
    game.player.angle = 0;
    game.fuses = 3; game.oil = 12; game.sanity = 0;
    game.elapsed = 386;
    game.stats.notesRead = 3; game.stats.banished = 1;
    game.deathTitle = 'THE BELL TOLLS FOR YOU';
    game.deathSub = 'It was listening the whole time.';
    game.listener.active = false;
  } else {
    // title
    game.screen = 'title';
    game.titlePose();
  }
}
