"use strict";
// =====================================================================
//  Rendering: camera, sky, world, entities, lighting, HUD, minimap
// =====================================================================
const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const VIEW = { P: 32, dpr: 1, cw: 0, ch: 0, tw: 0, th: 0, u: 1 };
const FONT = 'Fredoka, Nunito, "Segoe UI", system-ui, sans-serif';
let ZOOM = (() => { try { return clamp(+localStorage.getItem('chasesCrafting.zoom') || 1, .5, 2.2); } catch (e) { return 1; } })();
let lastZoomT = 0, zoomShowT = 0;
function computeScale() {
  const base = clamp(Math.min(VIEW.cw / 44, VIEW.ch / 24), 22, 56);
  const P = Math.max(8, Math.round(clamp(base * ZOOM, 12, 110) * VIEW.dpr));
  if (P !== VIEW.P) lastZoomT = performance.now();
  VIEW.P = P; VIEW.tw = canvas.width / P; VIEW.th = canvas.height / P;
}
function setupView(force) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), cw = innerWidth, ch = innerHeight;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  Object.assign(VIEW, { dpr, cw, ch, u: clamp(Math.min(cw / 1280, ch / 720), .72, 1.25) });
  computeScale();
  if (force && G && G.world) chunks.reset(G.world, VIEW.P);
  ctx.imageSmoothingEnabled = true;
}
function setZoom(z) {
  z = clamp(z, .5, 2.2); if (Math.abs(z - ZOOM) < 1e-4) return;
  const otw = VIEW.tw, oth = VIEW.th;
  ZOOM = z; computeScale(); zoomShowT = 1.3;
  if (G && G.cam && !G.isTitle) { G.cam.x += (otw - VIEW.tw) / 2; G.cam.y += (oth - VIEW.th) / 2; }
  clearTimeout(setZoom.t); setZoom.t = setTimeout(() => { try { localStorage.setItem('chasesCrafting.zoom', String(ZOOM)); } catch (e) { } }, 400);
}
window.addEventListener('resize', () => setupView(false));

// ---------------------------------------------------------------------
//  Sky
// ---------------------------------------------------------------------
const STARS = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random() * .75, r: Math.random() * 1.3 + .4, tw: Math.random() * TAU }));
const SKYCLOUDS = Array.from({ length: 12 }, (_, i) => ({ x: Math.random(), y: .06 + Math.random() * .28, s: .6 + Math.random() * .8, sp: .4 + Math.random() * .6 }));
const C_DAYT = [88, 160, 255], C_DAYB = [196, 230, 255], C_NIGHTT = [5, 8, 24], C_NIGHTB = [22, 32, 70], C_SETT = [74, 82, 170], C_SETB = [255, 158, 104];
let skyClock = 0;
function drawSky(c, scene, camX, camY) {
  const W = canvas.width, H = canvas.height, P = VIEW.P, dpr = VIEW.dpr, w = scene.world;
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (w.kind === 'end') {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#05020c'); g.addColorStop(1, '#1a0b2e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (const [fx, fy, r, col] of [[.25, .3, .5, 'rgba(126,34,206,.22)'], [.75, .55, .6, 'rgba(14,116,144,.16)'], [.55, .15, .35, 'rgba(219,39,119,.12)']]) {
      const x = fx * W - camX * P * .05, y = fy * H - camY * P * .03; const rg = c.createRadialGradient(x, y, 0, x, y, r * W); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(0, 0, W, H);
    }
    for (const s of STARS) { c.globalAlpha = .5 + Math.sin(skyClock * 2 + s.tw) * .35; c.fillStyle = '#e9d5ff'; c.beginPath(); c.arc(((s.x * W - camX * P * .03) % W + W) % W, s.y * H / .75 * .95, s.r * dpr, 0, TAU); c.fill(); }
    c.globalAlpha = 1; return;
  }
  const t = scene.time, dl = scene.daylight, dn = clamp((dl - .2) / .8, 0, 1);
  let set = 0;
  if (t > .48 && t < .66) set = 1 - Math.abs(t - .57) / .09; else if (t > .92 || t < .1) { const tt = t > .5 ? t - 1 : t; set = 1 - Math.abs(tt - .01) / .09; }
  set = clamp(set, 0, 1) * .85;
  let top = mixArr(C_NIGHTT, C_DAYT, dn), bot = mixArr(C_NIGHTB, C_DAYB, dn);
  top = mixArr(top, C_SETT, set * .6); bot = mixArr(bot, C_SETB, set);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgbS(top)); g.addColorStop(1, rgbS(bot)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // stars
  const sa = clamp((.62 - dl) / .4, 0, 1);
  if (sa > 0) { c.fillStyle = '#ffffff'; for (const s of STARS) { c.globalAlpha = sa * (.55 + Math.sin(skyClock * 2.2 + s.tw) * .35); c.beginPath(); c.arc(((s.x * W - camX * P * .02) % W + W) % W, s.y * H, s.r * dpr, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  // sun & moon
  const R = Math.min(W, H) * .045;
  if (t < .62) {
    const sp = t / .6, x = W * (.06 + .88 * sp), y = H * .82 - Math.sin(sp * Math.PI) * H * .66;
    const rg = c.createRadialGradient(x, y, 0, x, y, R * 4); rg.addColorStop(0, `rgba(255,236,170,${.55 + set * .3})`); rg.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = rg; c.fillRect(x - R * 4, y - R * 4, R * 8, R * 8);
    c.fillStyle = set > .3 ? '#ffd39a' : '#fff6cf'; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
  }
  if (t > .55 || t < .02) {
    const mt = t > .5 ? (t - .55) / .45 : (t + .45) / .45, x = W * (.06 + .88 * mt), y = H * .82 - Math.sin(mt * Math.PI) * H * .62;
    const rg = c.createRadialGradient(x, y, 0, x, y, R * 3); rg.addColorStop(0, 'rgba(200,215,255,.35)'); rg.addColorStop(1, 'rgba(200,215,255,0)'); c.fillStyle = rg; c.fillRect(x - R * 3, y - R * 3, R * 6, R * 6);
    c.fillStyle = '#eef2fb'; c.beginPath(); c.arc(x, y, R * .85, 0, TAU); c.fill();
    c.fillStyle = 'rgba(160,170,200,.5)'; c.beginPath(); c.arc(x - R * .25, y - R * .15, R * .18, 0, TAU); c.arc(x + R * .28, y + R * .25, R * .13, 0, TAU); c.fill();
  }
  // parallax hills
  const sea = (w.sea || 64);
  const seaY = (sea - camY) * P;
  const layers = [[.12, .42, '#a9c4e6', '#18223e', .16, 77], [.3, .62, '#86b48a', '#132420', .12, 33]];
  for (const [px, py, dc, nc, amp, sd] of layers) {
    const base = H * .5 + (seaY - H * .5) * py + H * .06;
    if (base - H * amp * 1.2 > H) continue;
    let col = mixHex(nc, dc, dn); if (set > 0) col = rgbS(mixArr(hexRgb(nc).map((v, i) => lerp(v, hexRgb(dc)[i], dn)), [255, 150, 110], set * .18));
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    const step = 6 * dpr;
    for (let x = 0; x <= W + step; x += step) { const wx = (x + camX * P * px) / (P * 7); const hgt = (fbm1(wx, sd, 3) * .5 + .55) * H * amp; c.lineTo(x, base - hgt); }
    c.lineTo(W, H); c.closePath(); c.fill();
    c.fillRect(0, base, W, H);
  }
  // clouds
  const ca = .25 + dn * .65;
  for (const cl of SKYCLOUDS) {
    const LOOP = W + 600 * dpr;
    const x = ((cl.x * LOOP - camX * P * .2 - skyClock * 14 * cl.sp * dpr) % LOOP + LOOP) % LOOP - 300 * dpr;
    const y = cl.y * H + (seaY - H * .5) * .15, s = cl.s * 60 * dpr;
    c.fillStyle = `rgba(255,255,255,${ca * .85})`;
    rra(c, x - s * 1.2, y, s * 2.6, s * .55, s * .27); c.fill();
    c.beginPath(); c.arc(x - s * .4, y + s * .05, s * .42, 0, TAU); c.arc(x + s * .3, y - s * .08, s * .55, 0, TAU); c.arc(x + s * .9, y + s * .12, s * .35, 0, TAU); c.fill();
  }
}

// ---------------------------------------------------------------------
//  World scene
// ---------------------------------------------------------------------
const SNOW = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: .5 + Math.random(), v: .4 + Math.random() * .6 }));
function updateCamera(scene, dt) {
  const p = scene.player, w = scene.world;
  if (p) {
    let tx = p.cx - VIEW.tw / 2 + p.vx * .18, ty = p.cy - VIEW.th / 2 - .5;
    if (scene.dragon && scene.dragon.state === 'dying') { tx = scene.dragon.body.x - VIEW.tw / 2; ty = scene.dragon.body.y - VIEW.th / 2; }
    const k = 1 - Math.pow(.0008, dt);
    scene.cam.x = lerp(scene.cam.x, tx, k); scene.cam.y = lerp(scene.cam.y, ty, Math.min(1, k * 1.2));
  }
  scene.cam.x = clamp(scene.cam.x, 0, w.w - VIEW.tw); scene.cam.y = clamp(scene.cam.y, -6, w.h - VIEW.th + (w.kind === 'end' ? 6 : 0));
}
function drawPortals(c, w, x0, y0, x1, y1, t) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (w.get(x, y) !== T.PORTAL) continue;
    c.fillStyle = '#0b0420'; c.fillRect(x - .01, y - .01, 1.02, 1.02);
    for (let k = 0; k < 6; k++) {
      const h1 = hash2(x, y, k * 7 + 1), h2 = hash2(x, y, k * 7 + 2), sp = .15 + h2 * .3;
      const px = x + ((h1 + t * sp * .3) % 1), py = y + ((h2 * 3 + t * sp) % 1);
      c.fillStyle = k % 3 === 0 ? '#5eead4' : k % 3 === 1 ? '#c084fc' : '#ffffff';
      c.globalAlpha = .5 + .5 * Math.sin(t * 3 + k + x); c.fillRect(px, py, .07, .07);
    }
    c.globalAlpha = .18 + .1 * Math.sin(t * 2 + y); c.fillStyle = '#7c3aed'; c.fillRect(x, y, 1, 1); c.globalAlpha = 1;
  }
}
const CRACKS = [[.5, .5, .2, .3], [.5, .5, .78, .22], [.5, .5, .3, .82], [.5, .5, .8, .75], [.2, .3, .05, .4], [.78, .22, .95, .1], [.3, .82, .12, .95], [.8, .75, .95, .9], [.5, .5, .5, .05], [.5, .5, .02, .6]];
function renderScene(scene, dt) {
  const c = ctx, w = scene.world, P = VIEW.P, W = canvas.width, H = canvas.height;
  skyClock += dt;
  updateCamera(scene, dt);
  let camX = scene.cam.x, camY = scene.cam.y;
  if (scene.shake > 0) { camX += (Math.random() - .5) * scene.shake * .5; camY += (Math.random() - .5) * scene.shake * .5; }
  const ox = Math.round(camX * P), oy = Math.round(camY * P);
  drawSky(c, scene, camX, camY);
  // chunks
  if (chunks.P !== P && performance.now() - lastZoomT > 260) chunks.reset(w, P);
  const scaled = chunks.P !== P;
  c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = scaled;
  const cx0 = Math.floor(camX / CH), cy0 = Math.floor(camY / CH), cx1 = Math.floor((camX + VIEW.tw) / CH), cy1 = Math.floor((camY + VIEW.th) / CH);
  const maxCx = Math.ceil(w.w / CH) - 1, maxCy = Math.ceil(w.h / CH) - 1;
  chunks.max = Math.max(140, (cx1 - cx0 + 2) * (cy1 - cy0 + 2) * 2);
  for (let cy = Math.max(0, cy0); cy <= Math.min(maxCy, cy1); cy++) for (let cx = Math.max(0, cx0); cx <= Math.min(maxCx, cx1); cx++) {
    if (scaled) c.drawImage(chunks.get(cx, cy), cx * CH * P - ox, cy * CH * P - oy, CH * P, CH * P);
    else c.drawImage(chunks.get(cx, cy), cx * CH * P - ox, cy * CH * P - oy);
  }
  c.imageSmoothingEnabled = true;
  // world-space drawing
  c.setTransform(P, 0, 0, P, -ox, -oy);
  const tx0 = Math.floor(camX) - 1, ty0 = Math.floor(camY) - 1, tx1 = Math.ceil(camX + VIEW.tw) + 1, ty1 = Math.ceil(camY + VIEW.th) + 1;
  drawPortals(c, w, tx0, ty0, tx1, ty1, skyClock);
  const inView = e => e.x + e.w > tx0 - 2 && e.x < tx1 + 2 && e.y + e.h > ty0 - 2 && e.y < ty1 + 2;
  for (const d of scene.drops) if (inView(d)) d.draw(c);
  for (const m of scene.mobs) if (inView(m)) m.draw(c);
  const p = scene.player;
  if (p) drawPlayer(c, p);
  drawProjectiles(c);
  if (scene.dragon) scene.dragon.draw(c, skyClock);
  drawParticles(c, false);
  // lighting
  const dyn = [];
  if (p && p.alive) { dyn.push({ x: p.cx, y: p.y + .6, L: 6 }); const h = p.held; if (h && h.id === T.TORCH) dyn.push({ x: p.cx + p.face * .4, y: p.y + .7, L: 13 }); }
  if (scene.crystals) for (const cr of scene.crystals) if (cr.alive) dyn.push({ x: cr.x, y: cr.y, L: 12 });
  for (const a of scene.proj) if (a.k === 'fireball') dyn.push({ x: a.x, y: a.y, L: 11 });
  lighting.compute(w, Math.floor(camX) - 1, Math.floor(camY) - 1, Math.ceil(VIEW.tw) + 3, Math.ceil(VIEW.th) + 3, scene.daylight, dyn);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(lighting.cv, lighting.rx0 * P - ox, lighting.ry0 * P - oy, lighting.rw * P, lighting.rh * P);
  // warm torch glow
  c.setTransform(P, 0, 0, P, -ox, -oy);
  c.globalCompositeOperation = 'lighter';
  const tg = .2 * (1.15 - scene.daylight * .9);
  for (let i = 0; i < lighting.torches.length; i += 2) {
    const x = lighting.torches[i] + .5, y = lighting.torches[i + 1] + .3, fl = 1 + Math.sin(skyClock * 9 + x * 3) * .06;
    const g = c.createRadialGradient(x, y, 0, x, y, 3.6 * fl); g.addColorStop(0, `rgba(255,170,70,${tg})`); g.addColorStop(1, 'rgba(255,140,40,0)');
    c.fillStyle = g; c.fillRect(x - 4, y - 4, 8, 8);
  }
  c.globalCompositeOperation = 'source-over';
  // emissive pass
  if (scene.crystals) drawCrystals(c, skyClock);
  for (const m of scene.mobs) if (inView(m)) m.drawGlow(c);
  if (scene.dragon) scene.dragon.drawGlow(c, skyClock);
  drawProjGlow(c);
  c.globalCompositeOperation = 'lighter'; drawParticles(c, true); c.globalCompositeOperation = 'source-over';
  for (const cl of scene.clouds) { const a = Math.min(1, cl.life) * .35; const g = c.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r); g.addColorStop(0, `rgba(217,70,239,${a})`); g.addColorStop(1, 'rgba(139,92,246,0)'); c.fillStyle = g; c.beginPath(); c.arc(cl.x, cl.y, cl.r, 0, TAU); c.fill(); }
  // mining & selection
  if (p && p.alive && STATE === 'playing' && !invOpen) {
    if (p.mine.p > 0) {
      const mx = p.mine.x, my = p.mine.y, n = Math.ceil(p.mine.p * CRACKS.length);
      c.fillStyle = `rgba(0,0,0,${p.mine.p * .25})`; c.fillRect(mx, my, 1, 1);
      c.strokeStyle = 'rgba(20,20,25,.75)'; c.lineWidth = .06; c.lineCap = 'round'; c.beginPath();
      for (let i = 0; i < n; i++) { const [a, b, cc, d] = CRACKS[i]; c.moveTo(mx + a, my + b); c.lineTo(mx + cc, my + d); }
      c.stroke(); c.lineCap = 'butt';
    }
    const tx = Math.floor(mouse.wx), ty = Math.floor(mouse.wy);
    const reach = Math.hypot(tx + .5 - p.cx, ty + .5 - (p.y + .45)) <= REACH;
    const id = w.get(tx, ty);
    if (reach && (id || (p.held && ITEM[p.held.id].kind === 'block'))) {
      c.strokeStyle = id ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.35)'; c.lineWidth = 2.2 / P; rra(c, tx + .04, ty + .04, .92, .92, .16); c.stroke();
    }
    if (p.bow > 0) {
      const ch = Math.min(1, p.bow);
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 5 / P; c.beginPath(); c.arc(mouse.wx, mouse.wy, .55, -Math.PI / 2, -Math.PI / 2 + TAU); c.stroke();
      c.strokeStyle = ch >= 1 ? '#fde047' : '#ffffff'; c.lineWidth = 3.5 / P; c.beginPath(); c.arc(mouse.wx, mouse.wy, .55, -Math.PI / 2, -Math.PI / 2 + TAU * ch); c.stroke();
    }
  }
  // snowfall
  if (w.kind === 'over' && p) {
    const b = w.biome[clamp(Math.floor(p.cx), 0, w.w - 1)], under = p.y > w.skyH[clamp(Math.floor(p.cx), 0, w.w - 1)] + 3;
    scene.snowA = lerp(scene.snowA || 0, b === B_SNOW && !under ? 1 : 0, Math.min(1, dt * 1.5));
    if (scene.snowA > .02) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#ffffff';
      for (const s of SNOW) {
        s.y += s.v * dt * .12; s.x += Math.sin(skyClock + s.y * 9) * dt * .01; if (s.y > 1) { s.y -= 1; s.x = Math.random(); }
        c.globalAlpha = scene.snowA * .8; c.beginPath(); c.arc(((s.x * W - camX * P * .5) % W + W) % W, s.y * H, s.s * 1.8 * VIEW.dpr, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    }
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  // update mouse world position
  mouse.wx = camX + mouse.x * VIEW.dpr / P; mouse.wy = camY + mouse.y * VIEW.dpr / P;
}

// ---------------------------------------------------------------------
//  Player sprite
// ---------------------------------------------------------------------
function drawPlayerBody(c, p, sw, preview) {
  const held = p.held; const it = held ? ITEM[held.id] : null;
  let armL = sw * .9, armB = -sw * .9;
  let aim = null;
  if (!preview && p.bow > 0) { aim = Math.atan2(mouse.wy - (p.y + .6), (mouse.wx - p.cx) * p.face); armL = aim - Math.PI / 2; armB = aim - Math.PI / 2 - .2; }
  else if (p.swing > 0) armL = -.35 - Math.sin(p.swing * Math.PI) * 1.9;
  humanoid(c, {
    skin: '#f2c18d', shirt: '#e2543f', sleeve: '#c9432f', pants: '#2f3e74', shoes: '#26262c', sw, armL, armB,
    armor: p.armor ? (p.armor.id === I.IARMOR ? '#dfe3e8' : '#56efdd') : null,
    face: (c, x, y, s) => {
      c.fillStyle = tc('#5b3a1e'); rra(c, x - .02, y - .03, s + .04, s * .32, .08); c.fill(); c.fillRect(x - .02, y, s * .32, s * .7);
      c.fillStyle = '#ffffff'; c.fillRect(x + s * .62, y + s * .42, s * .2, s * .16);
      c.fillStyle = '#2b4c8c'; c.fillRect(x + s * .72, y + s * .42, s * .1, s * .16);
      c.fillStyle = 'rgba(200,90,70,.35)'; c.fillRect(x + s * .55, y + s * .74, s * .26, s * .06);
      if (p.armor && p.armor.id === I.DARMOR) { c.fillStyle = tc('#56efdd'); rra(c, x - .03, y - .05, s + .06, s * .3, .08); c.fill(); }
      else if (p.armor) { c.fillStyle = tc('#dfe3e8'); rra(c, x - .03, y - .05, s + .06, s * .3, .08); c.fill(); }
    },
    hold: (c, L) => {
      if (!it) return;
      if (it.kind === 'bow') { c.save(); c.translate(0, L * .95); c.rotate(Math.PI / 2 + Math.PI / 4); c.drawImage(getIcon(held.id), -.32, -.32, .64, .64); c.restore(); return; }
      if (it.kind === 'block') { c.drawImage(getIcon(held.id), -.16, L * .82, .32, .32); return; }
      c.save(); c.translate(0, L * .95); c.rotate(-Math.PI / 2 - .1); c.drawImage(getIcon(held.id), -.12, -.5, .6, .6); c.restore();
    },
  });
}
function drawPlayer(c, p) {
  HURT = p.hurtT > 0 || !p.alive;
  c.save(); c.translate(p.cx, p.y + p.h);
  if (!p.alive) { c.rotate(Math.min(p.deathT * 4, Math.PI / 2) * -p.face); c.globalAlpha = clamp(1.5 - p.deathT, 0, 1); }
  c.scale(p.face, 1);
  if (p.invul > 0 && p.alive && Math.sin(p.invul * 40) > .3) c.globalAlpha = .65;
  const sw = Math.sin(p.anim) * .6 * clamp(Math.abs(p.vx) / 3, 0, 1);
  drawPlayerBody(c, p, p.onGround || p.onLadder ? sw : .35, false);
  c.restore(); HURT = false;
}

// ---------------------------------------------------------------------
//  HUD
// ---------------------------------------------------------------------
function fmtTime(t) { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60), d = Math.floor(t * 10 % 10); return `${m}:${String(s).padStart(2, '0')}.${d}`; }
function monoText(c, str, x, y, size, color) {
  c.font = `700 ${size}px ${FONT}`; const cw = c.measureText('0').width * 1.02, colw = c.measureText(':').width;
  let total = 0; for (const ch of str) total += (ch >= '0' && ch <= '9') ? cw : c.measureText(ch).width;
  let xx = x - total / 2; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const ch of str) { const wch = (ch >= '0' && ch <= '9') ? cw : c.measureText(ch).width; c.fillText(ch, xx + wch / 2, y); xx += wch; }
  return total;
}
function pill(c, x, y, w, h, fill, stroke) { c.fillStyle = fill; rra(c, x, y, w, h, h / 2); c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); } }
function heartPath(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .3); c.bezierCurveTo(x, y, x - s * .5, y - s * .05, x - s * .5, y + s * .28); c.bezierCurveTo(x - s * .5, y + s * .55, x - s * .1, y + s * .7, x, y + s * .9); c.bezierCurveTo(x + s * .1, y + s * .7, x + s * .5, y + s * .55, x + s * .5, y + s * .28); c.bezierCurveTo(x + s * .5, y - s * .05, x, y, x, y + s * .3); c.closePath(); }
function drawHeart(c, x, y, s, f, blink) {
  heartPath(c, x, y, s); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill();
  if (f > 0) { c.save(); heartPath(c, x, y, s); c.clip(); c.fillStyle = blink ? '#ffffff' : '#ef4444'; c.fillRect(x - s * .6, y - s * .1, s * 1.2 * (f >= 1 ? 1 : .5), s * 1.2); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(x - s * .22, y + s * .25, s * .1, 0, TAU); c.fill(); c.restore(); }
}
function drawFood(c, x, y, s, f) {
  const meat = (col) => { c.beginPath(); c.ellipse(x + s * .08, y + s * .38, s * .34, s * .28, -.6, 0, TAU); c.fillStyle = col; c.fill(); };
  meat('rgba(0,0,0,.45)');
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = s * .14; c.beginPath(); c.moveTo(x - s * .1, y + s * .58); c.lineTo(x - s * .36, y + s * .82); c.stroke();
  if (f > 0) {
    c.save(); c.beginPath(); c.rect(x - s * .5 + (f >= 1 ? 0 : s * .5), y - s * .2, s * (f >= 1 ? 1.2 : .7), s * 1.4); c.clip();
    meat('#c9763d'); c.fillStyle = '#e8a06a'; c.beginPath(); c.ellipse(x + s * .16, y + s * .3, s * .14, s * .08, -.6, 0, TAU); c.fill();
    c.strokeStyle = '#f3eee4'; c.lineWidth = s * .12; c.beginPath(); c.moveTo(x - s * .1, y + s * .58); c.lineTo(x - s * .36, y + s * .82); c.stroke();
    c.fillStyle = '#f3eee4'; c.beginPath(); c.arc(x - s * .4, y + s * .78, s * .09, 0, TAU); c.arc(x - s * .32, y + s * .88, s * .09, 0, TAU); c.fill();
    c.restore();
  }
}
let lastSel = -1, selNameT = 0;
function hotbarLayout() {
  const u = VIEW.u, cw = VIEW.cw, ch = VIEW.ch;
  let ss = 48 * u, gap = 5 * u;
  const narrow = TOUCH && cw < 640;
  if (TOUCH) { ss = narrow ? clamp((cw - 40) / 9.8, 26, 48) : clamp((cw - 2 * 170 - 16) / 9.8, 30, 54); gap = ss * .1; }
  const hbw = ss * 9 + gap * 8 + 16 * u, hbx = cw / 2 - hbw / 2, hby = ch - ss - (narrow ? 162 : TOUCH ? 16 : 22 * u);
  return { ss, gap, hbw, hbx, hby, u };
}
function hotbarHit(x, y) {
  const { ss, gap, hbx, hby, u } = hotbarLayout();
  if (y < hby - 10 || y > hby + ss + 10) return -1;
  for (let i = 0; i < 9; i++) { const sx = hbx + 8 * u + i * (ss + gap); if (x >= sx - gap / 2 && x <= sx + ss + gap / 2) return i; }
  return -1;
}
function objectiveText() {
  if (G.is3D) return GAME3D.goal();
  const p = G.player;
  if (G.dim === 'end') {
    const left = G.crystals.filter(c => c.alive).length;
    if (G.dragon && (G.dragon.state === 'dying' || G.dragon.dead)) return ['The Void Dragon is defeated!', ''];
    return left ? [`Destroy the End Crystals (${left} left)`, 'They float on the obsidian pillars and heal the dragon'] : ['Defeat the Void Dragon!', 'Hit it with arrows — or strike when it lands'];
  }
  const port = G.world.portal, eyes = countItem(p.inv, I.EYE) + G.eyesPlaced;
  const pv = port ? G.world.villages[port.vi] : null;
  if (port && port.active) return ['Enter the Ancient Portal!', `In ${pv.name}`];
  if (eyes >= EYES_NEEDED) return ['Place the Ender Eyes in the Ancient Portal', pv ? `Follow the purple marker to ${pv.name}` : ''];
  const hasPick = p.inv.some(s => s && ITEM[s.id].tool === 'pick');
  return [`Collect Ender Eyes (${eyes}/${EYES_NEEDED})`, hasPick ? 'Loot elder chests in villages (house icons on the map)' : 'Start by gathering wood and crafting tools'];
}
function drawHUD(dt) {
  const c = ctx, dpr = VIEW.dpr, u = VIEW.u, cw = VIEW.cw, ch = VIEW.ch, p = G.player, d3 = !!G.is3D;
  if (d3) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); skyClock += dt; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // hurt vignette
  const lowHp = p.alive && p.hp <= 6 ? (.25 + Math.sin(skyClock * 5) * .12) : 0;
  const vig = Math.max(G.hurtFlash, lowHp);
  if (vig > 0) { const g = c.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * .35, cw / 2, ch / 2, Math.max(cw, ch) * .75); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(200,0,0,${Math.min(.55, vig)})`); c.fillStyle = g; c.fillRect(0, 0, cw, ch); }
  if (d3) GAME3D.hud(c, u, cw, ch);
  // ---- timer
  const reached = G.toEnd !== null;
  const tt = reached ? G.toEnd : G.run;
  const ts = 30 * u, pw = 196 * u, ph = 52 * u, px = cw / 2 - pw / 2, py = 14 * u;
  let by = py;
  if (d3) by += GAME3D.compass(c, u, cw / 2, py) + 8 * u; else {
  pill(c, px, py, pw, ph, 'rgba(14,17,30,.78)', reached ? 'rgba(251,191,36,.9)' : 'rgba(255,255,255,.14)');
  c.font = `600 ${11 * u}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = reached ? '#fbbf24' : 'rgba(255,255,255,.55)';
  c.fillText(reached ? 'END REACHED' : 'TIME', cw / 2, py + 12 * u);
  monoText(c, fmtTime(tt), cw / 2, py + ph * .6, ts, reached ? '#fde68a' : '#ffffff');
  by = py + ph + 8 * u; }
  const narrow = cw < 640;
  if (narrow) { by += drawObjective(c, u, 14 * u, by, cw - 28 * u, pw) + 8 * u; if (G.dim === 'over') by += drawMinimap(c, u, by, cw - 28 * u) + 8 * u; }
  else { drawObjective(c, u, 14 * u, 14 * u, cw * .42, pw); if (G.dim === 'over') drawMinimap(c, u); }
  if (G.dim === 'end') {
    const bw = 150 * u, bh = 30 * u; pill(c, cw / 2 - bw / 2, by, bw, bh, 'rgba(30,10,45,.8)', 'rgba(192,132,252,.6)');
    c.font = `600 ${11 * u}px ${FONT}`; c.fillStyle = '#d8b4fe'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('BOSS', cw / 2 - bw / 2 + 12 * u, by + bh / 2);
    monoText(c, fmtTime(G.bossDone !== null ? G.bossDone : G.bossRun), cw / 2 + 16 * u, by + bh / 2 + 1, 18 * u, '#f3e8ff');
    by += bh + 10 * u;
    // boss bar
    const d = G.dragon;
    if (d && !d.dead) {
      const bbw = Math.min(560 * u, cw * .6), bbh = 14 * u, bx = cw / 2 - bbw / 2;
      c.font = `700 ${15 * u}px ${FONT}`; c.fillStyle = '#f5d0fe'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('Void Dragon', cw / 2, by + 12 * u);
      const bby = by + 20 * u;
      c.fillStyle = 'rgba(0,0,0,.6)'; rra(c, bx - 3, bby - 3, bbw + 6, bbh + 6, (bbh + 6) / 2); c.fill();
      const f = d.hp / d.maxHp; const g = c.createLinearGradient(bx, 0, bx + bbw, 0); g.addColorStop(0, '#7c3aed'); g.addColorStop(1, '#e879f9');
      c.fillStyle = g; rra(c, bx, bby, Math.max(bbh, bbw * f), bbh, bbh / 2); if (f > 0) c.fill();
      c.fillStyle = 'rgba(255,255,255,.25)'; rra(c, bx + 4, bby + 2, Math.max(0, bbw * f - 8), bbh * .3, bbh * .15); if (f > .02) c.fill();
      if (d.beamFrom) { c.font = `600 ${12 * u}px ${FONT}`; c.fillStyle = '#f0abfc'; c.fillText('Healing from a crystal!', cw / 2, bby + bbh + 16 * u); }
      by = bby + bbh + 24 * u;
    }
  }
  if (G.dim === 'end') drawIndicators(c, u);
  // ---- toasts
  c.textBaseline = 'middle';
  for (const t of G.toasts) {
    const a = Math.min(1, t.t * 2, (t.max - t.t) * 5 + .2);
    c.globalAlpha = a; c.font = `600 ${16 * u}px ${FONT}`;
    const tw = c.measureText(t.text).width + 34 * u, th = 34 * u;
    pill(c, cw / 2 - tw / 2, by, tw, th, 'rgba(14,17,30,.82)');
    c.fillStyle = t.color; c.textAlign = 'center'; c.fillText(t.text, cw / 2, by + th / 2 + 1);
    by += th + 6 * u;
  }
  c.globalAlpha = 1;
  // ---- hotbar
  const { ss, gap, hbw, hbx, hby } = hotbarLayout();
  c.fillStyle = 'rgba(14,17,30,.72)'; rra(c, hbx, hby - 8 * u, hbw, ss + 16 * u, 18 * u); c.fill();
  for (let i = 0; i < 9; i++) {
    const x = hbx + 8 * u + i * (ss + gap), y = hby, s = p.inv[i];
    c.fillStyle = i === p.sel ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.07)'; rra(c, x, y, ss, ss, 11 * u); c.fill();
    if (i === p.sel) { c.strokeStyle = '#ffd24a'; c.lineWidth = 3 * u; rra(c, x, y, ss, ss, 11 * u); c.stroke(); }
    if (s) {
      c.drawImage(getIcon(s.id), x + ss * .14, y + ss * .12, ss * .72, ss * .72);
      if (s.n > 1) { c.font = `700 ${14 * u}px ${FONT}`; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.fillStyle = '#000'; c.fillText(s.n, x + ss - 4 * u + 1, y + ss - 4 * u + 1); c.fillStyle = '#fff'; c.fillText(s.n, x + ss - 4 * u, y + ss - 4 * u); }
      if (s.d !== undefined && s.d < ITEM[s.id].dur) { const f = s.d / ITEM[s.id].dur; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x + 7 * u, y + ss - 7 * u, ss - 14 * u, 4 * u); c.fillStyle = f > .5 ? '#4ade80' : f > .2 ? '#fbbf24' : '#ef4444'; c.fillRect(x + 7 * u, y + ss - 7 * u, (ss - 14 * u) * f, 4 * u); }
    }
    c.font = `600 ${10 * u}px ${FONT}`; c.textAlign = 'left'; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillText(i + 1, x + 5 * u, y + 12 * u);
  }
  // ---- hearts & hunger
  const hs = 18 * u, hy = hby - 32 * u;
  const blink = p.invul > 0 && Math.sin(p.invul * 30) > 0;
  if (!G.creative) {
  if (d3 && p.air < 9.5) for (let i = 0; i < Math.ceil(p.air); i++) { const bx = hbx + hbw - 18 * u - i * (hs + 2 * u), y2 = hy - 14 * u; c.fillStyle = 'rgba(125,205,255,.75)'; c.beginPath(); c.arc(bx, y2, hs * .36, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(bx - hs * .12, y2 - hs * .12, hs * .1, 0, TAU); c.fill(); }
  for (let i = 0; i < 10; i++) { const v = p.hp - i * 2; drawHeart(c, hbx + 18 * u + i * (hs + 2 * u), hy, hs, v >= 2 ? 1 : v >= 1 ? .5 : 0, blink); }
  for (let i = 0; i < 10; i++) { const v = p.food - i * 2; drawFood(c, hbx + hbw - 18 * u - i * (hs + 2 * u), hy, hs, v >= 1.5 ? 1 : v >= .5 ? .5 : 0); }
  }
  if (p.armor) {
    const ax = cw / 2, ay = hy + 2 * u; c.font = `600 ${12 * u}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = 'rgba(14,17,30,.75)'; rra(c, ax - 30 * u, ay - 2 * u, 60 * u, 20 * u, 10 * u); c.fill();
    c.fillStyle = p.armor.id === I.DARMOR ? '#5eead4' : '#e5e7eb'; c.textBaseline = 'middle'; c.fillText('🛡 ' + Math.round(ITEM[p.armor.id].def * 100) + '%', ax, ay + 8 * u);
  }
  zoomShowT -= dt;
  if (zoomShowT > 0) {
    c.globalAlpha = Math.min(1, zoomShowT * 3); c.font = `600 ${14 * u}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const zt = `Zoom ${Math.round(ZOOM * 100)}%`, zw = c.measureText(zt).width + 28 * u;
    pill(c, cw / 2 - zw / 2, hy - 46 * u, zw, 28 * u, 'rgba(14,17,30,.8)'); c.fillStyle = '#fff'; c.fillText(zt, cw / 2, hy - 32 * u); c.globalAlpha = 1;
  }
  // item name
  if (p.sel !== lastSel) { lastSel = p.sel; selNameT = 2; }
  selNameT -= dt;
  if (selNameT > 0 && p.held) {
    c.globalAlpha = Math.min(1, selNameT * 2); c.font = `600 ${15 * u}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const nm = ITEM[p.held.id].n; c.fillStyle = 'rgba(0,0,0,.5)'; c.fillText(nm, cw / 2 + 1, hy - 12 * u + 1); c.fillStyle = '#fff'; c.fillText(nm, cw / 2, hy - 12 * u); c.globalAlpha = 1;
  }
}
function drawObjective(c, u, ox, oy, maxW, pw) {
  const cw = VIEW.cw, p = G.player;
  const [o1, o2] = objectiveText();
  c.font = `600 ${15 * u}px ${FONT}`; const ow = Math.max(c.measureText(o1).width, (c.font = `500 ${12.5 * u}px ${FONT}`, c.measureText(o2).width)) + 66 * u;
  const oh = (o2 ? 72 : 50) * u;
  const cardW = Math.min(ow, maxW, cw < 640 ? 1e9 : cw / 2 - pw / 2 - ox - 10 * u);
  c.save(); c.fillStyle = 'rgba(14,17,30,.72)'; rra(c, ox, oy, cardW, oh, 16 * u); c.fill(); c.clip();
  // day/night icon
  const icx = ox + 26 * u, icy = oy + (o2 ? 25 : 23) * u;
  if (G.dim === 'end') { c.fillStyle = '#c084fc'; c.beginPath(); c.arc(icx, icy, 9 * u, 0, TAU); c.fill(); c.fillStyle = '#1e1b2e'; c.beginPath(); c.ellipse(icx, icy, 3 * u, 7 * u, 0, 0, TAU); c.fill(); }
  else if (G.isNight) { c.fillStyle = '#e0e7ff'; c.beginPath(); c.arc(icx, icy, 9 * u, 0, TAU); c.fill(); c.fillStyle = 'rgba(14,17,30,1)'; c.beginPath(); c.arc(icx + 4 * u, icy - 3 * u, 7.5 * u, 0, TAU); c.fill(); }
  else { c.fillStyle = '#fcd34d'; c.beginPath(); c.arc(icx, icy, 7 * u, 0, TAU); c.fill(); c.strokeStyle = '#fcd34d'; c.lineWidth = 2 * u; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(icx + Math.cos(a) * 10 * u, icy + Math.sin(a) * 10 * u); c.lineTo(icx + Math.cos(a) * 13 * u, icy + Math.sin(a) * 13 * u); c.stroke(); } }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = `600 ${15 * u}px ${FONT}`; c.fillStyle = '#ffffff'; c.fillText(o1, ox + 48 * u, oy + (o2 ? 23 : 25) * u);
  if (o2) { c.font = `500 ${12.5 * u}px ${FONT}`; c.fillStyle = 'rgba(220,226,240,.75)'; c.fillText(o2, ox + 48 * u, oy + 42 * u); }
  c.font = `600 ${11 * u}px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.45)';
  c.fillText(G.is3D ? `DAY ${G.dayCount} · ${GAME3D.placeName().toUpperCase()}` : G.dim === 'end' ? 'THE END' : `DAY ${G.dayCount} · ${BIOME_NAME[G.world.biome[clamp(Math.floor(p.cx), 0, G.world.w - 1)]].toUpperCase()}`, ox + 48 * u, oy + oh - 10 * u);
  c.restore();
  return oh;
}
// ---------------------------------------------------------------------
//  Minimap (overworld)
// ---------------------------------------------------------------------
let MINI = null;
function buildMinimap(w) {
  const MW = 300, MH = 70, cv = document.createElement('canvas'); cv.width = MW * 2; cv.height = MH * 2; const c = cv.getContext('2d'); c.scale(2, 2);
  const y0 = 22, y1 = 96;
  for (let px = 0; px < MW; px++) {
    const x = Math.floor(px / MW * w.w);
    let top = w.skyH[x]; let wtr = false;
    for (let y = 0; y < w.h; y++) { const id = w.get(x, y); if (id === T.WATER || id === T.ICE) { wtr = true; top = Math.min(top, y); break; } if (OPAQUE[id]) break; }
    const sy = (top - y0) / (y1 - y0) * MH;
    const b = w.biome[x];
    c.fillStyle = wtr ? '#3b82f6' : b === B_DESERT ? '#e6cf8a' : b === B_SNOW ? '#eef4fb' : b === B_MOUNT ? '#9aa3ad' : b === B_OCEAN ? '#e6cf8a' : b === B_FOREST ? '#3f9a38' : '#62bd47';
    c.fillRect(px, sy, 1, 3);
    c.fillStyle = wtr ? '#1e40af' : '#6b4a33'; c.fillRect(px, sy + 3, 1, MH - sy);
  }
  return { cv, MW, MH, y0, y1, w };
}
function drawMinimap(c, u, yy, ww) {
  const w = G.world; if (!MINI || MINI.w !== w) MINI = buildMinimap(w);
  const MW = ww ? ww - 16 * u : MINI.MW * u, MH = MINI.MH * u, x = ww ? 14 * u + 8 * u : VIEW.cw - MW - 14 * u, y = ww ? yy + 8 * u : 14 * u, p = G.player;
  c.fillStyle = 'rgba(14,17,30,.72)'; rra(c, x - 8 * u, y - 8 * u, MW + 16 * u, MH + 40 * u, 16 * u); c.fill();
  c.save(); rra(c, x, y, MW, MH, 10 * u); c.clip();
  c.fillStyle = G.isNight ? '#1b2547' : '#8ec5ff'; c.fillRect(x, y, MW, MH);
  c.drawImage(MINI.cv, x, y, MW, MH);
  const mx = wx => x + wx / w.w * MW, my = wy => y + (wy - MINI.y0) / (MINI.y1 - MINI.y0) * MH;
  // view window
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.strokeRect(mx(G.cam.x), y + 1, VIEW.tw / w.w * MW, MH - 2);
  c.restore();
  // villages
  w.villages.forEach((v) => {
    const vx = mx(v.cx), vy = Math.max(y + 8 * u, my(v.g) - 6 * u);
    if (v.portal) { c.fillStyle = '#c084fc'; c.save(); c.translate(vx, vy); c.rotate(Math.PI / 4); c.fillRect(-6 * u, -6 * u, 12 * u, 12 * u); c.restore(); c.fillStyle = '#2e1065'; c.beginPath(); c.arc(vx, vy, 2.5 * u, 0, TAU); c.fill(); }
    else { const looted = v.looted; c.fillStyle = looted ? 'rgba(255,255,255,.45)' : '#fde68a'; c.beginPath(); c.moveTo(vx - 6 * u, vy); c.lineTo(vx, vy - 6 * u); c.lineTo(vx + 6 * u, vy); c.lineTo(vx + 4.5 * u, vy); c.lineTo(vx + 4.5 * u, vy + 5 * u); c.lineTo(vx - 4.5 * u, vy + 5 * u); c.lineTo(vx - 4.5 * u, vy); c.closePath(); c.fill(); if (looted) { c.strokeStyle = '#4ade80'; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(vx - 3 * u, vy + 1 * u); c.lineTo(vx - 1 * u, vy + 3 * u); c.lineTo(vx + 3 * u, vy - 2 * u); c.stroke(); } }
  });
  // player
  const ppx = mx(p.cx), ppy = clamp(my(p.y), y + 4 * u, y + MH - 4 * u);
  c.fillStyle = '#ef4444'; c.strokeStyle = '#ffffff'; c.lineWidth = 2 * u; c.beginPath(); c.arc(ppx, ppy, 4.5 * u, 0, TAU); c.fill(); c.stroke();
  // distance hints
  c.font = `600 ${12 * u}px ${FONT}`; c.textBaseline = 'middle';
  const port = w.portal, line = [];
  let near = null, nd = 1e9; for (const v of w.villages) if (!v.looted && !v.portal) { const d = Math.abs(v.cx - p.cx); if (d < nd) { nd = d; near = v; } }
  if (near) line.push(['#fde68a', `⌂ ${near.name} ${near.cx < p.cx ? '◀' : '▶'} ${Math.round(nd)}m`]);
  if (port) { const pv = w.villages[port.vi], d = Math.abs(port.cx - p.cx); line.push(['#d8b4fe', `◆ Portal ${port.cx < p.cx ? '◀' : '▶'} ${Math.round(d)}m`]); }
  c.textAlign = 'left'; let lx = x;
  for (const [col, txt] of line) { c.fillStyle = col; c.fillText(txt, lx, y + MH + 17 * u); lx += c.measureText(txt).width + 16 * u; }
  return MH + 40 * u;
}

function drawIndicators(c, u) {
  const P = VIEW.P / VIEW.dpr, cam = G.cam, cw = VIEW.cw, ch = VIEW.ch, m = 34 * u;
  const pts = [];
  for (const cr of G.crystals) if (cr.alive) pts.push([cr.x, cr.y, '#f0abfc', 7]);
  const d = G.dragon; if (d && !d.dead && d.state !== 'dying') pts.push([d.body.x, d.body.y, '#c084fc', 11]);
  for (const [wx, wy, col, r] of pts) {
    const sx = (wx - cam.x) * P, sy = (wy - cam.y) * P;
    if (sx > 0 && sx < cw && sy > 0 && sy < ch) continue;
    const cx = cw / 2, cy = ch / 2, a = Math.atan2(sy - cy, sx - cx);
    const k = Math.min(Math.abs((cw / 2 - m) / Math.cos(a) || 1e9), Math.abs((ch / 2 - m) / Math.sin(a) || 1e9));
    const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
    c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = .9;
    c.fillStyle = 'rgba(14,17,30,.7)'; c.beginPath(); c.arc(0, 0, (r + 7) * u, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo((r + 3) * u, 0); c.lineTo(-r * .6 * u, -r * .8 * u); c.lineTo(-r * .2 * u, 0); c.lineTo(-r * .6 * u, r * .8 * u); c.closePath(); c.fill();
    c.restore();
  }
}
