// =====================================================================
//  Levels: 60 levels in 5 districts. 1-12 are hand-made tutorials,
//  the rest are generated from a fixed seed with a rising difficulty curve.
// =====================================================================
const LEVEL_COUNT = 60, PER_DISTRICT = 12;
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function withSeed(seed, fn) { const r = Math.random; Math.random = mulberry(seed); try { return fn(); } finally { Math.random = r; } }

const HAND = [
  { targets: [{ type: 'window', col: 1, floor: 1 }], balls: 5, lamps: [], trees: [-5.6, 5.6] },
  { targets: [{ type: 'window', col: 2, floor: 2 }], balls: 5, lamps: [-1.8], trees: [-5.6] },
  { targets: [{ type: 'tea', col: 0, floor: 1 }], balls: 5, lamps: [1.8], trees: [5.6] },
  { targets: [{ type: 'cat', sleep: true, x: 0.8 }], balls: 5, lamps: [], trees: [-5.6, 5.6] },
  { targets: [{ type: 'pot', col: 2, floor: 1 }, { type: 'window', col: 0, floor: 2 }], balls: 6, lamps: [-1.8], trees: [] },
  { targets: [{ type: 'dish', col: 1 }], balls: 5, lamps: [1.8], trees: [-5.6], cars: [{ x: -4 }] },
  { targets: [{ type: 'bin', x: 1.6 }], balls: 5, lamps: [], trees: [-5.6, 5.6] },
  { targets: [{ type: 'paper', col: 2, floor: 2 }], balls: 5, lamps: [-1.8], trees: [5.6] },
  { targets: [{ type: 'laundry', col: 1, floor: 1, side: 0.4 }], balls: 5, lamps: [], trees: [-5.6] },
  { targets: [{ type: 'cat', speed: 0.6 }, { type: 'window', col: 0, floor: 1 }], balls: 6, lamps: [1.8], trees: [], wind: 0.5 },
  { targets: [{ type: 'walker', speed: 0.9 }, { type: 'birds', col: 2 }], balls: 6, lamps: [-1.8], trees: [5.6], wind: -0.6 },
  { targets: [{ type: 'dish', col: 0 }, { type: 'tea', col: 2, floor: 1 }, { type: 'window', col: 1, floor: 2 }], balls: 6, lamps: [], trees: [], cars: [{ x: 4.2 }], wind: 0.8 }
];
// which target types are available from which level on
const UNLOCK = { window: 1, tea: 3, cat: 4, pot: 5, dish: 6, bin: 7, paper: 8, laundry: 9, walker: 10, birds: 11 };

function makeLevel(n) {
  const district = Math.min(5, Math.ceil(n / PER_DISTRICT));
  const d = clamp((n - 1) / (LEVEL_COUNT - 1), 0, 1);
  if (n <= HAND.length) {
    const h = HAND[n - 1];
    const c = Object.assign({ id: n, district, floors: 3, wind: 0, gust: 0, guide: 1, balconies: [] }, JSON.parse(JSON.stringify(h)));
    c.targets.filter(t => t.type === 'dish').forEach(t => c.targets.push({ type: 'tv', col: t.col, floor: c.floors }));
    return c;
  }
  return withSeed(n * 7919 + 13, () => {
    const R = Math.random, F = n > 30 && R() < 0.5 ? 3 : 3;
    const nT = n < 15 ? 2 : n < 26 ? (R() < 0.6 ? 2 : 3) : n < 44 ? 3 : (R() < 0.5 ? 3 : 4);
    const extra = Math.max(1, Math.round(lerp(3.2, 1, d)));
    const used = {}, roofUsed = {}, targets = [];
    let haveCat = false, haveWalker = false, haveBin = false, haveLaundry = false;
    const pool = Object.keys(UNLOCK).filter(k => UNLOCK[k] <= n);
    const shutterChance = n < 16 ? 0 : lerp(0.25, 0.8, d);
    const freeSlot = (needF) => { for (let k = 0; k < 30; k++) { const c = (R() * 3) | 0, f = needF || 1 + ((R() * F) | 0); if (!used[c + ':' + f]) return [c, f]; } return null; };
    let guard = 0;
    while (targets.length < nT && guard++ < 60) {
      const type = pool[(R() * pool.length) | 0];
      if (type === 'window') { const s = freeSlot(); if (!s) continue; used[s.join(':')] = 1; targets.push({ type, col: s[0], floor: s[1], shutter: R() < shutterChance ? lerp(0.8, 1.9, d) * rand(0.8, 1.2) : 0 }); }
      else if (type === 'tea' || type === 'paper') { const s = freeSlot(); if (!s) continue; used[s.join(':')] = 1; targets.push({ type, col: s[0], floor: s[1], side: R() < 0.5 ? -0.45 : 0.35 }); if (R() < 0.35 && targets.length < nT) targets.push({ type: 'pot', col: s[0], floor: s[1], side: targets[targets.length - 1].side < 0 ? 0.8 : -0.85 }); }
      else if (type === 'pot') { const s = freeSlot(); if (!s) continue; used[s.join(':')] = 1; targets.push({ type, col: s[0], floor: s[1], side: R() < 0.5 ? -0.8 : 0.8 }); }
      else if (type === 'dish') { const c = (R() * 3) | 0; if (roofUsed[c] || used[c + ':' + F]) continue; roofUsed[c] = 1; used[c + ':' + F] = 1; targets.push({ type, col: c, side: rand(-0.5, 0.5) }); targets.push({ type: 'tv', col: c, floor: F }); }
      else if (type === 'birds') { const c = (R() * 3) | 0; if (roofUsed[c]) continue; roofUsed[c] = 1; targets.push({ type, col: c, side: rand(-0.6, 0.6) }); }
      else if (type === 'cat') { if (haveCat) continue; haveCat = true; const sleep = n < 20 && R() < 0.4; targets.push({ type, sleep, x: rand(-3.5, 3.5), speed: lerp(0.5, 1.7, d) * rand(0.85, 1.15) }); }
      else if (type === 'walker') { if (haveWalker) continue; haveWalker = true; targets.push({ type, speed: lerp(0.8, 2.1, d) * rand(0.85, 1.15) }); }
      else if (type === 'bin') { if (haveBin || haveCat) continue; haveBin = true; targets.push({ type, x: rand(-4, 4), move: n > 34 && R() < 0.5 ? lerp(0.3, 0.8, d) : 0 }); }
      else if (type === 'laundry') { if (haveLaundry) continue; const f = 1 + ((R() * (F - 1)) | 0), c = (R() * 3) | 0; haveLaundry = true; targets.push({ type, col: c, floor: f, side: rand(-1.2, 1.2) }); }
    }
    const required = targets.filter(t => t.type !== 'tv').length;
    // obstacles grow with difficulty
    const lamps = [], trees = [];
    if (R() < lerp(0.4, 0.95, d)) lamps.push(R() < 0.5 ? -1.8 : 1.8);
    if (d > 0.4 && R() < 0.5) lamps.push(lamps[0] === -1.8 ? 1.8 : -1.8);
    if (R() < 0.6) trees.push(-5.6); if (R() < 0.6) trees.push(5.6);
    const windMax = n < 9 ? 0 : lerp(0.4, 2.6, d);
    const wind = windMax ? (R() < 0.5 ? -1 : 1) * rand(windMax * 0.4, windMax) : 0;
    return {
      id: n, district, floors: F, targets, balls: required + extra,
      wind: +wind.toFixed(2), gust: n > 20 && R() < lerp(0.2, 0.7, d) ? lerp(0.4, 1.4, d) : 0,
      guide: n < 13 ? 1 : +lerp(0.75, 0.3, d).toFixed(2),
      lamps, trees, balconies: [],
      cars: R() < 0.4 ? [{ x: R() < 0.5 ? -4.2 : 4.2 }] : [],
      bus: n > 18 && R() < lerp(0.3, 0.65, d) ? { speed: lerp(5, 9, d), gap: lerp(3, 1.4, d), offset: rand(0, 20) } : null
    };
  });
}
const LEVELS = []; for (let i = 1; i <= LEVEL_COUNT; i++) LEVELS.push(makeLevel(i));
function levelTip(cfg) {
  const req = cfg.targets.filter(t => t.type !== 'tv');
  const kinds = [...new Set(req.map(t => t.type))];
  return kinds.length === 1 ? L('t_' + (kinds[0] === 'tea' ? 'head' : kinds[0])) : L('t_mixed');
}
function requiredCount(cfg) { return cfg.targets.filter(t => t.type !== 'tv').length; }
