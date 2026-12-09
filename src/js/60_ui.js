// =====================================================================
//  UI: menus, HUD, level map, ball skins, settings/language, results, boot & loop
// =====================================================================
const UI = {
  screens: ['title', 'levels', 'skins', 'settings', 'result', 'pause'],
  show(id) {
    this.screens.forEach(s => $(s).classList.toggle('hidden', s !== id));
    const menu = id === 'title' || id === 'levels' || id === 'skins' || id === 'settings';
    Bridge.banner(menu);
    if (id) this.hud(false);
  },
  hud(on) { $('hud').classList.toggle('hidden', !on); if (!on) { $('combo').classList.remove('on'); $('hint').classList.add('hidden'); } },
  toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2000); },
  num(n) { try { return n.toLocaleString(LANG); } catch (e) { return String(n); } },

  // ---------------- static texts (re-applied when the language changes)
  texts() {
    $('tagline').textContent = L('tagline');
    $('levelsBtn').textContent = L('levels'); $('skinsBtn').textContent = L('balls');
    $('levelsHdr').textContent = L('levels'); $('skinsHdr').textContent = L('balls'); $('setHdr').textContent = L('settings'); $('langHdr').textContent = L('language');
    $('pauseHdr').textContent = L('paused'); $('resumeBtn').textContent = L('resume'); $('restartBtn').textContent = L('restart'); $('quitBtn').textContent = L('menu');
    $('privBtn').textContent = L('privacy'); $('privBtn2').textContent = L('privacy');
    $('hintTxt').textContent = L('swipe'); $('hintTxt2').textContent = L('swipe2');
    const d = Save.data;
    $('playBtn').textContent = d.unlocked > 1 ? `${L('play')} · ${d.unlocked}` : L('play');
  },

  // ---------------- HUD
  updateHUD() {
    const g = Game, c = g.cfg; if (!c) return;
    $('lname').innerHTML = `<small>${L('level')} ${c.id}</small>${L('d' + c.district)}`;
    $('scoreP').textContent = this.num(g.score);
    let b = ''; for (let i = 0; i < g.maxBalls; i++) b += `<i class="${i < g.balls ? '' : 'gone'}"></i>`;
    $('balls').innerHTML = b;
    let s = ''; for (let i = 0; i < g.need; i++) s += i < g.done ? '✔' : '◎';
    $('tgt').textContent = '\u{1F3AF} ' + s;
    $('combo').classList.remove('on');
  },
  windHUD() {
    if (!Game.cfg) return;
    const w = World.wind, kmh = Math.abs(w) * 8;
    const arrow = $('windArrow');
    const sx = w < 0 ? -1 : 1, len = 0.5 + Math.min(1, Math.abs(w) / 2.6) * 0.6;
    const tr = `scaleX(${sx * len})`;
    if (arrow._tr !== tr) { arrow.style.transform = tr; arrow._tr = tr; }
    let txt = kmh < 1 ? L('calm') : kmh.toFixed(0) + ' km/h';
    if (World.gust) txt += ' \u{1F4A8}';
    const wt = $('windTxt'); if (wt.textContent !== txt) wt.textContent = txt;
    arrow.style.opacity = kmh < 1 ? 0.3 : 1;
  },
  levelCard(c, cb) {
    const el = $('card');
    $('cardN').textContent = `${L('level')} ${c.id}  ·  ${L('d' + c.district)}`;
    $('cardT').textContent = '\u{1F3AF} ' + requiredCount(c) + ' · ⚽ ' + c.balls;
    $('cardTip').textContent = levelTip(c);
    el.classList.remove('hidden', 'show'); void el.offsetWidth; el.classList.add('show');
    Sfx.whistle();
    let done = false;
    const fin = () => { if (done) return; done = true; el.classList.add('hidden'); wrap.removeEventListener('pointerdown', fin, true); cb(); };
    setTimeout(() => wrap.addEventListener('pointerdown', fin, true), 400);
    setTimeout(fin, 3000);
  },

  // ---------------- level map
  levels() {
    this.show('levels');
    const d = Save.data, tot = Save.totalStars();
    $('progBar').style.width = (tot / (LEVEL_COUNT * 3) * 100).toFixed(1) + '%';
    let h = '';
    for (let a = 1; a <= 5; a++) {
      let got = 0; for (let i = (a - 1) * PER_DISTRICT + 1; i <= a * PER_DISTRICT; i++) got += d.stars[i] || 0;
      h += `<div class="act"><h3>${L('d' + a)}<small>${got}/${PER_DISTRICT * 3} ★</small></h3><div class="grid">`;
      for (let i = (a - 1) * PER_DISTRICT + 1; i <= a * PER_DISTRICT; i++) {
        const lock = i > d.unlocked, st = d.stars[i] || 0;
        h += `<div class="lv d${a} ${lock ? 'lock' : ''}" data-l="${i}">${lock ? '\u{1F512}' : i}<div class="st">${[0, 1, 2].map(k => `<b class="${k < st ? 'on' : ''}">★</b>`).join('')}</div></div>`;
      }
      h += '</div></div>';
    }
    $('acts').innerHTML = h;
    $('acts').querySelectorAll('.lv').forEach(el => el.onclick = () => {
      const n = +el.dataset.l;
      if (n > d.unlocked) { Sfx.click(); this.toast(L('locked')); return; }
      Sfx.click(); this.show(null); Game.startLevel(n - 1);
    });
    const cur = $('acts').querySelector(`[data-l="${Math.min(d.unlocked, LEVEL_COUNT)}"]`);
    if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 30);
  },

  // ---------------- ball skins
  skins() {
    this.show('skins');
    const d = Save.data, tot = Save.totalStars();
    const g = $('sgrid');
    g.innerHTML = SKINS.map(s => {
      const own = d.skins[s.id] || (s.req >= 0 && tot >= s.req);
      if (own) d.skins[s.id] = true;
      const req = s.req < 0 ? L('adUnlock') : L('needStars', { n: s.req });
      return `<div class="sk ${d.skin === s.id ? 'sel' : ''} ${own ? '' : 'lock'}" data-s="${s.id}"><div class="ball" style="background-image:url(${ballCanvas(s).toDataURL()})"></div><div class="nm">${s.name}</div><div class="req">${d.skin === s.id ? L('equipped') : own ? '' : req}</div></div>`;
    }).join('');
    Save.save();
    g.querySelectorAll('.sk').forEach(el => el.onclick = () => {
      const s = SKINS.find(k => k.id === el.dataset.s);
      if (d.skins[s.id]) { d.skin = s.id; Save.save(); Ball.setSkin(s.id); Sfx.kick(0.5); this.skins(); return; }
      Sfx.click();
      if (s.req < 0) {
        if (!Bridge.has) { this.toast(L('adUnlock')); return; }
        Bridge.showRewarded(ok => { if (ok) { d.skins[s.id] = true; d.skin = s.id; Save.save(); Ball.setSkin(s.id); Sfx.fanfare(); this.skins(); } });
        return;
      }
      this.toast(L('needStars', { n: s.req }));
    });
  },

  // ---------------- settings & language
  settings() {
    this.show('settings');
    const d = Save.data;
    const tg = (id, key, lab) => { const b = $(id); b.textContent = `${lab}: ${d[key] ? L('on') : L('off')}`; b.classList.toggle('off', !d[key]); };
    tg('tSound', 'sound', L('sound')); tg('tMusic', 'music', L('music')); tg('tVibe', 'vibe', L('vibe'));
    $('langs').innerHTML = LANG_ORDER.map(k => `<button data-k="${k}" class="${k === LANG ? 'sel' : ''}">${LANGS[k].name}</button>`).join('');
    $('langs').querySelectorAll('button').forEach(b => b.onclick = () => { Sfx.click(); d.lang = b.dataset.k; Save.save(); setLang(d.lang); this.texts(); this.settings(); });
    $('privBtn2').classList.toggle('hidden', !Bridge.privacyRequired());
  },

  // ---------------- results
  result(won, r) {
    this.show('result');
    const c = Game.cfg, p = $('resPanel');
    if (won) {
      const last = c.id >= LEVEL_COUNT;
      p.innerHTML = `<h2>${L('complete')}</h2>
        <div class="stars">${[0, 1, 2].map(i => `<i class="${i < r.stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.25}s">★</i>`).join('')}</div>
        <div class="big">${this.num(r.score)}</div><p class="dim">${r.newBest ? L('newBest') : L('best') + ' ' + this.num(r.best)}</p>
        ${last ? `<p>${L('allDone')}</p>` : `<button class="btn" id="rNext">${L('next')} &#9654;</button>`}
        <button class="btn b2 small" id="rRetry">${L('retry')}</button> <button class="btn b3 small" id="rMenu">${L('levels')}</button>`;
      [0, 1, 2].forEach(i => { if (i < r.stars) setTimeout(() => Sfx.ding(i * 2), 300 + i * 250); });
      const nx = $('rNext'); if (nx) nx.onclick = () => { Sfx.click(); Bridge.levelEnd(c.id, () => { this.show(null); Game.startLevel(Game.idx + 1); }); };
    } else {
      const canAd = Bridge.rewardedReady() && !Game.usedContinue;
      p.innerHTML = `<h2 class="bad">${L('failed')}</h2>
        <p>\u{1F3AF} ${r.left} ${L('targetsLeft')}</p>
        ${canAd ? `<button class="btn b4" id="rAd">&#9654; ${L('extra')} <span class="tag">${L('watch')}</span></button>` : ''}
        <button class="btn" id="rRetry">${L('retry')}</button> <button class="btn b3 small" id="rMenu">${L('levels')}</button>`;
      const ad = $('rAd'); if (ad) ad.onclick = () => { Sfx.click(); Bridge.showRewarded(ok => { if (ok) { this.show(null); this.hud(true); Game.continueRun(); } }); };
    }
    $('rRetry').onclick = () => { Sfx.click(); Bridge.levelEnd(c.id, () => { this.show(null); Game.startLevel(Game.idx); }); };
    $('rMenu').onclick = () => { Sfx.click(); Bridge.levelEnd(c.id, () => this.levels()); };
  },

  title() {
    Game.mode = 'menu';
    const n = Math.min(LEVEL_COUNT, Save.data.unlocked);
    Game.cfg = Object.assign({}, LEVELS[n - 1], { guide: 0, bus: null });
    withSeed(n * 31 + 7, () => World.build(Game.cfg)); Ball.reset(); Ball.group.visible = false; Ball.blob.visible = false;
    clearPopups();
    this.texts();
    this.show('title');
  },
  syncToggles() {
    const d = Save.data;
    $('sndBtn2').classList.toggle('off', !d.sound); $('musBtn2').classList.toggle('off', !d.music); $('vibBtn').classList.toggle('off', !d.vibe);
  },
  pause() {
    if (Game.mode !== 'play' && Game.mode !== 'intro') return;
    Input.down = false; Guide.hide(); $('power').classList.remove('on');
    Game.prevMode = Game.mode; Game.mode = 'paused';
    $('pause').classList.remove('hidden');
    $('privBtn').classList.toggle('hidden', !Bridge.privacyRequired());
    this.syncToggles();
  },
  resume() { $('pause').classList.add('hidden'); Game.mode = Game.prevMode || 'play'; },

  init() {
    const tog = (k) => { Sfx.init(); Save.data[k] = !Save.data[k]; Save.save(); Sfx.apply(); this.syncToggles(); Sfx.click(); };
    $('sndBtn2').onclick = () => tog('sound'); $('musBtn2').onclick = () => tog('music'); $('vibBtn').onclick = () => { tog('vibe'); Bridge.vibrate(40); };
    $('tSound').onclick = () => { tog('sound'); this.settings(); }; $('tMusic').onclick = () => { tog('music'); this.settings(); }; $('tVibe').onclick = () => { tog('vibe'); Bridge.vibrate(40); this.settings(); };
    $('playBtn').onclick = () => { Sfx.init(); Sfx.click(); this.show(null); Game.startLevel(Math.min(LEVEL_COUNT, Save.data.unlocked) - 1); };
    $('levelsBtn').onclick = () => { Sfx.init(); Sfx.click(); this.levels(); };
    $('skinsBtn').onclick = () => { Sfx.init(); Sfx.click(); this.skins(); };
    $('setBtn').onclick = () => { Sfx.init(); Sfx.click(); this.settings(); };
    $('levelsBack').onclick = () => { Sfx.click(); this.title(); };
    $('skinsBack').onclick = () => { Sfx.click(); this.title(); };
    $('setBack').onclick = () => { Sfx.click(); this.title(); };
    $('pauseBtn').onclick = () => { Sfx.click(); this.pause(); };
    $('resumeBtn').onclick = () => { Sfx.click(); this.resume(); };
    $('restartBtn').onclick = () => { Sfx.click(); $('pause').classList.add('hidden'); Game.restart(); };
    $('quitBtn').onclick = () => { Sfx.click(); $('pause').classList.add('hidden'); this.title(); };
    $('privBtn').onclick = () => Bridge.showPrivacy(); $('privBtn2').onclick = () => Bridge.showPrivacy();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); Sfx.suspend(); } else Sfx.resume(); });
    wrap.addEventListener('pointerdown', () => Sfx.init(), true);
  }
};

// Android back button: returns true when handled in-game
window.__back = function () {
  try {
    if (Game.mode === 'paused') { UI.resume(); return true; }
    if (Game.mode === 'play' || Game.mode === 'intro') { UI.pause(); return true; }
    if (!$('title').classList.contains('hidden')) return false;
    UI.title(); return true;
  } catch (e) { return false; }
};
window.__onPause = () => { UI.pause(); Sfx.suspend(); };
window.__onResume = () => Sfx.resume();

// ---------------------------------------------------------------- resize & loop
function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  let w, h;
  if (W / H < 0.62) { w = W; h = H; }
  else { h = H; w = Math.round(H * 9 / 16); if (w > W) { w = W; h = Math.round(W * 16 / 9); } }
  wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
  VIEW_W = w; VIEW_H = h;
  document.documentElement.style.setProperty('--u', (w / 100) + 'px');
  const pr = Math.min(window.devicePixelRatio || 1, 2, 1100 / w);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  fxScale();
}
window.addEventListener('resize', resize);

let _last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const rdt = Math.min(0.05, Math.max(0, (now - _last) / 1000)); _last = now;
  Game.frame(rdt, now / 1000);
  fxScale();
  renderer.render(scene, camera);
}

function boot() {
  resize();
  Ball.init(); Foot.init(); Guide.init(); Input.init(); UI.init();
  UI.title();
  $('loading').classList.add('hidden');
  requestAnimationFrame(loop);
  // debug/screenshot helper: #lv12 opens level 12 directly
  if (location.hash.startsWith('#lv')) { const n = parseInt(location.hash.slice(3)) || 1; Save.data.unlocked = Math.max(Save.data.unlocked, n); UI.show(null); Game.startLevel(n - 1); }
  else if (location.hash.startsWith('#demo')) {
    // store-screenshot helper (debug builds only pass a hash): kicks at target k of level n -> #demo12.0
    const [n, k] = location.hash.slice(5).split('.').map(Number); Save.data.unlocked = Math.max(Save.data.unlocked, n); UI.show(null); Game.startLevel(n - 1);
    setTimeout(() => {
      const T = World.targets.filter(t => !t.bonus && t.type !== 'tv')[k || 0]; if (!T) return;
      const c = World.colliders.find(c => c.target === T);
      const [x, y, z] = T.type === 'bin' ? [T.x, T.top + 0.3, T.z] : T.type === 'window' ? [T.at.x, T.at.y, 0.05] : c && c.sphere ? [c.c.x, c.c.y, c.c.z + 0.1] : c ? [(c.min.x + c.max.x) / 2, (c.min.y + c.max.y) / 2, c.max.z] : [T.at.x, T.at.y, T.at.z];
      const sim = a => { const p = Ball.rest(), v = launchVel(a); for (let i = 0; i < 900; i++) { stepAcc(v, 0, _acc, true); v.addScaledVector(_acc, 1 / 120); v.multiplyScalar(1 - DRAG / 120); p.addScaledVector(v, 1 / 120); if (p.z <= z) return p; if (p.y < -1) return null; } return null; };
      let best = null, be = 1e9;
      for (let p = 0; p <= 1; p += 0.004) for (let ang = -0.5; ang <= 0.5; ang += 0.004) { const r = sim({ p, ang, spin: 0 }); if (!r) continue; const e = Math.hypot(r.x - x, r.y - y); if (e < be) { be = e; best = { p, ang, spin: 0, valid: true }; } }
      if (best) Game.kick(best);
    }, 4200);
  }
  else if (location.hash === '#levels') UI.levels();
  else if (location.hash === '#skins') UI.skins();
}
boot();
