"use strict";
// =====================================================================
//  3D WORLDS — voxel engine: terrain, light, creatures, player, drawing.
//  Shares items, recipes, sound and saving with the rest of the game.
// =====================================================================
const GAME3D = (() => {
const H = 96, SEA = 34, HH = H * 256;
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) return null;
const { TS, LAYER: L, layers, FACE, GT } = ART3D, { BASE, DIRN, OPEN, PART, LIGHT3, FULL, SOFT, turnBox } = BLOCKS3;
const S3 = new Uint8Array(256), O3 = new Uint8Array(256);      // solid cube / fully opaque cube
for (let i = 1; i < 256; i++) { const b = BLOCK[i], cube = ['block', 'glass', 'leaf', 'trunk'].includes(b.shape); S3[i] = cube ? 1 : 0; O3[i] = b.shape === 'block' || b.shape === 'trunk' ? 1 : 0; }
for (let i = 1; i < 256; i++) if (BASE[i] === T.TABLE || BASE[i] === T.FURNACE) S3[i] = O3[i] = 1;
S3[T.FRAME] = O3[T.FRAME] = S3[T.FRAME_EYE] = O3[T.FRAME_EYE] = 0;   // a little lower than a whole block
const CROSS = new Set([T.WHEAT, T.WHEAT0, T.WHEAT0 + 1, T.WHEAT0 + 2, T.TALLGRASS, T.FLOWER_R, T.FLOWER_Y, T.DEADBUSH, T.ROOTS]);
const isChest = id => BASE[id] === T.CHEST, isFurn = id => BASE[id] === T.FURNACE, isDoor = id => BASE[id] === T.ODOOR || BASE[id] === T.SDOOR, isFence = id => id === T.FENCE || id === T.SFENCE || id === T.NFENCE;
// how the shaders treat a block (7 End portal, 8 lava, 9 fire and the Nether portal): 1 plant, 2 leaves, 3 glowing, 4 water, 5 icy, 6 fire in front
const KIND = new Uint8Array(256); for (const i of CROSS) KIND[i] = 1; for (const i of [T.LEAVES, T.SLEAVES, T.PLEAVES]) KIND[i] = 2; for (const i of [T.LAMP, T.TORCH, T.GLOW, T.SHROOM]) KIND[i] = 3; KIND[T.PORTAL] = 7; KIND[T.LAVA] = 8; KIND[T.FIRE] = KIND[T.NPORTAL] = 9; KIND[T.WATER] = 4; KIND[T.ICE] = 5; for (const i of [T.IRONB, T.GOLDB, T.DIAB]) KIND[i] = 5;
const KIND3 = ['Coast', 'Meadow', 'Forest', 'Snowfields', 'Desert', 'Highlands', 'Blossom Grove'];
const B_BLOSSOM = 6;

// ---------------------------------------------------------------------
//  Options (remembered between visits)
// ---------------------------------------------------------------------
const OPT = { rd: TOUCH ? 4 : 7, sens: 1, fov: 70, gfx: 'auto', bob: 1 };
try { Object.assign(OPT, JSON.parse(localStorage.getItem('chasesCrafting.opt3d') || '{}')); } catch (e) { }
let RD = clamp(OPT.rd | 0 || 7, 3, 12);
const saveOpt = () => { try { localStorage.setItem('chasesCrafting.opt3d', JSON.stringify(OPT)); } catch (e) { } };

// ---------------------------------------------------------------------
//  GL setup
// ---------------------------------------------------------------------
const HDR = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
function prog(vs, fs, attrs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); gl.deleteShader(o); }
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  gl.useProgram(p); for (const [k, i] of [['uSh', 3], ['uScene', 4], ['uDepth', 5], ['uBloom', 6]]) if (u[k]) gl.uniform1i(u[k], i);
  return { p, u, env: null };
}
// quality tier: 0 fast, 1 fancy, 2 shaders
let Q = -1, PR = {}, scale = 1;
function setTier(q) {
  if (!HDR) q = 0; if (q === Q) return;
  let next = null; try { next = {}; const src = SHADERS3D(q); for (const k in src) next[k] = prog(...src[k]); } catch (e) { console.warn('Graphics tier', q, 'is not available:', e.message); if (q > 0) return setTier(q - 1); throw e; }
  for (const k in PR) gl.deleteProgram(PR[k].p); PR = next; Q = q; freeTargets();
}

const texA = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, texA);
gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, TS, TS, layers.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
{ const row = TS * 4, flip = new Uint8Array(TS * row); layers.forEach((d, i) => { for (let y = 0; y < TS; y++) flip.set(d.subarray((TS - 1 - y) * row, (TS - y) * row), y * row); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TS, TS, 1, gl.RGBA, gl.UNSIGNED_BYTE, flip); }); }
gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 4);
gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
// item sheet: 16×16 cells of 16px, one per item id. Cell 254 is a soft grain, cell 255 is white.
const ISH = 256, ISV = 512, icv = document.createElement('canvas'); icv.width = ISH; icv.height = ISV;
{ const x = icv.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < 512; i++) { if (i === 254 || i === 255) continue; const f = i in ART3D.PULL ? ART3D.pulled(i) : ITEM[i] && ART3D.flat(i); if (f) x.drawImage(f, (i & 15) * 16, (i >> 4) * 16); } for (let i = 0; i < 256; i++) { const v = 206 + (hash2(i & 15, i >> 4, 3) * 32 | 0) + (hash2((i & 15) >> 1, i >> 5, 4) * 18 | 0); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(224 + (i & 15), 240 + (i >> 4), 1, 1); } x.fillStyle = '#fff'; x.fillRect(240, 240, 16, 16); icv.px = x.getImageData(0, 0, ISH, ISV).data; }
const texI = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texI); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, icv);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

const MAXQ = 40000, idx = new Uint32Array(MAXQ * 6);
for (let i = 0; i < MAXQ; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
const ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
function makeVAO(kind) {
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); for (let i = 0; i < (kind === 'ch' ? 3 : 4); i++) gl.enableVertexAttribArray(i);
  if (kind === 'ch') { gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 20, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 20, 16); }
  else { gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 28, 20); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, 24); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bindVertexArray(null); return { vao, vbo };
}
const vaoTri = (() => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return vao; })();

// ---------- off-screen pictures the shader tiers draw into ----------
const RT = {}; const SHN = () => Q > 1 ? 2048 : 1280;
function tex2(w, h, int, fmt, type, filter) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D ? gl.texStorage2D(gl.TEXTURE_2D, 1, int, w, h) : gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
function newTarget(w, h, depth, int = gl.RGBA16F) {
  const o = { w, h, f: gl.createFramebuffer(), t: null, d: null }; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f);
  if (int) { o.t = tex2(w, h, int, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); }
  if (depth) { o.d = tex2(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, depth === 'shadow' ? gl.LINEAR : gl.NEAREST); if (depth === 'shadow') { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.d, 0); }
  if (!int) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  o.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o;
}
function freeOne(o) { if (!o) return; gl.deleteFramebuffer(o.f); if (o.t) gl.deleteTexture(o.t); if (o.d) gl.deleteTexture(o.d); }
function freeTargets(keepShadow) { for (const k in RT) { if (keepShadow && (k === 'shadow' || k === 'still')) continue; if (Array.isArray(RT[k])) RT[k].forEach(freeOne); else if (RT[k] && RT[k].f) freeOne(RT[k]); delete RT[k]; } }
function needTargets(w, h) {
  if (!RT.shadow) { RT.shadow = newTarget(SHN(), SHN(), 'shadow', 0); RT.still = newTarget(SHN(), SHN(), 'shadow', 0); shAt = null; } if (RT.main && RT.main.w === w && RT.main.h === h) return true;
  freeTargets(true); RT.main = newTarget(w, h, true); RT.copy = newTarget(w, h, true); RT.ldr = newTarget(w, h, false, gl.RGBA8); if (Q > 1) RT.beams = newTarget(Math.max(1, w >> 1), Math.max(1, h >> 1)); RT.bloom = [];
  for (let i = 0, a = w >> 1, b = h >> 1; i < (Q > 1 ? 6 : 5) && a > 4 && b > 4; i++, a >>= 1, b >>= 1) RT.bloom.push(newTarget(a, b)); return RT.main.ok && RT.copy.ok && RT.shadow.ok;
}
const bindT = (unit, t, kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); };
function full(P, tex, px) { gl.useProgram(P.p); if (tex) { bindT(7, tex); gl.uniform1i(P.u.uTex, 7); } if (px) gl.uniform2f(P.u.uPx, px[0], px[1]); return P.u; }
const tri = () => { gl.bindVertexArray(vaoTri); gl.drawArrays(gl.TRIANGLES, 0, 3); };

// growable quad writer in chunk format: place, texture spot, layer, light, how to shade it
class CW {
  constructor(n) { this.cap = n; this.buf = new ArrayBuffer(n * 80); this.f = new Float32Array(this.buf); this.b = new Uint8Array(this.buf); this.v = 0; }
  need() { if (this.v / 4 + 2 > this.cap) { const o = this.b; this.cap *= 2; this.buf = new ArrayBuffer(this.cap * 80); this.f = new Float32Array(this.buf); this.b = new Uint8Array(this.buf); this.b.set(o); } }
  p(x, y, z, u, v, lay, s, k, ao, w, m) { const i = this.v * 5, j = this.v * 20; this.f[i] = x; this.f[i + 1] = y; this.f[i + 2] = z; const b = this.b; b[j + 12] = u; b[j + 13] = v; b[j + 14] = lay; b[j + 15] = m; b[j + 16] = s; b[j + 17] = k; b[j + 18] = ao; b[j + 19] = w; this.v++; }
}
const wOp = new CW(12000), wWa = new CW(4000), wDy = new CW(3000), wHd = new CW(64);

// ---------------------------------------------------------------------
//  World
// ---------------------------------------------------------------------
let W = null;        // { seed, chunks, edits, chests, towers, hub, portal, spawn }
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
  if (h > SEA + 1 && h < 74 && Math.hypot(x - W.hub.x, z - W.hub.z) > 34) t = { x, z, y: h, key: pk(x, h + 9, z) };
  W.towers.set(k, t); return t;
}
// ruin towers around a place. Worlds made before structures were added (gen 1) keep their old layout.
const towersNear = (x, z, r = 1) => { if (W.gen > 1) return STRUCT3.near('tower', x, z, r * 416 + 60).map(t => ({ x: t.x, z: t.z, y: t.y, key: STRUCT3.eyeChest(t) })); const a = [], rx = Math.floor(x / TREG), rz = Math.floor(z / TREG); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const t = towerAt(rx + i, rz + j); if (t) a.push(t); } return a; };

function genChunk(cx, cz) {
  if (END3.here(cx * 16)) return END3.chunk(cx, cz, W); if (NETHER3.here(cx * 16)) return NETHER3.chunk(cx, cz, W);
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
        if (beach) t = h < SEA - 5 && hash2(wx >> 2, wz >> 2, s + 8) < .4 ? T.GRAVEL : W.gen > 1 && h < SEA - 1 && fbm2(wx / 9, wz / 9, s + 12, 2) > .34 ? T.CLAY : T.SAND;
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
  const sh = W.portal, st = (W.gen > 1 ? STRUCT3.touching(X0, Z0) : []).concat(Math.abs(sh.x - X0 - 8) < 46 && Math.abs(sh.z - Z0 - 8) < 46 ? [sh] : []), tw = W.gen > 1 ? [] : towersNear(X0 + 8, Z0 + 8).filter(t => Math.abs(t.x - X0 - 8) < 20 && Math.abs(t.z - Z0 - 8) < 20), bc = W.hub;
  const busy = (x, z) => st.some(q => STRUCT3.covers(q, x, z)) || tw.some(t => Math.abs(t.x - x) < 7 && Math.abs(t.z - z) < 7) || (W.gen < 3 && Math.abs(bc.x - x) < 7 && Math.abs(bc.z - z) < 7);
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
    const h = hAt(x, z), bm = bAt(x, z), r = hash2(gx, gz, s + 203), q = hash2(gx, gz, s + 204); if (h <= SEA + 1 || h > 66 || busy(wx, wz) || (st.length && [[-3, -3], [3, -3], [-3, 3], [3, 3]].some(([a, b]) => busy(wx + a, wz + b)))) continue;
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
      for (let k = 1; k <= n; k++) put(wx, h + k, wz, pink && W.gen > 1 ? T.BLOG : T.TRUNK);
    }
  }
  // worlds from before the End keep the little square where you start
  const plat = (px, py, pz, r, mat) => { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { for (let y = py - 5; y < py; y++) put(px + dx, y, pz + dz, T.COBBLE, true); put(px + dx, py, pz + dz, mat(dx, dz)); for (let y = py + 1; y < py + 14; y++) put(px + dx, y, pz + dz, 0); } };
  if (W.gen < 3 && Math.abs(bc.x - X0 - 8) < 16 && Math.abs(bc.z - Z0 - 8) < 16) {
    plat(bc.x, bc.y, bc.z, 3, (dx, dz) => Math.max(Math.abs(dx), Math.abs(dz)) === 3 ? T.SANDSTONE : (dx + dz) & 1 ? T.BRICK : T.PLANKS);
    for (const [a, c] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { put(bc.x + a, bc.y + 1, bc.z + c, T.SANDSTONE); put(bc.x + a, bc.y + 2, bc.z + c, T.SANDSTONE); put(bc.x + a, bc.y + 3, bc.z + c, T.LAMP); }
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
      const R = mulberry32(hash2(t.x, t.z, s) * 1e9 | 0), sl = new Array(27).fill(null); sl[13] = newSlot(I.EYE, 1);
      W.chests.set(t.key, lootFill(R, sl, [[I.BREAD, 2, 4], [I.IRON, 2, 5], [I.APPLE, 1, 3, .7], [T.TORCH, 4, 10], [I.COAL, 2, 6, .6], [I.GOLD, 1, 4, .4], [I.DIAMOND, 1, 2, .3], [I.BOW, 1, 1, .5], [I.ARROW, 8, 18, .8], [I.ISWORD, 1, 1, .2], [I.IARMOR, 1, 1, .15], [I.GAPPLE, 1, 1, .25]]));
    }
  }
  if (st.length) { // structures, biggest first
    const inside = (x, z) => x >= X0 && x < X0 + 16 && z >= Z0 && z < Z0 + 16; for (const q of st) STRUCT3.build(q, { put, inside, chest(x, y, z, id, loot) { put(x, y, z, id); if (!inside(x, z)) return; const k = pk(x, y, z); if (!W.chests.has(k)) W.chests.set(k, STRUCT3.fill(loot, hash2(x, z, s + y) * 1e9 | 0)); } });
    for (const q of st) if (q.kind === 'village' && inside(q.x, q.z) && !W.seen.has(q.x + ',' + q.z)) { W.seen.add(q.x + ',' + q.z); for (const f of STRUCT3.folk(q)) W.guests.push(f); }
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
// boxes (in sixteenths) that a block really fills. Fences and panes reach out to their neighbours.
const joins = (id, n) => n && (S3[n] ? n !== T.LEAVES && n !== T.SLEAVES && n !== T.PLEAVES : isFence(id) ? isFence(n) || BASE[n] === T.GATE : n === T.PANE);
function boxesAt(id, x, y, z, look) {
  const b = PART[id]; if (!b) return null; if (!isFence(id) && id !== T.PANE) return b; const f = isFence(id), top = f ? (look ? 16 : 24) : 16, a = f ? 6 : 7, c = 16 - a, o = [[a, 0, a, c, top, c]], W1 = joins(id, get(x - 1, y, z)), E1 = joins(id, get(x + 1, y, z)), N1 = joins(id, get(x, y, z - 1)), S1 = joins(id, get(x, y, z + 1));
  if (W1 || E1) o.push([W1 ? 0 : a, 0, 7, E1 ? 16 : c, top, 9]); if (N1 || S1) o.push([7, 0, N1 ? 0 : a, 9, top, S1 ? 16 : c]); return o;
}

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
const DIM = 11;   // how much of that glow there is
function lightCell(x, y, z, sky) {     // recompute light after a block change
  if (sky && NETHER3.here(x)) { setL(x, y, z, 1, O3[get(x, y, z)] ? 0 : DIM); return; }
  const q = [x, y, z, getL(x, y, z, sky)], add = []; setL(x, y, z, sky, 0);
  for (let i = 0; i < q.length; i += 4) {
    const l = q[i + 3];
    for (let d = 0; d < 6; d++) {
      const nx = q[i] + DX[d], ny = q[i + 1] + DY[d], nz = q[i + 2] + DZ[d]; if (ny < 0 || ny >= H) continue; const nl = getL(nx, ny, nz, sky); if (!nl) continue;
      if (nl < l || (sky && d === 3 && l === 15 && nl === 15)) {
        setL(nx, ny, nz, sky, 0); q.push(nx, ny, nz, nl); const e = sky ? 0 : LIGHT3[get(nx, ny, nz)]; if (e) { setL(nx, ny, nz, sky, e); add.push(nx, ny, nz); }
      } else add.push(nx, ny, nz);
    }
  }
  const id = get(x, y, z);
  if (!sky && LIGHT3[id]) { setL(x, y, z, 0, LIGHT3[id]); add.push(x, y, z); }
  if (sky && y === H - 1 && !O3[id]) { setL(x, y, z, 1, 15); add.push(x, y, z); }
  spread(add, sky);
}
function lightChunk(c) {
  const X0 = c.cx * 16, Z0 = c.cz * 16, top = new Int16Array(256), qs = [], qb = [], hot = NETHER3.here(X0); let mx = 0; if (hot) for (let i = 0; i < HH; i++) c.l[i] = O3[c.b[i]] ? 0 : DIM << 4;
  if (!hot) for (let i = 0; i < 256; i++) {
    let y = H - 1, l = 15; while (y >= 0) { const id = c.b[y * 256 + i]; if (O3[id]) break; const a = attOf(id); if (a > 1) l -= a; if (l <= 0) break; if (l < 15 && a === 1) l--; if (l <= 0) break; c.l[y * 256 + i] = l << 4; y--; }
    top[i] = y + 1; mx = Math.max(mx, y + 1);
  }
  if (!hot) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const i = z * 16 + x; let t = top[i]; const e = x === 0 || z === 0 || x === 15 || z === 15;
    let hi = t; if (x > 0) hi = Math.max(hi, top[i - 1]); if (x < 15) hi = Math.max(hi, top[i + 1]); if (z > 0) hi = Math.max(hi, top[i - 16]); if (z < 15) hi = Math.max(hi, top[i + 16]); if (e) hi = Math.max(hi, t + 1);
    for (let y = t; y <= Math.min(H - 1, Math.max(hi, t + 8)); y++) qs.push(X0 + x, y, Z0 + z);
  }
  for (let i = 0; i < HH; i++) { const e = LIGHT3[c.b[i]]; if (e) { c.l[i] = (c.l[i] & 240) | e; if (c.b[i] === T.LAVA && c.b[i + 256] === T.LAVA) continue; qb.push(X0 + (i & 15), i >> 8, Z0 + (i >> 4 & 15)); } }
  // exchange with neighbours that are already lit
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = W.chunks.get(ck(c.cx + dx, c.cz + dz)); if (!n || !n.lit) continue;
    for (let k = 0; k < 16; k++) {
      const ax = dx ? (dx > 0 ? 15 : 0) : k, az = dz ? (dz > 0 ? 15 : 0) : k, bx = dx ? 15 - ax : k, bz = dz ? 15 - az : k;
      for (let y = 0; y < H; y++) {
        const A = c.l[y * 256 + az * 16 + ax], B = n.l[y * 256 + bz * 16 + bx]; if (A === B) continue;
        const sa = A >> 4, sb = B >> 4, ba = A & 15, bb = B & 15;
        if (hot) { /* the same everywhere */ } else if (sa > sb + 1) qs.push(X0 + ax, y, Z0 + az); else if (sb > sa + 1) qs.push(n.cx * 16 + bx, y, n.cz * 16 + bz);
        if (ba > bb + 1) qb.push(X0 + ax, y, Z0 + az); else if (bb > ba + 1) qb.push(n.cx * 16 + bx, y, n.cz * 16 + bz);
      }
    }
  }
  c.lit = true; spread(qs, 1); spread(qb, 0);
}
let mineNow = false;   // true while this player's own hands are at work
function setB(x, y, z, id) {
  if (y < 0 || y >= H) return; const c = chunkAt(x, z); if (!c) return; const i = y * 256 + (z & 15) * 16 + (x & 15), old = c.b[i]; if (old === id) return;
  if (SHARE.role) SHARE.block(x, y, z, old, id, mineNow); c.b[i] = id; const k = ck(c.cx, c.cz); let e = W.edits.get(k); if (!e) W.edits.set(k, e = new Map()); e.set(i, id);
  markD(c, x, z);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const n = chunkAt(x + a, z + b); if (n) n.urgent = true; }
  if (O3[old] !== O3[id] || attOf(old) !== attOf(id)) lightCell(x, y, z, 1);
  if (O3[old] !== O3[id] || LIGHT3[old] || LIGHT3[id] || attOf(old) !== attOf(id)) lightCell(x, y, z, 0);
}

// 3×4 placement matrices (row major)
const mMul = (A, B) => { const o = new Array(12); for (let r = 0; r < 3; r++) { const a = A[r * 4], b = A[r * 4 + 1], c = A[r * 4 + 2]; o[r * 4] = a * B[0] + b * B[4] + c * B[8]; o[r * 4 + 1] = a * B[1] + b * B[5] + c * B[9]; o[r * 4 + 2] = a * B[2] + b * B[6] + c * B[10]; o[r * 4 + 3] = a * B[3] + b * B[7] + c * B[11] + A[r * 4 + 3]; } return o; };
const mT = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z], mS = (a, b = a, c = a) => [a, 0, 0, 0, 0, b, 0, 0, 0, 0, c, 0];
const mX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }, mY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }, mZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };

// ---------- meshing ----------
const PS = 18, PL = 324, pb = new Uint8Array(PL * (H + 2)), pl = new Uint8Array(PL * (H + 2));
const FC = [ // origin, U, V, normal offset, shade
  { o: [1, 0, 1], U: [0, 0, -1], V: [0, 1, 0], n: [1, 0, 0], s: .80 }, { o: [0, 0, 0], U: [0, 0, 1], V: [0, 1, 0], n: [-1, 0, 0], s: .80 },
  { o: [0, 1, 1], U: [1, 0, 0], V: [0, 0, -1], n: [0, 1, 0], s: 1 }, { o: [0, 0, 0], U: [1, 0, 0], V: [0, 0, 1], n: [0, -1, 0], s: .55 },
  { o: [0, 0, 1], U: [1, 0, 0], V: [0, 1, 0], n: [0, 0, 1], s: .92 }, { o: [1, 0, 0], U: [-1, 0, 0], V: [0, 1, 0], n: [0, 0, -1], s: .70 }];
for (const f of FC) { const m = a => a[0] + a[2] * PS + a[1] * PL; f.dn = m(f.n); f.du = m(f.U); f.dv = m(f.V); }
const AOF = [.42, .62, .82, 1], FRONT = [4, 1, 5, 0], SIDEOF = [[0, 1, 2, 3, 4, 5], [5, 4, 2, 3, 0, 1], [1, 0, 2, 3, 5, 4], [4, 5, 2, 3, 1, 0]]; // which way a turned box really faces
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
    if (CROSS.has(id)) { wOp.need(); wOp.need(); cross(wOp, x, y, z, id === T.ROOTS && pb[i - PL] === T.WNYL ? L.wroots : FACE[id][1], sk, bl, c.cx * 16 + x, c.cz * 16 + z, id); continue; }
    if (id === T.TORCH) { // leans out from a wall when there is no floor under it
      let M = mT(x + .5, y, z + .5); if (!S3[pb[i - PL]]) { const t = .38; if (S3[pb[i + 1]]) M = mMul(mT(x + 1.02, y + .2, z + .5), mZ(t)); else if (S3[pb[i - 1]]) M = mMul(mT(x - .02, y + .2, z + .5), mZ(-t)); else if (S3[pb[i + PS]]) M = mMul(mT(x + .5, y + .2, z + 1.02), mX(-t)); else if (S3[pb[i - PS]]) M = mMul(mT(x + .5, y + .2, z - .02), mX(t)); }
      torch(wOp, M, sk); continue;
    }
    if (id === T.LADDER) {
      wOp.need(); const f = S3[pb[i - PS]] ? 4 : S3[pb[i + PS]] ? 5 : S3[pb[i - 1]] ? 0 : 1, C = FC[f], e = f === 4 ? [0, 0, -.94] : f === 5 ? [0, 0, .94] : f === 0 ? [-.94, 0, 0] : [.94, 0, 0];
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) wOp.p(x + C.o[0] + C.U[0] * a + e[0], y + b, z + C.o[2] + C.U[2] * a + e[2], a * 16, b * 16, L.ladder, sk, bl, 122, 0, f); continue;
    }
    if (isChest(id)) { if (c.skips && c.skips.has(i)) continue; box(wOp, -.4375, 0, -.4375, .4375, .875, .4375, FACE[id], sk, bl, { M: mMul(mT(x + .5, y, z + .5), mY(-DIRN[id] * Math.PI / 2)), dir: DIRN[id] }); continue; }
    if (id === T.BEDROLL) { box(wOp, x + .03, y, z, x + .97, y + .3125, z + 1, [L.bedtop, L.bedside, L.planks, L.bedend], sk, bl, { rise: 1 }); continue; }
    if (id === T.CACTUS) { box(wOp, x + .0625, y, z + .0625, x + .9375, y + 1, z + .9375, FACE[id], sk, bl); continue; }
    if (id === T.FIRE) { for (const [x0, z0, x1, z1, u] of [[.06, .12, .94, .12, .10], [.06, .88, .94, .88, -.10], [.12, .06, .12, .94, .10], [.88, .06, .88, .94, -.10], [.1, .1, .9, .9, 0], [.9, .1, .1, .9, 0]]) { wOp.need(); const ax = z0 === z1 ? 0 : x0 === x1 ? u : 0, az = z0 === z1 ? u : 0; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) wOp.p(x + (a ? x1 : x0) + (b ? ax * 1.5 : 0), y + b * 1.12, z + (a ? z1 : z0) + (b ? az * 1.5 : 0), a * 16, b * 16, L.flame0, sk, 255, 127, 0, 6 | 9 << 3); } continue; }
    if (id === T.NPORTAL) { const q = n => n === T.NPORTAL || n === T.OBSIDIAN, ew = q(pb[i + 1]) && q(pb[i - 1]); for (const d of [.40, .60]) { wOp.need(); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) ew ? wOp.p(x + a, y + b, z + d, a * 16, b * 16, L.nport0, sk, 255, 127, 0, 4 | 9 << 3) : wOp.p(x + d, y + b, z + a, a * 16, b * 16, L.nport0, sk, 255, 127, 0, 0 | 9 << 3); } continue; }
    if (id === T.PORTAL) { for (const f of [2, 3]) { wOp.need(); const C = FC[f]; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) wOp.p(x + C.o[0] + C.U[0] * a, y + .72, z + C.o[2] + C.U[2] * a + C.V[2] * b, a * 16, b * 16, FACE[id][0], sk, 255, 127, 0, f | 7 << 3); } continue; }
    if (PART[id] || id === T.CAMPFIRE) { odd(id, c.cx * 16 + x, y, c.cz * 16 + z, x, z, sk, bl); continue; }
    const wat = id === T.WATER, w = wat || id === T.ICE ? wWa : wOp, surf = (wat || id === T.LAVA) && pb[i + PL] !== id;
    let F4 = FACE[id]; if (id === T.GRASS) { const k = c.bio[z * 16 + x], q = GT[k] ? k : 1; F4 = [L['gtop' + q], pb[i + PL] === T.SNOW ? L.snowside : L['gside' + q], L.dirt, 0]; }
    for (let f = 0; f < 6; f++) {
      const C = FC[f], ni = i + C.dn, nb = pb[ni]; if (O3[nb]) continue; if (nb === id && id !== T.LEAVES && id !== T.SLEAVES && id !== T.PLEAVES) continue; if (wat && nb && S3[nb] && f !== 2) continue;
      if (y === 0 && f === 3) continue;
      w.need();
      const fr = isFurn(id) && f === FRONT[DIRN[id]], kd = KIND[id] || (fr && OPEN[id] ? 6 : 0), lay = f === 2 ? F4[0] : f === 3 ? F4[2] : fr ? F4[3] : F4[1];
      const s0 = [0, 0, 0, 0], k0 = [0, 0, 0, 0], a0 = [0, 0, 0, 0];
      for (let v = 0; v < 4; v++) {
        const su = v === 1 || v === 2 ? C.du : -C.du, sv = v > 1 ? C.dv : -C.dv, i1 = ni + su, i2 = ni + sv, i3 = ni + su + sv, o1 = O3[pb[i1]], o2 = O3[pb[i2]], o3 = O3[pb[i3]];
        const ao = o1 && o2 ? 0 : 3 - o1 - o2 - o3; let ls = pl[ni] >> 4, lb = pl[ni] & 15, n = 1;
        if (!o1) { ls += pl[i1] >> 4; lb += pl[i1] & 15; n++; } if (!o2) { ls += pl[i2] >> 4; lb += pl[i2] & 15; n++; } if (!o3 && !(o1 && o2)) { ls += pl[i3] >> 4; lb += pl[i3] & 15; n++; }
        s0[v] = ls / n * 17; k0[v] = lb / n * 17; a0[v] = (wat ? 1 : AOF[ao]) * 127;
      }
      if (kd === 3) for (let v = 0; v < 4; v++) { k0[v] = 255; a0[v] = 127; }
      const st = a0[0] + a0[2] < a0[1] + a0[3] ? 1 : 0;
      for (let q = 0; q < 4; q++) {
        const v = (q + st) & 3, a = v === 1 || v === 2 ? 1 : 0, b = v > 1 ? 1 : 0, py = y + C.o[1] + C.U[1] * a + C.V[1] * b, drop = surf && py > y + .5;
        w.p(x + C.o[0] + C.U[0] * a + C.V[0] * b, drop ? py - .1 : py, z + C.o[2] + C.U[2] * a + C.V[2] * b, a * 16, b * 16, lay, s0[v], k0[v], a0[v], drop ? 1 : 0, f | kd << 3);
      }
    }
  }
  upload(c, 'op', wOp); upload(c, 'wa', wWa); c.dirty = false; c.urgent = false; if (!c.meshed) { c.meshed = true; c.born = T3; }
}
function upload(c, k, w) { const n = w.v / 4 * 6; c['n' + k] = n; if (!n) return; if (!c[k]) c[k] = makeVAO('ch'); gl.bindBuffer(gl.ARRAY_BUFFER, c[k].vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(w.buf, 0, w.v * 20), gl.STATIC_DRAW); }
function cross(w, x, y, z, lay, s, b, wx, wz, id) {
  const j = id === T.WHEAT ? 0 : .22, jx = (hash2(wx, wz, 5) - .5) * j, jz = (hash2(wx, wz, 6) - .5) * j, hh = id === T.TALLGRASS ? .8 + hash2(wx, wz, 7) * .3 : id === T.FLOWER_R || id === T.FLOWER_Y ? .9 : 1, a = .12, e = .88;
  for (const [x0, z0, x1, z1] of [[a, a, e, e], [e, a, a, e]]) { w.need(); w.p(x + x0 + jx, y, z + z0 + jz, 0, 0, lay, s, b, 122, 0, 14); w.p(x + x1 + jx, y, z + z1 + jz, 16, 0, lay, s, b, 122, 0, 14); w.p(x + x1 + jx, y + hh, z + z1 + jz, 16, 16, lay, s, b, 122, 0, 14); w.p(x + x0 + jx, y + hh, z + z0 + jz, 0, 16, lay, s, b, 122, 0, 14); }
}
// a loose box of block faces. o: M placement, flat ignore corners, kind shading note, rise texture follows the height
function box(w, x0, y0, z0, x1, y1, z1, F4, s, b, o = {}) {
  const M = o.M, m = o.kind || 0, real = o.dir === undefined ? null : SIDEOF[o.dir];
  for (let f = 0; f < 6; f++) {
    w.need(); const C = FC[f], lay = f === 2 ? F4[0] : f === 3 ? F4[2] : f === 4 ? F4[3] : F4[1], vh = o.rise && f !== 2 && f !== 3 ? (y1 - y0) * 16 : 16;
    const lo = o.v0 && f !== 2 && f !== 3 ? o.v0 : 0, hi = o.v1 && f !== 2 && f !== 3 ? o.v1 - lo : vh;
    for (const [a, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      let X = C.o[0] + C.U[0] * a + C.V[0] * v ? x1 : x0, Y = C.o[1] + C.U[1] * a + C.V[1] * v ? y1 : y0, Z = C.o[2] + C.U[2] * a + C.V[2] * v ? z1 : z0;
      if (M) { const px = X, py = Y, pz = Z; X = M[0] * px + M[1] * py + M[2] * pz + M[3]; Y = M[4] * px + M[5] * py + M[6] * pz + M[7]; Z = M[8] * px + M[9] * py + M[10] * pz + M[11]; }
      w.p(X, Y, Z, a * 16, lo + v * hi, lay, s, b, 127, 0, (real ? real[f] : M ? 7 : f) | m << 3);
    }
  }
}
// one box of a partial block. Its picture is cut from the same place a full block would show, so patterns line up.
function piece(w, X, Y, Z, [a, b, c, d, e, f], F4, s, k, kind = 0, u0 = 0, v0 = 0) {
  for (let q = 0; q < 6; q++) {
    w.need(); const C = FC[q], lay = q === 2 ? F4[0] : q === 3 ? F4[2] : q === 4 ? F4[3] : F4[1]; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = C.o[0] + C.U[0] * i + C.V[0] * j ? d : a, y = C.o[1] + C.U[1] * i + C.V[1] * j ? e : b, z = C.o[2] + C.U[2] * i + C.V[2] * j ? f : c, u = q === 0 ? 16 - z : q === 1 ? z : q === 5 ? 16 - x : x, v = q === 2 ? 16 - z : q === 3 ? z : y; w.p(X + x / 16, Y + y / 16, Z + z / 16, clamp(u + u0, 0, 16), clamp(v + v0, 0, 16), lay, s, k, 127, 0, q | kind << 3); } }
}
function odd(id, wx, y, wz, x, z, s, k) {
  const b = BASE[id], F4 = FACE[id]; let F0 = F4;
  if (isDoor(id)) { const up = get(wx, y - 1, wz) && BASE[get(wx, y - 1, wz)] === b, n = b === T.ODOOR ? 'odoor' : 'sdoor', l = L[n + (up ? 1 : 0)]; piece(wOp, x, y, z, PART[id][0], [l, l, l, l], s, k); return; }
  if (id === T.LANTERN) { const hang = !get(wx, y - 1, wz) || !(S3[get(wx, y - 1, wz)] || PART[get(wx, y - 1, wz)]), h = hang ? 5 : 0; piece(wOp, x, y, z, [5, h, 5, 11, h + 9, 11], [L.lantop, L.lantern, L.lantop, L.lantern], s, 255, 3, 0, -h); if (hang) piece(wOp, x, y, z, [7, 14, 7, 9, 16, 9], [L.lantop, L.lantop, L.lantop, L.lantop], s, k); return; }
  if (id === T.CAMPFIRE) { const l = [L.logtop, L.log, L.log, L.log]; piece(wOp, x, y, z, [1, 0, 1, 5, 4, 15], l, s, k); piece(wOp, x, y, z, [11, 0, 1, 15, 4, 15], l, s, k); piece(wOp, x, y, z, [5, 0, 3, 11, 1, 13], [L.ember, L.ember, L.ember, L.ember], s, 255, 3); piece(wOp, x, y, z, [1, 3, 2, 15, 7, 6], l, s, k); piece(wOp, x, y, z, [1, 3, 10, 15, 7, 14], l, s, k); for (const [x0, z0, x1, z1] of [[.15, .15, .85, .85], [.85, .15, .15, .85]]) { wOp.need(); [[x0, z0, 0, 0], [x1, z1, 16, 0], [x1, z1, 16, 16], [x0, z0, 0, 16]].forEach(([a, c, u, v]) => wOp.p(x + a, y + .1 + v / 16, z + c, u, v, L.fire, s, 255, 127, 0, 6 | 3 << 3)); } return; }
  if (b === T.GATE) { const d = DIRN[id], o = OPEN[id], pt = q => piece(wOp, x, y, z, turnBox(q, d), F4, s, k); pt([0, 5, 7, 2, 16, 9]); pt([14, 5, 7, 16, 16, 9]); for (const h of [6, 12]) if (o) { pt([0, h, 9, 2, h + 3, 15]); pt([14, h, 9, 16, h + 3, 15]); } else pt([2, h, 7, 14, h + 3, 9]); if (o) { pt([0, 9, 13, 2, 12, 15]); pt([14, 9, 13, 16, 12, 15]); } else pt([6, 9, 7, 10, 12, 9]); return; }
  if (isFence(id)) { const bx = boxesAt(id, wx, y, wz, true); piece(wOp, x, y, z, bx[0], F4, s, k); for (const [a, , c, d, , f] of bx.slice(1)) for (const h of [6, 12]) piece(wOp, x, y, z, [a, h, c, d, h + 3, f], F4, s, k); return; }
  if (id === T.ROD) { piece(wOp, x, y, z, [5, 0, 5, 11, 2, 11], F4, s, k); piece(wOp, x, y, z, [7, 2, 7, 9, 16, 9], F4, s, 255, 3); return; }
  if (id === T.VINE || id === T.BLOOM) { const v = q => q === T.VINE || q === T.BLOOM, vf = FACE[T.VINE], up = v(get(wx, y + 1, wz)), dn = get(wx, y - 1, wz); if (id === T.BLOOM) { piece(wOp, x, y, z, [2, 2, 2, 14, 13, 14], F4, s, 255); piece(wOp, x, y, z, [1, 4, 4, 15, 11, 12], F4, s, k); piece(wOp, x, y, z, [4, 4, 1, 12, 11, 15], F4, s, k); if (dn) piece(wOp, x, y, z, [5, 0, 5, 11, 2, 11], vf, s, k); return; }
    piece(wOp, x, y, z, [4, 4, 4, 12, 12, 12], vf, s, k); if (up) piece(wOp, x, y, z, [5, 12, 5, 11, 16, 11], vf, s, k); if (v(dn) || S3[dn]) piece(wOp, x, y, z, [5, 0, 5, 11, 4, 11], vf, s, k); for (const [a, c, q] of [[1, 0, [12, 5, 5, 16, 11, 11]], [-1, 0, [0, 5, 5, 4, 11, 11]], [0, 1, [5, 5, 12, 11, 11, 16]], [0, -1, [5, 5, 0, 11, 11, 4]]]) if (v(get(wx + a, y, wz + c))) piece(wOp, x, y, z, q, vf, s, k); return; }
  if (id === T.FRAME_EYE) piece(wOp, x, y, z, [4, 13, 4, 12, 15, 12], [L.frameeye, L.frameeye, L.frameeye, L.frameeye], s, k);
  if (FULL[id]) F0 = FACE[FULL[id]]; for (const q of boxesAt(id, wx, y, wz, true)) piece(wOp, x, y, z, q, F0, s, k);
}
function torch(w, M, s) {
  const q = (x, y, z, u, v) => w.p(M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11], u, v, L.torch, s, 255, 127, 0, 7 | 3 << 3), r = .0625, h = .625;
  for (let f = 0; f < 6; f++) { if (f === 3) continue; w.need(); const C = FC[f]; for (const [a, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const X = C.o[0] + C.U[0] * a + C.V[0] * v ? r : -r, Y = C.o[1] + C.U[1] * a + C.V[1] * v ? h : 0, Z = C.o[2] + C.U[2] * a + C.V[2] * v ? r : -r; f === 2 ? q(X, Y, Z, 7 + a * 2, 8 + v * 2) : q(X, Y, Z, 7 + a * 2, v * 16); } }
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
  if (G.film) return; const away = SHARE.role === 'host' ? [...PLAYERS3.list].filter(o => o.seen).map(o => [F(o.x) >> 4, F(o.z) >> 4]) : []; if (away.length) { const t2 = performance.now(); for (const [ax, az] of away) for (const [a, b, d] of RING) { if (d > 4.5 || performance.now() - t2 > 3) break; ensure(ax + a, az + b); } }
  if (W.chunks.size > (RD * 2 + 8) ** 2 + away.length * 90) for (const [k, c] of W.chunks) if (Math.hypot(c.cx - cx, c.cz - cz) > RD + 4 && !away.some(q => Math.hypot(c.cx - q[0], c.cz - q[1]) < 7)) { freeChunk(c); W.chunks.delete(k); lcx = 1e9; }
}
const ready = c => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!W.chunks.has(ck(c.cx + a, c.cz + b))) return false; return true; };
let lastMesh = 0;
function freeChunk(c) { for (const k of ['op', 'wa']) if (c[k]) { gl.deleteBuffer(c[k].vbo); gl.deleteVertexArray(c[k].vao); } }

// ---------------------------------------------------------------------
//  Physics & raycast
// ---------------------------------------------------------------------
const TOPS = { y: 0 };
function hits(x, y, z, r, h) {
  for (let a = F(x - r); a <= F(x + r); a++) for (let b = F(z - r); b <= F(z + r); b++) for (let c = F(y) - 1; c <= F(y + h); c++) {
    if (c < 0 || c >= H) continue; const ch = chunkAt(a, b); if (!ch) return true; const id = ch.b[c * 256 + (b & 15) * 16 + (a & 15)]; if (!id) continue; if (S3[id] && !PART[id]) { if (c >= F(y)) { TOPS.y = c + 1; return true; } continue; }
    const P = PART[id] && boxesAt(id, a, c, b); if (!P) continue; for (const q of P) if (x + r > a + q[0] / 16 && x - r < a + q[3] / 16 && z + r > b + q[2] / 16 && z - r < b + q[5] / 16 && y + h > c + q[1] / 16 && y < c + q[4] / 16) { TOPS.y = c + q[4] / 16; return true; }
  } return false;
}
function move3(e, dt) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy), Math.abs(e.vz)) * dt / .35)), E = 1e-4; e.wall = false; const wasG = e.onGround; e.onGround = false; const bump = () => hits(e.x, e.y + E, e.z, e.r, e.h - 2 * E);
  for (let s = 0; s < n; s++) {
    for (const [ax, v] of [['x', e.vx], ['z', e.vz]]) {
      if (!v) continue; const o = e[ax]; e[ax] += v * dt / n;
      if (bump()) {
        const y0 = e.y, up = TOPS.y - e.y; if (wasG && e.step !== undefined && up > 0 && up < .62) { e.y = TOPS.y; if (!bump()) { e.onGround = true; continue; } e.y = y0; bump(); }   // walk up slabs and stairs
        const edge = v > 0 ? F(e[ax] + e.r) - e.r - E * 2 : F(e[ax] - e.r) + 1 + e.r + E * 2; e[ax] = Math.abs(edge - o) < .5 && (edge - o) * v >= 0 ? edge : o; if (bump()) e[ax] = o; e.wall = true;
      } else if (e.sneak && wasG && !hits(e.x, e.y - .55, e.z, e.r, .5)) e[ax] = o;
    }
    const y0 = e.y; e.y += e.vy * dt / n;
    if (bump()) { if (e.vy <= 0) { let t = TOPS.y; e.y = t; for (let k = 0; k < 4 && bump(); k++) e.y = t = Math.max(t, TOPS.y); if (e.y - y0 > .62) e.y = y0; e.onGround = true; } else e.y = y0; e.vy = 0; }
  }
}
function inBlock(e, pred) { for (let a = F(e.x - e.r + .05); a <= F(e.x + e.r - .05); a++) for (let b = F(e.z - e.r + .05); b <= F(e.z + e.r - .05); b++) for (let c = F(e.y + .05); c <= F(e.y + e.h - .1); c++) if (pred(get(a, c, b))) return true; return false; }
// first block along a line. Partial shapes only count where they really are.
function ray(ox, oy, oz, dx, dy, dz, max, solidOnly) {
  let x = F(ox), y = F(oy), z = F(oz); const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz), ix = Math.abs(1 / dx), iy = Math.abs(1 / dy), iz = Math.abs(1 / dz);
  let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * ix : 1e9, ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * iy : 1e9, tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * iz : 1e9, t = 0, n = [0, 0, 0];
  while (t <= max) {
    const id = get(x, y, z); if (id && id !== T.WATER) {
      const P = PART[id] && boxesAt(id, x, y, z, true); if (P) { let best = null; for (const q of BASE[id] === T.GATE && OPEN[id] ? [turnBox([0, 5, 9, 2, 16, 15], DIRN[id]), turnBox([14, 5, 9, 16, 16, 15], DIRN[id])] : P) { const h = boxHit(ox - x, oy - y, oz - z, dx, dy, dz, q); if (h && h.t <= max && (!best || h.t < best.t)) best = h; } if (best) return { x, y, z, id, n: best.n, t: best.t }; }
      else if (!solidOnly || S3[id]) return { x, y, z, id, n, t };
    }
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += ix; n = [-sx, 0, 0]; } else if (ty < tz) { y += sy; t = ty; ty += iy; n = [0, -sy, 0]; } else { z += sz; t = tz; tz += iz; n = [0, 0, -sz]; }
  }
  return null;
}
function boxHit(ox, oy, oz, dx, dy, dz, q) { let t0 = 0, t1 = 1e9, ax = -1, sg = 0; const o = [ox, oy, oz], d = [dx, dy, dz]; for (let i = 0; i < 3; i++) { const lo = q[i] / 16, hi = q[i + 3] / 16; if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) return null; continue; } let a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i], s = -1; if (a > b) { [a, b] = [b, a]; s = 1; } if (a > t0) { t0 = a; ax = i; sg = s; } t1 = Math.min(t1, b); if (t0 > t1) return null; } const n = [0, 0, 0]; if (ax >= 0) n[ax] = sg; return { t: t0, n }; }
const dirOf = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
const eye = p => p.y + (p.boat ? 1.0 : p.sneak ? 1.42 : 1.62);

// ---------------------------------------------------------------------
//  Creatures — all original to Chase's Crafting
// ---------------------------------------------------------------------
const M3 = {
  pig: { r: .45, h: .9, hp: 10, speed: 1.5, drops: [[I.RAW, 1, 2]] },
  cow: { r: .45, h: 1.4, hp: 12, speed: 1.4, drops: [[I.RAW, 1, 3], [I.LEATHER, 0, 2]] },
  sheep: { r: .45, h: 1.3, hp: 8, speed: 1.4, drops: [[I.RAW, 1, 2], [T.WOOL, 1, 2]] },
  settler: { r: .3, h: 1.9, hp: 20, speed: 1.2, home: true, drops: [] },
  chicken: { r: .2, h: .75, hp: 4, speed: 1.3, drops: [[I.RAW, 1, 1], [I.FEATHER, 0, 2]] },
  grubber: { r: .3, h: 1.9, hp: 20, speed: 2.7, dmg: 3, hostile: true, name: 'a Grubber', drops: [[T.DIRT, 0, 2], [I.STICK, 0, 2], [I.APPLE, 0, 1]] },
  thornback: { r: .45, h: 1.2, hp: 16, speed: 2.3, dmg: 2, hostile: true, name: 'a Thornback', drops: [[I.ARROW, 1, 4], [I.FLINT, 0, 1]] },
  skitter: { r: .5, h: .7, hp: 14, speed: 4.4, dmg: 2, hostile: true, name: 'a Skitter', drops: [[I.STRING, 1, 2]] },
  ender: { r: .3, h: 2.8, hp: 36, speed: 3, dmg: 5, hostile: true, calm: true, name: 'an Ender Walker', drops: [[I.EYE, 0, 1]] },
  dragon: { r: 2.3, h: 2.6, hp: 200, speed: 0, hostile: true, boss: true, own: true, name: 'the Ender Dragon', drops: [] },   // own: moved by js/end3d.js
  crystal: { r: .7, h: 1.8, hp: 1, speed: 0, own: true, drops: [] },
  zpig: { r: .32, h: 1.95, hp: 20, speed: 2.4, dmg: 5, hostile: true, pack: true, hot: true, name: 'a Zombie Piglin', drops: [[I.NUGGET, 0, 3], [I.GOLD, 0, 1]] },   // pack: hit one, and all of them come
  ashen: { r: .32, h: 2.35, hp: 24, speed: 2.7, dmg: 5, hostile: true, hot: true, name: 'an Ashen Guard', drops: [[I.COAL, 0, 2], [I.QUARTZ, 0, 1]] },
  blaze: { r: .34, h: 1.8, hp: 24, speed: 3, hostile: true, hot: true, ai: true, name: 'a Blaze', drops: [[I.BLAZEROD, 0, 1]] },   // ai: moved by js/nether3d.js
  ghast: { r: 2, h: 4, hp: 14, speed: 3, hostile: true, hot: true, ai: true, far: 100, name: 'a Ghast', drops: [[I.TEAR, 1, 1], [I.COAL, 0, 2]] },
  magma: { r: .62, h: 1.25, hp: 18, speed: 3, dmg: 4, hostile: true, hot: true, ai: true, big: true, name: 'a Magma Cube', drops: [[I.MCREAM, 0, 1]] },
  magmini: { r: .32, h: .64, hp: 5, speed: 3, dmg: 2, hostile: true, hot: true, ai: true, name: 'a small Magma Cube', drops: [] },
  fball: { r: .5, h: .9, hp: 1, speed: 0, hot: true, ai: true, far: 100, name: 'a fireball', drops: [] },
  boomcap: { r: .38, h: 1.45, hp: 16, speed: 2.5, hostile: true, name: 'a Boomcap', drops: [[I.COAL, 1, 2]] },
};
function mob(type, x, y, z, hp) { const d = M3[type]; return { type, d, x, y, z, r: d.r, h: d.h, vx: 0, vy: 0, vz: 0, yaw: Math.random() * TAU, hp: hp || d.hp, ai: Math.random() * 3, walk: false, cd: 0, hurtT: 0, flee: 0, fuse: 0, shoot: 2, anim: 0, gait: 0, dying: 0, onGround: false, burn: 0, step: 0 }; }
const turn = (a, b, k) => a + (((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;
// everybody in this world who can be seen, followed or hurt
const crew = () => { const a = [G.player]; for (const o of PLAYERS3.list) if (o.seen) a.push(o); return a; };
function nearest(x, y, z) { let best = G.player, bd = best.alive ? Math.hypot(best.x - x, best.y - y, best.z - z) : 1e8; if (SHARE.role) for (const o of PLAYERS3.list) { if (!o.seen || !o.alive) continue; const d = Math.hypot(o.x - x, o.y - y, o.z - z); if (d < bd) { bd = d; best = o; } } return best; }
const hurtAny = (p, dmg, cause, dx, dz) => p === G.player ? hurt3(dmg, cause, dx, dz) : SHARE.hurt(p, dmg, cause, dx, dz);
// sparks of a critical hit: little four-pointed stars that fly off and spin
function critFx(x, y, z, h) { for (let i = 0; i < 20; i++) { const a = Math.random() * TAU, q = 1.6 + Math.random() * 3.4; part3(x + Math.cos(a) * .3, y + h * (.35 + Math.random() * .6), z + Math.sin(a) * .3, Math.cos(a) * q, 1.2 + Math.random() * 2.6, Math.sin(a) * q, .45 + Math.random() * .4, .13 + Math.random() * .07, ['#fff6cf', '#ffe49a', '#e6c06a', '#ffffff'][i & 3], 7, { star: Math.random() * TAU, spin: (Math.random() - .5) * 9, glow: 1.1 }); } }
function hurtMob(m, dmg, dx, dz, kb = 7, by = 0) {
  if (m.dead || m.dying || m.hurtT > .12) return; if (SHARE.role === 'guest') { SHARE.tell({ t: 'atk', n: m.nid, dmg, dx, dz, kb }); m.hurtT = .35; puff(m.x, m.y + m.h * .6, m.z, 5, ['#ff5d5d', '#ffb0a0'], 3); sfx('cry', m.type); return; }
  if (m.d.own) { END3.hit(m, dmg, by); return; } if (m.type === 'fball') { NETHER3.hit(m, dmg, dx, dz, by); return; } if (m.d.calm) m.mad = 15; if (m.d.pack) for (const q of G.mobs) if (q.type === m.type && Math.hypot(q.x - m.x, q.z - m.z) < 26) { q.mad = 22; q.mind = 6; }
  const loud = nearMe(m.x, m.y, m.z); m.hp -= dmg; m.hurtT = .35; const l = Math.hypot(dx, dz) || 1; m.vx = dx / l * kb; m.vz = dz / l * kb; m.vy = 5.5; m.flee = m.d.hostile ? 0 : 5; m.fuse = Math.max(0, m.fuse - .4);
  puff(m.x, m.y + m.h * .6, m.z, 5, ['#ff5d5d', '#ffb0a0'], 3); if (by || kb !== 7 && kb !== 10) sfxAt(loud, 'thump');
  if (m.hp <= 0) { m.dying = .001; if (by) SHARE.to(by, { t: 'kill', k: m.type }); else { G.stats.kills++; if (m.d.hostile) GOALS3.on('kill', m.type); } for (const [id, a, b] of m.d.drops) { const n = a + (Math.random() * (b - a + 1) | 0); if (n > 0) drop(m.x, m.y + .5, m.z, newSlot(id, n)); } sfxAt(loud, 'cry', m.type + '!'); NETHER3.died(m); } else sfxAt(loud, 'cry', m.type);
}
// can this creature really see you? checks eye to head and to chest, so a wall means no
function sees(m, p) { const y = m.y + m.h * .8; for (const ty of [eye(p) - .1, p.y + .7]) { const dx = p.x - m.x, dy = ty - y, dz = p.z - m.z, l = Math.hypot(dx, dy, dz) || 1, a = dx / l || 1e-6, b = dy / l || 1e-6, c = dz / l || 1e-6; if (!ray(m.x, y, m.z, a, b, c, l, true)) return true; } return false; }
// Ender Walkers leave you alone until you look them in the eye. Then they come, in jumps through nowhere.
function glared(q, m) { const x = m.x - q.x, y = m.y + 2.5 - eye(q), z = m.z - q.z, l = Math.hypot(x, y, z); if (l > 30 || l < .1) return false; const d = dirOf(q.yaw, q.pitch); return (d[0] * x + d[1] * y + d[2] * z) / l > 1 - .012 / Math.max(.4, l * .12) && sees(m, q); }
function blink(m, p) { for (let i = 0; i < 10; i++) { const a = Math.random() * TAU, r = 2.5 + Math.random() * 4, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; for (let y = F(p.y) + 3; y > p.y - 5; y--) if (!hits(x, y + .01, z, m.r, m.h) && hits(x, y - .3, z, m.r, .2)) { const go = ['#d9a2ff', '#a45cff', '#6a2fb0']; puff(m.x, m.y + 1.3, m.z, 14, go, 3, 1); sfxAt(nearMe(m.x, m.y, m.z), 'blink'); Object.assign(m, { x, y: y + .01, z, ox: undefined, vx: 0, vy: 0, vz: 0 }); puff(x, y + 1.3, z, 14, go, 3, 1); return; } } }
function updateMob(m, dt) {
  if (m.d.own) { END3.update(m, dt); return; }
  if (m.dying) { m.dying += dt; m.hurtT = .2; m.vy = Math.max(-40, m.vy - 27 * dt); m.vx *= Math.pow(.02, dt); m.vz *= Math.pow(.02, dt); move3(m, dt); if (m.dying > .85) { m.dead = true; puff(m.x, m.y + .35, m.z, 16, ['#ffffff', '#dfe6f2', '#c1cadb'], 2.4, -1.5); sfx('pop'); } return; }
  if (m.d.ai) { NETHER3.update(m, dt); return; } if (!m.d.hot && m.hurtT <= 0 && inBlock(m, i => i === T.LAVA || i === T.FIRE)) hurtMob(m, 4, 0, 0, 0, 0);
  const p = nearest(m.x, m.y, m.z), d = m.d; m.cd -= dt; m.hurtT -= dt; m.flee -= dt; m.ai -= dt;
  const dx = p.x - m.x, dy = p.y - m.y, dz = p.z - m.z, dist = Math.hypot(dx, dz), D = Math.hypot(dist, dy);
  if (D > 90 && !d.home || m.y < -10 || (d.hostile && D > 60)) { m.dead = true; return; } if (D > 70 && d.home) return;
  if (!chunkAt(F(m.x), F(m.z))) return;
  if (d.calm) { m.mad = (m.mad || 0) - dt; if (m.mad <= 0 && !G.creative) for (const q of crew()) if (q.alive && glared(q, m)) { m.mad = 15; m.mind = 6; sfxAt(D, 'cry', 'ender!'); break; } if ((m.mad > 0 && D > 6 && Math.random() < dt * .5) || (m.hurtT > .2 && Math.random() < dt * 3)) blink(m, p); if (G.daylight > .75 && !END3.inside(m) && !NETHER3.inside(m) && getL(F(m.x), F(m.y + 1), F(m.z), 1) >= 14) { m.dead = true; puff(m.x, m.y + 1.3, m.z, 16, ['#d9a2ff', '#a45cff', '#6a2fb0'], 3, 1); return; } }
  if (d.pack) m.mad = (m.mad || 0) - dt; const wet = inBlock(m, i => i === T.WATER || i === T.LAVA), angry = d.hostile && (!(d.calm || d.pack) || m.mad > 0); let go = 0, sp = d.speed * ((d.calm || d.pack) && angry ? 1.75 : 1), jump = false, face = null;
  if (d.hostile) { m.look = (m.look || 0) - dt; if (m.look <= 0) { m.look = .2; m.seen = D < 26 && sees(m, p); if (m.seen) m.mind = 6; } m.mind = (m.mind || 0) - dt; }
  if (angry && p.alive && !G.creative && D < 26 && (m.seen || m.mind > 0)) {
    face = Math.atan2(-dx, -dz); go = 1;
    if (m.type === 'thornback') {
      go = dist < 6 ? -1 : dist > 11 ? 1 : 0; m.shoot -= dt;
      if (m.shoot <= 0 && D < 18) { const ey = m.y + .9, ty = p.y + 1.2, vx = dx, vy = ty - ey + dist * .09, vz = dz, l = Math.hypot(vx, vy, vz), hit = ray(m.x, ey, m.z, dx / D, (ty - ey) / D, dz / D, D - .5, true); if (!hit) { m.shoot = 1.8 + Math.random(); arrow({ x: m.x + vx / l * .6, y: ey, z: m.z + vz / l * .6, vx: vx / l * 17, vy: vy / l * 17, vz: vz / l * 17, dmg: 3, mob: true, t: 0 }); sfxAt(nearMe(m.x, m.y, m.z), 'bow'); } else { go = 1; m.shoot = .4; } }
    } else if (m.type === 'boomcap') {
      if (D < 2.8 && m.seen) { if (!m.fuse) sfxAt(D, 'fuse'); m.fuse += dt; go = 0; } else m.fuse = Math.max(0, m.fuse - dt * 1.4);
      if (m.fuse > 1.5) { m.dead = true; explode3(m.x, m.y + .6, m.z, 3, 'a Boomcap'); return; }
    } else {
      if (dist < .6) go = 0;
      if (m.type === 'skitter' && dist < 4 && m.onGround && Math.random() < dt * 1.3) { m.vy = 6.5; m.vx = dx / dist * 7; m.vz = dz / dist * 7; m.hurtT = Math.max(m.hurtT, .12); }
      if (m.cd <= 0 && m.seen && dist < m.r + p.r + .45 && Math.abs(dy) < 1.7) { m.cd = 1; hurtAny(p, d.dmg, d.name, dx, dz); }
    }
  } else if (m.flee > 0) { face = Math.atan2(dx, dz); go = 1; sp *= 2.2; }
  else { if (m.ai <= 0) { m.ai = 2 + Math.random() * 5; m.walk = Math.random() < (d.home ? .4 : .55); m.goal = d.home && m.hx !== undefined && Math.hypot(m.x - m.hx, m.z - m.hz) > 9 ? Math.atan2(m.x - m.hx, m.z - m.hz) + (Math.random() - .5) * .6 : Math.random() * TAU; } if (d.home && D < 3.2 && m.flee <= 0) { m.walk = false; face = Math.atan2(-dx, -dz); } if (m.walk) { go = 1; face = m.goal; sp *= .6; } }
  if (face !== null) m.yaw = turn(m.yaw, face, Math.min(1, dt * 8));
  if (m.hurtT <= 0) { const k = Math.min(1, dt * (m.onGround || wet ? 10 : 2.5)), s = go * sp * (wet ? .6 : 1); m.vx += (-Math.sin(m.yaw) * s - m.vx) * k; m.vz += (-Math.cos(m.yaw) * s - m.vz) * k; }
  // avoid walking off cliffs when idling
  if (!d.hostile && m.flee <= 0 && go && m.onGround) { const fx = F(m.x - Math.sin(m.yaw) * .9), fz = F(m.z - Math.cos(m.yaw) * .9); if (!solid(fx, F(m.y) - 1, fz) && !solid(fx, F(m.y) - 2, fz)) { m.goal += Math.PI; m.vx = m.vz = 0; } }
  if (m.wall && go && m.onGround) jump = true; if (jump) m.vy = 8.2;
  if (m.type === 'boomcap' && go && m.onGround && !jump) m.vy = 4;
  if (wet) { m.vy += (2.2 - m.vy) * Math.min(1, dt * 5); } else m.vy = Math.max(m.type === 'chicken' ? -2.2 : -40, m.vy - 27 * dt);
  move3(m, dt); if (m.type === 'skitter' && m.wall && go) m.vy = 4;
  { const near = D < (d.hostile ? 20 : 7) && p.alive && (!d.hostile || m.seen), a = near ? clamp(wrapA(Math.atan2(-dx, -dz) - m.yaw), -1, 1) : Math.sin(m.x * 3 + G.run * .7) * .35 * (Math.sin(G.run * .31 + m.z) > .2 ? 1 : 0), b = near ? clamp(Math.atan2(eye(p) - (m.y + m.h * .8), dist), -.5, .5) : 0, k = Math.min(1, dt * 6); m.hy = (m.hy || 0) + (a - (m.hy || 0)) * k; m.nod = (m.nod || 0) + (b - (m.nod || 0)) * k; }
  const spd = Math.hypot(m.vx, m.vz); m.anim += spd * dt * 3.2; m.gait += (clamp(spd / 2, 0, 1) - m.gait) * Math.min(1, dt * 9);
  if (d.hostile && !d.calm && !d.hot && G.daylight > .75 && !END3.inside(m) && !NETHER3.inside(m) && getL(F(m.x), F(m.y + 1), F(m.z), 1) >= 14) { m.burn += dt; if (Math.random() < dt * 14) part3(m.x + (Math.random() - .5) * .6, m.y + Math.random() * m.h, m.z + (Math.random() - .5) * .6, 0, 1.6, 0, .6, .1, Math.random() < .5 ? '#cbd5ff' : '#8c9bd6', -3); if (m.burn > 3) { m.dead = true; puff(m.x, m.y + m.h / 2, m.z, 14, ['#cbd5ff', '#8c9bd6'], 2, -2); } }
}
// villagers and animals that belong to a village move in once the ground there exists
function moveIn() { for (let i = W.guests.length - 1; i >= 0; i--) { const [t, x, z] = W.guests[i], c = chunkAt(F(x), F(z)); if (!c || !(c.meshed || (SHARE.role && c.lit))) continue; W.guests.splice(i, 1); let y = H - 2; while (y > 1 && !S3[get(F(x), y, F(z))]) y--; const m = mob(t, x, y + 1.01, z); m.hx = x; m.hz = z; G.mobs.push(m); } }
function spawn3(dt) {
  G.spawnT -= dt; if (G.spawnT > 0) return; G.spawnT = .8; const all = crew().filter(q => q.alive), p = all[Math.random() * all.length | 0]; if (!p) return; if (all.length > 1) G.spawnT = .8 / Math.min(4, all.length); let ho = 0, an = 0; for (const m of G.mobs) if (!m.d.home && Math.hypot(m.x - p.x, m.z - p.z) < 70) m.d.hostile ? ho++ : an++; if (G.mobs.length > 90) return;
  if (NETHER3.inside(p)) { NETHER3.spawn(p); return; }
  if (END3.inside(p)) { if (G.creative || G.mobs.filter(m => m.type === 'ender' && Math.hypot(m.x - p.x, m.z - p.z) < 70).length > 5) return; const a = Math.random() * TAU, r = 18 + Math.random() * 28, x = F(p.x + Math.cos(a) * r), z = F(p.z + Math.sin(a) * r), y = END3.ground(x, z), c = chunkAt(x, z); if (y && c && c.lit && S3[get(x, y - 1, z)] && !hits(x + .5, y + .01, z + .5, .3, 2.8)) G.mobs.push(mob('ender', x + .5, y + .01, z + .5)); return; }
  const night = G.daylight < .45, a = Math.random() * TAU, r = 26 + Math.random() * 22, x = F(p.x + Math.cos(a) * r), z = F(p.z + Math.sin(a) * r), c = chunkAt(x, z); if (!c || !c.lit) return;
  const seenAt = y => all.some(p => { const look = dirOf(p.yaw, p.pitch), dx = x + .5 - p.x, dy = y + 1 - eye(p), dz = z + .5 - p.z, l = Math.hypot(dx, dy, dz); return l < 24 || ((dx * look[0] + dy * look[1] + dz * look[2]) / l > .25 && !ray(p.x, eye(p), p.z, dx / l || 1e-6, dy / l || 1e-6, dz / l || 1e-6, l - 1, true)); });
  const free = y => !S3[get(x, y, z)] && get(x, y, z) !== T.WATER && !S3[get(x, y + 1, z)] && S3[get(x, y - 1, z)];
  if (an < 9 && Math.random() < .5) { let y = H - 2; while (y > 1 && !get(x, y, z)) y--; while (y > 1 && BLOCK[get(x, y, z)].rep && get(x, y, z) !== T.WATER) y--; const g = get(x, y, z); if ((g === T.GRASS || g === T.SNOWGRASS) && !seenAt(y + 1)) { const t = g === T.SNOWGRASS ? 'sheep' : ['pig', 'cow', 'sheep', 'chicken'][Math.random() * 4 | 0], n = 1 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) if (free(y + 1)) G.mobs.push(mob(t, x + .5 + Math.random() * .2, y + 1.01, z + .5 + Math.random() * .2)); } }
  if (G.creative || ho >= (night ? 9 : 5)) return;
  const surf = night && Math.random() < .7; let y;
  if (surf) { y = H - 2; while (y > 1 && !S3[get(x, y, z)]) y--; const g = get(x, y, z); if (g === T.LEAVES || g === T.PLEAVES || g === T.SLEAVES) return; y++; }
  else { y = F(p.y + (Math.random() - .5) * 24); let k = 0; while (k++ < 8 && !free(y)) y--; }
  if (y < 2 || y > H - 4 || !free(y) || seenAt(y)) return;
  if (getL(x, y, z, 0) > 3 || (!night && getL(x, y, z, 1) > 3)) return;
  const q = Math.random(); G.mobs.push(mob(surf && !get(x, y + 2, z) && Math.random() < .07 ? 'ender' : q < .36 ? 'grubber' : q < .6 ? 'thornback' : q < .82 ? 'skitter' : 'boomcap', x + .5, y + .01, z + .5));
}

// ---------- drops, projectiles, particles, explosions ----------
function drop(x, y, z, slot, vx = (Math.random() - .5) * 2.5, vy = 3 + Math.random() * 1.5, vz = (Math.random() - .5) * 2.5, delay = .4) {
  if (SHARE.role === 'guest') { SHARE.tell({ t: 'drop', s: slot, p: [x, y, z, vx, vy, vz], w: delay }); return; }
  for (const d of G.drops) if (!d.dead && d.slot.id === slot.id && !ITEM[slot.id].dur && Math.hypot(d.x - x, d.y - y, d.z - z) < 1 && d.slot.n + slot.n <= maxStack(slot.id)) { d.slot.n += slot.n; return; }
  G.drops.push({ x, y, z, r: .12, h: .25, vx, vy, vz, slot, age: 0, delay, onGround: false, a: Math.random() * TAU });
}
function throwItem(slot) { const p = G.player, d = dirOf(p.yaw, p.pitch); drop(p.x + d[0] * .4, eye(p) - .25, p.z + d[2] * .4, slot, d[0] * 6, d[1] * 6 + 1.5, d[2] * 6, 1.4); }
function updateDrop(d, dt) {
  d.age += dt; d.delay -= dt; d.a += dt * 1.8; const p = nearest(d.x, d.y, d.z), own = p === G.player, dx = p.x - d.x, dy = p.y + .8 - d.y, dz = p.z - d.z, l = Math.hypot(dx, dy, dz);
  if (d.delay <= 0 && p.alive && l < 2.2 && (own ? canFit(p, d.slot.id) : SHARE.fits(p, d.slot.id))) { if (l < .9) { if (own) { if (pickupDrop(d)) return; } else { SHARE.to(p.id, { t: 'give', s: d.slot }); d.dead = true; return; } } else { d.vx += dx / l * 45 * dt; d.vy += dy / l * 45 * dt; d.vz += dz / l * 45 * dt; } }
  const NS = [T.DEBRIS, T.NETHB]; if (inBlock(d, i => i === T.LAVA || i === T.FIRE)) { if (NS.includes(d.slot.id) || (d.slot.id >= I.NPICK && d.slot.id < I.NETHERSET + 4) || d.slot.id === I.SCRAP || d.slot.id === I.NINGOT) d.vy += (1.4 - d.vy) * dt * 6; else { d.dead = true; puff(d.x, d.y + .2, d.z, 6, ['#ff9a3c', '#5b5b66'], 1.5, -1); sfxAt(l, 'fizz'); return; } } else if (inBlock(d, i => i === T.WATER)) d.vy += (1.2 - d.vy) * dt * 6; else d.vy -= 22 * dt;
  move3(d, dt); const k = Math.pow(d.onGround ? .002 : .5, dt); d.vx *= k; d.vz *= k; if (d.age > 300 || d.y < -20) d.dead = true;
}
function part3(x, y, z, vx, vy, vz, life, size, color, grav = 16, more) { if (G.parts.length < 900) { const q = { x, y, z, ox: x, oy: y, oz: z, vx, vy, vz, life, max: life, size, c: colArr(color), grav }; if (more) Object.assign(q, more); G.parts.push(q); } }
const _ca = {}; function colArr(c) { if (_ca[c]) return _ca[c]; if (c[0] === '#') return _ca[c] = hexRgb(c.slice(0, 7)); return _ca[c] = c.match(/\d+/g).slice(0, 3).map(Number); }
function puff(x, y, z, n, cols, sp = 3, grav = 12) { for (let i = 0; i < n; i++) part3(x + (Math.random() - .5) * .5, y + (Math.random() - .5) * .6, z + (Math.random() - .5) * .5, (Math.random() - .5) * sp * 1.6, Math.random() * sp, (Math.random() - .5) * sp * 1.6, .4 + Math.random() * .5, .06 + Math.random() * .08, cols[i % cols.length], grav); }
const bitOf = (id, side = 1) => ({ lay: (FACE[id] || FACE[T.STONE])[side], u: Math.random() * 13 | 0, v: Math.random() * 13 | 0 });
function crumbs(x, y, z, id, n, side = 1) { for (let i = 0; i < n; i++) { const a = Math.random(), b = Math.random(), c = Math.random(), e = bitOf(id, side); if (CROSS.has(id)) { e.u = 5 + Math.random() * 3 | 0; e.v = Math.random() * 8 | 0; } part3(x + a, y + b, z + c, (a - .5) * 3.4, 1 + b * 3, (c - .5) * 3.4, .5 + Math.random() * .55, .1 + Math.random() * .08, '#ffffff', 18, e); } }
// a few chips flying off the face being hit
function chips(h, n) { const { x, y, z, n: q, id } = h; for (let i = 0; i < n; i++) { const a = Math.random(), b = Math.random(), px = q[0] ? (q[0] > 0 ? 1.04 : -.04) : a, py = q[1] ? (q[1] > 0 ? 1.04 : -.04) : q[0] ? a : b, pz = q[2] ? (q[2] > 0 ? 1.04 : -.04) : b; part3(x + px, y + py, z + pz, q[0] * 1.4 + (Math.random() - .5) * 1.6, 1.2 + Math.random() * 1.5 + q[1], q[2] * 1.4 + (Math.random() - .5) * 1.6, .4 + Math.random() * .35, .07 + Math.random() * .05, '#ffffff', 16, bitOf(id, q[1] > 0 ? 0 : 1)); } }
// soft dust ring where a block lands
function dust(x, y, z, id) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.random() * .5; part3(x + .5 + Math.cos(a) * .52, y + .05 + Math.random() * .1, z + .5 + Math.sin(a) * .52, Math.cos(a) * 1.1, .5 + Math.random() * .5, Math.sin(a) * 1.1, .3 + Math.random() * .2, .06, '#ffffff', 5, bitOf(id)); } }
function updateParts(dt) { const a = G.parts; for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; p.ox = p.x; p.oy = p.y; p.oz = p.z; p.life -= dt; if (p.life <= 0) { a[i] = a[a.length - 1]; a.pop(); continue; } if (p.sway) { p.vx += Math.sin(p.life * 3 + p.max * 40) * dt * 1.2; p.vz += Math.cos(p.life * 2.3 + p.max * 40) * dt; } p.vy -= p.grav * dt; p.x += p.vx * dt; p.z += p.vz * dt; const ny = p.y + p.vy * dt; if (p.grav > 0 && solid(F(p.x), F(ny), F(p.z))) { p.vy *= -.25; p.vx *= .7; p.vz *= .7; } else p.y = ny; } }
// an arrow flies: everyone sees it, the host decides what it hits
function arrow(a) { G.proj.push(a); SHARE.arrow(a); }
function updateProj(dt) {
  for (const a of G.proj) {
    a.t += dt; if (a.t > 12) a.dead = true; if (a.stuck) { if (!a.mob && a.t > .5 && !a.ghost) { const p = nearest(a.x, a.y, a.z); if (p.alive && Math.hypot(p.x - a.x, p.y + .9 - a.y, p.z - a.z) < 1.4) { if (p !== G.player) { if (SHARE.fits(p, I.ARROW)) { SHARE.to(p.id, { t: 'give', s: newSlot(I.ARROW, 1) }); a.dead = true; } } else if (addToSlots(p.inv, I.ARROW, 1, INV_ORDER) === 0) { a.dead = true; sfx('pickup'); } } } continue; }
    if (a.crit) part3(a.x, a.y, a.z, (Math.random() - .5) * .6, (Math.random() - .5) * .6, (Math.random() - .5) * .6, .4, .09, '#ffe49a', 2, { star: Math.random() * TAU, spin: 5, glow: .9 });
    if (a.fire) for (let i = 0; i < 3; i++) part3(a.x + (Math.random() - .5) * .5, a.y + (Math.random() - .5) * .5, a.z + (Math.random() - .5) * .5, 0, .2, 0, .6, .2, (a.fire > 1 ? ['#ffe58a', '#ff9a3c', '#ff5a1f'] : ['#d9a2ff', '#a45cff', '#ff9df5'])[i], -.2, { glow: 1.4 });
    const n = 4; if (!a.fire) a.vy -= 11 * dt;
    for (let s = 0; s < n && !a.dead && !a.stuck; s++) {
      a.x += a.vx * dt / n; a.y += a.vy * dt / n; a.z += a.vz * dt / n;
      if (a.fire && (a.y < 5 || solid(F(a.x), F(a.y), F(a.z)))) { if (!a.ghost && a.y > 5 && a.fire < 2) END3.burst(a); if (a.fire > 1) puff(a.x, a.y, a.z, 8, ['#ffe58a', '#ff9a3c', '#5b5b66'], 2, 2); a.dead = true; break; }
      if (solid(F(a.x), F(a.y), F(a.z))) { a.stuck = true; sfxAt(nearMe(a.x, a.y, a.z), 'thunk'); if (a.mob) a.t = 9; break; }
      const w = a.fire ? .6 : .12, inB = e => Math.abs(a.x - e.x) < e.r + w && Math.abs(a.z - e.z) < e.r + w && a.y > e.y - w && a.y < e.y + e.h + w;
      if (a.ghost) continue;
      for (const p of crew()) if (!a.dead && p.alive && (a.mob || (SHARE.role && (p.id || 0) !== a.by)) && inB(p)) { if (a.fire === 1) END3.burst(a); hurtAny(p, a.dmg, a.fire > 1 ? 'a Blaze' : a.fire ? 'dragon breath' : a.mob ? 'a Thornback' : 'an arrow from ' + SHARE.nameOf(a.by), a.vx, a.vz); a.dead = true; }
      if (!a.mob && !a.dead) for (const m of G.mobs) if (!m.dead && inB(m)) { m.hurtT = 0; if (a.crit) { critFx(m.x, m.y, m.z, m.h); sfxAt(nearMe(m.x, m.y, m.z), 'crit'); SHARE.crit(m); } hurtMob(m, a.dmg, a.vx, a.vz, 6, a.by); a.dead = true; break; }
    }
  }
  for (const a of G.proj) if (a.dead) SHARE.landed(a); G.proj = G.proj.filter(a => !a.dead);
}
function boomFx(x, y, z) { const d = nearMe(x, y, z); sfxAt(d * .6, 'explode'); if (d < 24) G.shake = Math.max(G.shake, .5 * (1 - d / 24)); puff(x, y, z, 50, ['#fff1a8', '#ffb347', '#8d8d96', '#5b5b66'], 9, 2); }
function explode3(x, y, z, r, cause, power = 15) {
  SHARE.boom(x, y, z); for (const p of crew()) { if (!p.alive) continue; const pd = Math.hypot(p.x - x, p.y + .9 - y, p.z - z); let open = 0; for (const ty of [.2, .9, 1.6]) { const dx = p.x - x, dy = p.y + ty - y, dz = p.z - z, l = Math.hypot(dx, dy, dz) || 1; if (!ray(x, y, z, dx / l || 1e-6, dy / l || 1e-6, dz / l || 1e-6, l, true)) open++; }   // walls shield you from the blast
  if (pd < r + 2.5 && open) hurtAny(p, Math.round(power * (1 - pd / (r + 2.5)) * open / 3) + 1, cause, p.x - x, p.z - z); }
  boomFx(x, y, z);
  for (let a = F(x - r); a <= x + r; a++) for (let b = F(y - r); b <= y + r; b++) for (let c = F(z - r); c <= z + r; c++) { const id = get(a, b, c), d = Math.hypot(a + .5 - x, b + .5 - y, c + .5 - z); if (!id || BLOCK[id].unb || id === T.OBSIDIAN || isChest(id) || isFurn(id) || d > r * (.75 + Math.random() * .3)) continue; setB(a, b, c, 0); if (Math.random() < .25) for (const dr of BLOCKS3.drops(id)) drop(a + .5, b + .5, c + .5, newSlot(dr[0], dr[1])); }

  for (const m of G.mobs) { const d = Math.hypot(m.x - x, m.y - y, m.z - z); if (d < r + 1.5) { m.hurtT = 0; hurtMob(m, 14 * (1 - d / (r + 2)), m.x - x, m.z - z, 9); } }
}

// ---------------------------------------------------------------------
//  Player
// ---------------------------------------------------------------------
class P3 {
  constructor(x, y, z) { Object.assign(this, { x, y, z, r: .3, h: 1.8, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: -.12, hp: 20, maxHp: 20, food: 20, alive: true, inv: new Array(36).fill(null), arm: [null, null, null, null], boat: null, sel: 0, invul: 2, atkCD: 0, swing: 0, mine: { x: 0, y: -1, z: 0, p: 0, snd: 0 }, bow: 0, eatCD: 0, placeCD: 0, regenT: 0, starveT: 0, air: 10, hurtT: 0, deathT: 0, fly: false, bob: 0, anim: 0, face: 1, peak: y, onGround: false, sneak: false, step: 0, actN: 0, actK: '', eat: 0 }); }
  get held() { return this.inv[this.sel]; }
  get cx() { return this.x; } get cy() { return this.y; }
  get guard() { let d = 0; for (const a of this.arm) if (a) d += ITEM[a.id].def; return Math.min(.8, d); }   // share of damage your armour takes
}
function hurt3(amount, cause, dx = 0, dz = 0) {
  const p = G.player; if (!p.alive || p.invul > 0 || amount <= 0 || (STATE !== 'playing' && !(SHARE.role && STATE === 'paused')) || G.creative) return;
  const dmg = Math.max(1, Math.round(amount * (1 - p.guard))); p.hp -= dmg; p.invul = .55; p.hurtT = .3; G.hurtFlash = .5; G.shake = Math.max(G.shake, .2);
  const l = Math.hypot(dx, dz); if (l) { p.vx += dx / l * 7; p.vz += dz / l * 7; p.vy = Math.max(p.vy, 4.5); } { const k = cause === 'a long fall' ? (dmg > 4 ? 'fallB' : 'fallS') : 'ouch'; sfx(k); SHARE.ouch(k); } if (p.hp <= 0) die3(cause);
}
function die3(cause) {
  const p = G.player; closeInventory(true); p.hp = 0; p.alive = false; p.deathT = 0; G.deathCause = cause; SHARE.died(cause); if (p.inv.some(Boolean) || p.arm.some(Boolean)) say(`Your things are at ${F(p.x)} ${F(p.y)} ${F(p.z)}. They stay there for 5 minutes.`, 'sys'); VOICE3.say('death');
  p.boat = null; for (let i = 0; i < 4; i++) if (p.arm[i]) { drop(p.x, p.y + .8, p.z, p.arm[i], (Math.random() - .5) * 6, 4, (Math.random() - .5) * 6, 1.5); p.arm[i] = null; }
  for (let i = 0; i < 36; i++) if (p.inv[i]) { drop(p.x, p.y + .8, p.z, p.inv[i], (Math.random() - .5) * 6, 4, (Math.random() - .5) * 6, 1.5); p.inv[i] = null; }
  puff(p.x, p.y + 1, p.z, 24, ['#ffffff', '#ff8a8a'], 4, -1); sfx('death'); STATE = 'dead'; unlock(); setTimeout(showGameOver, 1300);
}
function respawn3() { const p = G.player, s = W.spawn; Object.assign(p, { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, hp: 20, food: 20, alive: true, invul: 3, air: 10, peak: s.y, bow: 0, fly: false, glide: false, rocket: 0, burn: 0, gateT: 0, pitch: -.1 }); G.mobs = G.mobs.filter(m => !m.d.hostile || m.d.own); G.hurtFlash = 0; prime(2); }
// ---- elytra: you fall along the way you look, trading height for speed and back. Same feel as in the classic game,
// worked out for any frame rate (its numbers are blocks per twentieth of a second).
const winged = p => !!p.arm[1] && p.arm[1].id === I.ELYTRA && p.arm[1].d > 1;
function soar(p, dt) {
  const n = dt * 20, d = dirOf(p.yaw, p.pitch), h = Math.cos(p.pitch), up = Math.sin(p.pitch), cc = h * h; let x = p.vx / 20, y = p.vy / 20, z = p.vz / 20; const v = Math.hypot(x, z);
  y += (-.08 + cc * .06) * n; if (y < 0 && h > .01) { const t = y * -.1 * cc * n; x += d[0] * t / h; z += d[2] * t / h; y += t; }
  if (up > 0 && h > .01) { const t = v * up * .04 * n; x -= d[0] * t / h; z -= d[2] * t / h; y += t * 3.2; } if (h > .01) { x += (d[0] / h * v - x) * .1 * n; z += (d[2] / h * v - z) * .1 * n; }
  const k = Math.pow(.99, n); x *= k; z *= k; y *= Math.pow(.98, n);
  if (p.rocket > 0) { p.rocket -= dt; const q = 1 - Math.pow(.5, n); x += d[0] * .1 * n + (d[0] * 1.5 - x) * q; y += d[1] * .1 * n + (d[1] * 1.5 - y) * q; z += d[2] * .1 * n + (d[2] * 1.5 - z) * q; for (let i = 0; i < 3; i++) part3(p.x - d[0] * .8 + (Math.random() - .5) * .3, p.y + .8 - d[1] * .8, p.z - d[2] * .8 + (Math.random() - .5) * .3, -d[0] * 4 + Math.random() - .5, -d[1] * 4 + Math.random() - .5, -d[2] * 4 + Math.random() - .5, .5, .1, ['#ffe58a', '#ffab4a', '#ffffff'][i], 1, { glow: 1.6 }); }
  p.vx = x * 20; p.vy = y * 20; p.vz = z * 20; p.wearT = (p.wearT || 0) + dt; if (p.wearT >= 1) { p.wearT = 0; if (!G.creative && --p.arm[1].d <= 1) { toast('Your elytra are worn out. Mend them with leather.', '#fca5a5', 4); sfx('break'); } }
  p.windT = (p.windT || 0) - dt; if (p.windT <= 0) { p.windT = .32; sfx('soar', Math.hypot(p.vx, p.vy, p.vz)); }
}
// Auto-jump: on for phones and off for computers, until you choose in the options. It only jumps where that helps: at a step
// one block high with room on top of it, never at a wall, and not while you sneak.
const autoJump = () => OPT.jump === undefined ? TOUCH : !!OPT.jump;
function climbs(p, vx, vz) { const v = Math.hypot(vx, vz); return p.wall && p.onGround && !p.sneak && v > .1 && autoJump() && !hits(p.x, p.y + 1.02, p.z, p.r, p.h) && !hits(p.x + vx / v * .4, p.y + 1.02, p.z + vz / v * .4, p.r, p.h); }
let aim = null, aimM = null, aimB = null, lastSpace = 0, third = 0; // camera: 0 own eyes, 1 behind, 2 in front
function updateP(dt) {
  const p = G.player; p.hurtT -= dt; if (!p.alive) { p.deathT += dt; return; }
  p.invul -= dt; p.atkCD -= dt; p.swing = Math.max(0, p.swing - dt * 3.4); p.eatCD -= dt; p.placeCD -= dt;
  const ctl = STATE === 'playing' && !invOpen, K = c => ctl && keys[c];
  if (K('ArrowLeft')) p.yaw += 2.2 * dt; if (K('ArrowRight')) p.yaw -= 2.2 * dt; if (K('ArrowUp')) p.pitch = Math.min(1.55, p.pitch + 1.7 * dt); if (K('ArrowDown')) p.pitch = Math.max(-1.55, p.pitch - 1.7 * dt);
  let mx = (K('KeyD') ? 1 : 0) - (K('KeyA') ? 1 : 0), mz = (K('KeyW') ? 1 : 0) - (K('KeyS') ? 1 : 0), run = K('ShiftLeft') || K('ShiftRight') || K('dash'); if (!K('KeyW')) keys.dash = false;
  if (ctl && JOY.active) { mx = JOY.x; mz = -JOY.y; run = Math.hypot(JOY.x, JOY.y) > .95 && mz > .6; }
  const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } const jump = K('Space'); p.sneak = !!(K('KeyC') && !p.fly);
  run = run && mz > 0 && (p.food > 6 || G.creative) && !p.sneak; p.run = run && l > .1;
  const lava = p.lava = inBlock(p, i => i === T.LAVA), dry = !p.wet, wet = p.wet = inBlock(p, i => i === T.WATER) || lava; if (wet && dry && p.vy < -5 && !p.boat && !lava) { sfx('splash'); for (let i = 0; i < 22; i++) { const a = Math.random() * TAU, v = 1 + Math.random() * 2; part3(p.x + Math.cos(a) * .4, p.y + .5, p.z + Math.sin(a) * .4, Math.cos(a) * v, 2 + Math.random() * 3, Math.sin(a) * v, .7, .07, '#dff1ff', 12); } }
  const lad = p.lad = !p.fly && inBlock(p, i => i === T.LADDER);
  const tapJ = jump && !p.jumpWas; p.jumpWas = jump; if (p.glide && (p.onGround || wet || lad || p.fly || p.boat || !winged(p))) { p.glide = false; p.rocket = 0; } else if (!p.glide && tapJ && !p.onGround && !wet && !lad && !p.fly && !p.boat && p.vy < 1 && winged(p)) { p.glide = true; p.rocket = 0; sfx('wings'); GOALS3.on('glide'); }
  let sp = p.fly ? (run ? 19 : 10) : run ? 6.1 : p.sneak ? 1.6 : 4.4; if (wet && !p.fly) sp *= lava ? .34 : .55; if (p.onGround && get(F(p.x), F(p.y - .1), F(p.z)) === T.SOUL) sp *= .55; if (p.bow > 0 || p.eat > 0) sp *= .4;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), tx = (mx * c - mz * s) * sp, tz = (-mx * s - mz * c) * sp, k = 1 - Math.exp(-dt * (p.fly ? 7 : p.onGround ? 14 : wet ? 6 : 3.2)); if (p.glide) soar(p, dt); else { p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; }
  if (p.glide) { /* soar() did it */ } else if (p.fly) { const v = ((jump ? 1 : 0) - (K('KeyC') ? 1 : 0)) * 9; p.vy += (v - p.vy) * (1 - Math.exp(-dt * 9)); }
  else if (lad) { p.vy = jump || (p.wall && mz > 0) || (mz > 0 && p.pitch > .5) ? 3.2 : p.sneak ? 0 : -2.4; }
  else if (wet) { p.vy -= 9 * dt; if (jump) p.vy += 24 * dt; p.vy = clamp(p.vy, -4, 3.4); if (jump && p.wall) p.vy = 6; }
  else { if ((jump || (l > .4 && climbs(p, tx, tz))) && p.onGround) { p.vy = 8.5; } p.vy = Math.max(-50, p.vy - 27 * dt); }
  if (p.boat && p.boat.dead) p.boat = null; if (p.boat) { row(p, p.boat, dt, mx, mz, K); target(); if (ctl) { mineNow = true; act(dt); mineNow = false; } return; }
  const was = p.onGround, fast = Math.hypot(p.vx, p.vz); move3(p, dt); if (p.glide) { if (p.vy > -12) p.peak = Math.min(p.peak, p.y + 1); if (p.wall) { const hit = (fast - Math.hypot(p.x - p.ox, p.z - p.oz) / dt) * .5 - 3; if (hit > 0) { p.invul = 0; hurt3(Math.round(hit), 'flying into a wall'); sfx('fallB'); } p.vx *= .3; p.vz *= .3; } } if (p.fly && p.onGround) p.fly = false;
  p.anim += Math.hypot(p.vx, p.vz) * dt * 2.7;
  if (p.onGround && l > .1) { p.bob += Math.hypot(p.vx, p.vz) * dt; p.step += Math.hypot(p.vx, p.vz) * dt; if (p.step > (p.sneak ? 9 : 1.75)) { p.step = 0; const g = get(F(p.x), F(p.y - .2), F(p.z)) || T.DIRT; sfx('step', matOf(g)); if (p.run) for (let i = 0; i < 2; i++) part3(p.x + (Math.random() - .5) * .4, p.y + .05, p.z + (Math.random() - .5) * .4, -p.vx * .12, 1 + Math.random(), -p.vz * .12, .35, .07, '#ffffff', 12, bitOf(g, 0)); } }
  if (p.onGround || wet || lad || p.fly) { if (p.onGround && !was && !wet && !lad) { const f = p.peak - p.y; if (p.noFall) p.noFall = false; else if (f > 3.6) { p.invul = 0; hurt3(F(f - 3), 'a long fall'); } if (f > 1) { const g = get(F(p.x), F(p.y - .2), F(p.z)) || T.DIRT; dust(p.x - .5, p.y, p.z - .5, g); sfx('land', matOf(g)); } } p.peak = p.y; } else if (!p.glide || p.vy <= -12) p.peak = Math.max(p.peak, p.y);
  if (inBlock({ x: p.x, y: p.y, z: p.z, r: p.r + .1, h: p.h }, i => i === T.CACTUS)) hurt3(1, 'a Cactus');
  if (G.creative || (wet && !lava)) { if (p.burn > 0 && wet) sfx('fizz'); p.burn = 0; } else if (lava) { p.burn = 7; p.peak = p.y; hurt3(4, 'lava'); } else if (inBlock(p, i => i === T.FIRE)) { p.burn = Math.max(p.burn || 0, 4); hurt3(1, 'fire'); }
  if (p.burn > 0) { p.burn -= dt; p.burnT = (p.burnT || 0) - dt; if (p.burnT <= 0) { p.burnT = 1; if (!lava) { const i = p.invul; p.invul = 0; hurt3(1, 'fire'); p.invul = Math.max(i, .1); } } if (Math.random() < dt * 14) part3(p.x + (Math.random() - .5) * .6, p.y + Math.random() * 1.6, p.z + (Math.random() - .5) * .6, 0, 1.2, 0, .5, .1, Math.random() < .5 ? '#ffb43a' : '#ff6a1f', -2, { glow: 1.6 }); }
  NETHER3.stand(p, dt);
  if (p.y < -12) { p.invul = 0; hurt3(999, 'the Void'); if (G.creative) { p.y = 90; p.vy = 0; } }
  if (Math.abs(p.x - NETHER3.EDGE) < 8) { p.x = NETHER3.EDGE + (p.ox < NETHER3.EDGE ? -8 : 8); p.vx = 0; } if (Math.abs(p.x - END3.EDGE) < 8) { p.x = END3.EDGE + (p.ox < END3.EDGE ? -8 : 8); p.vx = 0; } if (inBlock(p, i => i === T.PORTAL)) END3.enter();
  p.under = get(F(p.x), F(eye(p)), F(p.z)) === T.WATER; if (NETHER3.inside(p) && !p.neth) { p.neth = 1; } else if (!NETHER3.inside(p)) p.neth = 0;
  if (p.under && !G.creative) { p.air -= dt; if (p.air <= 0) { p.air = 1; p.invul = 0; hurt3(2, 'the deep water'); } } else p.air = Math.min(10, p.air + dt * 4);
  if (!G.creative) {
    p.food = Math.max(0, p.food - dt * (.016 + (p.run ? .04 : 0)));
    if (p.food >= 14 && p.hp < 20) { p.regenT += dt; if (p.regenT > 2.2) { p.regenT = 0; p.hp++; p.food -= .4; } }
    if (p.food <= 0) { p.starveT += dt; if (p.starveT > 4) { p.starveT = 0; if (p.hp > 2) { p.invul = 0; hurt3(1, 'starvation'); } } }
  } else { p.hp = 20; p.food = 20; }
  target(); if (ctl) { mineNow = true; act(dt); mineNow = false; } else { p.mine.p = 0; p.bow = 0; p.eat = 0; }
}
// On touch screens you act where your finger is, not in the middle of the screen (the bow still uses the crosshair).
let spot = null, aimD = [0, 0, -1], aimY = 0;
const tapping = () => TOUCH && OPT.tap !== 0 && !(G.player.held && ITEM[G.player.held.id].kind === 'bow');
const aimAt = (x, y) => { spot = x === null ? null : [x / innerWidth, y / innerHeight]; };
function target() {
  const p = G.player, reach = G.creative ? 6.5 : 5, tap = tapping(); let d = dirOf(p.yaw, p.pitch), ox = p.x, oy = eye(p), oz = p.z, extra = 0; aim = aimM = aimB = null; aimD = d; if (tap && !spot) return;
  if (tap && viewNow) { const v = viewNow, a = (spot[0] * 2 - 1) * v.t * v.a, b = (1 - spot[1] * 2) * v.t; d = aimD = norm3([0, 1, 2].map(i => v.d[i] + v.R[i] * a + v.U[i] * b)); if (third) { extra = Math.hypot(v.x - ox, v.y - oy, v.z - oz); ox = v.x; oy = v.y; oz = v.z; } }
  aimY = oy; const o = [ox, oy, oz], far = t => Math.hypot(ox + d[0] * t - p.x, oy + d[1] * t - eye(p), oz + d[2] * t - p.z); aim = ray(ox, oy, oz, d[0], d[1], d[2], reach + extra);
  let best = aim ? Math.min(aim.t, 3.8 + extra) : 3.8 + extra; const g = tap ? .24 : .1;   // fingers are less exact than a mouse
  const body = m => { const b = [m.x - m.r - g, m.y - (tap ? .1 : 0), m.z - m.r - g, m.x + m.r + g, m.y + m.h + g, m.z + m.r + g]; let t0 = 0, t1 = best; for (let i = 0; i < 3; i++) { let a = (b[i] - o[i]) / d[i], c = (b[i + 3] - o[i]) / d[i]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); } if (t0 <= t1 && (!extra || far(t0) <= 3.8)) { best = t0; aimM = m; } };
  for (const m of G.mobs) if (!m.dead && !m.dying) body(m); for (const q of PLAYERS3.list) if (q.seen && q.alive) body(q);
  for (const m of G.boats) { if (m === p.boat) continue; const h = boxHit(ox - (m.x - .75), oy - m.y, oz - (m.z - .75), d[0], d[1], d[2], [0, 0, 0, 24, 9, 24]); if (h && h.t < best) { best = h.t; aimB = m; aimM = null; } } if (aimB || (extra && aim && far(aim.t) > reach)) aim = null;
}
const pick = (x, y) => { aimAt(x, y); target(); };   // look at once what is under a finger
// start a hand movement: mine, hit, place or use
const hand3 = k => { const p = G.player; p.actK = k; p.actN++; if (k !== 'mine' || p.swing < .15) p.swing = 1; };
const matOf = id => { const b = BLOCK[id]; return id === T.GRAVEL ? 'gravel' : id === T.SAND || id === T.SOUL ? 'sand' : id === T.CNYL || id === T.WNYL ? 'grass' : id === T.CWART || id === T.WWART ? 'leaf' : [T.SNOW, T.SNOWGRASS].includes(id) ? 'snow' : [T.GLASS, T.PANE, T.ICE, T.LAMP, T.VGLASS, T.ROD, T.GLOW, T.SHROOM, T.NPORTAL].includes(id) ? 'glass' : [T.IRONB, T.GOLDB, T.DIAB, T.LANTERN, T.NETHB].includes(id) ? 'metal' : b.tool === 'pick' || id === T.BEDROCK ? 'stone' : b.tool === 'axe' ? 'wood' : BLOCKS3.WOOLS.includes(id) || id === T.BEDROLL ? 'cloth' : b.shape === 'leaf' ? 'leaf' : CROSS.has(id) || id === T.GRASS || id === T.HAY ? 'grass' : id === T.WATER ? 'water' : 'dirt'; };
const useOne = p => { if (G.creative) return; const s = p.held; SHARE.used(s.id); s.n--; if (s.n <= 0) { const i = p.inv.findIndex((q, k) => k > 8 && q && q.id === s.id); p.inv[p.sel] = i >= 0 ? p.inv[i] : null; if (i >= 0) p.inv[i] = null; } };
function act(dt) {
  const p = G.player, held = p.held, it = held ? ITEM[held.id] : null, tool = it && it.kind === 'tool';
  if (mouse.l) {
    if (aimB) { p.mine.p = 0; if (mouse.lP && p.atkCD <= 0) { p.atkCD = .3; hand3('hit'); aimB.rock = .5; sfx('dig', 'wood'); if (SHARE.role === 'guest') SHARE.tell({ t: 'hitb', n: aimB.nid }); else hitBoat(aimB); } }
    else if (aimM && !(TOUCH && aimM.d.home)) { p.mine.p = 0; if (p.atkCD <= 0 && (mouse.lP || TOUCH)) {
      // coming down on somebody is a critical hit: half as much again. Not while climbing, swimming, flying or rowing.
      const m = aimM, crit = !p.onGround && p.vy < 0 && !p.fly && !p.wet && !p.lad && !p.boat, dmg = Math.round(weaponDamage(held) * (crit ? 1.5 : 1)), late = m.hurtT > .12; if (late) sfx('weak'); else { sfx(p.run && !crit ? 'knock' : 'thump'); if (crit) { critFx(m.x, m.y, m.z, m.h); sfx('crit'); SHARE.crit(m); } }
      if (m.d.player) { if (!late) SHARE.hit(m, dmg, m.x - p.x, m.z - p.z); } else hurtMob(m, dmg, m.x - p.x, m.z - p.z, p.run ? 10 : 7); p.atkCD = .3; hand3('hit'); if (tool && !G.creative) useDurability(p.sel, it.tool === 'sword' ? 1 : 2); } }
    else if (aim && !BLOCK[aim.id].unb) {
      const m = p.mine; if (m.x !== aim.x || m.y !== aim.y || m.z !== aim.z) { m.x = aim.x; m.y = aim.y; m.z = aim.z; m.p = 0; m.snd = .13; }
      if (G.creative) { if (mouse.lP || p.placeCD <= 0) { break3(aim.x, aim.y, aim.z); p.placeCD = .24; hand3('hit'); } }
      else { m.p += dt / BLOCKS3.digTime(aim.id, held) * (p.under ? .4 : 1); hand3('mine'); m.snd -= dt; if (m.snd <= 0) { m.snd = .28; sfx('dig', matOf(aim.id)); chips(aim, 3); } if (m.p >= 1) { m.p = 0; break3(aim.x, aim.y, aim.z); if (tool) useDurability(p.sel, 1); } }
    } else { p.mine.p = 0; if (mouse.lP) { hand3('hit'); sfx('whoosh'); } }
  } else p.mine.p = 0;
  if (it && it.kind === 'bow') {
    if (mouse.r && (G.creative || countItem(p.inv, I.ARROW) > 0)) { if (!p.bow) sfx('draw'); p.bow = Math.min(1, p.bow + dt * 1.1); }
    else if (p.bow > 0) { if (p.bow > .15) { const d = dirOf(p.yaw, p.pitch), v = 9 + p.bow * 25; arrow({ x: p.x + d[0] * .5, y: eye(p) - .08 + d[1] * .5, z: p.z + d[2] * .5, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, dmg: Math.round(2 + p.bow * 7) + (p.bow >= 1 ? 2 : 0), crit: p.bow >= 1, t: 0, by: 0 }); sfx('bow', p.bow); hand3('shoot'); if (!G.creative) { removeItem(p.inv, I.ARROW, 1); useDurability(p.sel, 1); } } p.bow = 0; }
  } else p.bow = 0;
  if (mouse.rP) {
    let done = false;
    if (aimM && aimM.d.home) { talk3(aimM); done = true; }
    else if (aimB) { if (!p.boat) { p.boat = aimB; p.vx = p.vy = p.vz = 0; sfx('step', 'wood'); toast(TOUCH ? 'Hold ▼ to get out' : 'W to row, A and D to steer, C to get out', '#e5e7eb', 4); } done = true; }
    else if (aim && !p.sneak) {
      if (isChest(aim.id)) { const k = pk(aim.x, aim.y, aim.z); if (SHARE.role !== 'guest' && !W.chests.get(k)) W.chests.set(k, new Array(27).fill(null)); openChest(k); done = true; }
      else if (aim.id === T.TABLE) { GUI3.use('table'); openInventory(null); done = true; }
      else if (isFurn(aim.id)) { const k = pk(aim.x, aim.y, aim.z); if (SHARE.role === 'guest') SHARE.look(k, 'furnace'); else { if (!W.furn.get(k)) W.furn.set(k, BLOCKS3.newFurnace()); GUI3.use('furnace', k); openInventory(null); } done = true; }
      else if (isDoor(aim.id) || BASE[aim.id] === T.GATE) { swing(aim.x, aim.y, aim.z); done = true; }
      else if (aim.id === T.FRAME) { frame3(held); done = true; }
      else if (aim.id === T.BEDROLL) { sleep3(); done = true; }
    }
    if (!done && it && it.kind === 'food' && p.eatCD <= 0) { done = true; if (p.food < 19.5 || it.heal) { p.eat = .001; p.munch = 0; } else toast("You're not hungry", '#fde68a', 1.5); }
    if (!done && it && it.kind === 'striker' && aim) { done = true; const c = aim.id === T.FIRE || BLOCK[aim.id].rep ? [aim.x, aim.y, aim.z] : [aim.x + aim.n[0], aim.y + aim.n[1], aim.z + aim.n[2]]; if (SHARE.role === 'guest') SHARE.tell({ t: 'strike', x: c[0], y: c[1], z: c[2] }); else NETHER3.strike(...c); if (!G.creative) useDurability(p.sel, 1); }
    if (!done && it && it.kind === 'rocket') { done = true; if (p.glide) { p.rocket = 1.15; useOne(p); sfx('rocket'); } else toast('Rockets push you while you glide with elytra', '#fde68a', 3); }
    if (!done && it && it.kind === 'armor') { const o = p.arm[it.slot]; p.arm[it.slot] = held; p.inv[p.sel] = o; sfx('equip'); done = true; }
    if (!done && it && aim && it.kind === 'tool' && aim.n[1] > 0 && !get(aim.x, aim.y + 1, aim.z)) { const to = it.tool === 'hoe' && [T.GRASS, T.DIRT, T.PATH].includes(aim.id) ? T.FARMLAND : it.tool === 'shovel' && [T.GRASS, T.DIRT].includes(aim.id) ? T.PATH : 0; if (to) { setB(aim.x, aim.y, aim.z, to); sfx('dig', 'dirt'); chips(aim, 5); if (!G.creative) useDurability(p.sel, 1); if (to === T.FARMLAND) GOALS3.on('till'); done = true; } }
    if (!done && it && it.kind === 'seeds' && aim && aim.id === T.FARMLAND && !get(aim.x, aim.y + 1, aim.z)) { setB(aim.x, aim.y + 1, aim.z, T.WHEAT0); W.crops.set(pk(aim.x, aim.y + 1, aim.z), 0); useOne(p); sfx('place', 'grass'); done = true; }
    if (!done && it && it.kind === 'boat') { const d = aimD; let hit = null; for (let t = .5; t < 5.5 && !hit; t += .1) { const x = p.x + d[0] * t, y = eye(p) + d[1] * t, z = p.z + d[2] * t, id = get(F(x), F(y), F(z)); if (id === T.WATER) hit = [x, F(y) + 1, z]; else if (S3[id]) { hit = [x - d[0] * .3, F(y - d[1] * .3) + .05, z - d[2] * .3]; } } if (hit && !hits(hit[0], hit[1], hit[2], .6, .5)) { if (SHARE.role === 'guest') SHARE.tell({ t: 'bput', p: [hit[0], hit[1], hit[2], p.yaw] }); else G.boats.push(newBoat(hit[0], hit[1], hit[2], p.yaw)); useOne(p); sfx('splash'); done = true; } }
    if (!done && held && held.id === I.EYE) { toast(W.portal && G.eyes >= 3 ? 'The End portal is already open' : 'Ender Eyes go into the empty frames of the End portal', '#8ff0d6', 4); done = true; }
    if (done) { p.placeCD = .3; if (!p.eat) hand3('use'); }
  }
  if (p.eat > 0) { // keep holding to finish the bite (one tap is enough on touch screens)
    if (!it || it.kind !== 'food' || (!mouse.r && !TOUCH)) p.eat = 0;
    else { p.eat += dt; p.munch -= dt; if (p.munch <= 0) { p.munch = .23; sfx('eat'); const d = dirOf(p.yaw, p.pitch - .35), c = { [I.APPLE]: '#d0261f', [I.GAPPLE]: '#f3c436', [I.BREAD]: '#d69a4a', [I.RAW]: '#dc5a5f' }[held.id] || '#8c5327'; for (let i = 0; i < 4; i++) part3(p.x + d[0] * .45 + (Math.random() - .5) * .15, eye(p) - .22, p.z + d[2] * .45 + (Math.random() - .5) * .15, d[0] * .8 + (Math.random() - .5), .6 + Math.random(), d[2] * .8 + (Math.random() - .5), .4, .035, c, 12); }
      if (p.eat > 1.15) { p.eat = 0; p.eatCD = .25; p.food = Math.min(20, p.food + it.food); if (it.heal) p.hp = Math.min(20, p.hp + it.heal); useOne(p); sfx('gulp'); if (it.warp) warp(p); GOALS3.on('eat', it.id); } }
  }
  if (mouse.r && it && it.kind === 'block' && p.placeCD <= 0 && aim && !invOpen) place3(it.place);
}
// star fruit: you are somewhere near, all of a sudden
function warp(p) { for (let i = 0; i < 24; i++) { const x = p.x + (Math.random() - .5) * 16, z = p.z + (Math.random() - .5) * 16; for (let y = Math.min(H - 3, F(p.y) + 6); y > Math.max(1, p.y - 8); y--) if (!hits(x, y + .01, z, p.r, p.h) && hits(x, y - .3, z, p.r, .2)) { const c = ['#d9a2ff', '#a45cff', '#ffe88a']; puff(p.x, p.y + 1, p.z, 18, c, 3, 1); Object.assign(p, { x, y: y + .01, z, ox: undefined, vx: 0, vy: 0, vz: 0, peak: y }); puff(x, y + 1, z, 18, c, 3, 1); sfx('blink'); return; } } }
const CHAT = ['Lovely day for digging, is it not?', 'The old towers scare me. Something up there looks back at you.', 'My wheat grows best near water. Well, it grows, anyway.', 'Keep your torches lit. The Boomcaps hate the light.', 'They say there is a door under an old ruin. Whoever goes through it meets a dragon.', 'Shut the door behind you, please!', 'There are old mines around here. Look for a little hut with a ladder.', 'If you find a chest in the desert, dig under the coloured floor.', 'Zenith never stops talking, does he?'];
const SWAPS = [[I.WHEATI, 6, I.BREAD, 3], [I.COAL, 8, I.IRON, 2], [I.IRON, 4, T.LANTERN, 3], [I.GOLD, 3, I.DIAMOND, 1], [I.LEATHER, 4, I.IRON, 2], [T.WOOL, 4, I.APPLE, 5], [I.STRING, 5, I.ARROW, 10]];
// settlers chat, and swap things when you hold what they want
function talk3(m) { const p = G.player, h = p.held, q = m.swap || (m.swap = SWAPS[(m.nid || Math.random() * 97 | 0) % SWAPS.length]); m.vx = m.vz = 0; if (h && h.id === q[0] && h.n >= q[1]) { h.n -= q[1]; if (h.n <= 0) p.inv[p.sel] = null; const left = addToSlots(p.inv, q[2], q[3], INV_ORDER); if (left) throwItem(newSlot(q[2], left)); sfx('pickup'); sfx('villager'); toast(`Deal! ${q[3]} ${ITEM[q[2]].n}`, '#b9f6a4', 4); GOALS3.on('trade'); return; } sfx('villager'); m.said = !m.said; toast(m.said ? CHAT[Math.random() * CHAT.length | 0] : `I will swap ${q[3]} ${ITEM[q[2]].n} for ${q[1]} ${ITEM[q[0]].n}.`, '#ffe9a8', 5); }
// which way you are looking: 0 south, 1 west, 2 north, 3 east
const facing = yaw => { const x = -Math.sin(yaw), z = -Math.cos(yaw); return Math.abs(x) > Math.abs(z) ? (x > 0 ? 3 : 1) : z > 0 ? 0 : 2; };
const rests = b => S3[b] || (PART[b] && PART[b].some(q => q[4] >= 16 && q[0] <= 6 && q[3] >= 10 && q[2] <= 6 && q[5] >= 10));   // can something stand on top of this?
const touches = (id, x, y, z) => { const P = PART[id] ? PART[id] : S3[id] ? [[0, 0, 0, 16, 16, 16]] : []; for (const e of [G.player, ...G.mobs, ...G.boats]) for (const q of P) if (e.x + e.r > x + q[0] / 16 && e.x - e.r < x + q[3] / 16 && e.z + e.r > z + q[2] / 16 && e.z - e.r < z + q[5] / 16 && e.y + e.h > y + q[1] / 16 && e.y < y + Math.min(16, q[4]) / 16 - .001) return true; return false; };
function place3(id) {
  const p = G.player, b = BLOCK[id], base = BASE[id], look = facing(p.yaw), face = (look + 2) % 4; let { x, y, z } = aim; const hy = aimY + aimD[1] * aim.t - y, slab = b.shape === 'slab'; let high = aim.n[1] < 0 || (!aim.n[1] && hy > .5);
  const put = q => { setB(x, y, z, q); useOne(p); p.placeCD = .21; hand3('place'); G.stats.placed++; sfx('place', matOf(q)); dust(x, y, z, q); if (SHARE.role !== 'guest') settle(x, y, z); GOALS3.on('place', base); };
  if (slab && BASE[aim.id] === base && ((OPEN[aim.id] && aim.n[1] < 0) || (!OPEN[aim.id] && aim.n[1] > 0))) { if (!touches(FULL[id], x, y, z)) put(FULL[id]); return; }   // two slabs make a whole block
  if (!BLOCK[aim.id].rep) { x += aim.n[0]; y += aim.n[1]; z += aim.n[2]; } if (y < 1 || y >= H) return; const cur = get(x, y, z); if (slab && cur && BASE[cur] === base) { if (!touches(FULL[id], x, y, z)) put(FULL[id]); return; } if (cur && !BLOCK[cur].rep) return;
  const below = get(x, y - 1, z), floor = rests(below), side = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => S3[get(x + a, y, z + c)]);
  if ((b.attach || CROSS.has(id) || id === T.BEDROLL || id === T.CAMPFIRE) && !floor) return; if (id === T.TORCH && !floor && !side) return; if (id === T.LADDER && !side) return; if (id === T.LANTERN && !floor && !get(x, y + 1, z)) return;
  let q = id; if (base === T.CHEST) q = face ? T.CHEST1 - 1 + face : T.CHEST; else if (base === T.FURNACE) q = face ? T.FURN1 - 1 + face : T.FURNACE; else if (slab) q = base + (high ? 1 : 0); else if (b.shape === 'stairs') q = base + (high ? 4 : 0) + look; else if (base === T.GATE) q = base + look * 2; else if (isDoor(id)) { const up = get(x, y + 1, z); if (!floor || y + 1 >= H || (up && !BLOCK[up].rep)) return; q = base + face * 2; if (touches(q, x, y, z)) return; setB(x, y + 1, z, q); }
  if (touches(q, x, y, z)) return; put(q); if (isChest(q)) W.chests.set(pk(x, y, z), new Array(27).fill(null)); if (isFurn(q)) W.furn.set(pk(x, y, z), BLOCKS3.newFurnace());
}
// open or close a door or gate
function swing(x, y, z) { const id = get(x, y, z), to = id ^ 1, p = G.player; if (OPEN[id] && PART[to] && touches(to, x, y, z)) return; if (isDoor(id)) { const low = BASE[get(x, y - 1, z)] === BASE[id] ? y - 1 : y; for (const k of [0, 1]) if (BASE[get(x, low + k, z)] === BASE[id]) setB(x, low + k, z, to); } else setB(x, y, z, to); sfx('door', !OPEN[id]); hand3('use'); }
function dropChest(x, y, z) { const k = pk(x, y, z); SHARE.gone(k); const c = W.chests.get(k); if (c) for (const s of c) if (s) drop(x + .5, y + .5, z + .5, s); W.chests.set(k, null); }
// everything that has to happen when a block goes away: contents spill, the other half of a door goes too
function clearB(x, y, z, give) {
  const id = get(x, y, z), k = pk(x, y, z); if (isChest(id)) dropChest(x, y, z); if (isFurn(id)) { SHARE.gone(k); const f = W.furn.get(k); if (f) for (const q of [f.in, f.fuel, f.out]) if (q) drop(x + .5, y + .5, z + .5, q); W.furn.delete(k); } W.crops.delete(k);
  if (isDoor(id)) { const o = BASE[get(x, y + 1, z)] === BASE[id] ? y + 1 : BASE[get(x, y - 1, z)] === BASE[id] ? y - 1 : 0; if (o) setB(x, o, z, 0); } setB(x, y, z, 0); if (id === T.OBSIDIAN || id === T.NPORTAL) NETHER3.snuff(x, y, z); if (give) for (const d of BLOCKS3.drops(id)) drop(x + .5, y + .4, z + .5, newSlot(d[0], d[1]));
}
function pop(x, y, z) { crumbs(x, y, z, get(x, y, z), 5); clearB(x, y, z, !G.creative); }
function break3(x, y, z) {
  const id = get(x, y, z), p = G.player; crumbs(x, y, z, id, 26); sfx('break', matOf(id)); GOALS3.on('mine', id); G.stats.mined++;
  if (SHARE.role === 'guest') { const m = mineNow; mineNow = false; SHARE.brk(x, y, z, p.held ? p.held.id : 0); if (isDoor(id)) for (const k of [-1, 1]) if (BASE[get(x, y + k, z)] === BASE[id]) setB(x, y + k, z, 0); setB(x, y, z, 0); mineNow = m; return; }   // gone at once here, the host does the rest
  SHARE.fx(x, y, z, id, 0); clearB(x, y, z, !G.creative && canHarvest(id, p.held)); settle(x, y, z);
}
// somebody else broke a block in the world this player hosts
function breakFor(from, x, y, z, tool) { ensure(x >> 4, z >> 4); const id = get(x, y, z); if (!id || BLOCK[id].unb) return false; if (nearMe(x, y, z) < 24) { crumbs(x, y, z, id, 26); sfxAt(nearMe(x, y, z), 'break', matOf(id)); } SHARE.fx(x, y, z, id, from); clearB(x, y, z, !G.creative && canHarvest(id, tool ? { id: tool } : null)); settle(x, y, z); return true; }
const nearMe = (x, y, z) => Math.hypot(x + .5 - G.player.x, y + .5 - G.player.y, z + .5 - G.player.z);
function settle(x, y, z) {   // gravity blocks, unsupported plants & torches, water flowing in
  const up = get(x, y + 1, z);
  if (!get(x, y, z)) {
    if (up === T.SAND || up === T.GRAVEL) { let b = y; while (b > 1 && (!get(x, b - 1, z) || BLOCK[get(x, b - 1, z)].rep)) b--; let t = y + 1; while (get(x, t, z) === T.SAND || get(x, t, z) === T.GRAVEL) { setB(x, b++, z, get(x, t, z)); setB(x, t, z, 0); t++; } settle(x, t - 1, z); }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = get(x + a, y, z + b); if ((n === T.TORCH && !supported(x + a, y, z + b)) || (n === T.LADDER && !supported(x + a, y, z + b))) pop(x + a, y, z + b); }
    let k = y + 1, n; if (isDoor(up)) pop(x, y + 1, z); while ((n = get(x, k, z)) && (CROSS.has(n) || n === T.CACTUS || n === T.BEDROLL || n === T.CAMPFIRE || n === T.FIRE || (n === T.TORCH && !supported(x, k, z)))) pop(x, k++, z);
    if (y <= (NETHER3.here(x) ? NETHER3.SEA : SEA)) G.flow.push(x, y, z);
  } else { const g = get(x, y, z); if (g === T.SAND || g === T.GRAVEL) { let b = y; while (b > 1 && (!get(x, b - 1, z) || BLOCK[get(x, b - 1, z)].rep)) b--; if (b < y) { setB(x, y, z, 0); setB(x, b, z, g); } } if (get(x, y - 1, z) === T.GRASS && O3[g]) setB(x, y - 1, z, T.DIRT); }
}
const supported = (x, y, z) => (get(x, y, z) === T.TORCH && rests(get(x, y - 1, z))) || S3[get(x + 1, y, z)] || S3[get(x - 1, y, z)] || S3[get(x, y, z + 1)] || S3[get(x, y, z - 1)];
function flowTick(dt) {
  G.flowT -= dt; if (G.flowT > 0 || !G.flow.length) return; G.flowT = .12; const q = G.flow.splice(0, 90), nx = [];
  for (let i = 0; i < q.length; i += 3) { const x = q[i], y = q[i + 1], z = q[i + 2]; const hot = NETHER3.here(x), wt = hot ? T.LAVA : T.WATER; if (y > (hot ? NETHER3.SEA : SEA) || get(x, y, z) || !chunkAt(x, z)) continue; if (get(x, y + 1, z) === wt || get(x + 1, y, z) === wt || get(x - 1, y, z) === wt || get(x, y, z + 1) === wt || get(x, y, z - 1) === wt) { setB(x, y, z, wt); for (const d of [0, 1, 3, 4, 5]) if (!get(x + DX[d], y + DY[d], z + DZ[d])) nx.push(x + DX[d], y + DY[d], z + DZ[d]); } }
  if (G.flow.length < 1500) G.flow.push(...nx);
}
// an empty frame of the End portal
function frame3(held) {
  if (!held || held.id !== I.EYE) { toast(`An empty frame. It needs an Ender Eye (${G.eyes}/3 placed)`, '#8ff0d6', 3); return; }
  const { x, y, z } = aim; if (!G.creative) removeItem(G.player.inv, I.EYE, 1); if (SHARE.role === 'guest') SHARE.tell({ t: 'eye', x, y, z }); else END3.putEye(x, y, z);
}

// ---------------------------------------------------------------------
//  Boats, furnaces and fields
// ---------------------------------------------------------------------
function hitBoat(b) { b.rock = .5; b.hp -= G.creative ? 9 : 1; if (b.hp > 0) return; b.dead = true; if (!G.creative) drop(b.x, b.y + .3, b.z, newSlot(I.BOAT, 1)); sfxAt(nearMe(b.x, b.y, b.z), 'break', 'wood'); }
const newBoat = (x, y, z, yaw) => ({ x, y, z, ox: x, oy: y, oz: z, vx: 0, vy: 0, vz: 0, yaw, oyaw: yaw, vr: 0, r: .62, h: .5, hp: 4, rock: 0, pad: 0, onGround: false });
function row(p, b, dt, mx, mz, K) {
  b.vr += (-mx * 2.1 - b.vr) * Math.min(1, dt * 5); const f = mz > 0 ? 7.5 : mz < 0 ? -3 : 0, sx = -Math.sin(b.yaw), sz = -Math.cos(b.yaw); b.vx += sx * f * dt * (b.wet ? 1 : .25); b.vz += sz * f * dt * (b.wet ? 1 : .25); b.pad += (Math.abs(mz) + Math.abs(mx) * .6) * dt * 5; if (b.wet && (mz || mx) && Math.floor(b.pad / 3.1) !== b.stroke) { b.stroke = Math.floor(b.pad / 3.1); sfx('step', 'water'); }
  p.x = b.x; p.z = b.z; p.y = b.y + .1; p.vx = p.vz = p.vy = 0; p.peak = p.y; p.onGround = false; p.sneak = false; p.under = false; p.yaw += b.vr * dt; p.air = 10; if (!G.creative) p.food = Math.max(0, p.food - dt * .02);
  if (K('KeyC')) { p.boat = null; const a = b.yaw + Math.PI / 2; let ok = false; for (const [u, v] of [[Math.sin(a), Math.cos(a)], [-Math.sin(a), -Math.cos(a)], [0, 0]]) { const x = b.x + u * 1.15, z = b.z + v * 1.15; for (const up of [0, .6, 1.1]) if (!ok && !hits(x, b.y + up, z, p.r, p.h)) { Object.assign(p, { x, y: b.y + up, z }); ok = true; } } if (!ok) p.y = b.y + .6; }
}
function boats(dt) {
  for (const b of G.boats) {
    if (b.rider || (SHARE.role === 'guest' && b !== G.player.boat)) { b.rock = Math.max(0, b.rock - dt); continue; }   // moved by whoever sits in it, or by the host
    const X = F(b.x), Z = F(b.z); let y = F(b.y + .35); b.wet = get(X, y, Z) === T.WATER || get(X, F(b.y + .05), Z) === T.WATER; if (b.wet) { while (get(X, y + 1, Z) === T.WATER) y++; const top = y + .9 - .3 + Math.sin(G.run * 1.7 + b.x) * .02; b.vy += ((top - b.y) * 26 - b.vy * 7) * dt; } else b.vy = Math.max(-30, b.vy - 22 * dt);
    const k = Math.pow(b.wet ? .42 : .03, dt); b.vx *= k; b.vz *= k; const sp = Math.hypot(b.vx, b.vz); if (sp > 7) { b.vx *= 7 / sp; b.vz *= 7 / sp; } if (b !== G.player.boat) b.vr *= Math.pow(.1, dt); b.yaw += b.vr * dt; b.rock = Math.max(0, b.rock - dt); if (chunkAt(X, Z)) move3(b, dt); if (b.wall) { b.vx *= .6; b.vz *= .6; } if (b.y < -10) b.dead = true;
    if (b.wet && sp > 2.2 && Math.random() < dt * sp * 4) { const a = b.yaw + (Math.random() - .5); part3(b.x + Math.sin(a) * .9, b.y + .3, b.z + Math.cos(a) * .9, (Math.random() - .5) * 1.2, 1 + Math.random(), (Math.random() - .5) * 1.2, .45, .07, '#dff1ff', 9); }
  }
  if (G.boats.some(b => b.dead)) { if (G.player.boat && G.player.boat.dead) G.player.boat = null; G.boats = G.boats.filter(b => !b.dead); }
}
let farmT = 0;
// footsteps of the others
function walkers(dt) { for (const o of PLAYERS3.list) { if (!o.seen || !o.alive || !o.onGround || o.sneak) continue; const v = Math.hypot(o.vx, o.vz), d = nearMe(o.x, o.y, o.z); if (v < 1 || d > 18) continue; o.step = (o.step || 0) + v * dt; if (o.step > 1.75) { o.step = 0; sfxAt(d, 'step', matOf(get(F(o.x), F(o.y - .2), F(o.z)) || T.DIRT)); } } }
function works(dt) {
  if (SHARE.role === 'guest') { SHARE.simmer(dt); return; }
  for (const [k, f] of W.furn) { const [x, y, z] = k.split(',').map(Number); if (!chunkAt(x, z)) continue; if (BLOCKS3.smelt(f, dt)) { const id = get(x, y, z); if (isFurn(id)) { const d = DIRN[id]; setB(x, y, z, f.burn > 0 ? T.FURNL + d : d ? T.FURN1 - 1 + d : T.FURNACE); } } if (f.burn > 0 && Math.random() < dt * 5) { const id = get(x, y, z), q = [[0, 1], [-1, 0], [0, -1], [1, 0]][DIRN[id]]; part3(x + .5 + q[0] * .54 + (q[0] ? 0 : (Math.random() - .5) * .5), y + .25 + Math.random() * .2, z + .5 + q[1] * .54 + (q[1] ? 0 : (Math.random() - .5) * .5), 0, .4, 0, .5, .05, Math.random() < .6 ? '#ffb43a' : '#6a6a70', -.4, { glow: 1.4 }); } }
  farmT -= dt; if (farmT > 0) return; farmT = 1; for (const [k, t] of W.crops) { const [x, y, z] = k.split(',').map(Number); if (!chunkAt(x, z)) continue; const id = get(x, y, z); if (BASE[id] !== T.WHEAT0) { W.crops.delete(k); continue; } const n = t + (Math.max(getL(x, y, z, 1), getL(x, y, z, 0)) > 8 ? .6 + Math.random() * .8 : 0), s = Math.min(3, F(n / 70)); if (s > id - T.WHEAT0) setB(x, y, z, s > 2 ? T.WHEAT : T.WHEAT0 + s); if (s > 2) W.crops.delete(k); else W.crops.set(k, n); }
}

// ---------------------------------------------------------------------
//  Tick
// ---------------------------------------------------------------------
const DAY3 = 1200;                       // seconds in a full day
const sunAngle = t => t < .56 ? t / .56 * Math.PI : Math.PI + (t - .56) / .44 * Math.PI;
const dayCurve3 = t => .18 + .82 * smooth(clamp((Math.sin(sunAngle(t)) + .16) / .5, 0, 1));
// remember where everything was, so drawing can glide between ticks
function snap() { const p = G.player; p.ox = p.x; p.oy = p.y; p.oz = p.z; p.oanim = p.anim; p.obob = p.bob; for (const m of G.mobs) { m.ox = m.x; m.oy = m.y; m.oz = m.z; m.oyaw = m.yaw; m.oanim = m.anim; } for (const b of G.boats) { b.ox = b.x; b.oy = b.y; b.oz = b.z; b.oyaw = b.yaw; } for (const L0 of [G.drops, G.proj]) for (const d of L0) { d.ox = d.x; d.oy = d.y; d.oz = d.z; d.oa = d.a; } }
// little signs of life: torch flames, drifting petals, fireflies
// quiet background sounds that fit the place: wind and birds by day, crickets at night, drips and rumbles underground
let ambT = 4;
function murmur(dt) {
  ambT -= dt; if (ambT > 0) return; if (END3.inside(G.player)) { sfx('ambEnd'); ambT = 7 + Math.random() * 8; return; } if (NETHER3.inside(G.player)) { sfx(Math.random() < .3 ? 'ambLava' : 'ambNether'); ambT = 5 + Math.random() * 7; return; } const p = G.player, sky = getL(F(p.x), F(p.y + 1.6), F(p.z), 1), b = column(F(p.x), F(p.z)).b;
  if (sky < 3 && p.y < 44) { sfx(Math.random() < .3 ? 'ambCave' : 'ambDrip'); ambT = 4 + Math.random() * 9; }
  else if (sky < 9) ambT = 3; else if (G.isNight) { sfx(b === 3 || b === 4 || Math.random() < .25 ? 'ambWind' : 'ambCricket'); ambT = 1.5 + Math.random() * 5; }
  else { sfx(b === 3 || b === 4 || b === 5 || b === 0 || Math.random() < .3 ? 'ambWind' : 'ambBird'); ambT = 4 + Math.random() * 8; }
}
function ambient(dt) {
  murmur(dt);
  const p = G.player; for (let i = 0; i < 26; i++) { const x = F(p.x + (Math.random() - .5) * 24), y = F(p.y + (Math.random() - .5) * 14), z = F(p.z + (Math.random() - .5) * 24), id = get(x, y, z); if (id === T.TORCH) { let ox = .5, oz = .5, up = .66; if (!S3[get(x, y - 1, z)]) { up = .8; if (S3[get(x + 1, y, z)]) ox = .8; else if (S3[get(x - 1, y, z)]) ox = .2; else if (S3[get(x, y, z + 1)]) oz = .8; else oz = .2; } part3(x + ox, y + up, z + oz, (Math.random() - .5) * .1, .35 + Math.random() * .3, (Math.random() - .5) * .1, .5 + Math.random() * .4, .055, Math.random() < .6 ? '#ffb43a' : '#ff7a24', -.4, { glow: 1.6 }); if (Math.random() < .3) part3(x + ox, y + up + .1, z + oz, 0, .5, 0, 1.1, .06, '#5a5a62', -.3); } else if (id === T.PLEAVES && Math.random() < .5 && !get(x, y - 1, z)) part3(x + Math.random(), y - .05, z + Math.random(), .5 + Math.random() * .4, -.5, .2, 5, .07, Math.random() < .5 ? '#f6bdd2' : '#ffd9e6', .12, { sway: 1 }); else if (id === T.PORTAL) part3(x + Math.random(), y + .8, z + Math.random(), (Math.random() - .5) * .3, .5 + Math.random() * .6, (Math.random() - .5) * .3, 1.4, .07, Math.random() < .5 ? '#8ff0d6' : '#c9a2ff', -.2, { glow: 1.6 }); else if (id === T.LAVA && Math.random() < .10 && !get(x, y + 1, z)) { part3(x + Math.random(), y + .95, z + Math.random(), (Math.random() - .5) * 1.4, 3.4 + Math.random() * 2.4, (Math.random() - .5) * 1.4, 1, .09, Math.random() < .5 ? '#ffb43a' : '#ff6a1f', 11, { glow: 2 }); if (Math.random() < .04) sfxAt(nearMe(x, y, z), 'lavapop'); } else if (id === T.FIRE) { part3(x + Math.random(), y + .8, z + Math.random(), 0, .8, 0, 1, .09, '#4a4a50', -.4); if (Math.random() < .05) sfxAt(nearMe(x, y, z), 'crackle'); } else if (id === T.NPORTAL) part3(x + Math.random(), y + Math.random(), z + Math.random(), (Math.random() - .5) * .9, (Math.random() - .5) * .5, (Math.random() - .5) * .9, 1.1, .09, Math.random() < .5 ? '#c77dff' : '#8a3fe0', 0, { glow: 1.5 }); else if (id === T.FRAME_EYE && Math.random() < .3) part3(x + .3 + Math.random() * .4, y + .95, z + .3 + Math.random() * .4, 0, .35, 0, .9, .05, '#4fe0bb', -.2, { glow: 1.4 }); }
  if (NETHER3.inside(p)) { const m = NETHER3.land(F(p.x), F(p.z), W.seed), c = [['#ff9a3c', '#6b2a1a'], ['#ff5a4a', '#a3202b'], ['#4fe0c8', '#1d9a8c'], ['#8fd6e8', '#5a6f78'], ['#c9c4cc', '#6f6a72']][m]; for (let i = 0; i < 2; i++) if (Math.random() < dt * 22) { const x = p.x + (Math.random() - .5) * 26, y = p.y + (Math.random() - .2) * 12, z = p.z + (Math.random() - .5) * 26; if (!get(F(x), F(y), F(z))) part3(x, y, z, (Math.random() - .5) * .5, (Math.random() - .6) * .4, (Math.random() - .5) * .5, 4, .06, c[i], 0, { glow: i ? 0 : 1.4, sway: 1 }); } } else if (G.isNight && Math.random() < dt * 5) { const x = p.x + (Math.random() - .5) * 30, z = p.z + (Math.random() - .5) * 30, y = F(p.y) + 1 + Math.random() * 3; if (get(F(x), F(y), F(z)) === 0 && getL(F(x), F(y), F(z), 1) > 12) part3(x, y, z, (Math.random() - .5) * .5, .1, (Math.random() - .5) * .5, 4, .05, '#d8ff7a', 0, { glow: 2.4, sway: 1, blink: 1 }); }
}
// a new morning in a shared world
function morning() { const p = G.player; if (p.alive) p.hp = Math.min(20, p.hp + 6); G.mobs = G.mobs.filter(m => !m.d.hostile || m.d.own); GOALS3.on('day', G.dayCount); GOALS3.on('sleep'); toast(`Good morning! Day ${G.dayCount}`, '#ffe9a8', 4); }
function sleep3() {
  const p = G.player; if (END3.inside(p) || NETHER3.inside(p)) { toast(`You cannot rest in ${END3.inside(p) ? 'the End' : 'the Nether'}`, '#fca5a5', 3); return; } W.spawn = { x: p.x, y: p.y + .05, z: p.z }; if (!G.isNight && G.time < .52) { toast('You will come back here if you die. Sleep when it gets dark.', '#a5f3fc', 4); return; }
  if (G.mobs.some(m => m.d.hostile && !m.dying && Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) < 9)) { toast('You cannot rest with monsters nearby', '#fca5a5', 3); return; }
  if (G.sleeping) return; if (SHARE.role) { SHARE.bed(); return; } G.sleeping = 1; const f = $('fade'); f.textContent = ''; f.style.transition = 'opacity .9s'; f.style.opacity = 1; const g = G; setTimeout(() => { f.style.opacity = 0; if (G !== g) return; G.sleeping = 0; if (G.time > .3) G.dayCount++; G.time = .012; p.hp = Math.min(20, p.hp + 6); G.mobs = G.mobs.filter(m => !m.d.hostile || m.d.own); GOALS3.on('day', G.dayCount); GOALS3.on('sleep'); toast(`Good morning! Day ${G.dayCount}`, '#ffe9a8', 4); }, 1500);
}
function update3(dt) {
  if ((STATE === 'paused' && !SHARE.role) || STATE === 'loading') return; const guest = SHARE.role === 'guest'; snap(); G.run += dt;
  END3.tick(dt); NETHER3.tick(dt); RD = clamp(OPT.rd | 0 || 7, END3.inside(G.player) ? 7 : 3, 12);
  G.time += dt / DAY3; if (G.time >= 1) { G.time -= 1; G.dayCount++; toast(`Day ${G.dayCount}`, '#ffe9a8'); GOALS3.on('day', G.dayCount); }
  G.daylight = dayCurve3(G.time); const night = G.daylight < .45; if (night && !G.isNight && G.lastNightToast !== G.dayCount) { G.lastNightToast = G.dayCount; if (!G.creative && !END3.inside(G.player) && !NETHER3.inside(G.player)) { toast('Night is falling... stay near the light!', '#a5b4fc', 4.5); sfx('night'); VOICE3.say('night'); } } G.isNight = night;
  for (const t of G.toasts) t.t -= dt; G.toasts = G.toasts.filter(t => t.t > 0); G.shake = Math.max(0, G.shake - dt); G.hurtFlash = Math.max(0, G.hurtFlash - dt);
  updateP(dt); SHARE.tick(dt); openTick(dt); if (guest) SHARE.creatures(dt); else for (const m of G.mobs) if (!m.dead) updateMob(m, dt); G.mobs = G.mobs.filter(m => !m.dead);
  if (guest) SHARE.things(dt); else for (const d of G.drops) updateDrop(d, dt); G.drops = G.drops.filter(d => !d.dead); updateProj(dt); updateParts(dt); if (guest) { G.flow.length = W.guests.length = 0; } else { spawn3(dt); if (W.guests.length) moveIn(); flowTick(dt); } boats(dt); works(dt); if (SHARE.role) walkers(dt); ambient(dt); GOALS3.tick(dt);
  if (G.party > 0) { G.party -= dt; if (Math.random() < dt * 5) { const q0 = G.player, b = END3.inside(q0) ? { x: END3.CX, y: END3.TOP + 6, z: END3.CZ } : q0, x = b.x + (Math.random() - .5) * 22, y = b.y + 9 + Math.random() * 8, z = b.z + (Math.random() - .5) * 22, c = FWC[Math.random() * FWC.length | 0]; for (let i = 0; i < 34; i++) { const a = Math.random() * TAU, q = Math.random() * 2 - 1, r = Math.sqrt(1 - q * q) * 7; part3(x, y, z, Math.cos(a) * r, q * 7, Math.sin(a) * r, 1.1, .16, c, 5); } sfx('boom'); } }
  mouse.lP = mouse.rP = mouse.rR = false;
}


// ---------------------------------------------------------------------
//  Drawing
// ---------------------------------------------------------------------
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], norm3 = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ease = t => smooth(clamp(t, 0, 1));
let camX = 0, camY = 0, camZ = 0, camR = [1, 0, 0], camU = [0, 1, 0], T3 = 0, DT = .016, inShadow = false;

// ---- entity vertices: place, picture spot, colour, light
const EN = 60000, eb = new ArrayBuffer(EN * 28), ef = new Float32Array(eb), eu = new Uint8Array(eb); let ev = 0, ES = 255, EB = 0, EK = 0, EG = 0, ER = 0;
const dynE = makeVAO('en'), dynC = makeVAO('ch');
function evx(x, y, z, u, v, r, g, b, a) { if (ev >= EN) return; const i = ev * 7, j = ev * 28 + 20; ef[i] = x; ef[i + 1] = y; ef[i + 2] = z; ef[i + 3] = u; ef[i + 4] = v; eu[j] = r; eu[j + 1] = g; eu[j + 2] = b; eu[j + 3] = a; eu[j + 4] = ES; eu[j + 5] = EB; eu[j + 6] = EK; eu[j + 7] = EG; ev++; }
// light where something stands, eased so it never flickers between blocks
function litAt(e, x, y, z) { const X = F(x), Y = F(y), Z = F(z), s = getL(X, Y, Z, 1) * 17, b = getL(X, Y, Z, 0) * 17; if (!e) { ES = s; EB = b; return; } const k = Math.min(1, DT * 9); e.ls = e.ls === undefined ? s : e.ls + (s - e.ls) * k; e.lb = e.lb === undefined ? b : e.lb + (b - e.lb) * k; ES = e.ls; EB = e.lb; }
const WU = 248 / ISH, WVV = 248 / ISV;
function cube(M, x0, y0, z0, x1, y1, z1, col, al = 255, glow) {
  let [r, g, b] = colArr(col); if (ER) { r = lerp(r, 255, ER); g = lerp(g, 60, ER); b = lerp(b, 50, ER); } const plain = glow || al < 255, k0 = EK, g0 = EG; if (glow) { EK = 255; EG = Math.min(255, (glow === true ? 2.4 : glow) / 8 * 255); }
  const du = Math.min(15.9, Math.max(1, Math.max(x1 - x0, z1 - z0) * 16)) / ISH, dv = Math.min(15.9, Math.max(1, Math.max(y1 - y0, (z1 - z0) * .7) * 16)) / ISV;
  for (let f = 0; f < 6; f++) { const C = FC[f]; for (let v = 0; v < 4; v++) { const a = v === 1 || v === 2 ? 1 : 0, w = v > 1 ? 1 : 0, X = C.o[0] + C.U[0] * a + C.V[0] * w ? x1 : x0, Y = C.o[1] + C.U[1] * a + C.V[1] * w ? y1 : y0, Z = C.o[2] + C.U[2] * a + C.V[2] * w ? z1 : z0; evx(M[0] * X + M[1] * Y + M[2] * Z + M[3], M[4] * X + M[5] * Y + M[6] * Z + M[7], M[8] * X + M[9] * Y + M[10] * Z + M[11], plain ? WU : 224.05 / ISH + a * du, plain ? WVV : 240.05 / ISH + (1 - w) * dv, r, g, b, al); } }
  EK = k0; EG = g0;
}
const cb = (M, cx, y0, cz, w, h, d, col, glow) => cube(M, cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, col, 255, glow);
const EDGES = {};   // outline of each item picture, so it can be drawn as a solid shape
function edgesOf(id) {
  if (EDGES[id]) return EDGES[id]; const ox = (id & 15) * 16, oy = (id >> 4) * 16, on = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && icv.px[((oy + y) * ISH + ox + x) * 4 + 3] > 0, L0 = [];
  for (const [nx, ny] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) { const e = t => ny ? on(t, a) && !on(t, a + ny) : on(a, t) && !on(a + nx, t); if (!e(b)) continue; const b0 = b; while (b < 16 && e(b)) b++; L0.push(ny ? [b0, b, a + (ny > 0 ? 1 : 0), a + .5, 1] : [b0, b, a + (nx > 0 ? 1 : 0), a + .5, 0]); }
  return EDGES[id] = L0;
}
function icon(M, id, s) { // item picture with real thickness
  const ox = (id & 15) * 16, oy = (id >> 4) * 16, t = s / 32, g = id === T.TORCH || id === I.EYE, k0 = EK, g0 = EG; if (g) { EK = 255; EG = id === T.TORCH ? 40 : 46; }
  const q = (px, py, z, u, v, k) => { const X = (px / 16 - .5) * s, Y = (.5 - py / 16) * s, c = 255 * k; evx(M[0] * X + M[1] * Y + M[2] * z + M[3], M[4] * X + M[5] * Y + M[6] * z + M[7], M[8] * X + M[9] * Y + M[10] * z + M[11], (ox + u) / ISH, (oy + v) / ISV, c, c, c, 255); };
  for (const z of [t, -t]) for (const [a, b] of [[0, 16], [16, 16], [16, 0], [0, 0]]) q(a, b, z, a ? 15.99 : .01, b ? 15.99 : .01, 1);
  for (const [a, b, e, m, hor] of edgesOf(id)) for (const [w, z] of [[a, -t], [b, -t], [b, t], [a, t]]) { const uu = clamp(w, a + .01, b - .01); hor ? q(w, e, z, uu, m, .86) : q(e, w, z, m, uu, .92); } EK = k0; EG = g0;
}
const isCube = id => ITEM[id] && ITEM[id].kind === 'block' && !CROSS.has(id) && id !== T.TORCH && id !== T.LADDER && !isDoor(id);
// axes and hoes have their blade on one side only: turned half around their handle, it points to where you strike
const AROUND = [0, 1, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0], bladed = id => ITEM[id] && (ITEM[id].tool === 'axe' || ITEM[id].tool === 'hoe');
const limb3 = (M, x, y, z, rx, rz = 0) => mMul(M, mMul(mT(x, y, z), rz ? mMul(mZ(rz), mX(rx)) : mX(rx)));
const texM = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, MOBS3D.im); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
// draws one painted box of a creature; x, y, z and grow are in model pixels
const MA = { mMul, mT, mS, mX, mY, mZ, t: 0, flash: 0, box(M, name, x, y, z, grow = 0, glow = 0) {
  const p = MOBS3D.P[name], x0 = (x - grow) / 16, y0 = (y - grow) / 16, z0 = (z - grow) / 16, x1 = (x + p.w + grow) / 16, y1 = (y + p.h + grow) / 16, z1 = (z + p.d + grow) / 16, k = EK, g = EG; if (glow) { EK = 255; EG = Math.min(255, glow / 8 * 255); } else if (MA.flash) { EK = 255; EG = 40; }
  const cg = lerp(255, 60, ER), cbl = lerp(255, 50, ER);
  for (let f = 0; f < 6; f++) { const c = FC[f], r = p.R[f]; for (let v = 0; v < 4; v++) { const a = v === 1 || v === 2 ? 1 : 0, b = v > 1 ? 1 : 0, X = c.o[0] + c.U[0] * a + c.V[0] * b ? x1 : x0, Y = c.o[1] + c.U[1] * a + c.V[1] * b ? y1 : y0, Z = c.o[2] + c.U[2] * a + c.V[2] * b ? z1 : z0; evx(M[0] * X + M[1] * Y + M[2] * Z + M[3], M[4] * X + M[5] * Y + M[6] * Z + M[7], M[8] * X + M[9] * Y + M[10] * Z + M[11], (r[0] + .01 + a * (r[2] - .02)) / MOBS3D.SW, (r[1] + .01 + (1 - b) * (r[3] - .02)) / MOBS3D.SH, 255, cg, cbl, 255); } } EK = k; EG = g; } };
// ---------------------------------------------------------------------
//  Chase, the player character. One model unit is one texture pixel, the
//  same size as a pixel on a block: 32 units tall, just under 1.9 blocks.
// ---------------------------------------------------------------------
const SKW = 128, SKH = 64, PK = .9375 / 16;
const SK = { head: [0, 0, 8, 8, 8], hair: [32, 0, 8, 8, 8], body: [64, 0, 8, 12, 4], arm: [88, 0, 4, 12, 4], leg: [104, 0, 4, 12, 4], helm: [0, 16, 8, 8, 8], plate: [32, 16, 8, 12, 4], pad: [56, 16, 4, 12, 4], boot: [72, 16, 4, 12, 4], greave: [108, 16, 4, 12, 4], pupil: [92, 18, 1, 1, 1], lid: [100, 18, 1, 1, 1] };
// texture rectangles per face, in FC order: +x, -x, top, bottom, back, front (the model looks along -z)
for (const k in SK) { const [a, b, w, h, d] = SK[k], r = (x, y, W, H) => [a + x, b + y, W, H]; SK[k] = [r(0, d, d, h), r(d + w, d, d, h), r(d, 0, w, d), r(d + w, 0, w, d), r(2 * d + w, d, w, h), r(d, d, w, h)]; }
const texS = gl.createTexture();
{
  const { h2, mx, C } = ART3D, im = new ImageData(SKW, SKH), k3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const paint = (part, fn) => SK[part].forEach(([a, b, W, H], f) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = fn(f, x, y, f === 0 ? W - 1 - x : x); if (!c) continue; const n = 1 + (h2(a + x, b + y, 300) - .5) * .07, i = ((b + y) * SKW + a + x) * 4; for (let k = 0; k < 3; k++) im.data[i + k] = c[k] * n; im.data[i + 3] = 255; } });
  const P = { s: '#eebb8b', S: '#dda673', n: '#d3935f', m: '#a5604a', w: '#ffffff', h: '#5c3a1d', H: '#6f4826', d: '#4a2d15', r: '#cf4230', R: '#dd5240', D: '#9c2c20', c: '#f3e7d0', g: '#f5bd3f', j: '#3a4b8f', J: '#4659a3', k: '#2c3a72', l: '#8a9dd4', b: '#2b2b34', e: '#ece6da' }, X = {}; for (const k in P) X[k] = C(P[k]);
  const face = rows => (x, y) => X[rows[y] && rows[y][x]] || null, hairC = (x, y) => X[h2(x, y, 302) > .6 ? 'H' : h2(x, y, 303) > .7 ? 'd' : 'h'];
  const FACEF = face(['hhHhhhHh', 'hHhhhHhh', 'hhshhshh', 'hssssssh', 'swwsswws', 'sssnnsss', 'ssmmmsss', 'SssssssS']);
  paint('head', (f, x, y, q) => { if (f === 5) return FACEF(x, y); if (f === 2) return hairC(x, y); if (f === 3) return X.S; if (f === 4) return y < 6 ? hairC(x, y) : X.S; if (y < 3 || (q > 3 && y < 6) || (q < 1 && y < 4)) return hairC(x + 9, y); return q === 3 && y > 3 && y < 6 ? X.n : y === 7 ? X.S : X.s; });
  paint('hair', (f, x, y, q) => { if (f === 3) return null; const j = h2(x, f, 304) > .5 ? 1 : 0, lim = f === 2 ? 99 : f === 5 ? [3, 2, 1, 2, 2, 1, 2, 3][x] : f === 4 ? 5 + j : q < 1 ? 4 : q < 4 ? 2 + j : 5 + j; return y < lim ? k3(hairC(x + 4, y + 2), y === 0 || f === 2 ? 1.12 : 1) : null; });
  const BF = face(['rRDssDRr', 'RrrDDrrR', 'rrcrrcRr', 'RrcrrcrR', 'rRgrRgrr', 'rrRrrrRr', 'RrrrRrrr', 'rrDDDDrr', 'rDrrRrDr', 'DDDDDDDD', 'rRrrrRrr', 'DDDDDDDD']), BB = face(['rDDDDDDr', 'RDrrrrDr', 'rDDrrDDR', 'rrDDDDrr', 'RrrrrrrR', 'rrggggrr', 'rrgrrrRr', 'Rrgrrrrr', 'rrggggrr', 'rrrRrrrr', 'rRrrrrRr', 'DDDDDDDD']);
  paint('body', (f, x, y) => f === 5 ? BF(x, y) : f === 4 ? BB(x, y) : f === 3 ? X.k : f === 2 ? X.D : y === 11 ? X.D : X[h2(x, y, 306) > .6 ? 'R' : 'r']);
  paint('arm', (f, x, y) => f === 2 ? X.r : f === 3 ? X.S : y > 8 ? (y === 11 && x % 2 ? X.n : X.s) : y === 8 ? X.D : y === 3 || y === 5 ? X.c : X[h2(x + f, y, 307) > .6 ? 'R' : 'r']);
  paint('leg', (f, x, y) => { if (f === 2) return X.j; if (f === 3 || y === 11) return X.e; if (y > 8) return y === 9 && f === 5 && (x === 1 || x === 2) ? X.e : y === 10 && f !== 5 ? X.r : X.b; if (y === 8) return X.l; if (f === 5 && y > 3 && y < 7 && x > 0 && x < 3) return y === 5 ? X.l : X.J; return (f === 0 || f === 1) && x === 1 ? X.k : X[h2(x + f * 3, y, 308) > .55 ? 'J' : 'j']; });
  const steel = (x, y, k) => { const v = 196 + h2(x, y, 310) * 34; return [v * k, v * k, v * k]; };
  paint('helm', (f, x, y, q) => { if (f === 3) return null; if (f === 5) return y < 3 || ((x === 0 || x === 7) && y < 6) ? steel(x, y, y === 2 ? .74 : 1.06) : null; if (f === 2) return steel(x, y, 1.08); return y < (f === 4 ? 7 : q < 1 ? 6 : 6) ? steel(x, y, y === 5 ? .72 : 1) : null; });
  paint('plate', (f, x, y) => (f === 5 && y < 1 && x > 1 && x < 6) || y > 9 ? null : steel(x, y, y === 9 || y === 6 ? .72 : (f === 5 || f === 4) && (x === 3 || x === 4) ? 1.14 : 1));
  paint('pad', (f, x, y) => f === 3 || y > 4 ? null : steel(x, y, y === 4 ? .72 : 1.05)); paint('greave', (f, x, y) => f === 2 || f === 3 || y > 8 ? null : steel(x, y, y === 8 || y === 3 ? .74 : 1)); paint('boot', (f, x, y) => f === 2 || (f !== 3 && y < 7) ? null : steel(x, y, y === 7 ? 1.14 : 1));
  paint('pupil', () => C('#2f62bd')); paint('lid', () => C('#dda673'));
  gl.bindTexture(gl.TEXTURE_2D, texS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
}
// Minecraft skins: 64x64, the usual places for every body part and its second layer
const SKN = { head: [0, 0, 8, 8, 8], hat: [32, 0, 8, 8, 8], body: [16, 16, 8, 12, 4], coat: [16, 32, 8, 12, 4], armR: [40, 16, 4, 12, 4], sleeveR: [40, 32, 4, 12, 4], armL: [32, 48, 4, 12, 4], sleeveL: [48, 48, 4, 12, 4], legR: [0, 16, 4, 12, 4], trouserR: [0, 32, 4, 12, 4], legL: [16, 48, 4, 12, 4], trouserL: [0, 48, 4, 12, 4] };
for (const k of ['armR', 'sleeveR', 'armL', 'sleeveL']) SKN[k + 's'] = [...SKN[k].slice(0, 2), 3, 12, 4];
for (const k in SKN) { const [a, b, w, h, d] = SKN[k], r = (x, y, W, H) => [(a + x) * 2, (b + y), W * 2, H]; SK['k_' + k] = [r(0, d, d, h), r(d + w, d, d, h), r(d, 0, w, d), r(d + w, 0, w, d), r(2 * d + w, d, w, h), r(d, d, w, h)]; }   // times two: a skin is half as wide as the sheet the drawing code expects
let mySkin = null;
function makeSkin(canvas, slim) { const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { tex, slim: !!slim }; }
const freeSkin = k => { if (k) gl.deleteTexture(k.tex); };
const skinOf = p => p === G.player ? mySkin : p.skin;
const WHITE = [255, 255, 255], ARM_T = [[176, 112, 70], [255, 255, 255], [92, 246, 228], null, [92, 80, 88]];   // leather, iron, diamond, (elytra), netherite
// one textured box; sizes in model units, g grows it on every side
function sbox(M, part, x0, y0, z0, x1, y1, z1, g = 0, tint = WHITE, k = PK) {
  x0 = (x0 - g) * k; y0 = (y0 - g) * k; z0 = (z0 - g) * k; x1 = (x1 + g) * k; y1 = (y1 + g) * k; z1 = (z1 + g) * k; const R = SK[part], cr = lerp(tint[0], 255, ER), cg = lerp(tint[1], 60, ER), cbl = lerp(tint[2], 50, ER);
  for (let f = 0; f < 6; f++) { const c = FC[f], r = R[f]; for (let v = 0; v < 4; v++) { const a = v === 1 || v === 2 ? 1 : 0, b = v > 1 ? 1 : 0, X = c.o[0] + c.U[0] * a + c.V[0] * b ? x1 : x0, Y = c.o[1] + c.U[1] * a + c.V[1] * b ? y1 : y0, Z = c.o[2] + c.U[2] * a + c.V[2] * b ? z1 : z0; evx(M[0] * X + M[1] * Y + M[2] * Z + M[3], M[4] * X + M[5] * Y + M[6] * Z + M[7], M[8] * X + M[9] * Y + M[10] * Z + M[11], (r[0] + .01 + a * (r[2] - .02)) / SKW, (r[1] + .01 + (1 - b) * (r[3] - .02)) / SKH, cr, cg, cbl, 255); } }
}
// One player's body. p is whose (this player or another one), o says how: the doll in the inventory only turns its head and eyes.
function drawChase(M, p, o) {
  const A4 = p.arm.map(a => a && ARM_T[ITEM[a.id].set]), at = A4[1], sit = p.boat && !o.doll, q = o.doll ? PLAYERS3.REST : p.po || PLAYERS3.REST, sn = q.sn, id = p.held ? p.held.id : 0, idle = Math.sin(T3 * 1.7) * .035, U = PK, own = !o.doll, skin = o.skin !== undefined ? o.skin : skinOf(p), S1 = skin && skin.slim ? 's' : '', wear = []; ev = 0;
  const armor = (...a) => { if (skin) wear.push(a); else sbox(...a); };   // armor sits on another picture than a skin, so it is drawn after it
  // legs swing with the distance walked; the hips sink as the legs spread, so the feet stay on the ground
  const s = Math.sin(p.anim * .92), leg = s * q.go * lerp(1.0, 1.3, q.run) * (1 - sn * .35), arm = s * q.go * lerp(.85, 1.3, q.run), tw = s * q.go * lerp(.08, .15, q.run), dip = (1 - Math.cos(leg)) * 11 * (1 - q.air) * .8, lean = .15 * q.run * q.go + q.fly * clamp(q.v / 19, 0, 1) * .7;
  if (dip) M = mMul(M, mT(0, -dip * U, 0)); if (q.swim > .01) M = mMul(M, mMul(mT(0, 14 * U, 0), mMul(mX(-1.25 * q.swim), mT(0, -14 * U, 0)))); const gl0 = q.glide || 0, flat = (Math.PI / 2 - clamp(p.pitch, -1.2, 1.2)) * gl0; if (gl0 > .01) M = mMul(M, mMul(mT(0, 14 * U, 0), mMul(mX(-flat), mMul(mZ(-(p.bank3 || 0)), mT(0, -14 * U, 0)))));
  const Tq = mMul(M, mMul(mT(0, (12 - 1.4 * sn) * U, 2.2 * U * sn), mMul(mY(tw), mX(-.45 * sn - lean))));
  if (skin) { sbox(Tq, 'k_body', -4, 0, -2, 4, 12, 2, -.02); sbox(Tq, 'k_coat', -4, 0, -2, 4, 12, 2, .25); } else sbox(Tq, 'body', -4, 0, -2, 4, 12, 2, -.02); if (at) armor(Tq, 'plate', -4, 0, -2, 4, 12, 2, .55, at);
  const N = mMul(Tq, mMul(mT(0, 12 * U, 0), mMul(mY(o.hy - tw), mX(o.hp + .45 * sn + lean + 1.05 * q.swim + Math.min(1.2, flat * .8))))); if (skin) { sbox(N, 'k_head', -4, 0, -4, 4, 8, 4); sbox(N, 'k_hat', -4, 0, -4, 4, 8, 4, .5); } else { sbox(N, 'head', -4, 0, -4, 4, 8, 4); sbox(N, 'hair', -4, 0, -4, 4, 8, 4, .5); }
  const blink = T3 % 4.3 < .13; if (!skin) for (const e of [-2, 2]) { if (blink) sbox(N, 'lid', e - 1, 3, -4.06, e + 1, 4, -4.02); else sbox(N, 'pupil', e - .5 + (o.lx || (e > 0 ? -.35 : .35) * .4) * .5, 3, -4.05, e + .5 + (o.lx || (e > 0 ? -.35 : .35) * .4) * .5, 4, -4.01); }
  if (A4[0]) armor(N, 'helm', -4, 0, -4, 4, 8, 4, .95, A4[0]);
  let H1 = null; const sw = p.swing > 0 ? Math.sin(Math.PI * smooth(1 - p.swing)) : 0; for (const e of [-1, 1]) {
    let ax = -arm * e, az = e * (.05 + idle + .3 * q.air + .22 * q.fly), ay = 0, lx = leg * e; if (e > 0 && id) ax = ax * .7 + .3;
    ax += q.air * (.35 - .5 * q.up) - q.fly * .35; lx += q.air * e * (.38 + .12 * q.up) - q.fly * (.12 + clamp(q.v / 19, 0, 1) * .3) + q.fly * Math.sin(T3 * 2.1 + e) * .06;
    if (q.swim > .01) { ax = lerp(ax, 1.7 + Math.sin(T3 * 5.2 + e * Math.PI / 2) * 1.15, q.swim); lx = lerp(lx, Math.sin(T3 * 11 + e * Math.PI / 2) * .42, q.swim); } if (q.climb > .01) { const c = Math.sin(p.y * 4.4 + e * Math.PI / 2); ax = lerp(ax, 2.35 + c * .45, q.climb); lx = lerp(lx, .35 - c * .4, q.climb); }
    if (gl0 > .01) { ax = lerp(ax, -.12, gl0); az = lerp(az, e * .30, gl0); lx = lerp(lx, e * .04 + Math.sin(T3 * 3 + e) * .03, gl0); } if (e > 0) { ax += sw * 1.25; ay = sw * .4; } if (p.bow > 0 && own) { ax = Math.PI / 2 + p.pitch + lean; az = 0; ay = e > 0 ? .1 : -.55; } if (p.eat > 0 && e > 0 && own) { ax = 1.5 + Math.sin(T3 * 24) * .08; ay = .5; }
    const A = mMul(Tq, mMul(mT(e * 6 * U, 10 * U, 0), mMul(mY(ay), mMul(mZ(az), mX(ax))))); if (skin) { const n = e > 0 ? 'R' : 'L', a = S1 && e < 0 ? -1 : -2, b = S1 && e > 0 ? 1 : 2; sbox(A, 'k_arm' + n + S1, a, -10, -2, b, 2, 2); sbox(A, 'k_sleeve' + n + S1, a, -10, -2, b, 2, 2, .25); } else sbox(A, 'arm', -2, -10, -2, 2, 2, 2); if (at) armor(A, 'pad', -2, -10, -2, 2, 2, 2, .5, at); if (e > 0) H1 = A;
    const B = mMul(M, mMul(mT(e * 2 * U, 12 * U, 2.6 * U * sn), sit ? mMul(mY(e * -.25), mX(1.42)) : mX(lx))); if (skin) { const n = e > 0 ? 'R' : 'L'; sbox(B, 'k_leg' + n, -2, -12, -2, 2, 0, 2, -.005 * e); sbox(B, 'k_trouser' + n, -2, -12, -2, 2, 0, 2, .25 - .005 * e); } else sbox(B, 'leg', -2, -12, -2, 2, 0, 2, -.005 * e); if (A4[2]) armor(B, 'greave', -2, -12, -2, 2, 0, 2, .3, A4[2]); if (A4[3]) armor(B, 'boot', -2, -12, -2, 2, 0, 2, .5, A4[3]);
  }
  if (skin) { bindT(9, skin.tex); flushE(9); for (const a of wear) sbox(...a); } flushE(2);
  if (p.arm[1] && p.arm[1].id === I.ELYTRA) { MA.t = T3; MOBS3D.draw.wings(MA, mMul(Tq, mMul(mT(0, 11.6 * U, 2.35 * U), mS(U * 16))), gl0, Math.sin(T3 * 1.8) * .03 + q.run * q.go * .25, sn); flushE(8); }
  if (id && isCube(id)) { const k = KIND[id] === 3 ? 3 : 0; wHd.v = 0; box(wHd, -.15, -.15, -.15, .15, id === T.BEDROLL ? -.05 : .15, .15, FACE[id], ES, k ? 255 : EB, { M: mMul(H1, mMul(mT(0, -10.5 * U, -2.8 * U), mY(.75))), kind: k }); flushC(wHd); }
  else if (id) { const k = ITEM[id].kind, z = k === 'tool' ? .9 : k === 'bow' ? .8 : .5; const M1 = mMul(H1, mMul(mT(0, -9.4 * U, k === 'tool' ? 0 : -1.5 * U), mMul(mY(Math.PI / 2), mMul(mZ(k === 'tool' ? -.75 : k === 'bow' ? -Math.PI / 4 : 0), k === 'tool' ? mT(.33 * z, .33 * z, 0) : mT(k === 'bow' ? -.05 : .06, 0, 0))))); icon(bladed(id) ? mMul(M1, AROUND) : M1, k === 'bow' && own ? bowPic(p.bow) : id, z); flushE(); }
}
let dollY = 0, dollP = 0; const wrapA = a => a - Math.round(a / TAU) * TAU;
// a player standing in the world: this one or somebody else. Falls over when beaten.
function playerInWorld(p) {
  const o = p.po; if (!o || p.deathT > 1.3) return; const yaw = p.boat ? p.boat.yaw : o.yaw, k = p.alive ? 0 : ease(clamp(p.deathT / .5, 0, 1)); litAt(null, p.x, p.y + 1, p.z); ER = p.hurtT > 0 || k ? .45 : 0;
  let M = mMul(camRel(p.x, p.y - (p.boat ? .5 : 0), p.z), mY(yaw)); if (k) M = mMul(M, mMul(mT(0, .16 * k, 0), mZ(k * Math.PI / 2)));
  drawChase(M, p, { hy: clamp(wrapA(p.yaw - yaw), -1.1, 1.1), hp: clamp(p.pitch, -1.3, 1.3), lx: 0 }); ER = 0;
}
// live character in the inventory: head, body and eyes follow the mouse
let figure = null;   // { canvas, skin }: a skin being tried on
function doll(dt) {
  const c2 = figure ? figure.canvas : $('charCv3'), b = c2 && c2.getBoundingClientRect(); if (!b || !b.width || !E0) return;   // only the inventory shows you
  const w = Math.min(cv.width, Math.round(b.width * 3)), h = Math.min(cv.height, Math.round(w * b.height / b.width)), W2 = Math.round(b.width * 2), H2 = Math.round(b.height * 2); if (c2.width !== W2 || c2.height !== H2) { c2.width = W2; c2.height = H2; }
  const dx = mouse.x - (b.left + b.width / 2), dy = mouse.y - (b.top + b.height * .24), k = Math.min(1, dt * 14); dollY = lerp(dollY, Math.atan(dx / 130), k); dollP = lerp(dollP, -Math.atan(dy / 150), k);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(.012, .014, .022, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
  bindT(1, texI); bindT(2, texS); bindT(0, texA, gl.TEXTURE_2D_ARRAY); const keep = E0, p = G.player, base = mMul(mT(0, 0, -4.75), mMul(mX(.09), mT(0, -.94, 0))); ES = 255; EB = 0; ER = p.hurtT > 0 ? .45 : 0;
  E0 = Object.assign({}, keep, { vp: persp(.5, w / h, .1, 20), sun: [0, 1, 0], lit: norm3([.45, .55, .8]), litC: [1.5, 1.42, 1.3], amb: [.62, .66, .78], held: [0, 0, 0], glow: [0, 0, 0], fog: [900, 1000, 0, 0], deep: 0, expo: 1.05, out: 1, shOn: 0 });
  drawChase(mMul(base, mY(Math.PI + dollY * .32)), p, { doll: true, skin: figure ? figure.skin : mySkin, hy: dollY * .4, hp: dollP * .4, lx: -clamp(dollY * 1.2, -1, 1) || .001 }); ER = 0; E0 = keep;
  gl.disable(gl.SCISSOR_TEST); const x = c2.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, cv.height - h, w, h, 0, 0, W2, H2);
}

// You on the title screen, standing on a block of grass next to the buttons. Head and body turn to the mouse. The place is
// the element #heroBox. It is drawn on its own with smooth edges and then laid over the finished picture.
const HERO = { x: 0, y: 0, at: -1e9, touch: false, turn: -.5, nod: 0, swing: 0, t: null };
for (const n of ['pointermove', 'pointerdown']) addEventListener(n, e => { HERO.x = e.clientX; HERO.y = e.clientY; HERO.at = performance.now(); HERO.touch = e.pointerType !== 'mouse'; }, { passive: true });
document.addEventListener('mouseleave', () => { HERO.at = -1e9; });   // nobody to look at
function heroPicture(w, h) {
  let o = HERO.t; if (o && o.w === w && o.h === h) return o; if (o) { gl.deleteFramebuffer(o.m); gl.deleteRenderbuffer(o.c); gl.deleteRenderbuffer(o.z); freeOne(o); }
  o = HERO.t = newTarget(w, h, false, gl.RGBA8); o.m = gl.createFramebuffer(); o.c = gl.createRenderbuffer(); o.z = gl.createRenderbuffer(); const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindFramebuffer(gl.FRAMEBUFFER, o.m);
  gl.bindRenderbuffer(gl.RENDERBUFFER, o.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.c); gl.bindRenderbuffer(gl.RENDERBUFFER, o.z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.z); return o;
}
function hero(dt) {
  const el = $('heroBox'), b = el && el.getBoundingClientRect(); if (!b || b.width < 8 || b.height < 8) return; const d = cv.width / innerWidth, w = Math.round(b.width * d), h = Math.round(b.height * d), X = Math.round(b.left * d), Y = cv.height - Math.round(b.top * d) - h;
  // where to look: at the mouse, or at the finger for a while after a touch, otherwise around
  const seen = performance.now() - HERO.at < (HERO.touch ? 3500 : 1e8), R = b.height * .8, tx = seen ? Math.atan((HERO.x - b.left - b.width / 2) / R) : -.35 + Math.sin(T3 * .45) * .5, ty = seen ? -Math.atan((HERO.y - b.top - b.height * .2) / R) : Math.sin(T3 * .31) * .14, k = 1 - Math.exp(-dt * (seen ? 11 : 2.5));
  HERO.turn = lerp(HERO.turn, tx, k); HERO.nod = lerp(HERO.nod, ty, k); HERO.swing = Math.max(0, HERO.swing - dt * 2.6);
  const o = heroPicture(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, o.m); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
  bindT(1, texI); bindT(2, texS); bindT(0, texA, gl.TEXTURE_2D_ARRAY); const keep = E0, eu = skyNow(G.time).dusk; ES = 255; EB = 0; ER = 0;
  E0 = Object.assign({}, keep, { vp: persp(.42, w / h, .1, 30), sun: [0, 1, 0], lit: norm3([-.5, .62, .7]), litC: [lerp(1.55, 1.7, eu), lerp(1.45, 1.12, eu), lerp(1.3, .82, eu)], amb: [.56, .60, .72], held: [0, 0, 0], glow: [0, 0, 0], fog: [900, 1000, 0, 0], deep: 0, end: 0, expo: 1.05, out: 1, shOn: 0 });
  const base = mMul(mT(0, 0, -7.35), mMul(mX(.17), mT(0, -.52, 0))), you = Object.create(G.player); Object.assign(you, { arm: [null, null, null, null], swing: HERO.swing, boat: null, bow: 0, eat: 0, hurtT: 0, po: null }); Object.defineProperty(you, 'held', { value: null });
  wHd.v = 0; box(wHd, -.5, -1, -.5, .5, 0, .5, FACE[T.GRASS], 255, 0, { M: mMul(base, mY(-.62)) }); flushC(wHd);
  drawChase(mMul(base, mY(Math.PI + HERO.turn * .34)), you, { doll: true, skin: mySkin, hy: HERO.turn * .56, hp: HERO.nod * .8, lx: -clamp(HERO.turn * .9, -1, 1) || .001 }); E0 = keep;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.m); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(X, Y, w, h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); full(PR.pic, o.t); tri(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null); gl.viewport(0, 0, cv.width, cv.height);
}

// ---- light and weather of the moment, handed to every shader
let E0 = null;
const U4 = { uVP: 'vp', uVPm: 'vp', uShM: 'shM' }, U3 = { uSun: 'sun', uLit: 'lit', uLitC: 'litC', uAmb: 'amb', uTop: 'top', uHor: 'hor', uGlow: 'glow', uFogC: 'fogC', uHeld: 'held', uCam: 'cam', uShP: 'shP' }, U1 = { uTime: 'time', uExpo: 'expo', uOut: 'out', uShOn: 'shOn', uNight: 'night', uDeep: 'deep', uEnd: 'end' }, U2 = { uRes: 'res', uNF: 'nf', uTan: 'tan' };
function env(P, E) { gl.useProgram(P.p); const u = P.u; if (P.env === E) return u; P.env = E; for (const k in U4) if (u[k] && E[U4[k]]) gl.uniformMatrix4fv(u[k], false, E[U4[k]]); for (const k in U3) if (u[k] && E[U3[k]]) gl.uniform3fv(u[k], E[U3[k]]); for (const k in U1) if (u[k]) gl.uniform1f(u[k], E[U1[k]] || 0); for (const k in U2) if (u[k] && E[U2[k]]) gl.uniform2fv(u[k], E[U2[k]]); if (u.uFog) gl.uniform4fv(u.uFog, E.fog); return u; }
function flushE(unit = 1) { if (!ev) return; let u; if (inShadow) { const P = PR.shEnt; gl.useProgram(P.p); u = P.u; gl.uniformMatrix4fv(u.uShM, false, E0.shM); } else u = env(PR.ent, E0); gl.uniform1i(u.uTex, unit); gl.bindVertexArray(dynE.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dynE.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(eb, 0, ev * 28), gl.STREAM_DRAW); gl.drawElements(gl.TRIANGLES, ev / 4 * 6, gl.UNSIGNED_INT, 0); ev = 0; }
function flushC(w, cut = .4, flash = 0) { if (!w.v) return; let u; if (inShadow) { const P = PR.shChunk; gl.useProgram(P.p); u = P.u; gl.uniformMatrix4fv(u.uShM, false, E0.shM); } else { u = env(PR.chunk, E0); gl.uniform1f(u.uCut, cut); gl.uniform1f(u.uFlash, flash); gl.uniform1f(u.uFade, 0); } gl.uniform1i(u.uTex, 0); gl.uniform3f(u.uO, 0, 0, 0); gl.uniform3f(u.uW, 0, 0, 0); gl.bindVertexArray(dynC.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dynC.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(w.buf, 0, w.v * 20), gl.STREAM_DRAW); gl.drawElements(gl.TRIANGLES, w.v / 4 * 6, gl.UNSIGNED_INT, 0); w.v = 0; }
const SKYC = { night: [[.0028, .0052, .0165], [.009, .017, .044], [.028, .040, .084]], dusk: [[.050, .075, .23], [.42, .21, .17], [.125, .112, .165]], day: [[.055, .175, .55], [.30, .50, .79], [.175, .225, .325]] };
// light in the End: always the same pale violet glow, from high above
const ENDSKY = { sun: [0, -1, 0], lit: norm3([.42, .82, .38]), litC: [.50, .43, .60], top: [.011, .006, .020], hor: [.030, .015, .046], amb: [.235, .200, .285], glow: [0, 0, 0], night: 0, dusk: 0, day: 0 };
function skyNow(t) {
  const a = sunAngle(t), sun = norm3([Math.cos(a), Math.sin(a), .42]), e = sun[1], dy = ease((e - .03) / .34), nt = ease((-e - .03) / .22), du = clamp(1 - dy - nt, 0, 1), m = i => [0, 1, 2].map(k => SKYC.day[i][k] * dy + SKYC.night[i][k] * nt + SKYC.dusk[i][k] * du), up = e > -.03;
  const s = up ? ease((e + .03) / .2) : ease((-e - .05) / .25), c = up ? mix3([1.55, .66, .25], [1.42, 1.27, 1.04], ease(e / .45)) : [.11, .165, .32];
  return { sun, lit: up ? sun : sun.map(v => -v), litC: c.map(v => v * s), top: m(0), hor: m(1), amb: m(2), glow: [1.05 * du + .16 * dy, .40 * du + .14 * dy, .13 * du + .09 * dy], night: nt, dusk: du, day: dy };
}

// ---- how fast is this computer? step down until it runs smoothly
let perfT = 0, perfN = 0, perfWait = 4, slowN = 0;
const gpuName = (() => { try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { return ''; } })();
const guessTier = () => /swiftshader|llvmpipe|software|basic render/i.test(gpuName) ? 0 : TOUCH || /intel|mali|powervr|adreno \(tm\) [1-5]/i.test(gpuName) ? 1 : 2;
const TIERS = { fast: 0, fancy: 1, shaders: 2 };
function applyGfx() { const g = OPT.gfx; scale = 1; perfWait = 4; slowN = 0; setTier(g in TIERS ? TIERS[g] : OPT.auto === undefined ? guessTier() : OPT.auto); }
function perf(dt) {
  if (OPT.gfx !== 'auto' || document.hidden || STATE === 'loading') return; if (perfWait > 0) { perfWait -= dt; perfT = perfN = 0; return; }
  perfT += dt; perfN++; if (perfT < 2) return; const fps = perfN / perfT; perfT = perfN = 0; slowN = fps < 42 ? slowN + 1 : 0; if (slowN < 2) return; slowN = 0; perfWait = 3;
  if (scale > .72) scale -= .15; else if (Q > 0) { setTier(Q - 1); scale = Q ? .85 : 1; OPT.auto = Q; saveOpt(); } else if (scale > .5) scale -= .12;
}
function resize() { const d = Math.min(window.devicePixelRatio || 1, TOUCH ? 1.5 : 2), w = Math.max(16, Math.round(innerWidth * d)), h = Math.max(16, Math.round(innerHeight * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }

let fovK = 1, bobS = 0, bank = 0, viewNow = null, wantShot = null;
// draw between two ticks: everything is moved to its in-between place, drawn, and put back
function render3(dt, al = 1) {
  if (STG && STG.live) { FILM.frame(dt); return; }
  T3 += dt; DT = dt; if (Q < 0) applyGfx(); perf(dt); const p = G.player, back = []; if ((STATE === 'paused' && !SHARE.role) || STATE === 'loading') al = 1;
  const slide = o => { if (o.ox === undefined || Math.abs(o.ox - o.x) + Math.abs(o.oy - o.y) + Math.abs(o.oz - o.z) > 4) return; back.push([o, o.x, o.y, o.z]); o.x = lerp(o.ox, o.x, al); o.y = lerp(o.oy, o.y, al); o.z = lerp(o.oz, o.z, al); };
  slide(p); const pa = p.anim, pb0 = p.bob; if (p.oanim !== undefined) { p.anim = lerp(p.oanim, pa, al); p.bob = lerp(p.obob, pb0, al); }
  const my = []; for (const m of G.mobs) { slide(m); if (m.oyaw !== undefined) { my.push([m, m.yaw, m.anim]); m.yaw = turn(m.oyaw, m.yaw, al); m.anim = lerp(m.oanim, m.anim, al); } } for (const b of G.boats) { slide(b); my.push([b, b.yaw, 0]); b.yaw = turn(b.oyaw, b.yaw, al); } G.drops.forEach(slide); G.proj.forEach(slide); G.parts.forEach(slide);
  try { drawAll(dt); } finally { for (const [o, x, y, z] of back) { o.x = x; o.y = y; o.z = z; } for (const [m, y, a] of my) { m.yaw = y; m.anim = a; } p.anim = pa; p.bob = pb0; }
}
function drawAll(dt) {
  PLAYERS3.pose(G.player, STATE === 'paused' && !SHARE.role ? 0 : dt); PLAYERS3.frame(dt); resize(); stream(G.film ? 3 : STATE === 'loading' ? 26 : STATE === 'paused' || G.isTitle ? 4 : 5); if (invOpen || figure) doll(dt);
  const p = G.player, look3 = G.isTitle || !!G.film; let ey = eye(p); p.eyeS = p.eyeS === undefined || Math.abs(p.eyeS - ey) > 1.2 ? ey : lerp(p.eyeS, ey, Math.min(1, dt * 16)); ey = p.eyeS;
  bobS = lerp(bobS, p.onGround && !third && OPT.bob ? clamp(Math.hypot(p.vx, p.vz) / 6, 0, 1) : 0, Math.min(1, dt * 9)); const bobA = bobS; let yaw = p.yaw, pit = p.pitch, roll = Math.cos(p.bob * 1.5) * .0045 * bobA;
  if (!p.alive) { const k = ease(p.deathT / .9); roll = k * .75; ey -= k * 1.1; } if (p.hurtT > 0) roll += Math.sin(p.hurtT / .3 * Math.PI) * .07; if (G.shake > 0) { yaw += Math.sin(T3 * 61) * G.shake * .03; pit += Math.cos(T3 * 53) * G.shake * .03; }
  { const w = p.glide ? clamp(wrapA(p.yaw - (p.yawWas === undefined ? p.yaw : p.yawWas)) / Math.max(dt, .004) * .16, -.42, .42) : 0; p.yawWas = p.yaw; bank = lerp(bank, w, Math.min(1, dt * 4)); roll -= third === 2 ? 0 : bank; } if (G.film) roll = G.film.roll; if (third === 2) { yaw += Math.PI; pit = -pit; }
  const d = dirOf(yaw, pit), rx = Math.cos(yaw), rz = -Math.sin(yaw); camX = p.x + rx * Math.sin(p.bob * 1.5) * .035 * bobA; camY = ey + Math.abs(Math.cos(p.bob * 1.5)) * .05 * bobA; camZ = p.z + rz * Math.sin(p.bob * 1.5) * .035 * bobA;
  if (third) { const h = ray(p.x, ey, p.z, -d[0], -d[1], -d[2], 4.2, true), t = (h ? h.t : 4.2) - .25; third3 = Math.min(t, lerp(third3, t, Math.min(1, dt * 12))); camX -= d[0] * third3; camY -= d[1] * third3; camZ -= d[2] * third3; } else third3 = 1;
  fovK = lerp(fovK, (p.run ? 1.1 : 1) * (p.fly && p.run ? 1.06 : 1) * (1 - p.bow * .16) * (p.under ? .92 : 1) * (p.glide ? 1 + clamp((Math.hypot(p.vx, p.vy, p.vz) - 8) / 150, 0, .2) : 1), Math.min(1, dt * (p.glide ? 3 : 7)));
  const px = Math.sqrt(Math.min(1, (Q > 1 ? 2.7e6 : 4.2e6) / (cv.width * cv.height))) * scale, w = Q ? Math.max(8, Math.round(cv.width * px)) : cv.width, h = Q ? Math.max(8, Math.round(cv.height * px)) : cv.height;
  const asp = w / h, fov = G.film ? G.film.fov * (asp < 1 ? 1.25 : 1) : clamp(OPT.fov * Math.PI / 180 * (asp < 1 ? 1.12 : 1) * fovK, .5, 2.1), near = .06, far = Math.max(150, (RD + 2) * 16), R = [rx, 0, rz], U = [Math.sin(pit) * Math.sin(yaw), Math.cos(pit), Math.sin(pit) * Math.cos(yaw)], cr = Math.cos(roll), sr = Math.sin(roll);
  const R2 = [R[0] * cr + U[0] * sr, U[1] * sr, R[2] * cr + U[2] * sr], U2 = [U[0] * cr - R[0] * sr, U[1] * cr, U[2] * cr - R[2] * sr]; camR = R2; camU = U2;
  const view = new Float32Array([R2[0], U2[0], -d[0], 0, R2[1], U2[1], -d[1], 0, R2[2], U2[2], -d[2], 0, 0, 0, 0, 1]), VP = mul(persp(fov, asp, near, far), view), tn2 = Math.tan(fov / 2); viewNow = { VP, x: camX, y: camY, z: camZ, R: R2, U: U2, d, t: tn2, a: asp };
  // light of the moment
  const inEnd = END3.inside(p), neth = (!look3 || !!G.film) && NETHER3.inside(p), S = inEnd ? ENDSKY : neth ? NETHER3.light(p, dt) : skyNow(G.time), camIn = get(F(camX), F(camY), F(camZ)), melt = camIn === T.LAVA, wet = (camIn === T.WATER && camY < SEA + .92) || melt, open = getL(F(camX), F(camY), F(camZ), 1) / 15; eyeL = lerp(eyeL, open, Math.min(1, dt * 1.6));
  const it = p.held ? p.held.id : 0, hl = !p.alive || look3 ? null : it === T.TORCH ? [1, .57, .25] : it === T.LAMP ? [1.1, .82, .5] : it === I.EYE ? [.10, .34, .28] : null; heldL = heldL.map((v, i) => lerp(v, hl ? hl[i] : 0, Math.min(1, dt * 8)));
  const E = E0 = Object.assign({ vp: VP, cam: [camX, camY, camZ], time: T3 % 3600, held: heldL, fog: melt ? [0, 1, .9, 1] : wet ? [0, 1, .085, 1] : neth ? [Math.min(RD * 16 * .5, 58), Math.min(RD * 16 * .96, 108), .0058, 0] : [RD * 16 * (inEnd ? .7 : .58), RD * 16 * .96, inEnd ? .0012 : .0021 + S.dusk * .0012 + S.night * .0010, 0], fogC: melt ? [.75, .20, .02] : [.008 + S.day * .012, .035 + S.day * .115, .075 + S.day * .19], expo: inEnd ? 1.18 : neth ? 1.12 : lerp(1.12, .92, ease(eyeL)) * (1 + S.night * .45), deep: inEnd || neth ? 0 : 1 - ease(eyeL * 3.2), end: inEnd ? 1 : neth ? 2 : 0, out: Q ? 0 : 1, shOn: 0, res: [w, h], nf: [near, far], tan: [tn2 * asp, tn2], shM: E0 && E0.shM, shP: E0 && E0.shP }, S);
  bindT(1, texI); bindT(2, texS); bindT(8, texM); bindT(0, texA, gl.TEXTURE_2D_ARRAY); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
  if (Q) { if (!needTargets(w, h)) { setTier(0); return; } if (S.litC[0] + S.litC[2] > .001) { sunView(S.lit, look3); E.shOn = 1; } bindT(3, RT.shadow.d); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, Q ? RT.main.f : null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // terrain, near to far
  const vis = [], pl4 = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const m = VP; return [m[3] + a * m[0] + b * m[1], m[7] + a * m[4] + b * m[5], m[11] + a * m[8] + b * m[9], m[15] + a * m[12] + b * m[13]]; });
  for (const c of W.chunks.values()) { if (!c.meshed) continue; const x = c.cx * 16 - camX, z = c.cz * 16 - camZ, dd = Math.hypot(x + 8, z + 8); if (dd > RD * 16 + 14) continue; let ok = true; for (const q of pl4) { if (q[0] * (q[0] > 0 ? x + 16 : x) + q[1] * (q[1] > 0 ? H - camY : -camY) + q[2] * (q[2] > 0 ? z + 16 : z) + q[3] < 0) { ok = false; break; } } if (ok) vis.push([c, x, z, dd, clamp(1 - (T3 - c.born) / .9, 0, 1)]); }
  vis.sort((a, b) => a[3] - b[3]);
  const ground = (P, k) => { const u = env(P, E); gl.uniform1i(u.uTex, 0); if (u.uCut) { gl.uniform1f(u.uCut, .4); gl.uniform1f(u.uFlash, 0); } for (let i = 0; i < vis.length; i++) { const [c, x, z, , fd] = vis[k === 'wa' ? vis.length - 1 - i : i]; if (!c['n' + k]) continue; gl.uniform3f(u.uO, x, -camY, z); gl.uniform3f(u.uW, c.cx * 16, 0, c.cz * 16); gl.uniform1f(u.uFade, fd * fd); gl.bindVertexArray(c[k].vao); gl.drawElements(gl.TRIANGLES, c['n' + k], gl.UNSIGNED_INT, 0); } };
  ground(PR.chunk, 'op'); creatures(p, dt, look3);
  { const u = env(PR.sky, E); gl.depthMask(false); gl.uniform3fv(u.uR, R2); gl.uniform3fv(u.uU, U2); gl.uniform3fv(u.uF, d); tri(); gl.depthMask(true); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); if (G.film && G.film.sign) { gl.depthMask(false); sign3(G.film.sign); gl.depthMask(true); } overlays(p, look3);
  // water sees a copy of what is behind it
  if (Q) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.copy.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.main.f); bindT(4, RT.copy.t); bindT(5, RT.copy.d); } else gl.depthMask(false);
  ground(PR.water, 'wa'); gl.depthMask(false); beams3(p); 
  if (Q > 1 && E.shOn && !wet) { // light beams: worked out at half size, then laid over the picture
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.beams.f); gl.viewport(0, 0, RT.beams.w, RT.beams.h); const u = env(PR.beams, E); gl.uniform3fv(u.uR, R2); gl.uniform3fv(u.uU, U2); gl.uniform3fv(u.uF, d); gl.uniform1f(u.uHaze, .0024 + S.dusk * .0062 + S.night * .009); tri();
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.main.f); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); full(PR.add, RT.beams.t, [1 / RT.beams.w, 1 / RT.beams.h]); tri(); gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
  gl.depthMask(true); if ((!third && p.alive && !look3) || (G.film && G.film.pov)) hand3d(p, dt, asp, E, R2, U2, d);
  if (Q) finish(w, h, wet, E); gl.disable(gl.BLEND); gl.bindVertexArray(null); if (G.isTitle && !figure) hero(dt);
  if (wantShot) { const f = wantShot; wantShot = null; const c = document.createElement('canvas'), s = Math.min(cv.width / 16, cv.height / 9); c.width = 256; c.height = 144; c.getContext('2d').drawImage(cv, (cv.width - s * 16) / 2, (cv.height - s * 9) / 2, s * 16, s * 9, 0, 0, 256, 144); f(c.toDataURL('image/jpeg', .82)); }
}
let third3 = 1, eyeL = 1, heldL = [0, 0, 0];
function finish(w, h, wet, E) {
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); const B = RT.bloom;
  B.forEach((b, i) => { const s = i ? B[i - 1] : RT.main; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); const u = full(PR.down, s.t, [1 / s.w, 1 / s.h]); gl.uniform1f(u.uFirst, i ? 0 : 1); tri(); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[i - 1].f); gl.viewport(0, 0, B[i - 1].w, B[i - 1].h); full(PR.up, B[i].t, [1 / B[i].w, 1 / B[i].h]); tri(); } gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ldr.f); gl.viewport(0, 0, w, h); bindT(4, RT.main.t); bindT(6, B[0].t); let u = env(PR.final, E); gl.uniform1f(u.uWet, wet ? 1 : 0); gl.uniform1f(u.uBl, .055); tri();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); full(PR.fxaa, RT.ldr.t, [1 / w, 1 / h]); tri(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
}
// draw the world from the sun, so the shaders know what is in shade
let shFrame = 0, shAt = null;
function sunView(l, title) {
  const N = SHN(), RR = Math.min(RD * 16 + 8, 112), Z = RR * 1.5 + 70, r = norm3(cross3([0, 0, 1], l)), u = cross3(l, r);
  E0.shP = [1 / N, RR, 2 * RR / N];
  if (shAt && shAt.r === RR && (shFrame++ & 1)) { // the land has not moved: keep its picture and only shift it to where the camera is now
    const o = [camX - shAt.x, camY - shAt.y, camZ - shAt.z], m = E0.shM = new Float32Array(shAt.m); for (let k = 0; k < 3; k++) m[12 + k] += m[k] * o[0] + m[4 + k] * o[1] + m[8 + k] * o[2];
  } else {
    const m = E0.shM = new Float32Array([r[0] / RR, u[0] / RR, -l[0] / Z, 0, r[1] / RR, u[1] / RR, -l[1] / Z, 0, r[2] / RR, u[2] / RR, -l[2] / Z, 0, 0, 0, 0, 1]); shAt = { m, x: camX, y: camY, z: camZ, r: RR };
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.still.f); gl.viewport(0, 0, N, N); gl.clear(gl.DEPTH_BUFFER_BIT); const P = PR.shChunk; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uShM, false, m); gl.uniform1f(P.u.uTime, E0.time); gl.uniform1i(P.u.uTex, 0);
    for (const c of W.chunks.values()) { if (!c.nop) continue; const x = c.cx * 16 - camX, z = c.cz * 16 - camZ; if (Math.hypot(x + 8, z + 8) > RR + 10) continue; gl.uniform3f(P.u.uO, x, -camY, z); gl.uniform3f(P.u.uW, c.cx * 16, 0, c.cz * 16); gl.bindVertexArray(c.op.vao); gl.drawElements(gl.TRIANGLES, c.nop, gl.UNSIGNED_INT, 0); }
  }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.still.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.shadow.f); gl.blitFramebuffer(0, 0, N, N, 0, 0, N, N, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.shadow.f); gl.viewport(0, 0, N, N);
  inShadow = true; creatures(G.player, 0, title); inShadow = false;
}
function sign3(s) { const X = s.x - camX, Y = s.y - camY, Z = s.z - camZ, c = Math.cos(s.turn || 0) * s.size, n = Math.sin(s.turn || 0) * s.size, k0 = EK, g0 = EG; ev = 0; EK = 255; EG = Math.min(255, s.glow / 8 * 255); for (const [a, b, u, v] of [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]]) { const p = a * c - b * n, q = a * n + b * c; evx(X + camR[0] * p + camU[0] * q, Y + camR[1] * p + camU[1] * q, Z + camR[2] * p + camU[2] * q, u, v, 255, 255, 255, 255 * (s.a === undefined ? 1 : s.a)); } bindT(9, s.tex); flushE(9); EK = k0; EG = g0; }
const camRel = (x, y, z) => mT(x - camX, y - camY, z - camZ);
function creatures(p, dt, title) {
  ev = 0; ER = 0; wDy.v = 0; const main = !inShadow;
  if (main) { for (const m of G.mobs) if (!m.d.own) shadow(m.x, m.y, m.z, m.r * 1.15); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); flushE(); gl.disable(gl.BLEND); } MA.t = T3;
  for (const m of G.mobs) { litAt(m, m.x, m.y + .6, m.z); ER = m.hurtT > 0 ? .5 : 0; let M = mMul(camRel(m.x, m.y, m.z), mY(m.yaw)); if (m.dying && !m.d.boss) { const k = clamp(m.dying / .45, 0, 1); M = mMul(M, mMul(mT(0, m.r * .35 * k, 0), mZ(ease(k) * Math.PI / 2))); } MOBS3D.draw[m.type](MA, M, m, Math.sin(m.anim) * .8 * m.gait); } ER = 0; for (const b of G.boats) { litAt(b, b.x, b.y + .4, b.z); MOBS3D.draw.boat(MA, mMul(camRel(b.x, b.y, b.z), mMul(mY(b.yaw), mZ(Math.sin(T3 * 1.4 + b.x) * .02 + Math.sin(b.rock * 30) * b.rock * .25))), b, 0); } flushE(8);
  if (main && third && p.alive) shadow(p.x, p.y, p.z, .4); if (main) for (const q of G.film ? G.film.actors : PLAYERS3.list) if ((q.seen || G.film) && q.alive) shadow(q.x, q.y, q.z, .4);
  for (const q of G.drops) { const pop = ease((q.age || 0) / .18), M = mMul(camRel(q.x, q.y + .17 + Math.sin((q.a || 0) * 1.6) * .05, q.z), mMul(mY(q.a), mS(pop))), id = q.slot.id; litAt(null, q.x, q.y + .1, q.z); if (main) shadow(q.x, q.y, q.z, .16); if (isCube(id)) { const s = .13, k = KIND[id] === 3 ? 3 : 0, h = id === T.BEDROLL ? -.04 : s; for (let i = 0; i < (q.slot.n > 1 ? 2 : 1); i++) box(wDy, -s + i * .07, -s + i * .09, -s + i * .06, s + i * .07, h + i * .09, s + i * .06, FACE[id], ES, k ? 255 : EB, { M, kind: k }); } else icon(M, id, .46); }
  for (const a of G.proj) { litAt(null, a.x, a.y, a.z); if (a.fire) { const M = mMul(camRel(a.x, a.y, a.z), mMul(mY(T3 * 5), mX(T3 * 4))); const h = a.fire > 1, s = h ? .55 : 1; cube(M, -.24 * s, -.24 * s, -.24 * s, .24 * s, .24 * s, .24 * s, h ? '#ffe08a' : '#e9b8ff', 255, h ? 4 : 5); cube(mMul(M, mY(.8)), -.32 * s, -.15 * s, -.32 * s, .32 * s, .15 * s, .32 * s, h ? '#ff7a24' : '#a45cff', 255, 3); continue; } if (!a.stuck) { a.ry = Math.atan2(-a.vx, -a.vz); a.rx = Math.atan2(a.vy, Math.hypot(a.vx, a.vz)); } const M = mMul(camRel(a.x, a.y, a.z), mMul(mY(a.ry || 0), mX(a.rx || 0))); cube(M, -.025, -.025, -.1, .025, .025, .5, a.mob ? '#e9e3b4' : '#8a5a2e'); cube(M, -.05, -.05, -.2, .05, .05, -.08, a.mob ? '#7fbf6a' : '#c3c8d0'); if (!a.mob) cube(M, -.06, -.01, .36, .06, .01, .52, '#ffffff'); }
  lid3(dt); if (main) bits();
  flushC(wDy); if (main) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } flushE(); if (!title) { if (third || (inShadow && p.alive)) playerInWorld(p); for (const q of PLAYERS3.list) if (q.seen) playerInWorld(q); } if (G.film) for (const q of G.film.actors) playerInWorld(q); if (main) gl.disable(gl.BLEND);
}
// particles: chips cut from block textures, or plain coloured specks, always facing you
function bits() {
  const r = camR, u = camU;
  for (const a of G.parts) {
    const k = a.life / a.max, s = a.size * (a.lay !== undefined ? Math.min(1, k * 3) : .35 + .65 * k) * .5, x = a.x - camX, y = a.y - camY, z = a.z - camZ; litAt(null, a.x, a.y, a.z);
    if (a.lay !== undefined) { wDy.need(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) wDy.p(x + (r[0] * i + u[0] * j) * s, y + (r[1] * i + u[1] * j) * s, z + (r[2] * i + u[2] * j) * s, a.u + (i > 0 ? 3 : 0), a.v + (j > 0 ? 3 : 0), a.lay, ES, EB, 127, 0, 6); }
    else { const c = a.c; if (a.glow) { EK = 255; EG = Math.min(255, a.glow * (a.blink ? .5 + .5 * Math.sin(a.life * 5) : 1) / 8 * 255); } const al = Math.min(1, k * 4) * 255; if (a.star !== undefined) { const t = a.star + a.life * a.spin, co = Math.cos(t), si = Math.sin(t); for (const [A, B] of [[1.5, .34], [.34, 1.5]]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = (i * A * co - j * B * si) * s, Y = (i * A * si + j * B * co) * s; evx(x + r[0] * X + u[0] * Y, y + r[1] * X + u[1] * Y, z + r[2] * X + u[2] * Y, WU, WVV, c[0], c[1], c[2], al); } EK = EG = 0; continue; } for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) evx(x + (r[0] * i + u[0] * j) * s, y + (r[1] * i + u[1] * j) * s, z + (r[2] * i + u[2] * j) * s, WU, WVV, c[0], c[1], c[2], al); EK = EG = 0; }
  }
}
function shadow(x, y, z, r) { let k = 0, Y = F(y + .05); while (k < 5 && !S3[get(F(x), Y - 1, F(z))]) { Y--; k++; } if (k >= 5) return; const a = (Q ? 46 : 95) * (1 - k / 5), X = x - camX, V = Y - camY + .015, Z = z - camZ; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) evx(X + u * r, V, Z + v * r, WU, WVV, 0, 0, 0, a); }
// ---- chests. The lid springs open, the window follows; when everybody is done it falls shut.
const lids = new Map(), lidAt = (x, y, z) => (y + 1) * PL + ((z & 15) + 1) * PS + (x & 15) + 1; let opening = null;
function openChest(k) { if (opening || invOpen) return; opening = { k, t: .24, ready: SHARE.role !== 'guest' }; sfx('chest'); hand3('use'); if (SHARE.role === 'guest') SHARE.look(k, 'chest'); }
function chestReady(k) { if (!opening) { if (k) openInventory(k); return; } if (opening.k !== k) { opening = null; return; } opening.ready = true; }
function openTick(dt) { if (!opening) return; opening.t -= dt; const p = G.player; if (!p.alive || STATE !== 'playing' || !isChest(get(...opening.k.split(',').map(Number)))) { opening = null; SHARE.closed(); return; } if (opening.t <= 0 && opening.ready) { const k = opening.k; opening = null; openInventory(k); } }
function lid3(dt) {
  if (!inShadow) {
    const want = new Set(SHARE.lids), own = (invOpen && chestKey) || (opening && opening.k); if (own) want.add(own);
    for (const k of want) if (!lids.has(k)) { const [x, y, z] = k.split(',').map(Number), c = chunkAt(x, z); if (!c || !isChest(get(x, y, z))) continue; lids.set(k, { x, y, z, a: 0, v: 0, d: DIRN[get(x, y, z)], hits: 0 }); (c.skips = c.skips || new Set()).add(lidAt(x, y, z)); c.dirty = c.urgent = true; if (k !== own) sfxAt(nearMe(x, y, z), 'chest'); }
    const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (const [k, l] of lids) { const open = want.has(k); if (open) l.hits = 0; if (!isChest(get(l.x, l.y, l.z))) { lidDone(k); continue; }
      for (let i = 0; i < n; i++) { l.v += (open ? (1 - l.a) * 105 - l.v * 12 : -(7 + 15 * Math.min(1, l.a))) * h; l.a += l.v * h; if (l.a <= 0) { l.a = 0; if (!open && l.v < 0) { if (!l.hits++) sfxAt(nearMe(l.x, l.y, l.z), 'thunk'); l.v = l.hits < 3 ? -l.v * .2 : 0; } } } if (!open && l.hits > 2) lidDone(k); }
  }
  for (const l of lids.values()) {
    const X = l.x - camX, Y = l.y - camY, Z = l.z - camZ, s = getL(l.x, l.y + 1, l.z, 1) * 17, b = getL(l.x, l.y + 1, l.z, 0) * 17, f = FACE[T.CHEST], h = .547, B = mMul(mT(X + .5, Y, Z + .5), mY(-l.d * Math.PI / 2)); ES = s; EB = b;
    box(wDy, -.4375, 0, -.4375, .4375, h, .4375, f, s, b, { v0: 0, v1: 10, M: B }); cube(B, -.36, h, -.36, .36, h + .003, .36, '#1d110a'); cube(B, -.30, h + .002, -.30, .30, h + .005, .30, '#120a05');
    const L3 = mMul(B, mMul(mT(-.4375, h, -.4375), mX(-l.a * 1.42))); box(wDy, 0, 0, 0, .875, .328, .875, f, s, b, { v0: 10, v1: 16, M: L3 }); cube(L3, .07, -.004, .07, .805, 0, .805, '#2a190e');
  }
}
function lidDone(k) { const l = lids.get(k), c = W && chunkAt(l.x, l.z); lids.delete(k); if (c && c.skips) { c.skips.delete(lidAt(l.x, l.y, l.z)); c.dirty = c.urgent = true; } }
// what a block looks like to the touch, for the outline
function shapeOf(id, x, y, z) { const P = PART[id] && (BASE[id] === T.GATE ? [turnBox([0, 5, OPEN[id] ? 7 : 7, 16, 16, OPEN[id] ? 15 : 9], DIRN[id])] : boxesAt(id, x, y, z, true)); if (P && P.length) return [0, 1, 2, 3, 4, 5].map(i => (i < 3 ? Math.min : Math.max)(...P.map(b => b[i])) / 16); return id === T.TORCH ? [.38, 0, .38, .62, .66, .62] : CROSS.has(id) ? [.14, 0, .14, .86, id === T.TALLGRASS || id === T.WHEAT ? .92 : .68, .86] : [0, 0, 0, 1, 1, 1]; }
function overlays(p, title) {
  if (!title) for (const o of PLAYERS3.list) { const c = o.crack; if (!c || !o.seen) continue; const id = get(c[0], c[1], c[2]); if (!id) continue; const X = c[0] - camX, Y = c[1] - camY, Z = c[2] - camZ, b = shapeOf(id, c[0], c[1], c[2]), e = .0025, k = L['crack' + clamp(c[3] | 0, 0, 9)]; box(wDy, X + b[0] - e, Y + b[1] - e, Z + b[2] - e, X + b[3] + e, Y + b[4] + e, Z + b[5] + e, [k, k, k, k], 255, 200, {}); gl.depthMask(false); flushC(wDy, .02); gl.depthMask(true); }
  if (title || !aim || !p.alive || STATE !== 'playing' || invOpen) return; const X = aim.x - camX, Y = aim.y - camY, Z = aim.z - camZ, b = shapeOf(aim.id, aim.x, aim.y, aim.z), e = .0025, D = Math.hypot(X + .5, Y + .5, Z + .5), t = .0035 + D * .0011, M = mT(X, Y, Z), lo = [b[0] - e, b[1] - e, b[2] - e], hi = [b[3] + e, b[4] + e, b[5] + e];
  if (p.mine.p > 0 && p.mine.x === aim.x && p.mine.y === aim.y && p.mine.z === aim.z) { const k = L['crack' + Math.min(9, p.mine.p * 10 | 0)]; box(wDy, X + lo[0], Y + lo[1], Z + lo[2], X + hi[0], Y + hi[1], Z + hi[2], [k, k, k, k], 255, 200, {}); gl.depthMask(false); flushC(wDy, .02); gl.depthMask(true); }
  if (aimM) return; ES = 0; EB = 0; EK = 255; EG = 0; ev = 0;
  for (const a of [0, 1, 2]) for (const i of [0, 1]) for (const j of [0, 1]) { const o = [lo[0], lo[1], lo[2]], q = [hi[0], hi[1], hi[2]], B = (a + 1) % 3, c = (a + 2) % 3, vb = i ? hi[B] : lo[B], vc = j ? hi[c] : lo[c]; o[a] -= t; q[a] += t; o[B] = vb - t; q[B] = vb + t; o[c] = vc - t; q[c] = vc + t; cube(M, ...o, ...q, '#000000', 150); }
  EK = EG = 0; flushE();
}
// pillars of light over the place your goal points at, and the light between a crystal and the dragon
function beams3() {
  const pillar = (x, y0, z, col, s, a, str) => { const bx = x - camX, bz = z - camZ, dist = Math.hypot(bx, bz); if (dist > 420) return; const k = Math.min(1, RD * 13 / Math.max(1, dist)), fade = clamp((dist - 3) / 9, .25, 1), M = mMul(mT(bx * k, 0, bz * k), mY(T3 * .6)); for (const [w, al, c] of [[s, a, col], [s * .45, a * 1.6, '#ffffff']]) cube(M, -w, y0 - camY, -w, w, y0 + 190 - camY, w, c, Math.min(255, al * fade), str); };
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE); const t = G.isTitle ? null : GOALS3.target(); if (t && t.beam) pillar(t.x, t.y, t.z, t.c, .16, 62, 1.3);
  const ln = END3.link(); if (ln) { // a rope of light that winds towards the dragon
    const A = [ln.a.x, ln.a.y + 1, ln.a.z], v = [ln.b.x - A[0], ln.b.y + 1.2 - A[1], ln.b.z - A[2]], l = Math.hypot(...v), Z = v.map(q => q / l), X = norm3(cross3([0, 1, .01], Z)), Y = cross3(Z, X), M = [X[0], Y[0], Z[0], A[0] - camX, X[1], Y[1], Z[1], A[1] - camY, X[2], Y[2], Z[2], A[2] - camZ];
    cube(M, -.09, -.09, 0, .09, .09, l, '#ff8df0', 150, 3); for (let i = 0, n = Math.ceil(l / 1.1); i < n; i++) { const s = (i + T3 * 2.2 % 1) * 1.1, w = .2 + Math.sin(i * .9 - T3 * 5) * .06; if (s < l) cube(mMul(M, mMul(mT(0, 0, s), mZ(s * .9 + T3 * 2))), -w, -w, -.1, w, w, .1, '#c47bff', 110, 3); }
  }
  const D3 = END3.boss(); if (D3 && D3.dying) { const k = Math.min(1, D3.dying / 5), R = mulberry32(77), C = camRel(D3.x, D3.y + 1.2, D3.z); for (let i = 0, n = 4 + k * 22 | 0; i < n; i++) { const M = mMul(C, mMul(mY(R() * TAU + T3 * (.3 + R() * .5)), mX(R() * TAU + T3 * .3))), l = (6 + R() * 16) * (.3 + k * .7), w = .10 + R() * .22; cube(M, -w, -w, 0, w, w, l, i & 1 ? '#a45cff' : '#e2c4ff', 26 + k * 44, 1.3); } }
   flushE(); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}

// ---------------------------------------------------------------------
//  Your own hand
// ---------------------------------------------------------------------
const HS = { n: 0, k: '', t: 1, id: 0, next: 0, eq: 1, down: false, sy: 0, vy: 0, wx: 0, wy: 0, yaw: 0, pit: 0, bow: 0, eat: 0, sun: 1, use: 0, sel: 0, last: null };
const HDUR = { mine: .28, hit: .3, place: .24, use: .3, shoot: .32 };
const bowPic = b => b > .9 ? 0 : b > .55 ? 97 : b > .08 ? 96 : I.BOW;
// 0→1→0 with a small wind-up; starts and ends at rest, so loops join up without a jerk
const chop = t => t < .16 ? -.16 * smooth(t / .16) : t < .46 ? lerp(-.16, 1, smooth((t - .16) / .3)) : 1 - smooth((t - .46) / .54);
function hand3d(p, dt, asp, E, R, U, d) {
  const h = HS, held = p.held, id = held ? held.id : 0;
  if (p.actN !== h.n) { h.n = p.actN; if (p.actK !== 'mine' || h.k !== 'mine' || h.t >= 1) { if (h.t > .55 || p.actK !== h.k) { h.t = h.t < 1 && p.actK === h.k ? h.t - .55 : 0; h.k = p.actK; } } }
  if (h.t < 1) { h.t += dt / HDUR[h.k]; if (h.t >= 1) h.t = h.k === 'mine' && p.mine.p > 0 && mouse.l ? h.t - 1 : 1; }
  // changing item: the old one drops out of view, the new one comes up
  if (id !== h.next || p.sel !== h.sel) { h.next = id; h.sel = p.sel; if (id !== h.id || held !== h.last) h.down = true; } h.last = held; if (h.down) { h.eq -= dt * 7.5; if (h.eq <= 0) { h.eq = 0; h.id = h.next; h.down = false; } } else { if (h.id !== h.next) h.down = true; h.eq = Math.min(1, h.eq + dt * 4.6); }
  const up = h.down ? smooth(h.eq) : 1 - Math.pow(1 - h.eq, 3) * (1 - h.eq * .0);
  // the hand lags a little behind jumps, landings and turns
  const want = clamp(-p.vy * .011, -.1, .11) * (p.fly ? .3 : 1), st = Math.min(dt, .033); for (let i = 0; i < 2; i++) { h.vy += ((want - h.sy) * 190 - h.vy * 17) * st / 2; h.sy += h.vy * st / 2; }
  h.wx = lerp(h.wx, clamp(wrapA(p.yaw - h.yaw) / Math.max(dt, .004) * .012, -.11, .11), Math.min(1, dt * 9)); h.wy = lerp(h.wy, clamp((p.pitch - h.pit) / Math.max(dt, .004) * .012, -.08, .08), Math.min(1, dt * 9)); h.yaw = p.yaw; h.pit = p.pitch;
  h.bow = lerp(h.bow, p.bow, Math.min(1, dt * 14)); h.eat = lerp(h.eat, p.eat > 0 ? 1 : 0, Math.min(1, dt * 11));
  const s = h.t < 1 ? h.t : 0, big = h.k === 'mine' || h.k === 'hit', c = h.t < 1 && big ? chop(s) : 0, pu = h.t < 1 && !big ? Math.sin(Math.PI * smooth(s)) : 0, bA = bobS, walk = p.bob * 1.5, br = Math.sin(T3 * 1.5) * .0045, nx = asp < 1 ? .32 : .64;
  const bx = Math.sin(walk) * .028 * bA + h.wx, by = -Math.abs(Math.cos(walk)) * .034 * bA - (1 - up) * .62 - h.wy + br + h.sy, X = id0 => ITEM[id0], cur = h.id, kind = cur ? X(cur).kind : '';
  let base = mMul(mT(nx + bx - c * .3 - pu * .06 - h.eat * .36, -.42 + by + c * .16 - Math.max(0, c) * Math.max(0, c) * .13 - pu * .07 + h.eat * (.13 + Math.sin(T3 * 24) * .018), -.96 - Math.max(0, c) * .2 - pu * .17 + h.eat * .12), mMul(mY(c * .5 + h.eat * .7), mMul(mX(-c * 1.0 - pu * .34 - (1 - up) * .5), mZ(c * .16 + h.wx * .5))));
  // light in camera space: the sun as seen from here, softened by shade, and mostly from over your shoulder so that what you hold stays readable
  const X0 = F(p.x), Y0 = F(eye(p)), Z0 = F(p.z), hit = E.litC[0] + E.litC[2] > .002 ? ray(p.x, eye(p), p.z, E.lit[0] || 1e-6, E.lit[1] || 1e-6, E.lit[2] || 1e-6, 42, true) : 1; h.sun = lerp(h.sun, hit ? 0 : 1, Math.min(1, dt * 7)); litAt(h, p.x, eye(p), p.z);
  const inCam = v => [dot3(v, R), dot3(v, U), -dot3(v, d)], keep = E0; E0 = Object.assign({}, E, { vp: persp(1.15, asp, .02, 10), sun: inCam(E.sun), lit: norm3(inCam(E.lit).map((v, i) => v * .4 + [.22, .55, .62][i])), litC: E.litC.map(v => v * h.sun * .8), shOn: 0, fog: [900, 1000, 0, 0], deep: 0, held: E.held.map(v => v * .42) }); gl.clear(gl.DEPTH_BUFFER_BIT); ev = 0; wHd.v = 0; ER = p.hurtT > 0 ? .35 : 0;
  if (cur && isCube(cur)) { const k = 1 - pu * .1, r = .2, low = cur === T.BEDROLL ? .31 : 1; box(wHd, -r, -r, -r, r, -r + r * 2 * low, r, FACE[cur], ES, KIND[cur] === 3 ? 255 : EB, { M: mMul(base, mMul(mT(.02, .05, 0), mMul(mX(.1), mMul(mY(.74), mS(k))))), kind: KIND[cur] === 3 ? 3 : 0 }); }
  else if (cur) {
    const tool = kind === 'tool', bow = kind === 'bow', b = smooth(h.bow), full = h.bow > .97 ? 1 : 0, kick = h.k === 'shoot' && h.t < 1 ? Math.sin(Math.PI * Math.min(1, h.t * 2.2)) * Math.pow(1 - h.t, 1.5) : 0;
    const M = bow ? mMul(mT(lerp(nx + bx, .16, b) + full * Math.sin(T3 * 41) * .003, lerp(-.30, -.13, b) + by * (1 - b * .6) + full * Math.sin(T3 * 53) * .003, lerp(-.92, -.70, b) - kick * .16), mMul(mY(lerp(2.42, 1.98, b)), mMul(mX(-(1 - up) * .5), mZ(Math.PI / 4 + lerp(.16, .02, b) - kick * .22))))
      : mMul(base, tool ? mMul(mT(-.06, .14, 0), mMul(mY(Math.PI - .55), mMul(mX(-.12), mZ(.42)))) : mMul(mT(.0, .06, -.04), mMul(mY(-.3), mZ(.08))));
    icon(bladed(cur) ? mMul(M, AROUND) : M, bow ? bowPic(p.bow > 0 ? h.bow : 0) : cur, tool ? .54 : bow ? .70 : .38);
  }
  flushC(wHd); flushE();
  if (!cur) { // shoulder off screen at the lower right, fist towards the middle; roll shows the top and inner side
    const dir = norm3([-.50, .62, -.60]), Y = dir.map(v => -v), Xa = norm3(cross3(Y, [.30, .55, .78])), Za = cross3(Xa, Y), u = .054, fist = [-.09, .06, .02], o = fist.map((v, i) => v - dir[i] * 10 * u);
    sbox(mMul(base, [Xa[0], Y[0], Za[0], o[0], Xa[1], Y[1], Za[1], o[1], Xa[2], Y[2], Za[2], o[2]]), mySkin ? 'k_armR' + (mySkin.slim ? 's' : '') : 'arm', -2, -10, -2, mySkin && mySkin.slim ? 1 : 2, 2, 2, 0, WHITE, u); if (mySkin) { sbox(mMul(base, [Xa[0], Y[0], Za[0], o[0], Xa[1], Y[1], Za[1], o[1], Xa[2], Y[2], Za[2], o[2]]), 'k_sleeveR' + (mySkin.slim ? 's' : ''), -2, -10, -2, mySkin.slim ? 1 : 2, 2, 2, .25, WHITE, u); bindT(9, mySkin.tex); flushE(9); } else flushE(2); }
  ER = 0; E0 = keep;
}

// ---------------------------------------------------------------------
//  Finding your way
// ---------------------------------------------------------------------
const placeName = () => { if (END3.inside(G.player)) return 'The End'; if (NETHER3.inside(G.player)) return NETHER3.place(G.player); const c = chunkAt(F(G.player.x), F(G.player.z)); return c ? KIND3[c.bio[(F(G.player.z) & 15) * 16 + (F(G.player.x) & 15)]] : ''; };
// nearest ruin tower whose chest still holds an Ender Eye
function nextTower() { const p = G.player; let best = null, bd = 1e9; for (const t of towersNear(p.x, p.z, W.gen > 1 ? 3 : 2)) { if (W.chests.has(t.key) && !(W.chests.get(t.key) || []).some(s => s && s.id === I.EYE)) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = t; } } return best; }
// where a point in the world lands on the screen: [x, y] from 0 to 1, or null when it is behind you
function project(x, y, z) { if (!viewNow) return null; const m = viewNow.VP, X = x - viewNow.x, Y = y - viewNow.y, Z = z - viewNow.z, w = m[3] * X + m[7] * Y + m[11] * Z + m[15]; if (w <= .05) return null; return [(m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w * .5 + .5, .5 - (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w * .5]; }

// ---------------------------------------------------------------------
//  Pointer lock
// ---------------------------------------------------------------------
let everLocked = false, freeLook = false;
const locked = () => document.pointerLockElement === canvas;
// raw input: the mouse itself is read, not the cursor, so there is no cursor to put back and no false jump from that.
// Only a computer that has no raw input at all falls back to the normal kind.
let rawOK = true;
function lock() {
  if (TOUCH || locked() || !canvas.requestPointerLock) { if (!canvas.requestPointerLock) freeLook = true; return; } const no = () => { if (!everLocked) freeLook = true; }, raw = rawOK && OPT.raw !== 0;
  const ask = raw => { try { const r = raw ? canvas.requestPointerLock({ unadjustedMovement: true }) : canvas.requestPointerLock(); if (r && r.then) r.then(() => { MOUSE3.raw = raw; }, e => { if (raw && e && e.name === 'NotSupportedError') { rawOK = false; ask(false); } else no(); }); } catch (e) { if (raw) { rawOK = false; ask(false); } else no(); } }; ask(raw);
}
function unlock() { if (locked()) document.exitPointerLock(); }
document.addEventListener('pointerlockerror', () => { if (!everLocked) freeLook = true; });
let lockedAt = -1e9;
document.addEventListener('pointerlockchange', () => { MOUSE3.reset(); lockedAt = performance.now(); if (locked()) { everLocked = true; freeLook = false; } else if (G && G.is3D && STATE === 'playing' && !invOpen && !chatOpen && !GOALS3.open) pauseGame(); });
const wantLock = () => { if (TOUCH || locked()) return false; const free = freeLook; lock(); return !free; };
function look(dx, dy, k = .0023) { const p = G.player; if (!p || !p.alive || STATE !== 'playing') return; const s = OPT.sens * k * (1 - p.bow * .25); p.yaw -= dx * s; p.pitch = clamp(p.pitch - dy * s, -1.55, 1.55); }
addEventListener(MOUSE3.EVENT, e => { if (e.pointerType && e.pointerType !== 'mouse') return; if (!(G && G.is3D && STATE === 'playing' && !invOpen && !chatOpen && !GOALS3.open && (locked() || freeLook)) || performance.now() - lockedAt < 70) return; const [x, y] = MOUSE3.read(e); if (x || y) look(x, y); });

// ---------------------------------------------------------------------
//  Start / save
// ---------------------------------------------------------------------
function prime(r) { const p = G.player, cx = F(p.x) >> 4, cz = F(p.z) >> 4; for (const [a, b, d] of RING) if (d <= r + 1.5) ensure(cx + a, cz + b); for (const [a, b, d] of RING) if (d <= r) { const c = W.chunks.get(ck(cx + a, cz + b)); if (c.dirty && ready(c)) meshChunk(c); } }
function stop() { if (W) { for (const c of W.chunks.values()) freeChunk(c); W = null; lcx = 1e9; } lids.clear(); opening = null; cv.style.display = 'none'; unlock(); }
function newWorld(seed, data, gen = 3) {
  stop(); spot = null; makeWorld(seed, data, gen); G = makeGame(seed);
  G.player = new P3(W.spawn.x, W.spawn.y, W.spawn.z); cv.style.display = 'block'; viewNow = null; eyeL = 1; HS.id = HS.next = 0; HS.eq = 0; HS.t = 1; HS.n = 0;
}
function makeWorld(seed, data, gen) {
  W = { folk: (data && data.folk) || new Map(), seed, gen, structs: new Map(), seen: new Set(data && data.seen), guests: [], chunks: new Map(), edits: data ? data.edits : new Map(), chests: data ? data.chests : new Map(), furn: (data && data.furn) || new Map(), crops: (data && data.crops) || new Map(), towers: new Map(), hub: { x: 0, y: 0, z: 0 }, spawn: null, villages: [], kind: '3d', biome: [], w: 1 }; STRUCT3.bind(W, column);
  let bx = 8, bz = 8; for (let i = 0; i < 4000; i++) { const a = i * 2.4, r = Math.sqrt(i) * 9, x = Math.round(8 + Math.cos(a) * r), z = Math.round(8 + Math.sin(a) * r), c = column(x, z), h = c.h, b = c.b; if (h > SEA + 2 && h < 48 && (b === B_PLAINS || b === B_FOREST || b === B_BLOSSOM) && Math.abs(column(x + 8, z).h - h) < 3 && Math.abs(column(x - 5, z + 5).h - h) < 4) { bx = x; bz = z; break; } }
  W.hub = { x: bx, z: bz, y: column(bx, bz).h }; const sz = bz + 9; W.home = W.spawn = { x: bx + .5, y: column(bx, sz).h + 1.05, z: sz + .5 }; if (data && data.spawn) W.spawn = data.spawn; W.portal = STRUCT3.strong(); W.gates = (data && data.gates) || [];
}
const makeGame = seed => ({ is3D: true, creative: false, seed, world: W, dim: 'd3', mobs: [], drops: [], proj: [], parts: [], boats: [], clouds: [], toasts: [], flow: [], flowT: 0, crystals: null, dragon: null, time: .09, dayCount: 1, daylight: 1, isNight: false, run: 0, toEnd: null, bossRun: 0, bossDone: null, shake: 0, spawnT: .5, stats: { kills: 0, mined: 0, crafted: 0, placed: 0 }, tut: {}, eyesPlaced: 0, eyes: 0, end: END3.start(), breath: [], party: 0, lastNightToast: -1, hurtFlash: 0, goals: {} });
// ---------------------------------------------------------------------
//  The film in the credits (js/film3d.js) plays in a second, private world. It is only swapped in while it is loaded
//  or drawn, so the world you play in, and everybody in it, never notices.
// ---------------------------------------------------------------------
let STG = null, reelT = null, backT = null;   // { W, G, rd, live, eye }; the picture before the film look
function onStage(f) {
  const k = [W, G, RD, third, eyeL, spot]; W = STG.W; G = STG.G; RD = STG.rd; third = 0; eyeL = STG.eye; lcx = 1e9; STRUCT3.bind(W, column);
  try { return f(); } finally { STG.eye = eyeL; [W, G, RD, third, eyeL, spot] = k; lcx = 1e9; if (W) STRUCT3.bind(W, column); }
}
const film = {
  open(seed, rd) { film.close(); const k = [W, G, spot]; makeWorld(seed, null, 3); G = makeGame(seed); G.film = { fov: 1.2, roll: 0, actors: [], sign: null, pov: false, was: null }; G.player = new P3(0, 40, 0); STG = { W, G, rd, live: false, eye: 1 }; [W, G, spot] = k; lcx = 1e9; STRUCT3.bind(W, column); },
  close() { if (!STG) return; for (const c of STG.W.chunks.values()) freeChunk(c); STG = null; lcx = 1e9; shAt = null; },
  // build the land around a place, a little at a time. Says how much is there, 0 to 1.
  load: (x, z, ms) => onStage(() => { G.player.x = x; G.player.z = z; stream(ms); return loaded(); }),
  run: f => onStage(() => f(G, film)),
  live(on) { if (STG) STG.live = on; }, get on() { return !!(STG && STG.live); },
  // a new shot: nothing of the last one may linger
  cut() { shAt = null; STG.eye = eyeL = 1; G.parts.length = G.proj.length = G.mobs.length = G.film.actors.length = 0; G.film.sign = G.film.was = null; G.film.pov = false; Object.assign(G.player, { swing: 0, bow: 0, inv: [], sel: 0 }); },
  // a picture that stands in the world like a sun: { tex, x, y, z, size, glow, turn }
  picture(canvas) { const t = gl.createTexture(); bindT(9, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; },
  put(x, y, z, id) { const c = chunkAt(x, z); if (!c || y < 1 || y >= H) return; c.b[y * 256 + (z & 15) * 16 + (x & 15)] = id; markD(c, x, z); c.urgent = true; }, relight(x, z, r) { for (let a = (F(x - r) >> 4); a <= F(x + r) >> 4; a++) for (let b = F(z - r) >> 4; b <= F(z + r) >> 4; b++) { const c = W.chunks.get(ck(a, b)); if (c) { c.l.fill(0); lightChunk(c); c.dirty = c.urgent = true; } } },
  top(x, z) { for (let y = H - 1; y > 0; y--) { const i = get(F(x), y, F(z)); if (S3[i] && ![T.LEAVES, T.SLEAVES, T.PLEAVES].includes(i) && BLOCK[i].shape !== 'trunk') return y + 1; } return 0; },
  get, mob: (t, x, y, z) => mob(t, x, y, z), puff, part3, place: (k, x, z) => STRUCT3.near(k, x, z, 1500).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0], column: (x, z) => Object.assign({}, column(x, z)),
  aim(x, y, z, tx, ty, tz, fov, roll = 0) { const p = G.player; p.x = x; p.y = y - 1.62; p.z = z; p.eyeS = undefined; p.yaw = Math.atan2(-(tx - x), -(tz - z)); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); G.film.fov = fov; G.film.roll = roll; },
  // draws the picture, then lays the look of the film over it. fx: { cut (no blur over a cut), zoom, gain, vig, grade, leak, scale, turn, fade }
  show(dt, fx) {
    T3 += dt; DT = Math.max(dt, .001); if (Q < 0) applyGfx(); updateParts(dt); drawAll(DT); const w = cv.width, h = cv.height, F1 = G.film, p = G.player, d = dirOf(p.yaw, p.pitch), a = w / h, was = F1.was, tn = Math.tan(F1.fov / 2) * 2; let mx = 0, my = 0, mz = 0; F1.was = { yaw: p.yaw, pitch: p.pitch, x: p.x, y: p.y, z: p.z };
    if (was && fx.real > 0) { const s = Math.min(1, .022 / Math.max(.004, fx.real)); mx = clamp(wrapA(p.yaw - was.yaw) / (tn * a) * s, -.09, .09); my = clamp(-(p.pitch - was.pitch) / tn * s, -.09, .09); mz = clamp(((p.x - was.x) * d[0] + (p.y - was.y) * d[1] + (p.z - was.z) * d[2]) * .05 * s, -.05, .05); }
    if (!reelT || reelT.w !== w || reelT.h !== h) { if (reelT) gl.deleteTexture(reelT.t); reelT = { w, h, t: tex2(w, h, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, gl.LINEAR) }; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); bindT(7, reelT.t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const u = full(PR.reel, reelT.t), f = fx.fade || [0, 0, 0, 0];
    gl.uniform4f(u.uMove, mx, my, mz + (fx.zoom || 0), fx.leak || 0); gl.uniform4f(u.uLook, fx.grade, fx.vig, fx.gain, T3 % 17); gl.uniform4f(u.uFade, ...f); gl.uniform2f(u.uTurn, 1 / (fx.scale || 1), fx.turn || 0); gl.uniform2f(u.uRes, w, h); { const s = F1.sign && fx.rays ? project(F1.sign.x, F1.sign.y, F1.sign.z) : null; gl.uniform3f(u.uSun, s ? s[0] : 0, s ? 1 - s[1] : 0, s ? fx.rays : 0); } tri();
    const c = fx.crest; if (c) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const v = full(PR.crest, c.tex); if (v.uBack) { bindT(6, backT ? backT.t : reelT.t); gl.uniform1i(v.uBack, 6); } gl.uniform4f(v.uGate, c.size, c.turn || 0, c.fill, c.reveal); gl.uniform4f(v.uBg, ...(c.back ? [c.back, 0, 0, 1] : [...(c.bg || [.055, .047, .043]), 0])); gl.uniform3f(v.uGlow, c.glow || 0, c.hot || 0, c.streak || 0); gl.uniform2f(v.uRes, w, h); gl.uniform1f(v.uTime, fx.time || 0); tri(); gl.disable(gl.BLEND); }
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  },
  keep() { const o = backT; backT = reelT; reelT = o; },   // the last picture stays, to be seen around the logo
  // the hand in front of the camera
  hand(id) { const p = G.player; p.inv = [{ id, n: 1 }]; p.sel = 0; G.film.pov = true; Object.assign(HS, { id, next: id, eq: 1, down: false, last: p.held, sel: 0, t: 1, n: p.actN }); }, swing(k = 'hit') { const p = G.player; p.actN++; p.actK = k; },
};
// Worlds from when 3D had Star Shards and a Sky Beacon: every shard, also the ones already in the beacon, is an Ender Eye now.
function older(data) {
  const OLD = 95, fix = l => { if (l) for (const s of l) if (s && s.id === OLD) s.id = I.EYE; }, pack = b => { if (b && b.p) fix(b.p.inv); if (b) fix(b.loose); }, goals = g => { if (g && g.done) { for (const i of [1, 2, 3]) if (g.done['shard' + i]) g.done['eye' + i] = g.done['shard' + i]; delete g.done.light; } };
  fix(data.player.inv); fix(data.loose); for (const l of data.chests.values()) fix(l); for (const d of data.drops || []) fix([d[3]]); if (data.folk) for (const b of data.folk.values()) { pack(b); goals(b.goals); } goals(data.goals);
  if (data.shards > 0) (data.loose = data.loose || []).push(newSlot(I.EYE, Math.min(3, data.shards))); delete data.shards; data.eyes = 0;
}
function start(meta, data) {
  newWorld(meta.seed | 0, data, meta.gen || 1); G.creative = meta.mode === 'creative';
  if (data) { if (data.shards !== undefined) older(data); for (const k of ['time', 'dayCount', 'run', 'stats', 'tut', 'eyes', 'end', 'goals']) if (data[k] !== undefined) G[k] = data[k]; const { armor: oldA, ...pl } = data.player; Object.assign(G.player, pl, { peak: pl.y, alive: true }); if (!pl.arm && oldA) G.player.arm[1] = newSlot(oldA.id === I.DARMOR ? I.DIAMONDSET + 1 : I.IRONSET + 1, 1); G.boats = (data.boats || []).map(b => newBoat(...b)); G.mobs = data.mobs.filter(m => M3[m[0]])  .map(m => { const q = mob(...m); if (m[5] !== undefined && m[5] !== null) { q.hx = m[5]; q.hz = m[6]; } return q; }); for (const d of data.drops || []) drop(d[0], d[1], d[2], d[3], 0, 0, 0); for (const q of data.loose || []) if (stow(G.player.inv, q, INV_ORDER)) drop(pl.x, pl.y + .5, pl.z, q, 0, 0, 0); }
  else { if (G.creative) [T.GRASS, T.COBBLE, T.PLANKS, T.LOG, T.GLASS, T.BRICK, T.LAMP, T.PLEAVES, T.TORCH].forEach((id, i) => { G.player.inv[i] = newSlot(id, 64); }); const p = G.player; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) ensure((F(p.x) >> 4) + a, (F(p.z) >> 4) + b); let y = H - 2; while (y > 1 && !S3[get(F(p.x), y, F(p.z))]) y--; if (y < 60) p.y = W.spawn.y = p.peak = y + 1.02; }
  third = 0; aim = aimM = null; G.fresh = !data; G.loadT = 0; if (data && !data.goals) GOALS3.adopt(); STATE = 'loading'; lock();
}
// how much of the land around you is ready, from 0 to 1
function loaded() { const p = G.player, cx = F(p.x) >> 4, cz = F(p.z) >> 4, r = Math.min(RD, 6); let n = 0, k = 0; for (const [a, b, d] of RING) { if (d > r) break; n++; const c = W.chunks.get(ck(cx + a, cz + b)); if (c) { k += .4; if (c.meshed) k += .6; } } return k / n; }
function begin() { STATE = 'playing'; for (const c of W.chunks.values()) if (c.meshed) c.born = -9; }
function title() {
  const seeds = [4242, 77031, 912, 31, 5150, 20260, 8, 1234567]; newWorld(seeds[Math.random() * seeds.length | 0]); const p = G.player, s = W.spawn; G.isTitle = true; G.creative = true; G.time = [.055, .12, .45, .485][Math.random() * 4 | 0]; G.daylight = dayCurve3(G.time); let y = s.y + 7; for (let a = -10; a <= 10; a += 5) for (let b = -10; b <= 10; b += 5) y = Math.max(y, column(F(s.x) + a, F(s.z) + b).h + 9); Object.assign(p, { y, pitch: -.13, yaw: Math.random() * TAU, fly: true }); third = 0; STATE = 'title';
}
function titleTick(dt) { const p = G.player; snap(); p.yaw += dt * .028; G.time = (G.time + dt / 2600) % 1; if (G.time > .53 && G.time < .97) G.time = .02; G.daylight = dayCurve3(G.time); updateParts(dt); ambient(dt); }
function save() {
  const p = G.player, o = {}; for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'hp', 'food', 'inv', 'arm', 'sel', 'fly', 'air']) o[k] = p[k];
  if (!p.alive) Object.assign(o, W.spawn, { hp: 20, food: 20, air: 10, fly: false });
  return { folk: W.folk, edits: W.edits, chests: W.chests, furn: W.furn, crops: W.crops, boats: G.boats.map(b => [b.x, b.y, b.z, b.yaw]), spawn: W.spawn, gates: W.gates, seen: [...W.seen], goals: G.goals, time: G.time, dayCount: G.dayCount, run: G.run, stats: G.stats, tut: G.tut, eyes: G.eyes, end: Object.assign({}, G.end, END3.boss() && !G.end.dead ? { hp: Math.max(1, Math.ceil(END3.boss().hp)) } : {}), player: o, loose: p.alive ? GUI3.loose() : [], mobs: G.mobs.filter(m => !m.d.hostile && !m.d.own && !m.dead && !m.dying).map(m => [m.type, m.x, m.y, m.z, m.hp, m.hx, m.hz]), drops: G.drops.filter(d => !d.dead).map(d => [d.x, d.y, d.z, d.slot]) };
}
function key(code) {
  const p = G.player;
  if (code === 'Space' && G.creative) { const n = performance.now(); if (n - lastSpace < 280) { p.fly = !p.fly; p.vy = 0; lastSpace = 0; } else lastSpace = n; }
  if (code === 'KeyF' && G.creative) { p.fly = !p.fly; if (p.fly) { p.y += .05; p.vy = 2; p.onGround = false; } }
  if (code === 'KeyV') third = third ? 0 : keys.ShiftLeft || keys.ShiftRight ? 2 : 1;   // see your character, or be yourself again
}
// middle click: hold the block you are looking at
function pickBlock() {
  if (!aim || aimM) return; const p = G.player, id = aim.id === T.TRUNK ? T.LOG : BASE[aim.id] === T.WHEAT0 ? I.SEEDS : BASE[aim.id], i = p.inv.findIndex(s => s && s.id === id); if (i >= 0 && i < 9) p.sel = i; else if (i >= 9) { const t = p.inv[p.sel]; p.inv[p.sel] = p.inv[i]; p.inv[i] = t; }
  else if (G.creative && ITEM[id]) { const free = p.inv.findIndex((s, k) => !s && k < 9); if (free >= 0) p.sel = free; p.inv[p.sel] = newSlot(id, maxStack(id)); } else return; sfx('click');
}
function tp(x, y, z) { const p = G.player, far = Math.hypot(p.x - x, p.z - z) > 120; Object.assign(p, { x, y: clamp(y, 1, H + 20), z, vx: 0, vy: 0, vz: 0, noFall: true, peak: y, eyeS: undefined, glide: false, rocket: 0 }); prime(far ? 3 : 1);   // far away: have the land around you ready before you see it
  let k = 0; while (hits(p.x, p.y, p.z, p.r, p.h) && k++ < H) p.y = F(p.y) + 1; }
function summon(t, n) { const p = G.player, d = dirOf(p.yaw, 0); for (let i = 0; i < n; i++) { const x = p.x + d[0] * 4 + (Math.random() - .5) * 2, z = p.z + d[2] * 4 + (Math.random() - .5) * 2; let y = p.y, k = 0; while (hits(x, y, z, M3[t].r, M3[t].h) && k++ < 30) y = F(y) + 1; G.mobs.push(mob(t, x, y, z)); } }
// places /locate can find
const PLACES = ['tower', 'portal', 'city', 'ship', 'village', 'temple', 'igloo', 'cabin', 'circle', 'camp', 'mine', 'dungeon', 'ruinedportal', ...Object.keys(NETHER3.KIND)];
function locate(w) {
  const p = G.player, D = (x, z) => Math.round(Math.hypot(x - p.x, z - p.z)); if (NETHER3.KIND[w]) return NETHER3.nearest(w, p, W.seed); if (w === 'city' || w === 'ship') return END3.nearCity(p, w === 'ship'); if (w === 'portal') { const q = W.portal; return { n: 'End portal', x: F(q.from.x), y: F(q.from.y), z: F(q.from.z), yaw: q.from.yaw, d: D(q.cx, q.cz) }; } let best = null; const see = (n, x, y, z) => { const d = D(x, z); if (!best || d < best.d) best = { n, x, y, z, d }; };
  if (W.gen > 1 && STRUCT3.KINDS[w]) { for (const r of [500, 1500]) { if (!best) for (const q of STRUCT3.near(w, p.x, p.z, r)) see(STRUCT3.NAMES[w], q.x, w === 'dungeon' ? STRUCT3.roomY(q) : w === 'temple' ? q.y + 1 : w === 'tower' ? q.y + STRUCT3.towerTop : q.y + 1, w === 'mine' || w === 'tower' ? q.z : w === 'temple' || w === 'dungeon' ? q.z + 1 : q.z + 4); } } else if (w === 'tower') for (const t of towersNear(p.x, p.z, 3)) see('Ruin tower', t.x, t.y + 10, t.z + 1); return best;
}
const command = { set(x, y, z, id) { if (!chunkAt(x, z) || y < 1 || y >= H) return false; if (get(x, y, z)) clearB(x, y, z, false); if (id) setB(x, y, z, id); if (isDoor(id) && !get(x, y + 1, z)) setB(x, y + 1, z, id); if (isFurn(id)) W.furn.set(pk(x, y, z), BLOCKS3.newFurnace()); if (id === T.CHEST) W.chests.set(pk(x, y, z), new Array(27).fill(null)); if (!id) settle(x, y, z); return true; }, kill() { G.player.invul = 0; die3('your own command'); } };
// phones take the graphics chip away when they need it, for example after switching apps
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); graphicsLost(); });
NETHER3.bind({ get, setB, ensure, solid, mob, crew, nearest, sees, arrow, hurtAny, hurtMob, nearMe, puff, part3, boomFx, move3, hits, inBlock, dirOf, noise3, hash3, explode: explode3, lit: (x, z) => { const c = chunkAt(F(x), F(z)); return !!(c && c.lit); } });
END3.bind({ get, setB, ensure, mob, crew, arrow, hurtAny, hurt3, nearMe, puff, part3, boomFx });
return {
  chestReady, get openChest() { return (invOpen && chestKey) || (opening && opening.k) || ''; },
  makeSkin, freeSkin, get mySkin() { return mySkin; }, set mySkin(k) { const o = mySkin; mySkin = k; if (o && o !== k && (!figure || figure.skin !== o)) freeSkin(o); }, set figure(f) { figure = f; }, wave() { HERO.swing = 1; }, film,
  net: { get, setB, ensure, chunkAt, mob, drop, hurtMob, hitBoat, newBoat, critFx, breakFor, clearB, settle, crumbs, matOf, puff, boomFx, morning, nearMe, isChest, isFurn, isDoor, ck, M3, BASE, get W() { return W; } },
  tp, summon, locate, PLACES, command, mobKinds: Object.keys(M3).filter(k => !M3[k].own && k !== 'fball'), wantLock, start, stop, save, loaded, begin, title, titleTick, update: update3, render: render3, respawn: respawn3, throwItem, placeName, nextTower, project, lock, unlock, look, key, pickBlock,
  shot(f) { wantShot = f; }, aimMob: () => aimM, aimBoat: () => aimB, aimAt, pick, get tapping() { return tapping(); }, inSight: (x, y, z) => { const p = G.player, l = Math.hypot(x - camX, y - camY, z - camZ) || 1; return !ray(camX, camY, camZ, (x - camX) / l || 1e-6, (y - camY) / l || 1e-6, (z - camZ) / l || 1e-6, l, true); }, hitBy(dmg, dx, dz, name) { hurt3(dmg, name, dx, dz); }, hurt: hurt3, looted: (x, z) => towersNear(x, z, 3).filter(t => W.chests.has(t.key) && !(W.chests.get(t.key) || []).some(s => s && s.id === I.EYE)).map(t => t.key), get aim() { return aim; }, get third() { return third; }, get free() { return freeLook; }, locked, OPT, get autoJump() { return autoJump(); }, saveOpt, applyGfx, get tier() { return Q; }, get scale() { return scale; }, gpu: gpuName,
  get rd() { return RD; }, set rd(v) { RD = OPT.rd = clamp(v, 3, 12); saveOpt(); }, get chunks() { return W ? W.chunks.size : 0; },
  dbg: { bench() { const t = performance.now(); for (let i = 0; i < 6; i++) genChunk(400 + i, 9); const g = (performance.now() - t) / 6, u = performance.now(); let k = 0; for (const c of W.chunks.values()) if (ready(c) && k < 10) { meshChunk(c); k++; } return [+g.toFixed(1), +((performance.now() - u) / k).toFixed(1)]; }, get W() { return W; }, get, setB, getL, ray, chunkAt, column, towersNear, genChunk, hits, mob, M3, set tier(q) { OPT.gfx = ['fast', 'fancy', 'shaders'][q]; applyGfx(); }, HS, set third(v) { third = v; } }
};
})();
