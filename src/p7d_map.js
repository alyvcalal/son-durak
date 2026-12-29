
/* ===================== 20b. HARİTA · MİNİ HARİTA · GÖREV İŞARETÇİSİ ===================== */
const BCOL = { panel: '#5c6676', shop: '#82603e', school: '#4c5e82', hospital: '#9a9a96', police: '#2e3f70', house: '#6e5c4a', garage: '#5e5444' };
class MapArt { // tüm haritanın statik çizimi (bir kez)
  constructor(map, trees) {
    const B = this.B = map.bounds, ppm = this.ppm = 3, S = this.S = Math.ceil(B * 2 * ppm);
    const c = this.c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    const W = (wx, wz) => [(wx + B) * ppm, (wz + B) * ppm];
    x.fillStyle = '#2a323c'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${200 + Math.random() * 40},${210 + Math.random() * 30},230,${0.02 + Math.random() * 0.03})`; const r = 2 + Math.random() * 10; x.beginPath(); x.arc(Math.random() * S, Math.random() * S, r, 0, TAU); x.fill(); }
    // orman gölgesi (kuzey)
    const g = x.createLinearGradient(0, 0, 0, (B - 78) * ppm); g.addColorStop(0, 'rgba(12,40,26,.55)'); g.addColorStop(1, 'rgba(12,40,26,0)'); x.fillStyle = g; x.fillRect(0, 0, S, (B - 70) * ppm);
    for (const t of trees) { const [a, b] = W(t.x, t.z); x.fillStyle = t.kind === 'pine' ? '#16382a' : '#3a3a32'; x.beginPath(); x.arc(a, b, (t.kind === 'pine' ? 1.6 : 1.2) * t.s * ppm, 0, TAU); x.fill(); }
    // dere
    x.strokeStyle = '#2d607e'; x.lineWidth = STREAM_HW * 2 * ppm; x.lineCap = 'round'; x.beginPath();
    for (let z = -B; z <= B; z += 2) { const [a, b] = W(streamX(z), z); z === -B ? x.moveTo(a, b) : x.lineTo(a, b); } x.stroke();
    for (const p of map.puddles) { const [a, b] = W(p.x, p.z); x.fillStyle = p.lake ? '#5a8aa8' : '#3c6c8a'; x.beginPath(); x.arc(a, b, p.r * ppm, 0, TAU); x.fill(); if (p.lake) { x.strokeStyle = '#d8eef8'; x.lineWidth = 2; x.stroke(); } }
    // yollar + orta çizgi
    for (const r of map.roads) {
      const [a, b] = W(r.x - r.w / 2, r.z - r.d / 2); x.fillStyle = '#4c5056'; x.fillRect(a, b, r.w * ppm, r.d * ppm);
      x.strokeStyle = 'rgba(220,210,170,.35)'; x.lineWidth = 1.2; x.setLineDash([8, 8]); x.beginPath();
      if (r.w > r.d) { const [p0, q0] = W(r.x - r.w / 2, r.z), [p1] = W(r.x + r.w / 2, r.z); x.moveTo(p0, q0); x.lineTo(p1, q0); } else { const [p0, q0] = W(r.x, r.z - r.d / 2), [, q1] = W(r.x, r.z + r.d / 2); x.moveTo(p0, q0); x.lineTo(p0, q1); }
      x.stroke(); x.setLineDash([]);
    }
    // demiryolu, çitler, kamp ateşleri
    for (const p of map.props) {
      if (p.type === 'rail') { const [a, b] = W(p.x, p.z - p.len / 2), [, b2] = W(p.x, p.z + p.len / 2); x.strokeStyle = '#1e1e1e'; x.lineWidth = 5; x.beginPath(); x.moveTo(a, b); x.lineTo(a, b2); x.stroke(); x.strokeStyle = '#8a8a8a'; x.lineWidth = 1; x.setLineDash([3, 4]); x.stroke(); x.setLineDash([]); }
      else if (p.type === 'fence' || p.type === 'gfence') { const L = p.len / 2, dx = Math.cos(p.rot) * L, dz = -Math.sin(p.rot) * L, [a, b] = W(p.x - dx, p.z - dz), [a2, b2] = W(p.x + dx, p.z + dz); x.strokeStyle = p.type === 'fence' ? '#8a8a7a' : '#3a6a5a'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a, b); x.lineTo(a2, b2); x.stroke(); }
      else if (p.type === 'wagon' || p.type === 'car' || p.type === 'bus' || p.type === 'tent' || p.type === 'quonset' || p.type === 'heli' || p.type === 'canopy' || p.type === 'tractor') {
        const dm = { wagon: [12.5, 3], car: [4.3, 1.9], bus: [10.6, 2.6], tent: [4.4, 3.2], quonset: [6.2, 4.2], heli: [12, 3.2], canopy: [14, 8.4], tractor: [3.6, 1.9] }[p.type];
        const [a, b] = W(p.x, p.z); x.save(); x.translate(a, b); x.rotate(-p.rot); x.fillStyle = p.type === 'canopy' ? 'rgba(200,60,40,.45)' : p.type === 'tent' || p.type === 'quonset' ? '#4b5240' : '#3a3632'; x.fillRect(-dm[0] / 2 * ppm, -dm[1] / 2 * ppm, dm[0] * ppm, dm[1] * ppm); x.restore();
      }
    }
    for (const f of map.fires) { const [a, b] = W(f.x, f.z); x.fillStyle = '#e8803a'; x.beginPath(); x.arc(a, b, 2.4, 0, TAU); x.fill(); }
    // binalar
    for (const b of map.buildings) {
      const cs = [[-b.hx, -b.hz], [b.hx, -b.hz], [b.hx, b.hz], [-b.hx, b.hz]].map(([lx, lz]) => W(toWorld(b, lx, lz).x, toWorld(b, lx, lz).z));
      x.fillStyle = BCOL[b.type] || '#5a5a5a'; x.strokeStyle = '#0a0c10'; x.lineWidth = 2; x.beginPath(); cs.forEach(([a, c2], i) => i ? x.lineTo(a, c2) : x.moveTo(a, c2)); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.09)'; x.fill();
      if (b.type === 'hospital') { const [a, c2] = W(b.x, b.z); x.fillStyle = '#c8201a'; x.fillRect(a - 2, c2 - 6, 4, 12); x.fillRect(a - 6, c2 - 2, 12, 4); }
      const d = toWorld(b, b.frontDoor || 0, b.hz + 0.2), [da, db] = W(d.x, d.z); x.fillStyle = '#e8c46a'; x.fillRect(da - 2, db - 2, 4, 4);
    }
  }
}
class MiniMap {
  constructor(g) { this.g = g; this.cv = $('minimap'); this.x = this.cv.getContext('2d'); this.t = 0; this.cv.onclick = () => g.mapView.toggle(); }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.08;
    const g = this.g, st = g.state, p = st.players.get(g.localId), art = g.mapArt, x = this.x, S = this.cv.width, R = S / 2;
    const veh = p.vehicle ? st.vehicles.find(v => v.id === p.vehicle) : null, mpx = veh ? 1.7 : 2.6, yaw = g.rig.yaw;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, S, S);
    x.save(); x.beginPath(); x.arc(R, R, R - 2, 0, TAU); x.clip();
    x.fillStyle = '#1a2028'; x.fillRect(0, 0, S, S);
    x.translate(R, R); x.rotate(yaw);
    x.save(); x.scale(mpx / art.ppm, mpx / art.ppm); x.drawImage(art.c, -(p.x + art.B) * art.ppm, -(p.z + art.B) * art.ppm); x.restore();
    x.scale(mpx, mpx);
    const dot = (wx, wz, r, col, stroke) => { x.beginPath(); x.arc(wx - p.x, wz - p.z, r, 0, TAU); x.fillStyle = col; x.fill(); if (stroke) { x.lineWidth = 0.5; x.strokeStyle = stroke; x.stroke(); } };
    for (const s of st.structures) dot(s.x, s.z, 0.8, '#c9b27a');
    for (const v of st.vehicles) { x.save(); x.translate(v.x - p.x, v.z - p.z); x.rotate(-v.rot); x.fillStyle = v.spec.home ? '#5aa0e8' : '#9ab0c8'; x.fillRect(-v.spec.len / 2, -v.spec.wid / 2, v.spec.len, v.spec.wid); x.restore(); }
    for (const z of st.zombies) { if (!z.alive) continue; const d = Math.hypot(z.x - p.x, z.z - p.z); if (d > 30 || (z.floor !== p.floor && z.inside === p.inside && p.inside >= 0)) continue; dot(z.x, z.z, z.state === 'chase' ? 1.1 : 0.8, z.state === 'chase' ? '#ff4a3a' : 'rgba(210,70,60,.75)'); }
    for (const h of st.humans) { if (!h.alive || h.hidden || h.inVehicle || !(h.met || h.party || h.hostile)) continue; dot(h.x, h.z, 1.2, h.party ? '#7fe08a' : h.hostile ? '#ff5a4a' : relTier(h.rel)[2], '#000'); }
    // görev hedefi
    const T = g.target;
    if (T) {
      let dx = T.x - p.x, dz = T.z - p.z; const d = Math.hypot(dx, dz), lim = (R - 12) / mpx;
      const clampd = d > lim; if (clampd) { dx = dx / d * lim; dz = dz / d * lim; }
      x.save(); x.translate(dx, dz); x.rotate(-yaw); const s = 3.2 / mpx * 2.6;
      x.fillStyle = '#e8c46a'; x.strokeStyle = '#fff6d8'; x.lineWidth = 0.6; x.beginPath(); x.moveTo(0, -s); x.lineTo(s, 0); x.lineTo(0, s); x.lineTo(-s, 0); x.closePath(); x.fill(); x.stroke(); x.restore();
    }
    // oyuncu oku
    x.save(); x.rotate(-p.facing); x.fillStyle = '#ffffff'; x.strokeStyle = '#000'; x.lineWidth = 0.4; const a = 2.4; x.beginPath(); x.moveTo(0, a * 1.3); x.lineTo(a * 0.8, -a * 0.7); x.lineTo(0, -a * 0.25); x.lineTo(-a * 0.8, -a * 0.7); x.closePath(); x.fill(); x.stroke(); x.restore();
    x.restore();
    // kuzey işareti (K) ve çerçeve
    x.setTransform(1, 0, 0, 1, 0, 0);
    const nr = R - 16; x.fillStyle = '#c9b27a'; x.font = 'bold 20px Consolas, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('K', R + Math.sin(yaw) * nr, R - Math.cos(yaw) * nr);
    x.strokeStyle = 'rgba(201,178,122,.55)'; x.lineWidth = 3; x.beginPath(); x.arc(R, R, R - 3, 0, TAU); x.stroke();
  }
}
class MapView { // [M] tam harita
  constructor(g) {
    this.g = g; this.root = $('mapview'); this.cv = $('mapcv'); this.x = this.cv.getContext('2d'); this.side = $('map-side'); this.zoom = 1; this.cx = 0; this.cz = 0; this.drag = null;
    this.cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom = clamp(this.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), 1, 5); this.draw(); }, { passive: false });
    this.cv.style.touchAction = 'none'; this.pts = new Map();
    this.cv.addEventListener('pointerdown', e => { this.cv.setPointerCapture(e.pointerId); this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.pd = null; this.drag = { x: e.clientX, y: e.clientY, cx: this.cx, cz: this.cz }; this.cv.style.cursor = 'grabbing'; });
    const up = e => { this.pts.delete(e.pointerId); this.pd = null; if (!this.pts.size) { this.drag = null; this.cv.style.cursor = 'grab'; } else { const q = [...this.pts.values()][0]; this.drag = { x: q.x, y: q.y, cx: this.cx, cz: this.cz }; } };
    this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
    this.cv.addEventListener('pointermove', e => {
      if (!this.open || !this.pts.has(e.pointerId)) return; this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pts.size >= 2) { const [a, b] = [...this.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pd) { this.zoom = clamp(this.zoom * d / this.pd, 1, 5); this.draw(); } this.pd = d; return; } // iki parmakla yakınlaştır
      if (!this.drag) return; const k = this.scale(); this.cx = this.drag.cx - (e.clientX - this.drag.x) / k; this.cz = this.drag.cz - (e.clientY - this.drag.y) / k; this.draw();
    });
  }
  get open() { return !this.root.classList.contains('hidden'); }
  toggle() {
    if (this.open) { this.root.classList.add('hidden'); this.g.audio.uiClick(); return; }
    const p = this.g.state.players.get(this.g.localId); this.cx = p.x; this.cz = p.z; this.zoom = 1;
    const sz = Math.floor(Math.min(innerWidth - (IS_MOBILE ? 250 : 360), innerHeight - (IS_MOBILE ? 16 : 40))); this.cv.width = this.cv.height = Math.max(300, sz) * Math.min(2, devicePixelRatio || 1); this.cv.style.width = this.cv.style.height = Math.max(300, sz) + 'px';
    this.root.classList.remove('hidden'); this.g.audio.pageTurn(); this.draw(); this.renderSide();
  }
  close() { this.root.classList.add('hidden'); }
  scale() { return (this.cv.width / (this.g.map.bounds * 2)) * this.zoom / (this.cv.width / parseFloat(this.cv.style.width)); }
  draw() {
    const g = this.g, st = g.state, p = st.players.get(g.localId), art = g.mapArt, x = this.x, S = this.cv.width, B = art.B;
    const k = (S / (B * 2)) * this.zoom; // px / m (tuval)
    if (this.zoom <= 1) { this.cx = 0; this.cz = 0; }
    const ox = S / 2 - this.cx * k, oz = S / 2 - this.cz * k, W = (wx, wz) => [ox + wx * k, oz + wz * k];
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#10141a'; x.fillRect(0, 0, S, S);
    x.drawImage(art.c, ox - B * k, oz - B * k, B * 2 * k, B * 2 * k);
    const fs = Math.max(10, Math.round(S / 90));
    // bina adları
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const b of g.map.buildings) { const [a, c] = W(b.x, b.z); x.font = `${fs}px Consolas, monospace`; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(b.name, a, c - b.hz * k - fs * 0.7); x.fillStyle = '#e8eef5'; x.fillText(b.name, a, c - b.hz * k - fs * 0.7); }
    const label = (txt, a, c, col = '#cfd9e5', size = fs) => { x.font = `${size}px Consolas, monospace`; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.9)'; x.strokeText(txt, a, c); x.fillStyle = col; x.fillText(txt, a, c); };
    // bölge adları
    for (const [t, wx, wz] of [['ÇAM ORMANI', -60, -122], ['DONMUŞ GÖLET', 34, -132], ['DEMİRYOLU', -132, -100], ['MERKEZ KÖYÜ', -30, 132], ['AKLİMAN YOLU ↓', 110, 145], ['DERE', 66, -70], ['KARANTİNA NOKTASI', 7, 36]]) { const [a, c] = W(wx, wz); label(t, a, c, '#8a98aa', fs * 1.1); }
    // araçlar
    for (const v of st.vehicles) { const [a, c] = W(v.x, v.z); x.save(); x.translate(a, c); x.rotate(-v.rot); x.fillStyle = v.spec.home ? '#5aa0e8' : '#9ab0c8'; x.strokeStyle = '#000'; x.lineWidth = 2; x.fillRect(-v.spec.len / 2 * k, -v.spec.wid / 2 * k, v.spec.len * k, v.spec.wid * k); x.strokeRect(-v.spec.len / 2 * k, -v.spec.wid / 2 * k, v.spec.len * k, v.spec.wid * k); x.restore(); label(v.spec.name.split(' ')[0] + (v.type === 'bus' ? ' · EV' : ''), a, c + (v.spec.wid * k + fs), v.spec.home ? '#8ac8ff' : '#aabbcc', fs * 0.85); }
    for (const s of st.structures) { const [a, c] = W(s.x, s.z); x.fillStyle = '#c9b27a'; x.fillRect(a - 3, c - 3, 6, 6); }
    // söylentiler (?) ve kişiler
    const list = st.questList(p);
    for (const q of list) if (q.kind === 'rumor' && q.loc) { const [a, c] = W(q.loc.x, q.loc.z); x.fillStyle = 'rgba(30,36,46,.9)'; x.beginPath(); x.arc(a, c, fs * 0.8, 0, TAU); x.fill(); x.strokeStyle = '#8a98aa'; x.lineWidth = 2; x.stroke(); label('?', a, c + 1, '#e8eef5', fs * 1.1); }
    for (const h of st.humans) { if (!h.alive || h.hidden || h.inVehicle || !(h.met || h.party)) continue; const [a, c] = W(h.x, h.z); x.fillStyle = h.party ? '#7fe08a' : h.hostile ? '#ff5a4a' : relTier(h.rel)[2]; x.beginPath(); x.arc(a, c, fs * 0.45, 0, TAU); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 2; x.stroke(); if (!h.party) label(h.name, a, c - fs, '#cfd9e5', fs * 0.8); }
    // aktif görev hedefleri
    let n = 0;
    for (const q of list) {
      if (q.kind !== 'active' || !q.target) continue; n++;
      const T = q.target, [a, c] = W(T.x, T.z), on = g.trackHid === q.h.id, s = fs * (on ? 0.95 : 0.65);
      x.save(); x.translate(a, c); x.rotate(Math.PI / 4); x.fillStyle = on ? '#e8c46a' : 'rgba(232,196,106,.55)'; x.strokeStyle = on ? '#fff6d8' : '#000'; x.lineWidth = 2; x.fillRect(-s, -s, s * 2, s * 2); x.strokeRect(-s, -s, s * 2, s * 2); x.restore();
      label(String(n), a, c + 1, '#10141a', fs * 0.9);
      if (on) label(q.title + (T.floor ? ` · ${T.floor + 1}. KAT` : ''), a, c + s * 2 + fs * 0.6, '#ffe7a8', fs);
    }
    if (g.target && !g.target.hid) { const T = g.target, [a, c] = W(T.x, T.z), s = fs * 0.95; x.save(); x.translate(a, c); x.rotate(Math.PI / 4); x.fillStyle = '#e8c46a'; x.strokeStyle = '#fff6d8'; x.lineWidth = 2; x.fillRect(-s, -s, s * 2, s * 2); x.strokeRect(-s, -s, s * 2, s * 2); x.restore(); label(T.title, a, c + s * 2 + fs * 0.6, '#ffe7a8', fs); }
    // ekip ve oyuncu
    const [pa, pc] = W(p.x, p.z);
    x.save(); x.translate(pa, pc); x.rotate(-p.facing); const ar = fs * 1.0; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, ar * 1.3); x.lineTo(ar * 0.8, -ar * 0.7); x.lineTo(0, -ar * 0.25); x.lineTo(-ar * 0.8, -ar * 0.7); x.closePath(); x.fill(); x.stroke(); x.restore();
    label('SEN', pa, pc - fs * 1.6, '#ffffff', fs);
    // kuzey oku ve ölçek
    label('K ↑', S - fs * 3, fs * 2, '#c9b27a', fs * 1.3);
    const sb = 50 * k; x.fillStyle = '#c9b27a'; x.fillRect(fs * 2, S - fs * 2, sb, 3); label('50 m', fs * 2 + sb / 2, S - fs * 3.2, '#c9b27a', fs * 0.9);
  }
  renderSide() {
    const g = this.g, st = g.state, p = st.players.get(g.localId), list = st.questList(p);
    let h = `<h3>KASABA HARİTASI</h3><div class="lg">
      <span style="color:#fff">▲</span><span>Sen</span><span style="color:#e8c46a">◆</span><span>Görev hedefi (sarı: takip edilen)</span>
      <span style="color:#8a98aa">?</span><span>Söylenti: yardıma ihtiyacı olan biri</span><span style="color:#7fe08a">●</span><span>Ekip</span>
      <span style="color:#5aa0e8">▬</span><span>Hareketli ev / araç</span><span style="color:#ff4a3a">●</span><span>Enfekte (mini haritada)</span>
      <span style="color:#e8803a">●</span><span>Kamp ateşi</span><span style="color:#e8c46a">▪</span><span>Bina kapısı</span></div>
      <div style="font-size:10px;color:#5f6d80;margin-bottom:8px">TEKERLEK: YAKINLAŞ · SÜRÜKLE: KAYDIR · GÖREVE TIKLA: TAKİP ET · [M]/[ESC] KAPAT</div>`;
    const act = list.filter(q => q.kind === 'active'); let n = 0;
    h += `<h3 style="margin-top:6px">GÖREVLER (${act.length})</h3>`;
    for (const q of act) { n++; const T = q.target, d = T ? Math.round(Math.hypot(T.x - p.x, T.z - p.z)) : 0; h += `<div class="q${g.trackHid === q.h.id ? ' on' : ''}" data-h="${q.h.id}"><b>${n}. ${q.title}</b> <span style="color:#6f7d90">· ${q.h.name}</span><div class="r">${T ? T.text : 'Hedef görünmüyor.'}</div>${T ? `<div class="r" style="color:#c9b27a">${d} m${T.floor ? ' · ' + (T.floor + 1) + '. KAT' : ''}</div>` : ''}</div>`; }
    const rum = list.filter(q => q.kind === 'rumor');
    if (rum.length) { h += `<h3 style="margin-top:12px">SÖYLENTİLER (${rum.length})</h3>`; for (const q of rum) h += `<div class="q" style="cursor:default"><b>? ${q.title}</b><div class="r">${q.where}</div></div>`; }
    const done = list.filter(q => q.kind === 'done'); if (done.length) h += `<div class="r" style="margin-top:8px">TAMAMLANAN: ${done.map(q => q.title).join(' · ')}</div>`;
    this.side.innerHTML = h;
    this.side.querySelectorAll('[data-h]').forEach(e => e.onclick = () => { g.trackHid = e.dataset.h; g.audio.uiClick(); this.draw(); this.renderSide(); });
  }
}
class QuestMarker { // dünyada takip edilen görevin işareti; ekran dışındaysa kenarda ok
  constructor() { this.el = $('qmark'); this.a = this.el.querySelector('.a'); this.d = this.el.querySelector('.d'); this.b = this.el.querySelector('b'); this.i = this.el.querySelector('i'); this.key = ''; }
  hide() { if (this.el.style.display !== 'none') this.el.style.display = 'none'; }
  update(g, T, p, camera) {
    if (!T || g.cine || !p.alive || g.uiOpen() || g.mapView.open) return this.hide();
    const d = Math.hypot(T.x - p.x, T.z - p.z);
    if (d < 1.6 && (T.floor || 0) === p.floor) return this.hide();
    _v.set(T.x, (T.floor || 0) * 3 + 3.1, T.z).project(camera);
    const W = innerWidth, H = innerHeight, behind = _v.z > 1;
    let sx = (_v.x * 0.5 + 0.5) * W, sy = (-_v.y * 0.5 + 0.5) * H; if (behind) { sx = W - sx; sy = H - sy; }
    const m = 70, off = behind || sx < m || sx > W - m || sy < m || sy > H - m;
    if (off) { const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy, s = Math.min((W / 2 - m) / Math.abs(dx || 1e-3), (H / 2 - m) / Math.abs(dy || 1e-3)); sx = cx + dx * s; sy = cy + dy * s; this.a.style.display = ''; this.a.style.transform = `rotate(${Math.atan2(dy, dx) + Math.PI / 2}rad)`; }
    else this.a.style.display = 'none';
    this.el.style.display = 'block'; this.el.style.left = sx.toFixed(0) + 'px'; this.el.style.top = sy.toFixed(0) + 'px';
    const fl = (T.floor || 0) !== p.floor ? ` · ${(T.floor || 0) + 1}. KAT` : '';
    const key = T.title + Math.round(d) + fl; if (key !== this.key) { this.key = key; this.b.textContent = T.title; this.i.textContent = `${Math.round(d)} m${fl}`; }
  }
}
