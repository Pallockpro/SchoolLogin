"use strict";
// =====================================================================
//  Creatures for 3D worlds: box models with painted skins. One model
//  unit is one pixel, the same size as a pixel on a block (1/16 block).
// =====================================================================
const MOBS3D = (() => {
const { h2, mx, C } = ART3D, SW = 256, SH = 512, im = new ImageData(SW, SH), P = {}; let ax = 0, ay = 0, rowH = 0;
const k3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k], pick = (p, t) => C(p[clamp(Math.floor(t * p.length), 0, p.length - 1)]);
// reserve room for a w × h × d box and paint its six sides. Faces: 0 right, 1 left, 2 top, 3 bottom, 4 back, 5 front. q counts back from the front edge.
function part(name, w, h, d, fn) {
  const W = 2 * (w + d), H = h + d; if (ax + W > SW) { ax = 0; ay += rowH; rowH = 0; } const a = ax, b = ay; ax += W; rowH = Math.max(rowH, H); if (ay + rowH > SH) throw new Error('creature sheet is full at ' + name);
  const R = [[a, b + d, d, h], [a + d + w, b + d, d, h], [a + d, b, w, d], [a + d + w, b, w, d], [a + 2 * d + w, b + d, w, h], [a + d, b + d, w, h]]; P[name] = { R, w, h, d };
  R.forEach(([X, Y, w1, h1], f) => { for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) { let c = fn(f, x, y, f === 0 ? w1 - 1 - x : x, w1, h1); if (!c) continue; if (typeof c === 'string') c = C(c); const i = ((Y + y) * SW + X + x) * 4, n = 1 + (h2(X + x, Y + y, 500) - .5) * .06; for (let k = 0; k < 3; k++) im.data[i + k] = c[k] * n; im.data[i + 3] = 255; } });
}
const pic = (rows, pal) => (x, y) => { const k = rows[y] && rows[y][x]; return k && pal[k] || null; };
const mottle = (p, s, big = 3) => (f, x, y) => pick(p, h2((x + f * 5) / big | 0, y / big | 0, s) * .5 + h2(x + f * 9, y, s + 1) * .5);

// ---- pig
{
  const pk = mottle(['#d98d86', '#e39b94', '#eaa8a0', '#f0b4ac'], 510), eye = pic(['........', '........', '........', 'wk....kw', '........', '........', '........', '........'], { w: '#ffffff', k: '#2a1a1c' });
  part('pigBody', 10, 8, 16, (f, x, y) => f === 3 || (f < 2 && y > 6) ? k3(pk(f, x, y), .88) : pk(f, x, y)); part('pigHead', 8, 8, 8, (f, x, y) => (f === 5 && eye(x, y)) || pk(f, x, y)); part('pigNose', 4, 3, 1, (f, x, y) => f === 5 && y === 1 && (x === 0 || x === 3) ? '#8a4844' : f === 5 ? '#f3bdb4' : '#dc9089');
  part('pigEar', 3, 3, 1, (f, x, y) => y === 2 ? '#c97a74' : pk(f, x, y)); part('pigLeg', 4, 6, 4, (f, x, y) => f === 3 || y > 4 ? '#8b5a50' : pk(f, x, y)); part('pigTail', 1, 1, 3, () => '#d98d86');
}
// ---- cow
{
  const hide = mottle(['#4f3626', '#5a3e2c', '#654733', '#6f5039'], 520), cream = mottle(['#ddd3c2', '#e8e0d1', '#f2ecdf'], 522), spot = (f, x, y) => h2((x + f * 7) / 5 | 0, y / 4 | 0, 524) > .66;
  part('cowBody', 12, 10, 18, (f, x, y) => spot(f, x, y) ? cream(f, x, y) : f === 3 ? cream(f, x, y) : hide(f, x, y)); const F = pic(['...cc...', '...cc...', 'wk.cc.kw', '...cc...', '..cccc..', 'pppppppp', 'pnppppnp', 'pppppppp'], { c: '#e8e0d1', w: '#ffffff', k: '#1c1412', p: '#d6b2a0', n: '#8a5f52' });
  part('cowHead', 8, 8, 6, (f, x, y) => (f === 5 && F(x, y)) || (f !== 2 && f !== 5 && y > 4 && f < 2 && x === (f === 0 ? 5 : 0) ? '#d6b2a0' : hide(f, x, y))); part('horn', 1, 3, 1, (f, x, y) => y === 0 ? '#fffbe9' : '#d9cdaf'); part('cowEar', 3, 2, 1, (f, x, y) => f === 5 && y === 1 ? '#d6b2a0' : hide(f, x, y));
  part('cowLeg', 4, 12, 4, (f, x, y) => f === 3 || y > 9 ? '#2f2520' : y > 7 ? cream(f, x, y) : hide(f, x, y)); part('udder', 4, 1, 6, () => '#e6a9a2'); part('cowTail', 1, 8, 1, (f, x, y) => y > 5 ? '#e8e0d1' : '#4f3626');
}
// ---- sheep
{
  const wool = mottle(['#d2cec4', '#dfdbd2', '#eae7e0', '#f5f3ee'], 530, 2), skin = mottle(['#3f3a45', '#48434e', '#524c58'], 532);
  part('sheepBody', 12, 10, 17, (f, x, y) => wool(f, x, y)); const F = pic(['......', '......', 'wk..kw', '......', '.nnnn.', '..nn..'], { w: '#ffffff', k: '#15121a', n: '#5f5866' });
  part('sheepHead', 6, 6, 8, (f, x, y) => (f === 5 && F(x, y)) || skin(f, x, y)); part('sheepCap', 7, 4, 7, (f, x, y) => f === 3 || (f === 5 && y > 1) ? null : wool(f, x, y)); part('sheepLeg', 4, 12, 4, (f, x, y) => f === 3 || y > 10 ? '#26222b' : y < 6 ? wool(f, x, y) : skin(f, x, y)); part('sheepEar', 3, 2, 1, () => '#48434e');
}
// ---- chicken
{
  const f0 = mottle(['#d9d6cc', '#e8e5dc', '#f4f2ea', '#fdfcf7'], 535, 2); part('chBody', 6, 6, 8, (f, x, y) => f0(f, x, y)); part('chHead', 4, 6, 3, (f, x, y) => (f === 5 || f < 2) && y === 2 && (f === 5 ? x === 0 || x === 3 : x === 1) ? '#15121a' : f0(f, x, y)); part('chBeak', 4, 2, 2, (f, x, y) => y ? '#c98a1d' : '#f0b03a'); part('chWattle', 2, 2, 1, () => '#c2302a'); part('chComb', 1, 2, 3, () => '#c2302a'); part('chWing', 1, 4, 6, (f, x, y) => y === 3 ? '#c9c5b8' : f0(f, x, y)); part('chLeg', 1, 5, 1, () => '#d99a26'); part('chFoot', 3, 1, 3, (f, x, y) => f === 2 && y === 2 && x !== 1 ? null : '#d99a26');
}
// ---- boat
{
  const wd = (f, x, y) => pick(['#8a6a3f', '#a3804c', '#b08c56', '#bb9860'], (f === 2 || f === 3 ? h2(y >> 2, x >> 1, 590) : h2(x >> 3, y >> 1, 591)) * .7 + h2(x, y, 592) * .3); part('btFloor', 16, 2, 26, wd); part('btSide', 2, 6, 28, (f, x, y) => y === 0 ? '#6e4f2b' : wd(f, x, y)); part('btEnd', 16, 6, 2, (f, x, y) => y === 0 ? '#6e4f2b' : wd(f, x, y)); part('btSeat', 14, 1, 5, () => '#7a5a34'); part('btOar', 1, 1, 16, () => '#8f6a38'); part('btBlade', 1, 5, 5, wd);
}
// ---- settler: lives in villages, wears a straw hat and an apron
{
  const sk = (f, x, y) => pick(['#b9835a', '#c58f64', '#cf9a6e'], h2(x + f, y, 600)), cloth = mottle(['#3f6b63', '#47776e', '#508379'], 601, 2), apron = mottle(['#d9ccb0', '#e4d8be'], 603), straw = (f, x, y) => pick(['#b8932f', '#c9a43c', '#d9b54c'], ((x + y) & 1) * .4 + h2(x + f, y, 604) * .55), F = pic(['........', '........', '.bb..bb.', '.wk..kw.', '...nn...', '...nn...', '..mmmm..', '........'], { b: '#5a3f24', w: '#ffffff', k: '#2f4a2a', n: '#a8744c', m: '#8a4c3c' });
  part('seHead', 8, 8, 8, (f, x, y) => (f === 5 && F(x, y)) || (f !== 5 && f !== 3 && y < 5 ? pick(['#5a3f24', '#6b4b2c'], h2(x + f, y, 605)) : sk(f, x, y))); part('seBrim', 14, 1, 14, straw); part('seHat', 9, 4, 9, (f, x, y) => f < 6 && f !== 2 && y === 3 ? '#8c3524' : straw(f, x, y)); part('seBody', 8, 12, 4, (f, x, y) => f === 5 && x > 1 && x < 6 && y > 2 ? apron(f, x, y) : cloth(f, x, y)); part('seRobe', 9, 9, 5, (f, x, y) => f === 5 && x > 2 && x < 6 ? apron(f, x, y) : k3(cloth(f, x, y), y > 7 ? .8 : .92)); part('seArm', 4, 12, 4, (f, x, y) => y > 8 || f === 3 ? sk(f, x, y) : y === 8 ? '#d9ccb0' : cloth(f, x, y)); part('seLeg', 4, 6, 4, (f, x, y) => y > 3 ? '#3b2a1c' : '#5c4a3a');
}
// ---- Grubber: a shambling heap of earth with moss on its shoulders
{
  const soil = mottle(['#4e3623', '#5b4029', '#684a30', '#765638'], 540, 2), moss = mottle(['#3d6b2a', '#4a7f33', '#59923d', '#6ba64a'], 542, 2), drip = (x, f) => 2 + (h2(x, f, 544) * 3 | 0);
  const F = pic(['mmmmmmmm', 'mm.mm.mm', 'm..m..m.', '.oo..oo.', '.oY..Yo.', '........', '.kk.kkk.', '..kk.k..'], { o: '#c4701a', Y: '#ffd35a', k: '#1d1209' });
  part('grHead', 8, 8, 8, (f, x, y) => f === 2 ? moss(f, x, y) : f === 5 ? (y < drip(x, 5) - 1 && y < 3 ? moss(f, x, y) : F(x, y) || soil(f, x, y)) : f !== 3 && y < drip(x, f) ? moss(f, x, y) : soil(f, x, y)); part('grBody', 8, 12, 5, (f, x, y) => f !== 3 && y < drip(x, f + 9) - 1 ? moss(f, x, y) : f === 5 && ((x === 2 && y === 6) || (x === 5 && y === 9) || (x === 4 && y === 4)) ? '#9b9690' : soil(f, x, y));
  part('grArm', 4, 12, 4, (f, x, y) => y > 8 || f === 3 ? pick(['#6d6a68', '#7e7b78', '#908c88'], h2(x + f, y, 546)) : y < 2 ? moss(f, x, y) : soil(f, x, y)); part('grLeg', 4, 12, 4, (f, x, y) => y > 9 ? k3(soil(f, x, y), .72) : soil(f, x, y)); part('sprout', 1, 4, 1, () => '#5fa03c'); part('leaf', 4, 1, 2, (f, x) => x === 0 ? '#8fce5c' : '#6fb544');
}
// ---- Thornback: a grumpy cactus hedgehog
{
  const g = (f, x, y) => { const u = (f === 2 || f === 3 ? x : x + (f < 2 ? 1 : 0)) % 4; return pick(['#2f6b3f', '#39794a', '#458a55', '#549b62'], [.05, .55, .9, .45][u] * .8 + h2(x + f * 3, y, 550) * .2); }, sand = mottle(['#c9ad79', '#d6bc8a', '#e2ca9b'], 552);
  part('thBody', 12, 9, 14, (f, x, y) => f === 3 ? sand(f, x, y) : f === 2 && (x + y * 3) % 7 === 0 ? '#e9efd0' : g(f, x, y)); const F = pic(['bb....bb', '.bb..bb.', '.rk..kr.', '........', '...nn...', '.kkkkkk.', '..w..w..'], { b: '#6b5230', r: '#ff4f63', k: '#2a1a14', n: '#3a2420', w: '#fff8e6' });
  part('thHead', 8, 7, 6, (f, x, y) => (f === 5 && F(x, y)) || (f === 2 ? g(f, x, y) : sand(f, x, y))); part('thNose', 2, 2, 2, () => '#33211d'); part('spike', 1, 5, 1, (f, x, y) => y < 2 ? '#fffdf0' : '#d8d2a6'); part('thLeg', 3, 4, 3, (f, x, y) => y > 2 ? '#8b7446' : '#2f6b3f'); part('bloom', 3, 2, 3, (f, x, y) => f === 2 && x === 1 && y === 1 ? '#ffd75a' : '#f08fb4');
}
// ---- Skitter: a crab with a crystal back
{
  const sh = mottle(['#332963', '#3e3277', '#4a3c8b', '#58499f'], 560, 2);
  part('skBody', 12, 5, 10, (f, x, y) => f === 5 ? (y === 1 && (x === 2 || x === 9) ? '#ffe14d' : y === 2 && (x === 2 || x === 9) ? '#d99a1e' : y === 4 ? '#241c49' : sh(f, x, y)) : sh(f, x, y)); part('skHump', 8, 2, 7, (f, x, y) => k3(sh(f, x, y), 1.2)); part('skLeg', 9, 2, 2, (f, x, y) => x > 6 && f > 3 ? '#8d7fd6' : '#2c2356'); part('skClaw', 4, 3, 5, (f, x, y, q) => (f === 5 || (f < 2 && q < 2)) && y === 1 ? '#1d1639' : k3(sh(f, x, y), 1.15));
  part('crys', 2, 7, 2, (f, x, y) => y < 2 ? '#eaffff' : x === 0 ? '#9aefff' : '#4fc6ea'); part('crysS', 2, 4, 2, (f, x, y) => y < 1 ? '#eaffff' : x === 0 ? '#9aefff' : '#4fc6ea');
}
// ---- Boomcap: a hopping mushroom with a short fuse
{
  const stem = mottle(['#d2bfa0', '#dfcdb0', '#eadbc0', '#f3e7d0'], 570), cap = mottle(['#a82f22', '#ba3a2b', '#cb4635', '#d85543'], 572, 2), F = pic(['........', '........', '.kk..kk.', '.kk..kk.', '........', '..kkkk..', '.kk..kk.', '........', '........'], { k: '#2a1a16' });
  const dots = [[2, 3, 3], [9, 2, 2], [6, 8, 3], [11, 10, 2], [2, 11, 2]], dot = (x, y) => dots.some(([a, b, r]) => x >= a && x < a + r && y >= b && y < b + r);
  part('boStem', 8, 9, 8, (f, x, y) => (f === 5 && F(x, y)) || stem(f, x, y)); part('boCap', 14, 5, 14, (f, x, y) => f === 3 ? (((x + y) & 1) ? '#c9b48f' : '#e0cfae') : f === 2 ? (dot(x, y) ? '#fff3dc' : cap(f, x, y)) : y === 4 ? '#8a2418' : (x + f * 5) % 9 < 2 && y > 0 && y < 3 ? '#fff3dc' : cap(f, x, y)); part('boTop', 10, 2, 10, (f, x, y) => f === 2 && (dot(x + 2, y + 2)) ? '#fff3dc' : cap(f, x, y)); part('boFoot', 4, 3, 5, (f, x, y) => y > 1 ? '#a88f6b' : stem(f, x, y));
}

// ---- Ender Walker: tall, thin, black as the void, with crystal growing on its shoulders
{
  const v = mottle(['#0c0910', '#130e19', '#1a1322', '#241a30'], 620, 2), eye = pic(['........', '........', '........', '........', 'VVw..wVV', '........', '........', '........'], { V: '#d56bff', w: '#ffd9ff' });
  part('enHead', 8, 8, 8, (f, x, y) => (f === 5 && eye(x, y)) || v(f, x, y)); part('enBody', 8, 12, 4, (f, x, y) => f === 5 && (x === 3 || x === 4) && y > 2 && y < 10 && (y & 1) ? '#4a2a66' : v(f, x, y)); part('enArm', 2, 26, 2, (f, x, y) => y > 22 ? '#2c2038' : v(f, x, y)); part('enLeg', 2, 28, 2, v); part('enEye', 3, 1, 1, (f, x) => x === 1 ? '#ffe6ff' : '#e07bff'); part('enCry', 2, 5, 2, (f, x, y) => y < 2 ? '#f3c8ff' : x ? '#8a45c4' : '#b06be8');
}
// ---- Ender Dragon
{
  const sc = (f, x, y) => { const u = f === 2 || f === 3 ? x : x + (y >> 1 & 1) * 2, e = (u & 3) === 0 || (y & 1 && f !== 2 && f !== 3); return pick(['#0d0a12', '#16111d', '#1f1829', '#2b2138', '#382b49'], clamp(h2((x + f * 9) >> 1, y >> 1, 640) * .55 + h2(x, y + f * 7, 641) * .3 + (e ? 0 : .16), 0, .99)); }, belly = mottle(['#3a3044', '#473b53', '#554762'], 642), bone = mottle(['#8d86a0', '#a69fb8', '#c2bcd0'], 644, 2), rib = '#2b2138';
  part('drBody', 12, 11, 28, (f, x, y) => f === 3 || (f < 2 && y > 8) ? belly(f, x, y) : sc(f, x, y)); part('drFin', 1, 4, 5, (f, x, y) => y === 0 ? '#b48ad8' : '#5b4376'); part('drNeck', 6, 6, 6, (f, x, y) => f === 3 ? belly(f, x, y) : sc(f, x, y)); part('drHead', 10, 8, 10, (f, x, y) => (f < 2 && y === 3 && x > 5 && x < 9) ? '#0a0710' : sc(f, x, y)); part('drSnout', 8, 4, 8, (f, x, y) => f === 5 && y === 1 && (x === 1 || x === 6) ? '#0a0710' : f !== 2 && y === 3 ? (x & 1 ? '#efe9f7' : '#0a0710') : sc(f, x, y)); part('drJaw', 8, 2, 8, (f, x, y) => f === 2 ? '#7a2f63' : f > 3 || f < 2 ? (y === 0 && x & 1 ? '#efe9f7' : sc(f, x, y)) : belly(f, x, y));
  part('drHorn', 2, 2, 7, (f, x, y) => bone(f, x, y)); part('drEye', 1, 2, 3, (f, x, y) => y ? '#c13bff' : '#ff9dff'); part('drTail', 5, 5, 6, (f, x, y) => f === 3 ? belly(f, x, y) : sc(f, x, y)); part('drArm', 26, 3, 3, (f, x, y) => x % 9 === 0 ? '#4d3c62' : sc(f, x, y)); part('drArm2', 26, 2, 2, (f, x, y) => x % 9 === 0 ? '#4d3c62' : sc(f, x, y));
  const skin = (w, d) => (f, x, y) => { if (f < 2 || f > 3) return '#1c1526'; const k = (x % 9) / 9, edge = d - 1 - Math.round(Math.sin(k * Math.PI) * 4); if (y > edge) return null; if (x % 9 === 0) return rib; const g = .35 + .4 * h2(x >> 1, y >> 1, 650) + .25 * (y / d); return pick(['#231a30', '#2e2240', '#3b2b52', '#4a3666'], g * .95); }; part('drWebA', 26, 1, 22, skin(26, 22)); part('drWebB', 26, 1, 20, skin(26, 20));
  part('drLeg', 4, 9, 5, sc); part('drShin', 3, 7, 3, sc); part('drFoot', 5, 2, 7, (f, x, y) => f === 5 || (f === 2 && y > 4) ? '#a69fb8' : sc(f, x, y));
}
// ---- crystal on the towers of the End
{
  part('cyCore', 7, 7, 7, (f, x, y) => { const e = Math.max(Math.abs(x - 3), Math.abs(y - 3)); return e === 3 ? '#ff9df0' : (x + y) & 1 ? '#fff2ff' : '#ffc7f7'; }); part('cyCage', 13, 13, 13, (f, x, y) => { const e = x === 0 || y === 0 || x === 12 || y === 12; return e ? ((x + y) & 1 ? '#c9d6ff' : '#eef3ff') : x === y || x === 12 - y ? '#a9b8ee' : null; }); part('cyFoot', 12, 3, 12, (f, x, y) => pick(['#2a2a2e', '#4a4a50', '#6b6b72', '#8a8a92'], h2(x + f * 7, y, 660)));
}

// ---- elytra, worn on the back
part('elWing', 10, 20, 1, (f, x, y) => { const edge = 19 - Math.round(Math.abs(Math.sin((x + .5) / 10 * Math.PI * 2)) * 2) - (x > 7 ? (x - 7) * 2 : 0); if (y > edge || (y < 2 && x > 7 + y)) return null; if (f < 4) return '#5b4e7a'; if (x === 0 || (x === 4 && y > 1) || (x === 8 && y > 4)) return '#4a3f66'; if (y < 2) return '#cfc6e2'; return pick(['#7d709c', '#8d80ad', '#9e92bd', '#b1a6cd'], h2(x, y >> 1, 670) * .55 + (1 - y / 20) * .45); });

// ---- the Nether -----------------------------------------------------
// ---- Zombie Piglin: half of it is pink, the other half has seen better days
{
  const pink = mottle(['#c07a6a', '#cf8a78', '#dc9a86', '#e7ab96'], 800, 2), rot = mottle(['#4f7240', '#5d8349', '#6d9455', '#80a765'], 802, 2), cloth = mottle(['#4a3021', '#573a28', '#654430'], 804, 2), bone = mottle(['#cfc8b4', '#ded8c6', '#ebe6d8'], 806, 2), gold = mottle(['#c98a1c', '#e3a92c', '#f6c945', '#ffe27a'], 808);
  const half = (f, x, y, w) => { const u = f === 1 ? 0 : f === 0 ? w : f === 4 ? w - 1 - x : x, e = w * .5 + (h2(y >> 1, f === 5 ? 2 : 3, 810) - .5) * 3; return u > e; }, flesh = (f, x, y, w) => half(f, x, y, w) ? rot(f, x, y) : pink(f, x, y);
  const F = pic(['..........', '..........', '..........', '.bb....dd.', '.wk....kr.', '..........', '..........', '..........'], { b: '#8d5145', d: '#2c421f', w: '#ffffff', k: '#1a1210', r: '#ff5a3c' });
  part('zpHead', 10, 8, 8, (f, x, y) => { if (f === 5 && F(x, y)) return F(x, y); const u = f === 2 ? x : -1; if ((f === 2 && u > 5 && y > 1 && y < 6 && h2(x, y, 812) > .28) || (f === 0 && y < 3 && h2(x, y, 813) > .35)) return bone(f, x, y); return k3(flesh(f, x, y, 10), f === 3 ? .8 : 1); });
  part('zpSnout', 4, 4, 1, (f, x, y) => f === 5 ? (y === 2 && (x === 0 || x === 3) ? '#7a3d35' : y === 0 ? '#eab09c' : '#d58d7b') : '#b87263'); part('zpTusk', 1, 2, 1, (f, x, y) => y ? '#d8cfb6' : '#fbf6e6'); part('zpEar', 1, 5, 4, (f, x, y) => f < 2 && x > 0 && x < 3 && y > 0 && y < 4 ? '#a95f54' : pink(f, x, y)); part('zpEarR', 1, 4, 3, (f, x, y) => y === 3 && x === 1 ? '#33491f' : rot(f, x, y));
  part('zpBody', 8, 12, 4, (f, x, y) => { if (y > 8) return y === 9 ? (f === 5 && (x === 3 || x === 4) ? '#ffe27a' : '#d79a2a') : cloth(f, x, y); if (f === 5 && x > 4 && y > 2 && y < 8) return y & 1 ? '#3a1512' : bone(f, x, y); return flesh(f, x, y, 8); }); part('zpCloth', 9, 5, 5, (f, x, y) => f === 3 || f === 2 ? '#3d2719' : y > 3 && h2(x, f, 816) > .45 ? null : k3(cloth(f, x, y), 1 - y * .05));
  part('zpArm', 4, 12, 4, (f, x, y) => y > 9 || f === 3 ? '#a8695b' : y === 8 ? gold(f, x, y) : pink(f, x, y)); part('zpArmR', 4, 12, 4, (f, x, y) => y > 5 && y < 10 && h2(x + f * 4, y, 818) > .55 ? bone(f, x, y) : rot(f, x, y)); part('zpLeg', 4, 12, 4, (f, x, y) => y > 9 ? '#5a3a30' : y < 3 ? cloth(f, x, y) : pink(f, x, y)); part('zpLegR', 4, 12, 4, (f, x, y) => y > 9 ? '#2f2a22' : y < 3 ? cloth(f, x, y) : y > 4 && y < 8 && h2(x + f * 4, y, 819) > .6 ? bone(f, x, y) : rot(f, x, y));
  part('gsBlade', 1, 12, 3, (f, x, y) => f < 2 ? (x === 0 || x === 2 ? '#ffe98f' : y < 2 ? '#ffe98f' : '#f0bb3a') : '#fff3b8'); part('gsGuard', 2, 1, 6, () => '#b87a16'); part('gsGrip', 1, 4, 1, (f, x, y) => y & 1 ? '#5a3a20' : '#7a5230');
}
// ---- Ashen Guard: a burnt knight that watches over the fortress
{
  const ash = mottle(['#33333a', '#404049', '#50505a', '#62626d', '#767682'], 830, 2), rust = mottle(['#522a34', '#653642', '#7a4350'], 832, 2), hot = '#ff7a24';
  const F = pic(['aaaaaaaa', 'a......a', '........', '.kk..kk.', '.ke..ek.', '...kk...', '.kwkwkw.', '.w.w.w..'], { a: '#5a333c', k: '#070709', e: '#ffb43a', w: '#6b6b75' });
  part('asHead', 8, 8, 8, (f, x, y) => (f === 5 && F(x, y)) || (y < 2 || f === 2 ? rust(f, x, y) : ash(f, x, y))); part('asCrest', 1, 4, 9, (f, x, y) => y === 0 ? '#ff6a34' : y === 1 ? '#c9431f' : '#8a2a1a'); part('asBody', 8, 12, 4, (f, x, y) => f === 5 || f === 4 ? (y > 9 ? rust(f, x, y) : y % 3 === 1 || x === 3 || x === 4 ? ash(f, x, y) : h2(x, y, 834) > .86 ? hot : '#0b0b0d') : y % 3 === 1 || y > 9 ? ash(f, x, y) : '#0f0f12');
  part('asPad', 5, 4, 5, (f, x, y) => y === 3 ? '#8a5a2a' : rust(f, x, y)); part('asArm', 2, 13, 2, (f, x, y) => y === 6 ? '#5b5b66' : ash(f, x, y)); part('asLeg', 2, 13, 2, (f, x, y) => y === 6 ? '#5b5b66' : y > 11 ? '#141417' : ash(f, x, y)); part('asSkirt', 8, 4, 4, (f, x, y) => f === 3 ? '#1c1014' : y > 2 && (x + f) % 3 === 0 ? null : rust(f, x, y));
  part('bsBlade', 1, 17, 4, (f, x, y) => f < 2 ? (y === 0 && x !== 1 ? null : x === 0 || x === 3 ? '#6b6b75' : y > 2 && y < 15 && (y % 4 < 2) ? '#ff8a2a' : '#2c2c31') : '#4c4c54'); part('bsGuard', 2, 2, 7, (f, x, y) => y ? '#2a1418' : '#5a333c'); part('bsGrip', 1, 5, 1, () => '#3a2420');
}
// ---- Blaze: a head in a whirl of glowing rods
{
  const g = mottle(['#c9760f', '#e29a1c', '#f3b731', '#ffd152', '#ffe58a'], 840, 2), F = pic(['........', '........', 'kkk..kkk', '.wwk.kww', '........', '..kkkk..', '.k.kk.k.', '........'].map(r => r.slice(0, 8)), { k: '#6b2d06', w: '#fffdf0' });
  part('blHead', 8, 8, 8, (f, x, y) => (f === 5 && F(x, y)) || (y > 6 && f !== 2 ? '#a85a0c' : g(f, x, y))); part('blRod', 2, 8, 2, (f, x, y) => y === 0 ? '#fff3b8' : y === 7 ? '#8a3d06' : pick(['#e07b12', '#f2a324', '#ffc742', '#ffe07a'], h2(x + f * 3, y, 842) * .4 + (1 - y / 8) * .55)); part('blCore', 4, 10, 4, (f, x, y) => pick(['#5b3a2a', '#7a4a2a', '#a8621c', '#e08a24'], h2(x + f * 5, y, 844)));
}
// ---- Ghast: a huge pale jellyfish that weeps
{
  const w = (f, x, y) => { const t = h2((x + f * 7) / 3 | 0, y / 3 | 0, 850) * .5 + h2(x + f * 11, y, 851) * .35 + (f === 3 ? -.2 : (15 - y) / 15 * .2); return pick(['#c2c2c9', '#d3d3d9', '#e2e2e7', '#efeff3', '#fafafc'], clamp(t, 0, .99)); }, tear = { t: '#9aa7b4', T: '#c5d0da' };
  const A0 = pic(['................', '................', '................', '................', '................', '.kk..........kk.', '..kkk......kkk..', '...ddk....kdd...', '...t........t...', '...t........T...', '...T..kkkk..t...', '...t........t...', '............t...', '................', '................', '................'], Object.assign({ k: '#4d4d57', d: '#8b8b96' }, tear)), B0 = pic(['................', '................', '................', '.kkk........kkk.', '.krrkk....kkrrk.', '..kRrk....krRk..', '...kkk....kkk...', '...t........t...', '...t..kkkk..T...', '...T.krrrrk.t...', '...t.krRRrk.t...', '.....krRRrk.....', '.....krrrrk.....', '......kkkk......', '................', '................'], Object.assign({ k: '#3a3a44', r: '#c9241c', R: '#ff6a3c' }, tear));
  part('ghBody', 16, 16, 16, (f, x, y) => (f === 5 && A0(x, y)) || w(f, x, y)); part('ghAngry', 16, 16, 1, (f, x, y) => f === 5 ? B0(x, y) || w(f, x, y) : null); [9, 11, 8, 13, 10, 12, 9, 13, 11].forEach((h, i) => part('ghLeg' + i, 2, h, 2, (f, x, y) => k3(w(f, x + i, y), 1 - y / h * .22)));
}
// ---- Magma Cube: slices of crust with fire in between
{
  const crust = mottle(['#1f0b08', '#2d110b', '#3d1810', '#521f12'], 860, 2), F = pic(['........', '........', '.yy..yy.', '.oy..yo.', '........', '........', '........', '........'], { y: '#ffe27a', o: '#ff8a2a' });
  for (let i = 0; i < 8; i++) part('mg' + i, 8, 1, 8, (f, x, y) => { const Y = 7 - i; if (f === 5 && F(x, Y)) return F(x, Y); const s = f === 2 || f === 3 ? y : Y; return h2(x + f * 5, s, 862) > .86 ? '#e8601a' : h2(x + f * 5, s, 862) > .78 ? '#a8380f' : crust(f, x, s); }); part('mgCore', 6, 8, 6, (f, x, y) => pick(['#e0500f', '#f58420', '#ffb43a', '#ffe07a'], h2(x + f * 3, y, 864)));
}
// ---- fireball
part('fbCore', 8, 8, 8, (f, x, y) => { const d = Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)) / 4, r = h2((x + f * 5) >> 1, y >> 1, 870) * .45 + h2(x + f * 7, y, 871) * .3; return pick(['#fff6cf', '#ffd766', '#ffa733', '#e8601a', '#8f2208', '#3a1208'], clamp(d * .55 + r - .1, 0, .99)); }); part('fbHaze', 10, 10, 10, (f, x, y) => h2(x + f * 13, y, 873) > .74 ? '#ff9a3c' : null);

// how each one is put together. A gives: box(M, part, x, y, z, grow, glow) in pixels, and matrices in blocks
const legs = (A, M, n, x, h, z, s) => { const w = P[n].w / 2, d = P[n].d / 2; for (const [a, b, p] of [[-1, -1, 1], [1, -1, -1], [-1, 1, -1], [1, 1, 1]]) A.box(A.mMul(M, A.mMul(A.mT(a * x / 16, h / 16, b * z / 16), A.mX(s * p))), n, -w, -h, -d); };
const headAt = (A, M, m, y, z) => A.mMul(M, A.mMul(A.mT(0, y / 16, z / 16), A.mMul(A.mY(m.hy || 0), A.mX(m.nod || 0))));
const draw = {
  // spread: 0 folded like a cape, 1 gliding
  wings(A, M, spread, sway, sneak) { for (const e of [-1, 1]) A.box(A.mMul(M, A.mMul(A.mT(e * .6 / 16, 0, 0), A.mMul(A.mX(-lerp(.16 + sneak * .4 + Math.abs(sway), .05, spread)), A.mMul(A.mZ(e * lerp(.12, 1.32 + sway * .5, spread)), A.mY(-e * lerp(.10, 0, spread)))))), 'elWing', e > 0 ? 0 : -10, -20, 0); },
  pig(A, M, m, s) { A.box(M, 'pigBody', -5, 6, -8); const H = headAt(A, M, m, 12, -7); A.box(H, 'pigHead', -4, -4, -7); A.box(H, 'pigNose', -2, -3, -8); for (const e of [-1, 1]) A.box(A.mMul(H, A.mMul(A.mT(e * 3 / 16, 4 / 16, -3 / 16), A.mZ(e * -.35))), 'pigEar', -1.5, -1.5, -.5); A.box(A.mMul(M, A.mMul(A.mT(0, 12 / 16, .5), A.mX(-.6 + Math.sin(A.t * 5) * .15))), 'pigTail', -.5, 0, 0); legs(A, M, 'pigLeg', 2.9, 6, 5.5, s); },
  cow(A, M, m, s) { A.box(M, 'cowBody', -6, 12, -9); A.box(M, 'udder', -2, 11, 2); const H = headAt(A, M, m, 20, -8); A.box(H, 'cowHead', -4, -4, -6); for (const e of [-1, 1]) { A.box(A.mMul(H, A.mMul(A.mT(e * 4.2 / 16, 4 / 16, -3 / 16), A.mZ(e * -.3))), 'horn', -.5, -1, -.5); A.box(A.mMul(H, A.mMul(A.mT(e * 4 / 16, 2.4 / 16, -2 / 16), A.mZ(e * -.2))), 'cowEar', e > 0 ? 0 : -3, -1, -.5); } A.box(A.mMul(M, A.mMul(A.mT(0, 21 / 16, 9 / 16), A.mX(-.16 + Math.sin(A.t * 1.7) * .1))), 'cowTail', -.5, -8, 0); legs(A, M, 'cowLeg', 3.9, 12, 6.8, s); },
  sheep(A, M, m, s) { A.box(M, 'sheepBody', -6, 11, -8); const H = headAt(A, M, m, 19, -7); A.box(H, 'sheepHead', -3, -3, -7); A.box(H, 'sheepCap', -3.5, 1.2, -6); for (const e of [-1, 1]) A.box(A.mMul(H, A.mMul(A.mT(e * 3 / 16, 1 / 16, -3 / 16), A.mZ(e * -.5))), 'sheepEar', e > 0 ? 0 : -3, -1, -.5); legs(A, M, 'sheepLeg', 3.2, 12, 5.4, s); },
  chicken(A, M, m, s) { const flap = m.onGround ? Math.sin(A.t * 2) * .05 : .9 + Math.sin(A.t * 32) * .6; A.box(M, 'chBody', -3, 5, -4); const H = headAt(A, M, m, 9, -4), n = Math.sin(m.anim * 2) * .4 * m.gait; A.box(H, 'chHead', -2, -.5, -2 + n); A.box(H, 'chBeak', -2, 2, -4 + n); A.box(H, 'chWattle', -1, 0, -3 + n); A.box(H, 'chComb', -.5, 5.5, -2 + n); for (const e of [-1, 1]) { A.box(A.mMul(M, A.mMul(A.mT(e * 3 / 16, 10.5 / 16, 0), A.mZ(e * flap))), 'chWing', e > 0 ? 0 : -1, -4, -3); const L = A.mMul(M, A.mMul(A.mT(e * 1.5 / 16, 5 / 16, 1 / 16), A.mX(s * e))); A.box(L, 'chLeg', -.5, -5, -.5); A.box(L, 'chFoot', -1.5, -5, -2.5); } },
  settler(A, M, m, s) { A.box(M, 'seBody', -4, 12, -2); A.box(M, 'seRobe', -4.5, 4, -2.5); const H = headAt(A, M, m, 24, 0); A.box(H, 'seHead', -4, 0, -4); A.box(H, 'seBrim', -7, 6.5, -7); A.box(H, 'seHat', -4.5, 7, -4.5); for (const e of [-1, 1]) { A.box(A.mMul(M, A.mMul(A.mT(e * 6 / 16, 22 / 16, 0), A.mMul(A.mZ(e * .05), A.mX(-s * e * .7)))), 'seArm', -2, -10, -2); A.box(A.mMul(M, A.mMul(A.mT(e * 2 / 16, 6 / 16, 0), A.mX(s * e * .6))), 'seLeg', -2, -6, -2); } },
  boat(A, M, b) { A.box(M, 'btFloor', -8, 0, -13); for (const e of [-1, 1]) { A.box(M, 'btSide', e > 0 ? 8 : -10, 1, -14); A.box(A.mMul(M, A.mMul(A.mT(e * 9.4 / 16, 7 / 16, 1 / 16), A.mMul(A.mY(e * (1.2 + Math.sin(b.pad || 0) * .45)), A.mX(.42 + Math.cos(b.pad || 0) * .22)))), 'btOar', -.5, -.5, -5); A.box(A.mMul(M, A.mMul(A.mT(e * 9.4 / 16, 7 / 16, 1 / 16), A.mMul(A.mY(e * (1.2 + Math.sin(b.pad || 0) * .45)), A.mX(.42 + Math.cos(b.pad || 0) * .22)))), 'btBlade', -.5, -2.5, 10); } A.box(M, 'btEnd', -8, 1, -15); A.box(M, 'btEnd', -8, 1, 13); A.box(M, 'btSeat', -7, 3, 2); },
  grubber(A, M, m, s) { A.box(M, 'grBody', -4, 12, -2.5); const H = headAt(A, M, m, 24, 0); A.box(H, 'grHead', -4, 0, -4.5); A.box(H, 'sprout', -.5, 8, -.5); A.box(A.mMul(H, A.mMul(A.mT(0, 12 / 16, 0), A.mZ(.35 + Math.sin(A.t * 2) * .1))), 'leaf', 0, -.5, -1); for (const e of [-1, 1]) { A.box(A.mMul(M, A.mMul(A.mT(e * 6 / 16, 22 / 16, 0), A.mMul(A.mZ(e * .06 + Math.sin(A.t * 1.4 + e) * .04), A.mX(1.25 + s * .35 * e + (m.cd > .6 ? (m.cd - .6) * 2 : 0))))), 'grArm', -2, -10, -2); A.box(A.mMul(M, A.mMul(A.mT(e * 2 / 16, 12 / 16, 0), A.mX(s * e))), 'grLeg', -2, -12, -2); } },
  thornback(A, M, m, s) { A.box(M, 'thBody', -6, 4, -6); const H = headAt(A, M, m, 9, -6); A.box(H, 'thHead', -4, -3.5, -6); A.box(H, 'thNose', -1, -1, -7); for (let i = 0; i < 12; i++) { const c = i % 3 - 1, r = i / 3 | 0; A.box(A.mMul(M, A.mMul(A.mT(c * 4 / 16, 12.6 / 16, (r * 3.6 - 4) / 16), A.mMul(A.mZ(c * -.35), A.mX(-.35 - r * .12 - (m.shoot < .4 && m.seen ? .3 : 0))))), 'spike', -.5, 0, -.5); } A.box(M, 'bloom', 1, 13, -5); legs(A, M, 'thLeg', 4, 4, 4.4, s); },
  skitter(A, M, m, s) { const y = Math.sin(m.anim * 3) * .4; A.box(M, 'skBody', -6, 4 + y, -5); A.box(M, 'skHump', -4, 9 + y, -3); for (const [n, x, z, r, q] of [['crys', -2, 1, .35, -.15], ['crys', 1, 2, -.2, .2], ['crysS', 2.5, -1, -.55, 0], ['crysS', -3.5, -1.5, .6, .1]]) A.box(A.mMul(M, A.mMul(A.mT(x / 16, (10 + y) / 16, z / 16), A.mMul(A.mZ(r), A.mX(q)))), n, -1, 0, -1, 0, 1.5); for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) A.box(A.mMul(M, A.mMul(A.mT(e * 5.5 / 16, (6 + y) / 16, (i - 1) * 3.4 / 16), A.mMul(A.mY(e * (i - 1) * -.35 + Math.sin(m.anim * 1.7 + i * 2 + e) * .3 * Math.min(1, m.gait * 1.4)), A.mZ(e * -.62)))), 'skLeg', e > 0 ? 0 : -9, -1, -1); A.box(A.mMul(M, A.mMul(A.mT(e * 5 / 16, (6 + y) / 16, -5 / 16), A.mY(e * (.25 + Math.sin(A.t * 3 + e) * .08)))), 'skClaw', -2, -1.5, -5); } },
  ender(A, M, m, s) {
    const mad = m.seen && m.mad > 0 || m.v2 > 3.6, q = mad ? Math.sin(A.t * 50) * .02 : 0, N = A.mMul(M, A.mT(q, 0, -q)); A.box(N, 'enBody', -4, 28, -2); const H = headAt(A, N, m, 40, 0); A.box(H, 'enHead', -4, mad ? 3 : 0, -4); for (const e of [-1, 1]) { A.box(H, 'enEye', e > 0 ? 1 : -4, mad ? 6 : 3, -4.2, 0, 2.6); A.box(A.mMul(N, A.mMul(A.mT(e * 4.2 / 16, 40 / 16, 0), A.mZ(e * -.5))), 'enCry', -1, -1, -1, 0, 1.2); A.box(A.mMul(N, A.mMul(A.mT(e * 5 / 16, 39 / 16, 0), A.mMul(A.mZ(e * .05), A.mX(-s * e * .6 + (mad ? .5 : 0))))), 'enArm', -1, -25, -1); A.box(A.mMul(N, A.mMul(A.mT(e * 2 / 16, 28 / 16, 0), A.mX(s * e * .7))), 'enLeg', -1, -28, -1); } },
  crystal(A, M, m) { A.box(M, 'cyFoot', -6, 0, -6); const C = A.mMul(M, A.mT(0, 1.05 + Math.sin(A.t * 2 + m.x) * .16, 0)), r = A.t * 1.3 + m.z; A.box(A.mMul(C, A.mMul(A.mY(r), A.mX(.9))), 'cyCage', -6.5, -6.5, -6.5, 0, .25); A.box(A.mMul(C, A.mMul(A.mY(-r * 1.4), A.mZ(.9))), 'cyCage', -6.5, -6.5, -6.5, -1.4, .25); A.box(A.mMul(C, A.mMul(A.mY(r * 1.8), A.mX(.7))), 'cyCore', -3.5, -3.5, -3.5, 0, 1.7); },
  dragon(A, M, m) {
    const t = A.t + (m.nid || 0), fl = m.gait === undefined ? 1 : m.gait, fall = m.dying ? Math.min(1, m.dying / 4) : 0, S = A.mMul(M, A.mMul(A.mT(0, 1.35, 0), A.mMul(A.mX((m.nod || 0) + fall * .5), A.mMul(A.mZ(m.hy || 0), A.mS(2.3))))), bt = t * (1.3 + fl * 2.9), beat = Math.sin(bt) * (.10 + .50 * fl), late = Math.sin(bt - .9) * (.08 + .55 * fl); if (m.dying) A.flash = Math.sin(m.dying * m.dying * 9) > .4 ? .7 : 0;
    const B = A.mMul(S, A.mT(0, Math.sin(bt + 1.4) * -.05 * fl, 0)); A.box(B, 'drBody', -6, -5, -14); for (let i = 0; i < 4; i++) A.box(B, 'drFin', -.5, 6, -12 + i * 6.6);
    let N = A.mMul(B, A.mT(0, 1 / 16, -14 / 16)); for (let i = 0; i < 5; i++) { N = A.mMul(N, A.mMul(A.mY(Math.sin(t * 1.1 - i * .5) * .07), A.mX(Math.sin(t * 1.6 - i * .6) * .07 + (i < 2 ? .16 : -.13) * (1 - fl * .4)))); A.box(N, 'drNeck', -3, -3, -6); A.box(N, 'drFin', -.5, 3, -5); N = A.mMul(N, A.mT(0, 0, -5.2 / 16)); }
    const H = A.mMul(N, A.mMul(A.mY((m.hy || 0) * .3), A.mX(-(m.nod || 0) * .5 + (fl < .4 ? -.18 : 0)))), jaw = .16 + Math.max(0, Math.sin(t * 1.9)) * (fl < .4 ? .42 : .16); A.box(H, 'drHead', -5, -4, -9); A.box(H, 'drSnout', -4, -2.5, -17); A.box(A.mMul(H, A.mMul(A.mT(0, -2.6 / 16, -8.5 / 16), A.mX(-jaw))), 'drJaw', -4, -2, -8);
    for (const e of [-1, 1]) { A.box(H, 'drEye', e > 0 ? 4.3 : -5.3, 0, -7.5, 0, 6); A.box(A.mMul(H, A.mMul(A.mT(e * 3.4 / 16, 3.4 / 16, -1 / 16), A.mMul(A.mX(.5), A.mY(e * .22)))), 'drHorn', -1, -1, 0); }
    let L = A.mMul(B, A.mT(0, 1.5 / 16, 14 / 16)); for (let i = 0; i < 10; i++) { L = A.mMul(L, A.mMul(A.mY(Math.sin(t * 1.3 - i * .55) * .10 - (m.hy || 0) * .05), A.mX(Math.sin(t * 1.7 - i * .5) * .06 + (1 - fl) * (i < 3 ? .12 : -.02)))); A.box(L, 'drTail', -2.5, -2.5, 0, -i * .17); if (i % 2 === 0) A.box(L, 'drFin', -.5, 2.2 - i * .17, 1, -i * .05); L = A.mMul(L, A.mT(0, 0, 5.3 / 16)); }
    for (const e of [-1, 1]) {
      const fold = 1 - fl, W1 = A.mMul(B, A.mMul(A.mT(e * 5.6 / 16, 4.5 / 16, -8 / 16), A.mMul(A.mY(e * (-.14 - fold * .55)), A.mZ(e * (beat + .10 + fold * .55))))), at = e > 0 ? 0 : -26; A.box(W1, 'drArm', at, -1.5, -1.5); A.box(W1, 'drWebA', at, -.5, 1);
      const W2 = A.mMul(W1, A.mMul(A.mT(e * 26 / 16, 0, 0), A.mMul(A.mY(e * (.10 - fold * 1.15)), A.mZ(e * (late * .95 - .10 - fold * 1.0))))); A.box(W2, 'drArm2', at, -1, -1); A.box(W2, 'drWebB', at, -.5, .8);
      for (const [z, k] of [[-9, .8], [9, 1.1]]) { const G1 = A.mMul(B, A.mMul(A.mT(e * 5 / 16, -3.5 / 16, z / 16), A.mX(fl * .95 * k + Math.sin(bt) * .06))); A.box(G1, 'drLeg', -2, -8, -2.5); const G2 = A.mMul(G1, A.mMul(A.mT(0, -7.6 / 16, 0), A.mX(fl * .5 - (1 - fl) * .15))); A.box(G2, 'drShin', -1.5, -6.5, -1.5); A.box(A.mMul(G2, A.mMul(A.mT(0, -6.4 / 16, 0), A.mX(fl * .6))), 'drFoot', -2.5, -1.5, -5); }
    } A.flash = 0;
  },
  zpig(A, M, m, s) {
    const mad = m.mad > 0, br = Math.sin(A.t * 1.6 + (m.x | 0)) * .03; A.box(M, 'zpBody', -4, 12, -2); A.box(M, 'zpCloth', -4.5, 8, -2.5); const H = headAt(A, M, m, 24, 0); A.box(H, 'zpHead', -5, 0, -4); A.box(H, 'zpSnout', -2, 0, -5); for (const e of [-1, 1]) A.box(H, 'zpTusk', e > 0 ? 2 : -3, .6, -4.8); A.box(A.mMul(H, A.mMul(A.mT(-5 / 16, 6.4 / 16, 0), A.mZ(-.42 + Math.sin(A.t * 2.3) * .07))), 'zpEar', -1, -5, -2); A.box(A.mMul(H, A.mMul(A.mT(5 / 16, 6 / 16, 0), A.mZ(.55 + Math.sin(A.t * 2.3 + 1) * .06))), 'zpEarR', 0, -4, -1.5);
    const hit = m.cd > .6 ? (m.cd - .6) * 2.2 : 0; for (const e of [-1, 1]) { const S = A.mMul(M, A.mMul(A.mT(e * 6 / 16, 22 / 16, 0), A.mMul(A.mZ(e * (.05 + br)), A.mX(mad ? 1.35 + s * .2 * e + (e > 0 ? hit : 0) : -s * e * .7 + (e > 0 ? .22 : 0))))); A.box(S, e > 0 ? 'zpArmR' : 'zpArm', -2, -10, -2); if (e > 0) { const W = A.mMul(S, A.mMul(A.mT(0, -8.6 / 16, -1 / 16), A.mX(-1.45))); A.box(W, 'gsGrip', -.5, -2, -.5); A.box(W, 'gsGuard', -1, 2, -3); A.box(W, 'gsBlade', -.5, 3, -1.5); } A.box(A.mMul(M, A.mMul(A.mT(e * 2 / 16, 12 / 16, 0), A.mX(s * e))), e > 0 ? 'zpLegR' : 'zpLeg', -2, -12, -2); }
  },
  ashen(A, M, m, s) {
    const N = A.mMul(M, A.mS(1.18)), hunt = m.seen || m.mind > 0, hit = m.cd > .5 ? (m.cd - .5) * 2.4 : 0; A.box(N, 'asBody', -4, 12.5, -2); A.box(N, 'asSkirt', -4, 9.4, -2, .4); const H = headAt(A, N, m, 24.5, 0); A.box(H, 'asHead', -4, 0, -4); A.box(H, 'asCrest', -.5, 7.6, -4); for (const e of [-1, 1]) { const S = A.mMul(N, A.mMul(A.mT(e * 5.2 / 16, 23 / 16, 0), A.mMul(A.mZ(e * .07), A.mX(-s * e * .6 + (e > 0 ? (hunt ? .8 : .35) + hit : 0))))); A.box(S, 'asArm', -1, -12, -1); A.box(S, 'asPad', -2.5, -2.4, -2.5); if (e > 0) { const W = A.mMul(S, A.mMul(A.mT(0, -11 / 16, 0), A.mX(-1.3))); A.box(W, 'bsGrip', -.5, -3, -.5); A.box(W, 'bsGuard', -1, 2, -3.5); A.box(W, 'bsBlade', -.5, 4, -2, 0, .6); } A.box(A.mMul(N, A.mMul(A.mT(e * 2.2 / 16, 12.6 / 16, 0), A.mX(s * e))), 'asLeg', -1, -12.6, -1); }
  },
  blaze(A, M, m) {
    const t = A.t + (m.nid || 0) * 1.7, f = m.fuse > 0 ? 1 : 0, N = A.mMul(M, A.mT(0, Math.sin(t * 1.9) * .06, 0)), H = headAt(A, N, m, 22, 0); A.box(H, 'blHead', -4, -2, -4, 0, 2.4 + f * 2); A.box(N, 'blCore', -2, 8, -2, 0, .7 + f);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const a = t * [1.7, -1.3, 1.0][r] * (1 + f * .25) + i * Math.PI / 2 + r * .7, R = [9.5, 7, 4.6][r] / 16, y = [17, 9.5, 2][r] + Math.sin(t * 2.2 + i * 1.6 + r) * 1.3; A.box(A.mMul(N, A.mMul(A.mT(Math.cos(a) * R, y / 16, Math.sin(a) * R), A.mMul(A.mY(-a), A.mZ([-.10, -.16, -.3][r])))), 'blRod', -1, -4, -1, 0, 2.6 + f * 1.8); }
  },
  ghast(A, M, m) {
    const t = A.t + (m.nid || 0) * 2.1, f = m.fuse > 0 ? 1 : 0, k = f ? 1 + Math.sin(A.t * 22) * .012 + .05 : 1, N = A.mMul(M, A.mMul(A.mT(0, .35, 0), A.mMul(A.mX((m.nod || 0) * .55), A.mS(3.6 * k)))); A.box(N, 'ghBody', -8, 2, -8, 0, .3); if (f) A.box(N, 'ghAngry', -8, 2, -8.06, 0, 2.2);
    for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * 5 + (i / 3 | 0) % 2 * 1.2 - .5, z = ((i / 3 | 0) - 1) * 5, h = P['ghLeg' + i].h; A.box(A.mMul(N, A.mMul(A.mT(x / 16, 2.4 / 16, z / 16), A.mMul(A.mX(Math.sin(t * 1.5 + i * .9) * .26 + .16), A.mZ(Math.sin(t * 1.1 + i * 1.7) * .16)))), 'ghLeg' + i, -1, -h, -1); }
  },
  magma(A, M, m) {
    const d = clamp(A.t - (m.lt || A.t), 0, .1), to = m.onGround ? (m.ai < .25 && m.ai !== undefined ? -.22 : Math.sin(A.t * 3 + (m.nid || 0)) * .03) : .42; m.lt = A.t; m.st = (m.st || 0) + (to - (m.st || 0)) * Math.min(1, d * 11); const S = m.type === 'magma' ? 2.4 : 1.22, q = m.st, N = A.mMul(M, A.mS(S * (1 - q * .28), S, S * (1 - q * .28))), gap = Math.max(0, q) * 1.15, low = 1 + Math.min(0, q); A.box(A.mMul(N, A.mS(1, low * (1 + gap * .8), 1)), 'mgCore', -3, 0, -3, 0, 4); for (let i = 0; i < 8; i++) A.box(N, 'mg' + i, -4, i * (low + gap), -4, 0, i === 4 || i === 5 ? .35 : 0);
  },
  magmini(A, M, m, s) { draw.magma(A, M, m, s); },
  fball(A, M, m) { const N = A.mMul(M, A.mMul(A.mT(0, .45, 0), A.mMul(A.mY(A.t * 5), A.mX(A.t * 7)))); A.box(N, 'fbCore', -4, -4, -4, 1.6, 6); A.box(A.mMul(N, A.mY(.7)), 'fbHaze', -5, -5, -5, 1.4, 4); },
  boomcap(A, M, m, s) { const f = m.fuse, k = f > 0 && Math.sin(f * f * 16) > 0 ? 1 : 0, sw = 1 + f * .13 + (k ? .03 : 0), sq = 1 + clamp(m.vy * .02, -.12, .14), N = A.mMul(M, A.mS(sw * (2 - sq), sw * sq, sw * (2 - sq))); A.flash = k * .75; A.box(N, 'boStem', -4, 3, -4); A.box(N, 'boCap', -7, 11, -7); A.box(N, 'boTop', -5, 16, -5); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.box(A.mMul(N, A.mMul(A.mT(a * 2.6 / 16, 3 / 16, b * 2.4 / 16), A.mX(s * a * b))), 'boFoot', -2, -3, -3); A.flash = 0; },
};
return { im, SW, SH, P, draw, get used() { return ay + rowH; } };
})();
