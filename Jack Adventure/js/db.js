/* =====================================================================
   JACK ADVENTURE — PERSISTÊNCIA LOCAL E SESSÃO DE USUÁRIO
   IndexedDB com fallback para localStorage e importação/exportação JSON.
   ===================================================================== */
'use strict';

const DB = (() => {
  const DB_NAME = 'jack_adventure_db';
  const DB_VERSION = 1;
  const STORE_SAVES = 'saves';
  const STORE_META = 'meta';
  const LS_PREFIX = 'jack_save_';
  const META_PREFIX = 'jack_meta_';
  const SCHEMA = 3;

  let db = null;
  let opening = null;
  let useFallback = false;
  let currentUser = null;

  function open() {
    if (db) return Promise.resolve(db);
    if (useFallback) return Promise.resolve(null);
    if (opening) return opening;
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      useFallback = true;
      return Promise.resolve(null);
    }

    opening = new Promise(resolve => {
      let settled = false;
      let timer = null;
      const finish = value => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        opening = null;
        resolve(value);
      };
      let req;
      try {
        req = window.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        useFallback = true;
        finish(null);
        return;
      }

      timer = setTimeout(() => {
        // If IndexedDB is unavailable/blocked, fallback remains usable.
        useFallback = true;
        finish(null);
      }, 2500);

      req.onupgradeneeded = event => {
        const database = event.target.result;
        if (!database.objectStoreNames.contains(STORE_SAVES)) {
          database.createObjectStore(STORE_SAVES, { keyPath: 'slot' });
        }
        if (!database.objectStoreNames.contains(STORE_META)) {
          database.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        db = req.result;
        db.onversionchange = () => {
          db.close();
          db = null;
          useFallback = true;
        };
        finish(db);
      };
      req.onerror = () => {
        useFallback = true;
        finish(null);
      };
      req.onblocked = () => {
        useFallback = true;
        finish(null);
      };
    });
    return opening;
  }

  function setCurrentUser(user) {
    currentUser = user && typeof user === 'object' ? user : null;
  }

  function getCurrentUser() {
    return currentUser;
  }

  function serialize(G) {
    const p = G.player || {};
    return {
      slot: Number(G.slot) || 1,
      schema: SCHEMA,
      savedAt: Date.now(),
      version: '2.0',
      progress: {
        distance: G.distance | 0,
        checkpointM: G.checkpointM | 0,
        biomeIndex: G.biomeIndex | 0,
        dayCount: G.dayCount | 0,
        isDay: !!G.isDay,
        clock: +(G.clock || 0).toFixed(1),
        bossDefeated: !!G.bossDefeated,
      },
      player: {
        hp: Math.round(p.hp ?? 100),
        maxHp: Math.round(p.maxHp ?? 100),
        warmth: Math.round(p.warmth ?? 100),
        weaponIdx: p.weaponIdx | 0,
        ammo: p.ammo | 0,
      },
      inventory: {
        coins: G.coins | 0,
        weapons: Array.isArray(G.owned?.weapons) ? [...G.owned.weapons] : ['shotgun_old'],
        clothing: Array.isArray(G.owned?.clothing) ? [...G.owned.clothing] : [0],
        shelter: Number(G.owned?.shelter) || 0,
        medkits: G.items ? (G.items.medkit | 0) : 0,
        flasks: G.items ? (G.items.flask | 0) : 0,
      },
      stats: {
        kills: G.kills | 0,
        deaths: G.deaths | 0,
        coinsEarned: G.coinsEarned | 0,
        playtime: Math.round(G.playtime || 0),
        bestDistance: Math.max(G.bestDistance | 0, G.distance | 0),
        shelters: G.sheltersFound | 0,
      },
    };
  }

  function validSave(data) {
    return !!data && typeof data === 'object' &&
      !!data.progress && typeof data.progress === 'object' &&
      Number.isFinite(Number(data.progress.distance)) &&
      !!data.inventory && typeof data.inventory === 'object';
  }

  function applyTo(G, data) {
    if (!validSave(data)) return false;
    const pr = data.progress, pl = data.player || {}, inv = data.inventory || {}, st = data.stats || {};
    G.distance = Math.max(0, Number(pr.distance) || 0);
    G.checkpointM = Math.max(0, Number(pr.checkpointM) || 0);
    G.biomeIndex = Math.max(0, Number(pr.biomeIndex) || 0);
    G.dayCount = Math.max(1, Number(pr.dayCount) || 1);
    G.isDay = pr.isDay !== false;
    G.clock = Math.max(0, Number(pr.clock) || 0);
    G.bossDefeated = !!pr.bossDefeated;

    G.coins = Math.max(0, Number(inv.coins) || 0);
    G.owned = {
      weapons: Array.isArray(inv.weapons) && inv.weapons.length ? inv.weapons : ['shotgun_old'],
      clothing: Array.isArray(inv.clothing) && inv.clothing.length ? inv.clothing : [0],
      shelter: Math.max(0, Number(inv.shelter) || 0),
    };
    G.items = {
      medkit: Math.max(0, Number(inv.medkits) || 0),
      flask: Math.max(0, Number(inv.flasks) || 0),
    };

    G.kills = Math.max(0, Number(st.kills) || 0);
    G.deaths = Math.max(0, Number(st.deaths) || 0);
    G.coinsEarned = Math.max(0, Number(st.coinsEarned) || 0);
    G.playtime = Math.max(0, Number(st.playtime) || 0);
    G.bestDistance = Math.max(Number(st.bestDistance) || 0, G.distance);
    G.sheltersFound = Math.max(0, Number(st.shelters) || 0);

    G._loadedPlayer = {
      hp: pl.hp, maxHp: pl.maxHp, warmth: pl.warmth,
      weaponIdx: Number(pl.weaponIdx) || 0, ammo: pl.ammo,
    };
    return true;
  }

  function lsSave(rec) {
    try {
      window.localStorage.setItem(LS_PREFIX + rec.slot, JSON.stringify(rec));
      return true;
    } catch (error) {
      return false;
    }
  }

  function lsLoad(slot) {
    try {
      const raw = window.localStorage.getItem(LS_PREFIX + slot);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return validSave(data) ? data : null;
    } catch (error) {
      return null;
    }
  }

  async function request(storeName, mode, operation) {
    await open();
    if (useFallback || !db) return null;
    return new Promise(resolve => {
      let transaction;
      try {
        transaction = db.transaction(storeName, mode);
        const store = transaction.objectStore(storeName);
        const req = operation(store);
        req.onsuccess = () => resolve(req.result === undefined ? true : req.result);
        req.onerror = () => resolve(null);
        transaction.onabort = () => resolve(null);
        transaction.onerror = () => resolve(null);
      } catch (error) {
        resolve(null);
      }
    });
  }

  async function save(G, slot) {
    const rec = serialize(G);
    if (slot != null) rec.slot = Number(slot) || 1;
    const result = await request(STORE_SAVES, 'readwrite', store => store.put(rec));
    const fallbackSaved = lsSave(rec);
    return result !== null ? true : fallbackSaved;
  }

  async function load(slot) {
    const id = Number(slot);
    if (!Number.isInteger(id) || id < 1 || id > 3) return null;
    const result = await request(STORE_SAVES, 'readonly', store => store.get(id));
    if (result && validSave(result)) return result;
    return lsLoad(id);
  }

  async function listSlots() {
    const slots = [];
    for (let slot = 1; slot <= 3; slot++) {
      slots.push({ slot, data: await load(slot) });
    }
    return slots;
  }

  async function remove(slot) {
    const id = Number(slot);
    if (!Number.isInteger(id) || id < 1 || id > 3) return false;
    const result = await request(STORE_SAVES, 'readwrite', store => store.delete(id));
    let fallbackRemoved = false;
    try {
      window.localStorage.removeItem(LS_PREFIX + id);
      fallbackRemoved = true;
    } catch (error) {}
    return result !== null || fallbackRemoved;
  }

  async function getMeta(key) {
    const name = String(key);
    const result = await request(STORE_META, 'readonly', store => store.get(name));
    if (result && Object.prototype.hasOwnProperty.call(result, 'value')) return result.value;
    try {
      const raw = window.localStorage.getItem(META_PREFIX + name);
      return raw == null ? null : JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  async function setMeta(key, value) {
    const name = String(key);
    const result = await request(STORE_META, 'readwrite', store => store.put({ key: name, value }));
    let fallbackSaved = false;
    try {
      window.localStorage.setItem(META_PREFIX + name, JSON.stringify(value));
      fallbackSaved = true;
    } catch (error) {}
    return result !== null || fallbackSaved;
  }

  function engineName() {
    return useFallback || !db ? 'localStorage (fallback)' : 'IndexedDB';
  }

  async function exportSlot(slot) {
    const data = await load(slot);
    if (!data) return false;
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `jack-adventure-slot-${slot}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (error) {
      return false;
    }
  }

  async function importFile(file, slot) {
    if (!file) return null;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validSave(parsed)) return null;
      const rec = {
        ...parsed,
        slot: Number(slot) >= 1 && Number(slot) <= 3 ? Number(slot) : 1,
        schema: Number(parsed.schema) || SCHEMA,
        savedAt: Number(parsed.savedAt) || Date.now(),
      };
      const result = await request(STORE_SAVES, 'readwrite', store => store.put(rec));
      const saved = lsSave(rec);
      return result !== null || saved ? rec : null;
    } catch (error) {
      return null;
    }
  }

  return {
    SCHEMA, open, save, load, applyTo, serialize, setCurrentUser, getCurrentUser,
    listSlots, remove, getMeta, setMeta, engineName, exportSlot, importFile,
  };
})();
