"use strict";
// =====================================================================
//  3D MODE — WebGL2 voxel engine (own module, shares items / recipes / audio / HUD)
// =====================================================================
const GAME3D = (() => {
const H = 96, SEA = 34, HH = H * 256;
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) return null;
const S3 = new Uint8Array(64), O3 = new Uint8Array(64);      // solid / fully opaque cube
for (let i = 1; i < 64; i++) { const b = BLOCK[i], cube = ['block', 'glass', 'leaf', 'trunk'].includes(b.shape); S3[i] = cube ? 1 : 0; O3[i] = b.shape === 'block' || b.shape === 'trunk' ? 1 : 0; }
for (const i of [T.TABLE, T.FURNACE, T.CHEST, T.CACTUS]) S3[i] = 1;
for (const i of [T.TABLE, T.FURNACE]) O3[i] = 1;
O3[T.BEACON] = 1;
const CROSS = new Set([T.WHEAT, T.TALLGRASS, T.FLOWER_R, T.FLOWER_Y, T.DEADBUSH]);
const KIND3 = ['Coast', 'Meadow', 'Forest', 'Snowfields', 'Desert', 'Highlands', 'Blossom Grove'];
const B_BLOSSOM = 6;
let RD = TOUCH ? 4 : 7;
try { RD = clamp(+localStorage.getItem('chasesCrafting.rd') || RD, 3, 12); } catch (e) { }

// ---------------------------------------------------------------------
//  Textures: 32×32, painted in code. Most are a colour map plus a height
//  map, lit from the top left, so stones bulge and boards have real edges.
// ---------------------------------------------------------------------
const TS = 32, LAYER = {}, layers = [];
const h2 = (x, y, s) => hash2(x, y, s + 4000), wrap = v => ((v % TS) + TS) % TS, mx = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], C = h => hexRgb(h);
// tileable value noise with `n` cells across, and tileable Voronoi cells
function tn(x, y, nx, s, ny = nx) { const fx = x / TS * nx, fy = y / TS * ny, ix = Math.floor(fx), iy = Math.floor(fy), u = smooth(fx - ix), v = smooth(fy - iy), g = (a, b) => h2(((ix + a) % nx + nx) % nx, ((iy + b) % ny + ny) % ny, s); return lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), v); }
function cells(x, y, nx, s, ny = nx, jit = .8) {
  const fx = (x + .5) / TS * nx, fy = (y + .5) / TS * ny, ix = Math.floor(fx), iy = Math.floor(fy); let d1 = 9, d2 = 9, id = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const cx = ((ix + a) % nx + nx) % nx, cy = ((iy + b) % ny + ny) % ny, dx = ix + a + .5 + (h2(cx, cy, s) - .5) * jit - fx, dy = iy + b + .5 + (h2(cx, cy, s + 1) - .5) * jit - fy, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; id = cy * nx + cx; } else if (d < d2) d2 = d; }
  return { id, d: d1, e: d2 - d1, r: h2(id, 7, s) };
}
function store(name, px) { let r = 0, g = 0, b = 0, m = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 0) { r += px[i]; g += px[i + 1]; b += px[i + 2]; m++; } if (m) for (let i = 0; i < px.length; i += 4) if (!px[i + 3]) { px[i] = r / m; px[i + 1] = g / m; px[i + 2] = b / m; } LAYER[name] = layers.length; layers.push(px); }
// fn(x, y) -> [colour, height, alpha?]
function relief(name, fn, k = .5, grain = 6) {
  const px = new Uint8ClampedArray(TS * TS * 4), col = [], hg = new Float32Array(TS * TS); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const v = fn(x, y); col.push(v); hg[y * TS + x] = v[1]; }
  const at = (x, y) => hg[wrap(y) * TS + wrap(x)];
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const i = y * TS + x, v = col[i], sl = (at(x, y) - at(x - 1, y - 1)) * 1 + (at(x + 1, y + 1) - at(x, y)) * -.0 + (at(x, y) - at(x, y - 1)) * .5, ao = Math.min(0, at(x, y) - (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 4), f = 1 + clamp(sl * k + ao * k * 1.4, -.5, .42), n = (h2(x, y, layers.length) - .5) * grain;
    for (let c = 0; c < 3; c++) px[i * 4 + c] = v[0][c] * f + n; px[i * 4 + 3] = v[2] === undefined ? 255 : v[2];
  }
  store(name, px); return { col, hg };
}
function drawn(name, fn, grain = 6, soft = false) {
  const c = document.createElement('canvas'); c.width = c.height = TS; const x = c.getContext('2d', { willReadFrequently: true }); fn(x); const d = x.getImageData(0, 0, TS, TS).data;
  for (let i = 0; i < TS * TS; i++) { const n = (h2(i % TS, i / TS | 0, layers.length) - .5) * grain; for (let k = 0; k < 3; k++) d[i * 4 + k] = d[i * 4 + k] + n; if (!soft) d[i * 4 + 3] = d[i * 4 + 3] > 120 ? 255 : 0; } store(name, d);
}
const step4 = v => Math.floor(v * 5) / 4;

// ---- earth & turf
const soil = (x, y) => { const c = cells(x, y, 6, 11, 6, .9), peb = c.r > .8, g = tn(x, y, 8, 12); return peb ? [mx(C('#a98a6c'), C('#c2a688'), g), clamp(1.1 - c.d * 1.5, 0, 1)] : [mx(C('#6e462c'), C('#97684a'), step4(g) * .7 + c.r * .3), g * .55 + (c.e < .1 ? -.12 : 0)]; };
relief('dirt', soil, .55);
const GT = { 0: '#6fbf62', 1: '#73c752', 2: '#4fa844', 3: '#82c47a', 5: '#7cba6c', 6: '#98d45f' };
const turf = (base, s) => (x, y) => {
  const b = C(base), blade = h2(x, Math.floor((y + (h2(x, 1, s) * 8 | 0)) / 2) % 16, s), t = tn(x, y, 5, s + 2); let c = mx(mx(b, C('#1f6b3a'), .38), mx(b, C('#e9ff9a'), .34), clamp(blade * .46 + t * .5 + .02, 0, 1)), h = blade * .6 + t * .4;
  for (const [u, v] of [[6, 8], [22, 5], [14, 21], [27, 25]]) { const dx = x - u, dy = y - v; if ((Math.abs(dx) === 1 && dy === 0) || (dx === 0 && dy === -1)) { c = mx(b, C('#d8ffb0'), .55); h = 1.2; } if (dx === 0 && dy === 1) c = mx(b, C('#14532d'), .5); }
  return [c, h];
};
for (const k in GT) {
  const T0 = turf(GT[k], 20 + +k); relief('gtop' + k, T0, .3, 5);
  relief('gside' + k, (x, y) => { const lob = 7 + 3.2 * Math.abs(Math.sin((x + 2) / TS * Math.PI * 4)) + (h2(x, 3, 31) > .7 ? 2 : 0); if (y < lob) { const g = T0(x, y); return [mx(g[0], C('#173f2a'), clamp((y - lob + 3.5) / 5, 0, .5)), g[1] * .7 + 1.1]; } const s = soil(x, y), d = y - lob; return [mx(s[0], C('#2c1a14'), d < 2.5 ? .42 : 0), s[1]]; }, .34, 5);
}
const snowy = (x, y) => [mx(C('#d3e2f4'), C('#ffffff'), tn(x, y, 4, 41) * .8 + tn(x, y, 10, 42) * .35), tn(x, y, 4, 41) + tn(x, y, 9, 43) * .5];
relief('snowtop', snowy, .3, 3); relief('snow', snowy, .3, 3);
relief('snowside', (x, y) => { const lob = 9 + 3 * Math.sin(x / TS * TAU * 2) + 2 * Math.sin(x / TS * TAU * 3 + 1); if (y < lob) return [mx(snowy(x, y)[0], C('#a9c3e4'), y > lob - 2 ? .55 : 0), 1.4]; const s = soil(x, y); return [mx(s[0], C('#2c1a14'), y - lob < 2 ? .35 : 0), s[1]]; }, .3, 4);
relief('pathtop', (x, y) => { const c = cells(x, y, 5, 51); return [mx(C('#b08d58'), C('#d8bb84'), c.r * .6 + tn(x, y, 8, 52) * .4), clamp(c.e * 3, 0, .8)]; }, .4);
relief('farmland', (x, y) => { const f = Math.sin(y / TS * TAU * 4), s = soil(x, y); return [mx(s[0], C('#38211a'), .35 - f * .2), f * .9 + s[1] * .4]; }, .5);
relief('sand', (x, y) => { const w = Math.sin((y + tn(x, y, 3, 61) * 11 + x * .25) / TS * TAU * 4); return [mx(C('#d9bf80'), C('#f5e6b4'), .5 + w * .28 + (h2(x, y, 62) - .5) * .5), w * .5]; }, .3, 7);
relief('sandstone', (x, y) => { const w = y + Math.sin(x / TS * TAU) * 1.1, b = Math.floor(w / 6.4), e = w % 6.4, g = tn(x, y, 8, 66); let h = e < 1 ? -.5 : .5; let c = mx(C('#c7a767'), C('#ecd49a'), h2(b, 1, 67) * .7 + g * .35); if (b === 2 && (x + (e > 3 ? 2 : 0)) % 8 < 3 && e > 1.5 && e < 5) { c = mx(c, C('#8c6a36'), .5); h = 0; } return [c, h + g * .3]; }, .4);
relief('gravel', (x, y) => { const c = cells(x, y, 7, 71), p = ['#a69c98', '#7a7376', '#c2b8ae', '#8a7f78', '#5f5c64'][c.r * 5 | 0]; return [mx(C(p), C('#3f3c44'), c.e < .12 ? .5 : 0), clamp(1.2 - c.d * 1.6, 0, 1.2)]; }, .6);

// ---- stone family
const CHIPS = [[3, 4, 5], [17, 2, 4], [25, 9, 5], [10, 12, 6], [1, 19, 4], [20, 18, 6], [13, 25, 5], [27, 27, 4], [5, 28, 3]];
const slate = (x, y) => { // soft mottled rock with a few chipped edges
  let t = tn(x, y, 4, 81, 6) * .5 + tn(x, y, 9, 82, 12) * .34 + h2(x >> 1, y, 83) * .16, h = t * .7; t = step4(clamp((t - .5) * 1.7 + .5, 0, .99));
  for (const [u, v, l] of CHIPS) { const a = wrap(x - u), b = wrap(y - v - (a > l / 2 ? 1 : 0)); if (a < l && b === 0) return [C('#666c7a'), 0]; if (a < l && b === 1) { t = Math.min(1, t + .35); h += .25; } }
  return [mx(C('#7b818f'), C('#a3a9b5'), t), h + .3];
};
relief('stone', slate, .42);
relief('cobble', (x, y) => { const c = cells(x, y, 4, 91, 4, .7), m = c.e < .13; return [m ? C('#4c505d') : mx(C('#787f8d'), C('#b2b8c2'), c.r * .75 + tn(x, y, 10, 92) * .25), m ? 0 : clamp(.35 + c.e * 1.7, 0, 1.3)]; }, .55);
relief('brick', (x, y) => { const r = Math.floor(y / 8), X = (x + (r & 1) * 8) % 32, u = X % 16, v = y % 8, m = u < 1 || v < 1, id = h2(Math.floor(X / 16), r, 95), chip = tn(x, y, 11, 96); return [m ? C('#565b68') : mx(C('#818999'), C('#abb2be'), id * .7 + chip * .35), m ? 0 : .9 + (chip < .18 ? -.5 : 0)]; }, .45);
relief('bedrock', (x, y) => { const c = cells(x, y, 4, 101, 6, 1); return [mx(C('#26262f'), C('#63636f'), c.r), c.r * 1.2 + c.e]; }, .8);
relief('obsidian', (x, y) => { const c = cells(x, y, 4, 111, 4, 1), g = (x * .6 + y) / 32 * (c.r > .5 ? 1 : -1); return [c.e < .07 ? C('#9a6cf0') : mx(C('#150f26'), C('#4a3579'), clamp(c.r * .6 + g * .22, 0, 1)), c.r]; }, .5, 4);
relief('endstone', (x, y) => { const c = cells(x, y, 5, 121); const pit = c.r > .6 && c.d < .32; return [mx(C('#c9c284'), C('#f2eebf'), tn(x, y, 6, 122) - (pit ? .5 : 0)), pit ? -.8 : tn(x, y, 6, 123) * .5]; }, .5);
function ore(name, spots, shape) { relief(name, (x, y) => { for (const [u, v, r] of spots) { const o = shape(x - u, y - v, r, u); if (o) return o; } const s = slate(x, y); for (const [u, v, r] of spots) if (Math.hypot(x - u, y - v) < r + 1.8) return [mx(s[0], C('#2b2e3c'), .45), s[1] - .3]; return s; }, .42); }
const SP = [[8, 7, 4], [23, 10, 5], [12, 20, 5], [25, 25, 4], [5, 28, 3]];
ore('coal', SP, (dx, dy, r) => { const d = Math.max(Math.abs(dx), Math.abs(dx) * .5 + Math.abs(dy) * .87); if (d > r) return 0; return [dx + dy < -r * .4 ? C('#5d5f73') : dx - dy > r * .3 ? C('#16161f') : C('#31323f'), 1.2 - d / r * .4]; });
ore('iron', SP, (dx, dy, r, s) => { const d = Math.hypot(dx, dy) + (h2(dx, dy, s) - .5) * 1.3; if (d > r) return 0; return [mx(C('#f0b48c'), C('#b4633d'), d / r), 1.6 - d / r]; });
ore('gold', SP, (dx, dy, r) => { const q = Math.abs(dx + dy) / 2, l = Math.abs(dx - dy) / 2; if (q > r * .42 || l > r) return 0; return [mx(C('#fff0a0'), C('#e79a12'), (q / r + l / r) * .75), 1.4 - q / r]; });
ore('diamond', SP, (dx, dy, r) => { const d = Math.abs(dx) * 1.15 + Math.abs(dy) * .85; if (d > r) return 0; return [dy < -r * .25 ? C('#e6fffb') : dx < 0 ? C('#7df3e8') : C('#23b3bd'), 1.2]; });

// ---- wood
const boards = (a, b, peg) => (x, y) => { const r = Math.floor(y / 8), off = [5, 21, 13, 29][r], v = y % 8, end = wrap(x - off) < 1, g = tn(x, y, 3, 131 + r, 22), wav = Math.sin((y + tn(x, y, 3, 133) * 6) * 1.9), px0 = wrap(x - off), nail = (px0 === 3 || px0 === 29) && (v === 2 || v === 6); if (nail) return [C(peg), .1]; return [mx(C(a), C(b), clamp(h2(r, 3, 134) * .4 + g * .5 + wav * .12, 0, 1)), v < 1 || end ? -.5 : .7 + g * .2]; };
relief('planks', boards('#a2703c', '#dcae70', '#6b4524'), .42); relief('splanks', boards('#61402a', '#96694a', '#3a2417'), .42);
const barky = (a, b) => (x, y) => { const w = (x + Math.sin(y / TS * TAU) * 1.2 + (tn(x, y, 4, 143) - .5) * 3) / TS * 6, c = Math.floor(w), k = ((c % 6) + 6) % 6, u = w - c, q = wrap(y + (h2(k, 5, 144) * TS | 0)), pl = q >> 4, gap = u < .2 || q % 16 < 1 + (h2(k, pl, 145) > .5 ? 1 : 0); return gap ? [mx(C(a), C('#140b07'), .35), 0] : [mx(C(a), C(b), clamp(.15 + h2(k, pl, 146) * .35 + tn(x, y, 16, 142, 3) * .55, 0, 1)), .7 + tn(x, y, 16, 142, 3) * .5]; };
relief('log', barky('#4d3120', '#94683f'), .6); relief('slog', barky('#38241b', '#6e4a35'), .6);
const ringsT = (a, b, brk) => (x, y) => { const dx = x - 15.5, dy = y - 15.5, sq = Math.max(Math.abs(dx), Math.abs(dy)); if (sq > 13.6) return [mx(C(brk), C('#20130c'), h2(x, y, 151) * .35), .3]; const d = Math.hypot(dx, dy) + (tn(x, y, 4, 152) - .5) * 3.4, q = Math.sin(d * 1.75), ck = Math.abs(dy - dx * .4) < .7 && dx > 2 && dx < 10; return [ck ? C('#7a5128') : mx(C(a), C(b), .5 + q * .42), ck ? 0 : .8 + q * .3]; };
relief('logtop', ringsT('#a97843', '#e4bd83', '#6b4529'), .35); relief('slogtop', ringsT('#8a6040', '#bd9168', '#4a3022'), .35);
function foliage(name, dk, md, lt, s, long) { // overlapping leaves, painted back to front
  const px = new Uint8ClampedArray(TS * TS * 4), D = C(dk), M = C(md), Lt = C(lt), put = (x, y, c) => { const i = (wrap(y) * TS + wrap(x)) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (tn(x, y, 8, s) > .4) put(x, y, mx(D, [0, 0, 0], .28 + h2(x, y, s) * .15));
  const n = long ? 74 : 60; for (let k = 0; k < n; k++) { const cx = h2(k, 1, s) * TS, cy = h2(k, 2, s) * TS, a = long ? Math.PI / 2 + (h2(k, 3, s) - .5) * 1.3 : h2(k, 3, s) * TAU, L1 = long ? 4 : 3.3 + h2(k, 4, s) * 1.2, Wd = long ? 1 : 1.9, t = k / n, ca = Math.cos(a), sa = Math.sin(a), base = mx(mx(D, M, clamp(t * 1.7, 0, 1)), Lt, clamp(t * 1.5 - .75, 0, .75)); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const u = x * ca + y * sa, v = -x * sa + y * ca; if (Math.abs(u) > L1 || Math.abs(v) > Wd * (1 - (u / L1) ** 2) + .25) continue; put(Math.round(cx + x), Math.round(cy + y), Math.abs(v) < .45 ? mx(base, Lt, .4) : v > 0 ? mx(base, D, .38) : base); } } store(name, px);
}
foliage('leaves', '#2f6e2f', '#4fa03d', '#9bd866', 201); foliage('sleaves', '#1f4f43', '#35785f', '#7dbb95', 202, true); foliage('pleaves', '#b9557f', '#ee93b6', '#ffe0ea', 203);

// ---- crafted blocks
relief('wool', (x, y) => { const u = x % 8, v = (y + Math.abs(u - 3.5) * 1.1) % 6, e = Math.abs(u - 3.5); return [mx(C('#cfd2da'), C('#ffffff'), clamp(.95 - v * .09 - (e > 3 ? .4 : 0), 0, 1)), (v < 1 ? -.3 : .5) + (e > 3 ? -.5 : 0)]; }, .28, 4);
relief('bookshelf', (x, y) => { const sh = y < 2 || (y > 14 && y < 18) || y > 29 || x < 2 || x > 29; if (sh) return [mx(C('#a2703c'), C('#dcae70'), tn(x, y, 4, 211, 16)), 1.6]; const row = y < 16 ? 0 : 1, bot = row ? 29 : 14; let X = 2, k = 0; for (; k < 12; k++) { const w = 3 + (h2(k, row, 212) * 3 | 0); if (x < X + w) { const hh = 8 + (h2(k, row, 213) * 4 | 0), t = bot - y; if (t >= hh) return [C('#2c1c14'), 0]; const c = C(['#c44f3f', '#2f7fb8', '#3f9a62', '#e0a23a', '#7d56b0', '#e4d7bd', '#2d5a6e'][h2(k, row, 214) * 7 | 0]); return [t === 2 || t === hh - 2 ? mx(c, C('#ffe9a8'), .6) : c, x === X ? .4 : x === X + w - 1 ? .5 : 1]; } X += w; } return [C('#2c1c14'), 0]; }, .4);
const plk = boards('#a2703c', '#dcae70', '#6b4524'), onPlk = (x, fn) => { const o = document.createElement('canvas'); o.width = o.height = TS; const i = new ImageData(new Uint8ClampedArray(layers[LAYER.planks]), TS, TS); o.getContext('2d').putImageData(i, 0, 0); x.drawImage(o, 0, 0); fn(); };
const rect = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
drawn('tabletop', x => onPlk(x, () => { rect(x, '#5f3f22', 0, 0, 32, 2); rect(x, '#5f3f22', 0, 30, 32, 2); rect(x, '#5f3f22', 0, 0, 2, 32); rect(x, '#5f3f22', 30, 0, 2, 32); for (const a of [2, 26]) for (const b of [2, 26]) rect(x, '#d9a441', a, b, 4, 4); rect(x, '#2f5f86', 7, 6, 18, 20); rect(x, '#3f7dab', 8, 7, 16, 18); x.strokeStyle = '#d7f0ff'; x.lineWidth = 1; x.strokeRect(10.5, 10.5, 7, 7); x.beginPath(); x.moveTo(17.5, 17.5); x.lineTo(21.5, 21.5); x.moveTo(10, 21.5); x.lineTo(16, 21.5); x.stroke(); rect(x, '#e8c15a', 20, 9, 2, 7); }));
drawn('tableside', x => onPlk(x, () => { rect(x, '#5f3f22', 0, 0, 4, 32); rect(x, '#5f3f22', 28, 0, 4, 32); rect(x, '#6f4b29', 0, 0, 32, 5); rect(x, '#8b6237', 0, 1, 32, 1); rect(x, '#3b2716', 4, 5, 24, 1); rect(x, '#c9d0da', 7, 10, 8, 4); rect(x, '#eef2f7', 7, 10, 8, 1); rect(x, '#6b4524', 10, 14, 2, 11); rect(x, '#c9d0da', 19, 9, 2, 12); rect(x, '#8f98a6', 21, 9, 1, 12); rect(x, '#c4493a', 18, 21, 5, 5); rect(x, '#e8705f', 18, 21, 5, 1); }));
drawn('furnaceside', x => { x.putImageData(new ImageData(new Uint8ClampedArray(layers[LAYER.brick]), TS, TS), 0, 0); rect(x, '#5b606e', 0, 0, 32, 2); rect(x, '#5b606e', 0, 30, 32, 2); });
drawn('furnacefront', x => { x.putImageData(new ImageData(new Uint8ClampedArray(layers[LAYER.brick]), TS, TS), 0, 0); rect(x, '#5b606e', 0, 0, 32, 2); rect(x, '#5b606e', 0, 30, 32, 2); rect(x, '#454a57', 6, 13, 20, 16); rect(x, '#454a57', 9, 10, 14, 3); rect(x, '#1d1a22', 8, 14, 16, 14); rect(x, '#1d1a22', 11, 12, 10, 2); rect(x, '#b83a1c', 8, 22, 16, 6); rect(x, '#ff8a2e', 9, 23, 5, 5); rect(x, '#ff8a2e', 17, 21, 5, 7); rect(x, '#ffd75a', 10, 25, 3, 3); rect(x, '#ffd75a', 18, 24, 3, 4); rect(x, '#fff4c2', 19, 26, 1, 2); rect(x, '#8b92a0', 8, 5, 16, 2); });
const chestB = x => onPlk(x, () => { rect(x, 'rgba(120,52,24,.38)', 0, 0, 32, 32); for (const a of [4, 24]) { rect(x, '#5c6472', a, 0, 4, 32); rect(x, '#98a2b1', a, 0, 1, 32); for (const b of [3, 16, 27]) rect(x, '#d7dde6', a + 1, b, 2, 2); } rect(x, '#3b2016', 0, 12, 32, 2); rect(x, '#4a2a1b', 0, 0, 32, 1); rect(x, '#4a2a1b', 0, 31, 32, 1); });
drawn('chestside', chestB); drawn('chestfront', x => { chestB(x); rect(x, '#8a5b10', 12, 8, 8, 11); rect(x, '#f2bf45', 13, 9, 6, 9); rect(x, '#ffe9a0', 13, 9, 6, 1); rect(x, '#4a2f08', 15, 12, 2, 4); });
relief('cactusside', (x, y) => { const u = x % 8, r = Math.sin((u + .5) / 8 * Math.PI), sp = u === 4 && y % 8 === (x > 15 ? 2 : 6); return [sp ? C('#fff7d6') : mx(C('#2c7440'), C('#74bd5c'), r * .85 + (h2(x, y, 221) - .5) * .15), r * 1.2]; }, .3);
relief('cactustop', (x, y) => { const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), p = Math.cos(a * 6); if (d < 3) return [C('#ffd75a'), 1.4]; if (d < 7 + p * 2) return [mx(C('#ffb8d0'), C('#e76b98'), d / 9), 1]; return [mx(C('#2c7440'), C('#74bd5c'), .5 + Math.cos(a * 8) * .3), .3 + Math.cos(a * 8) * .4]; }, .35);
relief('frame', (x, y) => { const s = slate(x, y); return [mx(s[0], C('#3f8a78'), .6), s[1]]; }, .4);
for (const [n, id] of Object.entries({ wheat: T.WHEAT, tallgrass: T.TALLGRASS, poppy: T.FLOWER_R, dandelion: T.FLOWER_Y, deadbush: T.DEADBUSH, ladder: T.LADDER })) drawn(n, x => drawSprite(x, id, 0, 0, TS, 3, 5, 15), 22);
relief('torch', (x, y) => y < 6 ? [C('#fff6c4'), 1] : y < 11 ? [mx(C('#ffc044'), C('#f07a22'), (y - 6) / 5), 1] : [mx(C('#6b4524'), C('#a87848'), h2(x >> 2, y >> 3, 231)), (x >> 2) & 1], .2);
drawn('water', x => { const im = x.createImageData(TS, TS); for (let i = 0; i < TS * TS; i++) { const X = i % TS, Y = i / TS | 0, w = Math.sin((Y + tn(X, Y, 3, 241) * 13) / TS * TAU * 3), c = mx(C('#2a69c4'), C('#5aa6ec'), .5 + w * .32), hi = w > .93; im.data.set(hi ? [200, 232, 255, 205] : [c[0], c[1], c[2], 178], i * 4); } x.putImageData(im, 0, 0); }, 4, true);
drawn('ice', x => { const im = x.createImageData(TS, TS); for (let i = 0; i < TS * TS; i++) { const X = i % TS, Y = i / TS | 0, k = cells(X, Y, 3, 251, 3, 1), e = k.e < .06, c = mx(C('#8fc8ee'), C('#cfeeff'), k.r * .6 + tn(X, Y, 6, 252) * .4); im.data.set(e ? [244, 252, 255, 240] : [c[0], c[1], c[2], 208], i * 4); } x.putImageData(im, 0, 0); }, 3, true);
drawn('glass', x => { for (const [c, i] of [['#b9d7ea', 0], ['#eef9ff', 1]]) { rect(x, c, i, i, 32 - i * 2, 1); rect(x, c, i, 31 - i, 32 - i * 2, 1); rect(x, c, i, i, 1, 32 - i * 2); rect(x, c, 31 - i, i, 1, 32 - i * 2); } for (const [a, b] of [[2, 2], [27, 2], [2, 27], [27, 27]]) rect(x, '#d3e9f6', a, b, 3, 3); for (let i = 0; i < 9; i++) { rect(x, '#ffffff', 6 + i, 15 - i, 2, 1); if (i < 6) rect(x, '#ffffff', 18 + i, 26 - i, 1, 1); } }, 0);
relief('lamp', (x, y) => { const u = x % 16, v = y % 16, bar = x < 3 || x > 28 || y < 3 || y > 28, mid = Math.abs(x - 15.5) < 1.6 || Math.abs(y - 15.5) < 1.6; if (bar || mid) return [mx(C('#7a4a22'), C('#b77a3c'), tn(x, y, 6, 261)), 1.5]; const d = Math.hypot(x - 15.5, y - 15.5) / 20; return [mx(C('#fffbe0'), C('#ffb63d'), clamp(d * 1.25, 0, 1)), .4]; }, .3, 3);
relief('beacon', (x, y) => { const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), st = 4.2 + 7.5 * Math.pow(Math.abs(Math.cos(a * 2)), 5), sq = Math.max(Math.abs(dx), Math.abs(dy)); if (sq > 13) return [mx(C('#f5c451'), C('#b57a1c'), h2(x >> 1, y >> 1, 271) * .6), 1.5]; if (d < st) return [mx(C('#ffffff'), C('#46c9f0'), clamp(d / st, 0, 1)), 1.3]; return [mx(C('#27346a'), C('#3f55a0'), tn(x, y, 6, 272)), d < 13 && d > 11.8 ? 1 : .2]; }, .35, 3);
for (let s = 0; s < 5; s++) drawn('crack' + s, x => { const R = mulberry32(42), n = 3 + s * 2; for (let i = 0; i < n; i++) { let a = 16, b = 16, an = i / n * TAU + R() * .8; for (let k = 0; k < 7 + s * 5; k++) { rect(x, 'rgba(14,12,24,.78)', a | 0, b | 0, 1, 1); if (k % 3) rect(x, 'rgba(255,255,255,.16)', (a | 0) + 1, (b | 0) + 1, 1, 1); an += (R() - .5) * 1.3; a += Math.cos(an) * 1.1; b += Math.sin(an) * 1.1; } } }, 0, true);
const L = LAYER;
// tile layers per block: [top, side, bottom, front]
const FACE = [];
const setF = (id, t, s = t, b = t, f = s) => { FACE[id] = [L[t], L[s], L[b], L[f]]; };
setF(T.GRASS, 'gtop1', 'gside1', 'dirt'); setF(T.DIRT, 'dirt'); setF(T.STONE, 'stone'); setF(T.COBBLE, 'cobble'); setF(T.SAND, 'sand'); setF(T.SANDSTONE, 'sandstone'); setF(T.SNOWGRASS, 'snowtop', 'snowside', 'dirt'); setF(T.ICE, 'ice');
setF(T.TRUNK, 'logtop', 'log'); setF(T.LOG, 'logtop', 'log'); setF(T.STRUNK, 'slogtop', 'slog'); setF(T.LEAVES, 'leaves'); setF(T.SLEAVES, 'sleaves'); setF(T.PLEAVES, 'pleaves'); setF(T.PLANKS, 'planks'); setF(T.SPLANKS, 'splanks');
setF(T.COAL_ORE, 'coal'); setF(T.IRON_ORE, 'iron'); setF(T.GOLD_ORE, 'gold'); setF(T.DIAMOND_ORE, 'diamond'); setF(T.BEDROCK, 'bedrock'); setF(T.GRAVEL, 'gravel'); setF(T.TABLE, 'tabletop', 'tableside', 'planks'); setF(T.FURNACE, 'furnaceside', 'furnaceside', 'furnaceside', 'furnacefront');
setF(T.CHEST, 'chestside', 'chestside', 'chestside', 'chestfront'); setF(T.TORCH, 'torch'); setF(T.WATER, 'water'); setF(T.GLASS, 'glass'); setF(T.OBSIDIAN, 'obsidian'); setF(T.FRAME, 'frame'); setF(T.FRAME_EYE, 'frame'); setF(T.PORTAL, 'obsidian'); setF(T.ENDSTONE, 'endstone');
setF(T.CACTUS, 'cactustop', 'cactusside'); setF(T.WHEAT, 'wheat'); setF(T.FARMLAND, 'farmland', 'dirt', 'dirt'); setF(T.BOOKSHELF, 'planks', 'bookshelf'); setF(T.WOOL, 'wool'); setF(T.LADDER, 'ladder'); setF(T.TALLGRASS, 'tallgrass'); setF(T.FLOWER_R, 'poppy'); setF(T.FLOWER_Y, 'dandelion');
setF(T.DEADBUSH, 'deadbush'); setF(T.BRICK, 'brick'); setF(T.PATH, 'pathtop', 'dirt', 'dirt'); setF(T.SNOW, 'snow'); setF(T.LAMP, 'lamp'); setF(T.BEACON, 'beacon');

// ---------------------------------------------------------------------
//  GL setup
// ---------------------------------------------------------------------
function prog(vs, fs, attrs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
const FOG = `uniform vec3 uFog; uniform vec2 uFogR; vec3 fogged(vec3 c, float d){ return mix(c, uFog, smoothstep(uFogR.x, uFogR.y, d)); }`;
const P_CH = prog(`in vec3 aP; in vec4 aT; in vec4 aL; uniform mat4 uVP; uniform vec3 uO; uniform float uTime; out vec2 vT; flat out float vLay; out vec3 vL; out float vD;
  void main(){ vec3 p = aP + uO; if (aL.w > .5) p.y += (sin(uTime*1.6 + aP.x*1.3) + sin(uTime*1.2 + aP.z*1.7))*.025 - .02; gl_Position = uVP*vec4(p,1.); vT = aT.xy/16.; vLay = aT.z; vL = aL.xyz/255.; vD = length(p.xz); }`,
  `in vec2 vT; flat in float vLay; in vec3 vL; in float vD; uniform mediump sampler2DArray uTex; uniform float uDay; uniform float uCut; uniform float uFlash; ${FOG} out vec4 o;
  void main(){ vec4 t = texture(uTex, vec3(vT, vLay)); if (t.a < uCut) discard;
    float s = pow(vL.x, 1.5)*uDay, b = pow(vL.y, 1.6);
    vec3 lc = max(vec3(.035,.04,.06) + s*mix(vec3(.62,.72,1.),vec3(1.,.985,.95),smoothstep(.2,.8,uDay)), b*vec3(1.,.84,.6));
    vec3 c = t.rgb*lc*vL.z*2.; c = mix(c, vec3(1.), uFlash); o = vec4(fogged(c, vD), t.a); }`, ['aP', 'aT', 'aL']);
const P_EN = prog(`in vec3 aP; in vec2 aU; in vec4 aC; uniform mat4 uVP; out vec2 vU; out vec4 vC; out float vD; void main(){ gl_Position = uVP*vec4(aP,1.); vU = aU; vC = aC; vD = length(aP.xz); }`,
  `in vec2 vU; in vec4 vC; in float vD; uniform sampler2D uTex; ${FOG} out vec4 o; void main(){ vec4 t = texture(uTex, vU)*vC; if (t.a < .08) discard; o = vec4(fogged(t.rgb, vD), t.a); }`, ['aP', 'aU', 'aC']);
const P_SKY = prog(`in vec2 aP; out vec2 vP; void main(){ vP = aP; gl_Position = vec4(aP, .9999, 1.); }`,
  `in vec2 vP; uniform vec3 uR, uU, uF; uniform vec2 uTan; uniform vec3 uSun, uTop, uHor, uCam; uniform float uTime, uNight, uGlow; out vec4 o;
  float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec3 d = normalize(uF + uR*vP.x*uTan.x + uU*vP.y*uTan.y);
    vec3 c = mix(uHor, uTop, smoothstep(-.02, .55, d.y));
    float sd = dot(d, uSun);
    c += vec3(1.,.5,.2)*uGlow*pow(max(sd,0.), 5.)*(1.-smoothstep(.0,.5,abs(d.y)))*.75;
    vec3 a = abs(d); vec2 q = a.y>a.x&&a.y>a.z ? d.xz/a.y : a.x>a.z ? d.yz/a.x+7. : d.xy/a.z+13.; q *= 70.;
    float st = step(.9935, h(floor(q)))*uNight*smoothstep(.0,.25,d.y); c += st*(.55+.45*sin(uTime*2.+h(floor(q)+3.)*40.));
    c = mix(c, vec3(1.,.95,.72), smoothstep(.9965,.9972,sd)); c += vec3(1.,.8,.45)*pow(max(sd,0.),180.)*.55*(1.-uNight);
    vec3 m1 = -uSun, m2 = normalize(-uSun + vec3(.16,.13,.22));
    float k1 = dot(d,m1), k2 = dot(d,m2); c = mix(c, vec3(.86,.9,1.)*(.86+.14*n(d.xy*60.)), smoothstep(.9978,.9982,k1)*max(uNight,.25)); c = mix(c, vec3(.62,.86,.86), smoothstep(.99935,.9995,k2)*max(uNight,.2));
    if (d.y > .015) { vec2 p = (uCam.xz + d.xz/d.y*(112.-uCam.y))/14. + vec2(uTime*.05, 0.); vec2 g = floor(p); float v = n(g*.21)*.65 + n(g*.57+9.)*.35; float f = smoothstep(.02,.2,d.y);
      if (v > .56) c = mix(c, mix(uHor, vec3(1.), .55)*mix(1.,.55,uNight), .8*f*min(1.,(v-.56)*14.+.35)); }
    o = vec4(c, 1.); }`, ['aP']);
const P_LN = prog(`in vec3 aP; uniform mat4 uVP; uniform vec3 uO; void main(){ gl_Position = uVP*vec4(aP+uO,1.); }`, `uniform vec4 uC; out vec4 o; void main(){ o = uC; }`, ['aP']);

const texA = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, texA);
gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, TS, TS, layers.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
{ const row = TS * 4, flip = new Uint8Array(TS * row); layers.forEach((d, i) => { for (let y = 0; y < TS; y++) flip.set(d.subarray((TS - 1 - y) * row, (TS - y) * row), y * row); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TS, TS, 1, gl.RGBA, gl.UNSIGNED_BYTE, flip); }); }
gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 4);
gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
// item icon sheet: 10×10 cells of 32px, cell 99 is solid white
const ISH = 320, icv = document.createElement('canvas'); icv.width = icv.height = ISH;
{ const x = icv.getContext('2d'); for (let i = 1; i < 99; i++) if (ITEM[i]) x.drawImage(getIcon(i), (i % 10) * 32 + 1, (i / 10 | 0) * 32 + 1, 30, 30); for (let i = 0; i < 1024; i++) { const v = 214 + (hash2(i & 31, i >> 5, 3) * 26 | 0) + (hash2((i & 31) >> 1, i >> 6, 4) * 16 | 0); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(256 + (i & 31), 288 + (i >> 5), 1, 1); } x.fillStyle = '#fff'; x.fillRect(288, 288, 32, 32); const im = x.getImageData(0, 0, ISH, ISH), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0; x.putImageData(im, 0, 0); icv.px = d; }
const texI = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texI); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, icv);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

const MAXQ = 40000, idx = new Uint32Array(MAXQ * 6);
for (let i = 0; i < MAXQ; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
const ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
function makeVAO(kind) {
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
  if (kind === 'ch') { gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 20, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 20, 16); }
  else { gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 20); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bindVertexArray(null); return { vao, vbo };
}
const simpleVAO = (data, n) => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return vao; };
const vaoSky = simpleVAO([-1, -1, 3, -1, -1, 3], 2);
const vaoCube = (() => { const a = -.003, b = 1.003, v = [[a, a, a], [b, a, a], [b, a, b], [a, a, b], [a, b, a], [b, b, a], [b, b, b], [a, b, b]], e = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7]; return simpleVAO(e.flatMap(i => v[i]), 3); })();

// growable quad writer in chunk format
class CW {
  constructor(n) { this.cap = n; this.buf = new ArrayBuffer(n * 80); this.f = new Float32Array(this.buf); this.b = new Uint8Array(this.buf); this.v = 0; }
  need() { if (this.v / 4 + 2 > this.cap) { const o = this.b; this.cap *= 2; this.buf = new ArrayBuffer(this.cap * 80); this.f = new Float32Array(this.buf); this.b = new Uint8Array(this.buf); this.b.set(o); } }
  p(x, y, z, u, v, lay, s, k, sh, w) { const i = this.v * 5, j = this.v * 20; this.f[i] = x; this.f[i + 1] = y; this.f[i + 2] = z; const b = this.b; b[j + 12] = u; b[j + 13] = v; b[j + 14] = lay; b[j + 15] = 0; b[j + 16] = s; b[j + 17] = k; b[j + 18] = sh; b[j + 19] = w; this.v++; }
}
const wOp = new CW(12000), wWa = new CW(4000), wDy = new CW(2000), wHd = new CW(64);

// ---------------------------------------------------------------------
//  World
// ---------------------------------------------------------------------
let W = null;        // { seed, chunks, edits, chests, towers, beacon, spawn }
const ck = (cx, cz) => cx + ',' + cz;
const pk = (x, y, z) => x + ',' + y + ',' + z;
function hash3(x, y, z, s) { return hash2(x + Math.imul(y, 7919), z ^ Math.imul(y, 104729), s); }
function noise3(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const g = (a, b, c) => hash3(ix + a, iy + b, iz + c, s);
  return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), fx), lerp(g(0, 1, 0), g(1, 1, 0), fx), fy), lerp(lerp(g(0, 0, 1), g(1, 0, 1), fx), lerp(g(0, 1, 1), g(1, 1, 1), fx), fy), fz) * 2 - 1;
}
const colOut = { h: 0, b: 0 };
function column(x, z) {
  const s = W.seed;
  const cont = fbm2(x / 260, z / 260, s + 11, 3), hill = fbm2(x / 64, z / 64, s + 23, 3), mt = smooth(clamp((fbm2(x / 330 + 40, z / 330, s + 37, 2) - .06) * 4, 0, 1));
  let h = 38.5 + cont * 17 + hill * (3.5 + 4 * clamp(cont + .4, 0, 1));
  if (mt > 0) { const r = 1 - Math.abs(fbm2(x / 74, z / 74, s + 51, 4)) * 1.7; h += mt * (6 + Math.max(0, r) * 32); }
  h = clamp(Math.round(h), 10, 86);
  const temp = fbm2(x / 380, z / 380, s + 71, 2) * 1.6, wet = fbm2(x / 300 - 90, z / 300, s + 83, 2) * 1.6;
  let b = temp < -.3 ? B_SNOW : temp > .32 && wet < .1 ? B_DESERT : wet > .3 && temp > -.1 ? B_BLOSSOM : wet > -.02 ? B_FOREST : B_PLAINS;
  if (mt > .55 && h > 52 && b !== B_SNOW) b = B_MOUNT;
  if (h <= SEA + 1) b = b === B_SNOW ? B_SNOW : B_OCEAN;
  colOut.h = h; colOut.b = b; return colOut;
}
const TREG = 116;
function towerAt(rx, rz) {
  const k = ck(rx, rz); if (W.towers.has(k)) return W.towers.get(k);
  const x = rx * TREG + 18 + (hash2(rx, rz, W.seed + 301) * 76 | 0), z = rz * TREG + 18 + (hash2(rx, rz, W.seed + 302) * 76 | 0);
  const { h } = column(x, z); let t = null;
  if (h > SEA + 1 && h < 74 && Math.hypot(x - W.beacon.x, z - W.beacon.z) > 34) t = { x, z, y: h, key: pk(x, h + 9, z) };
  W.towers.set(k, t); return t;
}
const towersNear = (x, z, r = 1) => { const a = [], rx = Math.floor(x / TREG), rz = Math.floor(z / TREG); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const t = towerAt(rx + i, rz + j); if (t) a.push(t); } return a; };

function genChunk(cx, cz) {
  const s = W.seed, X0 = cx * 16, Z0 = cz * 16, b = new Uint8Array(HH), bio = new Uint8Array(256);
  const hs = new Int16Array(24 * 24), bs = new Uint8Array(24 * 24);
  for (let z = -4; z < 20; z++) for (let x = -4; x < 20; x++) { const c = column(X0 + x, Z0 + z); hs[(z + 4) * 24 + x + 4] = c.h; bs[(z + 4) * 24 + x + 4] = c.b; }
  const hAt = (x, z) => hs[(z + 4) * 24 + x + 4], bAt = (x, z) => bs[(z + 4) * 24 + x + 4];
  // cave noise on a coarse 4×4×4 lattice
  const c1 = new Float32Array(5 * 5 * 25), c2 = new Float32Array(5 * 5 * 25);
  for (let y = 0; y < 25; y++) for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) { const i = y * 25 + z * 5 + x, wx = X0 + x * 4, wy = y * 4, wz = Z0 + z * 4; c1[i] = noise3(wx / 23, wy / 15, wz / 23, s + 401); c2[i] = noise3(wx / 23, wy / 15, wz / 23, s + 402); }
  const tri = (a, x, y, z) => { const ix = x >> 2, iy = y >> 2, iz = z >> 2, fx = (x & 3) / 4, fy = (y & 3) / 4, fz = (z & 3) / 4, i = iy * 25 + iz * 5 + ix; return lerp(lerp(lerp(a[i], a[i + 1], fx), lerp(a[i + 5], a[i + 6], fx), fz), lerp(lerp(a[i + 25], a[i + 26], fx), lerp(a[i + 30], a[i + 31], fx), fz), fy); };
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const h = hAt(x, z), bm = bAt(x, z), wx = X0 + x, wz = Z0 + z, i = z * 16 + x; bio[i] = bm;
    const beach = h <= SEA + 1, rocky = h > (bm === B_SNOW ? 52 : 66), dep = 3 + (hash2(wx, wz, s + 5) * 2 | 0);
    for (let y = 0; y <= Math.max(h, SEA); y++) {
      let t = 0;
      if (y === 0 || (y < 3 && hash3(wx, y, wz, s) < .5)) t = T.BEDROCK;
      else if (y > h) t = y === SEA && bm === B_SNOW ? T.ICE : T.WATER;
      else if (y > h - dep) {
        if (beach) t = h < SEA - 5 && hash2(wx >> 2, wz >> 2, s + 8) < .4 ? T.GRAVEL : T.SAND;
        else if (bm === B_DESERT) t = y > h - 3 ? T.SAND : T.SANDSTONE;
        else if (rocky) t = (h > 72 || bm === B_SNOW) && y === h ? T.SNOW : T.STONE;
        else t = y === h ? (bm === B_SNOW ? T.SNOWGRASS : T.GRASS) : T.DIRT;
      } else t = T.STONE;
      if (t === T.STONE) {
        const o = hash3(wx >> 1, y >> 1, wz >> 1, s + 90), f = hash3(wx, y, wz, s + 91);
        if (f < .72) { if (o < .012) t = T.COAL_ORE; else if (o < .021 && y < 56) t = T.IRON_ORE; else if (o < .0252 && y < 28) t = T.GOLD_ORE; else if (o < .0282 && y < 15) t = T.DIAMOND_ORE; else if (o > .992) t = T.GRAVEL; else if (o > .986) t = T.DIRT; }
      }
      if (y > 2 && y <= h && t !== T.BEDROCK && !(h <= SEA + 2 && y > h - 5)) { const a = tri(c1, x, y, z), d = tri(c2, x, y, z); if (a * a + d * d < .011 + (y < 24 ? .006 : 0)) t = 0; }
      if (t) b[y * 256 + i] = t;
    }
  }
  const put = (wx, y, wz, id, soft) => { const x = wx - X0, z = wz - Z0; if (x < 0 || z < 0 || x > 15 || z > 15 || y < 1 || y >= H) return; const i = y * 256 + z * 16 + x; if (soft && b[i] && !BLOCK[b[i]].rep) return; b[i] = id; };
  const tw = towersNear(X0 + 8, Z0 + 8).filter(t => Math.abs(t.x - X0 - 8) < 20 && Math.abs(t.z - Z0 - 8) < 20), bc = W.beacon;
  const busy = (x, z) => tw.some(t => Math.abs(t.x - x) < 7 && Math.abs(t.z - z) < 7) || (Math.abs(bc.x - x) < 7 && Math.abs(bc.z - z) < 7);
  // plants
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const h = hAt(x, z), i = h * 256 + z * 16 + x, g = b[i], wx = X0 + x, wz = Z0 + z; if (!g || b[i + 256]) continue;
    const r = hash2(wx, wz, s + 61), bm = bAt(x, z); let p = 0;
    if (g === T.GRASS) { const patch = fbm2(wx / 14, wz / 14, s + 66, 2); p = r < .02 + Math.max(0, patch) * .12 ? (hash2(wx >> 2, wz >> 2, s) < .5 ? T.FLOWER_R : T.FLOWER_Y) : r < .2 ? T.TALLGRASS : bm === B_PLAINS && patch < -.33 && r < .6 ? T.WHEAT : 0; }
    else if (g === T.SAND && bm === B_DESERT && r < .012) p = T.DEADBUSH;
    if (p && !busy(wx, wz)) b[i + 256] = p;
  }
  // trees & cacti: one candidate per 5×5 cell
  for (let gz = Math.floor((Z0 - 4) / 5); gz <= Math.floor((Z0 + 19) / 5); gz++) for (let gx = Math.floor((X0 - 4) / 5); gx <= Math.floor((X0 + 19) / 5); gx++) {
    const wx = gx * 5 + 1 + (hash2(gx, gz, s + 201) * 4 | 0), wz = gz * 5 + 1 + (hash2(gx, gz, s + 202) * 4 | 0), x = wx - X0, z = wz - Z0;
    if (x < -4 || z < -4 || x > 19 || z > 19) continue;
    const h = hAt(x, z), bm = bAt(x, z), r = hash2(gx, gz, s + 203), q = hash2(gx, gz, s + 204); if (h <= SEA + 1 || h > 66 || busy(wx, wz)) continue;
    if (tri2cave(c1, c2, wx, h, wz, s)) continue;
    const dens = { [B_FOREST]: .62, [B_BLOSSOM]: .4, [B_SNOW]: .2, [B_MOUNT]: .14, [B_PLAINS]: .05, [B_DESERT]: .1 }[bm] || 0; if (r > dens) continue;
    if (bm === B_DESERT) { const n = 2 + (q * 3 | 0); for (let k = 1; k <= n; k++) put(wx, h + k, wz, T.CACTUS); continue; }
    put(wx, h, wz, T.DIRT);
    if (bm === B_SNOW || (bm === B_MOUNT && q < .7)) {
      const n = 7 + (q * 4 | 0); for (let k = 3; k <= n + 1; k++) { const R = k === n + 1 ? 0 : Math.max(.6, (n + 1 - k) * .42 + ((k & 1) ? .9 : 0)); const Q = Math.min(3, Math.ceil(R)); for (let dx = -Q; dx <= Q; dx++) for (let dz = -Q; dz <= Q; dz++) if (dx * dx + dz * dz <= R * R + .3) put(wx + dx, h + k, wz + dz, T.SLEAVES, true); }
      for (let k = 1; k <= n; k++) put(wx, h + k, wz, T.STRUNK);
    } else {
      const pink = bm === B_BLOSSOM, n = pink ? 4 + (q * 2 | 0) : 4 + (q * 4 | 0), R = pink ? 3.1 : 2.2 + q * .7, ry = pink ? 1.7 : R * .85, lf = pink ? T.PLEAVES : T.LEAVES, cy = h + n + (pink ? 1 : 0);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { const e = (dx * dx + dz * dz) / (R * R) + dy * dy / (ry * ry); if (e < 1 + (hash3(wx + dx, dy, wz + dz, s) - .6) * .35) put(wx + dx, cy + dy, wz + dz, lf, true); }
      for (let k = 1; k <= n; k++) put(wx, h + k, wz, T.TRUNK);
    }
  }
  // the Sky Beacon plaza
  const plat = (px, py, pz, r, mat) => { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { for (let y = py - 5; y < py; y++) put(px + dx, y, pz + dz, T.COBBLE, true); put(px + dx, py, pz + dz, mat(dx, dz)); for (let y = py + 1; y < py + 14; y++) put(px + dx, y, pz + dz, 0); } };
  if (Math.abs(bc.x - X0 - 8) < 16 && Math.abs(bc.z - Z0 - 8) < 16) {
    plat(bc.x, bc.y, bc.z, 3, (dx, dz) => Math.max(Math.abs(dx), Math.abs(dz)) === 3 ? T.SANDSTONE : (dx + dz) & 1 ? T.BRICK : T.PLANKS);
    for (const [a, c] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { put(bc.x + a, bc.y + 1, bc.z + c, T.SANDSTONE); put(bc.x + a, bc.y + 2, bc.z + c, T.SANDSTONE); put(bc.x + a, bc.y + 3, bc.z + c, T.LAMP); }
    put(bc.x, bc.y + 1, bc.z, T.BEACON);
  }
  // ruin towers
  for (const t of tw) {
    plat(t.x, t.y, t.z, 3, () => T.COBBLE);
    for (let y = 1; y <= 11; y++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const e = Math.max(Math.abs(dx), Math.abs(dz)) === 3; if (!e) continue;
      if (Math.abs(dx) === 3 && Math.abs(dz) === 3 && y > 1) { if (y < 11) put(t.x + dx, t.y + y, t.z + dz, T.LOG); continue; }
      const r = hash3(t.x + dx, y, t.z + dz, s + 77); if (dz === 3 && Math.abs(dx) < 1 && y < 3) continue;
      if (y >= 10 && (dx + dz) & 1) continue; if (y > 3 && y < 7 && dx === 0 && dz !== -3) continue; if (r < .06 && y > 2) continue;
      put(t.x + dx, t.y + y, t.z + dz, r < .4 ? T.COBBLE : T.BRICK);
    }
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (!(dx === 0 && dz === -2)) put(t.x + dx, t.y + 8, t.z + dz, T.SPLANKS);
    for (let y = 1; y <= 8; y++) { put(t.x, t.y + y, t.z - 3, T.BRICK); put(t.x, t.y + y, t.z - 2, T.LADDER); }
    put(t.x, t.y + 9, t.z, T.CHEST); put(t.x + 2, t.y + 9, t.z + 2, T.LAMP); put(t.x - 2, t.y + 1, t.z + 2, T.LAMP);
    if (Math.floor(t.x / 16) === cx && Math.floor(t.z / 16) === cz && !W.chests.has(t.key)) {
      const R = mulberry32(hash2(t.x, t.z, s) * 1e9 | 0), sl = new Array(27).fill(null); sl[13] = newSlot(I.SHARD, 1);
      W.chests.set(t.key, lootFill(R, sl, [[I.BREAD, 2, 4], [I.IRON, 2, 5], [I.APPLE, 1, 3, .7], [T.TORCH, 4, 10], [I.COAL, 2, 6, .6], [I.GOLD, 1, 4, .4], [I.DIAMOND, 1, 2, .3], [I.BOW, 1, 1, .5], [I.ARROW, 8, 18, .8], [I.ISWORD, 1, 1, .2], [I.IARMOR, 1, 1, .15], [I.GAPPLE, 1, 1, .25]]));
    }
  }
  const ed = W.edits.get(ck(cx, cz)); if (ed) for (const [i, id] of ed) b[i] = id;
  return { cx, cz, b, bio, l: new Uint8Array(HH), dirty: true, urgent: false, op: null, wa: null, nop: 0, nwa: 0, lit: false };
}
// is the surface block itself carved out by a cave? (exact lattice match for any column)
function tri2cave(_1, _2, wx, y, wz, s) {
  const gx = Math.floor(wx / 4) * 4, gy = Math.floor(y / 4) * 4, gz = Math.floor(wz / 4) * 4, f = [(wx - gx) / 4, (y - gy) / 4, (wz - gz) / 4];
  const at = sd => { const g = (a, b, c) => noise3((gx + a * 4) / 23, (gy + b * 4) / 15, (gz + c * 4) / 23, sd); return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), f[0]), lerp(g(0, 0, 1), g(1, 0, 1), f[0]), f[2]), lerp(lerp(g(0, 1, 0), g(1, 1, 0), f[0]), lerp(g(0, 1, 1), g(1, 1, 1), f[0]), f[2]), f[1]); };
  const a = at(s + 401), d = at(s + 402); return a * a + d * d < .0115;
}

let lcx = 1e9, lcz = 0, lc = null;
function chunkAt(x, z) { const cx = x >> 4, cz = z >> 4; if (cx === lcx && cz === lcz) return lc; const c = W.chunks.get(ck(cx, cz)); if (c) { lcx = cx; lcz = cz; lc = c; } return c; }
function get(x, y, z) { if (y < 0) return T.BEDROCK; if (y >= H) return 0; const c = chunkAt(x, z); return c ? c.b[y * 256 + (z & 15) * 16 + (x & 15)] : 0; }
function solid(x, y, z) { if (y < 0) return false; if (y >= H) return false; const c = chunkAt(x, z); return c ? S3[c.b[y * 256 + (z & 15) * 16 + (x & 15)]] === 1 : true; }
const F = Math.floor;

// ---------- lighting: sky in the high nibble, block light in the low nibble ----------
const DX = [1, -1, 0, 0, 0, 0], DY = [0, 0, 1, -1, 0, 0], DZ = [0, 0, 0, 0, 1, -1];
function getL(x, y, z, sky) { if (y >= H) return sky ? 15 : 0; if (y < 0) return 0; const c = chunkAt(x, z); if (!c) return 0; const v = c.l[y * 256 + (z & 15) * 16 + (x & 15)]; return sky ? v >> 4 : v & 15; }
function markD(c, x, z) {
  c.dirty = true; const a = x & 15, b = z & 15; if (a > 0 && a < 15 && b > 0 && b < 15) return;
  const ax = a === 0 ? -1 : a === 15 ? 1 : 0, bz = b === 0 ? -1 : b === 15 ? 1 : 0; let n;
  if (ax && (n = W.chunks.get(ck(c.cx + ax, c.cz)))) n.dirty = true; if (bz && (n = W.chunks.get(ck(c.cx, c.cz + bz)))) n.dirty = true; if (ax && bz && (n = W.chunks.get(ck(c.cx + ax, c.cz + bz)))) n.dirty = true;
}
function setL(x, y, z, sky, v) { const c = chunkAt(x, z); if (!c) return; const i = y * 256 + (z & 15) * 16 + (x & 15); c.l[i] = sky ? (c.l[i] & 15) | (v << 4) : (c.l[i] & 240) | v; markD(c, x, z); }
const attOf = id => id === T.WATER || id === T.ICE ? 2 : id === T.LEAVES || id === T.SLEAVES || id === T.PLEAVES ? 2 : 1;
function spread(q, sky) {
  for (let i = 0; i < q.length; i += 3) {
    const x = q[i], y = q[i + 1], z = q[i + 2], l = getL(x, y, z, sky); if (l < 2) continue;
    for (let d = 0; d < 6; d++) {
      const nx = x + DX[d], ny = y + DY[d], nz = z + DZ[d]; if (ny < 0 || ny >= H) continue; const c = chunkAt(nx, nz); if (!c) continue;
      const k = ny * 256 + (nz & 15) * 16 + (nx & 15), id = c.b[k]; if (O3[id]) continue;
      const a = attOf(id), nl = sky && d === 3 && l === 15 && a === 1 ? 15 : l - a, cur = sky ? c.l[k] >> 4 : c.l[k] & 15;
      if (nl > cur) { c.l[k] = sky ? (c.l[k] & 15) | (nl << 4) : (c.l[k] & 240) | nl; markD(c, nx, nz); q.push(nx, ny, nz); }
    }
  }
}
function lightCell(x, y, z, sky) {     // recompute light after a block change
  const q = [x, y, z, getL(x, y, z, sky)], add = []; setL(x, y, z, sky, 0);
  for (let i = 0; i < q.length; i += 4) {
    const l = q[i + 3];
    for (let d = 0; d < 6; d++) {
      const nx = q[i] + DX[d], ny = q[i + 1] + DY[d], nz = q[i + 2] + DZ[d]; if (ny < 0 || ny >= H) continue; const nl = getL(nx, ny, nz, sky); if (!nl) continue;
      if (nl < l || (sky && d === 3 && l === 15 && nl === 15)) {
        setL(nx, ny, nz, sky, 0); q.push(nx, ny, nz, nl); const e = sky ? 0 : LIGHT[get(nx, ny, nz)]; if (e) { setL(nx, ny, nz, sky, e); add.push(nx, ny, nz); }
      } else add.push(nx, ny, nz);
    }
  }
  const id = get(x, y, z);
  if (!sky && LIGHT[id]) { setL(x, y, z, 0, LIGHT[id]); add.push(x, y, z); }
  if (sky && y === H - 1 && !O3[id]) { setL(x, y, z, 1, 15); add.push(x, y, z); }
  spread(add, sky);
}
function lightChunk(c) {
  const X0 = c.cx * 16, Z0 = c.cz * 16, top = new Int16Array(256), qs = [], qb = []; let mx = 0;
  for (let i = 0; i < 256; i++) {
    let y = H - 1, l = 15; while (y >= 0) { const id = c.b[y * 256 + i]; if (O3[id]) break; const a = attOf(id); if (a > 1) l -= a; if (l <= 0) break; if (l < 15 && a === 1) l--; if (l <= 0) break; c.l[y * 256 + i] = l << 4; y--; }
    top[i] = y + 1; mx = Math.max(mx, y + 1);
  }
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const i = z * 16 + x; let t = top[i]; const e = x === 0 || z === 0 || x === 15 || z === 15;
    let hi = t; if (x > 0) hi = Math.max(hi, top[i - 1]); if (x < 15) hi = Math.max(hi, top[i + 1]); if (z > 0) hi = Math.max(hi, top[i - 16]); if (z < 15) hi = Math.max(hi, top[i + 16]); if (e) hi = Math.max(hi, t + 1);
    for (let y = t; y <= Math.min(H - 1, Math.max(hi, t + 8)); y++) qs.push(X0 + x, y, Z0 + z);
  }
  for (let i = 0; i < HH; i++) { const e = LIGHT[c.b[i]]; if (e) { c.l[i] = (c.l[i] & 240) | e; qb.push(X0 + (i & 15), i >> 8, Z0 + (i >> 4 & 15)); } }
  // exchange with neighbours that are already lit
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = W.chunks.get(ck(c.cx + dx, c.cz + dz)); if (!n || !n.lit) continue;
    for (let k = 0; k < 16; k++) {
      const ax = dx ? (dx > 0 ? 15 : 0) : k, az = dz ? (dz > 0 ? 15 : 0) : k, bx = dx ? 15 - ax : k, bz = dz ? 15 - az : k;
      for (let y = 0; y < H; y++) {
        const A = c.l[y * 256 + az * 16 + ax], B = n.l[y * 256 + bz * 16 + bx]; if (A === B) continue;
        const sa = A >> 4, sb = B >> 4, ba = A & 15, bb = B & 15;
        if (sa > sb + 1) qs.push(X0 + ax, y, Z0 + az); else if (sb > sa + 1) qs.push(n.cx * 16 + bx, y, n.cz * 16 + bz);
        if (ba > bb + 1) qb.push(X0 + ax, y, Z0 + az); else if (bb > ba + 1) qb.push(n.cx * 16 + bx, y, n.cz * 16 + bz);
      }
    }
  }
  c.lit = true; spread(qs, 1); spread(qb, 0);
}
function setB(x, y, z, id) {
  if (y < 0 || y >= H) return; const c = chunkAt(x, z); if (!c) return; const i = y * 256 + (z & 15) * 16 + (x & 15), old = c.b[i]; if (old === id) return;
  c.b[i] = id; const k = ck(c.cx, c.cz); let e = W.edits.get(k); if (!e) W.edits.set(k, e = new Map()); e.set(i, id);
  markD(c, x, z);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const n = chunkAt(x + a, z + b); if (n) n.urgent = true; }
  if (O3[old] !== O3[id] || attOf(old) !== attOf(id)) lightCell(x, y, z, 1);
  if (O3[old] !== O3[id] || LIGHT[old] || LIGHT[id] || attOf(old) !== attOf(id)) lightCell(x, y, z, 0);
}

// ---------- meshing ----------
const PS = 18, PL = 324, pb = new Uint8Array(PL * (H + 2)), pl = new Uint8Array(PL * (H + 2));
const FC = [ // origin, U, V, normal offset, shade
  { o: [1, 0, 1], U: [0, 0, -1], V: [0, 1, 0], n: [1, 0, 0], s: .80 }, { o: [0, 0, 0], U: [0, 0, 1], V: [0, 1, 0], n: [-1, 0, 0], s: .80 },
  { o: [0, 1, 1], U: [1, 0, 0], V: [0, 0, -1], n: [0, 1, 0], s: 1 }, { o: [0, 0, 0], U: [1, 0, 0], V: [0, 0, 1], n: [0, -1, 0], s: .55 },
  { o: [0, 0, 1], U: [1, 0, 0], V: [0, 1, 0], n: [0, 0, 1], s: .92 }, { o: [1, 0, 0], U: [-1, 0, 0], V: [0, 1, 0], n: [0, 0, -1], s: .70 }];
for (const f of FC) { const m = a => a[0] + a[2] * PS + a[1] * PL; f.dn = m(f.n); f.du = m(f.U); f.dv = m(f.V); }
const AOF = [.5, .68, .84, 1];
function meshChunk(c) {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const n = dx || dz ? W.chunks.get(ck(c.cx + dx, c.cz + dz)) : c;
    const x0 = dx < 0 ? 15 : 0, x1 = dx > 0 ? 0 : 15, z0 = dz < 0 ? 15 : 0, z1 = dz > 0 ? 0 : 15;
    for (let y = 0; y < H; y++) for (let z = z0; z <= z1; z++) { const s = y * 256 + z * 16, d = (y + 1) * PL + (z + dz * 16 + 1) * PS + dx * 16 + 1; for (let x = x0; x <= x1; x++) { pb[d + x] = n.b[s + x]; pl[d + x] = n.l[s + x]; } }
  }
  pb.fill(T.BEDROCK, 0, PL); pl.fill(0, 0, PL); pb.fill(0, PL * (H + 1)); pl.fill(240, PL * (H + 1));
  wOp.v = 0; wWa.v = 0;
  for (let y = 0; y < H; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const i = (y + 1) * PL + (z + 1) * PS + x + 1, id = pb[i]; if (!id) continue;
    const L0 = pl[i], sk = (L0 >> 4) * 17, bl = (L0 & 15) * 17;
    if (CROSS.has(id)) { wOp.need(); wOp.need(); cross(wOp, x, y, z, FACE[id][1], sk, bl, c.cx * 16 + x, c.cz * 16 + z, id); continue; }
    if (id === T.TORCH) {
      let ox = 0, oz = 0; if (!S3[pb[i - PL]]) { if (S3[pb[i + 1]]) ox = .34; else if (S3[pb[i - 1]]) ox = -.34; else if (S3[pb[i + PS]]) oz = .34; else if (S3[pb[i - PS]]) oz = -.34; }
      const up = ox || oz ? .2 : 0; box(wOp, x + .43 + ox, y + up, z + .43 + oz, x + .57 + ox, y + .62 + up, z + .57 + oz, [L.torch, L.torch, L.torch, L.torch], 255, 255, 3); continue;
    }
    if (id === T.LADDER) {
      wOp.need(); const f = S3[pb[i - PS]] ? 4 : S3[pb[i + PS]] ? 5 : S3[pb[i - 1]] ? 0 : 1, C = FC[f], e = f === 4 ? [0, 0, -.94] : f === 5 ? [0, 0, .94] : f === 0 ? [-.94, 0, 0] : [.94, 0, 0];
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) wOp.p(x + C.o[0] + C.U[0] * a + e[0], y + b, z + C.o[2] + C.U[2] * a + e[2], a * 16, b * 16, L.ladder, sk, bl, 118, 0); continue;
    }
    if (id === T.CHEST) { box(wOp, x + .0625, y, z + .0625, x + .9375, y + .875, z + .9375, FACE[id], sk, bl, 0, 1); continue; }
    if (id === T.CACTUS) { box(wOp, x + .0625, y, z + .0625, x + .9375, y + 1, z + .9375, FACE[id], sk, bl, 0); continue; }
    const wat = id === T.WATER, w = wat || id === T.ICE ? wWa : wOp, surf = wat && pb[i + PL] !== T.WATER;
    let F4 = FACE[id]; if (id === T.GRASS) { const k = c.bio[z * 16 + x], q = GT[k] ? k : 1; F4 = [L['gtop' + q], pb[i + PL] === T.SNOW ? L.snowside : L['gside' + q], L.dirt, 0]; }
    for (let f = 0; f < 6; f++) {
      const C = FC[f], ni = i + C.dn, nb = pb[ni]; if (O3[nb]) continue; if (nb === id && id !== T.LEAVES && id !== T.SLEAVES && id !== T.PLEAVES) continue; if (wat && nb && S3[nb] && f !== 2) continue;
      if (y === 0 && f === 3) continue;
      w.need();
      const lay = f === 2 ? F4[0] : f === 3 ? F4[2] : (f === 4 && id === T.FURNACE) ? F4[3] : F4[1];
      const s0 = [0, 0, 0, 0], k0 = [0, 0, 0, 0], a0 = [0, 0, 0, 0];
      for (let v = 0; v < 4; v++) {
        const su = v === 1 || v === 2 ? C.du : -C.du, sv = v > 1 ? C.dv : -C.dv, i1 = ni + su, i2 = ni + sv, i3 = ni + su + sv, o1 = O3[pb[i1]], o2 = O3[pb[i2]], o3 = O3[pb[i3]];
        const ao = o1 && o2 ? 0 : 3 - o1 - o2 - o3; let ls = pl[ni] >> 4, lb = pl[ni] & 15, n = 1;
        if (!o1) { ls += pl[i1] >> 4; lb += pl[i1] & 15; n++; } if (!o2) { ls += pl[i2] >> 4; lb += pl[i2] & 15; n++; } if (!o3 && !(o1 && o2)) { ls += pl[i3] >> 4; lb += pl[i3] & 15; n++; }
        s0[v] = ls / n * 17; k0[v] = lb / n * 17; a0[v] = (wat ? 1 : AOF[ao]) * C.s * 127;
      }
      if (LIGHT[id]) for (let v = 0; v < 4; v++) { k0[v] = 255; a0[v] = 127; }
      const st = a0[0] + a0[2] < a0[1] + a0[3] ? 1 : 0;
      for (let q = 0; q < 4; q++) {
        const v = (q + st) & 3, a = v === 1 || v === 2 ? 1 : 0, b = v > 1 ? 1 : 0, py = y + C.o[1] + C.U[1] * a + C.V[1] * b, drop = surf && py > y + .5;
        w.p(x + C.o[0] + C.U[0] * a + C.V[0] * b, drop ? py - .1 : py, z + C.o[2] + C.U[2] * a + C.V[2] * b, a * 16, b * 16, lay, s0[v], k0[v], a0[v], drop ? 1 : 0);
      }
    }
  }
  upload(c, 'op', wOp); upload(c, 'wa', wWa); c.dirty = false; c.urgent = false; c.meshed = true;
}
function upload(c, k, w) { const n = w.v / 4 * 6; c['n' + k] = n; if (!n) return; if (!c[k]) c[k] = makeVAO('ch'); gl.bindBuffer(gl.ARRAY_BUFFER, c[k].vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(w.buf, 0, w.v * 20), gl.STATIC_DRAW); }
function cross(w, x, y, z, lay, s, b, wx, wz, id) {
  const j = id === T.WHEAT ? 0 : .22, jx = (hash2(wx, wz, 5) - .5) * j, jz = (hash2(wx, wz, 6) - .5) * j, hh = id === T.TALLGRASS ? .8 + hash2(wx, wz, 7) * .3 : 1, a = .12, e = .88;
  for (const [x0, z0, x1, z1] of [[a, a, e, e], [e, a, a, e]]) { w.need(); w.p(x + x0 + jx, y, z + z0 + jz, 0, 0, lay, s, b, 122, 0); w.p(x + x1 + jx, y, z + z1 + jz, 16, 0, lay, s, b, 122, 0); w.p(x + x1 + jx, y + hh, z + z1 + jz, 16, 16, lay, s, b, 122, 0); w.p(x + x0 + jx, y + hh, z + z0 + jz, 0, 16, lay, s, b, 122, 0); }
}
function box(w, x0, y0, z0, x1, y1, z1, F4, s, b, flat = 0, front = 0, M = null) {
  for (let f = 0; f < 6; f++) {
    w.need(); const C = FC[f], lay = f === 2 ? F4[0] : f === 3 ? F4[2] : f === 4 ? F4[3] : F4[1];
    for (const [a, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      let X = C.o[0] + C.U[0] * a + C.V[0] * v ? x1 : x0, Y = C.o[1] + C.U[1] * a + C.V[1] * v ? y1 : y0, Z = C.o[2] + C.U[2] * a + C.V[2] * v ? z1 : z0;
      if (M) { const px = X, py = Y, pz = Z; X = M[0] * px + M[1] * py + M[2] * pz + M[3]; Y = M[4] * px + M[5] * py + M[6] * pz + M[7]; Z = M[8] * px + M[9] * py + M[10] * pz + M[11]; }
      w.p(X, Y, Z, a * 16, v * 16, lay, s, b, (flat ? 1 : C.s) * 127, 0);
    }
  }
}

// ---------- streaming ----------
function ensure(cx, cz) { const k = ck(cx, cz); let c = W.chunks.get(k); if (!c) { c = genChunk(cx, cz); W.chunks.set(k, c); lightChunk(c); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const n = W.chunks.get(ck(cx + a, cz + b)); if (n) n.dirty = true; } } return c; }
const RING = []; for (let a = -13; a <= 13; a++) for (let b = -13; b <= 13; b++) RING.push([a, b, Math.hypot(a, b)]); RING.sort((a, b) => a[2] - b[2]);
function stream(budget) {
  const p = G.player, cx = F(p.x) >> 4, cz = F(p.z) >> 4, t0 = performance.now();
  for (const [a, b, d] of RING) { if (d > RD + 1.5) break; if (!W.chunks.has(ck(cx + a, cz + b))) { ensure(cx + a, cz + b); if (performance.now() - t0 > budget) break; } }
  const t1 = performance.now();
  for (const [a, b, d] of RING) { if (d > 2) break; const c = W.chunks.get(ck(cx + a, cz + b)); if (c && c.dirty && c.urgent && ready(c)) meshChunk(c); }
  for (const [a, b, d] of RING) { if (d > RD + .5) break; const c = W.chunks.get(ck(cx + a, cz + b)); if (c && c.dirty && ready(c)) { meshChunk(c); if (performance.now() - t1 > budget) break; } }
  if (W.chunks.size > (RD * 2 + 8) ** 2) for (const [k, c] of W.chunks) if (Math.hypot(c.cx - cx, c.cz - cz) > RD + 4) { freeChunk(c); W.chunks.delete(k); lcx = 1e9; }
}
const ready = c => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!W.chunks.has(ck(c.cx + a, c.cz + b))) return false; return true; };
function freeChunk(c) { for (const k of ['op', 'wa']) if (c[k]) { gl.deleteBuffer(c[k].vbo); gl.deleteVertexArray(c[k].vao); } }

// ---------------------------------------------------------------------
//  Physics & raycast
// ---------------------------------------------------------------------
function hits(x, y, z, r, h) { for (let a = F(x - r); a <= F(x + r); a++) for (let b = F(z - r); b <= F(z + r); b++) for (let c = F(y); c <= F(y + h); c++) if (solid(a, c, b)) return true; return false; }
function move3(e, dt) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy), Math.abs(e.vz)) * dt / .35)), E = 1e-4; e.wall = false; const wasG = e.onGround; e.onGround = false;
  for (let s = 0; s < n; s++) {
    for (const [ax, v] of [['x', e.vx], ['z', e.vz]]) {
      if (!v) continue; const o = e[ax]; e[ax] += v * dt / n;
      if (hits(e.x, e.y + E, e.z, e.r, e.h - 2 * E)) { const edge = v > 0 ? F(e[ax] + e.r) - e.r - E * 2 : F(e[ax] - e.r) + 1 + e.r + E * 2; e[ax] = Math.abs(edge - o) < .5 ? edge : o; if (hits(e.x, e.y + E, e.z, e.r, e.h - 2 * E)) e[ax] = o; e.wall = true; }
      else if (e.sneak && wasG && !hits(e.x, e.y - .1, e.z, e.r, .05)) e[ax] = o;
    }
    e.y += e.vy * dt / n;
    if (hits(e.x, e.y + E, e.z, e.r, e.h - 2 * E)) { if (e.vy <= 0) { e.y = F(e.y + E) + 1; e.onGround = true; } else e.y = F(e.y + e.h) - e.h - E * 2; e.vy = 0; }
  }
}
function inBlock(e, pred) { for (let a = F(e.x - e.r + .05); a <= F(e.x + e.r - .05); a++) for (let b = F(e.z - e.r + .05); b <= F(e.z + e.r - .05); b++) for (let c = F(e.y + .05); c <= F(e.y + e.h - .1); c++) if (pred(get(a, c, b))) return true; return false; }
function ray(ox, oy, oz, dx, dy, dz, max, solidOnly) {
  let x = F(ox), y = F(oy), z = F(oz); const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz), ix = Math.abs(1 / dx), iy = Math.abs(1 / dy), iz = Math.abs(1 / dz);
  let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * ix : 1e9, ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * iy : 1e9, tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * iz : 1e9, t = 0, n = [0, 0, 0];
  while (t <= max) {
    const id = get(x, y, z); if (id && id !== T.WATER && (!solidOnly || S3[id])) return { x, y, z, id, n, t };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += ix; n = [-sx, 0, 0]; } else if (ty < tz) { y += sy; t = ty; ty += iy; n = [0, -sy, 0]; } else { z += sz; t = tz; tz += iz; n = [0, 0, -sz]; }
  }
  return null;
}
const dirOf = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
const eye = p => p.y + (p.sneak ? 1.42 : 1.62);
function brightAt(x, y, z) { const X = F(x), Y = F(y), Z = F(z), s = Math.pow(getL(X, Y, Z, 1) / 15, 1.5) * G.daylight, b = Math.pow(getL(X, Y, Z, 0) / 15, 1.6); return Math.min(1, .07 + Math.max(s, b)); }

// ---------------------------------------------------------------------
//  Creatures — all original to Chase's Crafting
// ---------------------------------------------------------------------
const M3 = {
  pig: { r: .42, h: .85, hp: 10, speed: 1.5, drops: [[I.RAW, 1, 2]] },
  cow: { r: .48, h: 1.3, hp: 12, speed: 1.4, drops: [[I.RAW, 1, 3]] },
  sheep: { r: .45, h: 1.15, hp: 8, speed: 1.4, drops: [[I.RAW, 1, 2], [T.WOOL, 1, 1]] },
  grubber: { r: .36, h: 1.7, hp: 20, speed: 2.7, dmg: 3, hostile: true, name: 'a Grubber', drops: [[T.DIRT, 0, 2], [I.STICK, 0, 2], [I.APPLE, 0, 1]] },
  thornback: { r: .4, h: 1.15, hp: 16, speed: 2.3, dmg: 2, hostile: true, name: 'a Thornback', drops: [[I.ARROW, 1, 4], [I.FLINT, 0, 1]] },
  skitter: { r: .5, h: .7, hp: 14, speed: 4.4, dmg: 2, hostile: true, name: 'a Skitter', drops: [[I.STRING, 1, 2]] },
  boomcap: { r: .38, h: 1.35, hp: 16, speed: 2.5, hostile: true, name: 'a Boomcap', drops: [[I.COAL, 1, 2]] },
};
function mob(type, x, y, z, hp) { const d = M3[type]; return { type, d, x, y, z, r: d.r, h: d.h, vx: 0, vy: 0, vz: 0, yaw: Math.random() * TAU, hp: hp || d.hp, ai: Math.random() * 3, walk: false, cd: 0, hurtT: 0, flee: 0, fuse: 0, shoot: 2, anim: 0, onGround: false, burn: 0 }; }
const turn = (a, b, k) => a + (((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;
function hurtMob(m, dmg, dx, dz, kb = 7) {
  if (m.dead || m.hurtT > .12) return; m.hp -= dmg; m.hurtT = .35; const l = Math.hypot(dx, dz) || 1; m.vx = dx / l * kb; m.vz = dz / l * kb; m.vy = 5.5; m.flee = m.d.hostile ? 0 : 5; m.fuse = Math.max(0, m.fuse - .4);
  puff(m.x, m.y + m.h * .6, m.z, 5, ['#ff5d5d', '#ffb0a0'], 3); sfx(m.d.hostile ? 'hit' : 'hitSoft');
  if (m.hp <= 0) { m.dead = true; G.stats.kills++; for (const [id, a, b] of m.d.drops) { const n = a + (Math.random() * (b - a + 1) | 0); if (n > 0) drop(m.x, m.y + .5, m.z, newSlot(id, n)); } puff(m.x, m.y + m.h / 2, m.z, 18, ['#ffffff', '#dfe6f2', '#c1cadb'], 3, -1); sfx('pop'); }
}
function updateMob(m, dt) {
  const p = G.player, d = m.d; m.cd -= dt; m.hurtT -= dt; m.flee -= dt; m.ai -= dt;
  const dx = p.x - m.x, dy = p.y - m.y, dz = p.z - m.z, dist = Math.hypot(dx, dz), D = Math.hypot(dist, dy);
  if (D > 90 || m.y < -10 || (d.hostile && D > 60)) { m.dead = true; return; }
  if (!chunkAt(F(m.x), F(m.z))) return;
  const wet = inBlock(m, i => i === T.WATER); let go = 0, sp = d.speed, jump = false, face = null;
  if (d.hostile && p.alive && !G.creative && D < 26) {
    face = Math.atan2(-dx, -dz); go = 1;
    if (m.type === 'thornback') {
      go = dist < 6 ? -1 : dist > 11 ? 1 : 0; m.shoot -= dt;
      if (m.shoot <= 0 && D < 18) { const ey = m.y + .9, ty = p.y + 1.2, vx = dx, vy = ty - ey + dist * .09, vz = dz, l = Math.hypot(vx, vy, vz), hit = ray(m.x, ey, m.z, dx / D, (ty - ey) / D, dz / D, D - .5, true); if (!hit) { m.shoot = 1.8 + Math.random(); G.proj.push({ x: m.x + vx / l * .6, y: ey, z: m.z + vz / l * .6, vx: vx / l * 17, vy: vy / l * 17, vz: vz / l * 17, dmg: 3, mob: true, t: 0 }); sfx('bow'); } else { go = 1; m.shoot = .4; } }
    } else if (m.type === 'boomcap') {
      if (D < 2.8) { if (!m.fuse) sfx('fuse'); m.fuse += dt; go = 0; } else m.fuse = Math.max(0, m.fuse - dt * 1.4);
      if (m.fuse > 1.5) { m.dead = true; explode3(m.x, m.y + .6, m.z, 3, 'a Boomcap'); return; }
    } else {
      if (dist < .6) go = 0;
      if (m.type === 'skitter' && dist < 4 && m.onGround && Math.random() < dt * 1.3) { m.vy = 6.5; m.vx = dx / dist * 7; m.vz = dz / dist * 7; m.hurtT = Math.max(m.hurtT, .12); }
      if (m.cd <= 0 && dist < m.r + p.r + .45 && Math.abs(dy) < 1.7) { m.cd = 1; hurt3(d.dmg, d.name, dx, dz); }
    }
  } else if (m.flee > 0) { face = Math.atan2(dx, dz); go = 1; sp *= 2.2; }
  else { if (m.ai <= 0) { m.ai = 2 + Math.random() * 5; m.walk = Math.random() < .55; m.goal = Math.random() * TAU; } if (m.walk) { go = 1; face = m.goal; sp *= .6; } }
  if (face !== null) m.yaw = turn(m.yaw, face, Math.min(1, dt * 8));
  if (m.hurtT <= 0) { const k = Math.min(1, dt * (m.onGround || wet ? 10 : 2.5)), s = go * sp * (wet ? .6 : 1); m.vx += (-Math.sin(m.yaw) * s - m.vx) * k; m.vz += (-Math.cos(m.yaw) * s - m.vz) * k; }
  // avoid walking off cliffs when idling
  if (!d.hostile && m.flee <= 0 && go && m.onGround) { const fx = F(m.x - Math.sin(m.yaw) * .9), fz = F(m.z - Math.cos(m.yaw) * .9); if (!solid(fx, F(m.y) - 1, fz) && !solid(fx, F(m.y) - 2, fz)) { m.goal += Math.PI; m.vx = m.vz = 0; } }
  if (m.wall && go && m.onGround) jump = true; if (jump) m.vy = 8.2;
  if (m.type === 'boomcap' && go && m.onGround && !jump) m.vy = 4;
  if (wet) { m.vy += (2.2 - m.vy) * Math.min(1, dt * 5); } else m.vy = Math.max(-40, m.vy - 27 * dt);
  move3(m, dt); if (m.type === 'skitter' && m.wall && go) m.vy = 4;
  m.anim += Math.hypot(m.vx, m.vz) * dt * 3.2;
  if (d.hostile && G.daylight > .75 && getL(F(m.x), F(m.y + 1), F(m.z), 1) >= 14) { m.burn += dt; if (Math.random() < dt * 14) part3(m.x + (Math.random() - .5) * .6, m.y + Math.random() * m.h, m.z + (Math.random() - .5) * .6, 0, 1.6, 0, .6, .1, Math.random() < .5 ? '#cbd5ff' : '#8c9bd6', -3); if (m.burn > 3) { m.dead = true; puff(m.x, m.y + m.h / 2, m.z, 14, ['#cbd5ff', '#8c9bd6'], 2, -2); } }
}
function spawn3(dt) {
  G.spawnT -= dt; if (G.spawnT > 0) return; G.spawnT = .8; const p = G.player; let ho = 0, an = 0; for (const m of G.mobs) m.d.hostile ? ho++ : an++;
  const night = G.daylight < .45, a = Math.random() * TAU, r = 18 + Math.random() * 24, x = F(p.x + Math.cos(a) * r), z = F(p.z + Math.sin(a) * r), c = chunkAt(x, z); if (!c || !c.lit) return;
  const free = y => !S3[get(x, y, z)] && get(x, y, z) !== T.WATER && !S3[get(x, y + 1, z)] && S3[get(x, y - 1, z)];
  if (an < 9 && Math.random() < .5) { let y = H - 2; while (y > 1 && !get(x, y, z)) y--; while (y > 1 && BLOCK[get(x, y, z)].rep && get(x, y, z) !== T.WATER) y--; const g = get(x, y, z); if (g === T.GRASS || g === T.SNOWGRASS) { const t = g === T.SNOWGRASS ? 'sheep' : ['pig', 'cow', 'sheep'][Math.random() * 3 | 0], n = 1 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) if (free(y + 1)) G.mobs.push(mob(t, x + .5 + Math.random() * .2, y + 1.01, z + .5 + Math.random() * .2)); } }
  if (G.creative || ho >= (night ? 9 : 5)) return;
  const surf = night && Math.random() < .7; let y;
  if (surf) { y = H - 2; while (y > 1 && !S3[get(x, y, z)]) y--; const g = get(x, y, z); if (g === T.LEAVES || g === T.PLEAVES || g === T.SLEAVES) return; y++; }
  else { y = F(p.y + (Math.random() - .5) * 24); let k = 0; while (k++ < 8 && !free(y)) y--; }
  if (y < 2 || y > H - 4 || !free(y)) return;
  if (getL(x, y, z, 0) > 3 || (!night && getL(x, y, z, 1) > 3)) return;
  const q = Math.random(); G.mobs.push(mob(q < .36 ? 'grubber' : q < .6 ? 'thornback' : q < .82 ? 'skitter' : 'boomcap', x + .5, y + .01, z + .5));
}

// ---------- drops, projectiles, particles, explosions ----------
function drop(x, y, z, slot, vx = (Math.random() - .5) * 2.5, vy = 3 + Math.random() * 1.5, vz = (Math.random() - .5) * 2.5, delay = .4) {
  for (const d of G.drops) if (!d.dead && d.slot.id === slot.id && !ITEM[slot.id].dur && Math.hypot(d.x - x, d.y - y, d.z - z) < 1 && d.slot.n + slot.n <= maxStack(slot.id)) { d.slot.n += slot.n; return; }
  G.drops.push({ x, y, z, r: .12, h: .25, vx, vy, vz, slot, age: 0, delay, onGround: false, a: Math.random() * TAU });
}
function throwItem(slot) { const p = G.player, d = dirOf(p.yaw, p.pitch); drop(p.x + d[0] * .4, eye(p) - .25, p.z + d[2] * .4, slot, d[0] * 6, d[1] * 6 + 1.5, d[2] * 6, 1.4); }
function updateDrop(d, dt) {
  d.age += dt; d.delay -= dt; d.a += dt * 1.8; const p = G.player, dx = p.x - d.x, dy = p.y + .8 - d.y, dz = p.z - d.z, l = Math.hypot(dx, dy, dz);
  if (d.delay <= 0 && p.alive && l < 2.2 && canFit(p, d.slot.id)) { if (l < .9) { if (pickupDrop(d)) return; } else { d.vx += dx / l * 45 * dt; d.vy += dy / l * 45 * dt; d.vz += dz / l * 45 * dt; } }
  if (inBlock(d, i => i === T.WATER)) d.vy += (1.2 - d.vy) * dt * 6; else d.vy -= 22 * dt;
  move3(d, dt); const k = Math.pow(d.onGround ? .002 : .5, dt); d.vx *= k; d.vz *= k; if (d.age > 300 || d.y < -20) d.dead = true;
}
function part3(x, y, z, vx, vy, vz, life, size, color, grav = 16) { if (G.parts.length < 700) G.parts.push({ x, y, z, vx, vy, vz, life, max: life, size, c: colArr(color), grav }); }
const _ca = {}; function colArr(c) { if (_ca[c]) return _ca[c]; if (c[0] === '#') return _ca[c] = hexRgb(c.slice(0, 7)); return _ca[c] = c.match(/\d+/g).slice(0, 3).map(Number); }
function puff(x, y, z, n, cols, sp = 3, grav = 12) { for (let i = 0; i < n; i++) part3(x + (Math.random() - .5) * .5, y + (Math.random() - .5) * .6, z + (Math.random() - .5) * .5, (Math.random() - .5) * sp * 1.6, Math.random() * sp, (Math.random() - .5) * sp * 1.6, .4 + Math.random() * .5, .06 + Math.random() * .08, cols[i % cols.length], grav); }
function crumbs(x, y, z, id, n) { for (let i = 0; i < n; i++) { const c = id === T.PLEAVES ? '#f2a0c0' : blockColor(id); part3(x + Math.random(), y + Math.random(), z + Math.random(), (Math.random() - .5) * 3, Math.random() * 3.4, (Math.random() - .5) * 3, .45 + Math.random() * .4, .05 + Math.random() * .06, i % 3 ? c : shade(c[0] === '#' ? c : '#999999', -.25)); } }
function updateParts(dt) { const a = G.parts; for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; p.life -= dt; if (p.life <= 0) { a[i] = a[a.length - 1]; a.pop(); continue; } p.vy -= p.grav * dt; p.x += p.vx * dt; p.z += p.vz * dt; const ny = p.y + p.vy * dt; if (p.grav > 0 && solid(F(p.x), F(ny), F(p.z))) { p.vy *= -.25; p.vx *= .7; p.vz *= .7; } else p.y = ny; } }
function updateProj(dt) {
  for (const a of G.proj) {
    a.t += dt; if (a.t > 12) a.dead = true; if (a.stuck) { if (!a.mob && a.t > .5) { const p = G.player; if (Math.hypot(p.x - a.x, p.y + .9 - a.y, p.z - a.z) < 1.4 && addToSlots(p.inv, I.ARROW, 1, INV_ORDER) === 0) { a.dead = true; sfx('pickup'); } } continue; }
    const n = 4; a.vy -= 11 * dt;
    for (let s = 0; s < n && !a.dead && !a.stuck; s++) {
      a.x += a.vx * dt / n; a.y += a.vy * dt / n; a.z += a.vz * dt / n;
      if (solid(F(a.x), F(a.y), F(a.z))) { a.stuck = true; sfx('thunk'); if (a.mob) a.t = 9; break; }
      const inB = e => Math.abs(a.x - e.x) < e.r + .12 && Math.abs(a.z - e.z) < e.r + .12 && a.y > e.y - .05 && a.y < e.y + e.h + .1;
      if (a.mob) { if (G.player.alive && inB(G.player)) { hurt3(a.dmg, 'a Thornback', a.vx, a.vz); a.dead = true; } }
      else for (const m of G.mobs) if (!m.dead && inB(m)) { m.hurtT = 0; hurtMob(m, a.dmg, a.vx, a.vz, 6); a.dead = true; break; }
    }
  }
  G.proj = G.proj.filter(a => !a.dead);
}
function explode3(x, y, z, r, cause) {
  sfx('explode'); G.shake = .5; puff(x, y, z, 50, ['#fff1a8', '#ffb347', '#8d8d96', '#5b5b66'], 9, 2);
  for (let a = F(x - r); a <= x + r; a++) for (let b = F(y - r); b <= y + r; b++) for (let c = F(z - r); c <= z + r; c++) { const id = get(a, b, c), d = Math.hypot(a + .5 - x, b + .5 - y, c + .5 - z); if (!id || BLOCK[id].unb || id === T.OBSIDIAN || id === T.CHEST || d > r * (.75 + Math.random() * .3)) continue; setB(a, b, c, 0); if (Math.random() < .25) { const dr = blockDrop(id); if (dr) drop(a + .5, b + .5, c + .5, newSlot(dr[0], dr[1])); } }
  const p = G.player, pd = Math.hypot(p.x - x, p.y + .9 - y, p.z - z); if (pd < r + 2.5) hurt3(Math.round(15 * (1 - pd / (r + 2.5))) + 1, cause, p.x - x, p.z - z);
  for (const m of G.mobs) { const d = Math.hypot(m.x - x, m.y - y, m.z - z); if (d < r + 1.5) { m.hurtT = 0; hurtMob(m, 14 * (1 - d / (r + 2)), m.x - x, m.z - z, 9); } }
}

// ---------------------------------------------------------------------
//  Player
// ---------------------------------------------------------------------
class P3 {
  constructor(x, y, z) { Object.assign(this, { x, y, z, r: .3, h: 1.8, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -.12, hp: 20, maxHp: 20, food: 20, alive: true, inv: new Array(36).fill(null), armor: null, sel: 0, invul: 2, atkCD: 0, swing: 0, mine: { x: 0, y: -1, z: 0, p: 0, snd: 0 }, bow: 0, eatCD: 0, placeCD: 0, regenT: 0, starveT: 0, air: 10, hurtT: 0, deathT: 0, fly: false, bob: 0, anim: 0, face: 1, peak: y, onGround: false, sneak: false, step: 0 }); }
  get held() { return this.inv[this.sel]; }
  get cx() { return this.x; } get cy() { return this.y; }
}
function hurt3(amount, cause, dx = 0, dz = 0) {
  const p = G.player; if (!p.alive || p.invul > 0 || amount <= 0 || STATE !== 'playing' || G.creative) return;
  const dmg = Math.max(1, Math.round(amount * (1 - (p.armor ? ITEM[p.armor.id].def : 0)))); p.hp -= dmg; p.invul = .55; p.hurtT = .3; G.hurtFlash = .5; G.shake = Math.max(G.shake, .2);
  const l = Math.hypot(dx, dz); if (l) { p.vx += dx / l * 7; p.vz += dz / l * 7; p.vy = Math.max(p.vy, 4.5); } sfx('hurt'); if (p.hp <= 0) die3(cause);
}
function die3(cause) {
  const p = G.player; p.hp = 0; p.alive = false; p.deathT = 0; G.deathCause = cause; closeInventory(true);
  for (let i = 0; i < 36; i++) if (p.inv[i]) { drop(p.x, p.y + .8, p.z, p.inv[i], (Math.random() - .5) * 6, 4, (Math.random() - .5) * 6, 1.5); p.inv[i] = null; }
  puff(p.x, p.y + 1, p.z, 24, ['#ffffff', '#ff8a8a'], 4, -1); sfx('death'); STATE = 'dead'; unlock(); setTimeout(showGameOver, 1300);
}
function respawn3() { const p = G.player, s = W.spawn; Object.assign(p, { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, hp: 20, food: 20, alive: true, invul: 3, air: 10, peak: s.y, bow: 0, fly: false, pitch: -.1 }); G.mobs = G.mobs.filter(m => !m.d.hostile); G.hurtFlash = 0; prime(2); }
let aim = null, aimM = null, lastSpace = 0, third = 0; // camera: 0 own eyes, 1 behind, 2 in front
function updateP(dt) {
  const p = G.player; p.hurtT -= dt; if (!p.alive) { p.deathT += dt; return; }
  p.invul -= dt; p.atkCD -= dt; p.swing = Math.max(0, p.swing - dt * 3.6); p.eatCD -= dt; p.placeCD -= dt;
  const ctl = STATE === 'playing' && !invOpen, K = c => ctl && keys[c];
  if (K('ArrowLeft')) p.yaw += 2.2 * dt; if (K('ArrowRight')) p.yaw -= 2.2 * dt; if (K('ArrowUp')) p.pitch = Math.min(1.55, p.pitch + 1.7 * dt); if (K('ArrowDown')) p.pitch = Math.max(-1.55, p.pitch - 1.7 * dt);
  let mx = (K('KeyD') ? 1 : 0) - (K('KeyA') ? 1 : 0), mz = (K('KeyW') ? 1 : 0) - (K('KeyS') ? 1 : 0), run = K('ShiftLeft') || K('ShiftRight');
  if (ctl && JOY.active) { mx = JOY.x; mz = -JOY.y; run = Math.hypot(JOY.x, JOY.y) > .95 && mz > .6; }
  const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } const jump = K('Space'); p.sneak = !!(K('KeyC') && !p.fly);
  run = run && mz > 0 && (p.food > 6 || G.creative) && !p.sneak; p.run = run && l > .1;
  const wet = p.wet = inBlock(p, i => i === T.WATER), lad = !p.fly && inBlock(p, i => i === T.LADDER);
  let sp = p.fly ? (run ? 19 : 10) : run ? 6.1 : p.sneak ? 1.6 : 4.4; if (wet && !p.fly) sp *= .55; if (p.bow > 0) sp *= .4;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), tx = (mx * c - mz * s) * sp, tz = (-mx * s - mz * c) * sp, k = 1 - Math.exp(-dt * (p.fly ? 7 : p.onGround ? 14 : wet ? 6 : 3.2)); p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
  if (p.fly) { const v = ((jump ? 1 : 0) - (K('KeyC') ? 1 : 0)) * 9; p.vy += (v - p.vy) * (1 - Math.exp(-dt * 9)); }
  else if (lad) { p.vy = jump || (p.wall && mz > 0) || (mz > 0 && p.pitch > .5) ? 3.2 : p.sneak ? 0 : -2.4; }
  else if (wet) { p.vy -= 9 * dt; if (jump) p.vy += 24 * dt; p.vy = clamp(p.vy, -4, 3.4); if (jump && p.wall) p.vy = 6; }
  else { if ((jump || (TOUCH && p.wall && l > .4)) && p.onGround) { p.vy = 8.5; } p.vy = Math.max(-50, p.vy - 27 * dt); }
  const was = p.onGround; move3(p, dt); if (p.fly && p.onGround) p.fly = false;
  p.anim += Math.hypot(p.vx, p.vz) * dt * 2.7;
  if (p.onGround && l > .1) { p.bob += Math.hypot(p.vx, p.vz) * dt; p.step += Math.hypot(p.vx, p.vz) * dt; if (p.step > 2.3) { p.step = 0; sfx('step'); } }
  if (p.onGround || wet || lad || p.fly) { if (p.onGround && !was && !wet && !lad) { const f = p.peak - p.y; if (p.noFall) p.noFall = false; else if (f > 3.6) { p.invul = 0; hurt3(F(f - 3), 'a long fall'); } if (f > 1) { crumbs(F(p.x), F(p.y) - .9, F(p.z), get(F(p.x), F(p.y - .1), F(p.z)) || T.DIRT, 5); sfx('step'); } } p.peak = p.y; } else p.peak = Math.max(p.peak, p.y);
  if (inBlock({ x: p.x, y: p.y, z: p.z, r: p.r + .1, h: p.h }, i => i === T.CACTUS)) hurt3(1, 'a Cactus');
  if (p.y < -12) { p.invul = 0; hurt3(999, 'the Void'); if (G.creative) { p.y = 90; p.vy = 0; } }
  p.under = get(F(p.x), F(eye(p)), F(p.z)) === T.WATER;
  if (p.under && !G.creative) { p.air -= dt; if (p.air <= 0) { p.air = 1; p.invul = 0; hurt3(2, 'the deep water'); } } else p.air = Math.min(10, p.air + dt * 4);
  if (!G.creative) {
    p.food = Math.max(0, p.food - dt * (.016 + (p.run ? .04 : 0)));
    if (p.food >= 14 && p.hp < 20) { p.regenT += dt; if (p.regenT > 2.2) { p.regenT = 0; p.hp++; p.food -= .4; } }
    if (p.food <= 0) { p.starveT += dt; if (p.starveT > 4) { p.starveT = 0; if (p.hp > 2) { p.invul = 0; hurt3(1, 'starvation'); } } }
  } else { p.hp = 20; p.food = 20; }
  target(); if (ctl) act(dt); else { p.mine.p = 0; p.bow = 0; }
}
function target() {
  const p = G.player, d = dirOf(p.yaw, p.pitch), ox = p.x, oy = eye(p), oz = p.z; aim = ray(ox, oy, oz, d[0], d[1], d[2], G.creative ? 6.5 : 5);
  aimM = null; let best = aim ? Math.min(aim.t, 3.8) : 3.8;
  for (const m of G.mobs) { if (m.dead) continue; const g = .1, b = [m.x - m.r - g, m.y, m.z - m.r - g, m.x + m.r + g, m.y + m.h + g, m.z + m.r + g]; let t0 = 0, t1 = best; const o = [ox, oy, oz]; for (let i = 0; i < 3; i++) { let a = (b[i] - o[i]) / d[i], c = (b[i + 3] - o[i]) / d[i]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); } if (t0 <= t1) { best = t0; aimM = m; } }
}
const useOne = p => { if (G.creative) return; const s = p.held; s.n--; if (s.n <= 0) p.inv[p.sel] = null; };
function act(dt) {
  const p = G.player, held = p.held, it = held ? ITEM[held.id] : null, tool = it && it.kind === 'tool';
  if (mouse.l) {
    if (aimM) { p.mine.p = 0; if (p.atkCD <= 0 && (mouse.lP || TOUCH)) { let dmg = weaponDamage(held); if (!p.onGround && p.vy < 0 && !p.fly) { dmg = Math.round(dmg * 1.5); puff(aimM.x, aimM.y + aimM.h * .8, aimM.z, 7, ['#fff6a8', '#ffd24a'], 4); } hurtMob(aimM, dmg, aimM.x - p.x, aimM.z - p.z, p.run ? 10 : 7); p.atkCD = .3; p.swing = 1; if (tool && !G.creative) useDurability(p.sel, it.tool === 'sword' ? 1 : 2); } }
    else if (aim && !BLOCK[aim.id].unb) {
      const m = p.mine; if (m.x !== aim.x || m.y !== aim.y || m.z !== aim.z) { m.x = aim.x; m.y = aim.y; m.z = aim.z; m.p = 0; }
      if (G.creative) { if (mouse.lP || p.placeCD <= 0) { break3(aim.x, aim.y, aim.z); p.placeCD = .22; p.swing = 1; } }
      else { m.p += dt / mineTime(aim.id, held) * (p.under ? .4 : 1); if (p.swing < .1) p.swing = 1; m.snd -= dt; if (m.snd <= 0) { m.snd = .23; sfx('dig'); crumbs(aim.x + aim.n[0] * .6, aim.y + aim.n[1] * .6, aim.z + aim.n[2] * .6, aim.id, 2); } if (m.p >= 1) { m.p = 0; break3(aim.x, aim.y, aim.z); if (tool) useDurability(p.sel, 1); } }
    } else { p.mine.p = 0; if (mouse.lP) p.swing = 1; }
  } else p.mine.p = 0;
  if (it && it.kind === 'bow') {
    if (mouse.r && (G.creative || countItem(p.inv, I.ARROW) > 0)) { if (!p.bow) sfx('draw'); p.bow = Math.min(1, p.bow + dt * 1.1); }
    else if (p.bow > 0) { if (p.bow > .15) { const d = dirOf(p.yaw, p.pitch), v = 9 + p.bow * 25; G.proj.push({ x: p.x + d[0] * .5, y: eye(p) - .08 + d[1] * .5, z: p.z + d[2] * .5, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, dmg: Math.round(2 + p.bow * 7), t: 0 }); sfx('bow'); if (!G.creative) { removeItem(p.inv, I.ARROW, 1); useDurability(p.sel, 1); } } p.bow = 0; }
  } else p.bow = 0;
  if (mouse.rP) {
    let done = false;
    if (aim) {
      if (aim.id === T.CHEST) { const k = pk(aim.x, aim.y, aim.z); if (!W.chests.get(k)) W.chests.set(k, new Array(27).fill(null)); openInventory(k); done = true; }
      else if (aim.id === T.TABLE || aim.id === T.FURNACE) { openInventory(null); done = true; }
      else if (aim.id === T.BEACON) { useBeacon(held); done = true; }
    }
    if (!done && it && it.kind === 'food' && p.eatCD <= 0) { done = true; if (p.food < 19.5 || it.heal) { p.food = Math.min(20, p.food + it.food); if (it.heal) p.hp = Math.min(20, p.hp + it.heal); useOne(p); p.eatCD = .5; p.swing = 1; sfx('eat'); } else toast("You're not hungry", '#fde68a', 1.5); }
    if (!done && it && it.kind === 'armor') { const o = p.armor; p.armor = held; p.inv[p.sel] = o; sfx('equip'); toast(`Equipped ${it.n}`, '#e5e7eb'); done = true; }
    if (!done && held && held.id === I.SHARD) { toast('Bring Star Shards to the Sky Beacon near your spawn', '#a5f3fc'); done = true; }
    if (done) p.placeCD = .3;
  }
  if (mouse.r && it && it.kind === 'block' && p.placeCD <= 0 && aim && !invOpen) place3(it.place);
}
function place3(id) {
  const p = G.player, b = BLOCK[id]; let { x, y, z } = aim; if (!BLOCK[aim.id].rep) { x += aim.n[0]; y += aim.n[1]; z += aim.n[2]; } if (y < 1 || y >= H) return;
  const cur = get(x, y, z); if (cur && !BLOCK[cur].rep) return; const below = get(x, y - 1, z), side = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => S3[get(x + a, y, z + c)]);
  if ((b.attach || CROSS.has(id)) && !S3[below]) return; if (id === T.TORCH && !S3[below] && !side) return; if (id === T.LADDER && !side) return;
  if (S3[id]) for (const e of [p, ...G.mobs]) if (e.x + e.r > x && e.x - e.r < x + 1 && e.z + e.r > z && e.z - e.r < z + 1 && e.y + e.h > y && e.y < y + 1) return;
  setB(x, y, z, id); if (id === T.CHEST) W.chests.set(pk(x, y, z), new Array(27).fill(null)); useOne(p); p.placeCD = .2; p.swing = 1; G.stats.placed++; sfx('place'); settle(x, y, z);
  if (id === T.TABLE && !G.tut.tablePlaced) { G.tut.tablePlaced = 1; toast(TOUCH ? 'Stand near the table and open the backpack to craft tools' : 'Stand near the table and press E to craft tools', '#9df07a', 5); }
}
function dropChest(x, y, z) { const k = pk(x, y, z), c = W.chests.get(k); if (c) for (const s of c) if (s) drop(x + .5, y + .5, z + .5, s); W.chests.set(k, null); }
function pop(x, y, z) { const id = get(x, y, z); if (id === T.CHEST) dropChest(x, y, z); setB(x, y, z, 0); crumbs(x, y, z, id, 5); const d = blockDrop(id === T.CACTUS ? 0 : id); if (d && !G.creative) drop(x + .5, y + .4, z + .5, newSlot(d[0], d[1])); }
function break3(x, y, z) {
  const id = get(x, y, z), p = G.player; crumbs(x, y, z, id, 16); sfx('break'); if (id === T.CHEST) dropChest(x, y, z); setB(x, y, z, 0); G.stats.mined++;
  if (!G.creative && canHarvest(id, p.held)) { const d = id === T.PLEAVES ? (Math.random() < .12 ? [I.STICK, 1] : null) : id === T.CACTUS ? [T.CACTUS, 1] : blockDrop(id); if (d) drop(x + .5, y + .4, z + .5, newSlot(d[0], d[1])); }
  settle(x, y, z);
}
function settle(x, y, z) {   // gravity blocks, unsupported plants & torches, water flowing in
  const up = get(x, y + 1, z);
  if (!get(x, y, z)) {
    if (up === T.SAND || up === T.GRAVEL) { let b = y; while (b > 1 && (!get(x, b - 1, z) || BLOCK[get(x, b - 1, z)].rep)) b--; let t = y + 1; while (get(x, t, z) === T.SAND || get(x, t, z) === T.GRAVEL) { setB(x, b++, z, get(x, t, z)); setB(x, t, z, 0); t++; } settle(x, t - 1, z); }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = get(x + a, y, z + b); if ((n === T.TORCH && !supported(x + a, y, z + b)) || (n === T.LADDER && !supported(x + a, y, z + b))) pop(x + a, y, z + b); }
    let k = y + 1, n; while ((n = get(x, k, z)) && (CROSS.has(n) || n === T.CACTUS || (n === T.TORCH && !supported(x, k, z)))) pop(x, k++, z);
    if (y <= SEA) G.flow.push(x, y, z);
  } else { const g = get(x, y, z); if (g === T.SAND || g === T.GRAVEL) { let b = y; while (b > 1 && (!get(x, b - 1, z) || BLOCK[get(x, b - 1, z)].rep)) b--; if (b < y) { setB(x, y, z, 0); setB(x, b, z, g); } } if (get(x, y - 1, z) === T.GRASS && O3[g]) setB(x, y - 1, z, T.DIRT); }
}
const supported = (x, y, z) => (get(x, y, z) === T.TORCH && S3[get(x, y - 1, z)]) || S3[get(x + 1, y, z)] || S3[get(x - 1, y, z)] || S3[get(x, y, z + 1)] || S3[get(x, y, z - 1)];
function flowTick(dt) {
  G.flowT -= dt; if (G.flowT > 0 || !G.flow.length) return; G.flowT = .12; const q = G.flow.splice(0, 90), nx = [];
  for (let i = 0; i < q.length; i += 3) { const x = q[i], y = q[i + 1], z = q[i + 2]; if (y > SEA || get(x, y, z) || !chunkAt(x, z)) continue; if (get(x, y + 1, z) === T.WATER || get(x + 1, y, z) === T.WATER || get(x - 1, y, z) === T.WATER || get(x, y, z + 1) === T.WATER || get(x, y, z - 1) === T.WATER) { setB(x, y, z, T.WATER); for (const d of [0, 1, 3, 4, 5]) if (!get(x + DX[d], y + DY[d], z + DZ[d])) nx.push(x + DX[d], y + DY[d], z + DZ[d]); } }
  if (G.flow.length < 1500) G.flow.push(...nx);
}
function useBeacon(held) {
  if (G.shards >= 3) { toast('The Sky Beacon shines over your world', '#a5f3fc'); return; }
  if (!held || held.id !== I.SHARD) { toast(`The Sky Beacon needs Star Shards (${G.shards}/3)`, '#a5f3fc'); return; }
  G.shards++; removeItem(G.player.inv, I.SHARD, 1); sfx('eye'); const b = W.beacon; puff(b.x + .5, b.y + 2.2, b.z + .5, 30, ['#7fe9ff', '#ffe58a', '#ffffff'], 5, 1);
  if (G.shards >= 3) { toast('The Sky Beacon is lit! You did it!', '#fde68a', 7); sfx('victory'); G.party = 7; } else toast(`Star Shard placed (${G.shards}/3)`, '#a5f3fc');
}

// ---------------------------------------------------------------------
//  Tick
// ---------------------------------------------------------------------
function update3(dt) {
  if (STATE === 'paused') return; G.run += dt;
  G.time += dt / 600; if (G.time >= 1) { G.time -= 1; G.dayCount++; toast(`Day ${G.dayCount}`, '#ffe9a8'); }
  G.daylight = dayCurve(G.time); const night = G.daylight < .45; if (night && !G.isNight && G.lastNightToast !== G.dayCount) { G.lastNightToast = G.dayCount; if (!G.creative) { toast('Night is falling... stay near the light!', '#a5b4fc', 4.5); sfx('night'); } } G.isNight = night;
  for (const t of G.toasts) t.t -= dt; G.toasts = G.toasts.filter(t => t.t > 0); G.shake = Math.max(0, G.shake - dt); G.hurtFlash = Math.max(0, G.hurtFlash - dt);
  updateP(dt); for (const m of G.mobs) if (!m.dead) updateMob(m, dt); G.mobs = G.mobs.filter(m => !m.dead);
  for (const d of G.drops) updateDrop(d, dt); G.drops = G.drops.filter(d => !d.dead); updateProj(dt); updateParts(dt); spawn3(dt); flowTick(dt);
  if (G.party > 0) { G.party -= dt; if (Math.random() < dt * 5) { const b = W.beacon, x = b.x + (Math.random() - .5) * 16, y = b.y + 9 + Math.random() * 8, z = b.z + (Math.random() - .5) * 16, c = FWC[Math.random() * FWC.length | 0]; for (let i = 0; i < 34; i++) { const a = Math.random() * TAU, q = Math.random() * 2 - 1, r = Math.sqrt(1 - q * q) * 7; part3(x, y, z, Math.cos(a) * r, q * 7, Math.sin(a) * r, 1.1, .16, c, 5); } sfx('boom'); } }
  mouse.lP = mouse.rP = mouse.rR = false;
}

// ---------------------------------------------------------------------
//  Rendering
// ---------------------------------------------------------------------
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const EN = 48000, eb = new ArrayBuffer(EN * 24), ef = new Float32Array(eb), eu = new Uint8Array(eb); let ev = 0, camX = 0, camY = 0, camZ = 0;
const dynE = makeVAO('en'), dynC = makeVAO('ch');
function evx(x, y, z, u, v, r, g, b, a) { if (ev >= EN) return; const i = ev * 6, j = ev * 24 + 20; ef[i] = x; ef[i + 1] = y; ef[i + 2] = z; ef[i + 3] = u; ef[i + 4] = v; eu[j] = r; eu[j + 1] = g; eu[j + 2] = b; eu[j + 3] = a; ev++; }
// 3×4 affine helpers (row major)
const mId = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mMul = (A, B) => { const o = new Array(12); for (let r = 0; r < 3; r++) { const a = A[r * 4], b = A[r * 4 + 1], c = A[r * 4 + 2]; o[r * 4] = a * B[0] + b * B[4] + c * B[8]; o[r * 4 + 1] = a * B[1] + b * B[5] + c * B[9]; o[r * 4 + 2] = a * B[2] + b * B[6] + c * B[10]; o[r * 4 + 3] = a * B[3] + b * B[7] + c * B[11] + A[r * 4 + 3]; } return o; };
const mT = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z], mS = s => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0];
const mX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }, mY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }, mZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
let EL = 1, ER = 0;        // entity light, red tint
const WU = 9.5 / 10, WVV = 9.5 / 10;
function cube(M, x0, y0, z0, x1, y1, z1, col, al = 255, glow) {
  const [r, g, b] = colArr(col), li = glow ? 1 : EL;
  const du = Math.min(30, Math.max(2, Math.max(x1 - x0, z1 - z0) * 22)) / ISH, dv = Math.min(30, Math.max(2, Math.max(y1 - y0, (z1 - z0) * .7) * 22)) / ISH, skin = !glow && al === 255;
  for (let f = 0; f < 6; f++) {
    const C = FC[f], s = (glow ? 1 : C.s) * li, R = lerp(r, 255, ER) * s, Gc = lerp(g, 70, ER) * s, B = lerp(b, 60, ER) * s;
    for (let v = 0; v < 4; v++) { const a = v === 1 || v === 2 ? 1 : 0, w = v > 1 ? 1 : 0, X = C.o[0] + C.U[0] * a + C.V[0] * w ? x1 : x0, Y = C.o[1] + C.U[1] * a + C.V[1] * w ? y1 : y0, Z = C.o[2] + C.U[2] * a + C.V[2] * w ? z1 : z0; evx(M[0] * X + M[1] * Y + M[2] * Z + M[3], M[4] * X + M[5] * Y + M[6] * Z + M[7], M[8] * X + M[9] * Y + M[10] * Z + M[11], skin ? 257 / ISH + a * du : WU, skin ? 289 / ISH + (1 - w) * dv : WVV, R, Gc, B, al); }
  }
}
const cb = (M, cx, y0, cz, w, h, d, col, glow) => cube(M, cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, col, 255, glow);
const EDGES = {};   // outline of each item picture, so it can be drawn as a solid shape
function edgesOf(id) {
  if (EDGES[id]) return EDGES[id]; const ox = (id % 10) * 32, oy = (id / 10 | 0) * 32, on = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && icv.px[((oy + y) * ISH + ox + x) * 4 + 3] > 0, L = [];
  for (const [nx, ny, sh] of [[0, -1, 1], [0, 1, .55], [-1, 0, .8], [1, 0, .7]]) for (let a = 0; a < 32; a++) for (let b = 0; b < 32; b++) { const e = t => ny ? on(t, a) && !on(t, a + ny) : on(a, t) && !on(a + nx, t); if (!e(b)) continue; const b0 = b; while (b < 32 && e(b)) b++; L.push(ny ? [b0, b, a + (ny > 0 ? 1 : 0), a + .5, sh, 1] : [b0, b, a + (nx > 0 ? 1 : 0), a + .5, sh, 0]); }
  return EDGES[id] = L;
}
function icon(M, id, s) { // item picture with real thickness
  const ox = (id % 10) * 32, oy = (id / 10 | 0) * 32, t = s / 30, q = (px, py, z, u, v, k) => { const X = (px / 32 - .5) * s, Y = (.5 - py / 32) * s, c = 255 * EL * k; evx(M[0] * X + M[1] * Y + M[2] * z + M[3], M[4] * X + M[5] * Y + M[6] * z + M[7], M[8] * X + M[9] * Y + M[10] * z + M[11], (ox + u) / ISH, (oy + v) / ISH, c, c, c, 255); };
  for (const [z, k] of [[t, 1], [-t, .94]]) for (const [a, b] of [[0, 32], [32, 32], [32, 0], [0, 0]]) q(a, b, z, a, b, k);
  for (const [a, b, e, m, k, hor] of edgesOf(id)) for (const [w, z] of [[a, -t], [b, -t], [b, t], [a, t]]) hor ? q(w, e, z, w, m, k) : q(e, w, z, m, w, k);
}
const isCube = id => ITEM[id] && ITEM[id].kind === 'block' && (O3[id] || S3[id]);
const limb3 = (M, x, y, z, rx, rz = 0) => mMul(M, mMul(mT(x, y, z), rz ? mMul(mZ(rz), mX(rx)) : mX(rx)));
const DRAW3 = {
  pig(M, m, s) { cb(M, 0, .3, .05, .66, .5, .95, '#f0a3a0'); cb(M, 0, .42, -.55, .5, .46, .36, '#f3b0ac'); cb(M, 0, .5, -.76, .26, .18, .1, '#dd817f'); for (const e of [-1, 1]) { cb(M, e * .06, .56, -.815, .05, .07, .02, '#8a4745'); cb(M, e * .19, .68, -.735, .08, .08, .02, '#2a2030'); cb(M, e * .2, .84, -.5, .14, .1, .08, '#dd817f'); } cb(M, 0, .6, .56, .08, .08, .12, '#dd817f'); legs(M, .2, .3, .32, .19, '#e39490', s); },
  cow(M, m, s) { cb(M, 0, .55, .08, .8, .66, 1.2, '#8b5a3c'); cb(M, .16, .8, .2, .5, .42, .5, '#f3ece2'); cb(M, -.41, .7, -.1, .02, .36, .4, '#f3ece2'); cb(M, 0, .82, -.7, .5, .5, .4, '#8b5a3c'); cb(M, 0, .82, -.93, .34, .2, .08, '#ecc9b4'); for (const e of [-1, 1]) { cb(M, e * .18, 1.08, -.905, .09, .09, .02, '#1f1a22'); cb(M, e * .3, 1.24, -.66, .1, .2, .1, '#efe5c8'); cb(M, e * .33, 1.1, -.62, .18, .1, .08, '#6e4430'); } legs(M, .27, .55, .42, .22, '#7a4d33', s); },
  sheep(M, m, s) { cb(M, 0, .42, .06, .82, .62, 1.05, '#f1efe9'); cb(M, 0, 1.0, .06, .6, .1, .8, '#fbfaf6'); cb(M, 0, .72, -.6, .4, .42, .34, '#4b4450'); cb(M, 0, 1.08, -.58, .46, .14, .36, '#fbfaf6'); for (const e of [-1, 1]) { cb(M, e * .12, .92, -.775, .08, .09, .02, '#ffffff'); cb(M, e * .11, .92, -.79, .04, .06, .01, '#1c1820'); cb(M, e * .27, .94, -.56, .16, .08, .1, '#4b4450'); } legs(M, .25, .42, .34, .17, '#4b4450', s); },
  // a shambling clump of earth with a sprout on its head
  grubber(M, m, s) { cb(M, 0, .5, 0, .78, .74, .5, '#6b4a2f'); cb(M, 0, 1.2, 0, .82, .1, .54, '#6aa845'); cb(M, 0, 1.24, -.05, .5, .38, .46, '#7d5838'); cb(M, 0, 1.6, -.05, .54, .08, .5, '#6aa845'); cb(M, 0, 1.68, -.05, .05, .2, .05, '#4d8a33'); cb(M, .1, 1.84, -.05, .2, .05, .12, '#8fd05a'); for (const e of [-1, 1]) { cb(M, e * .12, 1.42, -.285, .12, .1, .02, '#ffb52e', true); const A = limb3(M, e * .5, 1.18, 0, 1.15 + s * .5 * e, 0); cb(A, 0, -.78, 0, .24, .8, .26, '#5c3f28'); cb(A, 0, -.9, 0, .3, .18, .32, '#8a8d93'); } cb(M, 0, 1.3, -.285, .26, .05, .02, '#2c1c10'); legs2(M, .2, .5, .27, '#523722', s); },
  // cactus hedgehog that flings thorns
  thornback(M, m, s) { cb(M, 0, .25, .05, .74, .62, .9, '#3f8f5a'); cb(M, 0, .8, .1, .56, .18, .66, '#54a86c'); cb(M, 0, .3, -.5, .5, .42, .3, '#e9d3a2'); cb(M, 0, .42, -.7, .14, .12, .14, '#3a2a2a'); for (const e of [-1, 1]) { cb(M, e * .15, .54, -.66, .09, .1, .02, '#ff5470', true); } for (let i = 0; i < 9; i++) { const A = limb3(M, ((i % 3) - 1) * .24, .9, (i / 3 | 0) * .28 - .15, -.35); cb(A, 0, 0, 0, .06, .3, .06, '#f3efcf'); } cb(M, .16, .98, -.05, .16, .12, .16, '#ff8fb5'); legs(M, .24, .25, .28, .17, '#2f6f46', s); },
  // crystal crab
  skitter(M, m, s) { cb(M, 0, .22, 0, .8, .28, .66, '#4c3f8f'); cb(M, 0, .5, .05, .5, .1, .4, '#6a58c4'); for (const [x, z, h, r] of [[-.16, .1, .34, .3], [.1, .16, .46, -.12], [.18, -.06, .28, -.35]]) { const A = limb3(M, x, .52, z, 0, r); cb(A, 0, 0, 0, .13, h, .13, '#76e4ff', true); } for (const e of [-1, 1]) { cb(M, e * .14, .36, -.35, .1, .1, .04, '#ffe14d', true); for (let i = 0; i < 3; i++) { const A = limb3(M, e * .38, .36, (i - 1) * .24, Math.sin(m.anim * 1.6 + i * 2 + e) * .35, e * -.75); cube(A, e > 0 ? 0 : -.46, -.06, -.05, e > 0 ? .46 : 0, .05, .05, '#3a2f70'); } const C = limb3(M, e * .32, .32, -.42, 0); cb(C, 0, 0, -.1, .2, .16, .28, '#6a58c4'); } },
  // hopping mushroom with a short fuse
  boomcap(M, m, s) { const k = m.fuse > 0 && Math.sin(m.fuse * 20) > 0, sw = 1 + m.fuse * .12, cap = k ? '#ffffff' : '#e2553f', N = mMul(M, mS(sw)); cb(N, 0, .16, 0, .46, .56, .46, '#f1e2c6'); cb(N, 0, .7, 0, .98, .26, .98, cap); cb(N, 0, .96, 0, .74, .2, .74, cap); cb(N, 0, 1.16, 0, .4, .1, .4, cap); for (const [x, y, z] of [[-.3, .78, -.5], [.24, .82, -.5], [.5, .8, .2], [-.5, .8, .1]]) cb(N, x, y, z, .16, .12, .16, '#fff3dc'); cb(N, .1, 1.24, .05, .18, .06, .18, '#fff3dc'); for (const e of [-1, 1]) { cb(N, e * .11, .46, -.235, .08, .14, .02, '#2a1d1a'); const A = limb3(N, e * .13, .18, 0, s * e); cb(A, 0, -.18, -.04, .18, .18, .26, '#c9a883'); } cb(N, 0, .34, -.235, .14, .05, .02, '#a4483a'); },
};
function legs(M, x, h, z, w, col, s) { for (const [a, b, p] of [[-1, -1, 1], [1, -1, -1], [-1, 1, -1], [1, 1, 1]]) cb(limb3(M, a * x, h + .02, b * z, s * p), 0, -h - .02, 0, w, h + .04, w, col); }
function legs2(M, x, h, w, col, s) { for (const e of [-1, 1]) cb(limb3(M, e * x, h, 0, s * e), 0, -h, 0, w, h + .02, w, col); }
// ---------------------------------------------------------------------
//  Chase, the player character: painted skin, armour, poses
// ---------------------------------------------------------------------
const SKW = 256, SKH = 128, PK = .9 / 16; // one model unit = 1/32 of the body height, 2 texels each
const SK = { head: [0, 0, 8, 8, 8], hair: [64, 0, 8, 8, 8], body: [128, 0, 8, 12, 4], arm: [176, 0, 4, 12, 4], leg: [208, 0, 4, 12, 4], helm: [0, 32, 8, 8, 8], plate: [64, 32, 8, 12, 4], pad: [112, 32, 4, 12, 4], boot: [144, 32, 4, 12, 4], pupil: [180, 32, 1, 1, 1], lid: [190, 32, 1, 1, 1] };
// texture rectangles per face, in FC order: +x, -x, top, bottom, back, front (the model looks along -z)
for (const k in SK) { const [a, b, w, h, d] = SK[k], r = (x, y, W, H) => [a + x * 2, b + y * 2, W * 2, H * 2]; SK[k] = [r(0, d, d, h), r(d + w, d, d, h), r(d, 0, w, d), r(d + w, 0, w, d), r(2 * d + w, d, w, h), r(d, d, w, h)]; }
const texS = gl.createTexture();
{
  const im = new ImageData(SKW, SKH), paint = (part, fn) => SK[part].forEach(([a, b, W, H], f) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = fn(f, x, y, f === 0 ? W - 1 - x : x); if (!c) continue; const n = (h2(a + x, b + y, 300) - .5) * 9, i = ((b + y) * SKW + a + x) * 4; for (let k = 0; k < 3; k++) im.data[i + k] = c[k] + n; im.data[i + 3] = 255; } });
  const skin = (x, y) => mx(C('#f4c593'), C('#dca06c'), h2(x, y, 301) * .2 + clamp((y - 12) * .09, 0, .3)), strand = (x, y) => mx(C('#40260f'), C('#83552b'), clamp(h2(x, 1, 302) * .55 + h2(x, y >> 1, 303) * .45 - (y > 9 ? .15 : 0), 0, 1));
  const FR = [7, 6, 5, 5, 4, 3, 3, 4, 5, 6, 6, 5, 4, 4, 5, 7], eye = x => (x > 1 && x < 6) || (x > 9 && x < 14);
  paint('head', (f, x, y, q) => {
    if (f === 2) return strand(x, y); if (f === 3) return mx(skin(x, y), C('#a56b42'), .45); if (f === 4) return y < 13 ? strand(x, y) : skin(x, y);
    if (f === 5) { if (y < FR[x] || ((x === 0 || x === 15) && y < 9)) return strand(x, y); if (y === 6 && eye(x)) return C('#5a3818'); if (y > 6 && y < 10 && eye(x)) return C('#fbfbff'); if ((y === 10 || y === 11) && (x === 7 || x === 8)) return C(y === 11 ? '#cf8f60' : '#e3a877'); if (y === 13 && x > 5 && x < 10) return C('#9a4a3c'); if (y === 12 && (x === 5 || x === 10)) return C('#b5654e'); if (y === 11 && ((x > 0 && x < 4) || (x > 11 && x < 15))) return mx(skin(x, y), C('#ee7f6c'), .4); return skin(x, y); }
    if (y < 6 || (q > 8 && y < 13) || (q < 2 && y < 9)) return strand(x, y); if (q > 5 && q < 9 && y > 6 && y < 11) return C(q === 7 && y > 7 && y < 10 ? '#c98a5c' : '#e8b07e'); return skin(x, y);
  });
  paint('hair', (f, x, y, q) => { const j = h2(x, f, 304) * 2.4 | 0; if (f === 3) return null; const lim = f === 2 ? 99 : f === 5 ? FR[x] - 1 : f === 4 ? 11 + j : q < 3 ? 6 + j : q < 9 ? 4 + (j >> 1) : 9 + j; return y < lim ? mx(strand(x, y), C('#a8743f'), y === 0 || f === 2 ? .18 : 0) : null; });
  const red = (x, y) => mx(C('#c23c2a'), C('#ee6a50'), clamp(tn(x, y, 3, 305) * .6 + h2(x, y, 306) * .22 + .08, 0, 1)), deep = (x, y) => mx(red(x, y), C('#7d1f1a'), .5), jean = (x, y) => mx(C('#28366c'), C('#4d62aa'), clamp(h2(x, y, 307) * .4 + tn(x, y, 4, 308) * .55, 0, 1));
  const CEE = ['.####.', '######', '##..##', '##....', '##....', '##....', '##..##', '######', '.####.'];
  paint('body', (f, x, y) => {
    if (f === 2) return deep(x, y); if (f === 3) return jean(x, y); if (y > 21) return C(y === 22 ? '#8e281f' : '#a63526');
    if (f === 5) { if (y < 2 && x > 5 && x < 10) return mx(skin(x, 14), C('#a56b42'), .3); if (y < 4 && x > 2 && x < 13 && Math.abs(x - 7.5) > y * .8 - 1) return deep(x, y); if ((x === 5 || x === 10) && y > 3 && y < 9) return C(y === 8 ? '#f5bd3f' : '#f5ead6'); const w = 3 + (y - 13) * .55; if (y > 12 && y < 20 && Math.abs(x - 7.5) < w + 1) return Math.abs(x - 7.5) > w - .2 || y === 13 || y === 19 ? C('#8f2a20') : mx(red(x, y), C('#8f2a20'), .22); }
    if (f === 4) { const r = ((x - 7.5) / 6.6) ** 2 + (y / 7.5) ** 2; if (r < 1) return r > .72 ? C('#8f2a20') : deep(x, y); const u = CEE[y - 10]; if (u && u[x - 5] === '#') return mx(C('#ffd75a'), C('#e79f22'), (y - 10) / 9); }
    return red(x, y);
  });
  paint('arm', (f, x, y) => { if (f === 2) return red(x, y); if (f === 3) return mx(skin(x, y), C('#a56b42'), x % 2 * .3); if (y > 18) return y > 21 && x % 2 ? mx(skin(x, y), C('#b9794c'), .55) : skin(x, y - 12); if (y > 15) return C(y === 16 ? '#8e281f' : '#a63526'); if (y === 6 || y === 7 || y === 9) return C('#f5ead6'); return red(x, y); });
  paint('leg', (f, x, y) => { if (f === 2) return jean(x, y); if (f === 3 || y > 22) return C('#ece6da'); if (y > 18) return f === 5 && y < 21 && x > 1 && x < 6 ? C((x + y) % 2 ? '#ece6da' : '#33333d') : y === 21 ? C('#c23c2a') : C('#2b2b34'); if (y > 16) return C(y === 17 ? '#93a6dc' : '#7f93cc'); if (f === 5 && y > 8 && y < 14 && x > 0 && x < 7) return x === 1 || x === 6 || y === 9 || y === 13 ? C((x + y) % 2 ? '#c9d3f2' : '#3b4c8a') : mx(jean(x, y), C('#8d9fd6'), .4); if ((f === 0 || f === 1) && x === 3) return C('#23305f'); return jean(x, y); });
  const steel = (x, y, k) => { const v = 176 + tn(x, y, 5, 309) * 50 + h2(x, y, 310) * 16; return [v * k, v * k, v * k]; };
  paint('helm', (f, x, y, q) => { if (f === 3) return null; if (f === 5) { const lim = x < 3 || x > 12 ? 12 : 5; return y < lim ? steel(x, y, y === lim - 1 || x === 3 || x === 12 ? .72 : Math.abs(x - 7.5) < 1 ? 1.22 : 1.05) : null; } if (f === 2) return steel(x, y, Math.abs(x - 7.5) < 1 ? 1.22 : 1.05); const lim = f === 4 ? 13 : 12; return y < lim ? steel(x, y, y === lim - 1 ? .7 : y === 5 ? .85 : 1) : null; });
  paint('plate', (f, x, y) => { if (f === 5 && y < 3 && x > 4 && x < 11) return null; if (y > 19) return null; const e = y === 19 || y === 12 || ((f === 5 || f === 4) && (x === 0 || x === 15)); return steel(x, y, e ? .7 : f === 5 && Math.abs(x - 7.5) < 1 ? 1.24 : y === 13 ? 1.2 : 1); });
  paint('pad', (f, x, y) => f === 3 || y > 9 ? null : steel(x, y, y === 9 || y === 5 ? .72 : y === 6 ? 1.2 : 1.04)); paint('boot', (f, x, y) => f === 2 || (f !== 3 && y < 14) ? null : steel(x, y, y === 14 ? 1.22 : y === 15 ? .72 : 1));
  paint('pupil', (f, x, y) => C(y ? '#3a78d6' : '#1c3f86')); paint('lid', (f, x, y) => C(y ? '#b97a4e' : '#e6b07d'));
  gl.bindTexture(gl.TEXTURE_2D, texS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
}
const WHITE = [255, 255, 255], ARM_T = { [I.IARMOR]: [255, 255, 255], [I.DARMOR]: [92, 246, 228] };
// one textured box; sizes in model units, g grows it on every side
function sbox(M, part, x0, y0, z0, x1, y1, z1, g = 0, tint = WHITE, k = PK) {
  x0 = (x0 - g) * k; y0 = (y0 - g) * k; z0 = (z0 - g) * k; x1 = (x1 + g) * k; y1 = (y1 + g) * k; z1 = (z1 + g) * k; const R = SK[part];
  for (let f = 0; f < 6; f++) {
    const c = FC[f], s = (f === 5 ? .94 : f === 4 ? .8 : c.s) * EL, r = R[f], cr = lerp(tint[0], 255, ER) * s, cg = lerp(tint[1], 80, ER) * s, cbl = lerp(tint[2], 70, ER) * s;
    for (let v = 0; v < 4; v++) { const a = v === 1 || v === 2 ? 1 : 0, b = v > 1 ? 1 : 0, X = c.o[0] + c.U[0] * a + c.V[0] * b ? x1 : x0, Y = c.o[1] + c.U[1] * a + c.V[1] * b ? y1 : y0, Z = c.o[2] + c.U[2] * a + c.V[2] * b ? z1 : z0; evx(M[0] * X + M[1] * Y + M[2] * Z + M[3], M[4] * X + M[5] * Y + M[6] * Z + M[7], M[8] * X + M[9] * Y + M[10] * Z + M[11], (r[0] + .02 + a * (r[2] - .04)) / SKW, (r[1] + .02 + (1 - b) * (r[3] - .04)) / SKH, cr, cg, cbl, 255); }
  }
}
// o: s leg swing, hy/hp head turn, lx/ly where the eyes look, sky/blk light for a held block
function drawChase(M, p, o, VP, fog, fr) {
  const at = p.armor && (ARM_T[p.armor.id] || WHITE), sn = p.sneak && !p.fly && !o.doll, id = p.held ? p.held.id : 0, it = id ? ITEM[id] : null, idle = Math.sin(T3 * 1.7) * .035, U = PK, s = o.s; ev = 0;
  const Tq = sn ? mMul(M, mMul(mT(0, 11.4 * U, 2 * U), mX(-.42))) : mMul(M, mT(0, 12 * U, 0));
  sbox(Tq, 'body', -4, 0, -2, 4, 12, 2, -.02); if (at) sbox(Tq, 'plate', -4, 0, -2, 4, 12, 2, .55, at);
  const N = mMul(Tq, mMul(mT(0, 12 * U, 0), mMul(mY(o.hy), mX(o.hp + (sn ? .42 : 0))))); sbox(N, 'head', -4, 0, -4, 4, 8, 4); sbox(N, 'hair', -4, 0, -4, 4, 8, 4, .45);
  const blink = T3 % 4.3 < .13; for (const e of [-2, 2]) { if (blink) sbox(N, 'lid', e - 1, 3, -4.1, e + 1, 4.5, -4.02); else sbox(N, 'pupil', e - .5 + o.lx * .5, 3.25 + o.ly * .25, -4.06, e + .5 + o.lx * .5, 4.25 + o.ly * .25, -4.01); }
  if (at) sbox(N, 'helm', -4, 0, -4, 4, 8, 4, .85, at);
  let H1 = null; for (const e of [-1, 1]) {
    let ax = -s * e * .9, az = e * (.05 + idle), ay = 0; if (e > 0) { if (id) ax = ax * .6 + .28; if (p.swing > 0) { ax = .45 + Math.sin(p.swing * Math.PI) * 1.35; ay = Math.sin(p.swing * Math.PI) * .35; } }
    if (p.bow > 0) { ax = Math.PI / 2 + p.pitch; az = 0; ay = e > 0 ? .1 : -.55; }
    const A = mMul(Tq, mMul(mT(e * 6 * U, 10 * U, 0), mMul(mY(ay), mMul(mZ(az), mX(ax))))); sbox(A, 'arm', -2, -10, -2, 2, 2, 2); if (at) sbox(A, 'pad', -2, -10, -2, 2, 2, 2, .5, at); if (e > 0) H1 = A;
    const B = mMul(M, mMul(mT(e * 2 * U, 12 * U, sn ? 2.5 * U : 0), mX(s * e))); sbox(B, 'leg', -2, -12, -2, 2, 0, 2); if (at) sbox(B, 'boot', -2, -12, -2, 2, 0, 2, .45, at);
  }
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texS); gl.activeTexture(gl.TEXTURE0); flushE(VP, fog, fr, 2);
  if (id && isCube(id)) { wHd.v = 0; box(wHd, -.13, -.13, -.13, .13, .13, .13, FACE[id], o.sky, o.blk, 0, 1, mMul(H1, mMul(mT(0, -10.5 * U, -2.6 * U), mY(.75)))); flushC(wHd, VP, fog, fr, .4, o.doll ? 1 : G.daylight); }
  else if (id) { const k = it.kind, z = k === 'tool' ? .8 : k === 'bow' ? .7 : .42; icon(mMul(H1, mMul(mT(0, -9.4 * U, k === 'tool' ? 0 : -1.5 * U), mMul(mY(Math.PI / 2), mMul(mZ(k === 'tool' ? -.75 : k === 'bow' ? -Math.PI / 4 : 0), k === 'tool' ? mT(.33 * z, .33 * z, 0) : mT(k === 'bow' ? -.05 : .06, 0, 0))))), id, z); flushE(VP, fog, fr); }
}
let bYaw = 0, dollY = 0, dollP = 0; const wrapA = a => a - Math.round(a / TAU) * TAU;
function playerInWorld(p, dt, VP, fog, fr) {
  const v = Math.hypot(p.vx, p.vz); let want = bYaw, d = wrapA(bYaw - p.yaw);
  if (v > .6) { let m = wrapA(Math.atan2(-p.vx, -p.vz) - p.yaw); if (Math.abs(m) > Math.PI / 2 + .2) m = wrapA(m + Math.PI); want = p.yaw + clamp(m, -.8, .8); } else if (p.swing > 0 || p.bow > 0) want = p.yaw; else if (Math.abs(d) > .7) want = p.yaw + Math.sign(d) * .7;
  bYaw += wrapA(want - bYaw) * Math.min(1, dt * 10);
  const X = F(p.x), Y = F(p.y + 1), Z = F(p.z); EL = Math.min(1, brightAt(p.x, p.y + 1, p.z)); ER = p.hurtT > 0 ? .5 : 0;
  drawChase(mMul(mT(p.x - camX, p.y - camY, p.z - camZ), mY(bYaw)), p, { s: Math.sin(p.anim) * .85 * clamp(v / 4, 0, 1), hy: clamp(wrapA(p.yaw - bYaw), -1.1, 1.1), hp: clamp(p.pitch, -1.3, 1.3), lx: 0, ly: 0, sky: Math.max(20, getL(X, Y, Z, 1) * 17), blk: Math.max(20, getL(X, Y, Z, 0) * 17) }, VP, fog, fr); ER = 0;
}
// live character in the inventory: head, body and eyes follow the mouse
function doll(dt) {
  const c2 = document.getElementById('charCv'), b = c2.getBoundingClientRect(); if (!b.width) return;
  const w = Math.min(cv.width, Math.round(b.width * 3)), h = Math.min(cv.height, Math.round(w * b.height / b.width)), W2 = Math.round(b.width * 2), H2 = Math.round(b.height * 2); if (c2.width !== W2 || c2.height !== H2) { c2.width = W2; c2.height = H2; }
  const dx = mouse.x - (b.left + b.width / 2), dy = mouse.y - (b.top + b.height * .28), k = Math.min(1, dt * 14); dollY = lerp(dollY, Math.atan(dx / 130), k); dollP = lerp(dollP, -Math.atan(dy / 150), k);
  gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(.1, .14, .25, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texI); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, texA);
  const VP = persp(.5, w / h, .1, 20), fog = [0, 0, 0], fr = [900, 1000], base = mMul(mT(0, 0, -4.55), mMul(mX(.14), mT(0, -.93, 0))), p = G.player; EL = 1; ER = p.hurtT > 0 ? .5 : 0;
  wHd.v = 0; box(wHd, -.62, -.5, -.62, .62, 0, .62, FACE[T.GRASS], 255, 0, 0, 1, mMul(base, mY(.5))); flushC(wHd, VP, fog, fr, .4, 1);
  drawChase(mMul(base, mY(Math.PI + dollY * .32)), p, { doll: true, s: 0, hy: dollY * .4, hp: dollP * .4, lx: -clamp(dollY * 1.2, -1, 1), ly: clamp(dollP * 1.2, -1, 1), sky: 255, blk: 0 }, VP, fog, fr); ER = 0;
  gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); const x = c2.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, cv.height - h, w, h, 0, 0, W2, H2);
}
function flushE(vp, fog, fr, unit = 1) { if (!ev) return; gl.useProgram(P_EN.p); gl.uniformMatrix4fv(P_EN.u.uVP, false, vp); gl.uniform3fv(P_EN.u.uFog, fog); gl.uniform2f(P_EN.u.uFogR, fr[0], fr[1]); gl.uniform1i(P_EN.u.uTex, unit); gl.bindVertexArray(dynE.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dynE.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(eb, 0, ev * 24), gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, ev / 4 * 6, gl.UNSIGNED_INT, 0); ev = 0; }
function flushC(w, vp, fog, fr, cut = .4, day = G.daylight, flash = 0) { if (!w.v) return; useCh(vp, fog, fr, cut, day, flash); gl.uniform3f(P_CH.u.uO, 0, 0, 0); gl.bindVertexArray(dynC.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dynC.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(w.buf, 0, w.v * 20), gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, w.v / 4 * 6, gl.UNSIGNED_INT, 0); w.v = 0; }
function useCh(vp, fog, fr, cut, day, flash) { const u = P_CH.u; gl.useProgram(P_CH.p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uFog, fog); gl.uniform2f(u.uFogR, fr[0], fr[1]); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uCut, cut); gl.uniform1f(u.uDay, day); gl.uniform1f(u.uFlash, flash); gl.uniform1f(u.uTime, T3); }
let T3 = 0, fovK = 1, eqT = 0, lastHeld = null, swayX = 0, swayY = 0, lyaw = 0, lpit = 0;
function resize() { const d = Math.min(window.devicePixelRatio || 1, TOUCH ? 1.5 : 2), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function render3(dt) {
  T3 += dt; resize(); if (invOpen) doll(dt); stream(STATE === 'paused' ? 3 : 5);
  const p = G.player, day = G.daylight, dk = clamp((day - .2) / .8, 0, 1); let ey = eye(p); p.eyeS = p.eyeS === undefined || Math.abs(p.eyeS - ey) > 1.2 ? ey : lerp(p.eyeS, ey, Math.min(1, dt * 22)); ey = p.eyeS;
  const bobA = p.onGround && !third ? clamp(Math.hypot(p.vx, p.vz) / 6, 0, 1) : 0; let yaw = p.yaw, pit = p.pitch, roll = Math.cos(p.bob * 1.5) * .0035 * bobA;
  if (!p.alive) { roll = Math.min(p.deathT * 1.6, 1.2) * .6; ey -= Math.min(p.deathT * 2, 1.2); } if (p.hurtT > 0) roll += p.hurtT * .18; if (G.shake > 0) { yaw += (Math.random() - .5) * G.shake * .05; pit += (Math.random() - .5) * G.shake * .05; }
  if (third === 2) { yaw += Math.PI; pit = -pit; }
  const d = dirOf(yaw, pit), rx = Math.cos(yaw), rz = -Math.sin(yaw); camX = p.x + rx * Math.sin(p.bob * 1.5) * .03 * bobA; camY = ey + Math.abs(Math.cos(p.bob * 1.5)) * .045 * bobA; camZ = p.z + rz * Math.sin(p.bob * 1.5) * .03 * bobA;
  if (third) { const h = ray(p.x, ey, p.z, -d[0], -d[1], -d[2], 4.2, true), t = (h ? h.t : 4.2) - .25; camX -= d[0] * t; camY -= d[1] * t; camZ -= d[2] * t; }
  fovK = lerp(fovK, (p.run ? 1.09 : 1) * (p.fly && p.run ? 1.06 : 1) * (1 - p.bow * .14) * (p.under ? .92 : 1), Math.min(1, dt * 8));
  const asp = cv.width / cv.height, fov = clamp((asp < 1 ? 1.4 : 1.22) * fovK, .5, 2), far = Math.max(120, (RD + 2) * 16), R = [rx, 0, rz], U = [Math.sin(pit) * Math.sin(yaw), Math.cos(pit), Math.sin(pit) * Math.cos(yaw)], cr = Math.cos(roll), sr = Math.sin(roll);
  const R2 = [R[0] * cr + U[0] * sr, U[1] * sr, R[2] * cr + U[2] * sr], U2 = [U[0] * cr - R[0] * sr, U[1] * cr, U[2] * cr - R[2] * sr];
  const view = new Float32Array([R2[0], U2[0], -d[0], 0, R2[1], U2[1], -d[1], 0, R2[2], U2[2], -d[2], 0, 0, 0, 0, 1]), VP = mul(persp(fov, asp, .06, far), view);
  // sky colours
  const tm = G.time, ang = tm < .56 ? tm / .56 * Math.PI : Math.PI + (tm - .56) / .44 * Math.PI, sun = [Math.cos(ang) * .96, Math.sin(ang), .28 * Math.cos(ang * .5)]; { const l = Math.hypot(...sun); sun[0] /= l; sun[1] /= l; sun[2] /= l; }
  const glow = clamp(1 - Math.abs(sun[1]) * 3.2, 0, 1);
  let top = mix3([.02, .03, .09], [.24, .5, .9], dk), hor = mix3([.05, .07, .16], [.66, .83, .97], dk); hor = mix3(hor, [.96, .62, .42], glow * .55 * Math.max(.35, dk)); top = mix3(top, [.36, .3, .56], glow * .4);
  let fog = hor, fr = [RD * 16 * .62, RD * 16 * .98]; if (p.under && !third) { fog = [.07 * day, .22 * day + .03, .45 * day + .06]; fr = [2, 24]; }
  gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(fog[0], fog[1], fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texI); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, texA);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  if (!p.under || third) { const u = P_SKY.u, t = Math.tan(fov / 2); gl.depthMask(false); gl.useProgram(P_SKY.p); gl.uniform3fv(u.uR, R2); gl.uniform3fv(u.uU, U2); gl.uniform3fv(u.uF, d); gl.uniform2f(u.uTan, t * asp, t); gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uTop, top); gl.uniform3fv(u.uHor, hor); gl.uniform3f(u.uCam, camX, camY, camZ); gl.uniform1f(u.uTime, T3); gl.uniform1f(u.uNight, 1 - dk); gl.uniform1f(u.uGlow, glow); gl.bindVertexArray(vaoSky); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); }
  // chunks
  const vis = [], pl4 = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const m = VP, q = [m[3] + a * m[0] + b * m[1], m[7] + a * m[4] + b * m[5], m[11] + a * m[8] + b * m[9], m[15] + a * m[12] + b * m[13]]; return q; });
  for (const c of W.chunks.values()) { if (!c.meshed) continue; const x = c.cx * 16 - camX, z = c.cz * 16 - camZ, dd = Math.hypot(x + 8, z + 8); if (dd > RD * 16 + 14) continue; let ok = true; for (const q of pl4) { if (q[0] * (q[0] > 0 ? x + 16 : x) + q[1] * (q[1] > 0 ? H - camY : -camY) + q[2] * (q[2] > 0 ? z + 16 : z) + q[3] < 0) { ok = false; break; } } if (ok) vis.push([c, x, z, dd]); }
  vis.sort((a, b) => a[3] - b[3]);
  useCh(VP, fog, fr, .4, day, 0);
  for (const [c, x, z] of vis) if (c.nop) { gl.uniform3f(P_CH.u.uO, x, -camY, z); gl.bindVertexArray(c.op.vao); gl.drawElements(gl.TRIANGLES, c.nop, gl.UNSIGNED_INT, 0); }
  // entities
  ev = 0; ER = 0; wDy.v = 0;
  for (const m of G.mobs) { EL = brightAt(m.x, m.y + .6, m.z); ER = m.hurtT > 0 ? .55 : 0; const s = Math.sin(m.anim) * .7 * clamp(Math.hypot(m.vx, m.vz) / 2, 0, 1), M = mMul(mT(m.x - camX, m.y - camY, m.z - camZ), mY(m.yaw)); shadow(m.x, m.y, m.z, m.r * 1.15); DRAW3[m.type](M, m, s); }
  ER = 0; if (third && p.alive) shadow(p.x, p.y, p.z, .4);
  for (const q of G.drops) { const M = mMul(mT(q.x - camX, q.y - camY + .16 + Math.sin(q.a * 1.6) * .05, q.z - camZ), mY(q.a)); const X = F(q.x), Y = F(q.y + .1), Z = F(q.z); shadow(q.x, q.y, q.z, .16); if (isCube(q.slot.id)) { const s = .13; box(wDy, -s, -s, -s, s, s, s, FACE[q.slot.id], getL(X, Y, Z, 1) * 17, getL(X, Y, Z, 0) * 17, 0, 1, M); if (q.slot.n > 1) box(wDy, -s + .07, -s + .09, -s + .06, s + .07, s + .09, s + .06, FACE[q.slot.id], getL(X, Y, Z, 1) * 17, getL(X, Y, Z, 0) * 17, 0, 1, M); } else { EL = Math.min(1, brightAt(q.x, q.y + .1, q.z) + .08); icon(M, q.slot.id, .42); } }
  for (const a of G.proj) { EL = brightAt(a.x, a.y, a.z); if (!a.stuck) { a.ry = Math.atan2(-a.vx, -a.vz); a.rx = Math.atan2(a.vy, Math.hypot(a.vx, a.vz)); } const M = mMul(mT(a.x - camX, a.y - camY, a.z - camZ), mMul(mY(a.ry || 0), mX(a.rx || 0))); cube(M, -.025, -.025, -.1, .025, .025, .5, a.mob ? '#e9e3b4' : '#8a5a2e'); cube(M, -.05, -.05, -.2, .05, .05, -.08, a.mob ? '#7fbf6a' : '#c3c8d0'); if (!a.mob) cube(M, -.06, -.01, .36, .06, .01, .52, '#ffffff'); }
  for (const a of G.parts) { EL = Math.min(1, brightAt(a.x, a.y, a.z) + .1); const s = a.size * (.4 + .6 * a.life / a.max); const M = mT(a.x - camX, a.y - camY, a.z - camZ), k = a.c; const g = EL; for (let f = 0; f < 6; f++) { if (f === 3) continue; const C = FC[f], h = C.s * g; for (let v = 0; v < 4; v++) { const u = v === 1 || v === 2 ? 1 : 0, w = v > 1 ? 1 : 0; evx(M[3] + (C.o[0] + C.U[0] * u + C.V[0] * w - .5) * s, M[7] + (C.o[1] + C.U[1] * u + C.V[1] * w - .5) * s, M[11] + (C.o[2] + C.U[2] * u + C.V[2] * w - .5) * s, WU, WVV, k[0] * h, k[1] * h, k[2] * h, 255); } } }
  flushC(wDy, VP, fog, fr);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); flushE(VP, fog, fr);
  if (third && p.alive) playerInWorld(p, dt, VP, fog, fr);
  // block selection & cracks
  if (aim && p.alive && STATE === 'playing' && !invOpen) {
    if (!aimM) { gl.useProgram(P_LN.p); gl.uniformMatrix4fv(P_LN.u.uVP, false, VP); gl.uniform3f(P_LN.u.uO, aim.x - camX, aim.y - camY, aim.z - camZ); gl.uniform4f(P_LN.u.uC, 1, 1, 1, .5 + .15 * Math.sin(T3 * 4)); gl.bindVertexArray(vaoCube); gl.drawArrays(gl.LINES, 0, 24); }
    if (p.mine.p > 0 && p.mine.x === aim.x && p.mine.y === aim.y && p.mine.z === aim.z) { const k = L['crack' + Math.min(4, p.mine.p * 5 | 0)], e = .004, x = aim.x - camX, y = aim.y - camY, z = aim.z - camZ; box(wDy, x - e, y - e, z - e, x + 1 + e, y + 1 + e, z + 1 + e, [k, k, k, k], 255, 255, 1); gl.depthMask(false); flushC(wDy, VP, fog, fr, .02, 1); gl.depthMask(true); }
  }
  // water
  useCh(VP, fog, fr, .02, day, 0); for (let i = vis.length - 1; i >= 0; i--) { const [c, x, z] = vis[i]; if (c.nwa) { gl.uniform3f(P_CH.u.uO, x, -camY, z); gl.bindVertexArray(c.wa.vao); gl.drawElements(gl.TRIANGLES, c.nwa, gl.UNSIGNED_INT, 0); } }
  // beacon beam
  { const b = W.beacon, bx = b.x + .5 - camX, bz = b.z + .5 - camZ, dist = Math.hypot(bx, bz); gl.depthMask(false); EL = 1; const lit = G.shards >= 3, s = lit ? .42 : .07 + G.shards * .07, y0 = b.y + 2 - camY; if (dist < 400) { const k = Math.min(1, RD * 13 / Math.max(1, dist)), M = mMul(mT(bx * k, 0, bz * k), mY(T3 * .6)); for (const [w, a] of [[s, lit ? 60 : 50], [s * .45, lit ? 110 : 90]]) cube(M, -w, y0, -w, w, y0 + 170, w, w === s ? '#7fe9ff' : '#ffffff', a, true); flushE(VP, fog, [900, 1000]); } gl.depthMask(true); }
  // first-person hand
  if (!third && p.alive) hand(p, dt, asp, fog, bobA);
  gl.bindVertexArray(null);
}
function shadow(x, y, z, r) { let k = 0, Y = F(y + .05); while (k < 5 && !S3[get(F(x), Y - 1, F(z))]) { Y--; k++; } if (k >= 5) return; const a = 90 * (1 - k / 5), X = x - camX, Q = Y - camY + .015, Z = z - camZ; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) evx(X + u * r, Q, Z + v * r, WU, WVV, 0, 0, 0, a); }
function hand(p, dt, asp, fog, bobA) {
  const id = p.held ? p.held.id : 0; if (id !== lastHeld) { lastHeld = id; eqT = 1; } eqT = Math.max(0, eqT - dt * 5);
  swayX = lerp(swayX, clamp((p.yaw - lyaw) * 1.2, -.12, .12), Math.min(1, dt * 12)); swayY = lerp(swayY, clamp((p.pitch - lpit) * 1.2, -.1, .1), Math.min(1, dt * 12)); lyaw = p.yaw; lpit = p.pitch;
  gl.clear(gl.DEPTH_BUFFER_BIT); const VP = persp(1.15, asp, .02, 10), sw = Math.sin(p.swing * Math.PI), sq = Math.sin(p.swing * p.swing * Math.PI), br = brightAt(p.x, eye(p), p.z), nx = asp < 1 ? .3 : .56;
  const bx = Math.sin(p.bob * 1.5) * .025 * bobA + swayX, by = -Math.abs(Math.cos(p.bob * 1.5)) * .03 * bobA - eqT * .5 - swayY + Math.sin(T3 * 1.4) * .004;
  const base = mMul(mT(nx + bx - sq * .32, -.4 + by + sw * .13, -.95 - sw * .12), mMul(mY(sq * .7), mX(-sw * .9))), X = F(p.x), Y = F(eye(p)), Z = F(p.z); ev = 0; EL = br; ER = p.hurtT > 0 ? .4 : 0; wHd.v = 0;
  if (id && isCube(id)) box(wHd, -.19, -.19, -.19, .19, .19, .19, FACE[id], Math.max(40, getL(X, Y, Z, 1) * 17), Math.max(30, getL(X, Y, Z, 0) * 17), 0, 1, mMul(base, mMul(mT(0, .05, 0), mMul(mX(.12), mY(.72)))));
  else if (id) { const bow = ITEM[id].kind === 'bow', M = mMul(base, bow ? mMul(mT(.06 - p.bow * .2, .06 + p.bow * .06, .02), mMul(mY(2.3 - p.bow * .1), mZ(Math.PI / 4 + .1))) : ITEM[id].kind === 'tool' ? mMul(mT(-.1, .19, 0), mMul(mY(Math.PI - .3), mMul(mX(-.1), mZ(.3)))) : mMul(mT(.02, .03, -.04), mY(-.25))); icon(M, id, ITEM[id].kind === 'tool' || bow ? .72 : .44); }
  if (!id || !isCube(id)) { const A = mMul(base, mMul(mT(.05, id ? -.13 : -.04, .05), mMul(mZ(.35), mMul(mX(-.95), mMul(mY(.25), mMul(mT(0, id ? .02 : .1, 0), mX(Math.PI)))))));   // hand end up
    flushE(VP, fog, [900, 1000]); sbox(A, 'arm', -.1, 0, -.1, .1, 1, .1, 0, WHITE, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texS); gl.activeTexture(gl.TEXTURE0); flushE(VP, fog, [900, 1000], 2); }
  flushC(wHd, VP, fog, [900, 1000]); flushE(VP, fog, [900, 1000]); ER = 0;
}

// ---------------------------------------------------------------------
//  HUD extras: crosshair, compass, status
// ---------------------------------------------------------------------
function goal() {
  if (G.creative) return ['Creative world', TOUCH ? 'Backpack has every block · double-tap ▲ to fly' : 'E: every block · Space twice: fly · T: commands'];
  const have = countItem(G.player.inv, I.SHARD); if (G.shards >= 3) return ['The Sky Beacon is lit!', 'Explore and build whatever you like'];
  if (have + G.shards >= 3) return ['Light the Sky Beacon!', 'Place your Star Shards in it — follow the arrow'];
  return [`Collect Star Shards (${have + G.shards}/3)`, G.player.inv.some(s => s && ITEM[s.id].tool === 'pick') ? 'Climb ruin towers and open the chest on top' : 'Start by gathering wood and crafting tools'];
}
let wpT = 0, wp = null;
function waypoint() {
  const p = G.player; if (T3 < wpT) return wp; wpT = T3 + 1; const b = { n: 'Sky Beacon', x: W.beacon.x + .5, z: W.beacon.z + .5, c: '#7fe9ff' };
  if (countItem(p.inv, I.SHARD) + G.shards >= 3 && G.shards < 3) return wp = b;
  let best = null, bd = 1e9; for (const t of towersNear(p.x, p.z, 2)) { if (W.chests.has(t.key) && !(W.chests.get(t.key) || []).some(s => s && s.id === I.SHARD)) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = t; } }
  return wp = G.shards < 3 && best ? { n: 'Ruin tower', x: best.x + .5, z: best.z + .5, c: '#ffd24a' } : b;
}
function hud3(c, u, cw, ch) {
  const p = G.player; if (p.under && !third) { c.fillStyle = 'rgba(30,90,180,.22)'; c.fillRect(0, 0, cw, ch); }
  if (p.alive && !invOpen && STATE === 'playing' && !chatOpen && !TOUCH && !locked() && !freeLook) { const t = 'Click to look around'; c.font = `600 ${17 * u}px ${FONT}`; const w = c.measureText(t).width + 40 * u; pill(c, cw / 2 - w / 2, ch * .6, w, 40 * u, 'rgba(15,20,38,.85)'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, cw / 2, ch * .6 + 21 * u); }
  if (p.alive && !invOpen && STATE === 'playing') {
    const x = cw / 2, y = ch / 2, hot = aimM; c.lineCap = 'round';
    for (const [w, col] of [[5, 'rgba(0,0,0,.35)'], [2.4, hot ? '#ff8f7a' : '#ffffff']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + a * 5, y + b * 5); c.lineTo(x + a * 10, y + b * 10); } c.stroke(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.fill(); c.lineCap = 'butt';
    if (p.bow > 0) { c.strokeStyle = '#ffd24a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 17, -Math.PI / 2, -Math.PI / 2 + TAU * p.bow); c.stroke(); }
    if (aimM) { const f = clamp(aimM.hp / aimM.d.hp, 0, 1), w = 74 * u; c.fillStyle = 'rgba(12,16,30,.7)'; rra(c, x - w / 2 - 3, y + 20 * u, w + 6, 11 * u, 5 * u); c.fill(); c.fillStyle = f > .5 ? '#6fdc7c' : f > .25 ? '#ffc94d' : '#ff6b5e'; rra(c, x - w / 2, y + 22.5 * u, Math.max(5, w * f), 6 * u, 3 * u); c.fill(); }
  }
}
function compass3(c, u, x, y) { // returns height
  const p = G.player, w = waypoint(); if (!w) return 0; const d = Math.hypot(w.x - p.x, w.z - p.z), txt = `${w.n}  ${Math.round(d)}m`; c.font = `600 ${13 * u}px ${FONT}`; const tw = c.measureText(txt).width + 52 * u, h = 30 * u;
  pill(c, x - tw / 2, y, tw, h, 'rgba(15,20,38,.72)', 'rgba(255,255,255,.12)'); const a = Math.atan2(-(w.x - p.x), -(w.z - p.z)) - p.yaw; c.save(); c.translate(x - tw / 2 + 20 * u, y + h / 2); c.rotate(-a); c.fillStyle = w.c; c.beginPath(); c.moveTo(0, -9 * u); c.lineTo(6.5 * u, 7 * u); c.lineTo(0, 3.5 * u); c.lineTo(-6.5 * u, 7 * u); c.closePath(); c.fill(); c.restore();
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(txt, x - tw / 2 + 36 * u, y + h / 2 + 1); return h;
}
const placeName = () => { const c = chunkAt(F(G.player.x), F(G.player.z)); return c ? KIND3[c.bio[(F(G.player.z) & 15) * 16 + (F(G.player.x) & 15)]] : ''; };

// ---------------------------------------------------------------------
//  Pointer lock
// ---------------------------------------------------------------------
let everLocked = false, freeLook = false;
const locked = () => document.pointerLockElement === canvas;
function lock() { if (TOUCH || locked() || !canvas.requestPointerLock) { if (!canvas.requestPointerLock) freeLook = true; return; } try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { if (!everLocked) freeLook = true; }); } catch (e) { freeLook = true; } }
function unlock() { if (locked()) document.exitPointerLock(); }
document.addEventListener('pointerlockerror', () => { if (!everLocked) freeLook = true; });
document.addEventListener('pointerlockchange', () => { if (locked()) { everLocked = true; freeLook = false; } else if (G && G.is3D && STATE === 'playing' && !invOpen && !chatOpen) pauseGame(); });
const wantLock = () => { if (TOUCH || locked()) return false; const free = freeLook; lock(); return !free; };
let sens = 1; try { sens = clamp(+localStorage.getItem('chasesCrafting.sens') || 1, .2, 3); } catch (e) { }
function look(dx, dy, k = .0023) { const p = G.player; if (!p || !p.alive) return; p.yaw -= dx * k * sens; p.pitch = clamp(p.pitch - dy * k * sens, -1.55, 1.55); }
addEventListener('mousemove', e => { if (G && G.is3D && STATE === 'playing' && !invOpen && !chatOpen && (locked() || freeLook)) look(clamp(e.movementX || 0, -300, 300), clamp(e.movementY || 0, -300, 300)); });

// ---------------------------------------------------------------------
//  Start / save
// ---------------------------------------------------------------------
function prime(r) { const p = G.player, cx = F(p.x) >> 4, cz = F(p.z) >> 4; for (const [a, b, d] of RING) if (d <= r + 1.5) ensure(cx + a, cz + b); for (const [a, b, d] of RING) if (d <= r) { const c = W.chunks.get(ck(cx + a, cz + b)); if (c.dirty && ready(c)) meshChunk(c); } }
function stop() { if (W) { for (const c of W.chunks.values()) freeChunk(c); W = null; lcx = 1e9; } cv.style.display = 'none'; unlock(); }
function start(meta, data) {
  stop(); W = { seed: meta.seed | 0, chunks: new Map(), edits: data ? data.edits : new Map(), chests: data ? data.chests : new Map(), towers: new Map(), beacon: { x: 0, y: 0, z: 0 }, spawn: null, villages: [], kind: '3d', biome: [], w: 1 };
  let bx = 8, bz = 8; for (let i = 0; i < 4000; i++) { const a = i * 2.4, r = Math.sqrt(i) * 9, x = Math.round(8 + Math.cos(a) * r), z = Math.round(8 + Math.sin(a) * r), c = column(x, z), h = c.h, b = c.b; if (h > SEA + 2 && h < 48 && (b === B_PLAINS || b === B_FOREST || b === B_BLOSSOM) && Math.abs(column(x + 8, z).h - h) < 3 && Math.abs(column(x - 5, z + 5).h - h) < 4) { bx = x; bz = z; break; } }
  W.beacon = { x: bx, z: bz, y: column(bx, bz).h }; const sz = bz + 9;
  W.spawn = { x: bx + .5, y: column(bx, sz).h + 1.05, z: sz + .5 };
  G = { is3D: true, creative: meta.mode === 'creative', seed: W.seed, world: W, dim: 'd3', mobs: [], drops: [], proj: [], parts: [], clouds: [], toasts: [], flow: [], flowT: 0, crystals: null, dragon: null, time: .1, dayCount: 1, daylight: 1, isNight: false, run: 0, toEnd: null, bossRun: 0, bossDone: null, shake: 0, spawnT: .5, stats: { kills: 0, mined: 0, crafted: 0, placed: 0 }, tut: {}, eyesPlaced: 0, shards: 0, party: 0, lastNightToast: -1, hurtFlash: 0 };
  G.player = new P3(W.spawn.x, W.spawn.y, W.spawn.z);
  if (data) { for (const k of ['time', 'dayCount', 'run', 'stats', 'tut', 'shards']) if (data[k] !== undefined) G[k] = data[k]; Object.assign(G.player, data.player, { peak: data.player.y, alive: true }); G.mobs = data.mobs.filter(m => M3[m[0]]).map(m => mob(...m)); G.drops = []; for (const d of data.drops || []) drop(d[0], d[1], d[2], d[3], 0, 0, 0); }
  else if (G.creative) [T.GRASS, T.COBBLE, T.PLANKS, T.LOG, T.GLASS, T.BRICK, T.LAMP, T.PLEAVES, T.TORCH].forEach((id, i) => { G.player.inv[i] = newSlot(id, 64); });
  third = 0; wpT = 0; aim = aimM = null; cv.style.display = 'block'; prime(2);
  if (!data) { const p = G.player; let y = H - 2; while (y > 1 && !S3[get(F(p.x), y, F(p.z))]) y--; if (y < 60) p.y = W.spawn.y = p.peak = y + 1.02; }
  STATE = 'playing'; lock();
  if (!data) setTimeout(() => { if (G && G.is3D && !G.tut.wood) toast(G.creative ? 'Creative world: build anything!' : TOUCH ? 'Drag to look around · hold on a tree to chop it' : 'Hold Left Click on a tree trunk to collect wood', '#9df07a', 7); }, 900);
}
function save() {
  const p = G.player, o = {}; for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'hp', 'food', 'inv', 'armor', 'sel', 'fly', 'air']) o[k] = p[k];
  if (!p.alive) Object.assign(o, W.spawn, { hp: 20, food: 20, air: 10, fly: false });
  return { edits: W.edits, chests: W.chests, time: G.time, dayCount: G.dayCount, run: G.run, stats: G.stats, tut: G.tut, shards: G.shards, player: o, mobs: G.mobs.filter(m => !m.d.hostile && !m.dead).map(m => [m.type, m.x, m.y, m.z, m.hp]), drops: G.drops.filter(d => !d.dead).map(d => [d.x, d.y, d.z, d.slot]) };
}
function near() { const p = G.player, st = { table: false, furnace: false }; for (let a = -4; a <= 4; a++) for (let b = -3; b <= 4; b++) for (let c = -4; c <= 4; c++) { const id = get(F(p.x) + a, F(p.y) + b, F(p.z) + c); if (id === T.TABLE) st.table = true; if (id === T.FURNACE) st.furnace = true; } return st; }
function key(code) {
  const p = G.player;
  if (code === 'Space' && G.creative) { const n = performance.now(); if (n - lastSpace < 280) { p.fly = !p.fly; p.vy = 0; lastSpace = 0; } else lastSpace = n; }
  if (code === 'KeyF' && G.creative) { p.fly = !p.fly; if (p.fly) { p.y += .05; p.vy = 2; p.onGround = false; } }
  if (code === 'KeyV') third = (third + 1) % 3;
}
// isometric block icon for the hotbar & inventory
const tileCv = {};
function tile(l) { if (tileCv[l]) return tileCv[l]; const c = document.createElement('canvas'); c.width = c.height = TS; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(layers[l]), TS, TS), 0, 0); return tileCv[l] = c; }
function isoIcon(id) {
  if (!FACE[id] || CROSS.has(id) || id === T.TORCH || id === T.LADDER) return null;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; const t = FACE[id], k = 1 / TS;
  const f = (l, a, b, cc, d, e, g, dk) => { x.setTransform(a * k, b * k, cc * k, d * k, e, g); x.drawImage(tile(l), 0, 0); if (dk) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(10,14,40,${dk})`; x.fillRect(0, 0, TS, TS); x.globalCompositeOperation = 'source-over'; } };
  f(t[0], 27, 13.5, -27, 13.5, 32, 3, 0); f(t[3], 27, 13.5, 0, 30, 5, 16.5, .16); f(t[1], 27, -13.5, 0, 30, 32, 30, .36); return c;
}
function tp(x, y, z) { const p = G.player; Object.assign(p, { x, y: clamp(y, 1, H + 20), z, vx: 0, vy: 0, vz: 0, noFall: true, peak: y, eyeS: undefined }); prime(1); let k = 0; while (hits(p.x, p.y, p.z, p.r, p.h) && k++ < H) p.y = F(p.y) + 1; }
function summon(t, n) { const p = G.player, d = dirOf(p.yaw, 0); for (let i = 0; i < n; i++) { const x = p.x + d[0] * 4 + (Math.random() - .5) * 2, z = p.z + d[2] * 4 + (Math.random() - .5) * 2; let y = p.y, k = 0; while (hits(x, y, z, M3[t].r, M3[t].h) && k++ < 30) y = F(y) + 1; G.mobs.push(mob(t, x, y, z)); } }
function locate(w) { const p = G.player; let r = null; if (w === 'beacon') r = { n: 'Sky Beacon', x: W.beacon.x, y: W.beacon.y + 2, z: W.beacon.z + 3 }; else for (const t of towersNear(p.x, p.z, 3)) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (!r || d < r.dd) r = { n: 'Ruin tower', x: t.x, y: t.y + 10, z: t.z + 1, dd: d }; } if (r) r.d = Math.round(Math.hypot(r.x - p.x, r.z - p.z)); return r; }
const command = { set(x, y, z, id) { if (!chunkAt(x, z) || y < 1 || y >= H) return false; if (get(x, y, z) === T.CHEST) W.chests.set(pk(x, y, z), null); setB(x, y, z, id); if (id === T.CHEST) W.chests.set(pk(x, y, z), new Array(27).fill(null)); if (!id) settle(x, y, z); return true; }, kill() { G.player.invul = 0; die3('your own command'); } };
return { tp, summon, locate, command, mobKinds: Object.keys(M3), isoIcon, wantLock, start, stop, save, update: update3, render: render3, respawn: respawn3, near, throwItem, hud: hud3, compass: compass3, goal, placeName, lock, unlock, look, key, aimMob: () => aimM, get rd() { return RD; }, set rd(v) { RD = clamp(v, 3, 12); try { localStorage.setItem('chasesCrafting.rd', RD); } catch (e) { } }, get sens() { return sens; }, set sens(v) { sens = clamp(v, .2, 3); try { localStorage.setItem('chasesCrafting.sens', sens); } catch (e) { } }, dbg: { tex: { LAYER, layers }, bench() { const t = performance.now(); let n = 0; for (let i = 0; i < 6; i++) { genChunk(400 + i, 9); n++; } const g = (performance.now() - t) / n, u = performance.now(); let k = 0; for (const c of W.chunks.values()) if (ready(c) && k < 10) { meshChunk(c); k++; } return [+g.toFixed(1), +((performance.now() - u) / k).toFixed(1)]; }, get W() { return W; }, get, setB, getL, ray, chunkAt, column, towersNear, mob, M3 } };
})();
