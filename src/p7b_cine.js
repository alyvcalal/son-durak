
/* ===================== 20. POST-PROCESS (filmik derecelendirme · vinyet · gren · lens) ===================== */
const GradeShader = { // ekran uzayında filmik derecelendirme: S-eğrisi, ayrık tonlama, kromatik sapma, keskinleştirme, gren, vinyet
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDesat: { value: 0 }, uVig: { value: 1 }, uCold: { value: 1 }, uDusk: { value: 0 }, uRes: { value: new THREE.Vector2(1280, 720) }, uCA: { value: 1 }, uSharp: { value: 0.35 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uDesat, uVig, uCold, uDusk, uCA, uSharp; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec2 ca = d * r2 * 0.012 * uCA;                                                         // kenarlarda lens renk sapması
      vec3 col = vec3(texture2D(tDiffuse, vUv + ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - ca).b);
      vec2 px = 1.0 / uRes;                                                                     // hafif keskinleştirme (unsharp)
      vec3 bl = (texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb) * 0.25;
      col += (col - bl) * uSharp;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 sh = mix(vec3(0.9, 1.0, 1.07), vec3(1.0), 1.0 - uCold * 0.8);                      // gölgeler: soğuk camgöbeği
      vec3 hi = vec3(1.05, 1.0, 0.93);                                                          // ışıklar: sıcak
      col *= mix(sh, hi, smoothstep(0.15, 0.85, l));
      col = mix(col, col * vec3(1.08, 0.98, 0.9), uDusk * 0.5);
      col = mix(col, vec3(l), 0.14 + 0.08 * uCold + uDesat * 0.85);                            // kasvetli, gerçekçi doygunluk
      vec3 sc = col * col * (3.0 - 2.0 * col); col = mix(col, sc, 0.32);                       // filmik S-eğrisi kontrast
      col = col * 0.965 + vec3(0.016, 0.019, 0.024);                                            // hafif kaldırılmış siyahlar (film tabanı)
      float v = smoothstep(0.95, 0.25, length(d * vec2(1.15, 1.0)));
      col *= mix(1.0, v, 0.9 * uVig);
      float g = h(vUv * uRes + fract(uTime * 7.3) * 113.0) - 0.5;                               // ışıklılığa bağlı film greni
      col += g * 0.045 * (0.25 + l * (1.0 - l) * 2.4);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

/* ===================== 21. SİNEMATİK AÇILIŞ (gerçek zamanlı 3D · sivil) ===================== */
// Asker yok, kahraman yok: sıradan bir sivil. TV'de "Evde Kal" yayınları, sirenler, elektrik kesintisi;
// 23 gün sonra, son konservesi de biten adam kapısını açıp dışarı çıkar. ESC / ATLA ile geçilir.
class Cutscene {
  constructor(g, onEnd) {
    this.g = g; this.onEnd = onEnd; this.t = 0; this.done = false; this.fired = new Set();
    this.el = { root: $('cine'), loc: $('cine-loc'), sub: $('sub'), title: $('cine-title'), skip: $('skip-cine') };
    const sp = g.map.spawn, b = g.map.buildings[g.map.bIndex.gul], r = sp.room;
    this.b = b; this.room = r;
    const C = toWorld(b, (r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2); this.C = new THREE.Vector3(C.x, 6, C.z);
    this.tvL = toWorld(b, (r.minX + r.maxX) / 2 + 0.6, r.minZ + 0.4); this.seat = toWorld(b, (r.minX + r.maxX) / 2 + 0.6, (r.minZ + r.maxZ) / 2 + 0.7);
    this.cab = toWorld(b, r.minX + 0.45, (r.minZ + r.maxZ) / 2 + 0.6); this.cabStand = toWorld(b, r.minX + 1.05, (r.minZ + r.maxZ) / 2 + 0.6);
    this.door = sp.door;
    const c = this.C, V = (dx, dy, dz) => [c.x + dx, c.y + dy, c.z + dz];
    const S = (t0, t1, p0, p1, l0, l1, fov = 42) => ({ t0, t1, p0: new THREE.Vector3(...p0), p1: new THREE.Vector3(...p1), l0: new THREE.Vector3(...l0), l1: new THREE.Vector3(...l1), fov });
    this.shots = [
      S(0, 8, [62, 46, 58], [30, 30, 26], [0, 0, -4], [-4, 3, -12], 40),
      S(8, 17, V(3.2, 7.2, 8.2), V(1.6, 5.4, 5.8), V(0.4, 0.9, -0.4), V(0.5, 0.8, -0.6), 44),
      S(17, 22.5, V(1.6, 5.4, 5.8), V(16, 28, 32), V(0.5, 0.8, -0.6), [0, 0, -6], 42),
      S(22.5, 27, V(-2.6, 6, 6.8), V(-2.6, 6, 6.8), V(0, 1, 0.5), V(0, 1, 0.5), 44),
      S(27, 37, V(-2.6, 6, 6.8), V(1.2, 5.1, 5.6), V(-0.6, 1, 0.5), V(0.4, 0.9, -0.6), 44),
      S(37, 44, V(1.2, 5.1, 5.6), V(1.2, 5.1, 5.6), V(0.4, 0.9, -0.6), V(0.4, 0.9, -0.6), 44),
    ];
    this.subs = [
      [0.8, 4.6, 'TV · ULUSAL ACİL DURUM YAYINI', 'Değerli vatandaşlarımız, tüm illerde süresiz sokağa çıkma yasağı ilan edilmiştir.', 'tv'],
      [4.8, 8.4, 'TV · SPİKER', 'Lütfen evlerinizde kalın. Kapılarınızı kimseye açmayın. Isırılan yakınlarınızı ayrı bir odaya alın.', 'tv'],
      [9.0, 12.8, 'TV · SPİKER', 'Yardım ekipleri yolda. Su ve erzak dağıtımı AFAD noktalarından yapılacaktır. Sakin olun.', 'tv'],
      [13.2, 16.6, 'TV · SPİKER', '…tahliye otobüsleri otogardan son seferlerini… çocuklar öncel—', 'tv'],
      [17.8, 21.8, '', 'Önce yayın kesildi. Sonra elektrik. Sonra sokaktaki sesler… ve sessizlik.', 'me'],
      [27.6, 31.6, 'SEN', 'Son konserve dün bitti. Musluktan su akmıyor. Kimse gelmedi. Kimse gelmeyecek.', 'me'],
      [32.0, 36.2, 'SEN', 'Burada ölümü beklemeyeceğim. Kapıyı açıp çıkacağım. Belki… biri hâlâ hayattadır.', 'me'],
    ];
    this.subIdx = -1; this.typed = 0; this.typeAcc = 0; this.viewB = -1; this.viewF = 0; this.cut = false;
    this.el.skip.onclick = () => this.skip();
  }
  start() {
    const g = this.g, A = g.audio, st = g.state, p = st.players.get(g.localId);
    p.hidden = true; st.cine = true; g.cine = this; st.powerOut = false; st.cineClock = -23 * 1440 + 21 * 60 + 40;
    this.el.root.classList.remove('hidden', 'out'); this.el.title.style.opacity = 0; this.el.sub.innerHTML = ''; this.el.loc.style.opacity = 0;
    A.startWind(); A.setWindLevel(0.6); A.startMusic(0.2); A.startBroadcast(); A.setBroadcast(0.3);
    const fade = $('fade'); fade.style.transition = 'opacity 3s ease'; requestAnimationFrame(() => (fade.style.opacity = 0));
    // geçici sahne nesneleri: televizyon (ekran ışığı), boş mutfak dolabı
    const grp = this.grp = new THREE.Group(); g.scene.add(grp);
    const P = new Parts(); P.box(1.0, 0.45, 0.42, 0x4a3a2a, 0, 0.225, 0); P.box(0.9, 0.58, 0.14, 0x151515, 0, 0.75, 0); P.box(0.18, 0.04, 0.12, 0x202020, 0, 0.47, 0);
    const tv = new THREE.Mesh(P.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); tv.position.set(this.tvL.x, 6.03, this.tvL.z); tv.rotation.y = this.b.rot; tv.castShadow = true; grp.add(tv);
    this.screenTex = Tex.textSign(['ULUSAL ACİL DURUM', 'EVDE KALIN · KAPIYI AÇMAYIN'], '#1a3a8a', '#ffffff', 512, 300, 54);
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.48), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.8) }));
    this.screen.position.set(0, 0.75, 0.071); tv.add(this.screen);
    const Q = new Parts(); Q.box(0.5, 1.9, 0.9, 0xb8b0a0, 0, 0.95, 0); Q.box(0.46, 0.03, 0.85, 0x9a9488, 0.02, 0.6, 0); Q.box(0.46, 0.03, 0.85, 0x9a9488, 0.02, 1.2, 0); Q.box(0.04, 1.8, 0.42, 0xcac2b2, 0.42, 0.95, -0.42, 0.9); Q.box(0.06, 0.08, 0.06, 0xb8b8b0, 0.05, 1.21, 0.1);
    const cab = new THREE.Mesh(Q.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); cab.position.set(this.cab.x, 6.03, this.cab.z); cab.rotation.y = this.b.rot; cab.castShadow = true; grp.add(cab);
    g.lampLight.color.set(0x9ab8ff);
    p.x = p.prevX = this.seat.x; p.z = p.prevZ = this.seat.z; p.floor = 2; p.y = 6; p.inside = this.b.id; p.facing = p.prevFacing = this.b.rot + Math.PI;
    p.task = { kind: 'sit', fx: this.tvL.x, fz: this.tvL.z, t: 0, dur: 0 };
  }
  at(t, key, fn) { if (this.t >= t && !this.fired.has(key)) { this.fired.add(key); fn(); } }
  walkPlayer(p, a, b, t0, t1) { // senaryolu yürüme
    const k = clamp((this.t - t0) / (t1 - t0), 0, 1), x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k);
    p.prevX = p.x; p.prevZ = p.z; p.x = x; p.z = z; p.speed = k > 0 && k < 1 ? 1.4 : 0; p.vx = (b.x - a.x) / (t1 - t0); p.vz = (b.z - a.z) / (t1 - t0);
    if (k > 0 && k < 1) { p.prevFacing = p.facing; p.facing = Math.atan2(b.x - a.x, b.z - a.z); }
  }
  update(dt) {
    if (this.done) return;
    this.t += dt; const t = this.t, g = this.g, A = g.audio, cam = g.camera, st = g.state, p = st.players.get(g.localId);
    let sh = this.shots[this.shots.length - 1];
    for (const s of this.shots) if (t >= s.t0 && t < s.t1) { sh = s; break; }
    const k = smooth(0, 1, (t - sh.t0) / (sh.t1 - sh.t0));
    cam.position.lerpVectors(sh.p0, sh.p1, k);
    const look = new THREE.Vector3().lerpVectors(sh.l0, sh.l1, k);
    if (t >= 40) { // son plan: oyun kamerasına süzülerek geç
      const rig = g.rig; rig.focus.set(p.x, p.y + 0.8, p.z); rig.dist = CONFIG.cam.start; rig.yaw = rig.tYaw;
      const pitch = lerp(0.88, 1.08, (rig.dist - CONFIG.cam.min) / (CONFIG.cam.max - CONFIG.cam.min)), h = Math.cos(pitch) * rig.dist;
      const gp = new THREE.Vector3(p.x + Math.sin(rig.yaw) * h, p.y + 0.8 + Math.sin(pitch) * rig.dist, p.z + Math.cos(rig.yaw) * h);
      const kk = smooth(40, 44, t); cam.position.lerp(gp, kk); look.lerp(new THREE.Vector3(p.x, p.y + 0.8, p.z), kk);
    }
    cam.position.x += Math.sin(t * 1.3) * 0.05; cam.position.y += Math.sin(t * 0.9) * 0.04;
    cam.lookAt(look);
    const fov = t >= 40 ? lerp(sh.fov, CONFIG.cam.fov, smooth(40, 44, t)) : sh.fov;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // iç mekân planlarında kat/çatı açılır, X-ray kesit açık
    const inside = (t >= 8 && t < 19) || t >= 22.5; this.viewB = inside ? this.b.id : -1; this.viewF = 2; this.cut = inside;
    // TV ekranı + ışığı
    const tvOn = t < 17, sc = this.screen.material;
    if (tvOn) { const fl = 0.75 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7.1); sc.color.setRGB(1.6 * fl, 1.6 * fl, 1.9 * fl); g.lampLight.position.set(this.tvL.x, 6.9, this.tvL.z); g.lampLight.intensity = inside ? 5.5 * fl : 0; g.lampLight.visible = true; }
    else if (t < 17.8) { const n = Math.random(); sc.color.setRGB(n * 1.2, n * 1.2, n * 1.3); sc.map = null; sc.needsUpdate = true; g.lampLight.intensity = 3 * n; }
    else { sc.color.setRGB(0.02, 0.02, 0.025); g.lampLight.intensity = 0; }
    // olaylar
    this.at(0.3, 'siren', () => A.startSiren(0.45));
    this.at(1.0, 'loc', () => { this.el.loc.innerHTML = `KARANTİNA ALTINDAKİ KASABA<br>23 GÜN ÖNCE · 21:40<br>SOKAĞA ÇIKMA YASAĞI · 3. GÜN`; this.el.loc.style.opacity = 1; });
    this.at(6.8, 'locOff', () => (this.el.loc.style.opacity = 0));
    this.at(3.0, 'shots1', () => A.gunshot('rifle', false, -0.6, 70));
    this.at(3.5, 'shots2', () => A.gunshot('rifle', false, -0.6, 72));
    this.at(6.2, 'shots3', () => A.gunshot('pistol', false, 0.5, 60));
    this.at(8.0, 'tvIn', () => { A.setBroadcast(0.7); g.cineShowPlayer = true; p.hidden = false; A.stopSiren(); });
    this.at(16.9, 'static', () => { A.setBroadcast(1.6); });
    this.at(17.7, 'power', () => { A.stopBroadcast(); A.powerDown(); st.powerOut = true; A.stopMusic(3); });
    this.at(20.0, 'scream', () => A.zVoice('scream', 0.3, 40));
    this.at(22.0, 'fadeOut', () => { const f = $('fade'); f.style.transition = 'opacity 0.8s ease'; f.style.opacity = 1; });
    this.at(22.9, 'days', () => { this.el.title.textContent = '23 GÜN SONRA'; this.el.title.style.color = '#cfd8e3'; this.el.title.style.opacity = 1; A.setWindLevel(1); A.bell();
      st.cineClock = null; p.task = null; p.x = p.prevX = this.cabStand.x; p.z = p.prevZ = this.cabStand.z; p.facing = p.prevFacing = this.b.rot - Math.PI / 2; });
    this.at(25.6, 'daysOff', () => (this.el.title.style.opacity = 0));
    this.at(26.4, 'fadeIn', () => { const f = $('fade'); f.style.transition = 'opacity 1.6s ease'; f.style.opacity = 0;
      this.el.loc.innerHTML = `GÜL APARTMANI · KAT 3<br>GÜN 1 · ${fmtTime(st.clock())}<br>${st.temperature().toFixed(0).replace('-', '−')}°C · ELEKTRİK YOK · SU YOK`; this.el.loc.style.opacity = 1; });
    this.at(28.6, 'cabinet', () => { A.doorCreak(); });
    this.at(31.0, 'loc2Off', () => (this.el.loc.style.opacity = 0));
    this.at(33.4, 'walk', () => A.footstep('floor', 0.4));
    if (t >= 33.4 && t < 36.6) this.walkPlayer(p, this.cabStand, this.door, 33.4, 36.6);
    else { p.prevX = p.x; p.prevZ = p.z; p.speed = 0; }
    this.at(35.0, 'steps', () => A.footstep('floor', 0.4));
    this.at(36.6, 'door', () => { A.doorCreak(); A.setWindLevel(1.2); });
    this.at(37.6, 'title', () => { this.el.title.textContent = 'SON DURAK'; this.el.title.style.color = ''; this.el.title.style.opacity = 1; A.bell(); A.startMusic(0.16); });
    this.at(42.2, 'titleOff', () => (this.el.title.style.opacity = 0));
    // altyazılar (daktilo)
    let cur = -1; for (let i = 0; i < this.subs.length; i++) if (t >= this.subs[i][0] && t < this.subs[i][1]) cur = i;
    if (cur !== this.subIdx) {
      this.subIdx = cur; this.typed = 0; this.typeAcc = 0;
      if (cur >= 0) { const s = this.subs[cur]; if (s[4] === 'tv') A.announcer(Math.min(18, s[3].length / 7 | 0), 0.95); else A.voice(0.8, 6); }
      else this.el.sub.innerHTML = '';
    }
    if (cur >= 0) {
      const s = this.subs[cur]; this.typeAcc += dt * 46; const n = Math.min(s[3].length, Math.floor(this.typeAcc));
      if (n !== this.typed) { this.typed = n; this.el.sub.innerHTML = (s[2] ? `<span class="who">${s[2]}</span>` : '') + `<i style="font-style:${s[4] === 'me' ? 'italic' : 'normal'}">${s[3].slice(0, n)}</i>`; }
    }
    if (t >= 44) this.finish();
  }
  skip() { if (this.done) return; this.g.audio.uiClick(); this.finish(true); }
  finish(skipped = false) {
    if (this.done) return; this.done = true;
    const g = this.g, A = g.audio, st = g.state, p = st.players.get(g.localId);
    A.stopSiren(); A.stopBroadcast(); A.stopMusic(6);
    st.powerOut = true; st.cineClock = null; this.viewB = -1; this.cut = false;
    g.lampLight.color.set(0xffb066); g.lampLight.intensity = 0;
    if (this.grp) { g.scene.remove(this.grp); this.grp = null; }
    p.task = null; p.hidden = false; p.x = p.prevX = this.door.x; p.z = p.prevZ = this.door.z; p.floor = 2; p.y = 6; p.inside = this.b.id; p.facing = p.prevFacing = this.b.rot + Math.PI;
    this.el.root.classList.add('out'); this.el.title.style.opacity = 0; this.el.title.style.color = ''; this.el.sub.innerHTML = ''; this.el.loc.style.opacity = 0;
    setTimeout(() => this.el.root.classList.add('hidden'), 1300);
    const f = $('fade'); if (skipped) { f.style.transition = 'none'; f.style.opacity = 1; } requestAnimationFrame(() => { f.style.transition = 'opacity 1.4s ease'; f.style.opacity = 0; });
    this.onEnd();
  }
}
