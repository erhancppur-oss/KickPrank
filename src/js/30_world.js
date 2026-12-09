// =====================================================================
//  World: the street, the apartment block, rooms, targets & colliders
// =====================================================================
const BALL_R = 0.11;
const COLS = [-3.6, 0, 3.6];
const BW = 12.4;               // building width
const SHOP_H = 3.4;            // ground-floor shop height
const FLOOR_H = 3.0;
const WIN_W = 1.25, WIN_H = 1.5, WIN_Y0 = 0.7;   // opening size and its offset above the floor
const BALL_Z = 14.2;           // kick spot
const STREET = { z0: 3.4, z1: 13.0 };
const floorBase = f => SHOP_H + (f - 1) * FLOOR_H;

// colliders: axis-aligned boxes or spheres. kind decides how the game reacts.
function boxCol(x0, y0, z0, x1, y1, z1, kind = 'solid', e = 0.45, extra) { return Object.assign({ min: V3(x0, y0, z0), max: V3(x1, y1, z1), kind, e }, extra || {}); }
function sphCol(c, r, kind = 'solid', e = 0.5, extra) { return Object.assign({ sphere: true, c, r, min: V3(), max: V3(), kind, e }, extra || {}); }

const World = {
  root: null, colliders: [], targets: [], openings: [], rooms: [], updaters: [], wind: 0, baseWind: 0, gust: 0, time: 0, pal: null, floors: 3, roofY: 0, bus: null, cfg: null,

  clear() {
    if (this.root) {
      scene.remove(this.root);
      this.root.traverse(o => { if (o.isLight && o.dispose) o.dispose(); });
    }
    this.root = new THREE.Group(); scene.add(this.root);
    this.colliders = []; this.targets = []; this.openings = []; this.rooms = []; this.updaters = []; this.bus = null;
    Sfx.loop('rain', false);
  },
  add(o) { this.root.add(o); return o; },

  build(cfg) {
    this.clear(); this.cfg = cfg;
    const pal = this.pal = applyPalette(cfg.district);
    const night = pal.night > 0.5, snow = pal.weather === 'snow';
    this.floors = cfg.floors || 3;
    this.roofY = floorBase(this.floors + 1);
    this.baseWind = cfg.wind || 0; this.wind = this.baseWind; this.gust = cfg.gust || 0; this.time = 0;
    const R = this.root;
    const DS = DISTRICT_STYLE[cfg.district];

    // ---------------------------------------------------- ground
    const asphalt = new THREE.MeshToonMaterial({ map: asphaltTexture(), gradientMap: GRAD, color: snow ? 0xc8ccd8 : night ? 0x8a88a8 : 0xffffff });
    const road = mesh(G.plane(80, STREET.z1 - STREET.z0), asphalt, 0, 0, (STREET.z0 + STREET.z1) / 2, R); road.rotation.x = -Math.PI / 2; road.receiveShadow = true;
    asphalt.map.repeat.set(16, 2);
    for (let x = -30; x < 30; x += 3.2) { const d = mesh(G.plane(1.6, 0.16), BM(snow ? 0xffffff : 0xf4f0d8), x, 0.01, 8.2, R); d.rotation.x = -Math.PI / 2; }
    // zebra crossing near the player
    for (let i = 0; i < 7; i++) { const d = mesh(G.plane(0.5, 3), BM(0xf4f0e8, { transparent: true, opacity: 0.85 }), -7.5 + i * 0.9, 0.012, 11.2, R); d.rotation.x = -Math.PI / 2; }
    const tiles = new THREE.MeshToonMaterial({ map: tileTexture(DS.tile, DS.tileLine), gradientMap: GRAD, color: snow ? 0xeef4ff : 0xffffff });
    tiles.map.repeat.set(20, 2);
    const sw1 = box(80, 0.15, STREET.z0, tiles, 0, 0.075, STREET.z0 / 2, R); sw1.receiveShadow = true;
    const sw2 = box(80, 0.15, 12, new THREE.MeshToonMaterial({ map: tiles.map, gradientMap: GRAD, color: snow ? 0xd8e0ec : 0xb8b0a8 }), 0, 0.075, STREET.z1 + 6, R); sw2.receiveShadow = true;
    box(80, 0.17, 0.25, TM(0xb8b4ac), 0, 0.085, STREET.z0, R); box(80, 0.17, 0.25, TM(0xb8b4ac), 0, 0.085, STREET.z1, R);
    if (snow) { for (let i = 0; i < 14; i++) { const s = mesh(G.sph(rand(0.3, 0.7), 10, 6), TM(0xffffff), rand(-9, 9), 0.05, rand(0.3, 3.1), R); s.scale.y = 0.35; } }
    if (pal.weather === 'rain') for (let i = 0; i < 10; i++) { const p = mesh(G.plane(rand(1, 2.5), rand(0.6, 1.4)), BM(0x9fb4c8, { transparent: true, opacity: 0.35 }), rand(-8, 8), 0.015, rand(4, 12.5), R); p.rotation.x = -Math.PI / 2; }

    // ---------------------------------------------------- neighbour buildings & skyline (parallax depth)
    [-1, 1].forEach(s => {
      for (let k = 0; k < 2; k++) {
        const h = rand(10, 16), w = 9, x = s * (BW / 2 + w / 2 + 0.2 + k * 9.2);
        const b = box(w, h, 6, new THREE.MeshToonMaterial({ map: facadeSheet(pick(DS.neighbours), night), gradientMap: GRAD }), x, h / 2, -3.4 - k * 1.2, R);
        b.material.map.repeat.set(1, h / 12); b.receiveShadow = true;
        box(w + 0.3, 0.4, 6.3, TM(0xc8b8a8), x, h, -3.4 - k * 1.2, R);
        if (k === 0) this.colliders.push(boxCol(x - w / 2, 0, -6.4, x + w / 2, h, -0.4, 'wall', 0.4));
      }
    });
    for (let i = 0; i < 16; i++) { const h = rand(14, 34), w = rand(5, 10); const b = box(w, h, 4, BM(new THREE.Color(pal.fog).multiplyScalar(night ? 0.8 : 0.82).getHex()), rand(-50, 50), h / 2, rand(-55, -35), R); if (night) for (let j = 0; j < 10; j++) box(0.5, 0.6, 0.1, BM(0xffd890), b.position.x + rand(-w / 2 + 0.5, w / 2 - 0.5), rand(2, h - 1), b.position.z + 2.05, R); }

    // ---------------------------------------------------- the apartment block
    this.buildBlock(cfg, DS, night, snow);

    // ---------------------------------------------------- street furniture
    (cfg.lamps || []).forEach(x => { const l = this.add(makeLamp(night)); l.position.set(x, 0.15, STREET.z0 - 0.3); if (x > 0) l.rotation.y = Math.PI; this.colliders.push(boxCol(x - 0.08, 0, STREET.z0 - 0.38, x + 0.08, 4.2, STREET.z0 - 0.22, 'pole', 0.55)); this.colliders.push(boxCol(x + (x > 0 ? -0.95 : 0.25), 3.85, STREET.z0 - 0.45, x + (x > 0 ? -0.25 : 0.95), 4.2, STREET.z0 - 0.15, 'pole', 0.5)); });
    (cfg.trees || []).forEach(x => { const t = this.add(makeTree(snow)); t.position.set(x, 0.15, STREET.z0 - 0.6); this.colliders.push(sphCol(V3(x, 3.1, STREET.z0 - 0.6), 1.05, 'bush', 0.15)); this.colliders.push(boxCol(x - 0.15, 0, STREET.z0 - 0.75, x + 0.15, 2.4, STREET.z0 - 0.45, 'pole', 0.5)); });
    // far-side decoration: a bench and a hydrant near the player
    const hyd = this.add(new THREE.Group()); mesh(G.cyl(0.13, 0.15, 0.6, 10), TM(0xe03131), 0, 0.45, 0, hyd); mesh(G.sph(0.13, 10, 6), TM(0xe03131), 0, 0.75, 0, hyd); hyd.position.set(-4.2, 0, 13.6); shadowy(hyd);
    // parked cars (optional bonus target)
    (cfg.cars || []).forEach(c => { const car = this.add(makeCar(c.col)); car.scale.setScalar(0.85); car.position.set(c.x, 0, 4.3); this.addCar(car, c.x); });
    if (cfg.bus) this.addBus(cfg.bus);

    // ---------------------------------------------------- targets on the street
    (cfg.targets || []).forEach(t => this.addTarget(t, DS, night, snow));

    // ---------------------------------------------------- bouncing markers over every target
    this.markers = this.targets.filter(t => !t.bonus).map(t => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex(), depthTest: false, transparent: true })); sp.renderOrder = 15; sp.scale.set(0.7, 0.7, 1); R.add(sp); return { t, sp, k: 1 }; });
    // ---------------------------------------------------- weather
    if (pal.weather === 'rain') Sfx.loop('rain', true, { type: 'highpass', f: 1800, q: 0.3, vol: 0.06 });
  },

  // ======================================================== building block
  buildBlock(cfg, DS, night, snow) {
    const R = this.root, F = this.floors, top = this.roofY;
    const plaster = new THREE.MeshToonMaterial({ map: plasterTexture(DS.wall), gradientMap: GRAD });
    plaster.map.repeat.set(3, 3);
    const trim = TM(DS.trim), frameM = TM(DS.frame), sillM = TM(DS.trim);
    // slot table: what lives at each (col, floor) – the level fills some, others are closed windows
    const slots = {};
    (cfg.targets || []).forEach(t => { if (t.col != null && t.floor) slots[t.col + ':' + t.floor] = slots[t.col + ':' + t.floor] || []; if (t.col != null && t.floor) slots[t.col + ':' + t.floor].push(t); });
    (cfg.balconies || []).forEach(k => { slots[k] = slots[k] || []; slots[k].balcony = true; });

    // openings (all windows are real holes in the facade)
    const holes = [];
    for (let f = 1; f <= F; f++) for (let c = 0; c < 3; c++) {
      const x = COLS[c], y0 = floorBase(f) + WIN_Y0;
      holes.push({ x0: x - WIN_W / 2, x1: x + WIN_W / 2, y0, y1: y0 + WIN_H, c, f });
    }
    // facade cells between holes (merged per row)
    const xs = [-BW / 2, BW / 2]; holes.forEach(h => xs.push(h.x0, h.x1));
    const ys = [SHOP_H, top]; holes.forEach(h => ys.push(h.y0, h.y1));
    const ux = [...new Set(xs)].sort((a, b) => a - b), uy = [...new Set(ys)].sort((a, b) => a - b);
    const D = 0.35;
    for (let j = 0; j < uy.length - 1; j++) {
      const y0 = uy[j], y1 = uy[j + 1]; let run = null;
      const flush = () => { if (!run) return; const w = run[1] - run[0]; const m = box(w, y1 - y0, D, plaster, (run[0] + run[1]) / 2, (y0 + y1) / 2, -D / 2, R); m.receiveShadow = true; m.castShadow = true; run = null; };
      for (let i = 0; i < ux.length - 1; i++) {
        const x0 = ux[i], x1 = ux[i + 1], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        const inHole = holes.some(h => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1);
        if (inHole) { flush(); continue; }
        if (run) run[1] = x1; else run = [x0, x1];
      }
      flush();
    }
    // floor cornices and the roof parapet
    for (let f = 2; f <= F; f++) box(BW + 0.2, 0.16, 0.22, trim, 0, floorBase(f) + 0.02, 0.06, R);
    const corn = box(BW + 0.5, 0.35, 0.6, trim, 0, top + 0.1, 0.05, R); corn.castShadow = true;
    box(BW, 0.8, 0.3, plaster, 0, top + 0.6, -0.15, R);
    box(BW + 0.3, 0.12, 0.45, trim, 0, top + 1.05, -0.1, R);
    const roofM = TM(snow ? 0xf4f8ff : DS.roof);
    const roof = box(BW, 0.3, 8, roofM, 0, top + 0.15, -4.3, R);
    // chimney + water tank on the roof
    box(0.7, 1.4, 0.7, TM(0xa04a3a), -4.6, top + 1.4, -1.6, R);
    const tank = mesh(G.cyl(0.6, 0.6, 1.1, 14), TM(0x8a9aa8), 2.0, top + 1.6, -2.4, R); shadowy(tank);
    if (snow) box(BW + 0.5, 0.12, 0.6, TM(0xffffff), 0, top + 0.33, 0.05, R);
    // vertical pilasters at the corners
    [-1, 1].forEach(s => { const p = box(0.4, top - SHOP_H, 0.12, trim, s * (BW / 2 - 0.2), (top + SHOP_H) / 2, 0.06, R); p.castShadow = true; });
    // facade collider (z = 0 plane) is handled by the game using the openings list; roof top & parapet are boxes
    this.colliders.push(boxCol(-BW / 2 - 0.25, top - 0.05, -0.25, BW / 2 + 0.25, top + 0.3, 0.35, 'ledge', 0.35));
    this.colliders.push(boxCol(-BW / 2, top + 0.3, -0.3, BW / 2, top + 1.1, 0.0, 'wall', 0.4));
    for (let f = 2; f <= F; f++) this.colliders.push(boxCol(-BW / 2, floorBase(f) - 0.06, 0, BW / 2, floorBase(f) + 0.1, 0.17, 'ledge', 0.35));

    // ---------------------------------------------------- ground-floor shop
    this.buildShop(DS, night, snow);

    // ---------------------------------------------------- each window
    holes.forEach(h => {
      const key = h.c + ':' + h.f, list = slots[key] || [];
      const winT = list.find(t => t.type === 'window');
      const tvT = list.find(t => t.type === 'tv');
      const balcony = list.balcony || list.some(t => t.type === 'tea' || t.type === 'paper' || t.type === 'pot');
      const x = COLS[h.c], yb = floorBase(h.f);
      // frame & sill
      const fr = 0.08;
      box(WIN_W + fr * 2, fr, 0.12, frameM, x, h.y1 + fr / 2, 0.02, R);
      box(fr, WIN_H, 0.12, frameM, h.x0 - fr / 2, (h.y0 + h.y1) / 2, 0.02, R); box(fr, WIN_H, 0.12, frameM, h.x1 + fr / 2, (h.y0 + h.y1) / 2, 0.02, R);
      const sill = box(WIN_W + 0.35, 0.1, 0.3, sillM, x, h.y0 - 0.05, 0.1, R); sill.castShadow = true;
      this.colliders.push(boxCol(x - WIN_W / 2 - 0.17, h.y0 - 0.1, 0, x + WIN_W / 2 + 0.17, h.y0, 0.25, 'sill', 0.4));
      // decorative lintel
      box(WIN_W + 0.4, 0.16, 0.16, trim, x, h.y1 + 0.2, 0.06, R);
      const op = { x0: h.x0, x1: h.x1, y0: h.y0, y1: h.y1, x, c: h.c, f: h.f, open: false, blockL: 0, blockR: 0 };
      this.openings.push(op);
      if (winT) { op.open = true; this.makeRoom(op, DS, night, winT); }
      else if (tvT) { this.makeTvRoom(op, DS, night, tvT); }
      else this.closedWindow(op, DS, night, balcony);
      if (balcony) this.makeBalcony(op, DS, snow, list);
      else if (!winT && !tvT && Math.random() < 0.55 && !list.length) {
        // flower box under closed windows
        const fb = box(WIN_W + 0.1, 0.22, 0.28, TM(0x8a5a3a), x, h.y0 + 0.08, 0.3, R);
        for (let i = 0; i < 5; i++) mesh(G.sph(0.1, 8, 6), TM(i % 2 ? 0x3f9a4a : pick([0xff4a6a, 0xffd34d, 0xff8ad0])), x - 0.5 + i * 0.25, h.y0 + 0.26, 0.3, R);
        this.colliders.push(boxCol(x - WIN_W / 2 - 0.05, h.y0 - 0.03, 0.15, x + WIN_W / 2 + 0.05, h.y0 + 0.3, 0.45, 'bush', 0.3));
      }
      // AC unit now and then
      if (!balcony && !winT && Math.random() < 0.25) { const ac = box(0.7, 0.45, 0.45, TM(0xe8e8ec), x + 0.95, yb + 0.6, 0.25, R); ac.castShadow = true; this.colliders.push(boxCol(x + 0.6, yb + 0.37, 0, x + 1.3, yb + 0.83, 0.48, 'wall', 0.4)); }
    });
  },

  buildShop(DS, night, snow) {
    const R = this.root;
    const pier = TM(DS.shopPier);
    [-BW / 2 + 0.3, -1.85, 1.85, BW / 2 - 0.3].forEach(x => { const p = box(0.6, SHOP_H, 0.4, pier, x, SHOP_H / 2, -0.15, R); p.castShadow = true; p.receiveShadow = true; });
    // shop windows (glass) with goods behind
    const glass = new THREE.MeshToonMaterial({ color: night ? 0xffe0a0 : 0x9ad0ff, gradientMap: GRAD, transparent: true, opacity: 0.45, emissive: night ? 0x6a4a20 : 0x000000 });
    [[-3.85, 3.4], [3.85, 3.4]].forEach(([x, w]) => {
      box(w, SHOP_H - 0.9, 1.6, TM(night ? 0x5a4a3a : 0x6a5a4a), x, (SHOP_H - 0.9) / 2 + 0.3, -1.2, R);
      for (let i = 0; i < 8; i++) mesh(G.box(0.3, 0.4, 0.3), TM(pick([0xffc233, 0xff5a5a, 0x40c057, 0x3f8ff0, 0xffffff])), x - w / 2 + 0.4 + (i % 4) * 0.8, 0.6 + Math.floor(i / 4) * 0.9, -0.5, R);
      box(w, SHOP_H - 1.0, 0.04, glass, x, (SHOP_H - 1.0) / 2 + 0.4, -0.05, R);
      box(w, 0.4, 0.3, pier, x, 0.2, -0.1, R);
      this.colliders.push(boxCol(x - w / 2, 0, -0.3, x + w / 2, SHOP_H - 0.6, -0.02, 'glass', 0.5));
    });
    // door
    box(1.2, 2.4, 0.1, TM(0x6a3a2a), 0, 1.2, -0.25, R);
    box(0.9, 1.4, 0.04, glass, 0, 1.5, -0.18, R);
    this.colliders.push(boxCol(-1.6, 0, -0.3, 1.6, 2.5, -0.2, 'wall', 0.4));
    box(3.7, 0.9, 0.3, pier, 0, 2.95, -0.15, R);
    // sign + striped awning
    const sign = mesh(G.plane(3.4, 0.72), new THREE.MeshBasicMaterial({ map: signTexture(DS.shop, DS.signBg, DS.signFg) }), 0, 3.0, 0.02, R);
    const [ac, ax] = cvs(128, 32); for (let i = 0; i < 128; i += 16) { ax.fillStyle = DS.awning[0]; ax.fillRect(i, 0, 8, 32); ax.fillStyle = DS.awning[1]; ax.fillRect(i + 8, 0, 8, 32); }
    const awT = ctex(ac, [6, 1]);
    [-3.85, 3.85].forEach(x => {
      const aw = mesh(G.plane(3.6, 1.4), new THREE.MeshToonMaterial({ map: awT, gradientMap: GRAD, side: THREE.DoubleSide }), x, 2.75, 0.6, R);
      aw.rotation.x = -1.0; aw.castShadow = true;
      if (snow) { const s = mesh(G.plane(3.6, 1.4), BM(0xffffff), x, 2.79, 0.6, R); s.rotation.x = -1.0; }
      this.colliders.push(boxCol(x - 1.8, 2.35, 0, x + 1.8, 3.2, 1.2, 'awning', 0.75));
    });
    this.colliders.push(boxCol(-BW / 2, 0, -0.3, BW / 2, SHOP_H, -0.25, 'wall', 0.4));
  },

  closedWindow(op, DS, night, balcony) {
    const R = this.root, x = op.x, w = WIN_W, h = WIN_H, cy = (op.y0 + op.y1) / 2;
    const lit = night && Math.random() < 0.7;
    const back = box(w, h, 0.05, BM(lit ? pick([0xffd890, 0xffc070, 0xfff0c0]) : 0x2a2a40), x, cy, -0.32, R);
    const cur = mesh(G.plane(w * 0.48, h), new THREE.MeshToonMaterial({ map: curtainTexture(pick(DS.curtains)), gradientMap: GRAD, emissive: lit ? 0x4a3010 : 0 }), x - w * 0.26, cy, -0.25, R);
    const cur2 = mesh(G.plane(w * 0.48, h), cur.material, x + w * 0.26, cy, -0.25, R);
    const kind = balcony ? 'glass' : pick(['glass', 'glass', 'shutter']);
    if (kind === 'shutter') {
      const lm = new THREE.MeshToonMaterial({ map: louverTex(DS.shutter), gradientMap: GRAD });
      box(w / 2, h, 0.06, lm, x - w / 4, cy, -0.08, R); box(w / 2, h, 0.06, lm, x + w / 4, cy, -0.08, R);
      this.colliders.push(boxCol(op.x0, op.y0, -0.3, op.x1, op.y1, -0.05, 'shutter', 0.45));
    } else {
      const g = box(w, h, 0.03, new THREE.MeshBasicMaterial({ color: 0xbfe4ff, transparent: true, opacity: lit ? 0.18 : 0.32 }), x, cy, -0.1, R);
      box(0.05, h, 0.06, TM(DS.frame), x, cy, -0.08, R); box(w, 0.05, 0.06, TM(DS.frame), x, cy + 0.2, -0.08, R);
      this.colliders.push(boxCol(op.x0, op.y0, -0.3, op.x1, op.y1, -0.08, 'glass', 0.5, { op }));
    }
    // open shutters folded against the wall
    if (kind !== 'shutter' && !balcony) { const lm = new THREE.MeshToonMaterial({ map: louverTex(DS.shutter), gradientMap: GRAD }); box(w / 2, h + 0.05, 0.05, lm, op.x0 - w / 4 - 0.1, cy, 0.05, R); box(w / 2, h + 0.05, 0.05, lm, op.x1 + w / 4 + 0.1, cy, 0.05, R); }
  },

  makeRoom(op, DS, night, T) {
    // an open window with a furnished room behind it – score by kicking the ball in
    const R = this.root, x = op.x, yb = floorBase(op.f), RW = 3.0, RD = 2.8, RH = 2.9;
    const wallM = new THREE.MeshToonMaterial({ map: roomWallTexture(...pick(DS.rooms), (Math.random() * 3) | 0), gradientMap: GRAD, side: THREE.BackSide, emissive: night ? 0x3a2a10 : 0x1a1410 });
    const room = box(RW, RH, RD, wallM, x, yb + RH / 2 + 0.05, -RD / 2 - 0.3, R);
    const floorM = TM(0x8a5a3a); box(RW, 0.05, RD, floorM, x, yb + 0.06, -RD / 2 - 0.3, R);
    // furniture: sofa, lamp, picture, plant, a TV or a bookshelf
    const sofa = new THREE.Group(); sofa.position.set(x + rand(-0.6, 0.6), yb + 0.05, -RD + 0.25); R.add(sofa);
    const sc = TM(pick([0xd04a5a, 0x4a7ad0, 0x6ab04a, 0xd0a04a]));
    box(1.6, 0.4, 0.7, sc, 0, 0.3, 0, sofa); box(1.6, 0.6, 0.2, sc, 0, 0.7, -0.25, sofa); box(0.2, 0.55, 0.7, sc, -0.8, 0.45, 0, sofa); box(0.2, 0.55, 0.7, sc, 0.8, 0.45, 0, sofa);
    const pic = mesh(G.plane(0.7, 0.5), TM(pick([0xffd34d, 0x8ad0ff, 0xff8ad0])), x + rand(-0.5, 0.5), yb + 2.0, -RD - 0.27, R);
    box(0.8, 0.6, 0.02, TM(0x6a4a2a), pic.position.x, pic.position.y, -RD - 0.29, R);
    const lamp = mesh(G.cone(0.2, 0.25, 10), BM(night ? 0xfff0b0 : 0xffe8c0), x - RW / 2 + 0.4, yb + 1.5, -RD + 0.2, R); box(0.04, 1.3, 0.04, TM(0x3a3a3a), lamp.position.x, yb + 0.7, lamp.position.z, R);
    // a curtain that flutters in the breeze
    const cur = mesh(G.plane(0.5, WIN_H + 0.1), new THREE.MeshToonMaterial({ map: curtainTexture(pick(DS.curtains)), gradientMap: GRAD, side: THREE.DoubleSide }), op.x0 + 0.2, (op.y0 + op.y1) / 2, -0.4, R);
    // shutters swing open/closed on harder levels
    const lm = new THREE.MeshToonMaterial({ map: louverTex(DS.shutter), gradientMap: GRAD });
    const hingeL = new THREE.Group(), hingeR = new THREE.Group();
    hingeL.position.set(op.x0, (op.y0 + op.y1) / 2, 0.06); hingeR.position.set(op.x1, (op.y0 + op.y1) / 2, 0.06); R.add(hingeL); R.add(hingeR);
    box(WIN_W / 2, WIN_H, 0.05, lm, WIN_W / 4, 0, 0, hingeL); box(WIN_W / 2, WIN_H, 0.05, lm, -WIN_W / 4, 0, 0, hingeR);
    // the angry resident who appears after the goal
    const resident = new Person({ pose: 'stand', mus: Math.random() < 0.5, gl: Math.random() < 0.3, fem: Math.random() < 0.4, belly: rand(1, 1.15) });
    resident.group.position.set(x + 0.3, yb + 0.05, -RD + 0.6); resident.group.visible = false; R.add(resident.group);
    op.room = { RW, RD, RH, floorY: yb + 0.06, back: -RD - 0.3, cx: x, resident };
    const tgt = { type: 'window', op, done: false, pts: 300, at: V3(x, (op.y0 + op.y1) / 2, 0), speech: 's_window' };
    this.targets.push(tgt);
    const sh = T.shutter || 0;
    const phase = Math.random() * TAU;
    this.updaters.push((dt, t) => {
      cur.rotation.y = Math.sin(t * 1.3) * 0.25 + 0.2; cur.position.z = -0.4 + Math.sin(t * 1.7) * 0.05;
      let a = Math.PI * 0.96; // fully open
      if (sh > 0) { const s = Math.sin(t * sh + phase); a = Math.PI * 0.96 * smooth(clamp(s * 1.6 + 0.9, 0, 1)); }
      hingeL.rotation.y = -a; hingeR.rotation.y = a;
      const closedFrac = clamp(1 - a / (Math.PI * 0.5), 0, 1);
      op.blockL = op.blockR = closedFrac * WIN_W / 2;
      const r = op.room.resident; if (r.group.visible) { r.update(dt); if (r.lean != null) { r.lean = Math.min(1, r.lean + dt * 2.5); r.group.position.z = lerp(-RD + 0.6, -0.5, smooth(r.lean)); } }
    });
  },

  makeTvRoom(op, DS, night, T) {
    // closed window: a neighbour watches the big match. The dish on the roof feeds this TV.
    const R = this.root, x = op.x, yb = floorBase(op.f), cy = (op.y0 + op.y1) / 2;
    box(WIN_W + 0.4, WIN_H + 0.4, 2.4, new THREE.MeshToonMaterial({ map: roomWallTexture('#3a4a6a', '#1a2030', 0), gradientMap: GRAD, side: THREE.BackSide, emissive: 0x101830 }), x, cy, -1.5, R);
    const tvGroup = new THREE.Group(); tvGroup.position.set(x + 0.45, yb + 1.25, -1.9); tvGroup.rotation.y = -0.5; R.add(tvGroup);
    box(0.95, 0.62, 0.08, TM(0x1b1b22), 0, 0, 0, tvGroup);
    const screenM = new THREE.MeshBasicMaterial({ map: tvTexture('match') });
    mesh(G.plane(0.85, 0.52), screenM, 0, 0, 0.045, tvGroup);
    const glow = mesh(G.plane(2.2, 1.6), new THREE.MeshBasicMaterial({ map: TEX_SOFT, color: 0x6ab0ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }), x, cy, -0.6, R);
    const fan = new Person({ pose: 'sit', mus: true, belly: 1.25, shirt: pick([0xffd34d, 0xff3b5c, 0x1b6ad8]), hairStyle: 'bald' });
    fan.group.position.set(x - 0.25, yb + 0.05, -1.55); fan.group.rotation.y = 0.6; R.add(fan.group);
    box(0.7, 0.5, 0.6, TM(0x6a4a8a), x - 0.25, yb + 0.3, -1.7, R);
    const glass = box(WIN_W, WIN_H, 0.03, new THREE.MeshBasicMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.2 }), x, cy, -0.1, R);
    box(0.05, WIN_H, 0.06, TM(DS.frame), x, cy, -0.08, R);
    this.colliders.push(boxCol(op.x0, op.y0, -0.3, op.x1, op.y1, -0.08, 'glass', 0.5, { op }));
    const tv = { fan, screenM, glow, glass, state: 'watch', t: 0, at: V3(x, cy, 0.3) };
    this.tv = tv;
    this.updaters.push((dt, t) => {
      tv.t += dt; fan.update(dt);
      if (tv.state === 'watch') { glow.material.opacity = 0.3 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.04; fan.state = Math.sin(t * 0.6) > 0.85 ? 'laugh' : 'idle'; }
      else if (tv.state === 'static') {
        if ((tv.t * 20 | 0) % 2 === 0) { screenM.map = tvTexture('static'); }
        glow.material.color.setHex(0xffffff); glow.material.opacity = 0.2 + Math.random() * 0.15;
        if (tv.t > 0.8 && fan.state !== 'angry') { fan.state = 'shock'; fan.st = 0; }
        if (tv.t > 1.4) { tv.state = 'out'; tv.t = 0; glass.visible = false; fan.o.stayAngry = true; }
      } else if (tv.state === 'out') {
        // the furious fan leans out of the window shaking his fist
        const k = smooth(Math.min(1, tv.t * 1.6));
        fan.group.position.set(lerp(x - 0.25, x, k), yb + 0.05 + k * 0.35, lerp(-1.55, -0.35, k)); fan.group.rotation.y = lerp(0.6, 0, k);
        if (fan.state !== 'angry') { fan.state = 'angry'; fan.st = 0; }
        if (!tv.shouted && tv.t > 0.4) { tv.shouted = true; Game.shout(fan, 's_match', 'angry'); }
      }
    });
  },

  makeBalcony(op, DS, snow, list) {
    const R = this.root, x = op.x, yb = floorBase(op.f), W = 2.5, Dp = 1.15;
    const slab = box(W, 0.16, Dp, TM(DS.trim), x, yb - 0.02, Dp / 2, R); slab.castShadow = true; slab.receiveShadow = true;
    if (snow) box(W, 0.06, Dp, TM(0xffffff), x, yb + 0.08, Dp / 2, R);
    const iron = TM(DS.rail);
    box(W, 0.06, 0.06, iron, x, yb + 0.98, Dp - 0.03, R);
    box(0.06, 0.98, Dp, iron, x - W / 2 + 0.03, yb + 0.5, Dp / 2, R).visible = true;
    box(0.06, 0.06, Dp, iron, x + W / 2 - 0.03, yb + 0.98, Dp / 2, R); box(0.06, 0.06, Dp, iron, x - W / 2 + 0.03, yb + 0.98, Dp / 2, R);
    for (let i = 0; i <= 12; i++) box(0.03, 0.92, 0.03, iron, x - W / 2 + 0.05 + i * (W - 0.1) / 12, yb + 0.52, Dp - 0.03, R);
    const rails = R.children.slice(-14); rails.forEach(m => m.castShadow = true);
    this.colliders.push(boxCol(x - W / 2, yb - 0.1, 0, x + W / 2, yb + 0.06, Dp, 'ledge', 0.35));
    this.colliders.push(boxCol(x - W / 2, yb + 0.06, Dp - 0.08, x + W / 2, yb + 1.01, Dp + 0.02, 'rail', 0.4));
    // balcony door is the opening above (closed glass already built); add a chair
    const hasPerson = list.some(t => t.type === 'tea' || t.type === 'paper');
    if (!hasPerson) { const ch = box(0.45, 0.06, 0.45, TM(0xf0f0f0), x + 0.7, yb + 0.45, 0.45, R); box(0.45, 0.5, 0.05, TM(0xf0f0f0), x + 0.7, yb + 0.72, 0.24, R); }
  },

  // ======================================================== targets
  addTarget(t, DS, night, snow) {
    const R = this.root;
    if (t.type === 'tea' || t.type === 'paper') {
      const x = COLS[t.col], yb = floorBase(t.floor);
      const sleeper = t.type === 'paper';
      const p = new Person({ pose: 'sit', mus: !sleeper || Math.random() < 0.5, gl: sleeper, belly: 1.2, hairStyle: sleeper ? 'bald' : pick(['short', 'cap', 'bald']), prop: sleeper ? 'paper' : 'tea', state: sleeper ? 'sleep' : 'idle', shirt: pick(SHIRTS), beanie: snow ? 0xd04a4a : 0 });
      const px = x + (t.side || -0.45);
      p.group.position.set(px, yb + 0.05, 0.45); R.add(p.group);
      const chair = new THREE.Group(); chair.position.set(px, yb + 0.05, 0.3); R.add(chair);
      box(0.5, 0.06, 0.5, TM(0x8a5a3a), 0, 0.46, 0.08, chair); box(0.5, 0.6, 0.05, TM(0x8a5a3a), 0, 0.78, -0.16, chair);
      [-0.2, 0.2].forEach(a => [-0.1, 0.25].forEach(b => box(0.04, 0.46, 0.04, TM(0x6a3a2a), a, 0.23, b, chair)));
      let set = null, paper = null;
      if (!sleeper) { set = makeTeaSet(); set.position.set(px + 0.6, yb + 0.05, 0.55); R.add(set); }
      else {
        // newspaper held in front of his face
        paper = new THREE.Group(); R.add(paper);
        const pm = new THREE.MeshToonMaterial({ map: newspaperTexture(), gradientMap: GRAD, side: THREE.DoubleSide });
        const pl = mesh(G.plane(0.62, 0.46), pm, 0, 0, 0, paper); pl.castShadow = true;
        paper.position.set(px, yb + 0.05 + 1.34, 0.74); paper.rotation.x = -0.25;
      }
      if (t.walk) p.walk = null;
      const tgt = { type: t.type, done: false, pts: sleeper ? 350 : 400, person: p, set, paper, at: V3(px, yb + 1.5, 0.5), speech: sleeper ? 's_paper' : 's_tea' };
      this.targets.push(tgt);
      // head sphere / newspaper collider follow the character
      const col = sleeper
        ? boxCol(px - 0.36, yb + 1.12, 0.6, px + 0.36, yb + 1.64, 0.88, 'target', 0.3, { target: tgt, soft: true })
        : sphCol(V3(), 0.3, 'target', 0.55, { target: tgt, head: true });
      this.colliders.push(col);
      const bodyCol = boxCol(px - 0.28, yb + 0.1, 0.25, px + 0.28, yb + 1.05, 0.7, 'body', 0.35, { person: p });
      this.colliders.push(bodyCol);
      this.updaters.push((dt) => {
        p.update(dt);
        if (!sleeper) { p.headWorld(col.c); }
        if (paper && !tgt.done) { paper.position.y = yb + 0.05 + 1.34 + Math.sin(p.t * 1.2) * 0.012; }
        if (paper && tgt.done && paper.visible) { const u = paper.userData; u.vy -= 6 * dt; paper.position.x += u.vx * dt; paper.position.y += u.vy * dt; paper.position.z += u.vz * dt; paper.rotation.x += 6 * dt; paper.rotation.z += 4 * dt; if (paper.position.y < 0.2) paper.visible = false; }
        if (set && tgt.done) { const g = set.userData.glass, u = g.userData; if (u.vy != null && g.visible) { u.vy -= 9.8 * dt; g.position.x += u.vx * dt; g.position.y += u.vy * dt; g.position.z += u.vz * dt; g.rotation.x += 10 * dt; if (g.position.y < -yb + 0.2) { g.visible = false; } } }
      });
    }
    else if (t.type === 'pot') {
      const x = COLS[t.col] + (t.side || 0.75), yb = floorBase(t.floor);
      const pot = makePot(); pot.position.set(x, yb + 1.01, 1.12); R.add(pot);
      const tgt = { type: 'pot', done: false, pts: 250, pot, at: V3(x, yb + 1.3, 1.1), speech: 's_flowers', vy: 0, owner: null };
      this.targets.push(tgt);
      this.colliders.push(boxCol(x - 0.2, yb + 1.0, 0.92, x + 0.2, yb + 1.62, 1.32, 'target', 0.4, { target: tgt }));
      this.updaters.push((dt) => {
        if (!tgt.done || !pot.visible) return;
        tgt.vy -= 9.8 * dt; pot.position.y += tgt.vy * dt; pot.position.z += 1.2 * dt; pot.rotation.x += 5 * dt; pot.rotation.z += 2 * dt;
        if (pot.position.y < 0.15) { pot.visible = false; Sfx.shatter(1); Game.shake = Math.max(Game.shake, 0.06);
          FX.bits.emit({ x: pot.position.x, y: 0.3, z: pot.position.z, n: 30, speed: 4, up: 2, life: 1.2, size: 0.07, colors: [0xc4643a, 0xd8784a, 0x8a4a2a], floor: 0.17 });
          FX.bits.emit({ x: pot.position.x, y: 0.3, z: pot.position.z, n: 26, speed: 3, up: 1.5, life: 1.2, size: 0.06, colors: [0x5a3a1a, 0x3f9a4a, 0xff4a6a, 0xffd34d], floor: 0.17 });
          FX.soft.emit({ x: pot.position.x, y: 0.4, z: pot.position.z, n: 10, speed: 1, up: 0.5, grav: 0.3, life: 1, size: 0.4, colors: [0x8a6a4a] }); }
      });
    }
    else if (t.type === 'laundry') {
      const yb = floorBase(t.floor), c = t.col == null ? 0 : t.col;
      const x0 = COLS[c] - 2.4, x1 = COLS[c] + 2.4, y = yb + 2.55, z = 0.75;
      [x0, x1].forEach(x => box(0.06, 0.06, 0.8, TM(0x6a6a70), x, y, 0.38, R));
      const L = makeLaundry(x0, x1, y, z); R.add(L.group);
      const ti = L.items.reduce((b, it) => (!b || Math.abs(it.piv.position.x - COLS[c] - (t.side || 0)) < Math.abs(b.piv.position.x - COLS[c] - (t.side || 0))) ? it : b, null);
      ti.kind = 'shirt';
      ti.piv.children[0].material = new THREE.MeshToonMaterial({ map: shirtTexture('#ff3b5c', 'shirt'), gradientMap: GRAD, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
      // a glowing marker above the target shirt
      const tgt = { type: 'laundry', done: false, pts: 250, item: ti, at: V3(ti.piv.position.x, y, z), speech: 's_shirt' };
      this.targets.push(tgt);
      L.items.forEach(it => this.colliders.push(boxCol(it.piv.position.x - it.w / 2, y - it.w, z - 0.15, it.piv.position.x + it.w / 2, y, z + 0.15, it === ti ? 'target' : 'cloth', 0.1, { target: it === ti ? tgt : null, soft: true, item: it })));
      this.updaters.push((dt, tm) => {
        L.items.forEach(it => {
          if (it.falling) { it.vy -= 7 * dt; it.piv.position.y += it.vy * dt; it.piv.position.z += it.vz * dt; it.piv.rotation.z += it.vr * dt; it.piv.rotation.x = Math.sin(tm * 6) * 0.5; if (it.piv.position.y < 0.3) { it.piv.position.y = 0.3; it.vy = 0; it.vz = 0; it.vr = 0; it.piv.rotation.x = -1.4; } return; }
          it.sv += (-it.sw * 30 - it.sv * 2.5) * dt + Math.sin(tm * 2 + it.piv.position.x) * this.wind * 0.2 * dt; it.sw += it.sv * dt;
          it.piv.rotation.x = it.sw + Math.sin(tm * 1.4 + it.piv.position.x) * 0.06;
        });
      });
    }
    else if (t.type === 'bin') {
      // a big street dumpster with its lid propped up at the back: score by dropping the ball inside (or banking it off the lid)
      const x = t.x || 0, z = 1.75, W = 1.7, D = 1.1, h = 1.1, th = 0.06;
      const bin = makeDumpster(W, D, h); bin.position.set(x, 0.15, z); R.add(bin);
      const tgt = { type: 'bin', done: false, pts: 350, bin, at: V3(x, 1.5, z), x, z, top: h + 0.15, w: W, d: D, speech: 's_kids' };
      this.targets.push(tgt); this.bin = tgt;
      const yt = h + 0.15, cols = [
        boxCol(x - W / 2, 0, z + D / 2 - th, x + W / 2, yt, z + D / 2, 'bin', 0.4),
        boxCol(x - W / 2, 0, z - D / 2, x + W / 2, yt, z - D / 2 + th, 'bin', 0.4),
        boxCol(x - W / 2, 0, z - D / 2, x - W / 2 + th, yt, z + D / 2, 'bin', 0.4),
        boxCol(x + W / 2 - th, 0, z - D / 2, x + W / 2, yt, z + D / 2, 'bin', 0.4),
        boxCol(x - W / 2, yt, z - D / 2 - 0.12, x + W / 2, yt + 1.0, z - D / 2 - 0.04, 'lid', 0.25)];
      cols.forEach(c => this.colliders.push(c));
      if (t.move) this.updaters.push((dt, tm) => { const nx = (t.x || 0) + Math.sin(tm * t.move) * 1.6, dx = nx - tgt.x; tgt.x = nx; tgt.at.x = nx; bin.position.x = nx; cols.forEach(c => { c.min.x += dx; c.max.x += dx; }); });
    }
    else if (t.type === 'cat') {
      // a low garden wall in front of the shop – the cat patrols (or naps on) its top
      const x0 = t.x0 == null ? -4.8 : t.x0, x1 = t.x1 == null ? 4.8 : t.x1, wz = 2.7, wh = 1.15;
      const wm = new THREE.MeshToonMaterial({ map: stoneWallTexture(), gradientMap: GRAD });
      wm.map.repeat.set((x1 - x0 + 0.6) / 2.4, 1);
      const wall = box(x1 - x0 + 0.6, wh, 0.4, wm, (x0 + x1) / 2, wh / 2 + 0.15, wz, R); wall.castShadow = true; wall.receiveShadow = true;
      box(x1 - x0 + 0.8, 0.1, 0.5, TM(snow ? 0xffffff : 0xb8b0a0), (x0 + x1) / 2, wh + 0.2, wz, R);
      this.colliders.push(boxCol(x0 - 0.3, 0, wz - 0.25, x1 + 0.3, wh + 0.25, wz + 0.25, 'wall', 0.45));
      const cat = new Cat({ state: t.sleep ? 'sleep' : 'walk', speed: t.speed || 0.6, x0: x0 + 0.4, x1: x1 - 0.4 });
      cat.baseY = wh + 0.25; cat.group.position.set(t.sleep ? (t.x || 0) : rand(x0 + 0.5, x1 - 0.5), cat.baseY, wz); R.add(cat.group);
      const tgt = { type: 'cat', done: false, pts: 300, cat, at: V3(0, wh + 0.6, wz), speech: null };
      this.targets.push(tgt);
      const col = sphCol(V3(), 0.33, 'target', 0.6, { target: tgt, cat: true });
      this.colliders.push(col);
      this.updaters.push((dt) => { cat.update(dt); col.c.set(cat.group.position.x, cat.group.position.y + 0.3, wz); tgt.at.set(col.c.x, col.c.y + 0.3, wz); if (tgt.done) col.r = 0; });
    }
    else if (t.type === 'walker') {
      const p = new Person({ pose: 'stand', fem: Math.random() < 0.5, mus: Math.random() < 0.4, hairStyle: pick(['short', 'cap', 'bun', 'curly']), beanie: snow ? 0x3f8ff0 : 0 });
      p.walk = { x0: -5.2, x1: 5.2, dir: Math.random() < 0.5 ? 1 : -1, speed: t.speed || 1.0 };
      p.state = 'walk'; p.group.position.set(rand(-4, 4), 0.15, 1.5); R.add(p.group);
      // umbrella in the rain
      if (this.pal.weather === 'rain') { const u = new THREE.Group(); u.position.set(0.25, 2.2, 0); p.body.add(u); mesh(new THREE.SphereGeometry(0.7, 12, 6, 0, TAU, 0, 1.1), TM(pick([0xff3b5c, 0x1b1b22, 0x3f8ff0]), { side: THREE.DoubleSide }), 0, 0, 0, u).scale.y = 0.5; box(0.02, 0.9, 0.02, TM(0x222222), 0, -0.45, 0, u); p.umbrella = u; }
      const tgt = { type: 'walker', done: false, pts: 400, person: p, at: V3(), speech: pick(['s_ouch', 's_who']) };
      this.targets.push(tgt);
      const col = sphCol(V3(), 0.3, 'target', 0.6, { target: tgt, head: true });
      const bcol = boxCol(0, 0, 0, 0, 0, 0, 'body', 0.35, { person: p });
      this.colliders.push(col, bcol);
      this.updaters.push((dt) => {
        p.update(dt); p.headWorld(col.c); tgt.at.copy(col.c);
        const px = p.group.position.x; bcol.min.set(px - 0.25, 0.15, 1.3); bcol.max.set(px + 0.25, 1.55, 1.7);
        if (p.umbrella) { col.r = 0.6; col.c.y += 0.6; }
        if (tgt.done && p.state === 'idle') { p.walk.speed = 0; }
      });
    }
    else if (t.type === 'dish') {
      const x = COLS[t.col] + (t.side || 0), y = this.roofY + 0.75;
      const d = makeDish(); d.scale.setScalar(1.5); d.position.set(x, y, 0.05); d.rotation.y = t.side ? -Math.sign(t.side) * 0.2 : 0.15; R.add(d);
      const head = d.userData.head;
      const tgt = { type: 'dish', done: false, pts: 450, dish: d, at: V3(x, y + 0.5, 0.5), speech: null, wob: 0 };
      this.targets.push(tgt);
      this.colliders.push(sphCol(V3(x, y + 0.18, 0.55), 0.5, 'target', 0.55, { target: tgt }));
      
      this.updaters.push((dt, tm) => {
        if (tgt.done) { tgt.wob += dt; const k = Math.exp(-tgt.wob * 2); head.rotation.x = lerp(-0.9, head.rotation.x, 0.9) + Math.sin(tgt.wob * 18) * 0.25 * k; head.rotation.y = 0.8 + Math.sin(tgt.wob * 13) * 0.3 * k; }
        else { head.rotation.x = -0.25 + Math.sin(tm * 0.3) * 0.01; }
      });
    }
    else if (t.type === 'birds') {
      const x = COLS[t.col == null ? 1 : t.col] + (t.side || 0), y = this.roofY + 1.12, z = -0.05;
      const flock = [];
      for (let i = 0; i < 4; i++) { const b = makePigeon(); b.position.set(x - 0.6 + i * 0.4 + rand(-0.05, 0.05), y, z); b.rotation.y = rand(-0.6, 0.6) + (i % 2 ? Math.PI : 0); R.add(b); flock.push(b); }
      const tgt = { type: 'birds', done: false, pts: 250, flock, at: V3(x, y + 0.6, 0.2), speech: null };
      this.targets.push(tgt);
      this.colliders.push(boxCol(x - 0.95, y - 0.1, -0.3, x + 0.95, y + 0.5, 0.35, 'target', 0.1, { target: tgt, trigger: true }));
      this.updaters.push((dt, tm) => flock.forEach((b, i) => {
        const u = b.userData; u.t += dt;
        if (!u.fly) { b.position.y = y + Math.max(0, Math.sin(u.t * 3 + i)) * 0.02; b.rotation.z = Math.sin(u.t * 2 + i) * 0.1; return; }
        u.vel.y += 1.5 * dt; b.position.addScaledVector(u.vel, dt); const f = Math.sin(u.t * 30) * 0.9; u.wl.rotation.x = f; u.wr.rotation.x = -f; u.wl.scale.z = u.wr.scale.z = 2.5;
        if (b.position.y > y + 12) b.visible = false;
      }));
    }
    else if (t.type === 'tv') { /* the tv room is built with the windows; the dish target triggers it */ }
  },

  addCar(car, x) {
    const tgt = { type: 'car', bonus: true, done: false, pts: 150, car, at: V3(x, 2, 4.3), speech: 's_car', t: 0 };
    this.colliders.push(boxCol(x - 1.53, 0, 3.58, x + 1.53, 0.8, 5.02, 'target', 0.45, { target: tgt }));
    this.colliders.push(boxCol(x - 1.02, 0.77, 3.66, x + 0.68, 1.3, 4.94, 'target', 0.45, { target: tgt }));
    this.bonus = this.bonus || []; this.bonus.push(tgt);
    this.updaters.push((dt) => { if (!tgt.done) return; tgt.t += dt; const on = tgt.t < 4 && ((tgt.t * 4) | 0) % 2 === 0; car.userData.lights.forEach(l => l.material = on ? BM(0xfff2a0) : BM(0x6a5a3a)); });
  },
  addBus(o) {
    const bus = makeBus(); bus.position.set(-40, 0, 7.0); this.root.add(bus);
    const col = boxCol(0, 0, 5.8, 0, 2.7, 8.2, 'bus', 0.5);
    this.colliders.push(col);
    const B = this.bus = { bus, x: -40 + (o.offset || 0), speed: o.speed || 7, gap: o.gap || 9, col, dir: 1 };
    this.updaters.push((dt) => {
      B.x += B.speed * dt;
      if (B.x > 30) B.x = -30 - B.speed * B.gap;
      bus.position.x = B.x; col.min.x = B.x - 4.25; col.max.x = B.x + 4.25;
    });
  },

  update(dt, t) {
    this.time = t;
    this.wind = this.baseWind + (this.gust ? Math.sin(t * 0.9) * this.gust + Math.sin(t * 2.3) * this.gust * 0.4 : 0);
    for (const u of this.updaters) u(dt, t);
    for (const m of this.markers || []) {
      const T = m.t; m.k = T.done ? Math.max(0, m.k - dt * 4) : 1;
      m.sp.visible = m.k > 0.01 && Game.mode !== 'menu';
      const off = T.type === 'window' ? 1.15 : T.type === 'bin' ? 1.0 : T.type === 'dish' ? 0.75 : 0.65;
      m.sp.position.set(T.at.x, T.at.y + off + Math.abs(Math.sin(t * 3.2)) * 0.22, Math.max(0.4, T.at.z + 0.2));
      const s = 0.75 * m.k * (1 + Math.sin(t * 6.4) * 0.05); m.sp.scale.set(s, s, 1);
    }
    // weather particles
    const w = this.pal && this.pal.weather;
    if (w === 'rain') FX.wx.emit({ x: rand(-9, 9), y: 16, z: rand(-1, 16), n: 6, speed: 0.1, grav: 0, life: 1.2, size: 0.05, colors: [0xc8d8ec], dir: V3(this.wind * 0.05, -1, 0), spread: 0 }) || this.rainVel();
    if (w === 'snow') FX.wx.emit({ x: rand(-10, 10), y: 15, z: rand(-1, 17), n: 2, speed: 0.3, grav: 0.5, drag: 1.5, sway: 1.2, life: 9, size: 0.09, colors: [0xffffff] });
  },
  rainVel() { const P = FX.wx.p; for (let i = 0; i < 6; i++) { const p = P[(FX.wx.cursor - 1 - i + FX.wx.max) % FX.wx.max]; p.vy = -16; p.vx = this.wind * 0.6; p.grav = 0; } }
};

// bouncing target marker: a chunky down-arrow with a glow
let _marker = null;
function markerTex() {
  if (_marker) return _marker;
  const [c, x] = cvs(128, 128);
  const g = x.createRadialGradient(64, 56, 4, 64, 56, 60); g.addColorStop(0, 'rgba(255,230,90,0.55)'); g.addColorStop(1, 'rgba(255,230,90,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.beginPath(); x.moveTo(40, 22); x.lineTo(88, 22); x.lineTo(88, 58); x.lineTo(106, 58); x.lineTo(64, 104); x.lineTo(22, 58); x.lineTo(40, 58); x.closePath();
  x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#1b0f22'; x.stroke();
  const f = x.createLinearGradient(0, 22, 0, 104); f.addColorStop(0, '#fff6a0'); f.addColorStop(1, '#ff8a1f'); x.fillStyle = f; x.fill();
  return (_marker = ctex(c));
}
// louvered shutter texture
const _louv = {};
function louverTex(col) {
  if (_louv[col]) return _louv[col];
  const [c, x] = cvs(64, 128);
  x.fillStyle = col; x.fillRect(0, 0, 64, 128);
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 0, 64, 6); x.fillRect(0, 122, 64, 6); x.fillRect(0, 0, 5, 128); x.fillRect(59, 0, 5, 128);
  for (let y = 12; y < 120; y += 9) { x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(6, y, 52, 3); x.fillStyle = 'rgba(255,255,255,0.2)'; x.fillRect(6, y + 3, 52, 2); }
  return (_louv[col] = ctex(c));
}
// generic neighbour facade with painted windows
const _sheets = {};
function facadeSheet(col, night) {
  const k = col + night; if (_sheets[k]) return _sheets[k];
  const [c, x] = cvs(256, 256);
  x.fillStyle = col; x.fillRect(0, 0, 256, 256);
  noiseFill(x, 256, 256, 1500, 0.1, ['0,0,0', '255,255,255']);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) {
    const X = 22 + i * 80, Y = 18 + r * 62;
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(X - 4, Y - 4, 48, 46);
    x.fillStyle = night ? (Math.random() < 0.6 ? '#ffd890' : '#2a2a40') : (Math.random() < 0.5 ? '#8ab4d8' : '#5a7a98'); x.fillRect(X, Y, 40, 38);
    x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(X - 6, Y + 40, 52, 5);
    x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(X + 19, Y, 2, 38);
  }
  const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (_sheets[k] = t);
}

// per-district colour schemes
const DISTRICT_STYLE = {
  1: { wall: '#f2d6a8', trim: 0xf8f0e0, frame: 0xffffff, roof: 0xb4533a, rail: 0x2a2e3a, shutter: '#3f9a6a', shopPier: 0x8a6a5a, tile: '#d8d0c4', tileLine: '#b8b0a4', shop: 'MARKET', signBg: '#2f8a3a', signFg: '#ffffff', awning: ['#2f8a3a', '#f4f0e8'], curtains: ['#ff8a8a', '#8ad0ff', '#ffd34d'], neighbours: ['#e8b8a0', '#a8c8e0', '#f0e0a0'], rooms: [['#fff4d8', '#e0c8a0'], ['#d8f0ff', '#a8c8e0'], ['#ffe0e8', '#e0b0c0']] },
  2: { wall: '#e8a878', trim: 0xf4e4cc, frame: 0x6a3a2a, roof: 0x9a3a2a, rail: 0x1b1b22, shutter: '#2a6aa8', shopPier: 0x6a4a3a, tile: '#c8b8a0', tileLine: '#a89880', shop: 'ÇAY · CAFE', signBg: '#a8322a', signFg: '#ffe9b0', awning: ['#a8322a', '#ffe9b0'], curtains: ['#ffd34d', '#ff8a5a', '#ffffff'], neighbours: ['#d8a080', '#c89070', '#e8c8a0'], rooms: [['#ffe8c8', '#d8a878'], ['#f8e0d0', '#c89880'], ['#fff0d8', '#e0c090']] },
  3: { wall: '#b8c0c8', trim: 0xe0e4e8, frame: 0xf0f0f0, roof: 0x5a6070, rail: 0x2a2e3a, shutter: '#6a5a8a', shopPier: 0x4a5058, tile: '#9aa0a8', tileLine: '#7a8088', shop: 'BAKERY', signBg: '#5a3a8a', signFg: '#ffffff', awning: ['#5a3a8a', '#e8e0f0'], curtains: ['#ffd34d', '#ff8ad0', '#8ad0ff'], neighbours: ['#9aa4b0', '#a8a0b8', '#8a98a8'], rooms: [['#fff0c8', '#e0c890'], ['#e8f0ff', '#b0c0e0'], ['#ffe8d0', '#e0b890']] },
  4: { wall: '#8a7aa8', trim: 0xc8c0e0, frame: 0xe0d8ff, roof: 0x3a3050, rail: 0x1b1b22, shutter: '#3a2a5a', shopPier: 0x3a2a4a, tile: '#5a5470', tileLine: '#46405a', shop: 'KEBAB 24/7', signBg: '#1b1b22', signFg: '#ff3bd0', awning: ['#ff3b5c', '#1b1b22'], curtains: ['#ffb040', '#ff6a6a', '#ffe080'], neighbours: ['#5a5070', '#6a5a80', '#4a4a68'], rooms: [['#ffe0a0', '#c08040'], ['#ffd0b0', '#c07050'], ['#fff0c0', '#d0a060']] },
  5: { wall: '#d8e4f0', trim: 0xffffff, frame: 0x8a4a2a, roof: 0x6a3a2a, rail: 0x2a2e3a, shutter: '#b4333a', shopPier: 0x6a4a3a, tile: '#e0e8f0', tileLine: '#c0c8d8', shop: 'HOT CHOCOLATE', signBg: '#b4333a', signFg: '#ffffff', awning: ['#b4333a', '#ffffff'], curtains: ['#ff6a6a', '#ffd34d', '#8ad0ff'], neighbours: ['#c8d0e0', '#e0c8c8', '#d0d8e8'], rooms: [['#fff4e0', '#e8c8a0'], ['#ffe8e0', '#e0b8a8'], ['#f0f8ff', '#c8d8e8']] }
};
