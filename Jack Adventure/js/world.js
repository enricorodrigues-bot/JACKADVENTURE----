/* =====================================================================
   JACK ADVENTURE — MUNDO
   Estruturas (abrigos com muro+porta, lojas de arma), decoração por
   bioma, colisão física (círculo vs AABB) e portas interativas (E).
   ===================================================================== */
'use strict';

const World = (() => {

  const WALL_T = 20;          // espessura do muro
  const DOOR_W = 84;          // vão da porta
  const structures = new Map(); // key -> struct
  let decorCache = new Map();   // tile key -> decor item

  /* ---------------------------------------------------------------
     Onde ficam as estruturas (determinístico, por índice)
     abrigos: 250, 750, 1250, ...      (checkpoints)
     lojas:   500, 1500, 2500, ...
     --------------------------------------------------------------- */
  function shelterMeters(i) { return 250 + i * 500; }
  function shopMeters(i) { return 500 + i * 1000; }

  function makeStructure(kind, index, meters) {
    const w = kind === 'shop' ? 300 : 330;
    const h = kind === 'shop' ? 240 : 260;
    const cx = meters * CONFIG.PX_PER_M;
    const seed = hash2(index * 7.3 + (kind === 'shop' ? 91 : 13), index * 3.1);
    const cy = (seed - 0.5) * 460;

    const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
    const doorTop = cy - DOOR_W / 2, doorBot = cy + DOOR_W / 2;

    const walls = [
      { x: x0, y: y0, w: w, h: WALL_T },                    // norte
      { x: x0, y: y1 - WALL_T, w: w, h: WALL_T },           // sul
      { x: x1 - WALL_T, y: y0, w: WALL_T, h: h },           // leste
      { x: x0, y: y0, w: WALL_T, h: doorTop - y0 },         // oeste (acima da porta)
      { x: x0, y: doorBot, w: WALL_T, h: y1 - doorBot },    // oeste (abaixo da porta)
    ].filter(r => r.w > 0.5 && r.h > 0.5);

    return {
      id: kind + '_' + index, kind, index, meters,
      x: cx, y: cy, w, h, x0, y0, x1, y1,
      walls,
      door: {
        x: x0, y: doorTop, w: WALL_T, h: DOOR_W,
        open: false, anim: 0, timer: 0, hinge: { x: x0 + WALL_T / 2, y: doorTop },
      },
      biome: biomeIndexAt(meters),
      visited: false, discovered: false,
      // móveis interiores (determinístico)
      props: buildProps(kind, cx, cy, w, h, index),
    };
  }

  function buildProps(kind, cx, cy, w, h, index) {
    const p = [];
    if (kind === 'shelter') {
      p.push({ t: 'fire', x: cx + 20, y: cy });
      p.push({ t: 'bed', x: cx + w * 0.28, y: cy - h * 0.26 });
      p.push({ t: 'crate', x: cx + w * 0.3, y: cy + h * 0.24 });
      p.push({ t: 'flag', x: cx - w * 0.18, y: cy - h * 0.3 });
      p.push({ t: 'barrel', x: cx - w * 0.05, y: cy + h * 0.3 });
    } else {
      p.push({ t: 'counter', x: cx + 34, y: cy });
      p.push({ t: 'keeper', x: cx + 78, y: cy });
      p.push({ t: 'rack', x: cx - 20, y: cy - h * 0.30 });
      p.push({ t: 'rack', x: cx + 60, y: cy - h * 0.30 });
      p.push({ t: 'crate', x: cx - w * 0.28, y: cy + h * 0.26 });
      p.push({ t: 'lamp', x: cx + w * 0.32, y: cy - h * 0.28 });
      p.push({ t: 'sign', x: cx - w * 0.5 - 14, y: cy - h * 0.42 });
    }
    return p;
  }

  function key(kind, i) { return kind + i; }

  function ensureRange(centerM, spanM) {
    const from = Math.max(0, centerM - spanM), to = centerM + spanM;
    for (let i = 0; i < 400; i++) {
      const m = shelterMeters(i);
      if (m > to) break;
      if (m >= from && !structures.has(key('shelter', i)))
        structures.set(key('shelter', i), makeStructure('shelter', i, m));
    }
    for (let i = 0; i < 200; i++) {
      const m = shopMeters(i);
      if (m > to) break;
      if (m >= from && !structures.has(key('shop', i)))
        structures.set(key('shop', i), makeStructure('shop', i, m));
    }
  }

  /* ---------- Consultas ---------- */
  function all() { return [...structures.values()]; }

  function near(wx, wy, range) {
    const out = [];
    for (const s of structures.values()) {
      if (Math.abs(s.x - wx) < range + s.w && Math.abs(s.y - wy) < range + s.h) out.push(s);
    }
    return out;
  }

  function shelterAtOrBefore(meters) {
    let best = null;
    for (let i = 0; i < 400; i++) {
      const m = shelterMeters(i);
      if (m > meters + 1) break;
      best = { index: i, meters: m };
    }
    return best;
  }

  function getShelter(index) {
    const k = key('shelter', index);
    if (!structures.has(k)) structures.set(k, makeStructure('shelter', index, shelterMeters(index)));
    return structures.get(k);
  }

  function nextTarget(fromM) {
    // próxima estrutura à frente do jogador (para a bússola)
    let best = null;
    for (const s of structures.values()) {
      if (s.meters > fromM - 40) {
        if (!best || s.meters < best.meters) best = s;
      }
    }
    return best;
  }

  function isInside(s, x, y, pad = 0) {
    return x > s.x0 + WALL_T - pad && x < s.x1 - WALL_T + pad &&
           y > s.y0 + WALL_T - pad && y < s.y1 - WALL_T + pad;
  }

  function insideAny(x, y) {
    for (const s of structures.values()) if (isInside(s, x, y, 6)) return s;
    return null;
  }

  /* ---------------------------------------------------------------
     Portas
     --------------------------------------------------------------- */
  function doorRect(s) { return s.door; }

  function doorIsSolid(s) { return !s.door.open; }

  function toggleDoor(s) {
    const d = s.door;
    d.open = !d.open;
    d.timer = d.open ? CONFIG.DOOR_AUTO_CLOSE : 0;
    return d.open;
  }

  function updateDoors(dt) {
    for (const s of structures.values()) {
      const d = s.door;
      const target = d.open ? 1 : 0;
      d.anim = lerp(d.anim, target, Math.min(1, dt * 9));
      if (d.open) {
        d.timer -= dt;
        if (d.timer <= 0) { d.open = false; d.autoClosed = true; }
      }
    }
  }

  function nearestDoor(x, y, maxDist = 90) {
    let best = null, bd = maxDist * maxDist;
    for (const s of structures.values()) {
      const d = s.door;
      const dcx = d.x + d.w / 2, dcy = d.y + d.h / 2;
      const q = dist2(x, y, dcx, dcy);
      if (q < bd) { bd = q; best = s; }
    }
    return best;
  }

  /* ---------------------------------------------------------------
     COLISÃO — círculo vs AABB
     --------------------------------------------------------------- */
  function resolveCircleRect(ent, r) {
    const cx = clamp(ent.x, r.x, r.x + r.w);
    const cy = clamp(ent.y, r.y, r.y + r.h);
    let dx = ent.x - cx, dy = ent.y - cy;
    let d = Math.hypot(dx, dy);

    if (d > ent.r) return false;

    if (d < 0.0001) {
      // centro dentro do retângulo: empurra pelo eixo de menor saída
      const left = ent.x - r.x, right = (r.x + r.w) - ent.x;
      const top = ent.y - r.y, bottom = (r.y + r.h) - ent.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) ent.x = r.x - ent.r;
      else if (m === right) ent.x = r.x + r.w + ent.r;
      else if (m === top) ent.y = r.y - ent.r;
      else ent.y = r.y + r.h + ent.r;
      if (ent.vx !== undefined) { ent.vx *= 0.2; ent.vy *= 0.2; }
      return true;
    }

    const overlap = ent.r - d;
    const nx = dx / d, ny = dy / d;
    ent.x += nx * overlap;
    ent.y += ny * overlap;

    // remove a componente da velocidade que entra na parede (deslizar)
    if (ent.vx !== undefined) {
      const vn = ent.vx * nx + ent.vy * ny;
      if (vn < 0) { ent.vx -= vn * nx; ent.vy -= vn * ny; }
    }
    return true;
  }

  /* Colide entidade com muros e portas. blockDoors: portas fechadas contam. */
  function collideStructures(ent, opts = {}) {
    let hit = false;
    const rng = 400;
    for (const s of structures.values()) {
      if (Math.abs(s.x - ent.x) > rng || Math.abs(s.y - ent.y) > rng) continue;
      for (const w of s.walls) if (resolveCircleRect(ent, w)) hit = true;
      if (doorIsSolid(s)) { if (resolveCircleRect(ent, s.door)) { hit = true; ent.bumpedDoor = s; } }
      else if (opts.blockedByOpenDoor) {
        // feras grandes não passam pelo vão (ombros largos)
        if (ent.r > DOOR_W * 0.42 && resolveCircleRect(ent, s.door)) hit = true;
      }
    }
    return hit;
  }

  /* ---------------------------------------------------------------
     DECORAÇÃO por bioma (grade determinística, com cache)
     --------------------------------------------------------------- */
  const TILE = 200;

  function decorAtTile(gx, gy) {
    const k = gx + ',' + gy;
    let item = decorCache.get(k);
    if (item !== undefined) return item;

    const h = hash2(gx, gy);
    if (h < 0.40) { decorCache.set(k, null); return null; }

    const wx = gx * TILE + hash2(gx, gy + 9) * TILE * 0.78;
    const wy = gy * TILE + hash2(gy, gx + 9) * TILE * 0.78;
    const meters = wx / CONFIG.PX_PER_M;
    const bio = biomeAt(meters);
    const list = bio.decor;
    const pickIdx = Math.floor(hash3(gx, gy, 5.7) * list.length) % list.length;
    const kind = list[pickIdx];
    const info = DECOR_INFO[kind] || { solid: false, r: 0 };
    const sc = 0.72 + h * 0.72;

    item = {
      kind, x: wx, y: wy, s: sc,
      solid: !!info.solid, r: (info.r || 0) * sc,
      slow: info.slow || 1, hurt: info.hurt || 0, glow: !!info.glow, tall: !!info.tall,
      seed: hash3(gx, gy, 11.3),
    };

    // não coloca decoração dentro/na borda das estruturas
    for (const s of structures.values()) {
      if (wx > s.x0 - 60 && wx < s.x1 + 60 && wy > s.y0 - 60 && wy < s.y1 + 60) {
        decorCache.set(k, null); return null;
      }
    }
    if (decorCache.size > 6000) decorCache.clear();
    decorCache.set(k, item);
    return item;
  }

  function decorNear(wx, wy, range) {
    const out = [];
    const minGx = Math.floor((wx - range) / TILE), maxGx = Math.floor((wx + range) / TILE);
    const minGy = Math.floor((wy - range) / TILE), maxGy = Math.floor((wy + range) / TILE);
    for (let gx = minGx; gx <= maxGx; gx++)
      for (let gy = minGy; gy <= maxGy; gy++) {
        const it = decorAtTile(gx, gy);
        if (it) out.push(it);
      }
    return out;
  }

  /* Colisão com decoração sólida; devolve multiplicador de lentidão do terreno */
  function collideDecor(ent) {
    let slow = 1, hurt = 0;
    const items = decorNear(ent.x, ent.y, 170);
    for (const o of items) {
      if (o.solid && o.r > 0) {
        const dx = ent.x - o.x, dy = ent.y - o.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = ent.r + o.r;
        if (d < min) {
          const nx = dx / d, ny = dy / d, ov = min - d;
          ent.x += nx * ov; ent.y += ny * ov;
          if (ent.vx !== undefined) {
            const vn = ent.vx * nx + ent.vy * ny;
            if (vn < 0) { ent.vx -= vn * nx; ent.vy -= vn * ny; }
          }
          if (o.hurt) hurt = Math.max(hurt, o.hurt);
        }
      } else if (o.slow < 1) {
        if (dist2(ent.x, ent.y, o.x, o.y) < (46 * o.s) * (46 * o.s)) slow = Math.min(slow, o.slow);
      } else if (o.hurt) {
        if (dist2(ent.x, ent.y, o.x, o.y) < (40 * o.s) * (40 * o.s)) hurt = Math.max(hurt, o.hurt);
      }
    }
    return { slow, hurt };
  }

  /* Bala bate em muro/porta/decoração sólida? */
  function bulletBlocked(b) {
    for (const s of structures.values()) {
      if (Math.abs(s.x - b.x) > 400 || Math.abs(s.y - b.y) > 400) continue;
      for (const w of s.walls)
        if (b.x > w.x - b.r && b.x < w.x + w.w + b.r && b.y > w.y - b.r && b.y < w.y + w.h + b.r) return true;
      if (doorIsSolid(s)) {
        const d = s.door;
        if (b.x > d.x - b.r && b.x < d.x + d.w + b.r && b.y > d.y - b.r && b.y < d.y + d.h + b.r) return true;
      }
    }
    for (const o of decorNear(b.x, b.y, 90)) {
      if (o.solid && o.r > 0 && dist2(b.x, b.y, o.x, o.y) < (o.r + b.r) * (o.r + b.r)) return true;
    }
    return false;
  }

  /* Ponto livre para nascer/reaparecer */
  function freeSpot(x, y, radius = 20, tries = 40) {
    for (let i = 0; i < tries; i++) {
      const a = rand(0, Math.PI * 2), d = i === 0 ? 0 : rand(20, 140);
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      const probe = { x: px, y: py, r: radius };
      let ok = true;
      for (const o of decorNear(px, py, 120)) {
        if (o.solid && dist2(px, py, o.x, o.y) < (o.r + radius + 6) * (o.r + radius + 6)) { ok = false; break; }
      }
      if (ok) return { x: px, y: py };
      void probe;
    }
    return { x, y };
  }

  function reset() { structures.clear(); decorCache.clear(); }

  return {
    WALL_T, DOOR_W, TILE,
    ensureRange, all, near, isInside, insideAny, reset,
    shelterMeters, shopMeters, shelterAtOrBefore, getShelter, nextTarget,
    toggleDoor, updateDoors, nearestDoor, doorRect, doorIsSolid,
    collideStructures, collideDecor, bulletBlocked, decorNear, freeSpot,
  };
})();
