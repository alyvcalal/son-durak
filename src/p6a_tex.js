
/* ===================== 10. PROSEDÜREL DOKULAR (Canvas · renk + normal + pürüzlülük) ===================== */
const Tex = {
  cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; },
  tex(c, rx = 1, ry = 1, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; },
  noise(ctx, w, h, amt) { const im = ctx.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; } ctx.putImageData(im, 0, 0); },
  blobs(ctx, w, h, n, col, r0, r1) { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = r0 + Math.random() * (r1 - r0); const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } },
  radial(size, stops) { const [c, x] = this.cv(size, size), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, size, size); return this.tex(c, 1, 1, true); },
  // Yükseklik kanvasından normal map (Sobel) — tüm PBR yüzeyleri bununla kabarır
  normalFrom(src, strength = 2, rx = 1, ry = 1) {
    const w = src.width, h = src.height, sd = src.getContext('2d').getImageData(0, 0, w, h).data;
    const [c, x] = this.cv(w, h), im = x.createImageData(w, h), d = im.data;
    const H = (i, j) => sd[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = (H(i + 1, j) - H(i - 1, j)) * strength, dy = (H(i, j + 1) - H(i, j - 1)) * strength, l = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
      d[k] = (-dx / l * 0.5 + 0.5) * 255; d[k + 1] = (dy / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
    }
    x.putImageData(im, 0, 0); return this.tex(c, rx, ry, false);
  },
  gray(w, h, base, fn) { const [c, x] = this.cv(w, h); x.fillStyle = base; x.fillRect(0, 0, w, h); fn(x, w, h); return c; },
  snow() {
    const [c, x] = this.cv(512, 512); x.fillStyle = '#e3e9f1'; x.fillRect(0, 0, 512, 512);
    this.blobs(x, 512, 512, 70, 'rgba(170,186,210,0.13)', 20, 90); this.blobs(x, 512, 512, 40, 'rgba(255,255,255,0.25)', 10, 50);
    x.strokeStyle = 'rgba(160,175,200,.10)'; x.lineWidth = 3; for (let i = 0; i < 26; i++) { x.beginPath(); const y = Math.random() * 512; x.moveTo(0, y); x.bezierCurveTo(170, y + 20 * (Math.random() - .5), 340, y + 20 * (Math.random() - .5), 512, y); x.stroke(); }
    this.noise(x, 512, 512, 16);
    for (let i = 0; i < 500; i++) { x.fillStyle = Math.random() < 0.7 ? 'rgba(255,255,255,.9)' : 'rgba(150,165,190,.5)'; x.fillRect(Math.random() * 512, Math.random() * 512, 1, 1); }
    return c;
  },
  snowHeight() { return this.gray(256, 256, '#808080', (x, w, h) => { this.blobs(x, w, h, 70, 'rgba(255,255,255,.2)', 8, 40); this.blobs(x, w, h, 70, 'rgba(0,0,0,.18)', 8, 40); x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 4; for (let i = 0; i < 14; i++) { x.beginPath(); const y = Math.random() * h; x.moveTo(0, y); x.bezierCurveTo(w * .3, y + 10, w * .6, y - 10, w, y); x.stroke(); } this.noise(x, w, h, 40); }); },
  // pürüzlülük: genel olarak mat kar, içinde parlayan buz kristali benekleri (düşük pürüzlülük)
  snowRough() { return this.gray(256, 256, '#d8d8d8', (x, w, h) => { this.blobs(x, w, h, 25, 'rgba(90,90,90,.35)', 10, 40); for (let i = 0; i < 900; i++) { const v = 20 + Math.random() * 60 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); } }); },
  road() {
    const [c, x] = this.cv(512, 256); x.fillStyle = '#c4cbd4'; x.fillRect(0, 0, 512, 256); this.noise(x, 512, 256, 22);
    this.blobs(x, 512, 256, 60, 'rgba(120,128,140,.18)', 10, 40);
    for (const y of [64, 98, 158, 192]) { x.fillStyle = 'rgba(70,78,90,.55)'; x.shadowColor = 'rgba(70,78,90,.6)'; x.shadowBlur = 6; x.fillRect(0, y - 7, 512, 14); }
    x.shadowBlur = 0;
    for (const y of [64, 98, 158, 192]) for (let i = 0; i < 512; i += 7) { x.fillStyle = 'rgba(40,45,52,.35)'; x.fillRect(i, y - 5, 3, 10); }
    this.blobs(x, 512, 256, 40, 'rgba(235,240,246,.5)', 6, 26);
    const g1 = x.createLinearGradient(0, 0, 0, 36); g1.addColorStop(0, 'rgba(240,244,250,1)'); g1.addColorStop(1, 'rgba(240,244,250,0)'); x.fillStyle = g1; x.fillRect(0, 0, 512, 36);
    const g2 = x.createLinearGradient(0, 256, 0, 220); g2.addColorStop(0, 'rgba(240,244,250,1)'); g2.addColorStop(1, 'rgba(240,244,250,0)'); x.fillStyle = g2; x.fillRect(0, 220, 512, 36);
    return c;
  },
  roadHeight() { return this.gray(256, 128, '#9a9a9a', (x, w, h) => { for (const y of [32, 49, 79, 96]) { x.fillStyle = 'rgba(0,0,0,.5)'; x.shadowColor = '#000'; x.shadowBlur = 4; x.fillRect(0, y - 4, w, 8); } x.shadowBlur = 0; for (const y of [32, 49, 79, 96]) for (let i = 0; i < w; i += 4) { x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(i, y - 3, 2, 6); } this.noise(x, w, h, 30); }); },
  tracks() {
    const [c, x] = this.cv(128, 256);
    for (const u of [28, 100]) { x.fillStyle = 'rgba(70,78,90,.6)'; x.shadowColor = 'rgba(70,78,90,.7)'; x.shadowBlur = 5; x.fillRect(u - 9, 0, 18, 256); }
    x.shadowBlur = 0; for (const u of [28, 100]) for (let i = 0; i < 256; i += 8) { x.fillStyle = 'rgba(30,34,40,.35)'; x.fillRect(u - 7, i, 14, 3); }
    return this.tex(c, 1, 1, true);
  },
  // beton: renk + çatlak/kir yüksekliği (normal) + pürüzlülük
  concrete() {
    const [c, x] = this.cv(512, 512), [hc, hx] = this.cv(512, 512);
    x.fillStyle = '#8b8a85'; x.fillRect(0, 0, 512, 512); this.noise(x, 512, 512, 26);
    hx.fillStyle = '#909090'; hx.fillRect(0, 0, 512, 512); this.noise(hx, 512, 512, 50); this.blobs(hx, 512, 512, 40, 'rgba(255,255,255,.12)', 10, 40);
    for (let i = 0; i < 40; i++) { const px = Math.random() * 512, w = 2 + Math.random() * 10, g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(40,36,30,.18)'); g.addColorStop(1, 'rgba(40,36,30,0)'); x.fillStyle = g; x.fillRect(px, 0, w, 200 + Math.random() * 300); }
    this.blobs(x, 512, 512, 30, 'rgba(50,50,48,.12)', 20, 70);
    // çatlaklar
    for (let k = 0; k < 9; k++) {
      let px = Math.random() * 512, py = Math.random() * 512; const pts = [[px, py]];
      for (let s = 0; s < 14; s++) { px += (Math.random() - 0.5) * 40; py += Math.random() * 26; pts.push([px, py]); }
      for (const [ctx2, col, lw] of [[x, 'rgba(25,24,22,.7)', 1.6], [hx, 'rgba(0,0,0,.95)', 3]]) { ctx2.strokeStyle = col; ctx2.lineWidth = lw; ctx2.beginPath(); pts.forEach(([a, b], i) => i ? ctx2.lineTo(a, b) : ctx2.moveTo(a, b)); ctx2.stroke(); }
    }
    for (const [ctx2, col, lw] of [[x, 'rgba(35,35,35,.55)', 3], [hx, 'rgba(0,0,0,.9)', 6]]) { ctx2.strokeStyle = col; ctx2.lineWidth = lw; ctx2.strokeRect(1, 1, 510, 510); ctx2.beginPath(); ctx2.moveTo(0, 256); ctx2.lineTo(512, 256); ctx2.stroke(); }
    return { c, h: hc };
  },
  wood() {
    const [c, x] = this.cv(256, 256), [hc, hx] = this.cv(256, 256);
    x.fillStyle = '#d9d4c8'; x.fillRect(0, 0, 256, 256); hx.fillStyle = '#a0a0a0'; hx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) { x.fillStyle = 'rgba(40,30,20,.45)'; x.fillRect(0, y, 256, 2); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(0, y + 2, 256, 2); hx.fillStyle = '#202020'; hx.fillRect(0, y, 256, 2); const g = hx.createLinearGradient(0, y + 2, 0, y + 16); g.addColorStop(0, '#c0c0c0'); g.addColorStop(1, '#8a8a8a'); hx.fillStyle = g; hx.fillRect(0, y + 2, 256, 14); }
    this.noise(x, 256, 256, 30); this.noise(hx, 256, 256, 30); this.blobs(x, 256, 256, 18, 'rgba(90,70,50,.25)', 6, 26);
    for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(120,100,80,.5)'; x.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 20, 2 + Math.random() * 4); }
    return { c, h: hc };
  },
  roofTiles() {
    const [c, x] = this.cv(512, 256); x.fillStyle = '#e8edf3'; x.fillRect(0, 0, 512, 256);
    this.blobs(x, 512, 256, 50, 'rgba(160,175,198,.22)', 10, 60);
    for (let i = 0; i < 512; i += 12) { x.fillStyle = 'rgba(120,132,150,.18)'; x.fillRect(i, 0, 2, 256); }
    for (let k = 0; k < 260; k++) { const px = Math.floor(Math.random() * 43) * 12, py = Math.pow(Math.random(), 0.6) * 256, h = 8 + Math.random() * 40; x.fillStyle = `rgba(52,48,46,${0.55 + Math.random() * 0.4})`; x.fillRect(px + 3, py, 7, h); }
    const g = x.createLinearGradient(0, 256, 0, 200); g.addColorStop(0, 'rgba(45,42,40,.85)'); g.addColorStop(1, 'rgba(45,42,40,0)'); x.fillStyle = g; x.fillRect(0, 200, 512, 56);
    this.noise(x, 512, 256, 18);
    return c;
  },
  plaster() {
    const [c, x] = this.cv(256, 256); x.fillStyle = '#c4c1b2'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#3d6560'; x.fillRect(0, 154, 256, 102); x.fillStyle = '#26403c'; x.fillRect(0, 151, 256, 4);
    this.noise(x, 256, 256, 22);
    for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(130,128,120,.8)'; x.beginPath(); const px = Math.random() * 256, py = Math.random() * 256; x.ellipse(px, py, 4 + Math.random() * 14, 3 + Math.random() * 9, Math.random() * 3, 0, TAU); x.fill(); }
    const g = x.createLinearGradient(0, 256, 0, 200); g.addColorStop(0, 'rgba(20,18,14,.55)'); g.addColorStop(1, 'rgba(20,18,14,0)'); x.fillStyle = g; x.fillRect(0, 200, 256, 56);
    return c;
  },
  linoleum() {
    const [c, x] = this.cv(256, 256); x.fillStyle = '#7a6250'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) { x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(i * 32, j * 32, 32, 32); }
    this.noise(x, 256, 256, 26); this.blobs(x, 256, 256, 20, 'rgba(20,15,10,.35)', 10, 40);
    x.strokeStyle = 'rgba(200,190,170,.12)'; for (let i = 0; i < 30; i++) { x.beginPath(); const px = Math.random() * 256, py = Math.random() * 256; x.moveTo(px, py); x.lineTo(px + (Math.random() - .5) * 60, py + (Math.random() - .5) * 60); x.stroke(); }
    return c;
  },
  grunge() { return this.gray(128, 128, '#808080', (x, w, h) => { this.noise(x, w, h, 70); this.blobs(x, w, h, 20, 'rgba(0,0,0,.25)', 4, 18); }); },
  footprint() {
    const [c, x] = this.cv(64, 128); x.fillStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 6;
    x.beginPath(); x.ellipse(32, 40, 20, 32, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(32, 102, 16, 20, 0, 0, TAU); x.fill();
    x.shadowBlur = 0; x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.45)';
    for (let y = 14; y < 120; y += 9) x.fillRect(10, y, 44, 3);
    return this.tex(c, 1, 1, false);
  },
  tireMark() { const [c, x] = this.cv(64, 64); for (const u of [10, 54]) { x.fillStyle = 'rgba(255,255,255,.9)'; x.shadowColor = '#fff'; x.shadowBlur = 3; x.fillRect(u - 6, 0, 12, 64); } x.globalCompositeOperation = 'destination-out'; for (let y = 0; y < 64; y += 6) for (const u of [10, 54]) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(u - 5, y, 10, 2); } return this.tex(c, 1, 1, false); },
  blood() { // gerçekçi kan lekesi: düzensiz kenarlı ana gölcük, koyu çekirdek, yönlü sıçrama damlaları ve kuyrukları
    const [c, x] = this.cv(256, 256), R = Math.random;
    const blob = (cx, cy, r, a, n = 18) => { x.globalAlpha = a; x.beginPath(); for (let k = 0; k <= n; k++) { const t = k / n * TAU, rr = r * (0.72 + R() * 0.38 + 0.12 * Math.sin(t * 3 + r)); const px = cx + Math.cos(t) * rr, py = cy + Math.sin(t) * rr; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.fill(); };
    x.fillStyle = '#fff';
    blob(128, 128, 34, 0.55, 26); for (let i = 0; i < 7; i++) blob(128 + (R() - .5) * 46, 128 + (R() - .5) * 46, 10 + R() * 18, 0.45, 14);
    blob(128, 128, 20, 0.9, 20);
    for (let i = 0; i < 34; i++) { // sıçrama damlaları: merkeze uzak olanlar daha küçük, kuyruklu
      const a = R() * TAU, d = 40 + Math.pow(R(), 0.7) * 80, r = Math.max(1, 7 - d / 18) * (0.5 + R()), px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
      x.globalAlpha = 0.85; x.beginPath(); x.ellipse(px, py, r * 1.6, r, a, 0, TAU); x.fill();
      if (R() < 0.55) { x.globalAlpha = 0.5; x.lineWidth = r * 0.8; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(px, py); x.lineTo(px - Math.cos(a) * r * 4, py - Math.sin(a) * r * 4); x.stroke(); }
    }
    for (let i = 0; i < 60; i++) { x.globalAlpha = 0.6; const a = R() * TAU, d = 30 + R() * 95; x.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.5, 1.5); }
    return this.tex(c, 1, 1, false);
  },
  bloodStreak() { // atış yönünde uzayan kan izi (doku +y yönünde akar)
    const [c, x] = this.cv(64, 256), R = Math.random; x.fillStyle = '#fff';
    for (let i = 0; i < 46; i++) { const t = R(), y = 236 - t * 220, w = (1 - t) * 14 + 2, px = 32 + (R() - .5) * w * 2.4; x.globalAlpha = 0.5 + (1 - t) * 0.45; x.beginPath(); x.ellipse(px, y, Math.max(1, w * (0.3 + R() * 0.5)), Math.max(1.5, w * (0.6 + R())), 0, 0, TAU); x.fill(); }
    x.globalAlpha = 0.8; x.beginPath(); x.ellipse(32, 224, 16, 22, 0, 0, TAU); x.fill();
    return this.tex(c, 1, 1, false);
  },
  bulletHole() { // kara/zemine giren mermi: koyu delik + dağılmış kar halkası
    const [c, x] = this.cv(64, 64), R = Math.random;
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.85)'); g.addColorStop(0.35, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = '#fff';
    for (let i = 0; i < 18; i++) { const a = R() * TAU, d = 8 + R() * 18; x.globalAlpha = 0.5; x.fillRect(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 2, 2); }
    return this.tex(c, 1, 1, false);
  },
  muzzleStar() { // namlu ağzı alevi (üstten): 5-7 kollu yıldız, sıcak çekirdek
    const [c, x] = this.cv(128, 128), R = Math.random;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 60); g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.15, 'rgba(255,214,140,.95)'); g.addColorStop(0.45, 'rgba(255,140,50,.35)'); g.addColorStop(1, 'rgba(255,100,20,0)');
    x.fillStyle = g; x.beginPath(); const n = 6 + Math.floor(R() * 3);
    for (let k = 0; k <= n * 2; k++) { const t = k / (n * 2) * TAU, r = k % 2 ? 9 + R() * 6 : 34 + R() * 26; x.lineTo(64 + Math.cos(t) * r, 64 + Math.sin(t) * r); }
    x.closePath(); x.fill();
    const g2 = x.createRadialGradient(64, 64, 0, 64, 64, 18); g2.addColorStop(0, 'rgba(255,255,255,1)'); g2.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = g2; x.fillRect(0, 0, 128, 128);
    return this.tex(c, 1, 1, false);
  },
  muzzleSide() { // namlu yönünde uzayan alev konisi
    const [c, x] = this.cv(64, 128), R = Math.random;
    for (let i = 0; i < 3; i++) { const g = x.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.3, 'rgba(255,190,100,.8)'); g.addColorStop(1, 'rgba(255,110,30,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(32 - 10, 128); x.quadraticCurveTo(32 + (R() - .5) * 30, 60, 32 + (R() - .5) * 16, 4 + R() * 30); x.quadraticCurveTo(32 + (R() - .5) * 30, 60, 32 + 10, 128); x.fill(); }
    return this.tex(c, 1, 1, false);
  },
  aoStrip() { const [c, x] = this.cv(8, 128), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(0.35, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 8, 128); const t = this.tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; },
  chainlink() {
    const [c, x] = this.cv(128, 128); x.strokeStyle = '#a9adb2'; x.lineWidth = 3;
    for (let i = -128; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i, 128); x.lineTo(i + 128, 0); x.stroke(); }
    return this.tex(c);
  },
  sign(idx = 0) { // Türkçe uyarı levhaları
    const S = WARN_SIGNS[idx % WARN_SIGNS.length], [c, x] = this.cv(512, 256);
    x.fillStyle = S.bg; x.fillRect(0, 0, 512, 256); x.fillStyle = S.band; x.fillRect(0, 0, 512, 56); x.fillRect(0, 224, 512, 32);
    x.strokeStyle = S.band; x.lineWidth = 8; x.strokeRect(6, 6, 500, 244);
    x.textAlign = 'center'; x.fillStyle = S.top; x.font = 'bold 34px Arial, sans-serif'; x.fillText(S.l[0], 256, 41);
    x.fillStyle = S.fg; x.font = 'bold 40px Arial, sans-serif'; x.fillText(S.l[1], 256, 118);
    x.font = 'bold 24px Arial, sans-serif'; x.fillText(S.l[2] || '', 256, 160); x.font = '20px Arial, sans-serif'; x.fillText(S.l[3] || '', 256, 198);
    this.blobs(x, 512, 256, 25, 'rgba(70,45,25,.35)', 10, 50); this.noise(x, 512, 256, 20);
    for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(90,50,20,.5)'; x.fillRect(Math.random() * 512, 56 + Math.random() * 160, 2 + Math.random() * 3, 6 + Math.random() * 30); } // pas akıntısı
    return this.tex(c);
  },
  newspaper(title, body) { // yerdeki gazeteler
    const [c, x] = this.cv(256, 320); x.fillStyle = '#d8d2c0'; x.fillRect(0, 0, 256, 320);
    x.fillStyle = '#1a1a1a'; x.font = 'bold 30px Georgia, serif'; x.textAlign = 'center'; x.fillText('SON HABER', 128, 34); x.fillRect(10, 42, 236, 3);
    x.font = '10px Arial'; x.fillText('ÖZEL BASKI · FİYATI: ÜCRETSİZ', 128, 56);
    x.fillStyle = '#9a1a12'; x.fillRect(10, 64, 236, 4);
    x.fillStyle = '#111'; x.font = 'bold 22px Arial'; const words = title.split(' '); let line = '', y = 92;
    for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > 228) { x.fillText(line, 128, y); y += 25; line = w; } else line = t; } if (line) { x.fillText(line, 128, y); y += 25; }
    x.fillStyle = '#5a5a5a'; x.fillRect(14, y, 110, 70); x.fillStyle = '#3a3a3a'; for (let i = 0; i < 6; i++) x.fillRect(20 + i * 17, y + 30 + Math.random() * 30, 10, 40);
    x.fillStyle = '#222'; x.font = '9px Arial'; x.textAlign = 'left'; let by = y + 8, bl = ''; const bw = body.split(' ');
    for (const w of bw) { const t = bl ? bl + ' ' + w : w; if (x.measureText(t).width > 112) { x.fillText(bl, 132, by); by += 11; bl = w; } else bl = t; } if (bl) x.fillText(bl, 132, by);
    for (let r = Math.max(by, y + 74) + 10; r < 310; r += 7) { x.fillStyle = 'rgba(40,40,40,.45)'; x.fillRect(14, r, 108, 2); x.fillRect(134, r, 108, 2); }
    this.blobs(x, 256, 320, 10, 'rgba(90,70,40,.35)', 10, 50); this.noise(x, 256, 320, 26);
    return this.tex(c);
  },
  redCrescent() { const [c, x] = this.cv(128, 128); x.fillStyle = '#ecebe6'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#c8201a'; x.beginPath(); x.arc(60, 64, 44, 0, TAU); x.fill(); x.fillStyle = '#ecebe6'; x.beginPath(); x.arc(76, 64, 37, 0, TAU); x.fill(); this.noise(x, 128, 128, 18); return this.tex(c); },
  flagTR() { // ay yıldızlı bayrak
    const [c, x] = this.cv(240, 160); x.fillStyle = '#d61a1f'; x.fillRect(0, 0, 240, 160); x.fillStyle = '#fff'; x.beginPath(); x.arc(84, 80, 40, 0, TAU); x.fill(); x.fillStyle = '#d61a1f'; x.beginPath(); x.arc(94, 80, 32, 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 17; x.lineTo(140 + Math.cos(a) * r, 80 + Math.sin(a) * r); } x.closePath(); x.fill(); this.noise(x, 240, 160, 12); return this.tex(c);
  },
  busLivery(name) { // otobüs yan şeridi
    const [c, x] = this.cv(1024, 160); x.clearRect(0, 0, 1024, 160);
    x.fillStyle = '#1d4f8a'; x.fillRect(0, 8, 1024, 26); x.fillStyle = '#3a8ad0'; x.fillRect(0, 38, 1024, 10); x.fillStyle = '#c8201a'; x.fillRect(0, 52, 1024, 6);
    x.fillStyle = '#1d3a6a'; x.font = 'italic bold 58px Georgia, serif'; x.textAlign = 'left'; x.fillText(name, 36, 120);
    x.font = 'bold 20px Arial'; x.fillStyle = '#2a2a2a'; x.fillText('ŞEHİRLERARASI YOLCU TAŞIMACILIĞI · 0 (532) 555 19 77', 470, 116);
    x.fillStyle = 'rgba(80,50,30,.55)'; for (let i = 0; i < 30; i++) x.fillRect(Math.random() * 1024, 60 + Math.random() * 90, 2, 6 + Math.random() * 30);
    return this.tex(c);
  },
  ledSign(text) { const [c, x] = this.cv(512, 96); x.fillStyle = '#0a0a08'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#ffb030'; x.font = 'bold 54px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff8a00'; x.shadowBlur = 10; x.fillText(text, 256, 50); return this.tex(c); },
  plate(text) { const [c, x] = this.cv(256, 56); x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, 256, 56); x.fillStyle = '#1d3a9a'; x.fillRect(0, 0, 30, 56); x.fillStyle = '#fff'; x.font = 'bold 16px Arial'; x.textAlign = 'center'; x.fillText('TR', 15, 44); x.fillStyle = '#111'; x.font = 'bold 34px Arial'; x.fillText(text, 143, 40); x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(2, 2, 252, 52); return this.tex(c); },
  poster(lines) { // hükümet duyuru afişi
    const [c, x] = this.cv(256, 340); x.fillStyle = '#ece8dc'; x.fillRect(0, 0, 256, 340); x.fillStyle = '#c8201a'; x.fillRect(0, 0, 256, 60); x.fillStyle = '#fff'; x.font = 'bold 26px Arial'; x.textAlign = 'center'; x.fillText(lines[0], 128, 40);
    x.fillStyle = '#1a1a1a'; x.font = 'bold 34px Arial'; x.fillText(lines[1], 128, 120); x.font = 'bold 22px Arial'; x.fillText(lines[2], 128, 160); x.font = '15px Arial'; (lines[3] || '').split('|').forEach((l, i) => x.fillText(l, 128, 205 + i * 22));
    x.fillStyle = '#555'; x.font = '11px Arial'; x.fillText('T.C. VALİLİK · KRİZ MASASI', 128, 325);
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,1)'; x.beginPath(); x.moveTo(256, 250); x.lineTo(256, 340); x.lineTo(170, 340); x.lineTo(210, 300); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over';
    this.blobs(x, 256, 340, 14, 'rgba(90,70,40,.3)', 10, 50); this.noise(x, 256, 340, 22); return this.tex(c);
  },
  headstone(text) { const [c, x] = this.cv(256, 256); x.fillStyle = '#7a7a76'; x.fillRect(0, 0, 256, 256); this.noise(x, 256, 256, 40); x.fillStyle = '#2a2a28'; x.textAlign = 'center'; x.font = 'bold 26px Georgia, serif'; const [a, b] = text.split(' · '); x.fillText(a, 128, 110); x.font = '22px Georgia, serif'; x.fillText(b || '', 128, 150); x.font = 'italic 16px Georgia, serif'; x.fillText('Ruhuna Fatiha', 128, 196); return this.tex(c); },
  textSign(lines, bg, fg, w = 512, h = 128, font = 52) {
    const [c, x] = this.cv(w, h); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => { x.font = `bold ${i ? font * 0.55 : font}px monospace`; x.fillText(l, w / 2, h / (lines.length + 1) * (i + 1)); });
    this.noise(x, w, h, 24); return this.tex(c);
  },
  redCross() { const [c, x] = this.cv(128, 128); x.fillStyle = '#e8e6e0'; x.beginPath(); x.arc(64, 64, 60, 0, TAU); x.fill(); x.fillStyle = '#b8201a'; x.fillRect(48, 18, 32, 92); x.fillRect(18, 48, 92, 32); this.noise(x, 128, 128, 20); return this.tex(c); },
  graffiti(text, color) {
    const [c, x] = this.cv(512, 256); x.font = 'bold 74px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 12; x.save(); x.translate(256, 128); x.rotate(-0.06); x.fillText(text, 0, 0); x.restore();
    x.shadowBlur = 0; for (let i = 0; i < 40; i++) x.fillRect(80 + Math.random() * 350, 150 + Math.random() * 30, 2, 8 + Math.random() * 40);
    return this.tex(c);
  },
  helipad() {
    const [c, x] = this.cv(512, 512); x.strokeStyle = 'rgba(255,240,170,.9)'; x.lineWidth = 22; x.beginPath(); x.arc(256, 256, 210, 0, TAU); x.stroke();
    x.fillStyle = 'rgba(255,240,170,.9)'; x.fillRect(166, 136, 40, 240); x.fillRect(306, 136, 40, 240); x.fillRect(166, 236, 180, 40);
    x.globalCompositeOperation = 'destination-out'; this.blobs(x, 512, 512, 80, 'rgba(0,0,0,.8)', 20, 70);
    return this.tex(c);
  },
};

const WARN_SIGNS = [
  { bg: '#e2d8a6', band: '#a3221a', top: '#f6eccd', fg: '#1b1b1b', l: ['⚠  KARANTİNA BÖLGESİ  ⚠', 'GİRİLMEZ', 'DİKKAT: ENFEKTE TEHLİKESİ', 'T.C. VALİLİK — KRİZ MASASI'] },
  { bg: '#f0f0ea', band: '#1d3a6a', top: '#ffffff', fg: '#1d3a6a', l: ['SOKAĞA ÇIKMA YASAĞI', 'EVDE KALIN', 'Saat 18:00 — 08:00 arası', 'İhlal edenlere ateş açılabilir'] },
  { bg: '#e8d23a', band: '#1a1a1a', top: '#e8d23a', fg: '#1a1a1a', l: ['TAHLİYE GÜZERGÂHI', '← SAHİL YOLU', 'Yalnızca kayıtlı araçlar', 'Akliman 64 km'] },
  { bg: '#1d6a3a', band: '#f2f2ea', top: '#1d6a3a', fg: '#ffffff', l: ['AKLİMAN SIĞINAĞI', '→ 64 km · SAHİL YOLU', 'Güney · Tahliye konvoyu güzergâhı', 'Kimseyi geri çevirmiyoruz'] },
  { bg: '#f2f2ea', band: '#2a4a8a', top: '#ffffff', fg: '#2a4a8a', l: ['MERKEZ KÖYÜ', '← KÖY YOLU', 'Muhtarlık · Cami · Kahvehane', 'Hoş geldiniz'] },
  { bg: '#f0d020', band: '#b02a1f', top: '#ffffff', fg: '#1a1a1a', l: ['DİKKAT!', 'DONMUŞ GÖLET', 'Buz ince — üzerine basmayın', 'Köy Muhtarlığı'] },
];
const GRAFFITI_TR = [['YARDIM GELMEYECEK', '#b02a1f'], ['SU VE ERZAK KALMADI', '#e8e8e8'], ['BİZİ BURADA BIRAKTILAR', '#c8c040'], ['DİKKAT: ENFEKTE', '#a3221a'], ['KARANTİNA - GİRİLMEZ', '#151515'],
  ['ANNE NEREDESİN?', '#d8d8d8'], ['ISIRILAN İÇERİ GİRMESİN', '#a3221a'], ['GÜNEYE GİDİN', '#3a8ad0'], ['HAYAT VAR → 3. KAT', '#e8e8e8'], ['ÖLÜLER YÜRÜYOR', '#b02a1f'], ['KAPIYI AÇMA', '#151515'], ['ELİF, OKULDAYIZ', '#d8a040']];
const POSTERS = [['ULUSAL ACİL DURUM', 'EVDE KALIN', 'SOKAĞA ÇIKMA YASAĞI', 'Kapınızı kimseye açmayın.|Isırılanları ihbar edin.|Su ve erzak dağıtımı|AFAD noktalarındadır.'],
  ['DUYURU', 'TAHLİYE', 'ÇOCUKLAR ÖNCELİKLİ', 'Otogar önünde toplanın.|Yanınıza 1 çanta alın.|Evcil hayvan kabul edilmez.'],
  ['KAYIP', 'ELİF YILDIRIM', '7 YAŞINDA', 'Kırmızı mont, pembe bere.|Gören 3. sokak 12 numaraya|haber versin. ALLAH RIZASI İÇİN.']];

/* ===================== 11. GÖRSEL YARDIMCILAR ===================== */
const CUT = { uCutCenter: { value: new THREE.Vector2(-9999, -9999) }, uCutRadius: { value: 100 }, uCutDepth: { value: 0 }, uCutOn: { value: 1 } };
const WIND = { uWT: { value: 0 }, uWS: { value: 0.5 }, uWD: { value: new THREE.Vector2(1, 0) } };
const CUT_V = `#include <project_vertex>
      vec4 cutWP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cutWP = instanceMatrix * cutWP;
      #endif
      vCutWorldY = (modelMatrix * cutWP).y;`;
const CUT_F = `#include <clipping_planes_fragment>
      if (uCutOn > 0.5 && vCutWorldY > uCutMinY) {
        float cr = length(gl_FragCoord.xy - uCutCenter) / uCutRadius;
        if (cr < 1.0 && vViewPosition.z < uCutDepth - 0.6) {
          float dth = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
          if (dth > smoothstep(0.55, 1.0, cr)) discard;
        }
      }`;
// "X-ray" kesiti: oyuncu ile kamera arasındaki duvar/ağaç/araç pikselleri dithered şekilde açılır.
function patchCut(mat, wind = false, minY = 0.45) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, CUT); sh.uniforms.uCutMinY = { value: minY };
    if (wind) Object.assign(sh.uniforms, WIND);
    let v = 'varying float vCutWorldY;\n' + (wind ? 'uniform float uWT; uniform float uWS; uniform vec2 uWD;\n' : '') + sh.vertexShader;
    if (wind) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        vec3 wl = transpose(mat3(instanceMatrix)) * vec3(uWD.x, 0.0, uWD.y);
      #else
        vec3 wip = vec3(0.0); vec3 wl = vec3(uWD.x, 0.0, uWD.y);
      #endif
      wl = normalize(wl + vec3(1e-5));
      float whg = max(0.0, transformed.y - 0.8);
      float wph = uWT * 1.7 + wip.x * 0.37 + wip.z * 0.29;
      float wsw = ((sin(wph) * 0.6 + sin(wph * 2.3) * 0.25) * 0.5 + 0.6) * uWS * whg * whg * 0.016;
      transformed.xz += wl.xz * wsw;`);
    sh.vertexShader = v.replace('#include <project_vertex>', CUT_V);
    sh.fragmentShader = 'uniform vec2 uCutCenter; uniform float uCutRadius; uniform float uCutDepth; uniform float uCutOn; uniform float uCutMinY; varying float vCutWorldY;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', CUT_F);
  };
  mat.customProgramCacheKey = () => 'cut' + (wind ? 'w' : '') + minY;
  return mat;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _s1 = new THREE.Vector3(1, 1, 1), _sv = new THREE.Vector3(), _col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const SNOW = 0xe9eef5;
class Parts {
  constructor() { this.g = []; this.frame = null; this.attrs = null; }
  setFrame(x, y, z, ry) { this.frame = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), _s1); return this; }
  finish(geo, colorFn) {
    if (this.frame) geo.applyMatrix4(this.frame);
    const n = geo.attributes.position.count, a = new Float32Array(n * 3), nr = geo.attributes.normal;
    for (let i = 0; i < n; i++) { colorFn(i, nr); a[i * 3] = _col.r; a[i * 3 + 1] = _col.g; a[i * 3 + 2] = _col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (this.attrs) for (const [k, val] of Object.entries(this.attrs)) { // genel köşe öznitelikleri (karakter iskeleti için)
      const arr = Array.isArray(val) ? val : [val], sz = arr.length, buf = new Float32Array(n * sz);
      for (let i = 0; i < n; i++) for (let j = 0; j < sz; j++) buf[i * sz + j] = arr[j];
      geo.setAttribute(k, new THREE.BufferAttribute(buf, sz));
    }
    for (const k of ['uv', 'uv1', 'uv2']) if (this.attrs && geo.attributes[k]) geo.deleteAttribute(k);
    this.g.push(geo); return this;
  }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    _q.setFromEuler(_e.set(rx, ry, rz)); _m4.compose(_v.set(x, y, z), _q, _s1); geo.applyMatrix4(_m4);
    _col.set(color); const cr = _col.r, cg = _col.g, cb = _col.b;
    return this.finish(geo, () => _col.setRGB(cr, cg, cb));
  }
  raw(geo, color, snowTop = false) { const base = new THREE.Color(color), sn = new THREE.Color(SNOW); return this.finish(geo, (i, nr) => _col.copy(snowTop && nr.getY(i) > 0.55 ? sn : base)); }
  box(w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(rt, rb, h, c, x, y, z, rx = 0, ry = 0, rz = 0, seg = 10) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz); }
  sph(r, c, x, y, z, sx = 1, sy = 1, sz = 1, seg = 8) { const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg * 0.6 | 0)); g.scale(sx, sy, sz); return this.add(g, c, x, y, z); }
  cap(r, len, c, x, y, z, rx = 0, ry = 0, rz = 0, seg = 10, sx = 1, sz = 1) { const g = new THREE.CapsuleGeometry(r, len, 4, seg); g.scale(sx, 1, sz); return this.add(g, c, x, y, z, rx, ry, rz); }
  ell(r, c, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12, rx = 0, ry = 0, rz = 0) { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)); g.scale(sx, sy, sz); return this.add(g, c, x, y, z, rx, ry, rz); }
  shell(r, c, x, y, z, open, sx = 1, sy = 1, sz = 1, seg = 14) { const g = new THREE.SphereGeometry(r, seg, 10, Math.PI / 2 + open / 2, TAU - open, 0, Math.PI * 0.78); g.scale(sx, sy, sz); return this.add(g, c, x, y, z); }
  torus(r, t, c, x, y, z, rx = 0, sx = 1, sz = 1) { const g = new THREE.TorusGeometry(r, t, 6, 16); g.rotateX(Math.PI / 2 + rx); g.scale(sx, 1, sz); return this.add(g, c, x, y, z); }
  ecyl(rt, rb, h, c, x, y, z, sx = 1, sz = 1, seg = 14, rx = 0, ry = 0, rz = 0) { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.scale(sx, 1, sz); return this.add(g, c, x, y, z, rx, ry, rz); }
  cone(r, h, c, x, y, z, seg = 8) { return this.add(new THREE.ConeGeometry(r, h, seg), c, x, y, z); }
  taper(w, h, d, top, c, x, y, z, ry = 0) { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setZ(i, p.getZ(i) * top); g.computeVertexNormals(); return this.add(g, c, x, y, z, 0, ry, 0); }
  beam(a, b, t, c) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(t, t, L); _q.setFromUnitVectors(FWD, B.clone().sub(A).normalize()); _m4.compose(A.clone().add(B).multiplyScalar(0.5), _q, _s1); g.applyMatrix4(_m4); _col.set(c); const cr = _col.r, cg = _col.g, cb = _col.b; return this.finish(g, () => _col.setRGB(cr, cg, cb)); }
  build() { if (!this.g.length) return null; const m = mergeGeometries(this.g, false); this.g.forEach(g => g.dispose()); this.g = []; return m; }
}
function boxWorldUV(geo, sc) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ay > 0.5) uv.setXY(i, p.getX(i) * sc, p.getZ(i) * sc);
    else if (ax > 0.5) uv.setXY(i, p.getZ(i) * sc, p.getY(i) * sc);
    else uv.setXY(i, p.getX(i) * sc, p.getY(i) * sc);
  }
}
function ribbonGeo(pts, width, heightAt, y0 = 0.03, cross = 2) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), N = Math.max(24, pts.length * 6), pos = [], uv = [], edge = [], idx = [];
  const len = curve.getLength(), C = cross + 1;
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), tg = curve.getTangentAt(t), nx = -tg.z, nz = tg.x;
    for (let k = 0; k < C; k++) { const s = k / cross * 2 - 1, x = p.x + nx * width / 2 * s, z = p.z + nz * width / 2 * s; pos.push(x, heightAt(x, z) + y0, z); uv.push(k / cross, t * len / 3); edge.push(Math.abs(s)); }
    if (i < N) for (let k = 0; k < cross; k++) { const a = i * C + k; idx.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
