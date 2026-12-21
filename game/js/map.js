// map.js — the drowned abbey itself: a hand-drawn tile plan, its rooms,
// doors and iron gate, every prop, pickup, note and candle, plus the
// pathfinding and sight-line helpers the Listener and the player share.
//
// Legend
//   walls   # stone   B brick   W wood panel   T glazed tile
//           S bookcase wall   M riveted iron   D door   G iron gate
//   floors  . boards  , carpet  : flagstone  ; tile  ~ floodwater  X way out

export const ROWS = [
  '################################',
  '##############XXXX##############',
  '###############GG###############',
  '#.........W::::::::::T;;;;;;;;;#',
  '#.........W::::::::::T;;;;;;;;;#',
  '#.........D::::::::::D;;;;;;;;;#',
  '#.........W::::::::::T;;;;;;;;;#',
  '#.........W::::::::::T;;;;;;;;;#',
  '#####D##########DD########D#####',
  '#::::::::::::::::::::::::::::::#',
  '#####D#######D########D####D####',
  '#,,,,,,,,,,#~~~~~~~~#..........#',
  '#,,,,,,,,,,D~~::::~~D..........#',
  '#,,,,,,,,,,#~~::::~~#..........#',
  '#,,,,,,,,,,#~~~~~~~~#..........#',
  '#,,,,,,,,,,#~~~~~~~~#..........#',
  '#####D#######D########D####D####',
  '#::::::::::::::::::::::::::::::#',
  '#####D##########DD########D#####',
  '#:::::::::#,,,,,,,,,,#;;;;;;;;;#',
  '#:::::::::D,,,,,,,,,,D;;;;;;;;;#',
  '#:::::::::#,,,,,,,,,,#;;;;;;;;;#',
  '#:::::::::#,,,,,,,,,,#;;;;;;;;;#',
  '################################',
];

export const MAP_W = ROWS[0].length;
export const MAP_H = ROWS.length;

const WALL_CHARS = new Set(['#', 'B', 'W', 'T', 'S', 'M']);
export const TEXTURE_FOR_WALL = {
  '#': 'stone', B: 'brick', W: 'panel', T: 'tile', S: 'shelf', M: 'iron',
  D: 'door', G: 'gate',
};
export const TEXTURE_FOR_FLOOR = {
  '.': 'boards', ',': 'carpet', ':': 'flagstone', ';': 'tilefloor',
  '~': 'flood', X: 'flagstone',
};

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return ROWS[y][x];
}

export function isFlood(x, y) { return tileAt(Math.floor(x), Math.floor(y)) === '~'; }
export function isExit(x, y) { return tileAt(Math.floor(x), Math.floor(y)) === 'X'; }

// Rooms are named rectangles; the HUD compass, the minimap tint and the
// objective hints all read from this one list.
export const ROOMS = [
  { name: 'The Iron Gate', x0: 13, y0: 1, x1: 18, y1: 2 },
  { name: 'Breaker Room', x0: 11, y0: 3, x1: 20, y1: 7 },
  { name: 'Dormitory', x0: 1, y0: 3, x1: 9, y1: 7 },
  { name: 'Boiler Room', x0: 22, y0: 3, x1: 30, y1: 7 },
  { name: 'North Cloister', x0: 1, y0: 9, x1: 30, y1: 9 },
  { name: 'Chapel', x0: 1, y0: 11, x1: 10, y1: 15 },
  { name: 'Flooded Crypt', x0: 12, y0: 11, x1: 19, y1: 15 },
  { name: 'Library', x0: 21, y0: 11, x1: 30, y1: 15 },
  { name: 'South Cloister', x0: 1, y0: 17, x1: 30, y1: 17 },
  { name: 'Oil Store', x0: 1, y0: 19, x1: 9, y1: 22 },
  { name: 'Vestibule', x0: 11, y0: 19, x1: 20, y1: 22 },
  { name: 'Sacristy', x0: 22, y0: 19, x1: 30, y1: 22 },
];

export function roomAt(x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  for (const room of ROOMS) {
    if (tx >= room.x0 && tx <= room.x1 && ty >= room.y0 && ty <= room.y1) return room.name;
  }
  return 'The Abbey';
}

// Doors and the gate are dynamic: state lives in the game, geometry here.
export const DOORS = [];
for (let y = 0; y < MAP_H; y++) {
  for (let x = 0; x < MAP_W; x++) {
    if (ROWS[y][x] === 'D') DOORS.push({ id: x + ',' + y, x, y, open: 0, target: 0, creaked: false });
  }
}
export const GATE_TILES = [];
for (let y = 0; y < MAP_H; y++) {
  for (let x = 0; x < MAP_W; x++) {
    if (ROWS[y][x] === 'G') GATE_TILES.push({ x, y });
  }
}

export function doorAt(x, y, doors) {
  return doors.get(x + ',' + y) || null;
}

// Solid for movement. `gateOpen` 0..1; doors passable once mostly open.
// The Listener is not stopped by doors (it is already inside with you),
// but the iron gate bars it as it bars you.
export function isSolid(x, y, doors, gateOpen, forListener = false) {
  const ch = tileAt(x, y);
  if (WALL_CHARS.has(ch)) return true;
  if (ch === 'G') return gateOpen < 0.7;
  if (ch === 'D') {
    if (forListener) return false;
    const door = doorAt(x, y, doors);
    return !door || door.open < 0.65;
  }
  return false;
}

export function circleHitsWall(x, y, radius, doors, gateOpen, props) {
  const x0 = Math.floor(x - radius), x1 = Math.floor(x + radius);
  const y0 = Math.floor(y - radius), y1 = Math.floor(y + radius);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!isSolid(tx, ty, doors, gateOpen)) continue;
      const cx = Math.max(tx, Math.min(x, tx + 1));
      const cy = Math.max(ty, Math.min(y, ty + 1));
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  if (props) {
    for (const prop of props) {
      if (!prop.solid) continue;
      const dx = x - prop.x, dy = y - prop.y;
      const r = radius + prop.solid;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

// Straight sight line between two points, sampled finely; doors block
// sight only while shut, the gate always lets a little light through bars.
export function lineOfSight(ax, ay, bx, by, doors, gateOpen) {
  const dx = bx - ax, dy = by - ay;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 0.08));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.floor(ax + dx * t), y = Math.floor(ay + dy * t);
    const ch = tileAt(x, y);
    if (WALL_CHARS.has(ch)) return false;
    if (ch === 'D') {
      const door = doorAt(x, y, doors);
      if (!door || door.open < 0.5) return false;
    }
  }
  return true;
}

// Breadth-first path over tiles for the Listener. Returns tile centres
// from the first step to the goal, or an empty list when unreachable.
export function findPath(sx, sy, gx, gy, doors, gateOpen) {
  const startX = Math.floor(sx), startY = Math.floor(sy);
  const goalX = Math.floor(gx), goalY = Math.floor(gy);
  if (startX === goalX && startY === goalY) return [{ x: gx, y: gy }];
  const key = (x, y) => y * MAP_W + x;
  const came = new Map([[key(startX, startY), null]]);
  const queue = [[startX, startY]];
  let head = 0;
  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    if (cx === goalX && cy === goalY) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (came.has(key(nx, ny))) continue;
      if (isSolid(nx, ny, doors, gateOpen, true)) continue;
      came.set(key(nx, ny), [cx, cy]);
      queue.push([nx, ny]);
    }
  }
  if (!came.has(key(goalX, goalY))) return [];
  const path = [];
  let cur = [goalX, goalY];
  while (cur && !(cur[0] === startX && cur[1] === startY)) {
    path.push({ x: cur[0] + 0.5, y: cur[1] + 0.5 });
    cur = came.get(key(cur[0], cur[1]));
  }
  path.reverse();
  if (path.length) path[path.length - 1] = { x: gx, y: gy };
  return path;
}

// ---- Set dressing: billboard props with a footprint ---------------------
// kind names match the sprite painters in textures.js. `solid` is a
// collision radius in tiles (0 = walk through), `scale` is sprite height.
export const PROPS = [
  // Chapel: altar, candle stands, pews in two ranks, a bell saint.
  { kind: 'rosewindow', x: 1.35, y: 13.5, solid: 0, scale: 1.28, lift: 0.5 },
  { kind: 'hangingbell', x: 4.6, y: 11.55, solid: 0, scale: 0.95, lift: 0.52 },
  { kind: 'hangingbell', x: 4.6, y: 15.45, solid: 0, scale: 0.95, lift: 0.52 },
  { kind: 'altar', x: 2.2, y: 13.5, solid: 0.55, scale: 0.92 },
  { kind: 'candles', x: 1.7, y: 11.8, solid: 0.18, scale: 0.95 },
  { kind: 'candles', x: 1.7, y: 15.2, solid: 0.18, scale: 0.95 },
  { kind: 'statue', x: 3.4, y: 11.7, solid: 0.34, scale: 1.25 },
  { kind: 'pew', x: 5.2, y: 12.2, solid: 0.42, scale: 0.62 },
  { kind: 'pew', x: 5.2, y: 14.8, solid: 0.42, scale: 0.62 },
  { kind: 'pew', x: 7.4, y: 12.2, solid: 0.42, scale: 0.62 },
  { kind: 'pew', x: 7.4, y: 14.8, solid: 0.42, scale: 0.62 },
  { kind: 'pew', x: 9.4, y: 12.2, solid: 0.42, scale: 0.62 },
  { kind: 'pew', x: 9.4, y: 14.8, solid: 0.42, scale: 0.62 },
  // Flooded crypt: shrine on the island, drowned coffins, candles.
  { kind: 'shrine', x: 15.5, y: 12.6, solid: 0.4, scale: 1.05 },
  { kind: 'candles', x: 14.4, y: 13.6, solid: 0.16, scale: 0.8 },
  { kind: 'candles', x: 16.6, y: 13.6, solid: 0.16, scale: 0.8 },
  { kind: 'coffin', x: 13.2, y: 15.4, solid: 0.4, scale: 0.55 },
  { kind: 'coffin', x: 18.4, y: 11.6, solid: 0.4, scale: 0.55 },
  { kind: 'statue', x: 18.5, y: 15.3, solid: 0.34, scale: 1.25 },
  // Library: reading table, globe, stacks as props along the walls.
  { kind: 'table', x: 25.5, y: 13.5, solid: 0.55, scale: 0.72 },
  { kind: 'candles', x: 25.5, y: 12.7, solid: 0.14, scale: 0.7 },
  { kind: 'shelfprop', x: 22.2, y: 11.6, solid: 0.4, scale: 1.15 },
  { kind: 'shelfprop', x: 24.6, y: 11.6, solid: 0.4, scale: 1.15 },
  { kind: 'shelfprop', x: 27.0, y: 11.6, solid: 0.4, scale: 1.15 },
  { kind: 'shelfprop', x: 29.4, y: 11.6, solid: 0.4, scale: 1.15 },
  { kind: 'shelfprop', x: 22.2, y: 15.4, solid: 0.4, scale: 1.15 },
  { kind: 'shelfprop', x: 29.4, y: 15.4, solid: 0.4, scale: 1.15 },
  { kind: 'globe', x: 28.6, y: 13.4, solid: 0.3, scale: 0.95 },
  // Dormitory: iron beds, a washstand, one chair facing the wall.
  { kind: 'bed', x: 2.3, y: 4.2, solid: 0.5, scale: 0.66 },
  { kind: 'bed', x: 2.3, y: 6.2, solid: 0.5, scale: 0.66 },
  { kind: 'bed', x: 5.2, y: 4.2, solid: 0.5, scale: 0.66 },
  { kind: 'bed', x: 8.2, y: 6.4, solid: 0.5, scale: 0.66 },
  { kind: 'table', x: 8.4, y: 3.8, solid: 0.42, scale: 0.66 },
  { kind: 'chair', x: 6.8, y: 6.8, solid: 0.24, scale: 0.78 },
  { kind: 'candles', x: 8.4, y: 4.6, solid: 0.14, scale: 0.66 },
  // Boiler room: the great boiler, coal, barrels, pipes' valve wheel.
  { kind: 'boiler', x: 27.8, y: 4.6, solid: 0.85, scale: 1.3 },
  { kind: 'barrel', x: 23.2, y: 3.8, solid: 0.34, scale: 0.82 },
  { kind: 'barrel', x: 24.1, y: 3.7, solid: 0.34, scale: 0.82 },
  { kind: 'barrel', x: 23.6, y: 6.6, solid: 0.34, scale: 0.82 },
  { kind: 'crate', x: 29.5, y: 6.6, solid: 0.4, scale: 0.8 },
  { kind: 'crate', x: 28.6, y: 6.7, solid: 0.36, scale: 0.66 },
  // Breaker room: the panel, two bell saints flanking the gate.
  { kind: 'breaker', x: 13.4, y: 3.55, solid: 0.42, scale: 1.12 },
  { kind: 'statue', x: 12.4, y: 3.8, solid: 0.34, scale: 1.3 },
  { kind: 'statue', x: 18.6, y: 3.8, solid: 0.34, scale: 1.3 },
  { kind: 'crate', x: 12.2, y: 6.6, solid: 0.4, scale: 0.8 },
  { kind: 'barrel', x: 18.8, y: 6.6, solid: 0.34, scale: 0.82 },
  // Vestibule: keeper's desk, coat stand, candles, a second statue.
  { kind: 'table', x: 15.5, y: 20.4, solid: 0.55, scale: 0.72 },
  { kind: 'candles', x: 14.6, y: 20.4, solid: 0.14, scale: 0.7 },
  { kind: 'statue', x: 11.8, y: 19.8, solid: 0.34, scale: 1.25 },
  { kind: 'chair', x: 17.6, y: 21.6, solid: 0.24, scale: 0.78 },
  { kind: 'crate', x: 19.4, y: 19.7, solid: 0.4, scale: 0.8 },
  // Oil store and sacristy.
  { kind: 'barrel', x: 2.2, y: 20.0, solid: 0.34, scale: 0.82 },
  { kind: 'barrel', x: 3.1, y: 19.8, solid: 0.34, scale: 0.82 },
  { kind: 'barrel', x: 2.6, y: 21.0, solid: 0.34, scale: 0.82 },
  { kind: 'crate', x: 7.8, y: 21.8, solid: 0.4, scale: 0.8 },
  { kind: 'crate', x: 6.9, y: 21.9, solid: 0.36, scale: 0.66 },
  { kind: 'altar', x: 28.8, y: 20.8, solid: 0.5, scale: 0.85 },
  { kind: 'candles', x: 28.8, y: 19.8, solid: 0.16, scale: 0.85 },
  { kind: 'shelfprop', x: 23.0, y: 19.7, solid: 0.4, scale: 1.1 },
  { kind: 'table', x: 25.4, y: 21.8, solid: 0.48, scale: 0.68 },
  // Cloisters: statues and candle niches so corridors are never bare.
  { kind: 'hangingbell', x: 16.5, y: 9.5, solid: 0, scale: 0.85, lift: 0.55 },
  { kind: 'statue', x: 8.5, y: 9.5, solid: 0.3, scale: 1.2 },
  { kind: 'statue', x: 23.5, y: 9.5, solid: 0.3, scale: 1.2 },
  { kind: 'candles', x: 3.5, y: 17.5, solid: 0.15, scale: 0.8 },
  { kind: 'candles', x: 28.5, y: 17.5, solid: 0.15, scale: 0.8 },
  { kind: 'barrel', x: 1.7, y: 9.5, solid: 0.32, scale: 0.8 },
  { kind: 'candles', x: 12.6, y: 9.22, solid: 0.14, scale: 0.78 },
  { kind: 'candles', x: 19.4, y: 9.78, solid: 0.14, scale: 0.78 },
  { kind: 'crate', x: 30.3, y: 17.5, solid: 0.38, scale: 0.78 },
];

// Pickups. kind: fuse | oil | tonic. The five fuses are the whole game:
// chapel altar, library stacks, dormitory bed, boiler room, crypt shrine.
export const PICKUPS = [
  { kind: 'fuse', x: 2.2, y: 12.7, label: 'Brass fuse — the chapel altar' },
  { kind: 'fuse', x: 29.6, y: 14.6, label: 'Brass fuse — the library stacks' },
  { kind: 'fuse', x: 2.3, y: 5.3, label: 'Brass fuse — a dormitory bed' },
  { kind: 'fuse', x: 29.6, y: 3.8, label: 'Brass fuse — behind the boiler' },
  { kind: 'fuse', x: 15.5, y: 13.9, label: 'Brass fuse — the crypt shrine' },
  { kind: 'oil', x: 4.6, y: 20.6, label: 'Lantern oil' },
  { kind: 'oil', x: 8.6, y: 20.2, label: 'Lantern oil' },
  { kind: 'oil', x: 25.4, y: 21.1, label: 'Lantern oil' },
  { kind: 'oil', x: 21.8, y: 14.4, label: 'Lantern oil' },
  { kind: 'oil', x: 8.8, y: 4.4, label: 'Lantern oil' },
  { kind: 'oil', x: 15.9, y: 17.5, label: 'Lantern oil' },
  { kind: 'tonic', x: 15.9, y: 20.4, label: 'Keeper’s tonic' },
  { kind: 'tonic', x: 9.8, y: 11.6, label: 'Keeper’s tonic' },
  { kind: 'tonic', x: 22.6, y: 6.7, label: 'Keeper’s tonic' },
];

// The keeper's notes: six pages of story, each steadies sanity a little.
export const NOTES = [
  { x: 15.1, y: 21.2, title: 'Note I — The Keeper’s Desk',
    text: 'Storm took the mains at dusk. Five brass fuses, five hiding places, one breaker by the north gate. The gate only opens with the current on. Keep the lantern fed. — E. Vane, keeper' },
  { x: 5.2, y: 13.5, title: 'Note II — Chapel Pew',
    text: 'It listens more than it looks. Running on boards, splashing in the crypt — it turns toward sound the way a bell turns toward wind. Walk soft. Crouch softer.' },
  { x: 25.5, y: 14.3, title: 'Note III — Library Table',
    text: 'It cannot move while your light holds it and your eyes do. But staring is a kind of feeding. Hold it a breath, no more, then look away and go.' },
  { x: 5.2, y: 5.3, title: 'Note IV — Dormitory',
    text: 'We counted nine bells the night the water came in. There are only eight in the tower. Nobody rings the ninth. Nobody we have found.' },
  { x: 26.2, y: 6.7, title: 'Note V — Boiler Room',
    text: 'Dark is its road. With the lantern out it comes quicker, and your mind comes apart quicker still. Oil is time. Spend it like time.' },
  { x: 15.5, y: 14.7, title: 'Note VI — The Shrine',
    text: 'If you read this standing in the water, you are braver than me. Take the fuse. Do not look at the statues too long. One of them is counting.' },
];

// Candle and panel glows: static light points the renderer adds to walls,
// floor and sprites, so rooms breathe even where the lantern is not.
export const LIGHTS = [
  { x: 1.7, y: 11.8, r: 3.4, warm: 1 }, { x: 1.7, y: 15.2, r: 3.4, warm: 1 },
  { x: 15.5, y: 13.2, r: 3.2, warm: 1 }, { x: 25.5, y: 12.7, r: 3.0, warm: 1 },
  { x: 8.4, y: 4.6, r: 2.6, warm: 1 }, { x: 14.6, y: 20.4, r: 3.0, warm: 1 },
  { x: 28.8, y: 19.8, r: 2.8, warm: 1 }, { x: 15.5, y: 3.8, r: 2.6, warm: 0.4 },
  { x: 3.5, y: 17.5, r: 2.8, warm: 1 }, { x: 28.5, y: 17.5, r: 2.8, warm: 1 },
  { x: 12.6, y: 9.22, r: 2.7, warm: 1 }, { x: 19.4, y: 9.78, r: 2.7, warm: 1 },
  { x: 27.8, y: 5.2, r: 3.4, warm: 1 },
];

export const SPAWN = { x: 15.5, y: 21.6, angle: -Math.PI / 2 }; // vestibule, facing the desk
export const LISTENER_SPAWNS = [
  { x: 2.5, y: 9.5 }, { x: 29.5, y: 9.5 }, { x: 15.5, y: 11.6 },
  { x: 5.5, y: 17.5 }, { x: 26.5, y: 17.5 }, { x: 15.5, y: 5.5 },
];
export const BREAKER = { x: 13.4, y: 4.25 };
