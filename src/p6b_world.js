
/* ===================== 12. DÜNYA GÖRSELİ ===================== */
const WATER_GLSL_V = `attribute float aEdge; varying float vEdge; varying vec3 vWP;
  #include <fog_pars_vertex>
  void main(){ vEdge = aEdge; vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
  }`;
const WATER_GLSL_F = `uniform float uTime, uNight, uFlashOn, uFlashCos, uFlow; uniform vec3 uSky, uSkyTop, uSunDir, uSunCol, uFlashPos, uFlashDir; uniform vec4 uRip[8]; uniform vec4 uLamps[12];
  varying float vEdge; varying vec3 vWP;
  #include <fog_pars_fragment>
  float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), u.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), u.x), u.y); }
  float wv(vec2 q){ vec2 fl = vec2(0.0, uTime * uFlow); return n2(q*1.7 + fl + uTime*0.15)*0.6 + n2(q*4.3 - fl*1.3 + uTime*0.3)*0.3; }
  void main(){
    vec2 p = vWP.xz; float e = 0.08;
    vec2 g = vec2(wv(p+vec2(e,0.0)) - wv(p-vec2(e,0.0)), wv(p+vec2(0.0,e)) - wv(p-vec2(0.0,e))) / (2.0*e);
    for (int i = 0; i < 8; i++) { vec4 r = uRip[i]; float age = uTime - r.z; if (age < 0.0 || age > 2.2) continue; vec2 d = p - r.xy; float dist = length(d);
      float ring = sin(dist*16.0 - age*10.0) * exp(-age*1.7) * (1.0 - smoothstep(age*1.4, age*1.4+0.35, dist)) * smoothstep(age*1.4-0.6, age*1.4, dist) * r.w; g += normalize(d + 1e-4) * ring * 1.2; }
    vec3 N = normalize(vec3(-g.x*0.22, 1.0, -g.y*0.22));
    vec3 V = normalize(cameraPosition - vWP);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 R = reflect(-V, N);
    vec3 sky = mix(uSky, uSkyTop, clamp(R.y, 0.0, 1.0));
    vec3 base = vec3(0.03,0.045,0.055) + vec3(0.035,0.04,0.03) * n2(p*2.3 + g*2.5);
    vec3 col = mix(base, sky, clamp(fres*1.6, 0.0, 1.0));
    col += uSunCol * pow(max(dot(R, uSunDir), 0.0), 140.0) * 3.0;
    vec3 L = uFlashPos - vWP; float dl = length(L); L /= dl;
    float cone = smoothstep(uFlashCos, uFlashCos + 0.08, dot(-L, uFlashDir)) * uFlashOn;
    col += vec3(1.0,0.95,0.82) * (pow(max(dot(R, L), 0.0), 70.0) * 5.0 + 0.05) * cone * (1.0 - smoothstep(3.0, 20.0, dl));
    for (int i = 0; i < 12; i++) { vec4 Lm = uLamps[i]; if (Lm.w <= 0.0) continue; vec3 l = Lm.xyz - vWP; float d2 = length(l); l /= d2;
      col += vec3(1.0,0.7,0.4) * pow(max(dot(R, l), 0.0), 45.0) * Lm.w * 3.0 * (1.0 - smoothstep(4.0, 15.0, d2)); }
    float edge = smoothstep(0.78, 1.0, vEdge + (n2(p*6.0) - 0.5) * 0.25);
    float foam = smoothstep(0.62, 0.8, vEdge) * (1.0 - edge) * (0.5 + 0.5 * n2(p * 3.0 + uTime * 0.4));
    vec3 ice = mix(uSky * 1.6, vec3(0.7,0.76,0.84), 0.55) * (0.35 + 0.65 * (1.0 - uNight * 0.7));
    col += ice * foam * 0.25;
    col = mix(col, ice, edge);
    gl_FragColor = vec4(col, mix(0.94, 1.0, edge));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
class WorldView {
  constructor(scene, map) {
    this.scene = scene; this.map = map; this.heightAt = makeHeightFn(map);
    this.buildings = []; this.lamps = []; this.litWindows = [];
    const snowC = Tex.snow(), con = Tex.concrete(), wood = Tex.wood();
    this.snowCanvas = snowC; this.con = con; this.woodTex = wood;
    this.tx = {
      snow: Tex.tex(snowC, 48, 48), snowN: Tex.normalFrom(Tex.snowHeight(), 2.2, 48, 48), snowR: Tex.tex(Tex.snowRough(), 48, 48, false),
      con: Tex.tex(con.c), conN: Tex.normalFrom(con.h, 3.5), conR: Tex.tex(Tex.gray(128, 128, '#e8e8e8', (x, w, h) => Tex.noise(x, w, h, 50)), 1, 1, false),
      wood: Tex.tex(wood.c), woodN: Tex.normalFrom(wood.h, 3), plaster: Tex.tex(Tex.plaster()), plasterN: Tex.normalFrom(Tex.grunge(), 1.2, 3, 3),
      lino: Tex.tex(Tex.linoleum()), grungeN: Tex.normalFrom(Tex.grunge(), 1.4, 2, 2), roof: Tex.tex(Tex.roofTiles(), 2, 1),
    };
    this.mat = {
      ground: new THREE.MeshStandardMaterial({ map: this.tx.snow, normalMap: this.tx.snowN, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: this.tx.snowR, roughness: 1.0, metalness: 0 }),
      vc: patchCut(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05, normalMap: this.tx.grungeN, normalScale: new THREE.Vector2(0.35, 0.35) })),
      tree: patchCut(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), true),
      snow: new THREE.MeshStandardMaterial({ color: SNOW, roughness: 0.85 }),
      ao: new THREE.MeshBasicMaterial({ map: Tex.aoStrip(), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
      blob: new THREE.MeshBasicMaterial({ map: Tex.radial(128, [[0, 'rgba(0,0,0,.65)'], [0.6, 'rgba(0,0,0,.3)'], [1, 'rgba(0,0,0,0)']]), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    };
    this.aoParts = []; this.blobParts = [];
    this.buildGround(); this.buildRoads(); this.buildWater();
    for (const b of map.buildings) this.buildBuilding(b);
    this.buildProps(); this.buildTrees(); this.buildDrifts(); this.buildDecals();
  }
  floorMats(b, house) { // kat başına ayrı (bağımsız şeffaflaşan) materyaller
    const ext = house ? patchCut(new THREE.MeshStandardMaterial({ map: this.tx.wood, normalMap: this.tx.woodN, color: b.color, roughness: 0.9, transparent: true }))
      : patchCut(new THREE.MeshStandardMaterial({ map: this.tx.con, normalMap: this.tx.conN, normalScale: new THREE.Vector2(1, 1), roughnessMap: this.tx.conR, roughness: 0.95, color: b.type === 'hospital' ? 0xb8b6ae : b.type === 'police' ? 0x9aa0a8 : 0xffffff, transparent: true }));
    const int = patchCut(new THREE.MeshStandardMaterial({ map: this.tx.plaster, normalMap: this.tx.plasterN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.9, emissive: 0x8a94a6, emissiveIntensity: 0.16, transparent: true }));
    int.emissiveMap = this.tx.plaster;
    const slab = new THREE.MeshStandardMaterial({ map: this.tx.lino, roughness: 0.75, emissive: 0x8a94a6, emissiveIntensity: 0.32, transparent: true }); slab.emissiveMap = this.tx.lino;
    const vc = patchCut(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05, transparent: true, normalMap: this.tx.grungeN, normalScale: new THREE.Vector2(0.35, 0.35) }));
    return { ext, int, slab, vc };
  }
  buildGround() {
    const S = this.map.size, seg = CONFIG.groundSeg, g = new THREE.PlaneGeometry(S, S, seg, seg); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, this.heightAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.mat.ground); m.receiveShadow = true; this.scene.add(m);
  }
  buildRoads() {
    const base = Tex.road(), nrm = Tex.roadHeight();
    this.map.roads.forEach((r, i) => {
      const long = Math.max(r.w, r.d), short = Math.min(r.w, r.d);
      const g = new THREE.PlaneGeometry(long, short); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: Tex.tex(base, long / 10, 1), normalMap: Tex.normalFrom(nrm, 2.5, long / 10, 1), roughness: 0.78 }));
      m.position.set(r.x, 0.02 + i * 0.006, r.z); if (r.d > r.w) m.rotation.y = Math.PI / 2;
      m.receiveShadow = true; this.scene.add(m);
    });
    const tm = new THREE.MeshStandardMaterial({ map: Tex.tracks(), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 });
    for (const t of this.map.tracks) { const m = new THREE.Mesh(ribbonGeo(t, 1.9, this.heightAt), tm); m.receiveShadow = true; this.scene.add(m); }
    // yol çizgisi üstüne boyalı yazılar
    const roadTxt = (txt, x, z, ry) => { const g = new THREE.PlaneGeometry(5, 1.25); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: Tex.graffiti(txt, '#e8e2c8'), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, 0.05, z); m.rotation.y = ry; m.receiveShadow = true; this.scene.add(m); };
    roadTxt('YARDIM', 3, 4.6, 0); roadTxt('GÜNEY →', -22, 1.2, 0); roadTxt('SOS', 44, -14, Math.PI / 2);
  }
  buildWater() { // dere + birikintiler: Fresnel yansıma, dalgacık, halka, buzlu kenar
    const lampV = Array.from({ length: 12 }, () => new THREE.Vector4(0, -100, 0, 0)), rip = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0));
    this.wu = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uNight: { value: 1 }, uFlashOn: { value: 0 }, uFlashCos: { value: Math.cos(CONFIG.flash.angle) }, uFlow: { value: 0 },
      uSky: { value: new THREE.Color(0x0c1017) }, uSkyTop: { value: new THREE.Color(0x1a2230) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0x8090b0) },
      uFlashPos: { value: new THREE.Vector3() }, uFlashDir: { value: new THREE.Vector3(0, 0, 1) }, uRip: { value: rip }, uLamps: { value: lampV },
    }]);
    this.wu.uRip.value = rip; this.wu.uLamps.value = lampV; this.ripples = rip; this.ripI = 0; this.waterLamps = lampV;
    const mk = (flow) => { const u = { ...this.wu, uFlow: { value: flow } }; const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: WATER_GLSL_V, fragmentShader: WATER_GLSL_F, fog: true, transparent: true }); return m; };
    this.waterMats = [mk(0.6), mk(0)];
    // dere: yol menfezinde kesilir
    for (const [z0, z1] of [[-74, -1.6], [7.6, 74]]) {
      const pts = []; for (let z = z0; z <= z1 + 0.01; z += 3) pts.push([streamX(z), z]);
      const g = ribbonGeo(pts, STREAM_HW * 2 + 0.6, () => 0, 0.035, 6);
      const m = new THREE.Mesh(g, this.waterMats[0]); m.receiveShadow = false; this.scene.add(m);
    }
    for (const p of this.map.puddles) {
      const N = 28, pos = [p.x, 0.04, p.z], edge = [0], idx = [], rr = mulberry32(p.seed * 1000 | 0);
      const rad = Array.from({ length: N }, () => 0.75 + rr() * 0.4);
      for (let ring = 1; ring <= 2; ring++) for (let i = 0; i < N; i++) { const a = i / N * TAU, r = p.r * rad[i] * (ring === 1 ? 0.6 : 1); pos.push(p.x + Math.cos(a) * r, 0.04, p.z + Math.sin(a) * r); edge.push(ring === 1 ? 0.55 : 1); }
      for (let i = 0; i < N; i++) { const a = 1 + i, b = 1 + (i + 1) % N; idx.push(0, b, a); const c = 1 + N + i, d = 1 + N + (i + 1) % N; idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setIndex(idx); g.computeVertexNormals();
      this.scene.add(new THREE.Mesh(g, this.waterMats[1]));
    }
  }
  ripple(x, z, t, s = 1) { this.ripples[this.ripI].set(x, z, t, s); this.ripI = (this.ripI + 1) % 8; }
  buildBuilding(b) {
    const rng = mulberry32(this.map.seed + b.id * 101), house = b.type === 'house', FH = 3;
    const grp = new THREE.Group(); grp.position.set(b.x, 0, b.z); grp.rotation.y = b.rot; this.scene.add(grp);
    const addMesh = (geo, mat, parent, cast = true) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
    const floors = [];
    for (let f = 0; f < b.F; f++) {
      const fg = new THREE.Group(); grp.add(fg);
      const mats = this.floorMats(b, house), fadeList = [mats.ext, mats.int, mats.slab, mats.vc];
      const ext = [], int = [];
      for (const s of b.segments) { if (s.fl !== f) continue; const g = new THREE.BoxGeometry(s.w, s.y1 - s.y0, s.d); g.translate(s.x, (s.y0 + s.y1) / 2, s.z); boxWorldUV(g, 1 / 3); (s.kind === 'int' ? int : ext).push(g); }
      addMesh(ext.length ? mergeGeometries(ext) : null, mats.ext, fg);
      addMesh(int.length ? mergeGeometries(int) : null, mats.int, fg);
      if (f === 0) { const g = new THREE.PlaneGeometry(b.L - 0.1, b.D - 0.1); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * b.L / 3, uv.getY(i) * b.D / 3); const m = addMesh(g, mats.slab, fg, false); m.position.y = 0.035; }
      const sl = b.slabs.filter(s => s.fl === f).map(s => { const g = new THREE.BoxGeometry(s.w, 0.24, s.d); g.translate(s.x, f * FH - 0.12 + 0.03, s.z); boxWorldUV(g, 1 / 3); return g; });
      if (sl.length) addMesh(mergeGeometries(sl), mats.slab, fg);
      // detaylar: mobilya, merdiven, korkuluk, pencere tahtaları, balkon
      const P = new Parts();
      for (const p of b.props) if (p.fl === f) { P.setFrame(p.x, f * FH, p.z, p.rot); this.furniture(P, p, rng); }
      P.frame = null;
      for (const s of b.stairs) if (s.f0 === f) {
        const n = 14, run = (s.x1 - s.x0) / n, wz = s.maxZ - s.minZ, cz = (s.minZ + s.maxZ) / 2;
        for (let i = 0; i < n; i++) { const top = (i + 1) / n * FH, x = s.dir > 0 ? s.x0 + run * (i + 0.5) : s.x1 - run * (i + 0.5); P.box(run + 0.01, top, wz, i % 2 ? 0x6e6d68 : 0x77756f, x, f * FH + top / 2, cz); P.box(run * 0.92, 0.03, wz, 0x4a4844, x, f * FH + top + 0.015, cz); }
      }
      for (const r of b.rails) if (r.fl === f) { const w = r.maxX - r.minX, d = r.maxZ - r.minZ; P.box(Math.max(w, 0.05), 0.06, Math.max(d, 0.05), 0x3a3d40, (r.minX + r.maxX) / 2, f * FH + 1.0, (r.minZ + r.maxZ) / 2); const L = Math.max(w, d), nn = Math.max(2, Math.round(L / 0.5)); for (let i = 0; i <= nn; i++) { const t = i / nn; P.box(0.04, 1.0, 0.04, 0x3a3d40, w > d ? r.minX + w * t : (r.minX + r.maxX) / 2, f * FH + 0.5, w > d ? (r.minZ + r.maxZ) / 2 : r.minZ + d * t); } }
      for (const w of b.windows) {
        if (w.fl !== f) continue;
        const roll = rng(), sx = w.axis === 'x';
        if (roll < (house ? 0.12 : 0.26)) for (let i = 0; i < 3; i++) {
          const y = f * FH + w.sill + (w.top - w.sill) * (0.2 + i * 0.3), tilt = (rng() - 0.5) * 0.35;
          if (sx) P.box(w.w + 0.25, 0.17, 0.04, 0x4a3a28, w.x, y, w.z + w.out * 0.17, 0, 0, tilt); else P.box(0.04, 0.17, w.w + 0.25, 0x4a3a28, w.x + w.out * 0.17, y, w.z, 0, tilt, 0);
        }
        if (house) { const o = w.out * 0.14; P.box(sx ? w.w + 0.2 : 0.05, 0.08, sx ? 0.05 : w.w + 0.2, 0xdedbd2, sx ? w.x : w.x + o, f * FH + w.top + 0.04, sx ? w.z + o : w.z); P.box(sx ? w.w + 0.3 : 0.12, 0.06, sx ? 0.12 : w.w + 0.3, SNOW, sx ? w.x : w.x + o, f * FH + w.sill + 0.03, sx ? w.z + o : w.z); }
        else { const o = w.out * 0.2; P.box(sx ? w.w + 0.1 : 0.14, 0.05, sx ? 0.14 : w.w + 0.1, SNOW, sx ? w.x : w.x + o, f * FH + w.sill + 0.02, sx ? w.z + o : w.z); }
        if (!house && f >= 1 && sx && rng() < 0.22) { // apartman balkonu
          const o = w.out, by = f * FH;
          P.box(w.w + 0.6, 0.14, 1.0, 0x6e6d68, w.x, by + 0.07, w.z + o * 0.62); P.box(w.w + 0.6, 0.9, 0.06, 0x5c5b56, w.x, by + 0.55, w.z + o * 1.09);
          for (const sd of [-1, 1]) P.box(0.06, 0.9, 1.0, 0x5c5b56, w.x + sd * (w.w / 2 + 0.27), by + 0.55, w.z + o * 0.62);
          P.box(w.w + 0.6, 0.05, 0.1, SNOW, w.x, by + 1.02, w.z + o * 1.09); P.box(w.w + 0.5, 0.05, 0.9, SNOW, w.x, by + 0.17, w.z + o * 0.62);
        }
        const litP = f >= 1 ? 0.12 : house ? 0.25 : 0.04;
        if (rng() < litP || (b.lit && f === 0 && w === b.windows[0])) {
          const gl = new THREE.Mesh(new THREE.PlaneGeometry(w.w * 0.92, (w.top - w.sill) * 0.92), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.55, 0.22).multiplyScalar(2.2), toneMapped: false, transparent: true }));
          gl.position.set(w.x - (sx ? 0 : w.out * 0.06), f * FH + (w.sill + w.top) / 2, w.z - (sx ? w.out * 0.06 : 0)); gl.rotation.y = sx ? (w.out < 0 ? Math.PI : 0) : w.out * Math.PI / 2; fg.add(gl);
          this.litWindows.push({ mesh: gl, phase: rng() * 100, bid: b.id }); fadeList.push(gl.material);
        }
      }
      if (f === 0) {
        if (!house && b.type !== 'shop' && b.type !== 'garage') { P.box(2.7, 0.14, 1.5, 0x77756f, b.frontDoor, 2.55, b.hz + 0.75); P.box(2.6, 0.08, 1.4, SNOW, b.frontDoor, 2.66, b.hz + 0.75); this.lamps.push({ local: [b.frontDoor, 2.42, b.hz + 0.9], grp, small: true, flicker: rng() < 0.5 }); }
        if (house) { P.box(1.6, 0.3, 1.0, 0x5a4a3a, b.frontDoor, 0.15, b.hz + 0.6); P.box(1.5, 0.05, 0.9, SNOW, b.frontDoor, 0.32, b.hz + 0.6); }
      }
      addMesh(P.build(), mats.vc, fg);
      floors.push({ grp: fg, mats: fadeList, opacity: 1 });
    }
    // Tabelalar ve grafitiler (zemin kat)
    const plane = (w, h, mat, x, y, z, ry = 0, f = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; floors[f].grp.add(m); floors[f].mats.push(mat); return m; };
    // Türkçe duvar yazıları, afişler ve tabelalar
    const gCols = b.roomCols ? b.roomCols.slice(0, -1).map((c, i) => (c + b.roomCols[i + 1]) / 2) : [-b.hx + 1.5, b.hx - 1.5];
    const nG = house ? 1 : 2;
    for (let k = 0; k < Math.min(nG, gCols.length); k++) { const [t, c] = GRAFFITI_TR[(b.id * 3 + k * 5) % GRAFFITI_TR.length]; plane(2.6, 1.3, new THREE.MeshStandardMaterial({ map: Tex.graffiti(t, c), transparent: true, depthWrite: false, roughness: 0.9 }), gCols[(k * 2 + 1) % gCols.length], 1.45, b.hz + 0.012); }
    const [t2, c2] = GRAFFITI_TR[(b.id * 7 + 3) % GRAFFITI_TR.length]; plane(2.6, 1.3, new THREE.MeshStandardMaterial({ map: Tex.graffiti(t2, c2), transparent: true, depthWrite: false, roughness: 0.9 }), 0, 1.5, -b.hz - 0.012, Math.PI);
    if (!house || b.id % 2) plane(0.62, 0.82, new THREE.MeshStandardMaterial({ map: Tex.poster(POSTERS[b.id % POSTERS.length]), transparent: true, roughness: 0.85 }), b.frontDoor + 1.7, 1.55, b.hz + 0.014);
    const sMat = (tex, em = 0) => new THREE.MeshStandardMaterial({ map: tex, emissive: em ? 0xffffff : 0, emissiveMap: em ? tex : null, emissiveIntensity: em, roughness: 0.6, transparent: true });
    if (b.type === 'hospital') { plane(1.4, 1.4, sMat(Tex.redCrescent(), 0.2), 0, (b.F - 1) * 3 + 1.6, b.hz + 0.02, 0, b.F - 1); plane(5, 0.8, sMat(Tex.textSign([b.name, 'ACİL · 112'], '#e8e6e0', '#b8201a', 512, 128, 44)), b.frontDoor, 2.85, b.hz + 0.02); }
    else if (b.type === 'police') plane(4.6, 0.9, sMat(Tex.textSign(['POLİS', b.name], '#1d3a6a', '#e8eef5', 512, 128, 56), 0.15), b.frontDoor, 2.85, b.hz + 0.02);
    else if (b.type === 'school') { plane(5.4, 0.9, sMat(Tex.textSign(['T.C.', b.name], '#1d2a4a', '#e8eef5', 512, 128, 40), 0.1), b.frontDoor, 2.85, b.hz + 0.02); }
    else if (b.type === 'shop') {
      if (b.loot === 'pharmacy') { plane(4.6, 0.95, sMat(Tex.textSign(['ECZANE', b.name], '#b8201a', '#ffffff', 512, 128, 60), 0.35), 0, 3.6, b.hz + 0.18); plane(0.9, 0.9, sMat(Tex.textSign(['E'], '#b8201a', '#ffffff', 128, 128, 96), 0.5), b.hx - 0.8, 2.6, b.hz + 0.3); }
      else plane(5.6, 0.95, sMat(Tex.textSign([b.name, b.sub || 'GIDA · ŞARKÜTERİ · TÜP SU'], b.key === 'cami' ? '#2a5a3a' : '#f2efe6', b.key === 'cami' ? '#f2efe6' : '#c7473a', 512, 128, 50), 0.3), 0, 3.6, b.hz + 0.18);
    }
    else if (b.type === 'garage') plane(5.2, 0.8, sMat(Tex.textSign([b.name, b.sub || 'TAMİR · BAKIM · KAYNAK'], '#2a2a2a', '#e0b040', 512, 128, 40), 0.15), -1.5, 3.3, b.hz + 0.03);
    else if (b.type === 'panel') plane(1.9, 0.42, sMat(Tex.textSign([b.name], '#1d3a8a', '#ffffff', 512, 112, 54), 0.2), b.frontDoor, 2.42, b.hz + 0.02);
    else if (house) plane(1.5, 0.36, sMat(Tex.textSign([b.name], '#efe8d6', '#2a2a2a', 512, 120, 46)), b.frontDoor + 1.1, 2.1, b.hz + 0.02);
    if (b.type === 'school') { const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 7, 6), new THREE.MeshStandardMaterial({ color: 0xc8c8c4, metalness: 0.6, roughness: 0.4 })); const fw = toWorld(b, b.frontDoor + 4, b.hz + 2.5); fp.position.set(fw.x, 3.5, fw.z); fp.castShadow = true; this.scene.add(fp);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0, 8, 1), new THREE.MeshStandardMaterial({ map: Tex.flagTR(), side: THREE.DoubleSide, roughness: 0.8 })); fl.position.set(fw.x + 0.78, 6.3, fw.z); fl.castShadow = true; this.scene.add(fl); this.flag = fl; }
    // AO şeritleri
    const aoS = (len, x, z, ry) => { const g = new THREE.PlaneGeometry(len, 1.5); g.rotateX(-Math.PI / 2); g.translate(0, 0.05, 0.75); g.rotateY(ry); g.translate(x, 0, z); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(b.x, 0, b.z), new THREE.Quaternion().setFromAxisAngle(UP, b.rot), _s1)); this.aoParts.push(g); };
    aoS(b.L + 1.5, 0, b.hz, 0); aoS(b.L + 1.5, 0, -b.hz, Math.PI); aoS(b.D, b.hx, 0, Math.PI / 2); aoS(b.D, -b.hx, 0, -Math.PI / 2);
    // Çatı
    const roof = new THREE.Group(); grp.add(roof); const rMats = [], top = b.F * 3, R = new Parts();
    if (house) {
      const g = new THREE.BoxGeometry(b.L + 0.7, 2.0, b.D + 0.9), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setZ(i, p.getZ(i) * 0.03);
      g.computeVertexNormals();
      const roofM = new THREE.MeshStandardMaterial({ map: this.tx.roof, roughness: 0.8, transparent: true, normalMap: this.tx.grungeN });
      const gable = new THREE.MeshStandardMaterial({ map: this.tx.wood, normalMap: this.tx.woodN, color: new THREE.Color(b.color).multiplyScalar(0.8), roughness: 0.9, transparent: true });
      const ceil = new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.95, transparent: true });
      rMats.push(roofM, gable, ceil);
      const rm = new THREE.Mesh(g, [gable, gable, roofM, ceil, roofM, roofM]); rm.position.y = top + 1.0; rm.receiveShadow = true; rm.castShadow = true; roof.add(rm);
      R.box(0.55, 1.4, 0.55, 0x6a3a2a, b.hx * 0.45, top + 1.2, -0.6); R.box(0.65, 0.12, 0.65, SNOW, b.hx * 0.45, top + 1.92, -0.6);
    } else {
      const roofM = new THREE.MeshStandardMaterial({ map: Tex.tex(this.snowCanvas, b.L / 5, b.D / 5), roughness: 0.85, transparent: true, normalMap: this.tx.grungeN });
      const sideM = new THREE.MeshStandardMaterial({ map: this.tx.con, normalMap: this.tx.conN, roughness: 0.95, transparent: true });
      rMats.push(roofM, sideM);
      const rb = new THREE.Mesh(new THREE.BoxGeometry(b.L + 0.1, 0.32, b.D + 0.1), [sideM, sideM, roofM, sideM, sideM, sideM]); rb.position.y = top + 0.16; rb.castShadow = true; rb.receiveShadow = true; roof.add(rb);
      const t2 = top + 0.32;
      if (b.F > 1) {
        R.box(b.L, 0.5, 0.25, 0x75746e, 0, t2 + 0.25, b.hz - 0.125); R.box(b.L, 0.5, 0.25, 0x75746e, 0, t2 + 0.25, -b.hz + 0.125);
        R.box(0.25, 0.5, b.D, 0x75746e, b.hx - 0.125, t2 + 0.25, 0); R.box(0.25, 0.5, b.D, 0x75746e, -b.hx + 0.125, t2 + 0.25, 0);
        R.box(b.L, 0.06, 0.27, SNOW, 0, t2 + 0.53, b.hz - 0.125); R.box(b.L, 0.06, 0.27, SNOW, 0, t2 + 0.53, -b.hz + 0.125);
        R.box(3, 2.2, 2.6, 0x6e6d68, -b.hx * 0.35, t2 + 1.1, -0.8); R.box(3.1, 0.12, 2.7, SNOW, -b.hx * 0.35, t2 + 2.26, -0.8);
        for (let i = 0; i < 6; i++) { const x = (rng() - 0.5) * b.L * 0.8, z = (rng() - 0.5) * b.D * 0.6; R.box(0.7, 0.6, 0.7, 0x5f5e5a, x, t2 + 0.3, z); R.box(0.75, 0.06, 0.75, SNOW, x, t2 + 0.63, z); }
        R.cyl(0.03, 0.03, 4, 0x333333, b.hx * 0.6, t2 + 2, 1.5); R.box(1.2, 0.04, 0.04, 0x333333, b.hx * 0.6, t2 + 3.4, 1.5);
      } else R.box(b.L + 0.2, 0.4, 0.2, 0x5f5e5a, 0, t2 + 0.2, b.hz);
    }
    const rvc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, transparent: true }); rMats.push(rvc);
    const rmesh = new THREE.Mesh(R.build(), rvc); rmesh.castShadow = true; rmesh.receiveShadow = true; roof.add(rmesh);
    grp.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(grp); box.min.y = 3;
    this.buildings.push({ b, floors, roof: { grp: roof, mats: rMats, opacity: 1 }, box, phase: rng() * 100 });
  }
  furniture(P, p, rng) {
    const { w, d, h } = p;
    switch (p.type) {
      case 'crate': P.box(w, h, d, 0x6b5233, 0, h / 2, 0); P.box(w + 0.01, 0.06, d + 0.01, 0x4e3c25, 0, h * 0.3, 0); P.box(w + 0.01, 0.06, d + 0.01, 0x4e3c25, 0, h * 0.75, 0); break;
      case 'table': case 'desk': P.box(w, 0.06, d, p.type === 'desk' ? 0x5a5040 : 0x4a3a2a, 0, h - 0.03, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(0.06, h - 0.06, 0.06, 0x3a2c1f, sx * (w / 2 - 0.06), (h - 0.06) / 2, sz * (d / 2 - 0.06)); if (p.type === 'desk') { P.box(w * 0.35, h * 0.8, d * 0.95, 0x4a4234, w * 0.3, h * 0.42, 0); P.box(0.3, 0.02, 0.22, 0xdedbd0, -0.2, h + 0.01, 0.1, rng()); } break;
      case 'bed': case 'hbed': P.box(w, 0.25, d, p.type === 'hbed' ? 0xb8bcc0 : 0x50555a, 0, 0.3, 0); P.box(w - 0.1, 0.15, d - 0.1, p.type === 'hbed' ? 0xd8dadc : 0x7a7364, 0, 0.5, 0); P.box(0.35, 0.1, 0.6, 0x9a9280, w / 2 - 0.3, 0.62, 0); P.box(w * 0.5, 0.05, d - 0.05, p.type === 'hbed' ? 0x7a9aaa : 0x5a3030, -w * 0.15, 0.6, 0); if (p.type === 'hbed') { P.box(0.05, 0.6, d, 0xa0a4a8, w / 2, 0.6, 0); P.cyl(0.02, 0.02, 1.6, 0x9a9ea2, -w / 2 + 0.1, 0.8, d / 2); } break;
      case 'cabinet': case 'locker': P.box(w, h, d, p.type === 'locker' ? 0x4a5a6a : 0x5b5f55, 0, h / 2, 0); P.box(0.02, h - 0.15, d + 0.01, 0x2a2c28, 0, h / 2, 0); P.box(0.04, 0.12, 0.04, 0xaaaaaa, 0.06, h * 0.55, d / 2 + 0.02); if (p.type === 'locker') for (let i = 0; i < 3; i++) P.box(w * 0.3, 0.02, 0.01, 0x2a3440, 0, h * (0.7 + i * 0.05), d / 2 + 0.01); break;
      case 'armory': P.box(w, h, d, 0x3a3e40, 0, h / 2, 0); P.box(w + 0.02, h * 0.95, 0.03, 0x2a2c2e, 0, h / 2, d / 2 * 0.0); P.box(0.06, 0.25, 0.08, 0xb0a070, w / 2 + 0.02, h * 0.5, 0.3); break;
      case 'stove': P.box(w, h, d, 0xc9c2b0, 0, h / 2, 0); P.box(w * 0.5, 0.3, 0.02, 0x2a2420, 0, 0.45, d / 2 + 0.01); P.cyl(0.08, 0.08, 1.9, 0x3a3a3a, 0, h + 0.95, -0.2); break;
      case 'sofa': P.box(w, 0.4, d, 0x5a3a3a, 0, 0.2, 0); P.box(w, 0.5, 0.2, 0x5a3a3a, 0, 0.55, -d / 2 + 0.1); for (const sx of [-1, 1]) P.box(0.18, 0.55, d, 0x4a3030, sx * (w / 2 - 0.09), 0.3, 0); break;
      case 'shelf':
        for (const sx of [-1, 1]) P.box(0.05, h, d, 0x50504a, sx * (w / 2 - 0.03), h / 2, 0);
        for (let i = 0; i < 4; i++) { const y = 0.1 + i * (h - 0.15) / 3; P.box(w, 0.04, d, 0x5c5c55, 0, y, 0); for (let k = 0; k < 5; k++) if (rng() < 0.45) P.box(0.12, 0.18, 0.12, [0x8a3b2a, 0x3b5a7a, 0xb8a040, 0x6a6a6a][k % 4], (rng() - 0.5) * (w - 0.3), y + 0.11, (rng() - 0.5) * (d - 0.15)); }
        break;
      case 'counter': P.box(w, h, d, 0x5a4a3a, 0, h / 2, 0); P.box(w + 0.1, 0.05, d + 0.1, 0x8a7a66, 0, h + 0.02, 0); break;
      case 'bookcase': // kitaplık: renkli kitap sırtları
        P.box(w, h, 0.04, 0x4a3426, 0, h / 2, -d / 2 + 0.02); for (const sx of [-1, 1]) P.box(0.05, h, d, 0x5a4030, sx * (w / 2 - 0.025), h / 2, 0);
        for (let i = 0; i < 5; i++) { const y = 0.04 + i * (h - 0.08) / 4; P.box(w, 0.035, d, 0x5a4030, 0, y, 0); if (i < 4) { let x = -w / 2 + 0.07; while (x < w / 2 - 0.1) { const bw = 0.03 + rng() * 0.04, bh = 0.18 + rng() * 0.12; if (rng() < 0.85) P.box(bw, bh, d * 0.75, [0x8a2a22, 0x2a4a7a, 0x3a5a3a, 0xc8b070, 0x5a3a5a, 0xd8d0c0, 0x7a5a2a][Math.floor(rng() * 7)], x + bw / 2, y + 0.02 + bh / 2, 0.02, 0, 0, rng() < 0.1 ? 0.3 : 0); x += bw + 0.005; } } }
        break;
      default: for (let i = 0; i < 6; i++) { const s = 0.15 + rng() * 0.35; P.box(s * 1.6, s * 0.6, s, rng() < 0.5 ? 0x6e6d68 : 0x4a3a28, (rng() - .5) * w * 0.8, s * 0.3, (rng() - .5) * d * 0.8, rng() * 3, rng() * .5, rng() * .5); }
        P.box(0.3, 0.005, 0.22, 0xdedbd0, (rng() - .5) * w, 0.04, (rng() - .5) * d, rng() * 3);
    }
  }
  blob(x, z, w, d, rot) { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.rotateY(rot); g.translate(x, 0.045, z); this.blobParts.push(g); }
  buildProps() {
    const P = new Parts(), fence = [], rng = mulberry32(this.map.seed + 7), poles = [[], []];
    const fenceMat = new THREE.MeshStandardMaterial({ map: Tex.chainlink(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
    this.xbarrelMeshes = [];
    for (const p of this.map.props) {
      P.setFrame(p.x, 0, p.z, p.rot);
      switch (p.type) {
        case 'car': this.car(P, p.color, rng, p.burnt); this.blob(p.x, p.z, 5.0, 2.6, p.rot); break;
        case 'bus':
          P.box(10.4, 2.3, 2.5, 0xb59a46, 0, 1.55, 0); P.box(10.2, 0.85, 2.54, 0x161a20, 0, 2.05, 0); P.box(0.05, 1.0, 2.2, 0x161a20, 5.2, 1.95, 0);
          P.box(10.42, 0.18, 2.52, 0x7a2a20, 0, 1.2, 0); P.box(10.1, 0.16, 2.3, SNOW, 0, 2.78, 0);
          for (const x of [-3.6, 3.4]) for (const z of [-1.15, 1.15]) P.cyl(0.5, 0.5, 0.32, 0x151515, x, 0.5, z, Math.PI / 2);
          if (p.text) for (const sz of [-1, 1]) { const tm = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.8), new THREE.MeshStandardMaterial({ map: Tex.graffiti(p.text, '#e8e8e8'), transparent: true, depthWrite: false, roughness: 0.9 })); tm.position.set(-0.5, 0.95, sz * 1.27).applyMatrix4(P.frame); tm.rotation.y = p.rot + (sz < 0 ? Math.PI : 0); this.scene.add(tm); }
          this.blob(p.x, p.z, 12, 3.6, p.rot); break;
        case 'barrier': P.taper(2, 0.8, 0.62, 0.35, 0x9a9890, 0, 0.4, 0); P.box(1.9, 0.05, 0.2, SNOW, 0, 0.82, 0); P.box(0.5, 0.25, 0.63, 0x9a3a2a, 0.5, 0.3, 0); this.blob(p.x, p.z, 2.6, 1.2, p.rot); break;
        case 'culvert': P.box(0.6, 0.7, 9, 0x8a8984, 0, 0.35, 0); P.box(0.62, 0.06, 9, SNOW, 0, 0.72, 0); break;
        case 'hedgehog': P.box(1.7, 0.14, 0.14, 0x3a3a38, 0, 0.55, 0, 0, 0, 0.7); P.box(0.14, 0.14, 1.7, 0x3a3a38, 0, 0.55, 0, 0, 0.7, 0); P.box(0.14, 1.6, 0.14, 0x3a3a38, 0, 0.6, 0, 0, 0.4, -0.4); break;
        case 'sandbag': {
          const n = Math.floor(p.len / 0.55);
          for (let r = 0; r < 3; r++) for (let i = 0; i < n - (r % 2); i++) P.sph(0.3, [0x7d7356, 0x6e664c, 0x857b5c][(i + r) % 3], -p.len / 2 + 0.28 + i * 0.55 + (r % 2) * 0.27, 0.12 + r * 0.21, 0, 0.95, 0.38, 0.55, 7);
          P.sph(0.3, SNOW, 0, 0.62, 0, p.len * 1.2, 0.15, 0.6, 8); break;
        }
        case 'fence': {
          P.cyl(0.04, 0.04, 2.3, 0x55595c, -p.len / 2, 1.15, 0); P.cyl(0.04, 0.04, 2.3, 0x55595c, p.len / 2, 1.15, 0); P.box(p.len, 0.04, 0.04, 0x55595c, 0, 2.2, 0);
          const g = new THREE.PlaneGeometry(p.len, 2.1); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * p.len / 1.2, uv.getY(i) * 2.1 / 1.2);
          g.translate(0, 1.1, 0); g.applyMatrix4(P.frame); fence.push(g); break;
        }
        case 'gfence': P.box(p.len, 1.75, 0.04, 0x2f6b5a, 0, 0.9, 0); for (let x = -p.len / 2 + 0.12; x < p.len / 2; x += 0.24) P.box(0.06, 1.75, 0.06, 0x24564a, x, 0.9, 0); P.box(p.len, 0.06, 0.1, SNOW, 0, 1.8, 0); P.cyl(0.04, 0.04, 1.9, 0x2a2a2a, -p.len / 2, 0.95, 0); break;
        case 'sign': {
          P.cyl(0.04, 0.04, 2.2, 0x444444, -1.1, 1.1, 0); P.cyl(0.04, 0.04, 2.2, 0x444444, 1.1, 1.1, 0);
          const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ map: Tex.sign(p.text || 0), roughness: 0.7, side: THREE.DoubleSide }));
          s.position.set(p.x, 1.55, p.z + 0.05); s.rotation.y = p.rot; s.castShadow = true; s.receiveShadow = true; this.scene.add(s); break;
        }
        case 'busstop': { // otobüs durağı: çatı, cam, bank, hat tabelası
          P.box(3.2, 0.08, 1.5, 0x3a4048, 0, 2.45, 0); P.box(3.25, 0.06, 1.55, SNOW, 0, 2.52, 0);
          for (const sx of [-1.5, 1.5]) { P.box(0.08, 2.4, 0.08, 0x2a3038, sx, 1.2, -0.65); P.box(0.08, 2.4, 0.08, 0x2a3038, sx, 1.2, 0.65); }
          P.box(3.0, 0.06, 0.4, 0x6a5040, 0, 0.48, -0.45); P.box(0.06, 0.45, 0.06, 0x2a3038, -1.2, 0.24, -0.45); P.box(0.06, 0.45, 0.06, 0x2a3038, 1.2, 0.24, -0.45);
          const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.8), new THREE.MeshStandardMaterial({ color: 0x9ab0c0, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide })); gl.position.set(0, 1.3, -0.7).applyMatrix4(P.frame); gl.rotation.y = p.rot; this.scene.add(gl);
          const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.36), new THREE.MeshStandardMaterial({ map: Tex.textSign([p.text || 'DURAK'], '#1d4f8a', '#ffffff', 512, 128, 38), roughness: 0.6, side: THREE.DoubleSide })); sg.position.set(1.0, 2.22, 0.75).applyMatrix4(P.frame); sg.rotation.y = p.rot; this.scene.add(sg);
          const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), new THREE.MeshStandardMaterial({ map: Tex.poster(POSTERS[1]), roughness: 0.8, transparent: true })); hl.position.set(-0.8, 1.3, -0.66).applyMatrix4(P.frame); hl.rotation.y = p.rot; this.scene.add(hl);
          this.blob(p.x, p.z, 3.8, 2.0, p.rot); break;
        }
        case 'kiosk': { // gazete büfesi
          P.box(2.2, 2.3, 1.8, 0x3a6a8a, 0, 1.15, 0); P.box(2.4, 0.1, 2.1, 0x2a4a6a, 0, 2.35, 0.1); P.box(2.45, 0.08, 2.15, SNOW, 0, 2.43, 0.1); P.box(1.6, 0.9, 0.05, 0x101418, 0, 1.4, 0.91); P.box(2.0, 0.08, 0.4, 0x6a5040, 0, 0.95, 1.05);
          for (let i = 0; i < 6; i++) P.box(0.28, 0.02, 0.36, 0xd8d2c0, -0.75 + i * 0.3, 1.0, 1.05, rng() * 0.3);
          const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.42), new THREE.MeshStandardMaterial({ map: Tex.textSign([p.text || 'BÜFE'], '#c8201a', '#ffffff', 512, 112, 54), roughness: 0.6 })); sg.position.set(0, 2.05, 0.92).applyMatrix4(P.frame); sg.rotation.y = p.rot; this.scene.add(sg);
          this.blob(p.x, p.z, 3, 2.6, p.rot); break;
        }
        case 'canopy': // benzinlik kanopisi (çatı + kar + tabela şeridi)
          P.box(14, 0.5, 8.4, 0xd8d8d0, 0, 4.85, 0); P.box(14.1, 0.22, 8.5, 0xb8201a, 0, 4.62, 0); P.box(13.8, 0.1, 8.2, SNOW, 0, 5.15, 0);
          for (let x = -5.5; x <= 5.5; x += 2.75) P.box(0.6, 0.04, 0.6, 0xfff4d8, x, 4.58, 0); this.blob(p.x, p.z, 15, 9, p.rot); break;
        case 'post': P.box(0.32, 4.6, 0.32, 0xc8c8c0, 0, 2.3, 0); P.box(0.42, 0.3, 0.42, 0x8a8a84, 0, 0.15, 0); break;
        case 'pump': P.box(0.8, 0.25, 0.6, 0x6a6a64, 0, 0.12, 0); P.box(0.7, 1.55, 0.45, 0xd8d8d0, 0, 1.0, 0); P.box(0.72, 0.35, 0.47, 0xb8201a, 0, 1.6, 0); P.box(0.5, 0.3, 0.02, 0x101418, 0, 1.25, 0.235); P.box(0.5, 0.3, 0.02, 0x101418, 0, 1.25, -0.235);
          for (const sz of [-1, 1]) { P.box(0.08, 0.25, 0.1, 0x1a1a1a, 0.3, 0.9, sz * 0.27); P.cyl(0.02, 0.02, 0.8, 0x1a1a1a, 0.38, 0.5, sz * 0.3, 0, 0, 0.2, 5); } P.box(0.72, 0.08, 0.47, SNOW, 0, 1.82, 0); this.blob(p.x, p.z, 1.6, 1.2, p.rot); break;
        case 'wagon': { // yük vagonu ya da tır dorsesi
          const col = p.trailer ? [0x8a8a84, 0x6a6a64, 0x9a3a2a][Math.floor(rng() * 3)] : [0x7a3a2a, 0x5a4a3a, 0x3a4a5a][Math.floor(rng() * 3)];
          P.box(12.4, 2.6, 2.9, col, 0, 1.75, 0); P.box(12.5, 0.1, 3.0, SNOW, 0, 3.1, 0); P.box(12, 0.35, 2.4, 0x1a1a1a, 0, 0.35, 0);
          for (let x = -5.8; x <= 5.8; x += 0.8) for (const sz of [-1, 1]) P.box(0.06, 2.5, 0.04, 0x00000, x, 1.75, sz * 1.46);
          P.box(2.2, 2.2, 0.06, 0x3a3a34, 0, 1.6, 1.47); P.box(0.05, 2.2, 0.08, 0x8a8a8a, 1.1, 1.6, 1.5);
          if (p.trailer) { for (const x of [-4.2, -3.0]) for (const sz of [-1, 1]) P.cyl(0.5, 0.5, 0.35, 0x151515, x, 0.5, sz * 1.15, Math.PI / 2); P.box(0.2, 1.2, 0.2, 0x3a3a3a, 4.5, 0.6, 0.9); P.box(0.2, 1.2, 0.2, 0x3a3a3a, 4.5, 0.6, -0.9); }
          else for (const x of [-4.5, -3.3, 3.3, 4.5]) for (const sz of [-1, 1]) P.cyl(0.42, 0.42, 0.12, 0x2a2a2a, x, 0.42, sz * 0.72, Math.PI / 2);
          this.blob(p.x, p.z, 13.5, 3.6, p.rot); break;
        }
        case 'rail': { // demiryolu: travers + raylar (çarpışmasız)
          const L = p.len; for (let x = -L / 2; x <= L / 2; x += 0.9) P.box(0.25, 0.1, 2.6, 0x4a3a2a, x, 0.05, 0);
          for (const sz of [-0.72, 0.72]) { P.box(L, 0.12, 0.08, 0x5a5a5a, 0, 0.16, sz); P.box(L, 0.03, 0.06, 0x9a9a9a, 0, 0.23, sz); } break;
        }
        case 'minaret': { // köy camii minaresi
          P.cyl(0.85, 0.95, 1.2, 0xcac4b4, 0, 0.6, 0, 0, 0, 0, 12); P.cyl(0.62, 0.7, 10.5, 0xe4e0d6, 0, 6.4, 0, 0, 0, 0, 12);
          P.cyl(0.95, 0.75, 0.45, 0xcac4b4, 0, 9.6, 0, 0, 0, 0, 12); P.cyl(0.98, 0.98, 0.5, 0xb0aa9c, 0, 10.05, 0, 0, 0, 0, 12);
          P.cyl(0.55, 0.6, 2.2, 0xe4e0d6, 0, 11.6, 0, 0, 0, 0, 12); P.cone(0.62, 2.4, 0x5a6a7a, 0, 13.9, 0, 12); P.cyl(0.03, 0.03, 0.8, 0xc8a030, 0, 15.4, 0, 0, 0, 0, 4); P.sph(0.12, 0xc8a030, 0, 15.7, 0, 1, 1, 0.4, 8);
          this.blob(p.x, p.z, 3, 3, 0); break;
        }
        case 'haybale': P.cyl(0.65, 0.65, 1.2, 0xc8a85a, 0, 0.65, 0, Math.PI / 2, 0, 0, 14); P.cyl(0.66, 0.66, 0.06, 0xa8884a, 0, 0.65, 0.3, Math.PI / 2, 0, 0, 14); P.box(1.0, 0.08, 0.9, SNOW, 0, 1.28, 0); break;
        case 'tractor': // eski kırmızı traktör
          P.box(1.6, 0.9, 1.0, 0x9a2a1a, 0.6, 1.0, 0); P.box(1.2, 1.3, 1.2, 0x8a2418, -0.7, 1.45, 0); P.box(1.0, 0.8, 1.1, 0x1a2430, -0.7, 1.9, 0); P.box(1.3, 0.08, 1.3, SNOW, -0.7, 2.35, 0);
          for (const sz of [-1, 1]) { P.cyl(0.75, 0.75, 0.4, 0x151515, -0.9, 0.75, sz * 0.85, Math.PI / 2, 0, 0, 14); P.cyl(0.42, 0.42, 0.25, 0x151515, 1.1, 0.42, sz * 0.7, Math.PI / 2, 0, 0, 12); }
          P.cyl(0.06, 0.06, 0.9, 0x2a2a2a, 0.9, 1.8, 0.3, 0, 0, 0, 6); this.blob(p.x, p.z, 4, 2.6, p.rot); break;
        case 'logpile': for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) P.cyl(0.21, 0.21, 3.0, [0x5a3a22, 0x6a4a2a, 0x4a3420][(r + i) % 3], 0, 0.22 + r * 0.38, (i - (3 - r) / 2) * 0.42, 0, 0, Math.PI / 2, 8);
          P.box(2.9, 0.08, 1.3, SNOW, 0, 1.25, 0); this.blob(p.x, p.z, 3.6, 2, p.rot); break;
        case 'dumpster': P.box(1.9, 1.2, 1.1, 0x2e5a3a, 0, 0.65, 0); P.box(2.0, 0.08, 1.2, 0x234a2e, 0, 1.28, 0, 0, -0.12, 0); P.box(1.9, 0.07, 1.1, SNOW, 0, 1.34, 0); for (const sx of [-0.8, 0.8]) P.cyl(0.08, 0.08, 0.06, 0x151515, sx, 0.08, 0.45, Math.PI / 2); P.box(0.6, 0.35, 0.5, 0x2a2a2a, 1.2, 0.18, 0.3, 0.4); P.box(0.4, 0.3, 0.4, 0x5a4a3a, -1.25, 0.15, -0.2, 0.9); this.blob(p.x, p.z, 2.6, 1.8, p.rot); break;
        case 'grave': {
          P.box(0.9, 0.18, 1.9, 0x6a6a66, 0, 0.09, 0); P.box(0.8, 0.12, 1.8, SNOW, 0, 0.2, 0);
          const hs = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.12), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial({ color: 0x7a7a76, roughness: 0.95, map: i === 4 ? Tex.headstone(p.text || '') : null })));
          hs.position.set(0, 0.45, -1.0).applyMatrix4(P.frame); hs.rotation.y = p.rot; hs.castShadow = true; this.scene.add(hs);
          P.box(0.04, 0.6, 0.04, 0x3a2a1c, 0.3, 0.3, 0.6); P.sph(0.07, 0xa83020, 0.3, 0.62, 0.6, 1, 1, 1, 6); break;
        }
        case 'tent':
          P.box(4.2, 1.1, 3.0, p.cross ? 0xd8d4c8 : 0x4b5240, 0, 0.55, 0); P.taper(4.4, 1.0, 3.2, 0.03, p.cross ? 0xccc8bc : 0x434a39, 0, 1.6, 0);
          if (p.cross) for (const sz of [-1, 1]) { const cm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ map: Tex.redCrescent(), roughness: 0.8 })); cm.position.set(0, 0.62, sz * 1.515).applyMatrix4(P.frame); cm.rotation.y = p.rot + (sz < 0 ? Math.PI : 0); this.scene.add(cm); }
          if (p.cross) { const ks = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.4), new THREE.MeshStandardMaterial({ map: Tex.textSign(['KIZILAY · SAĞLIK ÇADIRI'], '#ffffff', '#c8201a', 512, 96, 34), roughness: 0.8 })); ks.position.set(-1.0, 0.95, 1.52).applyMatrix4(P.frame); ks.rotation.y = p.rot; this.scene.add(ks); }
          P.box(4.3, 0.06, 1.85, SNOW, 0, 1.62, 0.78, 0, 0.56, 0); P.box(4.3, 0.06, 1.85, SNOW, 0, 1.62, -0.78, 0, -0.56, 0);
          P.box(1.2, 1.5, 0.04, 0x15170f, 2.0, 0.75, 1.51); this.blob(p.x, p.z, 5.5, 4.2, p.rot); break;
        case 'quonset': {
          P.add(new THREE.CylinderGeometry(2.05, 2.05, 6.2, 22, 1, false, 0, Math.PI), 0x4f5548, 0, 0, 0, 0, 0, Math.PI / 2);
          for (let x = -2.9; x <= 2.9; x += 0.72) P.add(new THREE.CylinderGeometry(2.09, 2.09, 0.07, 22, 1, false, 0, Math.PI), 0x3d4238, x, 0, 0, 0, 0, Math.PI / 2);
          P.add(new THREE.CylinderGeometry(2.12, 2.12, 6.0, 22, 1, true, Math.PI * 0.28, Math.PI * 0.44), SNOW, 0, 0, 0, 0, 0, Math.PI / 2);
          P.box(0.06, 1.8, 1.5, 0x1e211b, 3.12, 0.9, 0); P.box(0.06, 0.4, 0.6, 0x15170f, -3.12, 1.4, 0.8);
          this.blob(p.x, p.z, 7.2, 5.4, p.rot); break;
        }
        case 'supply': if (!this._afad) this._afad = new THREE.MeshStandardMaterial({ map: Tex.textSign(['AFAD', 'YARDIM KOLİSİ'], '#f08a24', '#1a1a1a', 256, 128, 44), roughness: 0.8 });
          { const am = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), this._afad); am.position.set(0, 0.42, 0.51).applyMatrix4(P.frame); am.rotation.y = p.rot; this.scene.add(am); }
          P.box(1, 0.75, 1, 0x4a5a3a, 0, 0.375, 0); P.box(1.02, 0.08, 1.02, 0x2e3a24, 0, 0.6, 0); P.box(0.95, 0.07, 0.95, SNOW, 0, 0.79, 0); this.blob(p.x, p.z, 1.6, 1.6, p.rot); break;
        case 'barrel': P.cyl(0.33, 0.31, 0.95, 0x5a3a22, 0, 0.475, 0, 0, 0, 0, 14); P.cyl(0.345, 0.345, 0.05, 0x3a2414, 0, 0.3, 0, 0, 0, 0, 14); P.cyl(0.345, 0.345, 0.05, 0x3a2414, 0, 0.7, 0, 0, 0, 0, 14); P.cyl(0.26, 0.26, 0.02, 0x150a05, 0, 0.94, 0, 0, 0, 0, 12); break;
        case 'xbarrel': { // patlayıcı yakıt varili — ayrı mesh, patlayınca kaybolur
          const X = new Parts(); X.cyl(0.33, 0.33, 0.95, 0x9a2a1a, 0, 0.475, 0, 0, 0, 0, 14); X.cyl(0.345, 0.345, 0.05, 0x5a1a10, 0, 0.25, 0, 0, 0, 0, 14); X.cyl(0.345, 0.345, 0.05, 0x5a1a10, 0, 0.72, 0, 0, 0, 0, 14); X.box(0.3, 0.2, 0.01, 0xe0c040, 0, 0.5, 0.33); X.cyl(0.3, 0.3, 0.04, SNOW, 0, 0.97, 0, 0, 0, 0, 14);
          const m = new THREE.Mesh(X.build(), this.mat.vc); m.position.set(p.x, 0, p.z); m.castShadow = m.receiveShadow = true; this.scene.add(m); this.xbarrelMeshes.push(m); break;
        }
        case 'campfire': for (let i = 0; i < 4; i++) P.cyl(0.07, 0.07, 1.0, 0x2a1a10, 0, 0.12, 0, Math.PI / 2, i * Math.PI / 4, 0.25); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; P.sph(0.13, 0x4a4844, Math.cos(a) * 0.55, 0.06, Math.sin(a) * 0.55, 1.2, 0.7, 1, 6); } P.cyl(0.4, 0.4, 0.03, 0x0e0a08, 0, 0.02, 0, 0, 0, 0, 12); break;
        case 'log': P.cyl(0.2, 0.22, 1.8, 0x3a2a1c, 0, 0.22, 0, 0, 0, Math.PI / 2, 8); P.box(1.7, 0.06, 0.3, SNOW, 0, 0.43, 0); break;
        case 'shed': P.box(3, 2.2, 2.4, 0x5a5048, 0, 1.1, 0); P.taper(3.3, 0.6, 2.8, 0.05, 0x4a4a4c, 0, 2.5, 0); P.box(3.3, 0.06, 1.5, SNOW, 0, 2.55, 0.7, 0, 0.4, 0); P.box(3.3, 0.06, 1.5, SNOW, 0, 2.55, -0.7, 0, -0.4, 0); P.box(0.9, 1.8, 0.04, 0x2a2420, 0.5, 0.9, 1.21); break;
        case 'tower': { // kafes radyo kulesi
          const H = 25, b0 = 1.5, b1 = 0.3;
          for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.beam([sx * b0, 0, sz * b0], [sx * b1, H, sz * b1], 0.12, 0x6a3a2a);
          for (let i = 0; i < 12; i++) { const y0 = i * H / 12, y1 = (i + 1) * H / 12, r0 = lerp(b0, b1, y0 / H), r1 = lerp(b0, b1, y1 / H); for (const [a, b2] of [[[-r0, y0, -r0], [r1, y1, -r1]], [[r0, y0, -r0], [r1, y1, r1]], [[r0, y0, r0], [-r1, y1, r1]], [[-r0, y0, r0], [-r1, y1, -r1]]]) P.beam(a, b2, 0.05, i % 2 ? 0xb8b0a8 : 0x8a3a2a); }
          P.box(1.2, 0.8, 0.3, 0x9a9a9a, 0, H - 3, 0.4); P.cyl(0.4, 0.4, 0.08, 0xaaaaaa, 0, H - 1.5, 0.6, Math.PI / 2);
          const lm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.1, 0.05).multiplyScalar(6), toneMapped: false })); lm.position.set(p.x, H + 0.2, p.z); this.scene.add(lm); this.towerLight = lm;
          break;
        }
        case 'heli': { // düşmüş Mi-8 enkazı
          P.cyl(1.3, 1.2, 7, 0x4a5444, 0, 1.25, 0, 0.15, 0, Math.PI / 2, 14); P.sph(1.25, 0x3a4438, 3.7, 1.3, 0, 1.0, 0.9, 1, 12); P.box(0.6, 0.9, 2.2, 0x161a20, 4.0, 1.6, 0);
          P.cyl(0.35, 0.22, 6, 0x4a5444, -6.2, 1.9, 0, 0, 0, Math.PI / 2 + 0.08, 8); P.box(1.2, 1.6, 0.12, 0x4a5444, -9.0, 2.6, 0, 0, 0, 0.3);
          P.box(7.2, 0.06, 0.4, 0x2a2a2a, 0.5, 2.7, 0, 0.6, 0, 0.05); P.box(6.5, 0.06, 0.4, 0x2a2a2a, 3.5, 0.15, 3.2, 1.1); P.box(5.5, 0.06, 0.4, 0x2a2a2a, -2, 0.12, -3.6, -0.7);
          P.box(7.6, 0.12, 2.4, SNOW, 0, 2.5, 0, 0, 0, 0.05); P.box(0.15, 0.5, 2.7, 0x2a2a2a, 1, 0.25, 0); P.box(0.15, 0.5, 2.7, 0x2a2a2a, -2, 0.25, 0);
          P.box(1.4, 1.2, 0.05, 0x0a0a0a, 0, 1.3, 1.31); this.blob(p.x, p.z, 13, 5, p.rot); break;
        }
        case 'lamp':
          P.cyl(0.07, 0.11, 6, 0x4a4d50, 0, 3, 0); P.box(1.3, 0.08, 0.08, 0x4a4d50, 0.6, 5.9, 0);
          if (!p.broken) { P.box(0.5, 0.12, 0.26, 0x3a3d40, 1.2, 5.85, 0); this.lamps.push({ world: new THREE.Vector3(1.2, 5.75, 0).applyMatrix4(P.frame), flicker: rng() < 0.3 }); }
          else P.box(0.5, 0.12, 0.26, 0x3a3d40, 0.25, 0.08, 0.6, 0.8);
          P.box(0.5, 0.05, 0.28, SNOW, 1.2, 5.94, 0); break;
        case 'pole':
          P.cyl(0.11, 0.15, 8.2, 0x3a2e24, 0, 4.1, 0); P.box(0.12, 0.12, 2.1, 0x3a2e24, 0, 7.6, 0);
          for (const z of [-0.85, 0, 0.85]) P.cyl(0.05, 0.05, 0.16, 0x8a9096, 0, 7.75, z);
          poles[p.line].push(p); break;
      }
    }
    // cesetler (görsel): yere düşmüş asker/sivil — HumanView'da çizilir
    const m = new THREE.Mesh(P.build(), this.mat.vc); m.castShadow = m.receiveShadow = true; this.scene.add(m);
    const fm = new THREE.Mesh(mergeGeometries(fence), fenceMat); fm.castShadow = true; fm.receiveShadow = true; this.scene.add(fm);
    const wp = [];
    for (const line of poles) for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1];
      for (const off of [-0.85, 0, 0.85]) {
        const ax = a.x + Math.sin(a.rot) * off, az = a.z + Math.cos(a.rot) * off, bx = b.x + Math.sin(b.rot) * off, bz = b.z + Math.cos(b.rot) * off;
        for (let k = 0; k < 14; k++) for (const t of [k / 14, (k + 1) / 14]) wp.push(lerp(ax, bx, t), 7.82 - 1.0 * 4 * t * (1 - t), lerp(az, bz, t));
      }
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    this.scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x0c0e12 })));
    // yerdeki gazeteler (okunabilir)
    this.paperMeshes = [];
    for (const g of this.map.papers) {
      const H = HEADLINES[g.h], pg = new THREE.PlaneGeometry(0.42, 0.52); pg.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: Tex.newspaper(H[0], H[1]), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.position.set(g.x, this.heightAt(g.x, g.z) + 0.05, g.z); m.rotation.y = g.rot; m.receiveShadow = true; this.scene.add(m); this.paperMeshes.push(m);
    }
    // ateşler: ışık havuzu listesine
    for (const f of this.map.fires) this.lamps.push({ world: new THREE.Vector3(f.x, f.barrel ? 1.1 : 0.5, f.z), fire: true, big: !!f.big });
  }
  car(P, color, rng, burnt) {
    if (burnt) color = 0x2a2420;
    P.box(4.2, 0.62, 1.8, color, 0, 0.58, 0); P.box(2.1, 0.55, 1.62, 0x161a20, -0.25, 1.16, 0); P.box(1.95, 0.06, 1.52, color, -0.25, 1.45, 0);
    P.box(1.85, 0.1, 1.44, SNOW, -0.25, 1.53, 0); P.box(1.0, 0.07, 1.62, SNOW, 1.45, 0.93, 0); P.box(0.7, 0.07, 1.62, SNOW, -1.75, 0.93, 0);
    P.box(0.12, 0.2, 1.84, 0x2a2a2a, 2.12, 0.42, 0); P.box(0.12, 0.2, 1.84, 0x2a2a2a, -2.12, 0.42, 0);
    for (const z of [-0.6, 0.6]) { P.box(0.05, 0.12, 0.3, 0xd8d0b0, 2.14, 0.66, z); P.box(0.05, 0.12, 0.3, 0x6a1a14, -2.14, 0.66, z); }
    for (const x of [-1.35, 1.35]) for (const z of [-0.84, 0.84]) if (rng() > 0.22) P.cyl(0.34, 0.34, 0.24, 0x151515, x, 0.34, z, Math.PI / 2, 0, 0, 12);
    for (let i = 0; i < 3; i++) P.box(0.4 + rng() * 0.6, 0.2 + rng() * 0.2, 0.02, 0x5a3a24, (rng() - 0.5) * 3, 0.55, rng() < 0.5 ? 0.905 : -0.905);
  }
  bareTreeGeo(seed) {
    const rng = mulberry32(seed), P = new Parts(), BARK = 0x2a2420;
    const branch = (o, dir, len, r, depth) => {
      const g = new THREE.CylinderGeometry(r * 0.55, r, len, 5); g.translate(0, len / 2, 0);
      _q.setFromUnitVectors(UP, dir); _m4.compose(o, _q, _s1); g.applyMatrix4(_m4); P.raw(g, BARK, true);
      if (depth <= 0) return;
      const n = depth === 3 ? 4 : depth === 2 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const t = 0.45 + rng() * 0.5, p = o.clone().addScaledVector(dir, len * t);
        const perp = new THREE.Vector3(rng() - 0.5, 0, rng() - 0.5).normalize(), ang = 0.45 + rng() * 0.5;
        const nd = dir.clone().multiplyScalar(Math.cos(ang)).addScaledVector(perp, Math.sin(ang)); nd.y += 0.15; nd.normalize();
        branch(p, nd, len * (0.5 + rng() * 0.2), r * 0.55, depth - 1);
      }
    };
    branch(new THREE.Vector3(), new THREE.Vector3(0.05, 1, 0).normalize(), 3.4, 0.17, 3);
    return P.build();
  }
  buildTrees() {
    const P = new Parts();
    P.cyl(0.12, 0.2, 1.6, 0x3a2a1c, 0, 0.8, 0);
    for (const [r, h, y] of [[1.9, 2.0, 1.6], [1.5, 1.8, 2.6], [1.1, 1.6, 3.5], [0.65, 1.3, 4.3]]) { P.cone(r, h, 0x1c2a22, 0, y, 0, 9); P.cone(r * 0.82, h * 0.55, SNOW, 0, y + h * 0.3, 0, 9); }
    const kinds = { pine: P.build(), bare: this.bareTreeGeo(this.map.seed + 3) };
    for (const kind of ['pine', 'bare']) {
      const list = this.map.trees.filter(t => t.kind === kind), im = new THREE.InstancedMesh(kinds[kind], this.mat.tree, list.length);
      list.forEach((t, i) => { _m4.compose(_v.set(t.x, this.heightAt(t.x, t.z) - 0.05, t.z), _q.setFromAxisAngle(UP, t.rot), _sv.set(t.s, t.s * (0.9 + (i % 5) * 0.06), t.s)); im.setMatrixAt(i, _m4); this.blob(t.x, t.z, 2.2 * t.s, 2.2 * t.s, 0); });
      im.castShadow = true; im.receiveShadow = true; this.scene.add(im);
    }
  }
  buildDrifts() {
    const d = this.map.drifts, g = new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI / 2);
    const im = new THREE.InstancedMesh(g, this.mat.ground, d.length);
    d.forEach((s, i) => { _m4.compose(_v.set(s.x, this.heightAt(s.x, s.z) - 0.05, s.z), _q.setFromAxisAngle(UP, s.r), _sv.set(s.s * 1.6, s.s * 0.28, s.s * 0.8)); im.setMatrixAt(i, _m4); });
    im.receiveShadow = true; this.scene.add(im);
  }
  buildDecals() {
    this.scene.add(new THREE.Mesh(mergeGeometries(this.aoParts), this.mat.ao));
    this.scene.add(new THREE.Mesh(mergeGeometries(this.blobParts), this.mat.blob));
    const poolTex = Tex.radial(256, [[0, 'rgba(255,200,140,1)'], [0.35, 'rgba(255,170,100,.45)'], [1, 'rgba(255,150,80,0)']]);
    for (const L of this.lamps) {
      if (L.grp) L.world = new THREE.Vector3(...L.local).applyMatrix4(L.grp.matrixWorld);
      const s = L.fire ? (L.big ? 1.1 : 0.8) : L.small ? 0.55 : 1;
      if (!L.fire) { L.head = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.05, 0.22 * s), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.72, 0.42).multiplyScalar(6), toneMapped: false })); L.head.position.copy(L.world); this.scene.add(L.head); }
      const pm = new THREE.MeshBasicMaterial({ map: poolTex, color: L.fire ? 0xff8a40 : 0xffb070, transparent: true, opacity: L.fire ? 0.55 : L.small ? 0.45 : 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
      const pg = new THREE.PlaneGeometry(11 * s, 11 * s); pg.rotateX(-Math.PI / 2);
      L.pool = new THREE.Mesh(pg, pm); L.pool.position.set(L.world.x, 0.07, L.world.z); this.scene.add(L.pool);
      if (L.fire) { L.cone = new LightCone(this.scene, 0xff9a50, 0.5, 0.07); L.cone.update(_v.set(L.world.x, 0.2, L.world.z), _v2.set(L.world.x, 6, L.world.z), 4.5, 1); }
      else { L.cone = new LightCone(this.scene, 0xffc080, 0.75, 0.09 * (L.small ? 0.6 : 1)); L.cone.update(L.world, _v2.set(L.world.x, 0, L.world.z), L.world.y, 1); }
      Object.assign(L, { base: pm.opacity, phase: Math.random() * 100, f: 1 });
    }
  }
  update(dt, t, playerB, playerF, camPos, playerPos, sun, powerOut = true) {
    const ray = this._ray || (this._ray = new THREE.Ray()), dir = this._dir || (this._dir = new THREE.Vector3()), hit = this._hit || (this._hit = new THREE.Vector3());
    dir.copy(playerPos).sub(camPos); const pd = dir.length(); dir.normalize(); ray.set(camPos, dir);
    for (const v of this.buildings) {
      const inside = v.b.id === playerB, occl = !inside && ray.intersectBox(v.box, hit) && hit.distanceTo(camPos) < pd;
      v.floors.forEach((fl, f) => {
        const target = inside ? (f > playerF ? 0 : 1) : (occl && f >= 1 ? 0.25 : 1);
        fl.opacity = damp(fl.opacity, target, 8, dt); const op = fl.opacity < 0.01 ? 0 : fl.opacity > 0.995 ? 1 : fl.opacity;
        fl.grp.visible = op > 0;
        if (fl._op !== op) { fl._op = op; for (const m of fl.mats) { m.opacity = op; m.depthWrite = op > 0.97; m.transparent = op < 1; } }
      });
      const rt = inside ? 0 : occl ? 0.2 : 1; v.roof.opacity = damp(v.roof.opacity, rt, 8, dt);
      const rop = v.roof.opacity < 0.01 ? 0 : v.roof.opacity > 0.995 ? 1 : v.roof.opacity;
      v.roof.grp.visible = rop > 0;
      if (v.roof._op !== rop) { v.roof._op = rop; for (const m of v.roof.mats) { m.opacity = rop; m.depthWrite = rop > 0.97; m.transparent = rop < 1; } }
    }
    const night = sun.night, on = smooth(0.35, 0.6, night);
    // elektrik yok: pencerelerde mum ışığı titrer, sokak lambaları söner
    for (const w of this.litWindows) { const n = noise1(t * 4.5 + w.phase), k = on * (0.55 + 0.25 * n); w.mesh.visible = on > 0.05 && n > -0.85 && w.bid !== playerB; w.mesh.material.color.setRGB(1.9 * k, 0.95 * k, 0.32 * k); }
    for (const L of this.lamps) {
      let f = 1;
      if (L.fire) f = 0.75 + 0.25 * noise1(t * 9 + L.phase) + 0.1 * noise1(t * 23 + L.phase);
      else { if (L.flicker) { const n = noise1(t * 6 + L.phase); f = n > -0.55 ? 0.85 + n * 0.15 : 0.08; } f *= on * (powerOut ? 0 : 1); }
      L.f = f; L.pool.material.opacity = L.base * f * (L.fire ? 0.6 + 0.4 * night : 1);
      if (L.head) L.head.material.color.setRGB(6 * f + 0.15, 4.3 * f + 0.15, 2.5 * f + 0.15);
      L.cone.u.uI.value = L.cone.base * f * (0.3 + 0.7 * night);
    }
    if (this.towerLight) this.towerLight.visible = Math.sin(t * 3) > 0;
    if (this.flag) { const p = this.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.75; p.setZ(i, Math.sin(x * 4 - t * 6) * 0.08 * x); } p.needsUpdate = true; }
  }
}
