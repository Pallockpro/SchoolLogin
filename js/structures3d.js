"use strict";
// =====================================================================
//  Structures of 3D worlds. Like in the classic game, the land is split
//  into big squares per kind of structure; each square gets one try at a
//  random spot, with a gap kept to its neighbours, and nothing is built
//  when the biome, height or slope is wrong. So most of the world is
//  empty, and finding something is special.
// =====================================================================
const STRUCT3 = (() => {
const OCEAN = 0, MEADOW = 1, FOREST = 2, SNOW = 3, DESERT = 4, HIGH = 5, BLOSSOM = 6, SEA = 34;
// sp: size of a square in chunks, sep: smallest gap in chunks, r: reach in blocks, flat: allowed slope, odds: chance per square
const KINDS = {
  village: { sp: 34, sep: 8, salt: 101, r: 46, flat: 6, in: [MEADOW, BLOSSOM, SNOW, DESERT] },
  tower: { sp: 26, sep: 10, salt: 211, r: 8, flat: 4, in: [MEADOW, FOREST, SNOW, DESERT, HIGH, BLOSSOM], tries: 6 },
  temple: { sp: 26, sep: 8, salt: 307, r: 14, flat: 5, in: [DESERT] },
  igloo: { sp: 26, sep: 8, salt: 401, r: 7, flat: 3, in: [SNOW] },
  cabin: { sp: 26, sep: 8, salt: 503, r: 9, flat: 3, in: [FOREST, BLOSSOM] },
  circle: { sp: 32, sep: 8, salt: 601, r: 10, flat: 3, in: [MEADOW, HIGH] },
  camp: { sp: 30, sep: 8, salt: 701, r: 7, flat: 2, in: [MEADOW, FOREST, DESERT], odds: .7 },
  mine: { sp: 18, sep: 6, salt: 809, r: 44, flat: 5, in: [MEADOW, FOREST, HIGH, BLOSSOM, SNOW], odds: .6 },
  dungeon: { sp: 6, sep: 2, salt: 907, r: 6, flat: 99, in: [MEADOW, FOREST, SNOW, DESERT, HIGH, BLOSSOM], odds: .45, under: true },
  ruinedportal: { sp: 20, sep: 7, salt: 1009, r: 7, flat: 3, in: [MEADOW, FOREST, SNOW, DESERT, HIGH, BLOSSOM], odds: .9, tries: 4 },
};
const ORDER = Object.keys(KINDS), col = { h: 0, b: 0 }; let W = null, column = null;
const at = (x, z) => { const c = column(x, z); col.h = c.h; col.b = c.b; return col; }, H0 = (x, z) => column(x, z).h, rnd = s => mulberry32((hash2(s.x, s.z, W.seed + KINDS[s.kind].salt) * 4294967296) | 0);
// the structure of one kind in one square, or null
function one(kind, rx, rz) {
  const key = kind + rx + ',' + rz, M = W.structs; if (M.has(key)) return M.get(key); const K = KINDS[kind], s = W.seed + K.salt; let out = null; M.set(key, null);
  if (!K.odds || hash2(rx, rz, s + 5) < K.odds) for (let t = 0; t < (K.tries || 1) && !out; t++) {
    const n = K.sp - K.sep, x = (rx * K.sp + (hash2(rx, rz, s + t * 7) * n | 0)) * 16 + 8, z = (rz * K.sp + (hash2(rx, rz, s + t * 7 + 1) * n | 0)) * 16 + 8, c = at(x, z), h = c.h; if (!K.in.includes(c.b) || h <= SEA + 1 || h > 68) continue; if (Math.hypot(x - W.hub.x, z - W.hub.z) < K.r + (kind === 'dungeon' ? 26 : 56)) continue;
    let lo = h, hi = h; const q = Math.min(K.r, 16); for (const [a, b] of [[q, 0], [-q, 0], [0, q], [0, -q], [q >> 1, q >> 1], [-q >> 1, -q >> 1]]) { const g = H0(x + a, z + b); lo = Math.min(lo, g); hi = Math.max(hi, g); } if (hi - lo > K.flat || lo <= SEA + 1) continue;
    const me = { kind, x, z, y: h, b: at(x, z).b, r: K.r, rot: hash2(rx, rz, s + 9) * 4 | 0, boxes: [] }; let clash = false; if (!K.under) for (const o of ORDER) { if (o === kind) break; for (const e of near(o, x, z, K.r + KINDS[o].r + 12)) if (Math.hypot(e.x - x, e.z - z) < K.r + e.r + 12) clash = true; } if (clash) continue; plan(me); out = me;
  } M.set(key, out); return out;
}
function near(kind, x, z, d) { const g = KINDS[kind].sp * 16, a = []; for (let i = Math.floor((x - d) / g) - (0); i <= Math.floor((x + d) / g); i++) for (let j = Math.floor((z - d) / g); j <= Math.floor((z + d) / g); j++) { const s = one(kind, i, j); if (s && Math.abs(s.x - x) <= d && Math.abs(s.z - z) <= d) a.push(s); } return a; }
function bind(w, c) { W = w; column = c; }
// everything that may touch a chunk
function touching(X0, Z0) { const a = []; for (const k of ORDER) for (const s of near(k, X0 + 8, Z0 + 8, KINDS[k].r + 9)) a.push(s); return a; }
const covers = (s, x, z) => s.boxes.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d);

// ---------------------------------------------------------------------
//  Building helpers
// ---------------------------------------------------------------------
const turn = (id, r) => { const B = BLOCKS3, b = B.BASE[id]; if (!r) return id; if (id >= T.STAIR && id < T.STAIR + 48) return id - (id - T.STAIR) % 4 + ((id - T.STAIR) % 4 + r) % 4; if (b === T.ODOOR || b === T.SDOOR || b === T.GATE) return b + ((B.DIRN[id] + r) % 4) * 2 + B.OPEN[id]; if (b === T.CHEST) { const d = (B.DIRN[id] + r) % 4; return d ? T.CHEST1 - 1 + d : T.CHEST; } if (b === T.FURNACE) { const d = (B.DIRN[id] + r) % 4; return B.OPEN[id] ? T.FURNL + d : d ? T.FURN1 - 1 + d : T.FURNACE; } return id; };
// a pen that draws in a structure's own, turned, coordinates
function pen(c, ox, oy, oz, rot = 0) {
  const xz = (x, z) => { for (let i = 0; i < rot; i++) [x, z] = [-z, x]; return [ox + x, oz + z]; }, o = {
    at: xz, set(x, y, z, id) { const [a, b] = xz(x, z); c.put(a, oy + y, b, turn(id, rot)); }, soft(x, y, z, id) { const [a, b] = xz(x, z); c.put(a, oy + y, b, turn(id, rot), true); },
    box(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) o.set(x, y, z, typeof id === 'function' ? id(x, y, z) : id); }, chest(x, y, z, id, loot) { const [a, b] = xz(x, z); c.chest(a, oy + y, b, turn(id, rot), loot); },
    // clear the air above, and stand on solid ground even on a slope
    base(x0, z0, x1, z1, top, id, down = 5) { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { for (let y = 1; y <= top; y++) o.set(x, y, z, 0); for (let y = -down; y < 0; y++) o.soft(x, y, z, id); } } }; return o;
}
const BUILD = {};
const WOODS = { [MEADOW]: [T.PLANKS, T.LOG, 0, T.ODOOR, T.COBBLE], [FOREST]: [T.PLANKS, T.LOG, 0, T.ODOOR, T.COBBLE], [HIGH]: [T.SPLANKS, T.STRUNK, 1, T.SDOOR, T.COBBLE], [SNOW]: [T.SPLANKS, T.STRUNK, 1, T.SDOOR, T.COBBLE], [DESERT]: [T.SANDSTONE, T.SMOOTH, 5, T.ODOOR, T.SANDSTONE], [BLOSSOM]: [T.BPLANKS, T.BLOG, 2, T.ODOOR, T.COBBLE] };
const stair = (m, d, up = 0) => T.STAIR + m * 8 + up * 4 + d, slab = (m, up = 0) => T.SLAB + m * 2 + up;
// a house w wide and d deep; its door is in the middle of the front (z = 0 side, facing -z)
function house(P, w, d, S, R, kind) {
  const [wall, post, m, door, ground] = S, hw = w >> 1, h = 4, roof = m === 5 ? 1 : m; P.base(-hw - 1, -2, hw + 1, d, h + hw + 4, ground); P.box(-hw, 0, 0, hw, 0, d - 1, (x, y, z) => x === -hw || x === hw || z === 0 || z === d - 1 ? ground : m === 5 ? T.SMOOTH : T.PLANKS);
  P.box(-hw, 1, 0, hw, h, d - 1, (x, y, z) => { const ex = Math.abs(x) === hw, ez = z === 0 || z === d - 1; return ex && ez ? post : ex || ez ? (y === 1 && m !== 5 ? ground : wall) : 0; });
  P.set(0, 1, 0, door + 4); P.set(0, 2, 0, door + 4); P.set(0, 0, -1, stair(3, 0)); for (const y of [2, 3]) { if (y === 2 || h > 4) { for (let x = 2; x < hw; x += 2) for (const s of [-1, 1]) { P.set(s * x, y, 0, T.PANE); P.set(s * x, y, d - 1, T.PANE); } for (let z = 2; z < d - 2; z += 2) for (const s of [-1, 1]) P.set(s * hw, y, z, T.PANE); } }
  if (m === 5) { P.box(-hw, h + 1, 0, hw, h + 1, d - 1, wall); P.box(-hw, h + 2, 0, hw, h + 2, d - 1, (x, y, z) => (Math.abs(x) === hw || z === 0 || z === d - 1) && (x + z) % 2 === 0 ? slab(5) : 0); }
  else for (let k = 0; k <= hw + 1; k++) { const y = h + k; for (let z = -1; z <= d; z++) { if (k > hw) { P.set(0, y, z, slab(roof)); continue; } P.set(-hw - 1 + k, y, z, stair(roof, 3)); P.set(hw + 1 - k, y, z, stair(roof, 1)); } if (k && k <= hw) for (const z of [0, d - 1]) for (let x = -hw + k; x <= hw - k; x++) P.set(x, y, z, x === 0 && k === 1 && hw > 2 ? T.PANE : wall); }
  P.set(0, 3, 1, 0); P.set(0, h, d >> 1, wall); P.set(0, h - 1, d >> 1, T.LANTERN); P.set(-hw - 1 + (hw > 2 ? 1 : 0), 1, -2, 0); P.set(1, 3, -1, T.TORCH);
  // inside
  const bx = hw - 1, back = d - 2; if (kind === 'smith') { P.set(-bx, 1, back, T.FURNL + 2); P.set(-bx + 1, 1, back, T.FURN1 + 1); P.set(bx, 1, back, T.SMOOTH); P.set(bx, 2, back, slab(4)); P.chest(bx, 1, back - 1, T.CHEST1, 'smith'); P.box(-bx, 0, 1, bx, 0, back, T.BRICK); }
  else if (kind === 'library') { P.box(-bx, 1, back, bx, 2, back, T.BOOKSHELF); P.set(0, 1, back, stair(roof, 2)); P.set(0, 2, back, 0); P.set(-bx, 1, 2, T.FENCE); P.set(-bx, 2, 2, slab(roof)); P.chest(bx, 1, 2, T.CHEST1, 'home'); }
  else { P.set(-bx, 1, back, T.BEDROLL); P.set(bx, 1, back, T.TABLE); if (R() < .6) P.set(bx, 1, back - 1, T.FURN1); if (hw > 2) { P.set(-bx, 1, 1, T.FENCE); P.set(-bx, 2, 1, slab(roof)); } if (R() < .55) P.chest(-bx, 1, back - 1, T.CHEST1 + 2, 'home'); }
}

// ---------------------------------------------------------------------
//  Village
// ---------------------------------------------------------------------
const PLOTS = [[-31, 1], [-19, 1], [16, 1], [29, 1], [-29, -1], [-16, -1], [19, -1], [31, -1]];
function plan(s) {
  const r = s.r; if (s.kind !== 'village') { if (s.kind === 'mine') s.boxes = [[s.x - 4, s.z - 4, s.x + 4, s.z + 4]]; else if (s.kind !== 'dungeon') s.boxes = [[s.x - r, s.z - r, s.x + r, s.z + r]]; return; }
  const R = rnd(s), flip = s.rot & 1, P = (x, z) => flip ? [s.x - z, s.z + x] : [s.x + x, s.z + z], add = (x0, z0, x1, z1) => { const [a, b] = P(x0, z0), [c, d] = P(x1, z1); s.boxes.push([Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]); };
  s.flip = flip; s.plots = []; add(-40, -3, 40, 3); add(-5, -5, 5, 5); const bag = ['small', 'small', 'small', 'big', 'farm', 'farm', 'smith', 'library', 'pen'], first = ['big', 'smith', 'farm']; let n = 0;
  for (const [px, side] of PLOTS) { const [wx, wz] = P(px, side * 9), c = at(wx, wz), y = c.h; if (y <= SEA + 1 || Math.abs(y - s.y) > 5 || (R() < .18 && n > 3)) continue; const kind = first[n] || bag[R() * bag.length | 0]; n++; s.plots.push({ x: px, side, y, wx, wz, kind, s: R() }); add(px - 6, side * 4, px + 6, side * 15); }
}
BUILD.village = (s, c) => {
  const S = WOODS[s.b] || WOODS[MEADOW], path = s.b === DESERT ? T.SMOOTH : s.b === SNOW ? T.GRAVEL : T.PATH, g = (x, z) => H0(x, z), P = (x, z) => s.flip ? [s.x - z, s.z + x] : [s.x + x, s.z + z];
  const lay = (x, z) => { const [a, b] = P(x, z); if (!c.inside(a, b)) return; const h = g(a, b); if (h <= SEA + 1) return; c.put(a, h, b, path); c.put(a, h + 1, b, 0); c.put(a, h + 2, b, 0); };
  for (let x = -38; x <= 38; x++) for (let z = -1; z <= 1; z++) lay(x, z);
  for (const q of s.plots) for (let k = 2; k <= 5; k++) for (const e of q.kind === 'big' ? [-1, 0] : [0]) lay(q.x + e, q.side * k);
  // lamp posts along the street
  for (const x of [-37, -24, -10, 10, 24, 37]) { const [a, b] = P(x, x % 4 ? 3 : -3); if (!c.inside(a, b)) continue; const h = g(a, b); if (h <= SEA + 1) continue; const f = S[2] === 1 ? T.SFENCE : T.FENCE; for (let y = 1; y < 4; y++) c.put(a, h + y, b, f); c.put(a, h + 4, b, T.LANTERN); }
  { // the well in the middle
    const Q = pen(c, s.x, s.y, s.z, 0), w = S[4]; Q.base(-2, -2, 2, 2, 6, w); Q.box(-2, 0, -2, 2, 0, 2, w); Q.box(-1, 1, -1, 1, 1, 1, (x, y, z) => x || z ? w : 0); Q.box(0, -3, 0, 0, 0, 0, T.WATER); Q.set(0, -4, 0, w); for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [2, 3]) Q.set(a, y, b, T.FENCE); Q.box(-2, 4, -2, 2, 4, 2, (x, y, z) => Math.abs(x) === 2 || Math.abs(z) === 2 ? slab(S[2] === 5 ? 5 : S[2]) : S[0]); Q.set(0, 3, 0, T.LANTERN);
  }
  for (const q of s.plots) {
    const face = q.side > 0 ? 0 : 2, rot = (face + (s.flip ? 1 : 0)) % 4, [ax, az] = P(q.x, q.side * 5), Q = pen(c, ax, q.y, az, rot), R = mulberry32(q.s * 1e9 | 0); // the plot's front edge, door towards the street
    if (q.kind === 'small') house(Q, 5, 6, S, R, 'home'); else if (q.kind === 'big') house(Q, 7, 8, S, R, 'home'); else if (q.kind === 'smith') house(Q, 7, 7, S, R, 'smith'); else if (q.kind === 'library') house(Q, 7, 7, S, R, 'library');
    else if (q.kind === 'farm') { Q.base(-4, 0, 4, 8, 4, T.DIRT); Q.box(-4, 0, 0, 4, 0, 8, (x, y, z) => Math.abs(x) === 4 || z === 0 || z === 8 ? (S[2] === 5 ? T.SANDSTONE : S[1]) : x === 0 ? T.WATER : T.FARMLAND); Q.box(-3, 1, 1, 3, 1, 7, (x, y, z) => x === 0 ? 0 : R() < .75 ? T.WHEAT : T.WHEAT0 + (R() * 3 | 0)); Q.box(0, -1, 1, 0, -1, 7, T.DIRT); Q.set(-4, 1, 8, T.HAY); Q.set(-3, 1, 8, T.HAY); Q.set(-4, 2, 8, T.HAY); }
    else { const f = S[2] === 1 ? T.SFENCE : T.FENCE; Q.base(-4, 0, 4, 8, 4, T.DIRT); Q.box(-4, 0, 0, 4, 0, 8, T.GRASS); Q.box(-4, 1, 0, 4, 1, 8, (x, y, z) => Math.abs(x) === 4 || z === 0 || z === 8 ? f : 0); Q.set(0, 1, 0, T.GATE); Q.set(2, 1, 7, T.HAY); Q.set(3, 1, 7, T.HAY); Q.set(3, 2, 7, T.HAY); }
  }
};
// where people and animals start out in a village
const folk = s => s.plots.flatMap(q => q.kind === 'pen' ? [['cow', q], ['sheep', q], ['pig', q]] : q.kind === 'farm' ? [['chicken', q]] : [['settler', q]]).map(([t, q]) => { const [x, z] = s.flip ? [s.x - q.side * (q.kind === 'pen' ? 9 : 3), s.z + q.x] : [s.x + q.x, s.z + q.side * (q.kind === 'pen' ? 9 : 3)]; return [t, x + .5, z + .5]; });

// ---------------------------------------------------------------------
//  Ruin tower: the quest. An Ender Eye waits in the chest at the top.
// ---------------------------------------------------------------------
const towerTop = 12;
BUILD.tower = (s, c) => {
  const R = rnd(s), Q = pen(c, s.x, s.y, s.z, s.rot), h = towerTop, wall = () => { const v = R(); return v < .16 ? T.MOSSY : v < .32 ? T.CRACKED : v < .48 ? T.COBBLE : T.BRICK; }, ring = (x, z) => { const a = Math.abs(x), b = Math.abs(z); return Math.max(a, b) === 3 && !(a === 3 && b === 3); }, inn = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 3;
  Q.base(-4, -4, 4, 4, h + 6, T.COBBLE, 6); Q.box(-3, 0, -3, 3, 0, 3, (x, y, z) => Math.abs(x) === 3 && Math.abs(z) === 3 ? T.COBBLE : wall());
  for (let y = 1; y <= h + 1; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { const v = wall(), k = R(); if (ring(x, z)) { const worn = y > h - 2 && k < .22 && !(x === 0 && z === 3); if (!worn) Q.set(x, y, z, v); } }
  for (let y = 1; y <= h + 1; y++) for (const a of [-2, 2]) for (const b of [-2, 2]) if (y % 6 === 0) Q.set(a, y, b, T.LANTERN);
  for (const f of [5, h - 1]) Q.box(-2, f, -2, 2, f, 2, (x, y, z) => x === 0 && z === 2 ? 0 : T.SPLANKS);
  for (let y = 1; y < h; y++) { Q.set(0, y, 3, T.BRICK); Q.set(0, y, 2, T.LADDER); } // ladder all the way up at the back
  Q.set(0, 1, -3, T.SDOOR + 4); Q.set(0, 2, -3, T.SDOOR + 4); Q.set(0, 0, -4, stair(4, 0)); Q.set(0, 3, -3, T.BRICK); for (const y of [3, 8]) { Q.set(3, y, 0, T.PANE); Q.set(-3, y, 0, T.PANE); if (y > 4) Q.set(0, y, -3, T.PANE); }
  for (let i = -3; i <= 3; i++) for (const [x, z] of [[i, -3], [i, 3], [-3, i], [3, i]]) if (ring(x, z)) Q.set(x, h + 1, z, (i & 1) === 0 ? T.BRICK : stair(4, z === -3 ? 0 : z === 3 ? 2 : x === -3 ? 3 : 1));
  Q.chest(0, h, -1, T.CHEST, 'tower'); Q.set(2, h, -2, T.LANTERN); Q.set(-2, h, -2, T.LANTERN); Q.set(-2, 1, -2, T.LANTERN); Q.set(2, 1, 1, T.BEDROLL); Q.chest(-2, 6, 0, T.CHEST1 + 2, 'ruin'); for (let i = 0; i < 7; i++) { const x = (R() * 9 | 0) - 4, z = R() < .5 ? -5 : 5; Q.soft(x, 0, z, wall()); if (R() < .4) Q.soft(x, 1, z, T.COBBLE); }
};
// the exact chest that holds the eye
const eyeChest = s => { let x = 0, z = -1; for (let i = 0; i < s.rot; i++) [x, z] = [-z, x]; return (s.x + x) + ',' + (s.y + towerTop) + ',' + (s.z + z); };

BUILD.temple = (s, c) => {
  const Q = pen(c, s.x, s.y, s.z, s.rot); Q.base(-10, -10, 10, 10, 14, T.SANDSTONE, 6); for (let k = 0; k < 9; k++) Q.box(-9 + k, k, -9 + k, 9 - k, k, 9 - k, (x, y, z) => { const e = Math.max(Math.abs(x), Math.abs(z)); if (e < 9 - k && y > 0 && e < 6 && y < 6) return 0; if (e === 9 - k && k) return Math.abs(x) === e && Math.abs(z) === e ? slab(5) : stair(5, z === -e ? 0 : z === e ? 2 : x === -e ? 3 : 1); return (x + z) % 5 === 0 && y ? T.SMOOTH : T.SANDSTONE; });
  Q.box(-1, 1, -10, 1, 3, -5, (x, y, z) => Math.abs(x) === 1 && y === 3 ? T.SANDSTONE : 0); Q.box(-5, 0, -5, 5, 0, 5, (x, y, z) => { const e = Math.max(Math.abs(x), Math.abs(z)), k = Math.abs(x) + Math.abs(z); return k === 0 ? T.DIAB : k === 2 ? T.YWOOL : k === 4 ? T.RWOOL : e === 5 ? T.SANDSTONE : T.SMOOTH; }); for (const a of [-4, 4]) for (const b of [-4, 4]) { Q.box(a, 1, b, a, 5, b, T.SMOOTH); Q.set(a, 3, b, T.LAMP); }
  Q.box(-2, -7, -2, 2, -1, 2, (x, y, z) => Math.max(Math.abs(x), Math.abs(z)) === 2 ? T.SANDSTONE : 0); Q.box(-2, -8, -2, 2, -8, 2, T.SMOOTH); Q.set(0, -8, 0, T.GOLDB); for (let y = -7; y < 0; y++) Q.set(1, y, 1, T.LADDER); Q.set(0, 0, 0, T.YWOOL); Q.set(1, 0, 1, 0); Q.chest(-1, -7, 0, T.CHEST1 + 2, 'temple'); Q.chest(0, -7, -1, T.CHEST, 'temple'); Q.set(-1, -7, 1, T.TORCH);
};
BUILD.igloo = (s, c) => {
  const Q = pen(c, s.x, s.y, s.z, s.rot); Q.base(-4, -5, 4, 4, 7, T.SNOW); for (let y = 0; y <= 4; y++) for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) { const d = Math.sqrt(x * x + z * z + y * y * 1.15); if (d < 4.4) Q.set(x, y, z, y === 0 ? (d < 3.3 ? T.SPLANKS : T.SNOW) : d > 3.35 ? (y === 2 ? T.ICE : T.SNOW) : 0); } Q.box(2, 4, 2, 2, 5, 2, T.COBBLE); Q.set(2, 6, 2, T.TORCH);
  Q.box(-1, 1, -5, 1, 2, -4, (x) => x ? T.SNOW : 0); Q.box(-1, 3, -5, 1, 3, -4, T.SNOW); Q.set(0, 1, -4, T.SDOOR + 4); Q.set(0, 2, -4, T.SDOOR + 4); Q.set(0, 1, -3, 0); Q.set(0, 2, -3, 0); Q.set(-2, 1, 1, T.BEDROLL); Q.set(2, 1, 1, T.TABLE); Q.set(2, 1, 0, T.FURNACE); Q.chest(0, 1, 2, T.CHEST1 + 1, 'igloo'); Q.set(1, 1, 2, T.LANTERN);
};
BUILD.cabin = (s, c) => {
  const R = rnd(s), S = [T.LOG, T.STRUNK, 1, T.SDOOR, T.COBBLE], Q = pen(c, s.x, s.y, s.z - 3, 0); house(Q, 7, 7, S, R, 'home'); Q.box(-4, 0, -4, 4, 0, -1, T.SPLANKS); Q.base(-4, -4, 4, -2, 3, T.COBBLE); Q.box(-4, 1, -4, 4, 1, -4, T.SFENCE); Q.set(0, 1, -4, T.GATE); for (const x of [-4, 4]) { Q.box(x, 1, -4, x, 3, -4, T.SFENCE); Q.set(x, 1, -3, T.SFENCE); Q.set(x, 1, -2, T.SFENCE); } Q.box(-4, 4, -4, 4, 4, -2, slab(1)); Q.set(0, 0, -5, stair(1, 0)); Q.box(4, 0, 4, 5, 8, 5, T.COBBLE); Q.set(4, 9, 4, T.CAMPFIRE); Q.chest(2, 1, 1, T.CHEST1, 'cabin'); Q.set(3, 1, -3, T.HAY);
};
BUILD.circle = (s, c) => {
  const R = rnd(s), Q = pen(c, s.x, s.y, s.z, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.round(Math.cos(a) * 8), z = Math.round(Math.sin(a) * 8), [wx, wz] = Q.at(x, z), dy = H0(wx, wz) - s.y, h = R() < .2 ? 1 : 3 + (R() * 2 | 0); for (let y = -2; y <= h; y++) Q.set(x, dy + y, z, R() < .5 ? T.MOSSY : R() < .5 ? T.STONE : T.COBBLE); if (h > 2 && R() < .5) Q.set(x, dy + h + 1, z, slab(3)); }
  Q.base(-2, -2, 2, 2, 4, T.COBBLE); Q.box(-2, 0, -2, 2, 0, 2, () => R() < .5 ? T.MOSSY : T.SMOOTH); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Q.set(x, 1, z, slab(4)); Q.chest(0, 1, 0, T.CHEST, 'circle'); for (const [x, z] of [[-2, -2], [2, 2]]) Q.set(x, 1, z, T.LANTERN);
};
BUILD.camp = (s, c) => {
  const R = rnd(s), w = R() < .5 ? T.RWOOL : T.WOOL, Q = pen(c, s.x, s.y, s.z, s.rot); Q.base(-5, -5, 5, 4, 5, T.DIRT, 4); for (let z = 0; z <= 3; z++) for (let k = 0; k < 3; k++) { Q.set(-2 + k, 1 + k, z, w); Q.set(2 - k, 1 + k, z, w); } for (const z of [3]) { Q.set(-1, 1, z, w); Q.set(0, 1, z, w); Q.set(1, 1, z, w); Q.set(0, 2, z, w); } Q.set(0, 1, 2, T.BEDROLL); Q.chest(1, 1, 1, T.CHEST1 + 1, 'camp'); Q.set(0, 1, -3, T.CAMPFIRE); for (const [x, z] of [[-2, -3], [-2, -4], [2, -3]]) Q.set(x, 1, z, T.LOG); Q.set(-4, 1, 0, T.TABLE); Q.set(-4, 1, 1, T.LANTERN);
};
// an old mine: a hut over a ladder, and tunnels held up by beams
const mineY = s => Math.max(12, Math.min(22, s.y - 18));
BUILD.mine = (s, c) => {
  const R = rnd(s), y0 = mineY(s), Q = pen(c, s.x, s.y, s.z, 0); Q.base(-2, -2, 2, 2, 5, T.COBBLE); Q.box(-2, 0, -2, 2, 0, 2, T.SPLANKS); for (const a of [-2, 2]) for (const b of [-2, 2]) Q.box(a, 1, b, a, 3, b, T.SFENCE); Q.box(-2, 4, -2, 2, 4, 2, slab(1)); Q.set(2, 1, 1, T.LANTERN); Q.set(-1, 1, -2, T.SFENCE); Q.set(1, 1, 2, T.SFENCE);
  for (let y = y0; y <= s.y; y++) { c.put(s.x, y, s.z, T.LADDER); c.put(s.x, y, s.z + 1, y > s.y - 1 ? T.SPLANKS : T.COBBLE); } const P = (x, y, z, id, soft) => c.put(s.x + x, y0 + y, s.z + z, id, soft);
  const tunnel = (x0, z0, dx, dz, len) => { for (let i = 0; i <= len; i++) for (let k = -1; k <= 1; k++) for (let y = 0; y < 3; y++) { const x = x0 + dx * i + dz * k, z = z0 + dz * i + dx * k; if (!x && z === 1) continue; if (!x && !z) { if (y) continue; } else P(x, y, z, 0); if (y === 0) P(x, -1, z, (i * 7 + k) % 5 ? T.SPLANKS : T.GRAVEL, true); } for (let i = 3; i < len; i += 5) { for (const k of [-1, 1]) for (let y = 0; y < 2; y++) P(x0 + dx * i + dz * k, y, z0 + dz * i + dx * k, T.SFENCE); for (let k = -1; k <= 1; k++) P(x0 + dx * i + dz * k, 2, z0 + dz * i + dx * k, T.SPLANKS); if (i % 10 === 3) P(x0 + dx * (i + 1), 2, z0 + dz * (i + 1), T.LANTERN); } };
  const L1 = 26 + R() * 14 | 0, L2 = 26 + R() * 14 | 0; tunnel(-L1, 0, 1, 0, L1 * 2 > 78 ? 78 : L1 * 2); tunnel(0, -L2 + 0, 0, 1, L2 - 1); for (const b of [-18, 14, 22]) if (R() < .8 && Math.abs(b) < L1) tunnel(b, 1, 0, 1, 12 + R() * 14 | 0); c.chest(s.x - L1 + 1, y0, s.z + 1, T.CHEST1 + 2, 'mine'); if (R() < .7) c.chest(s.x + 1, y0, s.z - L2 + 1, T.CHEST, 'mine'); c.put(s.x + 14, y0, s.z - 1, T.TABLE);
};
// The stronghold: one in every world, at a spot the seed picks. A ruin marks the way down; the End portal waits in the
// deepest room, with nine eyes in place and three frames empty. The eyes for those are in the ruin towers.
function strong() {
  const s0 = W.seed + 5077, a0 = hash2(3, 7, s0) * TAU; let me = null;
  for (let i = 0; i < 500 && !me; i++) {
    const a = a0 + i * 2.39996, r = 230 + hash2(i, 1, s0) * 270 + i, x = Math.round(W.hub.x + Math.cos(a) * r), z = Math.round(W.hub.z + Math.sin(a) * r), c = at(x, z), b = c.b, h = c.h; if (b === OCEAN || h <= SEA + 2 || h > 62) continue;
    if ([[6, 0], [-6, 0], [0, 6], [0, -6]].some(([u, v]) => Math.abs(H0(x + u, z + v) - h) > 3)) continue; if (W.gen > 1 && ORDER.some(k => k !== 'dungeon' && near(k, x, z, KINDS[k].r + 36).length)) continue; me = { x, z, y: h };
  }
  if (!me) { const x = W.hub.x + 240, z = W.hub.z; me = { x, z, y: Math.max(H0(x, z), SEA + 2) }; }
  const { x, z, y } = me, rot = hash2(5, 9, s0) * 4 | 0, low = clamp(y - 25, 11, 20), cell = (u, v) => { for (let i = 0; i < rot; i++) [u, v] = [-v, u]; return [x + u, z + v]; };
  const frames = [], cells = []; for (let i = -1; i <= 1; i++) { for (const [u, v] of [[i, 19], [i, 23], [-2, 21 + i], [2, 21 + i]]) frames.push(cell(u, v)); for (let j = -1; j <= 1; j++) cells.push(cell(i, 21 + j)); }
  const R = mulberry32(s0), empty = new Set(); while (empty.size < 3) empty.add(R() * 12 | 0); const [cx, cz] = cell(0, 21), [ax, az] = cell(0, 15), [bx, bz] = cell(0, 16);
  return Object.assign(me, { kind: 'strong', rot, low, r: 34, boxes: [[x - 7, z - 7, x + 7, z + 7]], frames, cells, empty, cx, cz, cy: low + 1, from: { x: ax + .5, y: low + .02, z: az + .5, yaw: Math.atan2(ax - bx, az - bz) } });
}
BUILD.strong = (s, c) => {
  const R = mulberry32(W.seed + 6011), mix = () => { const v = R(); return v < .14 ? T.MOSSY : v < .34 ? T.CRACKED : T.BRICK; }, P = pen(c, s.x, s.low, s.z, s.rot);
  const room = (x0, z0, x1, z1, h) => P.box(x0, -1, z0, x1, h, z1, (x, y, z) => { const m = mix(); return x === x0 || x === x1 || z === z0 || z === z1 || y === -1 || y === h ? m : 0; }), door = (x0, z0, x1, z1) => P.box(x0, 0, z0, x1, 2, z1, 0);
  room(-3, -4, 3, 4, 4); room(-2, 4, 2, 13, 4); room(-8, 13, 8, 29, 8); room(-12, -4, -3, 4, 5); room(3, -4, 11, 4, 4);
  // library on one side, store room with cells on the other
  P.box(-11, 0, -3, -11, 3, 3, (x, y) => y === 3 ? T.PLANKS : T.BOOKSHELF); for (const z of [-3, 3]) P.box(-10, 0, z, -5, 2, z, (x, y) => x % 3 === 0 ? T.LOG : T.BOOKSHELF); P.box(-8, 0, -1, -8, 1, 1, T.BOOKSHELF); P.chest(-10, 0, 0, T.CHEST1 + 2, 'strong'); P.set(-5, 0, 0, T.TABLE); P.set(-8, 2, 0, T.LANTERN); P.set(-4, 4, 0, T.LANTERN);
  P.box(6, 0, -3, 6, 3, 3, (x, y, z) => Math.abs(z) === 0 ? T.BRICK : T.PANE); P.set(6, 0, 2, 0); P.set(6, 1, 2, 0); P.set(6, 0, -2, 0); P.set(6, 1, -2, 0); P.box(7, 0, 0, 10, 3, 0, mix); P.chest(10, 0, -2, T.CHEST1, 'strong'); P.set(10, 0, 2, T.FURNACE); P.set(8, 0, 3, T.HAY); P.set(5, 3, 0, T.LANTERN);
  door(-3, -1, -3, 1); door(3, -1, 3, 1); door(-1, 4, 1, 4); door(-1, 13, 1, 13); for (const z of [7, 10]) for (const x of [-2, 2]) P.set(x, 2, z, T.LANTERN); P.set(-2, 3, 3, T.LANTERN);
  // the portal room
  for (const x of [-6, 6]) for (const z of [15, 21, 27]) { P.box(x, 0, z, x, 7, z, (a, y) => y === 0 || y === 7 ? T.SMOOTH : mix()); P.set(x + (x < 0 ? 1 : -1), 5, z, T.LANTERN); }
  P.box(-3, 0, 18, 3, 0, 24, (x, y, z) => Math.max(Math.abs(x), Math.abs(z - 21)) < 2 ? T.OBSIDIAN : mix()); for (let x = -1; x <= 1; x++) P.set(x, 0, 17, stair(4, 0)); for (const [x, z] of [[-3, 18], [3, 18], [-3, 24], [3, 24]]) { P.set(x, 1, z, T.SFENCE); P.set(x, 2, z, T.LANTERN); }
  s.frames.forEach(([x, z], i) => c.put(x, s.cy, z, s.empty.has(i) ? T.FRAME : T.FRAME_EYE)); P.chest(-7, 0, 28, T.CHEST1 + 1, 'strong'); P.box(-2, 0, 28, 2, 3, 28, (x, y) => Math.abs(x) === 2 || y === 3 ? T.SMOOTH : T.BOOKSHELF);
  // the way down, and the ruin around it
  const top = s.y - s.low, bio = at(s.x, s.z).b, dirt = bio === DESERT ? T.SAND : bio === SNOW ? T.SNOWGRASS : T.GRASS, Q = pen(c, s.x, s.y, s.z, s.rot); Q.base(-5, -5, 5, 5, 7, T.COBBLE, 3); Q.box(-5, 0, -5, 5, 0, 5, (x, y, z) => { const v = R(), e = Math.max(Math.abs(x), Math.abs(z)); return e === 5 && v < .4 ? dirt : v < .5 ? T.MOSSY : v < .75 ? T.CRACKED : T.SMOOTH; });
  for (let y = 4; y <= top; y++) for (let x = -1; x <= 1; x++) for (let z = -4; z <= -2; z++) P.set(x, y, z, x === 0 && z === -3 ? 0 : mix()); for (let y = 0; y <= top; y++) P.set(0, y, -3, T.LADDER); P.set(0, top, -2, slab(4));
  for (const [x, z, h] of [[-5, -5, 5], [5, -5, 3], [-5, 5, 2], [5, 5, 6]]) { Q.box(x, 1, z, x, h, z, mix); if (h > 4) Q.set(x, h + 1, z, T.LANTERN); } Q.box(-4, 5, -5, -2, 5, -5, slab(4)); for (let i = 0; i < 9; i++) { const x = (R() * 9 | 0) - 4, z = (R() * 5 | 0); Q.set(x, 1, z, R() < .5 ? T.MOSSY : slab(3)); }
};
// an old portal to the Nether, broken: what is missing lies in its chest
BUILD.ruinedportal = (s, c) => { const R = rnd(s), Q = pen(c, s.x, s.y + 1, s.z, s.rot); NETHER3.broken({ R, set: Q.set, down: (x, y, z, id, n) => { for (let k = 0; k < n; k++) Q.soft(x, y - k, z, id); }, chest: (x, y, z, kind) => Q.chest(x, y, z, T.CHEST, kind) }, s.b === DESERT ? T.SAND : T.DIRT, T.BRICK); };
const roomY = s => { const R = rnd(s); return 10 + (R() * Math.max(1, Math.min(22, s.y - 22)) | 0); };
BUILD.dungeon = (s, c) => { const R = rnd(s), y0 = roomY(s), P = (x, y, z, id) => c.put(s.x + x, y0 + y, s.z + z, id); R(); for (let y = -1; y <= 4; y++) for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) { const e = Math.max(Math.abs(x), Math.abs(z)) === 4 || y === -1 || y === 4; P(x, y, z, e ? (R() < .45 ? T.MOSSY : T.COBBLE) : 0); } for (let y = 0; y < 2; y++) P(4, y, 0, 0); c.chest(s.x - 3, y0, s.z, T.CHEST1 + 2, 'dungeon'); if (R() < .6) c.chest(s.x, y0, s.z + 3, T.CHEST1 + 1, 'dungeon'); P(0, 0, 0, T.CRACKED); P(0, 1, 0, slab(4)); };

// ---------------------------------------------------------------------
//  What is in the chests: [item, least, most, chance]
// ---------------------------------------------------------------------
const LOOT = {
  tower: [[I.BREAD, 2, 4], [I.IRON, 2, 5], [T.TORCH, 6, 12], [I.GOLD, 2, 5, .6], [I.DIAMOND, 1, 2, .4], [I.ARROW, 8, 18, .7], [I.BOW, 1, 1, .4], [I.GAPPLE, 1, 1, .35], [I.IRONSET + 1, 1, 1, .2]],
  ruin: [[I.APPLE, 1, 4], [I.COAL, 3, 8], [I.STRING, 1, 4, .6], [I.FLINT, 1, 4, .5], [I.IRON, 1, 3, .5], [I.LEATHERSET + 1, 1, 1, .3]],
  home: [[I.BREAD, 1, 4], [I.WHEATI, 2, 6, .6], [I.APPLE, 1, 4, .6], [I.SEEDS, 2, 6, .6], [T.TORCH, 2, 6, .5], [I.LEATHER, 1, 3, .4], [I.FEATHER, 1, 4, .4]],
  smith: [[I.IRON, 2, 6], [I.COAL, 4, 10], [I.IPICK, 1, 1, .35], [I.ISWORD, 1, 1, .3], [I.IRONSET, 1, 1, .3], [I.IRONSET + 3, 1, 1, .3], [I.GOLD, 1, 3, .4]],
  temple: [[I.GOLD, 3, 8], [I.IRON, 2, 5], [I.DIAMOND, 1, 3, .55], [I.GAPPLE, 1, 2, .45], [T.LAMP, 2, 4, .6], [I.BREAD, 1, 3, .5]],
  igloo: [[I.COOKED, 1, 3], [I.COAL, 3, 8], [T.WOOL, 1, 3, .7], [I.LEATHERSET, 1, 1, .4], [I.LEATHERSET + 3, 1, 1, .4], [I.GAPPLE, 1, 1, .2]],
  cabin: [[I.APPLE, 2, 5], [I.STRING, 2, 5, .7], [I.ARROW, 6, 14, .7], [I.BOW, 1, 1, .35], [I.LEATHER, 2, 5, .7], [T.LANTERN, 1, 3, .6]],
  circle: [[I.GOLD, 1, 4], [I.SEEDS, 2, 6], [I.GAPPLE, 1, 1, .5], [I.DIAMOND, 1, 1, .3], [T.LAMP, 1, 3, .6]],
  camp: [[I.COOKED, 1, 3], [T.TORCH, 4, 8], [I.SPICK, 1, 1, .5], [I.SAXE, 1, 1, .4], [I.BOAT, 1, 1, .4], [I.STRING, 1, 4, .5]],
  mine: [[I.COAL, 4, 12], [I.IRON, 2, 6], [T.TORCH, 6, 14], [I.GOLD, 1, 4, .5], [I.DIAMOND, 1, 2, .3], [I.IPICK, 1, 1, .3], [I.BREAD, 1, 3, .6], [T.LANTERN, 2, 5, .4]],
  cityhall: [[I.IRON, 4, 9], [I.GOLD, 3, 8], [I.ROCKET, 3, 8, .6], [I.DIAMOND, 1, 3, .4], [I.GAPPLE, 1, 1, .3], [I.FRUIT, 2, 6, .7]],
  city: [[I.DIAMOND, 2, 6, .85], [I.IRON, 4, 10], [I.GOLD, 3, 9, .7], [I.ROCKET, 4, 12, .7], [I.DIAMONDSET, 1, 1, .22], [I.DIAMONDSET + 1, 1, 1, .18], [I.DIAMONDSET + 2, 1, 1, .2], [I.DIAMONDSET + 3, 1, 1, .22], [I.IRONSET + 1, 1, 1, .4], [I.DSWORD, 1, 1, .25], [I.DPICK, 1, 1, .22], [I.GAPPLE, 1, 2, .4]],
  ship: [[I.ROCKET, 8, 16], [I.DIAMOND, 3, 7], [I.GAPPLE, 1, 2, .6], [I.DSWORD, 1, 1, .35]],
  fortress: [[I.GOLD, 2, 6], [I.IRON, 2, 6], [I.DIAMOND, 1, 3, .5], [I.STRIKER, 1, 1, .4], [I.GAPPLE, 1, 1, .35], [T.OBSIDIAN, 2, 4, .5], [I.ARROW, 6, 16, .5], [I.IRONSET + 1, 1, 1, .3], [I.BLAZEROD, 1, 2, .3], [I.SCRAP, 1, 1, .15]],
  bastion: [[I.GOLD, 6, 18], [I.SCRAP, 1, 3, .8], [I.NINGOT, 1, 1, .25], [T.DEBRIS, 1, 2, .4], [I.DIAMOND, 1, 4, .6], [I.GAPPLE, 1, 2, .6], [T.OBSIDIAN, 3, 8, .6], [I.DSWORD, 1, 1, .3], [I.DIAMONDSET + 1, 1, 1, .25], [I.ARROW, 10, 24, .6]],
  piglin: [[I.GOLD, 1, 6], [I.NUGGET, 4, 16], [I.COOKED, 2, 5, .7], [T.GLOW, 2, 6, .5], [I.LEATHER, 1, 4, .4], [I.STRIKER, 1, 1, .3], [T.OBSIDIAN, 1, 3, .4]],
  ash: [[I.QUARTZ, 4, 12], [I.COAL, 4, 12], [I.IRON, 3, 8], [I.DIAMOND, 1, 2, .45], [I.MCREAM, 1, 4, .5], [I.SCRAP, 1, 2, .3], [T.LANTERN, 2, 5, .5], [I.GAPPLE, 1, 1, .3]],
  ruined: [[I.GOLD, 1, 5], [I.IRON, 1, 4, .6], [I.FLINT, 1, 4, .5], [I.GAPPLE, 1, 1, .35], [I.NUGGET, 5, 20, .7], [I.DIAMOND, 1, 1, .2]],
  strong: [[I.ARROW, 10, 24], [I.BREAD, 2, 5], [I.IRON, 3, 8], [I.BOW, 1, 1, .5], [I.DIAMOND, 1, 3, .7], [I.GAPPLE, 1, 2, .7], [I.GOLD, 2, 6, .6], [T.TORCH, 6, 14, .7], [I.IRONSET + 1, 1, 1, .35], [I.DSWORD, 1, 1, .15]],
  dungeon: [[I.IRON, 1, 4], [I.STRING, 1, 4], [I.BREAD, 1, 2, .6], [I.GOLD, 1, 4, .5], [I.GAPPLE, 1, 1, .25], [I.DIAMOND, 1, 1, .2], [I.IRONSET + 2, 1, 1, .2]],
};
function fill(kind, seed) { const R = mulberry32(seed), sl = new Array(27).fill(null); if (kind === 'tower') sl[13] = newSlot(I.EYE, 1); if (kind === 'ship') sl[13] = newSlot(I.ELYTRA, 1); if (kind === 'ruined') { sl[12] = newSlot(T.OBSIDIAN, 6); sl[14] = newSlot(I.STRIKER, 1); } for (const [id, a, b, odds = 1] of LOOT[kind]) { if (R() > odds) continue; let i = R() * 27 | 0, k = 0; while (sl[i] && k++ < 27) i = (i + 1) % 27; if (!sl[i]) sl[i] = newSlot(id, a + (R() * (b - a + 1) | 0)); } return sl; }
const NAMES = { village: 'Village', tower: 'Ruin tower', temple: 'Desert temple', igloo: 'Igloo', cabin: 'Cabin', circle: 'Stone circle', camp: 'Camp', mine: 'Old mine', dungeon: 'Dungeon', ruinedportal: 'Ruined portal' };
return { KINDS, NAMES, bind, near, touching, covers, build: (s, c) => BUILD[s.kind](s, c), fill, eyeChest, strong, towerTop, folk, mineY, roomY };
})();
