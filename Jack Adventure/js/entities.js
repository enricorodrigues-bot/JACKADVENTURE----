/* =====================================================================
   JACK ADVENTURE — ENTIDADES E FÍSICA
   Jogador com aceleração/atrito, feras com IA (perseguir, circular,
   investida, ataque à distância), knockback, projéteis inimigos, boss.
   ===================================================================== */
'use strict';

/* ---------- Jogador ---------- */
function makePlayer() {
  return {
    x: 0, y: 0, vx: 0, vy: 0, r: CONFIG.PLAYER_R,
    aim: 0, facing: 1,
    maxHp: 100, hp: 100,
    warmth: CONFIG.WARMTH_MAX,
    weaponIdx: 0,
    ammo: WEAPONS[0].mag,
    reloading: false, reloadT: 0,
    fireCd: 0, recoil: 0,
    walkPhase: 0, moving: false,
    hurtFlash: 0, invuln: 0,
    dodgeCd: 0, dodgeT: 0,
    indoors: null,
  };
}

/* ---------- Fera ---------- */
function makeEnemy(type, x, y, diffMul, isBoss) {
  const def = ENEMY_DEFS[type];
  const hp = Math.round(def.hp * diffMul);
  return {
    type, def, x, y, vx: 0, vy: 0,
    r: def.r, hp, maxHp: hp,
    speed: def.speed * (1 + (diffMul - 1) * 0.10),
    dmg: def.dmg * (1 + (diffMul - 1) * 0.30),
    atkCd: def.atkCd, atkT: rand(0, 0.4),
    rangedT: def.ranged ? rand(0.6, 2.0) : 0,
    coins: Math.round(def.coins * (1 + (diffMul - 1) * 0.25)),
    hurt: 0, walk: rand(0, 6.28), lunge: 0, dir: 0,
    state: 'chase', stateT: 0, orbitSide: Math.random() < 0.5 ? 1 : -1,
    windup: 0, slamT: 0,
    boss: !!isBoss || !!def.boss,
    phase: 1, spawnCd: 3,
    flying: !!def.flying,
    stunned: 0,
  };
}

/* =====================================================================
   FÍSICA DO JOGADOR — aceleração + atrito por bioma + esquiva
   ===================================================================== */
function updatePlayerPhysics(p, dt, ax, ay, biome) {
  const phys = biome.physics || { friction: 13, speedMul: 1 };

  // terreno
  const terrain = World.collideDecor(p);
  const indoors = World.insideAny(p.x, p.y);
  p.indoors = indoors;

  let speedMul = phys.speedMul * terrain.slow;
  if (indoors) speedMul *= 1.06;                 // piso liso dentro do abrigo

  // esquiva (Shift / botão direito) — impulso curto
  if (p.dodgeT > 0) {
    p.dodgeT -= dt;
    speedMul *= 1.9;
  }
  if (p.dodgeCd > 0) p.dodgeCd -= dt;

  const accel = CONFIG.PLAYER_ACCEL * speedMul;
  const maxSpeed = CONFIG.PLAYER_SPEED * speedMul;

  if (ax || ay) {
    p.vx += ax * accel * dt;
    p.vy += ay * accel * dt;
  }

  // atrito (mais alto = paradas mais firmes; gelo tem baixo)
  const fr = (indoors ? 16 : phys.friction);
  const damp = 1 - Math.min(0.95, fr * dt);
  if (!ax && !ay) { p.vx *= damp; p.vy *= damp; }
  else {
    // limita ao máximo, mantendo a direção
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > maxSpeed) { p.vx = (p.vx / sp) * maxSpeed; p.vy = (p.vy / sp) * maxSpeed; }
  }
  if (Math.abs(p.vx) < 2) p.vx = 0;
  if (Math.abs(p.vy) < 2) p.vy = 0;

  // integra por eixo para deslizar nas paredes
  const prevX = p.x;
  p.x += p.vx * dt;
  World.collideStructures(p);
  World.collideDecor(p);
  p.y += p.vy * dt;
  World.collideStructures(p);
  World.collideDecor(p);

  p.moving = Math.hypot(p.vx, p.vy) > 30;
  if (p.moving) p.walkPhase += dt * 10;

  if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 40);
  if (p.invuln > 0) p.invuln -= dt;

  return { movedX: p.x - prevX, terrainHurt: terrain.hurt };
}

/* =====================================================================
   IA DAS FERAS
   ===================================================================== */
function updateEnemy(e, p, dt, ctxApi) {
  const dx = p.x - e.x, dy = p.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.dir = Math.atan2(dy, dx);
  e.stateT -= dt;

  if (e.stunned > 0) { e.stunned -= dt; e.vx *= 0.85; e.vy *= 0.85; applyEnemyMove(e, dt); return; }
  if (e.atkT > 0) e.atkT -= dt;
  if (e.lunge > 0) e.lunge -= dt;
  if (e.hurt > 0) e.hurt -= dt;
  if (e.windup > 0) e.windup -= dt;

  const reach = e.r + p.r + 8;
  const def = e.def;

  /* --- ataque à distância --- */
  if (def.ranged) {
    e.rangedT -= dt;
    if (e.rangedT <= 0 && d < def.ranged.range && d > reach * 1.2 && hasLineOfSight(e, p)) {
      e.rangedT = def.ranged.cd * rand(0.85, 1.2);
      ctxApi.spawnEnemyShot(e, p, def.ranged);
      e.windup = 0.25;
    }
  }

  /* --- máquina de estados --- */
  if (e.boss) updateBossState(e, p, d, dt, ctxApi);
  else if (e.stateT <= 0) {
    // feras rápidas circulam antes de investir; grandes vão direto
    if (def.charger && d > 260 && Math.random() < 0.5) { e.state = 'charge'; e.stateT = 1.1; e.lunge = 1.1; }
    else if (d > 420 && !def.big && Math.random() < 0.35) { e.state = 'orbit'; e.stateT = rand(0.8, 1.6); }
    else { e.state = 'chase'; e.stateT = rand(0.6, 1.4); }
  }

  /* --- movimento --- */
  let spd = e.speed;
  if (e.state === 'charge') spd *= 1.7;
  if (e.lunge > 0) spd *= 1.35;
  if (e.state === 'flee') spd *= 0.9;

  let tx = dx / d, ty = dy / d;
  if (e.state === 'orbit') {
    // vetor perpendicular para cercar o jogador
    const px = -ty * e.orbitSide, py = tx * e.orbitSide;
    tx = tx * 0.55 + px * 0.85; ty = ty * 0.55 + py * 0.85;
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
  }

  // desviar de obstáculos: sente o que está à frente
  const avoid = steerAround(e, tx, ty);
  tx = avoid.x; ty = avoid.y;

  if (d > reach) {
    e.vx = lerp(e.vx, tx * spd, Math.min(1, dt * 7));
    e.vy = lerp(e.vy, ty * spd, Math.min(1, dt * 7));
    e.walk += dt * 8 * (spd / Math.max(1, e.speed));
  } else {
    e.vx *= 0.75; e.vy *= 0.75;
    if (e.atkT <= 0) {
      e.atkT = e.atkCd;
      e.lunge = 0.18;
      const knock = def.big ? 260 : 130;
      ctxApi.damagePlayer(e.dmg, false, { x: tx, y: ty, force: knock });
      if (def.slam) ctxApi.slamShock(e);
      if (def.drain) { e.hp = Math.min(e.maxHp, e.hp + e.dmg * 0.5); }
    }
  }

  applyEnemyMove(e, dt);

  // aranha-mãe convoca filhotes
  if (def.spawner) {
    e.spawnCd -= dt;
    if (e.spawnCd <= 0 && d < 700) { e.spawnCd = rand(6, 9); ctxApi.spawnMinion(def.spawner, e); }
  }
}

function applyEnemyMove(e, dt) {
  e.x += e.vx * dt;
  if (!e.flying) { World.collideStructures(e, { blockedByOpenDoor: true }); World.collideDecor(e); }
  else World.collideStructures(e, { blockedByOpenDoor: true });
  e.y += e.vy * dt;
  if (!e.flying) { World.collideStructures(e, { blockedByOpenDoor: true }); World.collideDecor(e); }
  else World.collideStructures(e, { blockedByOpenDoor: true });
}

/* Desvio simples: testa três raios e escolhe o mais livre */
function steerAround(e, tx, ty) {
  const probe = 60 + e.r;
  const items = World.decorNear(e.x, e.y, probe + 90);
  if (!items.length) return { x: tx, y: ty };
  const base = Math.atan2(ty, tx);
  const opts = [0, 0.5, -0.5, 1.0, -1.0];
  let best = { x: tx, y: ty }, bestScore = -Infinity;
  for (const off of opts) {
    const a = base + off;
    const px = e.x + Math.cos(a) * probe, py = e.y + Math.sin(a) * probe;
    let score = 2 - Math.abs(off);
    for (const o of items) {
      if (!o.solid) continue;
      const dd = Math.hypot(px - o.x, py - o.y);
      if (dd < o.r + e.r + 10) score -= 4;
    }
    if (score > bestScore) { bestScore = score; best = { x: Math.cos(a), y: Math.sin(a) }; }
  }
  return best;
}

function hasLineOfSight(a, b) {
  const steps = 8;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
    if (World.bulletBlocked({ x, y, r: 3 })) return false;
  }
  return true;
}

/* =====================================================================
   BOSS — KONGAR (3 fases)
   ===================================================================== */
function updateBossState(e, p, d, dt, api) {
  const pct = e.hp / e.maxHp;
  const newPhase = pct > 0.66 ? 1 : (pct > 0.33 ? 2 : 3);
  if (newPhase !== e.phase) {
    e.phase = newPhase;
    e.stunned = 0.6;
    api.bossPhaseChange(e, newPhase);
  }
  e.speed = e.def.speed * (1 + (e.phase - 1) * 0.22);
  e.atkCd = Math.max(0.7, e.def.atkCd - (e.phase - 1) * 0.25);

  if (e.stateT <= 0) {
    const roll = Math.random();
    if (d > 520 && roll < 0.45) { e.state = 'charge'; e.stateT = 1.6; e.lunge = 1.6; api.bossRoar(e); }
    else if (roll < 0.7) { e.state = 'chase'; e.stateT = 1.6; }
    else { e.state = 'orbit'; e.stateT = 1.0; }
  }
  // pisão de área periódico
  e.slamT -= dt;
  if (e.slamT <= 0 && d < e.def.quakeRadius * 1.1) {
    e.slamT = e.phase === 3 ? 3.4 : 5.0;
    api.bossQuake(e);
  }
  if (e.phase === 3) e.spawnCd -= dt;
  if (e.phase === 3 && e.spawnCd <= 0) { e.spawnCd = 8; api.spawnMinion('cao_inf', e); }
}

/* =====================================================================
   Projéteis inimigos
   ===================================================================== */
function makeEnemyShot(e, p, cfg) {
  const a = Math.atan2(p.y - e.y, p.x - e.x) + rand(-0.06, 0.06);
  const colors = {
    spit: ['#8cff5a', 'rgba(140,255,90,.6)'],
    coco: ['#8a5a2a', 'rgba(138,90,42,.6)'],
    bolt: ['#b07dff', 'rgba(176,125,255,.7)'],
    rock: ['#9a8a7a', 'rgba(154,138,122,.5)'],
    fire: ['#ff7a2a', 'rgba(255,122,42,.7)'],
  };
  const c = colors[cfg.kind] || colors.bolt;
  return {
    x: e.x + Math.cos(a) * (e.r + 8), y: e.y + Math.sin(a) * (e.r + 8),
    vx: Math.cos(a) * cfg.speed, vy: Math.sin(a) * cfg.speed,
    dmg: cfg.dmg, life: cfg.range / cfg.speed, r: cfg.kind === 'rock' ? 9 : 6,
    color: c[0], glow: c[1], kind: cfg.kind, spin: 0,
  };
}
