// =====================================================================
//  Gameplay: football physics (gravity, drag, Magnus curve, wind),
//  swipe-to-kick input, target reactions, scoring, juice, camera
// =====================================================================
const GRAV = 9.8, MAGNUS = 4.2, DRAG = 0.07;
const _acc = V3(), _tmp = V3(), _q = new THREE.Quaternion(), _axis = V3(), _n = V3();

// ---------------------------------------------------------------- the football
const Ball = {
  group: new THREE.Group(), mesh: null, mat: null,
  pos: V3(), vel: V3(), spin: 0, state: 'held', t: 0, restT: 0, T: null, flags: {}, squashT: 1, squashAxis: 'z', shotId: 0, inT: 0,
  init() {
    this.mat = new THREE.MeshToonMaterial({ map: ballTexture('classic'), gradientMap: GRAD, emissive: 0x000000 });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 32, 20), this.mat);
    this.mesh.castShadow = true;
    outline(this.mesh, 1.08);
    this.group.add(this.mesh); scene.add(this.group);
    // soft blob under the ball so it always reads against the ground
    this.blob = new THREE.Mesh(G.plane(1, 1), new THREE.MeshBasicMaterial({ map: TEX_SOFT, color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; scene.add(this.blob);
    this.setSkin(Save.data.skin);
  },
  setSkin(id) {
    const s = SKINS.find(k => k.id === id) || SKINS[0];
    this.skin = s;
    this.mat.map = ballTexture(s.id);
    this.mat.emissive.setHex(s.glow || 0x000000); this.mat.emissiveIntensity = s.glow ? 0.35 : 0;
    this.mat.needsUpdate = true;
  },
  rest() { return V3(0, 0.15 + BALL_R, BALL_Z); },
  reset() {
    this.state = 'held'; this.pos.copy(this.rest()); this.vel.set(0, 0, 0); this.spin = 0; this.t = 0; this.restT = 0; this.T = null; this.flags = { hits: 0 }; this.inT = 0;
    this.mesh.quaternion.identity(); this.group.scale.set(1, 1, 1); this.group.visible = true;
    this.shotId++;
  },
  squash(axis, amt = 0.3) { this.squashT = 0; this.squashAxis = axis; this.squashAmt = amt; },
  visuals(dt, t) {
    const p = this.pos;
    if (this.state === 'held') { p.copy(this.rest()); this.mesh.rotation.y += dt * 0.4; }
    this.group.position.copy(p);
    const sp = this.vel.length();
    if (this.state !== 'held' && sp > 0.1) {
      _axis.set(this.vel.z, 0, -this.vel.x).normalize(); if (_axis.lengthSq() < 0.5) _axis.set(1, 0, 0);
      _q.setFromAxisAngle(_axis, (sp / BALL_R) * dt * 0.5); this.mesh.quaternion.premultiply(_q);
      if (Math.abs(this.spin) > 0.05) { _axis.set(0, 1, 0); _q.setFromAxisAngle(_axis, this.spin * 22 * dt); this.mesh.quaternion.premultiply(_q); }
    }
    if (this.squashT < 1) {
      this.squashT = Math.min(1, this.squashT + dt / 0.16);
      const k = this.squashT, a = this.squashAmt * Math.pow(1 - k, 2) * Math.cos(k * 9);
      const s = this.group.scale; s.set(1 + a * 0.5, 1 + a * 0.5, 1 + a * 0.5); s[this.squashAxis] = 1 - a;
    } else this.group.scale.set(1, 1, 1);
    const gy = groundY(p.z) + 0.012, h = p.y - gy;
    this.blob.visible = this.group.visible && this.state !== 'in' && h < 6;
    this.blob.position.set(p.x, gy, p.z); const s = 0.3 + h * 0.05; this.blob.scale.set(s, s, 1); this.blob.material.opacity = clamp(0.4 - h * 0.05, 0.05, 0.4);
  }
};
function groundY(z) { return (z < STREET.z0 || z > STREET.z1) ? 0.15 : 0; }

// ---------------------------------------------------------------- the kicker's foot (appears for a moment at each kick)
const Foot = {
  g: null, t: 1,
  init() {
    const g = this.g = new THREE.Group();
    const sock = mesh(G.cyl(0.07, 0.065, 0.5, 10), TM(0xffffff), 0, 0.3, 0, g); outline(sock, 1.1);
    const shoe = box(0.15, 0.11, 0.32, TM(0xff3b5c), 0, 0.04, -0.06, g); outline(shoe, 1.06);
    box(0.155, 0.03, 0.33, TM(0xffffff), 0, -0.02, -0.06, g);
    g.visible = false; scene.add(g);
  },
  kick(aim) { this.t = 0; this.ang = aim.ang; this.g.visible = true; },
  update(dt) {
    if (this.t >= 1) { this.g.visible = false; return; }
    this.t += dt / 0.45;
    const k = this.t, swing = k < 0.25 ? -1.3 + (k / 0.25) * 2.1 : 0.8 - (k - 0.25) * 0.4;
    const b = Ball.rest();
    this.g.position.set(b.x + 0.12 - Math.sin(this.ang) * 0.1, 0.2, b.z + 0.25);
    this.g.rotation.set(swing, this.ang, 0);
    this.g.position.z += Math.sin(swing) * -0.25; this.g.position.y += Math.max(0, -swing) * 0.05;
    this.g.traverse(m => { if (m.material && m.material.transparent !== undefined) {} });
    if (k > 0.8) this.g.visible = Math.random() < 0.5;
  }
};

// ---------------------------------------------------------------- aiming guide
const Guide = {
  pts: null, geo: null, N: 46,
  init() {
    this.geo = new THREE.BufferGeometry(); this.arr = new Float32Array(this.N * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.arr, 3));
    this.pts = new THREE.Points(this.geo, new THREE.PointsMaterial({ map: TEX_SOFT, size: 0.2, color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false }));
    this.pts.renderOrder = 10; this.pts.frustumCulled = false; this.pts.visible = false; scene.add(this.pts);
  },
  show(aim) {
    const frac = Game.cfg.guide == null ? 1 : Game.cfg.guide;
    if (!aim || frac <= 0) { this.hide(); return; }
    const p = Ball.rest(), v = launchVel(aim), dt = 1 / 60, path = [];
    for (let i = 0; i < 240; i++) {
      stepAcc(v, aim.spin, _acc, true);
      v.addScaledVector(_acc, dt); v.multiplyScalar(1 - DRAG * dt); p.addScaledVector(v, dt);
      if (i % 2 === 0) path.push(p.clone());
      if (p.z <= 0.1 || p.y < 0) break;
    }
    const count = Math.max(2, Math.floor(path.length * frac));
    const step = Math.max(1, Math.ceil(count / this.N));
    let k = 0;
    for (let i = 0; i < count && k < this.N; i += step, k++) { this.arr[k * 3] = path[i].x; this.arr[k * 3 + 1] = path[i].y; this.arr[k * 3 + 2] = path[i].z; }
    this.geo.setDrawRange(0, k); this.geo.attributes.position.needsUpdate = true;
    this.pts.visible = true;
  },
  hide() { if (this.pts) this.pts.visible = false; }
};
function launchVel(a) {
  const s = lerp(9.5, 26, a.p), el = lerp(0.12, 0.9, a.p);
  const vh = s * Math.cos(el);
  return V3(vh * Math.sin(a.ang) + a.spin * 1.9, s * Math.sin(el), -vh * Math.cos(a.ang));
}
// gravity + Magnus side force (spin) + wind
function stepAcc(v, spin, out, flying) {
  out.set(0, -GRAV, 0);
  if (flying) { const sp = Math.min(1.3, Math.hypot(v.x, v.z) / 18); out.x += -spin * MAGNUS * sp + World.wind * 0.85; }
  return out;
}

// ---------------------------------------------------------------- swipe input
const Input = {
  down: false, path: [], id: null, aim: null,
  init() {
    canvas.addEventListener('pointerdown', e => this.start(e));
    window.addEventListener('pointermove', e => this.move(e));
    window.addEventListener('pointerup', e => this.end(e));
    window.addEventListener('pointercancel', e => this.end(e, true));
  },
  local(e) { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; },
  start(e) {
    Sfx.init();
    if (Game.mode !== 'play' || Ball.state !== 'held' || Game.lock > 0) return;
    this.down = true; this.id = e.pointerId; this.path = [this.local(e)]; this.aim = null;
    $('hint').classList.add('hidden');
  },
  move(e) {
    if (!this.down || e.pointerId !== this.id) return;
    this.path.push(this.local(e)); if (this.path.length > 90) this.path.splice(1, 1);
    this.aim = this.compute();
    $('power').classList.toggle('on', !!this.aim.valid);
    $('powerFill').style.height = (this.aim.p * 100).toFixed(0) + '%';
    if (this.aim.valid) Guide.show(this.aim); else Guide.hide();
  },
  end(e, cancel) {
    if (!this.down || e.pointerId !== this.id) return;
    this.down = false;
    $('power').classList.remove('on'); Guide.hide();
    if (cancel || Game.mode !== 'play' || Ball.state !== 'held') return;
    this.path.push(this.local(e));
    const a = this.compute();
    if (a.valid) Game.kick(a);
  },
  compute() {
    const s = this.path[0], e = this.path[this.path.length - 1], H = VIEW_H;
    const dx = (e.x - s.x) / H, dy = (s.y - e.y) / H;
    const p = clamp((dy - 0.03) / 0.42, 0, 1);
    const ang = clamp(Math.atan2(dx, Math.max(dy, 0.02)) * 0.8, -0.5, 0.5);
    let dev = 0;
    const Ln = Math.hypot(e.x - s.x, e.y - s.y);
    if (Ln > 30) {
      const nx = -(e.y - s.y) / Ln, ny = (e.x - s.x) / Ln;
      for (const q of this.path) { const d = ((q.x - s.x) * nx + (q.y - s.y) * ny) / Ln; if (Math.abs(d) > Math.abs(dev)) dev = d; }
    }
    const spin = Math.abs(dev) < 0.05 ? 0 : clamp((dev - Math.sign(dev) * 0.05) * 3.4, -1, 1);
    return { p, ang, spin, valid: dy > 0.04 };
  }
};

// ---------------------------------------------------------------- game state
const Game = {
  mode: 'menu', cfg: null, idx: 0, balls: 5, maxBalls: 5, misses: 0, score: 0, combo: 0, usedContinue: false, lock: 0, kicks: 0,
  timeScale: 1, freeze: 0, shake: 0, slow: false, slowAmt: 0, camIntro: 0, worldT: 0, done: 0, need: 0, winPending: false,

  startLevel(i) {
    this.idx = i; this.cfg = LEVELS[i];
    this.prepare();
    UI.levelCard(this.cfg, () => this.begin());
  },
  prepare() {
    clearPopups(); for (const k in FX) FX[k].clear();
    withSeed(this.cfg.id * 31 + 7, () => World.build(this.cfg));
    this.need = requiredCount(this.cfg); this.done = 0;
    this.balls = this.maxBalls = this.cfg.balls; this.misses = 0; this.kicks = 0; this.score = 0; this.combo = 0; this.usedContinue = false; this.slow = false; this.slowAmt = 0; this.timeScale = 1; this.winPending = false; this.focus = null; this.focusAmt = 0;
    Ball.reset(); this.camIntro = 1;
    this.mode = 'intro';
    UI.hud(true); UI.updateHUD();
    Music.intensity = 0;
  },
  begin() {
    this.mode = 'play'; this.lock = 0.15;
    if (this.cfg.id <= 2) $('hint').classList.remove('hidden');
  },
  restart() { this.prepare(); this.begin(); },

  kick(a) {
    if (this.focus) this.focus.t = this.focus.dur;
    Ball.vel.copy(launchVel(a)); Ball.spin = a.spin; Ball.state = 'flying'; Ball.t = 0; Ball.flags = { hits: 0, curve: Math.abs(a.spin) > 0.35, bounced: false };
    Ball.squash('z', 0.35);
    this.balls--; this.kicks++; Save.data.shots++;
    Sfx.kick(a.p); Bridge.vibrate(18); Foot.kick(a);
    FX.soft.emit({ x: Ball.pos.x, y: Ball.pos.y - 0.05, z: Ball.pos.z, n: 8, speed: 1.2, up: 0.4, grav: 0.5, life: 0.6, size: 0.25, colors: [0xd8d0c0, 0xb8b0a0] });
    this.shake = Math.max(this.shake, 0.05);
    UI.updateHUD();
    $('hint').classList.add('hidden');
  },

  // ------------------------------------------------ physics
  physics(dt) {
    const B = Ball;
    if (B.state === 'held') return;
    B.t += dt;
    const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n;
    for (let i = 0; i < n; i++) {
      if (this.freeze > 0) break;
      const st = B.state;
      stepAcc(B.vel, B.spin, _acc, st === 'flying');
      B.vel.addScaledVector(_acc, h);
      B.vel.multiplyScalar(1 - DRAG * h);
      if (st !== 'flying') B.spin *= 1 - 2 * h;
      const pz = B.pos.z, py = B.pos.y;
      B.pos.addScaledVector(B.vel, h);
      if (st === 'in') { this.roomPhysics(); continue; }
      if (st === 'bin') { this.binPhysics(); continue; }
      this.collide();
      if (B.state === 'flying' || B.state === 'loose') {
        if (pz > BALL_R && B.pos.z <= BALL_R) this.facade();
        this.checkBin(py);
        this.ground();
      }
    }
    // end-of-shot rules
    if (B.state === 'flying' || B.state === 'loose') {
      const slow = B.vel.lengthSq() < 0.5 && B.pos.y < 1.5;
      B.restT = slow ? B.restT + dt : 0;
      const out = B.pos.z > 24 || B.pos.z < -8 || Math.abs(B.pos.x) > 15 || B.pos.y < -2;
      if (B.restT > 0.5 || out || B.t > 7) this.endShot();
    }
    if (B.state === 'in' || B.state === 'bin') { B.inT += dt; if (B.inT > 1.3) this.endShot(); }
    // slow motion when the last target is about to be hit
    if (B.state === 'flying' && this.need - this.done === 1 && !this.slow) {
      const T = World.targets.find(t => !t.done);
      if (T && T.at && B.pos.distanceTo(T.at) < 2.2 && B.vel.z < 0 && B.pos.z > T.at.z) this.slow = true;
    }
    if (this.slow && (B.state !== 'flying' || B.t > 5)) this.slow = false;
  },
  collide() {
    const B = Ball, p = B.pos, R = BALL_R;
    for (const c of World.colliders) {
      let dx, dy, dz, d2;
      if (c.sphere) {
        if (c.r <= 0) continue;
        dx = p.x - c.c.x; dy = p.y - c.c.y; dz = p.z - c.c.z; d2 = dx * dx + dy * dy + dz * dz;
        const rr = c.r + R; if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1e-5; _n.set(dx / d, dy / d, dz / d);
        if (!c.trigger) p.copy(c.c).addScaledVector(_n, rr + 0.001);
      } else {
        _tmp.set(clamp(p.x, c.min.x, c.max.x), clamp(p.y, c.min.y, c.max.y), clamp(p.z, c.min.z, c.max.z));
        dx = p.x - _tmp.x; dy = p.y - _tmp.y; dz = p.z - _tmp.z; d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2);
        if (d > 1e-5) _n.set(dx / d, dy / d, dz / d);
        else { // centre inside the box: push out along the shallowest axis
          const ex = [p.x - c.min.x, c.max.x - p.x, p.y - c.min.y, c.max.y - p.y, p.z - c.min.z, c.max.z - p.z];
          const k = ex.indexOf(Math.min(...ex)); _n.set(k === 0 ? -1 : k === 1 ? 1 : 0, k === 2 ? -1 : k === 3 ? 1 : 0, k === 4 ? -1 : k === 5 ? 1 : 0);
          _tmp.copy(p);
        }
        if (!c.trigger && !c.soft) p.copy(_tmp).addScaledVector(_n, R + 0.001);
      }
      const T = c.target;
      // ---- targets
      if (T && !T.done) { this.hitTarget(T, c); if (c.trigger) continue; }
      if (c.trigger) continue;
      if (c.soft) {
        if (c.lastShot === B.shotId) continue; c.lastShot = B.shotId;
        if (c.item && !c.item.falling && c.kind === 'cloth') { c.item.sv += -B.vel.z * 0.3; Sfx.fwump(); this.bonusPts(40, p, 'cloth'); }
        B.vel.multiplyScalar(0.35); B.vel.z = Math.abs(B.vel.z) * 0.5 + 0.3; B.state = 'loose';
        continue;
      }
      // ---- solid bounce
      const vn = B.vel.dot(_n);
      if (vn < 0) {
        B.vel.addScaledVector(_n, -(1 + c.e) * vn); B.vel.multiplyScalar(0.88);
        const imp = -vn;
        B.squash(Math.abs(_n.y) > 0.6 ? 'y' : Math.abs(_n.x) > 0.6 ? 'x' : 'z', Math.min(0.35, imp * 0.04));
        if (imp > 1.2) {
          if (c.kind === 'glass') { Sfx.glass(); this.shake = Math.max(this.shake, 0.04); }
          else if (c.kind === 'pole' || c.kind === 'rail') Sfx.clang();
          else if (c.kind === 'awning') Sfx.boing();
          else if (c.kind === 'bush') { Sfx.fwump(); FX.bits.emit({ x: p.x, y: p.y, z: p.z, n: 10, speed: 2, life: 0.8, size: 0.06, colors: [0x3f9a4a, 0x6ac85a] }); }
          else if (c.kind === 'bus') { Sfx.thud(); Sfx.horn(); this.shake = 0.1; popText('HONK!', V3(p.x, 3.4, 8), { scale: 0.9, colors: ['#fff6a0', '#ffb020'] }); }
          else if (c.kind === 'body') { Sfx.thud(); if (c.person && c.lastShot !== B.shotId) { c.person.react('angry'); this.shout(c.person, 's_hey', 'hey'); } }
          else if (c.kind === 'bin' || c.kind === 'lid') Sfx.metalBin();
          else Sfx.thud();
        }
        c.lastShot = B.shotId;
        if (B.state === 'flying' && c.kind !== 'target') B.flags.bounced = true;
        if (c.kind === 'awning') B.vel.y = Math.max(B.vel.y, 3.5);
      }
    }
  },
  facade() {
    const B = Ball, p = B.pos, R = BALL_R;
    if (Math.abs(p.x) > BW / 2 || p.y < SHOP_H || p.y > World.roofY) return; // shop & neighbours have their own colliders
    for (const op of World.openings) {
      if (p.x > op.x0 && p.x < op.x1 && p.y > op.y0 && p.y < op.y1) {
        if (!op.open) return; // closed window recess: the glass collider behind handles it
        const ex0 = op.x0 + op.blockL, ex1 = op.x1 - op.blockR;
        if (p.x < ex0 || p.x > ex1) { this.wallBounce('shutter'); return; }
        const m = Math.min(p.x - ex0, ex1 - p.x, p.y - op.y0, op.y1 - p.y);
        B.state = 'in'; B.T = op; B.inT = 0;
        if (m < R * 0.8) { // clipped the frame on the way in
          B.flags.rim = true; Sfx.wood(); this.freeze = 0.03;
          if (p.x - ex0 < R) B.vel.x += 1.2; else if (ex1 - p.x < R) B.vel.x -= 1.2;
          if (p.y - op.y0 < R) B.vel.y += 1.4; else if (op.y1 - p.y < R) B.vel.y -= 1.2;
          B.vel.multiplyScalar(0.8);
        }
        return;
      }
      if (op.open && p.x > op.x0 - R && p.x < op.x1 + R && p.y > op.y0 - R && p.y < op.y1 + R) { this.wallBounce('close', op); return; }
    }
    this.wallBounce('wall');
  },
  wallBounce(kind, op) {
    const B = Ball, p = B.pos, R = BALL_R;
    p.z = R; B.vel.z = Math.abs(B.vel.z) * 0.45; B.vel.x *= 0.8; B.state = 'loose'; B.flags.bounced = true;
    B.squash('z', 0.32);
    if (kind === 'shutter') { Sfx.wood(); this.freeze = 0.04; this.shake = Math.max(this.shake, 0.1); Bridge.vibrate(25); popText(L('p_close'), V3(p.x, p.y + 0.7, 0.7), { scale: 0.8, colors: ['#ffffff', '#a0a8b8'] }); }
    else if (kind === 'close') { Sfx.wood(); popText(L('p_close'), V3(p.x, p.y + 0.7, 0.7), { scale: 0.8, colors: ['#ffffff', '#ff9aa8'] }); B.vel.x += Math.sign(p.x - op.x) * 1.0; }
    else { Sfx.thud(); this.shake = Math.max(this.shake, 0.04); Bridge.vibrate(10); FX.soft.emit({ x: p.x, y: p.y, z: 0.1, n: 10, speed: 1.2, grav: 0.6, life: 0.8, size: 0.25, colors: [0xd8c8b0, 0xe8dcc8] }); }
  },
  ground() {
    const B = Ball, p = B.pos, R = BALL_R, gy = groundY(p.z);
    // curbs act as small steps
    if (p.y < gy + R) {
      p.y = gy + R;
      if (B.vel.y < 0) {
        const v = -B.vel.y; B.vel.y = v * 0.55; B.vel.x *= 0.82; B.vel.z *= 0.82;
        if (v > 1.2) { Sfx.bounce(Math.min(1, v / 7)); B.squash('y', Math.min(0.35, v * 0.05)); }
        if (v < 0.5) { B.vel.y = 0; B.vel.x *= 1 - 0.04; B.vel.z *= 1 - 0.04; } // rolling friction
      }
      if (B.state === 'flying') { B.state = 'loose'; B.flags.bounced = true; }
    }
  },
  checkBin(prevY) {
    const T = World.bin; if (!T) return;
    const B = Ball, p = B.pos, R = BALL_R;
    const dx = Math.abs(p.x - T.x), dz = Math.abs(p.z - T.z);
    if (prevY >= T.top && p.y < T.top && B.vel.y < 0 && dx < T.w / 2 - R * 0.6 && dz < T.d / 2 - R * 0.6) {
      B.state = 'bin'; B.inT = 0; B.vel.x *= 0.3; B.vel.z *= 0.3; Sfx.metalBin(); this.shake = 0.05;
      if (!T.done) this.hitTarget(T);
    }
  },
  binPhysics() {
    const B = Ball, p = B.pos, T = World.bin, R = BALL_R;
    const hx = T.w / 2 - R - 0.06, hz = T.d / 2 - R - 0.06;
    if (p.x < T.x - hx) { p.x = T.x - hx; B.vel.x = Math.abs(B.vel.x) * 0.4; } else if (p.x > T.x + hx) { p.x = T.x + hx; B.vel.x = -Math.abs(B.vel.x) * 0.4; }
    if (p.z < T.z - hz) { p.z = T.z - hz; B.vel.z = Math.abs(B.vel.z) * 0.4; } else if (p.z > T.z + hz) { p.z = T.z + hz; B.vel.z = -Math.abs(B.vel.z) * 0.4; }
    if (p.y < 0.55 + R) { p.y = 0.55 + R; if (B.vel.y < 0) B.vel.y = -B.vel.y * 0.3; }
  },
  roomPhysics() {
    const B = Ball, p = B.pos, R = BALL_R, op = B.T, rm = op.room;
    if (p.z > -0.35) {
      if (p.x < op.x0 + R) { p.x = op.x0 + R; B.vel.x = Math.abs(B.vel.x) * 0.5; }
      if (p.x > op.x1 - R) { p.x = op.x1 - R; B.vel.x = -Math.abs(B.vel.x) * 0.5; }
      if (p.y < op.y0 + R) { p.y = op.y0 + R; if (B.vel.y < 0) B.vel.y = -B.vel.y * 0.4; }
      if (p.y > op.y1 - R) { p.y = op.y1 - R; if (B.vel.y > 0) B.vel.y = -B.vel.y * 0.3; }
      if (B.flags.scored && B.vel.z > 0) B.vel.z = -Math.abs(B.vel.z) * 0.3;
    } else {
      const fy = rm.floorY + R, bz = rm.back + R, hx = rm.RW / 2 - R;
      if (p.y < fy) { p.y = fy; if (B.vel.y < 0) { const v = -B.vel.y; B.vel.y = v * 0.5; B.vel.x *= 0.85; B.vel.z *= 0.85; if (v > 1.2) Sfx.bounce(Math.min(0.8, v / 7)); } }
      if (p.z < bz) { p.z = bz; B.vel.z = Math.abs(B.vel.z) * 0.35; Sfx.crash(); }
      if (p.x < rm.cx - hx) { p.x = rm.cx - hx; B.vel.x = Math.abs(B.vel.x) * 0.5; }
      if (p.x > rm.cx + hx) { p.x = rm.cx + hx; B.vel.x = -Math.abs(B.vel.x) * 0.5; }
      if (p.y > rm.floorY + rm.RH - R) { p.y = rm.floorY + rm.RH - R; B.vel.y = -Math.abs(B.vel.y) * 0.3; }
    }
    if (!B.flags.scored && p.z < -0.6) {
      B.flags.scored = true;
      const T = World.targets.find(t => t.type === 'window' && t.op === op);
      if (T && !T.done) this.hitTarget(T);
      else { Sfx.crash(); this.shake = 0.06; }
    }
  },

  // ------------------------------------------------ hitting things
  shout(person, key, voice) {
    const at = person.isObject3D ? person.position.clone() : person.headWorld();
    popText(L(key), at.add(V3(0, 1.0, 0.4)), { bubble: true, size: 58, scale: 1.05, life: 2.4, vy: 0.15 });
    Sfx.voice(voice || 'angry', person.o && person.o.fem ? 1.6 : rand(0.85, 1.1));
  },
  bonusPts(pts, at, why) { this.score += pts; popText('+' + pts, V3(at.x, at.y + 0.5, at.z + 0.3), { scale: 0.6, colors: ['#ffffff', '#ffd34d'] }); UI.updateHUD(); },
  hitTarget(T, col) {
    const B = Ball, p = B.pos.clone();
    T.done = true;
    B.flags.hits++;
    const at = (T.at || p).clone();
    // ---- reaction per target type
    switch (T.type) {
      case 'window': {
        const r = T.op.room.resident; Sfx.crash(); this.shake = 0.08;
        setTimeout(() => { r.group.visible = true; r.lean = 0; r.react('angry'); r.o.stayAngry = true; setTimeout(() => this.shout(r, T.speech, 'angry'), 450); }, 500);
        break;
      }
      case 'tea': case 'walker': {
        const P = T.person; P.react('hit'); Sfx.bonk(); this.freeze = 0.07; this.shake = 0.12; Bridge.vibrate(40);
        B.vel.set(rand(-2, 2), 3.2, Math.max(3, Math.abs(B.vel.z) * 0.5)); B.state = 'loose';
        FX.glow.emit({ x: at.x, y: at.y, z: at.z + 0.2, n: 10, speed: 2.5, grav: 0, life: 0.4, size: 0.18, colors: [0xfff6a0, 0xffffff] });
        this.shout(P, 's_ouch', 'ouch');
        setTimeout(() => this.shout(P, T.speech, 'angry'), 1700);
        if (T.set) { const g = T.set.userData.glass; g.userData = { vx: rand(-1, 1), vy: 3, vz: 2 }; const w = new THREE.Vector3(); g.getWorldPosition(w); FX.soft.emit({ x: w.x, y: w.y + 0.1, z: w.z, n: 24, speed: 2.5, up: 2, life: 0.9, size: 0.08, colors: [0xc84a1a, 0xe07a2a, 0xa0301a] }); setTimeout(() => Sfx.shatter(1.3), 600); }
        if (T.type === 'walker') { P.walk.speed = 0; }
        break;
      }
      case 'paper': {
        const P = T.person; T.paper.userData = { vx: rand(-1.2, 1.2), vy: 3.5, vz: 2.5 }; Sfx.paper(); Sfx.fwump();
        B.vel.multiplyScalar(0.4); B.vel.z = Math.abs(B.vel.z) + 0.5; B.state = 'loose';
        FX.bits.emit({ x: at.x, y: at.y - 0.3, z: 0.8, n: 30, speed: 2.5, up: 1.5, grav: 0.8, drag: 2.5, sway: 5, life: 2.2, size: 0.09, colors: [0xf2ecdc, 0xffffff, 0xd8d0c0] });
        setTimeout(() => { P.react('shock'); Sfx.voice('wake', 1); }, 250);
        setTimeout(() => this.shout(P, T.speech, 'angry'), 1300);
        break;
      }
      case 'pot': {
        T.vy = 1.5; Sfx.wood();
        setTimeout(() => { popText(L(T.speech), V3(at.x - 0.6, at.y + 1.4, 0.4), { bubble: true, size: 58, scale: 1.05, life: 2.2, vy: 0.15 }); Sfx.voice('angry', 1.5); }, 900);
        break;
      }
      case 'laundry': {
        const it = T.item; it.falling = true; it.vy = 1; it.vz = 1.2; it.vr = rand(-3, 3); Sfx.fwump();
        B.vel.multiplyScalar(0.4); B.vel.z = Math.abs(B.vel.z) + 0.3; B.state = 'loose';
        setTimeout(() => { popText(L(T.speech), V3(at.x, at.y + 0.9, 0.3), { bubble: true, size: 58, scale: 1.05, life: 2.2, vy: 0.15 }); Sfx.voice('angry', 1.6); }, 700);
        break;
      }
      case 'cat': {
        T.cat.startle(); Sfx.meow(true); this.freeze = 0.06; this.shake = 0.12; Bridge.vibrate(35);
        B.vel.set(rand(-2, 2), 3.6, Math.max(3.2, Math.abs(B.vel.z) * 0.6)); B.state = 'loose';
        popText('MRRAOW!', V3(at.x, at.y + 0.8, 3.2), { bubble: true, size: 60, scale: 0.8, life: 1.6, vy: 0.3 });
        FX.soft.emit({ x: at.x, y: at.y, z: at.z, n: 16, speed: 1.6, grav: 0.4, life: 0.9, size: 0.12, colors: [0xf29a3b, 0xfff4e0, 0x9aa0aa] });
        setTimeout(() => Sfx.meow(true), 1300);
        break;
      }
      case 'dish': {
        Sfx.dish(); this.freeze = 0.05; this.shake = 0.1; Bridge.vibrate(30);
        FX.glow.emit({ x: at.x, y: at.y - 0.4, z: 0.5, n: 26, speed: 3, up: 1, life: 0.6, size: 0.1, colors: [0x9ae0ff, 0xffffff, 0xffe080] });
        if (World.tv) setTimeout(() => { World.tv.state = 'static'; World.tv.t = 0; Sfx.tvStatic(); }, 350);
        break;
      }
      case 'birds': {
        Sfx.flap(); T.flock.forEach((b, i) => { b.userData.fly = true; b.userData.vel.set(rand(-2.5, 2.5), rand(2, 3.5), rand(1, 3)); b.rotation.y = Math.atan2(b.userData.vel.x, b.userData.vel.z) - Math.PI / 2; });
        FX.bits.emit({ x: at.x, y: at.y - 0.4, z: 0.2, n: 24, speed: 1.5, up: 0.5, grav: 0.4, drag: 2, sway: 5, life: 2.4, size: 0.06, colors: [0x8a92a4, 0xffffff, 0x5a6070] });
        break;
      }
      case 'car': {
        Sfx.alarm(); this.shake = 0.06;
        setTimeout(() => { popText(L('s_car'), V3(at.x, 3.4, 4.3), { bubble: true, size: 58, scale: 1.05, life: 2.2, vy: 0.15 }); Sfx.voice('angry', 1.2); }, 900);
        break;
      }
    }
    // ---- scoring
    let pts = T.pts; const labels = [];
    if (T.bonus) { labels.push([L('p_bonus'), ['#c9ff8a', '#30b04a']]); }
    else {
      this.done++; Save.data.hits++;
      if (B.flags.curve) { pts += 100; labels.push([L('p_curve'), ['#e0c0ff', '#9a5aff']]); }
      if (B.flags.bounced) { pts += 75; labels.push([L('p_bank'), ['#c0f0ff', '#3fa4ff']]); }
      if (B.flags.hits > 1) { pts += 150 * (B.flags.hits - 1); labels.push([L('p_combo') + ' x' + B.flags.hits, ['#ffe080', '#ff3b1c']]); }
      if (!labels.length && (T.type === 'window' || T.type === 'bin') && !B.flags.rim) labels.push([L('p_bull'), ['#fff6a0', '#ffb020']]);
    }
    this.score += pts;
    const lab = T.bonus ? '+' + pts : (T.type === 'window' || T.type === 'bin' ? L('p_goal') : '+' + pts);
    const pAt = V3(at.x, at.y + 0.9, Math.max(at.z, 0) + 0.8);
    popText(lab, pAt, { scale: 1.15, colors: ['#ffffff', '#ffd34d'] });
    if (lab !== '+' + pts) popText('+' + pts, V3(pAt.x, pAt.y - 0.55, pAt.z), { scale: 0.7, colors: ['#ffffff', '#ffd34d'], delay: 0.15 });
    labels.forEach((l, i) => popText(l[0], V3(pAt.x, pAt.y - 1.0 - i * 0.05, pAt.z + 0.1), { scale: 0.9, colors: l[1], delay: 0.3 + i * 0.3, life: 1.1 }));
    FX.bits.emit({ x: at.x, y: at.y, z: Math.max(0.3, at.z), n: 34, speed: 4.5, up: 2, dir: V3(0, 0.6, 1), spread: 0.9, life: 1.4, size: 0.08, colors: [0xffd34d, 0xff3b5c, 0x3fe0ff, 0x6fe04a, 0xffffff] });
    FX.glow.emit({ x: at.x, y: at.y, z: Math.max(0.3, at.z), n: 12, speed: 2, grav: 0, life: 0.5, size: 0.4, colors: [0xffe080] });
    setTimeout(() => Sfx.ding(Math.min(6, this.done)), 120);
    if (!T.bonus) setTimeout(() => Sfx.cheer(), 250);
    this.shake = Math.max(this.shake, 0.06); Bridge.vibrate(25);
    Music.intensity = Math.min(1, this.done / Math.max(1, this.need));
    if (!T.bonus && this.done >= this.need) { this.winPending = true; this.slow = false; }
    // reaction cam: push in on the victim so the funny reaction reads on a phone screen
    if (!T.bonus) {
      const fp = T.type === 'dish' && World.tv ? World.tv.at.clone() : T.type === 'bin' ? at.clone().setY(at.y + 0.3) : at.clone();
      this.focus = { p: fp, t: 0, dur: (T.type === 'dish' ? 3.2 : 1.9) + (this.winPending ? 0.6 : 0) };
    }
    UI.updateHUD();
  },
  endShot() {
    const B = Ball;
    if (B.state === 'held') return;
    this.slow = false;
    if (!B.flags.hits) { this.misses++; this.combo = 0; if (B.t > 0.3) popText(L('p_miss'), V3(clamp(B.pos.x, -5, 5), clamp(B.pos.y, 1.5, 10) + 0.6, clamp(B.pos.z, 0.5, 10)), { scale: 0.7, colors: ['#ffffff', '#b0a8c0'] }); }
    B.state = 'held'; B.group.visible = false;
    if (this.winPending) { this.mode = 'over'; setTimeout(() => this.win(), this.focus ? Math.max(1100, (this.focus.dur - this.focus.t) * 1000 + 300) : 1100); return; }
    if (this.balls <= 0) { this.mode = 'over'; setTimeout(() => this.fail(), 900); return; }
    setTimeout(() => { if (this.mode === 'play' || this.mode === 'paused') { B.reset(); this.lock = 0.15; UI.updateHUD(); } }, 250);
    UI.updateHUD();
  },
  win() {
    const c = this.cfg, extra = this.kicks - this.need;
    const stars = extra <= 0 ? 3 : extra <= 2 ? 2 : 1;
    this.score += this.balls * 100; // leftover balls bonus
    const d = Save.data;
    d.stars[c.id] = Math.max(d.stars[c.id] || 0, stars);
    const best = d.best[c.id] || 0, nb = this.score > best;
    if (nb) d.best[c.id] = this.score;
    d.unlocked = Math.max(d.unlocked, Math.min(LEVEL_COUNT, c.id + 1));
    Save.save();
    Sfx.fanfare(); Sfx.whistle();
    this.celebrate();
    UI.result(true, { stars, score: this.score, best: Math.max(best, this.score), newBest: nb && best > 0, left: this.balls });
  },
  fail() { Sfx.fail(); UI.result(false, { score: this.score, left: this.need - this.done }); },
  continueRun() { this.balls = 2; this.maxBalls = Math.max(this.maxBalls, 2); this.usedContinue = true; this.mode = 'play'; Ball.reset(); UI.updateHUD(); this.lock = 0.3; },
  celebrate() {
    for (let i = 0; i < 4; i++) setTimeout(() => FX.bits.emit({ x: rand(-3, 3), y: rand(4, 9), z: rand(1, 5), n: 40, speed: 5, up: 3, life: 2, size: 0.1, drag: 0.8, colors: [0xffd34d, 0xff3b5c, 0x3fe0ff, 0x6fe04a, 0xffffff, 0xb08aff] }), i * 250);
  },

  // ------------------------------------------------ camera
  camera(dt, t) {
    const basePos = V3(0, 2.6, 20), look = V3(0, 5.5, 0);
    if (this.mode === 'menu') {
      const a = t * 0.12;
      basePos.set(Math.sin(a) * 3, 2.6 + Math.sin(a * 0.7) * 0.5, 17 + Math.cos(a) * 1.2);
      look.set(Math.sin(a) * 0.8, 6.5, 0);
    }
    if (this.camIntro > 0) {
      this.camIntro = Math.max(0, this.camIntro - dt / 1.4);
      const k = smooth(this.camIntro);
      basePos.add(V3(k * 3, k * 4, -k * 6)); look.y += k * 3;
    }
    this.slowAmt = lerp(this.slowAmt, this.slow ? 1 : 0, 1 - Math.exp(-dt * 6));
    const z = this.slowAmt;
    if (z > 0.01) { const bp = Ball.pos; basePos.lerp(V3(bp.x * 0.6, bp.y + 0.6, bp.z + 5), 0.4 * z); look.lerp(bp, 0.6 * z); }
    const F = this.focus;
    if (F) { F.t += dt; if (F.t > F.dur && this.focusAmt < 0.01) this.focus = null; }
    this.focusAmt = lerp(this.focusAmt || 0, F && F.t < F.dur ? 1 : 0, 1 - Math.exp(-dt * (F && F.t < F.dur ? 3.5 : 4.5)));
    const fz = this.focusAmt;
    if (fz > 0.01 && F) { basePos.lerp(V3(F.p.x * 0.75, F.p.y + 0.5, F.p.z + 7.5), 0.85 * fz); look.lerp(F.p, 0.9 * fz); }
    camera.fov = 66 - 14 * z - 16 * fz; camera.updateProjectionMatrix();
    if (this.shake > 0.001) { basePos.x += (Math.random() - 0.5) * this.shake; basePos.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-dt * 9); }
    camera.position.copy(basePos); camera.lookAt(look);
  },

  frame(rdt, rt) {
    if (this.lock > 0) this.lock -= rdt;
    const paused = this.mode === 'paused';
    let dt = 0;
    if (!paused) {
      if (this.freeze > 0) { this.freeze -= rdt; dt = 0; }
      else { this.timeScale = lerp(this.timeScale, this.slow ? 0.25 : 1, 1 - Math.exp(-rdt * 10)); dt = rdt * this.timeScale; }
    }
    this.worldT += dt;
    if (dt > 0) {
      World.update(dt, this.worldT);
      if (this.mode === 'play' || this.mode === 'over') this.physics(dt);
      for (const k in FX) FX[k].update(dt);
      Foot.update(dt);
      if (Ball.state === 'flying') {
        const sp = Ball.vel.length(), fire = Ball.skin.fire || Math.abs(Ball.spin) > 0.35;
        if (sp > 9 || fire) {
          const cols = Ball.skin.fire ? [0xffd040, 0xff7a1c, 0xff3b1c] : Ball.skin.glow ? [Ball.skin.glow] : Math.abs(Ball.spin) > 0.35 ? [0xd0b0ff, 0x9a5aff] : [0xffffff, 0xfff0c8];
          FX.glow.emit({ x: Ball.pos.x, y: Ball.pos.y, z: Ball.pos.z, n: 1, speed: 0.05, grav: 0, life: 0.25, size: BALL_R * 2.6, size2: 0.02, colors: cols });
        }
      }
    }
    Ball.visuals(dt || (paused ? 0 : rdt * 0.2), this.worldT);
    updatePopups(paused ? 0 : rdt);
    sky.material.uniforms.time.value = rt;
    this.camera(rdt, rt);
    UI.windHUD();
  }
};
