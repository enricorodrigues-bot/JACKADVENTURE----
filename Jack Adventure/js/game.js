/* =====================================================================
   JACK ADVENTURE 2.0 — NÚCLEO DO JOGO
   ===================================================================== */
'use strict';

/* ---------- Canvas ---------- */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let VIEW_W = 0, VIEW_H = 0, DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VIEW_W = window.innerWidth; VIEW_H = window.innerHeight;
  canvas.width = VIEW_W * DPR; canvas.height = VIEW_H * DPR;
  canvas.style.width = VIEW_W + 'px'; canvas.style.height = VIEW_H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R.setView(VIEW_W, VIEW_H);
}
window.addEventListener('resize', resize);

/* =====================================================================
   ESTADO
   ===================================================================== */
const G = {
  mode: 'menu',            // menu | playing | shop | pause | gameover | victory | saves
  slot: 1,
  time: 0, playtime: 0,
  clock: 0, isDay: true, dayCount: 1,
  spawnTimer: 0, autosaveT: 0,
  player: null,
  enemies: [], bullets: [], eBullets: [], particles: [], pickups: [], floatTexts: [],
  distance: 0, checkpointM: 0, biomeIndex: 0,
  kills: 0, deaths: 0, coins: 0, coinsEarned: 0, bestDistance: 0, sheltersFound: 0,
  owned: { weapons: ['shotgun_old'], clothing: [0], shelter: 0 },
  items: { medkit: 1, flask: 1 },
  nearShelter: null, nearShop: null, doorTarget: null, compass: null,
  activeShop: null, bossSpawned: false, bossDefeated: false, boss: null,
  respawning: 0,
  _loadedPlayer: null,
};

function weapon() { return WEAPONS[G.player.weaponIdx]; }
function clothing() { return CLOTHING[G.owned.clothing.length ? Math.max(...G.owned.clothing) : 0]; }
function shelterKit() { return SHELTERS[G.owned.shelter]; }
function difficulty() { return 1 + G.distance / 2600 + G.biomeIndex * 0.28; }

/* =====================================================================
   INPUT
   ===================================================================== */
const input = { up: false, down: false, left: false, right: false, mx: 0, my: 0, firing: false };

function keyToDir(code, val) {
  switch (code) {
    case 'KeyW': case 'ArrowUp': input.up = val; return true;
    case 'KeyS': case 'ArrowDown': input.down = val; return true;
    case 'KeyA': case 'ArrowLeft': input.left = val; return true;
    case 'KeyD': case 'ArrowRight': input.right = val; return true;
  }
  return false;
}

window.addEventListener('keydown', e => {
  // Ignora atalhos se estiver a digitar em campos de texto
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
    return;
  }

  if (keyToDir(e.code, true)) { e.preventDefault(); return; }
  if (e.repeat) return;

  switch (e.code) {
    case 'KeyE':
      if (G.mode === 'playing') interact();
      else if (G.mode === 'shop') closeShop();
      break;
    case 'KeyR': if (G.mode === 'playing') startReload(); break;
    case 'KeyQ': if (G.mode === 'playing') useItem('medkit'); break;
    case 'KeyF': if (G.mode === 'playing') useItem('flask'); break;
    case 'ShiftLeft': case 'ShiftRight': if (G.mode === 'playing') doDodge(); break;
    case 'KeyP': case 'Escape':
      if (G.mode === 'playing') pauseGame();
      else if (G.mode === 'pause') resumeGame();
      else if (G.mode === 'shop') closeShop();
      break;
    case 'F5': e.preventDefault(); quickSave(); break;
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4':
    case 'Digit5': case 'Digit6': case 'Digit7': case 'Digit8': case 'Digit9': {
      if (G.mode !== 'playing') break;
      const n = +e.code.slice(5) - 1;
      const list = G.owned.weapons;
      if (n < list.length) equipWeapon(list[n]);
      break;
    }
  }
});

window.addEventListener('keyup', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
    return;
  }
  keyToDir(e.code, false);
});

canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  input.mx = e.clientX - r.left; input.my = e.clientY - r.top;
});
canvas.addEventListener('mousedown', e => {
  if (e.button === 0) input.firing = true;
  if (e.button === 2 && G.mode === 'playing') doDodge();
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mouseup', e => { if (e.button === 0) input.firing = false; });
canvas.addEventListener('mouseleave', () => input.firing = false);
canvas.addEventListener('touchstart', e => {
  const r = canvas.getBoundingClientRect(), t = e.touches[0];
  input.mx = t.clientX - r.left; input.my = t.clientY - r.top; input.firing = true; e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  const r = canvas.getBoundingClientRect(), t = e.touches[0];
  input.mx = t.clientX - r.left; input.my = t.clientY - r.top; e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', () => input.firing = false);

/* =====================================================================
   INTERAÇÃO (E) — portas e loja
   ===================================================================== */
function interact() {
  const p = G.player;
  // 1) loja: se estiver dentro da loja, abre o balcão
  if (G.nearShop && World.isInside(G.nearShop, p.x, p.y, 10)) { openShop(G.nearShop); return; }
  // 2) porta mais próxima
  const s = World.nearestDoor(p.x, p.y, 96);
  if (s) {
    const opened = World.toggleDoor(s);
    addToast(opened ? '🚪 Porta aberta' : '🚪 Porta fechada', opened ? 'info' : 'good');
    addParticles(s.door.x + s.door.w / 2, s.door.y + s.door.h / 2, '#ffd166', 8, 120);
    return;
  }
  addToast('Nada para interagir aqui', 'bad');
}

function doDodge() {
  const p = G.player;
  if (p.dodgeCd > 0 || !p.moving) return;
  p.dodgeCd = 1.1; p.dodgeT = 0.22; p.invuln = Math.max(p.invuln, 0.24);
  addParticles(p.x, p.y, '#cfe8ff', 8, 200);
}

function useItem(kind) {
  const p = G.player;
  if ((G.items[kind] | 0) <= 0) { addToast('Você não tem ' + (kind === 'medkit' ? 'kits médicos' : 'frascos'), 'bad'); return; }
  if (kind === 'medkit') {
    if (p.hp >= p.maxHp) { addToast('Vida já está cheia', 'bad'); return; }
    G.items.medkit--; p.hp = Math.min(p.maxHp, p.hp + 70);
    addFloatText(p.x, p.y - 26, '+70 VIDA', '#43d17a');
    addParticles(p.x, p.y, '#43d17a', 12, 160);
  } else {
    if (p.warmth >= CONFIG.WARMTH_MAX) { addToast('Medidor já está cheio', 'bad'); return; }
    G.items.flask--; p.warmth = CONFIG.WARMTH_MAX;
    addFloatText(p.x, p.y - 26, 'RESTAURADO', '#4cc9f0');
    addParticles(p.x, p.y, '#4cc9f0', 12, 160);
  }
  updateHUD();
}

/* =====================================================================
   TIROS
   ===================================================================== */
function startReload() {
  const w = weapon(), p = G.player;
  if (BALANCE.INFINITE_AMMO) return;
  if (p.reloading || p.ammo >= w.mag) return;
  p.reloading = true; p.reloadT = w.reload;
}

function tryFire(dt) {
  const p = G.player, w = weapon();
  if (p.fireCd > 0) p.fireCd -= dt;
  if (p.muzzle > 0) p.muzzle -= dt * 4;
  if (p.reloading) {
    p.reloadT -= dt;
    if (p.reloadT <= 0) { p.reloading = false; p.ammo = w.mag; addToast('Recarregado', 'good'); }
    return;
  }
  if (!input.firing || p.fireCd > 0) return;
  if (!w.auto && input.fired) return;
  if (!BALANCE.INFINITE_AMMO && p.ammo <= 0) { startReload(); return; }

  if (!BALANCE.INFINITE_AMMO) p.ammo--;
  p.fireCd = w.rof;
  p.recoil = w.kick * 6; p.muzzle = 0.09;
  if (!w.auto) input.fired = true;

  const base = p.aim;
  for (let i = 0; i < w.pellets; i++) {
    const a = base + rand(-w.spread, w.spread);
    const m = p.r + 12;
    G.bullets.push({
      x: p.x + Math.cos(base) * m, y: p.y + Math.sin(base) * m,
      vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed,
      dmg: w.dmg, life: w.range / w.speed, r: w.explosive ? 6 : 4,
      color: w.color, glow: w.glow,
      pierce: w.pierce || 0, explosive: w.explosive || 0, splash: w.splash || 0,
      hitList: [],
    });
  }
  // recuo empurra o jogador
  p.vx -= Math.cos(base) * w.kick * 12;
  p.vy -= Math.sin(base) * w.kick * 12;
  addParticles(p.x + Math.cos(base) * (p.r + 14), p.y + Math.sin(base) * (p.r + 14), w.color, 5, 240);
  R.cam.shake = Math.min(R.cam.shake + w.kick * 0.9, 12);
  if (!BALANCE.INFINITE_AMMO && p.ammo <= 0) startReload();
}
window.addEventListener('mouseup', () => input.fired = false);
canvas.addEventListener('touchend', () => input.fired = false);

/* =====================================================================
   SPAWN
   ===================================================================== */
function spawnEnemy() {
  const cap = CONFIG.MAX_ENEMIES + G.biomeIndex + Math.floor(G.distance / 1400);
  if (G.enemies.length >= cap) return;
  if (G.player.indoors) return;                  // não nasce fera dentro do abrigo

  const bio = biomeAt(G.distance);
  const type = pick(bio.enemies);
  const ang = rand(0, Math.PI * 2);
  const dist = Math.max(VIEW_W, VIEW_H) * 0.65 + rand(60, 220);
  const spot = World.freeSpot(G.player.x + Math.cos(ang) * dist, G.player.y + Math.sin(ang) * dist, ENEMY_DEFS[type].r);
  G.enemies.push(makeEnemy(type, spot.x, spot.y, difficulty()));
}

function spawnMinion(type, from) {
  const cap = CONFIG.MAX_ENEMIES + 8;
  if (G.enemies.length >= cap) return;
  const a = rand(0, 6.28);
  const spot = World.freeSpot(from.x + Math.cos(a) * (from.r + 50), from.y + Math.sin(a) * (from.r + 50), ENEMY_DEFS[type].r);
  const m = makeEnemy(type, spot.x, spot.y, difficulty() * 0.85);
  G.enemies.push(m);
  addParticles(spot.x, spot.y, from.def.accent, 10, 200);
}

function spawnBoss() {
  if (G.bossSpawned || G.bossDefeated) return;
  G.bossSpawned = true;
  const spot = World.freeSpot(G.player.x + 620, G.player.y, 74);
  const b = makeEnemy('kongar', spot.x, spot.y, 1 + Math.max(0, difficulty() - 1) * 0.4, true);
  G.enemies.push(b); G.boss = b;
  R.cam.shake = 22;
  addToast('☠ KONGAR DESPERTOU', 'bad');
  showBanner('KONGAR', 'O senhor do abismo bloqueia a saída');
}

/* =====================================================================
   UPDATE
   ===================================================================== */
function update(dt) {
  const p = G.player;
  G.time += dt; G.playtime += dt;

  World.ensureRange(G.distance, 2600);

  // respawn em andamento
  if (G.respawning > 0) {
    G.respawning -= dt;
    R.cam.x = lerp(R.cam.x, p.x, 0.12); R.cam.y = lerp(R.cam.y, p.y, 0.12);
    return;
  }

  // --- direção de entrada ---
  let ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const l = Math.hypot(ax, ay);
  if (l > 0) { ax /= l; ay /= l; }

  const bio = biomeAt(G.distance);
  const res = updatePlayerPhysics(p, dt, ax, ay, bio);
  if (res.movedX > 0) G.distance += res.movedX / CONFIG.PX_PER_M;
  if (res.terrainHurt > 0) damagePlayer(res.terrainHurt * dt, true);

  // --- mira ---
  const w = R.toWorld(input.mx, input.my);
  p.aim = Math.atan2(w.y - p.y, w.x - p.x);
  p.facing = Math.cos(p.aim) >= 0 ? 1 : -1;

  tryFire(dt);
  World.updateDoors(dt);
  updateEnemies(dt);
  updateBullets(dt);
  updateEnemyBullets(dt);
  updateParticles(dt);
  updatePickups(dt);
  updateDayNight(dt);
  updateWarmth(dt);
  updateStructures(dt);
  updateBiome();

  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // boss
  if (!G.bossSpawned && G.distance >= CONFIG.BOSS_M) spawnBoss();
  if (G.boss && G.boss.hp <= 0) G.boss = null;

  // --- câmera ---
  const tx = p.x + Math.cos(p.aim) * 66, ty = p.y + Math.sin(p.aim) * 66;
  R.cam.x = lerp(R.cam.x, tx, 1 - Math.pow(0.0015, dt));
  R.cam.y = lerp(R.cam.y, ty, 1 - Math.pow(0.0015, dt));
  if (R.cam.shake > 0) R.cam.shake = Math.max(0, R.cam.shake - dt * 26);

  // vitória: derrotar o boss e cruzar o portão
  if (G.distance >= CONFIG.VICTORY_M) {
    if (G.bossDefeated) winGame();
    else if (G.distance > CONFIG.VICTORY_M) {
      G.distance = CONFIG.VICTORY_M; p.vx = 0;
      if (!G._gateMsg || G.time - G._gateMsg > 4) { G._gateMsg = G.time; addToast('O portão está trancado — derrote KONGAR', 'bad'); }
    }
  }

  // autosave
  G.autosaveT -= dt;
  if (G.autosaveT <= 0) { G.autosaveT = CONFIG.AUTOSAVE_SECS; saveGame(true); }

  updateHUD();
}

/* ---------- Estruturas: proximidade, cura, checkpoint ---------- */
function updateStructures(dt) {
  const p = G.player;
  let shelter = null, shop = null;
  for (const s of World.near(p.x, p.y, 420)) {
    const inside = World.isInside(s, p.x, p.y, 24);
    const close = dist2(p.x, p.y, s.x, s.y) < 300 * 300;
    if (s.kind === 'shelter' && (inside || close)) shelter = s;
    if (s.kind === 'shop' && (inside || close)) shop = s;
    if (inside && !s.visited) {
      s.visited = true;
      if (s.kind === 'shelter') {
        G.checkpointM = s.meters;
        G.sheltersFound++;
        addToast('✔ Checkpoint salvo — Abrigo ' + (s.index + 1), 'good');
        showBanner('CHECKPOINT', 'Abrigo ' + (s.index + 1) + ' · ' + s.meters + ' m');
        saveGame(true);
      } else {
        addToast('⚔ Loja de armas — pressione E no balcão', 'info');
      }
    }
  }
  G.nearShelter = shelter; G.nearShop = shop;

  // alvo de interação (porta)
  G.doorTarget = World.nearestDoor(p.x, p.y, 96);
  if (G.nearShop && World.isInside(G.nearShop, p.x, p.y, 10)) G.doorTarget = null;

  // cura + aquecimento dentro do abrigo
  if (shelter && World.isInside(shelter, p.x, p.y, 20)) {
    const kit = shelterKit();
    if (kit.heal > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + kit.heal * dt);
    p.safe = true;
  } else p.safe = false;

  // bússola: próxima estrutura à frente
  const nx = World.nextTarget(G.distance + 30);
  G.compass = nx ? { x: nx.x, y: nx.y, kind: nx.kind } : null;
}

function updateBiome() {
  const idx = biomeIndexAt(G.distance);
  if (idx !== G.biomeIndex) {
    G.biomeIndex = idx;
    const b = BIOMES[idx];
    addToast('Novo território: ' + b.name, 'info');
    showBanner(b.name, bannerSub(b.id));
  }
}
function bannerSub(id) {
  const m = {
    snow: 'O frio corta a pele', frozen: 'O gelo range sob as botas',
    forest: 'Olhos brilham entre as árvores', swamp: 'A água esconde presas',
    desert: 'O sol não perdoa', canyon: 'Ecos de garras nas pedras',
    jungle: 'A copa devora a luz', ruins: 'Os mortos não descansam',
    volcano: 'A terra sangra fogo', abyss: 'Aqui a esperança morre',
  };
  return m[id] || '';
}

/* ---------- Feras ---------- */
const enemyApi = {
  damagePlayer: (d, silent, knock) => damagePlayer(d, silent, knock),
  spawnEnemyShot: (e, p, cfg) => G.eBullets.push(makeEnemyShot(e, p, cfg)),
  spawnMinion: (t, from) => spawnMinion(t, from),
  slamShock: e => {
    addParticles(e.x, e.y, e.def.accent, 14, 300);
    G.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.4, color: 'rgba(255,180,80,.8)', r: 18, ring: true, grow: 320 });
    R.cam.shake = Math.min(R.cam.shake + 6, 14);
  },
  bossQuake: e => {
    const d = Math.hypot(G.player.x - e.x, G.player.y - e.y);
    G.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.55, color: 'rgba(255,120,40,.85)', r: 30, ring: true, grow: 620 });
    addParticles(e.x, e.y, '#8a5a3a', 26, 380);
    R.cam.shake = 20;
    if (d < e.def.quakeRadius) {
      const nx = (G.player.x - e.x) / (d || 1), ny = (G.player.y - e.y) / (d || 1);
      damagePlayer(e.def.quakeDmg, false, { x: nx, y: ny, force: 420 });
      addToast('💥 Pisão sísmico!', 'bad');
    }
  },
  bossRoar: e => {
    R.cam.shake = 16;
    G.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.6, color: 'rgba(255,80,80,.7)', r: 40, ring: true, grow: 520 });
    addToast('🗣 KONGAR ruge e avança!', 'bad');
  },
  bossPhaseChange: (e, ph) => {
    addToast('☠ KONGAR — FASE ' + ph, 'bad');
    showBanner('FASE ' + ph, ph === 3 ? 'Ele está furioso!' : 'Ele fica mais rápido');
    addParticles(e.x, e.y, '#ff2b2b', 34, 420);
    R.cam.shake = 24;
  },
};

function updateEnemies(dt) {
  const p = G.player;
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    updateEnemy(e, p, dt, enemyApi);
    // separação
    for (let j = i - 1; j >= 0; j--) {
      const o = G.enemies[j];
      const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy) || 1;
      const min = e.r + o.r;
      if (od < min) {
        const push = (min - od) * 0.5;
        const wA = e.boss ? 0.15 : 1, wB = o.boss ? 0.15 : 1;
        e.x += (ox / od) * push * wA; e.y += (oy / od) * push * wA;
        o.x -= (ox / od) * push * wB; o.y -= (oy / od) * push * wB;
      }
    }
    // muito longe: recicla
    if (dist2(e.x, e.y, p.x, p.y) > 2600 * 2600 && !e.boss) G.enemies.splice(i, 1);
  }
}

/* ---------- Balas do jogador ---------- */
function updateBullets(dt) {
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    let done = false;

    for (let j = 0; j < G.enemies.length; j++) {
      const e = G.enemies[j];
      if (b.hitList.includes(e)) continue;
      if (dist2(b.x, b.y, e.x, e.y) < (e.r + b.r) * (e.r + b.r)) {
        hitEnemy(e, b.dmg, b);
        if (b.explosive) { explode(b.x, b.y, b.explosive, b.splash); done = true; }
        else if (b.pierce > 0) { b.pierce--; b.hitList.push(e); }
        else done = true;
        if (e.hp <= 0) { killEnemy(e); G.enemies.splice(j, 1); }
        break;
      }
    }
    if (!done && World.bulletBlocked(b)) {
      addParticles(b.x, b.y, b.color, 5, 130);
      if (b.explosive) explode(b.x, b.y, b.explosive, b.splash);
      done = true;
    }
    if (done || b.life <= 0) G.bullets.splice(i, 1);
  }
}

function hitEnemy(e, dmg, b) {
  e.hp -= dmg; e.hurt = 0.12;
  const kb = e.boss ? 6 : (e.def.big ? 40 : 110);
  const l = Math.hypot(b.vx, b.vy) || 1;
  e.vx += (b.vx / l) * kb; e.vy += (b.vy / l) * kb;
  addParticles(b.x, b.y, e.def.body, 6, 190);
  addFloatText(e.x + rand(-8, 8), e.y - e.r - 6, '-' + Math.round(dmg), '#fff', 12);
}

function explode(x, y, dmg, radius) {
  G.particles.push({ x, y, vx: 0, vy: 0, life: 0.42, color: 'rgba(255,140,40,.9)', r: 16, ring: true, grow: radius * 2 });
  addParticles(x, y, '#ff9a3a', 22, 420);
  R.cam.shake = Math.min(R.cam.shake + 10, 16);
  for (let j = G.enemies.length - 1; j >= 0; j--) {
    const e = G.enemies[j];
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < radius) {
      const f = 1 - d / radius;
      e.hp -= dmg * f; e.hurt = 0.12;
      const nx = (e.x - x) / (d || 1), ny = (e.y - y) / (d || 1);
      if (!e.boss) { e.vx += nx * 300 * f; e.vy += ny * 300 * f; }
      if (e.hp <= 0) { killEnemy(e); G.enemies.splice(j, 1); }
    }
  }
  const dp = Math.hypot(G.player.x - x, G.player.y - y);
  if (dp < radius * 0.55) damagePlayer(dmg * 0.18 * (1 - dp / (radius * 0.55)), false);
}

/* ---------- Projéteis inimigos ---------- */
function updateEnemyBullets(dt) {
  const p = G.player;
  for (let i = G.eBullets.length - 1; i >= 0; i--) {
    const b = G.eBullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.spin += dt * 8;
    let done = false;
    if (dist2(b.x, b.y, p.x, p.y) < (p.r + b.r) * (p.r + b.r)) {
      const l = Math.hypot(b.vx, b.vy) || 1;
      damagePlayer(b.dmg, false, { x: b.vx / l, y: b.vy / l, force: 150 });
      addParticles(b.x, b.y, b.color, 8, 180);
      done = true;
    }
    if (!done && World.bulletBlocked(b)) { addParticles(b.x, b.y, b.color, 5, 130); done = true; }
    if (done || b.life <= 0) G.eBullets.splice(i, 1);
  }
}

function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    if (pt.ring) { pt.r += (pt.grow || 200) * dt; }
    else { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.9; pt.vy *= 0.9; }
    pt.life -= dt;
    if (pt.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.floatTexts.length - 1; i >= 0; i--) {
    const t = G.floatTexts[i];
    t.y -= 34 * dt; t.life -= dt;
    if (t.life <= 0) G.floatTexts.splice(i, 1);
  }
}

function updatePickups(dt) {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const c = G.pickups[i];
    c.life -= dt; c.bob += dt * 4;
    const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1;
    if (d < 190) { c.x += (dx / d) * 320 * dt; c.y += (dy / d) * 320 * dt; }
    if (d < p.r + 14) {
      G.coins += c.value; G.coinsEarned += c.value;
      addFloatText(p.x, p.y - 30, '+' + c.value + ' ◉', '#ffd166');
      G.pickups.splice(i, 1); continue;
    }
    if (c.life <= 0) G.pickups.splice(i, 1);
  }
}

function updateDayNight(dt) {
  G.clock += dt;
  const seg = G.isDay ? CONFIG.DAY_SECS : CONFIG.NIGHT_SECS;
  if (G.clock >= seg) {
    G.clock = 0; G.isDay = !G.isDay;
    if (G.isDay) { G.dayCount++; addToast('☀️ Amanheceu — Dia ' + G.dayCount, 'info'); }
    else addToast('🌙 Anoiteceu — as feras ficam mais agressivas', 'bad');
  }
  G.spawnTimer -= dt;
  if (G.spawnTimer <= 0) {
    const base = G.isDay ? CONFIG.SPAWN_DAY : CONFIG.SPAWN_NIGHT;
    G.spawnTimer = Math.max(CONFIG.SPAWN_MIN, base / difficulty()) * rand(0.75, 1.25);
    spawnEnemy();
  }
}

function updateWarmth(dt) {
  const p = G.player, bio = biomeAt(G.distance);
  if (p.safe) {
    p.warmth = Math.min(CONFIG.WARMTH_MAX, p.warmth + CONFIG.WARMTH_REGEN_CAMP * shelterKit().warmMul * dt);
  } else {
    const drain = (G.isDay ? CONFIG.WARMTH_DRAIN_DAY : CONFIG.WARMTH_DRAIN_NIGHT) * bio.drainMul * (1 - clothing().warmthResist);
    p.warmth = Math.max(0, p.warmth - drain * dt);
  }
  if (p.warmth <= 0) damagePlayer(CONFIG.WARMTH_ZERO_DMG * dt, true);
}

/* =====================================================================
   DANO / MORTE / CHECKPOINT
   ===================================================================== */
function damagePlayer(amount, silent, knock) {
  const p = G.player;
  if (!p || G.respawning > 0) return;
  if (p.invuln > 0 && !silent) return;
  const dmg = amount * (1 - clothing().dmgResist);
  p.hp -= dmg;
  if (!silent) {
    p.hurtFlash = 0.35;
    p.invuln = Math.max(p.invuln, 0.28);
    R.cam.shake = Math.min(R.cam.shake + 5, 12);
    addParticles(p.x, p.y, '#e63946', 6, 160);
    addFloatText(p.x, p.y - 34, '-' + Math.round(dmg), '#ff5a5f', 14);
    if (knock) { p.vx += knock.x * (knock.force || 140); p.vy += knock.y * (knock.force || 140); }
  }
  if (p.hp <= 0) { p.hp = 0; onDeath(); }
}

function killEnemy(e) {
  G.kills++;
  addParticles(e.x, e.y, e.def.body, e.def.big ? 24 : 14, 260);
  addParticles(e.x, e.y, '#ffd166', 8, 190);
  G.pickups.push({ x: e.x, y: e.y, value: e.coins, life: 18, bob: rand(0, 6.28), r: 9 });
  R.cam.shake = Math.min(R.cam.shake + (e.def.big ? 7 : 3), 12);
  addToast('+' + e.coins + ' ◉  ' + e.def.name + ' abatido', 'good');

  if (e.def.boss) {
    G.bossDefeated = true; G.boss = null;
    R.cam.shake = 30;
    for (let i = 0; i < 6; i++) setTimeout(() => addParticles(e.x + rand(-70, 70), e.y + rand(-70, 70), '#ff8c1a', 20, 380), i * 130);
    addToast('☠ KONGAR FOI DERROTADO!', 'good');
    showBanner('KONGAR CAIU', 'O portão do abismo se abriu');
    G.pickups.push({ x: e.x + 30, y: e.y, value: 3000, life: 40, bob: 0, r: 12 });
    saveGame(true);
  }
}

/* Morte → volta ao último abrigo (checkpoint) */
function onDeath() {
  if (!BALANCE.FRIENDLY_DEATH) return loseGame();
  G.deaths++;
  const lost = Math.floor(G.coins * BALANCE.COIN_LOSS_ON_DEATH);
  G.coins = Math.max(0, G.coins - lost);

  addParticles(G.player.x, G.player.y, '#e63946', 30, 340);
  R.cam.shake = 18;
  G.respawning = 1.5;

  const ck = World.shelterAtOrBefore(G.checkpointM || 0);
  const idx = ck ? ck.index : 0;
  const sh = World.getShelter(idx);

  showDeathScreen(sh, lost);

  setTimeout(() => {
    if (G.mode !== 'playing' && G.mode !== 'gameover') return;
    respawnAt(sh);
  }, 1500);
}

function respawnAt(sh) {
  const p = G.player;
  p.hp = p.maxHp; p.warmth = CONFIG.WARMTH_MAX;
  p.vx = p.vy = 0; p.invuln = 2.2; p.reloading = false; p.ammo = weapon().mag;
  p.x = sh.x + 24; p.y = sh.y;
  G.distance = sh.meters;
  G.checkpointM = sh.meters;
  G.biomeIndex = biomeIndexAt(G.distance);
  G.enemies.length = 0;
  G.bullets = []; G.eBullets = []; G.pickups = [];
  G.bossSpawned = false; G.boss = null;
  R.cam.x = p.x; R.cam.y = p.y;
  sh.door.open = false;
  G.respawning = 0;
  document.getElementById('death').classList.add('hidden');
  addToast('Você voltou ao Abrigo ' + (sh.index + 1), 'info');
  saveGame(true);
}

function showDeathScreen(sh, lost) {
  document.getElementById('death-msg').textContent =
    'As feras derrubaram Jack. Ele acorda no Abrigo ' + (sh.index + 1) + ' (' + sh.meters + ' m).';
  document.getElementById('death-loss').textContent = lost > 0 ? ('Perdeu ' + lost + ' ◉ no caminho.') : 'Nenhuma moeda perdida.';
  document.getElementById('death').classList.remove('hidden');
}

/* =====================================================================
   TOASTS / BANNERS / TEXTOS
   ===================================================================== */
function addToast(text, type) {
  const area = document.getElementById('toast-area');
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'info');
  el.textContent = text;
  area.appendChild(el);
  if (area.children.length > 5) area.firstChild.remove();
  setTimeout(() => el.remove(), 2100);
}
function addFloatText(x, y, text, color, size) {
  G.floatTexts.push({ x, y, text, color: color || '#fff', life: 0.9, size: size || 13 });
  if (G.floatTexts.length > 40) G.floatTexts.shift();
}
function addParticles(x, y, color, n, spd) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.28), s = rand(spd * 0.3, spd);
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.25, 0.6), color, r: rand(1.5, 3.5) });
  }
  if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
}
function showBanner(title, sub) {
  const b = document.getElementById('banner');
  document.getElementById('banner-title').textContent = title;
  document.getElementById('banner-sub').textContent = sub || '';
  b.classList.remove('hidden');
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => b.classList.add('hidden'), 2600);
}

/* =====================================================================
   RENDER
   ===================================================================== */
function render() {
  ctx.save();
  if (R.cam.shake > 0) ctx.translate(rand(-R.cam.shake, R.cam.shake), rand(-R.cam.shake, R.cam.shake));

  R.drawGround(G);
  if (G.mode === 'menu' || G.mode === 'saves') { R2.drawWeather(G); ctx.restore(); return; }

  R2.drawStructures(G, 'floor');
  R.drawDecor(G, 'back');
  R2.drawPickups(G);

  const actors = [...G.enemies.map(e => ({ t: 'e', y: e.y, o: e })), { t: 'p', y: G.player.y, o: G.player }];
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) {
    if (a.t === 'e') R2.drawEnemy(G, a.o);
    else if (G.respawning <= 0 || Math.sin(G.time * 20) > 0) R2.drawPlayer(G);
  }

  R.drawDecor(G, 'front');
  R2.drawStructures(G, 'walls');
  R2.drawBullets(G);
  R2.drawParticles(G);
  R2.drawWeather(G);
  R2.drawLight(G);
  R2.drawCompass(G);
  if (G.boss && G.boss.hp > 0) R2.drawBossBar(G, G.boss);
  R2.drawCrosshair(G, input.mx, input.my);
  ctx.restore();
}

/* =====================================================================
   HUD
   ===================================================================== */
function fmtClock() {
  const seg = G.isDay ? CONFIG.DAY_SECS : CONFIG.NIGHT_SECS;
  const rem = Math.max(0, seg - G.clock);
  return (G.isDay ? 'DIA ' : 'NOITE ') + G.dayCount + ' · ' + Math.floor(rem / 60) + ':' + String(Math.floor(rem % 60)).padStart(2, '0');
}
function updateHUD() {
  const p = G.player; if (!p) return;
  const bio = biomeAt(G.distance);
  const $ = id => document.getElementById(id);

  $('hp-fill').style.width = clamp(p.hp / p.maxHp, 0, 1) * 100 + '%';
  $('hp-text').textContent = Math.ceil(p.hp);
  $('warm-fill').style.width = clamp(p.warmth / CONFIG.WARMTH_MAX, 0, 1) * 100 + '%';
  $('warm-text').textContent = Math.ceil(p.warmth);
  $('warm-label').textContent = bio.warmLabel;
  $('phase-name').textContent = bio.name;
  $('daynight-icon').textContent = G.isDay ? '☀️' : '🌙';
  $('clock').textContent = fmtClock();
  $('dist').textContent = Math.floor(G.distance);
  $('checkpoint').textContent = G.checkpointM;
  $('coins').textContent = G.coins;
  $('weapon-name').textContent = weapon().name;
  $('ammo').textContent = BALANCE.INFINITE_AMMO ? '∞' : (p.reloading ? '↻' : p.ammo);
  $('ammo-max').textContent = BALANCE.INFINITE_AMMO ? '∞' : weapon().mag;
  $('ammo-wrap').classList.toggle('empty', !BALANCE.INFINITE_AMMO && p.ammo <= 0 && !p.reloading);
  $('item-med').textContent = G.items.medkit | 0;
  $('item-flask').textContent = G.items.flask | 0;

  const wave = $('wave-info');
  if (p.safe) wave.textContent = '🛡 ABRIGO SEGURO';
  else if (G.boss) wave.textContent = '☠ KONGAR';
  else wave.textContent = G.enemies.length ? '⚠ ' + G.enemies.length + ' fera(s) por perto' : '';

  const hint = $('hint');
  if (G.nearShop && World.isInside(G.nearShop, p.x, p.y, 10)) hint.innerHTML = '<b>E</b> abrir a loja de armas';
  else if (G.doorTarget) hint.innerHTML = '<b>E</b> ' + (G.doorTarget.door.open ? 'fechar' : 'abrir') + ' a porta · feche para se proteger';
  else hint.innerHTML = 'WASD mover · Mouse mirar · <b>E</b> porta/loja · <b>R</b> recarregar · <b>Q</b> kit · <b>F</b> frasco · <b>Shift</b> esquiva · <b>P</b> pausar';
}

/* =====================================================================
   FLUXO
   ===================================================================== */
function hideAllOverlays() {
  ['menu', 'shop', 'pause', 'gameover', 'victory', 'saves', 'death', 'banner']
    .forEach(id => document.getElementById(id).classList.add('hidden'));
}

function resetGame() {
  G.time = 0; G.playtime = 0; G.clock = 0; G.isDay = true; G.dayCount = 1;
  G.spawnTimer = CONFIG.SPAWN_DAY * 0.7; G.autosaveT = CONFIG.AUTOSAVE_SECS;
  G.enemies = []; G.bullets = []; G.eBullets = []; G.particles = []; G.pickups = []; G.floatTexts = [];
  G.distance = 0; G.checkpointM = 0; G.biomeIndex = 0;
  G.kills = 0; G.deaths = 0; G.coins = 0; G.coinsEarned = 0; G.sheltersFound = 0;
  G.owned = { weapons: ['shotgun_old'], clothing: [0], shelter: 0 };
  G.items = { medkit: 1, flask: 1 };
  G.bossSpawned = false; G.bossDefeated = false; G.boss = null; G.respawning = 0;
  World.reset();
  World.ensureRange(0, 3000);
  G.player = makePlayer();
  G.player.maxHp = G.player.hp = 100 + clothing().hpBonus;
  G.player.x = 0; G.player.y = 0;
  R.cam.x = 0; R.cam.y = 0; R.cam.shake = 0;
}

function startGame() {
  resetGame();
  G.mode = 'playing';
  hideAllOverlays();
  document.getElementById('hud').classList.remove('hidden');
  showBanner('NEVE', bannerSub('snow'));
  saveGame(true);
}

function continueFromSave(data) {
  resetGame();
  DB.applyTo(G, data);
  World.ensureRange(G.distance, 3000);
  const p = G.player;
  p.maxHp = 100 + clothing().hpBonus;
  if (G._loadedPlayer) {
    p.weaponIdx = clamp(G._loadedPlayer.weaponIdx, 0, WEAPONS.length - 1);
    p.hp = clamp(G._loadedPlayer.hp || p.maxHp, 1, p.maxHp);
    p.warmth = clamp(G._loadedPlayer.warmth || 100, 1, CONFIG.WARMTH_MAX);
    p.ammo = clamp(G._loadedPlayer.ammo != null ? G._loadedPlayer.ammo : weapon().mag, 0, weapon().mag);
  }
  // reaparece no checkpoint salvo
  const ck = World.shelterAtOrBefore(G.checkpointM || 0);
  const sh = World.getShelter(ck ? ck.index : 0);
  p.x = sh.x + 24; p.y = sh.y;
  G.distance = Math.max(G.distance, sh.meters);
  sh.visited = true;
  R.cam.x = p.x; R.cam.y = p.y;
  G.mode = 'playing';
  hideAllOverlays();
  document.getElementById('hud').classList.remove('hidden');
  addToast('Jogo carregado — slot ' + G.slot, 'good');
  showBanner('CONTINUAR', biomeAt(G.distance).name + ' · ' + Math.floor(G.distance) + ' m');
}

function pauseGame() {
  if (G.mode !== 'playing') return;
  G.mode = 'pause';
  document.getElementById('pause-stats').innerHTML =
    row('Distância', Math.floor(G.distance) + ' m') + row('Checkpoint', G.checkpointM + ' m') +
    row('Bioma', biomeAt(G.distance).name) + row('Feras abatidas', G.kills) +
    row('Mortes', G.deaths) + row('Moedas', G.coins + ' ◉') +
    row('Banco de dados', DB.engineName() + ' · slot ' + G.slot);
  document.getElementById('pause').classList.remove('hidden');
  saveGame(true);
}
function resumeGame() {
  if (G.mode !== 'pause') return;
  G.mode = 'playing';
  document.getElementById('pause').classList.add('hidden');
}
function row(k, v) { return `<div><span class="k">${k}</span><span>${v}</span></div>`; }

function loseGame() {
  G.mode = 'gameover';
  document.getElementById('go-stats').innerHTML =
    row('Distância', Math.floor(G.distance) + ' m') + row('Feras abatidas', G.kills) +
    row('Moedas', G.coinsEarned + ' ◉') + row('Bioma', biomeAt(G.distance).name);
  document.getElementById('gameover').classList.remove('hidden');
}

function winGame() {
  if (G.mode !== 'playing') return;
  G.mode = 'victory';
  G.bestDistance = Math.max(G.bestDistance, Math.floor(G.distance));
  document.getElementById('win-stats').innerHTML =
    row('Distância total', Math.floor(G.distance) + ' m') + row('Biomas cruzados', BIOMES.length) +
    row('Feras abatidas', G.kills) + row('Mortes', G.deaths) +
    row('Moedas', G.coinsEarned + ' ◉') + row('Dias sobrevividos', G.dayCount);
  document.getElementById('victory').classList.remove('hidden');
  saveGame(true);
}

/* =====================================================================
   LOJA
   ===================================================================== */
function openShop(struct) {
  if (G.mode !== 'playing') return;
  G.mode = 'shop'; G.activeShop = struct;
  input.firing = false;
  renderShop();
  document.getElementById('shop').classList.remove('hidden');
}
function closeShop() {
  if (G.mode !== 'shop') return;
  G.mode = 'playing'; G.activeShop = null;
  document.getElementById('shop').classList.add('hidden');
}

let shopTab = 'weapons';
function renderShop() {
  document.getElementById('shop-coins').textContent = G.coins;
  const grid = document.getElementById('shop-items');
  grid.innerHTML = '';
  document.querySelectorAll('.shop-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === shopTab));

  if (shopTab === 'weapons') {
    WEAPONS.forEach(w => {
      const owned = G.owned.weapons.includes(w.id);
      grid.appendChild(shopCard({
        tag: 'ARMA', title: w.name, color: w.color,
        desc: `Dano <b>${w.dmg}</b> · ${w.auto ? 'Automática' : 'Semi'} · Pente <b>${w.mag}</b>` +
              `${w.pellets > 1 ? ' · ' + w.pellets + ' projéteis' : ''}${w.pierce ? ' · perfura ' + w.pierce : ''}` +
              `${w.explosive ? ' · <b>explosiva</b>' : ''}<br>Alcance ${w.range} · Cadência ${w.rof.toFixed(2)}s`,
        cost: w.cost, owned, equipped: weapon().id === w.id,
        onBuy: () => buyItem('weapon', w.id),
      }));
    });
  } else if (shopTab === 'clothing') {
    CLOTHING.forEach((c, i) => {
      if (i === 0) return;
      const owned = G.owned.clothing.includes(i);
      grid.appendChild(shopCard({
        tag: 'ROUPA', title: c.name, color: c.color,
        desc: `+<b>${c.hpBonus}</b> vida · ${Math.round(c.warmthResist * 100)}% resistência · ${Math.round(c.dmgResist * 100)}% defesa`,
        cost: c.cost, owned, equipped: Math.max(...G.owned.clothing) === i,
        onBuy: () => buyItem('clothing', i),
      }));
    });
  } else if (shopTab === 'shelter') {
    SHELTERS.forEach((s, i) => {
      if (i === 0) return;
      const owned = G.owned.shelter >= i;
      const canBuy = G.owned.shelter === i - 1;
      grid.appendChild(shopCard({
        tag: 'ABRIGO', title: s.name, color: '#ffb703',
        desc: `Aquecimento <b>x${s.warmMul}</b> · Cura <b>${s.heal}/s</b> nos abrigos` +
              `${!canBuy && !owned ? '<br><i>Requer o kit anterior</i>' : ''}`,
        cost: s.cost, owned, equipped: G.owned.shelter === i, disabled: !canBuy && !owned,
        onBuy: () => buyItem('shelter', i),
      }));
    });
  } else {
    CONSUMABLES.forEach(c => {
      const have = G.items[c.id] | 0;
      grid.appendChild(shopCard({
        tag: 'ITEM', title: c.name, color: c.id === 'medkit' ? '#43d17a' : '#4cc9f0',
        desc: `${c.desc}<br>Você tem: <b>${have}</b> / ${c.max}`,
        cost: c.cost, owned: false, buyLabel: 'COMPRAR',
        disabled: have >= c.max,
        onBuy: () => buyItem('consumable', c.id),
      }));
    });
  }
}

function shopCard({ tag, title, desc, cost, owned, equipped, disabled, color, buyLabel, onBuy }) {
  const el = document.createElement('div');
  el.className = 'shop-item' + (owned ? ' owned' : '');
  if (color) el.style.borderLeft = '3px solid ' + color;
  const label = buyLabel || (owned ? (equipped ? 'EQUIPADO' : 'EQUIPAR') : cost + ' ◉');
  const afford = owned || G.coins >= cost;
  el.innerHTML =
    `<span class="tag">${tag}</span><h3>${title}</h3><div class="desc">${desc}</div>` +
    `<div class="price">${owned ? '<span class="ok">Adquirido</span>' : cost + ' ◉'}</div>` +
    `<button class="btn buy ${afford ? '' : 'poor'}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  const btn = el.querySelector('.buy');
  if (equipped) btn.disabled = true;
  btn.addEventListener('click', onBuy);
  return el;
}

function equipWeapon(id) {
  const w = weaponById(id);
  if (!w || !G.owned.weapons.includes(id)) return;
  G.player.weaponIdx = WEAPONS.indexOf(w);
  G.player.ammo = w.mag; G.player.reloading = false;
  addToast('Equipado: ' + w.name, 'good');
  updateHUD();
}

function buyItem(kind, id) {
  if (kind === 'weapon') {
    const w = weaponById(id);
    if (G.owned.weapons.includes(id)) equipWeapon(id);
    else if (G.coins >= w.cost) {
      G.coins -= w.cost; G.owned.weapons.push(id); equipWeapon(id);
      addToast('Comprado: ' + w.name, 'good');
    } else addToast('Moedas insuficientes', 'bad');
  } else if (kind === 'clothing') {
    const c = CLOTHING[id];
    if (G.owned.clothing.includes(id)) { applyClothing(); addToast('Vestindo: ' + c.name, 'good'); }
    else if (G.coins >= c.cost) {
      G.coins -= c.cost; G.owned.clothing.push(id); applyClothing();
      addToast('Comprado: ' + c.name, 'good');
    } else addToast('Moedas insuficientes', 'bad');
  } else if (kind === 'shelter') {
    const s = SHELTERS[id];
    if (G.owned.shelter >= id) return;
    if (G.owned.shelter === id - 1 && G.coins >= s.cost) {
      G.coins -= s.cost; G.owned.shelter = id;
      addToast('Abrigos melhorados: ' + s.name, 'good');
    } else addToast(G.coins < s.cost ? 'Moedas insuficientes' : 'Compre o kit anterior', 'bad');
  } else if (kind === 'consumable') {
    const c = CONSUMABLES.find(x => x.id === id);
    if ((G.items[id] | 0) >= c.max) { addToast('Limite atingido', 'bad'); return; }
    if (G.coins >= c.cost) {
      G.coins -= c.cost; G.items[id] = (G.items[id] | 0) + 1;
      addToast('Comprado: ' + c.name, 'good');
    } else addToast('Moedas insuficientes', 'bad');
  }
  renderShop(); updateHUD(); saveGame(true);
}

function applyClothing() {
  const c = clothing(), p = G.player;
  const ratio = p.hp / p.maxHp;
  p.maxHp = 100 + c.hpBonus;
  p.hp = Math.min(p.maxHp, Math.max(p.hp, p.maxHp * ratio));
}

/* =====================================================================
   SAVE / LOAD (banco de dados)
   ===================================================================== */
let saveBusy = false;
async function saveGame(silent) {
  if (saveBusy || !G.player) return;
  saveBusy = true;
  G.bestDistance = Math.max(G.bestDistance | 0, Math.floor(G.distance));
  const ok = await DB.save(G, G.slot);
  saveBusy = false;
  if (!silent) addToast(ok ? '💾 Jogo salvo (slot ' + G.slot + ')' : 'Falha ao salvar', ok ? 'good' : 'bad');
  flashSaveIcon();
  return ok;
}
function quickSave() {
  if (G.mode !== 'playing' && G.mode !== 'pause') return;
  saveGame(false);
}
function flashSaveIcon() {
  const el = document.getElementById('save-flash');
  if (!el) return;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

async function renderSaveSlots(targetId, onPick) {
  const wrap = document.getElementById(targetId);
  wrap.innerHTML = '<div class="loading">Lendo banco de dados…</div>';
  const slots = await DB.listSlots();
  wrap.innerHTML = '';
  for (const s of slots) {
    const el = document.createElement('div');
    el.className = 'slot' + (s.data ? '' : ' empty');
    if (s.data) {
      const d = s.data, pr = d.progress, st = d.stats || {}, inv = d.inventory || {};
      const date = new Date(d.savedAt);
      const bio = BIOMES[clamp(pr.biomeIndex || 0, 0, BIOMES.length - 1)];
      el.innerHTML =
        `<div class="slot-head"><b>SLOT ${s.slot}</b><span>${bio.name}</span></div>` +
        `<div class="slot-body">` +
        `<div><span>Distância</span><b>${pr.distance} m</b></div>` +
        `<div><span>Checkpoint</span><b>${pr.checkpointM} m</b></div>` +
        `<div><span>Moedas</span><b>${inv.coins || 0} ◉</b></div>` +
        `<div><span>Abates</span><b>${st.kills || 0}</b></div>` +
        `<div><span>Mortes</span><b>${st.deaths || 0}</b></div>` +
        `<div><span>Dia</span><b>${pr.dayCount || 1}</b></div>` +
        (pr.bossDefeated ? `<div class="full"><span class="ok">KONGAR derrotado</span></div>` : '') +
        `</div>` +
        `<div class="slot-date">${date.toLocaleDateString('pt-BR')} ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>` +
        `<div class="slot-actions">` +
        `<button class="btn small load">CARREGAR</button>` +
        `<button class="btn small ghost export">EXPORTAR</button>` +
        `<button class="btn small danger del">APAGAR</button>` +
        `</div>`;
      el.querySelector('.load').addEventListener('click', () => { G.slot = s.slot; onPick(s.data); });
      el.querySelector('.export').addEventListener('click', () => DB.exportSlot(s.slot));
      el.querySelector('.del').addEventListener('click', async () => {
        await DB.remove(s.slot);
        addToast('Slot ' + s.slot + ' apagado', 'info');
        renderSaveSlots(targetId, onPick);
      });
    } else {
      el.innerHTML =
        `<div class="slot-head"><b>SLOT ${s.slot}</b><span>vazio</span></div>` +
        `<div class="slot-empty">Nenhum jogo salvo</div>` +
        `<div class="slot-actions"><button class="btn small newg">NOVO JOGO AQUI</button></div>`;
      el.querySelector('.newg').addEventListener('click', () => { G.slot = s.slot; startGame(); });
    }
    wrap.appendChild(el);
  }
  const info = document.createElement('div');
  info.className = 'db-info';
  info.textContent = 'Armazenamento: ' + DB.engineName() + ' · schema v' + DB.SCHEMA;
  wrap.appendChild(info);
}

/* =====================================================================
   UI
   ===================================================================== */
async function setupUI() {
  const $ = id => document.getElementById(id);

  $('btn-start').addEventListener('click', () => { startGame(); });
  $('btn-continue').addEventListener('click', async () => {
    const data = await DB.load(G.slot) || await firstExistingSave();
    if (data) { G.slot = data.slot || 1; continueFromSave(data); }
    else addToast('Nenhum jogo salvo encontrado', 'bad');
  });
  $('btn-saves').addEventListener('click', () => {
    G.mode = 'saves';
    hideAllOverlays();
    $('saves').classList.remove('hidden');
    renderSaveSlots('slot-list', d => continueFromSave(d));
  });
  $('btn-saves-back').addEventListener('click', () => {
    hideAllOverlays();
    if (G.player && (G.distance > 0 || G.kills > 0) && G.mode !== 'menu') { G.mode = 'pause'; $('pause').classList.remove('hidden'); }
    else { G.mode = 'menu'; $('menu').classList.remove('hidden'); }
  });
  $('btn-import').addEventListener('click', () => $('file-import').click());
  $('file-import').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    const data = await DB.importFile(f, G.slot);
    addToast(data ? 'Save importado no slot ' + G.slot : 'Arquivo inválido', data ? 'good' : 'bad');
    if (data) renderSaveSlots('slot-list', d => continueFromSave(d));
    e.target.value = '';
  });

  $('btn-resume').addEventListener('click', resumeGame);
  $('btn-save-pause').addEventListener('click', () => saveGame(false));
  $('btn-slots-pause').addEventListener('click', () => {
    G.mode = 'saves'; hideAllOverlays(); $('saves').classList.remove('hidden');
    renderSaveSlots('slot-list', d => continueFromSave(d));
  });
  $('btn-menu-pause').addEventListener('click', async () => {
    await saveGame(true);
    G.mode = 'menu'; hideAllOverlays(); $('menu').classList.remove('hidden'); $('hud').classList.add('hidden');
    refreshMenuButtons();
  });
  $('btn-restart-pause').addEventListener('click', startGame);
  $('btn-restart').addEventListener('click', startGame);
  $('btn-restart-win').addEventListener('click', startGame);

  $('btn-close-shop').addEventListener('click', closeShop);
  document.querySelectorAll('.shop-tab').forEach(b =>
    b.addEventListener('click', () => { shopTab = b.dataset.tab; renderShop(); }));

  // slot selector no menu
  document.querySelectorAll('.slot-pick').forEach(b =>
    b.addEventListener('click', () => {
      G.slot = +b.dataset.slot;
      document.querySelectorAll('.slot-pick').forEach(x => x.classList.toggle('active', x === b));
      DB.setMeta('lastSlot', G.slot);
      refreshMenuButtons();
    }));

  const last = await DB.getMeta('lastSlot');
  if (last) {
    G.slot = last;
    document.querySelectorAll('.slot-pick').forEach(x => x.classList.toggle('active', +x.dataset.slot === last));
  }
  refreshMenuButtons();
}

async function firstExistingSave() {
  for (let s = 1; s <= 3; s++) { const d = await DB.load(s); if (d) return d; }
  return null;
}

async function refreshMenuButtons() {
  const data = await DB.load(G.slot);
  const btn = document.getElementById('btn-continue');
  const info = document.getElementById('menu-save-info');
  if (data) {
    btn.disabled = false;
    const bio = BIOMES[clamp(data.progress.biomeIndex || 0, 0, BIOMES.length - 1)];
    info.innerHTML = `Slot ${G.slot}: <b>${data.progress.distance} m</b> · ${bio.name} · ${data.inventory.coins || 0} ◉ · checkpoint ${data.progress.checkpointM} m`;
  } else {
    btn.disabled = true;
    info.innerHTML = `Slot ${G.slot}: <i>vazio</i> — comece uma nova jornada`;
  }
}

/* =====================================================================
   LOOP
   ===================================================================== */
let lastTs = 0;
function loop(ts) {
  if (!lastTs) lastTs = ts;
  let dt = (ts - lastTs) / 1000;
  lastTs = ts;
  dt = Math.min(dt, 0.05);
  if (G.mode === 'playing') update(dt);
  else G.time += dt;
  render();
  requestAnimationFrame(loop);
}

/* =====================================================================
   BOOT
   ===================================================================== */
async function boot() {
  resize();
  R.init(ctx); R2.init(ctx);
  input.mx = VIEW_W / 2; input.my = VIEW_H / 2;

  document.getElementById('menu-story').innerHTML =
    'Jack acorda perdido na <b>neve</b>. Cada <b>abrigo</b> tem muro e porta: entre e aperte <b>E</b> ' +
    'para trancar as feras do lado de fora — e o abrigo se torna seu <b>checkpoint</b>. ' +
    'Nas <b>lojas de armas</b> espalhadas pelo mapa, entre pela porta e negocie no balcão com <b>E</b>. ' +
    'Atravesse <b>' + BIOMES.length + ' biomas</b> — neve, floresta congelada, mata, pântano, deserto, cânion, selva, ' +
    'ruínas, vulcão — até o <b>Abismo Sombrio</b>, onde <b>KONGAR</b> espera.';

  await DB.open();
  await setupUI();

  G.mode = 'menu';
  G.player = makePlayer();
  World.ensureRange(0, 2000);

  // Exibe o menu apenas se houver usuário autenticado no momento
  if (DB.getCurrentUser()) {
    document.getElementById('menu').classList.remove('hidden');
  } else {
    document.getElementById('menu').classList.add('hidden');
  }

  requestAnimationFrame(loop);
}
boot();