// render.js — the abbey drawn by hand: a raycast first-person view with
// textured walls, floor and ceiling casting, billboard furniture, a
// lantern cone that falls off into true dark, candle light, floodwater,
// film grain and a vignette — then a crisp vector HUD over the top with
// the objective, lantern oil, sanity, compass and the keeper's map.

import { VIEW, PALETTE, LANTERN, formatClock } from './config.js';
import {
  MAP_W, MAP_H, tileAt, TEXTURE_FOR_WALL, TEXTURE_FOR_FLOOR,
  PROPS, LIGHTS, BREAKER, roomAt,
} from './map.js';
import { clamp, hash2 } from './rng.js';

const BW = VIEW.bufferWidth;
const BH = VIEW.bufferHeight;

export class Renderer {
  constructor(canvas, textures) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.textures = textures;
    this.buffer = document.createElement('canvas');
    this.buffer.width = BW; this.buffer.height = BH;
    this.bctx = this.buffer.getContext('2d');
    this.image = this.bctx.createImageData(BW, BH);
    this.zbuffer = new Float32Array(BW);
    this.lightGrid = new Float32Array(MAP_W * MAP_H);
    this.grainPattern = this.ctx.createPattern(textures.grain, 'repeat');
    this.coneX2 = new Float32Array(BW);
    for (let x = 0; x < BW; x++) {
      const dxn = (x - BW / 2) / (BW / 2);
      this.coneX2[x] = dxn * dxn * 1.15;
    }
    this.floorByChar = {};
    for (const [ch, name] of Object.entries(TEXTURE_FOR_FLOOR)) {
      this.floorByChar[ch] = textures.floors[name].data;
    }
    this.ceilingData = textures.floors.ceiling.data;
    this.vignette = null;
    this.haloGradient = null;
  }

  flicker(game) {
    const t = game.time;
    let f = 1 + Math.sin(t * 11.3) * 0.02 + Math.sin(t * 23.7 + 1.7) * 0.018;
    if (game.oil < LANTERN.lowOilAt && game.lampOn) {
      const sputter = Math.sin(t * 31) * Math.sin(t * 7.3);
      f -= Math.max(0, sputter) * 0.38 * (1 - game.oil / LANTERN.lowOilAt);
    }
    if (game.listener.active && game.listener.distance < 5) {
      f -= (5 - game.listener.distance) * 0.045 * (0.6 + 0.4 * Math.sin(t * 17));
    }
    return clamp(f, 0.35, 1.08);
  }

  computeLightGrid(game) {
    const grid = this.lightGrid;
    grid.fill(0);
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        let sum = 0;
        for (let i = 0; i < LIGHTS.length; i++) {
          const light = LIGHTS[i];
          const dx = x + 0.5 - light.x, dy = y + 0.5 - light.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > light.r * light.r) continue;
          const flick = 0.85 + 0.15 * Math.sin(game.time * (9 + i) + i * 2.4);
          sum += light.warm * flick * (1 - Math.sqrt(d2) / light.r) * 0.55;
        }
        grid[y * MAP_W + x] = sum;
      }
    }
  }

  // Candle light sampled from the per-tile grid computed each frame.
  lightAtPoint(x, y) {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return 0;
    return this.lightGrid[ty * MAP_W + tx] * 1.1;
  }

  // One frame of the 3D view into the buffer, then scaled to the canvas.
  drawScene(game) {
    const { player } = game;
    const dirX = Math.cos(player.angle), dirY = Math.sin(player.angle);
    const planeX = -dirY * VIEW.fovPlane, planeY = dirX * VIEW.fovPlane;
    const bobY = Math.sin(player.bobPhase) * player.bobAmp * BH;
    const horizon = BH / 2 + bobY + (player.crouching ? BH * 0.045 : 0);
    const flick = this.flicker(game);
    const lamp = game.lampOn ? flick : 0;
    this.computeLightGrid(game);
    this.castFloorCeiling(game, dirX, dirY, planeX, planeY, horizon, lamp);
    this.castWalls(game, dirX, dirY, planeX, planeY, horizon, lamp);
    this.bctx.putImageData(this.image, 0, 0);
    this.drawSprites(game, dirX, dirY, planeX, planeY, horizon, lamp);
    this.composite(game, lamp);
  }

  shadeAt(game, screenX, screenY, distance, lamp, extraLight) {
    const dxn = (screenX - BW / 2) / (BW / 2);
    const dyn = (screenY - BH * 0.56) / (BH / 2);
    const cone = Math.max(0, 1 - (dxn * dxn * 1.15 + dyn * dyn * 1.5));
    const lampLight = lamp * cone * cone / (1 + distance * distance * 0.05);
    const ambient = game.lampOn ? 0.165 : 0.085;
    const shade = clamp(ambient + extraLight + lampLight * 1.8, 0.02, 1.3);
    return { shade, warm: clamp(lampLight * 2.2 + extraLight, 0, 1) };
  }

  castFloorCeiling(game, dirX, dirY, planeX, planeY, horizon, lamp) {
    const data = this.image.data;
    const { player } = game;
    const rayLeftX = dirX - planeX, rayLeftY = dirY - planeY;
    const rayRightX = dirX + planeX, rayRightY = dirY + planeY;
    const posZ = 0.5 * BH;
    const coneX2 = this.coneX2;
    const lightGrid = this.lightGrid;
    const ambient = game.lampOn ? 0.165 : 0.085;
    for (let y = 0; y < BH; y++) {
      const p = y - horizon;
      if (Math.abs(p) < 1) continue;
      const isFloor = p > 0;
      const rowDistance = posZ / Math.abs(p);
      const stepX = rowDistance * (rayRightX - rayLeftX) / BW;
      const stepY = rowDistance * (rayRightY - rayLeftY) / BW;
      let floorX = player.x + rowDistance * rayLeftX;
      let floorY = player.y + rowDistance * rayLeftY;
      const dyn = (y - BH * 0.56) / (BH / 2);
      const rowConeBase = Math.max(0, 1 - dyn * dyn * 1.5);
      const fogLamp = lamp / (1 + rowDistance * rowDistance * 0.05);
      let lastTx = -999, lastTy = -999, texData = this.ceilingData, tileLight = 0, isFlood = false, tileVar = 1;
      const rowBase = y * BW;
      for (let x = 0; x < BW; x++) {
        const tx = Math.floor(floorX), ty = Math.floor(floorY);
        if (tx !== lastTx || ty !== lastTy) {
          lastTx = tx; lastTy = ty;
          if (isFloor) {
            const ch = tileAt(tx, ty);
            texData = this.floorByChar[ch] || this.floorByChar[':'];
            isFlood = ch === '~';
          }
          tileLight = (tx >= 0 && ty >= 0 && tx < MAP_W && ty < MAP_H)
            ? lightGrid[ty * MAP_W + tx] : 0;
          // per-tile wear so floors never read as one repeating stamp
          tileVar = isFloor ? 0.86 + hash2(tx, ty, 41) * 0.26 : 0.94 + hash2(tx, ty, 43) * 0.12;
        }
        let u = Math.floor((floorX - tx) * 127);
        let v = Math.floor((floorY - ty) * 127);
        if (isFlood) {
          u = (u + Math.floor(Math.sin(game.time * 1.6 + floorY * 2.2) * 5) + 128) & 127;
          v = (v + Math.floor(game.time * 7) % 128) & 127;
        }
        const ti = (v * 128 + u) * 4;
        const cone = Math.max(0, rowConeBase - coneX2[x]);
        const lampLight = fogLamp * cone * cone;
        let shade = (ambient + tileLight * 0.9 + lampLight * 1.8) * tileVar;
        if (!isFloor) shade *= 0.55;
        shade = shade < 0.02 ? 0.02 : shade > 1.22 ? 1.22 : shade;
        const warm = Math.min(1, lampLight * 2.2 + tileLight);
        const idx = (rowBase + x) * 4;
        data[idx] = texData[ti] * shade * (0.9 + warm * 0.22);
        data[idx + 1] = texData[ti + 1] * shade * (0.94 + warm * 0.08);
        data[idx + 2] = texData[ti + 2] * shade * (1.1 - warm * 0.28);
        data[idx + 3] = 255;
        floorX += stepX; floorY += stepY;
      }
    }
  }

  castWalls(game, dirX, dirY, planeX, planeY, horizon, lamp) {
    const data = this.image.data;
    const { player, doors, gateOpen } = game;
    for (let x = 0; x < BW; x++) {
      const cameraX = 2 * x / BW - 1;
      const rayDirX = dirX + planeX * cameraX;
      const rayDirY = dirY + planeY * cameraX;
      let mapX = Math.floor(player.x), mapY = Math.floor(player.y);
      const deltaX = Math.abs(1 / (rayDirX || 1e-9));
      const deltaY = Math.abs(1 / (rayDirY || 1e-9));
      let stepX, stepY, sideDistX, sideDistY;
      if (rayDirX < 0) { stepX = -1; sideDistX = (player.x - mapX) * deltaX; }
      else { stepX = 1; sideDistX = (mapX + 1 - player.x) * deltaX; }
      if (rayDirY < 0) { stepY = -1; sideDistY = (player.y - mapY) * deltaY; }
      else { stepY = 1; sideDistY = (mapY + 1 - player.y) * deltaY; }

      let side = 0, hitChar = '#', hitDoor = null, perp = VIEW.maxDepth;
      for (let guard = 0; guard < 64; guard++) {
        if (sideDistX < sideDistY) {
          sideDistX += deltaX; mapX += stepX; side = 0;
        } else {
          sideDistY += deltaY; mapY += stepY; side = 1;
        }
        const ch = tileAt(mapX, mapY);
        if (ch === 'D' || ch === 'G') {
          const open = ch === 'G' ? gateOpen : (doors.get(mapX + ',' + mapY)?.open ?? 0);
          if (open > 0.02) {
            // The slab has slid aside: rays through the opening pass on.
            const d = side === 0 ? sideDistX - deltaX : sideDistY - deltaY;
            let wallX = side === 0
              ? player.y + d * rayDirY
              : player.x + d * rayDirX;
            wallX -= Math.floor(wallX);
            if (wallX < open) continue;
          }
          hitChar = ch;
          hitDoor = ch === 'D' ? doors.get(mapX + ',' + mapY) : null;
          perp = side === 0 ? sideDistX - deltaX : sideDistY - deltaY;
          break;
        }
        if (TEXTURE_FOR_WALL[ch]) {
          hitChar = ch;
          perp = side === 0 ? sideDistX - deltaX : sideDistY - deltaY;
          break;
        }
      }
      perp = Math.max(perp, 0.02);
      this.zbuffer[x] = perp;

      let wallX = side === 0
        ? player.y + perp * rayDirY
        : player.x + perp * rayDirX;
      wallX -= Math.floor(wallX);
      if (hitDoor) wallX = clamp(wallX - hitDoor.open * 0.85, 0, 0.999);
      if (hitChar === 'G') wallX = clamp(wallX - gateOpen * 0.85, 0, 0.999);
      let texX = Math.floor(wallX * 127);
      if (side === 0 && rayDirX > 0) texX = 127 - texX;
      if (side === 1 && rayDirY < 0) texX = 127 - texX;

      const tex = this.textures.walls[TEXTURE_FOR_WALL[hitChar] || 'stone'];
      const lineHeight = BH / perp;
      const drawStart = horizon - lineHeight / 2;
      const y0 = Math.max(0, Math.floor(drawStart));
      const y1 = Math.min(BH - 1, Math.ceil(horizon + lineHeight / 2));
      const hitWorldX = player.x + rayDirX * perp;
      const hitWorldY = player.y + rayDirY * perp;
      const candle = this.lightAtPoint(hitWorldX, hitWorldY);
      const sideShade = side === 1 ? 0.72 : 1;
      const { shade, warm } = this.shadeAt(game, x, BH * 0.52, perp, lamp, candle);
      const baseShade = shade * sideShade;
      const rMul = baseShade * (0.9 + warm * 0.22);
      const gMul = baseShade * (0.94 + warm * 0.08);
      const bMul = baseShade * (1.1 - warm * 0.28);
      const texStep = 128 / lineHeight;
      let texPos = (y0 - drawStart) * texStep;
      for (let y = y0; y <= y1; y++) {
        const texY = Math.min(127, Math.floor(texPos)) & 127;
        texPos += texStep;
        const vFrac = (y - drawStart) / lineHeight;
        const ao = 0.62 + 0.38 * Math.sin(Math.min(1, vFrac) * Math.PI * 0.72);
        const ti = (texY * 128 + texX) * 4;
        const idx = (y * BW + x) * 4;
        data[idx] = tex.data[ti] * rMul * ao;
        data[idx + 1] = tex.data[ti + 1] * gMul * ao;
        data[idx + 2] = tex.data[ti + 2] * bMul * ao;
        data[idx + 3] = 255;
      }
    }
  }

  collectSprites(game) {
    const list = [];
    for (const prop of PROPS) {
      let kind = prop.kind;
      if (kind === 'breaker') kind = game.powerOn ? 'breakerOn' : 'breakerOff';
      list.push({ kind, x: prop.x, y: prop.y, scale: prop.scale, alpha: 1, glow: kind === 'candles' || !!prop.glow, lift: prop.lift || 0 });
    }
    for (const pickup of game.pickups) {
      if (pickup.taken) continue;
      const bob = Math.sin(game.time * 2.4 + pickup.x * 3 + pickup.y) * 0.05;
      list.push({
        kind: pickup.kind, x: pickup.x, y: pickup.y,
        scale: pickup.kind === 'fuse' ? 0.42 : 0.4,
        alpha: 1, glow: true, lift: 0.34 + bob, pickup: true,
      });
    }
    for (const note of game.notes) {
      if (note.read) continue;
      list.push({
        kind: 'note', x: note.x, y: note.y, scale: 0.36,
        alpha: 0.95, glow: true, lift: 0.3 + Math.sin(game.time * 2 + note.x) * 0.04,
      });
    }
    if (game.listener.active) {
      list.push({
        kind: 'listener', x: game.listener.x, y: game.listener.y,
        scale: 1.38, alpha: game.listener.visibility(game.lampOn),
        listener: true,
      });
    }
    return list;
  }

  drawSprites(game, dirX, dirY, planeX, planeY, horizon, lamp) {
    const { player } = game;
    const invDet = 1 / (planeX * dirY - dirX * planeY);
    const sprites = this.collectSprites(game)
      .map((s) => ({ ...s, dist2: (s.x - player.x) ** 2 + (s.y - player.y) ** 2 }))
      .sort((a, b) => b.dist2 - a.dist2);
    const ctx = this.bctx;
    for (const sprite of sprites) {
      const relX = sprite.x - player.x, relY = sprite.y - player.y;
      const transformX = invDet * (dirY * relX - dirX * relY);
      const transformY = invDet * (-planeY * relX + planeX * relY);
      if (transformY < 0.18 || transformY > 19) continue;
      const img = this.textures.sprites[sprite.kind];
      if (!img) continue;
      const screenX = (BW / 2) * (1 + transformX / transformY);
      const height = Math.abs(BH / transformY) * sprite.scale;
      const width = height * (img.width / img.height);
      const lift = (sprite.lift || 0) * (BH / transformY);
      const bottom = horizon + Math.abs(BH / transformY) / 2 - lift;
      const top = bottom - height;
      const left = screenX - width / 2;
      if (left > BW || left + width < 0) continue;

      const candle = this.lightAtPoint(sprite.x, sprite.y);
      const { shade } = this.shadeAt(game, screenX, BH * 0.52, transformY, lamp, candle);
      let brightness = clamp(shade * 1.12, 0.05, 1.25);
      if (sprite.glow) brightness = Math.max(brightness, 0.72);
      if (sprite.listener) brightness = clamp(brightness, 0.16, 0.9);

      ctx.save();
      ctx.globalAlpha = sprite.alpha;
      ctx.filter = `brightness(${brightness.toFixed(3)})`;
      const strip = Math.max(2, Math.floor(width / 56));
      for (let sx = Math.max(0, Math.floor(left)); sx < Math.min(BW, left + width); sx += strip) {
        if (transformY >= this.zbuffer[sx]) continue;
        const u = (sx - left) / width;
        ctx.drawImage(img,
          u * img.width, 0, (strip / width) * img.width, img.height,
          sx, top, strip, height);
      }
      ctx.restore();

      if (sprite.listener && sprite.alpha > 0.2 && game.listener.frozen) {
        // held in the lantern cone: a trembling ring of light pins it
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ringR = width * 0.62;
        const rg = ctx.createRadialGradient(screenX, top + height * 0.42, ringR * 0.2, screenX, top + height * 0.42, ringR);
        rg.addColorStop(0, 'rgba(255,205,110,0.05)');
        rg.addColorStop(0.8, 'rgba(255,180,80,0.025)');
        rg.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(screenX, top + height * 0.42, ringR, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,214,130,0.5)';
        ctx.lineWidth = Math.max(1.5, height * 0.006);
        ctx.beginPath();
        ctx.ellipse(screenX, bottom - height * 0.02, width * 0.46, height * 0.045, 0, 0, 7);
        ctx.stroke();
        ctx.restore();
      }
      if (sprite.listener && sprite.alpha > 0.2) {
        // two amber pinpoints where the eyes should be
        const eyeY = top + height * 0.089;
        const eyeSpread = width * 0.026;
        const eyeCx = screenX + width * 0.045; // the head tilts
        const glowR = clamp(height * 0.032, 1.5, 18);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const side of [-1, 1]) {
          const ex = eyeCx + side * eyeSpread;
          const g = ctx.createRadialGradient(ex, eyeY, 0, ex, eyeY, glowR);
          g.addColorStop(0, `rgba(255,190,80,${0.85 * sprite.alpha})`);
          g.addColorStop(1, 'rgba(224,120,40,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(ex, eyeY, glowR, 0, 7); ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  composite(game, lamp) {
    const ctx = this.ctx;
    const W = VIEW.width, H = VIEW.height;
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const sanityShake = game.sanity < 35 ? (35 - game.sanity) / 35 : 0;
    const nearShake = game.listener.active && game.listener.distance < 3
      ? (3 - game.listener.distance) / 3 : 0;
    const shake = Math.max(sanityShake, nearShake) * (game.screen === 'playing' ? 1 : 0);
    const sx = shake ? Math.sin(game.time * 47) * shake * 5 : 0;
    const sy = shake ? Math.cos(game.time * 39) * shake * 4 : 0;
    ctx.drawImage(this.buffer, sx - 6, sy - 4, W + 12, H + 8);

    if (shake > 0.25) { // the frame will not sit still
      ctx.save();
      ctx.globalAlpha = shake * 0.16;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(this.buffer, sx + shake * 14 - 6, sy - 4, W + 12, H + 8);
      ctx.restore();
    }

    if (lamp > 0) { // lantern halo
      if (!this.haloGradient) {
        const g = ctx.createRadialGradient(W / 2, H * 0.56, 40, W / 2, H * 0.56, W * 0.62);
        g.addColorStop(0, 'rgba(255,196,96,0.13)');
        g.addColorStop(0.55, 'rgba(224,168,60,0.05)');
        g.addColorStop(1, 'rgba(224,168,60,0)');
        this.haloGradient = g;
      }
      ctx.save();
      ctx.globalAlpha = lamp;
      ctx.fillStyle = this.haloGradient;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // each room keeps its own colour: chapel gold, cloister cold,
    // crypt teal, library burgundy, boiler rust
    const roomTint = {
      Chapel: 'rgba(255,180,80,0.07)', 'North Cloister': 'rgba(90,150,170,0.09)',
      'South Cloister': 'rgba(90,150,170,0.09)', 'Flooded Crypt': 'rgba(40,170,165,0.10)',
      Library: 'rgba(150,50,60,0.08)', 'Boiler Room': 'rgba(230,110,50,0.09)',
      Dormitory: 'rgba(100,120,180,0.07)', 'Breaker Room': 'rgba(255,200,90,0.05)',
    }[roomAt(game.player.x, game.player.y)];
    if (roomTint && game.screen === 'playing') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = roomTint;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // vignette, breathing with the heartbeat when it is close
    let pulse = 0;
    if (game.listener.active && game.listener.distance < 8) {
      pulse = (1 - game.listener.distance / 8) * (0.5 + 0.5 * Math.sin(game.time * 6.2));
    }
    if (!this.vignette) {
      this.vignette = document.createElement('canvas');
      this.vignette.width = W; this.vignette.height = H;
      const vctx = this.vignette.getContext('2d');
      const vg = vctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.82)');
      vctx.fillStyle = vg;
      vctx.fillRect(0, 0, W, H);
    }
    ctx.save();
    ctx.globalAlpha = 0.95 + pulse * 0.05;
    ctx.drawImage(this.vignette, 0, 0);
    ctx.restore();
    if (pulse > 0.05) {
      const rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.7);
      rg.addColorStop(0, 'rgba(90,16,12,0)');
      rg.addColorStop(1, `rgba(90,16,12,${pulse * 0.34})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    // film grain
    ctx.save();
    ctx.globalAlpha = 0.055 + (game.lampOn ? 0 : 0.03);
    ctx.translate(-Math.floor(Math.random() * 256), -Math.floor(Math.random() * 256));
    ctx.fillStyle = this.grainPattern;
    ctx.fillRect(0, 0, W + 256, H + 256);
    ctx.restore();
  }

  // ---- HUD ---------------------------------------------------------------
  panel(x, y, w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill(); ctx.stroke();
  }

  bar(x, y, w, h, frac, color, label, valueText) {
    const ctx = this.ctx;
    ctx.font = '600 13px Georgia, serif';
    ctx.fillStyle = PALETTE.boneDim;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 5);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.bone;
    ctx.fillText(valueText, x + w, y - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
    const fillW = Math.max(0, Math.min(1, frac)) * w;
    if (fillW > 2) {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, color);
      g.addColorStop(1, PALETTE.amberBright);
      ctx.fillStyle = frac < 0.22 ? PALETTE.blood : g;
      ctx.beginPath(); ctx.roundRect(x, y, fillW, h, 4); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(216,205,180,0.25)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.stroke();
  }

  drawHUD(game) {
    const ctx = this.ctx;
    const W = VIEW.width, H = VIEW.height;

    // Objective, top-left, with the five fuse sockets.
    this.panel(22, 20, 344, 92);
    ctx.textAlign = 'left';
    ctx.font = '600 12px Georgia, serif';
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText('THE NINTH BELL', 40, 44);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = PALETTE.bone;
    ctx.fillText(game.objectiveText(), 40, 70);
    for (let i = 0; i < 5; i++) {
      const x = 46 + i * 34, y = 84;
      const got = i < game.fuses;
      ctx.fillStyle = got ? PALETTE.amber : 'rgba(255,255,255,0.07)';
      ctx.strokeStyle = got ? PALETTE.amberBright : 'rgba(216,205,180,0.3)';
      ctx.beginPath(); ctx.roundRect(x - 9, y - 9, 18, 18, 3); ctx.fill(); ctx.stroke();
      if (got) {
        ctx.fillStyle = '#241a08';
        ctx.fillRect(x - 2, y - 6, 4, 12);
      }
    }
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = PALETTE.boneDim;
    ctx.fillText(`FUSES ${game.fuses} / 5`, 232, 90);
    ctx.fillText(formatClock(game.elapsed), 322, 90);

    // Compass and room, top-centre.
    this.drawCompass(game);

    // Keeper's map, top-right.
    this.drawMinimap(game);

    // Lantern oil and sanity, bottom-left.
    this.panel(22, H - 118, 318, 96);
    this.bar(40, H - 84, 282, 13, game.oil / 100,
      PALETTE.amber, game.lampOn ? 'LANTERN OIL' : 'LANTERN OIL — OUT (F)',
      Math.ceil(game.oil) + '%');
    this.bar(40, H - 42, 282, 13, game.sanity / 100,
      '#7d9b8a', 'SANITY', Math.ceil(game.sanity) + '%');

    // Noise and stance, bottom-right.
    this.panel(W - 252, H - 118, 230, 96);
    ctx.textAlign = 'left';
    ctx.font = '600 12px Georgia, serif';
    ctx.fillStyle = PALETTE.boneDim;
    ctx.fillText('IT HEARS YOU', W - 234, H - 92);
    const noise = clamp(game.player.noise, 0, 1);
    for (let i = 0; i < 5; i++) {
      const lit = noise * 5 > i;
      ctx.fillStyle = lit ? (i >= 3 ? PALETTE.blood : PALETTE.amber) : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(W - 234 + i * 30, H - 82, 22, 10 + i * 3, 2);
      ctx.fill();
    }
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = PALETTE.bone;
    const stance = game.player.crouching ? 'Crouched — near silent'
      : game.player.running ? 'Running — loud'
        : game.player.moving ? 'Walking' : 'Still';
    ctx.fillText(stance, W - 234, H - 50);
    // Heartbeat proximity readout: your own pulse is the rangefinder.
    // It quickens as the Listener closes, slows while your light holds it.
    const lDist = game.listener.active ? game.listener.distance : 99;
    const near = clamp(1 - lDist / 11, 0, 1);
    const frozenCalm = game.listener.frozen ? 0.45 : 1;
    const beatRate = (0.9 + near * 2.6) * frozenCalm;
    const beatPhase = (game.time * beatRate) % 1;
    const pulse = Math.exp(-beatPhase * 6) + 0.55 * Math.exp(-Math.abs(beatPhase - 0.22) * 14);
    const heartR = 4 + pulse * (2.5 + near * 3.5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hg2 = ctx.createRadialGradient(W - 226, H - 34, 0, W - 226, H - 34, heartR * 2.6);
    const heartCol = near > 0.62 ? '255,90,70' : near > 0.3 ? '255,180,90' : '216,205,180';
    hg2.addColorStop(0, `rgba(${heartCol},${0.35 + pulse * 0.5})`);
    hg2.addColorStop(1, `rgba(${heartCol},0)`);
    ctx.fillStyle = hg2;
    ctx.beginPath(); ctx.arc(W - 226, H - 34, heartR * 2.6, 0, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = near > 0.62 ? '#ff7a5c' : PALETTE.bone;
    ctx.beginPath(); ctx.arc(W - 226, H - 34, heartR * 0.55, 0, 7); ctx.fill();
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = near > 0.62 ? '#ff9a7c' : PALETTE.boneDim;
    const heartText = !game.listener.active ? 'Heartbeat — slow, for now'
      : game.listener.frozen ? 'Heartbeat — held, while you watch'
        : lDist < 4 ? 'Heartbeat — IT IS CLOSE'
          : lDist < 7.5 ? 'Heartbeat — quickening'
            : 'Heartbeat — slow';
    ctx.fillText(game.muted ? heartText + ' · sound off' : heartText, W - 210, H - 30);
    // a tick on the pulse points where it stands, relative to your view
    if (game.listener.active && lDist < 11) {
      ctx.save();
      ctx.translate(W - 226, H - 34);
      ctx.rotate(game.listener.bearing - Math.PI / 2);
      ctx.fillStyle = `rgba(${heartCol},0.9)`;
      ctx.beginPath();
      ctx.moveTo(0, -heartR - 7); ctx.lineTo(3.4, -heartR - 1); ctx.lineTo(-3.4, -heartR - 1);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Sound made visible: ripples roll out from you when you are loud
    // enough for it to hear — the hunt, readable at a glance.
    const loud = clamp(game.player.noise, 0, 1);
    if (loud > 0.22 && game.screen === 'playing') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const phase = (game.time * 0.9 + i / 3) % 1;
        const rx = 90 + phase * 340 * loud;
        ctx.strokeStyle = `rgba(255,${loud > 0.6 ? 120 : 190},90,${(1 - phase) * 0.5 * loud})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(W / 2, H - 34, rx, rx * 0.17, 0, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Centre dot and interact prompt.
    ctx.fillStyle = 'rgba(216,205,180,0.85)';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 2.4, 0, 7); ctx.fill();
    if (game.interactLabel) {
      ctx.font = '17px Georgia, serif';
      const text = game.interactLabel;
      const tw = ctx.measureText(text).width;
      this.panel(W / 2 - tw / 2 - 18, H / 2 + 34, tw + 36, 38);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.bone;
      ctx.fillText(text, W / 2, H / 2 + 59);
    }
    if (game.leverProgress > 0 && game.leverProgress < 1) {
      this.panel(W / 2 - 150, H / 2 + 84, 300, 44);
      this.bar(W / 2 - 132, H / 2 + 106, 264, 10, game.leverProgress,
        PALETTE.amber, 'THE LEVER RESISTS — HOLD E', '');
    }

    // Frozen warning: the most important sentence in the game.
    if (game.listener.active && game.listener.frozen) {
      ctx.textAlign = 'center';
      ctx.font = '600 19px Georgia, serif';
      ctx.fillStyle = PALETTE.amberBright;
      ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 8;
      ctx.fillText('IT CANNOT MOVE WHILE YOU WATCH — DO NOT STARE', W / 2, 128);
      ctx.shadowBlur = 0;
      const stareFrac = clamp(game.listener.stareTime / 2.6, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(W / 2 - 110, 140, 220, 5);
      ctx.fillStyle = PALETTE.amber;
      ctx.fillRect(W / 2 - 110, 140, 220 * stareFrac, 5);
    }

    // Toast / banner.
    if (game.banner && game.time < game.banner.until) {
      const remain = game.banner.until - game.time;
      const alpha = clamp(Math.min(1, remain / 0.5), 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = '600 30px Georgia, serif';
      ctx.fillStyle = PALETTE.bone;
      ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 12;
      ctx.fillText(game.banner.title, W / 2, 196);
      if (game.banner.sub) {
        ctx.font = 'italic 17px Georgia, serif';
        ctx.fillStyle = PALETTE.boneDim;
        ctx.fillText(game.banner.sub, W / 2, 224);
      }
      ctx.restore();
    }
    if (game.toast && game.time < game.toast.until) {
      ctx.save();
      ctx.globalAlpha = clamp(game.toast.until - game.time, 0, 1);
      ctx.textAlign = 'center';
      ctx.font = '16px Georgia, serif';
      ctx.fillStyle = PALETTE.bone;
      ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 8;
      ctx.fillText(game.toast.text, W / 2, H - 140);
      ctx.restore();
    }
  }

  drawCompass(game) {
    const ctx = this.ctx;
    const W = VIEW.width;
    const cx = W / 2, w = 300;
    this.panel(cx - w / 2, 20, w, 58);
    const heading = ((game.player.angle * 180 / Math.PI) % 360 + 360) % 360;
    const points = [[0, 'E'], [45, 'SE'], [90, 'S'], [135, 'SW'], [180, 'W'], [225, 'NW'], [270, 'N'], [315, 'NE']];
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx - w / 2 + 4, 24, w - 8, 34, 6); ctx.clip();
    ctx.textAlign = 'center';
    for (let deg = -180; deg <= 540; deg += 15) {
      const rel = ((deg - heading + 540) % 360) - 180;
      if (Math.abs(rel) > 82) continue;
      const x = cx + rel * 2.05;
      const major = deg % 45 === 0;
      ctx.strokeStyle = major ? PALETTE.amber : 'rgba(216,205,180,0.35)';
      ctx.beginPath();
      ctx.moveTo(x, major ? 40 : 44); ctx.lineTo(x, 52); ctx.stroke();
      if (major) {
        const label = points.find(([d]) => d === ((deg % 360) + 360) % 360)?.[1] || '';
        ctx.font = '600 14px Georgia, serif';
        ctx.fillStyle = label === 'N' ? PALETTE.amberBright : PALETTE.bone;
        ctx.fillText(label, x, 37);
      }
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.moveTo(cx - 6, 20); ctx.lineTo(cx + 6, 20); ctx.lineTo(cx, 30);
    ctx.closePath(); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillStyle = PALETTE.boneDim;
    ctx.fillText(roomAt(game.player.x, game.player.y), cx, 70);
  }

  drawMinimap(game) {
    const ctx = this.ctx;
    const scale = 4.6;
    const w = MAP_W * scale, h = MAP_H * scale;
    const x0 = VIEW.width - w - 22, y0 = 20;
    this.panel(x0 - 10, y0 - 10, w + 20, h + 34);
    ctx.textAlign = 'left';
    ctx.font = '600 11px Georgia, serif';
    ctx.fillStyle = PALETTE.boneDim;
    ctx.fillText("KEEPER'S MAP", x0, y0 + h + 18);
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (!game.explored.has(x + ',' + y)) continue;
        const ch = tileAt(x, y);
        let color = null;
        if ('#BWT SM'.includes(ch)) color = '#4a4234';
        else if (ch === 'D') color = '#77683a';
        else if (ch === 'G') color = game.powerOn ? PALETTE.amber : '#8e2f26';
        else if (ch === '~') color = '#1d4048';
        else if (ch === 'X') color = '#c8b98d';
        else color = 'rgba(216,205,180,0.20)';
        ctx.fillStyle = color;
        ctx.fillRect(x0 + x * scale, y0 + y * scale, scale - 0.6, scale - 0.6);
      }
    }
    // Breaker marker once every fuse is in hand, or once seen.
    if (game.fuses >= 5 || game.explored.has(Math.floor(BREAKER.x) + ',' + Math.floor(BREAKER.y))) {
      ctx.fillStyle = PALETTE.amberBright;
      ctx.beginPath();
      ctx.arc(x0 + BREAKER.x * scale, y0 + BREAKER.y * scale, 3.4, 0, 7);
      ctx.fill();
    }
    // Player arrow.
    const px = x0 + game.player.x * scale, py = y0 + game.player.y * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(game.player.angle);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(-4, -3.6); ctx.lineTo(-4, 3.6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
