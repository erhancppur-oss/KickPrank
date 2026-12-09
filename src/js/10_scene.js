// =====================================================================
//  Scene, materials, procedural textures, sky, particles, pop-up text
// =====================================================================
const wrap = $('wrap');
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x1b0f22);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 9 / 16, 0.1, 600);
let VIEW_W = 360, VIEW_H = 640;

// 4-band cel-shading ramp
const GRAD = (() => {
  const d = new Uint8Array([85, 85, 85, 255, 160, 160, 160, 255, 225, 225, 225, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();

const _mat = {};
function TM(color, extra) {
  const k = 't' + color + (extra ? JSON.stringify(extra) : '');
  return _mat[k] || (_mat[k] = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: GRAD }, extra || {})));
}
function BM(color, extra) {
  const k = 'b' + color + (extra ? JSON.stringify(extra) : '');
  return _mat[k] || (_mat[k] = new THREE.MeshBasicMaterial(Object.assign({ color }, extra || {})));
}
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1b0f22, side: THREE.BackSide });

const _geo = {};
const G = {
  box(w, h, d) { const k = `b${w}|${h}|${d}`; return _geo[k] || (_geo[k] = new THREE.BoxGeometry(w, h, d)); },
  sph(r, a = 16, b = 12) { const k = `s${r}|${a}|${b}`; return _geo[k] || (_geo[k] = new THREE.SphereGeometry(r, a, b)); },
  cyl(rt, rb, h, s = 12, open) { const k = `c${rt}|${rb}|${h}|${s}|${open}`; return _geo[k] || (_geo[k] = new THREE.CylinderGeometry(rt, rb, h, s, 1, !!open)); },
  cone(r, h, s = 10) { const k = `k${r}|${h}|${s}`; return _geo[k] || (_geo[k] = new THREE.ConeGeometry(r, h, s)); },
  tor(r, t, a = 10, b = 28) { const k = `t${r}|${t}|${a}|${b}`; return _geo[k] || (_geo[k] = new THREE.TorusGeometry(r, t, a, b)); },
  cap(r, tl) { const k = `h${r}|${tl}`; return _geo[k] || (_geo[k] = new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, tl)); },
  plane(w, h) { const k = `p${w}|${h}`; return _geo[k] || (_geo[k] = new THREE.PlaneGeometry(w, h)); }
};
function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
  if (parent) parent.add(m); return m;
}
function box(w, h, d, mat, x, y, z, parent) { return mesh(G.box(w, h, d), mat, x, y, z, parent); }
function outline(m, s = 1.06) { const o = new THREE.Mesh(m.geometry, OUTLINE); o.scale.setScalar(s); m.add(o); return o; }

// ---------------------------------------------------------------- canvas texture helpers
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, rep) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
function shadowy(o, cast = true, recv = true) { o.traverse(m => { if (m.isMesh && m.material !== OUTLINE) { m.castShadow = cast; m.receiveShadow = recv; } }); return o; }

// ---------------------------------------------------------------- procedural textures
function noiseFill(x, w, h, n, a, cols) { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${cols[(Math.random() * cols.length) | 0]},${a * Math.random()})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } }
function plasterTexture(base) {
  const [c, x] = cvs(256, 256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  noiseFill(x, 256, 256, 2600, 0.12, ['0,0,0', '255,255,255', '120,90,60']);
  // faint water stains / weathering streaks
  for (let i = 0; i < 6; i++) { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(60,40,30,0.08)'); g.addColorStop(1, 'rgba(60,40,30,0)'); x.fillStyle = g; x.fillRect(Math.random() * 256, 0, 6 + Math.random() * 18, 120 + Math.random() * 130); }
  return ctex(c, [1, 1]);
}
function brickTexture(a, b) {
  const [c, x] = cvs(256, 256);
  x.fillStyle = '#d8c8b0'; x.fillRect(0, 0, 256, 256);
  const rows = 12, bh = 256 / rows, bw = 48;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw / 2;
    for (let i = -1; i < 7; i++) {
      const X = i * bw + off, Y = r * bh, k = Math.random();
      x.fillStyle = k < 0.33 ? a : k < 0.66 ? b : '#' + ((parseInt(a.slice(1), 16) + parseInt(b.slice(1), 16)) / 2 | 0).toString(16).padStart(6, '0');
      x.fillRect(X + 2, Y + 2, bw - 4, bh - 4);
      x.fillStyle = 'rgba(255,230,200,0.12)'; x.fillRect(X + 2, Y + 2, bw - 4, 3);
      x.fillStyle = 'rgba(40,10,10,0.18)'; x.fillRect(X + 2, Y + bh - 5, bw - 4, 3);
    }
  }
  noiseFill(x, 256, 256, 900, 0.15, ['0,0,0', '255,255,255']);
  return ctex(c, [1, 1]);
}
function asphaltTexture() {
  const [c, x] = cvs(512, 512);
  x.fillStyle = '#4a4650'; x.fillRect(0, 0, 512, 512);
  noiseFill(x, 512, 512, 9000, 0.25, ['0,0,0', '210,200,220', '90,80,100']);
  for (let i = 0; i < 5; i++) { x.strokeStyle = 'rgba(20,18,25,0.5)'; x.lineWidth = 1.5; x.beginPath(); let X = Math.random() * 512, Y = Math.random() * 512; x.moveTo(X, Y); for (let k = 0; k < 8; k++) { X += rand(-30, 30); Y += rand(-30, 30); x.lineTo(X, Y); } x.stroke(); }
  return ctex(c, [3, 3]);
}
function tileTexture(base, line) {
  const [c, x] = cvs(256, 256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
  x.strokeStyle = line; x.lineWidth = 3; for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
  noiseFill(x, 256, 256, 1500, 0.15, ['0,0,0', '255,255,255']);
  return ctex(c, [6, 1]);
}
function stoneWallTexture() {
  const [c, x] = cvs(256, 128);
  x.fillStyle = '#8a8070'; x.fillRect(0, 0, 256, 128);
  for (let r = 0; r < 4; r++) for (let i = -1; i < 7; i++) {
    const X = i * 44 + (r % 2) * 22 + rand(-3, 3), Y = r * 32;
    const v = 150 + Math.random() * 50 | 0; x.fillStyle = `rgb(${v},${v - 10},${v - 25})`;
    x.beginPath(); x.roundRect ? x.roundRect(X + 2, Y + 2, 40, 28, 6) : x.rect(X + 2, Y + 2, 40, 28); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(X + 5, Y + 4, 30, 3);
  }
  noiseFill(x, 256, 128, 800, 0.2, ['0,0,0', '255,255,255', '60,90,40']);
  return ctex(c, [1, 1]);
}
function curtainTexture(col) {
  const [c, x] = cvs(128, 128);
  for (let i = 0; i < 128; i++) { const k = 0.75 + 0.25 * Math.sin(i / 128 * TAU * 5); x.fillStyle = col; x.globalAlpha = 1; x.fillRect(i, 0, 1, 128); x.fillStyle = `rgba(0,0,0,${(1 - k) * 0.9})`; x.fillRect(i, 0, 1, 128); }
  x.fillStyle = 'rgba(255,255,255,0.18)'; for (let j = 10; j < 128; j += 22) for (let i = 6; i < 128; i += 22) { x.beginPath(); x.arc(i + (j % 44 ? 11 : 0), j, 4, 0, TAU); x.fill(); }
  return ctex(c);
}
function roomWallTexture(a, b, pattern) {
  const [c, x] = cvs(256, 256);
  const g = x.createRadialGradient(128, 110, 10, 128, 128, 200); g.addColorStop(0, a); g.addColorStop(1, b);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.globalAlpha = 0.12; x.fillStyle = '#000';
  if (pattern === 0) for (let i = 0; i < 256; i += 24) x.fillRect(i, 0, 8, 256);
  else if (pattern === 1) for (let i = 0; i < 256; i += 28) for (let j = 0; j < 256; j += 28) { x.beginPath(); x.arc(i + ((j / 28) % 2) * 14, j, 5, 0, TAU); x.fill(); }
  else for (let i = 0; i < 256; i += 32) for (let j = 0; j < 256; j += 32) x.fillRect(i + ((j / 32) % 2) * 16, j, 10, 10);
  x.globalAlpha = 1;
  return ctex(c);
}
function signTexture(text, bg, fg) {
  const [c, x] = cvs(512, 128);
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, 496, 112);
  x.fillStyle = fg; x.font = 'bold 64px Impact, Arial Black, sans-serif-condensed, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, 68);
  return ctex(c);
}
function tvTexture(kind) {
  const [c, x] = cvs(128, 96);
  if (kind === 'static') { const im = x.createImageData(128, 96); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return ctex(c); }
  // a football match on TV: green pitch, stripes, tiny players, scoreboard
  x.fillStyle = '#2f9e44'; x.fillRect(0, 0, 128, 96);
  for (let i = 0; i < 128; i += 16) { x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(i, 0, 8, 96); }
  x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 96); x.stroke(); x.beginPath(); x.arc(64, 48, 16, 0, TAU); x.stroke();
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#e03131' : '#1971c2'; x.fillRect(10 + Math.random() * 108, 14 + Math.random() * 70, 4, 7); }
  x.fillStyle = '#fff'; x.beginPath(); x.arc(70, 52, 2.5, 0, TAU); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(4, 4, 46, 12); x.fillStyle = '#fff'; x.font = 'bold 10px Arial'; x.fillText('1 - 1  89\'', 7, 13);
  return ctex(c);
}
function softDot() {
  const [c, x] = cvs(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return ctex(c);
}
function squareDot() { const [c, x] = cvs(16, 16); x.fillStyle = '#fff'; x.fillRect(2, 2, 12, 12); return ctex(c); }
function streakDot() { const [c, x] = cvs(16, 64); const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.9)'); x.fillStyle = g; x.fillRect(6, 0, 4, 64); return ctex(c); }

// ---------------------------------------------------------------- football skins (truncated-icosahedron panels, per-pixel)
const SKINS = [
  { id: 'classic', name: 'Street Classic', req: 0, hex: '#f8f8f4', pent: '#1b1b22', seam: '#55555f' },
  { id: 'retro', name: 'Retro Leather', req: 6, hex: '#d9a066', pent: '#7a4a24', seam: '#4a2a14' },
  { id: 'sunset', name: 'Sunset', req: 14, hex: '#ffd34d', pent: '#ff3b5c', seam: '#8a1a3a' },
  { id: 'melon', name: 'Watermelon', req: 24, hex: '#5fbf4a', pent: '#ff5a6e', seam: '#1e5a20', melon: true },
  { id: 'neon', name: 'Neon Night', req: 36, hex: '#141a3a', pent: '#3fe0ff', seam: '#3fe0ff', glow: 0x3fe0ff },
  { id: 'lava', name: 'Lava Core', req: 50, hex: '#3a0a04', pent: '#ff7a1c', seam: '#ffb020', glow: 0xff5a1c, fire: true },
  { id: 'galaxy', name: 'Galaxy', req: 70, hex: '#1a0a3a', pent: '#b08aff', seam: '#e0d0ff', glow: 0x8a5aff, stars: true },
  { id: 'disco', name: 'Disco', req: 95, hex: '#c9d3e6', pent: '#7a6aa8', seam: '#ffffff', disco: true },
  { id: 'rainbow', name: 'Rainbow', req: 130, hex: '#ffffff', pent: '#ff3b5c', seam: '#1b0f22', rainbow: true },
  { id: 'gold', name: 'Golden Boot', req: -1, hex: '#f2b705', pent: '#a86a00', seam: '#7a4a00', glow: 0xffc400, gold: true }
];
const _ico = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(a => new THREE.Vector3(...a).normalize());
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const hex = f.map(([a, b, c]) => v[a].clone().add(v[b]).add(v[c]).normalize());
  return { pent: v, hex };
})();
function ballCanvas(skin) {
  const W = 256, H = 128, [c, x] = cvs(W, H);
  const im = x.createImageData(W, H), d = im.data;
  const hexC = new THREE.Color(skin.hex), pentC = new THREE.Color(skin.pent), seamC = new THREE.Color(skin.seam), tmpC = new THREE.Color();
  const P = _ico.pent, Hh = _ico.hex;
  for (let j = 0; j < H; j++) {
    const lat = (0.5 - (j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let i = 0; i < W; i++) {
      // three.js SphereGeometry uv mapping: u = phi/2pi, x = -cos(phi) sin(theta), z = sin(phi) sin(theta)
      const phi = (i + 0.5) / W * TAU;
      const dx = -Math.cos(phi) * cl, dy = sl, dz = Math.sin(phi) * cl;
      let b1 = 9, b2 = 9, isP = false, k1 = 0;
      for (let k = 0; k < 12; k++) { const a = Math.acos(Math.min(1, P[k].x * dx + P[k].y * dy + P[k].z * dz)) / 0.86; if (a < b1) { b2 = b1; b1 = a; isP = true; k1 = k; } else if (a < b2) b2 = a; }
      for (let k = 0; k < 20; k++) { const a = Math.acos(Math.min(1, Hh[k].x * dx + Hh[k].y * dy + Hh[k].z * dz)); if (a < b1) { b2 = b1; b1 = a; isP = false; k1 = k; } else if (a < b2) b2 = a; }
      let col = isP ? pentC : hexC;
      if (skin.rainbow && !isP) { tmpC.setHSL(k1 / 20, 0.85, 0.6); col = tmpC; }
      if (skin.melon && !isP) { const s = Math.sin(phi * 16 + Math.sin(lat * 3) * 1.5); col = s > 0 ? hexC : tmpC.set('#2f8a30'); }
      if (skin.disco) { const v = 0.6 + 0.4 * ((((i >> 3) * 7 + (j >> 3) * 13) % 11) / 10); tmpC.copy(isP ? pentC : hexC).multiplyScalar(v); col = tmpC; }
      const o = (j * W + i) * 4;
      const seam = b2 - b1 < 0.035;
      const sh = 1 - 0.12 * Math.min(1, (b1 * 2.2));
      const cc = seam ? seamC : col;
      d[o] = cc.r * 255 * (seam ? 1 : sh); d[o + 1] = cc.g * 255 * (seam ? 1 : sh); d[o + 2] = cc.b * 255 * (seam ? 1 : sh); d[o + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  if (skin.stars) for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5); }
  if (skin.fire) for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,${100 + Math.random() * 120 | 0},20,${0.2 + Math.random() * 0.4})`; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, 3 + Math.random() * 10, 2 + Math.random() * 4, 0, 0, TAU); x.fill(); }
  if (skin.gold) { x.fillStyle = 'rgba(255,255,220,0.4)'; for (let i = 0; i < 40; i++) x.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  noiseFill(x, W, H, 800, 0.06, ['0,0,0', '255,255,255']);
  return c;
}
const _ballTex = {};
function ballTexture(id) {
  if (_ballTex[id]) return _ballTex[id];
  const s = SKINS.find(k => k.id === id) || SKINS[0];
  return (_ballTex[id] = ctex(ballCanvas(s)));
}

// ---------------------------------------------------------------- sky dome with clouds
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, night: { value: 0 }, time: { value: 0 }, cloud: { value: new THREE.Color() }, cover: { value: 0.4 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 cloud; uniform float night; uniform float time; uniform float cover; varying vec3 vP;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * n2(p); p *= 2.03; a *= 0.5; } return v; }
  void main(){ float h = vP.y; vec3 c = h > 0.06 ? mix(mid, top, smoothstep(0.06, 0.55, h)) : mix(bot, mid, smoothstep(-0.1, 0.06, h));
    vec2 g = floor(vec2(atan(vP.z, vP.x) * 160.0, h * 260.0)); float s = step(0.9965, h21(g));
    c += s * night * smoothstep(0.15, 0.5, h) * (0.6 + 0.4 * sin(time * 2.0 + h21(g + 3.0) * 20.0));
    if (h > 0.0) { vec2 uv = vP.xz / (h + 0.25) * 2.2 + vec2(time * 0.015, 0.0); float cl = smoothstep(1.0 - cover, 1.15 - cover * 0.5, fbm(uv)); float edge = fbm(uv + 0.6);
      c = mix(c, cloud * (0.82 + 0.25 * edge), cl * smoothstep(0.0, 0.18, h) * 0.92); }
    gl_FragColor = vec4(c, 1.0); }`
}));
scene.add(sky);
scene.fog = new THREE.Fog(0xffb07a, 45, 150);

const hemi = new THREE.HemisphereLight(0xffe0c0, 0x6a4a6a, 0.65); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc48a, 0.95);
sun.position.set(-8, 16, 14); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
const sc = sun.shadow.camera; sc.left = -11; sc.right = 11; sc.top = 14; sc.bottom = -6; sc.near = 1; sc.far = 60;
scene.add(sun); scene.add(sun.target); sun.target.position.set(0, 3, 4);
const amb = new THREE.AmbientLight(0xffffff, 0.12); scene.add(amb);

// one palette per district
const PALETTES = {
  1: { top: 0x3f8ff0, mid: 0x9fd4ff, bot: 0xd8f0ff, fog: 0xbfe2ff, cloud: 0xffffff, cover: 0.42, sun: 0xfff1d6, sunI: 1.0, hemiS: 0xe8f4ff, hemiG: 0x6a6a5a, hemiI: 0.7, night: 0, weather: null },
  2: { top: 0x5a5fc4, mid: 0xffa96b, bot: 0xff7e6a, fog: 0xffa088, cloud: 0xffd0b0, cover: 0.45, sun: 0xffb070, sunI: 0.95, hemiS: 0xffd2b8, hemiG: 0x5e3f66, hemiI: 0.62, night: 0.05, weather: null },
  3: { top: 0x5d6b7c, mid: 0x9aa6b4, bot: 0xb8c2cc, fog: 0x98a4b0, cloud: 0x7d8794, cover: 0.85, sun: 0xd8e0ea, sunI: 0.55, hemiS: 0xc8d4e0, hemiG: 0x4a5058, hemiI: 0.75, night: 0.15, weather: 'rain' },
  4: { top: 0x0d1030, mid: 0x2a2060, bot: 0x6a3a7a, fog: 0x2a2050, cloud: 0x3a3070, cover: 0.3, sun: 0x8aa0ff, sunI: 0.45, hemiS: 0x7a7ad8, hemiG: 0x2a1a3a, hemiI: 0.55, night: 1, weather: null },
  5: { top: 0x7aa6d8, mid: 0xcfe0f0, bot: 0xf0f4fa, fog: 0xdfe8f2, cloud: 0xf4f8ff, cover: 0.6, sun: 0xfff6ea, sunI: 0.85, hemiS: 0xf0f6ff, hemiG: 0x8a8aa0, hemiI: 0.8, night: 0, weather: 'snow' }
};
let NIGHT = 0;
function applyPalette(key) {
  const p = PALETTES[key];
  const u = sky.material.uniforms;
  u.top.value.setHex(p.top); u.mid.value.setHex(p.mid); u.bot.value.setHex(p.bot); u.night.value = p.night; u.cloud.value.setHex(p.cloud); u.cover.value = p.cover;
  scene.fog.color.setHex(p.fog);
  sun.color.setHex(p.sun); sun.intensity = p.sunI;
  hemi.color.setHex(p.hemiS); hemi.groundColor.setHex(p.hemiG); hemi.intensity = p.hemiI;
  NIGHT = p.night;
  Music.night = p.night > 0.5;
  return p;
}

// ---------------------------------------------------------------- particles
class PSys {
  constructor(tex, max, additive) {
    this.max = max; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 600 } },
      vertexShader: `attribute vec3 pcolor; attribute float psize; attribute float palpha; uniform float scale; varying vec3 vC; varying float vA;
        void main(){ vC = pcolor; vA = palpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = psize * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); float a = t.a * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC * t.rgb, a); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
    this.p = [];
    for (let i = 0; i < max; i++) this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0.1, s2: 0.1, r: 1, g: 1, b: 1, grav: 9.8, drag: 0, sway: 0, floor: -99 });
    this.cursor = 0;
  }
  emit(o) {
    const n = o.n || 10, cols = o.colors || [o.color || 0xffffff];
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const p = this.p[this.cursor]; this.cursor = (this.cursor + 1) % this.max;
      const sp = (o.speed || 3) * (0.35 + Math.random() * 0.65);
      let dx = Math.random() * 2 - 1, dy = Math.random() * 2 - 1, dz = Math.random() * 2 - 1;
      const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
      const dir = o.dir;
      if (dir) { const sp2 = o.spread == null ? 0.6 : o.spread; dx = dir.x + dx * sp2; dy = dir.y + dy * sp2; dz = dir.z + dz * sp2; }
      p.x = o.x + (Math.random() - 0.5) * (o.jx || 0); p.y = o.y + (Math.random() - 0.5) * (o.jy || 0); p.z = o.z + (Math.random() - 0.5) * (o.jz || 0);
      p.vx = dx * sp; p.vy = dy * sp + (o.up || 0); p.vz = dz * sp;
      p.max = p.life = (o.life || 1) * (0.6 + Math.random() * 0.5);
      p.s = (o.size || 0.12) * (0.6 + Math.random() * 0.8); p.s2 = o.size2 == null ? p.s * 0.3 : o.size2;
      c.setHex(cols[(Math.random() * cols.length) | 0]); p.r = c.r; p.g = c.g; p.b = c.b;
      p.grav = o.grav == null ? 9.8 : o.grav; p.drag = o.drag || 0; p.sway = o.sway || 0; p.floor = o.floor == null ? -99 : o.floor;
    }
  }
  update(dt) {
    let k = 0;
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.grav * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.vz *= f; }
      if (p.sway) p.vx += Math.sin(p.life * 7 + i) * p.sway * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      const t = p.life / p.max;
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
      this.col[k * 3] = p.r; this.col[k * 3 + 1] = p.g; this.col[k * 3 + 2] = p.b;
      this.size[k] = lerp(p.s2, p.s, t); this.alpha[k] = Math.min(1, t * 3);
      k++;
    }
    this.n = k;
    this.geo.setDrawRange(0, k);
    const a = this.geo.attributes; a.position.needsUpdate = a.pcolor.needsUpdate = a.psize.needsUpdate = a.palpha.needsUpdate = true;
  }
  clear() { for (const p of this.p) p.life = 0; }
}
const TEX_SOFT = softDot(), TEX_SQ = squareDot();
const FX = { soft: new PSys(TEX_SOFT, 700, false), glow: new PSys(TEX_SOFT, 500, true), bits: new PSys(TEX_SQ, 800, false), wx: new PSys(TEX_SOFT, 600, false) };
function fxScale() { const s = VIEW_H * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)); for (const k in FX) FX[k].mat.uniforms.scale.value = s; }

// ---------------------------------------------------------------- floating comic text
const popups = [];
function popText(text, pos, o = {}) {
  const [c, x] = cvs(512, 160);
  const size = o.size || 84;
  x.font = `bold ${size}px Impact, 'Arial Black', sans-serif-condensed, 'Roboto Condensed', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const fitFont = max => { let sz = size; while (sz > 22) { x.font = `bold ${sz}px Impact, 'Arial Black', sans-serif-condensed, 'Roboto Condensed', sans-serif`; if (x.measureText(text).width <= max) break; sz -= 4; } };
  fitFont(o.bubble ? 430 : 480);
  if (o.bubble) {
    x.fillStyle = '#fff'; x.strokeStyle = '#1b0f22'; x.lineWidth = 8;
    const w = Math.min(500, x.measureText(text).width + 50);
    x.beginPath(); x.ellipse(256, 76, w / 2, 62, 0, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = '#1b0f22'; x.fillText(text, 256, 80);
  } else {
    x.lineJoin = 'round';
    x.strokeStyle = '#1b0f22'; x.lineWidth = 18; x.strokeText(text, 256, 86);
    const g = x.createLinearGradient(0, 40, 0, 130); const cols = o.colors || ['#fff6a0', '#ffb020'];
    g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    x.fillStyle = g; x.fillText(text, 256, 82);
  }
  const t = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  sp.renderOrder = 20;
  const s = o.scale || 1.6;
  sp.scale.set(s * 3.2, s, 1);
  sp.position.copy(pos);
  scene.add(sp);
  popups.push({ sp, t: 0, life: o.life || 1.3, s, delay: o.delay || 0, vy: o.vy == null ? 0.7 : o.vy });
  sp.visible = !(o.delay > 0);
}
function updatePopups(dt) {
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    if (p.delay > 0) { p.delay -= dt; if (p.delay <= 0) p.sp.visible = true; continue; }
    p.t += dt;
    const k = p.t / p.life;
    const pop = p.t < 0.18 ? 0.4 + 0.8 * smooth(p.t / 0.18) * 1.15 : 1;
    p.sp.scale.set(p.s * 3.2 * pop, p.s * pop, 1);
    p.sp.position.y += p.vy * dt;
    p.sp.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    if (k >= 1) { scene.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); popups.splice(i, 1); }
  }
}
function clearPopups() { for (const p of popups) { scene.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); } popups.length = 0; }
