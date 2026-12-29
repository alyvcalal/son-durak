
/* ===================== 19. ARAYÜZ (HUD · ETİKETLER · BALONLAR · DİYALOG · ENVANTER · EYLEM · İNŞA · DOLAP · GAZETE) ===================== */
const $ = id => document.getElementById(id);
class HUD {
  constructor() {
    this.el = {}; this.cache = {}; this.toastT = 0; this.dmg = 0; this.hitT = 0;
    for (const id of ['hud', 'hud-loc', 'hud-obj', 'hud-day', 'hud-env', 'fps', 'dpr', 'zc', 'zchase', 'hud-help', 'party', 'hp-bar', 'hp-num', 'food-bar', 'food-num', 'water-bar', 'water-num',
      'warm-bar', 'warm-num', 'fat-bar', 'fat-num', 'mor-bar', 'mor-num', 'bat-bar', 'bat-num', 'c-flash', 'c-stance', 'c-surf', 'c-alert', 'c-bleed', 'noise-bar', 'wind', 'wind-kmh', 'wpn-name', 'slot1', 'slot2', 'slot3', 'slot4', 'ammo',
      'reserve', 'reload-bar', 'reload-fill', 'reload-txt', 'kills', 'pcount', 'veh', 'veh-name', 'veh-lights', 'veh-spd', 'fuel-bar', 'fuel-num', 'vhp-bar', 'vhp-num', 'veh-armor', 'prompt', 'feed', 'toast',
      'crosshair', 'hitmark', 'ch-reload', 'dmg', 'cold', 'gfx-btn', 'sleep', 'sleep-t']) this.el[id] = $(id);
    this.windSvg = this.el.wind.querySelector('svg');
  }
  show() { this.el.hud.classList.remove('hidden'); this.el.crosshair.classList.remove('hidden'); }
  hide() { this.el.hud.classList.add('hidden'); this.el.crosshair.classList.add('hidden'); }
  set(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; this.el[id].textContent = v; } }
  html(id, v) { if (this.cache['h' + id] !== v) { this.cache['h' + id] = v; this.el[id].innerHTML = v; } }
  bar(id, k) { const w = (clamp(k, 0, 1) * 100).toFixed(1) + '%'; if (this.cache['b' + id] !== w) { this.cache['b' + id] = w; this.el[id].firstElementChild.style.width = w; } }
  cls(id, c, on) { const k = 'c' + id + c; if (this.cache[k] !== on) { this.cache[k] = on; this.el[id].classList.toggle(c, on); } }
  toast(t, ms = 2200) { const e = this.el.toast; e.textContent = t; e.style.opacity = 1; this.toastT = ms / 1000; }
  feed(t, color) { const d = document.createElement('div'); d.textContent = t; if (color) d.style.color = color; this.el.feed.prepend(d); setTimeout(() => d.remove(), 3300); while (this.el.feed.children.length > 7) this.el.feed.lastChild.remove(); }
  damage(v) { this.dmg = Math.min(1, this.dmg + v); }
  hitMarker(kill) { this.el.hitmark.classList.toggle('kill', !!kill); this.el.hitmark.style.opacity = 1; this.hitT = 0.15; }
  toggleHelp() { this.el['hud-help'].classList.toggle('hidden'); }
  setGfx(high) { this.el['gfx-btn'].textContent = 'GRAFİK: ' + (high ? 'YÜKSEK' : 'DÜŞÜK'); }
  update(dt, p, st, g) {
    const sun = st.sun(), clock = st.clock(), temp = st.temperature(), w = st.weather;
    const phase = sun.h >= 5.5 && sun.h < 7.6 ? 'ŞAFAK' : sun.h >= 7.6 && sun.h < 16.4 ? 'GÜNDÜZ' : sun.h >= 16.4 && sun.h < 18 ? 'ALACAKARANLIK' : 'GECE';
    this.set('hud-day', `GÜN ${st.day()} · ${fmtTime(clock)}`);
    this.set('hud-env', `${temp < 0 ? '−' : ''}${Math.abs(temp).toFixed(0)}°C · ${w.snow > 0.75 ? 'YOĞUN KAR' : w.snow > 0.4 ? 'KAR' : 'HAFİF KAR'} · ${phase}${sun.night > 0.5 ? ' · DONDURUCU GECE' : ''}`);
    const veh = p.vehicle ? st.vehicles.find(v => v.id === p.vehicle) : null, home = p.inVeh ? st.vehicles.find(v => v.id === p.inVeh) : null;
    this.set('hud-loc', veh ? `DİREKSİYONDA · ${veh.spec.name}` : home ? `HAREKETLİ EV · ${home.spec.name}${home.stove > 0 ? ' · SOBA YANIYOR' : ''}` : p.inside >= 0 ? `${st.map.buildings[p.inside].name} · KAT ${p.floor + 1}` : 'DIŞARIDA');
    this.set('hud-obj', g.objective());
    const hpk = p.hp / CONFIG.player.hp;
    this.bar('hp-bar', hpk); this.set('hp-num', String(Math.ceil(p.hp))); this.cls('hp-bar', 'low', hpk < 0.35);
    this.bar('food-bar', p.food / 100); this.set('food-num', String(Math.round(p.food))); this.cls('food-bar', 'warn', p.food < 15);
    this.bar('water-bar', p.water / 100); this.set('water-num', String(Math.round(p.water))); this.cls('water-bar', 'warn', p.water < 15);
    this.bar('warm-bar', p.warmth / 100); this.set('warm-num', (33.2 + p.warmth / 100 * 3.4).toFixed(1)); this.cls('warm-bar', 'warn', p.warmth < 22);
    this.bar('fat-bar', 1 - p.fatigue / 100); this.set('fat-num', String(Math.round(100 - p.fatigue))); this.cls('fat-bar', 'warn', p.fatigue > 85);
    this.bar('mor-bar', p.morale / 100); this.set('mor-num', String(Math.round(p.morale))); this.cls('mor-bar', 'warn', p.morale < 15);
    this.bar('bat-bar', p.battery / 100); this.set('bat-num', String(Math.round(p.battery)));
    this.set('c-flash', p.vehicle ? (veh && veh.lights ? 'FAR AÇIK' : 'FAR KAPALI') : p.flashlight ? 'FENER AÇIK' : 'FENER KAPALI');
    this.cls('c-flash', 'on', p.vehicle ? !!(veh && veh.lights) : p.flashlight); this.cls('c-flash', 'off', p.vehicle ? !(veh && veh.lights) : !p.flashlight);
    const tk = p.task ? { search: 'ARIYOR', sleep: 'UYUYOR', sit: 'ATEŞ BAŞINDA', read: 'OKUYOR', weld: 'KAYNAK', chop: 'ODUN KESİYOR', scrap: 'HURDA SÖKÜYOR', cook: 'PİŞİRİYOR', boil: 'KAYNATIYOR', refuel: 'YAKIT', repair: 'TAMİR', revive: 'KALDIRIYOR' }[p.task.kind] : null;
    this.set('c-stance', p.vehicle ? 'SÜRÜCÜ' : tk || (p.crouch ? 'EĞİLMİŞ' : p.sprint ? 'KOŞUYOR' : 'AYAKTA'));
    this.set('c-surf', { snow: 'KAR', road: 'YOL', water: 'SU · ISI KAYBI', floor: 'ZEMİN' }[p.surface] || 'KAR');
    const chasingMe = st.zombies.some(z => z.alive && z.state === 'chase' && z.target === p);
    const inv = st.zombies.some(z => z.alive && z.state === 'investigate' && Math.hypot(z.tx - p.x, z.tz - p.z) < 10);
    this.set('c-alert', chasingMe ? 'TAKİP EDİLİYORSUN' : inv ? 'ARANIYORSUN' : 'GİZLİ'); this.cls('c-alert', 'alert', chasingMe); this.cls('c-alert', 'off', !chasingMe && !inv);
    this.cls('c-bleed', 'hidden', !p.bleed);
    this.bar('noise-bar', p.noise);
    const rel = Math.atan2(w.windX, w.windZ) - g.rig.yaw;
    const deg = (-rel * 180 / Math.PI + 180).toFixed(0); if (this.cache.wd !== deg) { this.cache.wd = deg; this.windSvg.style.transform = `rotate(${deg}deg)`; }
    this.set('wind-kmh', `${Math.round(w.speed * 3.6 * 2.2)} km/s`);
    // silah
    const W = WEAPONS[p.weapon], wp = p.weapons[p.weapon];
    this.html('wpn-name', `${W.name} <span>· ${W.mode}</span>`);
    for (let i = 0; i < 4; i++) { const k = WEAPON_ORDER[i], id = 'slot' + (i + 1); this.cls(id, 'own', p.weapons[k].own); this.cls(id, 'cur', k === p.weapon); }
    if (W.melee) { this.set('ammo', '—'); this.set('reserve', 'YAKIN'); this.cls('ammo', 'low', false); }
    else { this.set('ammo', String(wp.mag)); this.cls('ammo', 'low', wp.mag <= Math.ceil(W.mag * 0.2)); this.set('reserve', String(p.inv[W.ammo] || 0)); }
    const rl = p.reloadT > 0;
    this.el['reload-bar'].style.opacity = rl || (p.task && p.task.dur) ? 1 : 0;
    if (rl) this.el['reload-fill'].style.width = ((1 - p.reloadT / W.reload) * 100).toFixed(0) + '%';
    else if (p.task && p.task.dur) this.el['reload-fill'].style.width = ((1 - p.task.t / p.task.dur) * 100).toFixed(0) + '%';
    this.set('reload-txt', rl ? 'ŞARJÖR DEĞİŞTİRİLİYOR…' : p.task && p.task.dur ? tk + '…' : W.melee ? '' : wp.mag === 0 ? ((p.inv[W.ammo] || 0) ? 'ŞARJÖR BOŞ · [R]' : 'MÜHİMMAT YOK') : '');
    this.set('ch-reload', rl ? 'ŞARJÖR' : !W.melee && wp.mag === 0 ? 'BOŞ' : '');
    this.set('kills', String(p.kills));
    const party = st.partyOf(p.id).filter(h => h.alive);
    this.set('pcount', String(party.length));
    // araç
    this.cls('veh', 'hidden', !veh);
    if (veh) {
      this.set('veh-name', veh.spec.name); this.set('veh-lights', veh.lights ? 'FAR: AÇIK' : 'FAR: KAPALI');
      this.set('veh-spd', String(Math.round(Math.abs(veh.speed) * 3.6)));
      this.bar('fuel-bar', veh.fuel / 100); this.set('fuel-num', Math.round(veh.fuel) + '%');
      this.bar('vhp-bar', veh.health / 100); this.set('vhp-num', Math.round(veh.health) + '%');
      this.set('veh-armor', '▮'.repeat(veh.armor) + '▯'.repeat(4 - veh.armor));
    }
    // ekip
    let ph = '';
    for (const h of party) {
      const job = h.scav ? 'ERZAK ARIYOR' : h.downed ? 'YARALI!' : h.inVehicle ? 'ARAÇTA' : JOB_NAMES[h.job] || '';
      ph += `<div class="pm${h.downed ? ' down' : ''}">${h.name.toUpperCase()} <span style="color:#c9b27a">· ${job}</span><div class="bar"><i style="width:${Math.max(0, h.hp / h.maxHp * 100).toFixed(0)}%"></i></div></div>`;
    }
    this.html('party', ph);
    // etkileşim istemi
    let pr = '';
    if (p.task && p.task.dur) pr = `<kbd>…</kbd>${tk}<div class="pbar"><i style="width:${((1 - p.task.t / p.task.dur) * 100).toFixed(0)}%"></i></div>`;
    else if (p.task && p.task.kind === 'sit') pr = '<kbd>E</kbd>KALK · Ateş başında dinleniyorsun (moral ↑, ısı ↑)';
    else if (p.alive && !st.dialogue && !st.menu && !g.build.open) { const it = st.interactFor(p); if (it) pr = `<kbd>E</kbd>${it.label}${it.acts.length > 1 ? ' <span style="color:#7f8da0">· ' + it.acts.length + ' SEÇENEK</span>' : !it.acts[0].ok ? ' <span style="color:#d08a3c">· ' + (it.acts[0].why || '') + '</span>' : ''}`; }
    this.cls('prompt', 'hidden', !pr); if (pr) this.html('prompt', pr);
    // nişangâh
    const ptr = g.input.pointer, ch = this.el.crosshair;
    ch.style.transform = `translate(${ptr.x}px,${ptr.y}px)`;
    ch.style.setProperty('--g', (6 + p.spread * 260).toFixed(1) + 'px');
    this.cls('crosshair', 'hidden', !!p.vehicle || !p.alive || g.uiOpen() || g.build.placing);
    // uyku
    const sleeping = p.task && p.task.kind === 'sleep';
    this.cls('sleep', 'hidden', !sleeping); if (sleeping) this.set('sleep-t', `GÜN ${st.day()} · ${fmtTime(clock)}`);
    // ekran efektleri
    this.dmg = Math.max(0, this.dmg - dt * 0.9);
    this.el.dmg.style.opacity = Math.max(this.dmg, p.alive && hpk < 0.3 ? (0.3 - hpk) * 1.6 * (0.7 + 0.3 * Math.sin(performance.now() * 0.006)) : 0).toFixed(3);
    this.el.cold.style.opacity = (p.cold * 0.85).toFixed(3);
    this.hitT -= dt; if (this.hitT <= 0) this.el.hitmark.style.opacity = 0;
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.el.toast.style.opacity = 0; }
  }
}
class NameTags { // ilişki kademesine göre isim etiketleri
  constructor() { this.root = $('tags'); this.pool = []; }
  update(g, humans, p, camera) {
    let n = 0; const W = innerWidth, H = innerHeight;
    if (!g.uiOpen() && p.alive && !g.cine && !g.dying && !g.paused && !(p.task && p.task.kind === 'sleep')) for (const h of humans) {
      if (!h.alive || h.hidden || h.inVehicle) continue;
      if (h.inside >= 0 && h.inside === p.inside && h.floor !== p.floor) continue;
      if (h.inside !== p.inside && h.floor > 0) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z); if (d > 16) continue;
      _v.set(h.x, g.groundY(h.x, h.z, h.inside, h.y, h.inVeh) + 2.15, h.z).project(camera);
      if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) continue;
      let e = this.pool[n]; if (!e) { e = document.createElement('div'); e.className = 'tag'; this.root.appendChild(e); this.pool.push(e); }
      const t = relTier(h.rel), status = h.downed ? 'YARALI · [E] KALDIR' : h.party ? `EKİP · ${JOB_NAMES[h.job] || ''}` : h.hostile ? 'DÜŞMAN' : t[1];
      const key = h.name + status + (d < 2.3 && !h.hostile && !h.downed ? 1 : 0);
      if (e._k !== key) { e._k = key; e.innerHTML = `<b>${h.name}</b><i style="color:${h.hostile ? '#d24b3c' : h.downed ? '#ff8a7a' : t[2]}">${status}${d < 2.3 && !h.hostile && !h.downed ? ' · [E] KONUŞ' : ''}</i>`; }
      e.style.display = ''; e.style.left = ((_v.x * 0.5 + 0.5) * W).toFixed(0) + 'px'; e.style.top = ((-_v.y * 0.5 + 0.5) * H).toFixed(0) + 'px';
      e.style.opacity = (1 - smooth(10, 16, d)).toFixed(2);
      n++;
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i].style.display = 'none';
  }
}
class Bubbles { // konuşma balonları: ateş başı sohbetleri, karakter tepkileri
  constructor() { this.root = $('bubbles'); this.list = []; }
  add(hid, text, ms) { const old = this.list.find(b => b.hid === hid); if (old) { old.el.remove(); this.list.splice(this.list.indexOf(old), 1); } const el = document.createElement('div'); el.className = 'bub'; this.root.appendChild(el); this.list.push({ hid, text, t: ms / 1000, el, key: '' }); }
  clear() { for (const b of this.list) b.el.remove(); this.list = []; }
  update(dt, g, camera) {
    const st = g.state, W = innerWidth, H = innerHeight;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i]; b.t -= dt; const h = st.humanById(b.hid);
      if (b.t <= 0 || !h || !h.alive || h.hidden || g.cine) { b.el.remove(); this.list.splice(i, 1); continue; }
      if (!b.key) { b.key = 1; b.el.innerHTML = `<b>${h.name.toUpperCase()}</b>${b.text}`; }
      _v.set(h.x, g.groundY(h.x, h.z, h.inside, h.y, h.inVeh) + 2.5, h.z).project(camera);
      const vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
      b.el.style.display = vis ? '' : 'none'; b.el.style.left = ((_v.x * 0.5 + 0.5) * W).toFixed(0) + 'px'; b.el.style.top = ((-_v.y * 0.5 + 0.5) * H).toFixed(0) + 'px';
      b.el.style.opacity = Math.min(1, b.t * 2).toFixed(2);
    }
  }
}
class DialogueUI {
  constructor(g) {
    this.g = g; this.el = { root: $('dlg'), name: $('dlg-name'), role: $('dlg-role'), rel: $('dlg-rel'), bar: $('dlg-relbar'), text: $('dlg-text'), opts: $('dlg-opts') };
    this.key = null; this.full = ''; this.shown = 0; this.typeAcc = 0; this.opts = [];
  }
  get open() { return !this.el.root.classList.contains('hidden'); }
  update(dt) {
    const st = this.g.state, v = st.dlg.view();
    if (!v) { if (this.open) { this.el.root.classList.add('hidden'); this.key = null; } return; }
    if (!this.open) this.el.root.classList.remove('hidden');
    const h = v.h, s = h.story, d = st.dialogue, key = h.id + ':' + d.node + ':' + v.opts.map(o => o.t + o.ok).join('|');
    const t = relTier(h.rel);
    this.el.name.textContent = h.name.toUpperCase(); this.el.role.textContent = s.role + (h.party ? ' · EKİPTE · ' + (SKILL_NAMES[s.skill] || '') : '');
    this.el.rel.textContent = `${t[1]} (${h.rel > 0 ? '+' : ''}${Math.round(h.rel)})`; this.el.rel.style.color = t[2];
    this.el.bar.style.width = ((h.rel + 100) / 2).toFixed(0) + '%'; this.el.bar.style.background = t[2];
    if (key !== this.key) {
      const textChanged = !this.key || this.key.split(':').slice(0, 2).join(':') !== key.split(':').slice(0, 2).join(':');
      this.key = key; this.opts = v.opts;
      if (textChanged) { this.full = v.text; this.shown = 0; this.g.audio.voice(s.look.small ? 1.7 : (h.id.charCodeAt(2) % 5) * 0.12 + (s.look.old ? 0.72 : 0.84), 5 + Math.min(10, v.text.length / 18 | 0)); }
      this.el.opts.innerHTML = '';
      v.opts.forEach((o, i) => {
        const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd>${o.t}${o.ok ? '' : ` <span style="color:#d08a3c">— ${o.why || 'KOŞUL SAĞLANMADI'}</span>`}`;
        if (!o.ok) b.disabled = true; b.onclick = () => this.choose(i); this.el.opts.appendChild(b);
      });
    }
    if (this.shown < this.full.length) {
      this.typeAcc += dt * 70; const n = Math.floor(this.typeAcc); this.typeAcc -= n;
      if (n > 0) { this.shown = Math.min(this.full.length, this.shown + n); this.el.text.textContent = this.full.slice(0, this.shown); if (Math.random() < 0.3) this.g.audio.typeKey(); }
    }
  }
  choose(i) {
    if (this.shown < this.full.length) { this.shown = this.full.length; this.el.text.textContent = this.full; return; }
    const o = this.opts[i]; if (!o || !o.ok) return;
    this.g.audio.uiClick(); this.g.session.action({ type: 'dlgChoose', i });
  }
  close() { this.g.session.action({ type: 'dlgEnd' }); }
}
class MenuUI { // E menüsü: birden fazla eylem olduğunda
  constructor(g) { this.g = g; this.root = $('menu'); this.title = $('menu-title'); this.opts = $('menu-opts'); this.key = ''; }
  get open() { return !this.root.classList.contains('hidden'); }
  update() {
    const m = this.g.state.menu;
    if (!m) { if (this.open) { this.root.classList.add('hidden'); this.key = ''; } return; }
    if (!this.open) this.root.classList.remove('hidden');
    const key = m.title + m.acts.map(a => a.label + a.ok).join('|'); if (key === this.key) return; this.key = key;
    this.title.textContent = m.title; this.opts.innerHTML = '';
    m.acts.forEach((a, i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd>${a.label}${a.ok ? '' : ` <span class="why">— ${a.why || 'YAPILAMAZ'}</span>`}`; if (!a.ok) b.disabled = true; b.onclick = () => this.choose(i); this.opts.appendChild(b); });
  }
  choose(i) { const m = this.g.state.menu; if (!m || !m.acts[i] || !m.acts[i].ok) return; this.g.audio.uiClick(); this.g.session.action({ type: 'menu', i }); }
  close() { this.g.session.action({ type: 'menuClose' }); }
}
class BuildUI { // B: inşa ve araç içi üretim
  constructor(g) { this.g = g; this.root = $('build'); this.list = $('build-list'); this.ctx = $('build-ctx'); this.sel = null; this.rot = 0; this.key = ''; this.slot = 0; this.vid = null; }
  get open() { return !this.root.classList.contains('hidden'); }
  get placing() { return this.open && this.sel && RECIPES[this.sel].where === 'out'; }
  toggle() { if (this.open) this.close(); else { this.root.classList.remove('hidden'); this.key = ''; this.render(); } this.g.audio.uiClick(); }
  close() { this.root.classList.add('hidden'); this.sel = null; this.g.sview.setGhost(null); }
  homeNear(p) { let best = null, bd = 99; for (const v of this.g.state.vehicles) { if (!v.spec.home || v.driver) continue; const d = Math.hypot(v.x - p.x, v.z - p.z) - v.spec.len / 2; if (d < 4 && d < bd) { bd = d; best = v; } } return best; }
  render() {
    if (!this.open) return;
    const st = this.g.state, p = st.players.get(this.g.localId), home = this.homeNear(p), bench = st.hasBench(p);
    const key = BUILD_ORDER.map(r => st.hasCost(p, RECIPES[r].cost) ? 1 : 0).join('') + (home ? home.id + home.slots.join(',') : '') + bench + this.sel + this.slot;
    if (key === this.key) return; this.key = key;
    this.ctx.textContent = (bench ? '· TEZGÂH YAKIN' : '· TEZGÂH YOK') + (home ? ` · ${home.spec.name}` : '');
    let h = '<div class="grp">DIŞ YAPILAR</div>';
    const row = (r, ok, why, extra = '') => { const R = RECIPES[r]; return `<button data-r="${r}" class="${this.sel === r ? 'sel' : ''}" ${ok ? '' : 'disabled'}>${R.n} <span style="color:#c9b27a">· ${st.costText(R.cost)}</span>${R.bench ? ' <span style="color:#7f8da0">· TEZGÂH</span>' : ''}${extra}<span class="bd">${R.d}</span>${ok ? '' : `<span class="why">${why}</span>`}</button>`; };
    for (const r of BUILD_ORDER) { const R = RECIPES[r]; if (R.where !== 'out') continue; const ok = st.hasCost(p, R.cost) && (!R.bench || bench); h += row(r, ok, !st.hasCost(p, R.cost) ? 'MALZEME YETERSİZ' : 'YAKINDA TEZGÂH GEREKLİ'); }
    h += `<div class="grp">HAREKETLİ EV İÇİ ${home ? '· ' + home.spec.name : '· (OTOBÜS / MİNİBÜS YANINDA)'}</div>`;
    if (home) {
      const free = home.slots.map((t, i) => t ? null : i).filter(i => i !== null);
      if (!free.includes(this.slot)) this.slot = free[0] ?? 0;
      h += `<div style="font-size:11px;color:#9aa8ba;margin:4px 0">YUVALAR: ${home.slots.map((t, i) => `<span data-slot="${i}" style="cursor:pointer;pointer-events:auto;padding:1px 5px;border:1px solid ${i === this.slot ? '#7fe08a' : '#2a3646'};margin-right:3px;color:${t ? '#7f8da0' : '#e8eef5'}">${i + 1}${t ? ':' + RECIPES[t].n.split(' ')[0] : ''}</span>`).join('')}</div>`;
      for (const r of BUILD_ORDER) { const R = RECIPES[r]; if (R.where !== 'bus') continue; const c = st.canFurnish(p, r, home.id, this.slot); h += row(r, c.ok, c.why); }
    } else h += '<div style="font-size:11px;color:#7f8da0;padding:6px 0">Otobüse ya da kargo minibüsüne yaklaş: soba, ranza, dolap, tezgâh, kitaplık, gaz lambası kurabilirsin.</div>';
    this.list.innerHTML = h;
    this.list.querySelectorAll('[data-r]').forEach(b => b.onclick = () => this.pick(b.dataset.r, home));
    this.list.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => { this.slot = +b.dataset.slot; this.key = ''; this.render(); });
  }
  pick(r, home) {
    const R = RECIPES[r]; this.g.audio.uiClick();
    if (R.where === 'bus') { if (home) this.g.session.action({ type: 'build', rec: r, vid: home.id, slot: this.slot }); this.key = ''; setTimeout(() => this.render(), 30); return; }
    this.sel = this.sel === r ? null : r; this.key = ''; this.render();
    if (!this.sel) this.g.sview.setGhost(null);
  }
  rotate() { this.rot += Math.PI / 4; }
  update(p, aim) { // hayalet önizleme
    if (!this.open) return;
    this.render();
    if (!this.placing) { this.g.sview.setGhost(null); return; }
    const st = this.g.state, d = Math.hypot(aim.x - p.x, aim.z - p.z), k = d > 6.5 ? 6.5 / d : 1;
    const x = p.x + (aim.x - p.x) * k, z = p.z + (aim.z - p.z) * k, c = st.canPlace(p, this.sel, x, z, this.rot);
    this.ghost = { x, z, ok: c.ok, why: c.why };
    this.g.sview.setGhost(this.sel, x, this.g.groundY(x, z, -1), z, this.rot, c.ok);
  }
  place() { if (!this.placing || !this.ghost) return; if (!this.ghost.ok) { this.g.hud.toast(this.ghost.why || 'BURAYA KURULMAZ'); this.g.audio.dryFire(); return; } this.g.session.action({ type: 'build', rec: this.sel, x: this.ghost.x, z: this.ghost.z, rot: this.rot }); this.key = ''; }
}
class StashUI {
  constructor(g) { this.g = g; this.root = $('stash'); this.mine = $('stash-mine'); this.box = $('stash-box'); this.vid = null; }
  get open() { return !this.root.classList.contains('hidden'); }
  show(vid) { this.vid = vid; this.root.classList.remove('hidden'); this.render(); }
  close() { this.root.classList.add('hidden'); }
  render() {
    if (!this.open) return;
    const st = this.g.state, p = st.players.get(this.g.localId), v = st.vehicles.find(o => o.id === this.vid); if (!v) return this.close();
    const li = (obj, dir) => Object.entries(obj).filter(([id, n]) => n > 0 && ITEMS[id] && ITEMS[id].k !== 'weapon').map(([id, n]) => `<div class="si" data-id="${id}" data-dir="${dir}"><span>${ITEMS[id].ic || ''} ${ITEMS[id].n}</span><b style="color:#c9b27a;font-weight:normal">×${n}</b></div>`).join('') || '<div style="color:#5f6d80;font-size:11px">— boş —</div>';
    this.mine.innerHTML = li(p.inv, 'in'); this.box.innerHTML = li(v.stash, 'out');
    this.root.querySelectorAll('.si').forEach(e => e.onclick = ev => { this.g.session.action({ type: 'stash', vid: v.id, item: e.dataset.id, dir: e.dataset.dir, n: ev.shiftKey ? 999 : 1 }); this.g.audio.pickup(); setTimeout(() => this.render(), 20); });
  }
}
class PaperUI {
  constructor() { this.root = $('paper'); }
  get open() { return !this.root.classList.contains('hidden'); }
  show(t, b) { $('paper-h').textContent = t; $('paper-b').textContent = b; this.root.classList.remove('hidden'); }
  close() { this.root.classList.add('hidden'); }
}
class InventoryUI {
  constructor(g) {
    this.g = g; this.root = $('inv'); this.body = $('inv-body'); this.tab = 'items';
    this.root.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.root.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); this.render(); this.g.audio.uiClick(); });
  }
  get open() { return !this.root.classList.contains('hidden'); }
  toggle() { if (this.open) this.root.classList.add('hidden'); else { this.root.classList.remove('hidden'); this.render(); } this.g.audio.uiClick(); }
  close() { this.root.classList.add('hidden'); }
  render() {
    if (!this.open) return;
    const st = this.g.state, p = st.players.get(this.g.localId);
    if (this.tab === 'items') {
      let h = `<div class="stats"><div class="st">GÜN<b>${st.day()} · ${fmtTime(st.clock())}</b></div><div class="st">ÖLDÜRÜLEN<b>${p.kills}</b></div><div class="st">EKİP<b>${st.partyOf(p.id).filter(o => o.alive).length} / ${CONFIG.party.max}</b></div>`;
      h += `<div class="st">TOKLUK / SU<b>${Math.round(p.food)} / ${Math.round(p.water)}</b></div><div class="st">VÜCUT ISISI<b>${(33.2 + p.warmth / 100 * 3.4).toFixed(1)}°C</b></div><div class="st">ENERJİ / MORAL<b>${Math.round(100 - p.fatigue)} / ${Math.round(p.morale)}</b></div></div>`;
      h += '<div class="grid">';
      for (const k of WEAPON_ORDER) if (p.weapons[k].own) { const W = WEAPONS[k]; h += `<div class="it"><div class="h">${W.name}<b>${k === p.weapon ? 'ELDE' : '[' + W.slot + ']'}</b></div><div class="d">${W.mode}${W.melee ? ' · Odun keser, hurda söker, sessizdir' : ` · Şarjör ${p.weapons[k].mag}/${W.mag} · ${ITEMS[W.ammo].n}`}</div></div>`; }
      const ORD = ['food', 'drink', 'med', 'book', 'mat', 'tool', 'ammo', 'wear', 'quest', 'weapon'];
      const ids = Object.keys(p.inv).filter(id => p.inv[id] > 0 && ITEMS[id]).sort((a, b) => ORD.indexOf(ITEMS[a].k) - ORD.indexOf(ITEMS[b].k));
      for (const id of ids) {
        const it = ITEMS[id], usable = ['food', 'drink', 'book'].includes(it.k) || (it.k === 'med' && id !== 'kalp_ilaci') || ['pil', 'benzin', 'tamir_kiti'].includes(id);
        const verb = it.k === 'food' ? 'YE' : it.k === 'drink' ? 'İÇ' : it.k === 'book' ? 'OKU' : it.k === 'med' ? (id === 'bandaj' ? 'SAR' : 'KULLAN') : 'KULLAN';
        const extra = it.cook ? `<span style="color:#c9b27a"> · ateşte → ${ITEMS[it.cook].n}</span>` : '';
        h += `<div class="it"><div class="h">${it.ic || ''} ${it.n}<b>×${p.inv[id]}</b></div><div class="d">${it.d}${extra}</div>${usable ? `<button data-use="${id}">${verb}</button>` : ''}</div>`;
      }
      h += '</div>';
      this.body.innerHTML = h;
      this.body.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { this.g.session.action({ type: 'use', item: b.dataset.use }); setTimeout(() => this.render(), 30); });
    } else if (this.tab === 'people') {
      const met = st.humans.filter(h => h.met && !h.story.hidden);
      let h = `<div class="ppl">`;
      if (!met.length) h += '<div class="q"><span class="s">Henüz kimseyle tanışmadın. Hayatta kalanlar evlerde, duraklarda, kamplarda ve enkaz yanlarında.</span></div>';
      for (const o of met) {
        const t = relTier(o.rel), status = !o.alive ? (o.peaceful ? 'HUZURA KAVUŞTU' : 'ÖLDÜ') : o.hostile ? 'DÜŞMAN' : o.party ? (o.scav ? 'ERZAK ARIYOR' : o.downed ? 'YARALI' : 'EKİPTE · ' + (JOB_NAMES[o.job] || '')) : '—';
        h += `<div class="pp"><div><span style="color:#eef2f6">${o.name}</span><br><span style="color:#6f7d90;font-size:10.5px">${o.story.role}</span><br><span class="job">${SKILL_NAMES[o.story.skill] || ''}</span></div>`;
        h += `<div><span style="color:${t[2]}">${t[1]}</span> <span style="color:#6f7d90">(${o.rel > 0 ? '+' : ''}${Math.round(o.rel)})</span><div class="bar"><i style="width:${((o.rel + 100) / 2).toFixed(0)}%;background:${t[2]}"></i></div></div>`;
        h += `<div style="color:${o.alive ? '#9aa8ba' : '#7a5a5a'}">${status}${o.alive && !o.hostile && o.story.joinable && !o.party ? (o.rel >= 25 ? ' · KATILABİLİR' : ' · GÜVENİ KAZAN') : ''}</div>`;
        if (o.story.bio) h += `<div class="bio">${o.story.bio}${o.story.likes ? ' <span style="color:#c9b27a">· Sever: ' + o.story.likes.map(id => ITEMS[id] ? ITEMS[id].n : id).join(', ') + '</span>' : ''}</div>`;
        h += '</div>';
      }
      h += '</div><div class="q" style="margin-top:10px"><span class="s">İLİŞKİ KADEMELERİ: </span>' + REL_TIERS.map(t => `<span style="color:${t[2]}">${t[1]}</span>`).join(' → ') + '<br><span class="s">Güvenini kazandığın insanlar otobüse katılır: nöbet tutar, araçları tamir eder, erzak arar, ateş başında hikâyelerini anlatır.</span></div>';
      this.body.innerHTML = h;
    } else if (this.tab === 'quests') {
      const list = st.questList(p); let h = '';
      const act = list.filter(q => q.kind === 'active');
      if (!act.length) h += '<div class="q"><span class="s">Henüz görev yok. Aşağıdaki söylentilere bak, haritada [M] soru işaretlerine git — her birinin bir yarası, bir sırrı ve bir isteği var.</span></div>';
      for (const q of act) {
        const o = q.h, steps = o.story.quest.steps.map(([f, txt]) => ({ ok: st.dlg.flagOk(p, f), txt })), T = q.target, on = this.g.trackHid === o.id;
        h += `<div class="q"><div class="t">◆ ${q.title} <span style="color:#6f7d90">· ${o.name}</span></div>`;
        for (const s2 of steps) h += `<div class="s${s2.ok ? ' ok' : ''}">${s2.ok ? '✔' : '·'} ${s2.txt}</div>`;
        if (T) h += `<div class="s" style="color:#c9b27a">➜ ${T.text} · ${Math.round(Math.hypot(T.x - p.x, T.z - p.z))} m${T.floor ? ' · ' + (T.floor + 1) + '. KAT' : ''}</div>`;
        h += `<button class="qbtn${on ? ' on' : ''}" data-track="${o.id}">${on ? 'TAKİP EDİLİYOR' : 'TAKİP ET'}</button></div>`;
      }
      const rum = list.filter(q => q.kind === 'rumor');
      if (rum.length) { h += `<div class="q"><div class="t" style="color:#9aa8ba">? SÖYLENTİLER · ${rum.length} kişi yardım bekliyor</div>`; for (const q of rum) h += `<div class="s">? <span style="color:#e8eef5">${q.title}</span> — ${q.where}</div>`; h += '</div>'; }
      for (const q of list) if (q.kind === 'done' || q.kind === 'failed') h += `<div class="q"><div class="t">${q.kind === 'done' ? '✔' : '✖'} ${q.title} <span style="color:#6f7d90">· ${q.h.name}</span></div>${q.kind === 'failed' ? '<div class="s" style="color:#c46a5a">Görev sahibi artık yok.</div>' : ''}</div>`;
      const g = st.flags.has('guney');
      h += `<div class="q"><div class="t">◆ ANA HEDEF · ${g ? 'AKLİMAN SIĞINAĞI' : 'HAREKETLİ EV'}</div><div class="s">${g ? 'Radyo yayını doğrulandı: güney sahil yolu açık. Otobüsü hazırla — motor %70+, yakıt %65 (harita varsa %45), en az 2 zırh plakası — ve ekibinle yola çık.' : 'Duraktaki Yusuf Usta\'nın otobüsünü ev yap: soba, ranza, dolap. Güvendiğin insanları topla. Kasabadan çıkış yolunu bul — belki biri bozuk bir telsizi onarabilir.'}</div></div>`;
      this.body.innerHTML = h;
      this.body.querySelectorAll('[data-track]').forEach(b => b.onclick = () => { this.g.trackHid = b.dataset.track; this.g.audio.uiClick(); this.render(); });
    } else { // hareketli ev
      let h = '<div class="home-grid">';
      for (const v of st.vehicles) {
        if (!v.spec.home) continue;
        h += `<div class="q"><div class="t">${v.spec.name}</div><div class="s">MOTOR %${Math.round(v.health)} · YAKIT %${Math.round(v.fuel)} · ZIRH ${v.armor}/4 · SOBA ${v.stove > 0 ? 'YANIYOR (' + Math.round(v.stove / 60 * 10) / 10 + ' sa)' : 'SÖNÜK'}</div>`;
        h += `<div class="s">YUVALAR: ${v.slots.map((t, i) => `${i + 1}:${t ? RECIPES[t].n : '—'}`).join(' · ')}</div>`;
        h += `<div class="s">DOLAP: ${Object.entries(v.stash).filter(([, n]) => n > 0).map(([id, n]) => `${n} ${ITEMS[id].n}`).join(', ') || 'boş'}</div></div>`;
      }
      h += '</div><div class="q"><span class="s">Soba içeriyi ısıtır ve yemek pişirir; ranzada uyku daha dinlendiricidir; kitaplık başında okumak moralini daha çok yükseltir; dolap, erzak arayan dostların buluntularını toplar. Kaynak makinesi + 3 hurda = 1 zırh plakası (Kemal Usta yanındaysa iki kat hızlı).</span></div>';
      this.body.innerHTML = h;
    }
  }
}
