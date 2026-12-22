"use strict";
// =====================================================================
//  CHASE'S CRAFTING — core utilities, block & item definitions, art
// =====================================================================
let TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || false;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function noise1(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash2(i, 0, s), hash2(i + 1, 0, s), u) * 2 - 1; }
function noise2(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy) * 2 - 1;
}
function fbm1(x, s, o = 4) { let v = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { v += noise1(x * f, s + i * 31) * a; n += a; a *= .5; f *= 2; } return v / n; }
function fbm2(x, y, s, o = 3) { let v = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { v += noise2(x * f, y * f, s + i * 57) * a; n += a; a *= .5; f *= 2; } return v / n; }

// ---------- colors ----------
const _rgb = {};
function hexRgb(h) { let r = _rgb[h]; if (r) return r; const n = parseInt(h.slice(1), 16); return _rgb[h] = [n >> 16 & 255, n >> 8 & 255, n & 255]; }
const _sh = {};
function shade(h, f) {
  const k = h + f; let r = _sh[k]; if (r) return r;
  const [R, G, B] = hexRgb(h);
  if (f >= 0) r = `rgb(${R + (255 - R) * f | 0},${G + (255 - G) * f | 0},${B + (255 - B) * f | 0})`;
  else { const m = 1 + f; r = `rgb(${R * m | 0},${G * m | 0},${B * m | 0})`; }
  return _sh[k] = r;
}
function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return `rgb(${lerp(A[0], B[0], t) | 0},${lerp(A[1], B[1], t) | 0},${lerp(A[2], B[2], t) | 0})`; }
function mixArr(A, B, t) { return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]; }
const rgbS = (a, al = 1) => `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al})`;

function rr(c, x, y, w, h, tl, tr, br, bl) {
  c.beginPath(); c.moveTo(x + tl, y);
  if (tr) c.arcTo(x + w, y, x + w, y + h, tr); else c.lineTo(x + w, y);
  if (br) c.arcTo(x + w, y + h, x, y + h, br); else c.lineTo(x + w, y + h);
  if (bl) c.arcTo(x, y + h, x, y, bl); else c.lineTo(x, y + h);
  if (tl) c.arcTo(x, y, x + w, y, tl); else c.lineTo(x, y);
  c.closePath();
}
const rra = (c, x, y, w, h, r) => rr(c, x, y, w, h, r, r, r, r);

// =====================================================================
//  Blocks
// =====================================================================
const T = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5, SANDSTONE: 6, SNOWGRASS: 7, ICE: 8, TRUNK: 9, LEAVES: 10, PLANKS: 11, LOG: 12,
  COAL_ORE: 13, IRON_ORE: 14, GOLD_ORE: 15, DIAMOND_ORE: 16, BEDROCK: 17, GRAVEL: 18, TABLE: 19, FURNACE: 20, CHEST: 21, TORCH: 22, WATER: 23,
  GLASS: 24, OBSIDIAN: 25, FRAME: 26, FRAME_EYE: 27, PORTAL: 28, ENDSTONE: 29, CACTUS: 30, WHEAT: 31, FARMLAND: 32, BOOKSHELF: 33, WOOL: 34,
  STRUNK: 35, SLEAVES: 36, LADDER: 37, TALLGRASS: 38, FLOWER_R: 39, FLOWER_Y: 40, DEADBUSH: 41, BRICK: 42, SPLANKS: 43, PATH: 44, SNOW: 45, BEACON: 46, LAMP: 47, PLEAVES: 48, BEDROLL: 49 };
const I = { STICK: 64, COAL: 65, IRON: 66, GOLD: 67, DIAMOND: 68, FLINT: 69, STRING: 70, APPLE: 71, RAW: 72, COOKED: 73, BREAD: 74, WHEATI: 75,
  FLESH: 76, EYE: 77, GAPPLE: 78, ARROW: 79, BOW: 80, WPICK: 81, SPICK: 82, IPICK: 83, DPICK: 84, WSWORD: 85, SSWORD: 86, ISWORD: 87, DSWORD: 88,
  WAXE: 89, SAXE: 90, IAXE: 91, DAXE: 92, IARMOR: 93, DARMOR: 94, SHARD: 95 };

const BLOCK = [];
function defB(id, o) {
  const b = Object.assign({ id, n: '', s: true, h: 1, tool: null, tier: 0, drop: id, L: 0, rep: false, unb: false, liquid: false, climb: false,
    c: '#ff00ff', bgc: null, shape: 'block', item: true, attach: false }, o);
  if (b.o === undefined) b.o = b.s && b.shape === 'block';
  BLOCK[id] = b;
}
defB(T.AIR, { n: 'Air', s: false, rep: true, shape: 'none', item: false, drop: null });
defB(T.GRASS, { n: 'Grass Block', h: .6, drop: T.DIRT, c: '#8b5a3c', bgc: '#4b3022', item: false });
defB(T.DIRT, { n: 'Dirt', h: .5, c: '#8b5a3c', bgc: '#4b3022' });
defB(T.STONE, { n: 'Stone', h: 1.5, tool: 'pick', tier: 1, drop: T.COBBLE, c: '#8e939b', bgc: '#45484f', item: false });
defB(T.COBBLE, { n: 'Cobblestone', h: 2, tool: 'pick', tier: 1, c: '#7d828a', bgc: '#41444a' });
defB(T.SAND, { n: 'Sand', h: .5, c: '#e9d79b', bgc: '#8a7b52' });
defB(T.SANDSTONE, { n: 'Sandstone', h: .8, tool: 'pick', tier: 1, c: '#d9c07e', bgc: '#7d6a40' });
defB(T.SNOWGRASS, { n: 'Snowy Grass', h: .6, drop: T.DIRT, c: '#8b5a3c', bgc: '#4b3022', item: false });
defB(T.ICE, { n: 'Ice', h: .5, tool: 'pick', drop: null, c: '#b6e3f8', o: false, shape: 'glass', item: false });
defB(T.TRUNK, { n: 'Oak Log', s: false, h: 2, tool: 'axe', drop: T.LOG, c: '#7a5232', shape: 'trunk', item: false });
defB(T.LEAVES, { n: 'Leaves', s: false, h: .2, drop: 'leaves', c: '#4f9e3a', shape: 'leaf', item: false });
defB(T.PLANKS, { n: 'Oak Planks', h: 2, tool: 'axe', c: '#b98b53', bgc: '#5c4229' });
defB(T.LOG, { n: 'Wood Log', h: 2, tool: 'axe', c: '#7a5232', bgc: '#3d2a19' });
defB(T.COAL_ORE, { n: 'Coal Ore', h: 3, tool: 'pick', tier: 1, drop: I.COAL, c: '#8e939b', ore: '#232328', bgc: '#45484f', item: false });
defB(T.IRON_ORE, { n: 'Iron Ore', h: 3, tool: 'pick', tier: 2, c: '#8e939b', ore: '#e2b493', bgc: '#45484f' });
defB(T.GOLD_ORE, { n: 'Gold Ore', h: 3, tool: 'pick', tier: 3, c: '#8e939b', ore: '#ffd23f', bgc: '#45484f' });
defB(T.DIAMOND_ORE, { n: 'Diamond Ore', h: 3, tool: 'pick', tier: 3, drop: I.DIAMOND, c: '#8e939b', ore: '#5ef0e8', bgc: '#45484f', item: false });
defB(T.BEDROCK, { n: 'Bedrock', unb: true, c: '#4a4a50', item: false });
defB(T.GRAVEL, { n: 'Gravel', h: .6, drop: 'gravel', c: '#8f8782', bgc: '#4a4542' });
defB(T.TABLE, { n: 'Crafting Table', s: false, h: 2.5, tool: 'axe', c: '#a0703f', shape: 'sprite', base: true });
defB(T.FURNACE, { n: 'Furnace', s: false, h: 3.5, tool: 'pick', tier: 1, L: 8, c: '#868b93', shape: 'sprite', base: true });
defB(T.CHEST, { n: 'Chest', s: false, h: 2.5, tool: 'axe', c: '#a8692e', shape: 'sprite', base: true });
defB(T.TORCH, { n: 'Torch', s: false, h: 0, L: 14, shape: 'sprite' });
defB(T.WATER, { n: 'Water', s: false, rep: true, unb: true, liquid: true, shape: 'liquid', item: false, drop: null });
defB(T.GLASS, { n: 'Glass', h: .3, o: false, shape: 'glass', c: '#d6f1ff' });
defB(T.OBSIDIAN, { n: 'Obsidian', h: 25, tool: 'pick', tier: 4, c: '#1e1631', bgc: '#120c1f' });
defB(T.FRAME, { n: 'Portal Frame', unb: true, c: '#4d7b69', item: false });
defB(T.FRAME_EYE, { n: 'Portal Frame', unb: true, L: 7, c: '#4d7b69', item: false });
defB(T.PORTAL, { n: 'End Portal', s: false, unb: true, L: 12, shape: 'portal', item: false, drop: null });
defB(T.ENDSTONE, { n: 'End Stone', h: 3, tool: 'pick', tier: 1, c: '#e4dfaa', bgc: '#6f6a4a' });
defB(T.CACTUS, { n: 'Cactus', s: false, h: .4, drop: null, c: '#4f9d3d', shape: 'sprite', item: false, attach: true });
defB(T.WHEAT, { n: 'Wheat', s: false, h: 0, drop: 'wheat', shape: 'sprite', item: false, attach: true });
defB(T.FARMLAND, { n: 'Farmland', h: .6, drop: T.DIRT, c: '#5e3c24', bgc: '#4b3022', item: false });
defB(T.BOOKSHELF, { n: 'Bookshelf', h: 1.5, tool: 'axe', c: '#b98b53', bgc: '#5c4229' });
defB(T.WOOL, { n: 'White Wool', h: .8, c: '#eeeeee', bgc: '#77787c' });
defB(T.STRUNK, { n: 'Spruce Log', s: false, h: 2, tool: 'axe', drop: T.LOG, c: '#5a3a22', shape: 'trunk', item: false });
defB(T.SLEAVES, { n: 'Spruce Leaves', s: false, h: .2, drop: 'leaves', c: '#2f6b4c', shape: 'leaf', item: false });
defB(T.LADDER, { n: 'Ladder', s: false, h: .4, tool: 'axe', climb: true, shape: 'sprite' });
defB(T.TALLGRASS, { n: 'Tall Grass', s: false, h: 0, rep: true, drop: null, shape: 'sprite', item: false, attach: true });
defB(T.FLOWER_R, { n: 'Poppy', s: false, h: 0, rep: true, drop: null, shape: 'sprite', item: false, attach: true });
defB(T.FLOWER_Y, { n: 'Dandelion', s: false, h: 0, rep: true, drop: null, shape: 'sprite', item: false, attach: true });
defB(T.DEADBUSH, { n: 'Dead Bush', s: false, h: 0, rep: true, drop: 'deadbush', shape: 'sprite', item: false, attach: true });
defB(T.BRICK, { n: 'Stone Bricks', h: 2, tool: 'pick', tier: 1, c: '#8a8e95', bgc: '#43464c' });
defB(T.SPLANKS, { n: 'Spruce Planks', h: 2, tool: 'axe', c: '#7d5636', bgc: '#3d2b1b' });
defB(T.PATH, { n: 'Dirt Path', h: .6, drop: T.DIRT, c: '#8b5a3c', bgc: '#4b3022', item: false });
defB(T.SNOW, { n: 'Snow Block', h: .4, c: '#f2f6fb', bgc: '#8b94a2' });
defB(T.BEACON, { n: 'Sky Beacon', unb: true, L: 9, c: '#2b3c6b', item: false });
defB(T.LAMP, { n: 'Glow Lamp', h: .5, L: 15, c: '#ffd873', bgc: '#8a6a2c' });
defB(T.PLEAVES, { n: 'Blossom Leaves', s: false, h: .2, drop: 'leaves', c: '#f2a0c0', shape: 'leaf', item: false });
defB(T.BEDROLL, { n: 'Bedroll', s: false, h: .4, c: '#b84235', shape: 'sprite', base: true });   // 3D worlds only
for (let i = 0; i < 64; i++) if (!BLOCK[i]) defB(i, { n: '?', s: false, shape: 'none', item: false, drop: null });
// lookup tables for speed
const SOLID = new Uint8Array(64), OPAQUE = new Uint8Array(64), LIGHT = new Uint8Array(64);
for (let i = 0; i < 64; i++) { SOLID[i] = BLOCK[i].s ? 1 : 0; OPAQUE[i] = BLOCK[i].o ? 1 : 0; LIGHT[i] = BLOCK[i].L; }

// =====================================================================
//  Items
// =====================================================================
const ITEM = [];
function defI(id, o) { ITEM[id] = Object.assign({ id, n: '', stack: 64, kind: 'mat' }, o); }
for (let i = 0; i < 64; i++) if (BLOCK[i].item) defI(i, { n: BLOCK[i].n, kind: 'block', place: i });
// blocks you can only pick up in creative worlds
const CREATIVE_ONLY = [T.GRASS, T.STONE, T.SNOWGRASS, T.ICE, T.LEAVES, T.SLEAVES, T.PLEAVES, T.CACTUS, T.FLOWER_R, T.FLOWER_Y, T.TALLGRASS, T.WHEAT, T.PATH, T.COAL_ORE, T.DIAMOND_ORE];
for (const i of CREATIVE_ONLY) defI(i, { n: BLOCK[i].n, kind: 'block', place: i });
defI(I.SHARD, { n: 'Star Shard', kind: 'shard', stack: 16 });
defI(I.STICK, { n: 'Stick' }); defI(I.COAL, { n: 'Coal' }); defI(I.IRON, { n: 'Iron Ingot' }); defI(I.GOLD, { n: 'Gold Ingot' });
defI(I.DIAMOND, { n: 'Diamond' }); defI(I.FLINT, { n: 'Flint' }); defI(I.STRING, { n: 'String' }); defI(I.WHEATI, { n: 'Wheat' });
defI(I.APPLE, { n: 'Apple', kind: 'food', food: 4 }); defI(I.RAW, { n: 'Raw Meat', kind: 'food', food: 3 });
defI(I.COOKED, { n: 'Cooked Steak', kind: 'food', food: 8 }); defI(I.BREAD, { n: 'Bread', kind: 'food', food: 6 });
defI(I.FLESH, { n: 'Rotten Flesh', kind: 'food', food: 2 }); defI(I.GAPPLE, { n: 'Golden Apple', kind: 'food', food: 8, heal: 12 });
defI(I.EYE, { n: 'Ender Eye', kind: 'eye', stack: 16 }); defI(I.ARROW, { n: 'Arrow' });
defI(I.BOW, { n: 'Bow', kind: 'bow', stack: 1, dur: 384 });
const TIERN = ['', 'Wooden', 'Stone', 'Iron', 'Diamond'], TDUR = [0, 60, 132, 250, 1561], TSPEED = [1, 2, 4, 6, 8];
const TCOL = ['#000', '#c08d55', '#9ea4ac', '#e9ecf1', '#56efdd'];
for (let t = 1; t <= 4; t++) {
  defI(I.WPICK + t - 1, { n: TIERN[t] + ' Pickaxe', kind: 'tool', tool: 'pick', tier: t, stack: 1, dur: TDUR[t], dmg: 1 + t });
  defI(I.WSWORD + t - 1, { n: TIERN[t] + ' Sword', kind: 'tool', tool: 'sword', tier: t, stack: 1, dur: TDUR[t], dmg: 3 + t });
  defI(I.WAXE + t - 1, { n: TIERN[t] + ' Axe', kind: 'tool', tool: 'axe', tier: t, stack: 1, dur: TDUR[t], dmg: 2 + t });
}
defI(I.IARMOR, { n: 'Iron Armor', kind: 'armor', def: .4, stack: 1, tier: 3 });
defI(I.DARMOR, { n: 'Diamond Armor', kind: 'armor', def: .62, stack: 1, tier: 4 });

function itemDesc(id) {
  const it = ITEM[id]; if (!it) return '';
  if (it.kind === 'tool') return it.tool === 'sword' ? `Attack damage ${it.dmg}` : it.tool === 'pick' ? `Mines ${['', 'stone & coal', 'iron ore', 'gold & diamonds', 'everything (even obsidian)'][it.tier]} · damage ${it.dmg}` : `Chops wood fast · damage ${it.dmg}`;
  if (it.kind === 'food') return `Restores ${it.food / 2} hunger` + (it.heal ? ` · heals ${it.heal / 2} hearts` : '') + ' · right-click to eat';
  if (it.kind === 'armor') return `Blocks ${Math.round(it.def * 100)}% of damage · put it in the armor slot`;
  if (it.kind === 'eye') return 'Right-click a Portal Frame in the Ancient Portal';
  if (it.kind === 'bow') return 'Hold right-click to draw, release to fire (needs arrows)';
  if (it.kind === 'block') { const b = BLOCK[it.place]; if (it.place === T.TABLE) return 'Stand near it to craft tools'; if (it.place === T.FURNACE) return 'Stand near it to smelt ores'; if (it.place === T.CHEST) return 'Stores 27 stacks'; if (it.place === T.TORCH) return 'Lights up the dark'; if (it.place === T.LAMP) return 'A bright, cosy light'; if (it.place === T.LADDER) return 'Climb with W / S'; return b.s ? 'Building block' : 'Decoration'; }
  if (id === I.SHARD) return 'Place 3 in the Sky Beacon near your spawn';
  if (id === T.LAMP) return 'A bright, cosy light';
  if (id === I.WHEATI) return 'Craft 3 into bread';
  if (id === I.COAL) return 'Fuel for smelting · makes torches';
  return 'Crafting material';
}

// mining time (seconds)
function mineTime(bid, slot) {
  const b = BLOCK[bid]; if (b.h <= 0) return 0.06;
  const it = slot ? ITEM[slot.id] : null;
  let speed = 1;
  if (it && it.kind === 'tool' && it.tool === b.tool) speed = TSPEED[it.tier];
  const pickTier = it && it.kind === 'tool' && it.tool === 'pick' ? it.tier : 0;
  const can = !b.tier || pickTier >= b.tier;
  if (b.tool === 'axe' && it && it.kind === 'tool' && it.tool === 'sword') speed = 1.5;
  return b.h * (can ? 1.5 : 5) / speed * 0.78;
}
function canHarvest(bid, slot) { const b = BLOCK[bid]; if (!b.tier) return true; const it = slot ? ITEM[slot.id] : null; return !!(it && it.kind === 'tool' && it.tool === 'pick' && it.tier >= b.tier); }

// =====================================================================
//  Tile art (clean flat 2D with soft rounded exposed corners)
// =====================================================================
function specks(c, x, y, s, wx, wy, col, n, r, seed) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const px = x + s * (.14 + .72 * hash2(wx, wy, seed * 97 + i * 13)), py = y + s * (.14 + .72 * hash2(wx, wy, seed * 131 + i * 7 + 3));
    c.beginPath(); c.arc(px, py, s * r * (.7 + .6 * hash2(wx, wy, i + seed * 5)), 0, TAU); c.fill();
  }
}
const BOOKC = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#d35400', '#16a085'];

function blockTexture(c, id, x, y, s, wx, wy, nb, info) {
  const b = BLOCK[id];
  switch (id) {
    case T.DIRT: case T.GRASS: case T.SNOWGRASS: case T.PATH:
      specks(c, x, y, s, wx, wy, 'rgba(58,34,18,.33)', 3, .065, 1);
      specks(c, x, y, s, wx, wy, 'rgba(255,220,180,.10)', 2, .05, 2);
      if (!(nb & 1)) {
        if (id === T.GRASS) {
          const gc = info && info.grass || '#67bf45';
          c.fillStyle = gc; const ch = s * .25; c.fillRect(x, y, s, ch);
          for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + s * (i + .5) / 3, y + ch - 1, s * .085 * (.85 + .45 * hash2(wx, wy, i + 50)), 0, Math.PI); c.fill(); }
          c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x, y, s, s * .06);
        } else if (id === T.SNOWGRASS) {
          c.fillStyle = '#f3f7fc'; const ch = s * .27; c.fillRect(x, y, s, ch);
          for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(x + s * (i + .5) / 2, y + ch - 1, s * .11 * (.8 + .4 * hash2(wx, wy, i + 60)), 0, Math.PI); c.fill(); }
          c.fillStyle = 'rgba(140,170,210,.25)'; c.fillRect(x, y + ch * .75, s, ch * .25);
        } else if (id === T.PATH) {
          c.fillStyle = '#c9a86c'; c.fillRect(x, y, s, s * .24);
          c.fillStyle = 'rgba(90,60,30,.25)'; c.fillRect(x, y + s * .21, s, s * .04);
        }
      }
      break;
    case T.FARMLAND:
      c.fillStyle = 'rgba(30,18,8,.35)'; c.fillRect(x, y + s * .3, s, s * .07); c.fillRect(x, y + s * .62, s, s * .07);
      specks(c, x, y, s, wx, wy, 'rgba(255,220,180,.08)', 2, .05, 3); break;
    case T.STONE: case T.COAL_ORE: case T.IRON_ORE: case T.GOLD_ORE: case T.DIAMOND_ORE:
      c.fillStyle = 'rgba(0,0,0,.09)';
      for (let i = 0; i < 2; i++) { const px = x + s * (.12 + .55 * hash2(wx, wy, 70 + i)), py = y + s * (.12 + .6 * hash2(wx, wy, 80 + i)); rra(c, px, py, s * .3, s * .14, s * .07); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.07)';
      { const px = x + s * (.15 + .55 * hash2(wx, wy, 90)), py = y + s * (.15 + .6 * hash2(wx, wy, 91)); rra(c, px, py, s * .22, s * .1, s * .05); c.fill(); }
      if (b.ore) {
        for (let i = 0; i < 4; i++) {
          const px = x + s * (.2 + .6 * hash2(wx, wy, 100 + i)), py = y + s * (.2 + .6 * hash2(wx, wy, 110 + i)), r = s * (.075 + .04 * hash2(wx, wy, 120 + i));
          c.fillStyle = shade(b.ore, -.35); c.beginPath(); c.arc(px, py + r * .25, r, 0, TAU); c.fill();
          c.fillStyle = b.ore; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill();
          c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(px - r * .35, py - r * .35, r * .32, 0, TAU); c.fill();
        }
      }
      break;
    case T.COBBLE: {
      c.fillStyle = shade(b.c, -.22); c.fillRect(x, y, s, s);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const off = j ? .25 : 0;
        const px = x + s * (((i * .5 + off) % 1) + .04 + .03 * hash2(wx, wy, i + j * 2)), py = y + s * (j * .5 + .05);
        c.fillStyle = shade(b.c, (hash2(wx, wy, 7 + i + j * 2) - .5) * .18);
        rra(c, px, py, s * .42, s * .4, s * .12); c.fill();
        if (off && i === 1) { rra(c, px - s, py, s * .42, s * .4, s * .12); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,.12)'; rra(c, px + s * .05, py + s * .05, s * .18, s * .08, s * .04); c.fill();
      }
      break;
    }
    case T.SAND: specks(c, x, y, s, wx, wy, 'rgba(170,135,70,.35)', 4, .04, 4); specks(c, x, y, s, wx, wy, 'rgba(255,255,255,.3)', 2, .035, 5); break;
    case T.SANDSTONE:
      c.fillStyle = 'rgba(120,90,40,.16)'; c.fillRect(x, y + s * .3, s, s * .06); c.fillRect(x, y + s * .64, s, s * .06);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x, y + s * .36, s, s * .04); break;
    case T.PLANKS: case T.SPLANKS: {
      c.fillStyle = shade(b.c, (hash2(wx, wy, 3) - .5) * .1); c.fillRect(x, y, s, s * .5);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, y + s * .47, s, s * .06);
      const j1 = .25 + .5 * hash2(wx, wy, 8), j2 = (j1 + .5) % 1;
      c.fillRect(x + s * j1, y, s * .05, s * .5); c.fillRect(x + s * j2, y + s * .5, s * .05, s * .5);
      c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, y + s * .53, s, s * .04); c.fillRect(x, y + s * .03, s, s * .04);
      break;
    }
    case T.LOG:
      c.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 3; i++) c.fillRect(x + s * (.16 + i * .3 + .05 * hash2(wx, wy, i)), y, s * .06, s);
      c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(x + s * .3, y, s * .05, s); break;
    case T.BOOKSHELF: {
      c.fillStyle = '#6f4b28'; c.fillRect(x + s * .08, y + s * .1, s * .84, s * .36); c.fillRect(x + s * .08, y + s * .54, s * .84, s * .36);
      for (let r = 0; r < 2; r++) { let bx = x + s * .1; for (let k = 0; k < 5; k++) { const bw = s * (.12 + .05 * hash2(wx, wy, k + r * 9)), bh = s * (.26 + .07 * hash2(wx, wy, k + r * 9 + 30)); c.fillStyle = BOOKC[(hash2(wx, wy, k * 3 + r * 17) * BOOKC.length) | 0]; c.fillRect(bx, y + s * (r ? .88 : .44) - bh, bw - 1, bh); bx += bw; if (bx > x + s * .86) break; } }
      break;
    }
    case T.WOOL: c.strokeStyle = 'rgba(0,0,0,.06)'; c.lineWidth = s * .05; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + s * (.2 + .3 * i), y + s * (.3 + .4 * hash2(wx, wy, i)), s * .16, 0, Math.PI); c.stroke(); } break;
    case T.BRICK:
      c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x, y + s * .47, s, s * .06); c.fillRect(x + s * .47, y, s * .06, s * .5); c.fillRect(x, y + s * .5, s * .04, s * .5);
      c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, y + s * .04, s, s * .05); c.fillRect(x, y + s * .55, s, s * .05); break;
    case T.OBSIDIAN: specks(c, x, y, s, wx, wy, '#3c2a63', 4, .08, 6); specks(c, x, y, s, wx, wy, '#7a5cc0', 2, .035, 7); break;
    case T.BEDROCK: specks(c, x, y, s, wx, wy, '#2b2b30', 4, .12, 8); specks(c, x, y, s, wx, wy, '#6b6b73', 3, .06, 9); break;
    case T.ENDSTONE: specks(c, x, y, s, wx, wy, 'rgba(150,140,80,.35)', 4, .06, 10); specks(c, x, y, s, wx, wy, 'rgba(255,255,240,.45)', 2, .04, 11); break;
    case T.GRAVEL: { const pc = ['#a49b95', '#6c6460', '#b9b0aa', '#7d7570', '#958c86']; for (let i = 0; i < 7; i++) { c.fillStyle = pc[i % 5]; c.beginPath(); c.arc(x + s * (.12 + .76 * hash2(wx, wy, 140 + i)), y + s * (.12 + .76 * hash2(wx, wy, 150 + i)), s * (.06 + .05 * hash2(wx, wy, 160 + i)), 0, TAU); c.fill(); } break; }
    case T.SNOW: specks(c, x, y, s, wx, wy, 'rgba(150,180,220,.25)', 3, .05, 12); break;
    case T.FRAME: case T.FRAME_EYE:
      c.fillStyle = '#3e6656'; c.fillRect(x, y + s * .62, s, s * .38);
      c.fillStyle = '#d7d1a0'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + s * (.2 + .3 * i), y + s * .8, s * .05, 0, TAU); c.fill(); }
      c.fillStyle = '#26413a'; rra(c, x + s * .2, y + s * .12, s * .6, s * .4, s * .12); c.fill();
      if (id === T.FRAME_EYE) {
        c.fillStyle = '#1fbf9c'; c.beginPath(); c.arc(x + s * .5, y + s * .32, s * .17, 0, TAU); c.fill();
        c.fillStyle = '#063a30'; c.beginPath(); c.ellipse(x + s * .5, y + s * .32, s * .05, s * .12, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x + s * .44, y + s * .26, s * .04, 0, TAU); c.fill();
      }
      break;
  }
}

function drawLeaf(c, id, x, y, s, wx, wy, nb) {
  const base = id === T.SLEAVES ? '#2f6b4c' : id === T.PLEAVES ? '#f2a0c0' : '#4c9c39';
  const r = s * .3;
  const tl = !(nb & 1) && !(nb & 8) ? r : 0, tr = !(nb & 1) && !(nb & 2) ? r : 0, br = !(nb & 4) && !(nb & 2) ? r : 0, bl = !(nb & 4) && !(nb & 8) ? r : 0;
  c.save(); rr(c, x, y, s, s, tl, tr, br, bl);
  c.fillStyle = base; c.fill(); c.clip();
  specks(c, x, y, s, wx, wy, 'rgba(255,255,255,.13)', 3, .1, 20);
  specks(c, x, y, s, wx, wy, 'rgba(0,0,0,.12)', 3, .08, 21);
  if (!(nb & 1)) {
    if (id === T.SLEAVES) { c.fillStyle = '#eef4fb'; c.fillRect(x, y, s, s * .2); c.beginPath(); c.arc(x + s * .5, y + s * .2, s * .14, 0, Math.PI); c.fill(); }
    else { c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y, s, s * .08); }
  }
  if (!(nb & 4)) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x, y + s * .9, s, s * .1); }
  c.restore();
}

function drawSprite(c, id, x, y, s, wx, wy, nb) {
  switch (id) {
    case T.TORCH: {
      c.fillStyle = '#7a4f2a'; rra(c, x + s * .44, y + s * .38, s * .12, s * .62, s * .04); c.fill();
      c.fillStyle = 'rgba(255,170,60,.35)'; c.beginPath(); c.arc(x + s * .5, y + s * .3, s * .2, 0, TAU); c.fill();
      c.fillStyle = '#ff9d2e'; c.beginPath(); c.ellipse(x + s * .5, y + s * .3, s * .11, s * .15, 0, 0, TAU); c.fill();
      c.fillStyle = '#fff1a8'; c.beginPath(); c.ellipse(x + s * .5, y + s * .33, s * .05, s * .08, 0, 0, TAU); c.fill();
      break;
    }
    case T.TABLE: {
      c.fillStyle = '#6b4626'; c.fillRect(x + s * .1, y + s * .36, s * .12, s * .64); c.fillRect(x + s * .78, y + s * .36, s * .12, s * .64);
      c.fillStyle = '#9a6b3c'; rra(c, x + s * .14, y + s * .4, s * .72, s * .46, s * .06); c.fill();
      c.fillStyle = '#c49159'; rra(c, x + s * .02, y + s * .16, s * .96, s * .24, s * .08); c.fill();
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + s * .34, y + s * .16, s * .03, s * .24); c.fillRect(x + s * .64, y + s * .16, s * .03, s * .24);
      c.fillStyle = '#aeb4bd'; c.fillRect(x + s * .24, y + s * .5, s * .2, s * .08); c.fillStyle = '#6b4626'; c.fillRect(x + s * .3, y + s * .58, s * .06, s * .2);
      c.fillStyle = '#aeb4bd'; c.beginPath(); c.moveTo(x + s * .56, y + s * .5); c.lineTo(x + s * .78, y + s * .5); c.lineTo(x + s * .78, y + s * .66); c.closePath(); c.fill();
      break;
    }
    case T.FURNACE: {
      c.fillStyle = '#6e737b'; rra(c, x + s * .04, y + s * .06, s * .92, s * .94, s * .14); c.fill();
      c.fillStyle = '#8d929a'; rra(c, x + s * .04, y + s * .06, s * .92, s * .3, s * .14); c.fill();
      c.fillStyle = '#26262b'; rra(c, x + s * .22, y + s * .48, s * .56, s * .38, s * .1); c.fill();
      const g = c.createLinearGradient(0, y + s * .6, 0, y + s * .86); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(1, 'rgba(255,150,40,.95)');
      c.fillStyle = g; rra(c, x + s * .22, y + s * .48, s * .56, s * .38, s * .1); c.fill();
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x + s * .12, y + s * .12, s * .76, s * .05);
      break;
    }
    case T.CHEST: {
      c.fillStyle = '#7a4a1f'; rra(c, x + s * .06, y + s * .2, s * .88, s * .8, s * .12); c.fill();
      c.fillStyle = '#b07535'; rra(c, x + s * .1, y + s * .24, s * .8, s * .72, s * .1); c.fill();
      c.fillStyle = '#7a4a1f'; c.fillRect(x + s * .06, y + s * .44, s * .88, s * .07);
      c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(x + s * .14, y + s * .28, s * .72, s * .05);
      c.fillStyle = '#ffd24a'; rra(c, x + s * .42, y + s * .4, s * .16, s * .18, s * .04); c.fill();
      c.fillStyle = '#7a5600'; c.fillRect(x + s * .48, y + s * .48, s * .04, s * .06);
      break;
    }
    case T.LADDER: {
      c.fillStyle = '#8a5d33'; c.fillRect(x + s * .16, y, s * .11, s); c.fillRect(x + s * .73, y, s * .11, s);
      c.fillStyle = '#a7743f'; for (let i = 0; i < 3; i++) c.fillRect(x + s * .16, y + s * (.12 + i * .33), s * .68, s * .09);
      break;
    }
    case T.CACTUS: {
      const top = !(nb & 1);
      c.fillStyle = '#3f8a30'; rr(c, x + s * .16, y, s * .68, s, top ? s * .3 : 0, top ? s * .3 : 0, 0, 0); c.fill();
      c.fillStyle = '#5bb047'; c.fillRect(x + s * .3, y + (top ? s * .1 : 0), s * .1, s * (top ? .9 : 1)); c.fillRect(x + s * .6, y + (top ? s * .1 : 0), s * .1, s * (top ? .9 : 1));
      c.fillStyle = '#e8f0c0'; for (let i = 0; i < 3; i++) { c.fillRect(x + s * .1, y + s * (.2 + i * .3), s * .08, s * .03); c.fillRect(x + s * .82, y + s * (.35 + i * .3) % s, s * .08, s * .03); }
      break;
    }
    case T.WHEAT: {
      for (let i = 0; i < 4; i++) {
        const sx = x + s * (.14 + i * .24); c.strokeStyle = '#a7943a'; c.lineWidth = s * .05;
        c.beginPath(); c.moveTo(sx, y + s); c.lineTo(sx + s * .03, y + s * .35); c.stroke();
        c.fillStyle = '#e3c04f'; c.beginPath(); c.ellipse(sx + s * .03, y + s * .28, s * .06, s * .15, .15, 0, TAU); c.fill();
      }
      break;
    }
    case T.TALLGRASS: {
      c.strokeStyle = '#5aa83f'; c.lineWidth = s * .07; c.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const bx = x + s * (.2 + i * .2), lean = (hash2(wx, wy, i) - .5) * .4; c.beginPath(); c.moveTo(bx, y + s); c.quadraticCurveTo(bx, y + s * .6, bx + s * lean, y + s * (.35 + .2 * hash2(wx, wy, i + 9))); c.stroke(); }
      c.lineCap = 'butt'; break;
    }
    case T.FLOWER_R: case T.FLOWER_Y: {
      c.strokeStyle = '#4a9a35'; c.lineWidth = s * .07; c.beginPath(); c.moveTo(x + s * .5, y + s); c.lineTo(x + s * .5, y + s * .48); c.stroke();
      c.fillStyle = '#4a9a35'; c.beginPath(); c.ellipse(x + s * .62, y + s * .75, s * .1, s * .05, -.5, 0, TAU); c.fill();
      const pc = id === T.FLOWER_R ? '#e5383b' : '#ffd43b';
      c.fillStyle = pc; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.beginPath(); c.arc(x + s * .5 + Math.cos(a) * s * .1, y + s * .4 + Math.sin(a) * s * .1, s * .09, 0, TAU); c.fill(); }
      c.fillStyle = id === T.FLOWER_R ? '#2b2b2b' : '#f08c00'; c.beginPath(); c.arc(x + s * .5, y + s * .4, s * .06, 0, TAU); c.fill();
      break;
    }
    case T.DEADBUSH: {
      c.strokeStyle = '#8a6239'; c.lineWidth = s * .05; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + s * .5, y + s); c.lineTo(x + s * .5, y + s * .6); c.lineTo(x + s * .3, y + s * .35); c.moveTo(x + s * .5, y + s * .7); c.lineTo(x + s * .72, y + s * .42); c.lineTo(x + s * .8, y + s * .3); c.moveTo(x + s * .4, y + s * .48); c.lineTo(x + s * .22, y + s * .5); c.stroke();
      c.lineCap = 'butt'; break;
    }
  }
}

// draw a tile (fg). nb bits: 1=up connected, 2=right, 4=down, 8=left
function drawTile(c, id, x, y, s, nb, wx, wy, info) {
  const b = BLOCK[id];
  switch (b.shape) {
    case 'block': {
      const r = s * .2;
      const tl = !(nb & 1) && !(nb & 8) ? r : 0, tr = !(nb & 1) && !(nb & 2) ? r : 0, br = !(nb & 4) && !(nb & 2) ? r : 0, bl = !(nb & 4) && !(nb & 8) ? r : 0;
      c.save(); rr(c, x, y, s, s, tl, tr, br, bl); c.fillStyle = b.c; c.fill(); c.clip();
      blockTexture(c, id, x, y, s, wx, wy, nb, info);
      if (!(nb & 1)) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x, y, s, s * .07); }
      if (!(nb & 4)) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, y + s * .9, s, s * .1); }
      if (!(nb & 8)) { c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(x, y, s * .07, s); }
      if (!(nb & 2)) { c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x + s * .93, y, s * .07, s); }
      c.restore(); break;
    }
    case 'leaf': drawLeaf(c, id, x, y, s, wx, wy, nb); break;
    case 'trunk': {
      const col = b.c;
      c.fillStyle = col; c.fillRect(x + s * .22, y, s * .56, s);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + s * .34, y, s * .05, s); c.fillRect(x + s * .58, y + s * .1, s * .05, s * .8);
      c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x + s * .25, y, s * .05, s);
      if (nb & 4 && !(nb & 16)) { c.fillStyle = col; c.beginPath(); c.moveTo(x + s * .22, y + s * .5); c.quadraticCurveTo(x + s * .2, y + s, x + s * .06, y + s); c.lineTo(x + s * .94, y + s); c.quadraticCurveTo(x + s * .8, y + s, x + s * .78, y + s * .5); c.fill(); }
      break;
    }
    case 'liquid': {
      c.fillStyle = 'rgba(48,118,224,.58)'; c.fillRect(x, y, s, s);
      if (!(nb & 1)) { c.fillStyle = 'rgba(170,215,255,.55)'; c.fillRect(x, y, s, s * .1); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + s * .15, y + s * .2, s * .3, s * .05); }
      break;
    }
    case 'glass': {
      if (id === T.ICE) {
        c.fillStyle = 'rgba(175,222,247,.82)'; c.fillRect(x, y, s, s);
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = s * .06;
        c.beginPath(); c.moveTo(x + s * .2, y + s * .75); c.lineTo(x + s * .55, y + s * .25); c.moveTo(x + s * .45, y + s * .85); c.lineTo(x + s * .7, y + s * .5); c.stroke();
        if (!(nb & 1)) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x, y, s, s * .08); }
      } else {
        c.fillStyle = 'rgba(200,235,255,.16)'; c.fillRect(x, y, s, s);
        c.strokeStyle = 'rgba(235,248,255,.8)'; c.lineWidth = Math.max(1, s * .06); c.strokeRect(x + s * .05, y + s * .05, s * .9, s * .9);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = s * .05;
        c.beginPath(); c.moveTo(x + s * .25, y + s * .55); c.lineTo(x + s * .55, y + s * .25); c.moveTo(x + s * .4, y + s * .7); c.lineTo(x + s * .7, y + s * .4); c.stroke();
      }
      break;
    }
    case 'sprite': drawSprite(c, id, x, y, s, wx, wy, nb); break;
  }
}

// =====================================================================
//  Item icons
// =====================================================================
function toolIcon(c, it) {
  const col = TCOL[it.tier], dk = shade(col.length === 7 ? col : '#999999', -.35);
  c.save(); c.translate(.5, .5); c.rotate(Math.PI / 4);
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (it.tool === 'sword') {
    c.fillStyle = '#6b4626'; rra(c, -.045, .14, .09, .26, .03); c.fill();
    c.fillStyle = '#4a3020'; c.beginPath(); c.arc(0, .42, .055, 0, TAU); c.fill();
    c.fillStyle = dk; rra(c, -.17, .1, .34, .07, .03); c.fill();
    c.beginPath(); c.moveTo(-.075, .1); c.lineTo(-.075, -.34); c.lineTo(0, -.46); c.lineTo(.075, -.34); c.lineTo(.075, .1); c.closePath();
    c.fillStyle = col; c.fill(); c.strokeStyle = dk; c.lineWidth = .03; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-.02, -.36, .03, .42);
  } else {
    c.strokeStyle = '#3d2716'; c.lineWidth = .11; c.beginPath(); c.moveTo(0, .44); c.lineTo(0, -.3); c.stroke();
    c.strokeStyle = '#8a5a2e'; c.lineWidth = .07; c.beginPath(); c.moveTo(0, .43); c.lineTo(0, -.3); c.stroke();
    c.fillStyle = col; c.strokeStyle = dk; c.lineWidth = .035;
    if (it.tool === 'pick') {
      c.beginPath(); c.moveTo(-.42, -.06); c.quadraticCurveTo(0, -.46, .42, -.06); c.lineTo(.36, .0); c.quadraticCurveTo(0, -.3, -.36, 0); c.closePath(); c.fill(); c.stroke();
    } else {
      c.beginPath(); c.moveTo(.02, -.36); c.lineTo(.2, -.4); c.quadraticCurveTo(.36, -.2, .3, .02); c.lineTo(.02, -.08); c.closePath(); c.fill(); c.stroke();
    }
  }
  c.restore();
}
function matIcon(c, id) {
  c.lineJoin = 'round'; c.lineCap = 'round';
  const circ = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  switch (id) {
    case I.STICK: c.strokeStyle = '#5a3a1e'; c.lineWidth = .13; c.beginPath(); c.moveTo(.25, .78); c.lineTo(.75, .22); c.stroke(); c.strokeStyle = '#a0703f'; c.lineWidth = .08; c.beginPath(); c.moveTo(.25, .78); c.lineTo(.75, .22); c.stroke(); break;
    case I.COAL: c.fillStyle = '#1d1d22'; c.beginPath(); c.moveTo(.22, .4); c.lineTo(.45, .2); c.lineTo(.75, .3); c.lineTo(.8, .62); c.lineTo(.55, .82); c.lineTo(.25, .7); c.closePath(); c.fill(); c.fillStyle = '#4a4a55'; c.beginPath(); c.moveTo(.45, .2); c.lineTo(.75, .3); c.lineTo(.55, .45); c.closePath(); c.fill(); circ(.4, .55, .04, '#666'); break;
    case I.IRON: case I.GOLD: {
      const col = id === I.IRON ? '#e3e6ea' : '#ffcf3a', dk = id === I.IRON ? '#9aa1aa' : '#c98a00';
      c.fillStyle = dk; c.beginPath(); c.moveTo(.12, .7); c.lineTo(.88, .7); c.lineTo(.74, .36); c.lineTo(.26, .36); c.closePath(); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(.18, .64); c.lineTo(.82, .64); c.lineTo(.7, .4); c.lineTo(.3, .4); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(.32, .44, .3, .05); break;
    }
    case I.DIAMOND: c.fillStyle = '#28b9b0'; c.beginPath(); c.moveTo(.5, .14); c.lineTo(.86, .42); c.lineTo(.5, .88); c.lineTo(.14, .42); c.closePath(); c.fill();
      c.fillStyle = '#7ff7ee'; c.beginPath(); c.moveTo(.5, .14); c.lineTo(.68, .42); c.lineTo(.5, .88); c.lineTo(.32, .42); c.closePath(); c.fill();
      c.fillStyle = '#d4fffb'; c.beginPath(); c.moveTo(.5, .14); c.lineTo(.62, .4); c.lineTo(.38, .4); c.closePath(); c.fill(); break;
    case I.FLINT: c.fillStyle = '#3a3b40'; c.beginPath(); c.moveTo(.3, .2); c.lineTo(.72, .3); c.lineTo(.8, .74); c.lineTo(.36, .84); c.lineTo(.22, .5); c.closePath(); c.fill(); c.fillStyle = '#6a6c74'; c.beginPath(); c.moveTo(.3, .2); c.lineTo(.72, .3); c.lineTo(.5, .45); c.closePath(); c.fill(); break;
    case I.STRING: c.strokeStyle = '#f2f2f2'; c.lineWidth = .06; c.beginPath(); c.moveTo(.2, .8); c.bezierCurveTo(.2, .3, .6, .8, .55, .4); c.bezierCurveTo(.5, .15, .85, .2, .8, .2); c.stroke(); break;
    case I.APPLE: case I.GAPPLE: {
      const col = id === I.APPLE ? '#e03131' : '#ffd43b', dk = id === I.APPLE ? '#a51d1d' : '#d39e00';
      circ(.5, .58, .3, dk); circ(.47, .55, .28, col); circ(.38, .46, .07, 'rgba(255,255,255,.6)');
      c.strokeStyle = '#5a3a1e'; c.lineWidth = .06; c.beginPath(); c.moveTo(.5, .32); c.lineTo(.54, .16); c.stroke();
      c.fillStyle = '#4caf50'; c.beginPath(); c.ellipse(.65, .2, .11, .05, -.4, 0, TAU); c.fill();
      if (id === I.GAPPLE) { c.fillStyle = 'rgba(255,255,200,.8)'; c.beginPath(); c.moveTo(.75, .55); c.lineTo(.79, .63); c.lineTo(.87, .67); c.lineTo(.79, .71); c.lineTo(.75, .79); c.lineTo(.71, .71); c.lineTo(.63, .67); c.lineTo(.71, .63); c.closePath(); c.fill(); }
      break;
    }
    case I.RAW: case I.COOKED: {
      const col = id === I.RAW ? '#e8636b' : '#9b5a2f', dk = id === I.RAW ? '#b8414a' : '#6b3a1b';
      c.fillStyle = dk; c.beginPath(); c.ellipse(.46, .54, .32, .26, -.4, 0, TAU); c.fill();
      c.fillStyle = col; c.beginPath(); c.ellipse(.44, .52, .29, .23, -.4, 0, TAU); c.fill();
      c.strokeStyle = id === I.RAW ? '#ffc9cc' : '#c88a55'; c.lineWidth = .04; c.beginPath(); c.moveTo(.3, .5); c.quadraticCurveTo(.45, .4, .55, .55); c.stroke();
      c.strokeStyle = '#f4efe6'; c.lineWidth = .08; c.beginPath(); c.moveTo(.66, .4); c.lineTo(.84, .22); c.stroke(); circ(.86, .2, .06, '#f4efe6'); break;
    }
    case I.BREAD: c.fillStyle = '#a86b2d'; rra(c, .12, .38, .76, .36, .16); c.fill(); c.fillStyle = '#e0a85a'; rra(c, .14, .34, .72, .32, .15); c.fill();
      c.strokeStyle = '#a86b2d'; c.lineWidth = .045; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(.3 + i * .16, .4); c.lineTo(.36 + i * .16, .56); c.stroke(); } break;
    case I.WHEATI: for (let i = 0; i < 3; i++) { const sx = .32 + i * .16; c.strokeStyle = '#a7943a'; c.lineWidth = .05; c.beginPath(); c.moveTo(.5, .9); c.lineTo(sx, .4); c.stroke(); c.fillStyle = '#e8c547'; c.beginPath(); c.ellipse(sx, .3, .07, .17, (i - 1) * .3, 0, TAU); c.fill(); } c.fillStyle = '#c9a227'; c.fillRect(.4, .68, .2, .06); break;
    case I.FLESH: c.fillStyle = '#7d4535'; c.beginPath(); c.ellipse(.5, .55, .3, .22, .3, 0, TAU); c.fill(); circ(.4, .5, .06, '#6b8f3c'); circ(.6, .62, .05, '#6b8f3c'); circ(.55, .45, .04, '#a3634f'); break;
    case I.EYE: {
      circ(.5, .5, .36, 'rgba(45,212,191,.25)'); circ(.5, .5, .3, '#0f5a4c'); circ(.5, .5, .25, '#22c3a0');
      c.fillStyle = '#062a24'; c.beginPath(); c.ellipse(.5, .5, .07, .19, 0, 0, TAU); c.fill(); circ(.41, .4, .05, 'rgba(255,255,255,.75)'); break;
    }
    case I.SHARD:
      c.fillStyle = 'rgba(127,233,255,.28)'; c.beginPath(); c.arc(.5, .5, .42, 0, TAU); c.fill();
      for (const [r, col] of [[.42, '#2a9fc4'], [.34, '#7fe9ff'], [.18, '#ffffff']]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, q = i % 2 ? r * .42 : r; c.lineTo(.5 + Math.cos(a) * q, .5 + Math.sin(a) * q); } c.closePath(); c.fill(); } break;
    case I.ARROW: c.save(); c.translate(.5, .5); c.rotate(Math.PI / 4);
      c.strokeStyle = '#8a5a2e'; c.lineWidth = .06; c.beginPath(); c.moveTo(0, .4); c.lineTo(0, -.3); c.stroke();
      c.fillStyle = '#b4bac2'; c.beginPath(); c.moveTo(0, -.45); c.lineTo(.09, -.28); c.lineTo(-.09, -.28); c.closePath(); c.fill();
      c.fillStyle = '#f1f1f1'; c.beginPath(); c.moveTo(0, .24); c.lineTo(.1, .44); c.lineTo(0, .38); c.lineTo(-.1, .44); c.closePath(); c.fill(); c.restore(); break;
    case I.BOW: c.save(); c.translate(.5, .5); c.rotate(Math.PI / 4);
      c.strokeStyle = '#f0f0f0'; c.lineWidth = .025; c.beginPath(); c.moveTo(-.06, -.42); c.lineTo(-.06, .42); c.stroke();
      c.strokeStyle = '#7a4f2a'; c.lineWidth = .1; c.beginPath(); c.moveTo(-.06, -.42); c.quadraticCurveTo(.42, 0, -.06, .42); c.stroke();
      c.strokeStyle = '#a7743f'; c.lineWidth = .05; c.beginPath(); c.moveTo(-.06, -.42); c.quadraticCurveTo(.42, 0, -.06, .42); c.stroke(); c.restore(); break;
    case I.IARMOR: case I.DARMOR: {
      const col = id === I.IARMOR ? '#dfe3e8' : '#56efdd', dk = id === I.IARMOR ? '#8f969f' : '#1f9e90';
      c.fillStyle = dk; c.beginPath(); c.moveTo(.18, .2); c.lineTo(.38, .16); c.quadraticCurveTo(.5, .3, .62, .16); c.lineTo(.82, .2); c.lineTo(.86, .46); c.lineTo(.74, .48); c.lineTo(.74, .86); c.lineTo(.26, .86); c.lineTo(.26, .48); c.lineTo(.14, .46); c.closePath(); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(.22, .24); c.lineTo(.38, .21); c.quadraticCurveTo(.5, .35, .62, .21); c.lineTo(.78, .24); c.lineTo(.8, .42); c.lineTo(.7, .43); c.lineTo(.7, .82); c.lineTo(.3, .82); c.lineTo(.3, .43); c.lineTo(.2, .42); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(.36, .4, .06, .34); break;
    }
  }
}
const ICON = {}, ICON3 = {}, ICONURL = {};
function getIcon(id) {
  if (G && G.is3D) return ICON3[id] || (ICON3[id] = ART3D.iso(id) || ART3D.flat(id) || flatIcon(id));   // 3D worlds have their own pixel art
  return flatIcon(id);
}
function flatIcon(id) {
  let cv = ICON[id]; if (cv) return cv;
  const S = 64; cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  const it = ITEM[id];
  if (it && it.kind === 'block') {
    const b = BLOCK[it.place];
    if (b.shape === 'block' || b.shape === 'glass' || b.shape === 'leaf') { drawTile(c, it.place, 6, 6, S - 12, 0, 3, 5, null); }
    else drawTile(c, it.place, 4, 4, S - 8, 4, 3, 5, null);
  } else if (it && it.kind === 'tool') { c.scale(S, S); toolIcon(c, it); }
  else { c.scale(S, S); matIcon(c, id); }
  return ICON[id] = cv;
}
function iconURL(id) { const k = (G && G.is3D ? 'b' : 'a') + id; return ICONURL[k] || (ICONURL[k] = getIcon(id).toDataURL()); }

// =====================================================================
//  Inventory helpers (slot = {id, n, d})
// =====================================================================
function maxStack(id) { return ITEM[id] ? ITEM[id].stack : 64; }
function newSlot(id, n) { const s = { id, n }; if (ITEM[id] && ITEM[id].dur) s.d = ITEM[id].dur; return s; }
function addToSlots(arr, id, n, order) {
  const ms = maxStack(id);
  order = order || arr.map((_, i) => i);
  for (const i of order) { const s = arr[i]; if (n <= 0) break; if (s && s.id === id && s.n < ms && !ITEM[id].dur) { const k = Math.min(ms - s.n, n); s.n += k; n -= k; } }
  for (const i of order) { if (n <= 0) break; if (!arr[i]) { const k = Math.min(ms, n); arr[i] = newSlot(id, k); n -= k; } }
  return n;
}
// put a whole stack away and keep how worn it is; returns how many did not fit
function stow(arr, s, order) { if (s.d === undefined) return addToSlots(arr, s.id, s.n, order); for (const i of order || arr.keys()) if (!arr[i]) { arr[i] = Object.assign({}, s); return 0; } return s.n; }
function countItem(arr, id) { let n = 0; for (const s of arr) if (s && s.id === id) n += s.n; return n; }
function removeItem(arr, id, n) { for (let i = arr.length - 1; i >= 0 && n > 0; i--) { const s = arr[i]; if (s && s.id === id) { const k = Math.min(s.n, n); s.n -= k; n -= k; if (s.n <= 0) arr[i] = null; } } return n; }
const INV_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, ...Array.from({ length: 27 }, (_, i) => i + 9)];
