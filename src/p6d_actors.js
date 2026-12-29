
/* ===================== 15. ARAÇ GÖRSELİ (6 model · zırh plakaları · ev-araç iç mekânı) ===================== */
// Yerel eksen: +X ileri, +Z sağ, +Y yukarı. Ev-araçlarda (otobüs, minibüs) çatı ayrı mesh: oyuncu içerideyken şeffaflaşır.
const FURN_W = { soba: 1.0, ranza: 1.75, dolap: 1.1, bus_tezgah: 1.2, kitaplik: 1.1, gaz_lambasi: 0.4 };
class VehicleView {
  constructor(scene, vehicles) {
    this.scene = scene; this.items = new Map();
    this.tx = { plank: Tex.tex(Tex.wood().c, 2, 1), livery: Tex.busLivery('Mavi Gelin'), liveryVan: Tex.textSign(['KARDEŞLER NAKLİYAT', 'EVDEN EVE · 0 (216) 444 07 34'], '#d8d8d0', '#2a4a7a', 512, 128, 46), police: Tex.textSign(['POLİS'], '#22304a', '#ffffff', 512, 128, 84) };
    for (const v of vehicles) this.items.set(v.id, this.build(v));
    const sp = this.spot = new THREE.SpotLight(0xfff0d0, 0, 34, 0.5, 0.45, 1.3);
    sp.castShadow = true; sp.shadow.mapSize.set(512, 512); sp.shadow.camera.near = 0.3; sp.shadow.bias = -0.0008;
    scene.add(sp, sp.target);
    // ev-araç iç ışıkları (sabit sayıda: ışık sayısı değişince gölgelendirici yeniden derlenmesin)
    this.lampLight = new THREE.PointLight(0xffb066, 0, 9, 1.6); scene.add(this.lampLight);
    this.stoveLight = new THREE.PointLight(0xff6a20, 0, 7, 1.8); scene.add(this.stoveLight);
  }
  mat(fade = false) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.28, transparent: fade }); patchCut(m, false, 1.4); return m; }
  plane(grp, w, h, tex, x, y, z, ry, opts = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, ...opts })); m.position.set(x, y, z); m.rotation.y = ry; grp.add(m); return m; }
  build(v) {
    const S = v.spec, L = S.len, W = S.wid, grp = new THREE.Group(); this.scene.add(grp);
    const P = new Parts(), R = new Parts(), A = [new Parts(), new Parts(), new Parts(), new Parts()], dark = 0x15181c, glass = 0x1b2630, chrome = 0xa8acb0;
    const o = { grp, L, W, roofOp: 1, furnKey: '', furn: null, stoveGlow: [], lampMeshes: [] };
    let hx = L / 2 + 0.03, hy = 0.7, hz = W * 0.34, roofY = 2, smokeAt = null;
    const plateTex = Tex.plate({ bus: '34 MG 1977', van: '16 KN 0734', jeep: '06 AZ 469', niva: '35 LN 2121', sedan: '42 TŞ 1984', truck: '06 PLS 155' }[v.type]);
    if (v.type === 'bus') {
      const WH = 0xe8e6de, BL = 0x1d4f8a, t = 0.08, y0 = 0.5;
      P.box(L - 0.3, 0.42, W - 0.2, 0x2a2c30, 0, 0.42, 0); // şasi
      P.box(L, 1.25, t, WH, 0, y0 + 0.625, -W / 2 + t / 2); // sol alt duvar
      const [d0, d1] = S.home.door; P.box(d0 + L / 2, 1.25, t, WH, (-L / 2 + d0) / 2, y0 + 0.625, W / 2 - t / 2); P.box(L / 2 - d1, 1.25, t, WH, (d1 + L / 2) / 2, y0 + 0.625, W / 2 - t / 2);
      P.box(t, 1.25, W, WH, -L / 2 + t / 2, y0 + 0.625, 0); P.box(t, 0.95, W, WH, L / 2 - t / 2, y0 + 0.475, 0);
      for (const sz of [-1, 1]) { // pencere bandı: direkler + koyu camlar
        for (let x = -L / 2 + 0.05; x <= L / 2; x += 1.3) if (sz < 0 || x < d0 - 0.1 || x > d1 + 0.1) P.box(0.1, 1.0, t, 0x20242a, x, 2.25, sz * (W / 2 - t / 2));
        for (let x = -L / 2 + 0.7; x < L / 2 - 0.6; x += 1.3) if (sz < 0 || x < d0 - 0.6 || x > d1 + 0.6) P.box(1.18, 0.92, 0.03, glass, x, 2.25, sz * (W / 2 - 0.02));
        P.box(L, 0.42, t, WH, 0, 2.96, sz * (W / 2 - t / 2));
        P.box(L + 0.02, 0.07, t + 0.02, BL, 0, 1.76, sz * (W / 2 - t / 2));
      }
      P.box(0.06, 1.45, W - 0.2, glass, L / 2 - 0.03, 2.2, 0); P.box(0.12, 0.3, W, WH, L / 2 - 0.06, 3.02, 0); // ön cam
      P.box(0.06, 0.8, W - 0.4, glass, -L / 2 + 0.03, 2.3, 0); // arka cam
      P.box(0.22, 0.32, W + 0.04, 0x2a2a2a, L / 2 + 0.06, 0.55, 0); P.box(0.22, 0.32, W + 0.04, 0x2a2a2a, -L / 2 - 0.06, 0.55, 0); // tamponlar
      P.box(0.04, 0.3, W * 0.5, 0x3a3a3a, L / 2 + 0.02, 0.95, 0); for (let i = 0; i < 5; i++) P.box(0.05, 0.03, W * 0.48, 0x5a5a5a, L / 2 + 0.03, 0.84 + i * 0.05, 0); // ızgara
      P.box(0.05, 0.6, W * 0.7, 0x2a2a2a, -L / 2 - 0.01, 1.05, 0); for (let i = 0; i < 6; i++) P.box(0.06, 0.03, W * 0.66, 0x4a4a4a, -L / 2 - 0.02, 0.82 + i * 0.09, 0); // motor kapağı
      for (let i = 0; i < 7; i++) P.box(0.04, 0.04, 0.5, 0x6a6a6a, -L / 2 - 0.05, 1.3 + i * 0.22, -0.8); // arka merdiven
      P.box(0.12, 0.06, 0.7, 0x2a2a2a, d0 + 0.6, 0.32, W / 2 + 0.15); P.box(1.0, 0.06, 0.4, 0x2a2a2a, d0 + 0.6, 0.72, W / 2 - 0.25); // kapı basamakları
      P.box(0.06, 0.9, 0.04, chrome, d0 + 0.05, 1.55, W / 2 - 0.02); P.box(0.06, 0.9, 0.04, chrome, d1 - 0.05, 1.55, W / 2 - 0.02); // kapı tutamakları
      for (const sz of [-1, 1]) { P.box(0.1, 0.16, 0.05, 0x1a1a1a, L / 2 - 0.1, 2.6, sz * (W / 2 + 0.25)); P.box(0.03, 0.03, 0.3, 0x1a1a1a, L / 2 - 0.1, 2.68, sz * (W / 2 + 0.1)); } // aynalar
      // iç mekân: tahta zemin, sürücü köşesi, gösterge, direksiyon, nazar boncuğu
      const I = new Parts(); I.box(L - 0.2, 0.62, W - 0.2, 0x6a5038, 0, 0.81, 0); for (let x = -L / 2 + 0.3; x < L / 2; x += 0.42) I.box(0.02, 0.02, W - 0.22, 0x4a3828, x, 1.121, 0);
      I.box(0.5, 0.45, 0.5, 0x2a2a2a, S.home.driver[0], 1.34, S.home.driver[1]); I.box(0.08, 0.5, 0.5, 0x3a3030, S.home.driver[0] - 0.24, 1.77, S.home.driver[1]);
      I.box(0.45, 0.5, W - 0.3, 0x2a2c30, L / 2 - 0.35, 1.55, 0); I.cyl(0.2, 0.2, 0.04, 0x1a1a1a, S.home.driver[0] + 0.42, 1.9, S.home.driver[1], 0, 0, 1.0, 14);
      I.cyl(0.004, 0.004, 0.25, 0xd8d8d8, L / 2 - 0.2, 2.75, 0); I.sph(0.05, 0x1a5ad8, L / 2 - 0.2, 2.6, 0, 1, 1, 0.4, 10); I.sph(0.032, 0xffffff, L / 2 - 0.18, 2.6, 0, 1, 1, 0.4, 8); I.sph(0.016, 0x101a40, L / 2 - 0.16, 2.6, 0, 1, 1, 0.4, 6);
      I.box(0.03, 0.12, 0.22, 0xc8b070, L / 2 - 0.25, 1.84, 0.6); // gösterge üstü dua kartı
      o.interior = new THREE.Mesh(I.build(), this.mat()); o.interior.receiveShadow = true; grp.add(o.interior);
      // çatı: kar + bagaj rafı (çantalar, stepne, bidonlar)
      R.box(L, 0.12, W, WH, 0, 3.23, 0); R.box(L - 0.2, 0.08, W - 0.2, SNOW, 0, 3.32, 0);
      for (const sz of [-1, 1]) R.box(L * 0.7, 0.05, 0.05, 0x3a3a3a, -0.5, 3.55, sz * (W / 2 - 0.2)); for (let x = -3.9; x <= 2.9; x += 0.85) R.box(0.05, 0.05, W - 0.4, 0x3a3a3a, x, 3.55, 0);
      for (let x = -3.9; x <= 2.9; x += 1.7) for (const sz of [-1, 1]) R.box(0.05, 0.25, 0.05, 0x3a3a3a, x, 3.42, sz * (W / 2 - 0.2));
      R.cyl(0.5, 0.5, 0.25, 0x151515, -3.2, 3.72, 0, 0, 0, 0, 16); R.cyl(0.25, 0.25, 0.26, 0x5a5a5a, -3.2, 3.72, 0, 0, 0, 0, 10);
      R.box(0.9, 0.45, 0.55, 0x4a3a2a, -1.8, 3.8, -0.4); R.box(0.7, 0.4, 0.5, 0x2a4a3a, -1.7, 3.78, 0.45); R.box(0.6, 0.3, 0.8, 0x6a2a20, -0.6, 3.73, 0.1); R.box(0.3, 0.45, 0.2, 0x3a5a2a, 0.4, 3.8, -0.6); R.box(0.3, 0.45, 0.2, 0x3a5a2a, 0.4, 3.8, -0.3);
      R.box(1.2, 0.08, 0.8, 0x2a4a2a, 1.4, 3.62, 0.2); R.box(1.0, 0.4, 0.5, 0x7a7a72, 2.6, 3.5, 0); // branda + klima
      roofY = 3.3; smokeAt = 3.25;
      this.plane(grp, L * 0.96, L * 0.96 * 0.156, this.tx.livery, -0.2, 1.3, W / 2 + 0.006, 0);
      this.plane(grp, L * 0.96, L * 0.96 * 0.156, this.tx.livery, 0.2, 1.3, -W / 2 - 0.006, Math.PI);
      o.dest = this.plane(grp, W * 0.6, 0.22, Tex.ledSign('AKLİMAN'), L / 2 + 0.01, 3.0, 0, Math.PI / 2, { emissive: 0xffffff, emissiveIntensity: 0.6 }); o.dest.material.emissiveMap = o.dest.material.map;
      this.plane(grp, 0.52, 0.12, plateTex, L / 2 + 0.18, 0.5, 0, Math.PI / 2); this.plane(grp, 0.52, 0.12, plateTex, -L / 2 - 0.18, 0.5, 0, -Math.PI / 2);
      hx = L / 2 + 0.05; hy = 0.85; hz = W * 0.38;
      // zırh: 1 ön koçbaşı · 2 yan saç plakalar · 3 pencere kafesleri · 4 çatı dikenleri + arka kafes
      A[0].box(0.15, 0.6, W + 0.3, 0x4a4238, L / 2 + 0.3, 0.75, 0); for (const sz of [-1, 1]) A[0].box(0.9, 0.12, 0.12, 0x3a3228, L / 2 + 0.6, 0.6, sz * 0.9, 0.5 * sz); A[0].box(0.08, 0.6, 0.12, 0x6a6058, L / 2 + 0.38, 0.75, 0);
      for (const sz of [-1, 1]) { for (let x = -L / 2 + 0.6; x < L / 2 - 0.5; x += 1.55) if (sz < 0 || x < d0 - 0.8 || x > d1 + 0.5) A[1].box(1.5, 0.95, 0.06, [0x5a5048, 0x6a5a48, 0x4a4a44][Math.floor(Math.abs(x * 3)) % 3], x, 1.15, sz * (W / 2 + 0.04)); }
      for (const sz of [-1, 1]) for (let x = -L / 2 + 0.3; x < L / 2 - 0.3; x += 0.22) if (sz < 0 || x < d0 - 0.2 || x > d1 + 0.2) A[2].box(0.03, 0.95, 0.03, 0x2a2a2a, x, 2.25, sz * (W / 2 + 0.05));
      for (const sz of [-1, 1]) A[2].box(L - 0.4, 0.03, 0.03, 0x2a2a2a, 0, 2.0, sz * (W / 2 + 0.05));
      for (let x = -L / 2 + 0.4; x < L / 2; x += 0.6) for (const sz of [-1, 1]) A[3].cone(0.05, 0.35, 0x3a3a3a, x, 3.45, sz * (W / 2 - 0.05), 4);
      for (let z = -W / 2 + 0.2; z < W / 2; z += 0.25) A[3].box(0.03, 0.8, 0.03, 0x2a2a2a, -L / 2 - 0.05, 2.3, z);
    } else if (v.type === 'van') {
      const C = 0xd8d8d0, t = 0.07, y0 = 0.45, [d0, d1] = S.home.door;
      P.box(L - 0.4, 0.35, W - 0.2, 0x2a2c30, 0, 0.4, 0);
      P.box(1.3, 1.0, W, C, L / 2 - 0.65, y0 + 0.5, 0); P.box(0.7, 0.75, W - 0.06, glass, L / 2 - 0.55, 1.45, 0, 0, 0, 0.32); P.box(1.0, 0.1, W, C, L / 2 - 0.9, 1.9, 0); // kabin + ön cam
      P.box(L - 1.3, 1.9, t, C, -0.65, y0 + 0.95, -W / 2 + t / 2); // sol yük duvarı
      P.box(d0 + L / 2, 1.9, t, C, (-L / 2 + d0) / 2, y0 + 0.95, W / 2 - t / 2); P.box(L / 2 - 1.3 - d1, 1.9, t, C, (d1 + L / 2 - 1.3) / 2, y0 + 0.95, W / 2 - t / 2);
      P.box(t, 1.9, W, C, -L / 2 + t / 2, y0 + 0.95, 0); P.box(t, 1.9, W, C, L / 2 - 1.3, y0 + 0.95, 0); P.box(0.04, 1.8, 0.02, 0x8a8a84, -L / 2 - 0.01, y0 + 0.95, 0); // arka kapılar
      for (const sz of [-1, 1]) { P.box(0.6, 0.4, 0.03, glass, L / 2 - 0.9, 1.5, sz * (W / 2)); P.box(0.04, 0.15, 0.04, 0x1a1a1a, L / 2 - 0.3, 1.55, sz * (W / 2 + 0.15)); }
      P.box(0.15, 0.25, W + 0.04, 0x2a2a2a, L / 2 + 0.05, 0.5, 0); P.box(0.15, 0.25, W + 0.04, 0x2a2a2a, -L / 2 - 0.05, 0.5, 0); P.box(0.04, 0.2, W * 0.5, 0x3a3a3a, L / 2 + 0.02, 0.85, 0);
      for (let i = 0; i < 9; i++) P.box(0.2 + Math.random() * 0.3, 0.1 + Math.random() * 0.15, 0.02, 0x7a4a2a, -2 + Math.random() * 3.5, 0.6 + Math.random() * 0.4, (Math.random() < 0.5 ? 1 : -1) * (W / 2 + 0.005)); // pas
      const I = new Parts(); I.box(L - 1.5, 0.05, W - 0.16, 0x5a4a38, -0.6, 0.445, 0); I.box(0.5, 0.4, 0.5, 0x2a2a2a, S.home.driver[0], 0.7, S.home.driver[1]); I.cyl(0.18, 0.18, 0.04, 0x1a1a1a, S.home.driver[0] + 0.4, 1.2, S.home.driver[1], 0, 0, 1.0, 12);
      I.sph(0.04, 0x1a5ad8, L / 2 - 0.4, 1.75, 0, 1, 1, 0.4, 8); I.sph(0.026, 0xffffff, L / 2 - 0.38, 1.75, 0, 1, 1, 0.4, 6);
      o.interior = new THREE.Mesh(I.build(), this.mat()); grp.add(o.interior);
      R.box(L - 1.3, 0.1, W, C, -0.65, 2.4, 0); R.box(L - 1.4, 0.07, W - 0.1, SNOW, -0.65, 2.48, 0); R.box(1.3, 0.1, W, C, L / 2 - 0.65, 1.97, 0); R.box(1.1, 0.06, W - 0.2, SNOW, L / 2 - 0.65, 2.04, 0);
      R.box(1.4, 0.06, 1.2, 0x3a3a3a, -1.0, 2.5, 0); R.box(0.6, 0.35, 0.5, 0x4a3a2a, -1.2, 2.7, -0.2); R.cyl(0.38, 0.38, 0.2, 0x151515, -0.2, 2.6, 0.2, 0, 0, 0, 14);
      roofY = 2.45; smokeAt = 2.45;
      this.plane(grp, 2.6, 0.65, this.tx.liveryVan, -0.8, 1.55, -W / 2 - 0.006, Math.PI);
      this.plane(grp, 0.52, 0.12, plateTex, L / 2 + 0.13, 0.5, 0, Math.PI / 2); this.plane(grp, 0.52, 0.12, plateTex, -L / 2 - 0.13, 0.5, 0, -Math.PI / 2);
      hx = L / 2 + 0.06; hy = 0.8; hz = W * 0.36;
      A[0].box(0.12, 0.5, W + 0.2, 0x4a4238, L / 2 + 0.25, 0.65, 0); for (const sz of [-1, 1]) A[0].box(0.6, 0.1, 0.1, 0x3a3228, L / 2 + 0.4, 0.55, sz * 0.7, 0.5 * sz);
      for (const sz of [-1, 1]) for (let x = -L / 2 + 0.6; x < L / 2 - 1.4; x += 1.3) if (sz < 0 || x < d0 - 0.7 || x > d1 + 0.6) A[1].box(1.2, 0.9, 0.05, 0x5a5048, x, 1.1, sz * (W / 2 + 0.035));
      for (let z = -W / 2 + 0.15; z < W / 2; z += 0.18) A[2].box(0.03, 0.7, 0.03, 0x2a2a2a, L / 2 - 0.25, 1.45, z);
      for (let x = -L / 2 + 0.3; x < L / 2 - 1.4; x += 0.5) for (const sz of [-1, 1]) A[3].cone(0.04, 0.3, 0x3a3a3a, x, 2.6, sz * (W / 2 - 0.05), 4);
    } else if (v.type === 'jeep') {
      const C = 0x55603f;
      P.box(L, 0.65, W, C, 0, 0.8, 0); P.box(1.2, 0.2, W - 0.1, C, L / 2 - 0.65, 1.2, 0); P.box(0.08, 0.6, W - 0.1, 0x2a2e26, L / 2 - 1.3, 1.45, 0, 0, 0, 0.12); P.box(0.04, 0.5, W - 0.25, glass, L / 2 - 1.28, 1.45, 0, 0, 0, 0.12);
      P.box(L * 0.55, 0.78, W - 0.04, 0x4e5a40, -L * 0.2, 1.52, 0); for (const sz of [-1, 1]) P.box(L * 0.42, 0.35, 0.03, glass, -L * 0.15, 1.62, sz * (W / 2 - 0.01));
      P.box(0.12, 0.25, W + 0.08, 0x2a2a2a, L / 2 + 0.03, 0.55, 0); P.box(0.12, 0.25, W + 0.08, 0x2a2a2a, -L / 2 - 0.03, 0.55, 0);
      P.cyl(0.38, 0.38, 0.24, 0x151515, -L / 2 - 0.14, 1.0, 0, 0, 0, Math.PI / 2, 14); P.box(0.3, 0.45, 0.15, 0x3a4a2a, -L / 2 - 0.1, 1.0, W * 0.32);
      for (const sz of [-1, 1]) { P.cyl(0.1, 0.1, 0.05, 0xb8b8b0, L / 2 + 0.01, 0.9, sz * 0.62, 0, 0, Math.PI / 2, 10); P.box(0.5, 0.06, 0.25, C, L / 2 - 0.4, 1.14, sz * (W / 2 + 0.06)); }
      R.box(L * 0.53, 0.06, W * 0.96, SNOW, -L * 0.2, 1.94, 0); R.box(0.9, 0.05, W * 0.9, SNOW, L * 0.33, 1.32, 0);
      this.plane(grp, 0.52, 0.12, plateTex, L / 2 + 0.1, 0.55, 0, Math.PI / 2);
      hy = 0.9; hz = W * 0.33; roofY = 1.95;
      A[0].box(0.12, 0.5, W + 0.1, 0x3a3a34, L / 2 + 0.2, 0.75, 0); A[1].box(L * 0.5, 0.5, 0.05, 0x5a5048, -L * 0.1, 0.95, W / 2 + 0.03); A[1].box(L * 0.5, 0.5, 0.05, 0x5a5048, -L * 0.1, 0.95, -W / 2 - 0.03);
      for (let z = -W / 2 + 0.2; z < W / 2; z += 0.16) A[2].box(0.03, 0.5, 0.03, 0x2a2a2a, L / 2 - 1.22, 1.45, z); for (let x = -L / 2 + 0.3; x < 0.2; x += 0.4) A[3].cone(0.04, 0.25, 0x3a3a3a, x, 2.05, 0, 4);
    } else if (v.type === 'niva') {
      const C = 0x8a2a22;
      P.box(L, 0.62, W, C, 0, 0.72, 0); P.box(L * 0.62, 0.55, W - 0.06, C, -L * 0.14, 1.3, 0); for (const sz of [-1, 1]) P.box(L * 0.55, 0.4, 0.03, glass, -L * 0.12, 1.32, sz * (W / 2 - 0.02));
      P.box(0.05, 0.45, W - 0.2, glass, L * 0.17, 1.3, 0, 0, 0, 0.35); P.box(0.04, 0.42, W - 0.25, glass, -L / 2 + 0.03, 1.3, 0);
      P.box(0.1, 0.18, W + 0.04, 0x8a8a8a, L / 2 + 0.03, 0.5, 0); P.box(0.1, 0.18, W + 0.04, 0x8a8a8a, -L / 2 - 0.03, 0.5, 0); P.box(0.04, 0.15, W * 0.5, 0x2a2a2a, L / 2 + 0.01, 0.82, 0);
      for (const sz of [-1, 1]) P.cyl(0.08, 0.08, 0.04, 0xd8d0b0, L / 2 + 0.01, 0.82, sz * 0.55, 0, 0, Math.PI / 2, 10);
      R.box(L * 0.6, 0.07, W * 0.92, SNOW, -L * 0.14, 1.62, 0); R.box(L * 0.5, 0.05, 0.05, 0x2a2a2a, -L * 0.14, 1.68, W * 0.4); R.box(L * 0.5, 0.05, 0.05, 0x2a2a2a, -L * 0.14, 1.68, -W * 0.4);
      this.plane(grp, 0.52, 0.12, plateTex, L / 2 + 0.09, 0.5, 0, Math.PI / 2);
      hy = 0.82; hz = W * 0.32; roofY = 1.62;
      A[0].box(0.1, 0.4, W, 0x3a3a34, L / 2 + 0.15, 0.65, 0); A[1].box(L * 0.6, 0.4, 0.04, 0x5a5048, -L * 0.1, 0.85, W / 2 + 0.03); A[1].box(L * 0.6, 0.4, 0.04, 0x5a5048, -L * 0.1, 0.85, -W / 2 - 0.03);
      for (let z = -W / 2 + 0.2; z < W / 2; z += 0.16) A[2].box(0.03, 0.45, 0.03, 0x2a2a2a, L * 0.2, 1.3, z); A[3].box(L * 0.5, 0.15, 0.15, 0x3a3a3a, -L * 0.14, 1.75, 0);
    } else if (v.type === 'sedan') {
      const C = 0xcfc6a8;
      P.box(L, 0.55, W, C, 0, 0.62, 0); P.box(L * 0.45, 0.48, W * 0.92, glass, -L * 0.05, 1.14, 0); P.box(L * 0.43, 0.06, W * 0.9, C, -L * 0.05, 1.4, 0);
      for (const sz of [-1, 1]) P.box(L * 0.06, 0.48, 0.05, C, -L * 0.05, 1.14, sz * W * 0.44);
      P.box(0.1, 0.16, W + 0.04, chrome, L / 2 + 0.02, 0.48, 0); P.box(0.1, 0.16, W + 0.04, chrome, -L / 2 - 0.02, 0.48, 0); P.box(0.04, 0.14, W * 0.55, 0x3a3a3a, L / 2 + 0.03, 0.72, 0);
      for (const sz of [-1, 1]) { P.box(0.04, 0.12, 0.3, 0xd8d0b0, L / 2 + 0.02, 0.72, sz * 0.6); P.box(0.04, 0.12, 0.35, 0x8a1a14, -L / 2 - 0.02, 0.72, sz * 0.55); P.box(L, 0.03, 0.02, chrome, 0, 0.8, sz * (W / 2 + 0.005)); }
      R.box(L * 0.42, 0.07, W * 0.86, SNOW, -L * 0.05, 1.46, 0); R.box(L * 0.24, 0.05, W * 0.9, SNOW, L * 0.36, 0.92, 0); R.box(L * 0.16, 0.05, W * 0.9, SNOW, -L * 0.42, 0.92, 0);
      this.plane(grp, 0.52, 0.12, plateTex, L / 2 + 0.08, 0.48, 0, Math.PI / 2); this.plane(grp, 0.52, 0.12, plateTex, -L / 2 - 0.08, 0.6, 0, -Math.PI / 2);
      hy = 0.72; hz = W * 0.35; roofY = 1.45;
      A[0].box(0.1, 0.4, W, 0x3a3a34, L / 2 + 0.15, 0.6, 0); A[1].box(L * 0.7, 0.35, 0.04, 0x5a5048, 0, 0.7, W / 2 + 0.03); A[1].box(L * 0.7, 0.35, 0.04, 0x5a5048, 0, 0.7, -W / 2 - 0.03);
      for (let z = -W / 2 + 0.2; z < W / 2; z += 0.16) A[2].box(0.03, 0.45, 0.03, 0x2a2a2a, L * 0.18, 1.14, z); A[3].box(L * 0.4, 0.1, 0.1, 0x3a3a3a, -L * 0.05, 1.55, 0);
    } else { // zırhlı polis kamyoneti
      const C = 0x22304a;
      P.box(L, 0.9, W, C, 0, 0.95, 0); P.box(L * 0.4, 0.75, W * 0.98, C, L * 0.18, 1.78, 0); P.box(0.05, 0.5, W * 0.86, glass, L * 0.38 + 0.01, 1.8, 0, 0, 0, 0.18);
      for (const sz of [-1, 1]) { P.box(L * 0.3, 0.38, 0.03, glass, L * 0.18, 1.82, sz * W * 0.49); P.box(L * 0.55, 0.5, 0.08, 0x2a3850, -L * 0.22, 1.65, sz * (W / 2 - 0.04)); P.box(L, 0.08, 0.02, 0xe8eef5, 0, 1.15, sz * (W / 2 + 0.005)); }
      P.box(0.08, 0.5, W, 0x2a3850, -L / 2 + 0.04, 1.65, 0); P.box(L * 0.52, 0.06, W - 0.2, 0x1a2030, -L * 0.22, 1.42, 0);
      P.box(0.15, 0.5, W + 0.2, 0x2a2a2a, L / 2 + 0.1, 0.7, 0); for (let i = -2; i <= 2; i++) P.box(0.08, 0.6, 0.06, 0x2a2a2a, L / 2 + 0.22, 0.9, i * 0.4);
      for (let z = -W * 0.45; z < W * 0.46; z += 0.12) P.box(0.03, 0.5, 0.025, 0x1a1a1a, L * 0.38 + 0.06, 1.8, z); // ön cam kafesi
      R.box(L * 0.38, 0.07, W * 0.96, SNOW, L * 0.18, 2.18, 0);
      o.bar = []; const lb = new Parts(); lb.box(0.3, 0.12, W * 0.7, 0x1a1a1a, L * 0.22, 2.22, 0); grp.add(new THREE.Mesh(lb.build(), this.mat()));
      for (const sz of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, W * 0.3), new THREE.MeshBasicMaterial({ color: sz < 0 ? 0x200000 : 0x000020, toneMapped: false })); m.position.set(L * 0.22, 2.3, sz * W * 0.18); grp.add(m); o.bar.push(m); }
      this.plane(grp, 2.0, 0.5, this.tx.police, -L * 0.15, 0.95, W / 2 + 0.008, 0); this.plane(grp, 2.0, 0.5, this.tx.police, L * 0.15, 0.95, -W / 2 - 0.008, Math.PI);
      this.plane(grp, 0.52, 0.12, plateTex, L / 2 + 0.2, 0.62, 0, Math.PI / 2);
      hy = 0.85; hz = W * 0.34; roofY = 2.2;
      A[0].box(0.12, 0.7, W + 0.3, 0x3a3a34, L / 2 + 0.35, 0.8, 0); A[1].box(L * 0.5, 0.45, 0.05, 0x4a4a44, -L * 0.22, 2.12, W / 2 - 0.02); A[1].box(L * 0.5, 0.45, 0.05, 0x4a4a44, -L * 0.22, 2.12, -W / 2 + 0.02);
      for (const sz of [-1, 1]) for (let x = L * 0.05; x < L * 0.33; x += 0.12) A[2].box(0.025, 0.4, 0.025, 0x1a1a1a, x, 1.82, sz * (W * 0.5 + 0.02)); for (let x = -L / 2 + 0.3; x < 0; x += 0.45) for (const sz of [-1, 1]) A[3].cone(0.05, 0.3, 0x3a3a3a, x, 2.0, sz * (W / 2 - 0.05), 4);
    }
    o.mat = this.mat(); o.body = new THREE.Mesh(P.build(), o.mat); o.body.castShadow = true; o.body.receiveShadow = true; grp.add(o.body);
    o.roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25, transparent: true }); o.roof = new THREE.Mesh(R.build(), o.roofMat); o.roof.castShadow = true; o.roof.receiveShadow = true; grp.add(o.roof);
    o.armor = A.map(a => { const g = a.build(); if (!g) return null; const m = new THREE.Mesh(g, this.mat()); m.castShadow = true; m.visible = false; grp.add(m); return m; });
    o.roofY = roofY; o.smokeAt = smokeAt;
    const wr = S.wheelR || 0.34, wg = new THREE.CylinderGeometry(wr, wr, 0.28, 16); wg.rotateX(Math.PI / 2);
    const wm = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 }), hubM = new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.45, metalness: 0.7 });
    o.wheels = [];
    const axles = v.type === 'bus' ? [L * 0.33, -L * 0.3] : [L * 0.32, -L * 0.32];
    for (const ax of axles) for (const sz of [1, -1]) {
      const piv = new THREE.Group(); piv.position.set(ax, wr, sz * (W / 2 - 0.12)); grp.add(piv);
      const w = new THREE.Mesh(wg, wm); w.castShadow = true; piv.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.55, wr * 0.55, 0.3, 10), hubM); hub.rotation.x = Math.PI / 2; w.add(hub);
      const sp1 = new THREE.Mesh(new THREE.BoxGeometry(wr * 1.0, 0.05, 0.31), hubM); w.add(sp1);
      o.wheels.push({ piv, w, front: ax > 0 });
    }
    const headMat = new THREE.MeshBasicMaterial({ color: 0x333028, toneMapped: false }), tailMat = new THREE.MeshBasicMaterial({ color: 0x2a0806, toneMapped: false });
    o.cones = [];
    for (const sz of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), headMat); h.rotation.y = Math.PI / 2; h.position.set(hx, hy, sz * hz); grp.add(h);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), tailMat); t.rotation.y = -Math.PI / 2; t.position.set(-L / 2 - 0.06, hy, sz * hz); grp.add(t);
      const c = new LightCone(this.scene, 0xfff2d6, 0.33, 0.13); o.cones.push({ c, sz });
    }
    Object.assign(o, { headMat, tailMat, hx, hy, hz });
    return o;
  }
  // mobilya modeli: sol duvara yaslı (önü +Z'ye bakar); sağ taraftakiler 180° döner
  furnGeo(type) {
    const P = new Parts(), W = FURN_W[type] || 1.2, wood = 0x6a4a2e, dk = 0x3a2a1c;
    switch (type) {
      case 'soba': P.box(0.55, 0.55, 0.45, 0x1e1e1e, 0, 0.38, 0); P.box(0.6, 0.05, 0.5, 0x2a2a2a, 0, 0.68, 0); for (const sx of [-0.22, 0.22]) for (const sz of [-0.16, 0.16]) P.box(0.05, 0.12, 0.05, 0x1a1a1a, sx, 0.06, sz);
        P.cyl(0.07, 0.07, 2.4, 0x2a2a2a, 0.12, 1.9, -0.08, 0, 0, 0, 10); P.box(0.3, 0.02, 0.3, 0x3a3a3a, 0.12, 0.71, -0.08); P.cyl(0.15, 0.15, 0.03, 0x4a4a4a, -0.12, 0.72, 0.05, 0, 0, 0, 12); // boru + çaydanlık altlığı
        P.cyl(0.1, 0.12, 0.18, 0xc8c8c0, -0.12, 0.83, 0.05, 0, 0, 0, 12); P.cyl(0.07, 0.08, 0.12, 0xc8c8c0, -0.12, 0.98, 0.05, 0, 0, 0, 10); // çaydanlık (demlik üstte)
        for (let i = 0; i < 5; i++) P.cyl(0.06, 0.06, 0.4, 0x5a3a20, 0.45, 0.06 + (i % 3) * 0.11, -0.12 + Math.floor(i / 3) * 0.13, 0, 0, Math.PI / 2, 6); break;
      case 'ranza': for (const sx of [-0.85, 0.85]) for (const sz of [-0.22, 0.22]) P.box(0.06, 1.95, 0.06, wood, sx, 0.98, sz);
        for (const y of [0.35, 1.25]) { P.box(1.75, 0.08, 0.5, wood, 0, y, 0); P.box(1.65, 0.12, 0.44, 0x8a8478, 0, y + 0.1, 0); P.box(1.1, 0.06, 0.46, y < 1 ? 0x6a2a2a : 0x2a4a6a, -0.25, y + 0.18, 0); P.box(0.32, 0.1, 0.36, 0xd8d2c4, 0.62, y + 0.2, 0); }
        for (let i = 0; i < 4; i++) P.box(0.04, 0.04, 0.4, wood, 0.85, 0.5 + i * 0.32, 0.25); P.box(0.4, 0.3, 0.02, 0xd8c8a0, -0.4, 1.6, -0.24); break; // merdiven + duvardaki çocuk resmi
      case 'dolap': P.box(1.05, 1.6, 0.04, dk, 0, 0.8, -0.2); for (const sx of [-0.5, 0.5]) P.box(0.05, 1.6, 0.45, wood, sx, 0.8, 0);
        for (let i = 0; i < 4; i++) { const y = 0.05 + i * 0.5; P.box(1.0, 0.04, 0.42, wood, 0, y, 0); if (i < 3) for (let k = 0; k < 5; k++) { if ((i + k) % 3 === 2) P.box(0.12, 0.22, 0.12, [0xd8a040, 0x8a2a22, 0x3a6a3a][k % 3], -0.38 + k * 0.19, y + 0.13, 0.02); else P.cyl(0.05, 0.05, 0.12, [0xb8b8b0, 0xc8a050, 0x8a8a84][k % 3], -0.38 + k * 0.19, y + 0.08, 0.04, 0, 0, 0, 8); } }
        P.cyl(0.1, 0.1, 0.32, 0x4a7aaa, 0.35, 1.72, 0, 0, 0, 0, 10); break; // üstte su bidonu
      case 'bus_tezgah': P.box(1.2, 0.06, 0.5, 0x5a4030, 0, 0.88, 0); for (const sx of [-0.55, 0.55]) for (const sz of [-0.2, 0.2]) P.box(0.05, 0.85, 0.05, dk, sx, 0.43, sz); P.box(1.15, 0.04, 0.45, dk, 0, 0.3, 0);
        P.box(0.16, 0.12, 0.12, 0x3a4a6a, -0.4, 0.97, 0.12); P.box(0.04, 0.04, 0.2, 0x8a8a8a, -0.4, 1.04, 0.12); P.box(0.4, 0.18, 0.2, 0xa82a22, 0.25, 0.32 + 0.1, 0.0); P.box(0.3, 0.025, 0.06, 0x6a6a6a, 0.1, 0.92, 0.05, 0.6);
        P.box(1.1, 0.6, 0.02, 0x6a5a40, 0, 1.45, -0.24); for (let i = 0; i < 5; i++) P.box(0.04, 0.25, 0.03, [0x8a8a8a, 0xa82a22, 0x6a6a6a][i % 3], -0.4 + i * 0.2, 1.42, -0.22); // alet panosu
        P.cyl(0.08, 0.08, 0.22, 0x3a5a3a, 0.45, 1.0, 0.1, 0, 0, 0, 8); break; // kaynak tüpü
      case 'kitaplik': P.box(1.05, 1.7, 0.03, dk, 0, 0.85, -0.15); for (const sx of [-0.5, 0.5]) P.box(0.04, 1.7, 0.32, wood, sx, 0.85, 0);
        for (let i = 0; i < 5; i++) { const y = 0.03 + i * 0.41; P.box(1.0, 0.03, 0.3, wood, 0, y, 0); if (i < 4) { let x = -0.45; let k = i * 7; while (x < 0.42) { const bw = 0.035 + ((k * 37) % 5) * 0.008, bh = 0.2 + ((k * 13) % 6) * 0.025; P.box(bw, bh, 0.22, [0x8a2a22, 0x2a4a7a, 0x3a5a3a, 0xc8b070, 0x5a3a5a, 0xd8d0c0, 0x7a5a2a][k % 7], x + bw / 2, y + 0.015 + bh / 2, 0.02); x += bw + 0.006; k++; } } }
        break;
      case 'gaz_lambasi': P.cyl(0.006, 0.006, 0.45, 0x2a2a2a, 0, 2.15, 0, 0, 0, 0, 4); P.cyl(0.07, 0.09, 0.05, 0x3a3a3a, 0, 1.92, 0, 0, 0, 0, 10); P.cyl(0.08, 0.08, 0.04, 0x3a3a3a, 0, 1.68, 0, 0, 0, 0, 10); break;
    }
    return P.build();
  }
  syncFurniture(v, o) {
    const key = v.slots.join('|'); if (key === o.furnKey) return; o.furnKey = key;
    if (o.furn) { o.grp.remove(o.furn); o.furn.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    o.furn = new THREE.Group(); o.grp.add(o.furn); o.stoveGlow = []; o.lampMeshes = [];
    const H = v.spec.home, fm = this.mat(), floorY = v.type === 'bus' ? 1.12 : 0.47;
    v.slots.forEach((t, i) => {
      if (!t) return;
      const [sx, s0] = H.slots[i], sz = Math.sign(s0) * (v.spec.wid / 2 - 0.14 - 0.25), m = new THREE.Mesh(this.furnGeo(t), fm);
      m.position.set(sx, floorY, t === 'gaz_lambasi' ? 0 : sz); m.rotation.y = s0 < 0 ? 0 : Math.PI; m.castShadow = true; m.receiveShadow = true; o.furn.add(m);
      if (t === 'soba') { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false })); g.position.set(sx, floorY + 0.38, sz + Math.sign(-s0) * 0.231); g.rotation.y = s0 < 0 ? 0 : Math.PI; o.furn.add(g); o.stoveGlow.push({ mesh: g, sx, sz });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2a })); cap.position.set(sx + (s0 < 0 ? 0.12 : -0.12), floorY + 3.12, sz + (s0 < 0 ? -0.08 : 0.08)); o.furn.add(cap); o.chimney = { x: cap.position.x, y: cap.position.y + 0.1, z: cap.position.z }; }
      if (t === 'gaz_lambasi') { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false })); g.position.set(sx, floorY + 1.8, 0); o.furn.add(g); o.lampMeshes.push({ mesh: g, sx }); }
    });
    if (!v.slots.includes('soba')) o.chimney = null;
  }
  update(dt, vehicles, alpha, groundY, pl, sun, t = 0) {
    let lead = null, ld = 1e9, homeBest = null, hb = 40;
    for (const v of vehicles) {
      const o = this.items.get(v.id); if (!o) continue;
      const x = lerp(v.prevX, v.x, alpha), z = lerp(v.prevZ, v.z, alpha), rot = lerpAngle(v.prevRot, v.rot, alpha);
      o.grp.position.set(x, groundY(x, z, -1, 0) - 0.02, z); o.grp.rotation.y = rot;
      o.pitch = damp(o.pitch || 0, clamp((v.speed - (o.lastSpeed || 0)) / Math.max(dt, 1e-3) * -0.004, -0.04, 0.04), 6, dt); o.lastSpeed = v.speed;
      o.grp.rotation.z = o.pitch + (v.engine ? Math.sin(performance.now() * 0.05) * 0.003 : 0);
      for (const w of o.wheels) { w.w.rotation.z = -v.wheel; if (w.front) w.piv.rotation.y = -v.steer * 0.45; }
      const on = v.lights && v.health > 0 ? 1 : 0;
      o.headMat.color.setRGB(on ? 5 : 0.2, on ? 4.6 : 0.19, on ? 3.8 : 0.16);
      o.tailMat.color.setRGB(on || v.speed < -0.1 ? 3 : 0.16, 0.05, 0.03);
      const fx = Math.cos(rot), fz = -Math.sin(rot), rx = Math.sin(rot), rz = Math.cos(rot);
      for (const { c, sz } of o.cones) { _v.set(x + fx * o.hx + rx * sz * o.hz, o.hy, z + fz * o.hx + rz * sz * o.hz); _v2.set(_v.x + fx * 14, 0, _v.z + fz * 14); c.update(_v, _v2, 15, on * (0.45 + 0.55 * sun.night)); }
      const dmg = 1 - v.health / 100; o.mat.color.setRGB(1 - dmg * 0.55, 1 - dmg * 0.6, 1 - dmg * 0.62);
      o.armor.forEach((m, i) => { if (m) m.visible = v.armor > i; });
      if (o.bar) { const ph = Math.floor(t * 6) % 2, act = v.engine && v.lights; o.bar[0].material.color.setRGB(act && ph ? 6 : 0.15, 0.02, 0.02); o.bar[1].material.color.setRGB(0.02, 0.05, act && !ph ? 6 : 0.15); }
      if (o.dest) o.dest.material.emissiveIntensity = v.engine ? 1.2 : 0.15;
      // ev-araç: içerideyken çatı saydam, mobilyalar, soba ve lamba
      if (v.slots) {
        this.syncFurniture(v, o);
        const inside = pl && pl.inVeh === v.id, near = pl && !pl.vehicle && Math.hypot(pl.x - v.x, pl.z - v.z) < v.spec.len / 2 + 1.5 && !v.driver;
        o.roofOp = damp(o.roofOp, inside ? 0 : near ? 0.35 : 1, 8, dt);
        const op = o.roofOp < 0.02 ? 0 : o.roofOp > 0.99 ? 1 : o.roofOp; o.roof.visible = op > 0; o.roofMat.opacity = op; o.roofMat.depthWrite = op > 0.97;
        const fl = v.stove > 0 ? 0.75 + 0.25 * noise1(t * 9 + x) : 0;
        for (const g of o.stoveGlow) g.mesh.material.color.setRGB(3.5 * fl, 1.3 * fl, 0.3 * fl);
        for (const g of o.lampMeshes) g.mesh.material.color.setRGB(v.lamp ? 4 : 0.1, v.lamp ? 2.6 : 0.08, v.lamp ? 1.2 : 0.05);
        const d = pl ? Math.hypot(v.x - pl.x, v.z - pl.z) : 99;
        if (!v.driver && d < hb && (o.stoveGlow.length && v.stove > 0 || (o.lampMeshes.length && v.lamp))) { hb = d; homeBest = { v, o, x, z, rot, fl }; }
      }
      if (on) { const d = pl ? (v.driver === pl.id ? -1 : Math.hypot(v.x - pl.x, v.z - pl.z)) : 0; if (d < ld) { ld = d; lead = { v, x, z, fx, fz, o }; } }
    }
    if (lead && ld < 40) {
      const { x, z, fx, fz, o } = lead;
      this.spot.position.set(x + fx * (o.hx + 0.2), o.hy + 0.3, z + fz * (o.hx + 0.2)); this.spot.target.position.set(x + fx * 16, 0, z + fz * 16); this.spot.target.updateMatrixWorld();
      this.spot.intensity = damp(this.spot.intensity, 70, 12, dt);
    } else this.spot.intensity = damp(this.spot.intensity, 0, 12, dt);
    // en yakın ev-aracın lamba/soba ışığı
    if (homeBest) {
      const { v, o, x, z, rot, fl } = homeBest, c = Math.cos(rot), s = Math.sin(rot), W = (lx, ly, lz) => _v.set(x + lx * c + lz * s, o.grp.position.y + ly, z - lx * s + lz * c);
      if (o.lampMeshes.length && v.lamp) { const g = o.lampMeshes[0]; this.lampLight.position.copy(W(g.sx, v.type === 'bus' ? 2.7 : 2.0, 0)); this.lampLight.intensity = damp(this.lampLight.intensity, 7 * (0.9 + 0.1 * noise1(t * 7)), 8, dt); } else this.lampLight.intensity = damp(this.lampLight.intensity, 0, 8, dt);
      if (o.stoveGlow.length && v.stove > 0) { const g = o.stoveGlow[0]; this.stoveLight.position.copy(W(g.sx, v.type === 'bus' ? 1.5 : 0.9, g.sz * 0.4)); this.stoveLight.intensity = 6 * fl; } else this.stoveLight.intensity = damp(this.stoveLight.intensity, 0, 8, dt);
    } else { this.lampLight.intensity = damp(this.lampLight.intensity, 0, 8, dt); this.stoveLight.intensity = damp(this.stoveLight.intensity, 0, 8, dt); }
    this.lampLight.visible = this.lampLight.intensity > 0.05; this.stoveLight.visible = this.stoveLight.intensity > 0.05;
  }
  chimneyWorld(v) { // soba bacası ağzı (duman için)
    const o = this.items.get(v.id); if (!o || !o.chimney) return null;
    const c = Math.cos(v.rot), s = Math.sin(v.rot), h = o.chimney;
    return { x: v.x + h.x * c + h.z * s, y: o.grp.position.y + h.y, z: v.z - h.x * s + h.z * c };
  }
}

/* ===================== 16. YAPILAR (barikat, metal duvar, tel, ateş, varil, direk, tezgâh) ===================== */
class StructView {
  constructor(scene) {
    this.scene = scene; this.items = new Map(); this.mat = patchCut(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.15 }));
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x7fe08a, transparent: true, opacity: 0.38, depthWrite: false });
    this.geos = {}; this.ghost = null; this.ghostType = null;
    this.poleLight = new THREE.PointLight(0xfff0d0, 0, 18, 1.4); scene.add(this.poleLight);
    this.poleHeads = [];
  }
  geo(type) {
    if (this.geos[type]) return this.geos[type];
    const P = new Parts(), wood = 0x6a4a2e, wdk = 0x4a3420, rust = 0x6a5040;
    switch (type) {
      case 'barikat': for (let i = 0; i < 5; i++) P.box(1.75, 0.2, 0.06, i % 2 ? wood : wdk, 0, 0.25 + i * 0.36, 0, 0, 0, (i % 2 ? 0.06 : -0.05)); for (const sx of [-0.7, 0.7]) P.box(0.1, 1.95, 0.1, wdk, sx, 0.98, -0.08); P.box(0.08, 2.0, 0.06, wood, 0, 1.0, 0.05, 0, 0, 0.75); P.box(0.08, 2.0, 0.06, wood, 0, 1.0, 0.05, 0, 0, -0.75); for (let i = 0; i < 8; i++) P.box(0.02, 0.02, 0.02, 0x8a8a8a, -0.7 + (i % 2) * 1.4, 0.25 + Math.floor(i / 2) * 0.36, 0.04); break;
      case 'metal_duvar': for (let i = 0; i < 3; i++) P.box(0.82, 2.1, 0.06, [0x5a5048, 0x6a6058, 0x4e4a44][i], -0.8 + i * 0.8, 1.05, (i % 2) * 0.03, 0, 0, (i - 1) * 0.02); for (let i = 0; i < 20; i++) P.sph(0.018, 0x8a8070, -1.1 + (i % 10) * 0.24, 0.2 + Math.floor(i / 10) * 1.7, 0.05, 1, 1, 1, 4);
        for (let i = 0; i < 6; i++) P.box(0.15 + Math.random() * 0.25, 0.1 + Math.random() * 0.3, 0.01, rust, -1.0 + Math.random() * 2, 0.3 + Math.random() * 1.5, 0.045); for (const sx of [-1.15, 1.15]) P.box(0.08, 2.2, 0.35, 0x3a3a3a, sx, 1.1, -0.1); break;
      case 'tel_tuzak': for (const sx of [-1.0, 0, 1.0]) { P.box(0.05, 0.9, 0.05, wdk, sx, 0.45, 0, 0, 0, 0.6); P.box(0.05, 0.9, 0.05, wdk, sx, 0.45, 0, 0, 0, -0.6); }
        for (let k = 0; k < 3; k++) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU * 3, x = -1.05 + i * 0.09; P.box(0.09, 0.012, 0.012, 0x9a9a98, x, 0.45 + Math.sin(a) * 0.3 + k * 0.03, Math.cos(a) * 0.3 * (k - 1) * 0.6, 0, 0, Math.cos(a) * 0.8); } break;
      case 'kamp_atesi': for (let i = 0; i < 4; i++) P.cyl(0.06, 0.06, 0.8, 0x2a1a10, 0, 0.12, 0, Math.PI / 2, i * Math.PI / 4, 0.3); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; P.sph(0.12, 0x4a4844, Math.cos(a) * 0.45, 0.06, Math.sin(a) * 0.45, 1.2, 0.7, 1, 6); } P.cyl(0.33, 0.33, 0.03, 0x0e0a08, 0, 0.02, 0, 0, 0, 0, 12);
        P.box(0.04, 0.9, 0.04, 0x2a2a2a, -0.45, 0.45, 0); P.box(0.04, 0.9, 0.04, 0x2a2a2a, 0.45, 0.45, 0); P.box(0.94, 0.03, 0.03, 0x2a2a2a, 0, 0.9, 0); P.cyl(0.12, 0.1, 0.18, 0x3a3a3a, 0, 0.7, 0, 0, 0, 0, 10); break; // üç ayak + kazan
      case 'su_varili': P.cyl(0.36, 0.34, 0.95, 0x3a5a7a, 0, 0.48, 0, 0, 0, 0, 14); for (const y of [0.25, 0.7]) P.cyl(0.37, 0.37, 0.04, 0x2a4a6a, 0, y, 0, 0, 0, 0, 14); P.cyl(0.5, 0.3, 0.12, 0x6a6a6a, 0, 1.0, 0, 0, 0, 0, 14); P.box(0.8, 0.02, 0.8, 0x8a8a8a, 0, 1.06, 0, 0.785); break; // huni
      case 'isik_diregi': P.cyl(0.06, 0.09, 4.2, 0x4a3a2a, 0, 2.1, 0, 0, 0, 0, 8); P.box(0.7, 0.06, 0.06, 0x3a3a3a, 0.25, 4.1, 0); P.box(0.3, 0.15, 0.2, 0x2a2a2a, 0.5, 4.0, 0); P.box(0.3, 0.25, 0.2, 0x3a4a3a, 0, 0.6, 0.12); P.cyl(0.01, 0.01, 3.4, 0x111111, 0.04, 2.3, 0.1, 0, 0, 0, 4);
        for (const a of [0, 2.1, 4.2]) P.box(0.04, 1.2, 0.04, 0x4a3a2a, Math.cos(a) * 0.35, 0.5, Math.sin(a) * 0.35, 0, Math.cos(a) * 0.5, Math.sin(a) * 0.5); break;
      case 'tezgah': P.box(1.8, 0.08, 0.8, 0x5a4030, 0, 0.88, 0); for (const sx of [-0.82, 0.82]) for (const sz of [-0.33, 0.33]) P.box(0.08, 0.85, 0.08, 0x3a2a1c, sx, 0.43, sz); P.box(1.7, 0.05, 0.7, 0x3a2a1c, 0, 0.25, 0);
        P.box(0.2, 0.16, 0.15, 0x3a4a6a, -0.65, 1.0, 0.25); P.box(0.5, 0.2, 0.25, 0xa82a22, 0.4, 1.02, -0.15); P.box(0.4, 0.03, 0.08, 0x6a6a6a, 0, 0.93, 0.15, 0.5); P.box(0.6, 0.3, 0.4, 0x4a4a44, 0.3, 0.42, 0); P.cyl(0.1, 0.1, 0.5, 0x3a6a3a, -0.6, 0.55, 0, 0, 0, 0, 10); break;
    }
    return (this.geos[type] = P.build());
  }
  sync(structures, groundY) {
    const ids = new Set();
    for (const s of structures) {
      ids.add(s.id);
      if (this.items.has(s.id)) continue;
      const m = new THREE.Mesh(this.geo(s.type), this.mat); m.position.set(s.x, groundY(s.x, s.z, -1, 0), s.z); m.rotation.y = s.rot; m.castShadow = true; m.receiveShadow = true; this.scene.add(m);
      const o = { m, s, pop: 0 };
      if (s.type === 'isik_diregi') { o.head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.16), new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false })); o.head.position.set(0.5, 3.92, 0); m.add(o.head); }
      this.items.set(s.id, o);
    }
    for (const [id, o] of this.items) if (!ids.has(id)) { this.scene.remove(o.m); this.items.delete(id); }
  }
  update(dt, t, structures, groundY, focus, sun) {
    this.sync(structures, groundY);
    let best = null, bd = 30;
    for (const o of this.items.values()) {
      o.pop = Math.min(1, o.pop + dt * 3); const k = 1 - Math.pow(1 - o.pop, 3); o.m.scale.set(1, k, 1);
      const s = o.s; if ((s.type === 'barikat' || s.type === 'metal_duvar') && s.maxHp) { const h = s.hp / s.maxHp; o.m.rotation.z = (1 - h) * 0.08 * Math.sin(s.id * 7); }
      if (o.head) { const on = s.battery > 0 && sun.night > 0.3 ? 1 : 0; o.head.material.color.setRGB(6 * on + 0.1, 5.4 * on + 0.1, 4.2 * on + 0.1); const d = Math.hypot(s.x - focus.x, s.z - focus.z); if (on && d < bd) { bd = d; best = o; } }
    }
    if (best) { const w = best.head.getWorldPosition(_v); this.poleLight.position.set(w.x, w.y - 0.2, w.z); this.poleLight.intensity = damp(this.poleLight.intensity, 34, 6, dt); } else this.poleLight.intensity = damp(this.poleLight.intensity, 0, 6, dt);
    this.poleLight.visible = this.poleLight.intensity > 0.05;
  }
  setGhost(type, x, y, z, rot, ok) {
    if (!type) { if (this.ghost) this.ghost.visible = false; return; }
    if (this.ghostType !== type) { if (this.ghost) this.scene.remove(this.ghost); this.ghost = new THREE.Mesh(this.geo(type), this.ghostMat); this.ghostType = type; this.scene.add(this.ghost); }
    this.ghost.visible = true; this.ghost.position.set(x, y, z); this.ghost.rotation.y = rot; this.ghostMat.color.set(ok ? 0x7fe08a : 0xe0584b);
  }
}

/* ===================== 17. KAMERA ===================== */
class CameraRig {
  constructor(cam) { this.cam = cam; this.yaw = 0; this.tYaw = 0; this.dist = 46; this.tDist = CONFIG.cam.start; this.focus = new THREE.Vector3(); this.shake = 0; this._look = new THREE.Vector3(); this.vehBoost = 0; }
  rotate(dir) { this.tYaw += dir * Math.PI / 4; }
  zoom(d) { this.tDist = clamp(this.tDist * (1 + d * 0.0012), CONFIG.cam.min, CONFIG.cam.max); }
  snap(p) { this.focus.copy(p); }
  addShake(v) { this.shake = Math.min(0.6, this.shake + v); }
  kick(dx, dz, a) { this.kx = (this.kx || 0) + dx * a; this.kz = (this.kz || 0) + dz * a; } // yönlü geri tepme / darbe itişi
  update(dt, player, aim, y = 0, veh = 0, vel = null) {
    this.yaw = damp(this.yaw, this.tYaw, 8, dt);
    this.vehBoost = damp(this.vehBoost, veh, 2, dt);
    this.dist = damp(this.dist, this.tDist + this.vehBoost * (veh > 1 ? 16 : 9), 3.2, dt);
    let lx = aim.x - player.x, lz = aim.z - player.z; const l = Math.hypot(lx, lz), mx = Math.min(l, 9);
    if (l > 0.001) { lx = lx / l * mx * 0.28 * (1 - Math.min(1, this.vehBoost)); lz = lz / l * mx * 0.28 * (1 - Math.min(1, this.vehBoost)); }
    if (vel && veh) { const vl = Math.hypot(vel.x, vel.z), k = Math.min(1, vl / 14) * 9; this.vla = this.vla || { x: 0, z: 0 }; this.vla.x = damp(this.vla.x, vl > 0.5 ? vel.x / vl * k : 0, 2, dt); this.vla.z = damp(this.vla.z, vl > 0.5 ? vel.z / vl * k : 0, 2, dt); lx += this.vla.x; lz += this.vla.z; }
    this.focus.x = damp(this.focus.x, player.x + lx, 6, dt); this.focus.z = damp(this.focus.z, player.z + lz, 6, dt); this.focus.y = damp(this.focus.y, 0.8 + y, 6, dt);
    const pitch = lerp(0.74, 1.0, clamp((this.dist - CONFIG.cam.min) / (CONFIG.cam.max - CONFIG.cam.min), 0, 1)) + Math.min(1, this.vehBoost) * 0.08;
    const h = Math.cos(pitch) * this.dist;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.kx = damp(this.kx || 0, 0, 9, dt); this.kz = damp(this.kz || 0, 0, 9, dt);
    const sk = this.shake * this.shake * 0.7, ox = (Math.random() - 0.5) * sk + this.kx, oz = (Math.random() - 0.5) * sk + this.kz;
    this.cam.position.set(this.focus.x + Math.sin(this.yaw) * h + ox, this.focus.y + Math.sin(pitch) * this.dist, this.focus.z + Math.cos(this.yaw) * h + oz);
    this.cam.lookAt(this._look.set(this.focus.x + ox * 0.5, this.focus.y, this.focus.z + oz * 0.5));
  }
  toWorld(mx, my) { const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw); return { x: rx * mx + fx * my, z: rz * mx + fz * my }; }
  right() { return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; }
}
