
/* ============================ 8. GİRDİ ============================ */
const DEFAULT_BINDINGS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  fire: ['Mouse0'], aim: ['Mouse2'], reload: ['KeyR'], crouch: ['KeyC'], flashlight: ['KeyF'], interact: ['KeyE'],
  sprint: ['ShiftLeft', 'ShiftRight'], rotL: ['KeyZ'], rotR: ['KeyX'], pause: ['Escape', 'KeyP'], help: ['KeyH'],
  inventory: ['Tab', 'KeyI'], w1: ['Digit1'], w2: ['Digit2'], w3: ['Digit3'], d4: ['Digit4'], d5: ['Digit5'], d6: ['Digit6'], d7: ['Digit7'], d8: ['Digit8'], d9: ['Digit9'], gfx: ['KeyG'], horn: ['Space'],
  build: ['KeyB'], rotate: ['KeyR'], map: ['KeyM'], drive: ['KeyV'], track: ['KeyT'],
};
// Kaynaktan bağımsız aksiyon katmanı: oyun kodu yalnız aksiyon adlarını bilir (klavye/fare, dokunmatik, gamepad).
class InputManager {
  constructor() {
    this.sources = []; this.down = new Set(); this.prev = new Set(); this.latched = new Set();
    this.move = { x: 0, y: 0 }; this.pointer = { x: innerWidth / 2, y: innerHeight / 2 };
    this.aimMode = 'pointer'; this.aimDir = { x: 0, y: 1 }; this.zoom = 0; this.enabled = true;
  }
  addSource(s) { this.sources.push(s); s.attach(this); return s; }
  press(a) { this.latched.add(a); }
  update() {
    this.down.clear(); let ax = 0, ay = 0;
    for (const s of this.sources) { s.collect(this.down); if (s.axis) { ax += s.axis.x; ay += s.axis.y; } }
    ax += (this.down.has('right') ? 1 : 0) - (this.down.has('left') ? 1 : 0);
    ay += (this.down.has('up') ? 1 : 0) - (this.down.has('down') ? 1 : 0);
    const l = Math.hypot(ax, ay); if (l > 1) { ax /= l; ay /= l; }
    this.move.x = ax; this.move.y = ay;
  }
  isDown(a) { return this.down.has(a); }
  justPressed(a) { return this.latched.has(a) || (this.down.has(a) && !this.prev.has(a)); }
  endFrame() { this.prev = new Set(this.down); this.latched.clear(); this.zoom = 0; }
}
class KeyboardMouseSource {
  constructor(el, bindings = DEFAULT_BINDINGS) {
    this.el = el; this.map = new Map(); this.held = new Set();
    for (const [a, codes] of Object.entries(bindings)) for (const c of codes) { if (!this.map.has(c)) this.map.set(c, []); this.map.get(c).push(a); }
  }
  attach(mgr) {
    const down = code => { const a = this.map.get(code); if (!a) return false; for (const x of a) { if (!this.held.has(x)) mgr.press(x); this.held.add(x); } return true; };
    const up = code => { const a = this.map.get(code); if (a) for (const x of a) this.held.delete(x); };
    addEventListener('keydown', e => { if (!mgr.enabled) return; if (this.map.has(e.code)) e.preventDefault(); if (!e.repeat) down(e.code); });
    addEventListener('keyup', e => up(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mgr.pointer.x = e.clientX; mgr.pointer.y = e.clientY; mgr.aimMode = 'pointer'; });
    this.el.addEventListener('mousedown', e => { if (mgr.enabled) down('Mouse' + e.button); });
    addEventListener('mouseup', e => up('Mouse' + e.button));
    this.el.addEventListener('contextmenu', e => e.preventDefault());
    this.el.addEventListener('wheel', e => { e.preventDefault(); if (mgr.enabled) mgr.zoom += e.deltaY; }, { passive: false });
  }
  collect(set) { for (const a of this.held) set.add(a); }
}
// DOKUNMATİK KONTROL: sol yarıda serbest joystick (yürü / kenardan taşınca koş), sağda SALDIR çubuğu (basılı tut = saldır,
// sürükle = nişan yönü, sürüklemeden = en yakın hedefe otomatik nişan), bağlamsal butonlar ve üst menü şeridi.
// Oyun kodu yalnız aksiyon adlarını görür; bu sınıf klavye/fare kaynağının eşdeğeridir.
class TouchSource {
  constructor(el) { this.el = el; this.axis = { x: 0, y: 0 }; this.held = new Set(); this.toggled = new Set(); this.onFn = null; this.move = null; this.fire = null; this.cam = new Map(); this.lastMove = { x: 0, y: 1 }; }
  attach(mgr) {
    this.mgr = mgr; mgr.aimMode = 'direction'; mgr.autoAim = false;
    const root = this.root = document.createElement('div'); root.id = 'touch';
    root.innerHTML = `
      <div class="tz" id="tz-move"></div><div class="tz" id="tz-cam"></div>
      <div class="stick" id="st-move"><i></i></div>
      <div class="tbar">
        <button class="tb" data-fn="pause" id="tb-pause">❚❚</button>
        <button class="tb" data-a="inventory">ÇANTA</button>
        <button class="tb" data-a="map">HARİTA</button>
        <button class="tb" data-a="build" id="tb-build">İNŞA</button>
        <button class="tb" data-a="track">GÖREV ›</button>
        <button class="tb" data-fn="cam" id="tb-cam">KAMERA</button>
        <button class="tb" data-a="drive" id="tb-drive">SÜRÜŞ</button>
      </div>
      <div class="tbtn fire" id="tb-fire"><i></i><span>SALDIR</span></div>
      <div class="tbtn" id="tb-int" data-a="interact"><span>E</span><em></em></div>
      <div class="tbtn sm" id="tb-run" data-toggle="sprint"><span>KOŞ</span></div>
      <div class="tbtn sm" id="tb-crouch" data-a="crouch"><span>ÇÖMEL</span></div>
      <div class="tbtn sm" id="tb-reload" data-a="reload"><span>DOLDUR</span></div>
      <div class="tbtn sm" id="tb-wpn" data-fn="weapon"><span>SİLAH</span><em></em></div>
      <div class="tbtn sm" id="tb-light" data-a="flashlight"><span>FENER</span></div>
      <div class="tbtn sm" id="tb-horn" data-a="horn"><span>KORNA</span></div>
      <div class="tbtn" id="tb-place" data-fn="place"><span>KOY</span></div>
      <div class="tbtn sm" id="tb-rot" data-a="rotate"><span>ÇEVİR</span></div>`;
    document.body.appendChild(root);
    this.guardZoom(root);
    const $q = id => root.querySelector(id), stick = $q('#st-move'), knob = stick.firstElementChild, R = 58;
    this.btnInt = $q('#tb-int'); this.btnWpn = $q('#tb-wpn'); this.btnRun = $q('#tb-run'); this.btnPause = $q('#tb-pause'); this.btnBuild = $q('#tb-build');
    const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } };
    // --- yürüme çubuğu (parmağın değdiği yerde belirir)
    const mz = $q('#tz-move');
    mz.addEventListener('pointerdown', e => {
      if (this.move) return; e.preventDefault(); mz.setPointerCapture(e.pointerId);
      this.move = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
      stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; stick.classList.add('on'); knob.style.transform = 'translate(-50%,-50%)';
    });
    mz.addEventListener('pointermove', e => {
      const m = this.move; if (!m || m.id !== e.pointerId) return;
      let dx = e.clientX - m.ox, dy = e.clientY - m.oy; const d = Math.hypot(dx, dy), raw = d / R;
      if (d > R * 1.6) { m.ox = e.clientX - dx / d * R * 1.6; m.oy = e.clientY - dy / d * R * 1.6; stick.style.left = m.ox + 'px'; stick.style.top = m.oy + 'px'; } // çubuk parmağı izler
      const k = Math.min(1, raw); const nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : 0;
      const dead = raw < 0.12 ? 0 : (k - 0.12) / 0.88;
      this.axis.x = nx * dead; this.axis.y = -ny * dead;
      if (dead > 0.2) { this.lastMove.x = nx; this.lastMove.y = -ny; }
      this.autoSprint = raw > 1.3;
      knob.style.transform = `translate(calc(-50% + ${nx * Math.min(d, R)}px), calc(-50% + ${ny * Math.min(d, R)}px))`;
    });
    const endMove = e => { const m = this.move; if (!m || m.id !== e.pointerId) return; this.move = null; this.axis.x = this.axis.y = 0; this.autoSprint = false; stick.classList.remove('on'); };
    mz.addEventListener('pointerup', endMove); mz.addEventListener('pointercancel', endMove);
    // --- SALDIR çubuğu
    const fb = $q('#tb-fire'), fk = fb.firstElementChild;
    fb.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); fb.setPointerCapture(e.pointerId); const r = fb.getBoundingClientRect();
      this.fire = { id: e.pointerId, ox: r.left + r.width / 2, oy: r.top + r.height / 2, aimed: false };
      if (!this.held.has('fire')) mgr.press('fire'); this.held.add('fire'); mgr.autoAim = true; fb.classList.add('on'); vib(8);
    });
    fb.addEventListener('pointermove', e => {
      const f = this.fire; if (!f || f.id !== e.pointerId) return;
      const dx = e.clientX - f.ox, dy = e.clientY - f.oy, d = Math.hypot(dx, dy);
      if (d > 18) { f.aimed = true; mgr.autoAim = false; mgr.aimDir.x = dx / d; mgr.aimDir.y = -dy / d; }
      else if (!f.aimed) mgr.autoAim = true;
      const c = Math.min(d, 46); fk.style.transform = d > 0 ? `translate(calc(-50% + ${dx / d * c}px), calc(-50% + ${dy / d * c}px))` : 'translate(-50%,-50%)';
    });
    const endFire = e => { const f = this.fire; if (!f || f.id !== e.pointerId) return; this.fire = null; this.held.delete('fire'); mgr.autoAim = false; fb.classList.remove('on'); fk.style.transform = 'translate(-50%,-50%)'; };
    fb.addEventListener('pointerup', endFire); fb.addEventListener('pointercancel', endFire);
    // --- kamera alanı: iki parmakla yakınlaş, tek parmakla yatay kaydır = kamerayı döndür
    const cz = $q('#tz-cam');
    cz.addEventListener('pointerdown', e => {
      e.preventDefault(); try { cz.setPointerCapture(e.pointerId); } catch (er) { }
      const now = performance.now(); for (const [id, c] of this.cam) if (now - c.t > 4000) this.cam.delete(id); // takılı kalmış eski dokunuşları at
      if (this.cam.size === 0 && now - (this.camTap || 0) < 300 && this.onFn) this.onFn('camReset'); // çift dokunuş = kamerayı varsayılana döndür
      this.camTap = now;
      this.cam.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, done: false, t: now }); this.pinch = null;
    });
    cz.addEventListener('pointermove', e => {
      const c = this.cam.get(e.pointerId); if (!c) return; c.x = e.clientX; c.y = e.clientY; c.t = performance.now();
      if (this.cam.size >= 2) { const [a, b] = [...this.cam.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch != null) mgr.zoom += clamp((this.pinch - d) * 4, -60, 60); this.pinch = d; return; }
      if (!c.done && Math.abs(c.x - c.sx) > 70) { mgr.press(c.x > c.sx ? 'rotR' : 'rotL'); c.done = true; }
    });
    const endCam = e => { this.cam.delete(e.pointerId); if (this.cam.size < 2) this.pinch = null; };
    cz.addEventListener('pointerup', endCam); cz.addEventListener('pointercancel', endCam); cz.addEventListener('lostpointercapture', endCam);
    addEventListener('pointerup', endCam); addEventListener('pointercancel', endCam); // parmak başka yerde kalksa da temizle
    addEventListener('pointerup', e => { if (this.move && this.move.id === e.pointerId) endMove(e); if (this.fire && this.fire.id === e.pointerId) endFire(e); });
    addEventListener('pointercancel', e => { if (this.move && this.move.id === e.pointerId) endMove(e); if (this.fire && this.fire.id === e.pointerId) endFire(e); });
    // --- butonlar
    root.querySelectorAll('[data-a],[data-fn],[data-toggle]').forEach(b => {
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation(); vib(6); b.classList.add('on');
        if (b.dataset.a) { mgr.press(b.dataset.a); this.held.add(b.dataset.a); b._a = b.dataset.a; }
        if (b.dataset.fn && this.onFn) this.onFn(b.dataset.fn);
        if (b.dataset.toggle) { const t = b.dataset.toggle; if (this.toggled.has(t)) this.toggled.delete(t); else this.toggled.add(t); b.classList.toggle('lit', this.toggled.has(t)); }
      });
      const up = () => { b.classList.remove('on'); if (b._a) { this.held.delete(b._a); b._a = null; } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
  }
  guardZoom(root) { // tarayıcının çift dokunma / iki parmak yakınlaştırmasını tamamen kapat; olursa geri sıfırla
    const stop = e => { if (e.cancelable) e.preventDefault(); }, opt = { passive: false };
    for (const t of ['touchstart', 'touchmove', 'touchend']) { root.addEventListener(t, stop, opt); this.el.addEventListener(t, stop, opt); }
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, opt); // iOS Safari pinch
    document.addEventListener('dblclick', stop, opt);
    document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault(); }, opt);
    let lastEnd = 0; // paneller dışında hızlı ikinci dokunuş = yakınlaştırma; engelle
    document.addEventListener('touchend', e => { const n = performance.now(), t = e.target; const inPanel = t && t.closest && t.closest('.panel,#mapview,#pause,#death,#ending,#boot,#dlg,#menu,#inv,#build,#stash,#paper,#skip-cine'); if (!inPanel && n - lastEnd < 350 && e.cancelable) e.preventDefault(); lastEnd = n; }, opt);
    const meta = document.querySelector('meta[name=viewport]'), base = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    const reset = () => { if (!meta) return; meta.setAttribute('content', base.replace('maximum-scale=1', 'maximum-scale=1.01')); requestAnimationFrame(() => { meta.setAttribute('content', base); window.scrollTo(0, 0); }); };
    this.resetZoom = reset;
    if (window.visualViewport) { const vv = window.visualViewport; const chk = () => { if (vv.scale > 1.01 || vv.offsetLeft > 1 || vv.offsetTop > 1) reset(); }; vv.addEventListener('resize', chk); vv.addEventListener('scroll', chk); setInterval(chk, 1000); }
    addEventListener('orientationchange', () => setTimeout(reset, 300));
  }
  collect(set) {
    for (const a of this.held) set.add(a); for (const a of this.toggled) set.add(a);
    if (this.autoSprint) set.add('sprint');
    if (!this.fire && this.mgr) { const l = Math.hypot(this.axis.x, this.axis.y); if (l > 0.2) { this.mgr.aimDir.x = this.axis.x / l; this.mgr.aimDir.y = this.axis.y / l; } }
  }
  setState(cls) { if (this.root.className !== cls) this.root.className = cls; }
  releaseAll() { this.held.clear(); this.axis.x = this.axis.y = 0; this.move = this.fire = null; this.cam.clear(); this.pinch = null; this.autoSprint = false; if (this.mgr) this.mgr.autoAim = false; this.root.querySelectorAll('.on').forEach(e => e.classList.remove('on')); this.root.querySelector('#st-move').classList.remove('on'); }
}

/* ============================ 9. SES (tamamen sentez) ============================ */
class AudioEngine {
  constructor() { this.ctx = null; this.ready = false; this.whistle = 0; this.moans = false; this.voices = 0; }
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.18;
    this.master.connect(comp).connect(ctx.destination);
    this.amb = this.bus(1); this.sfx = this.bus(1); this.ui = this.bus(0.75); this.mus = this.bus(0.0);
    this.white = this.noiseBuf('white', 4); this.brown = this.noiseBuf('brown', 6);
    this.crunch = Array.from({ length: 6 }, () => this.crunchBuf());
    this.echo = ctx.createDelay(1); this.echo.delayTime.value = 0.24;
    const efb = ctx.createGain(); efb.gain.value = 0.32; const elp = this.filt('lowpass', 1500), eo = ctx.createGain(); eo.gain.value = 0.5;
    this.echo.connect(elp); elp.connect(efb); efb.connect(this.echo); elp.connect(eo); eo.connect(this.master);
    this.verb = ctx.createConvolver(); this.verb.buffer = this.makeIR(1.2); const vo = ctx.createGain(); vo.gain.value = 0.55; this.verb.connect(vo); vo.connect(this.master);
    this.longVerb = ctx.createConvolver(); this.longVerb.buffer = this.makeIR(3.2); const lvo = ctx.createGain(); lvo.gain.value = 0.6; this.longVerb.connect(lvo); lvo.connect(this.master);
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = (1 + 18) * x / (1 + 18 * Math.abs(x)); } this.curve = curve;
    this.nextMoan = ctx.currentTime + 10; this.ready = true;
  }
  bus(v) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(this.master); return g; }
  gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  now() { return this.ctx ? this.ctx.currentTime : 0; }
  noiseBuf(type, sec) {
    const sr = this.ctx.sampleRate, n = sr * sec | 0, b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (type === 'white') d[i] = w; else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } }
    return b;
  }
  makeIR(sec) {
    const sr = this.ctx.sampleRate, n = sr * sec | 0, b = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    return b;
  }
  crunchBuf() {
    const sr = this.ctx.sampleRate, n = sr * 0.22 | 0, b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    const g = 45 + Math.random() * 40 | 0;
    for (let k = 0; k < g; k++) {
      const t0 = Math.pow(Math.random(), 1.6) * n * 0.8 | 0, len = sr * (0.001 + Math.random() * 0.004) | 0, a = (0.3 + Math.random() * 0.7) * (1 - t0 / n);
      for (let i = 0; i < len && t0 + i < n; i++) d[t0 + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (len * 0.3));
    }
    for (let i = 0; i < n; i++) d[i] += (Math.random() * 2 - 1) * 0.12 * Math.exp(-i / n * 9);
    return b;
  }
  env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  pan(v, dest) { if (!this.ctx.createStereoPanner) return dest; const p = this.ctx.createStereoPanner(); p.pan.value = clamp(v, -1, 1); p.connect(dest); return p; }
  filt(type, f, q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  src(buf, loop = false, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; s.playbackRate.value = rate; return s; }
  osc(type, f) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  noiseHit(t, out, type, f, q, amp, a, d, rate = 1) { const s = this.src(this.white, false, rate), fl = this.filt(type, f, q), g = this.gain(); this.env(g, t, amp, a, d); s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * 3, a + d + 0.05); return g; }
  ping(t, out, freqs, amp, dec) { for (const f of freqs) { const o = this.osc('sine', f * (0.97 + Math.random() * 0.06)), g = this.gain(); this.env(g, t, amp, 0.001, dec); o.connect(g).connect(out); o.start(t); o.stop(t + dec + 0.05); } }
  spatial(pan, dist, maxD = 60) { const v = 1 / (1 + dist * 0.07), lp = this.filt('lowpass', 900 + (1 - Math.min(1, dist / maxD)) * 9000), g = this.gain(v); g.connect(lp); lp.connect(this.pan(pan, this.sfx)); return g; }

  // ---- Ortam: rüzgar ----
  startWind() {
    if (!this.ready || this._wind) return;
    const s1 = this.src(this.brown, true), lp = this.filt('lowpass', 500), g = this.gain();
    s1.connect(lp).connect(g).connect(this.amb);
    const s2 = this.src(this.white, true, 0.5), bp = this.filt('bandpass', 900, 9), g2 = this.gain();
    s2.connect(bp).connect(g2).connect(this.amb);
    s1.start(); s2.start();
    this._wind = { lp, g, bp, g2, s: 0.4, indoor: false, level: 0.6 };
  }
  setWind(strength, indoor) { if (this._wind) { this._wind.s = strength; this._wind.indoor = indoor; } }
  setWindLevel(v) { if (this._wind) this._wind.level = v; }
  // ---- Telsiz ----
  startRadio() {
    if (!this.ready || this._radio) return;
    const s = this.src(this.white, true), hp = this.filt('highpass', 500), pk = this.filt('peaking', 2400, 0.8), lp = this.filt('lowpass', 5200);
    pk.gain.value = 8;
    const g = this.gain(), an = this.ctx.createAnalyser(); an.fftSize = 1024;
    s.connect(hp).connect(pk).connect(lp).connect(g); g.connect(an); g.connect(this.amb);
    s.start(); this._radio = { s, g, level: 1, next: this.ctx.currentTime + 1.2 }; this.analyser = an;
  }
  setRadioLevel(v) { if (this._radio) this._radio.level = v; }
  stopRadio() { const r = this._radio; if (!r) return; r.level = 0; setTimeout(() => { try { r.s.stop(); } catch (e) { } }, 2500); this._radio = null; this._radioFading = r; }
  squelch() {
    if (!this.ready) return;
    const t = this.ctx.currentTime, o = this.osc('square', 1450), g = this.gain(), bp = this.filt('bandpass', 1500, 2);
    o.frequency.exponentialRampToValueAtTime(850, t + 0.12);
    this.env(g, t, 0.035, 0.005, 0.14); o.connect(bp).connect(g).connect(this.amb); o.start(t); o.stop(t + 0.2);
  }
  radioVoice(dur = 2.2) { // telsiz konuşması (anlaşılmaz, formant cıvıltıları + parazit)
    if (!this.ready) return; const t0 = this.ctx.currentTime;
    this.squelch();
    const out = this.gain(0.8), bp = this.filt('bandpass', 1600, 1.2), sh = this.ctx.createWaveShaper(); sh.curve = this.curve;
    out.connect(sh).connect(bp).connect(this.amb);
    let t = t0 + 0.12;
    while (t < t0 + dur) {
      const l = 0.06 + Math.random() * 0.16, o = this.osc('sawtooth', 110 + Math.random() * 80), f = this.filt('bandpass', 500 + Math.random() * 1500, 4), g = this.gain();
      this.env(g, t, 0.12, 0.01, l); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + l + 0.05);
      t += l + Math.random() * 0.07;
    }
    this.noiseHit(t0, this.amb, 'bandpass', 2400, 0.8, 0.05, 0.05, dur);
    setTimeout(() => this.squelch(), dur * 1000);
  }
  // ---- Kalp atışı ----
  startHeart(bpm = 56) { if (this.ready) this._heart = { bpm, next: this.ctx.currentTime + 0.4, level: 1 }; }
  setHeart(bpm, level) { if (!this._heart && this.ready) this.startHeart(bpm); if (this._heart) { if (bpm) this._heart.bpm = bpm; if (level !== undefined) this._heart.level = level; } }
  thump(t, amp) {
    if (amp < 0.01) return;
    const o = this.osc('sine', 64), g = this.gain(), lp = this.filt('lowpass', 160);
    o.frequency.setValueAtTime(64, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.14);
    this.env(g, t, amp * 0.6, 0.01, 0.24); o.connect(lp).connect(g).connect(this.amb); o.start(t); o.stop(t + 0.3);
  }
  // ---- Müzik: karanlık atmosferik pad (detune saw akorları) ----
  startMusic(level = 0.22) {
    if (!this.ready) return;
    if (!this._music) {
      const out = this.gain(1), lp = this.filt('lowpass', 700, 0.5), lfo = this.osc('sine', 0.07), lg = this.gain(320);
      lfo.connect(lg).connect(lp.frequency); lfo.start();
      out.connect(lp).connect(this.mus); lp.connect(this.longVerb);
      const voices = [];
      for (let i = 0; i < 4; i++) for (const det of [-7, 6]) { const o = this.osc('sawtooth', 110); o.detune.value = det; const g = this.gain(0.045); o.connect(g).connect(out); o.start(); voices.push({ o, g, i }); }
      const sub = this.osc('sine', 55), sg = this.gain(0.12); sub.connect(sg).connect(this.mus); sub.start();
      this._music = { voices, sub, step: 0, next: this.ctx.currentTime };
    }
    this.mus.gain.setTargetAtTime(level, this.ctx.currentTime, 1.5);
  }
  stopMusic(fade = 3) { if (this._music) this.mus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, fade / 3); }
  // ---- Siren (iki tonlu, uzak) ----
  startSiren(pan = 0.4) {
    if (!this.ready || this._siren) return;
    const o = this.osc('sawtooth', 600), lfo = this.osc('sine', 0.18), lg = this.gain(260); lfo.connect(lg).connect(o.frequency);
    const sh = this.ctx.createWaveShaper(); sh.curve = this.curve; const lp = this.filt('lowpass', 1400), g = this.gain(0);
    o.connect(sh).connect(lp).connect(g); g.connect(this.pan(pan, this.amb)); g.connect(this.longVerb);
    o.start(); lfo.start(); g.gain.setTargetAtTime(0.05, this.ctx.currentTime, 1.5);
    this._siren = { o, lfo, g };
  }
  stopSiren() { const s = this._siren; if (!s) return; s.g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 1.2); setTimeout(() => { try { s.o.stop(); s.lfo.stop(); } catch (e) { } }, 5000); this._siren = null; }
  // ---- Helikopter (rotor "vop" darbeleri + türbin) ----
  startHeli() {
    if (!this.ready || this._heli) return;
    const n = this.src(this.brown, true), lp = this.filt('lowpass', 420), am = this.gain(0), lfo = this.osc('square', 11), lg = this.gain(0.5);
    lfo.connect(lg).connect(am.gain); n.connect(lp).connect(am);
    const tur = this.osc('sawtooth', 1850), tg = this.gain(0.006), tf = this.filt('bandpass', 1850, 6); tur.connect(tf).connect(tg);
    const hum = this.osc('sawtooth', 62), hg = this.gain(0.05), hf = this.filt('lowpass', 240); hum.connect(hf).connect(hg);
    const out = this.gain(0), pn = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    am.connect(out); tg.connect(out); hg.connect(out);
    if (pn) { out.connect(pn); pn.connect(this.sfx); } else out.connect(this.sfx);
    out.connect(this.echo);
    n.start(); lfo.start(); tur.start(); hum.start();
    this._heli = { out, pn, lfo, nodes: [n, lfo, tur, hum] };
  }
  setHeli(level, pan = 0, rate = 11) { const h = this._heli; if (!h) return; const t = this.ctx.currentTime; h.out.gain.setTargetAtTime(level, t, 0.3); if (h.pn) h.pn.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.2); h.lfo.frequency.setTargetAtTime(rate, t, 0.5); }
  stopHeli() { const h = this._heli; if (!h) return; h.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 1.2); setTimeout(() => h.nodes.forEach(n => { try { n.stop(); } catch (e) { } }), 5000); this._heli = null; }
  // ---- Araç motoru ----
  startEngine(type) {
    if (!this.ready) return; this.stopEngine();
    const base = type === 'truck' ? 34 : type === 'jeep' ? 42 : 50;
    const o1 = this.osc('sawtooth', base), o2 = this.osc('square', base * 2), n = this.src(this.brown, true);
    const g1 = this.gain(0.09), g2 = this.gain(0.03), gn = this.gain(0.12), lp = this.filt('lowpass', 500, 1.2), out = this.gain(0);
    o1.connect(g1).connect(lp); o2.connect(g2).connect(lp); n.connect(gn).connect(lp); lp.connect(out).connect(this.sfx);
    o1.start(); o2.start(); n.start();
    out.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.2);
    // marş sesi
    const t = this.ctx.currentTime; this.noiseHit(t, this.sfx, 'bandpass', 300, 2, 0.3, 0.02, 0.5);
    this._eng = { o1, o2, n, lp, out, base };
  }
  setEngine(rpm, load) { const e = this._eng; if (!e) return; const t = this.ctx.currentTime, f = e.base * (1 + rpm * 2.2); e.o1.frequency.setTargetAtTime(f, t, 0.08); e.o2.frequency.setTargetAtTime(f * 2.01, t, 0.08); e.lp.frequency.setTargetAtTime(320 + rpm * 1400 + load * 400, t, 0.1); e.out.gain.setTargetAtTime(0.55 + load * 0.45, t, 0.1); }
  stopEngine() { const e = this._eng; if (!e) return; e.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15); setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.n.stop(); } catch (er) { } }, 800); this._eng = null; }
  horn() { if (!this.ready) return; const t = this.ctx.currentTime; for (const f of [415, 520]) { const o = this.osc('square', f), g = this.gain(), lp = this.filt('lowpass', 1800); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.08, t + 0.02); g.gain.setValueAtTime(0.08, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(lp).connect(g).connect(this.sfx); g.connect(this.echo); o.start(t); o.stop(t + 0.65); } }
  crash(force) { if (!this.ready) return; const t = this.ctx.currentTime, a = Math.min(1, force / 12); this.noiseHit(t, this.sfx, 'lowpass', 900, 0.7, 0.6 * a, 0.002, 0.25); this.ping(t, this.sfx, [380, 610, 1120], 0.05 * a, 0.3); }
  // ---- Silahlar ----
  gunshot(w = 'rifle', indoor = false, pan = 0, dist = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, out = dist > 1 ? this.spatial(pan, dist) : this.sfx, det = 0.9 + Math.random() * 0.2;
    const P = { rifle: [1900, 2300, 155, 0.85], pistol: [2600, 3200, 210, 0.6], shotgun: [1300, 1700, 110, 1.0] }[w] || [1900, 2300, 155, 0.85];
    this.noiseHit(t, out, 'highpass', P[0] * det, 0.7, 0.85 * P[3], 0.0005, 0.035, det);
    const body = this.noiseHit(t, out, 'lowpass', P[1] * det, 0.9, 0.85 * P[3], 0.001, w === 'shotgun' ? 0.24 : 0.15, 0.7 * det);
    body.connect(indoor ? this.verb : this.echo);
    const o = this.osc('sine', P[2] * det), g = this.gain(); o.frequency.exponentialRampToValueAtTime(40, t + 0.13);
    this.env(g, t, 0.95 * P[3], 0.001, w === 'shotgun' ? 0.25 : 0.17); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
    const s = this.src(this.brown), lp = this.filt('lowpass', indoor ? 900 : 1300), g2 = this.gain();
    this.env(g2, t + 0.01, (indoor ? 0.45 : 0.32) * P[3], 0.01, indoor ? 0.55 : 0.95); s.connect(lp).connect(g2); g2.connect(out); g2.connect(indoor ? this.verb : this.echo); s.start(t, Math.random() * 3, 1.3);
    if (dist < 1) this.ping(t + 0.02, out, [3100 * det], 0.02, 0.025);
  }
  explosion(dist = 0, pan = 0) {
    if (!this.ready) return; const t = this.ctx.currentTime, v = 1 / (1 + dist * 0.04), out = this.pan(pan, this.sfx);
    const o = this.osc('sine', 70), g = this.gain(); o.frequency.exponentialRampToValueAtTime(24, t + 1.4); this.env(g, t, 1.0 * v, 0.005, 1.6); o.connect(g).connect(out); o.start(t); o.stop(t + 1.8);
    const n = this.noiseHit(t, out, 'lowpass', 2200, 0.7, 0.9 * v, 0.002, 0.9); n.connect(this.echo); n.connect(this.longVerb);
    for (let i = 0; i < 14; i++) this.noiseHit(t + 0.1 + Math.random() * 1.4, out, 'bandpass', 2000 + Math.random() * 3000, 2, 0.08 * v, 0.001, 0.02);
  }
  casing(surface, delay = 0.35) {
    if (!this.ready) return; const t = this.ctx.currentTime + delay;
    if (surface === 'snow' || surface === 'water') this.noiseHit(t, this.sfx, 'lowpass', 900, 0.7, 0.05, 0.001, 0.02);
    else { this.ping(t, this.sfx, [4300, 6200, 7900], 0.02, 0.11); this.ping(t + 0.09, this.sfx, [4400, 6100], 0.01, 0.07); }
  }
  dryFire() { if (!this.ready) return; const t = this.ctx.currentTime; this.ping(t, this.sfx, [2300, 3600], 0.06, 0.035); this.noiseHit(t, this.sfx, 'highpass', 3000, 0.7, 0.12, 0.001, 0.012); }
  weaponSwitch() { if (!this.ready) return; const t = this.ctx.currentTime; this.noiseHit(t, this.sfx, 'bandpass', 1200, 2, 0.1, 0.005, 0.08); this.ping(t + 0.12, this.sfx, [2100, 3300], 0.04, 0.05); }
  reload(w = 'rifle') {
    if (!this.ready) return; const t = this.ctx.currentTime, o = this.sfx, k = w === 'pistol' ? 0.6 : w === 'shotgun' ? 1.2 : 1;
    this.ping(t + 0.1 * k, o, [2200, 3500, 5100], 0.05, 0.08); this.noiseHit(t + 0.1 * k, o, 'highpass', 2500, 0.7, 0.12, 0.001, 0.015);
    const s = this.src(this.white), bp = this.filt('bandpass', 900, 2), g = this.gain(); bp.frequency.setValueAtTime(700, t + 0.25 * k); bp.frequency.linearRampToValueAtTime(2200, t + 0.42 * k);
    this.env(g, t + 0.25 * k, 0.09, 0.02, 0.15); s.connect(bp).connect(g).connect(o); s.start(t + 0.25 * k, 1, 0.3);
    this.noiseHit(t + 1.12 * k, o, 'lowpass', 3000, 0.7, 0.35, 0.001, 0.05); this.ping(t + 1.12 * k, o, [1300, 2100, 3300], 0.07, 0.12);
    this.ping(t + 1.3 * k, o, [2800, 4100], 0.05, 0.05);
    const s2 = this.src(this.white), bp2 = this.filt('bandpass', 800, 2.5), g2 = this.gain(); bp2.frequency.setValueAtTime(800, t + 1.8 * k); bp2.frequency.linearRampToValueAtTime(2600, t + 1.94 * k);
    this.env(g2, t + 1.8 * k, 0.14, 0.01, 0.13); s2.connect(bp2).connect(g2).connect(o); s2.start(t + 1.8 * k, 2, 0.25);
    this.noiseHit(t + 2.02 * k, o, 'lowpass', 2500, 0.7, 0.4, 0.001, 0.06); this.ping(t + 2.02 * k, o, [1800, 2900, 4600], 0.07, 0.1);
  }
  impact(metal = false) { if (!this.ready) return; const t = this.ctx.currentTime; this.noiseHit(t, this.sfx, 'bandpass', 2200, 1.2, 0.12, 0.001, 0.05); if (metal) this.ping(t, this.sfx, [3400, 5200], 0.03, 0.12); }
  // ---- Zombi sesleri ----
  zVoice(kind, pan = 0, dist = 0) {
    if (!this.ready || this.voices > 7) return;
    const ctx = this.ctx, t = ctx.currentTime, v = 1 / (1 + dist * 0.09), R = Math.random;
    const P = { growl: [80, 135, 0.7, 1.5, 0.18, 9], scream: [170, 240, 0.55, 0.9, 0.3, 15], attack: [120, 175, 0.25, 0.35, 0.26, 12], death: [65, 95, 0.7, 1.1, 0.24, 21], hit: [110, 160, 0.15, 0.22, 0.2, 18] }[kind];
    const f0 = lerp(P[0], P[1], R()), dur = lerp(P[2], P[3], R()), amp = P[4] * v;
    const o = this.osc('sawtooth', kind === 'scream' ? f0 * 0.8 : f0);
    if (kind === 'scream') { o.frequency.linearRampToValueAtTime(f0 * 1.3, t + dur * 0.35); o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + dur); }
    else o.frequency.exponentialRampToValueAtTime(f0 * (kind === 'death' ? 0.45 : 0.75), t + dur);
    const nz = this.src(this.white, false, 0.9), nb = this.filt('bandpass', 1000, 1), ng = this.gain(0.3); nz.connect(nb).connect(ng);
    const sh = ctx.createWaveShaper(); sh.curve = this.curve; o.connect(sh); ng.connect(sh);
    const f1 = this.filt('bandpass', kind === 'scream' ? 900 : 560, 4), f2 = this.filt('bandpass', kind === 'scream' ? 1700 : 1050, 5), mix = this.gain(1);
    sh.connect(f1); sh.connect(f2); f1.connect(mix); f2.connect(mix);
    const am = this.gain(0.6), lfo = this.osc('sine', P[5] * (0.8 + R() * 0.4)), lg = this.gain(0.4); lfo.connect(lg).connect(am.gain);
    const g = this.gain(), lp = this.filt('lowpass', 600 + (1 - Math.min(1, dist / 40)) * 3000);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(amp, t + (kind === 'growl' ? 0.12 : 0.025)); g.gain.setValueAtTime(amp, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mix.connect(am).connect(g).connect(lp).connect(this.pan(pan, this.sfx));
    o.start(t); nz.start(t, R() * 3, dur + 0.1); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    this.voices++; setTimeout(() => this.voices--, dur * 1000);
  }
  fleshHit(pan = 0) {
    if (!this.ready) return; const t = this.ctx.currentTime, out = this.pan(pan, this.sfx);
    this.noiseHit(t, out, 'bandpass', 650, 1.4, 0.35, 0.001, 0.08, 0.7);
    const o = this.osc('sine', 95), g = this.gain(); o.frequency.exponentialRampToValueAtTime(50, t + 0.08); this.env(g, t, 0.35, 0.001, 0.09); o.connect(g).connect(out); o.start(t); o.stop(t + 0.12);
  }
  hurt() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    const o = this.osc('sawtooth', 150); o.frequency.exponentialRampToValueAtTime(95, t + 0.25);
    const f1 = this.filt('bandpass', 650, 5), f2 = this.filt('bandpass', 1150, 6), g = this.gain(); this.env(g, t, 0.16, 0.015, 0.25);
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.3);
    this.noiseHit(t, this.sfx, 'lowpass', 400, 0.7, 0.4, 0.001, 0.12);
  }
  // ---- İnsan sesi: diyalog mırıltısı (her karakterin kendi perdesi) ----
  voice(pitch = 1, n = 6) {
    if (!this.ready) return; let t = this.ctx.currentTime + 0.02;
    for (let i = 0; i < n; i++) {
      const l = 0.05 + Math.random() * 0.09, f = (115 + Math.random() * 40) * pitch, o = this.osc('triangle', f), fl = this.filt('bandpass', 700 + Math.random() * 900, 3), g = this.gain();
      o.frequency.linearRampToValueAtTime(f * (0.9 + Math.random() * 0.25), t + l);
      this.env(g, t, 0.05, 0.01, l); o.connect(fl).connect(g).connect(this.ui); o.start(t); o.stop(t + l + 0.05); t += l + 0.03 + Math.random() * 0.05;
    }
  }
  // ---- Küçük sesler ----
  footstep(surface, loud = 0.45, pan = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, out = this.pan(pan, this.sfx), g = this.gain();
    const vol = 0.16 + loud * 0.38;
    if (surface === 'water') { this.splash(0.4 + loud * 0.4); return; }
    if (surface === 'snow' || surface === 'road') {
      const s = this.src(this.crunch[Math.random() * this.crunch.length | 0], false, (surface === 'road' ? 0.62 : 0.85) + Math.random() * 0.35);
      const f = surface === 'road' ? this.filt('lowpass', 900) : this.filt('bandpass', 1200 + Math.random() * 1300, 0.6);
      g.gain.value = vol * (surface === 'road' ? 1.2 : 1); s.connect(f).connect(g).connect(out); s.start(t);
    } else {
      const o = this.osc('sine', 115); o.frequency.exponentialRampToValueAtTime(55, t + 0.07);
      this.env(g, t, vol * 0.7, 0.003, 0.08); o.connect(g).connect(out); o.start(t); o.stop(t + 0.12);
      this.noiseHit(t, out, 'highpass', 2600, 0.7, vol * 0.18, 0.001, 0.018, 1.3);
    }
  }
  splash(a = 0.6) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this.noiseHit(t, this.sfx, 'bandpass', 1400 + Math.random() * 800, 1.2, 0.25 * a, 0.005, 0.18);
    for (let i = 0; i < 3; i++) { const o = this.osc('sine', 600 + Math.random() * 900), g = this.gain(), tt = t + 0.04 + Math.random() * 0.12; o.frequency.exponentialRampToValueAtTime(1600 + Math.random() * 800, tt + 0.05); this.env(g, tt, 0.03 * a, 0.002, 0.05); o.connect(g).connect(this.sfx); o.start(tt); o.stop(tt + 0.08); }
  }
  flashClick(on) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    [0, 0.045].forEach((dt, i) => { const o = this.osc('square', on ? 2600 - i * 500 : 1800 + i * 300), g = this.gain(); this.env(g, t + dt, 0.05, 0.001, 0.008); o.connect(g).connect(this.sfx); o.start(t + dt); o.stop(t + dt + 0.02); });
  }
  pickup() { if (!this.ready) return; const t = this.ctx.currentTime; this.noiseHit(t, this.ui, 'bandpass', 1800, 1.5, 0.08, 0.005, 0.06); this.ping(t + 0.05, this.ui, [1320, 1980], 0.02, 0.15); }
  consume(k) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    if (k === 'drink') for (let i = 0; i < 3; i++) { const o = this.osc('sine', 180), g = this.gain(), tt = t + i * 0.22; o.frequency.exponentialRampToValueAtTime(90, tt + 0.1); this.env(g, tt, 0.12, 0.01, 0.1); o.connect(g).connect(this.ui); o.start(tt); o.stop(tt + 0.15); }
    else if (k === 'food') for (let i = 0; i < 4; i++) this.noiseHit(t + i * 0.18, this.ui, 'bandpass', 1500, 1, 0.1, 0.005, 0.06);
    else if (k === 'med') { const s = this.src(this.white), bp = this.filt('bandpass', 3000, 1), g = this.gain(); bp.frequency.linearRampToValueAtTime(5000, t + 0.4); this.env(g, t, 0.12, 0.02, 0.4); s.connect(bp).connect(g).connect(this.ui); s.start(t, 1, 0.5); }
    else this.ping(t, this.ui, [880, 1320], 0.03, 0.2);
  }
  typeKey() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.noiseHit(t, this.ui, 'highpass', 1600, 0.7, 0.2, 0.002, 0.03, 0.8 + Math.random() * 0.5);
    const o = this.osc('triangle', 140 + Math.random() * 60), g2 = this.gain();
    this.env(g2, t, 0.1, 0.001, 0.03); o.connect(g2).connect(this.ui); o.start(t); o.stop(t + 0.05);
  }
  bell() { if (!this.ready) return; this.ping(this.ctx.currentTime, this.ui, [1760, 2640], 0.025, 0.7); }
  boom() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    const o = this.osc('sine', 85), g = this.gain(); o.frequency.exponentialRampToValueAtTime(28, t + 1.6);
    this.env(g, t, 0.7, 0.02, 2.6); o.connect(g).connect(this.amb); o.connect(this.longVerb); o.start(t); o.stop(t + 2.8);
    const s = this.src(this.brown), lp = this.filt('lowpass', 260), g2 = this.gain();
    this.env(g2, t, 0.5, 0.01, 1.6); s.connect(lp).connect(g2).connect(this.amb); s.start(t); s.stop(t + 1.8);
  }
  // ---- Sivil hayatta kalma sesleri: balta, odun, kaynak, inşa, soba, sayfa, TV/radyo yayını, elektrik kesintisi ----
  swing() { if (!this.ready) return; const t = this.ctx.currentTime, s = this.src(this.white, false, 0.8), bp = this.filt('bandpass', 700, 1.4), g = this.gain(); bp.frequency.exponentialRampToValueAtTime(2200, t + 0.18); this.env(g, t, 0.14, 0.05, 0.16); s.connect(bp).connect(g).connect(this.sfx); s.start(t, Math.random(), 0.3); }
  chop(metal = false, pan = 0) {
    if (!this.ready) return; const t = this.ctx.currentTime, out = this.pan(pan, this.sfx);
    if (metal) { this.ping(t, out, [520, 1310, 2470], 0.06, 0.35); this.noiseHit(t, out, 'highpass', 2500, 0.7, 0.25, 0.001, 0.08); }
    else { const o = this.osc('sine', 160), g = this.gain(); o.frequency.exponentialRampToValueAtTime(70, t + 0.12); this.env(g, t, 0.35, 0.002, 0.14); o.connect(g).connect(out); o.start(t); o.stop(t + 0.2); this.noiseHit(t, out, 'bandpass', 1100, 1.2, 0.3, 0.001, 0.09); }
  }
  weld(dur = 0.5) { // ark kaynağı cızırtısı
    if (!this.ready) return; const t = this.ctx.currentTime, s = this.src(this.white, false, 1.4), hp = this.filt('highpass', 2000), pk = this.filt('peaking', 5200, 2), g = this.gain();
    pk.gain.value = 8; g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < dur * 30; i++) g.gain.setValueAtTime(Math.random() < 0.7 ? 0.05 + Math.random() * 0.08 : 0.005, t + i / 30);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05); s.connect(hp).connect(pk).connect(g).connect(this.sfx); s.start(t, Math.random() * 2, dur + 0.1);
    const o = this.osc('sawtooth', 100), g2 = this.gain(); this.env(g2, t, 0.012, 0.02, dur); o.connect(g2).connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  hammer(n = 3) { if (!this.ready) return; const t = this.ctx.currentTime; for (let i = 0; i < n; i++) { const tt = t + i * 0.28; const o = this.osc('triangle', 220 + Math.random() * 60), g = this.gain(); this.env(g, tt, 0.18, 0.001, 0.09); o.connect(g).connect(this.sfx); o.start(tt); o.stop(tt + 0.12); this.noiseHit(tt, this.sfx, 'bandpass', 1800, 1.5, 0.15, 0.001, 0.05); } }
  pageTurn() { if (!this.ready) return; const t = this.ctx.currentTime, s = this.src(this.white, false, 0.6), bp = this.filt('bandpass', 3500, 0.8), g = this.gain(); bp.frequency.exponentialRampToValueAtTime(1200, t + 0.3); this.env(g, t, 0.07, 0.08, 0.25); s.connect(bp).connect(g).connect(this.ui); s.start(t, Math.random(), 0.45); }
  woodDrop() { if (!this.ready) return; const t = this.ctx.currentTime; for (let i = 0; i < 3; i++) { const tt = t + i * 0.09, o = this.osc('sine', 110 + Math.random() * 60), g = this.gain(); o.frequency.exponentialRampToValueAtTime(60, tt + 0.1); this.env(g, tt, 0.2, 0.002, 0.12); o.connect(g).connect(this.sfx); o.start(tt); o.stop(tt + 0.16); } }
  startCrackle() { // soba / ateş çıtırtısı (yakınlığa göre ses)
    if (!this.ready || this._crk) return;
    const s = this.src(this.brown, true), lp = this.filt('lowpass', 300), g = this.gain(); s.connect(lp).connect(g).connect(this.amb); s.start();
    this._crk = { g, lvl: 0, next: 0 };
  }
  setCrackle(v) { if (this._crk) this._crk.lvl = v; }
  startBroadcast() { // TV/radyo cızırtısı + spiker mırıltısı (sinematik)
    if (!this.ready || this._bc) return;
    const s = this.src(this.white, true), bp = this.filt('bandpass', 1800, 0.6), g = this.gain(0.0); s.connect(bp).connect(g).connect(this.amb); s.start();
    const o = this.osc('sine', 15600), og = this.gain(0.004); o.connect(og).connect(this.amb); o.start(); // tüplü TV vınlaması
    this._bc = { s, o, g, og };
  }
  setBroadcast(v) { if (this._bc) { this._bc.g.gain.setTargetAtTime(v * 0.05, this.ctx.currentTime, 0.1); this._bc.og.gain.setTargetAtTime(v > 0 ? 0.004 : 0, this.ctx.currentTime, 0.05); } }
  stopBroadcast() { if (this._bc) { const b = this._bc; try { b.s.stop(); b.o.stop(); } catch (e) { } this._bc = null; } }
  announcer(n = 10, pitch = 0.92) { // radyo filtreli konuşma
    if (!this.ready) return; let t = this.ctx.currentTime + 0.05;
    for (let i = 0; i < n; i++) {
      const l = 0.06 + Math.random() * 0.12, f = (105 + Math.random() * 35) * pitch, o = this.osc('sawtooth', f), f1 = this.filt('bandpass', 900 + Math.random() * 900, 2), hp = this.filt('highpass', 400), g = this.gain();
      o.frequency.linearRampToValueAtTime(f * (0.85 + Math.random() * 0.3), t + l); this.env(g, t, 0.05, 0.01, l);
      o.connect(f1).connect(hp).connect(g).connect(this.amb); o.start(t); o.stop(t + l + 0.05); t += l + 0.02 + (Math.random() < 0.15 ? 0.25 : Math.random() * 0.05);
    }
  }
  powerDown() { // elektrik kesilir: trafo vınlaması düşer + röle tıkı
    if (!this.ready) return; const t = this.ctx.currentTime;
    const o = this.osc('sawtooth', 100), lp = this.filt('lowpass', 800), g = this.gain(); o.frequency.exponentialRampToValueAtTime(18, t + 1.6); this.env(g, t, 0.12, 0.01, 1.6); o.connect(lp).connect(g).connect(this.amb); o.start(t); o.stop(t + 1.8);
    this.noiseHit(t, this.amb, 'highpass', 3000, 0.7, 0.3, 0.001, 0.04); this.noiseHit(t + 0.05, this.amb, 'bandpass', 800, 2, 0.4, 0.001, 0.2);
  }
  knock(n = 3) { if (!this.ready) return; const t = this.ctx.currentTime; for (let i = 0; i < n; i++) { const tt = t + i * 0.32; const o = this.osc('sine', 95), g = this.gain(); o.frequency.exponentialRampToValueAtTime(55, tt + 0.08); this.env(g, tt, 0.45, 0.002, 0.15); o.connect(g).connect(this.amb); o.start(tt); o.stop(tt + 0.2); this.noiseHit(tt, this.amb, 'lowpass', 500, 0.7, 0.3, 0.001, 0.06); } }
  doorCreak() { if (!this.ready) return; const t = this.ctx.currentTime, o = this.osc('sawtooth', 340), bp = this.filt('bandpass', 900, 8), g = this.gain(); o.frequency.linearRampToValueAtTime(520, t + 0.8); o.frequency.linearRampToValueAtTime(410, t + 1.4); this.env(g, t, 0.05, 0.2, 1.3); o.connect(bp).connect(g).connect(this.amb); o.start(t); o.stop(t + 1.6); }
  saz(pitch = 1) { // ateş başında bağlama tınısı (kısa bir ezgi)
    if (!this.ready) return; let t = this.ctx.currentTime; const scale = [293.7, 311.1, 370, 392, 440, 466.2, 523.3];
    for (let i = 0; i < 9; i++) { const f = scale[Math.floor(Math.random() * scale.length)] * pitch * (Math.random() < 0.2 ? 0.5 : 1), o = this.osc('sawtooth', f), o2 = this.osc('triangle', f * 2.005), lp = this.filt('lowpass', 2400), g = this.gain(); this.env(g, t, 0.035, 0.003, 0.7); o.connect(lp); o2.connect(lp); lp.connect(g).connect(this.mus.gain.value > 0 ? this.mus : this.amb); o.start(t); o2.start(t); o.stop(t + 0.8); o2.stop(t + 0.8); t += 0.22 + Math.random() * 0.2; }
  }
  uiClick() {
    if (!this.ready) return; const t = this.ctx.currentTime, o = this.osc('square', 1900), g = this.gain();
    this.env(g, t, 0.04, 0.001, 0.03); o.connect(g).connect(this.ui); o.start(t); o.stop(t + 0.05);
  }
  moan(pan = 0, dist = 0.5) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, dur = 1.6 + Math.random() * 1.6, f0 = 95 + Math.random() * 55;
    const o = this.osc('sawtooth', f0); o.frequency.linearRampToValueAtTime(f0 * 1.25, t + dur * 0.3); o.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + dur);
    const lfo = this.osc('sine', 4 + Math.random() * 3), lg = this.gain(5); lfo.connect(lg).connect(o.frequency);
    const f1 = this.filt('bandpass', 520, 5), f2 = this.filt('bandpass', 980, 6), lp = this.filt('lowpass', 520 + (1 - dist) * 900);
    const g = this.gain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * (1 - dist * 0.7), t + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f1); o.connect(f2); f1.connect(lp); f2.connect(lp); lp.connect(g).connect(this.pan(pan, this.amb));
    o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }
  update(dt) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, w = this._wind;
    if (this._crk) { const c = this._crk; c.g.gain.setTargetAtTime(c.lvl * 0.12, t, 0.3); if (c.lvl > 0.05 && t > c.next) { c.next = t + 0.04 + Math.random() * 0.25; this.noiseHit(t, this.amb, 'highpass', 2500 + Math.random() * 3000, 0.7, c.lvl * (0.05 + Math.random() * 0.12), 0.001, 0.01 + Math.random() * 0.02); } }
    if (w) {
      const s = w.s, muff = w.indoor ? 0.33 : 1;
      w.lp.frequency.setTargetAtTime((220 + s * 900) * muff + 60, t, 0.4);
      w.g.gain.setTargetAtTime((0.1 + s * 0.42) * (w.indoor ? 0.45 : 1) * w.level, t, 0.5);
      this.whistle += dt * (0.3 + s);
      w.bp.frequency.setTargetAtTime(700 + Math.sin(this.whistle) * 300 + s * 500, t, 0.3);
      w.g2.gain.setTargetAtTime(Math.max(0, s - 0.45) * 0.11 * (w.indoor ? 0.25 : 1) * w.level, t, 0.4);
    }
    for (const r of [this._radio, this._radioFading]) {
      if (!r) continue;
      const burst = Math.random() < 0.04 ? 0.22 : 0;
      r.g.gain.setTargetAtTime((0.035 + Math.random() * 0.1 + burst) * r.level, t, r.level ? 0.02 : 0.6);
      if (r.level && t > r.next) { this.squelch(); r.next = t + 1.5 + Math.random() * 4; }
    }
    const h = this._heart;
    if (h) { if (h.next < t - 1) h.next = t; while (h.next < t + 0.15) { this.thump(h.next, h.level); this.thump(h.next + 0.27, h.level * 0.6); h.next += 60 / h.bpm; } }
    const m = this._music;
    if (m && t > m.next) { // akor ilerlemesi: Am – F – C – Em (alçak, karanlık)
      const CH = [[110, 130.8, 164.8, 220], [87.3, 110, 130.8, 174.6], [65.4, 98, 130.8, 164.8], [82.4, 98, 123.5, 164.8]][m.step % 4];
      for (const v of m.voices) v.o.frequency.setTargetAtTime(CH[v.i], t, 1.6);
      m.sub.frequency.setTargetAtTime(CH[0] / 2, t, 1.6); m.step++; m.next = t + 8;
    }
    if (this.moans && t > this.nextMoan) { this.moan(Math.random() * 2 - 1, 0.35 + Math.random() * 0.6); this.nextMoan = t + 14 + Math.random() * 22; }
  }
}
