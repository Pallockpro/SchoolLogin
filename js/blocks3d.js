"use strict";
// =====================================================================
//  Blocks, items and recipes that only exist in 3D worlds.
//  Block ids 100-223, item ids 224-253. Blocks that can face different
//  ways use one id per direction; BASE says which block they really are.
//  Directions: 0 south (+z), 1 west (-x), 2 north (-z), 3 east (+x).
// =====================================================================
Object.assign(T, { ODOOR: 100, SDOOR: 108, GATE: 116, FENCE: 124, SFENCE: 125, PANE: 126, LANTERN: 127, HAY: 128, MOSSY: 129, BRICKS: 130, CLAY: 131, SMOOTH: 132, CRACKED: 133, CHEST1: 135, FURN1: 138, FURNL: 141, WHEAT0: 145, BLOG: 149, BPLANKS: 150, CAMPFIRE: 151, RWOOL: 152, YWOOL: 153, VIOLET: 134, VPILLAR: 148, ENDBRICK: 154, ROD: 155, VINE: 156, BLOOM: 157, VGLASS: 158, NPORTAL: 159, SLAB: 160, STAIR: 172, IRONB: 220, GOLDB: 221, DIAB: 222, COALB: 223 });
Object.assign(I, { FEATHER: 224, LEATHER: 225, SEEDS: 226, BOAT: 227, CLAYB: 228, BRICKI: 229, SHOVEL: 230, HOE: 234, LEATHERSET: 238, IRONSET: 242, DIAMONDSET: 246, ELYTRA: 250, ROCKET: 251, FRUIT: 252 });
// the Nether, on the block ids that were still free
Object.assign(T, { NRACK: 50, CNYL: 51, WNYL: 52, SOUL: 53, BASALT: 54, BLACKST: 55, GLOW: 56, NQUARTZ: 57, NGOLDO: 58, DEBRIS: 59, NBRICK: 60, LAVA: 61, NFENCE: 62, FIRE: 63, ROOTS: 95, SHROOM: 96, NETHB: 97, CSTEM: 98, WSTEM: 99, CWART: 253, WWART: 254, BBRICK: 255 });
// items may use any number; from 256 on there are no blocks
Object.assign(I, { QUARTZ: 256, SCRAP: 257, NINGOT: 258, BLAZEROD: 259, TEAR: 260, NUGGET: 261, STRIKER: 262, MCREAM: 263, NPICK: 264, NAXE: 265, NSWORD: 266, NSHOVEL: 267, NHOE: 268, NETHERSET: 269 });
const BLOCKS3 = (() => {
const BASE = new Uint8Array(256), DIRN = new Uint8Array(256), PART = new Array(256).fill(null), LIGHT3 = new Uint8Array(256), OPEN = new Uint8Array(256), WALK = new Uint8Array(256); for (let i = 0; i < 256; i++) BASE[i] = i;
const D4 = [0, 1, 2, 3], turnBox = ([a, b, c, d, e, f], n) => { for (let i = 0; i < n; i++) [a, c, d, f] = [16 - f, a, 16 - c, d]; return [a, b, c, d, e, f]; }; // quarter turns, south → west → north → east
const block = (id, n, o) => { defB(id, Object.assign({ n, s: true }, o)); };
const item = (id, n, o) => defI(id, Object.assign({ n }, o)), bitem = (id, n, o) => defI(id, Object.assign({ n, kind: 'block', place: id }, o));

// ---- doors: a thin panel on one edge. Two blocks tall, both halves share an id.
for (const [base, n, c] of [[T.ODOOR, 'Oak Door', '#b08c56'], [T.SDOOR, 'Spruce Door', '#66482b']]) { for (const d of D4) for (const o of [0, 1]) { const id = base + d * 2 + o; block(id, n, { h: 2.2, tool: 'axe', c, shape: 'door', s: false, drop: base }); BASE[id] = base; DIRN[id] = d; OPEN[id] = o; PART[id] = [turnBox([0, 0, 13, 16, 16, 16], (d + o) % 4)]; } bitem(base, n, { furn: 1 }); }
for (const d of D4) for (const o of [0, 1]) { const id = T.GATE + d * 2 + o; block(id, 'Fence Gate', { h: 2, tool: 'axe', c: '#b08c56', shape: 'gate', s: false, drop: T.GATE }); BASE[id] = T.GATE; DIRN[id] = d; OPEN[id] = o; PART[id] = o ? [] : [turnBox([0, 5, 7, 16, 24, 9], d)]; } bitem(T.GATE, 'Fence Gate', { furn: 1 });
for (const [id, n, c] of [[T.FENCE, 'Oak Fence', '#b08c56'], [T.SFENCE, 'Spruce Fence', '#66482b']]) { block(id, n, { h: 2, tool: 'axe', c, shape: 'fence', s: false }); PART[id] = [[6, 0, 6, 10, 24, 10]]; bitem(id, n); }
block(T.PANE, 'Glass Pane', { h: .3, o: false, shape: 'pane', s: false, drop: null, c: '#d6f1ff' }); PART[T.PANE] = [[7, 0, 7, 9, 16, 9]]; bitem(T.PANE, 'Glass Pane');
block(T.LANTERN, 'Lantern', { h: 1, L: 14, shape: 'lantern', s: false, c: '#4a4e55' }); PART[T.LANTERN] = [[5, 0, 5, 11, 9, 11]]; bitem(T.LANTERN, 'Lantern', { furn: 1 });
block(T.CAMPFIRE, 'Campfire', { h: 1.5, tool: 'axe', L: 14, shape: 'campfire', s: false, c: '#6b4a28' }); PART[T.CAMPFIRE] = [[1, 0, 1, 15, 6, 15]]; bitem(T.CAMPFIRE, 'Campfire', { furn: 1 });
// ---- plain cubes
for (const [id, n, o] of [[T.HAY, 'Hay Bale', { h: .5, c: '#c9a227' }], [T.MOSSY, 'Mossy Cobblestone', { h: 2, tool: 'pick', tier: 1, c: '#6f7f66' }], [T.BRICKS, 'Clay Bricks', { h: 2, tool: 'pick', tier: 1, c: '#a0523d' }], [T.CLAY, 'Clay', { h: .6, c: '#9ea6b4', drop: I.CLAYB }], [T.SMOOTH, 'Smooth Stone', { h: 2, tool: 'pick', tier: 1, c: '#a0a3a9' }], [T.CRACKED, 'Cracked Stone Bricks', { h: 1.6, tool: 'pick', tier: 1, c: '#7d8087' }], [T.BPLANKS, 'Blossom Planks', { h: 2, tool: 'axe', c: '#e0a9b4' }],
  [T.RWOOL, 'Red Wool', { h: .8, c: '#b23a31' }], [T.YWOOL, 'Yellow Wool', { h: .8, c: '#e8bf3a' }], [T.IRONB, 'Block of Iron', { h: 4, tool: 'pick', tier: 2, c: '#dfe3e7' }], [T.GOLDB, 'Block of Gold', { h: 3, tool: 'pick', tier: 3, c: '#f3c43b' }], [T.DIAB, 'Block of Diamond', { h: 4, tool: 'pick', tier: 3, c: '#4fe0dc' }], [T.COALB, 'Block of Coal', { h: 4, tool: 'pick', tier: 1, c: '#26262b' }]]) { block(id, n, o); bitem(id, n); }
block(T.BLOG, 'Blossom Log', { h: 2, tool: 'axe', c: '#7a4a4f', shape: 'trunk' }); bitem(T.BLOG, 'Blossom Log'); bitem(T.STRUNK, 'Spruce Log'); bitem(T.STONE, 'Stone');
// ---- the End
for (const [id, n, o] of [[T.VIOLET, 'Violet Stone', { c: '#a673a8' }], [T.VPILLAR, 'Violet Pillar', { c: '#b182b3' }], [T.ENDBRICK, 'End Stone Bricks', { c: '#dcd79f' }]]) { block(id, n, Object.assign({ h: 2, tool: 'pick', tier: 1 }, o)); bitem(id, n); }
block(T.VGLASS, 'Violet Glass', { h: .4, o: false, shape: 'glass', drop: T.VGLASS, c: '#b07ad8' }); bitem(T.VGLASS, 'Violet Glass');
block(T.ROD, 'Light Rod', { h: .3, L: 14, shape: 'rod', s: false, c: '#fff2e0' }); PART[T.ROD] = [[6, 0, 6, 10, 16, 10]]; bitem(T.ROD, 'Light Rod', { furn: 1 });
block(T.VINE, 'Starvine', { h: .5, tool: 'axe', shape: 'vine', s: false, c: '#7a4f86' }); PART[T.VINE] = [[3, 0, 3, 13, 16, 13]]; bitem(T.VINE, 'Starvine'); block(T.BLOOM, 'Starvine Bloom', { h: .5, tool: 'axe', L: 7, shape: 'vine', s: false, c: '#e3b6ee' }); PART[T.BLOOM] = [[1, 0, 1, 15, 14, 15]]; bitem(T.BLOOM, 'Starvine Bloom');
// ---- the Nether
for (const [id, n, o] of [[T.NRACK, 'Netherrack', { h: .4, tool: 'pick', tier: 1, c: '#6f2c2c' }], [T.CNYL, 'Crimson Nylium', { h: .5, tool: 'pick', tier: 1, c: '#a81d26', drop: T.NRACK }], [T.WNYL, 'Warped Nylium', { h: .5, tool: 'pick', tier: 1, c: '#1b8a82', drop: T.NRACK }], [T.SOUL, 'Soul Sand', { h: .6, c: '#4f3e33' }], [T.BASALT, 'Basalt', { h: 1.5, tool: 'pick', tier: 1, c: '#4c4c54' }], [T.BLACKST, 'Blackstone', { h: 1.8, tool: 'pick', tier: 1, c: '#2a242d' }], [T.BBRICK, 'Blackstone Bricks', { h: 2, tool: 'pick', tier: 1, c: '#332c38' }],
  [T.GLOW, 'Glowstone', { h: .4, L: 15, c: '#f0c464' }], [T.SHROOM, 'Shroomlight', { h: .6, L: 15, c: '#ff9d4a' }], [T.NQUARTZ, 'Nether Quartz Ore', { h: 2, tool: 'pick', tier: 1, c: '#8a4a48', drop: I.QUARTZ }], [T.NGOLDO, 'Nether Gold Ore', { h: 2, tool: 'pick', tier: 1, c: '#8a5230', drop: I.NUGGET }], [T.DEBRIS, 'Ancient Debris', { h: 12, tool: 'pick', tier: 4, c: '#5d4339' }], [T.NBRICK, 'Nether Bricks', { h: 2, tool: 'pick', tier: 1, c: '#351820' }], [T.NETHB, 'Block of Netherite', { h: 14, tool: 'pick', tier: 4, c: '#3b3538' }], [T.CWART, 'Crimson Wart Block', { h: .6, tool: 'hoe', c: '#8c1420' }], [T.WWART, 'Warped Wart Block', { h: .6, tool: 'hoe', c: '#167a72' }]]) { block(id, n, o); bitem(id, n); }
for (const [id, n, c] of [[T.CSTEM, 'Crimson Stem', '#6b2138'], [T.WSTEM, 'Warped Stem', '#2a5f66']]) { block(id, n, { h: 2, tool: 'axe', c, shape: 'trunk' }); bitem(id, n); }
block(T.NFENCE, 'Nether Brick Fence', { h: 2, tool: 'pick', tier: 1, c: '#351820', shape: 'fence', s: false }); PART[T.NFENCE] = [[6, 0, 6, 10, 24, 10]]; bitem(T.NFENCE, 'Nether Brick Fence');
block(T.LAVA, 'Lava', Object.assign({}, BLOCK[T.WATER], { id: T.LAVA, n: 'Lava', L: 15, c: '#f07818', item: false })); block(T.FIRE, 'Fire', { s: false, h: 0, rep: true, drop: null, L: 14, shape: 'fire', c: '#ffa733' }); block(T.NPORTAL, 'Nether Portal', { s: false, unb: true, drop: null, L: 11, shape: 'gate2', c: '#8a3fe0' }); block(T.ROOTS, 'Nether Roots', { s: false, h: 0, rep: true, drop: null, shape: 'sprite', attach: true, c: '#a81d26' });
// ---- chests and furnaces that face you
for (const d of [1, 2, 3]) { const c = T.CHEST1 - 1 + d, f = T.FURN1 - 1 + d; block(c, 'Chest', Object.assign({}, BLOCK[T.CHEST], { id: c, drop: T.CHEST })); BASE[c] = T.CHEST; DIRN[c] = d; block(f, 'Furnace', Object.assign({}, BLOCK[T.FURNACE], { id: f, drop: T.FURNACE })); BASE[f] = T.FURNACE; DIRN[f] = d; }
for (const d of D4) { const f = T.FURNL + d; block(f, 'Furnace', Object.assign({}, BLOCK[T.FURNACE], { id: f, L: 13, drop: T.FURNACE })); BASE[f] = T.FURNACE; DIRN[f] = d; OPEN[f] = 1; }
for (let i = 0; i < 3; i++) { block(T.WHEAT0 + i, 'Wheat Sprouts', { s: false, h: 0, drop: I.SEEDS, shape: 'sprite', attach: true }); BASE[T.WHEAT0 + i] = T.WHEAT0; }
// ---- slabs and stairs, in six materials
const MATS6 = [[T.PLANKS, 'Oak', 'axe', 0, '#b08c56'], [T.SPLANKS, 'Spruce', 'axe', 0, '#66482b'], [T.BPLANKS, 'Blossom', 'axe', 0, '#e0a9b4'], [T.COBBLE, 'Cobblestone', 'pick', 1, '#85888e'], [T.BRICK, 'Stone Brick', 'pick', 1, '#8a8e95'], [T.SANDSTONE, 'Sandstone', 'pick', 1, '#d9c07e']], FULL = new Uint8Array(256);
MATS6.forEach(([of, n, tool, tier, c], m) => {
  const s = T.SLAB + m * 2, st = T.STAIR + m * 8, o = { h: 1.8, tool, tier, c, s: false };
  for (const up of [0, 1]) { block(s + up, n + ' Slab', Object.assign({ shape: 'slab', drop: s }, o)); BASE[s + up] = s; OPEN[s + up] = up; FULL[s + up] = of; PART[s + up] = [up ? [0, 8, 0, 16, 16, 16] : [0, 0, 0, 16, 8, 16]]; for (const d of D4) { const id = st + up * 4 + d; block(id, n + ' Stairs', Object.assign({ shape: 'stairs', drop: st }, o)); BASE[id] = st; DIRN[id] = d; OPEN[id] = up; FULL[id] = of; PART[id] = up ? [[0, 8, 0, 16, 16, 16], turnBox([0, 0, 8, 16, 8, 16], d)] : [[0, 0, 0, 16, 8, 16], turnBox([0, 8, 8, 16, 16, 16], d)]; } }
  bitem(s, n + ' Slab'); bitem(st, n + ' Stairs');
});
PART[T.FRAME] = PART[T.FRAME_EYE] = [[0, 0, 0, 16, 13, 16]]; PART[T.EGG] = [[2, 0, 2, 14, 3, 14], [1, 3, 1, 15, 8, 15], [3, 8, 3, 13, 12, 13], [5, 12, 5, 11, 15, 11]];
PART[T.BEDROLL] = [[0, 0, 0, 16, 5, 16]]; PART[T.CHEST] = PART[T.CHEST1] = PART[T.CHEST1 + 1] = PART[T.CHEST1 + 2] = [[1, 0, 1, 15, 14, 15]]; PART[T.CACTUS] = [[1, 0, 1, 15, 16, 15]];
for (let i = 1; i < 256; i++) { if (!BLOCK[i]) defB(i, { n: '?', s: false, shape: 'none', item: false, drop: null }); LIGHT3[i] = BLOCK[i].L; } LIGHT3[T.FURNACE] = 0;

// ---------------------------------------------------------------------
//  Items
// ---------------------------------------------------------------------
item(I.FEATHER, 'Feather'); item(I.LEATHER, 'Leather'); item(I.CLAYB, 'Clay Ball'); item(I.BRICKI, 'Brick'); item(I.SEEDS, 'Wheat Seeds', { kind: 'seeds' }); item(I.BOAT, 'Boat', { kind: 'boat', stack: 1 });
for (let t = 1; t <= 4; t++) { item(I.SHOVEL + t - 1, TIERN[t] + ' Shovel', { kind: 'tool', tool: 'shovel', tier: t, stack: 1, dur: TDUR[t], dmg: 1 + t * .5 }); item(I.HOE + t - 1, TIERN[t] + ' Hoe', { kind: 'tool', tool: 'hoe', tier: t, stack: 1, dur: TDUR[t], dmg: 1 }); }
const PIECE = ['Helmet', 'Chestplate', 'Leggings', 'Boots'], LPIECE = ['Cap', 'Tunic', 'Pants', 'Boots'];
[[I.LEATHERSET, 'Leather', [.04, .12, .08, .04]], [I.IRONSET, 'Iron', [.08, .24, .20, .08]], [I.DIAMONDSET, 'Diamond', [.12, .32, .24, .12]]].forEach(([id, n, def], k) => def.forEach((d, i) => item(id + i, `${n} ${k ? PIECE[i] : LPIECE[i]}`, { kind: 'armor', slot: i, def: d, set: k, stack: 1 })));
item(I.ELYTRA, 'Elytra', { kind: 'armor', slot: 1, def: 0, set: 3, stack: 1, dur: 600 }); item(I.ROCKET, 'Rocket', { kind: 'rocket' }); item(I.FRUIT, 'Star Fruit', { kind: 'food', food: 4, warp: 1 });
for (const [id, n] of [[I.QUARTZ, 'Nether Quartz'], [I.SCRAP, 'Netherite Scrap'], [I.NINGOT, 'Netherite Ingot'], [I.BLAZEROD, 'Blaze Rod'], [I.TEAR, 'Ghast Tear'], [I.NUGGET, 'Gold Nugget'], [I.MCREAM, 'Magma Cream']]) item(id, n); item(I.STRIKER, 'Fire Striker', { kind: 'striker', stack: 1, dur: 64 });
for (const [id, n, tool, dmg] of [[I.NPICK, 'Pickaxe', 'pick', 6], [I.NAXE, 'Axe', 'axe', 7], [I.NSWORD, 'Sword', 'sword', 8.5], [I.NSHOVEL, 'Shovel', 'shovel', 3.5], [I.NHOE, 'Hoe', 'hoe', 1]]) item(id, 'Netherite ' + n, { kind: 'tool', tool, tier: 5, stack: 1, dur: TDUR[5], dmg }); [.14, .34, .26, .14].forEach((d, i) => item(I.NETHERSET + i, 'Netherite ' + PIECE[i], { kind: 'armor', slot: i, def: d, set: 4, stack: 1 }));
for (const i of [I.IARMOR, I.DARMOR, I.FLESH]) if (ITEM[i]) ITEM[i].old = true;   // only used by 2D worlds
const DESC = { [I.STRIKER]: 'Lights fires, and a frame of obsidian (4 wide, 5 high) to open the way to the Nether', [T.OBSIDIAN]: 'A frame of it, 4 wide and 5 high, makes a Nether portal', [T.DEBRIS]: 'Melt it in a furnace. Only diamond or better can mine it', [I.SCRAP]: 'Four with four gold make a netherite ingot', [I.NINGOT]: 'Put it together with diamond gear', [I.BLAZEROD]: 'Burns for a very long time in a furnace', [I.QUARTZ]: 'Makes sharp arrows', [I.TEAR]: 'With an apple and gold: two golden apples', [I.MCREAM]: 'Burns well', [T.SOUL]: 'Slows down whoever walks on it', [I.ELYTRA]: 'Wear it, jump off something high and press jump again to glide', [I.ROCKET]: 'Use it while you glide to shoot forward', [I.FRUIT]: 'Tasty, but it takes you somewhere else', [T.ROD]: 'A bright light from the End cities', [I.EYE]: 'Goes into an empty frame of the End portal', [T.EGG]: 'You beat the Ender Dragon',  [I.FEATHER]: 'For making arrows', [I.LEATHER]: 'For light armor and bookshelves', [I.SEEDS]: 'Plant on soil you turned over with a hoe', [I.BOAT]: 'Put it on water and right click to get in', [I.CLAYB]: 'Bake it into a brick in a furnace', [I.BRICKI]: 'Four make a block of clay bricks', [T.BEDROLL]: 'Sleep through the night. You wake up here if you die.', [T.LANTERN]: 'A bright light that can stand or hang', [T.CAMPFIRE]: 'Warm light for a camp. Do not stand on it!' };
const desc = id => { const it = ITEM[id]; if (DESC[id]) return DESC[id]; if (it.kind === 'tool' && it.tool === 'shovel') return `Digs dirt, sand and snow fast. Damage ${it.dmg}`; if (it.kind === 'tool' && it.tool === 'hoe') return 'Turns grass into farmland'; if (it.kind === 'armor') return `Blocks ${Math.round(it.def * 100)}% of damage`; if (it.kind === 'food') return `Restores ${it.food / 2} hunger` + (it.heal ? ` and ${it.heal / 2} hearts` : '') + '. Hold right click to eat.'; if (id === T.TABLE) return 'Right click it to craft bigger things'; if (id === T.FURNACE) return 'Cooks food and smelts ore. Needs fuel.'; if (BASE[id] === T.ODOOR || BASE[id] === T.SDOOR) return 'Right click to open and close'; if (id === I.FLINT) return 'For making arrows'; return itemDesc(id).replace('right-click', 'right click'); };

// ---------------------------------------------------------------------
//  Digging
// ---------------------------------------------------------------------
const SOFT = new Set([T.GRASS, T.DIRT, T.SAND, T.GRAVEL, T.SNOWGRASS, T.SNOW, T.FARMLAND, T.PATH, T.CLAY]);
function digTime(id, slot) {
  const b = BLOCK[id], it = slot ? ITEM[slot.id] : null, want = b.tool || (SOFT.has(id) ? 'shovel' : null); if (b.h <= 0) return .05; let sp = 1; if (it && it.kind === 'tool' && it.tool === want) sp = TSPEED[it.tier]; else if (it && it.tool === 'sword' && want === 'axe') sp = 1.5;
  const tier = it && it.kind === 'tool' && it.tool === 'pick' ? it.tier : 0; return b.h * (!b.tier || tier >= b.tier ? 1.5 : 5) / sp * .78;
}
// what you get for breaking something: a list of [item, amount]
function drops(id) {
  const r = Math.random(), b = BASE[id]; if (b === T.TALLGRASS) return r < .22 ? [[I.SEEDS, 1]] : []; if (id === T.WHEAT) return [[I.WHEATI, 1], [I.SEEDS, 1 + (r * 3 | 0)]]; if (b === T.WHEAT0) return [[I.SEEDS, 1]]; if (id === T.FLOWER_R || id === T.FLOWER_Y || id === T.CACTUS || id === T.STRUNK || id === T.BLOG) return [[id, 1]]; if (id === T.CLAY) return [[I.CLAYB, 4]];
  if (id === T.NGOLDO) return [[I.NUGGET, 2 + (r * 5 | 0)]]; if (id === T.NQUARTZ) return [[I.QUARTZ, r < .3 ? 2 : 1]]; if (id === T.VINE) return r < .5 ? [[I.FRUIT, 1]] : []; if (id === T.BLOOM) return [[T.BLOOM, 1], [I.FRUIT, 1]]; if (id === T.PLEAVES) return r < .1 ? [[I.STICK, 1]] : []; if (id === T.LAMP || id === T.GLASS && false) return [[T.LAMP, 1]]; const d = id >= 100 ? (BLOCK[id].drop === null ? null : [BLOCK[id].drop, 1]) : blockDrop(id); return d ? [d] : [];
}

// ---------------------------------------------------------------------
//  Crafting: patterns like on a real crafting table. A letter stands for
//  an item, or for any one of several (every kind of plank, every log).
// ---------------------------------------------------------------------
const PL = [T.PLANKS, T.SPLANKS, T.BPLANKS], LG = [T.LOG, T.STRUNK, T.BLOG], WL = [T.WOOL, T.RWOOL, T.YWOOL], RC = [], S = I.STICK, C = T.COBBLE;
const make = (out, n, rows, key) => RC.push({ out: [out, n], w: rows[0].length, h: rows.length, cells: rows.join('').split('').map(c => c === ' ' ? null : [].concat(key[c])) }), mix = (out, n, list) => RC.push({ out: [out, n], loose: list.map(v => [].concat(v)), w: list.length > 2 ? 2 : list.length, h: list.length > 2 ? 2 : 1 });
mix(T.PLANKS, 4, [T.LOG]); mix(T.SPLANKS, 4, [T.STRUNK]); mix(T.BPLANKS, 4, [T.BLOG]); make(S, 4, ['p', 'p'], { p: PL }); make(T.TABLE, 1, ['pp', 'pp'], { p: PL }); make(T.TORCH, 4, ['c', 's'], { c: I.COAL, s: S });
[[PL, 0], [C, 1], [I.IRON, 2], [I.DIAMOND, 3]].forEach(([m, t]) => { const k = { m, s: S }; make(I.WPICK + t, 1, ['mmm', ' s ', ' s '], k); make(I.WAXE + t, 1, ['mm', 'ms', ' s'], k); make(I.SHOVEL + t, 1, ['m', 's', 's'], k); make(I.WSWORD + t, 1, ['m', 'm', 's'], k); make(I.HOE + t, 1, ['mm', ' s', ' s'], k); });
make(T.FURNACE, 1, ['ccc', 'c c', 'ccc'], { c: C }); make(T.CHEST, 1, ['ppp', 'p p', 'ppp'], { p: PL }); make(T.BEDROLL, 1, ['www', 'ppp'], { w: WL, p: PL }); make(I.BREAD, 1, ['www'], { w: I.WHEATI });
make(I.BOW, 1, [' sw', 's w', ' sw'], { s: S, w: I.STRING }); make(I.ARROW, 4, ['f', 's', 'e'], { f: I.FLINT, s: S, e: I.FEATHER }); make(I.BOAT, 1, ['p p', 'ppp'], { p: PL });
[[I.LEATHERSET, I.LEATHER], [I.IRONSET, I.IRON], [I.DIAMONDSET, I.DIAMOND]].forEach(([a, m]) => { const k = { m }; make(a, 1, ['mmm', 'm m'], k); make(a + 1, 1, ['m m', 'mmm', 'mmm'], k); make(a + 2, 1, ['mmm', 'm m', 'm m'], k); make(a + 3, 1, ['m m', 'm m'], k); });
make(T.ODOOR, 3, ['pp', 'pp', 'pp'], { p: [T.PLANKS, T.BPLANKS] }); make(T.SDOOR, 3, ['pp', 'pp', 'pp'], { p: T.SPLANKS }); make(T.FENCE, 3, ['psp', 'psp'], { p: [T.PLANKS, T.BPLANKS], s: S }); make(T.SFENCE, 3, ['psp', 'psp'], { p: T.SPLANKS, s: S }); make(T.GATE, 1, ['sps', 'sps'], { p: PL, s: S }); make(T.LADDER, 3, ['s s', 'sss', 's s'], { s: S });
MATS6.forEach(([m], i) => { make(T.STAIR + i * 8, 4, ['m  ', 'mm ', 'mmm'], { m }); make(T.SLAB + i * 2, 6, ['mmm'], { m }); });
make(T.PANE, 16, ['ggg', 'ggg'], { g: T.GLASS }); make(T.LANTERN, 2, ['i', 't'], { i: I.IRON, t: T.TORCH }); make(T.LAMP, 4, ['tgt', 'gtg', 'tgt'], { g: T.GLASS, t: T.TORCH }); make(T.CAMPFIRE, 1, [' s ', 'scs', 'lll'], { s: S, c: I.COAL, l: LG });
make(T.BRICK, 4, ['ss', 'ss'], { s: T.STONE }); make(T.SMOOTH, 1, ['s', 's'], { s: T.SLAB + 8 }); make(T.SANDSTONE, 1, ['ss', 'ss'], { s: T.SAND }); make(T.BRICKS, 1, ['bb', 'bb'], { b: I.BRICKI }); make(T.CLAY, 1, ['bb', 'bb'], { b: I.CLAYB }); make(T.BOOKSHELF, 1, ['ppp', 'lll', 'ppp'], { p: PL, l: I.LEATHER });
make(T.WOOL, 1, ['ss', 'ss'], { s: I.STRING }); mix(T.RWOOL, 1, [T.WOOL, T.FLOWER_R]); mix(T.YWOOL, 1, [T.WOOL, T.FLOWER_Y]); make(I.GAPPLE, 1, ['ggg', 'gag', 'ggg'], { g: I.GOLD, a: I.APPLE });
mix(I.STRIKER, 1, [I.IRON, I.FLINT]); make(I.NINGOT, 1, ['sgs', 'g g', 'sgs'], { s: I.SCRAP, g: I.GOLD }); [[I.DPICK, I.NPICK], [I.DAXE, I.NAXE], [I.DSWORD, I.NSWORD], [I.SHOVEL + 3, I.NSHOVEL], [I.HOE + 3, I.NHOE], [I.DIAMONDSET, I.NETHERSET], [I.DIAMONDSET + 1, I.NETHERSET + 1], [I.DIAMONDSET + 2, I.NETHERSET + 2], [I.DIAMONDSET + 3, I.NETHERSET + 3]].forEach(([a, b]) => mix(b, 1, [a, I.NINGOT]));
make(I.GOLD, 1, ['nnn', 'nnn', 'nnn'], { n: I.NUGGET }); mix(I.NUGGET, 9, [I.GOLD]); make(I.ARROW, 6, ['q', 's', 'e'], { q: I.QUARTZ, s: S, e: I.FEATHER }); make(T.NFENCE, 6, ['nnn', 'nnn'], { n: T.NBRICK }); make(T.BBRICK, 4, ['bb', 'bb'], { b: T.BLACKST }); mix(T.BPLANKS, 4, [T.CSTEM]); mix(T.SPLANKS, 4, [T.WSTEM]); mix(I.GAPPLE, 2, [I.TEAR, I.APPLE, I.GOLD]); mix(I.EYE, 1, [I.BLAZEROD, I.DIAMOND]); make(T.LANTERN, 4, ['i', 'g'], { i: I.IRON, g: T.GLOW });
make(T.ENDBRICK, 4, ['ss', 'ss'], { s: T.ENDSTONE }); make(T.VIOLET, 4, ['fe', 'ef'], { f: I.FRUIT, e: T.ENDBRICK }); make(T.VPILLAR, 2, ['v', 'v'], { v: T.VIOLET }); make(T.ROD, 4, ['t', 'f'], { t: T.TORCH, f: I.FRUIT }); make(T.VGLASS, 4, ['gfg', 'g g'], { g: T.GLASS, f: I.FRUIT }); make(I.ROCKET, 3, ['f', 'c', 's'], { f: I.FEATHER, c: I.COAL, s: I.STRING }); make(I.ELYTRA, 1, ['lel'], { l: I.LEATHER, e: I.ELYTRA });
for (const [b, m] of [[T.NETHB, I.NINGOT], [T.HAY, I.WHEATI], [T.IRONB, I.IRON], [T.GOLDB, I.GOLD], [T.DIAB, I.DIAMOND], [T.COALB, I.COAL]]) { make(b, 1, ['mmm', 'mmm', 'mmm'], { m }); mix(m, 9, [b]); }
RC.forEach(r => { r.big = r.w > 2 || r.h > 2; });
// does what lies on the grid match a recipe? grid holds 9 slots (3 × 3); the small grid uses the top left four
function match(grid) {
  let x0 = 3, y0 = 3, x1 = -1, y1 = -1, n = 0; grid.forEach((s, i) => { if (!s) return; n++; const x = i % 3, y = i / 3 | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }); if (!n) return null; const w = x1 - x0 + 1, h = y1 - y0 + 1;
  for (const r of RC) {
    if (r.loose) { if (r.loose.length !== n) continue; const left = r.loose.slice(); if (grid.every(s => { if (!s) return true; const k = left.findIndex(a => a.includes(s.id)); if (k < 0) return false; left.splice(k, 1); return true; })) return r; continue; }
    if (r.w !== w || r.h !== h) continue; for (const flip of [0, 1]) { let ok = true; for (let y = 0; y < h && ok; y++) for (let x = 0; x < w; x++) { const c = r.cells[y * w + (flip ? w - 1 - x : x)], s = grid[(y0 + y) * 3 + x0 + x]; if (c ? !s || !c.includes(s.id) : s) { ok = false; break; } } if (ok) return r; }
  } return null;
}
// where each ingredient goes: nine entries of null or [allowed ids]
const layoutOf = r => { const g = new Array(9).fill(null); if (r.loose) r.loose.forEach((a, i) => { g[(i >> 1) * 3 + (i & 1)] = a; }); else r.cells.forEach((c, i) => { g[(i / r.w | 0) * 3 + i % r.w] = c; }); return g; };
// can this be made from what you carry? returns the exact item for each square, or null
function plan(r, inv, extra = []) { const have = {}; for (const s of [...inv, ...extra]) if (s) have[s.id] = (have[s.id] || 0) + s.n; const out = layoutOf(r).map(a => { if (!a) return null; const id = a.slice().sort((p, q) => (have[q] || 0) - (have[p] || 0))[0]; if (!have[id]) return -1; have[id]--; return id; }); return out.includes(-1) ? null : out; }

// ---------------------------------------------------------------------
//  Furnace
// ---------------------------------------------------------------------
const SMELT = { [I.RAW]: I.COOKED, [T.IRON_ORE]: I.IRON, [T.GOLD_ORE]: I.GOLD, [T.SAND]: T.GLASS, [T.COBBLE]: T.STONE, [I.CLAYB]: I.BRICKI, [T.LOG]: I.COAL, [T.STRUNK]: I.COAL, [T.BLOG]: I.COAL, [T.COAL_ORE]: I.COAL, [T.DIAMOND_ORE]: I.DIAMOND, [T.BRICK]: T.CRACKED, [T.DEBRIS]: I.SCRAP, [T.NRACK]: T.NBRICK, [T.NQUARTZ]: I.QUARTZ, [T.NGOLDO]: I.GOLD }, COOK = 8;
const fuel = id => id === I.COAL || id === I.MCREAM ? 64 : id === I.BLAZEROD ? 96 : id === T.COALB ? 640 : LG.includes(id) || PL.includes(id) ? 12 : id === S ? 4 : BLOCK[id] && id < 224 && BLOCK[id].tool === 'axe' ? 12 : WL.includes(id) ? 4 : ITEM[id].kind === 'tool' && ITEM[id].tier === 1 ? 8 : 0;
const newFurnace = () => ({ in: null, fuel: null, out: null, burn: 0, max: 0, cook: 0 });
// one tick; returns true when the fire goes on or off
function smelt(f, dt) {
  const was = f.burn > 0, to = f.in && SMELT[f.in.id], room = to && (!f.out || (f.out.id === to && f.out.n < maxStack(to))); if (f.burn > 0) f.burn = Math.max(0, f.burn - dt);
  if (!f.burn && room && f.fuel && fuel(f.fuel.id)) { f.burn = f.max = fuel(f.fuel.id); if (--f.fuel.n <= 0) f.fuel = null; f.dirty = true; }
  if (f.burn > 0 && room) { f.cook += dt; if (f.cook >= COOK) { f.cook = 0; if (--f.in.n <= 0) f.in = null; if (f.out) f.out.n++; else f.out = newSlot(to, 1); f.dirty = true; } } else f.cook = Math.max(0, f.cook - dt * 2); return was !== f.burn > 0;
}
return { BASE, DIRN, OPEN, PART, LIGHT3, FULL, MATS6, SOFT, digTime, drops, desc, RC, match, layoutOf, plan, SMELT, COOK, fuel, newFurnace, smelt, PLANKS: PL, LOGS: LG, WOOLS: WL, turnBox };
})();
