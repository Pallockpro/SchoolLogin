"use strict";
// =====================================================================
//  The Nether, in 3D worlds: caverns over a sea of lava.
//
//  Like the End it is a far away corner of the same world, everything
//  west of EDGE, so building, saving and playing together just work.
//  One block here is eight blocks at home. The way in and out is a frame
//  of obsidian, lit with a fire striker.
//
//  In a shared world the host moves the creatures and builds portals.
//  What everybody should see or hear goes out as an event: see on().
// =====================================================================
const NETHER3 = (() => {
const EDGE = -15000, OX = -30000, SEA = 26, TALL = 96, F = Math.floor, WASTES = 0, CRIMSON = 1, WARPED = 2, SOULS = 3, DELTA = 4;
const LANDS = ['Nether Wastes', 'Crimson Forest', 'Warped Forest', 'Soul Sand Valley', 'Basalt Deltas'];
const here = x => x < EDGE, inside = p => p.x < EDGE;
let E = null;   // what we borrow from the engine

// ---------------------------------------------------------------------
//  Shape of the caverns
// ---------------------------------------------------------------------
function land(x, z, s) { const a = fbm2(x / 150, z / 150, s + 2001, 2) + fbm2(x / 20, z / 20, s + 2003, 2) * .05, b = fbm2(x / 150 + 70, z / 150, s + 2002, 2); return a > .15 ? CRIMSON : a < -.15 ? WARPED : b > .13 ? SOULS : b < -.15 ? DELTA : WASTES; }
// rock or not, known at every fourth block and blended in between
const known = new Map(); let knownFor = null;
function corner(i, j, k, s) {
  if (knownFor !== s || known.size > 90000) { known.clear(); knownFor = s; } const key = (i + 20000) * 4194304 * 32 + (k + 20000) * 32 + j, o = known.get(key); if (o !== undefined) return o;
  const x = i * 4, y = j * 4, z = k * 4, v = E.noise3(x / 43, y / 25, z / 43, s + 2101) + E.noise3(x / 17, y / 12, z / 17, s + 2102) * .42 + (y < 22 ? (22 - y) / 11 : y > 70 ? (y - 70) / 13 : 0) - .06; known.set(key, v); return v;
}
function rock(x, y, z, s) {
  if (y < 4 || y > 89) return true; const i = x >> 2, j = y >> 2, k = z >> 2, a = (x & 3) / 4, b = (y & 3) / 4, c = (z & 3) / 4, g = (u, v, w) => corner(i + u, j + v, k + w, s);
  return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), a), lerp(g(0, 0, 1), g(1, 0, 1), a), c), lerp(lerp(g(0, 1, 0), g(1, 1, 0), a), lerp(g(0, 1, 1), g(1, 1, 1), a), c), b) > 0;
}
// floors of a column above the lava, highest first: [y to stand at, free blocks above]
function floors(x, z, s) { const l = []; let air = 0; for (let y = 88; y > SEA - 2; y--) { if (rock(x, y, z, s)) { if (air > 2 && y >= SEA) l.push([y + 1, air]); air = 0; } else air++; } return l; }

function chunk(cx, cz, W) {
  const X0 = cx * 16, Z0 = cz * 16, s = W.seed, b = new Uint8Array(256 * TALL), bio = new Uint8Array(256), at = (x, y, z) => y * 256 + (z - Z0) * 16 + x - X0, mine = (x, z) => x >= X0 && z >= Z0 && x < X0 + 16 && z < Z0 + 16;
  const put = (x, y, z, id) => { if (y > 0 && y < TALL - 1 && mine(x, z)) b[at(x, y, z)] = id; }, soft = (x, y, z, id) => { if (y > 0 && y < TALL - 1 && mine(x, z) && !b[at(x, y, z)]) b[at(x, y, z)] = id; };
  for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) {
    const m = land(x, z, s), i0 = (z - Z0) * 16 + x - X0, patch = fbm2(x / 11, z / 11, s + 2110, 2), grain = hash2(x, z, s + 2111); bio[i0] = m; let air = 0, deep = 0;
    for (let y = TALL - 1; y >= 0; y--) {
      let id = 0; if (y === 0 || y === TALL - 1 || (y < 4 && E.hash3(x, y, z, s) < .5) || (y > 91 && E.hash3(x, y, z, s) < .5)) id = T.BEDROCK;
      else if (!rock(x, y, z, s)) id = y <= SEA ? T.LAVA : 0;
      else {
        const top = deep === 0 && air > 0; id = T.NRACK;
        if (m === DELTA) id = patch + (E.hash3(x >> 1, y >> 1, z >> 1, s + 2112) - .5) * .5 > .02 ? T.BASALT : T.BLACKST;
        if (air > 0 || deep) { if (deep < 1 && top && m === CRIMSON) id = T.CNYL; else if (deep < 1 && top && m === WARPED) id = T.WNYL; else if (m === SOULS && deep < 3 && y > SEA - 3) id = T.SOUL; else if (m === WASTES && deep < 2 && y < SEA + 8) { if (patch > .30) id = T.SOUL; else if (patch < -.34) id = T.GRAVEL; } }
        if (id === T.NRACK || (id === T.BASALT && deep > 1)) { const o = E.hash3(x >> 1, y >> 1, z >> 1, s + 2190), f = E.hash3(x, y, z, s + 2191); if (f < .7) { if (o < .017) id = T.NQUARTZ; else if (o < .026) id = T.NGOLDO; else if (o > .994) id = T.BLACKST; } }
        if (y === SEA && top && id === T.NRACK && grain < .3) id = T.GRAVEL;
      }
      b[y * 256 + i0] = id; if (id) { deep++; air = id === T.LAVA ? 0 : 0; } else { air++; deep = 0; }
    }
    for (let y = SEA; y < 86; y++) { const g = b[y * 256 + i0], o = (y + 1) * 256 + i0; if (!g || b[o]) continue; const r = E.hash3(x, y, z, s + 2120); if ((g === T.CNYL || g === T.WNYL) && r < .16) b[o] = T.ROOTS; else if (g === T.NRACK && r < .007) b[o] = T.FIRE; else if (g === T.SOUL && r < .004) b[o] = T.FIRE; else if (g === T.SOUL && r > .992) b[o] = T.DEADBUSH; }
  }
  // ancient debris: one or two small pockets deep in the rock
  { const R = mulberry32((hash2(cx, cz, s + 2130) * 4294967296) | 0), n = 1 + (R() < .6 ? 1 : 0); for (let i = 0; i < n; i++) { let x = X0 + (R() * 16 | 0), z = Z0 + (R() * 16 | 0), y = 7 + (R() * 15 | 0); for (let k = 0, m = 1 + (R() * 3 | 0); k < m; k++) { if (mine(x, z)) { const q = b[at(x, y, z)]; if (q === T.NRACK || q === T.BASALT || q === T.BLACKST) b[at(x, y, z)] = T.DEBRIS; } if (R() < .5) x += R() < .5 ? 1 : -1; else if (R() < .5) z += R() < .5 ? 1 : -1; else y++; } } }
  const cells = (sq, pad, salt, f) => { for (let i = F((X0 - pad) / sq); i <= F((X0 + 15 + pad) / sq); i++) for (let j = F((Z0 - pad) / sq); j <= F((Z0 + 15 + pad) / sq); j++) f(i * sq + (hash2(i, j, s + salt) * sq | 0), j * sq + (hash2(i, j, s + salt + 1) * sq | 0), mulberry32((hash2(i, j, s + salt + 2) * 4294967296) | 0)); };
  // glowstone under the ceilings
  cells(13, 3, 2140, (x, z, R) => { if (R() < .3) return; let air = 0; for (let y = 38; y < 88; y++) { if (rock(x, y, z, s)) { if (air > 4) { for (let k = 0; k < 34; k++) { const h = R() * R() * 5 | 0, w = 2.6 - h * .4; soft(x + Math.round((R() - .5) * 2 * w), y - 1 - h, z + Math.round((R() - .5) * 2 * w), T.GLOW); } return; } air = 0; } else air++; } });
  // pillars of basalt
  cells(12, 3, 2150, (x, z, R) => { const m = land(x, z, s); if ((m !== DELTA && m !== SOULS) || R() < (m === DELTA ? .25 : .72)) return; const l = floors(x, z, s)[0]; if (!l) return; const r = R() < .4 ? 1.5 : .8, all = R() < .6, h = all ? l[1] : 3 + (R() * 9 | 0); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { const d = Math.hypot(u, v); if (d > r + .4) continue; const cut = d < .5 ? 0 : (R() * 4 | 0); for (let y = -4; y < h - cut; y++) if (y < 0) soft(x + u, l[0] + y, z + v, T.BASALT); else soft(x + u, l[0] + y, z + v, T.BASALT); } });
  // giant fungi
  cells(7, 4, 2160, (x, z, R) => {
    const m = land(x, z, s); if ((m !== CRIMSON && m !== WARPED) || R() < .28) return; const l = floors(x, z, s).find(q => q[1] > 7); if (!l || near(x, z, 16, s).length) return; const stem = m === CRIMSON ? T.CSTEM : T.WSTEM, cap = m === CRIMSON ? T.CWART : T.WWART, h = Math.min(l[1] - 3, 4 + (R() * 7 | 0) + (R() < .15 ? 4 : 0)), y0 = l[0], big = h > 8 ? 1 : 0;
    for (let k = -3; k <= 2; k++) { const r = [1.2, 2.3, 2.7, 2.7, 2.2, 1.2][k + 3] + big * .7; for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) { const d = Math.hypot(u, v), q = R(); if (d > r + .25 || (k < -1 && d < r - 1) || q > .93) continue; soft(x + u, y0 + h + k, z + v, q < .045 ? T.SHROOM : cap); } }
    for (let y = -1; y < h; y++) put(x, y0 + y, z, stem);
  });
  for (const q of near(X0 + 8, Z0 + 8, 9, s)) BUILD[q.kind](q, tools(q, b, at, mine, put, W));
  const ed = W.edits.get(cx + ',' + cz); if (ed) for (const [i, id] of ed) b[i] = id;
  return { cx, cz, b, bio, l: new Uint8Array(256 * TALL), dirty: true, urgent: false, op: null, wa: null, nop: 0, nwa: 0, lit: false };
}

// ---------------------------------------------------------------------
//  Structures: at most one of a kind in each square (sq chunks wide, with
//  a gap to its neighbours), and never on top of each other
// ---------------------------------------------------------------------
const KIND = { fortress: { sq: 24, gap: 9, salt: 3001, odds: .95, r: 62, n: 'Nether fortress' }, bastion: { sq: 27, gap: 9, salt: 3101, odds: .85, r: 17, n: 'Bastion' }, ashtower: { sq: 19, gap: 6, salt: 3301, odds: .85, r: 8, n: 'Ash tower' }, piglincamp: { sq: 15, gap: 5, salt: 3401, odds: .75, r: 9, n: 'Piglin camp' }, ruinedgate: { sq: 12, gap: 4, salt: 3201, odds: .75, r: 6, n: 'Ruined portal' } }, ORDER = Object.keys(KIND);
const placed = new Map(); let placedFor = null;
function one(kind, rx, rz, s) {
  if (placedFor !== s || placed.size > 6000) { placed.clear(); placedFor = s; } const key = kind + rx + ',' + rz; if (placed.has(key)) return placed.get(key); const K = KIND[kind]; let me = null; placed.set(key, null);
  if (hash2(rx, rz, s + K.salt + 9) < K.odds) for (let t = 0; t < 7 && !me; t++) {
    const n = K.sq - K.gap, x = OX + (rx * K.sq + (hash2(rx, rz, s + K.salt + t * 3) * n | 0)) * 16 + 8, z = (rz * K.sq + (hash2(rx, rz, s + K.salt + 1 + t * 3) * n | 0)) * 16 + 8, m = land(x, z, s); let y = 46;
    if (kind !== 'fortress') { const fit = floors(x, z, s).filter(q => q[1] > (kind === 'ashtower' ? 16 : 7) && q[0] < 62).sort((a, b) => b[1] - a[1])[0]; if (kind === 'bastion') { if (m === DELTA) continue; y = fit ? fit[0] : SEA + 4; } else { if (!fit || (kind === 'ashtower' && (m === CRIMSON || m === WARPED)) || (kind === 'piglincamp' && m !== CRIMSON && m !== WASTES)) continue; y = fit[0]; const r = kind === 'piglincamp' ? 5 : 3; if ([[r, 0], [-r, 0], [0, r], [0, -r]].some(([u, v]) => !floors(x + u, z + v, s).some(q => Math.abs(q[0] - y) < 4))) continue; } }
    let clash = false; for (const o of ORDER) { if (o === kind) break; for (const q of some(o, x, z, K.r + KIND[o].r + 10, s)) if (Math.hypot(q.x - x, q.z - z) < K.r + q.r + 8) clash = true; } if (clash) continue;
    const R = mulberry32((hash2(rx, rz, s + K.salt + 5) * 4294967296) | 0); me = { kind, x, y, z, r: K.r, rot: R() * 4 | 0, k: R() * 1e9 | 0 }; if (kind === 'fortress') plan(me);
  } placed.set(key, me); return me;
}
function some(kind, x, z, d, s) { const g = KIND[kind].sq * 16, a = []; for (let i = F((x - OX - d) / g); i <= F((x - OX + d) / g); i++) for (let j = F((z - d) / g); j <= F((z + d) / g); j++) { const q = one(kind, i, j, s); if (q && Math.abs(q.x - x) <= d && Math.abs(q.z - z) <= d) a.push(q); } return a; }
const near = (x, z, pad, s) => ORDER.flatMap(k => some(k, x, z, KIND[k].r + pad, s));
const turn = (q, x, z) => { for (let i = 0; i < q.rot; i++) [x, z] = [-z, x]; return [q.x + x, q.z + z]; };
// drawing in a structure's own, turned, coordinates; 0 is its floor
function tools(q, b, at, mine, put, W) {
  const o = {
    R: mulberry32(q.k), set(x, y, z, id) { const [a, c] = turn(q, x, z); put(a, q.y + y, c, id); }, box(x0, y0, z0, x1, y1, z1, f) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const id = typeof f === 'function' ? f(x, y, z) : f; if (id !== undefined) o.set(x, y, z, id); } },
    // stand on whatever is below, through air and lava
    down(x, y, z, id, most = 40) { const [a, c] = turn(q, x, z); if (!mine(a, c)) return; for (let k = 0; k < most; k++) { const h = q.y + y - k; if (h < 2) return; const i = at(a, h, c), g = b[i]; if (g && g !== T.LAVA && g !== T.FIRE && g !== T.ROOTS && g !== id) return; b[i] = id; } },
    chest(x, y, z, kind) { const [a, c] = turn(q, x, z), h = q.y + y; if (!mine(a, c)) return; put(a, h, c, T.CHEST); const k = a + ',' + h + ',' + c; if (!W.chests.has(k)) W.chests.set(k, STRUCT3.fill(kind, hash2(a, c, W.seed + h) * 1e9 | 0)); },
  }; return o;
}
// a fortress is a crossing with four long bridges; what waits at their ends is shuffled
function plan(q) {
  const R = mulberry32(q.k + 1), ends = ['blaze', 'garden', 'hall', R() < .5 ? 'blaze' : 'broken']; for (let i = 3; i > 0; i--) { const j = R() * (i + 1) | 0; [ends[i], ends[j]] = [ends[j], ends[i]]; }
  q.arms = ends.map((what, i) => ({ what, len: 22 + (R() * 12 | 0), d: i })); q.fire = []; for (const a of q.arms) if (a.what === 'blaze') { const n = 7 + a.len + 5, [x, z] = turn(q, ...[[n, 0], [0, n], [-n, 0], [0, -n]][a.d]); q.fire.push([x + .5, q.y + 4, z + .5]); }
}
const BUILD = {
  fortress(q, P) {
    const N = T.NBRICK, X = T.NFENCE, spin = d => (x, z) => { for (let i = 0; i < d; i++) [x, z] = [-z, x]; return [x, z]; };
    const room = (S, cx, cz, r, h, open) => { for (let y = 0; y <= h; y++) for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { const a = Math.abs(x), c = Math.abs(z), e = Math.max(a, c) === r, i = Math.min(a, c); S(cx + x, y, cz + z, y === 0 ? N : y === h ? (open && !e ? 0 : N) : !e ? 0 : i === r || y === 1 || y > h - 2 ? N : i % 3 === 1 && y > 1 && y < h - 1 ? X : N); } for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { const a = Math.abs(x), c = Math.abs(z); if (Math.max(a, c) === r && (a + c) % 2 === 0) S(cx + x, h + 1, cz + z, N); S(cx + x, -1, cz + z, N); } };
    const legs = (S, D, cx, cz, r) => { for (const a of [-r, r]) for (const c of [-r, r]) for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) D(cx + a - Math.sign(a) * u, -2, cz + c - Math.sign(c) * v, N); };
    const S0 = (x, y, z, id) => P.set(x, y, z, id), D0 = (x, y, z, id) => P.down(x, y, z, id); room(S0, 0, 0, 7, 8, true); legs(S0, D0, 0, 0, 7); for (const a of [-4, 4]) for (const c of [-4, 4]) { P.box(a, 1, c, a, 6, c, N); P.set(a, 3, c, T.GLOW); } P.box(-1, 1, -1, 1, 1, 1, N); P.set(0, 2, 0, T.FIRE); P.set(0, 1, 0, T.NRACK);
    for (const a of q.arms) {
      const sp = spin(a.d), S = (x, y, z, id) => { const [u, v] = sp(x, z); P.set(u, y, v, id); }, D = (x, y, z, id) => { const [u, v] = sp(x, z); P.down(u, y, v, id); }, L = 7 + a.len, cover = a.what === 'hall';
      for (let y = 1; y < 4; y++) for (let z = -1; z <= 1; z++) S(7, y, z, 0);
      for (let x = 8; x <= L; x++) { const gone = a.what === 'broken' && x > L - 9, hole = gone && P.R() < (x - L + 9) / 9; for (let z = -2; z <= 2; z++) { const rail = Math.abs(z) === 2; for (let y = 1; y < 6; y++) S(x, y, z, 0); if (hole || (gone && P.R() < .3)) continue; S(x, 0, z, N); if (!rail || x % 8 < 2) S(x, -1, z, N); if (rail) { S(x, 1, z, N); S(x, 2, z, cover ? N : x % 2 ? X : 0); if (cover) { S(x, 3, z, x % 4 === 1 ? X : N); S(x, 4, z, N); } } if (cover) S(x, 5, z, N); if (x % 8 < 2) D(x, -2, z, N); } if (cover && x % 8 === 4) S(x, 4, 0, T.GLOW); }
      const c = L + 5; if (a.what === 'broken') continue; const r = a.what === 'hall' ? 6 : 5;
      if (a.what === 'blaze') { for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { const e = Math.max(Math.abs(x), Math.abs(z)); for (let y = 1; y < 9; y++) S(c + x, y, z, 0); S(c + x, 0, z, N); S(c + x, -1, z, N); if (e < 4) { S(c + x, 1, z, N); S(c + x, 2, z, N); } if (e === 3 && !(x === -3 && Math.abs(z) < 2)) S(c + x, 3, z, X); if (e === 5) S(c + x, 1, z, x === -5 && Math.abs(z) < 2 ? 0 : X); } for (let z = -1; z <= 1; z++) { S(c - 4, 1, z, N); S(c - 3, 2, z, N); } for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { S(c + x, 3, z, X); S(c + x, 4, z, X); } S(c, 3, 0, T.NRACK); S(c, 4, 0, T.FIRE); for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) S(c + x, 5, z, N); }
      else { room(S, c + r - 5, 0, r, 7, a.what === 'garden'); const k = c + r - 5; for (let y = 1; y < 4; y++) for (let z = -1; z <= 1; z++) S(k - r, y, z, 0); if (a.what === 'garden') { for (let x = -3; x <= 3; x++) for (const z of [-4, -3, -2, 2, 3, 4]) { S(k + x, 0, z, T.SOUL); if (P.R() < .8) S(k + x, 1, z, T.ROOTS); } } else for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { for (let y = 1; y < 7; y++) S(k + x, y, z, N); S(k + x, 4, z, T.GLOW); } { const [u, v] = sp(k + r - 1, 0), [g, h] = sp(k + r - 1, a.what === 'hall' ? 2 : -1); P.chest(u, 1, v, 'fortress'); if (a.what === 'hall') P.chest(g, 1, h, 'fortress'); } }
      legs(S, D, a.what === 'blaze' ? c : c + r - 5, 0, a.what === 'blaze' ? 5 : r);
    }
  },
  bastion(q, P) {
    const R = P.R, mix = () => { const v = R(); return v < .5 ? T.BBRICK : v < .9 ? T.BLACKST : T.BASALT; }, r = 13; for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { const e = Math.max(Math.abs(x), Math.abs(z)); for (let y = 0; y < 13; y++) P.set(x, y, z, 0); const m = mix(); P.set(x, -1, z, m); P.down(x, -2, z, T.BLACKST, e > r - 2 ? 34 : 9); }
    for (let y = 0; y < 10; y++) for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { const a = Math.abs(x), c = Math.abs(z), e = Math.max(a, c), m = mix(), v = R(); if (e === r && !(y > 6 && v < .3) && !(v < .03) && !(Math.min(a, c) < 2 && y < 4 && z < 0)) P.set(x, y, z, m); if (e > r - 4 && e < r && y === 5 && v > .05) P.set(x, y, z, m); if (e === r - 4 && y < 5 && a % 4 === 1 && c % 4 === 1) P.set(x, y, z, m); if (e === r - 4 && y === 6 && v > .25 && (a + c) % 2) P.set(x, y, z, T.NFENCE); }
    for (let y = 0; y < 6; y++) P.set(-r + 1, y, 4, T.LADDER); P.set(-r + 1, 5, 4, T.LADDER); for (const a of [-r, r]) for (const c of [-r, r]) { P.box(a - Math.sign(a) * 0 - (a > 0 ? 2 : 0), 0, c - (c > 0 ? 2 : 0), a + (a < 0 ? 2 : 0), 12, c + (c < 0 ? 2 : 0), () => mix()); P.set(a - Math.sign(a), 13, c - Math.sign(c), T.GLOW); }
    // the treasure stands in the middle, behind a moat of lava
    for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) { const e = Math.max(Math.abs(x), Math.abs(z)); if (e === 6) continue; if (e > 3) { P.set(x, -1, z, T.LAVA); P.set(x, -2, z, T.BLACKST); } else { P.set(x, -1, z, T.BBRICK); if (e === 3) { for (let y = 0; y < 7; y++) P.set(x, y, z, Math.abs(x) === 3 && Math.abs(z) === 3 ? T.BASALT : y > 3 || (y < 3 && z === -3 && Math.abs(x) < 1) ? (y > 3 ? mix() : 0) : mix()); } P.set(x, 7, z, mix()); } }
    P.box(0, -1, -6, 0, -1, -4, T.BBRICK); for (const [x, z] of [[-2, 2], [2, 2], [-1, 2], [1, 2], [-2, 1], [2, 1]]) P.set(x, 0, z, T.GOLDB); P.set(-2, 1, 2, T.GOLDB); P.chest(0, 0, 2, 'bastion'); P.chest(0, 0, 0, 'bastion'); P.set(-2, 3, 0, T.GLOW); P.set(2, 3, 0, T.GLOW); P.chest(r - 2, 6, r - 2, 'piglin'); P.chest(-r + 2, 0, r - 2, 'piglin'); for (const [x, z] of [[8, 8], [-8, 8], [8, -8]]) { P.set(x, 0, z, T.NRACK); P.set(x, 1, z, T.FIRE); }
  },
  ashtower(q, P) {
    const R = P.R, H = 20, ring = (x, z) => { const d = Math.hypot(x, z); return d > 3.6 && d < 4.8; }; for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) { const d = Math.hypot(x, z); if (d > 6.2) continue; for (let y = 0; y < H + 5; y++) P.set(x, y, z, 0); if (d < 5.6) { P.set(x, -1, z, T.BLACKST); P.down(x, -2, z, T.BASALT, 14); } }
    for (let y = 0; y <= H; y++) for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { const v = R(), d = Math.hypot(x, z); if (ring(x, z)) { if (y > H - 4 && v < .18) continue; P.set(x, y, z, y % 6 === 5 ? T.BBRICK : y % 6 > 1 && y % 6 < 4 && (Math.abs(x) < 1 || Math.abs(z) < 1) ? T.PANE : v < .75 ? T.BASALT : T.BLACKST); } else if (d <= 3.6 && y % 6 === 5) P.set(x, y, z, T.BBRICK); if (y === H && d > 4.7 && d < 5.8 && (x + z) & 1) P.set(x, y, z, T.BBRICK); }
    P.box(0, 0, -5, 0, 2, -4, 0); for (let y = 0; y <= H; y++) { P.set(0, y, 4, T.BASALT); if (y < H) P.set(0, y, 3, T.LADDER); } for (const y of [3, 9, 15]) for (const x of [-3, 3]) P.set(x, y, 0, T.LANTERN); P.set(0, H, 0, T.GLOW); P.chest(-2, 6, -1, 'ash'); P.chest(2, 18, -1, 'ash'); P.set(2, 0, 1, T.TABLE); P.set(2, 0, 0, T.FURNACE);
  },
  piglincamp(q, P) {
    const R = P.R; for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) { const d = Math.hypot(x, z); if (d > 8.2) continue; for (let y = 0; y < 7; y++) P.set(x, y, z, 0); const v = R(); P.set(x, -1, z, v < .25 ? T.GRAVEL : v < .5 ? T.CNYL : T.NRACK); P.down(x, -2, z, T.NRACK, 12); }
    P.set(0, 0, 0, T.NRACK); P.set(0, 1, 0, T.FIRE); for (const [x, z] of [[-2, 0], [2, 0], [0, 2]]) P.set(x, 0, z, T.CSTEM);
    for (const [cx, cz, d] of [[-5, 2, 1], [5, 1, -1], [0, 6, 0]]) { for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) { const e = Math.max(Math.abs(x), Math.abs(z)); if (e === 2) { if (Math.abs(x) === 2 && Math.abs(z) === 2) P.box(cx + x, 0, cz + z, cx + x, 2, cz + z, T.CSTEM); else if (!(d ? x === d * 2 && z === 0 : z === -2 && x === 0)) { P.set(cx + x, 0, cz + z, T.CWART); P.set(cx + x, 1, cz + z, T.CWART); } } P.set(cx + x, 3, cz + z, T.CWART); if (e < 2) P.set(cx + x, 4, cz + z, T.CWART); } P.set(cx, 2, cz, T.SHROOM); }
    P.chest(-6, 0, 2, 'piglin'); P.chest(0, 0, 7, 'piglin'); P.set(5, 0, 1, T.BEDROLL); P.set(6, 0, 1, T.GOLDB); for (const [x, z] of [[-6, -4], [6, -4]]) { P.box(x, 0, z, x, 2, z, T.NFENCE); P.set(x, 3, z, T.GLOW); }
  },
  ruinedgate(q, P) { broken(P, T.NRACK, T.BBRICK); },
};
// what is left of a portal, here and in the world above: the missing obsidian and a fire striker are in the chest
function broken(P, soil, brick) {
  const R = P.R; for (let x = -4; x <= 5; x++) for (let z = -3; z <= 3; z++) { const v = R(), e = Math.hypot((x - .5) / 5, z / 3.4); if (e > 1.05) continue; for (let y = 0; y < 7; y++) P.set(x, y, z, 0); P.set(x, -1, z, v < .45 ? T.NRACK : v < .7 ? brick : v < .8 ? T.OBSIDIAN : soil); P.down(x, -2, z, soil, 6); if (e > .7 && v > .93) P.set(x, 0, z, brick); if (v < .05 && e > .4) { P.set(x, -1, z, T.NRACK); P.set(x, 0, z, T.FIRE); } }
  const ring = []; for (let y = 0; y < 5; y++) { ring.push([-1, y], [2, y]); if (y === 0 || y === 4) ring.push([0, y], [1, y]); } const gap = new Set(); while (gap.size < 4) { const i = R() * ring.length | 0; if (ring[i][1] > 1) gap.add(i); } ring.forEach(([x, y], i) => { P.set(x, y - (y === 0 ? 1 : 1) + 0, 0, gap.has(i) ? 0 : T.OBSIDIAN); });
  P.set(3, 0, 1, T.GOLDB); P.chest(-3, 0, -1, 'ruined'); P.set(-3, 0, 1, brick); P.set(-3, 1, 1, brick);
}
// for /locate and /tp: the nearest one, seen from here or from the way in
function nearest(kind, p, s) {
  const m = inside(p) ? p : { x: OX + p.x / 8, z: p.z / 8 }; for (const d of [500, 1500, 3000]) { let best = null, bd = 1e9; for (const q of some(kind, m.x, m.z, d, s)) { const e = Math.hypot(q.x - m.x, q.z - m.z); if (e < bd) { bd = e; best = q; } } if (best) { const [x, z] = kind === 'fortress' ? turn(best, 2, 4) : kind === 'bastion' ? turn(best, 0, -9) : kind === 'piglincamp' ? turn(best, 0, -4) : kind === 'ashtower' ? turn(best, 0, -2) : turn(best, 0, -2); return { n: KIND[kind].n, x, z, y: best.y + (kind === 'fortress' ? 1 : 0), d: Math.round(bd) }; } } return null;
}

// ---------------------------------------------------------------------
//  Portals
// ---------------------------------------------------------------------
const axes = [[1, 0], [0, 1]], free = id => !id || id === T.FIRE || id === T.NPORTAL;
// the frame around an empty spot: its inner cells, or null
function frame(x, y, z) {
  for (const [a, c] of axes) {
    let y0 = y, n = 0; while (n++ < 22 && free(E.get(x, y0 - 1, z))) y0--; if (E.get(x, y0 - 1, z) !== T.OBSIDIAN) continue; let k = 0; while (k < 22 && free(E.get(x - a * (k + 1), y0, z - c * (k + 1)))) k++; const x0 = x - a * k, z0 = z - c * k; if (E.get(x0 - a, y0, z0 - c) !== T.OBSIDIAN) continue;
    let w = 0; while (w < 22 && free(E.get(x0 + a * w, y0, z0 + c * w)) && E.get(x0 + a * w, y0 - 1, z0 + c * w) === T.OBSIDIAN) w++; if (w < 2 || w > 21 || E.get(x0 + a * w, y0, z0 + c * w) !== T.OBSIDIAN) continue;
    let h = 0; for (; h < 22; h++) { let row = true; for (let i = 0; i < w; i++) if (!free(E.get(x0 + a * i, y0 + h, z0 + c * i))) row = false; if (!row) break; if (E.get(x0 - a, y0 + h, z0 - c) !== T.OBSIDIAN || E.get(x0 + a * w, y0 + h, z0 + c * w) !== T.OBSIDIAN) { h = 0; break; } } if (h < 3 || h > 21) continue;
    let top = true; for (let i = 0; i < w; i++) if (E.get(x0 + a * i, y0 + h, z0 + c * i) !== T.OBSIDIAN) top = false; if (!top) continue; const cells = []; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cells.push([x0 + a * i, y0 + j, z0 + c * i]); return { x: x0, y: y0, z: z0, a, c, w, h, cells };
  } return null;
}
const gates = () => G.world.gates;
// strike fire at a spot: opens a portal when there is a frame around it, otherwise it just burns
function strike(x, y, z) {
  const g = E.get(x, y, z); if (g && g !== T.FIRE && !BLOCK[g].rep) return false; const f = x < 14000 && frame(x, y, z); if (f) { for (const [a, b, c] of f.cells) E.setB(a, b, c, T.NPORTAL); gates().push([f.x, f.y, f.z, f.a, f.w]); show('lit', x, y, z); return true; }
  const under = E.get(x, y - 1, z); if (!E.solid(x, y - 1, z)) return false; E.setB(x, y, z, T.FIRE); show('fire', x, y, z); if (under !== T.NRACK && under !== T.SOUL) fires.push([x, y, z, 4 + Math.random() * 5]); return true;
}
// a piece of the frame is gone: the portal goes out
function snuff(x, y, z) { const q = []; for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (E.get(x + a, y + b, z + c) === T.NPORTAL) q.push([x + a, y + b, z + c]); if (!q.length) return; let n = 0; while (q.length && n++ < 500) { const [a, b, c] = q.pop(); if (E.get(a, b, c) !== T.NPORTAL) continue; E.setB(a, b, c, 0); for (const [u, v, w] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) q.push([a + u, b + v, c + w]); } show('out', x, y, z); G.world.gates = gates().filter(g => Math.hypot(g[0] - x, g[2] - z) > 24 || E.get(g[0], g[1], g[2]) === T.NPORTAL); }
const around = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) E.ensure((F(x) >> 4) + a, (F(z) >> 4) + b); };
// where a portal at (x, y, z) leads: to the nearest one over there, or to a new one that is built now
function leads(x, y, z) {
  const back = here(x), tx = back ? clamp(Math.round((x - OX) * 8), -14900, 14900) : Math.round(OX + x / 8), tz = Math.round(back ? z * 8 : z / 8), reach = back ? 180 : 40;
  for (const g of gates().filter(g => here(g[0]) !== back && Math.hypot(g[0] - tx, g[2] - tz) < reach).sort((a, b) => Math.hypot(a[0] - tx, a[2] - tz) - Math.hypot(b[0] - tx, b[2] - tz))) { around(g[0], g[2]); if (E.get(g[0], g[1], g[2]) === T.NPORTAL) return spot(g); G.world.gates = gates().filter(q => q !== g); }
  return spot(raise(tx, tz, back));
}
// where you come out: a step in front of the portal, looking away from it. Without room there, inside of it.
function spot([x, y, z, a, w]) {
  const X = x + (a ? w / 2 : .5), Z = z + (a ? .5 : w / 2); let best = null, room = 0; for (const s of [1, -1]) { const u = a ? 0 : s, v = a ? s : 0, fx = F(X - (a ? .5 : 0)), fz = F(Z - (a ? 0 : .5)); let n = 0; for (let k = 1; k < 9; k++) { if (E.solid(fx + u * k, y, fz + v * k) || E.solid(fx + u * k, y + 1, fz + v * k) || E.get(fx + u * k, y, fz + v * k) === T.LAVA) break; if (k === 1 && !E.solid(fx + u, y - 1, fz + v)) break; n++; } if (n > room) { room = n; best = [X + u * 1.15, y, Z + v * 1.15, Math.atan2(-u, -v)]; } }
  return best || [X, y, Z];
}
function raise(tx, tz, above) {
  let best = null; around(tx, tz); const fit = (x, z) => { let air = 0; for (let y = above ? 90 : 84; y > (above ? 30 : SEA); y--) { if (E.solid(x, y, z) && E.get(x, y, z) !== T.LEAVES && E.get(x, y, z) !== T.PLEAVES && E.get(x, y, z) !== T.SLEAVES) { if (air > 5) return y + 1; if (above) return 0; air = 0; } else if (E.get(x, y, z) === T.LAVA || E.get(x, y, z) === T.WATER) air = 0; else air++; } return 0; };
  // first look for a wide, level floor, then take whatever is there
  for (const wide of [true, false]) for (let r = 0; r < (wide ? 34 : 26) && !best; r += wide ? 2 : 1) for (let i = 0; i < Math.max(1, r * 4) && !best; i++) { const a = i / Math.max(1, r * 4) * TAU, x = Math.round(tx + Math.cos(a) * r), z = Math.round(tz + Math.sin(a) * r); E.ensure(x >> 4, z >> 4); E.ensure((x + 3) >> 4, z >> 4); const y = fit(x, z); if (!y || Math.abs(fit(x + 1, z) - y) > 1) continue; if (wide) { for (const [u, v] of [[4, 0], [-3, 0], [0, 4], [0, -4]]) E.ensure((x + u) >> 4, (z + v) >> 4); if ([[4, 0], [-3, 0], [0, 4], [0, -4], [3, 3], [-2, -3]].some(([u, v]) => Math.abs(fit(x + u, z + v) - y) > 2)) continue; } best = [x, y, z]; }
  if (!best) best = [tx, above ? 45 : 44, tz]; const [x, y, z] = best; around(x, z);
  for (let u = -1; u <= 2; u++) for (let v = -1; v <= 1; v++) { E.setB(x + u, y - 1, z + v, T.OBSIDIAN); for (let k = 0; k < 4; k++) if (v || (u > -1 && u < 2)) E.setB(x + u, y + k, z + v, 0); } for (let k = 0; k < 4; k++) for (const u of [-1, 2]) E.setB(x + u, y + k, z, T.OBSIDIAN); for (const u of [0, 1]) { E.setB(x + u, y + 3, z, T.OBSIDIAN); for (let k = 0; k < 3; k++) E.setB(x + u, y + k, z, T.NPORTAL); } const g = [x, y, z, 1, 2]; gates().push(g); return g;
}
// standing in a portal for a moment takes you through
let going = false;
function stand(p, dt) {
  if (!E.inBlock(p, i => i === T.NPORTAL)) { p.gateT = Math.max(0, (p.gateT || 0) - dt * 2); p.gated = false; return; } if (p.gated || going) { p.gateT = Math.max(0, (p.gateT || 0) - dt); return; }
  if (!p.gateT) sfx('gate'); p.gateT = (p.gateT || 0) + dt; if (p.gateT < (G.creative ? .5 : 2.4)) return; travel([F(p.x), F(p.y), F(p.z)]);
}
function travel(from) { going = true; const g = G, f = $('fade'); f.textContent = ''; f.style.transition = 'opacity .3s'; f.style.opacity = 1; sfx('portal'); setTimeout(() => { if (G !== g || !G.player.alive) { leave(); return; } if (SHARE.role === 'guest') { SHARE.tell({ t: 'warp', p: from }); setTimeout(leave, 6000); } else go(leads(...from)); }, 330); }
const leave = () => { if (!going) return; going = false; $('fade').style.opacity = 0; };
const gateAt = (x, y, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (E.get(x + a, y + b, z + c) === T.NPORTAL) return true; return false; };
function go(to) { if (!Array.isArray(to) || to.length < 3 || !to.every(Number.isFinite)) { leave(); return; } const p = G.player; p.boat = null; GAME3D.tp(to[0], to[1] + .02, to[2]); p.gated = true; p.gateT = 0; if (to.length > 3) { p.yaw = to[3]; p.pitch = 0; } if (inside(p)) { const c = G.goals.c || (G.goals.c = {}); if (!c.nether) toast('The Nether. One block here is eight blocks at home.', '#ffb08a', 6); GOALS3.on('nether'); c.nether = c.nether || 1; } saveNow(); setTimeout(leave, 450); }

// ---------------------------------------------------------------------
//  What everybody sees and hears
// ---------------------------------------------------------------------
const show = (k, ...p) => { on(k, p); SHARE.nether(k, p); }, HOTS = ['#ffd27a', '#ff9a3c', '#ff5a1f', '#7a2a12'];
function on(k, p) {
  if (!Array.isArray(p) || !p.every(Number.isFinite)) return; const [x, y, z] = p, d = E.nearMe(x, y, z);
  if (k === 'lit') { sfxAt(d * .4, 'gate'); for (let i = 0; i < 3; i++) E.puff(x + .5, y + 1, z + .5, 16, ['#c77dff', '#8a3fe0', '#f0c6ff'], 4, -1); }
  else if (k === 'fire') { sfxAt(d, 'strike'); E.puff(x + .5, y + .3, z + .5, 7, HOTS, 1.6, -2); }
  else if (k === 'out') { sfxAt(d, 'break', 'glass'); E.puff(x + .5, y + 1, z + .5, 24, ['#c77dff', '#8a3fe0', '#3a1466'], 3, 4); }
  else if (k === 'boom') E.boomFx(x, y, z);
  else if (k === 'spit') sfxAt(d * .5, 'spit');
  else if (k === 'ghast') sfxAt(d * .3, 'cry', 'ghast');
}
const fires = [];
let lookT = 0;
function tick(dt) {
  lookT -= dt; if (lookT <= 0 && !G.isTitle) { lookT = 1.5; const w = whereabouts(G.player); if (w && w.kind === 'fortress') GOALS3.on('fort'); }
  if (SHARE.role === 'guest' || !fires.length) return; for (const f of fires) { f[3] -= dt; if (f[3] <= 0 && E.get(f[0], f[1], f[2]) === T.FIRE) E.setB(f[0], f[1], f[2], 0); } for (let i = fires.length - 1; i >= 0; i--) if (fires[i][3] <= 0) fires.splice(i, 1);
}
// the structure somebody stands in, and the portal closest to them on this side
function whereabouts(p) { if (!inside(p)) return null; for (const q of near(p.x, p.z, 2, G.seed)) if (Math.hypot(q.x - p.x, q.z - p.z) < q.r && p.y > q.y - 4 && p.y < q.y + (q.kind === 'ashtower' ? 26 : 16)) return q; return null; }
const place = p => { const w = whereabouts(p); return w ? KIND[w.kind].n : LANDS[land(F(p.x), F(p.z), G.seed)]; };
function home(p) { let b = null, bd = 1e9; for (const g of G.world.gates || []) { const d = Math.hypot(g[0] - p.x, g[2] - p.z); if (here(g[0]) === inside(p) && d < bd) { bd = d; b = g; } } return b && { x: b[0] + (b[3] ? b[4] / 2 : .5), y: b[1] + 2, z: b[2] + (b[3] ? .5 : b[4] / 2) }; }
// for /nether: through a portal that is made for it
function enter() { const h = G.world.home; go(leads(F(h.x) + 6, F(h.y), F(h.z) + 6)); }

// ---------------------------------------------------------------------
//  Creatures with a mind of their own (the walking ones use the engine's)
// ---------------------------------------------------------------------
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, off = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function update(m, dt) { m.hurtT -= dt; if (m.type === 'fball') ball(m, dt); else if (m.type === 'ghast') ghast(m, dt); else if (m.type === 'blaze') blaze(m, dt); else hopper(m, dt); }
const face = (m, a, dt, k) => { m.yaw += wrap(a - m.yaw) * Math.min(1, dt * k); };
function leaveIfFar(m, p, far) { if (!p || off(m, p) > far || m.y < -10) { m.dead = true; return true; } return false; }
function blaze(m, dt) {
  const p = E.nearest(m.x, m.y, m.z); if (leaveIfFar(m, p, 80)) return; const D = off(m, p), dx = p.x - m.x, dz = p.z - m.z; m.look = (m.look || 0) - dt; if (m.look <= 0) { m.look = .25; m.seen = D < 34 && p.alive && !G.creative && E.sees(m, p); if (m.seen) m.mind = 5; } m.mind = (m.mind || 0) - dt; const hunt = m.seen || m.mind > 0;
  let vx = 0, vz = 0, vy = Math.sin(G.run * 1.3 + m.x) * .5; if (hunt) { face(m, Math.atan2(-dx, -dz), dt, 6); const go = D > 13 ? 1 : D < 6 ? -.8 : 0, side = Math.sin(G.run * .5 + m.z) * 1.6, l = Math.hypot(dx, dz) || 1; vx = dx / l * go * 3.4 - dz / l * side; vz = dz / l * go * 3.4 + dx / l * side; vy += clamp(p.y + 3 - m.y, -2.5, 2.5); } else { m.ai -= dt; if (m.ai <= 0) { m.ai = 3 + Math.random() * 4; m.goal = Math.random() * TAU; } vx = -Math.sin(m.goal || 0) * .7; vz = -Math.cos(m.goal || 0) * .7; if (m.home && Math.hypot(m.x - m.home[0], m.z - m.home[2]) > 7) m.goal = Math.atan2(m.x - m.home[0], m.z - m.home[2]); if (m.home) vy += clamp(m.home[1] - m.y, -1, 1); face(m, m.goal || 0, dt, 2); }
  const k = 1 - Math.exp(-dt * 2.6); m.vx += (vx - m.vx) * k; m.vy += (vy - m.vy) * k; m.vz += (vz - m.vz) * k; E.move3(m, dt); m.anim += dt; m.gait = 1; m.hy = m.nod = 0;
  m.shoot -= dt; m.fuse = hunt && m.seen && m.shoot < 1.1 ? Math.min(1, (m.fuse || 0) + dt) : Math.max(0, (m.fuse || 0) - dt * 2); if (m.shoot <= 0) { if (!m.seen) { m.shoot = 1.2; return; } m.left = (m.left || 3) - 1; m.shoot = m.left ? .32 : 3.4 + Math.random() * 1.6; if (!m.left) m.left = 0; const y = m.y + 1.2, ty = p.y + 1, sx = (Math.random() - .5) * D * .07, l = Math.hypot(dx + sx, ty - y, dz + sx) || 1; E.arrow({ x: m.x + dx / l * .7, y, z: m.z + dz / l * .7, vx: (dx + sx) / l * 17, vy: (ty - y) / l * 17, vz: (dz + sx) / l * 17, dmg: 4, mob: true, fire: 2, t: 0 }); show('spit', m.x, m.y, m.z); }
  if (Math.random() < dt * 9) E.part3(m.x + (Math.random() - .5) * .9, m.y + Math.random() * 1.6, m.z + (Math.random() - .5) * .9, 0, .7, 0, .8, .1, Math.random() < .5 ? '#4a4a50' : '#ffb43a', -.5, { glow: 1 });
}
function ghast(m, dt) {
  const p = E.nearest(m.x, m.y, m.z); if (leaveIfFar(m, p, 110)) return; const D = off(m, p), dx = p.x - m.x, dy = p.y + 1 - m.y - 2, dz = p.z - m.z; m.look = (m.look || 0) - dt; if (m.look <= 0) { m.look = .4; m.seen = D < 58 && p.alive && !G.creative && E.sees(m, p); }
  m.ai -= dt; if (m.ai <= 0 || (m.wall && m.ai < 3)) { m.ai = 4 + Math.random() * 5; const a = Math.random() * TAU, h = m.y < SEA + 9 ? 5 : m.y > 74 ? -5 : (Math.random() - .5) * 9; m.to = m.seen && D > 34 ? [dx / D * 2.6, dy / D * 1.5 + .4, dz / D * 2.6] : [Math.cos(a) * 2.2, h * .25, Math.sin(a) * 2.2]; } const t = m.to || [0, 0, 0], k = 1 - Math.exp(-dt * .9); m.vx += (t[0] - m.vx) * k; m.vy += (t[1] + Math.sin(G.run + m.x) * .25 - m.vy) * k; m.vz += (t[2] - m.vz) * k; if (m.y < SEA + 4) m.vy = Math.max(m.vy, 1); E.move3(m, dt); m.anim += dt; m.gait = 1;
  face(m, m.seen ? Math.atan2(-dx, -dz) : Math.atan2(-m.vx, -m.vz), dt, m.seen ? 4 : 1); m.hy = 0; m.nod = m.seen ? clamp(Math.atan2(dy, Math.hypot(dx, dz)), -.6, .6) : 0; if (!m.seen) { m.shoot = Math.max(m.shoot, 1.4); m.fuse = 0; if (Math.random() < dt * .06) show('ghast', m.x, m.y, m.z); return; }
  m.shoot -= dt; m.fuse = m.shoot < .75 ? (m.fuse || 0) + dt : 0; if (m.fuse && !m.said) { m.said = true; show('ghast', m.x, m.y, m.z); } if (m.shoot > 0) return; m.shoot = 3.8 + Math.random() * 1.8; m.said = false; m.fuse = 0; const x = m.x + dx / D * 2.6, y = m.y + 1.9 + dy / D * 2, z = m.z + dz / D * 2.6, b = E.mob('fball', x, y, z), l = Math.hypot(p.x - x, p.y + .8 - y, p.z - z) || 1; Object.assign(b, { vx: (p.x - x) / l * 15, vy: (p.y + .8 - y) / l * 15, vz: (p.z - z) / l * 15, age: 0 }); G.mobs.push(b); show('spit', x, y, z);
}
// a ghast's fireball. Hit it, and it flies back.
function ball(m, dt) {
  // a guest sees everything a moment late: the ball waits for them before it bursts, so that they can hit it too
  m.age = (m.age || 0) + dt; m.anim += dt; m.yaw = Math.atan2(-m.vx, -m.vz); if (m.hold > 0 && !m.back) { m.hold -= dt; if (m.hold > 0) return; m.hold = -1; } const n = 3; for (let i = 0; i < n && !m.dead; i++) { m.x += m.vx * dt / n; m.y += m.vy * dt / n; m.z += m.vz * dt / n; let boom = E.solid(F(m.x), F(m.y + .4), F(m.z)); if (!m.back) for (const q of E.crew()) if (q.alive && Math.abs(q.x - m.x) < .8 && Math.abs(q.z - m.z) < .8 && m.y + .8 > q.y && m.y < q.y + 1.8) { if (q !== G.player && !m.hold) { m.hold = .65; return; } boom = true; } for (const g of G.mobs) if (g !== m && !g.dead && !g.dying && (m.back || g.type !== 'ghast') && Math.abs(g.x - m.x) < g.r + .5 && Math.abs(g.z - m.z) < g.r + .5 && m.y + .8 > g.y && m.y < g.y + g.h) { boom = true; if (m.back && g.type === 'ghast') { g.hurtT = 0; E.hurtMob(g, 60, m.vx, m.vz, 4, m.by || 0); GOALS3.on('ghast'); } } if (boom) { m.dead = true; E.explode(m.x, m.y + .4, m.z, 2, 'a Ghast', 8); for (let q = 0; q < 5; q++) { const x = F(m.x + (Math.random() - .5) * 4), z = F(m.z + (Math.random() - .5) * 4); for (let y = F(m.y) + 2; y > m.y - 4; y--) if (!E.get(x, y, z) && E.solid(x, y - 1, z)) { E.setB(x, y, z, T.FIRE); if (E.get(x, y - 1, z) !== T.NRACK) fires.push([x, y, z, 5]); break; } } } }
  if (m.age > 9 || m.y < 1) m.dead = true;
}
// magma cubes: they pull themselves together, jump, and squash whoever is below
function hopper(m, dt) {
  const p = E.nearest(m.x, m.y, m.z); if (leaveIfFar(m, p, 75)) return; const D = off(m, p), dx = p.x - m.x, dz = p.z - m.z, hunt = D < 24 && p.alive && !G.creative; m.cd -= dt; if (m.onGround) { m.vx *= Math.pow(.002, dt); m.vz *= Math.pow(.002, dt); m.ai -= dt * (hunt ? 1.8 : 1); if (m.ai <= 0) { m.ai = 1 + Math.random() * 1.3; const a = hunt ? Math.atan2(-dx, -dz) : Math.random() * TAU, v = hunt ? 6.4 : 3; m.yaw = a; m.vy = 8.4 + (m.d.big ? 1.6 : 0); m.vx = -Math.sin(a) * v; m.vz = -Math.cos(a) * v; sfxAt(E.nearMe(m.x, m.y, m.z), 'squish'); } } m.vy = Math.max(-40, m.vy - 27 * dt); if (E.inBlock(m, i => i === T.LAVA)) m.vy = Math.max(m.vy, 3); const was = m.onGround; E.move3(m, dt); if (m.onGround && !was) { sfxAt(E.nearMe(m.x, m.y, m.z), 'squish'); E.puff(m.x, m.y + .1, m.z, 6, HOTS, 2, 8); }
  m.anim += dt; m.gait = 1; for (const q of E.crew()) if (m.cd <= 0 && q.alive && Math.abs(q.x - m.x) < m.r + q.r + .15 && Math.abs(q.z - m.z) < m.r + q.r + .15 && q.y < m.y + m.h && q.y + 1.8 > m.y) { m.cd = 1.5; E.hurtAny(q, m.d.dmg, m.d.name, q.x - m.x, q.z - m.z); }
}
function hit(m, dmg, dx, dz, by) { if (m.type !== 'fball' || m.back) return; m.back = true; m.by = by; m.age = 0; const q = by ? PLAYERS3.get(by) : G.player, v = q ? E.dirOf(q.yaw, q.pitch) : [dx, 0, dz]; let d = v, l = Math.hypot(...d) || 1, near1 = .9;
  for (const g of G.mobs) if (g.type === 'ghast' && !g.dying && !g.dead) { const u = [g.x - m.x, g.y + 2 - m.y, g.z - m.z], r = Math.hypot(...u) || 1, c = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / r / (Math.hypot(...v) || 1); if (c > near1 && r < 80) { near1 = c; d = u; l = r; } }   // hit it roughly the right way and it finds its Ghast
  m.vx = d[0] / l * 24; m.vy = d[1] / l * 24; m.vz = d[2] / l * 24; show('spit', m.x, m.y, m.z); }
// something else that happens when one dies
function died(m) { if (m.type === 'magma') for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, c = E.mob('magmini', m.x + Math.cos(a) * .5, m.y + .3, m.z + Math.sin(a) * .5); c.vx = Math.cos(a) * 3; c.vz = Math.sin(a) * 3; c.vy = 5; G.mobs.push(c); } }

function spawn(p) {
  if (G.creative) return; const s = G.seed, close = G.mobs.filter(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 66), count = t => close.filter(m => m.type === t).length; if (close.length > 17) return;
  const fort = some('fortress', p.x, p.z, 80, s)[0]; if (fort && Math.random() < .5) { for (const f of fort.fire) if (Math.hypot(f[0] - p.x, f[2] - p.z) < 44 && count('blaze') < 4) { const x = f[0] + (Math.random() - .5) * 5, z = f[2] + (Math.random() - .5) * 5, y = f[1] + 1 + Math.random() * 2; if (E.lit(x, z) && !E.hits(x, y, z, .3, 1.8)) { const m = E.mob('blaze', x, y, z); m.home = f; G.mobs.push(m); E.puff(x, y + 1, z, 12, HOTS, 2, -2); return; } } }
  const a = Math.random() * TAU, r = 20 + Math.random() * 26, x = F(p.x + Math.cos(a) * r), z = F(p.z + Math.sin(a) * r); if (!E.lit(x, z)) return; const m = land(x, z, s), q = Math.random(), ok = (y, h = 2.2, w = .4) => E.solid(x, y - 1, z) && !E.hits(x + .5, y + .01, z + .5, w, h), seen = (y, h) => E.crew().some(c => c.alive && Math.hypot(x - c.x, y - c.y, z - c.z) < 17);
  if (q < (m === SOULS ? .3 : m === WASTES ? .14 : .03) && count('ghast') < 2) { const y = Math.min(74, p.y + 6 + Math.random() * 16); if (y > SEA + 5 && !E.hits(x + .5, y, z + .5, 2.6, 5) && Math.hypot(x - p.x, z - p.z) > 24) G.mobs.push(E.mob('ghast', x + .5, y, z + .5)); return; }
  let y = 0; for (let k = F(p.y) + 12; k > Math.max(SEA, p.y - 18); k--) if (ok(k)) { y = k; break; } if (!y || seen(y) || E.get(x, y, z) === T.FIRE) return; const g = E.get(x, y - 1, z), put = (t, n) => { for (let i = 0; i < n; i++) { const u = x + .5 + (i ? (Math.random() - .5) * 5 : 0), v = z + .5 + (i ? (Math.random() - .5) * 5 : 0); for (let h = y + 2; h > y - 3; h--) if (E.solid(F(u), h - 1, F(v)) && !E.hits(u, h + .01, v, .4, 2)) { G.mobs.push(E.mob(t, u, h + .01, v)); break; } } };
  if (g === T.NBRICK) { if (count('ashen') < 3) put('ashen', 1 + (Math.random() * 2 | 0)); return; } if (m === WARPED) { if (count('ender') < 5) put('ender', 1); return; } if (m === DELTA) { if (count('magma') < 5) put('magma', 1); return; }
  if (q > .86 && count('magma') < 2) put('magma', 1); else if (count('zpig') < 9) put('zpig', 1 + (Math.random() * 3 | 0));
}
// light, fog and sky colour of a place, blended while you walk
const MOOD = [[[.40, .20, .13], [.105, .026, .014]], [[.38, .235, .21], [.112, .022, .018]], [[.17, .30, .30], [.016, .062, .070]], [[.22, .32, .36], [.034, .072, .088]], [[.30, .28, .31], [.066, .058, .070]]], mood = { a: [.3, .2, .15], f: [.08, .03, .02], at: 0 };
function light(p, dt) { const m = land(F(p.x), F(p.z), G.seed), k = Math.min(1, dt * .9), [a, f] = MOOD[m]; for (let i = 0; i < 3; i++) { mood.a[i] += (a[i] - mood.a[i]) * k; mood.f[i] += (f[i] - mood.f[i]) * k; } return { sun: [0, -1, 0], lit: [.36, .86, .36], litC: [0, 0, 0], amb: mood.a.slice(), top: mood.f.map(v => v * .8), hor: mood.f.slice(), glow: [0, 0, 0], night: 0, dusk: 0, day: 0 }; }
return { gateAt, place, home, enter, EDGE, OX, SEA, KIND, LANDS, bind(api) { E = api; }, here, inside, land, chunk, floors, some, nearest, broken, strike, snuff, leads, stand, go, tick, on, update, hit, died, spawn, light, frame, get going() { return going; } };
})();
