"use strict";
// =====================================================================
//  Creatures for 3D worlds: box models with painted skins. One model
//  unit is one pixel, the same size as a pixel on a block (1/16 block).
// =====================================================================
const MOBS3D = (() => {
const { h2, mx, C } = ART3D, SW = 256, SH = 256, im = new ImageData(SW, SH), P = {}; let ax = 0, ay = 0, rowH = 0;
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

// how each one is put together. A gives: box(M, part, x, y, z, grow, glow) in pixels, and matrices in blocks
const legs = (A, M, n, x, h, z, s) => { const w = P[n].w / 2, d = P[n].d / 2; for (const [a, b, p] of [[-1, -1, 1], [1, -1, -1], [-1, 1, -1], [1, 1, 1]]) A.box(A.mMul(M, A.mMul(A.mT(a * x / 16, h / 16, b * z / 16), A.mX(s * p))), n, -w, -h, -d); };
const headAt = (A, M, m, y, z) => A.mMul(M, A.mMul(A.mT(0, y / 16, z / 16), A.mMul(A.mY(m.hy || 0), A.mX(m.nod || 0))));
const draw = {
  pig(A, M, m, s) { A.box(M, 'pigBody', -5, 6, -8); const H = headAt(A, M, m, 12, -7); A.box(H, 'pigHead', -4, -4, -7); A.box(H, 'pigNose', -2, -3, -8); for (const e of [-1, 1]) A.box(A.mMul(H, A.mMul(A.mT(e * 3 / 16, 4 / 16, -3 / 16), A.mZ(e * -.35))), 'pigEar', -1.5, -1.5, -.5); A.box(A.mMul(M, A.mMul(A.mT(0, 12 / 16, .5), A.mX(-.6 + Math.sin(A.t * 5) * .15))), 'pigTail', -.5, 0, 0); legs(A, M, 'pigLeg', 2.9, 6, 5.5, s); },
  cow(A, M, m, s) { A.box(M, 'cowBody', -6, 12, -9); A.box(M, 'udder', -2, 11, 2); const H = headAt(A, M, m, 20, -8); A.box(H, 'cowHead', -4, -4, -6); for (const e of [-1, 1]) { A.box(A.mMul(H, A.mMul(A.mT(e * 4.2 / 16, 4 / 16, -3 / 16), A.mZ(e * -.3))), 'horn', -.5, -1, -.5); A.box(A.mMul(H, A.mMul(A.mT(e * 4 / 16, 2.4 / 16, -2 / 16), A.mZ(e * -.2))), 'cowEar', e > 0 ? 0 : -3, -1, -.5); } A.box(A.mMul(M, A.mMul(A.mT(0, 21 / 16, 9 / 16), A.mX(-.16 + Math.sin(A.t * 1.7) * .1))), 'cowTail', -.5, -8, 0); legs(A, M, 'cowLeg', 3.9, 12, 6.8, s); },
  sheep(A, M, m, s) { A.box(M, 'sheepBody', -6, 11, -8); const H = headAt(A, M, m, 19, -7); A.box(H, 'sheepHead', -3, -3, -7); A.box(H, 'sheepCap', -3.5, 1.2, -6); for (const e of [-1, 1]) A.box(A.mMul(H, A.mMul(A.mT(e * 3 / 16, 1 / 16, -3 / 16), A.mZ(e * -.5))), 'sheepEar', e > 0 ? 0 : -3, -1, -.5); legs(A, M, 'sheepLeg', 3.2, 12, 5.4, s); },
  chicken(A, M, m, s) { const flap = m.onGround ? Math.sin(A.t * 2) * .05 : .9 + Math.sin(A.t * 32) * .6; A.box(M, 'chBody', -3, 5, -4); const H = headAt(A, M, m, 9, -4), n = Math.sin(m.anim * 2) * .4 * m.gait; A.box(H, 'chHead', -2, -.5, -2 + n); A.box(H, 'chBeak', -2, 2, -4 + n); A.box(H, 'chWattle', -1, 0, -3 + n); A.box(H, 'chComb', -.5, 5.5, -2 + n); for (const e of [-1, 1]) { A.box(A.mMul(M, A.mMul(A.mT(e * 3 / 16, 10.5 / 16, 0), A.mZ(e * flap))), 'chWing', e > 0 ? 0 : -1, -4, -3); const L = A.mMul(M, A.mMul(A.mT(e * 1.5 / 16, 5 / 16, 1 / 16), A.mX(s * e))); A.box(L, 'chLeg', -.5, -5, -.5); A.box(L, 'chFoot', -1.5, -5, -2.5); } },
  settler(A, M, m, s) { A.box(M, 'seBody', -4, 12, -2); A.box(M, 'seRobe', -4.5, 4, -2.5); const H = headAt(A, M, m, 24, 0); A.box(H, 'seHead', -4, 0, -4); A.box(H, 'seBrim', -7, 6.5, -7); A.box(H, 'seHat', -4.5, 7, -4.5); for (const e of [-1, 1]) { A.box(A.mMul(M, A.mMul(A.mT(e * 6 / 16, 22 / 16, 0), A.mMul(A.mZ(e * .05), A.mX(-s * e * .7)))), 'seArm', -2, -10, -2); A.box(A.mMul(M, A.mMul(A.mT(e * 2 / 16, 6 / 16, 0), A.mX(s * e * .6))), 'seLeg', -2, -6, -2); } },
  boat(A, M, b) { A.box(M, 'btFloor', -8, 0, -13); for (const e of [-1, 1]) { A.box(M, 'btSide', e > 0 ? 8 : -10, 1, -14); A.box(A.mMul(M, A.mMul(A.mT(e * 9.4 / 16, 7 / 16, 1 / 16), A.mMul(A.mY(e * (1.2 + Math.sin(b.pad || 0) * .45)), A.mX(.42 + Math.cos(b.pad || 0) * .22)))), 'btOar', -.5, -.5, -5); A.box(A.mMul(M, A.mMul(A.mT(e * 9.4 / 16, 7 / 16, 1 / 16), A.mMul(A.mY(e * (1.2 + Math.sin(b.pad || 0) * .45)), A.mX(.42 + Math.cos(b.pad || 0) * .22)))), 'btBlade', -.5, -2.5, 10); } A.box(M, 'btEnd', -8, 1, -15); A.box(M, 'btEnd', -8, 1, 13); A.box(M, 'btSeat', -7, 3, 2); },
  grubber(A, M, m, s) { A.box(M, 'grBody', -4, 12, -2.5); const H = headAt(A, M, m, 24, 0); A.box(H, 'grHead', -4, 0, -4.5); A.box(H, 'sprout', -.5, 8, -.5); A.box(A.mMul(H, A.mMul(A.mT(0, 12 / 16, 0), A.mZ(.35 + Math.sin(A.t * 2) * .1))), 'leaf', 0, -.5, -1); for (const e of [-1, 1]) { A.box(A.mMul(M, A.mMul(A.mT(e * 6 / 16, 22 / 16, 0), A.mMul(A.mZ(e * .06 + Math.sin(A.t * 1.4 + e) * .04), A.mX(1.25 + s * .35 * e + (m.cd > .6 ? (m.cd - .6) * 2 : 0))))), 'grArm', -2, -10, -2); A.box(A.mMul(M, A.mMul(A.mT(e * 2 / 16, 12 / 16, 0), A.mX(s * e))), 'grLeg', -2, -12, -2); } },
  thornback(A, M, m, s) { A.box(M, 'thBody', -6, 4, -6); const H = headAt(A, M, m, 9, -6); A.box(H, 'thHead', -4, -3.5, -6); A.box(H, 'thNose', -1, -1, -7); for (let i = 0; i < 12; i++) { const c = i % 3 - 1, r = i / 3 | 0; A.box(A.mMul(M, A.mMul(A.mT(c * 4 / 16, 12.6 / 16, (r * 3.6 - 4) / 16), A.mMul(A.mZ(c * -.35), A.mX(-.35 - r * .12 - (m.shoot < .4 && m.seen ? .3 : 0))))), 'spike', -.5, 0, -.5); } A.box(M, 'bloom', 1, 13, -5); legs(A, M, 'thLeg', 4, 4, 4.4, s); },
  skitter(A, M, m, s) { const y = Math.sin(m.anim * 3) * .4; A.box(M, 'skBody', -6, 4 + y, -5); A.box(M, 'skHump', -4, 9 + y, -3); for (const [n, x, z, r, q] of [['crys', -2, 1, .35, -.15], ['crys', 1, 2, -.2, .2], ['crysS', 2.5, -1, -.55, 0], ['crysS', -3.5, -1.5, .6, .1]]) A.box(A.mMul(M, A.mMul(A.mT(x / 16, (10 + y) / 16, z / 16), A.mMul(A.mZ(r), A.mX(q)))), n, -1, 0, -1, 0, 1.5); for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) A.box(A.mMul(M, A.mMul(A.mT(e * 5.5 / 16, (6 + y) / 16, (i - 1) * 3.4 / 16), A.mMul(A.mY(e * (i - 1) * -.35 + Math.sin(m.anim * 1.7 + i * 2 + e) * .3 * Math.min(1, m.gait * 1.4)), A.mZ(e * -.62)))), 'skLeg', e > 0 ? 0 : -9, -1, -1); A.box(A.mMul(M, A.mMul(A.mT(e * 5 / 16, (6 + y) / 16, -5 / 16), A.mY(e * (.25 + Math.sin(A.t * 3 + e) * .08)))), 'skClaw', -2, -1.5, -5); } },
  boomcap(A, M, m, s) { const f = m.fuse, k = f > 0 && Math.sin(f * f * 16) > 0 ? 1 : 0, sw = 1 + f * .13 + (k ? .03 : 0), sq = 1 + clamp(m.vy * .02, -.12, .14), N = A.mMul(M, A.mS(sw * (2 - sq), sw * sq, sw * (2 - sq))); A.flash = k * .75; A.box(N, 'boStem', -4, 3, -4); A.box(N, 'boCap', -7, 11, -7); A.box(N, 'boTop', -5, 16, -5); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.box(A.mMul(N, A.mMul(A.mT(a * 2.6 / 16, 3 / 16, b * 2.4 / 16), A.mX(s * a * b))), 'boFoot', -2, -3, -3); A.flash = 0; },
};
return { im, SW, SH, P, draw };
})();
