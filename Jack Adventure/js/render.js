/* =====================================================================
   JACK ADVENTURE — RENDERIZAÇÃO
   Chão por bioma, decoração, estruturas (muro + porta animada),
   jogador, feras, balas, partículas, clima, luz e bússola.
   ===================================================================== */
'use strict';

const R = (() => {
  let ctx, VIEW = { w: 0, h: 0 };
  const cam = { x: 0, y: 0, shake: 0 };

  function init(context) { ctx = context; }
  function setView(w, h) { VIEW.w = w; VIEW.h = h; }
  function toScreen(wx, wy) { return { x: wx - cam.x + VIEW.w / 2, y: wy - cam.y + VIEW.h / 2 }; }
  function toWorld(sx, sy) { return { x: sx + cam.x - VIEW.w / 2, y: sy + cam.y - VIEW.h / 2 }; }
  function onScreen(x, y, pad = 120) { return x > -pad && x < VIEW.w + pad && y > -pad && y < VIEW.h + pad; }

  /* ================= CHÃO ================= */
  function drawGround(G) {
    const bio = biomeAt(G.distance);
    const nextBio = BIOMES[Math.min(BIOMES.length - 1, BIOMES.indexOf(bio) + 1)];
    // transição suave entre biomas nos últimos 120 m
    let g1 = bio.ground, g2 = bio.ground2;
    if (nextBio !== bio) {
      const rest = nextBio.startM - G.distance;
      if (rest < 140) {
        const t = clamp(1 - rest / 140, 0, 1);
        g1 = mixHex(bio.ground, nextBio.ground, t);
        g2 = mixHex(bio.ground2, nextBio.ground2, t);
      }
    }
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);

    const tile = 96;
    const startX = -((cam.x - VIEW.w / 2) % tile);
    const startY = -((cam.y - VIEW.h / 2) % tile);
    const ox = Math.floor((cam.x - VIEW.w / 2) / tile);
    const oy = Math.floor((cam.y - VIEW.h / 2) / tile);

    ctx.fillStyle = g2;
    for (let gx = 0; gx * tile + startX < VIEW.w + tile; gx++)
      for (let gy = 0; gy * tile + startY < VIEW.h + tile; gy++)
        if ((gx + ox + gy + oy) % 2 === 0)
          ctx.fillRect(gx * tile + startX, gy * tile + startY, tile, tile);

    // manchas de textura
    ctx.globalAlpha = 0.42;
    for (let gx = 0; gx * tile + startX < VIEW.w + tile; gx++)
      for (let gy = 0; gy * tile + startY < VIEW.h + tile; gy++) {
        const h = hash2(gx + ox, gy + oy);
        if (h > 0.78) {
          ctx.fillStyle = bio.fog;
          const px = gx * tile + startX + h * tile * 0.6;
          const py = gy * tile + startY + hash2(gy + oy, gx + ox) * tile * 0.6;
          ctx.beginPath(); ctx.ellipse(px, py, 6 + h * 16, 3 + h * 7, h * 3, 0, 6.28); ctx.fill();
        }
      }
    ctx.globalAlpha = 1;
  }

  function mixHex(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
    const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
    const bl = Math.round(lerp(pa & 255, pb & 255, t));
    return `rgb(${r},${g},${bl})`;
  }

  /* ================= DECORAÇÃO ================= */
  function drawDecor(G, layer) {
    const items = World.decorNear(cam.x, cam.y, Math.max(VIEW.w, VIEW.h) * 0.75 + 240);
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      const s = toScreen(it.x, it.y);
      if (!onScreen(s.x, s.y, 160)) continue;
      const isTall = it.tall;
      if (layer === 'back' && isTall) continue;
      if (layer === 'front' && !isTall) continue;
      drawDecorItem(it.kind, s.x, s.y, it.s, it, G.time);
    }
  }

  function shadow(x, y, rx, ry, a = 0.16) {
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.28); ctx.fill();
  }

  function drawDecorItem(kind, x, y, s, it, time) {
    ctx.save(); ctx.translate(x, y);
    const seed = it ? it.seed : 0.5;

    switch (kind) {
      case 'pine': {
        shadow(0, 6 * s, 18 * s, 7 * s);
        ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-3 * s, 2 * s, 6 * s, 12 * s);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i === 0 ? '#264a2b' : (i === 1 ? '#2f5133' : '#37603c');
          ctx.beginPath();
          ctx.moveTo(-17 * s + i * 3 * s, 6 * s - i * 15 * s);
          ctx.lineTo(0, -30 * s - i * 15 * s);
          ctx.lineTo(17 * s - i * 3 * s, 6 * s - i * 15 * s);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.beginPath(); ctx.moveTo(-8 * s, -32 * s); ctx.lineTo(0, -48 * s); ctx.lineTo(8 * s, -32 * s); ctx.closePath(); ctx.fill();
        break;
      }
      case 'tree': {
        shadow(0, 8 * s, 20 * s, 8 * s);
        ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-4 * s, -4 * s, 8 * s, 18 * s);
        ctx.fillStyle = '#2e6b2e'; ctx.beginPath(); ctx.arc(0, -18 * s, 20 * s, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#367a36'; ctx.beginPath();
        ctx.arc(-10 * s, -22 * s, 12 * s, 0, 6.28); ctx.arc(10 * s, -14 * s, 12 * s, 0, 6.28); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.arc(-6 * s, -26 * s, 8 * s, 0, 6.28); ctx.fill();
        break;
      }
      case 'jungle': {
        shadow(0, 8 * s, 22 * s, 8 * s);
        ctx.fillStyle = '#3a2a15'; ctx.fillRect(-5 * s, -6 * s, 10 * s, 20 * s);
        ctx.fillStyle = '#1f6b28'; ctx.beginPath(); ctx.arc(0, -22 * s, 24 * s, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#288a33'; ctx.beginPath();
        ctx.arc(-14 * s, -26 * s, 14 * s, 0, 6.28); ctx.arc(14 * s, -18 * s, 15 * s, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#3aa843';
        for (let i = 0; i < 4; i++) {
          const a = i * 1.6 + seed * 3;
          ctx.beginPath(); ctx.ellipse(Math.cos(a) * 16 * s, -34 * s + Math.sin(a) * 8 * s, 7 * s, 15 * s, a, 0, 6.28); ctx.fill();
        }
        break;
      }
      case 'deadtree': {
        shadow(0, 6 * s, 14 * s, 6 * s);
        ctx.strokeStyle = '#4a3c33'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 12 * s); ctx.lineTo(-2 * s, -26 * s); ctx.stroke();
        ctx.lineWidth = 3 * s;
        ctx.beginPath(); ctx.moveTo(-2 * s, -14 * s); ctx.lineTo(-16 * s, -26 * s);
        ctx.moveTo(-2 * s, -20 * s); ctx.lineTo(14 * s, -32 * s);
        ctx.moveTo(-2 * s, -8 * s); ctx.lineTo(12 * s, -14 * s); ctx.stroke();
        break;
      }
      case 'cactus': {
        shadow(0, 12 * s, 14 * s, 6 * s);
        ctx.fillStyle = '#3f8a4f'; roundRect(-6 * s, -30 * s, 12 * s, 44 * s, 5 * s); ctx.fill();
        roundRect(-20 * s, -30 * s, 10 * s, 24 * s, 4 * s); ctx.fill();
        roundRect(-20 * s, -12 * s, 12 * s, 8 * s, 3 * s); ctx.fill();
        roundRect(12 * s, -24 * s, 9 * s, 22 * s, 4 * s); ctx.fill();
        roundRect(6 * s, -6 * s, 12 * s, 8 * s, 3 * s); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 2 * s, -28 * s); ctx.lineTo(i * 2 * s, 12 * s); ctx.stroke(); }
        break;
      }
      case 'reed': {
        ctx.fillStyle = 'rgba(40,80,90,.35)'; ctx.beginPath(); ctx.ellipse(0, 8 * s, 26 * s, 10 * s, 0, 0, 6.28); ctx.fill();
        const sway = Math.sin(time * 1.6 + seed * 6) * 4 * s;
        ctx.strokeStyle = '#5c7a3a'; ctx.lineWidth = 3 * s;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(i * 10 * s, 10 * s); ctx.lineTo(i * 10 * s + sway, -30 * s); ctx.stroke();
          ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.ellipse(i * 10 * s + sway, -30 * s, 4 * s, 8 * s, 0, 0, 6.28); ctx.fill();
        }
        break;
      }
      case 'fern': {
        ctx.strokeStyle = '#2f7a34'; ctx.lineWidth = 2.5 * s;
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i - 2.5) * 0.35 + Math.sin(time * 1.2 + seed * 5) * 0.05;
          ctx.beginPath(); ctx.moveTo(0, 6 * s); ctx.quadraticCurveTo(Math.cos(a) * 14 * s, -6 * s, Math.cos(a) * 24 * s, Math.sin(a) * 22 * s); ctx.stroke();
        }
        break;
      }
      case 'vine': {
        ctx.strokeStyle = '#2d6b32'; ctx.lineWidth = 3 * s;
        const sw = Math.sin(time * 1.1 + seed * 7) * 6 * s;
        ctx.beginPath(); ctx.moveTo(0, -46 * s); ctx.quadraticCurveTo(sw, -20 * s, 0, 6 * s); ctx.stroke();
        ctx.fillStyle = '#3f9a44';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(sw * (i / 4), -40 * s + i * 12 * s, 5 * s, 3 * s, 0.6, 0, 6.28); ctx.fill(); }
        break;
      }
      case 'bush': case 'bush_snow': {
        shadow(0, 6 * s, 16 * s, 6 * s);
        ctx.fillStyle = kind === 'bush_snow' ? '#4b6b55' : '#2f6b33';
        ctx.beginPath(); ctx.arc(-7 * s, 0, 10 * s, 0, 6.28); ctx.arc(7 * s, 1 * s, 11 * s, 0, 6.28); ctx.arc(0, -6 * s, 12 * s, 0, 6.28); ctx.fill();
        if (kind === 'bush_snow') { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(0, -10 * s, 9 * s, Math.PI, 0); ctx.fill(); }
        break;
      }
      case 'flower': {
        ctx.strokeStyle = '#3f8a44'; ctx.lineWidth = 2 * s;
        ctx.beginPath(); ctx.moveTo(0, 4 * s); ctx.lineTo(0, -10 * s); ctx.stroke();
        const cols = ['#ff6b9d', '#ffd166', '#c77dff', '#ffffff'];
        ctx.fillStyle = cols[Math.floor(seed * 4) % 4];
        for (let i = 0; i < 5; i++) { const a = i * 1.26; ctx.beginPath(); ctx.arc(Math.cos(a) * 4 * s, -12 * s + Math.sin(a) * 4 * s, 3 * s, 0, 6.28); ctx.fill(); }
        ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(0, -12 * s, 2.2 * s, 0, 6.28); ctx.fill();
        break;
      }
      case 'mushroom': {
        ctx.fillStyle = '#e8dcc8'; ctx.fillRect(-2 * s, -8 * s, 4 * s, 10 * s);
        ctx.fillStyle = seed > 0.5 ? '#c0392b' : '#8e44ad';
        ctx.beginPath(); ctx.ellipse(0, -9 * s, 9 * s, 6 * s, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.beginPath(); ctx.arc(-3 * s, -11 * s, 1.6 * s, 0, 6.28); ctx.arc(3 * s, -10 * s, 1.3 * s, 0, 6.28); ctx.fill();
        break;
      }
      case 'water': {
        ctx.fillStyle = 'rgba(40,90,110,.55)';
        ctx.beginPath(); ctx.ellipse(0, 0, 34 * s, 20 * s, seed * 3, 0, 6.28); ctx.fill();
        ctx.strokeStyle = 'rgba(180,230,255,.35)'; ctx.lineWidth = 1.5;
        const ph = time * 1.4 + seed * 6;
        ctx.beginPath(); ctx.ellipse(0, 0, (16 + Math.sin(ph) * 5) * s, (9 + Math.sin(ph) * 3) * s, 0, 0, 6.28); ctx.stroke();
        break;
      }
      case 'rock': {
        shadow(0, 8 * s, 20 * s, 7 * s);
        ctx.fillStyle = '#6b6b73'; ctx.beginPath();
        ctx.moveTo(-20 * s, 10 * s); ctx.lineTo(-13 * s, -14 * s); ctx.lineTo(3 * s, -20 * s);
        ctx.lineTo(18 * s, -6 * s); ctx.lineTo(16 * s, 10 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath();
        ctx.moveTo(-13 * s, -14 * s); ctx.lineTo(3 * s, -20 * s); ctx.lineTo(2 * s, -6 * s); ctx.closePath(); ctx.fill();
        break;
      }
      case 'obsidian': {
        shadow(0, 8 * s, 18 * s, 6 * s);
        ctx.fillStyle = '#17131c'; ctx.beginPath();
        ctx.moveTo(-14 * s, 10 * s); ctx.lineTo(-8 * s, -22 * s); ctx.lineTo(6 * s, -28 * s); ctx.lineTo(16 * s, 10 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(190,120,255,.35)'; ctx.beginPath();
        ctx.moveTo(-6 * s, 8 * s); ctx.lineTo(-2 * s, -20 * s); ctx.lineTo(4 * s, -18 * s); ctx.closePath(); ctx.fill();
        break;
      }
      case 'crystal': {
        const pulse = 0.55 + Math.sin(time * 2.2 + seed * 7) * 0.3;
        shadow(0, 8 * s, 14 * s, 6 * s);
        ctx.fillStyle = `rgba(150,80,255,${0.55 + pulse * 0.3})`;
        ctx.beginPath(); ctx.moveTo(0, -40 * s); ctx.lineTo(11 * s, -6 * s); ctx.lineTo(0, 10 * s); ctx.lineTo(-11 * s, -6 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = `rgba(230,190,255,${pulse})`;
        ctx.beginPath(); ctx.moveTo(0, -36 * s); ctx.lineTo(5 * s, -8 * s); ctx.lineTo(0, 4 * s); ctx.closePath(); ctx.fill();
        break;
      }
      case 'ice': {
        shadow(0, 8 * s, 16 * s, 6 * s);
        ctx.fillStyle = 'rgba(180,225,245,.8)';
        ctx.beginPath(); ctx.moveTo(0, -34 * s); ctx.lineTo(12 * s, 8 * s); ctx.lineTo(-12 * s, 8 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.beginPath(); ctx.moveTo(0, -30 * s); ctx.lineTo(5 * s, 4 * s); ctx.lineTo(-2 * s, 4 * s); ctx.closePath(); ctx.fill();
        break;
      }
      case 'log': {
        shadow(0, 6 * s, 22 * s, 6 * s);
        ctx.save(); ctx.rotate(seed * 1.2);
        ctx.fillStyle = '#5b4028'; roundRect(-24 * s, -8 * s, 48 * s, 16 * s, 8 * s); ctx.fill();
        ctx.fillStyle = '#7a5636'; ctx.beginPath(); ctx.ellipse(24 * s, 0, 5 * s, 8 * s, 0, 0, 6.28); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-18 * s, -2 * s); ctx.lineTo(18 * s, -2 * s); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'stump': {
        shadow(0, 6 * s, 14 * s, 5 * s);
        ctx.fillStyle = '#5b4028'; roundRect(-11 * s, -12 * s, 22 * s, 20 * s, 3 * s); ctx.fill();
        ctx.fillStyle = '#8a6642'; ctx.beginPath(); ctx.ellipse(0, -12 * s, 11 * s, 5 * s, 0, 0, 6.28); ctx.fill();
        ctx.strokeStyle = '#6b4f30'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(0, -12 * s, 6 * s, 2.6 * s, 0, 0, 6.28); ctx.stroke();
        break;
      }
      case 'bones': case 'skull': {
        ctx.fillStyle = '#ddd6c0';
        if (kind === 'skull') {
          ctx.beginPath(); ctx.ellipse(0, 0, 9 * s, 7 * s, seed, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#3a352a';
          ctx.beginPath(); ctx.arc(-3 * s, -1 * s, 2 * s, 0, 6.28); ctx.arc(3 * s, -1 * s, 2 * s, 0, 6.28); ctx.fill();
        } else {
          ctx.save(); ctx.rotate(seed * 3);
          roundRect(-14 * s, -2 * s, 28 * s, 4 * s, 2 * s); ctx.fill();
          ctx.beginPath(); ctx.arc(-14 * s, 0, 3.4 * s, 0, 6.28); ctx.arc(14 * s, 0, 3.4 * s, 0, 6.28); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'bonepile': {
        shadow(0, 8 * s, 20 * s, 7 * s);
        ctx.fillStyle = '#cfc7ae';
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + seed * 4;
          ctx.save(); ctx.rotate(a);
          roundRect(-13 * s, -2.4 * s + i * 1.4 * s, 26 * s, 4.6 * s, 2 * s); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#e8e0c8'; ctx.beginPath(); ctx.ellipse(2 * s, -8 * s, 10 * s, 8 * s, 0.3, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#2a2620'; ctx.beginPath(); ctx.arc(-1 * s, -9 * s, 2.4 * s, 0, 6.28); ctx.arc(6 * s, -8 * s, 2.4 * s, 0, 6.28); ctx.fill();
        break;
      }
      case 'grave': {
        shadow(0, 8 * s, 14 * s, 5 * s);
        ctx.fillStyle = '#7a7a82'; roundRect(-10 * s, -24 * s, 20 * s, 30 * s, 9 * s); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-5 * s, -16 * s, 10 * s, 2.4 * s); ctx.fillRect(-1.5 * s, -20 * s, 3 * s, 10 * s);
        break;
      }
      case 'pillar': {
        shadow(0, 10 * s, 18 * s, 7 * s);
        ctx.fillStyle = '#8a8a92'; ctx.fillRect(-11 * s, -54 * s, 22 * s, 64 * s);
        ctx.fillStyle = '#9a9aa2'; ctx.fillRect(-15 * s, -60 * s, 30 * s, 8 * s); ctx.fillRect(-15 * s, 4 * s, 30 * s, 8 * s);
        ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1.4;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-6 * s + i * 6 * s, -50 * s); ctx.lineTo(-6 * s + i * 6 * s, 2 * s); ctx.stroke(); }
        break;
      }
      case 'ruin': {
        shadow(0, 10 * s, 30 * s, 9 * s);
        ctx.fillStyle = '#6e6e78'; ctx.fillRect(-30 * s, -20 * s, 22 * s, 32 * s); ctx.fillRect(6 * s, -34 * s, 20 * s, 46 * s);
        ctx.fillStyle = '#5c5c66'; ctx.fillRect(-12 * s, 2 * s, 22 * s, 10 * s);
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-26 * s, -12 * s, 8 * s, 8 * s); ctx.fillRect(12 * s, -24 * s, 8 * s, 8 * s);
        break;
      }
      case 'statue': {
        shadow(0, 10 * s, 16 * s, 6 * s);
        ctx.fillStyle = '#77777f'; ctx.fillRect(-14 * s, 2 * s, 28 * s, 10 * s);
        ctx.fillStyle = '#8a8a92';
        ctx.beginPath(); ctx.ellipse(0, -34 * s, 8 * s, 9 * s, 0, 0, 6.28); ctx.fill();
        roundRect(-9 * s, -26 * s, 18 * s, 28 * s, 4 * s); ctx.fill();
        ctx.fillStyle = '#6a6a72'; ctx.fillRect(-16 * s, -22 * s, 7 * s, 18 * s); ctx.fillRect(9 * s, -22 * s, 7 * s, 18 * s);
        ctx.fillStyle = 'rgba(255,60,60,.55)';
        ctx.beginPath(); ctx.arc(-3 * s, -35 * s, 1.8 * s, 0, 6.28); ctx.arc(3 * s, -35 * s, 1.8 * s, 0, 6.28); ctx.fill();
        break;
      }
      case 'idol': {
        shadow(0, 10 * s, 16 * s, 6 * s);
        ctx.fillStyle = '#7a6a3a'; roundRect(-13 * s, -34 * s, 26 * s, 46 * s, 5 * s); ctx.fill();
        ctx.fillStyle = '#c9a227';
        ctx.beginPath(); ctx.moveTo(0, -46 * s); ctx.lineTo(12 * s, -30 * s); ctx.lineTo(-12 * s, -30 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2a2418'; ctx.fillRect(-7 * s, -24 * s, 5 * s, 4 * s); ctx.fillRect(2 * s, -24 * s, 5 * s, 4 * s);
        ctx.fillRect(-5 * s, -14 * s, 10 * s, 3 * s);
        break;
      }
      case 'totem': {
        shadow(0, 8 * s, 12 * s, 5 * s);
        const cols = ['#a5623c', '#8a5a2a', '#6b4a2a'];
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = cols[i]; roundRect(-9 * s, -14 * s - i * 14 * s, 18 * s, 14 * s, 3 * s); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-5 * s, -10 * s - i * 14 * s, 3 * s, 3 * s); ctx.fillRect(2 * s, -10 * s - i * 14 * s, 3 * s, 3 * s);
        }
        break;
      }
      case 'shrine': {
        shadow(0, 8 * s, 16 * s, 6 * s);
        ctx.fillStyle = '#6a6a72'; roundRect(-14 * s, -10 * s, 28 * s, 20 * s, 3 * s); ctx.fill();
        const fl = 0.6 + Math.sin(time * 8 + seed * 5) * 0.4;
        ctx.fillStyle = `rgba(120,200,255,${fl})`;
        ctx.beginPath(); ctx.arc(0, -16 * s, 5 * s + fl * 2 * s, 0, 6.28); ctx.fill();
        break;
      }
      case 'mesa': {
        shadow(0, 16 * s, 46 * s, 12 * s);
        ctx.fillStyle = '#8f5231';
        ctx.beginPath(); ctx.moveTo(-44 * s, 16 * s); ctx.lineTo(-34 * s, -46 * s); ctx.lineTo(30 * s, -52 * s); ctx.lineTo(44 * s, 16 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a5623c'; ctx.beginPath(); ctx.moveTo(-34 * s, -46 * s); ctx.lineTo(30 * s, -52 * s); ctx.lineTo(26 * s, -40 * s); ctx.lineTo(-30 * s, -34 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        for (let i = 0; i < 3; i++) ctx.fillRect(-30 * s + i * 22 * s, -20 * s + i * 6 * s, 40 * s, 4 * s);
        break;
      }
      case 'dune': {
        ctx.fillStyle = 'rgba(255,240,190,.4)';
        ctx.beginPath(); ctx.ellipse(0, 0, 46 * s, 16 * s, seed * 2, 0, 6.28); ctx.fill();
        ctx.strokeStyle = 'rgba(180,140,80,.3)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, -3 * s, 30 * s, 9 * s, seed * 2, 0, 6.28); ctx.stroke();
        break;
      }
      case 'wreck': {
        shadow(0, 10 * s, 28 * s, 9 * s);
        ctx.save(); ctx.rotate((seed - 0.5) * 0.5);
        ctx.fillStyle = '#6a5a4a'; roundRect(-26 * s, -14 * s, 52 * s, 24 * s, 4 * s); ctx.fill();
        ctx.fillStyle = '#3a3028'; roundRect(-14 * s, -24 * s, 26 * s, 14 * s, 3 * s); ctx.fill();
        ctx.fillStyle = '#2a241e'; ctx.beginPath(); ctx.arc(-16 * s, 12 * s, 7 * s, 0, 6.28); ctx.arc(16 * s, 12 * s, 7 * s, 0, 6.28); ctx.fill();
        ctx.fillStyle = 'rgba(120,90,60,.5)'; ctx.fillRect(-24 * s, -10 * s, 14 * s, 6 * s);
        ctx.restore();
        break;
      }
      case 'hut': {
        shadow(0, 12 * s, 26 * s, 9 * s);
        ctx.fillStyle = '#6b5230'; ctx.fillRect(-20 * s, -18 * s, 40 * s, 30 * s);
        ctx.fillStyle = '#4a3a20'; ctx.beginPath(); ctx.moveTo(-26 * s, -18 * s); ctx.lineTo(0, -42 * s); ctx.lineTo(26 * s, -18 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2a2014'; ctx.fillRect(-7 * s, -6 * s, 14 * s, 18 * s);
        break;
      }
      case 'fence': {
        ctx.fillStyle = '#5b4028';
        ctx.fillRect(-3 * s, -22 * s, 6 * s, 32 * s);
        ctx.fillRect(-20 * s, -16 * s, 40 * s, 4 * s);
        ctx.fillRect(-20 * s, -6 * s, 40 * s, 4 * s);
        ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-3 * s, -24 * s, 6 * s, 3 * s);
        break;
      }
      case 'lava': {
        const gl = 0.6 + Math.sin(time * 3 + seed * 8) * 0.35;
        ctx.fillStyle = `rgba(255,90,20,${0.45 + gl * 0.3})`;
        ctx.beginPath(); ctx.ellipse(0, 0, 34 * s, 19 * s, seed * 3, 0, 6.28); ctx.fill();
        ctx.fillStyle = `rgba(255,210,90,${gl})`;
        ctx.beginPath(); ctx.ellipse(0, 0, 18 * s, 9 * s, seed * 3, 0, 6.28); ctx.fill();
        break;
      }
      case 'geyser': {
        shadow(0, 8 * s, 16 * s, 6 * s);
        ctx.fillStyle = '#3a2a24'; ctx.beginPath(); ctx.ellipse(0, 0, 15 * s, 9 * s, 0, 0, 6.28); ctx.fill();
        const t = (time * 0.7 + seed * 3) % 3;
        if (t < 1.1) {
          const hgt = Math.sin((t / 1.1) * Math.PI) * 60 * s;
          ctx.fillStyle = 'rgba(255,120,40,.55)';
          ctx.beginPath(); ctx.moveTo(-7 * s, 0); ctx.lineTo(0, -hgt); ctx.lineTo(7 * s, 0); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'brazier': {
        shadow(0, 8 * s, 12 * s, 5 * s);
        ctx.fillStyle = '#4a4a52'; ctx.fillRect(-3 * s, -8 * s, 6 * s, 18 * s);
        ctx.fillStyle = '#5c5c66'; roundRect(-11 * s, -18 * s, 22 * s, 12 * s, 4 * s); ctx.fill();
        const fl = 0.7 + Math.sin(time * 11 + seed * 9) * 0.3;
        ctx.fillStyle = '#ff8c1a';
        ctx.beginPath(); ctx.moveTo(0, -20 * s - 12 * s * fl); ctx.quadraticCurveTo(9 * s, -14 * s, 0, -8 * s); ctx.quadraticCurveTo(-9 * s, -14 * s, 0, -20 * s - 12 * s * fl); ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.moveTo(0, -18 * s - 7 * s * fl); ctx.quadraticCurveTo(5 * s, -13 * s, 0, -9 * s); ctx.quadraticCurveTo(-5 * s, -13 * s, 0, -18 * s - 7 * s * fl); ctx.fill();
        break;
      }
      case 'spike': {
        shadow(0, 6 * s, 10 * s, 4 * s);
        ctx.fillStyle = '#2a2030';
        ctx.beginPath(); ctx.moveTo(0, -34 * s); ctx.lineTo(8 * s, 8 * s); ctx.lineTo(-8 * s, 8 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(200,60,90,.5)';
        ctx.beginPath(); ctx.moveTo(0, -30 * s); ctx.lineTo(3 * s, 0); ctx.lineTo(-2 * s, 0); ctx.closePath(); ctx.fill();
        break;
      }
      default: {
        shadow(0, 6 * s, 14 * s, 6 * s);
        ctx.fillStyle = '#5a5a5a'; ctx.beginPath(); ctx.arc(0, 0, 12 * s, 0, 6.28); ctx.fill();
      }
    }
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    init, setView, cam, toScreen, toWorld, onScreen,
    drawGround, drawDecor, roundRect, shadow, mixHex, drawDecorItem,
    get ctx() { return ctx; },
    get VIEW() { return VIEW; },
  };
})();
