"use strict";
// =====================================================================
//  Players in 3D worlds: how a body moves, and the other people in the
//  world. Nothing here opens a connection. Whatever carries the messages
//  later (WebSocket, WebRTC...) only has to use these:
//
//    PLAYERS3.listen(msg => send(msg))      what this player does
//    PLAYERS3.take(id, msg)                 what somebody else did
//  and PLAYERS3.leave() when this player goes.
//
//  Messages are small plain objects, safe to send as JSON:
//    { t: 'hi', name }                      someone arrived
//    { t: 'me', x, y, z, w, p, f, h, a, n, k }   where and how they are, 15 times a second
//    { t: 'set', x, y, z, id }              they placed or broke a block
//    { t: 'hit', to, dmg, dx, dz }          they hit someone
//    { t: 'bye' }                           they left
//  Both sides need the same world first: hello() has the seed and every
//  changed block. Creatures, chests, furnaces and dropped items are still
//  each player's own.
// =====================================================================
const PLAYERS3 = (() => {
const LATE = 120;          // others are drawn this many ms in the past, so that there is always a next position to move to
const SILENT = 10000;      // gone without a goodbye: take them out after this long
const RATE = 1 / 15, JUMP = 9, near = (a, b, k) => a + (b - a) * k, wrap = a => a - Math.round(a / TAU) * TAU;
const FLAG = { onGround: 1, wet: 2, fly: 4, sneak: 8, run: 16, lad: 32, sit: 64, dead: 128, eat: 256 };

// ---------------------------------------------------------------------
//  Body language. Worked out once per frame for each player, then used
//  for the picture and the shadow alike.
// ---------------------------------------------------------------------
const REST = { yaw: 0, sn: 0, go: 0, run: 0, air: 0, up: 0, swim: 0, fly: 0, climb: 0, v: 0, step: 0 };
function pose(p, dt) {
  const o = p.po || (p.po = Object.assign({}, REST, { yaw: p.yaw })), to = (n, t, r) => { o[n] += (t - o[n]) * Math.min(1, dt * r); }, sit = !!p.boat, v = Math.hypot(p.vx, p.vz), d = wrap(o.yaw - p.yaw);
  let want = o.yaw; if (v > .6) { let m = wrap(Math.atan2(-p.vx, -p.vz) - p.yaw); if (Math.abs(m) > Math.PI / 2 + .2) m = wrap(m + Math.PI); want = p.yaw + clamp(m, -.8, .8); } else if (p.swing > 0 || p.bow > 0) want = p.yaw; else if (Math.abs(d) > .7) want = p.yaw + Math.sign(d) * .7;
  o.yaw += wrap(want - o.yaw) * Math.min(1, dt * 10); if (Math.abs(wrap(o.yaw - p.yaw)) > 1.2) o.yaw = p.yaw + Math.sign(wrap(o.yaw - p.yaw)) * 1.2;
  const loose = !p.onGround && !p.wet && !p.fly && !p.lad && !sit; o.v = v;
  to('sn', p.sneak && !p.fly && !sit ? 1 : 0, 12); to('go', sit || p.fly ? 0 : clamp(v / 4.3, 0, 1) * (loose ? .45 : 1), 10); to('run', v > 4.9 && !p.fly && !p.wet && !sit ? 1 : 0, 7);
  to('air', loose ? 1 : 0, loose ? 8 : 16); to('up', loose ? clamp(p.vy / 7, -1, 1) : 0, 9); to('swim', p.wet && !p.onGround && !sit && v > .9 ? 1 : 0, 5); to('fly', p.fly ? 1 : 0, 6); to('climb', p.lad && !p.onGround ? 1 : 0, 9); return o;
}

// ---------------------------------------------------------------------
//  Other people
// ---------------------------------------------------------------------
class Other {
  constructor(id, name) { Object.assign(this, { id, name: String(name || 'Player').slice(0, 20), x: 0, y: -99, z: 0, r: .3, h: 1.8, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 20, d: { hp: 20, player: true }, alive: true, deathT: 0, arm: [null, null, null, null], hold: 0, boat: null, swing: 0, bow: 0, eat: 0, hurtT: 0, anim: 0, bob: 0, onGround: true, wet: false, fly: false, sneak: false, run: false, lad: false, actN: 0, snaps: [], seen: false, heard: performance.now() }); }
  get held() { return this.hold ? { id: this.hold, n: 1 } : null; }
  push(m) { const now = performance.now(), s = this.snaps; if (![m.x, m.y, m.z, m.w, m.p].every(Number.isFinite)) return; const l = s[s.length - 1]; if (l && Math.hypot(m.x - l.m.x, m.y - l.m.y, m.z - l.m.z) > JUMP) s.length = 0; s.push({ at: now, m }); if (s.length > 40) s.shift(); if (!this.seen) { this.seen = true; Object.assign(this, { x: m.x, y: m.y, z: m.z, yaw: m.w, pitch: m.p, actN: m.n }); } }
  move(dt) {
    const s = this.snaps; if (!s.length) return; const t = performance.now() - LATE; while (s.length > 2 && s[1].at <= t) s.shift(); const a = s[0], b = s[1] || a, k = b === a ? 1 : clamp((t - a.at) / Math.max(1, b.at - a.at), 0, 1.6), m = k >= 1 ? b.m : a.m;   // a late message: keep going a moment
    const x = near(a.m.x, b.m.x, k), y = near(a.m.y, b.m.y, k), z = near(a.m.z, b.m.z, k); if (dt > 0) { const q = Math.min(1, dt * 14), far = Math.hypot(x - this.x, y - this.y, z - this.z) > JUMP; if (far) this.vx = this.vy = this.vz = 0; else { this.vx += ((x - this.x) / dt - this.vx) * q; this.vy += ((y - this.y) / dt - this.vy) * q; this.vz += ((z - this.z) / dt - this.vz) * q; } }
    this.x = x; this.y = y; this.z = z; this.yaw = a.m.w + wrap(b.m.w - a.m.w) * Math.min(1, k); this.pitch = near(a.m.p, b.m.p, Math.min(1, k)); const f = m.f | 0; for (const n of ['onGround', 'wet', 'fly', 'sneak', 'run', 'lad']) this[n] = !!(f & FLAG[n]);
    this.boat = f & FLAG.sit ? { yaw: this.yaw } : null; this.eat = f & FLAG.eat ? .5 : 0; this.bow = clamp(+m.b || 0, 0, 1); this.alive = !(f & FLAG.dead); this.deathT = this.alive ? 0 : this.deathT + dt; this.hold = ITEM[m.h] ? m.h : 0; this.arm = [0, 1, 2, 3].map(i => { const id = m.a && m.a[i]; return ITEM[id] && ITEM[id].kind === 'armor' ? { id, n: 1 } : null; });
    if (m.n !== this.actN) { this.actN = m.n; if (m.k !== 'mine' || this.swing < .15) this.swing = 1; } this.swing = Math.max(0, this.swing - dt * 3.4); this.hurtT -= dt; this.anim += Math.hypot(this.vx, this.vz) * dt * 2.7;
  }
}
const others = new Map(); let send = null, wait = 0, sent = '', idle = 0;
function mine() {
  const p = G.player, r = v => Math.round(v * 1000) / 1000; let f = 0; for (const n of ['onGround', 'wet', 'fly', 'sneak', 'run', 'lad']) if (p[n]) f |= FLAG[n]; if (p.boat) f |= FLAG.sit; if (!p.alive) f |= FLAG.dead; if (p.eat > 0) f |= FLAG.eat;
  return { t: 'me', x: r(p.x), y: r(p.y), z: r(p.z), w: r(wrap(p.yaw)), p: r(p.pitch), f, h: p.held ? p.held.id : 0, a: p.arm.map(a => a ? a.id : 0), b: r(p.bow), n: p.actN, k: p.actK };
}
const tell = m => { if (send) try { send(m); } catch (e) { console.error(e); } };
// each tick: say where we are when it changed, and once a second anyway
function tick(dt) { if (!send) return; wait -= dt; idle += dt; if (wait > 0) return; wait = RATE; const m = mine(), s = JSON.stringify(m); if (s === sent && idle < 1) return; sent = s; idle = 0; tell(m); }
// each frame: everyone else moves on
function frame(dt) { for (const [id, o] of others) { if (performance.now() - o.heard > SILENT) { others.delete(id); continue; } o.move(dt); if (o.seen) pose(o, dt); } }
function take(id, m) {
  if (!m || typeof m !== 'object' || !G || !G.is3D) return; let o = others.get(id);
  if (m.t === 'bye') { others.delete(id); return; } if (!o && (m.t === 'hi' || m.t === 'me')) others.set(id, o = new Other(id, m.name)); if (m.t === 'hi') { o.name = String(m.name || 'Player').slice(0, 20); return; }
  if (o) o.heard = performance.now(); if (m.t === 'me') o.push(m); else if (m.t === 'set') GAME3D.setFrom(m.x | 0, m.y | 0, m.z | 0, m.id | 0); else if (m.t === 'hit') GAME3D.hitBy(clamp(+m.dmg || 0, 0, 20), +m.dx || 0, +m.dz || 0, o ? o.name : 'another player');
}
function hit(o, dmg, dx, dz) { o.hurtT = .3; sfx('hit'); tell({ t: 'hit', to: o.id, dmg, dx, dz }); }
const hello = () => ({ seed: G.world.seed, gen: G.world.gen, mode: G.creative ? 'creative' : 'survival', time: G.time, day: G.dayCount, edits: [...G.world.edits].map(([k, m]) => [k, [...m]]) });
return { pose, REST, tick, frame, take, hit, hello, tell, leave() { tell({ t: 'bye' }); send = null; others.clear(); }, clear() { others.clear(); sent = ''; }, listen(f) { send = f; sent = ''; }, get on() { return !!send; }, get list() { return others.values(); }, get count() { return others.size; } };
})();
