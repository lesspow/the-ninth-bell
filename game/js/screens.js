// screens.js — the framed moments around the hunt: the title over a slow
// pan of the chapel, how to play, pause, the keeper's notes, the death
// screen, the escape at dawn, and the jumpscare in between. Each draws
// over the rendered abbey and returns its buttons for the game to wire.

import { VIEW, PALETTE, DIFFICULTIES, gradeFor, formatClock } from './config.js';
import { clamp } from './rng.js';

const W = VIEW.width;
const H = VIEW.height;

function dim(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(3,4,6,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function centred(ctx, text, y, font, color = PALETTE.bone, spacing = 0) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.95)';
  ctx.shadowBlur = 10;
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(text, W / 2, y);
  ctx.restore();
}

export function button(ctx, x, y, w, h, label, hover, primary = false) {
  ctx.save();
  ctx.fillStyle = primary
    ? (hover ? 'rgba(224,168,60,0.92)' : 'rgba(224,168,60,0.78)')
    : (hover ? 'rgba(216,205,180,0.18)' : 'rgba(8,10,14,0.72)');
  ctx.strokeStyle = primary ? PALETTE.amberBright : PALETTE.panelEdge;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.font = '600 19px Georgia, serif';
  ctx.fillStyle = primary ? '#241a08' : PALETTE.bone;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  ctx.restore();
  return { x, y, w, h, label };
}

export function hitButton(buttons, click) {
  if (!click) return null;
  for (const b of buttons) {
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
      return b.label;
    }
  }
  return null;
}

function hovered(buttons, hover) {
  if (!hover) return null;
  for (const b of buttons) {
    if (hover.x >= b.x && hover.x <= b.x + b.w && hover.y >= b.y && hover.y <= b.y + b.h) {
      return b.label;
    }
  }
  return null;
}

// Title: the chapel behind, slow and dark; the bell that should not ring.
export function drawTitle(ctx, game, hover) {
  dim(ctx, 0.38);
  const t = game.time;
  centred(ctx, 'THE', 128, '600 26px Georgia, serif', PALETTE.boneDim, 14);
  centred(ctx, 'NINTH BELL', 196, '600 92px Georgia, serif', PALETTE.bone, 10);
  ctx.strokeStyle = 'rgba(224,168,60,0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(W / 2 - 250, 224); ctx.lineTo(W / 2 + 250, 224); ctx.stroke();
  // a small bell, tolling in the rule line
  const swing = Math.sin(t * 1.8) * 0.16;
  ctx.save();
  ctx.translate(W / 2, 224); ctx.rotate(swing);
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(-13, 4); ctx.lineTo(13, 4); ctx.lineTo(19, 26); ctx.lineTo(-19, 26);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 31, 4.5, 0, 7); ctx.fill();
  ctx.restore();
  centred(ctx, 'Escape the drowned abbey before it rings again', 272,
    'italic 22px Georgia, serif', PALETTE.boneDim);
  centred(ctx, 'IT HEARS YOU · THE LIGHT HOLDS IT · YOUR GAZE BANISHES IT',
    304, '600 15px Georgia, serif', 'rgba(255,217,138,0.85)', 1);
  centred(ctx, 'Five brass fuses · one breaker · one iron gate · escape before dawn',
    330, '15px Georgia, serif', 'rgba(216,205,180,0.7)');

  const diff = DIFFICULTIES[game.difficultyKey];
  const specs = [
    { label: 'BEGIN THE NIGHT', y: 356, primary: true },
    { label: `DIFFICULTY — ${diff.label}`, y: 424, primary: false },
    { label: 'HOW TO PLAY', y: 492, primary: false },
  ];
  const probe = specs.map((s) => ({ x: W / 2 - 210, y: s.y, w: 420, h: 54, label: s.label }));
  const hov = hovered(probe, hover);
  const buttons = specs.map((s) =>
    button(ctx, W / 2 - 210, s.y, 420, 54, s.label, hov === s.label, s.primary));
  centred(ctx, diff.blurb, 578, 'italic 16px Georgia, serif', PALETTE.boneDim);
  centred(ctx, 'WASD move · mouse look · Shift run · C crouch · F lantern · E use · P pause · M mute',
    664, '15px Georgia, serif', 'rgba(216,205,180,0.66)');
  if (game.best) {
    centred(ctx, `Best escape — ${formatClock(game.best.seconds)} · grade ${game.best.grade} · ${game.best.difficulty}`,
      694, '14px Georgia, serif', PALETTE.amber);
  }
  return buttons;
}

export function drawHelp(ctx, game, hover) {
  dim(ctx, 0.78);
  centred(ctx, 'HOW TO SURVIVE THE NIGHT', 104, '600 40px Georgia, serif', PALETTE.bone, 4);
  const lines = [
    ['The task', 'The storm killed the mains. Find five brass fuses — chapel, library,'],
    ['', 'dormitory, boiler room and the flooded crypt — seat them in the'],
    ['', 'breaker by the north gate, hold the lever, and walk out at dawn.'],
    ['The lantern', 'Your light is a cone and a clock: oil burns as you walk.'],
    ['', 'F puts it out. In the dark your sanity frays — and it comes faster.'],
    ['The Listener', 'It hunts by sound. Running and splashing call it; crouching hides you.'],
    ['', 'It cannot move while your light holds it and your eyes do —'],
    ['', 'but staring feeds it. Hold it a breath, look away, and go.'],
    ['Your mind', 'Sanity drains in darkness, near it, and under its gaze.'],
    ['', 'Tonic and the keeper’s notes steady you. At zero, you are its.'],
    ['Controls', 'WASD / arrows · mouse look (click to capture) · Shift run · C crouch'],
    ['', 'E use and hold · F lantern · P pause · M mute · R restart'],
  ];
  let y = 168;
  for (const [head, text] of lines) {
    ctx.font = '600 17px Georgia, serif';
    ctx.fillStyle = PALETTE.amber;
    ctx.textAlign = 'right';
    if (head) ctx.fillText(head, W / 2 - 330, y);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = PALETTE.bone;
    ctx.textAlign = 'left';
    ctx.fillText(text, W / 2 - 308, y);
    y += head ? 34 : 27;
    if (head && head !== 'Controls') y += 8;
  }
  const probe = [{ x: W / 2 - 160, y: 612, w: 320, h: 52, label: 'BACK' }];
  const hov = hovered(probe, hover);
  return [button(ctx, W / 2 - 160, 612, 320, 52, 'BACK', hov === 'BACK', true)];
}

export function drawPause(ctx, game, hover) {
  dim(ctx, 0.66);
  centred(ctx, 'THE BELL HOLDS ITS BREATH', 240, '600 42px Georgia, serif', PALETTE.bone, 3);
  centred(ctx, `${game.fuses} of 5 fuses · ${formatClock(game.elapsed)} · sanity ${Math.ceil(game.sanity)}%`,
    288, '18px Georgia, serif', PALETTE.boneDim);
  const specs = [
    { label: 'RESUME', y: 340, primary: true },
    { label: 'RESTART THE NIGHT', y: 410, primary: false },
    { label: 'ABANDON TO TITLE', y: 480, primary: false },
  ];
  const probe = specs.map((s) => ({ x: W / 2 - 200, y: s.y, w: 400, h: 54, label: s.label }));
  const hov = hovered(probe, hover);
  return specs.map((s) =>
    button(ctx, W / 2 - 200, s.y, 400, 54, s.label, hov === s.label, s.primary));
}

export function drawNote(ctx, game) {
  dim(ctx, 0.55);
  const note = game.openNote;
  if (!note) return [];
  const w = 640, h = 380, x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-0.012); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = '#d8cdb4';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 40;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(120,96,58,0.25)';
  ctx.fillRect(x, y + h - 26, w, 26);
  ctx.font = '600 25px Georgia, serif';
  ctx.fillStyle = '#3a2f1e';
  ctx.textAlign = 'center';
  ctx.fillText(note.title, W / 2, y + 64);
  ctx.strokeStyle = 'rgba(58,47,30,0.5)';
  ctx.beginPath(); ctx.moveTo(x + 70, y + 86); ctx.lineTo(x + w - 70, y + 86); ctx.stroke();
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = '#443823';
  wrapText(ctx, note.text, W / 2, y + 132, w - 120, 31);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(58,47,30,0.75)';
  ctx.fillText('E or click — put it down', W / 2, y + h - 40);
  ctx.restore();
  return [{ x: 0, y: 0, w: W, h: H, label: 'CLOSE NOTE' }];
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, y);
      line = word; y += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, y);
  return y;
}

function statsLines(game) {
  return [
    ['Time in the abbey', formatClock(game.elapsed)],
    ['Fuses gathered', `${game.fuses} / 5`],
    ['Keeper’s notes read', `${game.stats.notesRead} / 6`],
    ['Times banished by gaze', String(game.stats.banished)],
    ['Sanity remaining', `${Math.max(0, Math.ceil(game.sanity))}%`],
    ['Lantern oil remaining', `${Math.max(0, Math.ceil(game.oil))}%`],
  ];
}

function drawStats(ctx, game, y) {
  ctx.font = '17px Georgia, serif';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 6;
  for (const [label, value] of statsLines(game)) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c9bb9c';
    ctx.fillText(label, W / 2 - 24, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0e6cc';
    ctx.fillText(value, W / 2 + 24, y);
    y += 28;
  }
  ctx.restore();
  return y;
}

export function drawDeath(ctx, game, hover, listenerSprite) {
  // the pale oval, too close, above the verdict
  const g = ctx.createRadialGradient(W / 2, 210, 30, W / 2, 210, 520);
  g.addColorStop(0, 'rgba(60,20,16,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (listenerSprite) {
    const hgt = 348, wid = hgt * (listenerSprite.width / listenerSprite.height);
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(listenerSprite, W / 2 - wid / 2, 6, wid, hgt);
    ctx.restore();
  }
  centred(ctx, game.deathTitle || 'THE BELL TOLLS FOR YOU', 404,
    '600 52px Georgia, serif', '#e8dcc0', 3);
  centred(ctx, game.deathSub || 'It was listening the whole time.', 440,
    'italic 20px Georgia, serif', PALETTE.boneDim);
  const y = drawStats(ctx, game, 482);
  const specs = [
    { label: 'TRY THE NIGHT AGAIN', y: y + 8, primary: true },
  ];
  const probe = specs.map((s) => ({ x: W / 2 - 210, y: s.y, w: 420, h: 52, label: s.label }));
  const hov = hovered(probe, hover);
  return specs.map((s) =>
    button(ctx, W / 2 - 210, s.y, 420, 52, s.label, hov === s.label, s.primary));
}

export function drawEscape(ctx, game, hover) {
  // dawn through the gate, drawn over the abbey
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(143,163,168,0.20)');
  g.addColorStop(0.55, 'rgba(200,185,141,0.24)');
  g.addColorStop(1, 'rgba(10,12,14,0.82)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(W / 2, 250, 10, W / 2, 250, 420);
  sun.addColorStop(0, 'rgba(255,230,170,0.85)');
  sun.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);
  // the drowned abbey behind you: nave, spires, bell tower, shoreline
  ctx.save();
  // warm dawn band low behind the roofs
  const band = ctx.createLinearGradient(0, 430, 0, H);
  band.addColorStop(0, 'rgba(255,190,110,0)');
  band.addColorStop(0.55, 'rgba(255,190,110,0.20)');
  band.addColorStop(1, 'rgba(255,170,90,0.05)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 430, W, H - 430);
  ctx.fillStyle = 'rgba(13,15,19,0.78)';
  ctx.beginPath(); // nave with a steep roof and cross finial
  ctx.moveTo(30, H); ctx.lineTo(30, 548); ctx.lineTo(238, 452); ctx.lineTo(446, 548);
  ctx.lineTo(446, H); ctx.closePath(); ctx.fill();
  ctx.fillRect(235, 420, 5, 34); ctx.fillRect(226, 432, 23, 5);
  for (const sx of [70, 406]) { // corner pinnacles
    ctx.beginPath();
    ctx.moveTo(sx - 13, 560); ctx.lineTo(sx, 492); ctx.lineTo(sx + 13, 560);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(1006, 392, 112, H - 392); // bell tower
  for (let i = 0; i < 5; i++) ctx.fillRect(1006 + i * 24, 378, 14, 16); // battlements
  ctx.beginPath(); // spire
  ctx.moveTo(1000, 392); ctx.lineTo(1062, 262); ctx.lineTo(1124, 392); ctx.closePath(); ctx.fill();
  ctx.fillRect(1060, 232, 4, 32); ctx.fillRect(1052, 242, 20, 4);
  ctx.fillRect(1118, 548, 150, H - 548); // east wing
  ctx.beginPath();
  ctx.moveTo(1118, 548); ctx.lineTo(1193, 490); ctx.lineTo(1268, 548); ctx.closePath(); ctx.fill();
  // arched windows, most dark, one still lit in the tower
  ctx.fillStyle = 'rgba(255,214,140,0.92)';
  ctx.beginPath(); ctx.roundRect(1047, 420, 30, 56, 15); ctx.fill();
  ctx.fillStyle = 'rgba(10,12,15,0.9)';
  ctx.fillRect(1060, 420, 4, 56);
  ctx.fillStyle = 'rgba(120,150,175,0.34)';
  for (const wx of [96, 150, 326, 380, 1150, 1212]) {
    ctx.beginPath(); ctx.roundRect(wx, 586, 20, 52, 10); ctx.fill();
  }
  // rose window, cold and leaded — not a target
  ctx.fillStyle = 'rgba(38,54,78,0.85)';
  ctx.beginPath(); ctx.arc(238, 576, 36, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(8,9,11,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(238, 576, 36, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(238, 576, 19, 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(238 + Math.cos(a) * 10, 576 + Math.sin(a) * 10);
    ctx.lineTo(238 + Math.cos(a) * 36, 576 + Math.sin(a) * 36);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(150,124,70,0.8)';
  ctx.beginPath(); ctx.arc(238, 576, 7, 0, 7); ctx.fill();
  // flooded shoreline in the foreground
  ctx.fillStyle = 'rgba(8,11,13,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, 686);
  ctx.quadraticCurveTo(320, 668, 640, 682);
  ctx.quadraticCurveTo(960, 696, W, 678);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 7; i++) { // mist bands
    ctx.fillStyle = `rgba(220,222,214,${0.025 + (i % 3) * 0.012})`;
    ctx.beginPath();
    ctx.ellipse(180 + i * 165, 656 + (i % 2) * 34, 260, 13, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  centred(ctx, 'YOU WALK OUT AT DAWN', 138, '600 58px Georgia, serif', '#f4ead2', 3);
  centred(ctx, 'Behind you, very faintly, a bell counts to eight — and stops.', 180,
    'italic 21px Georgia, serif', 'rgba(244,234,210,0.9)');
  ctx.fillStyle = 'rgba(8,10,12,0.52)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 330, 206, 660, 372, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(224,168,60,0.35)';
  ctx.stroke();
  const grade = gradeFor(game.elapsed, game.sanity);
  ctx.save();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, 272, 54, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, 272, 47, 0, 7); ctx.stroke();
  ctx.restore();
  centred(ctx, grade.grade, 294, '600 72px Georgia, serif', PALETTE.amberBright);
  centred(ctx, grade.label.toUpperCase(), 352, '600 17px Georgia, serif', PALETTE.bone, 5);
  const y = drawStats(ctx, game, 392);
  const specs = [{ label: 'KEEP ANOTHER NIGHT', y: y + 10, primary: true }];
  const probe = specs.map((s) => ({ x: W / 2 - 210, y: s.y, w: 420, h: 52, label: s.label }));
  const hov = hovered(probe, hover);
  return specs.map((s) =>
    button(ctx, W / 2 - 210, s.y, 420, 52, s.label, hov === s.label, s.primary));
}

// The catch: the Listener fills the frame, shaking, for one held second.
export function drawJumpscare(ctx, game, listenerSprite) {
  const t = clamp(game.jumpscareT, 0, 1);
  ctx.fillStyle = `rgba(20,4,4,${0.35 + t * 0.5})`;
  ctx.fillRect(0, 0, W, H);
  if (!listenerSprite) return;
  const scale = 1.6 + t * 2.6;
  const hgt = H * scale;
  const wid = hgt * (listenerSprite.width / listenerSprite.height);
  const shakeX = Math.sin(game.time * 91) * 14 * t;
  const shakeY = Math.cos(game.time * 83) * 10 * t;
  ctx.save();
  ctx.globalAlpha = clamp(0.55 + t, 0, 1);
  ctx.drawImage(listenerSprite, W / 2 - wid / 2 + shakeX, H - hgt + shakeY + H * 0.22 * t, wid, hgt);
  ctx.restore();
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.66);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}
