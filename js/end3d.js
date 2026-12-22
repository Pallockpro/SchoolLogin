"use strict";
// =====================================================================
//  The End, in 3D worlds: a floating island with the Ender Dragon.
//
//  It is a far away corner of the same world, so building, saving and
//  playing together work there like everywhere else. The way in is the
//  End portal under the stronghold (js/structures3d.js), the way out is
//  the portal in the middle, which lights up when the dragon is beaten.
//
//  In a shared world the host moves the dragon and the crystals. What
//  everybody should see or hear goes out as an event: see on().
// =====================================================================
const END3 = (() => {
const CX = 30000, CZ = 30000, SIZE = 60, TOP = 44, TALL = 96, F = Math.floor;
const EDGE = 15000, here = x => x > EDGE, inside = p => p.x > EDGE, isle = p => inside(p) && Math.hypot(p.x - CX, p.z - CZ) < 170;   // isle: near the dragon
const GATE = { x: CX + 46.5, y: TOP + 2.02, z: CZ + .5, yaw: Math.PI / 2 };   // where you arrive, looking at the middle
const EXIT = []; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) { const d = Math.hypot(x, z); if (d > 0 && d < 2.7) EXIT.push([CX + x, CZ + z]); }
let E = null;   // what we borrow from the engine
const start = () => ({ dead: 0, hp: 200, cr: 255 });   // cr: one bit for each crystal that is still whole

// ---------------------------------------------------------------------
//  The island
// ---------------------------------------------------------------------
let made = null;
function spires(seed) {
  if (made && made.seed === seed) return made.l; const R = mulberry32(seed + 7007), hs = [13, 16, 19, 21, 24, 27, 15, 22], off = R() * TAU / 8;
  for (let i = 7; i > 0; i--) { const j = R() * (i + 1) | 0; [hs[i], hs[j]] = [hs[j], hs[i]]; }
  made = { seed, l: hs.map((h, i) => { const a = off + i / 8 * TAU; return { x: CX + Math.round(Math.cos(a) * 32), z: CZ + Math.round(Math.sin(a) * 32), y: TOP + h, r: h > 20 ? 3.2 : 2.4 }; }) }; return made.l;
}
function land(x, z, s) {
  const d = Math.hypot(x - CX, z - CZ), edge = SIZE + fbm2(x / 24, z / 24, s + 901, 2) * 10; if (d > edge) return null;
  const k = d / edge, flat = Math.min(clamp((d - 8) / 10, 0, 1), clamp((Math.hypot(x - GATE.x, z - GATE.z) - 5) / 6, 0, 1));
  return { top: TOP + Math.round((fbm2(x / 26, z / 26, s + 902, 2) * 3 - Math.pow(k, 6) * 3) * flat), low: Math.round(TOP - 3 - (1 - k * k) * 21 - Math.abs(fbm2(x / 8, z / 8, s + 903, 2)) * 5) };
}
function chunk(cx, cz, W) {
  const X0 = cx * 16, Z0 = cz * 16, b = new Uint8Array(256 * TALL), s = W.seed, SP = spires(s);
  const put = (x, y, z, id) => { x -= X0; z -= Z0; if (x >= 0 && z >= 0 && x < 16 && z < 16) b[y * 256 + z * 16 + x] = id; };
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) {
    const l = land(x, z, s); if (!l) continue; for (let y = l.low; y <= l.top; y++) put(x, y, z, T.ENDSTONE);
    for (const q of SP) if (Math.hypot(x - q.x, z - q.z) < q.r) { for (let y = l.low + 6; y <= q.y; y++) put(x, y, z, T.OBSIDIAN); if (x === q.x && z === q.z) put(x, q.y, z, T.BEDROCK); }
    if (Math.abs(x - F(GATE.x)) < 3 && Math.abs(z - CZ) < 3) { for (let y = l.top; y <= TOP; y++) put(x, y, z, T.ENDSTONE); put(x, TOP + 1, z, T.OBSIDIAN); }
    const d = Math.hypot(x - CX, z - CZ); if (d < 3.7) { put(x, TOP, z, T.BEDROCK); if (d > 2.7) put(x, TOP + 1, z, T.BEDROCK); }
  }
  for (let y = 1; y < 4; y++) put(CX, TOP + y, CZ, T.BEDROCK); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(CX + a, TOP + 2, CZ + c, T.TORCH);
  const ed = W.edits.get(cx + ',' + cz); if (ed) for (const [i, id] of ed) b[i] = id;
  return { cx, cz, b, bio: new Uint8Array(256).fill(1), l: new Uint8Array(256 * TALL), dirty: true, urgent: false, op: null, wa: null, nop: 0, nwa: 0, lit: false };
}

// ---------------------------------------------------------------------
//  What everybody sees and hears
// ---------------------------------------------------------------------
const show = (k, ...p) => { on(k, p); SHARE.end(k, p); };
const VIOLET = ['#d9a2ff', '#a45cff', '#ff9df5', '#6a2fb0'];
function on(k, p) {
  if (!Array.isArray(p) || !p.every(Number.isFinite)) return; const [x, y, z] = p, d = E.nearMe(x, y, z);
  if (k === 'breath') { G.breath.push({ x, y, z, t: 0 }); sfxAt(d * .5, 'breath'); }
  else if (k === 'eye') { sfxAt(d, 'eye'); E.puff(x + .5, y + 1, z + .5, 16, ['#4fe0bb', '#1f9f82', '#e6fff7'], 3, 2); }
  else if (k === 'open') { sfxAt(d * .3, 'portal'); if (d < 40) { G.shake = Math.max(G.shake, .6); toast('The End portal is open!', '#d9a2ff', 5); } for (let i = 0; i < 5; i++) E.puff(x + .5, y + .8, z + .5, 14, VIOLET, 6, -1); }
  else if (k === 'boom') E.boomFx(x, y, z);
  else if (k === 'roar') sfxAt(d * .22, 'roar');
  else if (k === 'won') { G.end.dead = 1; G.party = 16; sfx('victory'); toast('The Ender Dragon is beaten!', '#f0c6ff', 7); if (G.creative && inside(G.player)) VOICE3.say('g_dragon', true); }
}
// clouds of dragon breath: they hang around for a while and hurt whoever stands in them
let sting = 0;
function fumes(dt) {
  const p = G.player; sting -= dt; for (const b of G.breath) {
    b.t += dt; const r = 2.9 * Math.min(1, b.t * 2.4) * (b.t > 5 ? Math.max(0, 6 - b.t) : 1);
    for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * r; E.part3(b.x + Math.cos(a) * q, b.y + .1 + Math.random() * .4, b.z + Math.sin(a) * q, Math.cos(a) * .3, .35 + Math.random() * .5, Math.sin(a) * .3, .7 + Math.random() * .6, .16 + Math.random() * .12, VIOLET[Math.random() * 4 | 0], -.3, { glow: 1.1 }); }
    if (b.t > .7 && sting <= 0 && p.alive && Math.hypot(p.x - b.x, p.z - b.z) < r + .2 && Math.abs(p.y - b.y) < 2) { sting = .7; E.hurt3(2, 'dragon breath'); }
  }
  if (G.breath.some(b => b.t > 6)) G.breath = G.breath.filter(b => b.t <= 6);
}

// ---------------------------------------------------------------------
//  The fight (worked out by the host, or by you when you play alone)
// ---------------------------------------------------------------------
const boss = () => G.mobs.find(m => m.d.boss && !m.dead), gems = () => G.mobs.filter(m => m.type === 'crystal' && !m.dead);
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, off = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// the crystal that feeds the dragon right now
function feeder(D) { let best = null, bd = 40; for (const c of gems()) { const d = off(c, D); if (d < bd) { bd = d; best = c; } } return best; }
const link = () => { const D = boss(); if (!D || D.dying || D.hp >= D.d.hp) return null; const c = feeder(D); return c && { a: c, b: D }; };
const prey = m => { let best = null, bd = 1e9; for (const q of E.crew()) if (q.alive && isle(q)) { const d = off(q, m); if (d < bd) { bd = d; best = q; } } return best; };
let idle = 0, boomT = 0;
function tick(dt) {
  if (G.breath.length) fumes(dt); const D = boss();
  if (D && D.dying) { // light breaks out of it, and it goes to pieces
    boomT -= dt; if (boomT <= 0) { boomT = .42; sfxAt(E.nearMe(D.x, D.y, D.z) * .4, 'explode'); E.puff(D.x + (Math.random() - .5) * 5, D.y + 1 + (Math.random() - .5) * 2, D.z + (Math.random() - .5) * 5, 22, ['#ffffff', '#f3d6ff', '#c98bff'], 8, 1); }
    for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, q = 2 + Math.random() * 6; E.part3(D.x, D.y + 1.2, D.z, Math.cos(a) * q, (Math.random() - .3) * 6, Math.sin(a) * q, 1, .18, VIOLET[Math.random() * 4 | 0], 2, { star: a, spin: 5, glow: 1.6 }); }
  }
  if (SHARE.role === 'guest') return; const any = E.crew().some(isle);
  if (!any) { idle += dt; if (D && D.dying) { D.dead = true; won(); } if (idle > 4 && G.mobs.some(m => m.d.own)) { if (D) G.end.hp = Math.ceil(D.hp); G.mobs = G.mobs.filter(m => !m.d.own); } return; }
  idle = 0; if (G.end.dead) return;
  if (!D) { const m = E.mob('dragon', CX, TOP + 27, CZ - 38, G.end.hp); Object.assign(m, { mode: 'ring', a: -Math.PI / 2, dir: Math.random() < .5 ? 1 : -1, age: 0, time: 0, next: 9, shoot: 6, bite: 0, took: 0, feed: 0, breath: 0 }); G.mobs.push(m); show('roar', m.x, m.y, m.z); }
  const whole = new Set(gems().map(m => m.slot)); spires(G.seed).forEach((q, i) => { if (G.end.cr >> i & 1 && !whole.has(i)) { const c = E.mob('crystal', q.x + .5, q.y + 1, q.z + .5); c.slot = i; c.yaw = 0; G.mobs.push(c); } });
}
// what the engine calls instead of its own creature code
function update(m, dt) { m.hurtT -= dt; if (m.d.boss) dragon(m, dt); }
function fly(m, x, y, z, sp, dt, k) { const dx = x - m.x, dy = y - m.y, dz = z - m.z, d = Math.hypot(dx, dy, dz) || 1, s = Math.min(sp, d * 2.4 + 1), q = 1 - Math.exp(-dt * k); m.vx += (dx / d * s - m.vx) * q; m.vy += (dy / d * s - m.vy) * q; m.vz += (dz / d * s - m.vz) * q; return d; }
function dragon(m, dt) {
  if (m.dying) { m.dying += dt; m.vx = m.vz = 0; m.y += dt * 1.1; m.nod += (0 - m.nod) * dt; m.gait = 1; if (m.dying > 6) { m.dead = true; won(); } return; }
  m.age += dt; m.bite -= dt; m.feed -= dt; const p = prey(m), c = m.hp < m.d.hp && feeder(m); if (c && m.feed <= 0) { m.feed = .5; m.hp = Math.min(m.d.hp, m.hp + 1); }
  if (m.mode === 'ring') {
    m.a += dt * .36 * m.dir; const r = 42 + Math.sin(m.age * .31) * 5; fly(m, CX + Math.cos(m.a) * r, TOP + 23 + Math.sin(m.age * .47) * 5, CZ + Math.sin(m.a) * r, 16, dt, 1.5);
    m.next -= dt; m.shoot -= dt; if (p && m.shoot <= 0) { m.shoot = 4.5 + Math.random() * 3.5; if (off(p, m) < 75) spit(m, p); }
    if (m.next <= 0) { m.next = 7 + Math.random() * 6; m.time = 0; if (Math.random() < (gems().length ? .22 : .42)) m.mode = 'land'; else if (p) { m.mode = 'swoop'; show('roar', m.x, m.y, m.z); } }
  } else if (m.mode === 'swoop') {
    m.time += dt; const d = p ? fly(m, p.x, p.y + .4, p.z, 22, dt, 2.1) : 0; if (d < 3 || m.time > 5.5 || m.bit) { m.bit = false; m.mode = 'rise'; m.time = 0; }
  } else if (m.mode === 'rise') {
    m.time += dt; fly(m, m.x + m.vx * 2, TOP + 27, m.z + m.vz * 2, 17, dt, 1.3); if (m.time > 2.6) { m.mode = 'ring'; m.a = Math.atan2(m.z - CZ, m.x - CX); }
  } else if (m.mode === 'land') {
    const far = Math.hypot(m.x - CX, m.z - CZ); m.time += dt; const d = fly(m, CX + .5, TOP + 4.05 + (far > 9 ? 9 : 0), CZ + .5, 13, dt, 2.2); if (d < 1) { m.mode = 'perch'; m.time = 0; m.took = 0; m.breath = 1; } else if (m.time > 14) m.mode = 'ring';
  } else { // sitting on the pillar in the middle: the best moment for a sword
    fly(m, CX + .5, TOP + 4.05, CZ + .5, 3, dt, 6); m.time += dt; m.breath -= dt; if (p) { m.yaw += wrap(Math.atan2(-(p.x - m.x), -(p.z - m.z)) - m.yaw) * Math.min(1, dt * 1.6); if (m.breath <= 0 && off(p, m) < 20) { m.breath = 3.4; const l = land(F(p.x), F(p.z), G.seed); show('breath', p.x, l ? Math.max(l.top + 1, Math.min(p.y, l.top + 4)) : p.y, p.z); } }
    if (m.time > 11 || m.took > 45) { m.mode = 'rise'; m.time = 0; m.vy = 9; show('roar', m.x, m.y, m.z); }
  }
  m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt; if (m.mode !== 'perch') { const l = land(F(m.x), F(m.z), G.seed); m.y = Math.max(m.y, l ? l.top + 1.3 : 24); }
  const h = Math.hypot(m.vx, m.vz), sit = m.mode === 'perch'; let lean = 0; if (!sit && h > 1.5) { const t = wrap(Math.atan2(-m.vx, -m.vz) - m.yaw); m.yaw += t * Math.min(1, dt * 3.4); lean = clamp(t * 1.4, -.65, .65); }
  m.hy = (m.hy || 0) + (lean - (m.hy || 0)) * Math.min(1, dt * 3); m.nod = (m.nod || 0) + ((sit ? 0 : clamp(Math.atan2(m.vy, Math.max(h, 4)), -.7, .6)) - (m.nod || 0)) * Math.min(1, dt * 3); m.gait += ((sit ? 0 : 1) - m.gait) * Math.min(1, dt * 2.5);
  for (const q of E.crew()) if (m.bite <= 0 && q.alive && isle(q) && Math.abs(q.x - m.x) < m.r + .8 && Math.abs(q.z - m.z) < m.r + .8 && q.y < m.y + m.h + .3 && q.y + 1.8 > m.y - .6) { m.bite = .9; m.bit = true; E.hurtAny(q, sit ? 3 : 6, m.d.name, q.x - m.x, q.z - m.z); }
}
function spit(m, p) { const x = m.x - Math.sin(m.yaw) * 5, z = m.z - Math.cos(m.yaw) * 5, y = m.y + 1, dx = p.x - x, dy = p.y + .7 - y, dz = p.z - z, l = Math.hypot(dx, dy, dz) || 1; E.arrow({ x, y, z, vx: dx / l * 21, vy: dy / l * 21, vz: dz / l * 21, dmg: 5, mob: true, fire: 1, t: 0 }); show('roar', m.x, m.y, m.z); }
const burst = a => show('breath', a.x, a.y - a.vy * .03, a.z);   // a ball of dragon fire has landed
// somebody hit the dragon or a crystal
function hit(m, dmg, by) {
  if (m.dying || m.dead) return; const near = E.nearMe(m.x, m.y, m.z);
  if (m.type === 'crystal') {
    m.dead = true; G.end.cr &= ~(1 << m.slot); const D = boss(), fed = D && !D.dying && feeder(D) === null || D && !D.dying && off(D, m) < 40; show('boom', m.x, m.y + .8, m.z);
    for (const q of E.crew()) if (q.alive) { const d = Math.hypot(q.x - m.x, q.y + .9 - m.y - .8, q.z - m.z); if (d < 6) E.hurtAny(q, Math.round(13 * (1 - d / 6)) + 1, 'an exploding crystal', q.x - m.x, q.z - m.z); }
    if (fed) hit(D, 10, by); return;
  }
  m.hp -= dmg; m.hurtT = .35; m.took += dmg; if (m.hp > 0) { sfxAt(near * .5, 'cry', 'dragon'); return; }
  m.hp = 0; m.dying = .001; m.hurtT = 0; G.end.hp = 1; show('roar', m.x, m.y, m.z); if (by) SHARE.to(by, { t: 'kill', k: 'dragon' }); else { G.stats.kills++; GOALS3.on('kill', 'dragon'); }
}
// the dragon is gone: the way home lights up, and its egg is left behind
function won() {
  if (G.end.dead) return; for (const m of gems()) { m.dead = true; show('boom', m.x, m.y + .8, m.z); } G.end = { dead: 1, hp: 0, cr: 0 };
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) E.ensure((CX >> 4) + a, (CZ >> 4) + b); for (const [x, z] of EXIT) E.setB(x, TOP + 1, z, T.PORTAL); E.setB(CX, TOP + 4, CZ, T.EGG); show('won', CX, TOP + 4, CZ); saveNow();
}
// "/kill dragon"
function slay() { if (G.end.dead) return false; const D = boss(); if (D) { D.dead = true; show('boom', D.x, D.y, D.z); E.puff(D.x, D.y + 1, D.z, 60, VIOLET, 9, 1); } won(); return true; }

// ---------------------------------------------------------------------
//  Through the portals
// ---------------------------------------------------------------------
// an Ender Eye goes into an empty frame. The last one opens the portal.
function putEye(x, y, z) {
  if (E.get(x, y, z) !== T.FRAME) return false; const P = G.world.portal; E.setB(x, y, z, T.FRAME_EYE); G.eyes = Math.min(3, G.eyes + 1); SHARE.eyes(G.eyes); show('eye', x, y, z);
  if (y === P.cy && P.frames.every(([a, c]) => E.get(a, y, c) === T.FRAME_EYE)) { for (const [a, c] of P.cells) E.setB(a, y, c, T.PORTAL); show('open', P.cx, y, P.cz); } return true;
}
let going = false;
const count = k => { const c = G.goals.c || (G.goals.c = {}); c[k] = (c[k] || 0) + 1; return c[k]; };
function enter() {
  if (going || !G.player.alive) return; going = true; const g = G, out = inside(G.player), f = $('fade'); sfx('portal'); f.textContent = ''; f.style.transition = 'opacity .35s'; f.style.opacity = 1;
  setTimeout(() => { if (G === g && g.player.alive) { g.player.boat = null; if (out) home(); else arrive(); } setTimeout(() => { f.style.opacity = 0; going = false; }, 260); }, 420);
}
function arrive() { GAME3D.tp(GATE.x, GATE.y, GATE.z); G.player.yaw = GATE.yaw; G.player.pitch = -.05; count('end'); if (G.creative) VOICE3.say('g_enter'); saveNow(); }
function home() { const s = G.world.spawn; GAME3D.tp(s.x, s.y, s.z); if (count('win') === 1) CREDITS.start(); saveNow(); }
// places for Ender Walkers to appear on the island
function ground(x, z) { const l = land(x, z, G.seed); return l ? l.top + 1 : 0; }
return { CX, CZ, TOP, GATE, EDGE, bind(api) { E = api; }, here, inside, start, chunk, spires, on, tick, update, hit, burst, boss, link, slay, putEye, enter, ground, get going() { return going; } };
})();
