
/* ===================== 22. OYUN (orkestrasyon) ===================== */
const DEATH_CAUSE = { zombie: 'ISIRILDIN', bleed: 'KAN KAYBI', cold: 'DONARAK', hunger: 'AÇLIK VE SUSUZLUK', gun: 'SİLAHLI SALDIRI', boom: 'PATLAMA' };
const PLAYER_LOOK = { c: 0x3e4c58, hat: 1, beard: 1, hair: 0x2a2018, acc: 0x8a3a2a, pack: 1 };
class Game {
  constructor() {
    this.map = MapGen.generate(CONFIG.seed);
    this.localId = 'p1';
    this.newSession();
    this.audio = new AudioEngine();
    this.container = $('game');
    this.input = new InputManager();
    this.input.addSource(new KeyboardMouseSource(this.container));
    if (IS_TOUCH) { this.touch = this.input.addSource(new TouchSource(this.container)); this.touch.onFn = f => this.touchFn(f); this.touchT = 0; }
    if (IS_MOBILE) { const pp = document.querySelector('#pause p'); if (pp) pp.innerHTML = 'Soba çıtırdıyor. Dışarıda kar.<br>Devam etmek için DEVAM ET’e dokun'; const sk = $('skip-cine'); if (sk) sk.textContent = 'ATLA ›'; }
    this.hud = new HUD(); this.tags = new NameTags(); this.bubbles = new Bubbles(); this.dlgUI = new DialogueUI(this); this.invUI = new InventoryUI(this);
    this.menuUI = new MenuUI(this); this.build = new BuildUI(this); this.stash = new StashUI(this); this.paper = new PaperUI();
    this.mapArt = new MapArt(this.map, this.map.trees); this.minimap = new MiniMap(this); this.mapView = new MapView(this); this.qmark = new QuestMarker(); this.target = null; this.targetT = 0;
    this.paused = false; this.running = false; this.acc = 0; this.seq = 0; this.timeScale = 1; this.dying = 0; this.cine = null; this.cineShowPlayer = false;
    this.gfxLevel = CONFIG.gfx; this.pr = GFX[this.gfxLevel].pr; this.fpsT = 0; this.fpsN = 0; this.lowT = 0; this.voiceT = 0; this.rippleT = 0; this.trackT = 0; this.fireT = 0; this.weldT = 0; this.sazT = 0;
    this.initRender();
  }
  newSession() {
    this.state = new GameState(this.map); this.state.addPlayer(this.localId);
    this.session = new LocalSession(this.state, this.localId);
  }
  initRender() {
    const q = GFX[this.gfxLevel];
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: GFX.high.antialias && !IS_MOBILE, powerPreference: 'high-performance' });
    r.setPixelRatio(this.pr); r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.45;
    this.container.appendChild(r.domElement);
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1017); scene.fog = new THREE.FogExp2(0x0c1017, 0.024);
    this.camera = new THREE.PerspectiveCamera(CONFIG.cam.fov, innerWidth / innerHeight, 0.5, 260);
    this.rig = new CameraRig(this.camera);
    // ışıklar: yarımküre + güneş/ay + fener + ateş (2) + lamba + namlu/kaynak + patlama — sabit sayıda
    this.hemi = new THREE.HemisphereLight(0x46587a, 0x14171d, 0.62); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xa3b6e4, 0.95);
    sun.castShadow = true; sun.shadow.mapSize.set(q.moonShadow, q.moonShadow);
    Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 170 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3; scene.add(sun, sun.target);
    const F = CONFIG.flash, spot = this.spot = new THREE.SpotLight(0xfff0d6, F.intensity, F.range, F.angle, 0.55, 1.35);
    spot.castShadow = true; spot.shadow.mapSize.set(q.spotShadow, q.spotShadow);
    spot.shadow.camera.near = 0.15; spot.shadow.camera.far = F.range; spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.02;
    scene.add(spot, spot.target);
    this.fireLight = new THREE.PointLight(0xff7a2a, 0, 16, 1.6); scene.add(this.fireLight);
    this.fireLight2 = new THREE.PointLight(0xff7a2a, 0, 14, 1.6); scene.add(this.fireLight2);
    this.muzzleLight = new THREE.PointLight(0xffc477, 0, 14, 1.8); scene.add(this.muzzleLight); this.muzzleI = 0;
    this.lampLight = new THREE.PointLight(0xffb066, 0, 14, 1.5); scene.add(this.lampLight);
    this.boomLight = new THREE.PointLight(0xff9a4a, 0, 30, 1.4); scene.add(this.boomLight); this.boomI = 0;
    this.world = new WorldView(scene, this.map);
    this.zview = new CharView(scene, CONFIG.zombies * 2 + 40, true);
    this.hview = new CharView(scene, 48, false);
    this.vview = new VehicleView(scene, this.state.vehicles);
    this.sview = new StructView(scene);
    this.snow = new SnowFX(scene, CONFIG.snowMax, this.map.buildings, this.world.lamps);
    this.footprints = new Decals(scene, Tex.footprint(), 0x6d7a90, 480, 90, 0.17, 0.36, 0.8);
    this.tires = new Decals(scene, Tex.tireMark(), 0x5d6a80, 360, 120, 1.8, 0.7, 0.7);
    this.blood = new Decals(scene, Tex.blood(), 0x3c0504, 220, 170, 1, 1, 0.94, 0.28);
    this.streaks = new Decals(scene, Tex.bloodStreak(), 0x3a0504, 140, 170, 0.42, 1.7, 0.9, 0.3);
    this.pools = new Decals(scene, Tex.blood(), 0x2a0303, 90, 220, 1, 1, 0.55, 0.18);
    this.holes = new Decals(scene, Tex.bulletHole(), 0x3a3e44, 120, 60, 0.32, 0.32, 0.75, 0.9);
    this.scorch = new Decals(scene, Tex.blood(), 0x0a0806, 24, 400, 1, 1, 0.85);
    this.fx = new Particles(scene, 1400, true); this.smoke = new Particles(scene, 1800, false); this.drops = new Particles(scene, 1200, false, true);
    this.muzzle = new MuzzleFX(scene); this.later = []; this.hitStop = 0;
    this.beam = new LightCone(scene);
    this.tracers = new TracerFX(scene);
    this.shock = new Shockwave(scene);
    this.flashOn = 1; this.flicker = 0; this.nextFlicker = 30 + Math.random() * 30; this.nextBreath = 2;
    this.flash = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), on: 1 };
    this.head = { v: new THREE.Vector4(0, -100, 0, 0), dir: new THREE.Vector3(1, 0, 0) };
    this.muzzleU = new THREE.Vector4(0, -100, 0, 0);
    this.fires = Array.from({ length: 6 }, () => new THREE.Vector4(0, -100, 0, 0));
    this.aim = new THREE.Vector3(); this.ray = new THREE.Raycaster(); this.aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0); this.ndc = new THREE.Vector2();
    try {
      const c = this.composer = new EffectComposer(r);
      c.setPixelRatio(this.pr); c.setSize(innerWidth, innerHeight);
      c.addPass(new RenderPass(scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.32, 0.65, 2.2); c.addPass(this.bloom);
      c.addPass(new OutputPass()); // ton eşleme (AgX) + sRGB, ardından ekran uzayında filmik derecelendirme
      this.grade = new ShaderPass(GradeShader); c.addPass(this.grade);
    } catch (e) { console.warn('post-process yok', e); this.composer = null; }
    this.applyGfx(this.gfxLevel, true);
    const p = this.state.players.get(this.localId);
    this.rig.snap(new THREE.Vector3(p.x, p.y + 0.8, p.z)); this.rig.update(0.016, p, { x: p.x, z: p.z - 4 }, p.y);
    this.updateLighting(0.016, this.state.sun(), p.x, p.z);
    addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running && !this.paused && !this.dying && !this.cine) this.togglePause(); });
    $('resume-btn').onclick = () => this.togglePause();
    $('retry-btn').onclick = () => this.restart();
    $('end-btn').onclick = () => { const e = $('ending'); e.classList.remove('show'); setTimeout(() => e.classList.add('hidden'), 400); this.paused = false; this.state.ended = false; this.audio.uiClick(); };
    $('gfx-btn').onclick = () => this.toggleGfx();
    this.container.addEventListener('mousedown', e => { if (e.button === 0 && this.build.placing && !this.uiOpen()) { this.build.place(); this.blockFire = true; } });
  }
  applyGfx(level, init = false) {
    const q = GFX[level]; this.gfxLevel = level; this.pr = q.pr;
    this.renderer.setPixelRatio(this.pr);
    for (const [L, s] of [[this.sun, q.moonShadow], [this.spot, q.spotShadow]]) { L.shadow.mapSize.set(s, s); if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; } }
    this.usePost = q.post && !!this.composer;
    if (this.composer) { this.composer.setPixelRatio(this.pr); this.composer.setSize(innerWidth, innerHeight); this.bloom.enabled = true; this.grade.uniforms.uSharp.value = level === 'high' ? 0.35 : 0.15; this.grade.uniforms.uCA.value = level === 'low' ? 0 : 1; }
    $('vignette').style.display = this.usePost ? 'none' : '';
    this.snowFrac = q.snowFrac; this.beam.base = level === 'high' ? 0.2 : 0.14;
    this.hud.setGfx(level === 'high');
    if (!init) { this.hud.toast(`GRAFİK: ${level === 'high' ? 'YÜKSEK' : 'DÜŞÜK'}`, 1400); this.audio.uiClick(); }
  }
  toggleGfx() { this.applyGfx(this.gfxLevel === 'high' ? 'low' : 'high'); }
  render() { if (this.usePost) this.composer.render(); else this.renderer.render(this.scene, this.camera); }
  warmup() { this.updateVisuals(0.016, this.state.players.get(this.localId), 1, 0, 0.016); this.renderer.compile(this.scene, this.camera); this.render(); }
  onResize() {
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight);
    if (this.composer) { this.composer.setPixelRatio(this.pr); this.composer.setSize(innerWidth, innerHeight); }
  }
  uiOpen() { return this.dlgUI.open || this.invUI.open || this.menuUI.open || this.stash.open || this.paper.open || this.mapView.open; }
  currentTarget(p) { // takip edilen görev → yoksa en yakın aktif görev → ana hedef → en yakın söylenti
    const st = this.state;
    let h = this.trackHid ? st.humanById(this.trackHid) : null, T = h ? st.questTarget(p, h) : null;
    if (!T) {
      let best = null, bd = 1e9;
      for (const o of st.humans) { if (!o.met || !o.alive || !o.story.quest || o.story.hidden) continue; const t = st.questTarget(p, o); if (!t) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = t; } }
      if (best) { this.trackHid = best.hid; T = best; }
    }
    if (T) return T;
    const bus = st.vehicles.find(v => v.type === 'bus');
    if (st.flags.has('guney')) return { x: bus.x, z: bus.z, floor: 0, title: 'AKLİMAN', text: 'Otobüsü hazırla ve yola çık.' };
    let best = null, bd = 1e9;
    for (const q of st.questList(p)) if (q.kind === 'rumor' && q.loc) { const d = Math.hypot(q.loc.x - p.x, q.loc.z - p.z); if (d < bd) { bd = d; best = q; } }
    if (best) return { ...best.loc, title: '? ' + best.title, text: `Söylenti: ${best.where}. Biri yardım bekliyor olabilir.` };
    return { x: bus.x, z: bus.z, floor: 0, title: 'MAVİ GELİN', text: 'Otobüs evin. Soba, ranza ve dolap kur.' };
  }
  cycleTrack(p) {
    const act = this.state.questList(p).filter(q => q.kind === 'active' && q.target); if (!act.length) { this.hud.toast('TAKİP EDİLECEK GÖREV YOK · HARİTADA [M] SÖYLENTİLERE BAK', 2600); return; }
    const i = act.findIndex(q => q.h.id === this.trackHid), n = act[(i + 1) % act.length]; this.trackHid = n.h.id; this.hud.toast(`TAKİP: ${n.title}`, 1800); this.audio.uiClick();
  }
  objective() {
    const st = this.state, p = st.players.get(this.localId), night = st.sun().night > 0.5, bus = st.vehicles.find(v => v.type === 'bus');
    const T = this.target;
    if (T && T.hid) return `◆ ${T.title} (${T.step + 1}/${T.total}): ${T.text} · ${Math.round(Math.hypot(T.x - p.x, T.z - p.z))} m${(T.floor || 0) !== p.floor ? ' · ' + ((T.floor || 0) + 1) + '. KAT' : ''}`;
    if (p.food < 20 || p.water < 20) return '◆ ACİL: Yiyecek ve su bul. Kar suyunu ateşte kaynat; marketi, evleri, araçları ara.';
    if (p.warmth < 30) return '◆ ACİL: Donuyorsun! Bir ateşe, sobaya ya da kapalı bir yere gir.';
    if (st.flags.has('guney')) return `◆ AKLİMAN: Otobüsü hazırla — motor %${Math.round(bus.health)}/70 · yakıt %${Math.round(bus.fuel)}/${p.inv.harita ? 45 : 65} · zırh ${bus.armor}/2 — sonra [E] YOLA ÇIK.`;
    if (!p.inv.otobus_anahtari && !st.flags.has('had_otobus_anahtari')) return '◆ Apartmandan çık. Duraktaki otobüs… şoförü hâlâ orada olabilir mi? (HAT 7 durağı, apartmanın önündeki yol)';
    if (!bus.slots.some(Boolean)) return '◆ Otobüs artık evin. [B] ile soba, ranza, dolap kur. Odun: ağaçları balta ile kes. Hurda: araç enkazlarını sök.';
    return night ? '◆ GECE: Hava eksi yirmiye iner. Sobanın başında kal, nöbetçi bırak, uyu. Zombiler ışığı ve sesi takip eder.' : '◆ Hayatta kalanları bul, güvenlerini kazan. Telsiz parçası, harita, yakıt… kasabadan çıkmanın bir yolu olmalı.';
  }
  /* ---- akış ---- */
  startCine() {
    this.running = true; this.last = performance.now();
    this.cineObj = new Cutscene(this, () => this.endCine());
    this.cineObj.start();
    requestAnimationFrame(t => this.frame(t));
  }
  endCine() {
    const st = this.state, p = st.players.get(this.localId);
    this.cine = null; st.cine = false; this.cineShowPlayer = true;
    p.hidden = false; st.time = 0; p.spawnTime = 0; this.acc = 0;
    for (const t of st.timers) t.at = 0;
    this.camera.fov = CONFIG.cam.fov; this.camera.updateProjectionMatrix();
    this.rig.snap(new THREE.Vector3(p.x, p.y + 0.8, p.z)); this.rig.dist = this.rig.tDist = CONFIG.cam.start;
    this.beginPlay();
  }
  beginPlay() {
    this.hud.show(); this.hud.cache = {};
    setTimeout(() => this.hud.feed('İPUCU: [M] harita · [T] görev değiştir · sarı ◆ işareti seni hedefe götürür', '#e8c46a'), 12000);
    const A = this.audio; A.startWind(); A.setWindLevel(1); A.setHeart(54, 0.4); A.moans = true; A.startCrackle();
    setTimeout(() => A.setHeart(50, 0), 6000);
    setTimeout(() => this.hud.toast(`GÜN 1 · ${fmtTime(this.state.clock())} · YARDIM GELMEYECEK`, 3600), 600);
    setTimeout(() => this.hud.feed('İPUCU: [E] etkileşim · [TAB] envanter · [B] inşa · [SOL TIK] balta', '#9aa8ba'), 4200);
    setTimeout(() => this.hud.feed('İPUCU: Tokluk, su, vücut ısısı, enerji ve moral düşerse ölürsün.', '#9aa8ba'), 8200);
  }
  startDirect() { // ?skip: sinematiği atla
    this.running = true; this.cineShowPlayer = true; this.state.powerOut = true;
    const fade = $('fade'); fade.style.transition = 'opacity 1.6s ease'; requestAnimationFrame(() => (fade.style.opacity = 0));
    this.beginPlay();
    this.last = performance.now(); requestAnimationFrame(t => this.frame(t));
  }
  togglePause() {
    if (this.dying || this.cine) return;
    this.paused = !this.paused; $('pause').classList.toggle('hidden', !this.paused);
    this.audio.uiClick(); if (this.audio.ready) this.audio.sfx.gain.value = this.paused ? 0 : 1;
  }
  restart() {
    this.audio.uiClick();
    this.newSession();
    for (const d of [this.footprints, this.tires, this.blood, this.scorch, this.streaks, this.pools, this.holes]) d.reset(); this.drops.reset(); this.muzzle.reset(); this.later.length = 0;
    this.fx.reset(); this.smoke.reset(); this.tracers.reset(); this.zview.reset(); this.hview.reset(); this.bubbles.clear();
    this.sview.sync([], (x, z) => 0); this.build.close(); this.stash.close(); this.paper.close();
    for (const v of this.state.vehicles) { const o = this.vview.items.get(v.id); if (o) o.furnKey = '#'; }
    this.dying = 0; this.timeScale = 1; this.acc = 0; this.trackHid = null; this.cineShowPlayer = true; this.state.powerOut = true;
    this.dlgUI.key = null; this.invUI.close();
    const d = $('death'); d.classList.remove('show'); setTimeout(() => d.classList.add('hidden'), 50);
    this.container.style.filter = '';
    const p = this.state.players.get(this.localId); this.rig.snap(new THREE.Vector3(p.x, p.y + 0.8, p.z)); this.rig.tDist = CONFIG.cam.start;
    this.audio.stopEngine();
    this.hud.cache = {}; this.audio.setHeart(54, 0.3); setTimeout(() => this.audio.setHeart(50, 0), 3000);
    this.hud.toast('YENİDEN · GÜL APARTMANI · GÜN 1', 2500);
  }
  touchFn(f) { // dokunmatik özel butonlar
    const p = this.state.players.get(this.localId);
    if (f === 'pause') { this.audio.init(); this.audio.resume(); this.escape(); this.touch.releaseAll(); return; }
    if (f === 'camReset') { this.rig.tDist = CONFIG.cam.start; this.input.zoom = 0; return; }
    if (f === 'cam') { const L = [CONFIG.cam.start, 22, 10], i = L.findIndex(v => Math.abs(v - this.rig.tDist) < 0.6); this.rig.tDist = L[(i + 1) % L.length]; this.input.zoom = 0; this.hud.toast(['KAMERA · NORMAL', 'KAMERA · UZAK', 'KAMERA · YAKIN'][(i + 1) % L.length], 900); return; }
    if (f === 'place') { if (this.build.placing && !this.uiOpen()) { this.build.place(); this.blockFire = true; } return; }
    if (f === 'weapon') { // sahip olunan silahlar arasında sırayla geç
      const order = ['axe', 'pistol', 'rifle', 'shotgun'], keys = ['w1', 'w2', 'w3', 'd4'], own = order.filter(w => w === 'axe' || (p.weapons[w] && p.weapons[w].own));
      const nx = own[(own.indexOf(p.weapon) + 1) % own.length]; this.input.press(keys[order.indexOf(nx)]); return;
    }
  }
  updateTouch(p, rdt) { // dokunmatik arayüzün durumu: hangi butonlar görünür, etkileşim etiketi, silah/mermi
    if (!this.touch) return;
    this.touchT -= rdt; if (this.touchT > 0) return; this.touchT = 0.12;
    const ui = this.uiOpen() || this.paused || this.dying || this.state.ended || this.sleepOpen;
    let cls = this.cine ? 'cine' : ui ? 'ui' : '';
    if (!ui && !this.cine) { if (p.vehicle) cls += ' veh'; if (this.build.open) cls += ' build' + (this.build.placing ? ' placing' : ''); }
    this.touch.setState(cls.trim());
    this.touch.btnPause.textContent = ui ? '✕ KAPAT' : '❚❚';
    if (ui) this.touch.releaseAll();
    const pr = $('prompt'), show = pr && !pr.classList.contains('hidden') && pr.style.display !== 'none' && pr.textContent.trim().length > 0 && getComputedStyle(pr).opacity !== '0';
    this.touch.btnInt.classList.toggle('ready', !!show);
    const lab = show ? Array.from(pr.childNodes).filter(n => n.nodeName !== 'KBD').map(n => n.textContent).join(' ').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22) : '';
    const em = this.touch.btnInt.querySelector('em'); if (em.textContent !== lab) em.textContent = lab;
    const W = WEAPONS[p.weapon], ws = p.weapons[p.weapon], wl = W ? (W.melee ? 'BALTA' : W.name.split(' ')[0] + ' ' + (ws ? ws.mag : 0)) : '';
    const we = this.touch.btnWpn.querySelector('em'); if (we.textContent !== wl) we.textContent = wl;
  }
  computeAim(p) {
    if (this.touch && this.input.aimMode === 'direction') { // dokunmatik: yön çubuğu veya en yakın hedefe otomatik nişan
      const I = this.input, d = this.rig.toWorld(I.aimDir.x, I.aimDir.y), l = Math.hypot(d.x, d.z) || 1;
      let tx = p.x + d.x / l * 6, tz = p.z + d.z / l * 6;
      if (I.autoAim) {
        const W = WEAPONS[p.weapon], rng = W && W.melee ? 3.2 : Math.min(18, (W && W.range) || 18); let best = null, bd = rng * rng;
        for (const z of this.state.zombies) { if (!z.alive || (z.floor || 0) !== (p.floor || 0)) continue; const dx = z.x - p.x, dz = z.z - p.z, dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; best = z; } }
        if (best) { tx = best.x; tz = best.z; }
      }
      this.aim.set(tx, p.y + 1, tz); return this.aim;
    }
    const ptr = this.input.pointer;
    this.ndc.set(ptr.x / innerWidth * 2 - 1, -(ptr.y / innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    this.aimPlane.constant = -(p.y + 1.0);
    if (!this.ray.ray.intersectPlane(this.aimPlane, this.aim)) this.aim.set(p.x, 1, p.z - 5);
    return this.aim;
  }
  escape() {
    if (this.cine) return this.cineObj.skip();
    if (this.mapView.open) return this.mapView.close();
    if (this.paper.open) return this.paper.close();
    if (this.stash.open) return this.stash.close();
    if (this.menuUI.open) return this.menuUI.close();
    if (this.build.open) return this.build.close();
    if (this.dlgUI.open) return this.dlgUI.close();
    if (this.invUI.open) return this.invUI.toggle();
    this.togglePause();
  }
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    const rdt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (this.dying) { this.dying += rdt; this.timeScale = damp(this.timeScale, 0.22, 3, rdt); }
    const dt = rdt * this.timeScale;
    const inp = this.input, st = this.state, p = st.players.get(this.localId), F = CONFIG.fixedDt;
    inp.update();
    if (inp.justPressed('pause')) this.escape();
    if (inp.justPressed('help')) this.hud.toggleHelp();
    if (inp.justPressed('gfx')) this.toggleGfx();
    const digits = ['w1', 'w2', 'w3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9'];
    if (!this.cine && !this.paused && p.alive) {
      if (inp.justPressed('inventory') && !this.menuUI.open) { if (this.dlgUI.open) this.dlgUI.close(); this.invUI.toggle(); }
      if (inp.justPressed('build') && !this.dlgUI.open && !this.invUI.open && !p.vehicle) this.build.toggle();
      if (this.paper.open && inp.justPressed('interact')) { this.paper.close(); inp.latched.delete('interact'); }
      if (inp.justPressed('drive')) this.session.action({ type: 'driveMode' });
      if (inp.justPressed('map') && !this.dlgUI.open && !this.invUI.open) this.mapView.toggle();
      if (inp.justPressed('track')) this.cycleTrack(p);
    }
    if (this.dlgUI.open) digits.slice(0, 6).forEach((k, i) => { if (inp.justPressed(k)) this.dlgUI.choose(i); });
    else if (this.menuUI.open) digits.forEach((k, i) => { if (inp.justPressed(k)) this.menuUI.choose(i); });
    this.container.classList.toggle('cursor', this.uiOpen() || this.paused || !!this.cine || this.build.open);
    const simulate = !this.paused && !this.uiOpen();
    if (this.cine) {
      this.cineObj.update(rdt);
      this.session.sendCommand({ seq: ++this.seq, mx: 0, mz: 0, ix: 0, iy: 0, ax: p.x, az: p.z - 5, btn: 0, pressed: 0, wsel: 0 });
      this.acc += rdt; let n = 0; while (this.acc >= F && n < 5) { this.session.step(F); this.acc -= F; n++; } if (n === 5) this.acc = 0;
    } else if (simulate) {
      if (inp.justPressed('rotL')) this.rig.rotate(-1);
      if (inp.justPressed('rotR')) this.rig.rotate(1);
      if (inp.zoom) this.rig.zoom(inp.zoom);
      const aim = this.computeAim(p), mv = this.rig.toWorld(inp.move.x, inp.move.y);
      const placing = this.build.placing;
      if (placing && inp.justPressed('rotate')) { this.build.rotate(); this.audio.uiClick(); }
      const w = this.build.open ? 0 : inp.justPressed('w1') ? 1 : inp.justPressed('w2') ? 2 : inp.justPressed('w3') ? 3 : inp.justPressed('d4') ? 4 : 0;
      const fireDown = inp.isDown('fire') && !placing && !this.blockFire, firePress = inp.justPressed('fire') && !placing && !this.blockFire;
      if (!inp.isDown('fire')) this.blockFire = false;
      this.session.sendCommand({
        seq: ++this.seq, mx: mv.x, mz: mv.z, ix: inp.move.x, iy: inp.move.y, ax: aim.x, az: aim.z, wsel: w,
        btn: (inp.isDown('sprint') ? BTN.SPRINT : 0) | (fireDown ? BTN.FIRE : 0),
        pressed: (inp.justPressed('crouch') ? BTN.CROUCH : 0) | (inp.justPressed('flashlight') ? BTN.FLASH : 0) | (inp.justPressed('reload') && !placing ? BTN.RELOAD : 0) |
          (firePress ? BTN.FIRE : 0) | (inp.justPressed('interact') ? BTN.INTERACT : 0) | (inp.justPressed('horn') ? BTN.HORN : 0),
      });
      // uykuda zaman hızlanır: daha büyük mantık adımları yerine aynı adım, hızlanmış saat (state.warp)
      // vuruş anı donması (hitstop): darbe ağırlık kazanır
      if (this.hitStop > 0) { this.hitStop -= rdt; } else this.acc += dt; let n = 0;
      while (this.acc >= F && n < 5) { this.session.step(F); this.acc -= F; n++; }
      if (n === 5) this.acc = 0;
      this.build.update(p, aim);
    } else this.session.sendCommand({ seq: ++this.seq, mx: 0, mz: 0, ix: 0, iy: 0, ax: p.aimX, az: p.aimZ, btn: 0, pressed: 0, wsel: 0 });
    const alpha = simulate || this.cine ? this.acc / F : 1, t = st.time;
    for (const e of st.drainEvents()) this.onEvent(e, p);
    this.updateVisuals(simulate || this.cine ? dt : 0, p, alpha, t, rdt);
    this.updateTouch(p, rdt);
    this.render();
    inp.endFrame();
    this.stats(rdt);
  }
  panOf(x, z) { const c = this.camera.position, r = this.rig.right(), p = this.state.players.get(this.localId), fx = this.cine ? c.x : p.x, fz = this.cine ? c.z : p.z, dx = x - fx, dz = z - fz, l = Math.hypot(dx, dz) || 1; return { pan: (dx * r.x + dz * r.z) / l * Math.min(1, l / 6), dist: l }; }
  groundY(x, z, inside, y = 0, inVeh = null) {
    if (inVeh) { const v = this.state.vehicles.find(o => o.id === inVeh); return v && v.type === 'bus' ? 1.12 : 0.47; }
    if (inside >= 0) return y + 0.035; const h = this.world.heightAt(x, z); return h > 0.01 ? h - 0.03 : 0.02;
  }
  fxExplosion(x, y, z, far = false) {
    const R = Math.random, gy = this.groundY(x, z, -1);
    this.boomLight.position.set(x, gy + 2, z); this.boomI = far ? 0.6 : 1;
    for (let i = 0; i < 46; i++) this.fx.spawn({ x, y: gy + 0.6, z, vx: (R() - .5) * 9, vy: 2 + R() * 7, vz: (R() - .5) * 9, life: 0.5 + R() * 0.5, s0: 0.9 + R() * 0.8, s1: 0.2, a0: 1, a1: 0, r: 3.5, g: 1.4 + R(), b: 0.3, drag: 2.2, grav: -2 });
    for (let i = 0; i < 40; i++) this.fx.spawn({ x, y: gy + 0.6, z, vx: (R() - .5) * 16, vy: 3 + R() * 9, vz: (R() - .5) * 16, life: 1.1 + R() * 1.2, s0: 0.07, s1: 0.04, a0: 1, a1: 0.4, r: 3, g: 1.8, b: 0.6, drag: 0.4, grav: -14, floor: gy + 0.03, bounce: 0.45 });
    for (let i = 0; i < 26; i++) this.smoke.spawn({ x: x + (R() - .5) * 2, y: gy + 0.8, z: z + (R() - .5) * 2, vx: (R() - .5) * 3, vy: 1.5 + R() * 2.5, vz: (R() - .5) * 3, life: 4 + R() * 3, s0: 1.2, s1: 4.5, a0: 0.5, a1: 0, r: 0.12, g: 0.12, b: 0.13, wind: 0.4, drag: 0.8 });
    for (let i = 0; i < 18; i++) this.smoke.spawn({ x, y: gy + 0.3, z, vx: (R() - .5) * 12, vy: R() * 2, vz: (R() - .5) * 12, life: 1.4, s0: 0.5, s1: 2.2, a0: 0.55, a1: 0, r: 0.88, g: 0.92, b: 0.98, drag: 2, grav: -1 });
    if (!far) { this.shock.add(x, gy, z); this.scorch.add(x, gy, z, R() * TAU, 4.2, 4.2, this.state.time); }
  }
  bloodBurst(x, y, z, dx, dz, gy, amount, T, kill) { // kan: sert kenarlı damlalar + ince sis + yönlü sıçrama izi
    const R = Math.random, n = Math.round(amount);
    for (let i = 0; i < n; i++) {
      const sp = 1.5 + R() * 4.5, cone = (R() - 0.5) * 1.1, ca = Math.cos(cone), sa = Math.sin(cone), vx = (dx * ca - dz * sa) * sp, vz = (dz * ca + dx * sa) * sp, dk = 0.55 + R() * 0.35;
      this.drops.spawn({ x: x + (R() - .5) * 0.15, y: y + (R() - .5) * 0.3, z: z + (R() - .5) * 0.15, vx, vy: 0.6 + R() * 2.6, vz, life: 0.5 + R() * 0.6, s0: 0.025 + R() * 0.045, s1: 0.02, a0: 1, a1: 1, r: 0.32 * dk, g: 0.015, b: 0.012, grav: -14, drag: 0.4, floor: gy + 0.02, bounce: 0 });
    }
    for (let i = 0; i < (kill ? 5 : 3); i++) this.smoke.spawn({ x, y, z, vx: dx * (0.8 + R()) + (R() - .5) * 0.6, vy: R() * 0.5, vz: dz * (0.8 + R()) + (R() - .5) * 0.6, life: 0.35 + R() * 0.25, s0: 0.12, s1: 0.55 + R() * 0.3, a0: 0.32, a1: 0, r: 0.3, g: 0.03, b: 0.03, drag: 3.5 });
    const ang = Math.atan2(dx, dz);
    for (let i = 0; i < (kill ? 3 : 2); i++) { const d = 0.4 + R() * (kill ? 1.8 : 1.2), sc = 0.35 + R() * 0.5; this.blood.add(x + dx * d + (R() - .5) * 0.4, gy, z + dz * d + (R() - .5) * 0.4, R() * TAU, sc, sc * (0.8 + R() * 0.4), T); }
    const L = 0.9 + R() * (kill ? 1.4 : 0.8); this.streaks.add(x + dx * (0.35 + L * 0.5), gy + 0.002, z + dz * (0.35 + L * 0.5), ang + (R() - .5) * 0.25, 0.8 + R() * 0.5, L / 1.7, T);
  }
  dust(x, y, z, dx, dz, n, floorY, col) { const R = Math.random; // beton/ahşap tozu + kırıntılar
    for (let i = 0; i < n; i++) this.smoke.spawn({ x, y, z, vx: -dx * (0.8 + R() * 1.6) + (R() - .5) * 1.2, vy: R() * 0.9, vz: -dz * (0.8 + R() * 1.6) + (R() - .5) * 1.2, life: 0.9 + R() * 0.8, s0: 0.1, s1: 0.6 + R() * 0.4, a0: 0.38, a1: 0, r: col[0], g: col[1], b: col[2], grav: -0.6, drag: 2.6, wind: 0.3 });
    for (let i = 0; i < n + 2; i++) this.drops.spawn({ x, y, z, vx: -dx * (2 + R() * 3) + (R() - .5) * 3, vy: 1 + R() * 3, vz: -dz * (2 + R() * 3) + (R() - .5) * 3, life: 0.8 + R() * 0.6, s0: 0.025 + R() * 0.03, s1: 0.02, a0: 1, a1: 1, r: col[0] * 0.7, g: col[1] * 0.7, b: col[2] * 0.7, grav: -14, drag: 0.3, floor: floorY, bounce: 0.25 });
  }
  sparks(x, y, z, dx, dz, n, floorY, hot = false) { const R = Math.random; for (let i = 0; i < n; i++) this.fx.spawn({ x, y, z, vx: -dx * (2 + R() * 4) + (R() - .5) * 5, vy: 1 + R() * 4, vz: -dz * (2 + R() * 4) + (R() - .5) * 5, life: 0.5 + R() * 0.5, s0: hot ? 0.07 : 0.05, s1: 0.02, a0: 1, a1: 0.2, r: hot ? 4 : 3, g: hot ? 3.2 : 2, b: hot ? 2.2 : 0.8, grav: -13, drag: 0.6, floor: floorY, bounce: 0.5 }); }
  chips(x, y, z, metal) { const R = Math.random; for (let i = 0; i < 8; i++) this.smoke.spawn({ x, y, z, vx: (R() - .5) * 4, vy: 1 + R() * 3, vz: (R() - .5) * 4, life: 0.8, s0: 0.06, s1: 0.05, a0: 1, a1: 0.8, r: metal ? 0.5 : 0.55, g: metal ? 0.5 : 0.38, b: metal ? 0.52 : 0.2, grav: -9.8, floor: 0.04, bounce: 0.3 }); }
  playerHand(p, alpha = 1) { // oyuncunun sağ el / namlu ucu ve sol el fener konumu (dünya)
    const px = lerp(p.prevX, p.x, alpha), pz = lerp(p.prevZ, p.z, alpha), f = lerpAngle(p.prevFacing, p.facing, alpha), gy = this.groundY(px, pz, p.inside, p.y, p.inVeh);
    const fx = Math.sin(f), fz = Math.cos(f), rx = -Math.cos(f), rz = Math.sin(f), cr = p.crouch ? -0.4 : 0;
    const W = p.weapon, reach = W === 'pistol' ? 0.82 : W === 'axe' ? 0.5 : 0.98, side = W === 'pistol' ? 0.2 : 0.02;
    return { tip: new THREE.Vector3(px + fx * reach + rx * side, gy + 1.3 + cr, pz + fz * reach + rz * side), lamp: new THREE.Vector3(px + fx * 0.48 - rx * 0.22, gy + 1.22 + cr, pz + fz * 0.48 - rz * 0.22), fx, fz, gy, px, pz };
  }
  onEvent(e, p) {
    const b = e.building >= 0 ? this.map.buildings[e.building] : null, A = this.audio, R = Math.random, st = this.state, T = st.time;
    switch (e.type) {
      case 'footstep': {
        const gy = this.groundY(e.x, e.z, p.inside, e.y, p.inVeh);
        if (e.surface === 'snow') this.footprints.add(e.x, gy, e.z, e.heading, e.side, T);
        if (e.surface === 'water') { this.world.ripple(e.x, e.z, T, 1); for (let i = 0; i < 6; i++) this.smoke.spawn({ x: e.x, y: 0.08, z: e.z, vx: (R() - .5) * 1.6, vy: 1 + R() * 1.2, vz: (R() - .5) * 1.6, life: 0.5, s0: 0.06, s1: 0.03, a0: 0.7, a1: 0, r: 0.75, g: 0.85, b: 0.95, grav: -9, floor: 0.04 }); }
        if (e.id === this.localId) A.footstep(e.surface, e.loud, e.side * 0.08);
        if (e.surface === 'snow' && e.loud >= 1) for (let i = 0; i < 3; i++) this.smoke.spawn({ x: e.x, y: gy + 0.1, z: e.z, vx: (R() - .5) * 0.8, vy: 0.6 + R() * 0.5, vz: (R() - .5) * 0.8, life: 0.7, s0: 0.12, s1: 0.35, a0: 0.5, a1: 0, r: 0.85, g: 0.9, b: 0.97, grav: -2, wind: 0.4 });
        break;
      }
      case 'flashlight': A.flashClick(e.on); break;
      case 'stance': A.footstep('floor', 0.2); break;
      case 'enterBuilding': if (e.id === this.localId) { this.hud.toast(`${b.name} · İÇERİDESİN`); A.footstep('floor', 0.5); } break;
      case 'exitBuilding': if (e.id === this.localId) this.hud.toast('DIŞARIDA · AYAZ', 1800); break;
      case 'floorChange': if (e.id === this.localId && e.building >= 0) this.hud.toast(`${this.map.buildings[e.building].name} · KAT ${e.floor + 1}`, 1600); break;
      case 'enterHome': { const v = st.vehicles.find(o => o.id === e.vid); if (v) this.hud.toast(`${v.spec.name} · HAREKETLİ EV${v.stove > 0 ? ' · İÇERİSİ SICAK' : ''}`, 2000); A.footstep('floor', 0.6); break; }
      case 'shot': {
        const isMe = e.id === this.localId, first = !e.pellet;
        let tip;
        if (isMe) tip = this.playerHand(p).tip;
        else { const h = st.humanById(e.id); tip = new THREE.Vector3(e.ox, (h ? this.groundY(h.x, h.z, h.inside, h.y, h.inVeh) : 0) + 1.3, e.oz); }
        const end = new THREE.Vector3(e.ex, tip.y + (R() - 0.5) * 0.1, e.ez);
        this.tracers.add(tip, end);
        if (first) {
          const { pan, dist } = this.panOf(e.ox, e.oz);
          const big = e.w === 'shotgun' || e.w === 'rifle';
          if (isMe) { this.muzzleI = 1; this.muzzleLight.color.set(0xffc477); this.rig.addShake(e.w === 'shotgun' ? 0.2 : 0.1); this.rig.kick(-e.dx, -e.dz, e.w === 'shotgun' ? 0.32 : big ? 0.2 : 0.12); A.gunshot(e.w, e.inside >= 0, 0, 0); A.casing(p.surface); }
          else { this.muzzleU.set(tip.x, tip.y, tip.z, 0.6); A.gunshot(e.w || 'rifle', e.inside >= 0, pan, dist); }
          this.muzzle.add(tip, e.dx, e.dz, big);
          for (let i = 0; i < 3; i++) this.smoke.spawn({ x: tip.x + e.dx * 0.2 * i, y: tip.y, z: tip.z + e.dz * 0.2 * i, vx: e.dx * (1.6 - i * 0.4) + (R() - .5) * 0.3, vy: 0.25, vz: e.dz * (1.6 - i * 0.4) + (R() - .5) * 0.3, life: 1.2 + R() * 0.6, s0: 0.12, s1: 0.7 + R() * 0.4, a0: e.w === 'shotgun' ? 0.22 : 0.14, a1: 0, r: 0.62, g: 0.62, b: 0.64, wind: 0.5, drag: 2.2 });
          if (e.w !== 'shotgun') { const rx = -e.dz, rz = e.dx, gyc = this.groundY(e.ox, e.oz, e.inside, e.y || 0); // boş kovan sağa fırlar, yerde sekip durur
            this.drops.spawn({ x: tip.x - e.dx * 0.5, y: tip.y, z: tip.z - e.dz * 0.5, vx: -rx * (1.6 + R()) - e.dx * 0.4, vy: 2 + R(), vz: -rz * (1.6 + R()) - e.dz * 0.4, life: 2.2, s0: 0.035, s1: 0.03, a0: 1, a1: 1, r: 0.78, g: 0.56, b: 0.2, grav: -14, drag: 0.2, floor: gyc + 0.02, bounce: 0.35 }); }
        }
        if (e.kind === 'wall' || e.kind === 'prop' || e.kind === 'metal') {
          if (first || R() < 0.3) A.impact(e.kind !== 'wall');
          const fy = this.groundY(e.ex, e.ez, st.buildingAt(e.ex, e.ez), e.y || 0);
          if (e.kind === 'metal') { this.sparks(e.ex, fy + 1.2, e.ez, e.dx, e.dz, 5, fy + 0.03); this.dust(e.ex, fy + 1.2, e.ez, e.dx, e.dz, 1, fy + 0.03, [0.4, 0.4, 0.42]); }
          else this.dust(e.ex, fy + 1.2, e.ez, e.dx, e.dz, first ? 4 : 2, fy + 0.03, e.kind === 'wall' ? [0.62, 0.6, 0.56] : [0.45, 0.36, 0.26]);
        } else if (e.kind === 'none' && first && (e.inside ?? -1) < 0) { // ıska: mermi karı deler
          const gy2 = this.groundY(e.ex, e.ez, -1); this.holes.add(e.ex, gy2, e.ez, R() * TAU, 1, 1, T);
          for (let i = 0; i < 5; i++) this.smoke.spawn({ x: e.ex, y: gy2 + 0.05, z: e.ez, vx: (R() - .5) * 1.4 + e.dx * 0.5, vy: 0.8 + R() * 1.4, vz: (R() - .5) * 1.4 + e.dz * 0.5, life: 0.8 + R() * 0.4, s0: 0.1, s1: 0.45, a0: 0.55, a1: 0, r: 0.86, g: 0.9, b: 0.96, grav: -2.5, drag: 2, wind: 0.4 });
          for (let i = 0; i < 6; i++) this.drops.spawn({ x: e.ex, y: gy2 + 0.05, z: e.ez, vx: (R() - .5) * 2, vy: 1.5 + R() * 2, vz: (R() - .5) * 2, life: 0.7, s0: 0.03, s1: 0.02, a0: 1, a1: 1, r: 0.85, g: 0.88, b: 0.94, grav: -12, drag: 0.4, floor: gy2 + 0.01, bounce: 0 });
        }
        break;
      }
      case 'swing': { if (e.npc) { const { pan, dist } = this.panOf(e.x, e.z); if (dist < 20) A.swing(); } else A.swing(); break; }
      case 'melee': if (!e.hits) { /* boşa savuruş */ } break;
      case 'zHit': {
        this.zview.flash(e.zid);
        const { pan, dist } = this.panOf(e.x, e.z);
        if (!e.quiet || dist < 14) { A.fleshHit(pan); if (e.melee) A.chop(false, pan); if (e.kill) A.zVoice('death', pan, dist); else if (R() < 0.4) A.zVoice('hit', pan, dist); }
        if (!e.quiet && !e.veh) this.hud.hitMarker(e.kill);
        if (e.veh) { A.crash(e.kill ? 6 : 3); this.rig.addShake(0.12); }
        if (e.melee && !e.quiet) { this.rig.addShake(0.06); this.rig.kick(e.dx, e.dz, 0.18); this.hitStop = Math.max(this.hitStop, e.kill ? 0.075 : 0.05); }
        else if (e.kill && !e.quiet && !e.veh) this.hitStop = Math.max(this.hitStop, 0.03);
        const gy = this.groundY(e.x, e.z, e.inside, e.y || 0), hy = gy + (e.melee ? 1.45 : 1.15 + R() * 0.35);
        this.bloodBurst(e.x, hy, e.z, e.dx, e.dz, gy, (e.kill ? 26 : 14) * (e.melee ? 1.2 : 1), T, e.kill);
        if (e.kill) { const z = st.zombies.find(o => o.id === e.zid), bx = z ? z.x : e.x, bz = z ? z.z : e.z, fdx = e.dx, fdz = e.dz; // ceset altında yavaşça büyüyen kan gölü
          [[1.1, 0.7], [2.4, 1.05], [4.5, 1.45], [8, 1.75]].forEach(([dl, sc]) => this.later.push({ at: T + dl, fn: () => this.pools.add(bx + fdx * 0.9, gy + 0.001, bz + fdz * 0.9, R() * TAU, sc, sc * 1.15, T + dl) })); }
        break;
      }
      case 'humanHit': case 'humanHurt': { const h = st.humanById(e.hid); if (h) { this.hview.flash(h.id); const gy = this.groundY(h.x, h.z, h.inside, h.y, h.inVeh); { const a = R() * TAU; this.bloodBurst(h.x, gy + 1.2, h.z, Math.cos(a), Math.sin(a), gy, 10, T, false); } if (e.type === 'humanHit') this.hud.hitMarker(false); } break; }
      case 'zAlert': if (this.voiceT <= 0) { const { pan, dist } = this.panOf(e.x, e.z); A.zVoice('scream', pan, dist); this.voiceT = 0.35; } break;
      case 'zSwing': { const { pan, dist } = this.panOf(e.x, e.z); A.zVoice('attack', pan, dist); break; }
      case 'structHit': { const { pan, dist } = this.panOf(e.x, e.z); if (dist < 30) A.chop(e.metal, pan); this.chips(e.x, 1.0, e.z, e.metal); break; }
      case 'structGone': if (e.broken) { this.hud.feed(`${RECIPES[e.type2].n.toUpperCase()} YIKILDI!`, '#ff8a7a'); A.crash(4); this.chips(e.x, 0.8, e.z, e.type2 === 'metal_duvar'); } break;
      case 'built': A.hammer(4); this.chips(e.x, 0.6, e.z, false); if (e.vid) { const o = this.vview.items.get(e.vid); if (o) o.furnKey = '#'; } this.build.key = ''; this.invUI.render(); break;
      case 'woodAdded': A.woodDrop(); for (let i = 0; i < 12; i++) this.fx.spawn({ x: e.x, y: 0.5, z: e.z, vx: (R() - .5) * 2, vy: 2 + R() * 2, vz: (R() - .5) * 2, life: 1, s0: 0.05, s1: 0.03, a0: 1, a1: 0, r: 2, g: 1.2, b: 0.4, grav: -1.5, drag: 0.4 }); break;
      case 'playerHurt': {
        A.hurt(); A.fleshHit(0); this.hud.damage(0.65); this.rig.addShake(0.35);
        const gy = this.groundY(p.x, p.z, p.inside, p.y, p.inVeh);
        { const a = R() * TAU; this.bloodBurst(p.x, gy + 1.2, p.z, Math.cos(a), Math.sin(a), gy, 10, T, false); }
        break;
      }
      case 'playerDied': if (e.id === this.localId) this.onDeath(e.cause); break;
      case 'reloadStart': A.reload(e.w); break;
      case 'dryFire': A.dryFire(); break;
      case 'weaponSwitch': A.weaponSwitch(); this.hud.feed(`${WEAPONS[e.w].name} ELİNDE`); break;
      case 'toast': this.hud.toast(e.text, e.ms || 2400); if (/^GÖREV:/.test(e.text) && st.dialogue) this.trackHid = st.dialogue.hid; break;
      case 'consume': A.consume(e.k); this.hud.feed(`${ITEMS[e.item].n} KULLANILDI`); this.invUI.render(); break;
      case 'looted': {
        A.pickup(); const ent = Object.entries(e.items);
        if (!ent.length) this.hud.feed(`${e.label}: BOŞ`, '#7f8da0');
        for (const [id, n] of ent) this.hud.feed(`+${n} ${ITEMS[id].n}`, ITEMS[id].k === 'quest' ? '#e8d48c' : null);
        this.invUI.render(); this.build.key = ''; break;
      }
      case 'gotItems': A.pickup(); for (const [id, n] of Object.entries(e.items)) this.hud.feed(`+${n} ${ITEMS[id].n}`, '#e8d48c'); this.invUI.render(); this.build.key = ''; break;
      case 'stolen': for (const [id, n] of Object.entries(e.items)) this.hud.feed(`−${n} ${ITEMS[id].n}`, '#ff8a7a'); break;
      case 'taskStart': {
        if (e.kind === 'search' || e.kind === 'revive') A.footstep('floor', 0.3);
        if (e.kind === 'read') A.pageTurn();
        if (e.kind === 'sleep') { A.setWindLevel(0.4); this.hud.feed('Uyuyorsun… Zaman hızla akıyor. Tehlike yaklaşırsa uyanırsın.', '#9aa8d0'); }
        if (e.kind === 'sit') this.hud.feed('Ateş başındasın. Ekibin etrafına toplanır, hikâyeler anlatılır.', '#c9b27a');
        if (e.kind === 'weld') this.hud.feed('Kaynak maskesi indi. Plaka yerine oturuyor…', '#9ab0d0');
        break;
      }
      case 'taskCancel': break;
      case 'wake': A.setWindLevel(1); if (e.alarm) { A.setHeart(80, 0.6); setTimeout(() => A.setHeart(50, 0), 4000); this.rig.addShake(0.2); } break;
      case 'read': A.pageTurn(); this.hud.feed(`Kitabı bitirdin · MORAL +${e.d}`, '#d07aa0'); this.invUI.render(); break;
      case 'cooked': A.consume('food'); for (const [id, n] of Object.entries(e.items)) this.hud.feed(`${n} × ${ITEMS[id].n} HAZIR${e.ally ? ' · FADİME HANIM\'IN ELİ DEĞDİ' : ''}`, '#e8c48c'); this.invUI.render(); break;
      case 'morale': this.hud.feed(`MORAL ${e.d > 0 ? '+' : ''}${e.d}`, '#d07aa0'); break;
      case 'bubble': this.bubbles.add(e.hid, e.text, e.ms || 5000); break;
      case 'campChat': if (e.music && this.sazT <= 0) { A.saz(1); this.sazT = 6; } break;
      case 'armor': A.chop(true, 0); this.hud.feed('ZIRH PLAKASI KAYNAKLANDI', '#c9b27a'); break;
      case 'npcWeld': { const { pan, dist } = this.panOf(e.x, e.z); if (dist < 22) A.weld(0.3); this.sparks(e.x, 0.9, e.z, 0, 0, 6, 0.03, true); this.muzzleLight.color.set(0xb8d8ff); this.muzzleLight.position.set(e.x, 1.1, e.z); this.muzzleI = Math.max(this.muzzleI, 0.5); break; }
      case 'scavReturn': A.bell(); break;
      case 'job': A.uiClick(); break;
      case 'menu': A.uiClick(); break;
      case 'openStash': this.stash.show(e.vid); A.doorCreak(); break;
      case 'stashChanged': this.stash.render(); this.invUI.render(); break;
      case 'paper': this.paper.show(e.title, e.body); A.pageTurn(); break;
      case 'rel': { const h = st.humanById(e.hid); if (h && e.d) this.hud.feed(`${h.name}: İLİŞKİ ${e.d > 0 ? '+' : ''}${e.d} · ${relTier(h.rel)[1]}`, relTier(h.rel)[2]); break; }
      case 'hostile': { const h = st.humanById(e.hid); if (h) this.hud.toast(`${h.name.toUpperCase()} ARTIK DÜŞMAN!`, 2600); A.zVoice('hit', 0, 20); break; }
      case 'joined': A.bell(); this.invUI.render(); break;
      case 'npcDied': { const h = st.humanById(e.hid); if (h && !e.quiet) this.hud.feed(`${h.name} ÖLDÜ`, '#c46a5a'); break; }
      case 'npcTurned': A.zVoice('scream', 0, 6); break;
      case 'radio': A.squelch(); A.radioVoice(3); this.hud.feed(e.text, '#8fb7a2'); break;
      case 'healed': case 'allyHeal': A.consume('med'); break;
      case 'allyDown': A.hurt(); break;
      case 'revived': A.bell(); break;
      case 'explosion': {
        this.fxExplosion(e.x, 0, e.z);
        const { pan, dist } = this.panOf(e.x, e.z); A.explosion(dist, pan); this.rig.addShake(Math.max(0.15, 0.6 - dist * 0.02));
        const i = st.xbarrels.findIndex(o => o.x === e.x && o.z === e.z); if (i >= 0 && this.world.xbarrelMeshes[i]) this.world.xbarrelMeshes[i].visible = false;
        break;
      }
      case 'vehEnter': { const v = st.vehicles.find(o => o.id === e.vid); A.startEngine(v.type === 'bus' || v.type === 'truck' ? 'truck' : v.type === 'van' ? 'jeep' : v.type === 'niva' || v.type === 'sedan' ? 'sedan' : 'jeep'); this.hud.toast(`${v.spec.name}`, 2000); this.hud.feed(p.drive === 'classic' ? '[W/S] GAZ/FREN · [A/D] DİREKSİYON · [SHIFT] EL FRENİ · [F] FAR · [SPACE] KORNA · [V] SÜRÜŞ MODU · [E] İN' : '[WASD] GİTMEK İSTEDİĞİN YÖNE BAS · [SHIFT] EL FRENİ · [F] FAR · [SPACE] KORNA · [V] KLASİK SÜRÜŞ · [E] İN', '#9aa8ba'); this.build.close(); break; }
      case 'vehExit': A.stopEngine(); break;
      case 'vehLights': A.flashClick(e.on); break;
      case 'horn': A.horn(); break;
      case 'vehCrash': A.crash(e.force); this.rig.addShake(Math.min(0.5, e.force * 0.03)); this.sparks(e.x, 0.6, e.z, 0, 0, 10, 0.03); break;
      case 'vehHit': A.impact(true); break;
      case 'dialogue': { this.dlgUI.key = null; const h = st.humanById(e.hid); if (h && h.story.quest && !h.party) this.trackHid = this.trackHid || h.id; break; }
      case 'dialogueEnd': this.dlgUI.update(0); break;
      case 'ending': this.onEnding(e.kind); break;
    }
  }
  onDeath(cause) {
    this.dying = 0.001; this.rig.tDist = 12; this.audio.setHeart(40, 0.9); this.hud.damage(1); this.invUI.close(); this.build.close(); this.stash.close(); this.paper.close();
    this.audio.stopEngine();
    setTimeout(() => this.audio.setHeart(30, 0), 3500);
    const st = this.state, p = st.players.get(this.localId), allies = st.humans.filter(h => h.party && h.alive);
    $('d-stats').innerHTML =
      `<span>NASIL</span><b>${DEATH_CAUSE[cause] || 'BİLİNMİYOR'}</b>` +
      `<span>HAYATTA KALDIĞIN SÜRE</span><b>GÜN ${st.day()} · ${fmtTime(st.clock())}</b>` +
      `<span>ÖLDÜRÜLEN</span><b>${p.kills}</b><span>OTOBÜSTEKİLER</span><b>${allies.map(h => h.name).join(', ') || 'kimse'}</b>`;
    setTimeout(() => { const d = $('death'); d.classList.remove('hidden'); requestAnimationFrame(() => d.classList.add('show')); if (!this.usePost) this.container.style.filter = 'grayscale(.8)'; }, 1600);
  }
  onEnding(kind) {
    const st = this.state, p = st.players.get(this.localId), allies = st.humans.filter(h => h.party && h.alive), bus = st.vehicles.find(v => v.type === 'bus');
    const kids = allies.some(h => h.story.child), lines = [];
    lines.push('Mavi Gelin, kar fırtınasının içinden sahil yoluna döndü. Sobanın borusundan duman yükseliyordu.');
    if (allies.length) lines.push(`Arka koltuklarda ${allies.length} kişi vardı. ${kids ? 'Çocuklar ranzada uyuyordu.' : 'Kimse konuşmadı; konuşmaya gerek yoktu.'}`);
    else lines.push('Otobüs boştu. Ama sen hâlâ yaşıyordun — ve bu, bir başlangıçtı.');
    if (st.flags.has('yusuf_rest')) lines.push('Torpidoda Yusuf Usta\'nın tespihi sallanıyordu. Son durağına onun yerine sen gidiyordun.');
    if (st.flags.has('zeynep_publish')) lines.push('Zeynep\'in kamerasındaki görüntüler bir gün herkesin göreceği yerde olacaktı.');
    lines.push(`Akliman'ın ışıkları göründüğünde Gün ${st.day()}, saat ${fmtTime(st.clock())} idi.`);
    $('end-sub').innerHTML = lines.join('<br>');
    $('end-stats').innerHTML = `<span>YOLCULUK</span><b>GÜN ${st.day()} · ${fmtTime(st.clock())}</b><span>OTOBÜS</span><b>MOTOR %${Math.round(bus.health)} · ZIRH ${bus.armor}/4</b><span>ÖLDÜRÜLEN</span><b>${p.kills}</b><span>YOL ARKADAŞLARI</span><b>${allies.map(h => h.name).join(', ') || '—'}</b>`;
    this.paused = true; this.dlgUI.close(); this.invUI.close(); this.build.close(); const e = $('ending'); e.classList.remove('hidden'); requestAnimationFrame(() => e.classList.add('show')); this.audio.bell(); this.audio.startMusic(0.2); this.audio.saz(0.9); setTimeout(() => this.audio.stopMusic(8), 12000);
  }
  updateLighting(dt, sun, fx, fz) {
    const day = sun.dayF, night = sun.night, low = 1 - smooth(0.05, 0.35, Math.max(0, sun.elev));
    const sd = _v3;
    if (sun.elev > -0.04) sd.set(Math.sin(sun.az) * Math.cos(sun.elev), Math.max(0.12, Math.sin(sun.elev)), Math.cos(sun.az) * Math.cos(sun.elev)).normalize();
    else sd.set(-0.45, 0.85, -0.32).normalize();
    this.sunDir = sd;
    this.sun.position.set(fx + sd.x * 70, sd.y * 70, fz + sd.z * 70); this.sun.target.position.set(fx, 0, fz); this.sun.target.updateMatrixWorld();
    const sunCol = _col.setRGB(1.0, lerp(0.95, 0.62, low), lerp(0.86, 0.42, low)), moonCol = this._moonCol || (this._moonCol = new THREE.Color(0x9cabcc));
    const sunI = sun.elev > -0.04 ? day * lerp(2.1, 1.3, low) : 0, moonI = sun.elev > -0.04 ? 0 : 0.55 + 0.35 * smooth(-0.1, -0.3, sun.elev);
    this.sun.color.copy(sun.elev > -0.04 ? sunCol : moonCol); this.sun.intensity = sun.elev > -0.04 ? Math.max(sunI, 0.25 * night) : moonI;
    this.hemi.color.setRGB(lerp(0.3, 0.72, day), lerp(0.35, 0.78, day), lerp(0.45, 0.9, day));
    this.hemi.groundColor.setRGB(lerp(0.08, 0.36, day), lerp(0.09, 0.37, day), lerp(0.11, 0.42, day));
    this.hemi.intensity = lerp(0.62, 0.95, day);
    const fogN = this._fogN || (this._fogN = new THREE.Color(0x0c1017)), fogD = this._fogD || (this._fogD = new THREE.Color(0x9eabba)), fogDusk = this._fogK || (this._fogK = new THREE.Color(0x6a5c62));
    const fc = this._fc || (this._fc = new THREE.Color()); fc.copy(fogN).lerp(fogD, day).lerp(fogDusk, day * low * 0.55);
    this.scene.fog.color.copy(fc); this.scene.background.copy(fc);
    this.scene.fog.density = (lerp(0.027, 0.012, day) + this.state.weather.snow * 0.004) * (this.cine && this.cineObj && this.cineObj.t < 8 ? 0.45 : 1);
    this.renderer.toneMappingExposure = lerp(1.55, 1.12, day);
    if (this.grade) { this.grade.uniforms.uCold.value = lerp(1, 0.55, day); this.grade.uniforms.uDusk.value = day * low; }
    if (this.bloom) this.bloom.strength = lerp(0.62, 0.32, day);
    return { sunCol: this.sun.color, fogCol: fc };
  }
  updateVisuals(dt, p, alpha, t, rdt) {
    const W = this.world, st = this.state, sun = st.sun();
    const H = this.playerHand(p, alpha), px = H.px, pz = H.pz, gy = H.gy;
    const dv = p.vehicle ? st.vehicles.find(v => v.id === p.vehicle) : null;
    if (!this.cine) this.rig.update(rdt, { x: px, z: pz }, this.aim, p.y + (p.inVeh ? 0.8 : 0), dv ? (dv.type === 'bus' ? 2 : 1) : 0, dv ? { x: dv.vx, z: dv.vz } : null);
    const veh = p.vehicle ? st.vehicles.find(v => v.id === p.vehicle) : null;
    // --- Fener (sol elde) ---
    if (dt > 0 && t > this.nextFlicker) { this.flicker = 0.35; this.nextFlicker = t + 30 + Math.random() * 40; }
    this.flicker = Math.max(0, this.flicker - dt);
    const flk = this.flicker > 0 ? (Math.sin(t * 90) > 0.2 ? 1 : 0.15) : 1;
    const sleeping = p.task && p.task.kind === 'sleep';
    this.flashOn = damp(this.flashOn, p.flashlight && p.alive && !p.vehicle && !sleeping && (this.cineShowPlayer || !this.cine) ? 1 : 0, 30, rdt);
    const on = this.flashOn * flk * (p.battery < 10 ? 0.5 + 0.5 * Math.abs(Math.sin(t * 13)) : 1);
    const mz = this.flash.pos.copy(H.lamp);
    const fwdX = H.fx, fwdZ = H.fz;
    const ad = Math.hypot(this.aim.x - px, this.aim.z - pz), reach = clamp(ad, 5, 13);
    const tgt = this.spot.target.position.set(mz.x + fwdX * reach, gy + 0.15, mz.z + fwdZ * reach);
    this.flash.dir.copy(tgt).sub(mz).normalize(); this.flash.on = on;
    const hit = st.raycast(mz.x, mz.z, fwdX, fwdZ, 18, 1.2, false, p.floor), flNear = 0.35 + 0.65 * smooth(0.4, 4.5, hit.dist);
    this.spot.visible = on > 0.01; this.spot.position.copy(mz); this.spot.intensity = CONFIG.flash.intensity * on * flNear * (p.inside >= 0 || p.inVeh ? 1 : 0.3 + 0.7 * sun.night); this.spot.target.updateMatrixWorld();
    const pitchCos = Math.max(0.3, Math.hypot(this.flash.dir.x, this.flash.dir.z));
    this.beam.u.uT.value = t; this.beam.update(mz, tgt, Math.min(18, (hit.dist + 0.1) / pitchCos), on * (0.08 + 0.92 * sun.night));
    // --- Namlu / kaynak ışığı ---
    this.muzzleI = Math.max(0, this.muzzleI - rdt * 30);
    const welding = p.task && p.task.kind === 'weld' && p.alive;
    if (welding) { this.weldT -= rdt; if (this.weldT <= 0) { this.weldT = 0.12 + Math.random() * 0.15; this.audio.weld(0.25); } const wp = _v2.set(px + fwdX * 0.75, gy + 0.85, pz + fwdZ * 0.75); this.muzzleLight.color.set(0xc8e0ff); this.muzzleLight.position.copy(wp); this.muzzleI = 0.5 + Math.random() * 0.5; if (dt > 0) this.sparks(wp.x, wp.y, wp.z, -fwdX * 0.3, -fwdZ * 0.3, 2, gy + 0.03, true); }
    else if (this.muzzleI > 0.9) this.muzzleLight.position.copy(H.tip);
    this.muzzleLight.intensity = this.muzzleI * (welding ? 22 : 40 + Math.random() * 20); this.muzzleLight.visible = this.muzzleI > 0.01;
    if (this.muzzleI > 0) this.muzzleU.set(this.muzzleLight.position.x, this.muzzleLight.position.y, this.muzzleLight.position.z, this.muzzleI); else this.muzzleU.w = Math.max(0, this.muzzleU.w - rdt * 12);
    // --- Gün / gece ---
    const focus = this.cine ? this.camera.position : this.rig.focus;
    const lit = this.updateLighting(rdt, sun, focus.x, focus.z);
    // --- Lambalar (elektrik yok: sadece sinematikte) ve ateşler ---
    if (!this.cine) {
      let best = null, bd = 24;
      if (!st.powerOut) for (const L of W.lamps) { if (L.fire) continue; const d = Math.hypot(L.world.x - focus.x, L.world.z - focus.z); if (d < bd) { bd = d; best = L; } }
      if (best) { this.lampLight.position.set(best.world.x, best.world.y - 0.4, best.world.z); this.lampLight.intensity = damp(this.lampLight.intensity, (best.small ? 9 : 22) * (best.f ?? 1), 10, rdt); }
      else this.lampLight.intensity = damp(this.lampLight.intensity, 0, 6, rdt);
      this.lampLight.visible = this.lampLight.intensity > 0.05;
    }
    const fires = st.fireList().map(f => ({ f, d: Math.hypot(f.x - focus.x, f.z - focus.z) })).sort((a, b) => a.d - b.d);
    const fireFlick = (i) => 0.75 + 0.25 * noise1(t * 9 + i * 7) + 0.1 * noise1(t * 23 + i);
    const setFire = (L, o, i, base) => { if (o && o.f.kind !== 'stove' && o.d < 34) { L.position.set(o.f.x, (o.f.barrel ? 1.1 : 0.5) + 0.6, o.f.z); L.intensity = base * fireFlick(i) * (0.5 + 0.5 * sun.night); } else L.intensity = 0; L.visible = L.intensity > 0.05; };
    const outFires = fires.filter(o => o.f.kind !== 'stove');
    setFire(this.fireLight, outFires[0], 0, outFires[0] && outFires[0].f.big ? 20 : 14); setFire(this.fireLight2, outFires[1], 1, 11);
    for (let i = 0; i < 6; i++) { const o = outFires[i]; if (o) this.fires[i].set(o.f.x, o.f.barrel ? 1.1 : 0.5, o.f.z, fireFlick(i)); else this.fires[i].set(0, -100, 0, 0); }
    // ateş/soba çıtırtısı: en yakın ateşe uzaklık
    if (this.audio._crk) { const n = fires[0], home = p.inVeh ? st.vehicles.find(v => v.id === p.inVeh) : null; this.audio.setCrackle(home && home.stove > 0 ? 0.9 : n && n.f.kind !== 'stove' ? clamp(1 - n.d / 9, 0, 1) : 0); }
    this.boomI = Math.max(0, this.boomI - rdt * 2.2); this.boomLight.intensity = this.boomI * this.boomI * 160; this.boomLight.visible = this.boomI > 0.01;
    this.sazT -= rdt;
    if (dt > 0) {
      const R = Math.random;
      for (const { f, d } of fires) {
        if (d > 38) break;
        if (f.kind === 'stove') { const c = this.vview.chimneyWorld(f.ref); if (c && R() < dt * 9) this.smoke.spawn({ x: c.x, y: c.y, z: c.z, vx: 0, vy: 0.8, vz: 0, life: 4, s0: 0.2, s1: 1.6, a0: 0.3, a1: 0, r: 0.3, g: 0.3, b: 0.32, wind: 0.5, drag: 0.6 }); continue; }
        const y0 = f.barrel ? 0.95 : 0.25, s = f.big ? 1.3 : f.kind === 'struct' ? 0.85 : 1;
        if (R() < dt * 110 * s) for (let i = 0; i < 2; i++) this.fx.spawn({ x: f.x + (R() - .5) * 0.4 * s, y: y0, z: f.z + (R() - .5) * 0.4 * s, vx: 0, vy: 1.2 + R(), vz: 0, life: 0.5 + R() * 0.4, s0: 0.4 * s, s1: 0.05, a0: 0.85, a1: 0, r: 1.6, g: 0.6 + R() * 0.35, b: 0.15, wind: 0.25, drag: 1.5 });
        if (R() < dt * 5) this.fx.spawn({ x: f.x, y: y0 + 0.1, z: f.z, vx: (R() - .5) * 1.5, vy: 2 + R() * 2, vz: (R() - .5) * 1.5, life: 1.4, s0: 0.05, s1: 0.03, a0: 1, a1: 0, r: 2, g: 1.2, b: 0.4, grav: -1.5, wind: 0.5, drag: 0.4 });
        if (R() < dt * 16) this.smoke.spawn({ x: f.x, y: y0 + 0.5, z: f.z, vx: 0, vy: 0.9, vz: 0, life: 4.5, s0: 0.4, s1: 2.4, a0: 0.32, a1: 0, r: 0.16, g: 0.16, b: 0.17, wind: 0.45, drag: 0.6 });
      }
      // odun kesme / hurda sökme kıymıkları
      if (p.task && (p.task.kind === 'chop' || p.task.kind === 'scrap')) { this.chopT = (this.chopT || 0) - dt; if (this.chopT <= 0) { this.chopT = 0.9; const tg = p.task.tree || p.task.s; this.audio.chop(p.task.kind === 'scrap', 0); this.chips(tg.x, 1.0, tg.z, p.task.kind === 'scrap'); if (p.task.kind === 'scrap') this.sparks(tg.x, 0.9, tg.z, 0, 0, 5, 0.03); } }
      // nefes buharı (oyuncu + yakındaki insanlar)
      if (t > this.nextBreath && p.alive && !p.vehicle && !this.cine && !(p.inVeh && st.vehicles.find(v => v.id === p.inVeh).stove > 0)) {
        this.nextBreath = t + (p.sprint ? 1.2 : 2.4) + Math.random() * 1.5;
        const hy = gy + 1.62 + (p.crouch ? -0.4 : 0);
        for (let i = 0; i < 5; i++) this.smoke.spawn({ x: px + fwdX * 0.25, y: hy, z: pz + fwdZ * 0.25, vx: fwdX * 0.5 + (R() - .5) * .2, vy: 0.1, vz: fwdZ * 0.5 + (R() - .5) * .2, life: 1.3, s0: 0.06, s1: 0.4, a0: 0.22, a1: 0, r: 0.85, g: 0.88, b: 0.95, wind: 0.3, drag: 1.2 });
      }
      const w = st.weather, dustN = dt * (8 + w.strength * 46) * this.snowFrac;
      for (let i = 0; i < dustN; i++) {
        const x = focus.x + (R() - 0.5) * 50, z = focus.z + (R() - 0.5) * 40;
        if (st.buildingAt(x, z) >= 0) continue;
        this.smoke.spawn({ x, y: this.groundY(x, z, -1) + 0.08 + R() * 0.25, z, vx: w.windX * (0.6 + R() * 0.6), vy: R() * 0.25, vz: w.windZ * (0.6 + R() * 0.6), life: 1.6 + R() * 1.6, s0: 0.25 + R() * 0.3, s1: 1.1, a0: 0.16 * (0.4 + sun.dayF * 0.6) + 0.06, a1: 0, r: 0.86, g: 0.9, b: 0.97, drag: 0.2, wind: 0.2 });
      }
      for (const v of st.vehicles) {
        const fx = Math.cos(v.rot), fz = -Math.sin(v.rot), sp = Math.abs(v.speed);
        if (v.engine && R() < dt * (8 + sp)) this.smoke.spawn({ x: v.x - fx * (v.spec.len / 2 + 0.2), y: 0.45, z: v.z - fz * (v.spec.len / 2 + 0.2), vx: -fx * 0.8, vy: 0.3, vz: -fz * 0.8, life: 1.6, s0: 0.15, s1: 0.8, a0: 0.25, a1: 0, r: 0.5, g: 0.5, b: 0.52, wind: 0.5, drag: 1 });
        if (v.health < 35 && R() < dt * (14 - v.health * 0.3)) this.smoke.spawn({ x: v.x + fx * v.spec.len * 0.35, y: 1.2, z: v.z + fz * v.spec.len * 0.35, vx: 0, vy: 1.1, vz: 0, life: 3, s0: 0.3, s1: 1.8, a0: 0.4, a1: 0, r: v.health < 12 ? 0.08 : 0.3, g: v.health < 12 ? 0.08 : 0.3, b: v.health < 12 ? 0.09 : 0.32, wind: 0.5, drag: 0.6 });
        if (sp > 1 && Math.hypot(v.x - (v._tx ?? 1e9), v.z - (v._tz ?? 1e9)) > 0.65) {
          v._tx = v.x; v._tz = v.z; const surf = st.surfaceAt(v.x, v.z, -1);
          if (surf === 'snow') this.tires.add(v.x, this.groundY(v.x, v.z, -1), v.z, v.rot + Math.PI / 2, v.spec.wid / 1.8, 1, t);
          if (surf === 'water') { this.world.ripple(v.x, v.z, t, 2); for (let i = 0; i < 10; i++) this.smoke.spawn({ x: v.x + (R() - .5) * 2, y: 0.1, z: v.z + (R() - .5) * 2, vx: (R() - .5) * 4, vy: 2 + R() * 2, vz: (R() - .5) * 4, life: 0.7, s0: 0.1, s1: 0.05, a0: 0.8, a1: 0, r: 0.75, g: 0.85, b: 0.95, grav: -9, floor: 0.04 }); this.audio.splash(0.4); }
          else if (surf === 'snow' && sp > 5) for (let i = 0; i < 3; i++) this.smoke.spawn({ x: v.x - fx * v.spec.len * 0.4, y: 0.2, z: v.z - fz * v.spec.len * 0.4, vx: -fx * 2 + (R() - .5) * 2, vy: 1 + R(), vz: -fz * 2 + (R() - .5) * 2, life: 1, s0: 0.3, s1: 1.1, a0: 0.35, a1: 0, r: 0.88, g: 0.92, b: 0.98, drag: 1.5, grav: -1 });
        }
      }
      this.rippleT -= dt;
      if (this.rippleT <= 0) { this.rippleT = 0.25; for (const z of st.zombies) if (z.alive && z.surface === 'water' && z.speedNow > 0.2 && Math.abs(z.x - focus.x) < 30 && Math.abs(z.z - focus.z) < 30) { this.world.ripple(z.x, z.z, t, 0.7); break; } }
    }
    const pr = this.renderer.getPixelRatio();
    this.fx.update(dt, st.weather.windX, st.weather.windZ, pr); this.smoke.update(dt, st.weather.windX, st.weather.windZ, pr); this.drops.update(dt, st.weather.windX, st.weather.windZ, pr); this.muzzle.update(rdt);
    for (let i = this.later.length - 1; i >= 0; i--) { const L = this.later[i]; if (t >= L.at) { this.later.splice(i, 1); L.fn(); } }
    if (veh && veh.lights) { const fx = Math.cos(veh.rot), fz = -Math.sin(veh.rot); this.head.v.set(veh.x + fx * veh.spec.len / 2, 0.8, veh.z + fz * veh.spec.len / 2, 1); this.head.dir.set(fx, -0.08, fz).normalize(); } else this.head.v.w = 0;
    this.snow.update(dt, performance.now() / 1000, focus, st.weather, this.flash, this.fires, pr, this.muzzleU, this.head, sun.dayF, this.snowFrac);
    for (const d of [this.footprints, this.tires, this.blood, this.scorch, this.streaks, this.pools, this.holes]) d.update(t);
    this.tracers.update(dt); this.shock.update(dt);
    // --- Karakterler ---
    const gfn = (x, z, inside, y, inVeh) => this.groundY(x, z, inside, y, inVeh);
    this.zview.beginFrame(this.camera);
    const alive = this.zview.updateZombies(dt, st.zombies, alpha, gfn, p, t);
    this.zview.endFrame();
    this.hview.beginFrame(this.camera);
    this.hview.updateHumans(dt, st.humans, alpha, gfn, p);
    if (this.cineShowPlayer || !this.cine) this.hview.pushPlayer(dt, p, alpha, gfn, PLAYER_LOOK);
    this.hview.addBodies(this.map.bodies, gfn);
    this.hview.endFrame();
    this.vview.update(Math.max(dt, 1e-4), st.vehicles, alpha, gfn, p, sun, t);
    this.sview.update(Math.max(dt, 1e-4), t, st.structures, gfn, focus, sun);
    for (let i = 0; i < st.xbarrels.length; i++) if (W.xbarrelMeshes[i]) W.xbarrelMeshes[i].visible = st.xbarrels[i].alive;
    const wl = Math.hypot(st.weather.windX, st.weather.windZ) || 1;
    WIND.uWT.value += dt * (0.6 + st.weather.strength * 1.4); WIND.uWS.value = 0.25 + st.weather.strength; WIND.uWD.value.set(st.weather.windX / wl, st.weather.windZ / wl);
    const wu = W.wu;
    wu.uTime.value = t; wu.uNight.value = sun.night; wu.uFlashOn.value = on; wu.uFlashPos.value.copy(mz); wu.uFlashDir.value.copy(this.flash.dir);
    wu.uSky.value.copy(lit.fogCol); wu.uSkyTop.value.copy(lit.fogCol).multiplyScalar(1.25); wu.uSunDir.value.copy(this.sunDir); wu.uSunCol.value.copy(lit.sunCol).multiplyScalar(this.sun.intensity * 0.6);
    const wl2 = W.lamps.filter(L => L.fire || !st.powerOut).slice(0, 12);
    for (let i = 0; i < 12; i++) { const L = wl2[i]; if (L) W.waterLamps[i].set(L.world.x, L.world.y, L.world.z, (L.f ?? 1) * (L.fire ? 0.7 : 1)); else W.waterLamps[i].set(0, -100, 0, 0); }
    // --- Binalar: kat görünürlüğü + X-ray kesiti ---
    const head = this._head || (this._head = new THREE.Vector3()); head.set(px, gy + 1.1, pz);
    const pb = this.cine ? this.cineObj.viewB : p.inside, pf = this.cine ? this.cineObj.viewF : p.floor;
    W.update(rdt, t, pb, pf, this.camera.position, head, sun, st.powerOut);
    const sp = head.clone().project(this.camera), db = this.renderer.getDrawingBufferSize(this._dbs || (this._dbs = new THREE.Vector2()));
    CUT.uCutCenter.value.set((sp.x * 0.5 + 0.5) * db.x, (sp.y * 0.5 + 0.5) * db.y);
    const depth = head.clone().applyMatrix4(this.camera.matrixWorldInverse).z * -1;
    CUT.uCutDepth.value = depth; CUT.uCutOn.value = (this.cine ? this.cineObj.cut : !p.vehicle) ? 1 : 0;
    CUT.uCutRadius.value = (2.1 / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * depth)) * db.y;
    if (this.grade) { this.grade.uniforms.uTime.value = t; this.grade.uniforms.uDesat.value = damp(this.grade.uniforms.uDesat.value, this.dying ? 1 : p.morale < 15 ? 0.35 : 0, 2, rdt); }
    if (this.grade) this.grade.uniforms.uRes.value.set(innerWidth * this.pr, innerHeight * this.pr);
    // --- Ses ---
    const Au = this.audio; Au.setWind(st.weather.strength, p.inside >= 0 || !!veh || !!p.inVeh);
    if (veh && Au._eng) Au.setEngine(Math.abs(veh.speed) / veh.spec.max, Math.abs(p.cmd.iy));
    this.voiceT -= rdt;
    let chasing = 0, near = null;
    for (const z of st.zombies) { if (!z.alive) continue; if (z.state === 'chase') { chasing++; if (!near || z.dist < near.dist) near = z; } }
    if (dt > 0 && this.voiceT <= 0) {
      const cands = st.zombies.filter(z => z.alive && z.dist < 26 && (z.state === 'chase' || z.state === 'investigate' || Math.random() < 0.15));
      if (cands.length) { const z = cands[Math.random() * cands.length | 0], { pan, dist } = this.panOf(z.x, z.z); Au.zVoice('growl', pan, dist); }
      this.voiceT = cands.length ? 0.5 + Math.random() * (chasing ? 0.5 : 2.5) : 1;
    }
    if (p.alive && !this.dying && !this.cine) { const hpk = p.hp / CONFIG.player.hp; Au.setHeart(hpk < 0.45 ? 70 + (1 - hpk) * 60 : 56, hpk < 0.45 ? 0.35 + (0.45 - hpk) * 1.4 : (chasing > 2 && near && near.dist < 8 ? 0.25 : 0)); }
    Au.update(rdt);
    // --- Arayüz ---
    if (this.running && !this.cine) {
      this.hud.update(rdt, p, st, this);
      this.hud.set('zc', String(alive)); this.hud.set('zchase', String(chasing));
      this.tags.update(this, st.humans, p, this.camera);
      this.dlgUI.update(rdt); this.menuUI.update();
      if (this.stash.open && !st.vehicles.some(v => v.id === this.stash.vid && Math.hypot(v.x - p.x, v.z - p.z) < v.spec.len / 2 + 2)) this.stash.close();
    } else this.tags.update(this, [], p, this.camera);
    this.bubbles.update(rdt, this, this.camera);
    if (this.running && !this.cine) {
      this.targetT -= rdt; if (this.targetT <= 0) { this.targetT = 0.25; this.target = this.currentTarget(p); }
      this.minimap.update(rdt); this.qmark.update(this, this.target, p, this.camera);
    } else this.qmark.hide();
  }
  stats(dt) {
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT >= 0.5) {
      const fps = Math.round(this.fpsN / this.fpsT); this.fpsT = 0; this.fpsN = 0;
      this.hud.set('fps', String(fps));
      if (fps < 36 && !this.paused && this.running) this.lowT++; else this.lowT = 0;
      if (this.lowT >= 4 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.renderer.setPixelRatio(this.pr); this.onResize(); this.lowT = 0; }
      this.hud.set('dpr', `ÇÖZ ×${this.pr.toFixed(2)}`);
    }
  }
}

/* ===================== 23. BAŞLATMA ===================== */
(function grain() { const c = $('grain'); c.width = c.height = 256; const x = c.getContext('2d'), im = x.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); c.style.width = c.style.height = '200%'; })();

const status = $('load-status');
let game;
try {
  game = new Game(); game.warmup(); window.__game = game;
  status.textContent = 'HAZIR · ' + STORIES.length + ' HAYATTA KALAN · ' + game.state.zombies.length + ' ENFEKTE';
} catch (err) { status.textContent = 'HATA: ' + err.message; console.error(err); throw err; }

if (URLP.has('skip')) {
  $('boot').classList.add('hidden');
  addEventListener('pointerdown', () => { game.audio.init(); game.audio.resume(); game.audio.startWind(); game.audio.setWindLevel(1); game.audio.moans = true; game.audio.startCrackle(); }, { once: true });
  game.startDirect();
} else {
  // platform seçimi: mevcut platformla aynıysa hemen başla; farklıysa o platform ayarlarıyla sayfayı yeniden yükle
  const cur = PLATFORM, rec = AUTO_MOBILE ? 'mobile' : 'pc', chosenBefore = URLP.has('platform');
  for (const b of document.querySelectorAll('#boot .pbtn')) { const pp = b.dataset.p; b.classList.toggle('sel', chosenBefore ? pp === cur : pp === rec); b.classList.toggle('cur', chosenBefore && pp === cur); }
  const go = () => {
    game.audio.init(); game.audio.resume(); game.audio.uiClick();
    if (IS_MOBILE) { try { const de = document.documentElement, rf = de.requestFullscreen || de.webkitRequestFullscreen; if (rf) { const pr = rf.call(de, { navigationUI: 'hide' }); if (pr && pr.then) pr.then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }).catch(() => { }); } } catch (e) { } }
    $('boot').classList.add('hidden');
    game.startCine();
  };
  document.querySelectorAll('#boot .pbtn').forEach(b => b.onclick = () => {
    const pp = b.dataset.p; try { localStorage.setItem('sd_platform', pp); } catch (e) { }
    if (pp === cur) return go();
    const u = new URL(location.href); u.searchParams.set('platform', pp); location.replace(u.href);
  });
}
</script>
</body>
</html>
