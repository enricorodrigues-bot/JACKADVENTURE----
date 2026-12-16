/* =====================================================================
   JACK ADVENTURE — RENDERIZAÇÃO 2
   Estruturas (muro + porta), interiores, jogador, feras, boss,
   balas, partículas, clima, luz noturna, bússola.
   ===================================================================== */
'use strict';

const R2 = (() => {
  let ctx;
  function init(c) { ctx = c; }
  const rr = (x, y, w, h, r) => R.roundRect(x, y, w, h, r);

  /* =====================================================================
     ESTRUTURAS
     ===================================================================== */
  function drawStructures(G, layer) {
    const list = World.near(R.cam.x, R.cam.y, Math.max(R.VIEW.w, R.VIEW.h));
    for (const s of list) {
      if (layer === 'floor') drawStructFloor(G, s);
      else drawStructWalls(G, s);
    }
  }

  function drawStructFloor(G, s) {
    const p = R.toScreen(s.x0, s.y0);
    const isShop = s.kind === 'shop';
    ctx.save();
    // piso interno
    ctx.fillStyle = isShop ? '#4a3a2c' : '#3e3327';
    ctx.fillRect(p.x, p.y, s.w, s.h);
    // tábuas
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1;
    for (let i = 1; i < 9; i++) {
      ctx.beginPath(); ctx.moveTo(p.x, p.y + (s.h / 9) * i); ctx.lineTo(p.x + s.w, p.y + (s.h / 9) * i); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(p.x, p.y, s.w, s.h);

    // tapete / marca do checkpoint
    const c = R.toScreen(s.x, s.y);
    if (!isShop) {
      ctx.fillStyle = s.visited ? 'rgba(67,209,122,.16)' : 'rgba(255,183,3,.12)';
      ctx.beginPath(); ctx.arc(c.x, c.y, 74, 0, 6.28); ctx.fill();
      ctx.strokeStyle = s.visited ? 'rgba(67,209,122,.5)' : 'rgba(255,183,3,.4)';
      ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.arc(c.x, c.y, 74, 0, 6.28); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = 'rgba(0,240,255,.08)';
      ctx.fillRect(c.x - 90, c.y - 70, 180, 140);
    }
    ctx.restore();
  }

  function drawStructWalls(G, s) {
    const isShop = s.kind === 'shop';
    const wallCol = isShop ? '#7a5a3a' : '#6b5236';
    const wallTop = isShop ? '#9a7550' : '#8a6a45';
    const T = World.WALL_T;

    ctx.save();
    // sombra projetada
    for (const w of s.walls) {
      const q = R.toScreen(w.x, w.y);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(q.x + 5, q.y + 7, w.w, w.h);
    }
    // muros
    for (const w of s.walls) {
      const q = R.toScreen(w.x, w.y);
      ctx.fillStyle = wallCol; ctx.fillRect(q.x, q.y, w.w, w.h);
      ctx.fillStyle = wallTop; ctx.fillRect(q.x, q.y, w.w, Math.min(6, w.h));
      // textura de tronco/pedra
      ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1;
      if (w.w > w.h) {
        for (let i = 0; i < w.w; i += 26) { ctx.beginPath(); ctx.moveTo(q.x + i, q.y); ctx.lineTo(q.x + i, q.y + w.h); ctx.stroke(); }
      } else {
        for (let i = 0; i < w.h; i += 26) { ctx.beginPath(); ctx.moveTo(q.x, q.y + i); ctx.lineTo(q.x + w.w, q.y + i); ctx.stroke(); }
      }
      ctx.strokeStyle = 'rgba(255,255,255,.10)';
      ctx.strokeRect(q.x + .5, q.y + .5, w.w - 1, w.h - 1);
    }

    // telhado do canto (dá volume)
    const tr = R.toScreen(s.x1 - 92, s.y0 - 6);
    ctx.fillStyle = isShop ? 'rgba(120,60,50,.9)' : 'rgba(90,60,40,.9)';
    ctx.beginPath();
    ctx.moveTo(tr.x, tr.y); ctx.lineTo(tr.x + 92, tr.y - 30); ctx.lineTo(tr.x + 92, tr.y + 8); ctx.lineTo(tr.x, tr.y + 8);
    ctx.closePath(); ctx.fill();

    drawDoor(G, s);
    drawStructProps(G, s);
    drawStructSign(G, s);
    ctx.restore();
  }

  /* ---------- PORTA ---------- */
  function drawDoor(G, s) {
    const d = s.door;
    const hinge = R.toScreen(d.hinge.x, d.hinge.y);
    const ang = -d.anim * (Math.PI * 0.62);   // abre para fora/cima
    const isShop = s.kind === 'shop';

    ctx.save();
    ctx.translate(hinge.x, hinge.y);
    ctx.rotate(ang);
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.fillRect(-d.w / 2 + 4, 6, d.w, d.h);
    // folha da porta
    const grd = ctx.createLinearGradient(-d.w / 2, 0, d.w / 2, d.h);
    grd.addColorStop(0, isShop ? '#8a5a3a' : '#7a5230');
    grd.addColorStop(1, isShop ? '#5c3a24' : '#4e3420');
    ctx.fillStyle = grd;
    rr(-d.w / 2, 0, d.w, d.h, 3); ctx.fill();
    // tábuas verticais + ferragens
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-d.w / 2, (d.h / 4) * i); ctx.lineTo(d.w / 2, (d.h / 4) * i); ctx.stroke(); }
    ctx.fillStyle = '#3a3a42';
    ctx.fillRect(-d.w / 2, d.h * 0.16, d.w, 4);
    ctx.fillRect(-d.w / 2, d.h * 0.76, d.w, 4);
    // maçaneta
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, d.h - 12, 3.6, 0, 6.28); ctx.fill();
    ctx.restore();

    // moldura do vão
    const f = R.toScreen(d.x, d.y);
    ctx.strokeStyle = 'rgba(30,20,12,.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + d.w, f.y);
    ctx.moveTo(f.x, f.y + d.h); ctx.lineTo(f.x + d.w, f.y + d.h); ctx.stroke();

    // aviso de interação
    if (G.doorTarget === s) {
      const c = R.toScreen(d.x + d.w / 2, d.y + d.h / 2);
      const pulse = 0.6 + Math.sin(G.time * 6) * 0.4;
      ctx.save();
      ctx.fillStyle = `rgba(255,183,3,${0.16 + pulse * 0.14})`;
      ctx.beginPath(); ctx.arc(c.x, c.y, 44, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#0d0d10';
      rr(c.x - 62, c.y - 58, 124, 26, 8); ctx.fill();
      ctx.strokeStyle = `rgba(255,183,3,${0.5 + pulse * 0.5})`; ctx.lineWidth = 2;
      rr(c.x - 62, c.y - 58, 124, 26, 8); ctx.stroke();
      ctx.fillStyle = '#ffb703'; ctx.font = 'bold 13px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.fillText((d.open ? '[E] FECHAR' : '[E] ABRIR') + ' PORTA', c.x, c.y - 40);
      ctx.restore();
    }
  }

  /* ---------- MÓVEIS ---------- */
  function drawStructProps(G, s) {
    for (const pr of s.props) {
      const q = R.toScreen(pr.x, pr.y);
      if (!R.onScreen(q.x, q.y, 120)) continue;
      ctx.save(); ctx.translate(q.x, q.y);
      switch (pr.t) {
        case 'fire': {
          const fl = 0.7 + Math.sin(G.time * 11) * 0.3;
          ctx.fillStyle = 'rgba(255,140,26,.18)';
          ctx.beginPath(); ctx.arc(0, 0, 46 + fl * 8, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#3a2a1a';
          for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; ctx.save(); ctx.rotate(a); ctx.fillRect(-13, 6, 26, 5); ctx.restore(); }
          ctx.fillStyle = '#ff8c1a';
          ctx.beginPath(); ctx.moveTo(0, -6 - 14 * fl); ctx.quadraticCurveTo(11, 4, 0, 12); ctx.quadraticCurveTo(-11, 4, 0, -6 - 14 * fl); ctx.fill();
          ctx.fillStyle = '#ffe066';
          ctx.beginPath(); ctx.moveTo(0, -3 - 8 * fl); ctx.quadraticCurveTo(6, 3, 0, 9); ctx.quadraticCurveTo(-6, 3, 0, -3 - 8 * fl); ctx.fill();
          break;
        }
        case 'bed': {
          R.shadow(0, 12, 26, 8, .25);
          ctx.fillStyle = '#5b4028'; rr(-26, -14, 52, 30, 4); ctx.fill();
          ctx.fillStyle = '#8a6a4a'; rr(-23, -11, 46, 24, 3); ctx.fill();
          ctx.fillStyle = '#c8d7e6'; rr(-21, -9, 16, 20, 3); ctx.fill();
          break;
        }
        case 'crate': {
          R.shadow(0, 12, 18, 6, .25);
          ctx.fillStyle = '#7a5a3a'; rr(-16, -16, 32, 30, 3); ctx.fill();
          ctx.strokeStyle = '#4e3420'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(-16, -2); ctx.lineTo(16, -2); ctx.moveTo(-16, -16); ctx.lineTo(16, 14); ctx.stroke();
          break;
        }
        case 'barrel': {
          R.shadow(0, 12, 14, 5, .25);
          ctx.fillStyle = '#6a5238'; rr(-12, -18, 24, 32, 8); ctx.fill();
          ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(12, -8); ctx.moveTo(-12, 4); ctx.lineTo(12, 4); ctx.stroke();
          break;
        }
        case 'flag': {
          ctx.fillStyle = '#4e3420'; ctx.fillRect(-2, -40, 4, 52);
          const w = Math.sin(G.time * 3) * 3;
          ctx.fillStyle = '#ffb703';
          ctx.beginPath(); ctx.moveTo(2, -40); ctx.lineTo(30 + w, -33); ctx.lineTo(2, -24); ctx.closePath(); ctx.fill();
          break;
        }
        case 'counter': {
          R.shadow(0, 22, 40, 9, .3);
          ctx.fillStyle = '#4e3420'; rr(-34, -8, 68, 34, 4); ctx.fill();
          ctx.fillStyle = '#8a6a45'; rr(-38, -14, 76, 10, 3); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(-36, -13, 72, 3);
          break;
        }
        case 'keeper': {
          R.shadow(0, 16, 14, 5, .3);
          ctx.fillStyle = '#3a4a5a'; ctx.beginPath(); ctx.ellipse(0, 2, 13, 15, 0, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#e8c39e'; ctx.beginPath(); ctx.arc(0, -14, 9, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.arc(0, -18, 9.6, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#4a3a2a'; ctx.fillRect(-11, -22, 22, 4);
          ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.arc(-3, -14, 1.4, 0, 6.28); ctx.arc(3, -14, 1.4, 0, 6.28); ctx.fill();
          break;
        }
        case 'rack': {
          ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-26, -6, 52, 6);
          const guns = ['#ffd166', '#00f0ff', '#39ff14', '#ff6b00'];
          for (let i = 0; i < 3; i++) {
            ctx.save(); ctx.translate(-16 + i * 16, -4); ctx.rotate(-0.35);
            ctx.fillStyle = '#2b2b2b'; ctx.fillRect(-3, -18, 6, 22);
            ctx.fillStyle = guns[(i + Math.floor(pr.x)) % 4]; ctx.fillRect(-2, -22, 4, 6);
            ctx.restore();
          }
          break;
        }
        case 'lamp': {
          const fl = 0.75 + Math.sin(G.time * 5) * 0.25;
          ctx.fillStyle = `rgba(255,209,102,${0.12 * fl})`;
          ctx.beginPath(); ctx.arc(0, 0, 54, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#3a3a42'; ctx.fillRect(-2, -6, 4, 16);
          ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, -12, 7, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#5c5c66'; ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(10, -16); ctx.lineTo(0, -26); ctx.closePath(); ctx.fill();
          break;
        }
        case 'sign': {
          ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-2, 0, 4, 30);
          ctx.fillStyle = '#5c3a24'; rr(-30, -26, 60, 26, 4); ctx.fill();
          ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2; rr(-30, -26, 60, 26, 4); ctx.stroke();
          ctx.fillStyle = '#ffb703'; ctx.font = 'bold 11px Trebuchet MS'; ctx.textAlign = 'center';
          ctx.fillText('ARMAS', 0, -9);
          break;
        }
      }
      ctx.restore();
    }
  }

  /* ---------- PLACA EXTERNA ---------- */
  function drawStructSign(G, s) {
    const isShop = s.kind === 'shop';
    const c = R.toScreen(s.x, s.y0 - 34);
    if (!R.onScreen(c.x, c.y, 200)) return;
    const label = isShop ? '⚔ LOJA DE ARMAS' : (s.visited ? '✔ ABRIGO ' + (s.index + 1) : '⌂ ABRIGO ' + (s.index + 1));
    const col = isShop ? '#00f0ff' : (s.visited ? '#43d17a' : '#ffb703');
    ctx.save();
    ctx.font = 'bold 13px Trebuchet MS'; ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(8,10,14,.8)'; rr(c.x - w / 2, c.y - 16, w, 24, 7); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; rr(c.x - w / 2, c.y - 16, w, 24, 7); ctx.stroke();
    ctx.fillStyle = col; ctx.fillText(label, c.x, c.y + 1);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '10px Trebuchet MS';
    ctx.fillText(s.meters + ' m', c.x, c.y + 20);
    ctx.restore();
  }

  /* =====================================================================
     JOGADOR
     ===================================================================== */
  function drawPlayer(G) {
    const p = G.player;
    const s = R.toScreen(p.x, p.y);
    const cloth = clothing();
    ctx.save();
    ctx.translate(s.x, s.y);
    R.shadow(0, p.r * 0.75, p.r * 0.95, p.r * 0.45, .28);
    if (p.dodgeT > 0) {
      ctx.strokeStyle = 'rgba(200,235,255,.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r + 6 + (0.25 - p.dodgeT) * 40, 0, 6.28); ctx.stroke();
    }
    ctx.rotate(p.aim);
    const bob = p.moving ? Math.sin(p.walkPhase) * 2.2 : 0;
    // pernas
    ctx.fillStyle = '#2c2c33';
    ctx.fillRect(-5, -9 + bob, 8, 9);
    ctx.fillRect(-5, 1 - bob, 8, 9);
    // mochila
    ctx.fillStyle = '#4a3a2a';
    rr(-p.r - 4, -8, 9, 16, 3); ctx.fill();
    // corpo
    ctx.fillStyle = cloth.color;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.38)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.arc(-p.r * 0.5, 0, p.r * 0.52, 0, 6.28); ctx.fill();
    // cabeça / gorro
    ctx.fillStyle = '#e8c39e'; ctx.beginPath(); ctx.arc(p.r * 0.34, 0, p.r * 0.5, 0, 6.28); ctx.fill();
    ctx.fillStyle = cloth.color; ctx.beginPath(); ctx.arc(p.r * 0.3, 0, p.r * 0.52, -2.4, 2.4); ctx.fill();
    // arma
    const w = weapon();
    const rec = -p.recoil * 0.18;
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(p.r * 0.4 + rec, -3.5, p.r + 18, 7);
    ctx.fillStyle = '#4a4a4a'; ctx.fillRect(p.r * 0.4 + rec, -2.4, 12, 4.8);
    ctx.fillStyle = w.color; ctx.fillRect(p.r + 15 + rec, -2, 5, 4);
    if (p.muzzle > 0) {
      ctx.fillStyle = `rgba(255,230,140,${p.muzzle * 3})`;
      ctx.beginPath(); ctx.arc(p.r + 22 + rec, 0, 9 + p.muzzle * 30, 0, 6.28); ctx.fill();
    }
    if (p.hurtFlash > 0) {
      ctx.fillStyle = `rgba(230,57,70,${p.hurtFlash})`;
      ctx.beginPath(); ctx.arc(0, 0, p.r + 3, 0, 6.28); ctx.fill();
    }
    if (p.invuln > 0 && Math.sin(G.time * 30) > 0) {
      ctx.strokeStyle = 'rgba(120,220,255,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r + 5, 0, 6.28); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText('JACK', s.x, s.y - p.r - 12);
  }

  /* =====================================================================
     FERAS
     ===================================================================== */
  function drawEnemy(G, e) {
    const s = R.toScreen(e.x, e.y);
    if (!R.onScreen(s.x, s.y, 140)) return;
    const d = e.def;
    ctx.save(); ctx.translate(s.x, s.y);

    if (e.flying) R.shadow(0, e.r * 1.5, e.r * 0.85, e.r * 0.3, .22);
    else R.shadow(0, e.r * 0.62, e.r * 1.05, e.r * 0.42, .28);

    if (d.ghost) ctx.globalAlpha = 0.62 + Math.sin(G.time * 3 + e.walk) * 0.16;
    const hoverY = e.flying ? Math.sin(G.time * 5 + e.walk) * 4 : 0;
    ctx.translate(0, hoverY);
    ctx.rotate(e.dir);

    const bob = Math.sin(e.walk) * 2.2;
    const bodyCol = e.hurt > 0 ? '#fff' : d.body;

    // aura do boss
    if (d.boss) {
      const pulse = 0.5 + Math.sin(G.time * 3) * 0.3;
      ctx.fillStyle = `rgba(255,40,40,${0.10 + pulse * 0.10})`;
      ctx.beginPath(); ctx.arc(0, 0, e.r * 1.9, 0, 6.28); ctx.fill();
    }
    // patas
    ctx.fillStyle = d.accent;
    ctx.fillRect(-e.r * .62, -e.r * .62 - bob, e.r * .36, e.r * .52);
    ctx.fillRect(-e.r * .62, e.r * .2 + bob, e.r * .36, e.r * .52);
    ctx.fillRect(e.r * .38, -e.r * .62 + bob, e.r * .36, e.r * .52);
    ctx.fillRect(e.r * .38, e.r * .2 - bob, e.r * .36, e.r * .52);
    // corpo
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.26, e.r * .86, 0, 0, 6.28); ctx.fill();
    if (d.chitin) {
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.6;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * e.r * .35, 0, e.r * .2, e.r * .7, 0, 0, 6.28); ctx.stroke(); }
    }
    if (d.skeleton) {
      ctx.strokeStyle = 'rgba(60,55,45,.7)'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * e.r * .3, -e.r * .7); ctx.lineTo(i * e.r * .3, e.r * .7); ctx.stroke(); }
    }
    // cabeça
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.arc(e.r * 1.02, 0, e.r * .63, 0, 6.28); ctx.fill();

    if (d.ears) { ctx.fillStyle = d.accent; ctx.beginPath(); ctx.arc(e.r * 1.06, -e.r * .46, e.r * .23, 0, 6.28); ctx.arc(e.r * 1.06, e.r * .46, e.r * .23, 0, 6.28); ctx.fill(); }
    if (d.horns) {
      ctx.strokeStyle = '#f2e9d0'; ctx.lineWidth = 3.4 * (e.r / 20);
      ctx.beginPath(); ctx.moveTo(e.r * .95, -e.r * .5); ctx.quadraticCurveTo(e.r * 1.5, -e.r * 1.1, e.r * .8, -e.r * 1.2);
      ctx.moveTo(e.r * .95, e.r * .5); ctx.quadraticCurveTo(e.r * 1.5, e.r * 1.1, e.r * .8, e.r * 1.2); ctx.stroke();
    }
    if (d.antlers) {
      ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3 * (e.r / 20);
      for (const sgn of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(e.r * .9, sgn * e.r * .4); ctx.lineTo(e.r * 1.5, sgn * e.r * 1.3);
        ctx.moveTo(e.r * 1.15, sgn * e.r * .75); ctx.lineTo(e.r * 1.7, sgn * e.r * .7);
        ctx.moveTo(e.r * 1.3, sgn * e.r * 1.0); ctx.lineTo(e.r * 1.35, sgn * e.r * 1.7); ctx.stroke();
      }
    }
    if (d.mane) { ctx.strokeStyle = d.accent; ctx.lineWidth = 3.5 * (e.r / 20); ctx.beginPath(); ctx.arc(e.r * .95, 0, e.r * .82, 0, 6.28); ctx.stroke(); }
    if (d.tusk) { ctx.fillStyle = '#f2e9d0'; ctx.beginPath(); ctx.arc(e.r * 1.5, -e.r * .22, e.r * .13, 0, 6.28); ctx.arc(e.r * 1.5, e.r * .22, e.r * .13, 0, 6.28); ctx.fill(); }
    if (d.beak) { ctx.fillStyle = '#e8a13a'; ctx.beginPath(); ctx.moveTo(e.r * 1.6, 0); ctx.lineTo(e.r * 1.1, -e.r * .22); ctx.lineTo(e.r * 1.1, e.r * .22); ctx.closePath(); ctx.fill(); }
    if (d.spots) { ctx.fillStyle = d.accent; for (let i = 0; i < 5; i++) { const a = i * 1.2 + e.walk * .02; ctx.beginPath(); ctx.arc(Math.cos(a) * e.r * .6, Math.sin(a) * e.r * .5, e.r * .14, 0, 6.28); ctx.fill(); } }
    if (d.snake) { ctx.fillStyle = bodyCol; for (let i = 1; i <= 4; i++) { const wig = Math.sin(e.walk * 2 - i * .8) * e.r * .3; ctx.beginPath(); ctx.arc(-e.r * i * .7, wig, e.r * (.8 - i * .12), 0, 6.28); ctx.fill(); } }
    if (d.venom) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(e.r * 1.45, -e.r * .12, 1.8, 0, 6.28); ctx.arc(e.r * 1.45, e.r * .12, 1.8, 0, 6.28); ctx.fill(); }
    if (d.scorpion) {
      ctx.strokeStyle = d.accent; ctx.lineWidth = 4;
      const cur = Math.sin(e.walk) * e.r * .2;
      ctx.beginPath(); ctx.moveTo(-e.r, 0); ctx.quadraticCurveTo(-e.r * 1.8, -e.r * 1.2 + cur, -e.r * .6, -e.r * 1.6 + cur); ctx.stroke();
      ctx.fillStyle = d.accent; ctx.beginPath(); ctx.arc(-e.r * .6, -e.r * 1.6 + cur, e.r * .22, 0, 6.28); ctx.fill();
      ctx.strokeStyle = d.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(e.r * .9, -e.r * .5); ctx.lineTo(e.r * 1.7, -e.r * .9);
      ctx.moveTo(e.r * .9, e.r * .5); ctx.lineTo(e.r * 1.7, e.r * .9); ctx.stroke();
    }
    if (d.croc) {
      ctx.fillStyle = bodyCol; ctx.fillRect(e.r, -e.r * .3, e.r * .95, e.r * .6);
      ctx.fillStyle = '#f2e9d0';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(e.r * (1.1 + i * .2), -e.r * .3); ctx.lineTo(e.r * (1.2 + i * .2), -e.r * .12); ctx.lineTo(e.r * (1.3 + i * .2), -e.r * .3); ctx.fill(); }
      ctx.fillStyle = d.accent;
      const tw = Math.sin(e.walk) * e.r * .35;
      ctx.beginPath(); ctx.moveTo(-e.r * 1.2, 0); ctx.lineTo(-e.r * 2.3, -e.r * .3 + tw); ctx.lineTo(-e.r * 2.3, e.r * .3 + tw); ctx.fill();
    }
    if (d.toad) {
      ctx.fillStyle = d.accent; ctx.beginPath(); ctx.arc(e.r * 1.15, -e.r * .42, e.r * .24, 0, 6.28); ctx.arc(e.r * 1.15, e.r * .42, e.r * .24, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#c8ff6a'; ctx.beginPath(); ctx.arc(e.r * 1.2, -e.r * .42, e.r * .11, 0, 6.28); ctx.arc(e.r * 1.2, e.r * .42, e.r * .11, 0, 6.28); ctx.fill();
    }
    if (d.wings) {
      const f = Math.sin(G.time * 20 + e.walk) * e.r * .55;
      ctx.fillStyle = d.ghost ? 'rgba(180,220,255,.35)' : 'rgba(0,0,0,.42)';
      ctx.beginPath();
      ctx.ellipse(-e.r * .2, -e.r * .95 - f, e.r * .95, e.r * .42, -.5, 0, 6.28);
      ctx.ellipse(-e.r * .2, e.r * .95 + f, e.r * .95, e.r * .42, .5, 0, 6.28);
      ctx.fill();
    }
    if (d.ape) {
      ctx.fillStyle = d.accent;
      const sw = Math.sin(e.walk) * e.r * .2;
      ctx.beginPath();
      ctx.ellipse(e.r * .35, -e.r * 1.05 + sw, e.r * .32, e.r * .62, 0, 0, 6.28);
      ctx.ellipse(e.r * .35, e.r * 1.05 - sw, e.r * .32, e.r * .62, 0, 0, 6.28);
      ctx.fill();
      ctx.fillStyle = '#e8c39e';
      ctx.beginPath(); ctx.ellipse(e.r * 1.22, 0, e.r * .3, e.r * .34, 0, 0, 6.28); ctx.fill();
    } else if (d.arms) {
      ctx.fillStyle = d.accent;
      ctx.beginPath(); ctx.ellipse(e.r * .3, -e.r, e.r * .3, e.r * .56, 0, 0, 6.28); ctx.ellipse(e.r * .3, e.r, e.r * .3, e.r * .56, 0, 0, 6.28); ctx.fill();
    }
    if (d.spider) {
      ctx.strokeStyle = d.accent; ctx.lineWidth = 2.6 * (e.r / 20);
      for (let i = 0; i < 4; i++) {
        const yo = (i - 1.5) * e.r * .4;
        const kick = Math.sin(e.walk * 2 + i) * e.r * .25;
        ctx.beginPath(); ctx.moveTo(0, yo); ctx.lineTo(e.r * 1.3, yo - e.r * .8 + kick);
        ctx.moveTo(0, yo); ctx.lineTo(-e.r * 1.3, yo - e.r * .8 - kick); ctx.stroke();
      }
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath(); ctx.arc(e.r * .9, -e.r * .2, 2.2, 0, 6.28); ctx.arc(e.r * .9, e.r * .2, 2.2, 0, 6.28); ctx.fill();
    }
    if (d.reaper) {
      ctx.fillStyle = 'rgba(20,10,30,.85)';
      ctx.beginPath();
      ctx.moveTo(e.r * .6, -e.r * .9); ctx.quadraticCurveTo(-e.r * 1.9, -e.r * 1.5, -e.r * 1.5, 0);
      ctx.quadraticCurveTo(-e.r * 1.9, e.r * 1.5, e.r * .6, e.r * .9); ctx.fill();
      ctx.strokeStyle = '#c8c2b0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(e.r * .4, -e.r * 1.1); ctx.lineTo(e.r * .4, e.r * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.r * .4, -e.r * 1.1); ctx.quadraticCurveTo(e.r * 1.7, -e.r * 1.5, e.r * 1.5, -e.r * .5); ctx.stroke();
      ctx.fillStyle = '#b07dff';
      ctx.beginPath(); ctx.arc(e.r * 1.15, -e.r * .2, 3, 0, 6.28); ctx.arc(e.r * 1.15, e.r * .2, 3, 0, 6.28); ctx.fill();
    }
    if (d.ember) {
      ctx.fillStyle = 'rgba(255,140,26,.85)';
      for (let i = 0; i < 4; i++) {
        const a = G.time * 4 + i * 1.7 + e.walk;
        const rise = ((G.time * 34 + i * 22) % 34);
        ctx.beginPath(); ctx.arc(Math.cos(a) * e.r * .6, -e.r * .9 - rise, 2 + Math.random() * 1.6, 0, 6.28); ctx.fill();
      }
    }
    if (d.golem) {
      ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 3;
      ctx.globalAlpha *= (0.6 + Math.sin(G.time * 5) * 0.3);
      ctx.beginPath();
      ctx.moveTo(-e.r * .6, -e.r * .4); ctx.lineTo(0, 0); ctx.lineTo(-e.r * .3, e.r * .5);
      ctx.moveTo(e.r * .5, -e.r * .3); ctx.lineTo(0, 0); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // olhos
    ctx.fillStyle = d.boss ? '#ff2b2b' : (!G.isDay || d.ghost ? '#ffdf5a' : '#141414');
    const eo = d.ape ? 1.18 : 1.3;
    ctx.beginPath(); ctx.arc(e.r * eo, -e.r * .18, e.r * .12 + 1, 0, 6.28); ctx.arc(e.r * eo, e.r * .18, e.r * .12 + 1, 0, 6.28); ctx.fill();
    if (e.windup > 0) {
      ctx.strokeStyle = 'rgba(255,80,80,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, e.r * 1.5, 0, 6.28); ctx.stroke();
    }
    ctx.restore();

    // barra de vida + nome
    const isBoss = d.boss;
    if (!isBoss) {
      const bw = Math.max(e.r * 2.4, 34), hpr = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(s.x - bw / 2, s.y - e.r - 15, bw, 5);
      ctx.fillStyle = hpr > .5 ? '#43d17a' : (hpr > .25 ? '#ffb703' : '#e63946');
      ctx.fillRect(s.x - bw / 2, s.y - e.r - 15, bw * hpr, 5);
      ctx.fillStyle = '#fff'; ctx.font = '9px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.fillText(d.name, s.x, s.y - e.r - 19);
    }
  }

  /* =====================================================================
     BALAS / PARTÍCULAS / MOEDAS
     ===================================================================== */
  function drawBullets(G) {
    for (const b of G.bullets) {
      const s = R.toScreen(b.x, b.y);
      if (!R.onScreen(s.x, s.y, 60)) continue;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = b.glow || 'rgba(255,220,120,.5)';
      ctx.fillRect(-18, -2.6, 18, 5.2);
      ctx.shadowColor = b.color; ctx.shadowBlur = 10;
      ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 6.28); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, b.r * .45, 0, 6.28); ctx.fill();
      ctx.restore();
    }
    for (const b of G.eBullets) {
      const s = R.toScreen(b.x, b.y);
      if (!R.onScreen(s.x, s.y, 60)) continue;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(b.spin);
      ctx.shadowColor = b.color; ctx.shadowBlur = 12;
      if (b.kind === 'rock' || b.kind === 'coco') {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(-b.r, 0); ctx.lineTo(-b.r * .4, -b.r); ctx.lineTo(b.r * .7, -b.r * .6);
        ctx.lineTo(b.r, b.r * .3); ctx.lineTo(0, b.r); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = b.glow; ctx.beginPath(); ctx.arc(0, 0, b.r * 1.7, 0, 6.28); ctx.fill();
        ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 6.28); ctx.fill();
      }
      ctx.shadowBlur = 0; ctx.restore();
    }
  }

  function drawParticles(G) {
    for (const pt of G.particles) {
      const s = R.toScreen(pt.x, pt.y);
      ctx.globalAlpha = clamp(pt.life * 2.2, 0, 1);
      ctx.fillStyle = pt.color;
      if (pt.ring) {
        ctx.strokeStyle = pt.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(s.x, s.y, pt.r, 0, 6.28); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(s.x, s.y, pt.r, 0, 6.28); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const t of G.floatTexts) {
      const s = R.toScreen(t.x, t.y);
      ctx.globalAlpha = clamp(t.life, 0, 1);
      ctx.fillStyle = t.color; ctx.font = 'bold ' + (t.size || 13) + 'px Trebuchet MS'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 3;
      ctx.strokeText(t.text, s.x, s.y); ctx.fillText(t.text, s.x, s.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawPickups(G) {
    for (const c of G.pickups) {
      const s = R.toScreen(c.x, c.y);
      if (!R.onScreen(s.x, s.y, 60)) continue;
      const yo = Math.sin(c.bob) * 3;
      ctx.save(); ctx.translate(s.x, s.y + yo);
      ctx.globalAlpha = clamp(c.life, 0, 1);
      R.shadow(0, 10, 7, 3, .3);
      ctx.fillStyle = '#fb8500'; ctx.beginPath(); ctx.arc(0, 0, c.r, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, c.r - 3, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#b35c00'; ctx.font = 'bold 9px Trebuchet MS'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, .5);
      ctx.restore();
    }
    ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
  }

  /* =====================================================================
     CLIMA / LUZ
     ===================================================================== */
  function drawWeather(G) {
    const bio = biomeAt(G.distance);
    const t = G.time;
    ctx.save();
    switch (bio.weather) {
      case 'snow':
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        for (let i = 0; i < 90; i++) {
          const sx = (hash2(i, 1) * R.VIEW.w + t * 22 * (0.4 + hash2(i, 3))) % R.VIEW.w;
          const sy = (hash2(i, 2) * R.VIEW.h + t * 62 * (0.5 + hash2(i, 4))) % R.VIEW.h;
          ctx.beginPath(); ctx.arc(sx, sy, 1 + hash2(i, 5) * 2.2, 0, 6.28); ctx.fill();
        }
        break;
      case 'leaf':
        for (let i = 0; i < 26; i++) {
          const sx = (hash2(i, 1) * R.VIEW.w + t * 46) % R.VIEW.w;
          const sy = (hash2(i, 2) * R.VIEW.h + t * 34 + Math.sin(t + i) * 20) % R.VIEW.h;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(200,160,60,.7)' : 'rgba(120,170,80,.6)';
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 2 + i);
          ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.4, 0, 0, 6.28); ctx.fill(); ctx.restore();
        }
        break;
      case 'sand':
        ctx.strokeStyle = 'rgba(230,200,140,.32)'; ctx.lineWidth = 2;
        for (let i = 0; i < 40; i++) {
          const sx = (hash2(i, 1) * R.VIEW.w + t * 340) % (R.VIEW.w + 200) - 100;
          const sy = (hash2(i, 2) * R.VIEW.h + Math.sin(t * 2 + i) * 14) % R.VIEW.h;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 34, sy + 4); ctx.stroke();
        }
        break;
      case 'mist':
        for (let i = 0; i < 8; i++) {
          const sx = (hash2(i, 1) * (R.VIEW.w + 400) + t * 16) % (R.VIEW.w + 400) - 200;
          const sy = hash2(i, 2) * R.VIEW.h;
          const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 200);
          g.addColorStop(0, 'rgba(170,190,170,.16)');
          g.addColorStop(1, 'rgba(170,190,170,0)');
          ctx.fillStyle = g; ctx.fillRect(sx - 200, sy - 200, 400, 400);
        }
        break;
      case 'rain':
        ctx.strokeStyle = 'rgba(160,200,230,.45)'; ctx.lineWidth = 1.6;
        for (let i = 0; i < 110; i++) {
          const sx = (hash2(i, 1) * R.VIEW.w + t * 120) % R.VIEW.w;
          const sy = (hash2(i, 2) * R.VIEW.h + t * 900) % R.VIEW.h;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 5, sy + 18); ctx.stroke();
        }
        break;
      case 'ember':
        for (let i = 0; i < 55; i++) {
          const sx = (hash2(i, 1) * R.VIEW.w + Math.sin(t + i) * 26) % R.VIEW.w;
          const sy = (hash2(i, 2) * R.VIEW.h - t * 70) % R.VIEW.h;
          const yy = sy < 0 ? sy + R.VIEW.h : sy;
          ctx.fillStyle = `rgba(255,${120 + Math.floor(hash2(i, 6) * 100)},40,${.5 + hash2(i, 7) * .5})`;
          ctx.beginPath(); ctx.arc(sx, yy, 1.2 + hash2(i, 5) * 2, 0, 6.28); ctx.fill();
        }
        break;
      case 'void':
        for (let i = 0; i < 40; i++) {
          const sx = (hash2(i, 1) * R.VIEW.w + Math.sin(t * .6 + i) * 40) % R.VIEW.w;
          const sy = (hash2(i, 2) * R.VIEW.h - t * 26) % R.VIEW.h;
          const yy = sy < 0 ? sy + R.VIEW.h : sy;
          ctx.fillStyle = `rgba(180,110,255,${.25 + Math.sin(t * 2 + i) * .25})`;
          ctx.beginPath(); ctx.arc(sx, yy, 1.6 + hash2(i, 5) * 2.6, 0, 6.28); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(140,60,220,.10)'; ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const yy = (hash2(i, 9) * R.VIEW.h + t * 10) % R.VIEW.h;
          ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(R.VIEW.w, yy + 30); ctx.stroke();
        }
        break;
    }
    ctx.restore();
  }

  function drawLight(G) {
    const bio = biomeAt(G.distance);
    const seg = G.isDay ? CONFIG.DAY_SECS : CONFIG.NIGHT_SECS;
    const t = G.clock / seg;
    let dark = G.isDay ? (0.04 + Math.max(0, t - 0.72) * 0.9) : (0.62 - Math.abs(t - .5) * 0.22);
    if (bio.id === 'abyss') dark = Math.max(dark, 0.55);
    if (bio.id === 'ruins') dark = Math.max(dark, 0.3);
    dark = clamp(dark, 0, 0.8);

    const p = R.toScreen(G.player.x, G.player.y);
    if (dark > 0.03) {
      const g = ctx.createRadialGradient(p.x, p.y, 70, p.x, p.y, R.VIEW.w * 0.56);
      const tint = bio.id === 'abyss' ? '20,4,30' : (G.isDay ? '20,25,45' : '5,8,25');
      g.addColorStop(0, `rgba(${tint},0)`);
      g.addColorStop(0.42, `rgba(${tint},${dark * .5})`);
      g.addColorStop(1, `rgba(${tint},${dark})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, R.VIEW.w, R.VIEW.h);
    }
    // vinheta de vida baixa
    const hpr = G.player.hp / G.player.maxHp;
    if (hpr < 0.34) {
      const a = (0.34 - hpr) * 1.5;
      const g2 = ctx.createRadialGradient(R.VIEW.w / 2, R.VIEW.h / 2, R.VIEW.h * 0.28, R.VIEW.w / 2, R.VIEW.h / 2, R.VIEW.h * 0.75);
      g2.addColorStop(0, 'rgba(140,0,10,0)');
      g2.addColorStop(1, `rgba(140,0,10,${a * (0.6 + Math.sin(G.time * 4) * 0.2)})`);
      ctx.fillStyle = g2; ctx.fillRect(0, 0, R.VIEW.w, R.VIEW.h);
    }
  }

  /* ---------- BÚSSOLA ---------- */
  function drawCompass(G) {
    const target = G.compass;
    if (!target) return;
    const p = G.player;
    const s = R.toScreen(target.x, target.y);
    if (s.x > 60 && s.x < R.VIEW.w - 60 && s.y > 120 && s.y < R.VIEW.h - 60) return;
    const ang = Math.atan2(target.y - p.y, target.x - p.x);
    const d = Math.hypot(target.x - p.x, target.y - p.y);
    const cx = R.VIEW.w / 2, cy = R.VIEW.h / 2;
    const rad = Math.min(R.VIEW.w, R.VIEW.h) * 0.36;
    const ex = cx + Math.cos(ang) * rad, ey = cy + Math.sin(ang) * rad;
    const col = target.kind === 'shop' ? '#00f0ff' : '#ffb703';
    ctx.save();
    ctx.translate(ex, ey); ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-9, -10); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = col; ctx.font = 'bold 11px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText((target.kind === 'shop' ? 'LOJA ' : 'ABRIGO ') + Math.floor(d / CONFIG.PX_PER_M) + 'm', ex, ey - 18);
  }

  function drawBossBar(G, boss) {
    const w = Math.min(620, R.VIEW.w - 80), h = 22;
    const x = (R.VIEW.w - w) / 2, y = R.VIEW.h - 76;
    const pct = clamp(boss.hp / boss.maxHp, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.65)'; rr(x - 4, y - 4, w + 8, h + 8, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x, y, w, h);
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, '#8a0010'); g.addColorStop(.5, '#ff2b2b'); g.addColorStop(1, '#ff7b1a');
    ctx.fillStyle = g; ctx.fillRect(x, y, w * pct, h);
    for (let i = 1; i < 3; i++) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x + (w / 3) * i, y, 3, h); }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText(boss.def.name + '  ·  FASE ' + boss.phase, R.VIEW.w / 2, y - 10);
    ctx.font = 'bold 12px Trebuchet MS';
    ctx.fillText(Math.ceil(boss.hp) + ' / ' + boss.maxHp, R.VIEW.w / 2, y + 16);
    ctx.restore();
  }

  function drawCrosshair(G, mx, my) {
    const w = weapon();
    const spread = w.spread * 220 + 8;
    ctx.save();
    ctx.strokeStyle = G.player.ammo > 0 ? 'rgba(255,255,255,.85)' : 'rgba(255,90,95,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, spread, 0, 6.28); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - spread - 6, my); ctx.lineTo(mx - spread + 3, my);
    ctx.moveTo(mx + spread - 3, my); ctx.lineTo(mx + spread + 6, my);
    ctx.moveTo(mx, my - spread - 6); ctx.lineTo(mx, my - spread + 3);
    ctx.moveTo(mx, my + spread - 3); ctx.lineTo(mx, my + spread + 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, 6.28); ctx.fill();
    ctx.restore();
  }

  return {
    init, drawStructures, drawPlayer, drawEnemy, drawBullets,
    drawParticles, drawPickups, drawWeather, drawLight, drawCompass,
    drawBossBar, drawCrosshair,
  };
})();
