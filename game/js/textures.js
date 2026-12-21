// textures.js — every surface and sprite in the abbey is painted here,
// procedurally, on offscreen canvases: stone, brick, panelling, glazed
// tile, bookcases, iron, doors and the gate; boards, carpet, flagstone
// and floodwater underfoot; and the billboard furniture, pickups and the
// Listener itself. No image files, no network — the abbey is code.

import { makeRng, hash2, clamp } from './rng.js';

const TEX = 128;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function grime(ctx, w, h, rng, amount = 900, dark = true) {
  for (let i = 0; i < amount; i++) {
    const x = rng.range(0, w), y = rng.range(0, h), r = rng.range(1, 9);
    ctx.fillStyle = dark && rng.chance(0.75)
      ? `rgba(0,0,0,${rng.range(0.03, 0.16)})`
      : `rgba(216,205,180,${rng.range(0.02, 0.07)})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  // water stains running down from the top
  for (let i = 0; i < 7; i++) {
    const x = rng.range(0, w), len = rng.range(h * 0.2, h);
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, 'rgba(10,14,12,0.34)');
    g.addColorStop(1, 'rgba(10,14,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, rng.range(2, 7), len);
  }
}

function cracks(ctx, w, h, rng, n = 5) {
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    let x = rng.range(0, w), y = rng.range(0, h * 0.4);
    ctx.beginPath(); ctx.moveTo(x, y);
    const steps = rng.int(4, 9);
    for (let s = 0; s < steps; s++) {
      x += rng.range(-9, 9); y += rng.range(4, 16);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function paintStone(ctx, rng) {
  ctx.fillStyle = '#3a3f42'; ctx.fillRect(0, 0, TEX, TEX);
  const rows = 4, rh = TEX / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let cx = -1; cx < 3; cx++) {
      const x = cx * 64 + offset, y = r * rh;
      const tone = 52 + rng.range(-9, 11);
      ctx.fillStyle = `rgb(${tone * 0.94 | 0},${tone | 0},${tone * 1.05 | 0})`;
      ctx.fillRect(x + 2, y + 2, 60, rh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(x + 2, y + 2, 60, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x + 2, y + rh - 5, 60, 3);
    }
  }
  // moss creeping up from the flood line
  for (let i = 0; i < 260; i++) {
    const y = TEX - Math.pow(rng.next(), 2) * 46;
    ctx.fillStyle = `rgba(52,84,58,${rng.range(0.1, 0.4)})`;
    ctx.fillRect(rng.range(0, TEX), y, rng.range(1, 5), rng.range(1, 4));
  }
  grime(ctx, TEX, TEX, rng); cracks(ctx, TEX, TEX, rng);
}

function paintBrick(ctx, rng) {
  ctx.fillStyle = '#2c2320'; ctx.fillRect(0, 0, TEX, TEX);
  const rh = 16;
  for (let r = 0; r < TEX / rh; r++) {
    const offset = (r % 2) * 21;
    for (let cx = -1; cx < 4; cx++) {
      const x = cx * 42 + offset, y = r * rh;
      const red = 86 + rng.range(-18, 20);
      ctx.fillStyle = `rgb(${red | 0},${red * 0.52 | 0},${red * 0.42 | 0})`;
      ctx.fillRect(x + 2, y + 2, 38, rh - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 2, y + rh - 5, 38, 3);
    }
  }
  grime(ctx, TEX, TEX, rng, 1100); cracks(ctx, TEX, TEX, rng, 3);
}

function paintPanel(ctx, rng) {
  // faded damask wallpaper over dark wainscot panelling
  ctx.fillStyle = '#4a4234'; ctx.fillRect(0, 0, TEX, 74);
  ctx.fillStyle = 'rgba(216,205,180,0.10)';
  for (let y = 8; y < 74; y += 18) {
    for (let x = 8; x < TEX; x += 18) {
      const ox = ((y / 18) % 2) * 9;
      ctx.save(); ctx.translate(x + ox, y); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8); ctx.restore();
    }
  }
  ctx.fillStyle = '#241a10'; ctx.fillRect(0, 74, TEX, 6); // dado rail
  for (let p = 0; p < 2; p++) {
    const x = p * 64;
    ctx.fillStyle = '#33241a'; ctx.fillRect(x, 80, 64, 48);
    ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 3;
    ctx.strokeRect(x + 8, 87, 48, 34);
    ctx.strokeStyle = 'rgba(224,168,60,0.14)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 11, 90, 42, 28);
    for (let i = 0; i < 26; i++) { // wood grain
      ctx.strokeStyle = `rgba(0,0,0,${rng.range(0.08, 0.25)})`;
      const gx = x + rng.range(2, 62);
      ctx.beginPath(); ctx.moveTo(gx, 80);
      ctx.bezierCurveTo(gx + 2, 96, gx - 2, 112, gx, 128); ctx.stroke();
    }
  }
  grime(ctx, TEX, TEX, rng, 700);
}

function paintTile(ctx, rng) {
  ctx.fillStyle = '#22333a'; ctx.fillRect(0, 0, TEX, TEX);
  const n = 4, s = TEX / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const tone = rng.range(-8, 10);
    ctx.fillStyle = `rgb(${58 + tone | 0},${92 + tone | 0},${96 + tone | 0})`;
    ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    const g = ctx.createLinearGradient(x * s, y * s, x * s + s, y * s + s);
    g.addColorStop(0, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    if (rng.chance(0.16)) { // a cracked tile
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.moveTo(x * s + rng.range(0, s), y * s);
      ctx.lineTo(x * s + rng.range(0, s), y * s + s);
      ctx.stroke();
    }
  }
  grime(ctx, TEX, TEX, rng, 800);
}

function paintShelf(ctx, rng) {
  ctx.fillStyle = '#1d130b'; ctx.fillRect(0, 0, TEX, TEX);
  const spines = ['#6e2f26', '#33565a', '#77683a', '#4a3550', '#5d4a2a', '#2e4a34', '#7a5a30', '#54302e'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const y0 = shelf * 42;
    let x = 3;
    while (x < TEX - 8) {
      const w = rng.range(5, 11), h = rng.range(28, 36);
      if (rng.chance(0.08)) { x += rng.range(6, 14); continue; } // a gap
      ctx.fillStyle = rng.pick(spines);
      ctx.fillRect(x, y0 + 40 - h, w, h);
      ctx.fillStyle = 'rgba(224,168,60,0.5)';
      ctx.fillRect(x + 1, y0 + 40 - h + 4, w - 2, 1.6);
      ctx.fillRect(x + 1, y0 + 40 - 7, w - 2, 1.6);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x + w - 1.6, y0 + 40 - h, 1.6, h);
      x += w + 1;
    }
    ctx.fillStyle = '#2e1e11'; ctx.fillRect(0, y0 + 40, TEX, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, y0 + 40, TEX, 1.4);
  }
  grime(ctx, TEX, TEX, rng, 500);
}

function paintIron(ctx, rng) {
  ctx.fillStyle = '#2b3033'; ctx.fillRect(0, 0, TEX, TEX);
  for (let p = 0; p < 2; p++) {
    const x = p * 64;
    const g = ctx.createLinearGradient(x, 0, x + 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.10)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, 64, TEX);
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, 3, 58, TEX - 6);
    ctx.fillStyle = '#454c50';
    for (const ry of [10, 42, 74, 106]) for (const rx of [x + 9, x + 55]) {
      ctx.beginPath(); ctx.arc(rx, ry, 3, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 1.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#454c50';
    }
  }
  for (let i = 0; i < 130; i++) { // rust bloom
    ctx.fillStyle = `rgba(122,66,32,${rng.range(0.08, 0.3)})`;
    ctx.beginPath();
    ctx.arc(rng.range(0, TEX), TEX - Math.pow(rng.next(), 1.6) * TEX, rng.range(1, 6), 0, 7);
    ctx.fill();
  }
  grime(ctx, TEX, TEX, rng, 700);
}

function paintDoor(ctx, rng) {
  ctx.fillStyle = '#2a1c11'; ctx.fillRect(0, 0, TEX, TEX);
  for (let p = 0; p < 4; p++) {
    const x = p * 32;
    ctx.fillStyle = `rgb(${52 + rng.range(-7, 8) | 0},${36 + rng.range(-5, 6) | 0},${22 | 0})`;
    ctx.fillRect(x + 1, 0, 30, TEX);
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = `rgba(0,0,0,${rng.range(0.1, 0.3)})`;
      const gx = x + rng.range(3, 29);
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx + rng.range(-2, 2), TEX); ctx.stroke();
    }
  }
  for (const y of [16, 62, 108]) { // iron bands
    ctx.fillStyle = '#22262a'; ctx.fillRect(0, y, TEX, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(0, y, TEX, 2);
    ctx.fillStyle = '#4a5157';
    for (let x = 10; x < TEX; x += 24) {
      ctx.beginPath(); ctx.arc(x, y + 5, 2.6, 0, 7); ctx.fill();
    }
  }
  // ring handle
  ctx.strokeStyle = '#6b7178'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(104, 72, 11, 0, 7); ctx.stroke();
  ctx.fillStyle = '#3a4046'; ctx.beginPath(); ctx.arc(104, 60, 5, 0, 7); ctx.fill();
  grime(ctx, TEX, TEX, rng, 600);
}

function paintGate(ctx, rng) {
  // pale dawn beyond the bars — the only bright thing in the abbey
  const g = ctx.createLinearGradient(0, 0, 0, TEX);
  g.addColorStop(0, '#8fa3a8'); g.addColorStop(0.55, '#c8b98d'); g.addColorStop(1, '#5c5a48');
  ctx.fillStyle = g; ctx.fillRect(0, 0, TEX, TEX);
  ctx.fillStyle = 'rgba(40,46,44,0.55)'; // drowned trees outside
  for (let i = 0; i < 9; i++) {
    const x = rng.range(0, TEX);
    ctx.fillRect(x, rng.range(18, 44), rng.range(2, 4), TEX);
  }
  ctx.fillStyle = '#171a1d';
  for (let x = 6; x < TEX; x += 16) { // bars with spear tips
    ctx.fillRect(x, 10, 5, TEX - 10);
    ctx.beginPath();
    ctx.moveTo(x - 1.5, 12); ctx.lineTo(x + 2.5, 0); ctx.lineTo(x + 6.5, 12);
    ctx.closePath(); ctx.fill();
  }
  for (const y of [26, 70, 112]) ctx.fillRect(0, y, TEX, 7);
  ctx.fillStyle = 'rgba(224,168,60,0.75)'; // the lock plate
  ctx.fillRect(56, 62, 16, 20);
  ctx.fillStyle = '#171a1d';
  ctx.beginPath(); ctx.arc(64, 70, 3.4, 0, 7); ctx.fill();
  ctx.fillRect(62.6, 70, 2.8, 7);
}

function paintBoards(ctx, rng) {
  ctx.fillStyle = '#241810'; ctx.fillRect(0, 0, TEX, TEX);
  for (let p = 0; p < 4; p++) {
    const y = p * 32;
    ctx.fillStyle = `rgb(${62 + rng.range(-10, 10) | 0},${44 + rng.range(-7, 7) | 0},${28 | 0})`;
    ctx.fillRect(0, y + 1, TEX, 30);
    for (let i = 0; i < 22; i++) {
      ctx.strokeStyle = `rgba(0,0,0,${rng.range(0.08, 0.28)})`;
      const gy = y + rng.range(3, 29);
      ctx.beginPath(); ctx.moveTo(0, gy);
      ctx.bezierCurveTo(40, gy + 2, 90, gy - 2, TEX, gy); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(rng.range(0, TEX), y, 2, 32);
  }
  grime(ctx, TEX, TEX, rng, 800);
}

function paintCarpet(ctx, rng) {
  ctx.fillStyle = '#4d2326'; ctx.fillRect(0, 0, TEX, TEX);
  ctx.strokeStyle = 'rgba(224,168,60,0.4)'; ctx.lineWidth = 3;
  ctx.strokeRect(9, 9, TEX - 18, TEX - 18);
  ctx.lineWidth = 1.4; ctx.strokeRect(17, 17, TEX - 34, TEX - 34);
  ctx.fillStyle = 'rgba(224,168,60,0.15)';
  for (let y = 32; y < TEX; y += 32) for (let x = 32; x < TEX; x += 32) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-6, -6, 12, 12); ctx.restore();
  }
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rng.range(0.04, 0.2)})`;
    ctx.fillRect(rng.range(0, TEX), rng.range(0, TEX), 2, 1);
  }
  grime(ctx, TEX, TEX, rng, 500);
}

function paintFlagstone(ctx, rng) {
  ctx.fillStyle = '#26292b'; ctx.fillRect(0, 0, TEX, TEX);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    const tone = 58 + rng.range(-8, 9);
    ctx.fillStyle = `rgb(${tone * 0.95 | 0},${tone | 0},${tone * 1.04 | 0})`;
    ctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 3);
  }
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = `rgba(52,84,58,${rng.range(0.08, 0.32)})`;
    ctx.fillRect(rng.range(0, TEX), rng.range(0, TEX), rng.range(1, 4), rng.range(1, 3));
  }
  grime(ctx, TEX, TEX, rng, 900); cracks(ctx, TEX, TEX, rng, 4);
}

function paintTileFloor(ctx, rng) {
  const n = 4, s = TEX / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dark = (x + y) % 2 === 0;
    const tone = rng.range(-6, 7);
    ctx.fillStyle = dark
      ? `rgb(${38 + tone | 0},${52 + tone | 0},${54 + tone | 0})`
      : `rgb(${104 + tone | 0},${100 + tone | 0},${86 + tone | 0})`;
    ctx.fillRect(x * s + 1, y * s + 1, s - 2, s - 2);
  }
  grime(ctx, TEX, TEX, rng, 1000);
}

function paintFlood(ctx, rng) {
  const g = ctx.createLinearGradient(0, 0, TEX, TEX);
  g.addColorStop(0, '#16303a'); g.addColorStop(0.5, '#1d4048'); g.addColorStop(1, '#12262e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, TEX, TEX);
  for (let i = 0; i < 90; i++) { // reflected streaks and drifting scum
    ctx.strokeStyle = rng.chance(0.3)
      ? `rgba(224,168,60,${rng.range(0.05, 0.2)})`
      : `rgba(190,214,216,${rng.range(0.05, 0.22)})`;
    ctx.lineWidth = rng.range(0.6, 2);
    const y = rng.range(0, TEX), x = rng.range(0, TEX);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rng.range(8, 42), y + rng.range(-2, 2)); ctx.stroke();
  }
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(70,96,66,${rng.range(0.1, 0.35)})`;
    ctx.beginPath(); ctx.arc(rng.range(0, TEX), rng.range(0, TEX), rng.range(1, 4), 0, 7); ctx.fill();
  }
}

function paintCeiling(ctx, rng) {
  ctx.fillStyle = '#191512'; ctx.fillRect(0, 0, TEX, TEX);
  for (let p = 0; p < 4; p++) {
    const x = p * 32;
    ctx.fillStyle = `rgb(${40 + rng.range(-6, 7) | 0},${33 + rng.range(-5, 5) | 0},${26 | 0})`;
    ctx.fillRect(x + 1, 0, 30, TEX);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, TEX, 10); // beam shadow
  grime(ctx, TEX, TEX, rng, 700);
}

// ---- Sprites -------------------------------------------------------------
function sprite(w, h, painter, seed) {
  const c = canvas(w, h);
  painter(c.getContext('2d'), w, h, makeRng(seed));
  return c;
}

function shadowEllipse(ctx, w, h, alpha = 0.5) {
  const g = ctx.createRadialGradient(w / 2, h * 0.96, 4, w / 2, h * 0.96, w * 0.46);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.save(); ctx.translate(0, h * 0.96); ctx.scale(1, 0.22); ctx.translate(0, -h * 0.96);
  ctx.beginPath(); ctx.arc(w / 2, h * 0.96, w * 0.46, 0, 7); ctx.fill();
  ctx.restore();
}

function paintCandles(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.4);
  ctx.fillStyle = '#1c1f22';
  ctx.fillRect(w * 0.47, h * 0.42, w * 0.06, h * 0.54); // stand
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.97, w * 0.2, h * 0.03, 0, 0, 7); ctx.fill();
  const flames = [[0.5, 0.30], [0.36, 0.40], [0.64, 0.40]];
  for (const [fx, fy] of flames) {
    ctx.strokeStyle = '#1c1f22'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(w / 2, h * 0.52);
    ctx.quadraticCurveTo(w * fx, h * 0.52, w * fx, h * (fy + 0.14)); ctx.stroke();
    ctx.fillStyle = '#e6dcc2'; // wax
    ctx.fillRect(w * fx - 6, h * fy, 12, h * 0.15);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(w * fx + 2, h * fy, 4, h * 0.15);
    const g = ctx.createRadialGradient(w * fx, h * (fy - 0.05), 1, w * fx, h * (fy - 0.05), 23);
    g.addColorStop(0, 'rgba(255,217,138,0.95)');
    g.addColorStop(0.35, 'rgba(224,168,60,0.30)');
    g.addColorStop(1, 'rgba(224,168,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(w * fx, h * (fy - 0.05), 23, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.ellipse(w * fx, h * (fy - 0.045), 4.5, 10, 0, 0, 7); ctx.fill();
  }
  void rng;
}

function paintStatue(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.55);
  const stone = (tone) => `rgb(${tone | 0},${tone * 1.02 | 0},${tone * 1.08 | 0})`;
  ctx.fillStyle = stone(42);
  ctx.fillRect(w * 0.3, h * 0.86, w * 0.4, h * 0.12); // plinth
  ctx.fillStyle = stone(50);
  ctx.fillRect(w * 0.36, h * 0.80, w * 0.28, h * 0.07);
  // robed figure: a long bell of stone, head bowed, hands folded
  const g = ctx.createLinearGradient(w * 0.3, 0, w * 0.7, 0);
  g.addColorStop(0, stone(34)); g.addColorStop(0.5, stone(62)); g.addColorStop(1, stone(30));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.16);
  ctx.bezierCurveTo(w * 0.34, h * 0.3, w * 0.33, h * 0.62, w * 0.3, h * 0.81);
  ctx.lineTo(w * 0.7, h * 0.81);
  ctx.bezierCurveTo(w * 0.67, h * 0.62, w * 0.66, h * 0.3, w * 0.5, h * 0.16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) { // robe folds
    ctx.beginPath();
    ctx.moveTo(w * (0.5 + i * 0.045), h * 0.34);
    ctx.quadraticCurveTo(w * (0.5 + i * 0.075), h * 0.6, w * (0.5 + i * 0.09), h * 0.8);
    ctx.stroke();
  }
  ctx.fillStyle = stone(68); // bowed head
  ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.15, w * 0.085, h * 0.085, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; // the face is only shadow
  ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.175, w * 0.058, h * 0.055, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = stone(56); ctx.lineWidth = w * 0.045; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(w * 0.4, h * 0.34); ctx.lineTo(w * 0.5, h * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.6, h * 0.34); ctx.lineTo(w * 0.5, h * 0.5); ctx.stroke();
  // the little bell it holds
  ctx.fillStyle = '#8a6a2c';
  ctx.beginPath();
  ctx.moveTo(w * 0.465, h * 0.52); ctx.lineTo(w * 0.535, h * 0.52);
  ctx.lineTo(w * 0.555, h * 0.585); ctx.lineTo(w * 0.445, h * 0.585);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(52,84,58,${rng.range(0.08, 0.3)})`;
    ctx.fillRect(rng.range(w * 0.3, w * 0.7), h - Math.pow(rng.next(), 2) * h * 0.4, 3, 2);
  }
}

function paintAltar(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.fillStyle = '#3c4043'; ctx.fillRect(w * 0.08, h * 0.52, w * 0.84, h * 0.44);
  ctx.fillStyle = '#565b5e'; ctx.fillRect(w * 0.04, h * 0.46, w * 0.92, h * 0.08);
  ctx.fillStyle = '#5d2326'; ctx.fillRect(w * 0.2, h * 0.54, w * 0.6, h * 0.4); // cloth
  ctx.strokeStyle = 'rgba(224,168,60,0.65)'; ctx.lineWidth = 2;
  ctx.strokeRect(w * 0.24, h * 0.58, w * 0.52, h * 0.32);
  ctx.beginPath(); // a bell worked in gold thread
  ctx.moveTo(w * 0.46, h * 0.66); ctx.lineTo(w * 0.54, h * 0.66);
  ctx.lineTo(w * 0.575, h * 0.78); ctx.lineTo(w * 0.425, h * 0.78);
  ctx.closePath(); ctx.stroke();
  for (const fx of [0.16, 0.84]) { // candles on the altar
    ctx.fillStyle = '#e6dcc2'; ctx.fillRect(w * fx - 5, h * 0.34, 10, h * 0.12);
    const g = ctx.createRadialGradient(w * fx, h * 0.3, 1, w * fx, h * 0.3, 30);
    g.addColorStop(0, 'rgba(255,217,138,0.95)');
    g.addColorStop(1, 'rgba(224,168,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(w * fx, h * 0.3, 30, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#8d8471'; // open book
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.42); ctx.lineTo(w * 0.36, h * 0.38);
  ctx.lineTo(w * 0.36, h * 0.46); ctx.lineTo(w * 0.5, h * 0.5);
  ctx.lineTo(w * 0.64, h * 0.46); ctx.lineTo(w * 0.64, h * 0.38);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.42); ctx.lineTo(w * 0.5, h * 0.5); ctx.stroke();
  void rng;
}

function paintPew(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.fillStyle = '#33241a';
  ctx.fillRect(w * 0.06, h * 0.34, w * 0.88, h * 0.12); // backrest top
  ctx.fillRect(w * 0.06, h * 0.52, w * 0.88, h * 0.09);
  ctx.fillStyle = '#42301f';
  ctx.fillRect(w * 0.04, h * 0.68, w * 0.92, h * 0.1); // seat
  ctx.fillStyle = '#2a1c11';
  ctx.fillRect(w * 0.07, h * 0.34, w * 0.07, h * 0.62);
  ctx.fillRect(w * 0.86, h * 0.34, w * 0.07, h * 0.62);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(w * 0.06, h * 0.34, w * 0.88, 3);
  ctx.fillStyle = '#5d2326'; // a hymn book left behind
  ctx.fillRect(w * 0.62, h * 0.62, w * 0.13, h * 0.07);
}

function paintShrine(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.fillStyle = '#222629';
  ctx.fillRect(w * 0.24, h * 0.4, w * 0.52, h * 0.56);
  ctx.fillStyle = '#171a1c';
  ctx.beginPath(); // arched niche
  ctx.moveTo(w * 0.36, h * 0.92); ctx.lineTo(w * 0.36, h * 0.58);
  ctx.arc(w * 0.5, h * 0.58, w * 0.14, Math.PI, 0);
  ctx.lineTo(w * 0.64, h * 0.92); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#33383c'; // small figure inside, face turned away
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.52);
  ctx.bezierCurveTo(w * 0.42, h * 0.62, w * 0.42, h * 0.8, w * 0.4, h * 0.92);
  ctx.lineTo(w * 0.6, h * 0.92);
  ctx.bezierCurveTo(w * 0.58, h * 0.8, w * 0.58, h * 0.62, w * 0.5, h * 0.52);
  ctx.fill();
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, w * 0.045, 0, 7); ctx.fill();
  ctx.fillStyle = '#34393d'; // pediment
  ctx.beginPath();
  ctx.moveTo(w * 0.18, h * 0.4); ctx.lineTo(w * 0.5, h * 0.24); ctx.lineTo(w * 0.82, h * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(224,168,60,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.35, w * 0.035, 0, 7); ctx.stroke();
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(52,84,58,${rng.range(0.1, 0.35)})`;
    ctx.fillRect(rng.range(w * 0.24, w * 0.76), h - Math.pow(rng.next(), 2) * h * 0.45, 3, 2);
  }
}

function paintCoffin(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.fillStyle = '#2e2118';
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.98); ctx.lineTo(w * 0.3, h * 0.5);
  ctx.lineTo(w * 0.42, h * 0.3); ctx.lineTo(w * 0.58, h * 0.3);
  ctx.lineTo(w * 0.7, h * 0.5); ctx.lineTo(w * 0.7, h * 0.98);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(216,205,180,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.44); ctx.lineTo(w * 0.5, h * 0.68);
  ctx.moveTo(w * 0.43, h * 0.53); ctx.lineTo(w * 0.57, h * 0.53);
  ctx.stroke();
  ctx.fillStyle = 'rgba(29,64,72,0.5)'; // flood line
  ctx.fillRect(w * 0.3, h * 0.82, w * 0.4, h * 0.16);
}

function paintTable(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.fillStyle = '#42301f';
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h * 0.52); ctx.lineTo(w * 0.94, h * 0.52);
  ctx.lineTo(w * 0.88, h * 0.62); ctx.lineTo(w * 0.12, h * 0.62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fillRect(w * 0.06, h * 0.52, w * 0.88, 3);
  ctx.fillStyle = '#2a1c11';
  ctx.fillRect(w * 0.13, h * 0.62, w * 0.06, h * 0.34);
  ctx.fillRect(w * 0.81, h * 0.62, w * 0.06, h * 0.34);
  const spines = ['#6e2f26', '#33565a', '#77683a'];
  let x = w * 0.2; // a stack of ledgers
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = spines[i];
    ctx.fillRect(x, h * (0.44 - i * 0.045), w * 0.2, h * 0.045);
    x += w * 0.012;
  }
  ctx.fillStyle = '#d8cdb4'; // loose pages
  ctx.save(); ctx.translate(w * 0.66, h * 0.5); ctx.rotate(-0.08);
  ctx.fillRect(-w * 0.09, -h * 0.03, w * 0.18, h * 0.045); ctx.restore();
  void rng;
}

function paintShelfProp(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.fillStyle = '#241610'; ctx.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.92);
  const spines = ['#6e2f26', '#33565a', '#77683a', '#4a3550', '#5d4a2a', '#2e4a34', '#7a5a30'];
  for (let shelf = 0; shelf < 4; shelf++) {
    const y0 = h * (0.1 + shelf * 0.22);
    let x = w * 0.12;
    while (x < w * 0.86) {
      const bw = rng.range(6, 13), bh = h * rng.range(0.13, 0.18);
      if (rng.chance(0.09)) { x += rng.range(8, 18); continue; }
      ctx.fillStyle = rng.pick(spines);
      ctx.fillRect(x, y0 + h * 0.19 - bh, bw, bh);
      ctx.fillStyle = 'rgba(224,168,60,0.5)';
      ctx.fillRect(x + 1, y0 + h * 0.19 - bh + 4, bw - 2, 1.6);
      x += bw + 1.5;
    }
    ctx.fillStyle = '#33241a'; ctx.fillRect(w * 0.08, y0 + h * 0.19, w * 0.84, h * 0.028);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(w * 0.08, h * 0.06, w * 0.05, h * 0.92);
  ctx.fillRect(w * 0.87, h * 0.06, w * 0.05, h * 0.92);
}

function paintGlobe(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.45);
  ctx.strokeStyle = '#2a1c11'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.62); ctx.lineTo(w * 0.5, h * 0.94); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.34, h * 0.97); ctx.lineTo(w * 0.66, h * 0.97); ctx.stroke();
  const g = ctx.createRadialGradient(w * 0.42, h * 0.32, 6, w * 0.5, h * 0.4, w * 0.3);
  g.addColorStop(0, '#7a8b7d'); g.addColorStop(1, '#33473f');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.4, w * 0.27, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(119,104,58,0.8)'; // drowned continents
  for (const [x, y, r] of [[0.42, 0.34, 0.09], [0.58, 0.48, 0.07], [0.5, 0.28, 0.05]]) {
    ctx.beginPath(); ctx.ellipse(w * x, h * y, w * r, h * r * 0.7, 0.5, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(224,168,60,0.6)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.4, w * 0.29, 0.4, 2.4); ctx.stroke();
}

function paintBed(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.strokeStyle = '#22262a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.98); ctx.lineTo(w * 0.12, h * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.88, h * 0.98); ctx.lineTo(w * 0.88, h * 0.52); ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const x = w * (0.2 + i * 0.15);
    ctx.beginPath(); ctx.moveTo(x, h * 0.36); ctx.lineTo(x, h * 0.62); ctx.stroke();
  }
  ctx.fillStyle = '#8b8574'; // mattress, grey as river water
  ctx.fillRect(w * 0.1, h * 0.62, w * 0.8, h * 0.14);
  ctx.fillStyle = '#4d5a5e'; // blanket, half fallen
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.6); ctx.lineTo(w * 0.9, h * 0.6);
  ctx.lineTo(w * 0.9, h * 0.9); ctx.lineTo(w * 0.62, h * 0.9);
  ctx.lineTo(w * 0.55, h * 0.74); ctx.lineTo(w * 0.38, h * 0.74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cfc6ae'; // pillow, dented
  ctx.beginPath(); ctx.ellipse(w * 0.24, h * 0.6, w * 0.13, h * 0.055, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(w * 0.24, h * 0.6, w * 0.07, h * 0.03, 0, 0, 7); ctx.fill();
}

function paintChair(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.45);
  ctx.fillStyle = '#33241a';
  ctx.fillRect(w * 0.32, h * 0.18, w * 0.06, h * 0.8);
  ctx.fillRect(w * 0.62, h * 0.18, w * 0.06, h * 0.8);
  ctx.fillRect(w * 0.32, h * 0.2, w * 0.36, h * 0.09);
  ctx.fillRect(w * 0.32, h * 0.38, w * 0.36, h * 0.07);
  ctx.fillStyle = '#42301f';
  ctx.fillRect(w * 0.28, h * 0.58, w * 0.44, h * 0.07);
  ctx.fillStyle = '#2a1c11';
  ctx.fillRect(w * 0.3, h * 0.65, w * 0.055, h * 0.33);
  ctx.fillRect(w * 0.65, h * 0.65, w * 0.055, h * 0.33);
}

function paintBoiler(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.6);
  const g = ctx.createLinearGradient(w * 0.12, 0, w * 0.88, 0);
  g.addColorStop(0, '#1e2225'); g.addColorStop(0.42, '#4a5157');
  g.addColorStop(0.58, '#3a4046'); g.addColorStop(1, '#14171a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h * 0.98); ctx.lineTo(w * 0.14, h * 0.3);
  ctx.arc(w * 0.5, h * 0.3, w * 0.36, Math.PI, 0);
  ctx.lineTo(w * 0.86, h * 0.98); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 4;
  for (const y of [0.42, 0.62, 0.82]) {
    ctx.beginPath(); ctx.moveTo(w * 0.14, h * y); ctx.lineTo(w * 0.86, h * y); ctx.stroke();
  }
  ctx.fillStyle = '#5a6167';
  for (const y of [0.42, 0.62, 0.82]) for (let x = 0.2; x < 0.85; x += 0.09) {
    ctx.beginPath(); ctx.arc(w * x, h * y, 2.6, 0, 7); ctx.fill();
  }
  // fire door, still warm
  ctx.fillStyle = '#14171a';
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.72, w * 0.14, 0, 7); ctx.fill();
  const fg = ctx.createRadialGradient(w * 0.5, h * 0.74, 2, w * 0.5, h * 0.74, w * 0.13);
  fg.addColorStop(0, 'rgba(255,170,60,0.95)');
  fg.addColorStop(0.6, 'rgba(190,70,26,0.8)');
  fg.addColorStop(1, 'rgba(60,16,8,0.9)');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.72, w * 0.115, 0, 7); ctx.fill();
  ctx.strokeStyle = '#0c0e10'; ctx.lineWidth = 5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(w * (0.5 + i * 0.07), h * 0.62);
    ctx.lineTo(w * (0.5 + i * 0.07), h * 0.82); ctx.stroke();
  }
  // pressure gauge
  ctx.fillStyle = '#d8cdb4';
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.3, w * 0.075, 0, 7); ctx.fill();
  ctx.strokeStyle = '#22262a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(w * 0.5, h * 0.3, w * 0.075, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#8e2f26'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.3); ctx.lineTo(w * 0.555, h * 0.255); ctx.stroke();
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(122,66,32,${rng.range(0.1, 0.35)})`;
    ctx.beginPath();
    ctx.arc(rng.range(w * 0.16, w * 0.84), h - Math.pow(rng.next(), 1.7) * h * 0.8, rng.range(1, 5), 0, 7);
    ctx.fill();
  }
}

function paintBarrel(ctx, w, h, rng) {
  shadowEllipse(ctx, w, h, 0.5);
  const g = ctx.createLinearGradient(w * 0.24, 0, w * 0.76, 0);
  g.addColorStop(0, '#241810'); g.addColorStop(0.5, '#54402a'); g.addColorStop(1, '#1c120a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.98);
  ctx.bezierCurveTo(w * 0.2, h * 0.7, w * 0.2, h * 0.45, w * 0.3, h * 0.24);
  ctx.lineTo(w * 0.7, h * 0.24);
  ctx.bezierCurveTo(w * 0.8, h * 0.45, w * 0.8, h * 0.7, w * 0.7, h * 0.98);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b543a';
  ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.24, w * 0.2, h * 0.045, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#22262a';
  for (const y of [0.36, 0.62, 0.88]) ctx.fillRect(w * 0.235, h * y, w * 0.53, h * 0.045);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(w * (0.5 + i * 0.09), h * 0.25);
    ctx.quadraticCurveTo(w * (0.5 + i * 0.13), h * 0.62, w * (0.5 + i * 0.09), h * 0.97);
    ctx.stroke();
  }
  void rng;
}

function paintCrate(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.5);
  ctx.fillStyle = '#4a3823'; ctx.fillRect(w * 0.14, h * 0.3, w * 0.72, h * 0.68);
  ctx.fillStyle = '#5d4830'; ctx.fillRect(w * 0.14, h * 0.3, w * 0.72, h * 0.1);
  ctx.strokeStyle = '#2a1c11'; ctx.lineWidth = 7;
  ctx.strokeRect(w * 0.17, h * 0.33, w * 0.66, h * 0.62);
  ctx.beginPath();
  ctx.moveTo(w * 0.17, h * 0.33); ctx.lineTo(w * 0.83, h * 0.95);
  ctx.moveTo(w * 0.83, h * 0.33); ctx.lineTo(w * 0.17, h * 0.95);
  ctx.stroke();
  ctx.fillStyle = 'rgba(216,205,180,0.5)';
  ctx.font = `bold ${h * 0.09 | 0}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('OIL', w * 0.5, h * 0.52);
}

function paintBreaker(lit) {
  return (ctx, w, h) => {
    shadowEllipse(ctx, w, h, 0.55);
    ctx.fillStyle = '#22262a'; ctx.fillRect(w * 0.2, h * 0.08, w * 0.6, h * 0.9);
    ctx.strokeStyle = '#454c50'; ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.23, h * 0.11, w * 0.54, h * 0.84);
    ctx.fillStyle = '#d8cdb4';
    ctx.font = `bold ${h * 0.062 | 0}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('MAIN BREAKER', w * 0.5, h * 0.2);
    ctx.font = `${h * 0.045 | 0}px Georgia, serif`;
    ctx.fillStyle = '#9a8f74';
    ctx.fillText('FIVE FUSES · THEN THE LEVER', w * 0.5, h * 0.265);
    for (let i = 0; i < 5; i++) { // fuse slots
      const x = w * (0.3 + i * 0.1);
      ctx.fillStyle = '#101315';
      ctx.fillRect(x - w * 0.032, h * 0.32, w * 0.064, h * 0.17);
      if (lit) {
        const g = ctx.createRadialGradient(x, h * 0.4, 1, x, h * 0.4, 22);
        g.addColorStop(0, 'rgba(255,217,138,0.95)');
        g.addColorStop(1, 'rgba(224,168,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, h * 0.4, 22, 0, 7); ctx.fill();
        ctx.fillStyle = '#c9973f';
        ctx.fillRect(x - w * 0.02, h * 0.35, w * 0.04, h * 0.11);
      }
    }
    // the great lever
    ctx.strokeStyle = '#6b7178'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.78);
    ctx.lineTo(w * (lit ? 0.62 : 0.38), h * (lit ? 0.56 : 0.56));
    ctx.stroke();
    ctx.fillStyle = lit ? '#e0a83c' : '#8e2f26';
    ctx.beginPath();
    ctx.arc(w * (lit ? 0.62 : 0.38), h * 0.56, w * 0.045, 0, 7); ctx.fill();
    ctx.fillStyle = '#454c50';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.78, w * 0.05, 0, 7); ctx.fill();
    if (lit) {
      ctx.fillStyle = '#ffd98a';
      ctx.font = `bold ${h * 0.055 | 0}px Georgia, serif`;
      ctx.fillText('CURRENT ON', w * 0.5, h * 0.92);
    }
  };
}

function paintFuse(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h * 0.55, 2, w / 2, h * 0.55, w * 0.36);
  g.addColorStop(0, 'rgba(255,217,138,0.65)');
  g.addColorStop(0.4, 'rgba(224,168,60,0.32)');
  g.addColorStop(1, 'rgba(224,168,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.55, w * 0.36, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a6a2c';
  ctx.fillRect(w * 0.38, h * 0.3, w * 0.24, h * 0.5); // brass body
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(w * 0.38, h * 0.3, w * 0.09, h * 0.5);
  ctx.fillStyle = '#5d4a2a';
  ctx.fillRect(w * 0.34, h * 0.24, w * 0.32, h * 0.09);
  ctx.fillRect(w * 0.34, h * 0.78, w * 0.32, h * 0.09);
  ctx.fillStyle = '#fff3cf';
  ctx.fillRect(w * 0.475, h * 0.38, w * 0.05, h * 0.34); // the filament
}

function paintOilCan(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.45);
  ctx.fillStyle = '#33565a';
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.95); ctx.lineTo(w * 0.3, h * 0.45);
  ctx.lineTo(w * 0.46, h * 0.3); ctx.lineTo(w * 0.62, h * 0.3);
  ctx.lineTo(w * 0.72, h * 0.45); ctx.lineTo(w * 0.72, h * 0.95);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(w * 0.34, h * 0.45, w * 0.08, h * 0.5);
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(w * 0.47, h * 0.2, w * 0.14, h * 0.11); // cap
  ctx.strokeStyle = '#22262a'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w * 0.72, h * 0.5);
  ctx.quadraticCurveTo(w * 0.88, h * 0.62, w * 0.72, h * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#d8cdb4';
  ctx.font = `bold ${h * 0.13 | 0}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('OIL', w * 0.51, h * 0.72);
}

function paintTonic(ctx, w, h) {
  shadowEllipse(ctx, w, h, 0.4);
  const g = ctx.createRadialGradient(w / 2, h * 0.6, 2, w / 2, h * 0.6, w * 0.42);
  g.addColorStop(0, 'rgba(150,190,170,0.5)');
  g.addColorStop(1, 'rgba(150,190,170,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.6, w * 0.42, 0, 7); ctx.fill();
  ctx.fillStyle = '#2e4a3a';
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.95); ctx.lineTo(w * 0.38, h * 0.55);
  ctx.quadraticCurveTo(w * 0.38, h * 0.42, w * 0.46, h * 0.36);
  ctx.lineTo(w * 0.46, h * 0.24); ctx.lineTo(w * 0.56, h * 0.24);
  ctx.lineTo(w * 0.56, h * 0.36);
  ctx.quadraticCurveTo(w * 0.64, h * 0.42, w * 0.64, h * 0.55);
  ctx.lineTo(w * 0.64, h * 0.95); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(190,230,205,0.55)';
  ctx.fillRect(w * 0.42, h * 0.58, w * 0.07, h * 0.34);
  ctx.fillStyle = '#d8cdb4';
  ctx.fillRect(w * 0.42, h * 0.62, w * 0.18, h * 0.18);
  ctx.fillStyle = '#8e2f26';
  ctx.fillRect(w * 0.485, h * 0.645, w * 0.03, h * 0.13);
  ctx.fillRect(w * 0.455, h * 0.685, w * 0.09, h * 0.035);
  ctx.fillStyle = '#8a6a2c';
  ctx.fillRect(w * 0.45, h * 0.17, w * 0.12, h * 0.08); // cork
}

function paintNote(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h * 0.6, 2, w / 2, h * 0.6, w * 0.44);
  g.addColorStop(0, 'rgba(216,205,180,0.4)');
  g.addColorStop(1, 'rgba(216,205,180,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.6, w * 0.44, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(w / 2, h * 0.62); ctx.rotate(-0.06);
  ctx.fillStyle = '#d8cdb4';
  ctx.fillRect(-w * 0.17, -h * 0.24, w * 0.34, h * 0.48);
  ctx.strokeStyle = 'rgba(60,50,36,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = -h * 0.16 + i * h * 0.055;
    ctx.beginPath();
    ctx.moveTo(-w * 0.12, y);
    ctx.bezierCurveTo(-w * 0.04, y - 3, w * 0.04, y + 3, w * (0.08 + (i % 3) * 0.02), y);
    ctx.stroke();
  }
  ctx.restore();
}

// The Listener: too tall, too thin, a pale oval where a face should be,
// arms that end below its knees. Painted once; the renderer decides how
// much of it the dark gives back.
function paintListener(ctx, w, h, rng) {
  const cx = w / 2;
  // v3: less nun, more drowned thing. The head tilts at a wrong angle
  // inside a pointed, asymmetric hood; one shoulder is hunched high,
  // the other slumped; one arm reaches a little too far toward you.
  // The stole is water-black now, barely a memory of red.
  const tilt = w * 0.045; // head centre offset — it listens sideways

  // tattered shroud strands behind the robe, longest at the edges
  ctx.strokeStyle = 'rgba(10,13,15,0.9)'; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const fx = cx + (i - 4) * w * 0.075;
    ctx.lineWidth = w * (0.028 - Math.abs(i - 4) * 0.003);
    ctx.beginPath();
    ctx.moveTo(fx, h * 0.30);
    ctx.quadraticCurveTo(fx + (i - 4) * w * 0.02, h * 0.68,
      fx + (i - 4) * w * 0.035, h * (0.96 + (i % 3) * 0.015));
    ctx.stroke();
  }

  // robe: narrow hunched top, ragged bell of a hem
  const g = ctx.createLinearGradient(cx - w * 0.34, 0, cx + w * 0.34, 0);
  g.addColorStop(0, '#050607'); g.addColorStop(0.40, '#15181d');
  g.addColorStop(0.58, '#0d1013'); g.addColorStop(1, '#030404');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.09, h * 0.175);            // left shoulder hunched high
  ctx.bezierCurveTo(cx - w * 0.23, h * 0.28, cx - w * 0.26, h * 0.64, cx - w * 0.32, h * 0.99);
  const teeth = 13;
  for (let i = 0; i <= teeth; i++) {
    const x = cx - w * 0.32 + (w * 0.64 * i) / teeth;
    ctx.lineTo(x, h * (i % 2 ? 0.925 + (i % 3) * 0.012 : 0.998));
  }
  ctx.bezierCurveTo(cx + w * 0.27, h * 0.62, cx + w * 0.21, h * 0.36, cx + w * 0.12, h * 0.26); // right side slumps
  ctx.quadraticCurveTo(cx + tilt, h * 0.17, cx - w * 0.09, h * 0.175);
  ctx.closePath(); ctx.fill();

  // wet sheen: vertical drips catching lantern light
  ctx.strokeStyle = 'rgba(190,205,200,0.045)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const fx = cx + (i - 3) * w * 0.07 + (i % 2) * 4;
    ctx.beginPath();
    ctx.moveTo(fx, h * (0.34 + (i % 3) * 0.08));
    ctx.quadraticCurveTo(fx + 3, h * 0.66, fx - 2, h * (0.88 + (i % 2) * 0.07));
    ctx.stroke();
  }
  // rim light: amber lantern side, cold teal dark side
  ctx.strokeStyle = 'rgba(240,190,100,0.6)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.09, h * 0.18);
  ctx.bezierCurveTo(cx - w * 0.23, h * 0.28, cx - w * 0.26, h * 0.64, cx - w * 0.315, h * 0.97);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110,180,190,0.38)';
  ctx.beginPath();
  ctx.moveTo(cx + w * 0.12, h * 0.26);
  ctx.bezierCurveTo(cx + w * 0.21, h * 0.38, cx + w * 0.265, h * 0.64, cx + w * 0.315, h * 0.97);
  ctx.stroke();

  // stole: water-black strips, uneven lengths, frayed ends, dull thread
  for (const side of [-1, 1]) {
    const len = side < 0 ? 0.78 : 0.63;
    ctx.fillStyle = 'rgba(38,16,15,0.92)';
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.030, h * 0.235);
    ctx.lineTo(cx + side * w * 0.072, h * 0.245);
    ctx.lineTo(cx + side * w * 0.098, h * len);
    ctx.lineTo(cx + side * w * 0.078, h * (len - 0.035));
    ctx.lineTo(cx + side * w * 0.058, h * len);
    ctx.lineTo(cx + side * w * 0.046, h * (len - 0.03));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(190,150,70,0.32)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.051, h * 0.255);
    ctx.lineTo(cx + side * w * 0.072, h * (len - 0.04));
    ctx.stroke();
  }
  // robe folds
  ctx.strokeStyle = 'rgba(216,205,180,0.06)'; ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * w * 0.05, h * 0.30);
    ctx.quadraticCurveTo(cx + i * w * 0.085, h * 0.64, cx + i * w * 0.115, h * 0.97);
    ctx.stroke();
  }

  // arms: the left reaches toward you, hand open and too low;
  // the right hangs slack. Fingers long, thin, uneven.
  const arms = [
    { side: -1, shoulderY: 0.20, reach: 0.40, handY: 0.80, spread: 1.25 },
    { side: 1, shoulderY: 0.27, reach: 0.30, handY: 0.74, spread: 0.9 },
  ];
  for (const arm of arms) {
    const { side } = arm;
    ctx.strokeStyle = '#0e1114'; ctx.lineWidth = w * 0.058;
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.13, h * arm.shoulderY);
    ctx.quadraticCurveTo(cx + side * w * (arm.reach + 0.03), h * 0.48,
      cx + side * w * arm.reach, h * arm.handY);
    ctx.stroke();
    ctx.strokeStyle = side < 0 ? 'rgba(240,190,100,0.45)' : 'rgba(110,180,190,0.3)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.16, h * (arm.shoulderY + 0.02));
    ctx.quadraticCurveTo(cx + side * w * (arm.reach + 0.065), h * 0.48,
      cx + side * w * (arm.reach + 0.028), h * (arm.handY - 0.01));
    ctx.stroke();
    ctx.strokeStyle = '#776f5c'; ctx.lineWidth = w * 0.011;
    for (let f = 0; f < 5; f++) {
      const fx = cx + side * w * (arm.reach - 0.035 + f * 0.02 * arm.spread);
      const flen = 0.11 + ((f * 37) % 5) * 0.016;
      ctx.beginPath();
      ctx.moveTo(fx, h * arm.handY);
      ctx.quadraticCurveTo(fx + side * w * 0.02 * arm.spread, h * (arm.handY + flen * 0.55),
        fx + (f - 2) * w * 0.022 * arm.spread, h * (arm.handY + flen));
      ctx.stroke();
    }
  }

  // throat bell, tarnished, hanging crooked
  ctx.save();
  ctx.translate(cx + tilt * 0.5, h * 0.30);
  ctx.rotate(0.16);
  const bg = ctx.createLinearGradient(-w * 0.05, 0, w * 0.05, 0);
  bg.addColorStop(0, '#4a3a1c'); bg.addColorStop(0.42, '#c9a24e');
  bg.addColorStop(0.62, '#8a6f34'); bg.addColorStop(1, '#33270f');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-w * 0.046, 0);
  ctx.quadraticCurveTo(0, -h * 0.058, w * 0.046, 0);
  ctx.lineTo(w * 0.064, h * 0.046);
  ctx.lineTo(-w * 0.064, h * 0.046);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,160,0.85)';
  ctx.fillRect(-w * 0.02, -h * 0.03, w * 0.012, h * 0.062);
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.arc(w * 0.014, h * 0.056, w * 0.02, 0, 7); ctx.fill();
  ctx.restore();

  // pointed hood, leaning with the head; nothing inside but the seam
  const hx = cx + tilt;
  const hg = ctx.createRadialGradient(hx, h * 0.10, 4, hx, h * 0.11, w * 0.20);
  hg.addColorStop(0, '#030405'); hg.addColorStop(0.78, '#0d1013'); hg.addColorStop(1, '#030405');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(hx - w * 0.15, h * 0.24);
  ctx.bezierCurveTo(hx - w * 0.185, h * 0.07, hx - w * 0.10, h * 0.012, hx + w * 0.015, h * 0.0);
  ctx.bezierCurveTo(hx + w * 0.10, h * 0.02, hx + w * 0.17, h * 0.08, hx + w * 0.145, h * 0.255);
  ctx.quadraticCurveTo(hx, h * 0.205, hx - w * 0.15, h * 0.24);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,190,100,0.4)'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(hx - w * 0.15, h * 0.24);
  ctx.bezierCurveTo(hx - w * 0.185, h * 0.07, hx - w * 0.10, h * 0.012, hx + w * 0.015, h * 0.0);
  ctx.stroke();

  // the face: a longer, narrower oval of drowned light, tilted;
  // sockets too tall, mouth a seam that runs too far down
  ctx.save();
  ctx.translate(hx, h * 0.115);
  ctx.rotate(0.10);
  const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.10);
  fg.addColorStop(0, '#e6dcc0'); fg.addColorStop(0.6, '#9d9276');
  fg.addColorStop(1, 'rgba(84,78,64,0)');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.052, h * 0.108, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#020303';
  ctx.beginPath(); ctx.ellipse(-w * 0.024, -h * 0.026, w * 0.014, h * 0.040, 0.10, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(w * 0.024, -h * 0.020, w * 0.014, h * 0.040, -0.10, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(2,3,3,0.92)'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.018);
  ctx.quadraticCurveTo(w * 0.008, h * 0.062, -w * 0.004, h * 0.098);
  ctx.stroke();
  ctx.restore();
  void rng;
}

// Stained-glass rose window: moonlit cobalt, ruby and gold panes
// in a stone ring — the chapel's one cold light.
function paintRoseWindow(ctx, w, h, rng) {
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46;
  const glow = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.25);
  glow.addColorStop(0, 'rgba(120,160,220,0.18)');
  glow.addColorStop(1, 'rgba(120,160,220,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 7); ctx.fill();
  const panes = ['#101e30', '#281218', '#372d18', '#122625', '#16142a', '#2e2412'];
  for (let ring = 0; ring < 3; ring++) {
    const r0 = R * (0.30 + ring * 0.235), r1 = R * (0.52 + ring * 0.235);
    const segs = 8 + ring * 4;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + ring * 0.2;
      const a1 = ((i + 0.92) / segs) * Math.PI * 2 + ring * 0.2;
      ctx.fillStyle = panes[(i + ring * 2) % panes.length];
      ctx.beginPath();
      ctx.arc(cx, cy, r1, a0, a1);
      ctx.arc(cx, cy, r0, a1, a0, true);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = '#5d6a72';
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.27, 0, 7); ctx.fill();
  ctx.fillStyle = '#2c3438';
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.19, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a7a4a';
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.08, 0, 7); ctx.fill();
  // lead spokes over the panes
  ctx.strokeStyle = 'rgba(12,12,12,0.8)'; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.27, cy + Math.sin(a) * R * 0.27);
    ctx.lineTo(cx + Math.cos(a) * R * 0.99, cy + Math.sin(a) * R * 0.99);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2c2822'; ctx.lineWidth = R * 0.07;
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.99, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,18,14,0.85)'; ctx.lineWidth = 3;
  for (const rr of [0.30, 0.52, 0.75, 0.99]) {
    ctx.beginPath(); ctx.arc(cx, cy, R * rr, 0, 7); ctx.stroke();
  }
  void rng;
}

// A hanging abbey bell on its rope, green-bronze and still.
function paintHangingBell(ctx, w, h, rng) {
  const cx = w / 2;
  ctx.strokeStyle = '#4a3d2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h * 0.30); ctx.stroke();
  ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(cx - w * 0.34, h * 0.30); ctx.lineTo(cx + w * 0.34, h * 0.30); ctx.stroke();
  const g = ctx.createLinearGradient(cx - w * 0.3, 0, cx + w * 0.3, 0);
  g.addColorStop(0, '#1c1e18'); g.addColorStop(0.38, '#43462f');
  g.addColorStop(0.55, '#5d5c3a'); g.addColorStop(1, '#161812');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.13, h * 0.34);
  ctx.bezierCurveTo(cx - w * 0.16, h * 0.55, cx - w * 0.24, h * 0.72, cx - w * 0.33, h * 0.84);
  ctx.lineTo(cx + w * 0.33, h * 0.84);
  ctx.bezierCurveTo(cx + w * 0.24, h * 0.72, cx + w * 0.16, h * 0.55, cx + w * 0.13, h * 0.34);
  ctx.quadraticCurveTo(cx, h * 0.28, cx - w * 0.13, h * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(12,12,10,0.9)';
  ctx.beginPath(); ctx.ellipse(cx, h * 0.845, w * 0.33, h * 0.035, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a3d2e';
  ctx.beginPath(); ctx.arc(cx, h * 0.90, w * 0.055, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(232,201,106,0.35)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.20, h * 0.62);
  ctx.quadraticCurveTo(cx, h * 0.68, cx + w * 0.20, h * 0.62);
  ctx.stroke();
  void rng;
}

function textureSet(painters, seedBase) {
  const out = {};
  let i = 0;
  for (const [name, painter] of Object.entries(painters)) {
    const c = canvas(TEX, TEX);
    painter(c.getContext('2d'), makeRng(seedBase + i * 131));
    const data = c.getContext('2d').getImageData(0, 0, TEX, TEX).data;
    out[name] = { canvas: c, data, size: TEX };
    i++;
  }
  return out;
}

export function makeTextures() {
  const walls = textureSet({
    stone: paintStone, brick: paintBrick, panel: paintPanel, tile: paintTile,
    shelf: paintShelf, iron: paintIron, door: paintDoor, gate: paintGate,
  }, 1103);
  const floors = textureSet({
    boards: paintBoards, carpet: paintCarpet, flagstone: paintFlagstone,
    tilefloor: paintTileFloor, flood: paintFlood, ceiling: paintCeiling,
  }, 2207);
  const sprites = {
    candles: sprite(192, 256, paintCandles, 31),
    statue: sprite(192, 320, paintStatue, 37),
    altar: sprite(320, 256, paintAltar, 41),
    pew: sprite(320, 192, paintPew, 43),
    shrine: sprite(224, 320, paintShrine, 47),
    coffin: sprite(192, 320, paintCoffin, 53),
    table: sprite(320, 224, paintTable, 59),
    shelfprop: sprite(256, 320, paintShelfProp, 61),
    globe: sprite(192, 256, paintGlobe, 67),
    bed: sprite(320, 224, paintBed, 71),
    chair: sprite(160, 256, paintChair, 73),
    boiler: sprite(320, 384, paintBoiler, 79),
    barrel: sprite(192, 256, paintBarrel, 83),
    crate: sprite(224, 224, paintCrate, 89),
    breakerOff: sprite(256, 384, paintBreaker(false), 97),
    breakerOn: sprite(256, 384, paintBreaker(true), 97),
    fuse: sprite(128, 160, paintFuse, 101),
    oil: sprite(144, 192, paintOilCan, 103),
    tonic: sprite(128, 192, paintTonic, 107),
    note: sprite(128, 160, paintNote, 109),
    listener: sprite(256, 512, paintListener, 113),
    rosewindow: sprite(384, 384, paintRoseWindow, 127),
    hangingbell: sprite(256, 384, paintHangingBell, 131),
  };
  // film grain tile, tiled over the frame at low alpha
  const grain = canvas(256, 256);
  const gctx = grain.getContext('2d');
  const img = gctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = hash2(i, i >> 8, 7) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  gctx.putImageData(img, 0, 0);
  return { walls, floors, sprites, grain };
}

export function shadeFactor(distance, lamp, ambient) {
  const fog = 1 / (1 + distance * distance * 0.028);
  return clamp(ambient + lamp * fog * 1.25, 0, 1.18);
}
