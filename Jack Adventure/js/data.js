/* =====================================================================
   JACK ADVENTURE — DATA LAYER
   Config, balance, utils, weapons, clothing, shelters, beasts, biomes.
   ===================================================================== */
'use strict';

/* ---------- Global balance switches ---------- */
const BALANCE = {
  INFINITE_AMMO: false,   // true = pente infinito (estilo antigo)
  FRIENDLY_DEATH: true,   // true = respawn no checkpoint em vez de game over
  COIN_LOSS_ON_DEATH: 0.10,
};

/* ---------- Config / tuning ---------- */
const CONFIG = {
  PX_PER_M: 8,
  PLAYER_SPEED: 300,
  PLAYER_ACCEL: 5200,      // física: aceleração
  PLAYER_FRICTION: 13,     // física: atrito base
  PLAYER_R: 16,

  DAY_SECS: 150,
  NIGHT_SECS: 120,
  SPAWN_DAY: 4.6,
  SPAWN_NIGHT: 3.4,
  SPAWN_MIN: 0.9,
  MAX_ENEMIES: 9,

  WARMTH_MAX: 100,
  WARMTH_DRAIN_DAY: 1.05,
  WARMTH_DRAIN_NIGHT: 1.75,
  WARMTH_REGEN_CAMP: 16,
  WARMTH_ZERO_DMG: 3.2,

  SHELTER_EVERY_M: 500,    // abrigo/checkpoint a cada X metros
  SHOP_EVERY_M: 1000,      // loja de armas a cada X metros
  DOOR_AUTO_CLOSE: 9,      // segundos até a porta fechar sozinha

  BOSS_M: 11500,           // KONGAR desperta
  VICTORY_M: 12200,        // portão final
  AUTOSAVE_SECS: 12,
};

/* ---------- Utils ---------- */
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function lerp(a, b, t) { return a + (b - a) * t; }
function hash2(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function hash3(x, y, z) { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }
function pick(arr) { return arr[randInt(0, arr.length - 1)]; }

/* =====================================================================
   ARMAS
   ===================================================================== */
const WEAPONS = [
  { id: 'shotgun_old', name: 'Espingarda Velha', dmg: 400006, rof: 1.00, mag: 60000000000000000, reload: 2.3,
    pellets: 2, spread: 0.10, auto: false, speed: 900, range: 520, cost: 0,
    color: '#ffd166', glow: 'rgba(255,209,102,.6)', kick: 3.2 },

  { id: 'revolver', name: 'Revólver .44', dmg: 78, rof: 0.52, mag: 6000000000000, reload: 1.7,
    pellets: 1, spread: 0.03, auto: false, speed: 1100, range: 640, cost: 700,
    color: '#ffe9a8', glow: 'rgba(255,233,168,.7)', kick: 2.6 },

  { id: 'hunt_rifle', name: 'Rifle de Caça', dmg: 132, rof: 0.66, mag: 50000000000000000, reload: 2.0,
    pellets: 1, spread: 0.015, auto: false, speed: 1400, range: 820, cost: 1600,
    color: '#00f0ff', glow: 'rgba(0,240,255,.7)', kick: 3.4 },

  { id: 'tac_shotgun', name: 'Espingarda Tática', dmg: 44, rof: 0.72, mag: 80000000000000000000, reload: 2.0,
    pellets: 5, spread: 0.20, auto: false, speed: 980, range: 470, cost: 3000,
    color: '#39ff14', glow: 'rgba(57,255,20,.7)', kick: 5.0 },

  { id: 'smg', name: 'Metralhadora', dmg: 32, rof: 0.10, mag: 3400000000000000000000, reload: 2.1,
    pellets: 1, spread: 0.085, auto: true, speed: 1150, range: 600, cost: 4200,
    color: '#ff6b00', glow: 'rgba(255,107,0,.7)', kick: 1.5 },

  { id: 'assault', name: 'Fuzil de Assalto', dmg: 66, rof: 0.12, mag: 30000000000000000, reload: 2.0,
    pellets: 1, spread: 0.05, auto: true, speed: 1350, range: 780, cost: 6800,
    color: '#e056fd', glow: 'rgba(224,86,253,.7)', kick: 2.0 },

  { id: 'sniper', name: 'Sniper Magnum', dmg: 420, rof: 1.20, mag: 50000000000000, reload: 2.3,
    pellets: 1, spread: 0.0, auto: false, speed: 1900, range: 1200, cost: 9500,
    color: '#ff0055', glow: 'rgba(255,0,85,.8)', kick: 6.5, pierce: 2 },

  { id: 'minigun', name: 'Minigun Pesada', dmg: 44, rof: 0.055, mag: 110, reload: 3.4,
    pellets: 1, spread: 0.12, auto: true, speed: 1250, range: 680, cost: 14000,
    color: '#ffb703', glow: 'rgba(255,183,3,.75)', kick: 1.2 },

  { id: 'cannon', name: 'Canhão de Caça', dmg: 260, rof: 1.35, mag: 4, reload: 3.0,
    pellets: 1, spread: 0.02, auto: false, speed: 900, range: 700, cost: 19000,
    color: '#ff3b1f', glow: 'rgba(255,59,31,.8)', kick: 9, explosive: 120, splash: 190 },
];

/* =====================================================================
   ROUPAS
   ===================================================================== */
const CLOTHING = [
  { id: 'rags',    name: 'Trapos',                 warmthResist: 0.00, hpBonus: 0,   dmgResist: 0.00, color: '#8a7a66', cost: 0 },
  { id: 'furcoat', name: 'Casaco de Pele',         warmthResist: 0.26, hpBonus: 25,  dmgResist: 0.06, color: '#7d5a3c', cost: 800 },
  { id: 'thermal', name: 'Roupa Térmica',          warmthResist: 0.44, hpBonus: 50,  dmgResist: 0.12, color: '#2f6f8f', cost: 2200 },
  { id: 'armor',   name: 'Armadura Leve',          warmthResist: 0.52, hpBonus: 90,  dmgResist: 0.24, color: '#5a6470', cost: 4500 },
  { id: 'suit',    name: 'Traje de Sobrevivência', warmthResist: 0.66, hpBonus: 150, dmgResist: 0.34, color: '#3a4a3a', cost: 8000 },
  { id: 'exo',     name: 'Exo-Traje de Combate',   warmthResist: 0.80, hpBonus: 240, dmgResist: 0.44, color: '#4a3a5a', cost: 15000 },
];

/* =====================================================================
   MELHORIAS DE ABRIGO (aplicam-se a todos os abrigos do mapa)
   ===================================================================== */
const SHELTERS = [
  { id: 'fire',  name: 'Fogueira Improvisada', warmMul: 1.0, heal: 1.5, cost: 0 },
  { id: 'tent',  name: 'Kit de Barraca',       warmMul: 1.4, heal: 4.0, cost: 600 },
  { id: 'cabin', name: 'Kit de Cabana',        warmMul: 1.9, heal: 7.0, cost: 1800 },
  { id: 'house', name: 'Kit de Casa Reforçada',warmMul: 2.6, heal: 11.0, cost: 4000 },
  { id: 'bunker',name: 'Kit de Bunker',        warmMul: 3.2, heal: 16.0, cost: 9000 },
];

/* =====================================================================
   CONSUMÍVEIS  (Q = kit médico, F = frasco térmico)
   ===================================================================== */
const CONSUMABLES = [
  { id: 'medkit', name: 'Kit Médico', desc: 'Recupera 70 de vida na hora. Use com Q.', cost: 260, key: 'Q', max: 9 },
  { id: 'flask',  name: 'Frasco Térmico', desc: 'Restaura o medidor de resistência. Use com F.', cost: 180, key: 'F', max: 9 },
];

/* =====================================================================
   FERAS  —  flags de desenho: ears mane tusk spots snake scorpion croc
   toad wings arms spider ember golem horns antlers beak ghost ape
   skeleton reaper quills chitin
   ranged: { dmg, speed, cd, range, kind }
   ===================================================================== */
const ENEMY_DEFS = {
  /* ---- 1. NEVE ---- */
  lobo:      { name: 'Lobo', hp: 70, dmg: 9, speed: 132, r: 17, atkCd: 0.85, coins: 30000,
               body: '#6d7681', accent: '#3b4149', ears: true },
  raposa:    { name: 'Raposa Ártica', hp: 46, dmg: 7, speed: 176, r: 14, atkCd: 0.7, coins: 30000,
               body: '#e8eef5', accent: '#b9c6d4', ears: true },
  urso:      { name: 'Urso Polar', hp: 190, dmg: 22, speed: 84, r: 27, atkCd: 1.2, coins: 30000,
               body: '#e6ecf2', accent: '#9fb0c0', ears: true, big: true },

  /* ---- 2. FLORESTA CONGELADA ---- */
  lince:     { name: 'Lince', hp: 96, dmg: 13, speed: 168, r: 16, atkCd: 0.72, coins: 40000,
               body: '#b7a48c', accent: '#6b5b45', ears: true, spots: true },
  alce:      { name: 'Alce Furioso', hp: 230, dmg: 25, speed: 122, r: 26, atkCd: 1.15, coins: 1000000,
               body: '#6b4a33', accent: '#3a281b', antlers: true, big: true, charger: true },
  corvo:     { name: 'Corvo Negro', hp: 40, dmg: 8, speed: 205, r: 12, atkCd: 0.6, coins: 3000000,
               body: '#22242c', accent: '#0e0f14', wings: true, beak: true, flying: true },

  /* ---- 3. MATA ---- */
  onca:      { name: 'Onça', hp: 150, dmg: 16, speed: 162, r: 18, atkCd: 0.72, coins: 6000000006,
               body: '#d9a441', accent: '#5a3b12', spots: true, ears: true },
  javali:    { name: 'Javali', hp: 175, dmg: 19, speed: 140, r: 20, atkCd: 0.9, coins: 6000000002,
               body: '#4d4038', accent: '#241d18', tusk: true, charger: true },
  serpente:  { name: 'Serpente', hp: 88, dmg: 14, speed: 104, r: 14, atkCd: 0.68, coins: 5000000002,
               body: '#3f7d4f', accent: '#20402a', snake: true },

  /* ---- 4. PÂNTANO ---- */
  jacare:    { name: 'Jacaré', hp: 300, dmg: 26, speed: 104, r: 24, atkCd: 1.0, coins: 120000000,
               body: '#4c6b3a', accent: '#2c4020', croc: true, big: true },
  sapo:      { name: 'Sapo Venenoso', hp: 130, dmg: 12, speed: 92, r: 18, atkCd: 0.9, coins: 70000000004,
               body: '#6fae3a', accent: '#2f5a18', toad: true, spots: true,
               ranged: { dmg: 15, speed: 430, cd: 2.1, range: 430, kind: 'spit' } },
  mosquito:  { name: 'Mosquito Gigante', hp: 62, dmg: 10, speed: 196, r: 13, atkCd: 0.5, coins: 4000000006,
               body: '#5a5a3a', accent: '#2a2a18', wings: true, flying: true },
  sanguessuga:{ name: 'Sanguessuga', hp: 165, dmg: 17, speed: 78, r: 19, atkCd: 0.8, coins: 600000000008,
               body: '#6a2a3a', accent: '#33121c', snake: true, drain: true },

  /* ---- 5. DESERTO ---- */
  hiena:     { name: 'Hiena', hp: 145, dmg: 16, speed: 172, r: 17, atkCd: 0.7, coins: 700000000,
               body: '#b39264', accent: '#5c4526', ears: true, mane: true },
  escorpiao: { name: 'Escorpião', hp: 175, dmg: 20, speed: 112, r: 18, atkCd: 0.62, coins: 80000000006,
               body: '#8a4b2a', accent: '#3d1f10', scorpion: true, chitin: true },
  cascavel:  { name: 'Cascavel', hp: 120, dmg: 22, speed: 118, r: 15, atkCd: 0.7, coins: 78000000000000,
               body: '#c9a86a', accent: '#6b4a1f', snake: true, venom: true },
  leao:      { name: 'Leão', hp: 380, dmg: 30, speed: 128, r: 28, atkCd: 1.0, coins: 1700000000005,
               body: '#caa15a', accent: '#6b4a1f', ears: true, mane: true, big: true },

  /* ---- 6. CÂNION ---- */
  puma:      { name: 'Puma', hp: 210, dmg: 21, speed: 182, r: 19, atkCd: 0.68, coins: 9000000000006,
               body: '#c08c5a', accent: '#5f4026', ears: true },
  abutre:    { name: 'Abutre', hp: 105, dmg: 14, speed: 200, r: 16, atkCd: 0.62, coins: 700000000004,
               body: '#4a4038', accent: '#201a15', wings: true, beak: true, flying: true },
  chacal:    { name: 'Chacal do Cânion', hp: 165, dmg: 18, speed: 186, r: 16, atkCd: 0.6, coins: 84000000000000,
               body: '#8d6f4a', accent: '#443422', ears: true },

  /* ---- 7. SELVA ---- */
  pantera:   { name: 'Pantera Negra', hp: 290, dmg: 26, speed: 190, r: 19, atkCd: 0.66, coins: 1400000000,
               body: '#22222a', accent: '#0e0e12', ears: true },
  aranha:    { name: 'Aranha Gigante', hp: 210, dmg: 22, speed: 165, r: 20, atkCd: 0.58, coins: 13000000000,
               body: '#3a2438', accent: '#1a0f1a', spider: true, chitin: true },
  macaco:    { name: 'Macaco Arremessador', hp: 155, dmg: 14, speed: 150, r: 17, atkCd: 0.8, coins: 110000000000008,
               body: '#5a3f2a', accent: '#2c1d12', ape: true,
               ranged: { dmg: 20, speed: 500, cd: 1.9, range: 520, kind: 'coco' } },
  gorila:    { name: 'Gorila', hp: 520, dmg: 34, speed: 132, r: 29, atkCd: 1.05, coins: 260000000000,
               body: '#3a3a40', accent: '#18181c', ape: true, arms: true, big: true, slam: true },

  /* ---- 8. RUÍNAS ---- */
  espectro:  { name: 'Espectro', hp: 240, dmg: 24, speed: 128, r: 19, atkCd: 0.9, coins: 170000005,
               body: '#7fa8c8', accent: '#2a4a66', ghost: true, flying: true,
               ranged: { dmg: 24, speed: 380, cd: 2.0, range: 560, kind: 'bolt' } },
  lobo_esp:  { name: 'Lobo Espectral', hp: 260, dmg: 27, speed: 205, r: 18, atkCd: 0.6, coins: 16000000000005,
               body: '#3d5a6b', accent: '#16262f', ears: true, ghost: true },
  ossos:     { name: 'Cão de Ossos', hp: 300, dmg: 29, speed: 150, r: 20, atkCd: 0.75, coins: 10000000000080,
               body: '#d8d2bc', accent: '#8a8270', skeleton: true, ears: true },

  /* ---- 9. VULCÃO ---- */
  lagarto:   { name: 'Lagarto de Fogo', hp: 340, dmg: 28, speed: 152, r: 20, atkCd: 0.68, coins: 20000000000,
               body: '#c23a1a', accent: '#5c1608', ember: true, croc: true },
  morcego:   { name: 'Morcego Ígneo', hp: 150, dmg: 20, speed: 220, r: 15, atkCd: 0.55, coins: 1000000050,
               body: '#5a1a1a', accent: '#ff8c1a', wings: true, ember: true, flying: true },
  cao_inf:   { name: 'Cão Infernal', hp: 400, dmg: 33, speed: 196, r: 21, atkCd: 0.66, coins: 24000000000000,
               body: '#3a1010', accent: '#ff5a1a', ears: true, ember: true, horns: true },
  golem:     { name: 'Golem de Lava', hp: 900, dmg: 45, speed: 88, r: 32, atkCd: 1.25, coins: 420000000000,
               body: '#4a2a22', accent: '#ff6a1a', golem: true, big: true, slam: true,
               ranged: { dmg: 30, speed: 420, cd: 2.6, range: 600, kind: 'rock' } },

  /* ---- 10. ABISMO SOMBRIO (bioma final) ---- */
  ceifador:  { name: 'Ceifador', hp: 700, dmg: 46, speed: 168, r: 23, atkCd: 0.8, coins: 4800000,
               body: '#1c1420', accent: '#8a2be2', reaper: true, ghost: true,
               ranged: { dmg: 32, speed: 470, cd: 2.2, range: 640, kind: 'bolt' } },
  titan:     { name: 'Titã de Ossos', hp: 1400, dmg: 55, speed: 96, r: 34, atkCd: 1.3, coins: 70000000,
               body: '#e2dcc4', accent: '#7a7360', skeleton: true, big: true, horns: true, slam: true },
  quimera:   { name: 'Quimera', hp: 1100, dmg: 48, speed: 176, r: 28, atkCd: 0.8, coins: 600000040,
               body: '#5a2030', accent: '#c9a227', mane: true, horns: true, big: true, ember: true,
               ranged: { dmg: 34, speed: 520, cd: 2.4, range: 620, kind: 'fire' } },
  aranha_mae:{ name: 'Aranha-Mãe', hp: 1300, dmg: 44, speed: 140, r: 33, atkCd: 0.7, coins: 72000000000000,
               body: '#2a1030', accent: '#c724b1', spider: true, big: true, chitin: true, spawner: 'aranha' },

  /* ---- BOSS FINAL ---- */
  kongar:    { name: 'KONGAR', hp: 9000, dmg: 70, speed: 128, r: 74, atkCd: 1.4, coins: 500000000000,
               body: '#2b2b31', accent: '#0d0d10', ape: true, arms: true, big: true, boss: true,
               slam: true, quakeDmg: 46, quakeRadius: 300,
               ranged: { dmg: 42, speed: 460, cd: 2.6, range: 900, kind: 'rock' } },
};

/* =====================================================================
   BIOMAS
   decor: lista de tipos possíveis (o mundo sorteia entre eles)
   physics: friction (baixo = escorregadio), speedMul
   weather: snow | leaf | sand | mist | rain | ember | ash | void | none
   ===================================================================== */
const BIOMES = [
  { id: 'snow', name: 'NEVE', startM: 0,
    ground: '#dfe9f2', ground2: '#c8d7e6', fog: '#eaf2fb', sky: '#22405e',
    warmLabel: 'FRIO', drainMul: 1.25, weather: 'snow',
    physics: { friction: 7.5, speedMul: 1.0 },
    decor: ['pine', 'pine', 'rock', 'bush_snow', 'log', 'fence', 'bones'],
    enemies: ['lobo', 'lobo', 'raposa', 'urso'] },

  { id: 'frozen', name: 'FLORESTA CONGELADA', startM: 1200,
    ground: '#b9cbd8', ground2: '#a3b8c9', fog: '#dceaf5', sky: '#1b3346',
    warmLabel: 'FRIO', drainMul: 1.4, weather: 'snow',
    physics: { friction: 6.2, speedMul: 0.98 },
    decor: ['pine', 'deadtree', 'ice', 'rock', 'log', 'bones', 'shrine'],
    enemies: ['lince', 'corvo', 'lobo', 'alce'] },

  { id: 'forest', name: 'MATA', startM: 2400,
    ground: '#3f5d34', ground2: '#33502a', fog: '#204020', sky: '#1d3a1f',
    warmLabel: 'FADIGA', drainMul: 0.9, weather: 'leaf',
    physics: { friction: 13, speedMul: 1.0 },
    decor: ['tree', 'tree', 'bush', 'rock', 'log', 'flower', 'mushroom', 'stump'],
    enemies: ['onca', 'javali', 'serpente', 'javali'] },

  { id: 'swamp', name: 'PÂNTANO', startM: 3600,
    ground: '#3c4a3a', ground2: '#33422f', fog: '#4a5a30', sky: '#2a3320',
    warmLabel: 'DOENÇA', drainMul: 1.15, weather: 'mist',
    physics: { friction: 16, speedMul: 0.86 },
    decor: ['reed', 'reed', 'water', 'deadtree', 'log', 'mushroom', 'bones', 'hut'],
    enemies: ['jacare', 'sapo', 'mosquito', 'sanguessuga'] },

  { id: 'desert', name: 'DESERTO', startM: 4800,
    ground: '#e6c37a', ground2: '#d8b062', fog: '#f0dca0', sky: '#8a5a2a',
    warmLabel: 'SEDE', drainMul: 1.3, weather: 'sand',
    physics: { friction: 14, speedMul: 0.94 },
    decor: ['cactus', 'cactus', 'rock', 'bones', 'skull', 'dune', 'wreck'],
    enemies: ['hiena', 'escorpiao', 'cascavel', 'leao'] },

  { id: 'canyon', name: 'CÂNION', startM: 6000,
    ground: '#a5623c', ground2: '#8f5231', fog: '#c98a5a', sky: '#5a2a18',
    warmLabel: 'SEDE', drainMul: 1.2, weather: 'sand',
    physics: { friction: 13, speedMul: 0.97 },
    decor: ['mesa', 'rock', 'rock', 'cactus', 'skull', 'wreck', 'totem'],
    enemies: ['puma', 'abutre', 'chacal', 'escorpiao'] },

  { id: 'jungle', name: 'SELVA', startM: 7200,
    ground: '#1f4a24', ground2: '#193d1e', fog: '#0f2a12', sky: '#0d2410',
    warmLabel: 'FADIGA', drainMul: 1.05, weather: 'rain',
    physics: { friction: 14, speedMul: 0.93 },
    decor: ['jungle', 'jungle', 'fern', 'vine', 'flower', 'log', 'idol', 'mushroom'],
    enemies: ['pantera', 'aranha', 'macaco', 'gorila'] },

  { id: 'ruins', name: 'RUÍNAS ESQUECIDAS', startM: 8400,
    ground: '#4a4a52', ground2: '#3e3e46', fog: '#6a7a8a', sky: '#181c26',
    warmLabel: 'TERROR', drainMul: 1.25, weather: 'mist',
    physics: { friction: 13, speedMul: 1.0 },
    decor: ['pillar', 'ruin', 'statue', 'grave', 'deadtree', 'rock', 'bones', 'brazier'],
    enemies: ['espectro', 'lobo_esp', 'ossos', 'lobo_esp'] },

  { id: 'volcano', name: 'VULCÃO', startM: 9600,
    ground: '#3a2320', ground2: '#2c1a17', fog: '#5a2010', sky: '#3a0e06',
    warmLabel: 'CALOR', drainMul: 1.45, weather: 'ember',
    physics: { friction: 12, speedMul: 0.98 },
    decor: ['rock', 'lava', 'geyser', 'deadtree', 'obsidian', 'bones', 'brazier'],
    enemies: ['lagarto', 'morcego', 'cao_inf', 'golem'] },

  { id: 'abyss', name: 'ABISMO SOMBRIO', startM: 11000,
    ground: '#14101c', ground2: '#0e0b14', fog: '#3a1a4a', sky: '#05030a',
    warmLabel: 'PAVOR', drainMul: 1.6, weather: 'void',
    physics: { friction: 12.5, speedMul: 1.0 },
    decor: ['bonepile', 'spike', 'crystal', 'deadtree', 'statue', 'grave', 'brazier', 'obsidian'],
    enemies: ['ceifador', 'titan', 'quimera', 'aranha_mae'] },
];

/* ---------- Decor table: colisão e efeito ----------
   solid: bloqueia bala e corpo | r: raio de colisão | slow: multiplicador
   ------------------------------------------------------------------- */
const DECOR_INFO = {
  pine:      { solid: true,  r: 15, tall: true },
  tree:      { solid: true,  r: 16, tall: true },
  jungle:    { solid: true,  r: 18, tall: true },
  deadtree:  { solid: true,  r: 12, tall: true },
  cactus:    { solid: true,  r: 11, tall: true, hurt: 6 },
  reed:      { solid: false, r: 0,  slow: 0.9 },
  fern:      { solid: false, r: 0,  slow: 0.92 },
  bush:      { solid: false, r: 0,  slow: 0.82 },
  bush_snow: { solid: false, r: 0,  slow: 0.82 },
  flower:    { solid: false, r: 0 },
  mushroom:  { solid: false, r: 0 },
  water:     { solid: false, r: 0,  slow: 0.7 },
  rock:      { solid: true,  r: 20 },
  obsidian:  { solid: true,  r: 18 },
  crystal:   { solid: true,  r: 16, glow: true },
  log:       { solid: true,  r: 14 },
  stump:     { solid: true,  r: 12 },
  ice:       { solid: true,  r: 17, glow: true },
  bones:     { solid: false, r: 0 },
  bonepile:  { solid: true,  r: 19 },
  skull:     { solid: false, r: 0 },
  grave:     { solid: true,  r: 13 },
  pillar:    { solid: true,  r: 18, tall: true },
  ruin:      { solid: true,  r: 26 },
  statue:    { solid: true,  r: 17, tall: true },
  idol:      { solid: true,  r: 16, tall: true },
  totem:     { solid: true,  r: 13, tall: true },
  shrine:    { solid: true,  r: 15 },
  mesa:      { solid: true,  r: 40, tall: true },
  dune:      { solid: false, r: 0,  slow: 0.88 },
  wreck:     { solid: true,  r: 24 },
  hut:       { solid: true,  r: 22, tall: true },
  fence:     { solid: true,  r: 10 },
  lava:      { solid: false, r: 0,  hurt: 14 },
  geyser:    { solid: true,  r: 14, hurt: 10 },
  brazier:   { solid: true,  r: 10, glow: true },
  vine:      { solid: false, r: 0,  slow: 0.9 },
  spike:     { solid: true,  r: 12, hurt: 10 },
};

/* ---------- Lookups ---------- */
function weaponById(id) { return WEAPONS.find(w => w.id === id); }
function biomeAt(meters) {
  let b = BIOMES[0];
  for (const bio of BIOMES) if (meters >= bio.startM) b = bio;
  return b;
}
function biomeIndexAt(meters) { return BIOMES.indexOf(biomeAt(meters)); }
