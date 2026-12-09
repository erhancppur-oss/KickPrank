'use strict';
// =====================================================================
//  KICK PRANK: STREET FOOTBALL  —  core utilities, save, bridge, audio
// =====================================================================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const smooth = t => t * t * (3 - 2 * t);
const $ = id => document.getElementById(id);
const V3 = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0);

// ---------------------------------------------------------------- save
const Save = {
  key: 'kickprank_save_v1',
  data: null,
  defaults() {
    return { unlocked: 1, stars: {}, best: {}, skin: 'classic', skins: { classic: true }, lang: '',
      sound: true, music: true, vibe: true, seen: {}, shots: 0, hits: 0 };
  },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.key) || 'null'); } catch (e) { d = null; }
    this.data = Object.assign(this.defaults(), d || {});
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {} },
  totalStars() { let s = 0; for (const k in this.data.stars) s += this.data.stars[k]; return s; }
};
Save.load();

// ---------------------------------------------------------------- native bridge (Android wrapper)
const Bridge = {
  get has() { return !!window.Android; },
  call(fn, ...a) { try { if (window.Android && typeof window.Android[fn] === 'function') return window.Android[fn](...a); } catch (e) {} return undefined; },
  banner(on) { this.call('setBanner', !!on); document.documentElement.style.setProperty('--pb', on && this.has ? '64px' : '0px'); },
  vibrate(ms) { if (!Save.data.vibe) return; if (this.has) this.call('vibrate', ms | 0); else if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } },
  rewardedReady() { return this.has ? !!this.call('rewardedReady') : false; },
  showRewarded(cb) { if (!this.has) { cb(false); return; } this._rcb = cb; this.call('showRewarded'); },
  levelEnd(level, cb) {
    if (!this.has) { cb(); return; }
    this._lcb = cb; clearTimeout(this._lt);
    this._lt = setTimeout(() => this._done(), 25000);
    this.call('levelEnd', level | 0);
  },
  _done() { clearTimeout(this._lt); const c = this._lcb; this._lcb = null; if (c) c(); },
  privacyRequired() { return this.has ? !!this.call('privacyRequired') : false; },
  showPrivacy() { this.call('showPrivacy'); }
};
window.__onReward = ok => { const c = Bridge._rcb; Bridge._rcb = null; if (c) c(!!ok); };
window.__onLevelEndDone = () => Bridge._done();


// ---------------------------------------------------------------- audio (Web Audio synthesizer – every sound is generated)
const Sfx = {
  ctx: null, out: null, sfx: null, mus: null, noise: null, loops: {},
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = 0.9; this.out.connect(comp);
    this.sfx = c.createGain(); this.sfx.connect(this.out);
    this.mus = c.createGain(); this.mus.connect(this.out);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    this.apply();
    Music.start();
  },
  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(Save.data.sound ? 1 : 0, t, 0.02);
    this.mus.gain.setTargetAtTime(Save.data.music ? 0.28 : 0, t, 0.08);
  },
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); },
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); },
  get ok() { return !!(this.ctx && Save.data.sound && this.ctx.state === 'running'); },
  T(delay) { return this.ctx.currentTime + (delay || 0); },
  env(g, t, a, d, v) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  },
  osc(t, o) {
    const c = this.ctx, os = c.createOscillator();
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(o.f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.slide || o.dur));
    if (o.detune) os.detune.value = o.detune;
    const g = c.createGain(); this.env(g, t, o.a || 0.004, o.dur, o.vol || 0.3);
    let n = os;
    if (o.lp || o.bp || o.hp) {
      const f = c.createBiquadFilter();
      f.type = o.lp ? 'lowpass' : o.bp ? 'bandpass' : 'highpass';
      f.frequency.setValueAtTime(o.lp || o.bp || o.hp, t);
      if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + o.dur);
      f.Q.value = o.q || 1;
      n.connect(f); n = f;
    }
    n.connect(g); g.connect(o.dest || this.sfx);
    os.start(t); os.stop(t + (o.a || 0.004) + o.dur + 0.05);
    return os;
  },
  nz(t, o) {
    const c = this.ctx, s = c.createBufferSource();
    s.buffer = this.noise; s.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    f.Q.value = o.q || 0.8;
    const g = c.createGain(); this.env(g, t, o.a || 0.002, o.dur, o.vol || 0.3);
    s.connect(f); f.connect(g); g.connect(o.dest || this.sfx);
    s.start(t, Math.random() * 1.5); s.stop(t + (o.a || 0.002) + o.dur + 0.05);
  },

  // ---- game sounds ----
  kick(p = 1) {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { f: 150, f2: 48, dur: 0.16, vol: 0.75 });
    this.osc(t, { type: 'triangle', f: 420, f2: 140, dur: 0.05, vol: 0.3 });
    this.nz(t, { f: 2600, f2: 500, dur: 0.06, vol: 0.5 });
    this.nz(t + 0.02, { type: 'bandpass', f: 400, f2: 1400 + 1200 * p, q: 1.1, dur: 0.35, vol: 0.12 + 0.14 * p, a: 0.06 });
  },
  bounce(i = 1) {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { f: 140, f2: 55, dur: 0.12, vol: 0.5 * i });
    this.nz(t, { f: 1100, dur: 0.04, vol: 0.22 * i });
  },
  thud() { if (!this.ok) return; const t = this.T(); this.osc(t, { f: 110, f2: 38, dur: 0.22, vol: 0.7 }); this.nz(t, { f: 500, f2: 120, dur: 0.18, vol: 0.55 }); },
  bonk() { if (!this.ok) return; const t = this.T(); this.osc(t, { type: 'square', f: 520, f2: 180, dur: 0.16, vol: 0.18, lp: 1800 }); this.osc(t, { f: 90, f2: 50, dur: 0.15, vol: 0.5 }); this.nz(t, { type: 'bandpass', f: 1200, q: 2, dur: 0.06, vol: 0.4 }); },
  boing() { if (!this.ok) return; const c = this.ctx, t = this.T(), o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(180, t); const l = c.createOscillator(); l.frequency.value = 16; const lg = c.createGain(); lg.gain.setValueAtTime(90, t); lg.gain.exponentialRampToValueAtTime(5, t + 0.6); l.connect(lg); lg.connect(o.frequency); o.frequency.linearRampToValueAtTime(330, t + 0.6); const g = c.createGain(); this.env(g, t, 0.005, 0.6, 0.35); o.connect(g); g.connect(this.sfx); o.start(t); l.start(t); o.stop(t + 0.7); l.stop(t + 0.7); },
  clang() {
    if (!this.ok) return; const t = this.T();
    [523, 1347, 2149, 3271].forEach((f, i) => this.osc(t, { type: 'sine', f, dur: 0.7 - i * 0.12, vol: 0.16 - i * 0.025 }));
    this.nz(t, { type: 'highpass', f: 3000, dur: 0.05, vol: 0.2 });
  },
  dish() {
    if (!this.ok) return; const t = this.T();
    [311, 733, 1187, 1873, 2711].forEach((f, i) => this.osc(t, { type: 'sine', f, f2: f * 0.97, dur: 1.1 - i * 0.15, vol: 0.14 - i * 0.02 }));
    this.nz(t, { type: 'bandpass', f: 2200, q: 3, dur: 0.12, vol: 0.3 });
  },
  wood() { if (!this.ok) return; const t = this.T(); this.osc(t, { type: 'triangle', f: 210, f2: 120, dur: 0.14, vol: 0.5 }); this.nz(t, { type: 'bandpass', f: 900, q: 2, dur: 0.1, vol: 0.45 }); },
  glass() { if (!this.ok) return; const t = this.T(); this.osc(t, { type: 'sine', f: 1900, dur: 0.25, vol: 0.12 }); this.osc(t, { type: 'sine', f: 2870, dur: 0.18, vol: 0.08 }); this.nz(t, { type: 'highpass', f: 2500, dur: 0.06, vol: 0.25 }); this.osc(t, { f: 160, f2: 70, dur: 0.1, vol: 0.3 }); },
  shatter(bright = 1) {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { f: 180, f2: 60, dur: 0.15, vol: 0.4 });
    this.nz(t, { type: 'highpass', f: 1800 * bright, dur: 0.35, vol: 0.45 });
    for (let i = 0; i < 7; i++) this.nz(t + 0.03 + Math.random() * 0.25, { type: 'bandpass', f: (2500 + Math.random() * 4000) * bright, q: 6, dur: 0.06, vol: 0.25 });
  },
  crash() {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { f: 120, f2: 45, dur: 0.25, vol: 0.6 });
    for (let i = 0; i < 6; i++) { const d = i * 0.08 + Math.random() * 0.05; if (Math.random() < 0.5) [700, 1900, 2600].forEach(f => this.osc(t + d, { f: f * rand(0.8, 1.3), dur: 0.25, vol: 0.07 })); else this.nz(t + d, { f: rand(400, 1600), dur: 0.12, vol: 0.35 }); }
  },
  meow(angry) {
    if (!this.ok) return; const c = this.ctx, t = this.T();
    const o = c.createOscillator(); o.type = 'sawtooth';
    const b = angry ? 1.35 : 1;
    o.frequency.setValueAtTime(480 * b, t); o.frequency.linearRampToValueAtTime(900 * b, t + 0.14); o.frequency.linearRampToValueAtTime(520 * b, t + 0.55);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2400, t + 0.14); f.frequency.linearRampToValueAtTime(1000, t + 0.55);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55, t + 0.05);
    g.gain.setValueAtTime(0.5, t + 0.36); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.66);
    if (angry) this.nz(t + 0.55, { type: 'highpass', f: 3500, dur: 0.4, vol: 0.28, a: 0.05 });
  },
  purr() { if (!this.ok) return; const t = this.T(); for (let i = 0; i < 10; i++) this.nz(t + i * 0.06, { type: 'lowpass', f: 220, dur: 0.05, vol: 0.12 }); },
  // cartoon voice: a formant-filtered buzz that follows a pitch contour ("HEY!", "OI!", "MY MATCH!")
  voice(kind = 'hey', pitch = 1) {
    if (!this.ok) return; const c = this.ctx, t = this.T();
    const contours = { hey: [[0, 1.0], [0.08, 1.35], [0.32, 0.9]], ouch: [[0, 1.5], [0.06, 1.7], [0.3, 1.0]], angry: [[0, 0.9], [0.1, 1.25], [0.22, 1.1], [0.3, 1.3], [0.5, 0.8]], wake: [[0, 0.8], [0.15, 1.6], [0.5, 1.4]], laugh: [[0, 1.3], [0.1, 1.1], [0.15, 1.3], [0.25, 1.1], [0.3, 1.3], [0.4, 1.0]] };
    const cs = contours[kind] || contours.hey, dur = cs[cs.length - 1][0] + 0.12, f0 = 150 * pitch;
    const o = c.createOscillator(); o.type = 'sawtooth';
    cs.forEach(([d, m], i) => i ? o.frequency.linearRampToValueAtTime(f0 * m, t + d) : o.frequency.setValueAtTime(f0 * m, t));
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.03);
    if (kind === 'laugh') for (let i = 0; i < 5; i++) { g.gain.setValueAtTime(0.5, t + i * 0.09); g.gain.linearRampToValueAtTime(0.08, t + i * 0.09 + 0.06); }
    g.gain.setValueAtTime(0.45, t + dur - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 5; f1.frequency.setValueAtTime(kind === 'ouch' ? 750 : 520, t); f1.frequency.linearRampToValueAtTime(kind === 'hey' ? 700 : 900, t + dur * 0.4);
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 6; f2.frequency.setValueAtTime(kind === 'ouch' ? 1100 : 1800, t); f2.frequency.linearRampToValueAtTime(kind === 'hey' ? 2300 : 1300, t + dur * 0.4);
    const mix = c.createGain(); mix.gain.value = 1.2;
    o.connect(f1); o.connect(f2); f1.connect(mix); f2.connect(mix); mix.connect(g); g.connect(this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
    this.nz(t, { type: 'bandpass', f: 3000, q: 1, dur: 0.05, vol: 0.1 });
  },
  tvStatic() { if (!this.ok) return; this.nz(this.T(), { type: 'bandpass', f: 2500, q: 0.4, dur: 1.4, vol: 0.22, a: 0.02 }); this.osc(this.T(), { type: 'square', f: 60, dur: 0.3, vol: 0.06, lp: 400 }); },
  fwump() { if (!this.ok) return; const t = this.T(); this.nz(t, { f: 700, f2: 200, dur: 0.2, vol: 0.5 }); this.osc(t, { f: 90, f2: 60, dur: 0.12, vol: 0.3 }); },
  paper() { if (!this.ok) return; const t = this.T(); for (let i = 0; i < 6; i++) this.nz(t + i * 0.05, { type: 'highpass', f: 2500 + Math.random() * 2000, dur: 0.05, vol: 0.18 }); },
  splash() { if (!this.ok) return; const t = this.T(); this.nz(t, { type: 'lowpass', f: 2500, f2: 300, dur: 0.4, vol: 0.4 }); for (let i = 0; i < 5; i++) this.osc(t + Math.random() * 0.2, { f: rand(600, 1400), f2: rand(1500, 2400), dur: 0.06, vol: 0.08 }); },
  metalBin() { if (!this.ok) return; const t = this.T(); [180, 420, 777].forEach((f, i) => this.osc(t, { type: 'triangle', f, dur: 0.5 - i * 0.1, vol: 0.18 })); this.nz(t, { type: 'bandpass', f: 1500, q: 2, dur: 0.1, vol: 0.3 }); },
  flap() { if (!this.ok) return; const t = this.T(); for (let i = 0; i < 12; i++) this.nz(t + i * 0.045 + Math.random() * 0.02, { type: 'bandpass', f: 900 + Math.random() * 600, q: 1.5, dur: 0.04, vol: 0.2 }); for (let i = 0; i < 3; i++) this.osc(t + i * 0.15, { f: 600, f2: 400, dur: 0.12, vol: 0.05, type: 'triangle' }); },
  horn() { if (!this.ok) return; const t = this.T(); [233, 293].forEach(f => this.osc(t, { type: 'sawtooth', f, dur: 0.5, vol: 0.12, lp: 1400 })); },
  alarm() { if (!this.ok) return; const t = this.T(); for (let i = 0; i < 6; i++) this.osc(t + i * 0.28, { type: 'square', f: i % 2 ? 900 : 1300, f2: i % 2 ? 1300 : 900, dur: 0.26, vol: 0.06, lp: 2500 }); },
  ding(p = 0) { if (!this.ok) return; const t = this.T(), m = Math.pow(1.122, p); this.osc(t, { f: 988 * m, dur: 0.25, vol: 0.18 }); this.osc(t + 0.08, { f: 1319 * m, dur: 0.35, vol: 0.18 }); },
  click() { if (!this.ok) return; this.osc(this.T(), { type: 'triangle', f: 620, f2: 940, dur: 0.06, vol: 0.2 }); },
  whistle() { if (!this.ok) return; const t = this.T(); const o = this.osc(t, { type: 'sine', f: 2800, dur: 0.5, vol: 0.12 }); const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = 38; lg.gain.value = 180; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.55); },
  cheer() {
    if (!this.ok) return; const t = this.T();
    this.nz(t, { type: 'bandpass', f: 1200, q: 0.7, dur: 1.6, vol: 0.26, a: 0.15 });
    for (let i = 0; i < 10; i++) this.osc(t + Math.random() * 0.9, { type: 'sawtooth', f: rand(350, 700), f2: rand(700, 1000), dur: 0.2, vol: 0.03, lp: 1800 });
  },
  brass(t, f, dur, vol) {
    const c = this.ctx;
    [0, 7].forEach(dt => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt;
      const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2;
      fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(2600, t + 0.05); fl.frequency.exponentialRampToValueAtTime(900, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03);
      g.gain.setValueAtTime(vol * 0.8, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(fl); fl.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
    });
  },
  fanfare() {
    if (!this.ok) return; const t = this.T();
    [[523, 0, 0.14], [659, 0.13, 0.14], [784, 0.26, 0.14], [1047, 0.39, 0.5]].forEach(([f, d, l]) => this.brass(t + d, f, l, 0.12));
    [523, 659, 784, 1047].forEach(f => this.brass(t + 0.62, f, 1.0, 0.08));
    this.nz(t + 0.62, { type: 'highpass', f: 6000, dur: 0.6, vol: 0.12 });
  },
  fail() {
    if (!this.ok) return; const t = this.T();
    [[392, 370, 0], [370, 349, 0.32], [349, 262, 0.64]].forEach(([a, b, d]) => this.osc(t + d, { type: 'sawtooth', f: a, f2: b, dur: d > 0.5 ? 0.8 : 0.28, vol: 0.13, lp: 1200 }));
  },
  loop(name, on, o = {}) {
    if (!this.ctx) return;
    const L = this.loops[name];
    if (!on) { if (L) { try { L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); const s = L.s; setTimeout(() => { try { s.stop(); } catch (e) {} }, 800); } catch (e) {} delete this.loops[name]; } return; }
    if (L) return;
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.value = o.f || 260; f.Q.value = o.q || 1.4;
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(o.vol || 0.12, c.currentTime, 0.5);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start();
    this.loops[name] = { s, g };
  }
};

// ---------------------------------------------------------------- procedural upbeat street-football music
const Music = {
  timer: null, next: 0, step: 0, bpm: 108, night: false, intensity: 0,
  start() { if (this.timer || !Sfx.ctx) return; this.next = Sfx.ctx.currentTime + 0.2; this.timer = setInterval(() => this.tick(), 40); },
  tick() {
    const c = Sfx.ctx; if (!c || c.state !== 'running') return;
    const spb = 60 / this.bpm / 4;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) { if (Save.data.music) this.play(this.step, this.next, spb); this.step = (this.step + 1) % 64; this.next += spb; }
  },
  play(s, t, spb) {
    const D = [[45, [57, 60, 64, 69]], [41, [53, 57, 60, 65]], [48, [55, 60, 64, 67]], [43, [55, 59, 62, 67]]];
    const N = [[40, [52, 55, 59, 64]], [36, [48, 52, 55, 60]], [43, [50, 55, 59, 62]], [38, [50, 54, 57, 62]]];
    const prog = this.night ? N : D;
    const bar = (s >> 4) & 3, st = s & 15, [root, chord] = prog[bar];
    const mf = m => 440 * Math.pow(2, (m - 69) / 12), M = Sfx.mus;
    // kick / clap / shaker (latin-ish street groove)
    if (st === 0 || st === 6 || st === 8 || (st === 14 && bar === 3)) Sfx.osc(t, { f: 125, f2: 45, dur: 0.2, vol: 0.55, dest: M });
    if (st === 4 || st === 12) { Sfx.nz(t, { type: 'bandpass', f: 1500, q: 0.9, dur: 0.12, vol: 0.3, dest: M }); Sfx.nz(t + 0.012, { type: 'bandpass', f: 1300, q: 0.9, dur: 0.1, vol: 0.2, dest: M }); }
    Sfx.nz(t, { type: 'highpass', f: 6500, dur: 0.03, vol: st % 4 === 2 ? 0.1 : 0.04, dest: M });
    if (this.intensity > 0.3 && (st === 3 || st === 11)) Sfx.osc(t, { type: 'triangle', f: 820, dur: 0.05, vol: 0.06, dest: M });
    // bass
    const bpat = { 0: 0, 3: 12, 6: 7, 8: 0, 10: 12, 13: 7, 14: 10 };
    if (bpat[st] !== undefined) Sfx.osc(t, { type: 'triangle', f: mf(root - 12 + bpat[st]), dur: spb * 1.6, vol: 0.34, lp: 700, dest: M });
    // guitar-ish chord stabs on the off beats
    if (st % 4 === 2) chord.forEach((m, i) => Sfx.osc(t + i * 0.008, { type: 'triangle', f: mf(m), dur: spb * 1.3, vol: 0.045, dest: M }));
    // whistle lead every other bar
    if (bar % 2 === 1 && (st === 0 || st === 3 || st === 6 || st === 10)) Sfx.osc(t, { type: 'sine', f: mf(chord[(st >> 2) % 4] + 12), dur: spb * 1.8, vol: 0.05, dest: M });
  }
};
