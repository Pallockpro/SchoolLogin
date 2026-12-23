"use strict";
// =====================================================================
//  One world, several players.
//
//  The player who opened the world is the host: creatures, water, fields,
//  furnaces, arrows and items on the ground are worked out there, once.
//  Everybody else (the guests) sees the result and sends wishes:
//  "break this block", "put that there", "hit this creature".
//  A guest's own wish shows at once; if the host disagrees, it is undone.
//
//  Chests and furnaces: a guest sends what changed in a slot, from what to
//  what. The host checks that against the real thing, so two people taking
//  the same stack can never double it, and nothing gets lost.
// =====================================================================
const SHARE = (() => {
const KINDS = ['pig', 'cow', 'sheep', 'chicken', 'settler', 'grubber', 'thornback', 'skitter', 'boomcap', 'ender', 'dragon', 'crystal', 'zpig', 'ashen', 'blaze', 'ghast', 'magma', 'magmini', 'fball'], SIGHT = 60, r2 = v => Math.round(v * 100) / 100;
let role = '', me = 0, hostId = 0, ids = 0;              // '' alone, 'host' or 'guest'
const net = () => GAME3D.net, send = (to, m, loose) => NET.relay(to, m, loose), all = (m, loose) => send('*', m, loose);
const to = (id, m, loose) => { if (id && role) send(id, m, loose); }, tell = m => send(0, m);   // tell the host
const copy = s => s ? Object.assign({}, s) : null, slotOK = s => !!s && !!ITEM[s.id] && Number.isInteger(s.n) && s.n > 0 && s.n <= maxStack(s.id) && (s.d === undefined || (s.d >= 0 && s.d <= (ITEM[s.id].dur || 0)));
const clean = s => slotOK(s) ? (s.d === undefined ? { id: s.id, n: s.n } : { id: s.id, n: s.n, d: s.d }) : null, xyz = m => [m.x, m.y, m.z].every(Number.isInteger) && m.y > 0 && m.y < 96;
const near = (o, x, y, z, d) => Math.hypot(o.x - x, o.y - y, o.z - z) < d;

// ---------------------------------------------------------------------
//  Blocks
// ---------------------------------------------------------------------
let batch = [], edits = [], used = [];
function block(x, y, z, old, id, mine) { if (role === 'host') batch.push(x, y, z, id); else if (mine) edits.push(x, y, z, old, id); }
// a change that may be in a part of the world that is not loaded here
function put(x, y, z, id) { const N = net(); if (N.chunkAt(x, z)) { N.setB(x, y, z, id); return; } const k = N.ck(x >> 4, z >> 4), E = N.W.edits; let e = E.get(k); if (!e) E.set(k, e = new Map()); e.set(y * 256 + (z & 15) * 16 + (x & 15), id); }
function guestBuilds(o, m) {
  const N = net(), l = m.l, cells = []; if (!Array.isArray(l) || l.length > 200 || l.length % 5) return; let ok = true;
  for (let i = 0; i < l.length; i += 5) { const [x, y, z, old, id] = l.slice(i, i + 5); if (![x, y, z, id].every(Number.isInteger) || y < 1 || y > 95 || (id && !BLOCK[id]) || (id && BLOCK[id].unb)) return; N.ensure(x >> 4, z >> 4); const cur = N.get(x, y, z); cells.push([x, y, z, cur, id]); if (cur !== old && cur !== id && !(BLOCK[cur] && BLOCK[old] && (!cur || BLOCK[cur].rep) && (!old || BLOCK[old].rep))) ok = false; }
  if (!ok) { send(o.id, { t: 'b', l: cells.flatMap(c => c.slice(0, 4)) }); for (const id of m.u || []) if (ITEM[id]) send(o.id, { t: 'give', s: newSlot(id, 1) }); return; }
  for (const [x, y, z, , id] of cells) { N.setB(x, y, z, id); const k = x + ',' + y + ',' + z; if (N.isChest(id) && !N.W.chests.get(k)) N.W.chests.set(k, new Array(27).fill(null)); if (N.isFurn(id) && !N.W.furn.get(k)) N.W.furn.set(k, BLOCKS3.newFurnace()); if (id === T.WHEAT0) N.W.crops.set(k, 0); }
  const [x, y, z, , id] = cells[cells.length - 1]; if (id) sfxAt(N.nearMe(x, y, z), 'place', N.matOf(id)); for (const c of cells) N.settle(c[0], c[1], c[2]);
}

// ---------------------------------------------------------------------
//  Chests and furnaces
// ---------------------------------------------------------------------
const F3 = ['in', 'fuel', 'out'], same = (a, b) => (!a && !b) || (!!a && !!b && a.id === b.id && a.n === b.n && a.d === b.d);
const slotsOf = k => { const W = net().W, c = W.chests.get(k), f = W.furn.get(k); return f ? F3.map(n => f[n]) : c ? c.slice() : null; };
const setSlot = (k, i, v) => { const W = net().W, f = W.furn.get(k); if (f) { f[F3[i]] = v; f.dirty = true; } else W.chests.get(k)[i] = v; };
// "this slot goes from a to b" when it really holds cur: the new content, or undefined when that cannot be
function change(cur, a, b) {
  if (same(cur, a)) return copy(b); const id = (a || b || {}).id; if (!id || ITEM[id].dur || (a && b && a.id !== b.id) || (cur && cur.id !== id)) return undefined;
  const n = (cur ? cur.n : 0) + (b ? b.n : 0) - (a ? a.n : 0); return n < 0 || n > maxStack(id) ? undefined : n ? { id, n } : null;
}
// --- the host's side
const viewers = new Map();   // key → Map(player id → { q: last wish handled, e: era })
// After a refused wish a new era starts. Wishes of the old era are refused as well: they were made with things the guest never had.
const shown = new Map();     // key → what the viewers were last told
const stateOf = k => { const f = net().W.furn.get(k), s = slotsOf(k); return s && { t: 'box', k, s, f: f ? [r2(f.burn), r2(f.max), r2(f.cook)] : 0 }; };
function hostLook(o, m) { const N = net(), k = String(m.k), [x, y, z] = k.split(',').map(Number); if (![x, y, z].every(Number.isInteger) || !near(o, x, y, z, 12)) return; N.ensure(x >> 4, z >> 4); const id = N.get(x, y, z); if (N.isChest(id) && !N.W.chests.get(k)) N.W.chests.set(k, new Array(27).fill(null)); else if (N.isFurn(id) && !N.W.furn.get(k)) N.W.furn.set(k, BLOCKS3.newFurnace()); if (!N.isChest(id) && !N.isFurn(id)) { send(o.id, { t: 'box', k, gone: 1 }); return; } if (!viewers.has(k)) viewers.set(k, new Map()); viewers.get(k).set(o.id, { q: 0, e: 0 }); send(o.id, Object.assign(stateOf(k), { open: 1, q: 0, e: 0 })); }
function hostUnlook(id, k) { const v = viewers.get(k); if (v) { v.delete(id); if (!v.size) { viewers.delete(k); shown.delete(k); } } }
function hostOp(o, m) {
  const v = viewers.get(m.k), s = v && v.has(o.id) && slotsOf(m.k); if (!s || !Array.isArray(m.d)) { send(o.id, { t: 'box', k: m.k, gone: 1 }); return; }
  const next = new Map(), furn = !!net().W.furn.get(m.k), seat3 = v.get(o.id); let ok = m.e === seat3.e;
  if (ok) for (const [i, a0, b0] of m.d) { const a = clean(a0), b = clean(b0); if (!(i >= 0 && i < s.length) || (a0 && !a) || (b0 && !b)) { ok = false; break; } const r = change(next.has(i) ? next.get(i) : s[i], a, b); if (r === undefined || (furn && r && i === 2 && (!a || r.n > (s[2] ? s[2].n : 0))) || (furn && r && i === 1 && !BLOCKS3.fuel(r.id))) { ok = false; break; } next.set(i, r); }
  if (ok) { for (const [i, r] of next) setSlot(m.k, i, r); refresh(m.k); } else if (m.e === seat3.e) seat3.e++; seat3.q = m.q; tellBox(m.k);
}
function tellBox(k) { const st = stateOf(k), v = viewers.get(k); if (!st || !v) return; shown.set(k, JSON.stringify(st.s)); for (const [id, seen] of v) send(id, Object.assign({}, st, seen)); }
const refresh = k => { if (invOpen && (chestKey === k || GUI3.open3 === k)) renderInventory(); };
let simmerT = 0;
function hostBoxes(dt) { simmerT -= dt; const beat = simmerT <= 0; if (beat) simmerT = .4; for (const k of viewers.keys()) { const s = slotsOf(k); if (!s) continue; const f = net().W.furn.get(k); if (JSON.stringify(s) !== shown.get(k) || (beat && f && f.burn > 0)) tellBox(k); } }
// the block is gone: whoever was looking inside is told
function gone(k) { const v = viewers.get(k); if (!v) return; for (const id of v.keys()) send(id, { t: 'box', k, gone: 1 }); viewers.delete(k); shown.delete(k); }
// --- the guest's side
let box = null, asked = null;   // box: { k, srv, base, pend: [{ q, d }], q }
function look(k, kind) { if (asked) return; asked = { k, kind, t: setTimeout(() => { asked = null; GAME3D.chestReady(''); toast('No answer from the host', '#fca5a5', 2); }, 5000) }; tell({ t: 'look', k }); }
function fill() { // what we show: the host's truth plus our own wishes that are still on their way
  const W = net().W, s = box.srv.map(copy); for (const p of box.pend) for (const [i, a, b] of p.d) { const r = change(s[i], a, b); if (r !== undefined) s[i] = r; } box.base = s.map(copy); if (box.f) { let f = W.furn.get(box.k); if (!f) W.furn.set(box.k, f = BLOCKS3.newFurnace()); F3.forEach((n, i) => { f[n] = s[i]; }); } else W.chests.set(box.k, s);
}
// did something change in the open box since the last look? then that is a wish
function check() {
  if (role !== 'guest' || !box || box.shut) return; const s = slotsOf(box.k); if (!s) return; const d = []; s.forEach((v, i) => { if (!same(v, box.base[i])) d.push([i, copy(box.base[i]), copy(v)]); }); if (!d.length) return;
  box.q++; box.pend.push({ q: box.q, e: box.e, d }); box.base = s.map(copy); tell({ t: 'op', k: box.k, q: box.q, e: box.e, d }); bagSoon();
}
// a wish was refused: take back what we got from it and return what we gave
function undo(p) {
  const P = G.player, n = new Map(), got = [], gave = []; for (const [, a, b] of p.d) { if (a) { if (ITEM[a.id].dur) got.push(a); else n.set(a.id, (n.get(a.id) || 0) + a.n); } if (b) { if (ITEM[b.id].dur) gave.push(b); else n.set(b.id, (n.get(b.id) || 0) - b.n); } }
  for (let i = got.length - 1; i >= 0; i--) { const j = gave.findIndex(q => same(q, got[i])); if (j >= 0) { gave.splice(j, 1); got.splice(i, 1); } }   // a tool that only moved from one slot of the box to another was never ours
  const loseTool = s => { if (same(cursorSlot, s)) { cursorSlot = null; return; } const i = P.inv.findIndex(q => same(q, s)); if (i >= 0) P.inv[i] = null; else lose(s.id, 1); };
  const lose = (id, k) => { if (cursorSlot && cursorSlot.id === id) { const c = Math.min(k, cursorSlot.n); cursorSlot.n -= c; k -= c; if (!cursorSlot.n) cursorSlot = null; } if (k) k = removeItem(P.inv, id, k); if (k) GUI3.takeFromGrid(id, k); };
  for (const [id, k] of n) if (k > 0) lose(id, k); else if (k < 0) gain({ id, n: -k }, true); for (const s of gave) gain(s, true); for (const s of got) loseTool(s); sfx('no');
}
function gain(s, quiet) { const P = G.player, n = s.n, left = stow(P.inv, s, INV_ORDER); if (n - left > 0 && !quiet) { onPickup(s.id, n - left); sfx('pickup'); } if (left) tell({ t: 'drop', s: Object.assign({}, s, { n: left }), p: [P.x, P.y + 1, P.z, 0, 2, 0], w: 2 }); if (invOpen) renderInventory(); bagSoon(); }
function onBox(m) {
  if (asked && asked.k === m.k) { const a = asked; clearTimeout(a.t); asked = null; if (m.gone) { GAME3D.chestReady(''); return; } if (STATE !== 'playing' || invOpen) { GAME3D.chestReady(''); tell({ t: 'unlook', k: m.k }); return; } box = { k: m.k, f: !!m.f, srv: m.s, pend: [], q: 0, e: 0 }; fill(); heat(m); if (box.f) { GUI3.use('furnace', m.k); openInventory(null); } else GAME3D.chestReady(m.k); return; }
  if (!box || box.k !== m.k) return; check(); const no = m.gone || m.e > box.e; if (no) { for (const p of box.pend.reverse()) if (m.gone || p.e < m.e) undo(p); box.pend = []; box.e = m.e; }
  if (m.gone) { const open = !box.shut; box = null; if (open && invOpen) { closeInventory(); toast('It is gone', '#fca5a5', 2); } return; }
  const was = JSON.stringify(box.base); box.srv = m.s; box.pend = box.pend.filter(p => p.q > m.q); fill(); heat(m); if (box.shut) { if (!box.pend.length) box = null; } else if (no || JSON.stringify(box.base) !== was) refresh(m.k);
}
const heat = m => { const f = m.f && net().W.furn.get(m.k); if (f) [f.burn, f.max, f.cook] = m.f; };
// between two messages the fire keeps burning
function simmer(dt) { const f = box && box.f && net().W.furn.get(box.k); if (!f) return; if (f.burn > 0) { f.burn = Math.max(0, f.burn - dt); if (f.in && BLOCKS3.SMELT[f.in.id]) f.cook = Math.min(BLOCKS3.COOK, f.cook + dt); } }
function closed() { if (role === 'guest' && box && !box.shut) { check(); box.shut = true; tell({ t: 'unlook', k: box.k }); if (!box.pend.length) box = null; } }

// ---------------------------------------------------------------------
//  What the host shows its guests
// ---------------------------------------------------------------------
let snapT = 0, itemT = 0, clockT = 0, lootT = 0; const told = new Map();   // player id → last item list
const nid = m => m.nid || (m.nid = ++ids);
function creaturesFor(o) {
  const l = [], b = []; for (const m of G.mobs) { if (m.dead || !(m.d.own ? END3.inside(o) : near(o, m.x, m.y, m.z, m.d.far || SIGHT))) continue; l.push(nid(m), KINDS.indexOf(m.type), r2(m.x), r2(m.y), r2(m.z), r2(m.yaw), Math.ceil(m.hp), (m.hurtT > 0 ? 1 : 0) | (m.dying ? 2 : 0) | (m.fuse > 0 ? 4 : 0) | (m.onGround ? 8 : 0) | (m.burn > 0 ? 16 : 0) | (m.mad > 0 ? 32 : 0), r2(m.hy || 0), r2(m.nod || 0)); }
  for (const q of G.boats) if (!q.dead && near(o, q.x, q.y, q.z, SIGHT)) b.push(nid(q), r2(q.x), r2(q.y), r2(q.z), r2(q.yaw)); const open = new Set(); const own = GAME3D.openChest; if (own) open.add(own); for (const [k, v] of viewers) if (net().W.chests.get(k) && [...v.keys()].some(id => id !== o.id)) open.add(k); return { t: 'm', s: Math.round(performance.now()), l, b, o: [...open] };
}
function itemsFor(o) { const l = []; for (const d of G.drops) if (!d.dead && near(o, d.x, d.y, d.z, 40)) l.push([nid(d), d.slot.id, d.slot.n, d.slot.d === undefined ? -1 : d.slot.d, r2(d.x), r2(d.y), r2(d.z)]); return l; }
const lootFor = o => GAME3D.looted(o.x, o.z);
const sleepers = new Set();
function hostTick(dt) {
  if (batch.length) { all({ t: 'b', l: batch }); batch = []; } hostBoxes(dt); snapT -= dt; itemT -= dt; clockT -= dt; lootT -= dt;
  for (const b of G.boats) b.rider = null; for (const o of PLAYERS3.list) if (o.boatId) { const b = G.boats.find(q => q.nid === o.boatId); if (b) seat(b, o); }
  const seen = [...PLAYERS3.list].filter(o => o.seen); if (snapT <= 0) { snapT = .1; for (const o of seen) send(o.id, creaturesFor(o), true); }
  if (itemT <= 0) { itemT = .1; for (const o of seen) { const l = itemsFor(o), s = JSON.stringify(l), q = told.get(o.id); if (!q || q.s !== s || q.t++ > 20) { told.set(o.id, { s, t: 0 }); send(o.id, { t: 'd', l }); } } }
  if (clockT <= 0) { clockT = 3; all({ t: 'c', time: G.time, day: G.dayCount, sh: G.eyes, end: G.end.dead, mode: G.creative ? 1 : 0, g: net().W.gates }); } if (lootT <= 0) { lootT = 8; for (const o of seen) { const l = lootFor(o); if (l.join() !== o.lootWas) { o.lootWas = l.join(); send(o.id, { t: 'loot', l }); } } }
  if (sleepers.size) { const up = [G.player.alive && 0, ...seen.filter(o => o.alive).map(o => o.id)].filter(q => q !== false); if (up.every(q => sleepers.has(q))) { sleepers.clear(); if (G.time > .3) G.dayCount++; G.time = .012; all({ t: 'dawn', time: G.time, day: G.dayCount }); dawn(); } }
}
const seat = (b, o) => { b.rider = o; b.x = o.x; b.y = o.y - .1; b.z = o.z; b.yaw = o.boat ? o.boat.yaw : b.yaw; b.vx = b.vy = b.vz = 0; };

// ---------------------------------------------------------------------
//  What a guest sees of it
// ---------------------------------------------------------------------
const clock = new Playback(100), beasts = new Map(), floats = new Map(), bits = new Map(); let lids = [];
function onCreatures(m) {
  clock.hear(m.s); lids = Array.isArray(m.o) ? m.o : []; const l = m.l, got = new Set(), N = net();
  for (let i = 0; i < l.length; i += 10) { const [id, kind, x, y, z, yaw, hp, f, hy, nod] = l.slice(i, i + 10); got.add(id); let b = beasts.get(id); if (!b) { b = N.mob(KINDS[kind], x, y, z, hp); Object.assign(b, { nid: id, yaw, snaps: [], hp }); beasts.set(id, b); } b.snaps.push({ at: m.s, x, y, z, yaw }); if (b.snaps.length > 12) b.snaps.shift(); if (f & 1 && b.hurtT <= 0) { b.hurtT = .35; if (hp < b.hp) { const d = N.nearMe(x, y, z); sfxAt(d, 'thump'); sfxAt(d, 'cry', b.type); } } if (f & 2 && !b.dying) { b.dying = .001; sfxAt(N.nearMe(x, y, z), 'cry', b.type + '!'); } b.lit = !!(f & 4); b.onGround = !!(f & 8); b.burning = !!(f & 16); b.mad = b.seen = f & 32 ? 1 : 0; b.hp = hp; b.hyT = hy; b.nodT = nod; }
  for (const [id, b] of beasts) if (!got.has(id)) { if (!b.dying) b.dead = true; if (b.dying || b.dead) beasts.delete(id); } G.mobs = G.mobs.filter(q => q.dying && !beasts.has(q.nid)).concat([...beasts.values()]);
  got.clear(); for (let i = 0; i < m.b.length; i += 5) { const [id, x, y, z, yaw] = m.b.slice(i, i + 5); got.add(id); let b = floats.get(id); if (!b) { b = N.newBoat(x, y, z, yaw); b.nid = id; b.snaps = []; floats.set(id, b); } if (b !== G.player.boat) { b.snaps.push({ at: m.s, x, y, z, yaw }); if (b.snaps.length > 12) b.snaps.shift(); } else b.snaps.length = 0; }
  for (const [id, b] of floats) if (!got.has(id)) { b.dead = true; floats.delete(id); } G.boats = [...floats.values()];
}
const turnTo = (a, b, k) => a + (((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;
function glide(o, t) { const s = o.snaps; if (!s || !s.length) return; while (s.length > 2 && s[1].at <= t) s.shift(); const a = s[0], b = s[1] || a, k = a === b ? 1 : clamp((t - a.at) / Math.max(1, b.at - a.at), 0, 1.3); o.x = lerp(a.x, b.x, k); o.y = lerp(a.y, b.y, k); o.z = lerp(a.z, b.z, k); o.yaw = turnTo(a.yaw, b.yaw, Math.min(1, k)); }
function creatures(dt) {
  if (clock.base === null) return; const t = clock.time(); for (const m of G.mobs) {
    m.hurtT -= dt; if (m.dying) { m.dying += dt; m.hurtT = .2; if (m.dying > (m.d.boss ? 6.1 : .85)) { m.dead = true; net().puff(m.x, m.y + .35, m.z, 16, ['#ffffff', '#dfe6f2', '#c1cadb'], 2.4, -1.5); sfxAt(net().nearMe(m.x, m.y, m.z), 'pop'); } } const x = m.x, z = m.z; glide(m, t); const v = Math.min(9, Math.hypot(m.x - x, m.z - z) / dt); m.v2 = lerp(m.v2 || 0, v, Math.min(1, dt * 10)); m.vx = m.vz = 0;
    m.anim += m.v2 * dt * 3.2; m.gait += (clamp(m.v2 / 2, 0, 1) - m.gait) * Math.min(1, dt * 9); if (m.lit && !m.fuse && m.type === 'boomcap') sfxAt(net().nearMe(m.x, m.y, m.z), 'fuse'); m.fuse = m.lit ? m.fuse + dt : Math.max(0, m.fuse - dt * 1.4); const k = Math.min(1, dt * 8); m.hy = lerp(m.hy || 0, m.hyT || 0, k); m.nod = lerp(m.nod || 0, m.nodT || 0, k);
  }
  for (const b of G.boats) { b.rider = null; if (b !== G.player.boat) glide(b, t); } for (const o of PLAYERS3.list) if (o.boatId) { const b = floats.get(o.boatId); if (b && b !== G.player.boat) seat(b, o); }
}
function onItems(m) { const got = new Set(); for (const [id, item, n, d, x, y, z] of m.l) { if (!ITEM[item]) continue; got.add(id); let q = bits.get(id); if (!q) bits.set(id, q = { nid: id, x, y, z, r: .12, h: .25, vx: 0, vy: 0, vz: 0, age: 0, delay: 9, a: Math.random() * TAU, slot: null }); q.slot = d < 0 ? { id: item, n } : { id: item, n, d }; q.tx = x; q.ty = y; q.tz = z; } for (const id of bits.keys()) if (!got.has(id)) bits.delete(id); G.drops = [...bits.values()]; }
function things(dt) { for (const d of G.drops) { d.age += dt; d.a += dt * 1.8; const k = Math.min(1, dt * 14); d.x += (d.tx - d.x) * k; d.y += (d.ty - d.y) * k; d.z += (d.tz - d.z) * k; } }

// ---------------------------------------------------------------------
//  Arrows: everyone sees them fly, the host decides what they hit
// ---------------------------------------------------------------------
let shots = 0;
function arrow(a) { if (!role) return; const p = [a.x, a.y, a.z, a.vx, a.vy, a.vz].map(v => Math.round(v * 1000) / 1000); if (role === 'guest') { a.ghost = true; a.c = ++shots; tell({ t: 'arw', p, dmg: a.dmg, c: a.c, k: a.crit ? 1 : 0 }); } else all({ t: 'a', n: nid(a), p, f: a.fire | 0, m: a.mob ? 1 : 0, k: a.crit ? 1 : 0, by: a.by || me, c: a.c || 0 }); }
function landed(a) { if (role === 'host' && a.nid) all({ t: 'ax', n: a.nid }); }

// ---------------------------------------------------------------------
//  What a guest owns is kept in the host's world
// ---------------------------------------------------------------------
let bagT = 2, bagWas = '';
const bagSoon = () => { bagT = Math.min(bagT, .3); };
function bag() { const p = G.player, W = net().W, o = {}; for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'hp', 'food', 'inv', 'arm', 'sel', 'air', 'fly']) o[k] = p[k]; if (!p.alive) Object.assign(o, W.spawn, { hp: 20, food: 20, air: 10, fly: false }); return { p: o, loose: p.alive ? GUI3.loose() : [], spawn: W.spawn === W.home ? null : W.spawn, goals: G.goals, tut: G.tut, stats: G.stats }; }
function guestTick(dt) {
  if (edits.length) { tell({ t: 'set', l: edits, u: used }); edits = []; } used = []; check(); bagT -= dt; if (bagT > 0) return; bagT = 2; const b = bag(), s = JSON.stringify([b.p.inv, b.p.arm, b.loose, b.goals, Math.round(b.p.x), Math.round(b.p.z), Math.round(b.p.hp)]); if (s !== bagWas) { bagWas = s; tell({ t: 'bag', b }); }
}
let moveT = 0, moveWas = '', quiet = 0;
function tick(dt) {
  if (!role) return; moveT -= dt; quiet += dt; if (moveT <= 0) { moveT = PLAYERS3.EVERY / 1000; const m = PLAYERS3.state(), s = JSON.stringify(Object.assign({}, m, { s: 0 })); if (s !== moveWas || quiet > .5) { moveWas = s; quiet = 0; all(m, true); } } role === 'host' ? hostTick(dt) : guestTick(dt);
}

// ---------------------------------------------------------------------
//  Beds
// ---------------------------------------------------------------------
let bedT = 0;
function bed() { const f = $('fade'), g = G; G.sleeping = 1; f.textContent = ''; f.style.transition = 'opacity .9s'; f.style.opacity = .93; if (role === 'host') sleepers.add(0); else tell({ t: 'bed', on: 1 }); all({ t: 'sys', x: `${NET.name} is sleeping` }); clearTimeout(bedT); bedT = setTimeout(() => { if (G !== g || !G.sleeping) return; wake(); sleepers.delete(0); if (role === 'guest') tell({ t: 'bed', on: 0 }); toast('Everybody has to sleep at the same time', '#a5b4fc', 4); }, 9000); }
function wake() { G.sleeping = 0; $('fade').style.opacity = 0; }
function dawn() { const slept = G.sleeping; clearTimeout(bedT); wake(); if (slept) net().morning(); else { G.mobs = G.mobs.filter(m => role === 'guest' || !m.d.hostile || m.d.own); toast(`Good morning! Day ${G.dayCount}`, '#ffe9a8', 4); } }

// ---------------------------------------------------------------------
//  Messages
// ---------------------------------------------------------------------
const HOST = {   // from a guest, o is who
  brk(o, m) { if (xyz(m) && near(o, m.x, m.y, m.z, 12) && !net().breakFor(o.id, m.x, m.y, m.z, m.h)) send(o.id, { t: 'b', l: [m.x, m.y, m.z, net().get(m.x, m.y, m.z)] }); }, set: guestBuilds, look: hostLook, unlook: (o, m) => hostUnlook(o.id, m.k), op: hostOp,
  atk(o, m) { const b = G.mobs.find(q => q.nid === m.n); if (b && near(o, b.x, b.y, b.z, 9)) net().hurtMob(b, clamp(+m.dmg || 0, 0, 40), +m.dx || 0, +m.dz || 1, clamp(+m.kb || 7, 0, 12), o.id); },
  arw(o, m) { if (!Array.isArray(m.p) || !m.p.every(Number.isFinite)) return; const [x, y, z, vx, vy, vz] = m.p, a = { x, y, z, vx, vy, vz, dmg: clamp(+m.dmg || 1, 1, 12), t: 0, by: o.id, c: m.c | 0, crit: !!m.k }; G.proj.push(a); arrow(a); sfxAt(net().nearMe(x, y, z), 'bow', .8); },
  drop(o, m) { const s = clean(m.s); if (s && Array.isArray(m.p) && m.p.every(Number.isFinite)) net().drop(m.p[0], m.p[1], m.p[2], s, m.p[3], m.p[4], m.p[5], clamp(+m.w || .4, .2, 3)); },
  bag(o, m) { if (m.b && m.b.p && Array.isArray(m.b.p.inv)) net().W.folk.set(o.name.toLowerCase(), m.b); }, bput(o, m) { if (Array.isArray(m.p) && m.p.every(Number.isFinite) && G.boats.length < 60) G.boats.push(net().newBoat(...m.p)); }, hitb(o, m) { const b = G.boats.find(q => q.nid === m.n); if (b) net().hitBoat(b); },
  strike(o, m) { if (xyz(m) && near(o, m.x, m.y, m.z, 12)) { net().ensure(m.x >> 4, m.z >> 4); NETHER3.strike(m.x, m.y, m.z); } },
  // somebody stands in a Nether portal: find or build the other side, and let them see it before they arrive
  warp(o, m) { const [x, y, z] = Array.isArray(m.p) ? m.p : []; if (![x, y, z].every(Number.isInteger) || !near(o, x, y, z, 12)) return; net().ensure(x >> 4, z >> 4); const to = NETHER3.gateAt(x, y, z) && NETHER3.leads(x, y, z); if (batch.length) { all({ t: 'b', l: batch }); batch = []; } send(o.id, { t: 'warped', p: to || null }); },
  eye(o, m) { if (!xyz(m) || !near(o, m.x, m.y, m.z, 12)) return; net().ensure(m.x >> 4, m.z >> 4); if (!END3.putEye(m.x, m.y, m.z)) send(o.id, { t: 'give', s: newSlot(I.EYE, 1) }); }, bed(o, m) { m.on ? sleepers.add(o.id) : sleepers.delete(o.id); },
};
const GUEST = {   // from the host
  b(m) { for (let i = 0; i < m.l.length; i += 4) put(m.l[i], m.l[i + 1], m.l[i + 2], m.l[i + 3]); }, m: onCreatures, d: onItems, box: onBox, give: m => gain(m.s), hurt: m => GAME3D.hurt(m.dmg, m.why, m.dx, m.dz), kill(m) { G.stats.kills++; GOALS3.on('kill', m.k); }, boom: m => net().boomFx(m.x, m.y, m.z),
  fx(m) { if (m.by === me) return; const N = net(), d = N.nearMe(m.x, m.y, m.z); if (d < 24) { N.crumbs(m.x, m.y, m.z, m.id, 26); sfxAt(d, 'break', N.matOf(m.id)); } }, a(m) { if (m.by === me) { const g = G.proj.find(q => q.ghost && q.c === m.c && !q.nid); if (g) { g.nid = m.n; return; } } const [x, y, z, vx, vy, vz] = m.p; G.proj.push({ x, y, z, vx, vy, vz, t: 0, ghost: true, nid: m.n, mob: !!m.m, fire: m.f | 0, crit: !!m.k }); if (!m.f) sfxAt(net().nearMe(x, y, z), 'bow', .8); },
  ax(m) { const a = G.proj.find(q => q.nid === m.n); if (a) a.dead = true; }, c(m) { const d = m.time - G.time; G.time = Math.abs(d) > .003 && Math.abs(d) < .997 ? m.time : G.time + (Math.abs(d) < .5 ? d * .3 : 0); G.dayCount = m.day; if (!!m.mode !== !!G.creative) { G.creative = !!m.mode; if (!G.creative) G.player.fly = false; toast(`Game mode: ${G.creative ? 'Creative' : 'Survival'}`, '#a5f3fc', 3); } G.eyes = m.sh | 0; if (m.end) G.end.dead = 1; if (Array.isArray(m.g)) net().W.gates = m.g; },
  neth(m) { NETHER3.on(m.k, m.p); }, warped(m) { NETHER3.go(m.p); }, sh(m) { G.eyes = m.n | 0; }, end(m) { END3.on(m.k, m.p); }, dawn(m) { G.time = m.time; G.dayCount = m.day; dawn(); }, loot(m) { for (const k of m.l) if (!box || box.k !== k) net().W.chests.set(k, []); },
};
let waiting = null;   // messages that came before the world was ready
function take(from, m) {
  if (m.t === 'me') { PLAYERS3.heard(from, m); return; } if (m.t === 'world' && from === hostId) { arrive(m); return; } if (waiting) { if (from === hostId) waiting.push(m); return; } if (!role || !G || !G.is3D) return;
  const o = PLAYERS3.get(from); if (m.t === 'hit') { if (o) GAME3D.hurt(clamp(+m.dmg || 0, 0, 25), o.name, +m.dx || 0, +m.dz || 0); return; } if (m.t === 'crit' && Array.isArray(m.p) && m.p.every(Number.isFinite)) { net().critFx(...m.p); sfxAt(net().nearMe(m.p[0], m.p[1], m.p[2]), 'crit'); return; } if (m.t === 'ouch') { if (o && ['ouch', 'fallS', 'fallB'].includes(m.k)) { o.hurtT = .3; sfxAt(net().nearMe(o.x, o.y, o.z), m.k); } return; } if (m.t === 'named') { if (from === hostId && G.remote) { G.remote.name = tidyName(m.title) || G.remote.name; if (STATE === 'paused') $('pauseName').textContent = G.remote.name; } return; } if (m.t === 'sys') { if (o) say(String(m.x).slice(0, 120), 'sys'); return; }
  const f = role === 'host' ? o && o.seen && Object.hasOwn(HOST, m.t) && HOST[m.t] : from === hostId && Object.hasOwn(GUEST, m.t) && GUEST[m.t]; if (f) role === 'host' ? f(o, m) : f(m);
}

// ---------------------------------------------------------------------
//  Coming and going
// ---------------------------------------------------------------------
function meet(info) { const o = PLAYERS3.add(info.id, info); NET.skinFor(info).then(k => { o.skin = k; }); return o; }
function welcome(info) { // the host sends the whole world to somebody new
  const W = net().W, p = G.player, you = W.folk.get(info.name.toLowerCase()) || null, at = you ? you.p : p, edits = [...W.edits].map(([k, m]) => { const l = []; for (const [i, id] of m) l.push(i, id); return [k, l]; }); meet(info); told.delete(info.id);
  send(info.id, { t: 'world', seed: W.seed, gen: W.gen, mode: G.creative ? 'creative' : 'survival', title: CUR ? CUR.name : 'World', time: G.time, day: G.dayCount, eyes: G.eyes, end: G.end.dead, gates: W.gates, at: END3.inside(p) || NETHER3.inside(p) ? [W.home.x, W.home.y, W.home.z] : [p.x, p.y, p.z], you, edits, loot: lootFor(at) });
}
function arrive(m) {
  const inv = new Array(36).fill(null); if (m.mode === 'creative') [T.GRASS, T.COBBLE, T.PLANKS, T.LOG, T.GLASS, T.BRICK, T.LAMP, T.PLEAVES, T.TORCH].forEach((id, i) => { inv[i] = newSlot(id, 64); });
  const y = m.you, player = y ? y.p : { x: m.at[0], y: m.at[1] + .1, z: m.at[2], yaw: 0, pitch: -.1, hp: 20, food: 20, inv, arm: [null, null, null, null], sel: 0, air: 10, fly: false }, data = { edits: new Map(m.edits.map(([k, l]) => { const e = new Map(); for (let i = 0; i < l.length; i += 2) e.set(l[i], l[i + 1]); return [k, e]; })), chests: new Map(m.loot.map(k => [k, []])), furn: new Map(), crops: new Map(), boats: [], mobs: [], drops: [], seen: [], time: m.time, dayCount: m.day, run: 0, eyes: m.eyes | 0, end: Object.assign(END3.start(), { dead: m.end ? 1 : 0 }), gates: m.gates || [], player, loose: y ? y.loose : [], goals: y && y.goals || { done: {}, c: {} }, tut: y && y.tut || {}, stats: y && y.stats || { kills: 0, mined: 0, crafted: 0, placed: 0 } }; if (y && y.spawn) data.spawn = y.spawn;
  waiting = []; reset(); launch({ id: 'remote', name: m.title, kind: '3d', mode: m.mode, seed: m.seed, gen: m.gen, remote: true, fresh: !y }, data);
}
// the world is there: catch up on what happened while it was built
function started() { NET.wait(''); const q = waiting || []; waiting = null; for (const m of q) take(hostId, m); if (!G.goals.c) G.goals = { done: {}, c: {} }; if (GOALS3.skipWanted()) GOALS3.skip(true); }
function reset() { batch = []; edits = []; used = []; box = null; if (asked) clearTimeout(asked.t); asked = null; viewers.clear(); shown.clear(); told.clear(); sleepers.clear(); beasts.clear(); floats.clear(); bits.clear(); lids = []; clock.base = null; bagWas = moveWas = ''; bagT = 2; }
function host(info) { role = 'host'; me = hostId = info.me; reset(); PLAYERS3.clear(); for (const m of info.members) welcome(m); heartbeat(true); }
function guest(info) { role = 'guest'; me = info.me; hostId = info.host; reset(); waiting = []; PLAYERS3.clear(); for (const m of info.members) meet(m); }
// the last things to say before leaving
function farewell() { if (role !== 'guest' || waiting || !G || !G.is3D || G.isTitle) return; closeInventory(true); check(); if (edits.length) tell({ t: 'set', l: edits, u: used }); edits = []; tell({ t: 'bag', b: bag() }); }
function stop() { role = ''; waiting = null; reset(); PLAYERS3.clear(); heartbeat(false); if (G && G.boats) for (const b of G.boats) b.rider = null; }
function came(info) { if (role === 'host') welcome(info); else meet(info); say(`${info.name} joined`, 'sys'); }
function left(id, name) { const o = PLAYERS3.drop(id); for (const k of [...viewers.keys()]) hostUnlook(id, k); told.delete(id); sleepers.delete(id); if (o || name) say(`${name || o.name} left`, 'sys'); if (role === 'host') saveNow(); }
// Browsers stop drawing in a hidden tab. The host's world has to go on for the others, so a worker keeps the time.
let beat = null;
function heartbeat(on) { if (!on) { if (beat) beat.terminate(); beat = null; return; } if (beat) return; try { beat = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); let last = performance.now(); beat.onmessage = () => { const now = performance.now(), n = Math.min(12, Math.round((now - last) * .06)); if (n < 1) return; last += n / .06; if (now - last > 250) last = now; if (document.hidden && role === 'host') { for (let i = 0; i < n; i++) update(1 / 60); if (now - (saveNow.last ? performance.now() - (Date.now() - saveNow.last) : 0) > 30000) saveNow(); } }; } catch (e) { beat = null; } }
function eyes(n) { if (role === 'host') all({ t: 'sh', n }); }
return {
  get role() { return role; }, get me() { return me; }, get hostId() { return hostId; }, get lids() { return role === 'host' ? [...viewers.keys()].filter(k => net().W.chests.get(k)) : lids; },   // chests that others have open get loading() { return !!waiting; },
  block, used(id) { if (role === 'guest') used.push(id); }, brk(x, y, z, h) { tell({ t: 'brk', x, y, z, h }); }, fx(x, y, z, id, by) { if (role === 'host') all({ t: 'fx', x, y, z, id, by: by || me }); }, boom(x, y, z) { if (role === 'host') all({ t: 'boom', x, y, z }); },
  tell, to, take, tick, look, gone, check, closed, creatures, things, simmer, arrow, landed, bed, eyes, end(k, p) { if (role === 'host') all({ t: 'end', k, p }); }, nether(k, p) { if (role === 'host') all({ t: 'neth', k, p }); }, started, farewell, host, guest, stop, came, left, meet,
  hurt(o, dmg, why, dx, dz) { send(o.id, { t: 'hurt', dmg, why, dx, dz }); }, named(title) { if (role === 'host') all({ t: 'named', title }); }, crit(m) { if (role) all({ t: 'crit', p: [r2(m.x), r2(m.y), r2(m.z), m.h] }); }, ouch(k) { if (role) all({ t: 'ouch', k }); }, hit(o, dmg, dx, dz) { o.hurtT = .3; send(o.id, { t: 'hit', dmg, dx, dz }); }, fits: (o, id) => o.room === 1 || (Array.isArray(o.room) && o.room.includes(id)), nameOf: id => { const o = PLAYERS3.get(id); return o ? o.name : role === 'host' && !id ? NET.name : 'a player'; },
  died(why) { if (role) { const x = `${NET.name} was beaten by ${why}`; all({ t: 'sys', x }); say(x, 'sys'); } }, dbg: { viewers, change, get box() { return box; }, clock },
};
})();
