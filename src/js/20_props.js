// =====================================================================
//  Props & characters: people with expressions, cat, dish, TV, pot,
//  laundry, bin, pigeons, car, bus, trees, lamps
// =====================================================================

// ---------------------------------------------------------------- cartoon faces (canvas, cached per variant)
const _faceTex = {};
function faceTex(expr, o = {}) {
  const key = expr + (o.mus ? 'm' : '') + (o.gl ? 'g' : '') + (o.fem ? 'f' : '');
  if (_faceTex[key]) return _faceTex[key];
  const [c, x] = cvs(128, 128);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const ink = '#1b0f22';
  const eye = (cx, cy, s = 1, px = 0, py = 0) => {
    x.fillStyle = '#fff'; x.strokeStyle = ink; x.lineWidth = 3;
    x.beginPath(); x.ellipse(cx, cy, 10 * s, 12 * s, 0, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = ink; x.beginPath(); x.arc(cx + px, cy + py + 2, 5 * Math.min(1, s), 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + px + 2, cy + py, 1.6, 0, TAU); x.fill();
  };
  const brow = (x0, y0, x1, y1, w = 5) => { x.strokeStyle = o.fem ? '#5a3a2a' : ink; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  const L = 44, R = 84, Y = 56;
  if (expr === 'idle' || expr === 'walk') { eye(L, Y); eye(R, Y); brow(34, 38, 54, 37); brow(74, 37, 94, 38); x.strokeStyle = ink; x.lineWidth = 4; x.beginPath(); x.arc(64, 84, 12, 0.2, Math.PI - 0.2); x.stroke(); }
  else if (expr === 'angry') {
    eye(L, Y + 2, 0.9, 1, 0); eye(R, Y + 2, 0.9, -1, 0); brow(30, 36, 56, 48, 7); brow(72, 48, 98, 36, 7);
    x.fillStyle = '#6a1020'; x.strokeStyle = ink; x.lineWidth = 4; x.beginPath(); x.ellipse(64, 92, 18, 12, 0, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.fillRect(50, 82, 28, 6); x.fillStyle = '#ff6a7a'; x.beginPath(); x.ellipse(64, 99, 9, 4, 0, 0, TAU); x.fill();
  } else if (expr === 'shock') {
    eye(L, Y - 2, 1.25, 0, -1); eye(R, Y - 2, 1.25, 0, -1); brow(32, 30, 54, 26); brow(74, 26, 96, 30);
    x.fillStyle = '#3a0a14'; x.strokeStyle = ink; x.lineWidth = 4; x.beginPath(); x.ellipse(64, 94, 9, 13, 0, 0, TAU); x.fill(); x.stroke();
  } else if (expr === 'dizzy') {
    x.strokeStyle = ink; x.lineWidth = 3;
    [L, R].forEach(cx => { x.beginPath(); for (let a = 0; a < 14; a += 0.3) { const r = a * 0.85; x.lineTo(cx + Math.cos(a) * r, Y + Math.sin(a) * r); } x.stroke(); });
    x.lineWidth = 4; x.beginPath(); x.moveTo(48, 90); x.bezierCurveTo(56, 82, 62, 98, 70, 88); x.bezierCurveTo(74, 84, 78, 92, 82, 88); x.stroke();
    x.fillStyle = '#ff9aa8'; x.beginPath(); x.ellipse(74, 96, 6, 9, 0, 0, TAU); x.fill();
  } else if (expr === 'sleep') {
    x.strokeStyle = ink; x.lineWidth = 4; [L, R].forEach(cx => { x.beginPath(); x.arc(cx, Y, 9, 0.2, Math.PI - 0.2); x.stroke(); });
    brow(34, 42, 54, 42); brow(74, 42, 94, 42); x.beginPath(); x.ellipse(64, 88, 6, 4, 0, 0, TAU); x.stroke();
  } else if (expr === 'happy') {
    x.strokeStyle = ink; x.lineWidth = 5; [L, R].forEach(cx => { x.beginPath(); x.arc(cx, Y + 6, 9, Math.PI + 0.3, -0.3); x.stroke(); });
    x.fillStyle = '#6a1020'; x.beginPath(); x.arc(64, 80, 16, 0, Math.PI); x.closePath(); x.fill(); x.stroke();
  }
  // cheeks
  x.fillStyle = expr === 'angry' ? 'rgba(255,40,40,0.45)' : 'rgba(255,120,120,0.3)';
  x.beginPath(); x.ellipse(28, 76, 9, 6, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(100, 76, 9, 6, 0, 0, TAU); x.fill();
  if (o.mus) { x.fillStyle = '#2a1a14'; x.beginPath(); x.moveTo(64, 74); x.bezierCurveTo(50, 68, 36, 72, 34, 82); x.bezierCurveTo(44, 78, 54, 82, 64, 78); x.bezierCurveTo(74, 82, 84, 78, 94, 82); x.bezierCurveTo(92, 72, 78, 68, 64, 74); x.fill(); }
  if (o.gl) { x.strokeStyle = '#222'; x.lineWidth = 3.5; x.beginPath(); x.arc(L, Y, 15, 0, TAU); x.stroke(); x.beginPath(); x.arc(R, Y, 15, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(L + 15, Y); x.lineTo(R - 15, Y); x.stroke(); }
  if (o.fem && expr !== 'sleep' && expr !== 'dizzy' && expr !== 'happy') { x.strokeStyle = ink; x.lineWidth = 2.5; [[L - 9, Y - 10], [R + 9, Y - 10]].forEach(([a, b]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(a + (a < 64 ? -5 : 5), b - 4); x.stroke(); }); }
  const t = new THREE.CanvasTexture(c);
  return (_faceTex[key] = t);
}
const STAR_MAT = BM(0xffe14d);
function starGeo() {
  if (G._star) return G._star;
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.035 : 0.08, a = i / 10 * TAU + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return (G._star = new THREE.ShapeGeometry(s));
}

// ---------------------------------------------------------------- people
const SKIN_TONES = [0xf2c9a0, 0xe0a878, 0xc68650, 0x8d5a3a, 0xf6d6b8];
const SHIRTS = [0x3f8ff0, 0xff5a5a, 0x40c057, 0xffc233, 0x9a5aff, 0xff8a1f, 0x20c9b0, 0xffffff, 0xe64980];
const PANTS = [0x2b2f45, 0x4a3a2a, 0x3a4a6a, 0x5a5a5a, 0x1b1b22];
const HAIRS = [0x2a1a14, 0x5a3a1a, 0x9a9aa0, 0xd8d8d8, 0x1b1b1b, 0xa0522d];
class Person {
  constructor(o = {}) {
    this.o = o;
    this.pose = o.pose || 'stand';
    const g = this.group = new THREE.Group();
    const skin = TM(o.skin || pick(SKIN_TONES)), shirt = TM(o.shirt || pick(SHIRTS)), pants = TM(o.pants || pick(PANTS)), hairC = o.hair || pick(HAIRS);
    this.faceOpt = { mus: !!o.mus, gl: !!o.gl, fem: !!o.fem };
    const sit = this.pose === 'sit';
    const hipY = sit ? 0.52 : 0.92;
    this.body = new THREE.Group(); g.add(this.body);
    // legs
    this.legs = [-1, 1].map(s => {
      const p = new THREE.Group(); p.position.set(0.1 * s, hipY, 0); this.body.add(p);
      const leg = mesh(G.cyl(0.075, 0.065, 0.86, 8), pants, 0, -0.43, 0, p); outline(leg, 1.12);
      const shoe = box(0.13, 0.08, 0.24, TM(o.shoe || 0x2a2a30), 0, -0.86, 0.05, p);
      if (sit) p.rotation.x = -Math.PI / 2;
      return p;
    });
    // torso (slightly pear shaped for the uncles)
    const belly = o.belly || 1;
    const torso = mesh(G.cyl(0.21, 0.23 * belly, 0.62, 12), shirt, 0, hipY + 0.31, 0, this.body); outline(torso, 1.07);
    if (belly > 1.05) { const b = mesh(G.sph(0.2, 12, 10), shirt, 0, hipY + 0.2, 0.08, this.body); b.scale.set(1.05, 0.9, 0.9); }
    this.chest = hipY + 0.62;
    // arms
    this.arms = [-1, 1].map(s => {
      const p = new THREE.Group(); p.position.set(0.27 * s, this.chest - 0.04, 0); this.body.add(p);
      const up = mesh(G.cyl(0.06, 0.055, 0.56, 8), shirt, 0, -0.28, 0, p); outline(up, 1.12);
      mesh(G.sph(0.065, 8, 6), skin, 0, -0.58, 0, p);
      p.rotation.z = 0.12 * s;
      return p;
    });
    // head
    const hd = this.head = new THREE.Group(); hd.position.set(0, this.chest + 0.27, 0); hd.scale.setScalar(1.45); this.body.add(hd); // big cartoon heads read well from the street
    mesh(G.cyl(0.06, 0.07, 0.12, 8), skin, 0, -0.1, 0, hd);
    const skull = mesh(G.sph(0.17, 18, 14), skin, 0, 0.06, 0, hd); outline(skull, 1.06);
    this.faceMat = new THREE.MeshBasicMaterial({ map: faceTex('idle', this.faceOpt), transparent: true, depthWrite: false });
    const face = mesh(G.plane(0.27, 0.27), this.faceMat, 0, 0.06, 0.155, hd); face.renderOrder = 2;
    mesh(G.sph(0.035, 8, 6), TM(o.skin ? o.skin : 0xe0a878), 0, 0.035, 0.175, hd).material = skin; // nose
    [-1, 1].forEach(s => mesh(G.sph(0.035, 8, 6), skin, 0.165 * s, 0.05, 0, hd)); // ears
    const hairM = TM(hairC);
    const hairStyle = o.hairStyle || pick(['short', 'bald', 'cap', 'bun', 'curly']);
    if (hairStyle === 'short' || hairStyle === 'curly') { const h = mesh(G.cap(0.178, 1.3), hairM, 0, 0.07, -0.01, hd); h.scale.set(1, hairStyle === 'curly' ? 1.12 : 1, 1.02); if (hairStyle === 'curly') h.position.y = 0.09; }
    else if (hairStyle === 'bald') { [-1, 1].forEach(s => { const h = mesh(G.sph(0.07, 8, 6), hairM, 0.15 * s, 0.07, -0.05, hd); h.scale.set(0.5, 1, 1.4); }); }
    else if (hairStyle === 'cap') { mesh(G.cap(0.18, 1.4), TM(o.cap || pick([0xff3b5c, 0x3f8ff0, 0x1b1b22])), 0, 0.09, 0, hd); box(0.22, 0.02, 0.16, TM(o.cap || 0x1b1b22), 0, 0.12, 0.17, hd); }
    else if (hairStyle === 'bun') { mesh(G.sph(0.178, 14, 10), hairM, 0, 0.08, -0.02, hd).scale.set(1, 1, 1); this.faceMat.map = faceTex('idle', this.faceOpt); mesh(G.sph(0.08, 10, 8), hairM, 0, 0.24, -0.08, hd); }
    if (o.hat === 'scarf') { const sc = mesh(G.sph(0.19, 14, 10), TM(o.scarf || 0xd04a7a), 0, 0.07, -0.02, hd); sc.scale.set(1.05, 1.05, 1.05); }
    // a hat for winter
    if (o.beanie) { mesh(G.cap(0.185, 1.3), TM(o.beanie), 0, 0.09, 0, hd); mesh(G.sph(0.05, 8, 6), TM(0xffffff), 0, 0.29, 0, hd); }
    // dizzy stars
    this.stars = new THREE.Group(); hd.add(this.stars); this.stars.position.y = 0.3; this.stars.visible = false;
    for (let i = 0; i < 4; i++) { const s = mesh(starGeo(), STAR_MAT, Math.cos(i / 4 * TAU) * 0.22, 0, Math.sin(i / 4 * TAU) * 0.22, this.stars); s.renderOrder = 3; }
    shadowy(g, true, false);
    this.t = Math.random() * 10; this.state = o.state || 'idle'; this.st = 0; this.knock = 0; this.expr = ''; this.setExpr(this.state === 'sleep' ? 'sleep' : 'idle');
    this.walk = null; this.hitR = 0.2;
  }
  setExpr(e) { if (e === this.expr) return; this.expr = e; this.faceMat.map = faceTex(e, this.faceOpt); this.faceMat.needsUpdate = true; }
  headWorld(v) { return this.head.getWorldPosition(v || V3()).add(V3(0, 0.09, 0)); }
  react(kind) { this.state = kind; this.st = 0; }
  update(dt) {
    this.t += dt; this.st += dt;
    const t = this.t, s = this.state, A = this.arms, Lg = this.legs, hd = this.head;
    let bob = 0;
    hd.rotation.set(0, 0, 0); this.body.rotation.set(0, 0, 0);
    A[0].rotation.set(0, 0, -0.12); A[1].rotation.set(0, 0, 0.12);
    if (this.pose !== 'sit') { Lg[0].rotation.x = 0; Lg[1].rotation.x = 0; }
    this.stars.visible = false;
    if (s === 'idle') {
      bob = Math.sin(t * 1.6) * 0.008; hd.rotation.y = Math.sin(t * 0.5) * 0.2; this.setExpr('idle');
      if (this.o.prop === 'tea') { const k = Math.max(0, Math.sin(t * 0.7)); A[1].rotation.x = -1.2 - k * 0.9; A[1].rotation.z = 0.5; hd.rotation.x = -k * 0.15; }
    } else if (s === 'walk') {
      const w = t * 7; Lg[0].rotation.x = Math.sin(w) * 0.5; Lg[1].rotation.x = -Math.sin(w) * 0.5; A[0].rotation.x = -Math.sin(w) * 0.45; A[1].rotation.x = Math.sin(w) * 0.45; bob = Math.abs(Math.sin(w)) * 0.04; this.setExpr('idle');
    } else if (s === 'sleep') {
      bob = Math.sin(t * 1.2) * 0.01; hd.rotation.x = 0.25; hd.rotation.z = 0.15; this.setExpr('sleep');
      A[0].rotation.x = -1.75; A[1].rotation.x = -1.75; A[0].rotation.z = 0.3; A[1].rotation.z = -0.3;
    } else if (s === 'hit') {
      // knocked: head snaps back, dizzy stars, then gets angry
      const k = Math.exp(-this.st * 3.5);
      hd.rotation.x = -0.7 * k * Math.cos(this.st * 14); hd.rotation.z = 0.4 * k * Math.sin(this.st * 9);
      this.body.rotation.x = -0.25 * k;
      A[0].rotation.z = -1.2 * k - 0.1; A[1].rotation.z = 1.2 * k + 0.1;
      this.setExpr(this.st < 1.6 ? 'dizzy' : 'angry');
      this.stars.visible = this.st < 1.6; this.stars.rotation.y = t * 5;
      if (this.st > 1.6) this.state = 'angry', this.st = 0;
    } else if (s === 'shock') {
      this.setExpr('shock'); bob = Math.max(0, Math.sin(Math.min(1, this.st * 3) * Math.PI)) * 0.2;
      A[0].rotation.z = -2.4; A[1].rotation.z = 2.4;
      if (this.st > 1.1) this.state = 'angry', this.st = 0;
    } else if (s === 'angry') {
      this.setExpr('angry');
      // shakes a fist at the player, stomps
      A[1].rotation.x = -2.6 + Math.sin(t * 22) * 0.25; A[1].rotation.z = 0.3;
      A[0].rotation.z = -0.5 + Math.sin(t * 22) * 0.1;
      hd.rotation.z = Math.sin(t * 18) * 0.06; bob = Math.abs(Math.sin(t * 9)) * 0.05;
      if (this.st > 4.5 && !this.o.stayAngry) { this.state = this.o.after || 'idle'; this.st = 0; }
    } else if (s === 'laugh') {
      this.setExpr('happy'); bob = Math.abs(Math.sin(t * 14)) * 0.04; hd.rotation.x = -0.2; A[0].rotation.z = -0.4; A[1].rotation.z = 0.4;
    }
    this.body.position.y = bob;
    if (this.walk) {
      const W = this.walk;
      if (this.state === 'walk') {
        this.group.position.x += W.dir * W.speed * dt;
        if (this.group.position.x > W.x1) W.dir = -1; else if (this.group.position.x < W.x0) W.dir = 1;
        this.group.rotation.y = lerp(this.group.rotation.y, W.dir * Math.PI / 2, 1 - Math.exp(-dt * 8));
      } else this.group.rotation.y = lerp(this.group.rotation.y, 0, 1 - Math.exp(-dt * 8));
      if (this.state === 'idle') { this.state = 'walk'; }
    }
  }
}

// ---------------------------------------------------------------- the cat
function catTexture(col, stripe) {
  const [c, x] = cvs(128, 64);
  x.fillStyle = col; x.fillRect(0, 0, 128, 64);
  if (stripe) { x.fillStyle = stripe; for (let i = 0; i < 128; i += 14) { x.beginPath(); x.moveTo(i, 0); x.quadraticCurveTo(i + 6, 32, i, 64); x.lineTo(i + 5, 64); x.quadraticCurveTo(i + 11, 32, i + 5, 0); x.fill(); } }
  return ctex(c);
}
class Cat {
  constructor(o = {}) {
    const g = this.group = new THREE.Group();
    const variant = o.variant || pick(['ginger', 'black', 'grey', 'calico']);
    const cols = { ginger: ['#f29a3b', '#c46a1c'], black: ['#2a2a32', null], grey: ['#9aa0aa', '#6a707a'], calico: ['#f4ecd8', '#d0843a'] }[variant];
    const m = new THREE.MeshToonMaterial({ map: catTexture(cols[0], cols[1]), gradientMap: GRAD });
    const light = TM(variant === 'black' ? 0x3a3a42 : 0xfff4e0);
    this.rig = new THREE.Group(); g.add(this.rig);
    const body = this.bodyM = mesh(G.sph(0.2, 16, 12), m, 0, 0.26, 0, this.rig); body.scale.set(1.55, 0.95, 0.95); outline(body, 1.06);
    const hd = this.head = new THREE.Group(); hd.position.set(0.3, 0.42, 0); this.rig.add(hd);
    const sk = mesh(G.sph(0.14, 14, 12), m, 0, 0, 0, hd); outline(sk, 1.07);
    [-1, 1].forEach(s => { const e = mesh(G.cone(0.06, 0.12, 4), m, 0.0, 0.13, 0.07 * s, hd); e.rotation.x = 0.35 * s; });
    mesh(G.sph(0.07, 10, 8), light, 0.1, -0.04, 0, hd).scale.set(0.8, 0.7, 1.2);
    // face looks at the camera (+z) while the body walks along x
    this.faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    this.faceCan = cvs(64, 64); this.faceT = new THREE.CanvasTexture(this.faceCan[0]); this.faceMat.map = this.faceT;
    const f = mesh(G.plane(0.22, 0.22), this.faceMat, 0.04, 0, 0.135, hd); f.renderOrder = 2;
    this.legs = [];
    [[0.18, 0.09], [0.18, -0.09], [-0.18, 0.09], [-0.18, -0.09]].forEach(([x, z]) => { const p = new THREE.Group(); p.position.set(x, 0.2, z); this.rig.add(p); mesh(G.cyl(0.04, 0.035, 0.22, 6), m, 0, -0.1, 0, p); mesh(G.sph(0.045, 6, 5), light, 0, -0.21, 0.01, p); this.legs.push(p); });
    this.tail = new THREE.Group(); this.tail.position.set(-0.3, 0.32, 0); this.rig.add(this.tail);
    this.tailSegs = [];
    let parent = this.tail;
    for (let i = 0; i < 6; i++) { const s = new THREE.Group(); s.position.set(i ? -0.07 : 0, 0, 0); parent.add(s); mesh(G.sph(0.04 - i * 0.003, 6, 5), m, -0.035, 0, 0, s); this.tailSegs.push(s); parent = s; }
    shadowy(g, true, false);
    this.state = o.state || 'walk'; this.st = 0; this.t = Math.random() * 9; this.dir = 1; this.speed = o.speed || 0.6;
    this.x0 = o.x0 == null ? -2 : o.x0; this.x1 = o.x1 == null ? 2 : o.x1; this.baseY = 0; this.vy = 0; this.y = 0; this.face('idle'); this.gone = false;
  }
  face(e) {
    if (this._face === e) return; this._face = e;
    const [c, x] = this.faceCan; x.clearRect(0, 0, 64, 64); x.lineCap = 'round';
    const ink = '#1b0f22';
    if (e === 'sleep') { x.strokeStyle = ink; x.lineWidth = 2.5; [22, 42].forEach(cx => { x.beginPath(); x.arc(cx, 28, 6, 0.2, Math.PI - 0.2); x.stroke(); }); }
    else if (e === 'shock') { [22, 42].forEach(cx => { x.fillStyle = '#ffe14d'; x.beginPath(); x.arc(cx, 26, 9, 0, TAU); x.fill(); x.strokeStyle = ink; x.lineWidth = 2; x.stroke(); x.fillStyle = ink; x.beginPath(); x.arc(cx, 26, 2.5, 0, TAU); x.fill(); }); x.fillStyle = '#7a1020'; x.beginPath(); x.ellipse(32, 46, 6, 8, 0, 0, TAU); x.fill(); }
    else if (e === 'angry') { [22, 42].forEach((cx, i) => { x.fillStyle = '#9adf4a'; x.beginPath(); x.ellipse(cx, 28, 7, 5, 0, 0, TAU); x.fill(); x.fillStyle = ink; x.fillRect(cx - 1, 23, 2, 10); x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 8, i ? 18 : 22); x.lineTo(cx + 8, i ? 22 : 18); x.stroke(); }); x.fillStyle = '#7a1020'; x.beginPath(); x.moveTo(22, 42); x.lineTo(42, 42); x.lineTo(32, 52); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(24, 42); x.lineTo(27, 47); x.lineTo(30, 42); x.moveTo(34, 42); x.lineTo(37, 47); x.lineTo(40, 42); x.fill(); }
    else { [22, 42].forEach(cx => { x.fillStyle = '#9adf4a'; x.beginPath(); x.ellipse(cx, 28, 7, 8, 0, 0, TAU); x.fill(); x.fillStyle = ink; x.beginPath(); x.ellipse(cx, 28, 2, 6, 0, 0, TAU); x.fill(); }); }
    x.fillStyle = '#ff8aa0'; x.beginPath(); x.moveTo(28, 38); x.lineTo(36, 38); x.lineTo(32, 42); x.fill();
    x.strokeStyle = ink; x.lineWidth = 1.5; [[-1, 36], [-1, 40], [1, 36], [1, 40]].forEach(([s, y]) => { x.beginPath(); x.moveTo(32 + 8 * s, y); x.lineTo(32 + 26 * s, y - 2 + (y - 38)); x.stroke(); });
    this.faceT.needsUpdate = true;
  }
  startle() { this.state = 'jump'; this.st = 0; this.vy = 4.2; this.face('shock'); }
  update(dt) {
    this.t += dt; this.st += dt;
    const t = this.t, s = this.state;
    let puff = 1, arch = 0;
    this.tailSegs.forEach((sg, i) => { sg.rotation.z = (s === 'jump' ? 0.25 : 0.12 + Math.sin(t * 2.5 + i * 0.6) * 0.15); sg.rotation.y = Math.sin(t * 1.7 + i) * 0.1; });
    if (s === 'walk' || s === 'run') {
      const sp = s === 'run' ? 3.6 : this.speed;
      const w = t * (s === 'run' ? 20 : 9);
      this.legs.forEach((l, i) => l.rotation.z = Math.sin(w + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.5);
      this.group.position.x += this.dir * sp * dt;
      if (s === 'walk') { if (this.group.position.x > this.x1) this.dir = -1; else if (this.group.position.x < this.x0) this.dir = 1; }
      else if (Math.abs(this.group.position.x) > 9) { this.gone = true; this.group.visible = false; }
      this.rig.rotation.y = lerp(this.rig.rotation.y, this.dir > 0 ? 0 : Math.PI, 1 - Math.exp(-dt * 10));
      this.head.rotation.y = (this.dir > 0 ? -0.9 : 0.9) * (s === 'run' ? 0.2 : 1); // keep the face toward the camera
      this.face(s === 'run' ? 'angry' : 'idle');
      this.rig.position.y = Math.abs(Math.sin(w)) * 0.015;
    } else if (s === 'sleep') {
      this.legs.forEach(l => l.rotation.z = 1.2); this.rig.position.y = -0.1; this.face('sleep');
      this.bodyM.scale.y = 0.95 + Math.sin(t * 2) * 0.03; this.head.rotation.y = -1.2; this.head.position.y = 0.32;
    } else if (s === 'jump') {
      // cartoon startle: shoots straight up with an arched, puffed-up back, then lands on its feet
      this.vy -= 12 * dt; this.y += this.vy * dt;
      if (this.y <= 0 && this.vy < 0) { this.y = 0; this.state = 'hiss'; this.st = 0; }
      puff = 1.35; arch = 1;
      this.legs.forEach((l, i) => l.rotation.z = (i < 2 ? -0.6 : 0.6));
      this.rig.rotation.z = Math.sin(this.st * 20) * 0.15;
      this.head.position.y = 0.42; this.head.rotation.y = 0;
    } else if (s === 'hiss') {
      puff = 1.25; arch = 1; this.face('angry'); this.rig.rotation.z = 0; this.head.rotation.y = 0;
      this.rig.position.x = Math.sin(this.st * 40) * 0.01;
      if (this.st > 1.3) { this.state = 'run'; this.st = 0; this.dir = this.group.position.x > 0 ? 1 : -1; }
    }
    this.group.position.y = this.baseY + this.y;
    const k = lerp(this.bodyM.userData.p || 1, puff, 1 - Math.exp(-dt * 12)); this.bodyM.userData.p = k;
    if (s !== 'sleep') { this.bodyM.scale.set(1.55, 0.95 * k + arch * 0.25, 0.95 * k); this.bodyM.position.y = 0.26 + arch * 0.08; }
  }
}

// ---------------------------------------------------------------- satellite dish
function makeDish() {
  const g = new THREE.Group();
  const white = TM(0xe8ecf0), grey = TM(0x8a929c);
  const mount = new THREE.Group(); g.add(mount);
  box(0.08, 0.5, 0.08, grey, 0, -0.2, -0.05, mount);
  const head = new THREE.Group(); head.position.set(0, 0.1, 0.05); mount.add(head);
  const bowlGeo = new THREE.SphereGeometry(0.75, 24, 10, 0, TAU, 0, 0.62);
  const bowl = mesh(bowlGeo, new THREE.MeshToonMaterial({ color: 0xf2f4f6, gradientMap: GRAD, side: THREE.DoubleSide }), 0, 0, 0.55, head);
  bowl.rotation.x = -Math.PI / 2; bowl.scale.set(0.62, 0.62, 0.62);
  const rim = mesh(G.tor(0.27, 0.018, 6, 28), grey, 0, 0, 0.3, head);
  const arm = mesh(G.cyl(0.015, 0.015, 0.5, 6), grey, 0, -0.12, 0.48, head); arm.rotation.x = 1.1;
  box(0.07, 0.07, 0.12, TM(0x3a3a44), 0, 0.0, 0.68, head);
  // a cheeky brand-less logo dot
  mesh(G.sph(0.03, 8, 6), TM(0xff3b5c), 0.12, 0.12, 0.33, head);
  shadowy(g, true, false);
  g.userData.head = head;
  return g;
}

// ---------------------------------------------------------------- flower pot
function makePot(col) {
  const g = new THREE.Group();
  const pot = mesh(G.cyl(0.17, 0.12, 0.26, 12), TM(0xc4643a), 0, 0.13, 0, g); outline(pot, 1.08);
  mesh(G.tor(0.17, 0.025, 6, 16), TM(0xb0532a), 0, 0.26, 0, g).rotation.x = Math.PI / 2;
  mesh(G.cyl(0.16, 0.16, 0.02, 12), TM(0x4a2e1a), 0, 0.25, 0, g);
  for (let i = 0; i < 6; i++) { const l = mesh(G.sph(0.09, 8, 6), TM(0x3f9a4a), rand(-0.1, 0.1), 0.34 + rand(0, 0.12), rand(-0.08, 0.08), g); l.scale.set(1, 1.3, 1); }
  for (let i = 0; i < 4; i++) mesh(G.sph(0.045, 8, 6), TM(col || pick([0xff4a6a, 0xffd34d, 0xb08aff, 0xffffff])), rand(-0.12, 0.12), 0.45 + rand(0, 0.12), rand(-0.05, 0.1), g);
  shadowy(g, true, false);
  return g;
}

// ---------------------------------------------------------------- laundry
function shirtTexture(col, kind) {
  const [c, x] = cvs(128, 128);
  x.clearRect(0, 0, 128, 128);
  x.fillStyle = col; x.strokeStyle = '#1b0f22'; x.lineWidth = 4; x.lineJoin = 'round';
  x.beginPath();
  if (kind === 'pants') { x.moveTo(30, 6); x.lineTo(98, 6); x.lineTo(108, 122); x.lineTo(70, 122); x.lineTo(64, 50); x.lineTo(58, 122); x.lineTo(20, 122); x.closePath(); }
  else if (kind === 'sock') { x.moveTo(50, 6); x.lineTo(78, 6); x.lineTo(78, 90); x.quadraticCurveTo(80, 120, 50, 118); x.lineTo(30, 118); x.quadraticCurveTo(20, 96, 50, 92); x.closePath(); }
  else { x.moveTo(40, 8); x.quadraticCurveTo(64, 22, 88, 8); x.lineTo(122, 26); x.lineTo(110, 52); x.lineTo(96, 46); x.lineTo(96, 122); x.lineTo(32, 122); x.lineTo(32, 46); x.lineTo(18, 52); x.lineTo(6, 26); x.closePath(); }
  x.fill(); x.stroke();
  if (kind === 'shirt') { x.fillStyle = 'rgba(255,255,255,0.85)'; x.font = 'bold 40px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.fillText(String(pick([7, 9, 10, 11])), 64, 92); }
  if (kind === 'dots') { x.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(rand(38, 92), rand(30, 116), 4, 0, TAU); x.fill(); } }
  return ctex(c);
}
function makeLaundry(x0, x1, y, z) {
  const g = new THREE.Group();
  const len = x1 - x0, rope = mesh(G.cyl(0.012, 0.012, len, 4), TM(0xeeeeee), (x0 + x1) / 2, y, z, g); rope.rotation.z = Math.PI / 2;
  const items = [];
  const kinds = ['shirt', 'pants', 'sock', 'dots', 'shirt', 'sock'];
  let x = x0 + 0.35;
  while (x < x1 - 0.4) {
    const kind = pick(kinds), w = kind === 'sock' ? 0.35 : 0.8;
    const m = new THREE.MeshToonMaterial({ map: shirtTexture('#' + pick(SHIRTS).toString(16).padStart(6, '0'), kind), gradientMap: GRAD, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const piv = new THREE.Group(); piv.position.set(x + w / 2, y, z); g.add(piv);
    const cl = mesh(G.plane(w, w), m, 0, -w / 2 + 0.03, 0, piv); cl.castShadow = true;
    box(0.03, 0.07, 0.03, TM(0xffd34d), -w * 0.3, 0, 0.01, piv); box(0.03, 0.07, 0.03, TM(0xffd34d), w * 0.3, 0, 0.01, piv);
    items.push({ piv, w, kind, sw: 0, sv: 0, t: Math.random() * 5, falling: false });
    x += w + 0.12;
  }
  return { group: g, items };
}

// ---------------------------------------------------------------- trash can
function makeBin() {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.36, 0.3, 1.0, 18, 1, true), new THREE.MeshToonMaterial({ color: 0x3a8a4a, gradientMap: GRAD, side: THREE.DoubleSide }), 0, 0.5, 0, g);
  mesh(G.cyl(0.3, 0.3, 0.02, 16), TM(0x1b2a1e), 0, 0.02, 0, g);
  mesh(G.tor(0.36, 0.03, 6, 24), TM(0x2a6a3a), 0, 1.0, 0, g).rotation.x = Math.PI / 2;
  [0.25, 0.7].forEach(y => mesh(G.tor(0.335 - (y > 0.5 ? 0 : 0.02), 0.012, 4, 24), TM(0x2a6a3a), 0, y, 0, g).rotation.x = Math.PI / 2);
  // a lid hanging open at the back
  const lid = mesh(G.cyl(0.38, 0.38, 0.04, 18), TM(0x2a6a3a), 0, 1.25, -0.42, g); lid.rotation.x = -1.3;
  shadowy(g, true, true);
  // some rubbish inside
  mesh(G.sph(0.12, 6, 5), TM(0x8a8a6a), 0.1, 0.62, 0.05, g); mesh(G.sph(0.1, 6, 5), TM(0xd8d0b0), -0.1, 0.6, -0.05, g);
  return g;
}

function makeDumpster(W, D, h) {
  const g = new THREE.Group();
  const green = TM(0x2f7a46), dark = TM(0x1f5030);
  const inside = new THREE.MeshToonMaterial({ color: 0x24402c, gradientMap: GRAD, side: THREE.BackSide });
  const shell = box(W, h, D, inside, 0, h / 2, 0, g);
  // outer walls (open top)
  [[0, D / 2], [0, -D / 2]].forEach(([x, z]) => { const m = box(W, h, 0.05, green, x, h / 2, z, g); outline(m, 1.02); });
  [[-W / 2, 0], [W / 2, 0]].forEach(([x, z]) => box(0.05, h, D, green, x, h / 2, z, g));
  box(W + 0.08, 0.08, 0.1, dark, 0, h, D / 2, g); box(W + 0.08, 0.08, 0.1, dark, 0, h, -D / 2, g);
  [-W / 2, W / 2].forEach(x => box(0.1, 0.08, D, dark, x, h, 0, g));
  for (let i = -2; i <= 2; i++) box(0.04, h * 0.8, 0.02, dark, i * W / 5, h / 2, D / 2 + 0.03, g);
  // the lid propped up at the back
  const lid = box(W + 0.06, 1.0, 0.06, TM(0x3a8a4a), 0, h + 0.5, -D / 2 - 0.08, g); lid.rotation.x = -0.08; outline(lid, 1.02);
  [-W / 2 + 0.25, W / 2 - 0.25].forEach(x => [-D / 2 + 0.15, D / 2 - 0.15].forEach(z => { const w = mesh(G.cyl(0.08, 0.08, 0.06, 10), TM(0x1b1b22), x, 0.0, z, g); w.rotation.z = Math.PI / 2; }));
  // rubbish
  mesh(G.sph(0.22, 7, 5), TM(0x2a2a2a), -0.3, h * 0.45, 0.1, g); mesh(G.sph(0.18, 7, 5), TM(0xd8d0b0), 0.35, h * 0.42, -0.15, g); box(0.3, 0.2, 0.25, TM(0xb08a5a), 0.05, h * 0.5, 0.2, g);
  const t = new THREE.Mesh(G.plane(0.9, 0.3), new THREE.MeshBasicMaterial({ map: signTexture('RECYCLE', '#2f7a46', '#ffffff') })); t.position.set(0, h * 0.55, D / 2 + 0.035); g.add(t);
  shadowy(g, true, true);
  return g;
}

// ---------------------------------------------------------------- pigeons
function makePigeon() {
  const g = new THREE.Group();
  const grey = TM(0x8a92a4), dark = TM(0x5a6070);
  const b = mesh(G.sph(0.1, 10, 8), grey, 0, 0.1, 0, g); b.scale.set(1.4, 1, 1); outline(b, 1.1);
  const h = mesh(G.sph(0.06, 8, 6), TM(0x6a7a8a), 0.12, 0.2, 0, g);
  mesh(G.cone(0.02, 0.05, 5), TM(0xffb02e), 0.18, 0.2, 0, g).rotation.z = -Math.PI / 2;
  mesh(G.sph(0.012, 4, 4), BM(0x000000), 0.15, 0.22, 0.04, g);
  const wl = mesh(G.box(0.16, 0.02, 0.1), dark, -0.02, 0.15, 0.08, g), wr = mesh(G.box(0.16, 0.02, 0.1), dark, -0.02, 0.15, -0.08, g);
  mesh(G.sph(0.04, 6, 5), TM(0x5aa08a), 0.08, 0.15, 0, g); // neck sheen
  g.userData = { wl, wr, vel: V3(), fly: false, t: Math.random() * 5 };
  return g;
}

// ---------------------------------------------------------------- vehicles
function makeCar(col) {
  const g = new THREE.Group();
  const paint = TM(col || pick([0xff3b5c, 0x3f8ff0, 0xffc233, 0xffffff, 0x40c057]));
  const b = box(3.6, 0.7, 1.7, paint, 0, 0.6, 0, g); outline(b, 1.03);
  const cab = box(2.0, 0.6, 1.5, paint, -0.2, 1.22, 0, g); outline(cab, 1.04);
  const glass = TM(0x9ad0ff);
  box(1.85, 0.46, 1.52, glass, -0.2, 1.22, 0, g);
  [-1.2, 1.2].forEach(x => [-0.8, 0.8].forEach(z => { const w = mesh(G.cyl(0.32, 0.32, 0.25, 14), TM(0x1b1b22), x, 0.32, z, g); w.rotation.x = Math.PI / 2; mesh(G.cyl(0.15, 0.15, 0.26, 10), TM(0xc0c8d0), x, 0.32, z, g).rotation.x = Math.PI / 2; }));
  const lights = [];
  [-0.55, 0.55].forEach(z => { lights.push(box(0.06, 0.16, 0.3, BM(0xffe080), 1.81, 0.72, z, g)); lights.push(box(0.06, 0.16, 0.3, BM(0xff3030), -1.81, 0.72, z, g)); });
  shadowy(g, true, false);
  g.userData.lights = lights;
  return g;
}
function makeBus() {
  const g = new THREE.Group();
  const paint = TM(0xffb020), white = TM(0xf4f0e8);
  const b = box(8.5, 2.2, 2.4, paint, 0, 1.55, 0, g); outline(b, 1.015);
  box(8.52, 0.25, 2.42, white, 0, 2.2, 0, g);
  for (let i = 0; i < 6; i++) box(1.1, 0.8, 2.44, TM(0x6aa6d8), -3.3 + i * 1.35, 1.95, 0, g);
  box(0.06, 1.0, 2.0, TM(0x6aa6d8), 4.26, 1.9, 0, g);
  const sign = mesh(G.plane(2.6, 0.5), new THREE.MeshBasicMaterial({ map: signTexture('42  CITY', '#1b1b22', '#ffd34d') }), 0, 2.45, 1.22, g);
  [-2.8, 2.8].forEach(x => [-1.1, 1.1].forEach(z => { const w = mesh(G.cyl(0.5, 0.5, 0.3, 14), TM(0x1b1b22), x, 0.5, z, g); w.rotation.x = Math.PI / 2; }));
  shadowy(g, true, false);
  return g;
}

// ---------------------------------------------------------------- street furniture
function makeTree(snow) {
  const g = new THREE.Group();
  mesh(G.cyl(0.12, 0.18, 2.6, 8), TM(0x6a4a2a), 0, 1.3, 0, g);
  const leaf = TM(snow ? 0xe8f0f8 : pick([0x3f9a4a, 0x4aa84a, 0x2f8a3a]));
  [[0, 3.0, 0, 1.0], [0.6, 2.6, 0.2, 0.7], [-0.6, 2.7, -0.1, 0.75], [0.1, 3.6, 0.1, 0.7], [0, 2.5, 0.5, 0.6]].forEach(([x, y, z, r]) => { const s = mesh(G.sph(r, 12, 10), leaf, x, y, z, g); outline(s, 1.04); });
  shadowy(g, true, false);
  return g;
}
function makeLamp(night) {
  const g = new THREE.Group();
  const iron = TM(0x2a2e3a);
  mesh(G.cyl(0.06, 0.09, 4.2, 8), iron, 0, 2.1, 0, g);
  const arm = box(0.8, 0.06, 0.06, iron, 0.35, 4.15, 0, g);
  const hood = mesh(G.cone(0.25, 0.25, 8), iron, 0.72, 4.05, 0, g);
  const bulb = mesh(G.sph(0.12, 10, 8), BM(night ? 0xfff0b0 : 0xf8f0d8), 0.72, 3.92, 0, g);
  shadowy(g, true, false);
  if (night) { const l = new THREE.PointLight(0xffd890, 0.9, 8, 2); l.position.set(0.72, 3.8, 0); g.add(l); }
  return g;
}
function makeTeaSet() {
  const g = new THREE.Group();
  const table = mesh(G.cyl(0.3, 0.3, 0.04, 16), TM(0xf0e8d8), 0, 0.62, 0, g);
  mesh(G.cyl(0.04, 0.05, 0.6, 6), TM(0x8a8a90), 0, 0.31, 0, g);
  // tulip tea glass on a saucer
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.035 + 0.02 * Math.cos(t * Math.PI * 1.2) + t * 0.012, t * 0.13)); }
  const glass = mesh(new THREE.LatheGeometry(pts, 12), new THREE.MeshToonMaterial({ color: 0xc84a1a, gradientMap: GRAD, transparent: true, opacity: 0.85 }), 0.05, 0.65, 0.05, g);
  mesh(G.cyl(0.07, 0.06, 0.012, 12), TM(0xffffff), 0.05, 0.645, 0.05, g);
  mesh(G.cyl(0.08, 0.1, 0.16, 12), TM(0xd04a3a), -0.14, 0.72, -0.06, g); // teapot
  shadowy(g, true, false);
  g.userData.glass = glass;
  return g;
}
function newspaperTexture() {
  const [c, x] = cvs(256, 192);
  x.fillStyle = '#f2ecdc'; x.fillRect(0, 0, 256, 192);
  x.fillStyle = '#1b1b22'; x.font = 'bold 30px Georgia, serif'; x.textAlign = 'center'; x.fillText('DAILY KICK', 128, 34);
  x.fillRect(10, 42, 236, 3);
  x.font = 'bold 18px Georgia, serif'; x.fillText('LOCAL CAT SEEN ON WALL', 128, 66);
  for (let col = 0; col < 3; col++) for (let i = 0; i < 9; i++) x.fillRect(12 + col * 80, 80 + i * 11, 70 - (i % 3) * 8, 4);
  x.fillStyle = '#8a8a90'; x.fillRect(170, 80, 70, 50);
  return ctex(c);
}
