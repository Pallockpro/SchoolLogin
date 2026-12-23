"use strict";
// =====================================================================
//  Players in 3D worlds: how a body moves, and the other people in the
//  world. js/share3d.js decides what is sent, js/net3d.js sends it.
// =====================================================================
// Works out when to show what somebody sent. Messages arrive early and
// late; this plays them back with a small, steady delay so that nobody
// stutters. It adapts to how uneven the connection is.
class Playback {
  constructor(every) { this.every = every; this.base = null; this.uneven = 20; this.delay = every + 60; this.last = 0; }
  hear(sent, now = performance.now()) { const d = now - sent; if (this.base === null || d < this.base || d - this.base > 4000) this.base = d; else this.base += Math.min(.3, (d - this.base) * .002); const late = d - this.base; this.uneven += (late - this.uneven) * (late > this.uneven ? .4 : .01); }
  time(now = performance.now()) { const want = clamp(this.every + 15 + this.uneven * 1.4, this.every + 25, 450), step = Math.min(60, now - this.last) * .12; this.last = now; this.delay += clamp(want - this.delay, -step, step); return now - this.base - this.delay; }
}
const PLAYERS3 = (() => {
const SILENT = 10000;      // gone without a goodbye: take them out after this long
const EVERY = 50, JUMP = 9, near = (a, b, k) => a + (b - a) * k, wrap = a => a - Math.round(a / TAU) * TAU;
const FLAG = { onGround: 1, wet: 2, fly: 4, sneak: 8, run: 16, lad: 32, sit: 64, dead: 128, eat: 256, glide: 512 };

// ---------------------------------------------------------------------
//  Body language. Worked out once per frame for each player, then used
//  for the picture and the shadow alike.
// ---------------------------------------------------------------------
const REST = { yaw: 0, sn: 0, go: 0, run: 0, air: 0, up: 0, swim: 0, fly: 0, climb: 0, glide: 0, v: 0, step: 0 };
function pose(p, dt) {
  const o = p.po || (p.po = Object.assign({}, REST, { yaw: p.yaw })), to = (n, t, r) => { o[n] += (t - o[n]) * Math.min(1, dt * r); }, sit = !!p.boat, v = Math.hypot(p.vx, p.vz), d = wrap(o.yaw - p.yaw);
  let want = o.yaw; if (v > .6) { let m = wrap(Math.atan2(-p.vx, -p.vz) - p.yaw); if (Math.abs(m) > Math.PI / 2 + .2) m = wrap(m + Math.PI); want = p.yaw + clamp(m, -.8, .8); } else if (p.swing > 0 || p.bow > 0) want = p.yaw; else if (Math.abs(d) > .7) want = p.yaw + Math.sign(d) * .7;
  o.yaw += wrap(want - o.yaw) * Math.min(1, dt * 10); if (Math.abs(wrap(o.yaw - p.yaw)) > 1.2) o.yaw = p.yaw + Math.sign(wrap(o.yaw - p.yaw)) * 1.2;
  const loose = !p.onGround && !p.wet && !p.fly && !p.lad && !sit && !p.glide; p.bank3 = near(p.bank3 || 0, p.glide ? clamp(wrap(p.yaw - (p.yaw3 === undefined ? p.yaw : p.yaw3)) / Math.max(dt, .004) * .3, -.7, .7) : 0, Math.min(1, dt * 5)); p.yaw3 = p.yaw; if (p.glide) o.yaw = p.yaw; o.v = v;
  to('sn', p.sneak && !p.fly && !sit ? 1 : 0, 12); to('glide', p.glide ? 1 : 0, 9); to('go', sit || p.fly || p.glide ? 0 : clamp(v / 4.3, 0, 1) * (loose ? .45 : 1), 10); to('run', v > 4.9 && !p.fly && !p.glide && !p.wet && !sit ? 1 : 0, 7);
  to('air', loose ? 1 : 0, loose ? 8 : 16); to('up', loose ? clamp(p.vy / 7, -1, 1) : 0, 9); to('swim', p.wet && !p.onGround && !sit && v > .9 ? 1 : 0, 5); to('fly', p.fly ? 1 : 0, 6); to('climb', p.lad && !p.onGround ? 1 : 0, 9); return o;
}

// ---------------------------------------------------------------------
//  Other people
// ---------------------------------------------------------------------
class Other {
  constructor(id, name) { Object.assign(this, { id, name: String(name || 'Player').slice(0, 20), x: 0, y: -99, z: 0, r: .3, h: 1.8, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 20, d: { hp: 20, player: true }, alive: true, deathT: 0, arm: [null, null, null, null], hold: 0, boat: null, swing: 0, bow: 0, eat: 0, hurtT: 0, anim: 0, bob: 0, onGround: true, wet: false, fly: false, sneak: false, run: false, lad: false, actN: 0, snaps: [], seen: false, heard: performance.now(), clock: new Playback(EVERY), skin: null, crack: null, boatId: 0, room: 1, lag: -1 }); }
  get held() { return this.hold ? { id: this.hold, n: 1 } : null; }
  push(m) { const s = this.snaps; if (![m.x, m.y, m.z, m.w, m.p, m.s].every(Number.isFinite)) return; this.clock.hear(m.s); const l = s[s.length - 1]; if (l && Math.hypot(m.x - l.m.x, m.y - l.m.y, m.z - l.m.z) > JUMP) s.length = 0; if (l && m.s <= l.at) return; s.push({ at: m.s, m }); if (s.length > 40) s.shift(); if (!this.seen) { this.seen = true; Object.assign(this, { x: m.x, y: m.y, z: m.z, yaw: m.w, pitch: m.p, actN: m.n }); } this.room = m.r; if (Number.isFinite(m.l)) this.lag = m.l; }
  move(dt) {
    const s = this.snaps; if (!s.length) return; const t = this.clock.time(); while (s.length > 2 && s[1].at <= t) s.shift(); const a = s[0], b = s[1] || a, k = b === a ? 1 : clamp((t - a.at) / Math.max(1, b.at - a.at), 0, 1.5), m = k >= 1 ? b.m : a.m;   // a late message: keep going a moment
    const x = near(a.m.x, b.m.x, k), y = near(a.m.y, b.m.y, k), z = near(a.m.z, b.m.z, k); if (dt > 0) { const q = Math.min(1, dt * 14), far = Math.hypot(x - this.x, y - this.y, z - this.z) > JUMP; if (far) this.vx = this.vy = this.vz = 0; else { this.vx += ((x - this.x) / dt - this.vx) * q; this.vy += ((y - this.y) / dt - this.vy) * q; this.vz += ((z - this.z) / dt - this.vz) * q; } }
    this.x = x; this.y = y; this.z = z; this.yaw = a.m.w + wrap(b.m.w - a.m.w) * Math.min(1, k); this.pitch = near(a.m.p, b.m.p, Math.min(1, k)); const f = m.f | 0; for (const n of ['onGround', 'wet', 'fly', 'sneak', 'run', 'lad', 'glide']) this[n] = !!(f & FLAG[n]);
    this.boatId = f & FLAG.sit ? m.bo | 0 : 0; this.boat = f & FLAG.sit ? { yaw: +m.by || 0 } : null; this.crack = m.c || null; this.eat = f & FLAG.eat ? .5 : 0; this.bow = clamp(+m.b || 0, 0, 1); this.alive = !(f & FLAG.dead); this.deathT = this.alive ? 0 : this.deathT + dt; this.hold = ITEM[m.h] ? m.h : 0; this.arm = [0, 1, 2, 3].map(i => { const id = m.a && m.a[i]; return ITEM[id] && ITEM[id].kind === 'armor' ? { id, n: 1 } : null; });
    if (m.n !== this.actN) { this.actN = m.n; if (m.k !== 'mine' || this.swing < .15) this.swing = 1; } this.swing = Math.max(0, this.swing - dt * 3.4); this.hurtT -= dt; this.anim += Math.hypot(this.vx, this.vz) * dt * 2.7;
  }
}
const others = new Map();
// this player, small enough to send twenty times a second. s is when, r whether there is room for more items.
function state() {
  const p = G.player, r = v => Math.round(v * 1000) / 1000, m = p.mine; let f = 0; for (const n of ['onGround', 'wet', 'fly', 'sneak', 'run', 'lad', 'glide']) if (p[n]) f |= FLAG[n]; if (p.boat) f |= FLAG.sit; if (!p.alive) f |= FLAG.dead; if (p.eat > 0) f |= FLAG.eat;
  const o = { t: 'me', s: Math.round(performance.now()), x: r(p.x), y: r(p.y), z: r(p.z), w: r(wrap(p.yaw)), p: r(p.pitch), f, h: p.held ? p.held.id : 0, a: p.arm.map(a => a ? a.id : 0), b: r(p.bow), n: p.actN, k: p.actK, r: p.inv.includes(null) ? 1 : p.inv.filter(q => q && !ITEM[q.id].dur && q.n < maxStack(q.id)).map(q => q.id) };
  o.l = Math.round(NET.lag); if (m.p > 0) o.c = [m.x, m.y, m.z, Math.min(9, m.p * 10 | 0)]; if (p.boat) { o.bo = p.boat.nid | 0; o.by = r(p.boat.yaw); } return o;
}
// each frame: everyone else moves on
function frame(dt) { for (const [id, o] of others) { if (performance.now() - o.heard > SILENT && o.seen) { o.seen = false; o.snaps.length = 0; continue; } o.move(dt); if (o.seen) pose(o, dt); } }
function add(id, info) { let o = others.get(id); if (!o) others.set(id, o = new Other(id, info.name)); o.name = info.name; return o; }
function drop(id) { const o = others.get(id); others.delete(id); return o; }
function heard(id, m) { const o = others.get(id); if (!o) return; o.heard = performance.now(); o.push(m); }
return { pose, REST, frame, state, add, drop, heard, EVERY, get: id => others.get(id), clear() { others.clear(); }, get list() { return others.values(); }, get count() { return others.size; } };
})();
