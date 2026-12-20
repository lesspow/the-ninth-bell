// entity.js — the Listener. It wakes on the first fuse (or after forty
// seconds of trespass), hunts by sound more than sight, cannot move while
// your lantern holds it in view, quickens with every fuse you take and
// whenever your light goes out, and drifts closer through the dark when
// you have left it far behind. Holding its gaze banishes it — briefly.

import { LISTENER } from './config.js';
import { findPath, lineOfSight, LISTENER_SPAWNS } from './map.js';
import { angleWrap, clamp } from './rng.js';

export class Listener {
  constructor(rng) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.active = false;
    this.x = -10; this.y = -10;
    this.path = [];
    this.pathTimer = 0;
    this.stareTime = 0;
    this.frozen = false;
    this.seen = false;
    this.distance = Infinity;
    this.bearing = 0;          // relative to player view, for whisper pan
    this.lastNoise = null;     // {x, y, strength, at}
    this.whisperTimer = 6;
    this.relocateCooldown = 0;
    this.banished = 0;
  }

  wake(player, doors, gateOpen) {
    this.active = true;
    this.placeFarFrom(player, doors, gateOpen, 11, 16);
    this.path = [];
    this.pathTimer = 0;
  }

  placeFarFrom(player, doors, gateOpen, minDist, maxDist) {
    const options = LISTENER_SPAWNS
      .map((s) => ({ ...s, d: Math.hypot(s.x - player.x, s.y - player.y) }))
      .filter((s) => s.d >= minDist && s.d <= maxDist + 6);
    const pool = options.length ? options : LISTENER_SPAWNS;
    const spot = pool[this.rng.int(0, pool.length - 1)];
    this.x = spot.x; this.y = spot.y;
    this.path = [];
    void doors; void gateOpen;
  }

  hearNoise(x, y, strength, now) {
    if (!this.active) return;
    if (!this.lastNoise || strength >= this.lastNoise.strength || now - this.lastNoise.at > 4) {
      this.lastNoise = { x, y, strength, at: now };
      this.pathTimer = Math.min(this.pathTimer, 0.05);
    }
  }

  // Returns events for the game to react to: 'vanished' | 'caught' | null.
  update(dt, game) {
    if (!this.active) return null;
    const { player, doors, gateOpen, fuses, lampOn, difficulty, now } = game;
    const dx = this.x - player.x, dy = this.y - player.y;
    this.distance = Math.hypot(dx, dy);
    const toListener = Math.atan2(dy, dx);
    this.bearing = angleWrap(toListener - player.angle);

    // Seen: inside the view cone, line of sight clear, lantern lit.
    const inCone = Math.abs(this.bearing) < 0.62;
    const los = this.distance < LISTENER.freezeRange + 4
      && lineOfSight(player.x, player.y, this.x, this.y, doors, gateOpen);
    this.seen = inCone && los && this.distance < 14;
    this.frozen = this.seen && lampOn && this.distance < LISTENER.freezeRange;

    if (this.frozen) {
      this.stareTime += dt;
      if (this.stareTime >= LISTENER.vanishAfterStare) {
        this.stareTime = 0;
        this.banished++;
        this.placeFarFrom(player, doors, gateOpen, 12, 18);
        this.distance = Math.hypot(this.x - player.x, this.y - player.y);
        return 'vanished';
      }
    } else {
      this.stareTime = Math.max(0, this.stareTime - dt * 1.6);
    }

    if (this.distance < LISTENER.catchRange) return 'caught';
    if (this.frozen) return null;

    // It drifts closer through walls of dark when left far behind unseen.
    this.relocateCooldown -= dt;
    if (this.distance > LISTENER.relocateFar && !this.seen && this.relocateCooldown <= 0) {
      this.relocateCooldown = 20;
      this.placeFarFrom(player, doors, gateOpen, LISTENER.relocateNear, LISTENER.relocateFarBand);
      return 'relocated';
    }

    // Choose a quarry: fresh loud noise beats the player's trail, but a
    // crouched, quiet keeper is only found by proximity.
    let target = { x: player.x, y: player.y };
    if (this.lastNoise && now - this.lastNoise.at < 6 && this.lastNoise.strength > 0.45) {
      target = this.lastNoise;
    } else if (player.noise < 0.18 && this.distance > 4.5 && this.lastNoise) {
      target = this.lastNoise;
    }

    this.pathTimer -= dt;
    if (this.pathTimer <= 0) {
      this.pathTimer = 0.45;
      this.path = findPath(this.x, this.y, target.x, target.y, doors, gateOpen);
    }

    let speed = (LISTENER.baseSpeed + fuses * LISTENER.speedPerFuse)
      * difficulty.listenerSpeed;
    if (!lampOn) speed += LISTENER.darkSpeedBonus;
    if (this.distance > 9) speed *= 1.35; // it covers empty dark quickly

    let remaining = speed * dt;
    while (remaining > 0 && this.path.length) {
      const node = this.path[0];
      const ndx = node.x - this.x, ndy = node.y - this.y;
      const nd = Math.hypot(ndx, ndy);
      if (nd < 0.05) { this.path.shift(); continue; }
      const step = Math.min(remaining, nd);
      this.x += (ndx / nd) * step;
      this.y += (ndy / nd) * step;
      remaining -= step;
      if (step >= nd) this.path.shift();
    }

    this.distance = Math.hypot(this.x - player.x, this.y - player.y);
    if (this.distance < LISTENER.catchRange) return 'caught';
    return null;
  }

  whisperPan() {
    return clamp(Math.sin(this.bearing), -1, 1);
  }

  // How much of it the dark gives back, 0..1, for the renderer.
  visibility(lampOn) {
    if (!this.active) return 0;
    const near = clamp(1.25 - this.distance / 13, 0.12, 1);
    return this.seen && lampOn ? Math.max(near, 0.85) : near * (lampOn ? 0.75 : 0.4);
  }
}
