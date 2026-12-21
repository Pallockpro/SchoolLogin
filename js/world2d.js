"use strict";
// =====================================================================
//  World, generation, chunk renderer, lighting
// =====================================================================
const B_OCEAN = 0, B_PLAINS = 1, B_FOREST = 2, B_SNOW = 3, B_DESERT = 4, B_MOUNT = 5;
const BIOME_NAME = ['Ocean', 'Plains', 'Forest', 'Snowy Tundra', 'Desert', 'Mountains'];
const GRASSC = ['#5db84a', '#6cc24a', '#4eae3b', '#7fbf6a', '#a8c25a', '#76b95a'];
for (const id of [T.PLANKS, T.SPLANKS, T.BRICK, T.COBBLE, T.LOG, T.OBSIDIAN, T.WOOL, T.BOOKSHELF]) BLOCK[id].bgTex = true;

class World {
  constructor(w, h, kind) {
    this.w = w; this.h = h; this.kind = kind;
    this.fg = new Uint8Array(w * h); this.bg = new Uint8Array(w * h);
    this.skyH = new Int16Array(w); this.biome = new Uint8Array(w); this.surf = new Int16Array(w);
    this.chests = new Map(); this.villages = []; this.portal = null; this.spawns = []; this.onSet = null;
  }
  get(x, y) { if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0; return this.fg[y * this.w + x]; }
  getBg(x, y) { if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0; return this.bg[y * this.w + x]; }
  solid(x, y) { if (x < 0 || x >= this.w) return true; if (y < 0 || y >= this.h) return false; return SOLID[this.fg[y * this.w + x]] === 1; }
  set(x, y, id) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return; const i = y * this.w + x;
    if (this.fg[i] === id) return; this.fg[i] = id; this.fixSky(x); if (this.onSet) this.onSet(x, y);
  }
  setBg(x, y, id) { if (x < 0 || x >= this.w || y < 0 || y >= this.h) return; this.bg[y * this.w + x] = id; if (this.onSet) this.onSet(x, y); }
  fixSky(x) { let y = 0; const w = this.w; while (y < this.h && !OPAQUE[this.fg[y * w + x]]) y++; this.skyH[x] = y; }
  fixAllSky() { for (let x = 0; x < this.w; x++) this.fixSky(x); }
  topSolid(x) { for (let y = 0; y < this.h; y++) if (SOLID[this.get(x, y)]) return y; return this.h; }
  key(x, y) { return x + ',' + y; }
}

// ---------------------------------------------------------------------
//  Overworld generation
// ---------------------------------------------------------------------
const VILLAGE_NAMES = ['Oakhaven', 'Willowmere', 'Frostford', 'Dunewatch', 'Pinecrest', 'Amberfield', 'Stonebridge', 'Mossvale', 'Brightwater', 'Hollowbrook', 'Sunreach', 'Cedarfall'];
function genOverworld(seed, opts = {}) {
  const R = mulberry32(seed);
  const W = opts.w || 1100, H = 140, SEA = 64;
  const w = new World(W, H, 'over'); w.seed = seed; w.sea = SEA;
  const mid = W >> 1;
  // ---- biome segments
  const segs = [{ x0: 0, x1: 42, b: B_OCEAN }];
  let x = 42, prev = -1;
  while (x < W - 42) {
    let len = 70 + (R() * 90 | 0);
    if (W - 42 - (x + len) < 55) len = W - 42 - x;
    let b; do { b = [B_PLAINS, B_FOREST, B_SNOW, B_DESERT, B_MOUNT][R() * 5 | 0]; } while (b === prev || (prev === B_SNOW && b === B_DESERT) || (prev === B_DESERT && b === B_SNOW));
    segs.push({ x0: x, x1: x + len, b }); prev = b; x += len;
  }
  segs.push({ x0: W - 42, x1: W, b: B_OCEAN });
  for (const s of segs) if (mid >= s.x0 && mid < s.x1 && s.b !== B_PLAINS && s.b !== B_FOREST) s.b = R() < .5 ? B_PLAINS : B_FOREST;
  for (const s of segs) for (let i = s.x0; i < s.x1; i++) w.biome[i] = s.b;
  // ---- heights
  const BP = [[78, 3], [58, 4], [56, 7], [55, 8], [59, 5], [40, 19]];
  let base = new Float32Array(W), amp = new Float32Array(W);
  for (let i = 0; i < W; i++) { base[i] = BP[w.biome[i]][0]; amp[i] = BP[w.biome[i]][1]; }
  const blur = (a, r) => { const o = new Float32Array(W); for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const j = clamp(i + k, 0, W - 1); s += a[j]; n++; } o[i] = s / n; } return o; };
  base = blur(blur(base, 14), 14); amp = blur(blur(amp, 14), 14);
  const surf = w.surf;
  for (let i = 0; i < W; i++) {
    let h = base[i] + amp[i] * fbm1(i / 46, seed, 4) * 1.5 + (amp[i] * .22 + .6) * fbm1(i / 9, seed + 7, 2);
    if (Math.abs(i - mid) < 10) h = lerp(h, base[mid], .6);
    surf[i] = clamp(Math.round(h), 18, H - 45);
  }
  // ---- fill columns
  const beach = new Uint8Array(W);
  for (let i = 0; i < W; i++) { if (surf[i] < SEA - 2) continue; for (let k = -4; k <= 4; k++) { const j = clamp(i + k, 0, W - 1); if (surf[j] >= SEA) { beach[i] = 1; break; } } }
  for (let i = 0; i < W; i++) {
    const s = surf[i], b = w.biome[i];
    const dirtD = b === B_MOUNT ? 2 + (hash2(i, 0, seed) * 2 | 0) : 3 + (hash2(i, 1, seed) * 3 | 0);
    for (let y = 0; y < H; y++) {
      let id = 0, bg = 0;
      if (y < s) { if (y >= SEA) id = (b === B_SNOW && y === SEA) ? T.ICE : T.WATER; }
      else if (y === s) {
        if (s >= SEA) id = hash2(i, y, seed) < .3 ? T.GRAVEL : T.SAND;
        else if (b === B_DESERT || beach[i]) id = T.SAND;
        else if (b === B_SNOW || (b === B_MOUNT && s < 32)) id = T.SNOWGRASS;
        else id = T.GRASS;
      } else if (y < s + dirtD) {
        if (b === B_DESERT || beach[i] || s >= SEA) id = y < s + 3 ? T.SAND : T.SANDSTONE; else id = T.DIRT;
        bg = id === T.SANDSTONE ? T.SANDSTONE : id === T.SAND ? T.SAND : T.DIRT;
      } else { id = (b === B_DESERT && y < s + 7) ? T.SANDSTONE : T.STONE; bg = id; }
      if (y >= H - 1 || (y === H - 2 && R() < .65) || (y === H - 3 && R() < .3)) id = T.BEDROCK;
      w.fg[y * W + i] = id; w.bg[y * W + i] = bg;
    }
  }
  // ---- caves
  for (let i = 1; i < W - 1; i++) {
    const s = surf[i], wet = s >= SEA - 1;
    for (let y = s + 2; y < H - 4; y++) {
      if (wet && y < s + 9) continue;
      const d = y - s;
      const n = noise2(i / 30, y / 19, seed + 101);
      const near = clamp((d - 2) / 14, 0, 1);
      const worm = Math.abs(n) < .052 * near + (hash2(i >> 4, 0, seed + 9) < .18 ? .04 : .004);
      const blob = d > 12 && fbm2(i / 20, y / 13, seed + 303, 2) > .36;
      if (worm || blob) { const k = y * W + i; if (w.fg[k] !== T.BEDROCK) w.fg[k] = 0; }
    }
  }
  // ---- ores
  const vein = (id, count, sMin, sMax, yMin, minDepth, repl) => {
    for (let k = 0; k < count; k++) {
      let vx = 2 + (R() * (W - 4) | 0), vy = yMin + (R() * (H - 4 - yMin) | 0);
      if (vy < surf[vx] + minDepth) continue;
      const size = sMin + (R() * (sMax - sMin + 1) | 0);
      for (let j = 0; j < size; j++) {
        const q = vy * W + vx; if (vx > 0 && vx < W - 1 && vy > 0 && vy < H - 2 && repl.includes(w.fg[q])) w.fg[q] = id;
        vx += (R() * 3 | 0) - 1; vy += (R() * 3 | 0) - 1;
      }
    }
  };
  vein(T.DIRT, 110, 6, 12, 40, 6, [T.STONE]);
  vein(T.GRAVEL, 120, 6, 12, 40, 4, [T.STONE, T.DIRT]);
  vein(T.COAL_ORE, 560, 5, 9, 40, 3, [T.STONE]);
  vein(T.IRON_ORE, 360, 3, 7, 66, 6, [T.STONE]);
  vein(T.GOLD_ORE, 120, 3, 6, 92, 8, [T.STONE]);
  vein(T.DIAMOND_ORE, 80, 2, 5, 108, 8, [T.STONE]);

  // ---- villages
  const placeV = [];
  const tryPick = (allowMount, spacing) => {
    const cands = [];
    for (let cx = 100; cx < W - 100; cx += 5) {
      const b = w.biome[cx]; if (b === B_OCEAN || (!allowMount && b === B_MOUNT)) continue;
      if (Math.abs(cx - mid) < 80) continue;
      let mn = 999, mx = -999, wet = false;
      for (let k = -32; k <= 32; k++) { const s = surf[cx + k]; mn = Math.min(mn, s); mx = Math.max(mx, s); if (s >= SEA - 1) wet = true; }
      if (wet || mx - mn > (allowMount ? 26 : 14)) continue;
      cands.push(cx);
    }
    for (let i = cands.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[cands[i], cands[j]] = [cands[j], cands[i]]; }
    for (const c of cands) { if (placeV.length >= 5) break; if (placeV.every(p => Math.abs(p - c) >= spacing)) placeV.push(c); }
  };
  tryPick(false, 150); if (placeV.length < 4) tryPick(false, 115); if (placeV.length < 3) tryPick(true, 100);
  placeV.sort((a, b) => a - b);
  const reserved = [];
  const names = VILLAGE_NAMES.slice(); for (let i = names.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[names[i], names[j]] = [names[j], names[i]]; }
  // portal village: not the nearest one to spawn
  let portalIdx = 0;
  if (placeV.length > 1) {
    const byDist = placeV.map((v, i) => [Math.abs(v - mid), i]).sort((a, b) => a[0] - b[0]);
    portalIdx = byDist[1 + (R() * (byDist.length - 1) | 0)][1];
  }
  placeV.forEach((cx, vi) => {
    const v = buildVillage(w, R, cx, names[vi], vi === portalIdx, seed);
    w.villages.push(v); reserved.push([v.x0 - 10, v.x1 + 10]);
  });
  const inVillage = (px) => reserved.some(r => px >= r[0] && px <= r[1]);

  // ---- ponds
  for (let k = 0; k < W / 120; k++) {
    const px = 60 + (R() * (W - 120) | 0), b = w.biome[px];
    if (![B_PLAINS, B_FOREST, B_SNOW].includes(b) || inVillage(px) || Math.abs(px - mid) < 14) continue;
    const hw = 3 + (R() * 3 | 0), x0 = px - hw, x1 = px + hw;
    const lvl = Math.max(surf[x0], surf[x1]); if (Math.abs(surf[x0] - surf[x1]) > 1 || surf[px] < lvl - 2) continue;
    const dmax = 2 + (R() * 2 | 0);
    for (let xx = x0 + 1; xx < x1; xx++) {
      const t = (xx - px) / hw, d = Math.max(1, Math.round((1 - t * t) * dmax));
      for (let y = Math.min(surf[xx], lvl) - 4; y < lvl; y++) if (y >= 0) w.fg[y * W + xx] = 0;
      for (let y = lvl; y < lvl + d; y++) { w.fg[y * W + xx] = (b === B_SNOW && y === lvl) ? T.ICE : T.WATER; }
      w.fg[(lvl + d) * W + xx] = b === B_SNOW ? T.DIRT : T.SAND;
      surf[xx] = lvl + d;
    }
  }

  // ---- vegetation
  let lastTree = -10;
  for (let i = 3; i < W - 3; i++) {
    if (inVillage(i) || Math.abs(i - mid) < 3) continue;
    const s = surf[i], b = w.biome[i], top = w.fg[s * W + i];
    if (w.fg[(s - 1) * W + i] !== 0) continue;
    if (top === T.GRASS || top === T.SNOWGRASS) {
      const dens = b === B_FOREST ? .32 : b === B_SNOW ? .2 : b === B_MOUNT ? .08 : .05;
      const gap = b === B_FOREST ? 3 : 4;
      if (i - lastTree >= gap && R() < dens) {
        if (b === B_SNOW || (b === B_MOUNT && s < 46)) spruceTree(w, i, s, R); else oakTree(w, i, s, R);
        lastTree = i; continue;
      }
      if (top === T.GRASS) {
        const r = R(), tg = b === B_PLAINS ? .32 : b === B_FOREST ? .18 : .1, fl = b === B_PLAINS ? .08 : .04;
        if (r < fl) w.fg[(s - 1) * W + i] = R() < .5 ? T.FLOWER_R : T.FLOWER_Y; else if (r < fl + tg) w.fg[(s - 1) * W + i] = T.TALLGRASS;
      }
    } else if (top === T.SAND && b === B_DESERT) {
      const r = R();
      if (r < .07 && i - lastTree >= 4) { const hh = 2 + (R() * 2 | 0); for (let k = 1; k <= hh; k++) w.fg[(s - k) * W + i] = T.CACTUS; lastTree = i; }
      else if (r < .12) w.fg[(s - 1) * W + i] = T.DEADBUSH;
    }
  }
  // ---- animals
  for (let i = 20; i < W - 20; i += 9 + (R() * 14 | 0)) {
    const b = w.biome[i]; if (inVillage(i) || b === B_OCEAN || b === B_DESERT) continue;
    if (R() < .55) { const t = b === B_SNOW ? 'sheep' : ['pig', 'cow', 'sheep'][R() * 3 | 0]; w.spawns.push({ t, x: i + .5, y: surf[i] - 2 }); }
  }
  w.fixAllSky();
  // spawn point
  let sx = mid; while (w.fg[(surf[sx]) * W + sx] === T.WATER || surf[sx] >= SEA) sx++;
  w.spawnX = sx + .5; w.spawnY = w.topSolid(sx) - 2;
  return w;
}

function oakTree(w, x, s, R) {
  const W = w.w, th = 4 + (R() * 3 | 0), top = s - th;
  const put = (xx, yy, id) => { if (yy < 1) return; const k = yy * W + xx; if (w.fg[k] === 0 || w.fg[k] === T.TALLGRASS) w.fg[k] = id; };
  for (let y = s - 1; y >= top; y--) w.fg[y * W + x] = T.TRUNK;
  const rows = [[-2, 1], [-1, 2], [0, 2], [1, 2]];
  for (const [dy, hw] of rows) for (let dx = -hw; dx <= hw; dx++) {
    if (Math.abs(dx) === hw && (dy === -1 || dy === 1) && R() < .5) continue;
    if (dy === 1 && dx === 0) continue;
    put(x + dx, top + dy, T.LEAVES);
  }
}
function spruceTree(w, x, s, R) {
  const W = w.w, th = 6 + (R() * 3 | 0), top = s - th;
  const put = (xx, yy, id) => { if (yy < 1) return; const k = yy * W + xx; if (w.fg[k] === 0) w.fg[k] = id; };
  for (let y = s - 1; y >= top; y--) w.fg[y * W + x] = T.STRUNK;
  put(x, top - 1, T.SLEAVES); put(x, top - 2, T.SLEAVES);
  const widths = [1, 1, 2, 1, 2, 3, 2];
  for (let k = 0; k < widths.length; k++) { const y = top + k; if (y > s - 3) break; for (let dx = -widths[k]; dx <= widths[k]; dx++) if (dx) put(x + dx, y, T.SLEAVES); }
}

// ---------------------------------------------------------------------
//  Villages
// ---------------------------------------------------------------------
function buildVillage(w, R, cx, name, isPortal, seed) {
  const W = w.w, surf = w.surf, b = w.biome[cx];
  const parts = ['house', 'lamp', 'farm', 'house', 'well', 'house'];
  if (R() < .6) parts.push('house');
  for (let i = parts.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[parts[i], parts[j]] = [parts[j], parts[i]]; }
  const mi = parts.length >> 1;
  parts.splice(mi, 0, 'elder');
  if (isPortal) parts.splice(mi + 1, 0, 'lamp', 'shrine', 'lamp');
  parts.unshift('lamp'); parts.push('lamp');
  const sizes = { house: 9, elder: 12, farm: 10, well: 6, lamp: 3, shrine: 13 };
  let total = 0; const widths = parts.map(p => { const s = sizes[p] + (p === 'house' ? (R() * 2 | 0) : 0) + 2; total += s; return s; });
  const x0 = cx - (total >> 1), x1 = x0 + total;
  // ground level
  const hs = []; for (let i = x0; i <= x1; i++) hs.push(surf[i]); hs.sort((a, b) => a - b);
  const g = hs[hs.length >> 1];
  const topId = b === B_DESERT ? T.SAND : b === B_SNOW ? T.SNOWGRASS : T.GRASS;
  const setCol = (xx, gy, top) => {
    for (let y = 0; y < gy; y++) { w.fg[y * W + xx] = 0; w.bg[y * W + xx] = 0; }
    w.fg[gy * W + xx] = top; w.bg[gy * W + xx] = 0;
    for (let y = gy + 1; y <= gy + 5; y++) { const k = y * W + xx; if (w.fg[k] === 0 || w.fg[k] === T.STONE || w.fg[k] === T.WATER) w.fg[k] = b === B_DESERT ? T.SANDSTONE : T.DIRT; w.bg[k] = b === B_DESERT ? T.SANDSTONE : T.DIRT; }
    surf[xx] = gy;
  };
  for (let i = x0; i <= x1; i++) setCol(i, g, i > x0 + 1 && i < x1 - 1 ? T.PATH : topId);
  for (let k = 1; k <= 9; k++) {
    const t = k / 10;
    const l = x0 - k, r = x1 + k;
    if (l > 2) setCol(l, Math.round(lerp(g, surf[l], t)), topId);
    if (r < W - 3) setCol(r, Math.round(lerp(g, surf[r], t)), topId);
  }
  const mat = b === B_DESERT ? { wall: T.SANDSTONE, post: T.SANDSTONE, roof: T.SANDSTONE, floor: T.SANDSTONE, bg: T.SANDSTONE }
    : b === B_SNOW ? { wall: T.SPLANKS, post: T.LOG, roof: T.COBBLE, floor: T.COBBLE, bg: T.SPLANKS }
      : { wall: T.PLANKS, post: T.LOG, roof: T.SPLANKS, floor: T.COBBLE, bg: T.PLANKS };
  const F = (xx, yy, id) => { if (xx > 0 && xx < W && yy > 0) w.fg[yy * W + xx] = id; };
  const BGs = (xx, yy, id) => { if (xx > 0 && xx < W && yy > 0) w.bg[yy * W + xx] = id; };
  const v = { name, x0, x1, cx, g, portal: isPortal, chests: [], visited: false, elderChest: null, biome: b };
  let px = x0;
  parts.forEach((p, idx) => {
    const sw = widths[idx], sx = px + 1; px += sw;
    if (p === 'lamp') { const lx = sx + 1; F(lx, g - 1, T.TRUNK); F(lx, g - 2, T.TRUNK); F(lx, g - 3, T.TORCH); }
    else if (p === 'house' || p === 'elder') {
      const hw = sw - 2, ih = p === 'elder' ? 5 : 4, hx = sx;
      const doorLeft = R() < .5;
      for (let xx = hx; xx < hx + hw; xx++) { F(xx, g, mat.floor); for (let yy = g - ih - 1; yy < g; yy++) { BGs(xx, yy, mat.bg); F(xx, yy, 0); } }
      for (const wx of [hx, hx + hw - 1]) {
        const isDoor = (wx === hx) === doorLeft;
        for (let yy = g - ih; yy < g; yy++) {
          if (isDoor && yy >= g - 2) continue;
          F(wx, yy, (yy === g - ih) ? mat.post : (!isDoor && yy === g - 3 && b !== B_DESERT) ? T.GLASS : mat.wall);
        }
      }
      for (let xx = hx; xx < hx + hw; xx++) F(xx, g - ih - 1, mat.post);
      let rw = hw + 2, ry = g - ih - 2, rx = hx - 1;
      if (b === B_DESERT) { for (let xx = rx; xx < rx + rw; xx++) F(xx, ry + 1, T.SANDSTONE); }
      else { while (rw > 1) { for (let xx = rx; xx < rx + rw; xx++) F(xx, ry, mat.roof); rw -= 2; rx++; ry--; } }
      F(hx + (hw >> 1), g - ih + 1, T.TORCH);
      const inner = []; for (let xx = hx + 1; xx < hx + hw - 1; xx++) inner.push(xx);
      const doorX = doorLeft ? hx + 1 : hx + hw - 2;
      const farX = doorLeft ? hx + hw - 2 : hx + 1;
      if (p === 'elder') {
        F(farX, g - 1, T.BOOKSHELF); F(farX, g - 2, T.BOOKSHELF); F(farX, g - 3, T.BOOKSHELF);
        const cxp = doorLeft ? farX - 1 : farX + 1; F(cxp, g - 1, T.CHEST);
        const tx = doorLeft ? farX - 3 : farX + 3; F(tx, g - 1, T.TABLE);
        v.elderChest = [cxp, g - 1]; v.chests.push([cxp, g - 1]);
        w.chests.set(cxp + ',' + (g - 1), elderLoot(R, isPortal));
        F(hx + 2, g - ih + 1, T.TORCH); F(hx + hw - 3, g - ih + 1, T.TORCH);
      } else {
        if (R() < .65) { const cxp = farX; F(cxp, g - 1, T.CHEST); v.chests.push([cxp, g - 1]); w.chests.set(cxp + ',' + (g - 1), houseLoot(R)); }
        else F(farX, g - 1, T.BOOKSHELF);
        if (R() < .5) F(farX + (doorLeft ? -1 : 1), g - 1, R() < .5 ? T.TABLE : T.FURNACE);
      }
      w.spawns.push({ t: 'villager', x: (doorX + .5), y: g - 2, v: w.villages.length });
    } else if (p === 'farm') {
      const fx = sx, fw = sw - 2, mid = fx + (fw >> 1);
      for (let xx = fx; xx < fx + fw; xx++) {
        if (xx === fx || xx === fx + fw - 1) { F(xx, g, T.LOG); continue; }
        if (xx === mid) { F(xx, g, T.WATER); continue; }
        F(xx, g, T.FARMLAND); F(xx, g - 1, T.WHEAT);
      }
    } else if (p === 'well') {
      const wx = sx + 1;
      for (let k = 0; k < 4; k++) {
        const xx = wx + k;
        if (k === 0 || k === 3) { F(xx, g, T.COBBLE); F(xx, g - 1, T.COBBLE); F(xx, g - 2, T.TRUNK); F(xx, g - 3, T.TRUNK); }
        else { F(xx, g, T.WATER); F(xx, g + 1, T.WATER); F(xx, g + 2, T.WATER); F(xx, g + 3, T.COBBLE); BGs(xx, g + 1, T.COBBLE); BGs(xx, g + 2, T.COBBLE); }
        F(xx, g - 4, mat.roof);
      }
      F(wx - 1, g - 4, mat.roof); F(wx + 4, g - 4, mat.roof); F(wx + 1, g - 5, mat.roof); F(wx + 2, g - 5, mat.roof);
      F(wx - 1, g + 1, T.COBBLE); F(wx + 4, g + 1, T.COBBLE); F(wx - 1, g + 2, T.COBBLE); F(wx + 4, g + 2, T.COBBLE);
      w.spawns.push({ t: 'villager', x: wx - 1.5, y: g - 2, v: w.villages.length });
    } else if (p === 'shrine') {
      const s0 = sx;
      for (let xx = s0; xx < s0 + 11; xx++) { F(xx, g, T.BRICK); F(xx, g + 1, T.BRICK); }
      F(s0, g - 1, T.BRICK); F(s0 + 10, g - 1, T.BRICK);
      F(s0 + 1, g - 1, T.OBSIDIAN); F(s0 + 1, g - 2, T.TORCH); F(s0 + 9, g - 1, T.OBSIDIAN); F(s0 + 9, g - 2, T.TORCH);
      for (let yy = g - 6; yy < g; yy++) for (let xx = s0 + 3; xx <= s0 + 7; xx++) BGs(xx, yy, (xx === s0 + 3 || xx === s0 + 7 || yy === g - 6) ? T.BRICK : T.OBSIDIAN);
      for (let xx = s0 + 4; xx <= s0 + 6; xx++) BGs(xx, g - 7, T.BRICK);
      F(s0 + 3, g - 5, T.BRICK); F(s0 + 7, g - 5, T.BRICK);
      F(s0 + 4, g - 5, T.FRAME); F(s0 + 5, g - 5, T.FRAME); F(s0 + 6, g - 5, T.FRAME);
      for (let xx = s0 + 2; xx <= s0 + 8; xx++) F(xx, g - 6, T.BRICK);
      for (let xx = s0 + 4; xx <= s0 + 6; xx++) F(xx, g - 7, T.BRICK);
      F(s0 + 5, g - 8, T.TORCH);
      for (let yy = g - 4; yy < g; yy++) for (let xx = s0 + 4; xx <= s0 + 6; xx++) F(xx, yy, 0);
      w.portal = { frames: [[s0 + 4, g - 5], [s0 + 5, g - 5], [s0 + 6, g - 5]], ox: s0 + 4, oy: g - 4, ow: 3, oh: 4, active: false, vi: w.villages.length, cx: s0 + 5.5, cy: g - 2 };
    }
  });
  return v;
}
function lootFill(R, slots, list) {
  for (const [id, a, b, p] of list) {
    if (R() > (p === undefined ? 1 : p)) continue;
    const n = a + (R() * (b - a + 1) | 0); if (n <= 0) continue;
    let pos; let tries = 0; do { pos = R() * 27 | 0; tries++; } while (slots[pos] && tries < 40);
    if (!slots[pos]) slots[pos] = newSlot(id, n);
  }
  return slots;
}
function elderLoot(R, isPortal) {
  const s = new Array(27).fill(null);
  lootFill(R, s, [[I.EYE, 1, 1], [I.BREAD, 2, 4], [I.IRON, 2, 5], [I.APPLE, 1, 3, .7], [T.TORCH, 4, 10], [I.COAL, 2, 6, .6],
    [I.GOLD, 1, 4, .35], [I.DIAMOND, 1, 2, .25], [I.ISWORD, 1, 1, .2], [I.IARMOR, 1, 1, .12], [I.GAPPLE, 1, 1, .2]]);
  if (isPortal) lootFill(R, s, [[I.BOW, 1, 1], [I.ARROW, 20, 28], [I.COOKED, 3, 5]]);
  else lootFill(R, s, [[I.BOW, 1, 1, .4], [I.ARROW, 6, 14, .6]]);
  return s;
}
function houseLoot(R) {
  const s = new Array(27).fill(null);
  return lootFill(R, s, [[I.BREAD, 1, 3, .8], [I.APPLE, 1, 3, .6], [I.COAL, 1, 5, .6], [I.IRON, 1, 3, .45], [I.ARROW, 3, 8, .35],
    [T.TORCH, 2, 6, .6], [I.WHEATI, 2, 6, .4], [I.STRING, 1, 3, .3], [I.RAW, 1, 3, .3], [I.FLINT, 1, 2, .25], [I.STICK, 2, 6, .4]]);
}

// ---------------------------------------------------------------------
//  The End
// ---------------------------------------------------------------------
function genEnd(seed) {
  const W = 260, H = 120;
  const w = new World(W, H, 'end'); w.seed = seed;
  const R = mulberry32(seed ^ 0x5bd1e995);
  const cx = 140, R0 = 80, top0 = 70;
  const topY = new Int16Array(W).fill(H);
  for (let x = cx - R0; x <= cx + R0; x++) {
    const t = (x - cx) / R0;
    const ty = top0 + Math.round(t * t * 6 + noise1(x / 8, seed) * 1.3);
    const depth = Math.round((1 - t * t) * 24 + 3 + noise1(x / 6, seed + 3) * 2.5);
    topY[x] = ty;
    for (let y = ty; y <= ty + depth && y < H; y++) w.fg[y * W + x] = T.ENDSTONE;
  }
  // floating islets
  for (let k = 0; k < 9; k++) {
    const ix = 20 + (R() * (W - 40) | 0), iy = 30 + (R() * 30 | 0), r = 2 + (R() * 3 | 0);
    if (Math.abs(ix - cx) < R0 + 6 && iy > 50) continue;
    for (let dx = -r; dx <= r; dx++) for (let dy = 0; dy <= r - Math.abs(dx) * .6; dy++) { const xx = ix + dx, yy = iy + dy | 0; if (xx > 0 && xx < W) w.fg[yy * W + xx] = T.ENDSTONE; }
  }
  // exit portal fountain at center
  const tc = topY[cx];
  for (let x = cx - 3; x <= cx + 3; x++) { for (let y = topY[x]; y <= tc + 1; y++) w.fg[y * W + x] = T.BEDROCK; for (let y = 0; y < topY[x]; y++) w.fg[y * W + x] = 0; }
  for (let y = tc - 4; y < tc; y++) w.fg[y * W + cx] = T.BEDROCK;
  w.fg[(tc - 5) * W + cx] = T.TORCH;
  // pillars + crystals
  const crystals = [];
  const offs = [-58, -40, -22, 22, 40, 58];
  offs.forEach((o, i) => {
    const px = cx + o + ((R() * 5 | 0) - 2), base = topY[px];
    const hgt = [9, 14, 20, 11, 17, 23][(i + (R() * 6 | 0)) % 6];
    for (let y = base - hgt; y < base + 2; y++) for (let dx = -1; dx <= 1; dx++) w.fg[y * W + px + dx] = T.OBSIDIAN;
    crystals.push({ x: px + .5, y: base - hgt - 1.1, alive: true, hp: 1 });
  });
  // arrival platform
  const ax = cx - R0 + 12;
  for (let x = ax - 3; x <= ax + 3; x++) w.fg[(topY[x]) * W + x] = T.OBSIDIAN;
  const chestX = ax - 2;
  w.fg[(topY[chestX] - 1) * W + chestX] = T.CHEST;
  w.chests.set(chestX + ',' + (topY[chestX] - 1), lootFill(R, new Array(27).fill(null), [[I.BOW, 1, 1], [I.ARROW, 24, 32], [I.COOKED, 3, 4], [I.GAPPLE, 1, 1]]));
  w.fg[(topY[ax + 3] - 1) * W + ax + 3] = T.TORCH;
  w.fixAllSky();
  w.spawnX = ax + .5; w.spawnY = topY[ax] - 2;
  w.end = { cx, tc, perchX: cx + .5, perchY: tc - 6.2, crystals, topY };
  return w;
}

// ---------------------------------------------------------------------
//  Chunk renderer (cached offscreen canvases)
// ---------------------------------------------------------------------
const CH = 8;
class ChunkCache {
  constructor() { this.map = new Map(); this.world = null; this.P = 0; this.tick = 0; this.max = 140; }
  reset(world, P) { this.map.clear(); this.world = world; this.P = P; }
  markTile(tx, ty) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const e = this.map.get(((tx + dx) >> 3) * 4096 + ((ty + dy) >> 3)); if (e) e.dirty = true;
    }
  }
  get(cx, cy) {
    const k = cx * 4096 + cy; let e = this.map.get(k); this.tick++;
    if (!e) {
      if (this.map.size >= this.max) { let ok = null, ot = Infinity; for (const [kk, ee] of this.map) if (ee.t < ot) { ot = ee.t; ok = kk; } const old = this.map.get(ok); this.map.delete(ok); e = { cv: old.cv, dirty: true, t: 0 }; }
      else { const cv = document.createElement('canvas'); cv.width = cv.height = CH * this.P; e = { cv, dirty: true, t: 0 }; }
      this.map.set(k, e);
    }
    if (e.dirty) { this.render(e.cv, cx, cy); e.dirty = false; }
    e.t = this.tick; return e.cv;
  }
  render(cv, cx, cy) {
    const c = cv.getContext('2d'), P = this.P, w = this.world;
    c.clearRect(0, 0, cv.width, cv.height);
    const info = { grass: '#67bf45' };
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const x = cx * CH + i, y = cy * CH + j;
      if (x < 0 || x >= w.w || y < 0 || y >= w.h) continue;
      const id = w.fg[y * w.w + x], bgId = w.bg[y * w.w + x], b = BLOCK[id];
      const px = i * P, py = j * P;
      let nb = 0;
      if (b.shape === 'block') {
        const sh = (xx, yy) => { if (xx < 0 || xx >= w.w) return true; if (yy < 0) return false; if (yy >= w.h) return w.kind === 'over'; return BLOCK[w.fg[yy * w.w + xx]].shape === 'block'; };
        nb = (sh(x, y - 1) ? 1 : 0) | (sh(x + 1, y) ? 2 : 0) | (sh(x, y + 1) ? 4 : 0) | (sh(x - 1, y) ? 8 : 0);
      } else if (b.shape === 'leaf') {
        const sh = (xx, yy) => { const n = w.get(xx, yy); const s = BLOCK[n].shape; return n === id || s === 'block' || s === 'trunk'; };
        nb = (sh(x, y - 1) ? 1 : 0) | (sh(x + 1, y) ? 2 : 0) | (sh(x, y + 1) ? 4 : 0) | (sh(x - 1, y) ? 8 : 0);
      } else if (b.shape === 'trunk') { nb = SOLID[w.get(x, y + 1)] ? 4 : 0; }
      else if (id) { nb = w.get(x, y - 1) === id ? 1 : 0; }
      if (bgId && !(b.shape === 'block' && nb === 15)) {
        const bb = BLOCK[bgId];
        if (bb.bgTex) { drawTile(c, bgId, px, py, P, 15, x, y, null); c.fillStyle = 'rgba(10,12,22,.5)'; c.fillRect(px, py, P, P); }
        else { c.fillStyle = bb.bgc || '#333'; c.fillRect(px, py, P, P); }
      }
      if (id && b.shape !== 'portal') {
        if (id === T.GRASS) info.grass = GRASSC[w.biome[x]];
        drawTile(c, id, px, py, P, nb, x, y, info);
      }
    }
  }
}

// ---------------------------------------------------------------------
//  Lighting (sky light + block light flood fill, smoothed by upscaling)
// ---------------------------------------------------------------------
class Lighting {
  constructor() { this.cv = document.createElement('canvas'); this.ctx = this.cv.getContext('2d'); this.cap = 0; this.torches = []; }
  ensure(n) { if (n > this.cap) { this.cap = n; this.sky = new Uint8Array(n); this.blk = new Uint8Array(n); this.cost = new Uint8Array(n); this.q = new Int32Array(n * 4); } }
  flood(arr) {
    const q = this.q, cost = this.cost, rw = this.rw, rh = this.rh, n = rw * rh, Q = q.length;
    let head = 0, tail = 0;
    for (let i = 0; i < n; i++) if (arr[i] > 1) { q[tail++] = i; }
    while (head !== tail) {
      const i = q[head]; head = (head + 1) % Q; const L = arr[i]; if (L <= 1) continue;
      const x = i % rw;
      let j, nl;
      if (x > 0) { j = i - 1; nl = L - cost[j]; if (nl > arr[j]) { arr[j] = nl; q[tail] = j; tail = (tail + 1) % Q; } }
      if (x < rw - 1) { j = i + 1; nl = L - cost[j]; if (nl > arr[j]) { arr[j] = nl; q[tail] = j; tail = (tail + 1) % Q; } }
      if (i >= rw) { j = i - rw; nl = L - cost[j]; if (nl > arr[j]) { arr[j] = nl; q[tail] = j; tail = (tail + 1) % Q; } }
      if (i + rw < n) { j = i + rw; nl = L - cost[j]; if (nl > arr[j]) { arr[j] = nl; q[tail] = j; tail = (tail + 1) % Q; } }
    }
  }
  compute(world, x0, y0, w, h, day, dyn) {
    const M = 15, rx0 = x0 - M, ry0 = y0 - M, rw = w + 2 * M, rh = h + 2 * M, n = rw * rh;
    this.ensure(n); this.rx0 = rx0; this.ry0 = ry0; this.rw = rw; this.rh = rh; this.day = day;
    const sky = this.sky, blk = this.blk, cost = this.cost, W = world.w, H = world.h, end = world.kind === 'end';
    this.torches.length = 0;
    for (let j = 0; j < rh; j++) {
      const wy = ry0 + j;
      for (let i = 0; i < rw; i++) {
        const wx = rx0 + i, k = j * rw + i;
        let id = 0;
        if (wx < 0 || wx >= W) id = end ? 0 : T.STONE; else if (wy >= 0 && wy < H) id = world.fg[wy * W + wx];
        const op = OPAQUE[id];
        cost[k] = op ? (BLOCK[id].bgTex ? 1 : 2) : 1;
        let s = 0;
        if (end) s = op ? 0 : 15;
        else if (wy < 0) s = 15; else if (wx >= 0 && wx < W && wy < world.skyH[wx]) s = 15;
        sky[k] = s;
        const L = LIGHT[id]; blk[k] = L;
        if (id === T.TORCH && i >= M - 2 && i < rw - M + 2 && j >= M - 2 && j < rh - M + 2) this.torches.push(wx, wy);
      }
    }
    for (const d of dyn) { const i = Math.floor(d.x) - rx0, j = Math.floor(d.y) - ry0; if (i >= 0 && j >= 0 && i < rw && j < rh) { const k = j * rw + i; if (d.L > blk[k]) blk[k] = d.L; } }
    this.flood(sky); this.flood(blk);
    // compose
    if (this.cv.width !== rw || this.cv.height !== rh) { this.cv.width = rw; this.cv.height = rh; this.img = this.ctx.createImageData(rw, rh); }
    const d = this.img.data;
    const col = end ? [14, 6, 26] : [6, 8, 20];
    const ambient = end ? .0 : 0;
    for (let k = 0; k < n; k++) {
      let v = Math.max(sky[k] / 15 * day, blk[k] / 15, ambient);
      const a = Math.pow(1 - Math.min(1, v), 1.25) * .97;
      const p = k * 4; d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = a * 255;
    }
    this.ctx.putImageData(this.img, 0, 0);
  }
  at(x, y) {
    const i = Math.floor(x) - this.rx0, j = Math.floor(y) - this.ry0;
    if (i < 0 || j < 0 || i >= this.rw || j >= this.rh) return -1;
    const k = j * this.rw + i; return Math.max(this.sky[k] * this.day, this.blk[k]);
  }
  skyAt(x, y) { const i = Math.floor(x) - this.rx0, j = Math.floor(y) - this.ry0; if (i < 0 || j < 0 || i >= this.rw || j >= this.rh) return -1; return this.sky[j * this.rw + i]; }
}
