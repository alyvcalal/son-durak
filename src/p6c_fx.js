
/* ===================== 13. EFEKTLER ===================== */
class SnowFX { // GPU kar: değişken rüzgârla savrulur (hamle/girdap); fener, ateş, lamba, far ve namlu flaşında parlar; çatı altında yağmaz
  constructor(scene, count, buildings, lamps) {
    const g = new THREE.BufferGeometry(), seed = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i++) seed[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    this.count = count;
    const roofs = Array.from({ length: 12 }, () => new THREE.Vector4(1e5, 1e5, -1e5, -1e5)), roofH = new Array(12).fill(0), roofR = new Array(12).fill(0), roofC = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 1, 0));
    buildings.slice(0, 12).forEach((b, i) => { roofs[i].set(b.x, b.z, b.hx + 0.3, b.hz + 0.3); roofC[i].set(b.c, b.s, 0, 0); roofH[i] = b.height + 0.6; });
    const lampV = Array.from({ length: 14 }, () => new THREE.Vector4(0, -100, 0, 0));
    this.lamps = lamps.filter(L => !L.fire).slice(0, 14); this.lampV = lampV;
    this.lamps.forEach((L, i) => lampV[i].set(L.world.x, L.world.y, L.world.z, L.small ? 0.6 : 1));
    this.u = {
      uOff: { value: new THREE.Vector3() }, uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(60, 26, 60) },
      uSize: { value: 0.16 }, uPR: { value: 1 }, uFlashPos: { value: new THREE.Vector3() }, uFlashDir: { value: new THREE.Vector3(0, 0, 1) },
      uFlashCos: { value: Math.cos(CONFIG.flash.angle) }, uFlashOn: { value: 1 }, uFlashRange: { value: 18 }, uGust: { value: 0.5 }, uWindDir: { value: new THREE.Vector2(1, 0) },
      uFires: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -100, 0, 0)) }, uRoofs: { value: roofs }, uRoofC: { value: roofC }, uRoofH: { value: roofH },
      uLamps: { value: lampV }, uMuzzle: { value: new THREE.Vector4(0, -100, 0, 0) }, uHead: { value: new THREE.Vector4(0, -100, 0, 0) }, uHeadDir: { value: new THREE.Vector3(1, 0, 0) },
      uDay: { value: 0 }, uFrac: { value: 1 },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec4 seed;
        uniform vec3 uOff, uCenter, uBox, uFlashPos, uFlashDir, uHeadDir;
        uniform float uTime, uSize, uPR, uFlashCos, uFlashOn, uFlashRange, uGust, uDay, uFrac;
        uniform vec2 uWindDir;
        uniform vec4 uRoofs[12]; uniform vec4 uRoofC[12]; uniform float uRoofH[12]; uniform vec4 uLamps[14]; uniform vec4 uFires[6]; uniform vec4 uMuzzle; uniform vec4 uHead;
        varying float vA; varying float vB; varying float vW;
        void main(){
          if (fract(seed.w * 13.37) > uFrac) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
          float spd = mix(0.55, 1.45, seed.w);
          vec3 p = seed.xyz * uBox;
          p.y -= uOff.y * spd;
          p.xz += uOff.xz * (0.6 + 0.5 * seed.w);
          float sw = 0.35 + uGust * 0.9;
          p.x += sin(uTime * 1.3 + seed.w * 40.0) * sw;
          p.z += cos(uTime * 1.1 + seed.w * 23.0) * sw;
          // girdap: güçlü rüzgârda kar taneleri spiral çizer
          float sp = uTime * (0.8 + uGust * 2.0) + seed.x * 31.0;
          p.xz += vec2(cos(sp), sin(sp)) * uGust * 0.6 * fract(seed.y * 7.1);
          vec3 wp = uCenter + mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5;
          float a = 1.0;
          if (wp.y < 0.0) a = 0.0;
          for (int i = 0; i < 12; i++) { vec4 r = uRoofs[i]; vec2 d = wp.xz - r.xy; vec2 l = vec2(d.x * uRoofC[i].x - d.y * uRoofC[i].y, d.x * uRoofC[i].y + d.y * uRoofC[i].x);
            if (abs(l.x) < r.z && abs(l.y) < r.w && wp.y < uRoofH[i]) a = 0.0; }
          vec3 tp = wp - uFlashPos; float d = length(tp);
          float cone = smoothstep(uFlashCos, uFlashCos + 0.07, dot(tp / max(d, 0.001), uFlashDir)) * (1.0 - smoothstep(uFlashRange * 0.35, uFlashRange, d)) * uFlashOn;
          vec3 hp = wp - uHead.xyz; float hd2 = length(hp);
          float head = smoothstep(0.9, 0.97, dot(hp / max(hd2, 0.001), uHeadDir)) * (1.0 - smoothstep(4.0, 22.0, hd2)) * uHead.w;
          float fire = 0.0;
          for (int i = 0; i < 6; i++) { vec4 F = uFires[i]; fire += F.w * (1.0 - smoothstep(0.0, 7.0, distance(wp, F.xyz))); }
          float lamp = 0.0;
          for (int i = 0; i < 14; i++) { vec4 L = uLamps[i]; vec3 q = wp - L.xyz; float hd = length(q.xz); if (q.y < 0.2) lamp += L.w * (1.0 - smoothstep(0.0, 1.2 + (-q.y) * 0.45, hd)); }
          float mz = uMuzzle.w * (1.0 - smoothstep(0.0, 7.0, distance(wp, uMuzzle.xyz)));
          vB = mix(0.4, 0.95, uDay) + cone * 2.2 + head * 2.4 + fire * 1.2 + lamp * 1.6 + mz * 3.0;
          vW = clamp(fire * 0.8 + lamp + mz, 0.0, 1.0);
          vec4 mv = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(18.0, uSize * mix(0.6, 1.35, fract(seed.w * 7.31)) * uPR * (600.0 / -mv.z));
          vA = a * (1.0 - smoothstep(34.0, 64.0, -mv.z)) * smoothstep(1.0, 4.0, -mv.z);
        }`,
      fragmentShader: `
        varying float vA; varying float vB; varying float vW;
        void main(){
          float r = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.08, r) * vA;
          if (a < 0.01) discard;
          vec3 c = mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.8, 0.55), vW);
          gl_FragColor = vec4(c * vB, a * min(1.0, 0.3 + vB * 0.45));
        }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; scene.add(this.points);
  }
  update(dt, t, center, weather, flash, fires, pr, muzzle, head, day, frac) {
    const u = this.u; u.uTime.value = t; u.uPR.value = pr; u.uDay.value = day; u.uFrac.value = frac * weather.snow;
    u.uGust.value = weather.strength;
    u.uOff.value.x += weather.windX * dt * 0.9; u.uOff.value.z += weather.windZ * dt * 0.9; u.uOff.value.y += (1.3 + weather.strength * 0.4) * dt;
    u.uCenter.value.set(center.x, u.uBox.value.y * 0.5 - 1, center.z);
    u.uFlashPos.value.copy(flash.pos); u.uFlashDir.value.copy(flash.dir); u.uFlashOn.value = flash.on;
    fires.forEach((f, i) => u.uFires.value[i].copy(f)); u.uMuzzle.value.copy(muzzle);
    u.uHead.value.copy(head.v); u.uHeadDir.value.copy(head.dir);
    this.lamps.forEach((L, i) => (this.lampV[i].w = (L.small ? 0.6 : 1) * (L.f ?? 1)));
  }
}
class Particles {
  constructor(scene, max, additive, hard = false) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.d = Array.from({ length: max }, () => ({}));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0); this.geo = g;
    this.u = { uPR: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 aColor; attribute float aSize; uniform float uPR; varying vec4 vC;
        void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPR * (600.0 / -mv.z); }`,
      fragmentShader: hard ? `varying vec4 vC; void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q); float a = smoothstep(0.5, 0.36, r); if (a < 0.05) discard; float sh = 0.75 + 0.5 * (0.2 - q.y - q.x * 0.5); gl_FragColor = vec4(vC.rgb * sh, vC.a * a); }`
        : `varying vec4 vC; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); a *= a; gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = additive ? 6 : 4; scene.add(this.points);
  }
  spawn(o) { if (this.n >= this.max) return; const p = this.d[this.n++]; Object.assign(p, { drag: 0.5, grav: 0, wind: 0, a1: 0, s1: o.s0, floor: -99, bounce: 0.3 }, o); p.age = 0; }
  reset() { this.n = 0; this.geo.setDrawRange(0, 0); }
  update(dt, wx, wz, pr) {
    this.u.uPR.value = pr;
    for (let i = 0; i < this.n; i++) {
      const p = this.d[i]; p.age += dt;
      if (p.age >= p.life) { this.n--; this.d[i] = this.d[this.n]; this.d[this.n] = p; i--; continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx = p.vx * k + wx * p.wind * dt; p.vz = p.vz * k + wz * p.wind * dt; p.vy = p.vy * k + p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor > -50 && p.y < p.floor) { p.y = p.floor; p.vy = Math.abs(p.vy) * p.bounce; p.vx *= 0.6; p.vz *= 0.6; }
      const t = p.age / p.life, fi = Math.min(1, t * 8);
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.size[i] = lerp(p.s0, p.s1, t);
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.g; this.col[i * 4 + 2] = p.b; this.col[i * 4 + 3] = lerp(p.a0, p.a1, t) * fi;
    }
    this.geo.setDrawRange(0, this.n);
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = true;
  }
}
class Decals { // yere yapışık örnekli çıkartmalar: ayak izi, kan, lastik izi (halka tampon + zamanla solma)
  constructor(scene, tex, color, max, life, w, h, opacity, rough = 0.6) {
    this.max = max; this.i = 0; this.life = life; this.opacity = opacity;
    const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI);
    this.alpha = new Float32Array(max); this.born = new Float32Array(max).fill(-1e9);
    g.setAttribute('aAlpha', this.aA = new THREE.InstancedBufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.MeshStandardMaterial({ map: tex, color, transparent: true, depthWrite: false, roughness: rough, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'attribute float aAlpha; varying float vAF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAF = aAlpha;');
      sh.fragmentShader = 'varying float vAF;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vAF;');
    };
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.reset(); scene.add(this.mesh);
  }
  reset() { _m4.makeScale(0, 0, 0); for (let k = 0; k < this.max; k++) { this.mesh.setMatrixAt(k, _m4); this.born[k] = -1e9; } this.mesh.instanceMatrix.needsUpdate = true; }
  add(x, y, z, rot, sx, sz, t) {
    const k = this.i; this.i = (this.i + 1) % this.max;
    _m4.compose(_v.set(x, y + 0.012 + k * 0.00002, z), _q.setFromAxisAngle(UP, rot), _sv.set(sx, 1, sz));
    this.mesh.setMatrixAt(k, _m4); this.mesh.instanceMatrix.needsUpdate = true; this.born[k] = t;
  }
  update(t) { for (let k = 0; k < this.max; k++) { const a = 1 - (t - this.born[k]) / this.life; this.alpha[k] = a > 0 ? Math.min(1, a * 1.4) * this.opacity : 0; } this.aA.needsUpdate = true; }
}
class LightCone { // hacimsel ışık konisi (fener, lamba, ateş, far)
  constructor(scene, color = 0xfff2d1, angle = CONFIG.flash.angle * 0.85, intensity = 0.2) {
    const g = new THREE.ConeGeometry(1, 1, 28, 1, true); g.translate(0, -0.5, 0); g.rotateX(-Math.PI / 2);
    this.angle = angle; this.base = intensity;
    this.u = { uI: { value: intensity }, uC: { value: new THREE.Color(color) }, uT: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying float vZ; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main(){ vZ = position.z; vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uI, uT; uniform vec3 uC; varying float vZ; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        float hs(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float f = pow(1.0 - clamp(vZ,0.0,1.0), 1.7) * smoothstep(0.0, 0.05, vZ);
          float dust = 0.82 + 0.18 * sin(vP.z * 9.0 - uT * 1.7 + vP.x * 4.0) * sin(vP.y * 7.0 + uT * 1.3);
          gl_FragColor = vec4(uC * e * f * uI * dust, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  update(pos, target, len, on) {
    this.mesh.visible = on > 0.02; if (!this.mesh.visible) return;
    this.mesh.position.copy(pos); this.mesh.lookAt(target);
    const r = Math.tan(this.angle) * len; this.mesh.scale.set(r, r, len); this.u.uI.value = this.base * on;
  }
}
class TracerFX { // mermi izleri: HDR renkli, bloom ile parlar
  constructor(scene, max = 64) {
    const g = new THREE.BoxGeometry(0.016, 0.016, 1); g.translate(0, 0, -0.5);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.82, 0.55).multiplyScalar(1.7), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    this.list = []; this.max = max;
  }
  add(from, to) { if (this.list.length >= this.max) this.list.shift(); const d = to.clone().sub(from), len = d.length(); if (len < 0.05) return; this.list.push({ o: from.clone(), d: d.normalize(), len, t: 0 }); }
  reset() { this.list.length = 0; this.mesh.count = 0; }
  update(dt) {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const tr = this.list[i]; tr.t += dt * 520;
      const head = Math.min(tr.t, tr.len), tail = Math.min(head, Math.max(0, tr.t - 2.6));
      if (tail >= tr.len - 0.01) { this.list.splice(i, 1); continue; }
      _v.copy(tr.o).addScaledVector(tr.d, head); _q.setFromUnitVectors(FWD, tr.d); _sv.set(1, 1, Math.max(0.05, head - tail));
      _m4.compose(_v, _q, _sv); this.mesh.setMatrixAt(n++, _m4);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
class MuzzleFX { // gerçekçi namlu flaşı: her atışta farklı yıldız + namlu yönünde alev dili, 2-3 kare görünür
  constructor(scene) {
    this.stars = [0, 1, 2].map(() => Tex.muzzleStar()); this.side = Tex.muzzleSide(); this.pool = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.stars[0], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(2.2, 1.9, 1.5) }));
      a.rotation.x = -Math.PI / 2;
      const sg = new THREE.PlaneGeometry(1, 1); sg.translate(0, 0.5, 0); sg.rotateX(-Math.PI / 2); sg.rotateY(Math.PI);
      const b = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: this.side, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(2.0, 1.7, 1.3) }));
      g.add(a, b); g.visible = false; g.renderOrder = 7; scene.add(g); this.pool.push({ g, a, b, t: 0, life: 0 });
    }
    this.i = 0;
  }
  add(pos, dx, dz, big) {
    const o = this.pool[this.i]; this.i = (this.i + 1) % this.pool.length;
    o.a.material.map = this.stars[Math.floor(Math.random() * 3)]; o.a.rotation.z = Math.random() * TAU;
    const s = (big ? 0.85 : 0.5) * (0.8 + Math.random() * 0.4); o.a.scale.set(s, s, 1);
    o.b.scale.set(s * 0.55, s * (big ? 2.0 : 1.5), 1);
    o.g.position.copy(pos); o.g.rotation.set(0, Math.atan2(dx, dz), 0); o.t = 0; o.life = big ? 0.06 : 0.045; o.g.visible = true;
  }
  reset() { for (const o of this.pool) o.g.visible = false; }
  update(dt, camQ) {
    for (const o of this.pool) { if (!o.g.visible) continue; o.t += dt; if (o.t > o.life) { o.g.visible = false; continue; } const k = 1 - o.t / o.life; o.a.material.opacity = k; o.b.material.opacity = k * 0.9; }
  }
}
class Shockwave { // patlama halkası + ışık
  constructor(scene) {
    this.list = [];
    this.geo = new THREE.RingGeometry(0.6, 1, 40); this.geo.rotateX(-Math.PI / 2);
    this.scene = scene;
  }
  add(x, y, z) {
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.75, 0.45).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(x, y + 0.15, z); this.scene.add(m); this.list.push({ m, t: 0 });
  }
  update(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const s = this.list[i]; s.t += dt; const k = s.t / 0.6; s.m.scale.setScalar(1 + k * 9); s.m.material.opacity = Math.max(0, 1 - k); if (k >= 1) { this.scene.remove(s.m); s.m.material.dispose(); this.list.splice(i, 1); } } }
}

