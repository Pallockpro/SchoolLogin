"use strict";
// =====================================================================
//  Audio (synthesized), title scene, menus, input, main loop
// =====================================================================
let AC = null, master = null, musicBus = null, sfxBus = null, muted = false, musicT = 4;
const VOL = { sfx: 1, music: 1, voice: 1, subs: true };
try { Object.assign(VOL, JSON.parse(localStorage.getItem('chasesCrafting.vol') || '{}')); } catch (e) { }
function setVol() { if (AC) { sfxBus.gain.value = VOL.sfx; musicBus.gain.value = .9 * VOL.music; } try { localStorage.setItem('chasesCrafting.vol', JSON.stringify(VOL)); } catch (e) { } }
function duck(on) { if (AC) musicBus.gain.setTargetAtTime(.9 * VOL.music * (on ? .35 : 1), AC.currentTime, .3); }   // music steps back while Zenith talks
const lastSfx = {};
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : .55; master.connect(AC.destination); sfxBus = AC.createGain(); sfxBus.gain.value = VOL.sfx; sfxBus.connect(master);
    musicBus = AC.createGain(); musicBus.gain.value = .9 * VOL.music;
    const dl = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain();
    dl.delayTime.value = .38; fb.gain.value = .38; wet.gain.value = .35;
    musicBus.connect(master); musicBus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
  } catch (e) { AC = null; }
}
function tone(freq, dur, type = 'sine', vol = .2, slide = 0, delay = 0, dest) {
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest || sfxOut || sfxBus); o.start(t); o.stop(t + dur + .05);
}
let NOISEBUF = null;
function noise(dur, vol = .2, freq = 1000, type = 'lowpass', delay = 0, slideTo = 0, q = 1) {
  if (!NOISEBUF) { NOISEBUF = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = NOISEBUF.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + delay, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NOISEBUF; f.type = type; f.frequency.setValueAtTime(freq, t); if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxOut || sfxBus); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
}
let sfxOut = null;   // set while a faraway sound is made
// a sound d blocks away
function sfxAt(d, name, arg) { if (!AC || muted || d > 28) return; if (d < 3) { sfx(name, arg); return; } sfxOut = AC.createGain(); sfxOut.gain.value = Math.pow(1 - d / 28, 1.6); sfxOut.connect(sfxBus); try { sfx(name, arg); } finally { sfxOut = null; } }
// one short burst of filtered noise with a soft attack, used to build footsteps and block sounds
function grain(delay, dur, vol, freq, type = 'bandpass', q = 1, attack = .004) { if (!NOISEBUF) noise(.01, .0001); const t = AC.currentTime + delay, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = NOISEBUF; s.playbackRate.value = .85 + Math.random() * .3; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(sfxOut || sfxBus); s.start(t, Math.random() * 1.5); s.stop(t + dur + .02); }
// what each kind of block sounds like when you walk on it, hit it, break it or put it down. v is loudness, p pitch
const MATS = {
  grass(v, p) { for (let i = 0; i < 3; i++) grain(i * .022 + Math.random() * .012, .07, v * .55, 2600 * p + Math.random() * 1400, 'bandpass', .8, .012); grain(0, .06, v * .5, 420 * p, 'lowpass'); },
  dirt(v, p) { grain(0, .09, v * .9, 520 * p, 'lowpass', .7, .006); grain(.03, .06, v * .4, 1300 * p, 'bandpass', .8, .01); },
  stone(v, p) { grain(0, .035, v * 1.1, 2300 * p, 'bandpass', 2.2, .001); grain(.004, .09, v * .8, 380 * p, 'lowpass', 1, .002); tone(250 * p, .045, 'triangle', v * .22, .6); },
  wood(v, p) { tone(196 * p, .085, 'triangle', v * .8, .72); tone(392 * p, .04, 'sine', v * .3, .7); grain(0, .05, v * .75, 900 * p, 'bandpass', 1.4, .002); },
  sand(v, p) { grain(0, .13, v * .7, 3600 * p, 'highpass', .5, .02); grain(.03, .09, v * .5, 1500 * p, 'bandpass', .6, .02); },
  gravel(v, p) { for (let i = 0; i < 5; i++) grain(i * .018 + Math.random() * .014, .03, v * (.5 + Math.random() * .5), 1500 * p + Math.random() * 2600, 'bandpass', 2.4, .002); grain(0, .08, v * .4, 420, 'lowpass'); },
  snow(v, p) { for (let i = 0; i < 3; i++) grain(i * .035, .07, v * .55, 1150 * p + i * 260, 'bandpass', 1.6, .018); },
  cloth(v, p) { grain(0, .11, v * .9, 340 * p, 'lowpass', .6, .014); },
  glass(v, p) { tone(2100 * p, .07, 'sine', v * .28, .9); tone(3150 * p, .05, 'sine', v * .16, .92, .006); grain(0, .03, v * .5, 5200, 'highpass', .8, .001); },
  leaf(v, p) { for (let i = 0; i < 4; i++) grain(i * .016 + Math.random() * .01, .06, v * .45, 3600 * p + Math.random() * 1800, 'bandpass', .9, .008); },
  water(v, p) { grain(0, .16, v * .8, 760 * p, 'bandpass', .9, .02); tone(300 * p, .12, 'sine', v * .16, 1.7, .03); },
  metal(v, p) { tone(820 * p, .09, 'square', v * .10, .96); tone(1240 * p, .12, 'sine', v * .22, .97); grain(0, .02, v * .6, 4200, 'highpass', 1, .001); },
};
// sounds that belong to a material: true when it played
function matSfx(name, mat) {
  const m = MATS[mat] || MATS.stone, p = .92 + Math.random() * .16;
  if (name === 'step') m(.075, p); else if (name === 'land') { m(.15, p * .85); grain(0, .1, .12, 180, 'lowpass', 1, .003); } else if (name === 'dig') m(.13, p * .9); else if (name === 'place') { m(.21, p * .92); grain(.004, .05, .12, 260, 'lowpass'); }
  else if (name === 'break') { const o = sfxOut, later = (v, q, t) => setTimeout(() => { if (!AC || muted) return; sfxOut = o; m(v, q); sfxOut = null; }, t); m(.27, p * .86); later(.16, p * 1.05, 46); later(.09, p * 1.2, 95); if (mat === 'glass') for (let i = 0; i < 5; i++) tone(1700 + Math.random() * 2600, .16, 'sine', .035, .8, i * .03); } else return false; return true;
}
// Recorded sounds (see audio/CREDITS.md): in each file one clip every so many seconds, and which clips are what: [first, how
// many]. The first take of an animal is a long one, for when it is beaten. Until they are loaded, or when a browser cannot
// load them (a page opened as a file), the made-up versions below are used.
const TAPES = { 'audio/effects.mp3': [.56, { eat: [0, 7], thump: [7, 5], knock: [12, 3], ouch: [15, 4], fallS: [19, 3], fallB: [22, 3] }], 'audio/animals.mp3': [1.4, { cow: [0, 4], pig: [4, 4], sheep: [8, 3] }] };
const REC = {}, recLast = {}, recNow = {}; let recAsked = false;
function loadRecorded() {
  if (recAsked || !AC || !/^http/.test(location.protocol)) return; recAsked = true;
  for (const [file, [clip, what]] of Object.entries(TAPES)) fetch(file).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(all => {
    const d = all.getChannelData(0), sr = all.sampleRate, n = Math.round(clip * sr); for (const k in what) REC[k] = Array.from({ length: what[k][1] }, (_, i) => { let at = Math.max(0, (what[k][0] + i) * n - Math.round(.03 * sr)); const end = Math.min(d.length, at + n); while (at < end - 1 && Math.abs(d[at]) < .02) at++; at = Math.max(0, at - Math.round(.002 * sr)); const c = AC.createBuffer(1, Math.max(1, end - at), sr); c.getChannelData(0).set(d.subarray(at, end)); return c; });
  }).catch(() => { });
}
// one of the takes, never the same twice in a row, each time a little different. which: this take and no other.
// Returns what plays, so that it can be stopped.
function recorded(name, vol, rate = 1, which = -1) { const l = REC[name]; if (!l) return false; let i = which < 0 ? Math.random() * l.length | 0 : which; if (which < 0 && i === recLast[name]) i = (i + 1) % l.length; recLast[name] = i; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = l[i]; s.playbackRate.value = rate * (.94 + Math.random() * .12); g.gain.value = vol * (.9 + Math.random() * .2); s.connect(g); g.connect(sfxOut || sfxBus); s.start(); return { s, g }; }
// the voice of an animal. When it is hit again before it is done, the new cry takes over.
function animal(kind, beaten) {
  if (!REC[kind]) return false; const o = recNow[kind], n = REC[kind].length; if (o) { const t = AC.currentTime; o.g.gain.setTargetAtTime(0, t, .018); o.s.stop(t + .12); }
  let i = 0; if (!beaten) { i = 1 + (Math.random() * (n - 1) | 0); if (i === recLast[kind]) i = i % (n - 1) + 1; } const q = recNow[kind] = recorded(kind, beaten ? .62 : .56, beaten ? .90 : 1, i); q.s.onended = () => { if (recNow[kind] === q) recNow[kind] = null; }; return true;
}
function sfx(name, arg) {
  if (!AC || muted) return; loadRecorded();
  const now = AC.currentTime; if (lastSfx[name] && now - lastSfx[name] < .035) return; lastSfx[name] = now;
  try {
    if (typeof arg === 'string' && matSfx(name, arg)) return;
    if (G && !G.is3D) switch (name) {   // 2D worlds keep their own sounds
      case 'pickup': tone(620 + Math.random() * 120, .08, 'sine', .1, 1.6); return;
      case 'chest': tone(200, .14, 'triangle', .09, 1.5); noise(.12, .07, 500); return;
      case 'bow': noise(.09, .14, 2200, 'highpass'); tone(380, .12, 'triangle', .07, .5); return;
    }
    switch (name) {
      case 'dig': noise(.07, .1, 700 + Math.random() * 900); break;
      case 'step': noise(.05, .045, 420 + Math.random() * 260); break;
      case 'break': noise(.16, .2, 1100); tone(110, .08, 'square', .04, .6); break;
      case 'place': noise(.06, .16, 550); tone(170, .06, 'triangle', .09); break;
      case 'pickup': { const f = 560 + Math.random() * 380; tone(f, .07, 'sine', .11, 1.9); tone(f * 2, .04, 'sine', .03, 1.7); break; }
      case 'hit': noise(.08, .22, 750); tone(150, .1, 'square', .06, .5); break;
      case 'hitSoft': noise(.07, .14, 900); break;
      case 'hurt': tone(330, .2, 'square', .08, .55); noise(.08, .1, 900); break;
      case 'death': tone(300, .9, 'sawtooth', .1, .25); tone(200, 1.1, 'triangle', .08, .3, .1); break;
      case 'pop': tone(480, .09, 'sine', .12, 2.2); break;
      case 'explode': noise(1.2, .55, 1000, 'lowpass', 0, 70); tone(70, .8, 'sine', .25, .4); break;
      case 'boom': noise(.6, .35, 1200, 'lowpass', 0, 120); break;
      case 'craft': tone(660, .12, 'triangle', .1); tone(990, .16, 'triangle', .08, 0, .07); break;
      case 'eat': if (recorded('eat', .5)) break; for (let i = 0; i < 3; i++) noise(.06, .12, 1600, 'bandpass', i * .09); break;
      case 'chest': tone(118, .3, 'sawtooth', .022, 1.7); tone(200, .16, 'triangle', .08, 1.5); grain(0, .28, .07, 640, 'bandpass', 3, .05); break;
      case 'click': tone(880, .035, 'sine', .05); break;
      // fights in 3D worlds: a dull thump with a slap on top; a crit cracks as well
      // the End
      case 'wings': grain(0, .16, .22, 700, 'bandpass', 1.2, .02); grain(.05, .2, .12, 1700, 'bandpass', 1.4, .05); break;
      case 'soar': { const v = clamp((+arg || 0) / 36, 0, 1.2); grain(0, .62, .03 + v * .13, 380 + v * 900, 'bandpass', .8, .2); if (v > .5) grain(.05, .5, v * .05, 2400, 'bandpass', 1, .2); break; }
      case 'rocket': grain(0, 1.1, .3, 900, 'bandpass', .6, .02); grain(0, .5, .16, 3600, 'highpass', .7, .01); tone(180, .7, 'sawtooth', .04, 2.4); break;
      case 'breath': grain(0, .9, .22, 700, 'bandpass', .7, .12); grain(.05, .7, .10, 2600, 'bandpass', 1.2, .2); tone(96, .7, 'sawtooth', .04, .6); break;
      case 'blink': tone(980, .16, 'sine', .08, .35); tone(520, .22, 'triangle', .07, 2.2, .03); grain(0, .12, .07, 2400, 'bandpass', 3, .01); break;
      case 'ambEnd': { const f = [49, 55, 61.7, 73.4][Math.random() * 4 | 0]; tone(f, 6, 'sine', .07, 1.01); tone(f * 1.5, 5.5, 'sine', .035, .99, .5); if (Math.random() < .5) tone(f * 8, 2.6, 'sine', .010, .97, 1.4); grain(.4, 4.5, .022, 240, 'bandpass', .8, 1.6); break; }
      // the click at the end of the film: a switch snaps shut
      case 'clack': grain(0, .012, .95, 3400, 'bandpass', 1.6, .0005); grain(.001, .05, .5, 900, 'bandpass', 1.2, .001); tone(1750, .018, 'square', .10, .6); tone(120, .07, 'sine', .4, .5); grain(.055, .010, .55, 4600, 'bandpass', 2, .0005); grain(.056, .035, .22, 1300, 'bandpass', 1.4, .001); break;
      // glass: 0 a crack, 1 a longer one, 2 it breaks and rains down
      case 'glass': { const n = +arg || 0; if (n < 2) { for (let i = 0; i < 4 + n * 7; i++) { const t = i * (.014 + n * .012) * (1 + Math.random()); grain(t, .016, .55 - i * .03, 3800 + Math.random() * 4200, 'bandpass', 4, .0005); tone(2600 + Math.random() * 3000, .05, 'sine', .035, .9, t); } grain(0, .06, .4, 700, 'bandpass', 1.2, .001); break; }
        grain(0, .5, .9, 5200, 'highpass', .6, .001); grain(0, .22, .8, 1900, 'bandpass', .8, .001); tone(96, .4, 'sine', .4, .4); for (let i = 0; i < 26; i++) { const t = .02 + Math.pow(Math.random(), 1.6) * 1.5; tone(2200 + Math.random() * 5200, .10 + Math.random() * .2, 'sine', .055 * (1 - t / 1.9), .97, t); if (i % 2) grain(t, .03, .3 * (1 - t / 1.9), 4200 + Math.random() * 4500, 'bandpass', 5, .0005); } break; }
      // the Nether
      case 'gate': tone(92, 2.2, 'sine', .11, 1.5); tone(138, 2, 'triangle', .04, 1.8, .1); tone(276, 1.6, 'sine', .03, .6, .3); grain(0, 1.9, .10, 520, 'bandpass', 3, .5); grain(.3, 1.4, .05, 1900, 'bandpass', 4, .5); break;
      case 'strike': for (let i = 0; i < 2; i++) { grain(i * .05, .03, .3, 4600 + Math.random() * 1500, 'bandpass', 3, .001); tone(1900 + i * 500, .05, 'square', .02, .7, i * .05); } grain(.09, .32, .13, 900, 'bandpass', .7, .04); break;
      case 'fizz': grain(0, .5, .2, 4200, 'highpass', .6, .01); grain(0, .25, .09, 1500, 'bandpass', 1, .01); break;
      case 'lavapop': tone(150 + Math.random() * 70, .1, 'sine', .16, 1.9); grain(.01, .09, .12, 480, 'lowpass', 1, .006); break;
      case 'crackle': for (let i = 0; i < 4; i++) grain(i * .05 + Math.random() * .04, .02, .13, 1700 + Math.random() * 2600, 'bandpass', 3, .001); grain(0, .3, .05, 500, 'lowpass', .7, .08); break;
      case 'spit': grain(0, .42, .3, 760, 'bandpass', .7, .015); grain(0, .2, .14, 2600, 'bandpass', 1, .01); tone(210, .3, 'sawtooth', .035, .4); break;
      case 'squish': tone(130 + Math.random() * 40, .13, 'sine', .16, .5); grain(0, .11, .2, 460, 'lowpass', 1, .012); grain(.03, .07, .1, 1200, 'bandpass', 2.5, .01); break;
      case 'ambNether': { const f = [41, 46, 52][Math.random() * 3 | 0]; tone(f, 5.5, 'sine', .09, .9); tone(f * 2.02, 4.6, 'triangle', .018, .86, .6); grain(.2, 4.6, .03, 170 + Math.random() * 120, 'bandpass', 1.4, 1.8); if (Math.random() < .35) tone(f * 7, 1.9, 'sine', .010, .7, 1.2); break; }
      case 'ambLava': grain(0, 2.6, .05, 210, 'lowpass', 1, .9); for (let i = 0; i < 3; i++) tone(120 + Math.random() * 80, .12, 'sine', .05, 1.8, .4 + i * .5 + Math.random() * .3); break;
      case 'thump': if (recorded('thump', .62)) break; tone(168, .085, 'sine', .34, .4); grain(0, .055, .36, 620, 'lowpass', .8, .001); grain(.003, .03, .26, 1750 + Math.random() * 500, 'bandpass', 1.1, .001); break;
      case 'knock': if (recorded('knock', .7)) { grain(.02, .16, .07, 900, 'bandpass', .7, .03); break; } tone(132, .13, 'sine', .4, .36); grain(0, .08, .4, 480, 'lowpass', .8, .001); grain(.004, .045, .28, 1300, 'bandpass', .9, .001); grain(.02, .16, .09, 900, 'bandpass', .7, .03); break;
      case 'weak': grain(0, .04, .16, 700, 'lowpass', .8, .002); tone(140, .05, 'sine', .1, .6); break;
      case 'crit': for (let i = 0; i < 4; i++) grain(i * .013 + Math.random() * .005, .032, .34 - i * .05, 2300 + Math.random() * 2300, 'bandpass', 2.6, .001); tone(720, .07, 'triangle', .12, .3); tone(196, .1, 'sine', .22, .42, .004); grain(.05, .12, .07, 5200, 'highpass', .7, .01); break;
      case 'ouch': if (recorded('ouch', .62)) break; tone(205, .1, 'sine', .3, .42); grain(0, .05, .34, 760, 'lowpass', .8, .001); for (let i = 0; i < 2; i++) grain(.006 + i * .021, .026, .26, 1350 + Math.random() * 700, 'bandpass', 3, .001); break;
      case 'fallS': if (recorded('fallS', .62)) break; tone(128, .09, 'sine', .3, .45); grain(0, .07, .36, 420, 'lowpass', .8, .002); grain(.012, .026, .24, 1500 + Math.random() * 300, 'bandpass', 3.2, .001); break;
      case 'fallB': if (recorded('fallB', .8)) break; tone(98, .2, 'sine', .46, .36); grain(0, .14, .5, 300, 'lowpass', .8, .002); for (let i = 0; i < 5; i++) grain(.008 + i * .017 + Math.random() * .008, .028, .34 - i * .04, 900 + Math.random() * 1500, 'bandpass', 3.4, .001); break;
      // what creatures say when they are hurt (arg: kind) and when they are beaten (kind + '!')
      case 'cry': { const k = String(arg).replace('!', ''), d = String(arg).endsWith('!'), p = (d ? .78 : 1) * (.93 + Math.random() * .14), l = d ? 1.7 : 1; if (animal(k, d)) break;
        if (k === 'pig') { tone(410 * p, .1 * l, 'sawtooth', .055, .62); tone(620 * p, .07 * l, 'triangle', .07, .55, .02); grain(.01, .09 * l, .07, 1100, 'bandpass', 3, .01); tone(300 * p, .09 * l, 'sawtooth', .04, 1.35, .1); }
        else if (k === 'cow') { tone(172 * p, .34 * l, 'sawtooth', .06, .66); tone(174 * p, .36 * l, 'triangle', .12, .64); grain(.02, .25 * l, .035, 520, 'bandpass', 2, .06); }
        else if (k === 'sheep') for (let i = 0; i < (d ? 9 : 6); i++) { tone((i % 2 ? 372 : 338) * p, .055, 'sawtooth', .05 - i * .004, .97, i * .046); tone((i % 2 ? 744 : 676) * p, .05, 'triangle', .025, .97, i * .046); }
        else if (k === 'chicken') { tone(880 * p, .055, 'square', .03, 1.5); tone(1280 * p, .08 * l, 'triangle', .07, .6, .05); tone(1120 * p, .07 * l, 'square', .022, .7, .13); }
        else if (k === 'settler') { tone(212 * p, .13 * l, 'triangle', .13, .78); tone(208 * p, .13 * l, 'sawtooth', .025, .78); }
        else if (k === 'skitter') { grain(0, .13 * l, .15, 3600 * p, 'bandpass', 1.4, .008); grain(.05, .1 * l, .1, 5400 * p, 'highpass', .8, .01); tone(1500 * p, .06, 'square', .014, .5); }
        else if (k === 'thornback') { for (let i = 0; i < 5; i++) grain(i * .026, .022, .2, 1900 + Math.random() * 900, 'bandpass', 5, .001); tone(236 * p, .16 * l, 'sawtooth', .04, .55); }
        else if (k === 'boomcap') { grain(0, .16 * l, .17, 900 * p, 'bandpass', .9, .02); tone(300 * p, .15 * l, 'triangle', .1, .5); }
        else if (k === 'zpig') { tone(238 * p, .16 * l, 'sawtooth', .055, .6); tone(356 * p, .10 * l, 'square', .018, .55, .03); grain(.01, .2 * l, .09, 760, 'bandpass', 4, .02); grain(.08, .14 * l, .06, 1500, 'bandpass', 3, .03); }
        else if (k === 'ashen') { for (let i = 0; i < (d ? 7 : 4); i++) { grain(i * .036 + Math.random() * .01, .03, .22, 1300 + Math.random() * 1500, 'bandpass', 6, .001); tone((760 + Math.random() * 420) * p, .035, 'triangle', .05, .7, i * .036); } }
        else if (k === 'blaze') { tone(520 * p, .22 * l, 'sawtooth', .03, .55); tone(1240 * p, .16 * l, 'triangle', .05, .8); grain(0, .34 * l, .16, 1900, 'bandpass', 1.2, .02); grain(.05, .3 * l, .08, 4200, 'highpass', .8, .04); }
        else if (k === 'ghast') { tone(640 * p, .7 * l, 'sine', .11, d ? .4 : 1.35); tone(655 * p, .66 * l, 'triangle', .05, d ? .42 : 1.3, .03); tone(960 * p, .4 * l, 'sine', .035, .7, .16); grain(0, .6 * l, .035, 1300, 'bandpass', 5, .15); }
        else if (k === 'magma' || k === 'magmini') { const q = k === 'magma' ? 1 : 1.6; tone(140 * p * q, .16 * l, 'sine', .2, .5); grain(0, .14 * l, .24, 520 * q, 'lowpass', 1, .008); grain(.04, .09, .12, 1300 * q, 'bandpass', 2.5, .01); }
        else if (k === 'dragon') { tone(74 * p, .5 * l, 'sawtooth', .13, .6); tone(111 * p, .42 * l, 'square', .04, .55, .02); grain(0, .4 * l, .26, 520, 'bandpass', 1.1, .03); grain(.04, .3 * l, .12, 1700, 'bandpass', 2.2, .04); }
        else if (k === 'crystal') { for (let i = 0; i < 5; i++) { tone(1400 + Math.random() * 2200, .22, 'sine', .04, .8, i * .02); grain(i * .016, .05, .12, 3500 + Math.random() * 3500, 'bandpass', 4, .001); } }
        else if (k === 'ender') { for (let i = 0; i < 4; i++) tone((d ? 300 : 210) * p * (1 + (i & 1) * .22), .1 * l, 'triangle', .09, d ? 1.25 : .7, i * .075); grain(0, .3 * l, .05, 900, 'bandpass', 6, .05); if (d) tone(620 * p, .5, 'sawtooth', .025, .45, .05); }
        else { tone(112 * p, .28 * l, 'sawtooth', .07, .66); tone(84 * p, .3 * l, 'square', .025, .7); grain(0, .22 * l, .06, 420, 'bandpass', 1.6, .03); } break; }
      case 'press': grain(0, .03, .16, 1500, 'bandpass', 1.6, .001); tone(210, .05, 'triangle', .07, .7); break;
      case 'no': tone(170, .09, 'triangle', .07, .8); break;
      case 'whoosh': grain(0, .15, .05, 900, 'bandpass', .8, .05); break;
      case 'gulp': tone(150, .1, 'sine', .16, 1.9); tone(118, .13, 'sine', .15, 1.6, .09); grain(.02, .09, .05, 420, 'bandpass', 2, .02); break;
      case 'door': tone(arg ? 150 : 128, .13, 'triangle', .11, arg ? 1.35 : .72); grain(0, .1, .12, 700, 'bandpass', 2.4, .01); grain(.09, .05, .2, arg ? 420 : 300, 'lowpass', 1, .002); break;
      case 'goal': [659, 831, 988, 1319].forEach((f, i) => { tone(f, .55, 'triangle', .07, 0, i * .075); tone(f * 2, .4, 'sine', .025, 0, i * .075); }); break;
      case 'mobDie': tone(210, .3, 'sawtooth', .05, .45); grain(0, .2, .16, 520, 'bandpass', 1.2, .01); break;
      case 'splash': grain(0, .35, .3, 1100, 'bandpass', .6, .01); grain(.08, .4, .16, 2600, 'bandpass', .7, .05); tone(190, .2, 'sine', .07, 1.8, .05); break;
      case 'ambWind': grain(0, 4.5, .028, 420, 'bandpass', .9, 1.8); break;
      case 'ambBird': { const b = 2300 + Math.random() * 1400; for (let i = 0, n = 2 + Math.random() * 3 | 0; i < n; i++) tone(b * (1 + (Math.random() - .5) * .18), .09, 'sine', .016, 1.25, i * .13); break; }
      case 'ambCricket': for (let i = 0; i < 5; i++) tone(4300, .028, 'sine', .010, 1, i * .055); break;
      case 'ambDrip': tone(1250 + Math.random() * 500, .12, 'sine', .03, 1.9); tone(760, .16, 'sine', .014, 1.5, .09); break;
      case 'ambCave': tone(68 + Math.random() * 18, 4.2, 'sine', .075, .82); tone(101, 3.4, 'triangle', .022, .78, .5); break;
      case 'equip': noise(.12, .12, 2600, 'bandpass'); tone(620, .08, 'triangle', .06); break;
      case 'portal': tone(160, 1.8, 'sine', .14, 4); tone(240, 1.8, 'triangle', .06, 3); noise(1.5, .08, 400, 'bandpass', 0, 3200, 2); break;
      case 'eye': tone(880, .35, 'sine', .09); tone(1320, .5, 'sine', .07, 0, .12); tone(1760, .5, 'sine', .04, 0, .24); break;
      case 'roar': noise(1.6, .32, 420, 'lowpass', 0, 140); tone(92, 1.4, 'sawtooth', .1, .55); tone(61, 1.4, 'square', .05, .7); break;
      case 'dragonHurt': tone(170, .28, 'sawtooth', .08, .6); noise(.2, .13, 650); break;
      case 'fireball': noise(.5, .13, 600, 'bandpass', 0, 1600, 2); tone(220, .4, 'sine', .05, 2); break;
      case 'breath': noise(1.4, .12, 800, 'bandpass', 0, 400, 1.5); break;
      case 'bow': { const v = typeof arg === 'number' ? .5 + arg * .6 : 1; grain(0, .16, .16 * v, 1900, 'bandpass', .7, .004); tone(330 * (1.2 - v * .2), .14, 'triangle', .09 * v, .45); tone(82, .1, 'sine', .1 * v, .7); break; }
      case 'draw': noise(.35, .05, 1200, 'bandpass', 0, 2600, 3); break;
      case 'thunk': noise(.05, .1, 500); break;
      case 'fuse': noise(1.5, .1, 3200, 'highpass'); break;
      case 'villager': tone(230, .12, 'triangle', .1, 1.3); tone(190, .16, 'triangle', .09, .8, .12); break;
      case 'village': [523, 659, 784].forEach((f, i) => tone(f, .5, 'sine', .06, 0, i * .12, musicBus)); break;
      case 'night': tone(220, 1.4, 'sine', .07, 0, 0, musicBus); tone(165, 1.8, 'sine', .06, 0, .35, musicBus); break;
      case 'victory': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .9, 'triangle', .09, 0, i * .13, musicBus)); break;
    }
  } catch (e) { }
}
function musicTick(dt) {
  if (!AC || muted) return;
  musicT -= dt; if (musicT > 0) return;
  musicT = 6 + Math.random() * 9;
  const end = G && G.world && G.world.kind === 'end', night = G && G.isNight;
  const scale = end ? [110, 130.8, 146.8, 164.8, 196, 220] : night ? [220, 261.6, 293.7, 329.6, 392, 440] : [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
  const n = 3 + (Math.random() * 3 | 0); let idx = Math.random() * scale.length | 0;
  for (let i = 0; i < n; i++) {
    idx = clamp(idx + ((Math.random() * 5 | 0) - 2), 0, scale.length - 1);
    const f = scale[idx] * (end ? 1 : 1), d = i * (.45 + Math.random() * .2);
    tone(f, 2.2, 'sine', .045, 0, d, musicBus); tone(f * 2, 1.2, 'triangle', .012, 0, d, musicBus);
  }
}
function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : .55; $('muteBtn').textContent = muted ? '🔇' : '🔊'; $('btnSound').textContent = muted ? 'Sound: Off' : 'Sound: On'; if (muted) VOICE3.hush(); }

// ---------------------------------------------------------------------
//  Title scene
// ---------------------------------------------------------------------
let TITLE = null;
const SPLASHES = ['Now in 2D and 3D!', 'Punch trees!', 'Mind the Boomcaps!', '100% blocky!', 'Shoot the crystals!', 'Different every time!', 'Torches = safety!', 'Day and night!', 'Clean pixels!', 'Now with sunbeams!', 'Zenith says hi!', 'Knock before entering!', 'Beat the dragon!', 'Mind the lava!', 'Hit it back!', 'Into the Nether!', 'Take wing!', 'Never dig straight down!'];
function makeTitle() {
  const w = genOverworld((Math.random() * 1e9) | 0, { w: 720 });
  TITLE = { world: w, cam: { x: 60, y: 30 }, time: .12, daylight: 1, mobs: [], drops: [], proj: [], parts: [], clouds: [], toasts: [], player: null, crystals: null, dragon: null, shake: 0, isTitle: true };
  for (const s of w.spawns) { const m = new Mob(s.t, s.x, s.y - (MOB[s.t].h - 1)); m.y = w.topSolid(Math.floor(s.x)) - m.h; TITLE.mobs.push(m); }
}
function enterTitle() {
  closeInventory(true); VOICE3.hush();
  if (GAME3D) GAME3D.title();   // a real 3D world turning slowly behind the menu
  else { if (!TITLE) makeTitle(); G = TITLE; chunks.reset(G.world, VIEW.P); STATE = 'title'; }
  hideAll(); $('titleScreen').classList.add('show');
  $('splash').textContent = SPLASHES[Math.random() * SPLASHES.length | 0];
  const b = loadBest(); $('bestTime').textContent = b ? `★ Best 2D time: ${fmtTime(b.total)}` : '';
}
function updateTitle(dt) {
  if (G && G.is3D) { GAME3D.titleTick(dt); return; }
  const S = TITLE; if (!S) return;
  S.time = (S.time + dt / 70) % 1; S.daylight = dayCurve(S.time);
  S.cam.x += dt * 3.2; if (S.cam.x > S.world.w - VIEW.tw - 50) S.cam.x = 50;
  let sum = 0, n = 0; for (let x = Math.floor(S.cam.x); x < S.cam.x + VIEW.tw; x += 2) { sum += S.world.surf[clamp(x, 0, S.world.w - 1)]; n++; }
  const ty = sum / n - VIEW.th * .66; S.cam.y = lerp(S.cam.y, ty, Math.min(1, dt * .9));
}

// ---------------------------------------------------------------------
//  Screens
// ---------------------------------------------------------------------
function hideAll() { for (const id of ['account', 'skin', 'multi', 'titleScreen', 'worlds', 'settings', 'howTo', 'pause', 'gameOver', 'victory', 'goals3', 'intro', 'finale', 'binds']) $(id).classList.remove('show'); }
function loadBest() { try { return JSON.parse(localStorage.getItem('chasesCrafting.best') || 'null'); } catch (e) { return null; } }
function saveBest(b) { try { localStorage.setItem('chasesCrafting.best', JSON.stringify(b)); } catch (e) { } }
const CAUSES = { 'a Creeper': 'Blown up by a Creeper', 'a long fall': 'Fell from a high place', 'the Void': 'Fell into the void', 'starvation': 'Starved to death', 'a Cactus': 'Poked to death by a cactus', 'the deep water': 'Ran out of air underwater', 'a Boomcap': 'Blown up by a Boomcap', 'your own command': 'Typed /kill', 'Dragon breath': 'Engulfed by dragon breath', 'an exploding crystal': 'Caught in a crystal explosion' };
function statBox(v, l) { return `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`; }
function showGameOver() {
  if (STATE !== 'dead') return;
  $('deathCause').textContent = CAUSES[G.deathCause] || ('Slain by ' + G.deathCause);
  const total = G.toEnd !== null ? G.toEnd + G.bossRun : G.run;
  $('deathStats').textContent = `${G.dim === 'end' ? 'The End' : 'Day ' + G.dayCount}  ·  ${fmtTime(total)}  ·  ${G.stats.kills} beaten  ·  ${G.stats.mined} blocks mined`;
  $('gameOver').classList.add('show');
}
function showVictory() {
  hideAll(); $('victory').classList.add('show');
  const toEnd = G.toEnd, boss = G.bossDone || G.bossRun, total = toEnd + boss;
  const best = loadBest(); const isBest = !best || total < best.total;
  if (isBest) saveBest({ total, toEnd });
  $('vStats').innerHTML = (isBest ? '<div class="newBest">★ New best time! ★</div>' : `<div style="color:#c4b5fd;margin-bottom:12px">Best: ${fmtTime(best.total)}</div>`) +
    `<div class="statCard">${statBox(fmtTime(toEnd), 'Reached the End')}${statBox(fmtTime(boss), 'Boss fight')}${statBox('<span style="color:#fde68a">' + fmtTime(total) + '</span>', 'Total time')}${statBox(G.stats.kills, 'Mobs defeated')}${statBox(G.stats.mined, 'Blocks mined')}${statBox(G.dayCount, 'Days')}</div>`;
  for (const id of ['vTitle', 'vSub', 'vStats', 'vBtns']) { $(id).classList.remove('reveal'); $(id).style.opacity = 0; }
  [[300, 'vTitle'], [1300, 'vSub'], [2100, 'vStats'], [2900, 'vBtns']].forEach(([t, id]) => setTimeout(() => $(id).classList.add('reveal'), t));
  startFX();
}

// ---------------------------------------------------------------------
//  Victory animation (warp starfield + fireworks)
// ---------------------------------------------------------------------
let FX = null;
function startFX() {
  const cv = $('fx'); cv.width = innerWidth * VIEW.dpr; cv.height = innerHeight * VIEW.dpr;
  FX = { cv, c: cv.getContext('2d'), t: 0, stars: Array.from({ length: 420 }, () => ({ x: (Math.random() - .5) * 2, y: (Math.random() - .5) * 2, z: Math.random() })), rockets: [], sparks: [], next: .8 };
}
const FWC = ['#fde047', '#f472b6', '#a78bfa', '#5eead4', '#fb923c', '#60a5fa', '#4ade80', '#ffffff'];
function drawFX(dt) {
  if (!FX) return; const { c, cv } = FX, W = cv.width, H = cv.height, d = VIEW.dpr; FX.t += dt;
  c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(5,3,13,.32)'; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H * 1.1, 0, W / 2, H * 1.1, H); g.addColorStop(0, 'rgba(126,34,206,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const speed = .08 + 2.2 * Math.exp(-FX.t * .9);
  c.globalCompositeOperation = 'lighter';
  for (const s of FX.stars) {
    const pz = s.z; s.z -= dt * speed; if (s.z <= .02) { s.z = 1; s.x = (Math.random() - .5) * 2; s.y = (Math.random() - .5) * 2; continue; }
    const sx = W / 2 + s.x / s.z * W * .3, sy = H / 2 + s.y / s.z * W * .3, px = W / 2 + s.x / pz * W * .3, py = H / 2 + s.y / pz * W * .3;
    c.strokeStyle = `rgba(230,220,255,${Math.min(1, (1 - s.z) * 1.4)})`; c.lineWidth = (1 - s.z) * 2.4 * d; c.beginPath(); c.moveTo(px, py); c.lineTo(sx, sy); c.stroke();
  }
  FX.next -= dt;
  if (FX.next <= 0 && FX.t > 1.2) { FX.next = .35 + Math.random() * .6; FX.rockets.push({ x: W * (.15 + Math.random() * .7), y: H, vx: (Math.random() - .5) * 60 * d, vy: -(H * (.9 + Math.random() * .4)), col: FWC[Math.random() * FWC.length | 0], fuse: .7 + Math.random() * .5 }); }
  for (const r of FX.rockets) {
    r.fuse -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += H * .9 * dt;
    c.fillStyle = '#fff7d6'; c.beginPath(); c.arc(r.x, r.y, 2.2 * d, 0, TAU); c.fill();
    if (r.fuse <= 0) {
      r.dead = true; const n = 70, col2 = FWC[Math.random() * FWC.length | 0];
      for (let i = 0; i < n; i++) { const a = i / n * TAU, sp = (120 + Math.random() * 160) * d; FX.sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.4 + Math.random() * .6, col: i % 3 ? r.col : col2 }); }
      if (AC && !muted && Math.random() < .7) { noise(.5, .18, 900, 'lowpass', 0, 150); }
    }
  }
  FX.rockets = FX.rockets.filter(r => !r.dead);
  for (const s of FX.sparks) {
    s.life -= dt; s.vx *= 1 - dt * 1.6; s.vy = s.vy * (1 - dt * 1.6) + 90 * d * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    c.globalAlpha = Math.max(0, Math.min(1, s.life)); c.fillStyle = s.col; c.beginPath(); c.arc(s.x, s.y, 2.2 * d, 0, TAU); c.fill();
  }
  c.globalAlpha = 1; FX.sparks = FX.sparks.filter(s => s.life > 0);
}
