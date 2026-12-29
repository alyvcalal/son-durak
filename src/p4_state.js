
/* ===================== 5. ZAMAN / GÜNEŞ (MANTIK) ===================== */
function sunInfo(clockMin) {
  const h = (clockMin / 60) % 24, rise = 7.4, set = 17.3;
  let elev;
  if (h >= rise && h <= set) elev = Math.sin(Math.PI * (h - rise) / (set - rise)) * 0.62;
  else { const nl = 24 - (set - rise), nh = h > set ? h - set : h + 24 - set; elev = -Math.sin(Math.PI * nh / nl) * 0.5; }
  const az = (h - 12) / 24 * TAU;
  const dayF = smooth(-0.07, 0.15, elev);
  return { h, elev, az, dayF, night: 1 - dayF };
}

/* ===================== 6. OYUN DURUMU (MANTIK) ===================== */
const FORMATION = [[-1.7, -1.8], [1.7, -1.8], [0, -3.2], [-3.1, -3.8], [3.1, -3.8], [-1.6, -5.2], [1.6, -5.2], [0, -6.4], [-3.2, -6.6]];
const ALLY_W = {
  rifle: { dmg: [60, 85], cd: 1.3, burst: 1, pause: 0.3, spread: 0.035, range: 24 },
  pistol: { dmg: [20, 28], cd: 0.5, burst: 3, pause: 0.9, spread: 0.07, range: 15 },
  shotgun: { dmg: [70, 100], cd: 1.2, burst: 1, pause: 0.4, spread: 0.08, range: 9 },
};
const GUARD_POSTS = [[-6.6, 2.6], [6.6, 2.6], [-6.6, -2.6], [6.6, -2.6], [0, 3.4], [0, -3.4]];
class GameState {
  constructor(map) {
    this.map = map; this.time = 0; this.tick = 0; this.rng = mulberry32(map.seed ^ 0x5bd1e995);
    this.players = new Map(); this.zombies = []; this.humans = []; this.vehicles = []; this.events = []; this.timers = [];
    this.flags = new Set(); this.cds = {}; this.dialogue = null; this.dlg = new Dialogue(this); this.nextZid = 1; this.cine = false; this.ended = false;
    this.clockAcc = 0; this.warp = 0; this.cineClock = null; this.powerOut = true; this.menu = null;
    this.weather = { angle: 0, strength: 0.5, windX: 0, windZ: 0, speed: 0, snow: 0.7 };
    this.grid = new SpatialGrid(4);
    for (const c of map.colliders) { c.dead = false; this.grid.insert(c); }
    this.nav = new NavGrid(map); this.navT = 0; this._nd = { x: 0, z: 0 };
    this._near = []; this._rayNear = [];
    this.zc = 2; this.zn = Math.ceil((map.bounds + 4) * 2 / this.zc); this.zHead = new Int32Array(this.zn * this.zn); this.zNext = new Int32Array(512);
    this.spawnT = 15; this.chasing = 0; this.questT = 0; this.chatT = 6; this.nextSid = 1;
    this.containers = map.containers.map(c => ({ ...c, items: { ...c.items }, searched: false }));
    this.xbarrels = map.xbarrels.map(b => ({ ...b, hp: 25, alive: true }));
    this.trees = map.trees.map(t => ({ ...t }));
    this.scrap = map.scrap.map(s => ({ ...s }));
    this.papers = map.papers.map(p => ({ ...p }));
    this.structures = []; this.dyn = [];
    this.beds = [];
    for (const b of map.buildings) for (const p of b.props) if (p.type === 'bed' || p.type === 'hbed' || p.type === 'sofa') { const w = toWorld(b, p.x, p.z); this.beds.push({ x: w.x, z: w.z, fl: p.fl, bid: b.id, kind: p.type }); }
    this.updateWeather();
    // zombiler
    const sp = [...map.zombieSpawns], r = this.rng, forced = sp.filter(s => s.forced), inside = sp.filter(s => s.inside && !s.forced), out = sp.filter(s => !s.inside);
    for (const s of forced) this.spawnZombie(s.x, s.z, s.floor);
    const total = CONFIG.zombies, nIn = Math.min(inside.length, Math.round(total * 0.24));
    for (let i = 0; i < nIn; i++) { const s = inside.splice(Math.floor(r() * inside.length), 1)[0]; this.spawnZombie(s.x, s.z, s.floor); }
    while (this.zombies.length < total && out.length) { const s = out.splice(Math.floor(r() * out.length), 1)[0]; this.spawnZombie(s.x, s.z, 0); }
    // hikâye karakterleri
    const prng = mulberry32(map.seed + 777);
    for (const s of ALL_STORIES) {
      const home = this.resolveLoc(s, prng); if (!home) continue;
      const h = this.makeHuman(s, home);
      if (s.plant) for (const pl of s.plant) this.plant(pl.item, pl.b, pl.f, prng);
      this.humans.push(h);
    }
    // araçlar (ev-araçlarda mobilya yuvaları, ortak dolap, zırh plakaları)
    map.vehicles.forEach((v, i) => {
      const spec = VEH[v.type];
      this.vehicles.push({ id: 'v' + i, type: v.type, spec, x: v.x, z: v.z, rot: v.rot, prevX: v.x, prevZ: v.z, prevRot: v.rot, vx: 0, vz: 0, speed: 0, steer: 0,
        fuel: v.fuel, health: v.health, driver: null, lights: false, engine: false, wheel: 0, odo: 0, noiseT: 0, obb: null, armor: 0,
        slots: spec.home ? spec.home.slots.map(() => null) : null, stash: {}, stove: 0, lamp: true, poseKey: '' });
    });
    for (const v of this.vehicles) this.updateVehOBB(v);
  }
  /* ---- kurulum yardımcıları ---- */
  resolveLoc(s, rng) {
    const L = s.loc; if (!L) return null;
    if (L.spot) { const p = this.map.spots[L.spot]; if (!p) return null; return { x: p.x, z: p.z, floor: 0, face: p.face || 0, sit: s.sit !== undefined ? s.sit : !!p.sit }; }
    const bi = this.map.bIndex[L.b], b = this.map.buildings[bi]; if (!b) return null;
    const rooms = b.rooms.filter(r => r.fl === L.f); if (!rooms.length) return null;
    const room = rooms[(L.r || 0) % rooms.length];
    for (let k = 0; k < 30; k++) {
      const lx = lerp(room.minX + 0.5, room.maxX - 0.5, k ? rng() : 0.5), lz = lerp(room.minZ + 0.5, room.maxZ - 0.5, k ? rng() : 0.5), w = toWorld(b, lx, lz);
      if (!this.map.colliders.some(o => (o.fl === -1 || o.fl === L.f) && pointInOBB(w.x, w.z, o, 0.45)) && !this.humans.some(h => Math.hypot(h.x - w.x, h.z - w.z) < 1.1)) return { x: w.x, z: w.z, floor: L.f, face: rng() * TAU, sit: !!s.sit };
    }
    const w = toWorld(b, (room.minX + room.maxX) / 2, (room.minZ + room.maxZ) / 2); return { x: w.x, z: w.z, floor: L.f, face: 0, sit: !!s.sit };
  }
  plant(item, bkey, fl, rng) {
    const bi = this.map.bIndex[bkey];
    let list = this.containers.filter(c => c.bid === bi && c.fl === fl && !c.reqFlag);
    if (!list.length) list = this.containers.filter(c => c.bid === bi && !c.reqFlag);
    if (!list.length) return;
    const c = list[Math.floor(rng() * list.length)]; c.items[item] = (c.items[item] || 0) + 1;
  }
  makeHuman(s, home) {
    return { id: 'h_' + s.id, story: s, name: s.name, x: home.x, z: home.z, prevX: home.x, prevZ: home.z, y: home.floor * 3, floor: home.floor, inside: this.buildingAt(home.x, home.z),
      vx: 0, vz: 0, facing: home.face, prevFacing: home.face, hp: s.hpStart || 100, maxHp: 100, alive: true, downed: false, downT: 0, party: false, job: 'follow', hostile: false,
      rel: s.rel || 0, met: false, armed: s.armed, fireCd: 0, burst: 0, target: null, home: { ...home }, gifts: 0, speedNow: 0, sit: !!home.sit, crouch: false,
      healCd: 10, healT: 0, reviveT: 0, perT: Math.random() * 0.3, flashlight: false, noise: 0, hidden: !!s.hidden, inVehicle: null, isHuman: true, waitPos: null, leader: null,
      surface: 'snow', working: null, campIdx: 0, scav: null, swingT: 0, atkT: 0, avoidT: 0, avX: 0, avZ: 0, inVeh: null, hunt: false, leaving: 0, bubbleT: 0 };
  }
  addPlayer(id) {
    const s = this.map.spawn;
    const p = { id, x: s.x, z: s.z, prevX: s.x, prevZ: s.z, vx: 0, vz: 0, y: s.floor * 3, floor: s.floor, facing: Math.PI, prevFacing: Math.PI, aimX: s.x, aimZ: s.z + 5,
      crouch: false, sprint: false, flashlight: false, hp: CONFIG.player.hp, alive: true, inside: this.buildingAt(s.x, s.z), speed: 0, stepAcc: 0, stepSide: 0, noise: 0, surface: 'floor',
      inv: { su: 1, kraker: 1, bandaj: 1, pil: 1, kitap: 1 }, weapons: { axe: { own: true, mag: 0 }, pistol: { own: false, mag: 0 }, rifle: { own: false, mag: 0 }, shotgun: { own: false, mag: 0 } }, weapon: 'axe',
      reloadT: 0, fireCd: 0, dryCd: 0, spread: 0.022, kills: 0, shots: 0, hits: 0, spawnTime: this.time, deathTime: 0, swingT: 0, swingHit: false,
      drive: 'cam', food: 42, water: 50, warmth: 92, fatigue: 22, morale: 45, battery: 100, bleed: 0, scarf: false, vehicle: null, task: null, hidden: false, cold: 0, inVeh: null, stress: 0,
      cmd: { mx: 0, mz: 0, ix: 0, iy: 0, ax: s.x, az: s.z + 5, btn: 0, pressed: 0, wsel: 0 } };
    this.players.set(id, p);
    return p;
  }
  spawnZombie(x, z, floor = 0) {
    const r = this.rng, Z = CONFIG.zombie, runner = r() < Z.runnerChance;
    const zb = { id: this.nextZid++, x, z, prevX: x, prevZ: z, y: floor * 3, floor, vx: 0, vz: 0, facing: r() * TAU, prevFacing: 0, hp: Z.hp, alive: true,
      state: 'idle', timer: r() * 4, tx: x, tz: z, chaseSpeed: runner ? Z.runner : lerp(Z.chase[0], Z.chase[1], r()), runner,
      wanderSpeed: Z.wander * (0.7 + r() * 0.6), stagger: 0, atkT: 0, atkCd: 0, hitDone: false, deadT: 0, lostT: 0,
      lastX: x, lastZ: z, percT: r() * 0.2, los: false, path: false, inside: this.buildingAt(x, z), speedNow: 0,
      variant: r(), scale: 0.92 + r() * 0.16, target: null, dist: 999, surface: 'snow', isZombie: true, avoidT: 0, avX: 0, avZ: 0, stuckT: 0, inVeh: null };
    zb.prevFacing = zb.facing; this.zombies.push(zb); return zb;
  }
  /* ---- yardımcılar ---- */
  clock() { return this.cineClock !== null ? this.cineClock : CONFIG.time.start + this.clockAcc; }
  sun() { return sunInfo(this.clock()); }
  day() { return Math.floor(this.clock() / 1440) + 1; }
  temperature() { const s = this.sun(); return -11 - 10 * s.night + 2.5 * noise1(this.time * 0.004 + 3) - this.weather.strength * 2; }
  humanById(id) { return this.humans.find(h => h.id === id); }
  byStory(id) { return this.humans.find(h => h.story.id === id); }
  partyOf(pid) { return this.humans.filter(h => h.party && h.leader === pid); }
  homeVehicle() { return this.vehicles.find(v => v.spec.home && v.type === 'bus') || this.vehicles.find(v => v.spec.home); }
  applyCommand(id, cmd) { const p = this.players.get(id); if (p) p.cmd = cmd; }
  emit(e) { this.events.push(e); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  toast(t, ms) { this.emit({ type: 'toast', text: t, ms }); }
  bubble(h, text, ms = 5000) { h.bubbleT = ms / 1000; this.emit({ type: 'bubble', hid: h.id, text, ms }); }
  step(dt) {
    this.time += dt; this.tick++; this.gmdt = dt;
    const gm = dt * CONFIG.time.minPerSec * (1 + this.warp); this.gm = gm;
    if (!this.cine) this.clockAcc += gm;
    this.updateWeather();
    for (const t of this.timers) if (!t.done && this.time >= t.at) { t.done = true; if (t.ev === 'chain') this.explode(t.bx); else this.storyEvent(t.ev, null, this.humanById(t.hid)); }
    if (this.timers.length > 40) this.timers = this.timers.filter(t => !t.done);
    this.navT -= dt;
    if (this.navT <= 0) { const src = []; for (const p of this.players.values()) if (p.alive && !p.hidden) src.push(p.vehicle ? { x: p.x, z: p.z, floor: 0 } : p); if (src.length) this.nav.compute(src); this.navT = 0.35; }
    this.updateHomes();
    for (const p of this.players.values()) this.updatePlayer(p, dt);
    for (const v of this.vehicles) this.updateVehicle(v, dt);
    for (const h of this.humans) this.updateHuman(h, dt);
    this.separateAgents();
    this.updateZombies(dt);
    this.updateStructures(dt, gm);
    this.questT -= dt; if (this.questT <= 0) { this.questT = 1; this.checkQuests(); }
    this.campfireChat(dt);
  }
  updateWeather() {
    const t = this.time, w = this.weather;
    w.angle = 0.7 + noise1(t * 0.013) * 1.3;
    w.strength = clamp(0.55 + noise1(t * 0.17 + 31) * 0.5 + noise1(t * 0.53 + 7) * 0.25, 0.12, 1);
    w.speed = 1.2 + w.strength * 4.2;
    w.windX = Math.cos(w.angle) * w.speed; w.windZ = Math.sin(w.angle) * w.speed;
    w.snow = clamp(0.55 + noise1(t * 0.006 + 11) * 0.5, 0.15, 1);
  }
  /* ---- dikey hareket (merdiven / kat) ---- */
  vertical(e) {
    e.inside = this.buildingAt(e.x, e.z);
    if (e.inside < 0) { e.floor = 0; e.y = 0; e.inVeh = this.homeAt(e.x, e.z); return; }
    e.inVeh = null;
    const b = this.map.buildings[e.inside], l = toLocal(b, e.x, e.z);
    for (const s of b.stairs) {
      if (l.x < s.x0 - 0.05 || l.x > s.x1 + 0.05 || l.z < s.minZ || l.z > s.maxZ) continue;
      const pr = clamp(s.dir > 0 ? (l.x - s.x0) / (s.x1 - s.x0) : (s.x1 - l.x) / (s.x1 - s.x0), 0, 1), ys = (s.f0 + pr) * 3;
      if (Math.abs(ys - e.y) < 1.0) { e.y = ys; e.floor = pr >= 0.5 ? s.f0 + 1 : s.f0; e.onStair = true; return; }
    }
    e.onStair = false; e.floor = clamp(e.floor, 0, b.F - 1); e.y = e.floor * 3;
  }
  homeAt(x, z) { // park hâlindeki ev-aracın iç mekânında mı?
    for (const v of this.vehicles) {
      if (!v.spec.home || v.driver) continue; const H = v.spec.home, dx = x - v.x, dz = z - v.z;
      if (dx * dx + dz * dz > 40) continue;
      const lx = dx * Math.cos(v.rot) - dz * Math.sin(v.rot), lz = dx * Math.sin(v.rot) + dz * Math.cos(v.rot);
      if (Math.abs(lx) < H.hx && Math.abs(lz) < H.hz) return v.id;
    }
    return null;
  }
  vLocal(v, x, z) { const dx = x - v.x, dz = z - v.z; return { x: dx * Math.cos(v.rot) - dz * Math.sin(v.rot), z: dx * Math.sin(v.rot) + dz * Math.cos(v.rot) }; }
  slotPos(v, i) { const [sx, sz] = v.spec.home.slots[i]; return [sx, Math.sign(sz) * (v.spec.wid / 2 - 0.14 - 0.25)]; }
  vWorld(v, lx, lz) { return { x: v.x + lx * Math.cos(v.rot) + lz * Math.sin(v.rot), z: v.z - lx * Math.sin(v.rot) + lz * Math.cos(v.rot) }; }
  /* ev-araçların iç duvar ve mobilya çarpışmaları (dinamik) */
  updateHomes() {
    for (const v of this.vehicles) {
      if (!v.spec.home) continue;
      const key = v.driver ? 'drive' : `${v.x.toFixed(2)},${v.z.toFixed(2)},${v.rot.toFixed(3)},${v.slots.join()}`;
      if (key === v.poseKey) continue; v.poseKey = key;
      this.dyn = this.dyn.filter(o => o.owner !== v.id);
      if (v.driver) continue;
      const H = v.spec.home, L = v.spec.len, W = v.spec.wid, t = 0.14, add = (lx, lz, w, d, h = 2.4, kind = 'vehwall') => { const p = this.vWorld(v, lx, lz); this.dyn.push(makeOBB(p.x, p.z, w, d, v.rot, { h, kind, owner: v.id, fl: 0 })); };
      add(0, -(W / 2 - t / 2), L, t);                       // sol duvar
      const [d0, d1] = H.door, rx0 = -L / 2, rx1 = L / 2;   // sağ duvar (kapı boşluklu)
      add((rx0 + d0) / 2, W / 2 - t / 2, d0 - rx0, t); add((d1 + rx1) / 2, W / 2 - t / 2, rx1 - d1, t);
      add(L / 2 - t / 2, 0, t, W); add(-L / 2 + t / 2, 0, t, W);
      add(H.driver[0], H.driver[1], 0.55, 0.55, 1.0, 'seat');
      v.slots.forEach((type, i) => { if (!type || type === 'gaz_lambasi') return; const [sx, sz] = this.slotPos(v, i); add(sx, sz, type === 'ranza' ? 1.75 : 1.2, 0.5, type === 'ranza' ? 1.8 : 1.1, 'furn'); });
    }
  }
  collide(e, r) {
    const near = this.grid.queryRect(e.x - r - 0.5, e.z - r - 0.5, e.x + r + 0.5, e.z + r + 0.5, this._near), fl = e.floor || 0;
    for (let it = 0; it < 2; it++) {
      for (const o of near) { if (o.dead || (o.fl !== -1 && o.fl !== fl)) continue; resolveCircleOBB(e, r, o); }
      if (fl === 0) for (const o of this.dyn) if (Math.abs(o.x - e.x) < 6 && Math.abs(o.z - e.z) < 6) resolveCircleOBB(e, r, o);
    }
    if (fl === 0) for (const v of this.vehicles) if (v.obb && Math.abs(v.x - e.x) < 6 && Math.abs(v.z - e.z) < 6) resolveCircleOBB(e, r, v.obb);
    const B = this.map.bounds; e.x = clamp(e.x, -B, B); e.z = clamp(e.z, -B, B);
  }
  raycast(ox, oz, dx, dz, maxDist, minH = 0, solid = false, floor = 0) {
    const ex = ox + dx * maxDist, ez = oz + dz * maxDist;
    const near = this.grid.queryRect(Math.min(ox, ex) - .2, Math.min(oz, ez) - .2, Math.max(ox, ex) + .2, Math.max(oz, ez) + .2, this._rayNear);
    let best = maxDist, hit = null;
    for (const o of near) {
      if (o.dead || o.h < minH || (o.seeThrough && !solid) || (o.fl !== -1 && o.fl !== floor)) continue;
      const t = rayOBB(ox, oz, dx, dz, o, best);
      if (t >= 0 && t < best) { best = t; hit = o; }
    }
    if (floor === 0) for (const o of this.dyn) { if (o.h < minH) continue; const t = rayOBB(ox, oz, dx, dz, o, best); if (t >= 0 && t < best) { best = t; hit = o; } }
    return { dist: best, hit };
  }
  los(a, b, solid = false) {
    if ((a.floor || 0) !== (b.floor || 0)) return false;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 0.01) return true;
    return this.raycast(a.x, a.z, dx / d, dz / d, d, solid ? 0.6 : 1.2, solid, a.floor || 0).hit === null;
  }
  // engelden kaçınma: istenen yön kapalıysa ±35/70/105° denenir (kısa algılayıcı ışınlar)
  steer(e, dx, dz, look = 1.1) {
    if (e.avoidT > 0) { e.avoidT -= this.gmdt || 0.016; if (e.avX * dx + e.avZ * dz > 0.2) return [e.avX, e.avZ]; }
    const fl = e.floor || 0;
    if (this.raycast(e.x, e.z, dx, dz, look, 0.4, true, fl).hit === null) return [dx, dz];
    for (const a of [0.6, -0.6, 1.22, -1.22, 1.83, -1.83]) {
      const c = Math.cos(a), s = Math.sin(a), nx = dx * c - dz * s, nz = dx * s + dz * c;
      if (this.raycast(e.x, e.z, nx, nz, look, 0.4, true, fl).hit === null) { e.avX = nx; e.avZ = nz; e.avoidT = 0.35; return [nx, nz]; }
    }
    return [dx, dz];
  }
  buildingAt(x, z) {
    for (const b of this.map.buildings) { if (x < b.aabb.minX || x > b.aabb.maxX || z < b.aabb.minZ || z > b.aabb.maxZ) continue; const l = toLocal(b, x, z); if (Math.abs(l.x) < b.hx - 0.05 && Math.abs(l.z) < b.hz - 0.05) return b.id; }
    return -1;
  }
  inWater(x, z) {
    if (Math.abs(x - streamX(z)) < STREAM_HW && !(z > -1 && z < 7)) return 'stream';
    for (const p of this.map.puddles) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r * 0.85) ** 2) return 'puddle';
    return null;
  }
  surfaceAt(x, z, inside, inVeh = null) {
    if (inside >= 0 || inVeh) return 'floor';
    const w = this.inWater(x, z); if (w) return 'water';
    for (const r of this.map.roads) if (Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.d / 2) return 'road';
    return 'snow';
  }
  /* ---- ateşler: kamp ateşleri + kurulan ateşler + araç sobaları ---- */
  fireList() {
    const out = [];
    for (const f of this.map.fires) out.push({ x: f.x, z: f.z, kind: 'camp', big: f.big, barrel: f.barrel, ref: f });
    for (const s of this.structures) if (s.type === 'kamp_atesi' && s.fuel > 0) out.push({ x: s.x, z: s.z, kind: 'struct', ref: s });
    for (const v of this.vehicles) if (v.slots) v.slots.forEach((t, i) => { if (t === 'soba' && v.stove > 0 && !v.driver) { const p = this.vWorld(v, ...this.slotPos(v, i)); out.push({ x: p.x, z: p.z, kind: 'stove', ref: v, slot: i }); } });
    return out;
  }
  nearFire(x, z, r = 4.5) { let best = null, bd = r; for (const f of this.fireList()) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } } return best; }
  hasBench(p) {
    for (const s of this.structures) if (s.type === 'tezgah' && Math.hypot(s.x - p.x, s.z - p.z) < 9) return true;
    for (const v of this.vehicles) if (v.slots && v.slots.includes('bus_tezgah') && Math.hypot(v.x - p.x, v.z - p.z) < 14) return true;
    return false;
  }
  /* ---- envanter ---- */
  giveItem(p, id, n = 1) {
    if (!ITEMS[id]) return;
    const it = ITEMS[id];
    this.flags.add('had_' + id);
    if (it.k === 'weapon') { const w = it.w; if (!p.weapons[w].own) { p.weapons[w].own = true; p.weapons[w].mag = Math.ceil(WEAPONS[w].mag / 2); this.toast(`${WEAPONS[w].name} ALINDI · [${WEAPONS[w].slot}] İLE KUŞAN`); } return; }
    if (id === 'atki') p.scarf = true;
    p.inv[id] = (p.inv[id] || 0) + n;
  }
  takeItem(p, id, n = 1) { p.inv[id] = Math.max(0, (p.inv[id] || 0) - n); if (!p.inv[id]) delete p.inv[id]; }
  hasCost(p, cost) { for (const [id, n] of Object.entries(cost)) if ((p.inv[id] || 0) < n) return false; return true; }
  payCost(p, cost) { for (const [id, n] of Object.entries(cost)) this.takeItem(p, id, n); }
  costText(cost) { return Object.entries(cost).map(([id, n]) => `${n} ${ITEMS[id].n}`).join(', '); }
  nearestVehicle(p, maxD = 6.5) { if (p.vehicle) return this.vehicles.find(v => v.id === p.vehicle); let best = null, bd = maxD; for (const v of this.vehicles) { const d = Math.hypot(v.x - p.x, v.z - p.z) - v.spec.len / 2; if (d < bd) { bd = d; best = v; } } return best; }
  consume(p, id) {
    const it = ITEMS[id];
    if (it.food) p.food = clamp(p.food + it.food, 0, 100);
    if (it.water) p.water = clamp(p.water + it.water, 0, 100);
    if (it.warm) p.warmth = clamp(p.warmth + it.warm, 0, 100);
    if (it.hp) p.hp = Math.min(CONFIG.player.hp, p.hp + it.hp);
    if (it.morale) p.morale = clamp(p.morale + it.morale, 0, 100);
    if (it.stop) p.bleed = 0;
    this.takeItem(p, id, 1);
    this.emit({ type: 'consume', id: p.id, item: id, k: it.k });
  }
  useItem(p, id) {
    const it = ITEMS[id]; if (!it || !(p.inv[id] > 0) || !p.alive) return;
    if (it.k === 'food' || it.k === 'drink' || (it.k === 'med' && id !== 'kalp_ilaci')) return this.consume(p, id);
    if (it.k === 'book') return this.startTask(p, { kind: 'read', item: id, dur: 9 });
    if (id === 'pil') { p.battery = 100; this.takeItem(p, id); this.emit({ type: 'consume', item: id, k: 'tool' }); return; }
    if (id === 'benzin' || id === 'tamir_kiti') { const v = this.nearestVehicle(p); if (!v) { this.toast('YAKINDA ARAÇ YOK'); return; } return this.vehAction(p, v, id === 'benzin' ? 'refuel' : 'repair'); }
    this.toast(it.d, 3200);
  }
  handleAction(pid, a) {
    const p = this.players.get(pid); if (!p) return;
    if (a.type === 'use') this.useItem(p, a.item);
    else if (a.type === 'dlgChoose') this.dlg.choose(a.i);
    else if (a.type === 'dlgEnd') this.dlg.end();
    else if (a.type === 'menu') { const m = this.menu; this.menu = null; if (m && m.acts[a.i] && m.acts[a.i].ok) this.runAct(p, m.acts[a.i]); }
    else if (a.type === 'menuClose') this.menu = null;
    else if (a.type === 'build') this.build(p, a);
    else if (a.type === 'stash') this.stashMove(p, a);
    else if (a.type === 'driveMode') { p.drive = p.drive === 'classic' ? 'cam' : 'classic'; this.toast(p.drive === 'cam' ? 'SÜRÜŞ: KAMERA YÖNLÜ (tuşa bastığın yöne döner)' : 'SÜRÜŞ: KLASİK (W/S gaz-fren · A/D direksiyon)', 3000); }
  }
  /* ---- diyalog etkileri ---- */
  changeRel(h, d) { h.rel = clamp(h.rel + d, -100, 100); this.emit({ type: 'rel', hid: h.id, d }); }
  makeHostile(h) {
    const grp = h.story.group ? this.humans.filter(o => o.story.group === h.story.group) : [h];
    for (const o of grp) { if (!o.alive) continue; o.hostile = true; o.party = false; o.rel = Math.min(o.rel, -60); o.sit = false; o.hidden = false; }
    this.flags.add(h.story.id + '_hostile'); this.emit({ type: 'hostile', hid: h.id });
  }
  joinParty(p, h, silent = false) {
    if (h.party) return;
    if (this.partyOf(p.id).filter(o => o.alive).length >= CONFIG.party.max) { this.toast(`EKİP DOLU (EN FAZLA ${CONFIG.party.max} KİŞİ)`); return; }
    h.party = true; h.leader = p.id; h.job = 'follow'; h.sit = false; h.waitPos = null; h.met = true; h.hidden = false;
    if (h.story.onJoin && !this.flags.has(h.story.onJoin.once)) { this.flags.add(h.story.onJoin.once); this.timers.push({ at: this.time + h.story.onJoin.sec, ev: h.story.onJoin.ev, hid: h.id }); }
    this.emit({ type: 'joined', hid: h.id }); if (!silent) this.toast(`${h.name.toUpperCase()} GRUBA KATILDI`);
    p.morale = clamp(p.morale + 6, 0, 100);
  }
  setJob(p, h, job) {
    h.job = job; h.sit = false; h.working = null; h.waitPos = null;
    if (job === 'wait') h.waitPos = { x: h.x, z: h.z, floor: h.floor };
    if (job === 'scavenge') {
      this.cds[h.id + ':scav'] = this.time + 600;
      const dur = 150 + this.rng() * 150; h.scav = { until: this.clockAcc + dur };
      h.hidden = true; this.toast(`${h.name.toUpperCase()} ERZAK ARAMAYA ÇIKTI · ~${Math.round(dur / 60)} SAAT`, 3000);
    }
    this.emit({ type: 'job', hid: h.id, job });
  }
  applyFx(p, h, fx) {
    if (fx.cd) { const key = h.id + ':' + fx.cd; if ((this.cds[key] || -1) > this.time) { this.toast(`DAHA SONRA (${Math.ceil(this.cds[key] - this.time)} sn)`); return; } this.cds[key] = this.time + 150; }
    if (fx.take) for (const [id, n] of Object.entries(fx.take)) this.takeItem(p, id, n);
    if (fx.give) { for (const [id, n] of Object.entries(fx.give)) this.giveItem(p, id, n); this.emit({ type: 'gotItems', items: fx.give }); }
    if (fx.rel) { this.changeRel(h, fx.rel); if (fx.gift) h.gifts++; }
    if (fx.flag) for (const f of [].concat(fx.flag)) this.flags.add(f);
    if (fx.heal) { p.hp = Math.min(CONFIG.player.hp, p.hp + fx.heal); p.bleed = 0; this.emit({ type: 'healed', id: p.id }); }
    if (fx.healNpc) h.hp = Math.min(h.maxHp, h.hp + fx.healNpc);
    if (fx.warm) p.warmth = Math.min(100, p.warmth + fx.warm);
    if (fx.morale) { p.morale = clamp(p.morale + fx.morale, 0, 100); this.emit({ type: 'morale', d: fx.morale }); }
    if (fx.join) this.joinParty(p, h);
    if (fx.leave) { h.party = false; h.job = 'follow'; h.home = { x: h.x, z: h.z, floor: h.floor, face: h.facing }; this.toast(`${h.name.toUpperCase()} GRUPTAN AYRILDI`); p.morale = clamp(p.morale - 5, 0, 100); }
    if (fx.job) this.setJob(p, h, fx.job);
    if (fx.hostile) this.makeHostile(h);
    if (fx.toast) this.toast(fx.toast, 3200);
    if (fx.ev) this.storyEvent(fx.ev, p, h);
    if (fx.timer) this.timers.push({ at: this.time + fx.timer.sec, ev: fx.timer.ev, hid: h.id });
    if (fx.ending) this.finish(fx.ending);
  }
  finish(kind) { this.ended = true; this.emit({ type: 'ending', kind }); }
  npcPeace(h, text) { if (!h || !h.alive) return; h.alive = false; h.peaceful = true; h.downed = false; this.flags.add(h.story.id + '_dead'); this.emit({ type: 'npcDied', hid: h.id, quiet: true }); if (text) this.toast(text, 3600); }
  turnHuman(h, text) {
    if (!h || !h.alive) return; h.alive = false; h.hidden = true; this.flags.add(h.story.id + '_turned');
    const z = this.spawnZombie(h.x, h.z, h.floor); z.y = h.y; z.inside = h.inside; z.variant = 0.45; z.state = 'idle';
    this.toast(text, 3800); this.emit({ type: 'npcTurned', hid: h.id });
  }
  storyEvent(ev, p, h) {
    p = p || this.players.get('p1');
    switch (ev) {
      case 'selinHunt': {
        const s = this.byStory('kacak'); if (!s || !s.alive || !s.party || this.flags.has('selin_resolved')) break;
        const a = this.rng() * TAU;
        ['iz1', 'iz2'].forEach((id, k) => { const o = this.byStory(id); if (!o || !o.alive) return; let x = p.x + Math.cos(a) * (18 + k * 1.5), z = p.z + Math.sin(a) * (18 + k * 1.5); if (p.inside >= 0 || this.buildingAt(x, z) >= 0 || this.map.helpers.pointBlocked(x, z, 0.5)) { x = p.x + (k ? 2 : -2); z = p.z + 14; } o.x = o.prevX = clamp(x, -70, 70); o.z = o.prevZ = clamp(z, -70, 70); o.floor = 0; o.y = 0; o.hidden = false; o.hunt = true; this.collide(o, 0.33); });
        this.flags.add('iz_seen'); this.toast('CEMİL\'İN İZCİLERİ SELİN\'İ ARIYOR!', 3800); if (s) this.bubble(s, 'Onlar... Beni buldular.');
        break;
      }
      case 'izLeave': for (const id of ['iz1', 'iz2']) { const o = this.byStory(id); if (o) { o.hunt = false; o.leaving = 6; } } break;
      case 'handSelin': {
        const s = this.byStory('kacak'); if (s) { s.party = false; s.leaving = 4; s.alive = true; }
        for (const id of ['iz1', 'iz2']) { const o = this.byStory(id); if (o) { o.hunt = false; o.leaving = 6; } }
        const a = this.byStory('ayse'); if (a && a.party) { this.changeRel(a, -25); this.bubble(a, 'Selin ablayı... verdin mi? Bizi de mi vereceksin?'); }
        break;
      }
      case 'kidsJoin': { for (const id of ['ayse', 'deniz']) { const o = this.byStory(id); if (o && o.alive && !o.party) { o.party = true; o.leader = p.id; o.job = 'follow'; o.sit = false; o.met = true; this.emit({ type: 'joined', hid: o.id }); } } this.toast('AYŞE VE DENİZ GRUBA KATILDI', 3200); break; }
      case 'hayriDies': { const o = this.byStory('eczaci'); if (o && o.alive && !this.flags.has('hayri_cured')) { this.npcPeace(o, 'HAYRİ BEY HAYATINI KAYBETTİ'); this.flags.add('hayri_dead'); if (p) p.morale = clamp(p.morale - 8, 0, 100); const c = this.containers.find(c => c.bid === this.map.bIndex.eczane && !c.reqFlag); if (c) { c.items.mektup = 1; c.searched = false; } } break; }
      case 'radioFixed': {
        this.emit({ type: 'radio', text: 'RADYO: "...Akliman Sığınağı. Güney sahil yolu. Araçla gelenler eski sahil yolunu kullansın. Kimseyi geri çevirmiyoruz..."' });
        this.flags.add('guney');
        const t = this.byStory('asker');
        if (this.flags.has('zeynep_publish') && t && t.alive) { this.changeRel(t, -15); this.timers.push({ at: this.time + 4, ev: 'tolgaSad', hid: t.id }); }
        if (this.flags.has('zeynep_cut') && t && t.alive) this.changeRel(t, 10);
        for (const o of this.humans) if (o.party) o.rel = clamp(o.rel + 6, -100, 100);
        if (p) p.morale = clamp(p.morale + 20, 0, 100);
        this.toast('HEDEF: AKLİMAN SIĞINAĞI — Otobüsü hazırla: motor %70+, yakıt, 2+ zırh plakası', 6000);
        break;
      }
      case 'tolgaSad': { const t = this.byStory('asker'); if (t && t.alive) this.bubble(t, 'Görüntüler yayında... yüzüm de. Herkes beni o çitte görecek.', 6000); break; }
      case 'yusufTurn': { const o = this.byStory('sofor'); if (o && o.alive) { this.turnHuman(o, 'YUSUF USTA DÖNÜŞTÜ... DURAKTA.'); if (p) p.morale = clamp(p.morale - 12, 0, 100); } break; }
      case 'yusufMercy': { const o = this.byStory('sofor'); this.npcPeace(o, 'YUSUF USTA HUZURA ERDİ · MAVİ GELİN ARTIK SENİN'); this.flags.add('yusuf_rest'); break; }
      case 'ismailCheck': {
        const o = this.byStory('mahkum'); if (!o || !o.alive || !o.party) break;
        if (o.rel < 40) {
          const stole = {}; for (const id of ['benzin', 'konserve', 'konserve', 'ilk_yardim']) if ((p.inv[id] || 0) > 0) { this.takeItem(p, id, 1); stole[id] = (stole[id] || 0) + 1; }
          o.party = false; o.leaving = 3; this.flags.add('ismail_left'); p.morale = clamp(p.morale - 12, 0, 100);
          this.toast('KARA İSMAİL GECE KAYBOLDU — BİRAZ ERZAK DA YOK', 4500); this.emit({ type: 'stolen', items: stole });
        } else { this.changeRel(o, 8); this.bubble(o, 'Kapı içeriden açılıyor... ama ben gitmiyorum.'); }
        break;
      }
    }
  }
  checkQuests() {
    const p = this.players.get('p1'); if (!p) return;
    if (this.flags.has('gulay_ask') && !this.flags.has('kogus_temiz')) {
      const hb = this.map.bIndex.hastane;
      if (!this.zombies.some(z => z.alive && z.inside === hb && z.floor === 2)) { this.flags.add('kogus_temiz'); this.toast('KOĞUŞ 3 SESSİZ · GÜLAY\'A DÖN', 3600); }
    }
    if (!this.flags.has('light_built') && this.structures.some(s => s.type === 'isik_diregi' && s.battery > 0)) this.flags.add('light_built');
    if (!this.flags.has('sabri_barricade')) {
      const b = this.map.buildings[this.map.bIndex.h5], d = toWorld(b, b.frontDoor, b.hz + 0.6);
      if (this.structures.some(s => (s.type === 'barikat' || s.type === 'metal_duvar') && Math.hypot(s.x - d.x, s.z - d.z) < 2.6)) this.flags.add('sabri_barricade');
    }
    if (!this.flags.has('cemil_dead') && this.flags.has('zorba_dead')) this.flags.add('cemil_dead');
  }
  /* ---- etkileşim (E) → eylem listesi ---- */
  interactFor(p) {
    if (!p.alive) return null;
    if (p.vehicle) { const v = this.vehicles.find(o => o.id === p.vehicle); return { label: 'ARAÇTAN İN', acts: [{ id: 'exit', label: 'ARAÇTAN İN', ok: true }], v }; }
    let best = null, bd = 99;
    const consider = (o, d) => { if (d < bd) { bd = d; best = o; } };
    for (const h of this.humans) {
      if (!h.alive || h.hidden || h.inVehicle || h.floor !== p.floor) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (h.downed && h.party && d < 1.9) consider({ label: `KALDIR: ${h.name}`, acts: [{ id: 'revive', h, label: 'YARALIYI KALDIR', ok: true }] }, d - 1);
      else if (!h.downed && !h.hostile && d < 2.3) consider({ label: `KONUŞ: ${h.name}`, acts: [{ id: 'talk', h, label: 'KONUŞ', ok: true }] }, d);
    }
    if (p.floor === 0 || p.inVeh) {
      for (const v of this.vehicles) {
        const l = this.vLocal(v, p.x, p.z), H = v.spec.home, inside = p.inVeh === v.id;
        const outside = Math.abs(l.x) < v.spec.len / 2 + 1.3 && Math.abs(l.z) < v.spec.wid / 2 + 1.3;
        if (!inside && !outside) continue;
        const acts = this.vehActs(p, v, inside);
        let d = inside ? (Math.hypot(l.x - H.driver[0], l.z - H.driver[1]) < 1.3 ? 0.3 : 2.5) : 1.4;
        consider({ label: inside && d > 1 ? `${v.spec.name} · İÇERİ` : v.spec.name, acts, v }, d);
        if (inside) v.slots.forEach((t, i) => { if (!t) return; const [sx, sz] = this.slotPos(v, i), dd = Math.hypot(l.x - sx, l.z - sz); if (dd < 1.35) consider({ label: RECIPES[t].n.toUpperCase(), acts: this.furnActs(p, v, i, t) }, dd); });
      }
    }
    if (p.floor === 0 && p.inside < 0 && !p.inVeh) {
      for (const f of this.fireList()) { if (f.kind === 'stove') continue; const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 2.0) consider({ label: f.kind === 'struct' ? 'KAMP ATEŞİ' : 'ATEŞ', acts: this.fireActs(p, f) }, d + 0.2); }
      for (const s of this.structures) {
        const d = Math.hypot(s.x - p.x, s.z - p.z); if (d > 2.0) continue;
        if (s.type === 'kamp_atesi' && s.fuel <= 0) consider({ label: 'SÖNMÜŞ ATEŞ', acts: [{ id: 'addwood', s, label: 'ODUN EKLE (1 odun)', ok: (p.inv.odun || 0) > 0, why: 'ODUN YOK' }] }, d);
        else if (s.type === 'su_varili') consider({ label: `KAR SUYU VARİLİ · ${Math.floor(s.water)}/6`, acts: [{ id: 'water', s, label: 'SU AL', ok: s.water >= 1, why: 'BOŞ' }] }, d);
        else if (s.type === 'isik_diregi') consider({ label: `IŞIK DİREĞİ · PİL %${Math.round(s.battery)}`, acts: [{ id: 'polebat', s, label: 'PİL DEĞİŞTİR', ok: (p.inv.pil || 0) > 0, why: 'PİL YOK' }] }, d);
        else if (s.type === 'barikat' || s.type === 'metal_duvar') consider({ label: `${RECIPES[s.type].n.toUpperCase()} · %${Math.round(s.hp / s.maxHp * 100)}`, acts: [{ id: 'fix', s, label: 'ONAR (1 odun / 1 hurda)', ok: (p.inv[s.type === 'barikat' ? 'odun' : 'hurda'] || 0) > 0 && s.hp < s.maxHp, why: s.hp >= s.maxHp ? 'SAĞLAM' : 'MALZEME YOK' }, { id: 'dismantle', s, label: 'SÖK', ok: true }] }, d + 0.3);
      }
      for (const t of this.trees) { if (t.wood <= 0) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < 1.6) consider({ label: 'AĞAÇ', acts: [{ id: 'chop', t, label: 'ODUN KES (balta)', ok: p.weapons.axe.own, why: 'BALTA YOK' }] }, d + 0.6); }
      for (const s of this.scrap) { if (s.left <= 0) continue; const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 3.0) consider({ label: 'ARAÇ ENKAZI', acts: [{ id: 'scrap', s, label: `HURDA SÖK (${s.left} kaldı)`, ok: p.weapons.axe.own, why: 'BALTA YOK' }] }, d + 0.9); }
      for (const g of this.papers) { const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < 1.4) consider({ label: 'GAZETE', acts: [{ id: 'paper', g, label: 'GAZETEYİ OKU', ok: true }] }, d + 0.5); }
    }
    for (const b of this.beds) { if (b.fl !== p.floor || b.bid !== p.inside) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < 1.5) consider({ label: b.kind === 'sofa' ? 'KANEPE' : 'YATAK', acts: [this.sleepAct(p, b.kind === 'sofa' ? 0.7 : 1)] }, d + 0.3); }
    for (const c of this.containers) {
      if (c.fl !== p.floor) continue;
      const r = c.kind === 'car' ? 2.9 : 1.6, d = Math.hypot(c.x - p.x, c.z - p.z); if (d > r) continue;
      const locked = c.reqFlag && !this.flags.has(c.reqFlag) && !(c.altFlag && this.flags.has(c.altFlag));
      consider({ label: c.searched ? `${c.label} · BOŞ` : locked ? `${c.label} · KİLİTLİ` : c.label, acts: [{ id: 'loot', c, locked, label: c.searched ? 'BOŞ' : locked ? 'KİLİTLİ' : 'ARA', ok: true }] }, d + (c.searched ? 1 : 0));
    }
    return best;
  }
  sleepAct(p, q) {
    const threat = this.zombies.some(z => z.alive && z.floor === p.floor && Math.hypot(z.x - p.x, z.z - p.z) < 12 && (z.state === 'chase' || z.los));
    return { id: 'sleep', q, label: 'UYU', ok: p.fatigue > 25 && !threat, why: threat ? 'YAKINDA TEHLİKE VAR' : 'YORGUN DEĞİLSİN' };
  }
  vehActs(p, v, inside) {
    const acts = [], H = v.spec.home, keyOk = !v.spec.key || (p.inv[v.spec.key] || 0) > 0;
    acts.push({ id: 'drive', v, label: H ? 'DİREKSİYONA GEÇ' : 'BİN', ok: keyOk, why: keyOk ? null : v.spec.key === 'otobus_anahtari' ? 'ANAHTAR: DURAKTAKİ YUSUF USTA' : 'ANAHTAR GEREKLİ' });
    const mech = this.partyOf(p.id).some(h => h.alive && !h.hidden && (h.story.skill === 'mechanic') && Math.hypot(h.x - v.x, h.z - v.z) < 12);
    acts.push({ id: 'refuel', v, label: `YAKIT DOLDUR (benzin) · %${Math.round(v.fuel)}`, ok: (p.inv.benzin || 0) > 0 && v.fuel < 99, why: v.fuel >= 99 ? 'DEPO DOLU' : 'BENZİN BİDONU YOK' });
    acts.push({ id: 'repair', v, label: `MOTORU TAMİR ET (tamir kiti) · %${Math.round(v.health)}`, ok: (p.inv.tamir_kiti || 0) > 0 && v.health < 99, why: v.health >= 99 ? 'SAĞLAM' : 'TAMİR KİTİ YOK' });
    acts.push({ id: 'weld', v, label: `ZIRH PLAKASI KAYNAKLA (3 hurda) · ${v.armor}/4${mech ? ' · USTA YARDIMDA' : ''}`, ok: (p.inv.kaynak || 0) > 0 && (p.inv.hurda || 0) >= 3 && v.armor < 4, why: v.armor >= 4 ? 'ZIRH TAM' : !(p.inv.kaynak > 0) ? 'KAYNAK MAKİNESİ YOK' : 'HURDA YETMİYOR' });
    if (H && this.flags.has('guney')) {
      const need = p.inv.harita ? 45 : 65, ok = v.health >= 70 && v.fuel >= need && v.armor >= 2;
      acts.push({ id: 'depart', v, label: `AKLİMAN'A YOLA ÇIK`, ok, why: ok ? null : `GEREKLİ: MOTOR %70 · YAKIT %${need}${p.inv.harita ? ' (HARİTA)' : ''} · ZIRH 2` });
    }
    return acts;
  }
  furnActs(p, v, i, t) {
    const acts = [];
    if (t === 'soba') {
      acts.push({ id: 'stovewood', v, label: `ODUN AT (1 odun) · ${v.stove > 0 ? 'YANIYOR' : 'SÖNÜK'}`, ok: (p.inv.odun || 0) > 0, why: 'ODUN YOK' });
      if (v.stove > 0) acts.push(...this.fireActs(p, { kind: 'stove', ref: v, slot: i }).filter(a => a.id !== 'addwood'));
    }
    if (t === 'ranza') acts.push(this.sleepAct(p, 1.2));
    if (t === 'dolap') acts.push({ id: 'stash', v, label: 'ERZAK DOLABINI AÇ', ok: true });
    if (t === 'kitaplik') acts.push({ id: 'readshelf', v, label: 'KİTAP OKU (raf: +%50 moral)', ok: Object.keys(p.inv).some(id => ITEMS[id].k === 'book'), why: 'KİTAP YOK' });
    if (t === 'gaz_lambasi') acts.push({ id: 'lamp', v, label: v.lamp ? 'LAMBAYI SÖNDÜR' : 'LAMBAYI YAK', ok: true });
    if (t === 'bus_tezgah') acts.push({ id: 'benchinfo', label: 'TEZGÂH: METAL İŞLERİ BURADA YAPILIR', ok: true });
    acts.push({ id: 'unfurn', v, slot: i, label: 'SÖK (malzemenin yarısı geri)', ok: true });
    return acts;
  }
  fireActs(p, f) {
    const raw = ['cig_et', 'patates', 'corba'].filter(id => (p.inv[id] || 0) > 0);
    const acts = [{ id: 'sit', f, label: 'OTUR · ISIN', ok: true }];
    acts.push({ id: 'cook', f, label: raw.length ? `YEMEK PİŞİR (${raw.map(id => ITEMS[id].n).join(', ')})` : 'YEMEK PİŞİR', ok: raw.length > 0, why: 'PİŞECEK BİR ŞEY YOK' });
    acts.push({ id: 'boil', f, label: 'KAR SUYU KAYNAT', ok: (p.inv.kar_suyu || 0) > 0, why: 'KAR SUYU YOK' });
    if (f.kind === 'struct') acts.push({ id: 'addwood', s: f.ref, label: `ODUN EKLE · ${Math.round(f.ref.fuel / 60)} sa kaldı`, ok: (p.inv.odun || 0) > 0, why: 'ODUN YOK' });
    return acts;
  }
  doInteract(p) {
    const it = this.interactFor(p); if (!it) return;
    if (it.acts.length === 1) { const a = it.acts[0]; if (!a.ok) { this.toast(a.why || 'YAPILAMAZ'); return; } return this.runAct(p, a); }
    this.menu = { pid: p.id, title: it.label, acts: it.acts };
    this.emit({ type: 'menu' });
  }
  startTask(p, t) { p.task = { ...t, t: t.dur || 0, x: p.x, z: p.z }; this.emit({ type: 'taskStart', kind: t.kind, id: p.id }); }
  runAct(p, a) {
    switch (a.id) {
      case 'exit': return this.exitVehicle(p);
      case 'talk': return this.dlg.start(p, a.h);
      case 'revive': return this.startTask(p, { kind: 'revive', hid: a.h.id, dur: 2.2 });
      case 'drive': return this.enterVehicle(p, a.v);
      case 'refuel': return this.vehAction(p, a.v, 'refuel');
      case 'repair': return this.vehAction(p, a.v, 'repair');
      case 'weld': return this.vehAction(p, a.v, 'weld');
      case 'depart': return this.finish('akliman');
      case 'loot':
        if (a.c.searched) { this.toast('BURADA BAŞKA BİR ŞEY YOK'); return; }
        if (a.locked) { this.toast({ armory: 'KİLİTLİ · KOMİSER YAVUZ\'UN İZNİ GEREKLİ', stash: 'KİLİTLİ · CEMİL\'LE ANLAŞ', cabinet: 'KİLİTLİ · ECZACI HAYRİ BEY\'İN ANAHTARI GEREKLİ' }[a.c.kind] || 'KİLİTLİ', 3200); return; }
        return this.startTask(p, { kind: 'search', cid: a.c.id, dur: a.c.kind === 'car' ? 1.8 : 1.3 });
      case 'chop': return this.startTask(p, { kind: 'chop', tree: a.t, dur: 4.2 });
      case 'scrap': return this.startTask(p, { kind: 'scrap', s: a.s, dur: 4.6 });
      case 'paper': { const H = HEADLINES[a.g.h]; this.emit({ type: 'paper', title: H[0], body: H[1] }); if (!a.g.read) { a.g.read = true; p.morale = clamp(p.morale - 1, 0, 100); } return; }
      case 'sleep': return this.startTask(p, { kind: 'sleep', q: a.q, dur: 0 });
      case 'sit': return this.startTask(p, { kind: 'sit', fx: a.f.x ?? p.x, fz: a.f.z ?? p.z, dur: 0 });
      case 'cook': return this.startTask(p, { kind: 'cook', dur: 4 });
      case 'boil': return this.startTask(p, { kind: 'boil', dur: 3 });
      case 'addwood': this.takeItem(p, 'odun', 1); a.s.fuel = Math.min(600, Math.max(0, a.s.fuel) + 60 * (this.flags.has('manual') ? 1.5 : 1)); this.emit({ type: 'woodAdded', x: a.s.x, z: a.s.z }); return;
      case 'stovewood': this.takeItem(p, 'odun', 1); a.v.stove = Math.min(600, a.v.stove + 75 * (this.flags.has('manual') ? 1.5 : 1)); this.emit({ type: 'woodAdded', x: a.v.x, z: a.v.z }); return;
      case 'water': { const n = Math.floor(a.s.water); a.s.water -= n; this.giveItem(p, 'kar_suyu', n); this.emit({ type: 'gotItems', items: { kar_suyu: n } }); return; }
      case 'polebat': this.takeItem(p, 'pil', 1); a.s.battery = 100; this.toast('IŞIK DİREĞİ · PİL %100'); return;
      case 'fix': this.takeItem(p, a.s.type === 'barikat' ? 'odun' : 'hurda', 1); a.s.hp = a.s.maxHp; this.emit({ type: 'built', type2: a.s.type, x: a.s.x, z: a.s.z }); return;
      case 'dismantle': this.removeStructure(a.s, true, p); return;
      case 'stash': this.emit({ type: 'openStash', vid: a.v.id }); return;
      case 'readshelf': { const b = Object.keys(p.inv).find(id => ITEMS[id].k === 'book'); if (b) this.startTask(p, { kind: 'read', item: b, dur: 9, shelf: true }); return; }
      case 'lamp': a.v.lamp = !a.v.lamp; return;
      case 'benchinfo': this.toast('İNŞA MENÜSÜ [B] · METAL İŞLERİ BU TEZGÂHIN YAKININDA YAPILIR', 3200); return;
      case 'unfurn': { const t = a.v.slots[a.slot]; if (!t) return; const c = RECIPES[t].cost, back = {}; for (const [id, n] of Object.entries(c)) { const k = Math.floor(n / 2); if (k) { this.giveItem(p, id, k); back[id] = k; } } a.v.slots[a.slot] = null; this.emit({ type: 'gotItems', items: back }); return; }
    }
  }
  vehAction(p, v, kind) {
    const mech = this.partyOf(p.id).some(h => h.alive && !h.hidden && h.story.skill === 'mechanic' && Math.hypot(h.x - v.x, h.z - v.z) < 12);
    if (kind === 'refuel') { if (!(p.inv.benzin > 0)) return this.toast('BENZİN BİDONU YOK'); if (v.fuel >= 99) return this.toast('DEPO DOLU'); return this.startTask(p, { kind: 'refuel', vid: v.id, dur: 2.6 }); }
    if (kind === 'repair') { if (!(p.inv.tamir_kiti > 0)) return this.toast('TAMİR KİTİ YOK'); if (v.health >= 99) return this.toast('MOTOR SAĞLAM'); return this.startTask(p, { kind: 'repair', vid: v.id, dur: mech ? 2.5 : 4.2, mech }); }
    if (kind === 'weld') return this.startTask(p, { kind: 'weld', vid: v.id, dur: mech ? 3.4 : 6.0, mech });
  }
  finishTask(p, t) {
    switch (t.kind) {
      case 'search': { const c = this.containers[t.cid]; this.finishSearch(p, c); break; }
      case 'revive': { const h = this.humanById(t.hid); if (h && h.downed) { h.downed = false; h.hp = 40; h.downT = 0; this.toast(`${h.name.toUpperCase()} AYAĞA KALKTI`); this.emit({ type: 'revived', hid: h.id }); } break; }
      case 'chop': { const n = Math.min(2, t.tree.wood); t.tree.wood -= n; this.giveItem(p, 'odun', n); p.fatigue = clamp(p.fatigue + 2.5, 0, 100); this.emit({ type: 'gotItems', items: { odun: n } }); this.noiseAt(p.x, p.z, 0, 12, 0, -1); break; }
      case 'scrap': { const n = Math.min(2, t.s.left); t.s.left -= n; this.giveItem(p, 'hurda', n); p.fatigue = clamp(p.fatigue + 2.5, 0, 100); this.emit({ type: 'gotItems', items: { hurda: n } }); this.noiseAt(p.x, p.z, 0, 18, 0, -1); break; }
      case 'refuel': { const v = this.vehicles.find(o => o.id === t.vid); if (v && p.inv.benzin > 0) { this.takeItem(p, 'benzin', 1); v.fuel = Math.min(100, v.fuel + 35); this.toast(`${v.spec.name} · YAKIT %${Math.round(v.fuel)}`); } break; }
      case 'repair': { const v = this.vehicles.find(o => o.id === t.vid); if (v && p.inv.tamir_kiti > 0) { this.takeItem(p, 'tamir_kiti', 1); v.health = Math.min(100, v.health + (t.mech ? 50 : 35)); this.toast(`${v.spec.name} · MOTOR %${Math.round(v.health)}${t.mech ? ' · KEMAL USTA YARDIM ETTİ' : ''}`); } break; }
      case 'weld': { const v = this.vehicles.find(o => o.id === t.vid); if (v && (p.inv.hurda || 0) >= 3 && v.armor < 4) { this.takeItem(p, 'hurda', 3); v.armor++; v.health = Math.min(100, v.health + 4); this.toast(`${v.spec.name} · ZIRH PLAKASI ${v.armor}/4`); this.emit({ type: 'armor', vid: v.id }); } break; }
      case 'read': {
        if (!(p.inv[t.item] > 0)) break;
        let m = t.item === 'el_kitabi' ? 10 : 14; if (t.shelf) m *= 1.5;
        const teacher = this.partyOf(p.id).find(h => h.alive && !h.hidden && h.story.skill === 'teacher' && Math.hypot(h.x - p.x, h.z - p.z) < 8);
        if (teacher) { m *= 1.5; this.bubble(teacher, 'Şu satırı bir daha oku... Güzel, değil mi?'); }
        if (t.item === 'el_kitabi') { this.flags.add('manual'); this.toast('EL KİTABI: ATEŞLER ARTIK %50 DAHA UZUN YANAR', 3500); }
        this.takeItem(p, t.item, 1); p.morale = clamp(p.morale + m, 0, 100); p.fatigue = clamp(p.fatigue + 1, 0, 100);
        this.emit({ type: 'read', d: Math.round(m) }); break;
      }
      case 'cook': {
        const cookAlly = this.partyOf(p.id).some(h => h.alive && !h.hidden && h.story.skill === 'cook' && Math.hypot(h.x - p.x, h.z - p.z) < 9);
        const got = {};
        for (const id of ['cig_et', 'patates', 'corba']) { const n = p.inv[id] || 0; if (!n) continue; this.takeItem(p, id, n); const to = ITEMS[id].cook, k = n + (cookAlly && id === 'cig_et' ? Math.ceil(n / 2) : 0); this.giveItem(p, to, k); got[to] = k; }
        p.morale = clamp(p.morale + 3, 0, 100); this.emit({ type: 'cooked', items: got, ally: cookAlly }); break;
      }
      case 'boil': { const n = p.inv.kar_suyu || 0; if (n) { this.takeItem(p, 'kar_suyu', n); this.giveItem(p, 'kaynamis_su', n); this.emit({ type: 'cooked', items: { kaynamis_su: n } }); } break; }
    }
  }
  finishSearch(p, c) {
    c.searched = true;
    const got = {};
    for (const [id, n] of Object.entries(c.items)) { this.giveItem(p, id, n); got[id] = n; }
    c.items = {};
    this.emit({ type: 'looted', items: got, label: c.label });
  }
  stashMove(p, a) {
    const v = this.vehicles.find(o => o.id === a.vid); if (!v) return;
    if (a.dir === 'in') { const n = Math.min(a.n || 1, p.inv[a.item] || 0); if (!n) return; this.takeItem(p, a.item, n); v.stash[a.item] = (v.stash[a.item] || 0) + n; }
    else { const n = Math.min(a.n || 1, v.stash[a.item] || 0); if (!n) return; v.stash[a.item] -= n; if (!v.stash[a.item]) delete v.stash[a.item]; this.giveItem(p, a.item, n); }
    this.emit({ type: 'stashChanged' });
  }
  /* ---- inşa ---- */
  canPlace(p, rec, x, z, rot) {
    const R = RECIPES[rec];
    if (!this.hasCost(p, R.cost)) return { ok: false, why: 'MALZEME YETERSİZ: ' + this.costText(R.cost) };
    if (R.bench && !this.hasBench(p)) return { ok: false, why: 'YAKINDA TEZGÂH GEREKLİ' };
    if (Math.hypot(x - p.x, z - p.z) > 7) return { ok: false, why: 'ÇOK UZAK' };
    if (p.floor !== 0 || this.buildingAt(x, z) >= 0 || this.homeAt(x, z)) return { ok: false, why: 'SADECE DIŞARIDA KURULUR' };
    const [w, d] = R.size, m = 0.05, probe = makeOBB(x, z, w, d, rot, {});
    const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [0, 0]];
    for (const [lx, lz] of corners) {
      const cx = x + lx * probe.c + lz * probe.s, cz = z - lx * probe.s + lz * probe.c;
      if (this.map.colliders.some(o => !o.dead && (o.fl === -1 || o.fl === 0) && o.h > 0.3 && pointInOBB(cx, cz, o, m))) return { ok: false, why: 'YER DOLU' };
      if (this.structures.some(s => s.col && !s.col.dead && pointInOBB(cx, cz, s.col, m))) return { ok: false, why: 'YER DOLU' };
      if (this.dyn.some(o => pointInOBB(cx, cz, o, m)) || this.vehicles.some(v => v.obb && pointInOBB(cx, cz, v.obb, m))) return { ok: false, why: 'ARAÇ VAR' };
    }
    if (this.inWater(x, z)) return { ok: false, why: 'SU ÜSTÜNE KURULMAZ' };
    if (R.size[2] > 0.6 && Math.hypot(x - p.x, z - p.z) < 0.7) return { ok: false, why: 'ÜSTÜNDE DURUYORSUN' };
    return { ok: true };
  }
  canFurnish(p, rec, vid, slot) {
    const R = RECIPES[rec], v = this.vehicles.find(o => o.id === vid);
    if (!v || !v.spec.home) return { ok: false, why: 'EV-ARAÇ YOK' };
    if (v.driver) return { ok: false, why: 'ARAÇ HAREKETTE' };
    if (!this.hasCost(p, R.cost)) return { ok: false, why: 'MALZEME YETERSİZ: ' + this.costText(R.cost) };
    if (R.bench && !this.hasBench(p)) return { ok: false, why: 'YAKINDA TEZGÂH GEREKLİ' };
    if (Math.hypot(v.x - p.x, v.z - p.z) > v.spec.len / 2 + 4) return { ok: false, why: 'ARACA YAKLAŞ' };
    if (v.slots[slot]) return { ok: false, why: 'YUVA DOLU' };
    if (rec === 'soba' && v.slots.includes('soba')) return { ok: false, why: 'ZATEN BİR SOBA VAR' };
    return { ok: true };
  }
  build(p, a) {
    const R = RECIPES[a.rec]; if (!R || !p.alive) return;
    if (R.where === 'bus') {
      const c = this.canFurnish(p, a.rec, a.vid, a.slot); if (!c.ok) { this.toast(c.why); return; }
      this.payCost(p, R.cost); const v = this.vehicles.find(o => o.id === a.vid); v.slots[a.slot] = a.rec; if (a.rec === 'soba') v.stove = Math.max(v.stove, 120);
      this.emit({ type: 'built', type2: a.rec, x: v.x, z: v.z, vid: v.id }); this.toast(`${R.n.toUpperCase()} KURULDU`); p.morale = clamp(p.morale + 4, 0, 100); return;
    }
    const c = this.canPlace(p, a.rec, a.x, a.z, a.rot); if (!c.ok) { this.toast(c.why); return; }
    this.payCost(p, R.cost);
    const s = { id: this.nextSid++, type: a.rec, x: a.x, z: a.z, rot: a.rot, hp: R.hp || 100, maxHp: R.hp || 100, fuel: a.rec === 'kamp_atesi' ? 180 : 0, water: 0, battery: a.rec === 'isik_diregi' ? 100 : 0, col: null };
    if (a.rec === 'barikat' || a.rec === 'metal_duvar' || a.rec === 'su_varili' || a.rec === 'isik_diregi' || a.rec === 'tezgah') {
      s.col = makeOBB(a.x, a.z, R.size[0], R.size[1], a.rot, { h: R.size[2], kind: 'struct', fl: 0, sid: s.id }); s.col.dead = false; this.grid.insert(s.col);
    }
    this.structures.push(s); this.emit({ type: 'built', type2: a.rec, x: a.x, z: a.z }); this.toast(`${R.n.toUpperCase()} KURULDU`); p.morale = clamp(p.morale + 3, 0, 100);
  }
  removeStructure(s, refund, p) {
    if (s.col) s.col.dead = true;
    this.structures = this.structures.filter(o => o !== s);
    if (refund && p) { const back = {}; for (const [id, n] of Object.entries(RECIPES[s.type].cost)) { const k = Math.floor(n / 2); if (k) { this.giveItem(p, id, k); back[id] = k; } } this.emit({ type: 'gotItems', items: back }); }
    this.emit({ type: 'structGone', sid: s.id, x: s.x, z: s.z, broken: !refund, type2: s.type });
  }
  updateStructures(dt, gm) {
    const sun = this.sun();
    for (const s of this.structures) {
      if (s.type === 'kamp_atesi' && s.fuel > 0) s.fuel = Math.max(0, s.fuel - gm);
      if (s.type === 'su_varili') s.water = Math.min(6, s.water + gm / 60 * this.weather.snow);
      if (s.type === 'isik_diregi' && sun.night > 0.3 && s.battery > 0) { const eng = this.partyOf('p1').some(h => h.alive && h.story.skill === 'engineer'); s.battery = Math.max(0, s.battery - gm / 7.2 * (eng ? 0.5 : 1)); }
    }
    for (const v of this.vehicles) if (v.slots && v.stove > 0) v.stove = Math.max(0, v.stove - gm * 0.8);
  }
  /* ---- ateş başı dertleşme ---- */
  campfireChat(dt) {
    const p = this.players.get('p1'); if (!p || !p.alive || !p.task || p.task.kind !== 'sit') { this.chatT = Math.min(this.chatT, 5); return; }
    this.chatT -= dt; if (this.chatT > 0) return; this.chatT = 8.5;
    const ring = this.humans.filter(h => h.party && h.alive && !h.hidden && !h.downed && !h.target && h.story.camp && Math.hypot(h.x - p.task.fx, h.z - p.task.fz) < 7.5);
    if (!ring.length) return;
    ring.sort((a, b) => a.campIdx - b.campIdx);
    const h = ring[0], line = h.story.camp[h.campIdx % h.story.camp.length]; h.campIdx++;
    const music = ring.some(o => o.story.skill === 'music');
    this.bubble(h, line, 7000); this.changeRel(h, 1);
    p.morale = clamp(p.morale + (music ? 5 : 3), 0, 100);
    this.emit({ type: 'campChat', hid: h.id, music });
  }
  /* ---- araçlar ---- */
  enterVehicle(p, v) {
    if (v.driver) return;
    if (v.spec.key && !(p.inv[v.spec.key] > 0)) { this.toast(v.spec.key === 'otobus_anahtari' ? 'ANAHTAR GEREKLİ · DURAKTAKİ YUSUF USTA\'DA' : 'ANAHTAR GEREKLİ · KARAKOL SİLAH DOLABI', 3400); return; }
    v.driver = p.id; p.vehicle = v.id; p.task = null; p.reloadT = 0; p.inVeh = null;
    let seats = v.spec.seats - 1;
    for (const h of this.partyOf(p.id)) if (h.alive && !h.downed && !h.hidden && h.job !== 'wait' && seats > 0 && Math.hypot(h.x - v.x, h.z - v.z) < 18) { h.inVehicle = v.id; h.sit = false; h.working = null; seats--; }
    this.updateVehOBB(v);
    this.emit({ type: 'vehEnter', vid: v.id });
  }
  exitVehicle(p) {
    const v = this.vehicles.find(o => o.id === p.vehicle); if (!v) { p.vehicle = null; return; }
    if (Math.abs(v.speed) > 3) { this.toast('ÖNCE YAVAŞLA'); return; }
    v.speed = 0; v.vx = v.vz = 0;
    const fx = Math.cos(v.rot), fz = -Math.sin(v.rot), rx = Math.sin(v.rot), rz = Math.cos(v.rot), w = v.spec.wid / 2 + 0.75;
    const opts = [[rx * w, rz * w], [-rx * w, -rz * w], [-fx * (v.spec.len / 2 + 0.8), -fz * (v.spec.len / 2 + 0.8)], [fx * (v.spec.len / 2 + 0.8), fz * (v.spec.len / 2 + 0.8)]];
    let pos = null;
    if (v.spec.home) pos = this.vWorld(v, ...v.spec.home.exit);
    else for (const [ox, oz] of opts) { const x = v.x + ox, z = v.z + oz; if (!this.map.colliders.some(o => !o.dead && o.fl === 0 && pointInOBB(x, z, o, 0.4))) { pos = { x, z }; break; } }
    if (!pos) pos = { x: v.x + opts[0][0], z: v.z + opts[0][1] };
    p.x = p.prevX = pos.x; p.z = p.prevZ = pos.z; p.vehicle = null; v.driver = null; v.engine = false;
    this.updateVehOBB(v); v.poseKey = ''; this.updateHomes();
    let k = 0;
    for (const h of this.humans) if (h.inVehicle === v.id) {
      let q;
      if (v.spec.home) { const H = v.spec.home; q = this.vWorld(v, lerp(-H.hx + 0.6, H.hx - 1.6, (k * 0.37) % 1), (k % 2 ? 0.15 : -0.15)); }
      else { const o = opts[(k + 1) % 4]; q = { x: v.x + o[0] * (1 + k * 0.3), z: v.z + o[1] * (1 + k * 0.3) }; }
      h.x = h.prevX = q.x; h.z = h.prevZ = q.z; h.inVehicle = null; this.collide(h, 0.33); k++;
    }
    this.emit({ type: 'vehExit', vid: v.id });
  }
  updateVehOBB(v) { v.obb = v.spec.home && !v.driver ? null : makeOBB(v.x, v.z, v.spec.len, v.spec.wid, v.rot, { h: 2, kind: 'veh' }); }
  vehArmor(v) { return v.spec.armor * (1 + 0.38 * v.armor); }
  updateVehicle(v, dt) {
    v.prevX = v.x; v.prevZ = v.z; v.prevRot = v.rot;
    const sp = v.spec, d = v.driver ? this.players.get(v.driver) : null;
    let thr = 0, st = 0, hb = false;
    v.engine = !!d && v.fuel > 0 && v.health > 0;
    if (d && d.alive) {
      if (d.cmd.pressed & BTN.FLASH) { v.lights = !v.lights; this.emit({ type: 'vehLights', on: v.lights }); }
      if (d.cmd.pressed & BTN.HORN) { this.emit({ type: 'horn', x: v.x, z: v.z }); this.noiseAt(v.x, v.z, 0, 40, 0, -1); }
      hb = !!(d.cmd.btn & BTN.SPRINT); // el freni
      if (d.drive !== 'classic') { // kamera yönlü sürüş: tuşa bastığın ekran yönüne döner
        const mx = d.cmd.mx, mz = d.cmd.mz, m = Math.min(1, Math.hypot(mx, mz));
        if (m > 0.2) {
          const tgt = Math.atan2(-mz, mx), diff = angDiff(v.rot, tgt);
          // önü kapalıysa (yakın zamanda burnunu çarptıysa) geri vitese takar, değilse dönerek yön değiştirir
          if (Math.abs(diff) > 1.9 && (v.blockT || 0) > 0 && v.speed < 1.5) { const d2 = angDiff(v.rot + Math.PI, tgt); thr = -m; st = clamp(d2 * 2.4, -1, 1); v.blockT = Math.max(v.blockT, 0.3); }
          else { thr = m * (Math.abs(diff) > 1.6 ? 0.55 : 1); st = clamp(-diff * 2.6, -1, 1); }
        }
      } else { thr = d.cmd.iy; st = d.cmd.ix; }
    }
    if (!v.engine) thr = 0;
    if (!d && Math.abs(v.speed) < 0.01 && Math.abs(v.vx) + Math.abs(v.vz) < 0.01) { v.speed = 0; return; }
    const surf = this.surfaceAt(v.x, v.z, -1), offroad = surf === 'snow' ? 0.86 : surf === 'water' ? 0.5 : 1, heavy = 1 - v.armor * 0.05;
    const maxF = sp.max * (0.6 + 0.4 * v.health / 100) * offroad * heavy, acc = sp.accel * 1.35;
    if (thr > 0) v.speed += acc * heavy * thr * dt * (v.speed < 0 ? 3 : 1) * (v.speed > maxF * 0.7 ? 0.6 : 1);
    else if (thr < 0) v.speed += acc * thr * dt * (v.speed > 0 ? 3 : 0.8);
    else v.speed *= Math.exp(-(d ? 1.1 : 2.5) * dt);
    if (hb) v.speed *= Math.exp(-2.6 * dt);
    v.speed = clamp(v.speed, -sp.rev, maxF);
    if (Math.abs(v.speed) < 0.08 && !thr) v.speed = 0;
    const sf = clamp(Math.abs(v.speed) / 2.2, 0, 1) * Math.sign(v.speed || 1);
    v.steer = damp(v.steer, st, 10, dt);
    v.rot -= v.steer * sp.turn * 1.15 * sf * dt * (1 - clamp(Math.abs(v.speed) / (sp.max * 1.8), 0, 0.4)) * (hb ? 1.35 : 1);
    const fx = Math.cos(v.rot), fz = -Math.sin(v.rot), grip = sp.grip * (surf === 'road' ? 1.1 : 0.8) * (hb ? 0.3 : 1);
    v.vx = damp(v.vx, fx * v.speed, grip, dt); v.vz = damp(v.vz, fz * v.speed, grip, dt);
    v.x += v.vx * dt; v.z += v.vz * dt;
    if (v.engine) v.fuel = Math.max(0, v.fuel - (0.012 + Math.abs(thr) * 0.08) * dt * sp.thirst * (1 + v.armor * 0.06));
    if (v.engine && v.fuel === 0) this.toast(`${sp.name} · YAKIT BİTTİ`);
    // statik çarpışma: gövde boyunca daireler · duvara sürtünce kayar, kafa kafaya çarpınca durur
    const r = sp.wid / 2, n = Math.max(3, Math.ceil(sp.len / sp.wid) + 1), offs = []; for (let i = 0; i < n; i++) offs.push(lerp(-(sp.len / 2 - r), sp.len / 2 - r, i / (n - 1)));
    let pushX = 0, pushZ = 0, push = 0;
    for (const o of offs) {
      const c = { x: v.x + fx * o, z: v.z + fz * o }, ox = c.x, oz = c.z;
      const near = this.grid.queryRect(c.x - r - 0.5, c.z - r - 0.5, c.x + r + 0.5, c.z + r + 0.5, this._near);
      for (const ob of near) { if (ob.dead || ob.fl !== 0 && ob.fl !== -1 || ob.h < 0.45) continue; resolveCircleOBB(c, r, ob); }
      for (const w of this.vehicles) if (w !== v && w.obb) resolveCircleOBB(c, r, w.obb);
      for (const ob of this.dyn) if (ob.owner !== v.id && Math.abs(ob.x - c.x) < 7 && Math.abs(ob.z - c.z) < 7) resolveCircleOBB(c, r, ob);
      const dx = c.x - ox, dz = c.z - oz; if (dx || dz) { v.x += dx * 0.7; v.z += dz * 0.7; pushX += dx; pushZ += dz; push = Math.max(push, Math.hypot(dx, dz)); }
    }
    v.crashCd = Math.max(0, (v.crashCd || 0) - dt);
    v.blockT = Math.max(0, (v.blockT || 0) - dt);
    if (push > 0.01) {
      const pl = Math.hypot(pushX, pushZ) || 1, nx = pushX / pl, nz = pushZ / pl, vn = v.vx * nx + v.vz * nz, imp = Math.max(0, -vn);
      if (vn < 0) { v.vx -= vn * nx * 1.15; v.vz -= vn * nz * 1.15; }
      const head = Math.abs(fx * nx + fz * nz);
      if (head > 0.55 && (fx * nx + fz * nz) * Math.sign(v.speed || 1) < 0) v.blockT = 1.6;
      v.speed *= 1 - head * clamp(0.25 + imp / 6, 0, 0.9);
      if (imp > 4.5 && v.crashCd <= 0) {
        v.crashCd = 0.6; const dmg = (imp - 5) * 1.2 / this.vehArmor(v); v.health = Math.max(0, v.health - dmg);
        this.emit({ type: 'vehCrash', x: v.x, z: v.z, force: imp }); this.noiseAt(v.x, v.z, 0, 22, 0, -1);
        if (head > 0.7) v.speed *= -0.2;
      }
      // yapılar: çarpılan barikat hasar alır
      if (imp > 1) for (const s of this.structures) if (s.col && Math.hypot(s.x - v.x, s.z - v.z) < sp.len / 2 + 1.5) { s.hp -= imp * 8; if (s.hp <= 0) this.removeStructure(s, false); }
    }
    const B = this.map.bounds; v.x = clamp(v.x, -B, B); v.z = clamp(v.z, -B, B);
    this.updateVehOBB(v);
    // zombi çarpması (zırh hasarı azaltır, plaka varken önündekini savurur)
    if (Math.abs(v.speed) > 0.3) for (const z of this.zombies) {
      if (!z.alive || z.floor !== 0 || Math.abs(z.x - v.x) > sp.len / 2 + 1.5 || Math.abs(z.z - v.z) > sp.len / 2 + 1.5) continue;
      const dx = z.x - v.x, dz = z.z - v.z, lx = dx * v.obb.c - dz * v.obb.s, lz = dx * v.obb.s + dz * v.obb.c;
      if (Math.abs(lx) > sp.len / 2 + 0.35 || Math.abs(lz) > sp.wid / 2 + 0.35) continue;
      const s = Math.abs(v.speed);
      if (s > 2.5) {
        z.hp -= s * 10 * (1 + v.armor * 0.15); z.vx = v.vx * 0.9 + (lz > 0 ? -fz : fz) * 2; z.vz = v.vz * 0.9 + (lz > 0 ? fx : -fx) * 2; z.stagger = 0.6;
        v.health = Math.max(0, v.health - (0.8 + s * 0.05) / this.vehArmor(v)); v.speed *= 0.93 + v.armor * 0.012;
        const kill = z.hp <= 0; if (kill) { z.alive = false; z.state = 'dead'; z.deadT = 0; z.facing = z.prevFacing = Math.atan2(-v.vx, -v.vz); if (d) d.kills++; }
        this.emit({ type: 'zHit', zid: z.id, x: z.x, z: z.z, dx: fx, dz: fz, kill, inside: -1, veh: true });
      } else resolveCircleOBB(z, CONFIG.zombie.radius, v.obb);
    }
    v.noiseT -= dt;
    if (v.engine && v.noiseT <= 0) { v.noiseT = 0.6; this.noiseAt(v.x, v.z, 0, 14 + Math.abs(v.speed) * 1.6 + (sp.home ? 6 : 0), 0, -1); }
    if (d) { d.x = v.x; d.z = v.z; d.prevX = v.prevX; d.prevZ = v.prevZ; d.inside = -1; d.floor = 0; d.y = 0; }
    for (const h of this.humans) if (h.inVehicle === v.id) { h.x = h.prevX = v.x; h.z = h.prevZ = v.z; h.floor = 0; h.y = 0; h.inside = -1; }
    v.wheel += v.speed * dt / (sp.wheelR || 0.34); v.odo += Math.abs(v.speed) * dt;
  }
  /* ---- gürültü yayılımı ---- */
  noiseAt(x, z, floor, radius, chaseR, insideId, source = null) {
    const r = this.rng;
    for (const zb of this.zombies) {
      if (!zb.alive || zb.state === 'chase') continue;
      const d = Math.hypot(zb.x - x, zb.z - z), muff = zb.inside !== insideId ? 0.65 : 1;
      if (source && d < chaseR * muff) this.startChase(zb, source, r() < 0.35);
      else if (d < radius * muff) { zb.state = 'investigate'; zb.tx = x + (r() - 0.5) * 8; zb.tz = z + (r() - 0.5) * 8; zb.timer = 0; }
    }
  }
  /* ---- mermi ---- */
  fireBullet(sh, ang, range, opts) {
    const dx = Math.sin(ang), dz = Math.cos(ang), ox = sh.x + dx * 0.55, oz = sh.z + dz * 0.55, fl = sh.floor || 0, sy = sh.y || 0;
    const wall = this.raycast(ox, oz, dx, dz, range, 1.0, false, fl);
    let best = wall.dist, hit = null, kind = wall.hit ? (wall.hit.kind === 'wall' ? 'wall' : wall.hit.kind === 'metal' || wall.hit.kind === 'vehwall' ? 'metal' : 'prop') : 'none';
    const circ = (x, z, R) => { const rx = x - ox, rz = z - oz, t = rx * dx + rz * dz; if (t < -0.3 || t > best) return -1; const pp = rx * rx + rz * rz - t * t; if (pp > R * R) return -1; return Math.max(0, t - Math.sqrt(R * R - pp)); };
    for (const z of this.zombies) { if (!z.alive || z.floor !== fl || Math.abs(z.y - sy) > 1.6) continue; const t = circ(z.x, z.z, 0.42); if (t >= 0 && t < best) { best = t; hit = z; kind = 'zombie'; } }
    if (opts.hitHumans) for (const h of this.humans) {
      if (h === sh || !h.alive || h.hidden || h.inVehicle || h.floor !== fl || h.story.child || h.story.noTarget) continue;
      if (opts.isPlayer && h.party) continue; if (!opts.isPlayer && !h.party && !opts.hitNpc) continue;
      if (!opts.isPlayer && h.hostile === sh.hostile) continue;
      const t = circ(h.x, h.z, 0.4); if (t >= 0 && t < best) { best = t; hit = h; kind = 'human'; }
    }
    if (opts.hitPlayers) for (const p of this.players.values()) { if (!p.alive || p.vehicle || p.floor !== fl) continue; const t = circ(p.x, p.z, 0.4); if (t >= 0 && t < best) { best = t; hit = p; kind = 'player'; } }
    if (fl === 0) for (const b of this.xbarrels) { if (!b.alive) continue; const t = circ(b.x, b.z, 0.4); if (t >= 0 && t < best) { best = t; hit = b; kind = 'barrel'; } }
    return { ox, oz, dx, dz, ex: ox + dx * best, ez: oz + dz * best, dist: best, hit, kind };
  }
  hitZombie(z, dmg, dx, dz, killer, kb = 3.6) {
    z.hp -= dmg; z.vx += dx * kb; z.vz += dz * kb; z.stagger = kb > 4 ? 0.5 : 0.22; z.atkT = 0;
    const kill = z.hp <= 0;
    if (kill) { z.alive = false; z.state = 'dead'; z.deadT = 0; z.facing = z.prevFacing = Math.atan2(-dx, -dz); if (killer && killer.kills !== undefined) killer.kills++; }
    else if (z.state !== 'chase' && killer) this.startChase(z, killer, true);
    return kill;
  }
  explode(b) {
    if (!b.alive) return; b.alive = false; b.col.dead = true;
    this.emit({ type: 'explosion', x: b.x, z: b.z });
    for (const z of this.zombies) { if (!z.alive || z.floor !== 0) continue; const d = Math.hypot(z.x - b.x, z.z - b.z); if (d < 6.5) { const k = 1 - d / 6.5, dx = (z.x - b.x) / (d || 1), dz = (z.z - b.z) / (d || 1); z.hp -= 230 * k; z.vx += dx * 9 * k; z.vz += dz * 9 * k; z.stagger = 0.8; if (z.hp <= 0 && z.alive) { z.alive = false; z.state = 'dead'; z.deadT = 0; z.facing = Math.atan2(-dx, -dz); const p = this.players.get('p1'); if (p) p.kills++; this.emit({ type: 'zHit', zid: z.id, x: z.x, z: z.z, dx, dz, kill: true, inside: -1, boom: true }); } } }
    for (const p of this.players.values()) { if (p.vehicle || p.floor !== 0) continue; const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < 5) this.damagePlayer(p, Math.round(70 * (1 - d / 5)), b, 'boom'); }
    for (const h of this.humans) { if (!h.alive || h.floor !== 0 || h.inVehicle || h.hidden) continue; const d = Math.hypot(h.x - b.x, h.z - b.z); if (d < 5) this.damageHuman(h, 70 * (1 - d / 5), b); }
    for (const v of this.vehicles) { const d = Math.hypot(v.x - b.x, v.z - b.z); if (d < 6) v.health = Math.max(0, v.health - 40 * (1 - d / 6) / this.vehArmor(v)); }
    for (const s of [...this.structures]) { const d = Math.hypot(s.x - b.x, s.z - b.z); if (d < 5 && s.col) { s.hp -= 200 * (1 - d / 5); if (s.hp <= 0) this.removeStructure(s, false); } }
    for (const o of this.xbarrels) if (o.alive && Math.hypot(o.x - b.x, o.z - b.z) < 4.2) this.timers.push({ at: this.time + 0.18, ev: 'chain', bx: o });
    this.noiseAt(b.x, b.z, 0, 60, 0, -1);
  }
  /* ---- oyuncu ---- */
  updatePlayer(p, dt) {
    p.prevX = p.x; p.prevZ = p.z; p.prevFacing = p.facing;
    if (!p.alive || p.hidden) { p.vx *= 0.9; p.vz *= 0.9; p.speed = 0; p.noise = 0; return; }
    const cmd = p.cmd, P = CONFIG.player, W = WEAPONS[p.weapon], sun = this.sun();
    if ((cmd.pressed & BTN.INTERACT) && !(p.task && p.task.kind === 'sleep')) { if (p.task && (p.task.kind === 'sit')) p.task = null; else this.doInteract(p); }
    this.survival(p, dt, sun);
    if (!p.alive) return;
    if (p.vehicle) { p.speed = 0; p.noise = 0.6; p.surface = 'road'; p.task = null; return; }
    const moving = Math.hypot(cmd.mx, cmd.mz) > 0.3;
    // süren işler (arama, kaynak, okuma, uyku...) — hareket iptal eder
    if (p.task) {
      const t = p.task;
      if (t.kind === 'sleep') {
        if (moving || (cmd.pressed & (BTN.INTERACT | BTN.FIRE))) this.wake(p, 'UYANDIN');
        else {
          this.warp = 59;
          const threat = this.zombies.find(z => z.alive && z.floor === p.floor && Math.hypot(z.x - p.x, z.z - p.z) < 9 && (z.state === 'chase' || z.state === 'investigate'));
          if (threat) this.wake(p, 'UYANDIN! YAKINDA BİR ŞEY VAR!', true);
          else if (p.fatigue <= 1 || (p.fatigue < 30 && sun.h > 7 && sun.h < 9)) this.wake(p, `GÜNAYDIN · ${fmtTime(this.clock())}`);
        }
      } else if (t.kind === 'sit') { if (moving || (cmd.pressed & BTN.FIRE)) p.task = null; }
      else if (moving && t.kind !== 'revive') { p.task = null; this.emit({ type: 'taskCancel' }); }
      else if (t.kind === 'revive') { const h = this.humanById(t.hid); if (!h || !h.downed || Math.hypot(h.x - p.x, h.z - p.z) > 2.4 || moving) p.task = null; else { t.t -= dt; if (t.t <= 0) { p.task = null; this.finishTask(p, t); } } }
      else { t.t -= dt; if (t.t <= 0) { p.task = null; this.finishTask(p, t); } }
    }
    if (!p.task || p.task.kind !== 'sleep') this.warp = 0;
    if (cmd.pressed & BTN.FLASH) { if (p.battery <= 0 && !p.flashlight) this.toast('FENER PİLİ BİTTİ · PİL PAKETİ KULLAN'); else { p.flashlight = !p.flashlight; this.emit({ type: 'flashlight', id: p.id, on: p.flashlight }); } }
    if (cmd.pressed & BTN.CROUCH) { p.crouch = !p.crouch; this.emit({ type: 'stance', id: p.id, crouch: p.crouch }); }
    if (cmd.wsel) { const w = WEAPON_ORDER[cmd.wsel - 1]; if (w && p.weapons[w].own && w !== p.weapon) { p.weapon = w; p.reloadT = 0; p.fireCd = 0.35; this.emit({ type: 'weaponSwitch', w }); } }
    const busy = p.task && p.task.kind !== 'sit';
    const firing = !!(cmd.btn & BTN.FIRE) && !busy;
    p.sprint = !!(cmd.btn & BTN.SPRINT) && !p.crouch && !firing && p.fatigue < 95;
    let mx = cmd.mx, mz = cmd.mz, ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
    const surfMul = p.surface === 'snow' ? 0.9 : p.surface === 'road' ? 1 : p.surface === 'water' ? (this.inWater(p.x, p.z) === 'stream' ? 0.55 : 0.85) : 1.05;
    let max = (p.crouch ? P.crouch : p.sprint ? P.sprint : P.walk) * surfMul * (p.fatigue > 80 ? 0.85 : 1) * (p.morale < 15 ? 0.92 : 1);
    if (p.onStair) max *= 0.8;
    if (ml > 0.01 && (mx * Math.sin(p.facing) + mz * Math.cos(p.facing)) / ml < -0.3) max *= 0.72;
    if (p.reloadT > 0) max *= 0.8;
    if (p.task) max = 0;
    for (const s of this.structures) if (s.type === 'tel_tuzak' && Math.hypot(s.x - p.x, s.z - p.z) < 1.2) max *= 0.55;
    const k = 1 - Math.exp(-P.accel * dt);
    p.vx += (mx * max - p.vx) * k; p.vz += (mz * max - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    this.collide(p, P.radius);
    this.vertical(p);
    const ax = (p.x - p.prevX) / dt, az = (p.z - p.prevZ) / dt;
    p.speed = Math.hypot(ax, az);
    p.aimX = cmd.ax; p.aimZ = cmd.az;
    if (!p.task && Math.hypot(cmd.ax - p.x, cmd.az - p.z) > 0.3) p.facing = dampAngle(p.facing, Math.atan2(cmd.ax - p.x, cmd.az - p.z), 16, dt);
    if (p.task && p.task.kind === 'sit') p.facing = dampAngle(p.facing, Math.atan2(p.task.fx - p.x, p.task.fz - p.z), 6, dt);
    p.noise = p.speed < 0.2 ? 0 : p.sprint ? 1 : p.crouch ? 0.15 : 0.45;
    const prevInside = p._lastInside ?? -1;
    if (p.inside !== prevInside) { this.emit({ type: p.inside >= 0 ? 'enterBuilding' : 'exitBuilding', id: p.id, building: p.inside >= 0 ? p.inside : prevInside }); p._lastInside = p.inside; }
    if (p._lastFloor !== p.floor) { if (p._lastFloor !== undefined) this.emit({ type: 'floorChange', id: p.id, floor: p.floor, building: p.inside }); p._lastFloor = p.floor; }
    if (p._lastVeh !== p.inVeh) { if (p.inVeh) this.emit({ type: 'enterHome', vid: p.inVeh }); p._lastVeh = p.inVeh; }
    p.surface = this.surfaceAt(p.x, p.z, p.inside, p.inVeh);
    const stride = p.crouch ? 0.55 : p.sprint ? 1.0 : 0.78;
    p.stepAcc += p.speed * dt;
    if (p.stepAcc >= stride) {
      p.stepAcc -= stride; p.stepSide ^= 1;
      const hd = Math.atan2(ax, az), sd = p.stepSide ? 1 : -1;
      this.emit({ type: 'footstep', id: p.id, x: p.x + Math.cos(hd) * 0.12 * sd, z: p.z - Math.sin(hd) * 0.12 * sd, y: p.y, heading: hd, side: sd, surface: p.surface, loud: p.noise });
    }
    // silah / balta
    const wp = p.weapons[p.weapon];
    p.fireCd -= dt; p.dryCd -= dt;
    if (W.melee) {
      p.spread = 0.02;
      if (p.swingT > 0) { p.swingT -= dt; if (!p.swingHit && p.swingT <= 0.2) { p.swingHit = true; this.meleeHit(p, W); } }
      if ((cmd.pressed & BTN.FIRE) && !busy && p.fireCd <= 0 && p.swingT <= 0) { p.swingT = 0.38; p.swingHit = false; p.fireCd = W.cd * (p.fatigue > 80 ? 1.3 : 1); p.task = null; this.emit({ type: 'swing', id: p.id }); }
      return;
    }
    let base = (p.crouch ? 0.01 : 0.022) * W.spread + 0.03 * Math.min(1, p.speed / 3.3) + (p.warmth < 20 ? 0.02 : 0) + (p.morale < 25 ? 0.012 : 0) + (p.fatigue > 80 ? 0.012 : 0);
    p.spread = Math.max(base, p.spread - 0.13 * dt);
    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) { const take = Math.min(W.mag - wp.mag, p.inv[W.ammo] || 0); wp.mag += take; this.takeItem(p, W.ammo, take); p.reloadT = 0; this.emit({ type: 'reloadEnd', id: p.id }); }
    } else if ((cmd.pressed & BTN.RELOAD) && wp.mag < W.mag && (p.inv[W.ammo] || 0) > 0) this.startReload(p);
    const trig = W.auto ? firing : !!(cmd.pressed & BTN.FIRE) && !busy;
    if (trig && p.reloadT <= 0 && p.fireCd <= 0) {
      p.task = null;
      if (wp.mag > 0) this.playerShoot(p, W, wp);
      else if (p.dryCd <= 0) { p.dryCd = 0.3; this.emit({ type: 'dryFire', id: p.id }); if ((p.inv[W.ammo] || 0) > 0) this.startReload(p); }
    }
  }
  wake(p, text, alarm = false) { p.task = null; this.warp = 0; this.toast(text, 2600); this.emit({ type: 'wake', alarm }); }
  meleeHit(p, W) {
    const fx = Math.sin(p.facing), fz = Math.cos(p.facing); let hits = 0;
    const tryHit = (e) => { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d > W.reach + 0.3 || d < 0.01) return false; const c = (dx * fx + dz * fz) / d; if (c < Math.cos(W.arc)) return false; return this.los(p, e, true) || d < 1.0; };
    const cands = this.zombies.filter(z => z.alive && z.floor === p.floor && tryHit(z)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 2);
    for (const z of cands) {
      const dmg = lerp(W.dmg[0], W.dmg[1], this.rng()) * (p.fatigue > 85 ? 0.75 : 1) * (z.stagger > 0 ? 1.25 : 1), dx = (z.x - p.x), dz = (z.z - p.z), l = Math.hypot(dx, dz) || 1;
      const kill = this.hitZombie(z, dmg, dx / l, dz / l, p, 5.5); hits++;
      this.emit({ type: 'zHit', zid: z.id, x: z.x, z: z.z, dx: dx / l, dz: dz / l, kill, inside: z.inside, y: z.y, melee: true });
    }
    for (const h of this.humans) if (h.alive && h.hostile && !h.hidden && h.floor === p.floor && tryHit(h)) { this.damageHuman(h, 45, p, true); hits++; this.emit({ type: 'humanHit', hid: h.id }); break; }
    p.fatigue = clamp(p.fatigue + W.tire, 0, 100); p.shots++; if (hits) p.hits++;
    this.emit({ type: 'melee', id: p.id, hits });
    this.noiseAt(p.x, p.z, p.floor, 6 * (hits ? 1.4 : 1), 0, p.inside);
  }
  startReload(p) { p.reloadT = WEAPONS[p.weapon].reload; this.emit({ type: 'reloadStart', id: p.id, dur: p.reloadT, w: p.weapon }); }
  playerShoot(p, W, wp) {
    const r = this.rng;
    wp.mag--; p.shots++; p.fireCd = 60 / W.rpm;
    let base = Math.hypot(p.aimX - p.x, p.aimZ - p.z) > 0.6 ? Math.atan2(p.aimX - p.x, p.aimZ - p.z) : p.facing;
    let anyHit = false;
    for (let k = 0; k < W.pellets; k++) {
      const ang = base + (r() + r() + r() - 1.5) * p.spread * 1.4 * (W.pellets > 1 ? 1.6 : 1);
      const b = this.fireBullet(p, ang, W.range, { hitHumans: true, isPlayer: true });
      this.emit({ type: 'shot', id: p.id, ox: b.ox, oz: b.oz, ex: b.ex, ez: b.ez, dx: b.dx, dz: b.dz, kind: b.kind, inside: p.inside, w: p.weapon, pellet: k, y: p.y });
      const dmg = lerp(W.dmg[0], W.dmg[1], r()) * (b.dist < 5 ? 1.25 : 1);
      if (b.kind === 'zombie') { anyHit = true; const kill = this.hitZombie(b.hit, dmg, b.dx, b.dz, p); this.emit({ type: 'zHit', zid: b.hit.id, x: b.ex, z: b.ez, dx: b.dx, dz: b.dz, kill, inside: b.hit.inside, y: b.hit.y }); }
      else if (b.kind === 'human') { anyHit = true; this.damageHuman(b.hit, dmg, p, true); this.emit({ type: 'humanHit', hid: b.hit.id, x: b.ex, z: b.ez, dx: b.dx, dz: b.dz, y: b.hit.y }); }
      else if (b.kind === 'barrel') { b.hit.hp -= dmg; if (b.hit.hp <= 0) this.explode(b.hit); }
    }
    if (anyHit) p.hits++;
    p.spread = Math.min(0.09, p.spread + W.kick);
    this.noiseAt(p.x, p.z, p.floor, CONFIG.zombie.hearShot * W.noise * (1 + 0.25 * this.sun().night), CONFIG.zombie.chaseShot * W.noise, p.inside, p);
  }
  /* ---- ihtiyaçlar: açlık, susuzluk, vücut ısısı, yorgunluk, moral/stres ---- */
  survival(p, dt, sun) {
    const gm = this.gm, temp = this.temperature(), inside = p.inside >= 0, veh = p.vehicle ? this.vehicles.find(v => v.id === p.vehicle) : null, sleeping = p.task && p.task.kind === 'sleep';
    const home = p.inVeh ? this.vehicles.find(v => v.id === p.inVeh) : null, stove = home && home.slots.includes('soba') && home.stove > 0;
    const fire = this.nearFire(p.x, p.z, 4.5), nearFire = !!fire && (fire.kind !== 'stove' || p.inVeh);
    p.food = Math.max(0, p.food - gm * 0.05 * (p.sprint ? 1.5 : 1) * (sleeping ? 0.6 : 1));
    p.water = Math.max(0, p.water - gm * 0.07 * (p.sprint ? 1.6 : 1) * (sleeping ? 0.6 : 1));
    if (sleeping) p.fatigue = Math.max(0, p.fatigue - gm * 0.24 * (p.task.q || 1) * (p.warmth > 40 ? 1 : 0.6));
    else p.fatigue = Math.min(100, p.fatigue + gm * 0.085 * (p.sprint ? 1.7 : 1) * (p.task && p.task.kind === 'sit' ? 0.6 : 1));
    let dw;
    if (nearFire || stove) dw = 0.9; else if (home) dw = 0.2; else if (veh) dw = veh.engine ? 0.4 : 0.15; else if (inside) dw = 0.12;
    else dw = -(0.06 + Math.max(0, -temp - 8) * 0.006 + this.weather.strength * 0.05 + sun.night * 0.04) * (p.scarf ? 0.65 : 1) * (p.sprint ? 0.7 : 1) * (p.surface === 'water' ? 2.5 : 1);
    p.warmth = clamp(p.warmth + dw * dt * (sleeping ? 4 : 1), 0, 100);
    if (p.flashlight && !p.vehicle) { p.battery = Math.max(0, p.battery - dt * 0.1); if (p.battery <= 0) { p.flashlight = false; this.emit({ type: 'flashlight', id: p.id, on: false }); this.toast('FENER PİLİ BİTTİ'); } }
    // moral / stres
    const party = this.partyOf(p.id).filter(h => h.alive && !h.hidden);
    let near = 0; for (const z of this.zombies) if (z.alive && z.state === 'chase' && z.target === p && z.dist < 10) near++;
    p.stress = damp(p.stress, Math.min(1, near / 4), 2, dt);
    let dm = -0.012 - (sun.night > 0.5 && !party.length ? 0.02 : 0) - (p.warmth < 30 ? 0.03 : 0) - (p.food < 20 ? 0.03 : 0) - (p.water < 20 ? 0.03 : 0) - p.stress * 0.15
      + ((nearFire || stove) && party.length ? 0.03 : 0) + (stove ? 0.01 : 0) + party.length * 0.003 + (sleeping && home ? 0.03 : 0);
    if (sleeping) dm = Math.max(dm, 0.01);
    p.morale = clamp(p.morale + dm * gm, 0, 100);
    let drain = 0;
    if (p.bleed > 0) drain += 0.6;
    if (p.food <= 0) drain += 0.15; if (p.water <= 0) drain += 0.25; if (p.warmth <= 0) drain += 0.35; if (p.fatigue >= 100) drain += 0.05;
    if (drain) { p.hp -= drain * dt * (sleeping ? 2 : 1); if (p.hp <= 0 && p.alive) this.killPlayer(p, p.bleed ? 'bleed' : p.warmth <= 0 ? 'cold' : 'hunger'); }
    else if (p.food > 50 && p.water > 50 && p.warmth > 45 && p.hp < CONFIG.player.hp && p.morale > 10) p.hp = Math.min(CONFIG.player.hp, p.hp + dt * (sleeping ? 0.3 : 0.05) * (p.morale > 60 ? 1.4 : 1));
    p.cold = p.warmth < 25 ? 1 - p.warmth / 25 : 0;
  }
  damagePlayer(p, dmg, src, cause = 'zombie') {
    if (!p.alive || p.hidden) return;
    if (p.vehicle) { const v = this.vehicles.find(o => o.id === p.vehicle); if (v) { v.health = Math.max(0, v.health - dmg * 0.35 / this.vehArmor(v)); this.emit({ type: 'vehHit', x: v.x, z: v.z }); } return; }
    if (p.task && p.task.kind === 'sleep') this.wake(p, 'SALDIRI! UYANDIN!', true);
    p.hp = Math.max(0, p.hp - dmg); p.morale = clamp(p.morale - 1.5, 0, 100);
    if (cause === 'zombie' && this.rng() < 0.3) { if (!p.bleed) this.toast('KANAMA! BANDAJ KULLAN'); p.bleed = 1; }
    const dx = p.x - src.x, dz = p.z - src.z, l = Math.hypot(dx, dz) || 1;
    p.vx += dx / l * 2.6; p.vz += dz / l * 2.6; if (p.task && p.task.kind !== 'sleep') p.task = null;
    this.emit({ type: 'playerHurt', id: p.id, dmg, x: src.x, z: src.z, hp: p.hp });
    if (p.hp <= 0) this.killPlayer(p, cause);
  }
  killPlayer(p, cause) {
    if (!p.alive) return;
    p.alive = false; p.hp = 0; p.deathTime = this.time; p.reloadT = 0; p.deathCause = cause; p.task = null; this.warp = 0;
    if (this.dialogue) this.dlg.end();
    this.menu = null;
    this.emit({ type: 'playerDied', id: p.id, cause });
  }
  damageHuman(h, dmg, src, byPlayer = false) {
    if (!h.alive || h.downed || h.hidden) return;
    h.hp -= dmg;
    if (byPlayer && !h.hostile) { this.changeRel(h, -60); if (h.rel <= -40 || h.hp < 50) this.makeHostile(h); }
    if (h.hp <= 0) {
      if (h.party) { h.downed = true; h.hp = 0; h.downT = 0; h.working = null; this.emit({ type: 'allyDown', hid: h.id }); this.toast(`${h.name.toUpperCase()} YARALANDI! [E] İLE KALDIR`, 3500); }
      else this.npcDeath(h);
    } else this.emit({ type: 'humanHurt', hid: h.id });
  }
  npcDeath(h, text) {
    h.alive = false; h.downed = false; this.flags.add(h.story.id + '_dead');
    const s = h.story;
    if (s.drop && !this.flags.has(s.dropFlag)) { this.containers.push({ id: this.containers.length, kind: 'body', x: h.x, z: h.z, fl: h.floor, bid: h.inside, items: { ...s.drop }, searched: false, label: `${h.name.toUpperCase()} · CESET` }); this.flags.add(s.dropFlag); }
    const p = this.players.get('p1');
    if (p && h.party) p.morale = clamp(p.morale - 15, 0, 100);
    else if (p && !h.hostile && h.met) p.morale = clamp(p.morale - 5, 0, 100);
    this.emit({ type: 'npcDied', hid: h.id }); if (text) this.toast(text, 3500);
    if (this.dialogue && this.dialogue.hid === h.id) this.dlg.end();
  }
  /* ---- insanlar: dostlar (işleriyle), NPC'ler, düşmanlar ---- */
  updateHuman(h, dt) {
    h.prevX = h.x; h.prevZ = h.z; h.prevFacing = h.facing;
    if (h.bubbleT > 0) h.bubbleT -= dt;
    if (h.scav) { // erzak araması: süre dolunca otobüse döner
      if (this.clockAcc >= h.scav.until) this.returnScavenger(h);
      h.speedNow = 0; return;
    }
    if (h.leaving > 0) { h.leaving -= dt; if (h.leaving <= 0) { h.hidden = true; h.party = false; } }
    if (!h.alive || h.hidden || h.inVehicle) { h.speedNow = 0; return; }
    if (h.downed) { h.downT += dt; h.speedNow = 0; if (h.downT > 60) this.npcDeath(h, `${h.name.toUpperCase()} HAYATINI KAYBETTİ`); return; }
    const sun = this.sun(), s = h.story, kid = s.child || s.noTarget; h.flashlight = sun.night > 0.5 && (h.party || h.hostile) && !kid;
    h.fireCd -= dt; h.healCd -= dt; h.working = null;
    let tx = null, tz = null, spd = 0, sitHere = false;
    const leader = h.party ? this.players.get(h.leader) : null;
    const home = this.homeVehicle();
    // algı: en yakın tehdit
    h.perT -= dt;
    if (h.perT <= 0) {
      h.perT = 0.25; h.target = null;
      if (h.armed && !kid) {
        const melee = h.armed === 'axe', range = melee ? 6 : h.party ? ALLY_W[h.armed].range : 13;
        let bd = range;
        for (const z of this.zombies) { if (!z.alive || z.floor !== h.floor) continue; const d = Math.hypot(z.x - h.x, z.z - h.z); if (d < bd && this.los(h, z)) { bd = d; h.target = z; } }
        if (h.hostile) for (const p of this.players.values()) { if (!p.alive || p.vehicle || p.floor !== h.floor) continue; const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < 22 && (d < bd + 6) && this.los(h, p)) { bd = d; h.target = p; } }
        if (h.hostile) for (const o of this.humans) { if (!o.party || !o.alive || o.hidden || o.inVehicle || o.story.child || o.story.noTarget || o.floor !== h.floor) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); if (d < bd && this.los(h, o)) { bd = d; h.target = o; } }
        if (h.party && h.job === 'scavenge') h.target = null;
      }
    }
    if (h.target && (!h.target.alive || (h.target.isZombie === undefined && h.target.vehicle) || h.target.hidden)) h.target = null;
    // sıhhiyeci: lideri tedavi
    if (leader && leader.alive && !leader.vehicle && leader.hp < 50 && h.healCd <= 0 && leader.floor === h.floor && !kid) {
      const d = Math.hypot(leader.x - h.x, leader.z - h.z);
      if (d < 1.6) { h.healT += dt; if (h.healT > 1.4) { const v = s.skill === 'medic' ? 35 : 20; leader.hp = Math.min(CONFIG.player.hp, leader.hp + v); leader.bleed = 0; h.healT = 0; h.healCd = s.skill === 'medic' ? 35 : 90; this.emit({ type: 'allyHeal', hid: h.id }); this.toast(`${h.name.toUpperCase()} SENİ TEDAVİ ETTİ · CAN +${v}`); } }
      else if (d < 14 && (s.skill === 'medic' || leader.hp < 30)) { tx = leader.x; tz = leader.z; spd = 4.2; }
    } else h.healT = 0;
    // yaralı dostu kaldırma
    if (tx === null && h.party && !kid) {
      const down = this.humans.find(o => o !== h && o.party && o.downed && o.alive && o.floor === h.floor && Math.hypot(o.x - h.x, o.z - h.z) < 22);
      if (down && !this.zombies.some(z => z.alive && Math.hypot(z.x - down.x, z.z - down.z) < 7)) {
        const d = Math.hypot(down.x - h.x, down.z - h.z);
        if (d < 1.3) { h.reviveT += dt; if (h.reviveT > 3) { down.downed = false; down.hp = 35; h.reviveT = 0; this.emit({ type: 'revived', hid: down.id }); this.toast(`${h.name.toUpperCase()}, ${down.name.toUpperCase()}'İ KALDIRDI`); } }
        else { tx = down.x; tz = down.z; spd = 4.0; }
      } else h.reviveT = 0;
    }
    // çatışma (ateşli silah ya da balta)
    h.crouch = false;
    if (h.target && tx === null) {
      const t = h.target, d = Math.hypot(t.x - h.x, t.z - h.z), ang = Math.atan2(t.x - h.x, t.z - h.z);
      h.facing = dampAngle(h.facing, ang, 10, dt);
      if (h.armed === 'axe') {
        if (d > 1.25) { tx = t.x; tz = t.z; spd = 3.6; }
        if (h.swingT > 0) { h.swingT -= dt; if (h.swingT <= 0.18 && !h.swingDone) { h.swingDone = true; if (d < 1.8) { if (t.isZombie) { const dx = (t.x - h.x) / (d || 1), dz = (t.z - h.z) / (d || 1); const kill = this.hitZombie(t, lerp(38, 58, this.rng()), dx, dz, h, 5); this.emit({ type: 'zHit', zid: t.id, x: t.x, z: t.z, dx, dz, kill, inside: t.inside, y: t.y, quiet: true, melee: true }); } else if (t.isHuman) this.damageHuman(t, 30, h); else this.damagePlayer(t, 14, h, 'gun'); } } }
        else if (d < 1.6 && h.fireCd <= 0) { h.swingT = 0.4; h.swingDone = false; h.fireCd = 0.9 + this.rng() * 0.3; h.atkT = 0.4; this.emit({ type: 'swing', id: h.id, npc: true, x: h.x, z: h.z }); }
        h.atkT = Math.max(0, h.atkT - dt);
      } else {
        const aw = h.party ? ALLY_W[h.armed] : { dmg: h.hostile ? [6, 11] : [16, 24], cd: h.hostile ? 0.8 : 0.55, burst: 2, pause: 1.0, spread: h.hostile ? 0.09 : 0.07, range: 22 };
        h.crouch = h.party && d > 4;
        if (h.fireCd <= 0 && Math.abs(angDiff(h.facing, ang)) < 0.25) {
          const a2 = h.facing + (this.rng() - 0.5) * 2 * aw.spread, pel = h.armed === 'shotgun' ? 5 : 1;
          for (let q = 0; q < pel; q++) {
            const b = this.fireBullet(h, a2 + (pel > 1 ? (this.rng() - 0.5) * 0.25 : 0), aw.range + 4, { hitHumans: true, isPlayer: false, hitNpc: h.hostile, hitPlayers: h.hostile });
            this.emit({ type: 'shot', id: h.id, ox: b.ox, oz: b.oz, ex: b.ex, ez: b.ez, dx: b.dx, dz: b.dz, kind: b.kind, inside: h.inside, w: h.armed, y: h.y, npc: true, pellet: q });
            const dmg = lerp(aw.dmg[0], aw.dmg[1], this.rng()) / (pel > 1 ? 3 : 1);
            if (b.kind === 'zombie') { const kill = this.hitZombie(b.hit, dmg, b.dx, b.dz, h); this.emit({ type: 'zHit', zid: b.hit.id, x: b.ex, z: b.ez, dx: b.dx, dz: b.dz, kill, inside: b.hit.inside, y: b.hit.y, quiet: true }); }
            else if (b.kind === 'player') this.damagePlayer(b.hit, dmg, h, 'gun');
            else if (b.kind === 'human') this.damageHuman(b.hit, dmg, h);
            else if (b.kind === 'barrel') { b.hit.hp -= dmg; if (b.hit.hp <= 0) this.explode(b.hit); }
          }
          h.burst++; h.fireCd = h.burst >= aw.burst ? (h.burst = 0, aw.cd + aw.pause) : aw.cd;
          this.noiseAt(h.x, h.z, h.floor, 30, 10, h.inside, leader || null);
        }
        if (h.hostile && d > 14 && d < 30) { tx = t.x; tz = t.z; spd = 2.4; }
      }
    }
    // işler: takip / bekle / nöbet / dinlen / tamir
    if (tx === null && !h.target) {
      if (leader) {
        if (leader.vehicle) { const v = this.vehicles.find(o => o.id === leader.vehicle); if (v && h.job === 'follow') { tx = v.x; tz = v.z; spd = 5; } }
        if (tx === null) switch (h.job) {
          case 'wait': if (h.waitPos) { tx = h.waitPos.x; tz = h.waitPos.z; spd = 2.4; } break;
          case 'guard': {
            if (!home) { h.job = 'follow'; break; }
            const idx = this.partyOf(leader.id).filter(o => o.job === 'guard').indexOf(h), g = GUARD_POSTS[Math.max(0, idx) % GUARD_POSTS.length], q = this.vWorld(home, g[0] * home.spec.len / 10.4, g[1]);
            tx = q.x; tz = q.z; spd = 3; break;
          }
          case 'rest': {
            let f = null;
            if (home && home.slots && home.slots.includes('soba') && home.stove > 0) { const i = home.slots.indexOf('soba'), q = this.vWorld(home, this.slotPos(home, i)[0] + 0.9 * (h.id.length % 2 ? 1 : -1), 0); f = { x: q.x, z: q.z, stove: true }; }
            if (!f) { let bd = 30; for (const fr of this.fireList()) { if (fr.kind === 'stove') continue; const d = Math.hypot(fr.x - (home ? home.x : leader.x), fr.z - (home ? home.z : leader.z)); if (d < bd) { bd = d; f = fr; } } }
            if (f) {
              const ring = this.humans.filter(o => o.party && o.job === 'rest' && o.alive && !o.hidden), k = Math.max(0, ring.indexOf(h)), a = k / Math.max(3, ring.length + 1) * TAU + 0.6, R = f.stove ? 0.05 : 1.65;
              tx = f.x + Math.sin(a) * R; tz = f.z + Math.cos(a) * R; spd = 2.6;
              if (Math.hypot(tx - h.x, tz - h.z) < 0.8) { sitHere = true; h.sitFace = Math.atan2(f.x - h.x, f.z - h.z); if (s.held === 'book' || s.skill === 'teacher') h.working = 'read'; if (s.skill === 'music') h.working = 'music'; }
            } else { h.job = 'follow'; }
            break;
          }
          case 'repair': {
            let best = null, bw = 99;
            for (const v of this.vehicles) { if (v.driver || v.health >= 100) continue; const d = Math.hypot(v.x - (home ? home.x : h.x), v.z - (home ? home.z : h.z)); if (d < 45 && d < bw) { bw = d; best = v; } }
            if (best) {
              const q = this.vWorld(best, best.spec.len * 0.3, best.spec.wid / 2 + 0.55); tx = q.x; tz = q.z; spd = 3;
              if (Math.hypot(q.x - h.x, q.z - h.z) < 0.9) { h.working = 'weld'; h.sitFace = Math.atan2(best.x - h.x, best.z - h.z); best.health = Math.min(100, best.health + this.gm * 0.25); if ((this.tick + h.id.length) % 30 === 0) this.emit({ type: 'npcWeld', x: (q.x + best.x) / 2, z: (q.z + best.z) / 2 }); }
            } else if (home) { const q = this.vWorld(home, 0, home.spec.wid / 2 + 1.2); tx = q.x; tz = q.z; spd = 2.4; if (Math.hypot(tx - h.x, tz - h.z) < 0.9) sitHere = true; }
            break;
          }
          default: {
            const list = this.partyOf(leader.id).filter(o => o.alive && !o.hidden && o.job === 'follow'), idx = list.indexOf(h), o = FORMATION[Math.max(0, idx) % FORMATION.length];
            const fx = Math.sin(leader.facing), fz = Math.cos(leader.facing), rx = Math.cos(leader.facing), rz = -Math.sin(leader.facing);
            tx = leader.x + rx * o[0] + fx * o[1]; tz = leader.z + rz * o[0] + fz * o[1];
            const dl = Math.hypot(leader.x - h.x, leader.z - h.z);
            if (leader.floor !== h.floor || leader.inside !== h.inside) { tx = leader.x; tz = leader.z; }
            // ev-araca kapıdan gir / çık (duvarların içinden geçilmez)
            const hv = leader.inVeh || h.inVeh;
            if (hv && leader.inVeh !== h.inVeh) {
              const v = this.vehicles.find(o => o.id === hv), H = v.spec.home, dx0 = (H.door[0] + H.door[1]) / 2, outP = this.vWorld(v, dx0, v.spec.wid / 2 + 0.9), inP = this.vWorld(v, dx0, v.spec.wid / 2 - 0.55);
              const goingIn = leader.inVeh === hv, l = this.vLocal(v, h.x, h.z), atDoor = Math.abs(l.x - dx0) < 0.5 && Math.abs(l.z) > v.spec.wid / 2 - 0.9;
              const q = goingIn ? (atDoor || h.inVeh ? inP : outP) : (atDoor ? outP : inP); tx = q.x; tz = q.z; spd = 3;
            } else if (hv && leader.inVeh === h.inVeh) { // ikisi de içeride: koridor boyunca yer al, otur
              const v = this.vehicles.find(o => o.id === hv), H = v.spec.home, k = ((Math.max(0, idx) * 0.37 + 0.15) % 1), q = this.vWorld(v, lerp(-H.hx + 0.7, H.hx - 1.8, k), 0);
              tx = q.x; tz = q.z; spd = 2; if (Math.hypot(q.x - h.x, q.z - h.z) < 0.6) { sitHere = true; h.sitFace = h.facing; }
            }
            spd = dl > 7 ? 4.8 : dl > 3.2 ? 3.2 : 2.2;
            if (leader.task && leader.task.kind === 'sit' && Math.hypot(leader.task.fx - h.x, leader.task.fz - h.z) < 8) { const a = (idx + 1) / (list.length + 1) * TAU + 1.2; tx = leader.task.fx + Math.sin(a) * 1.6; tz = leader.task.fz + Math.cos(a) * 1.6; spd = 2.2; if (Math.hypot(tx - h.x, tz - h.z) < 0.8) { sitHere = true; h.sitFace = Math.atan2(leader.task.fx - h.x, leader.task.fz - h.z); } }
            if (leader.task && leader.task.kind === 'sleep') { tx = h.x; tz = h.z; spd = 0; sitHere = true; }
            if (dl > 48 && leader.floor === 0 && !leader.inVeh) { h.x = h.prevX = leader.x - fx * 2.5 + rx * o[0]; h.z = h.prevZ = leader.z - fz * 2.5 + rz * o[0]; h.floor = 0; h.y = 0; this.collide(h, 0.33); }
          }
        }
      } else if (h.hunt) { const p = this.players.get('p1'); if (p) { tx = p.x; tz = p.z; spd = 2.8; if (Math.hypot(p.x - h.x, p.z - h.z) < 3) { tx = null; h.facing = dampAngle(h.facing, Math.atan2(p.x - h.x, p.z - h.z), 5, dt); } } }
      else if (h.leaving > 0) { tx = h.x + Math.sin(h.facing) * 5; tz = h.z + Math.cos(h.facing) * 5; spd = 3; }
      else if (!h.hostile) { tx = h.home.x; tz = h.home.z; spd = 2.2; if (Math.hypot(tx - h.x, tz - h.z) < 0.7 && h.home.sit) sitHere = true; }
    }
    let mx = 0, mz = 0;
    if (tx !== null) {
      const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
      const tgt = { x: tx, z: tz, floor: leader && h.job === 'follow' ? leader.floor : h.floor };
      if (d > 0.45) {
        if ((h.inVeh || leader && leader.inVeh) || (tgt.floor === h.floor && (d < 2.5 || this.los(h, tgt, true)))) { [mx, mz] = this.steer(h, dx / d, dz / d, 0.7); }
        else if (leader && this.nav.ready && this.nav.dirAt(h.x, h.z, h.floor, this._nd)) { mx = this._nd.x; mz = this._nd.z; }
        else { [mx, mz] = this.steer(h, dx / d, dz / d); }
        if (d < 1.6) spd *= Math.max(0.3, d / 1.6);
      } else spd = 0;
    }
    h.sit = (sitHere || (!h.party && !h.hostile && h.home.sit && !h.target && spd === 0)) && !h.target;
    if (h.sit) spd = 0;
    if (h.crouch) spd *= 0.2;
    const k = 1 - Math.exp(-8 * dt);
    h.vx += (mx * spd - h.vx) * k; h.vz += (mz * spd - h.vz) * k;
    h.x += h.vx * dt; h.z += h.vz * dt;
    for (const st of this.structures) if (st.type === 'tel_tuzak' && Math.hypot(st.x - h.x, st.z - h.z) < 1.2) { h.x -= h.vx * dt * 0.4; h.z -= h.vz * dt * 0.4; }
    this.collide(h, 0.33); this.vertical(h);
    h.speedNow = Math.hypot(h.x - h.prevX, h.z - h.prevZ) / dt;
    if (!h.target) {
      const pl = this.players.get('p1');
      if (h.sit && h.sitFace !== undefined && (h.party || sitHere)) h.facing = dampAngle(h.facing, h.sitFace, 4, dt);
      else if ((h.talkFace || (!h.party && pl && Math.hypot(pl.x - h.x, pl.z - h.z) < 4 && pl.floor === h.floor)) && pl) h.facing = dampAngle(h.facing, Math.atan2(pl.x - h.x, pl.z - h.z), 5, dt);
      else if (h.speedNow > 0.3) h.facing = dampAngle(h.facing, Math.atan2(h.vx, h.vz), 8, dt);
      else if (h.job === 'guard' && home) h.facing = dampAngle(h.facing, Math.atan2(h.x - home.x, h.z - home.z), 2, dt);
      else if (!h.party && !h.hostile && Math.hypot(h.home.x - h.x, h.home.z - h.z) < 0.8) h.facing = dampAngle(h.facing, h.home.face, 2, dt);
    }
    if ((this.tick + h.id.length) % 12 === 0) h.surface = this.surfaceAt(h.x, h.z, h.inside, h.inVeh);
  }
  returnScavenger(h) {
    const p = this.players.get('p1'), home = this.homeVehicle(), r = this.rng;
    h.scav = null; h.hidden = false; h.job = 'rest';
    const q = home ? this.vWorld(home, 0, home.spec.wid / 2 + 1.6) : { x: p.x + 2, z: p.z + 2 };
    h.x = h.prevX = q.x; h.z = h.prevZ = q.z; h.floor = 0; h.y = 0; h.inside = -1; this.collide(h, 0.33);
    const roll = r(), armedBonus = h.armed && h.armed !== 'axe' ? 0.5 : 1;
    if (roll < 0.04 * armedBonus * (h.story.skill === 'scavenger' ? 0.5 : 1)) { this.npcDeath(h, `${h.name.toUpperCase()} ERZAK ARAMASINDAN DÖNMEDİ...`); h.hidden = true; return; }
    const tables = ['house', 'shop', 'garage', 'car', 'general'], got = {};
    const rolls = 2 + Math.floor(r() * 3) + (h.story.skill === 'scavenger' ? 2 : 0);
    for (let i = 0; i < rolls; i++) { const it = rollLoot(tables[Math.floor(r() * tables.length)], r, 1); for (const [id, n] of Object.entries(it)) got[id] = (got[id] || 0) + n; }
    if (h.story.id === 'avci') got.cig_et = (got.cig_et || 0) + 2;
    const cab = home && home.slots && home.slots.includes('dolap');
    for (const [id, n] of Object.entries(got)) { if (cab) home.stash[id] = (home.stash[id] || 0) + n; else this.giveItem(p, id, n); }
    let hurt = '';
    if (roll < 0.16) { h.hp = 35; hurt = ' · YARALI DÖNDÜ'; }
    this.toast(`${h.name.toUpperCase()} DÖNDÜ${hurt} · ${Object.entries(got).map(([id, n]) => `${n} ${ITEMS[id].n}`).join(', ')}${cab ? ' → ERZAK DOLABI' : ''}`, 5200);
    this.emit({ type: 'scavReturn', hid: h.id, items: got, cab });
  }
  /* insanlar arası kişisel mesafe (yönlendirme + sert sınır) — iç içe geçme yok */
  separateAgents() {
    const list = [];
    for (const p of this.players.values()) if (p.alive && !p.vehicle && !p.hidden) list.push([p, CONFIG.player.radius, true]);
    for (const h of this.humans) if (h.alive && !h.hidden && !h.inVehicle) list.push([h, 0.33, false]);
    const S = CONFIG.sep;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, ra, pa] = list[i], [b, rb, pb] = list[j]; if ((a.floor || 0) !== (b.floor || 0)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, soft = S.human; if (d2 > soft * soft || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, hard = Math.max(S.hard, ra + rb);
      let push = d < hard ? (hard - d) : (soft - d) * 0.08;
      const wa = pa ? 0.15 : (a.sit ? 0.2 : 0.5), wb = pb ? 0.15 : (b.sit ? 0.2 : 0.5), tw = wa + wb || 1;
      a.x -= nx * push * wa / tw; a.z -= nz * push * wa / tw; b.x += nx * push * wb / tw; b.z += nz * push * wb / tw;
    }
  }
  /* ---- zombi AI ---- */
  startChase(z, t, scream) {
    if (!z.alive || !t) return;
    const was = z.state === 'chase';
    z.state = 'chase'; z.lostT = 0; z.target = t; z.lastX = t.x; z.lastZ = t.z;
    if (!was && scream) {
      this.emit({ type: 'zAlert', zid: z.id, x: z.x, z: z.z });
      for (const o of this.zombies) { if (o === z || !o.alive || o.state === 'chase' || o.floor !== z.floor) continue; if ((o.x - z.x) ** 2 + (o.z - z.z) ** 2 < 81) { o.state = 'chase'; o.target = t; o.lostT = 0; o.lastX = t.x; o.lastZ = t.z; } }
    }
  }
  pickTarget(z) {
    let best = null, bd = 42;
    for (const p of this.players.values()) { if (!p.alive || p.hidden) continue; const d = Math.hypot(p.x - z.x, p.z - z.z); if (d < bd) { bd = d; best = p; } }
    for (const h of this.humans) {
      if (!h.alive || h.hidden || h.inVehicle || h.downed && !h.party || h.story.child || h.story.noTarget || h.scav) continue;
      if (!h.party && !h.hostile) { let near = false; for (const p of this.players.values()) if (p.alive && !p.hidden && Math.hypot(p.x - h.x, p.z - h.z) < 30) { near = true; break; } if (!near) continue; }
      const d = Math.hypot(h.x - z.x, h.z - z.z) + (h.party ? 0 : 4); if (d < bd) { bd = d; best = h; }
    }
    return best;
  }
  perceive(z, sun) {
    const Z = CONFIG.zombie;
    z.inside = this.buildingAt(z.x, z.z);
    if (z.state !== 'chase' || !z.target || !z.target.alive || z.target.hidden) { const t = this.pickTarget(z); if (z.state === 'chase' && !t) { z.state = 'idle'; z.timer = 2; } if (z.state !== 'chase') z.target = t; }
    const t = z.target; if (!t) return;
    const tf = t.vehicle ? 0 : (t.floor || 0), d = Math.hypot(t.x - z.x, t.z - z.z); z.dist = d;
    const tt = { x: t.x, z: t.z, floor: tf };
    z.los = d < 36 && z.floor === tf && this.los(z, tt);
    z.path = z.los && this.los(z, tt, true);
    if (z.state === 'chase') {
      if (!t.alive) { z.state = 'investigate'; z.tx = t.x; z.tz = t.z; return; }
      if (z.los || d < 7) { z.lastX = t.x; z.lastZ = t.z; z.lostT = 0; }
      else { z.lostT += 0.2; if (z.lostT > 6 && d > 14) { z.state = 'investigate'; z.tx = z.lastX; z.tz = z.lastZ; } }
      return;
    }
    if (t.hidden || t.vehicle && Math.abs((this.vehicles.find(v => v.id === t.vehicle) || {}).speed || 0) > 6) return;
    let notice = false;
    const crouch = t.crouch ? 0.55 : 1, sleeping = t.task && t.task.kind === 'sleep' ? 0.4 : 1, inHome = t.inVeh ? 0.6 : 1;
    if (sun.dayF > 0.35 && z.los && d < Z.sightDay * crouch * sleeping * inHome * (0.6 + 0.4 * sun.dayF)) notice = true;
    if (t.flashlight && z.los && d < Z.sightNight * (1 + 0.25 * sun.night)) {
      const fx = Math.sin(t.facing), fz = Math.cos(t.facing), ux = (z.x - t.x) / (d || 1), uz = (z.z - t.z) / (d || 1);
      if (ux * fx + uz * fz > Math.cos(CONFIG.flash.angle * 1.1)) notice = true;
    }
    if (t.vehicle) { const v = this.vehicles.find(o => o.id === t.vehicle); if (v && v.lights && sun.night > 0.4 && d < 24 && z.los) notice = true; }
    const feel = Z.feel * crouch * sleeping * (t.flashlight ? 1.15 : 1) * (1 + 0.3 * sun.night);
    if (d < feel && (z.los || d < 1.4)) notice = true;
    if (notice) { this.startChase(z, t, true); return; }
    if (t.noise > 0 && d < t.noise * Z.hearStep * (1 + 0.25 * sun.night) && z.state !== 'investigate') { z.state = 'investigate'; z.tx = t.x + (this.rng() - 0.5) * 3; z.tz = t.z + (this.rng() - 0.5) * 3; z.timer = 0; }
  }
  updateZombies(dt) {
    const Z = CONFIG.zombie, r = this.rng, zs = this.zombies, sun = this.sun();
    const zn = this.zn, zc = this.zc, half = this.map.bounds + 4, H = this.zHead; H.fill(-1);
    if (this.zNext.length < zs.length) this.zNext = new Int32Array(zs.length * 2);
    for (let i = 0; i < zs.length; i++) { const z = zs[i]; if (!z.alive) continue; const ci = clamp(Math.floor((z.x + half) / zc), 0, zn - 1), cj = clamp(Math.floor((z.z + half) / zc), 0, zn - 1), c = cj * zn + ci; this.zNext[i] = H[c]; H[c] = i; z._ci = ci; z._cj = cj; }
    const spdMul = 1 + 0.15 * sun.night;
    let chasing = 0;
    const p1 = this.players.get('p1'), traps = this.structures.filter(s => s.type === 'tel_tuzak'), walls = this.structures.filter(s => s.col);
    for (let i = zs.length - 1; i >= 0; i--) {
      const z = zs[i];
      z.prevX = z.x; z.prevZ = z.z; z.prevFacing = z.facing;
      if (!z.alive) { z.deadT += dt; z.speedNow = 0; if (z.deadT > Z.corpseLife) zs.splice(i, 1); continue; }
      const dp = p1 ? Math.hypot(p1.x - z.x, p1.z - z.z) : 0;
      const far = dp > 60 && z.state !== 'chase'; if (far && ((this.tick + z.id) & 3)) continue;
      const ldt = far ? dt * 4 : dt;
      z.percT -= ldt; if (z.percT <= 0) { z.percT = 0.2; this.perceive(z, sun); }
      z.stagger = Math.max(0, z.stagger - ldt); z.atkCd -= ldt;
      const t = z.target, tf = t ? (t.vehicle ? 0 : (t.floor || 0)) : 0, d = t ? Math.hypot(t.x - z.x, t.z - z.z) : 999;
      let dx = 0, dz = 0, spd = 0;
      const toward = (x, zz) => { const vx = x - z.x, vz = zz - z.z, l = Math.hypot(vx, vz); if (l > 0.001) { dx = vx / l; dz = vz / l; } return l; };
      const navTo = () => { if (this.nav.ready && this.nav.dirAt(z.x, z.z, z.floor, this._nd)) { dx = this._nd.x; dz = this._nd.z; return true; } return false; };
      let direct = false;
      switch (z.state) {
        case 'idle': z.timer -= ldt; if (z.timer <= 0) {
          for (let k = 0; k < 6; k++) { const a = r() * TAU, rr = 2 + r() * 6, tx = z.x + Math.sin(a) * rr, tz = z.z + Math.cos(a) * rr; if (!this.nav.blockedAt(tx, tz, z.floor)) { z.tx = tx; z.tz = tz; break; } }
          z.state = 'wander'; z.timer = 0; } break;
        case 'wander': { z.timer += ldt; const l = toward(z.tx, z.tz); spd = z.wanderSpeed; direct = true; if (l < 0.6 || z.timer > 12) { z.state = 'idle'; z.timer = 1.5 + r() * 5; } break; }
        case 'investigate': { z.timer += ldt; const l = toward(z.tx, z.tz); spd = z.chaseSpeed * 0.62 * spdMul; direct = true;
          if (l > 2 && z.timer > 0.6 && z.speedNow < 0.4) { navTo(); direct = false; }
          if (l < 1.2 || z.timer > 20) { z.state = 'idle'; z.timer = 2 + r() * 3; } break; }
        case 'chase': {
          chasing++;
          if (!t) { z.state = 'idle'; break; }
          const isPlayerSide = t.id === 'p1' || (t.party && p1 && t.floor === p1.floor);
          if ((z.path && z.floor === tf) || d < 1.6) { toward(t.x, t.z); direct = d > 1.6; }
          else if (!(isPlayerSide && navTo())) { toward(z.lastX, z.lastZ); direct = true; }
          spd = t.alive ? (d < Z.attackRange - 0.15 && z.floor === tf ? 0 : z.chaseSpeed * spdMul) : 0.4;
          break;
        }
      }
      if (direct && spd > 0 && (dx || dz)) [dx, dz] = this.steer(z, dx, dz, 0.9);
      if (z.surface === 'snow') spd *= 0.92; else if (z.surface === 'water') spd *= 0.6;
      if (z.stagger > 0) spd = 0;
      if (z.atkT > 0) spd *= 0.25;
      for (const s of traps) if (Math.hypot(s.x - z.x, s.z - z.z) < 1.2) { spd *= 0.35; z.hp -= 6 * ldt; s.hp -= 4 * ldt; if (z.hp <= 0) { z.alive = false; z.state = 'dead'; z.deadT = 0; this.emit({ type: 'zHit', zid: z.id, x: z.x, z: z.z, dx: 0, dz: 0, kill: true, inside: -1, quiet: true }); } }
      if (!z.alive) continue;
      let sx = 0, sz = 0;
      for (let cj = z._cj - 1; cj <= z._cj + 1; cj++) for (let ci = z._ci - 1; ci <= z._ci + 1; ci++) {
        if (ci < 0 || cj < 0 || ci >= zn || cj >= zn) continue;
        for (let j = H[cj * zn + ci]; j !== -1; j = this.zNext[j]) {
          if (j === i) continue; const o = zs[j]; if (!o || o.floor !== z.floor) continue; const ox = z.x - o.x, oz = z.z - o.z, l2 = ox * ox + oz * oz;
          if (l2 < 0.56 && l2 > 1e-6) { const l = Math.sqrt(l2), f = (0.75 - l) / 0.75; sx += ox / l * f; sz += oz / l * f; }
        }
      }
      const k = 1 - Math.exp(-6 * ldt);
      z.vx += (dx * spd + sx * 1.8 - z.vx) * k; z.vz += (dz * spd + sz * 1.8 - z.vz) * k;
      z.x += z.vx * ldt; z.z += z.vz * ldt;
      this.collide(z, Z.radius); this.vertical(z);
      // oyuncu ve insanlarla sert çarpışma (iç içe geçme yok)
      for (const p of this.players.values()) { if (!p.alive || p.vehicle || p.floor !== z.floor) continue; const ox = z.x - p.x, oz = z.z - p.z, l = Math.hypot(ox, oz), m = Z.radius + CONFIG.player.radius; if (l < m && l > 1e-4) { z.x = p.x + ox / l * m; z.z = p.z + oz / l * m; } }
      if (dp < 30) for (const h of this.humans) { if (!h.alive || h.hidden || h.inVehicle || h.floor !== z.floor) continue; const ox = z.x - h.x, oz = z.z - h.z, l2 = ox * ox + oz * oz, m = Z.radius + 0.33; if (l2 < m * m && l2 > 1e-8) { const l = Math.sqrt(l2), pen = m - l; z.x += ox / l * pen * 0.6; z.z += oz / l * pen * 0.6; h.x -= ox / l * pen * 0.4; h.z -= oz / l * pen * 0.4; } }
      z.speedNow = Math.hypot(z.x - z.prevX, z.z - z.prevZ) / ldt;
      if (z.state === 'chase' && t && d < 3) z.facing = dampAngle(z.facing, Math.atan2(t.x - z.x, t.z - z.z), 10, ldt);
      else if (z.speedNow > 0.1) z.facing = dampAngle(z.facing, Math.atan2(z.vx, z.vz), 6, ldt);
      if ((this.tick + z.id) % 15 === 0) z.surface = this.surfaceAt(z.x, z.z, z.inside, z.inVeh);
      // takıldıysa önündeki barikatı / duvarı döver
      if ((z.state === 'chase' || z.state === 'investigate') && spd > 0.5 && z.speedNow < 0.35) z.stuckT += ldt; else z.stuckT = 0;
      if (z.stuckT > 0.8 && walls.length) {
        let w = null, wd = 1.3; for (const s of walls) { const dd = Math.hypot(s.x - z.x, s.z - z.z) - Math.max(RECIPES[s.type].size[0], RECIPES[s.type].size[1]) / 2; if (dd < wd) { wd = dd; w = s; } }
        if (w && z.atkCd <= 0 && z.atkT <= 0) { z.atkT = 0.001; z.hitDone = false; z.wallT = w; this.emit({ type: 'zSwing', zid: z.id, x: z.x, z: z.z }); }
      }
      // saldırı
      if (z.atkT > 0 && z.wallT) {
        z.atkT += ldt / 0.55; z.facing = dampAngle(z.facing, Math.atan2(z.wallT.x - z.x, z.wallT.z - z.z), 8, ldt);
        if (!z.hitDone && z.atkT >= 0.55) { z.hitDone = true; z.wallT.hp -= 9 * (1 + 0.2 * sun.night); this.emit({ type: 'structHit', x: z.wallT.x, z: z.wallT.z, metal: z.wallT.type === 'metal_duvar' }); if (z.wallT.hp <= 0) this.removeStructure(z.wallT, false); }
        if (z.atkT >= 1) { z.atkT = 0; z.atkCd = Z.attackCd * (0.8 + r() * 0.4); z.wallT = null; }
      } else if (z.state === 'chase' && t && t.alive && z.floor === tf) {
        const reach = Z.attackRange + (t.vehicle ? 1.2 : 0);
        if (z.atkT > 0) {
          z.atkT += ldt / 0.55;
          if (!z.hitDone && z.atkT >= 0.55) { z.hitDone = true; if (d < reach + 0.5) { const dmg = Math.round(lerp(Z.attackDmg[0], Z.attackDmg[1], r()) * (1 + 0.2 * sun.night)); if (t.isHuman) this.damageHuman(t, dmg, z); else this.damagePlayer(t, dmg, z); } }
          if (z.atkT >= 1) { z.atkT = 0; z.atkCd = Z.attackCd * (0.8 + r() * 0.4); }
        } else if (d < reach + 0.1 && z.atkCd <= 0 && z.stagger <= 0) { z.atkT = 0.001; z.hitDone = false; this.emit({ type: 'zSwing', zid: z.id, x: z.x, z: z.z }); }
      } else z.atkT = 0;
    }
    this.chasing = chasing;
    // sürüyü canlı tut (gece daha kalabalık)
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 12;
      const alive = zs.filter(z => z.alive).length, target = CONFIG.zombies * (0.75 + 0.4 * sun.night);
      const players = [...this.players.values()].filter(p => p.alive);
      if (alive < target && players.length && !this.cine) {
        const out = this.map.zombieSpawns.filter(s => !s.inside && players.every(p => Math.hypot(p.x - s.x, p.z - s.z) > 40));
        for (let n = 0; n < 4 && out.length; n++) { const s = out[Math.floor(r() * out.length)]; const nz = this.spawnZombie(s.x, s.z); const p = players[0]; nz.state = 'investigate'; nz.tx = p.x + (r() - 0.5) * 20; nz.tz = p.z + (r() - 0.5) * 20; }
      }
    }
  }
  snapshot() { // ağ senkronu (co-op) için hafif durum
    return { t: this.tick, clock: this.clock(), w: [this.weather.angle, this.weather.strength], flags: [...this.flags],
      p: [...this.players.values()].map(p => [p.id, +p.x.toFixed(2), +p.z.toFixed(2), +p.y.toFixed(2), +p.facing.toFixed(2), p.hp | 0, p.weapon, p.vehicle, p.task ? p.task.kind : 0]),
      h: this.humans.map(h => [h.id, +h.x.toFixed(2), +h.z.toFixed(2), h.floor, h.alive ? 1 : 0, h.party ? 1 : 0, h.rel, h.job]),
      v: this.vehicles.map(v => [v.id, +v.x.toFixed(2), +v.z.toFixed(2), +v.rot.toFixed(2), v.fuel | 0, v.health | 0, v.armor, v.slots]),
      s: this.structures.map(s => [s.id, s.type, +s.x.toFixed(2), +s.z.toFixed(2), +s.rot.toFixed(2), s.hp | 0]),
      z: this.zombies.map(z => [z.id, +z.x.toFixed(2), +z.z.toFixed(2), z.floor, z.alive ? 1 : 0, z.state[0]]) };
  }
}

/* ===================== 7. OTURUM (offline / online) ===================== */
class LocalSession {
  constructor(state, playerId) { this.state = state; this.playerId = playerId; this.cmd = null; this.pressedAcc = 0; this.wsel = 0; }
  sendCommand(cmd) { this.cmd = cmd; this.pressedAcc |= cmd.pressed; if (cmd.wsel) this.wsel = cmd.wsel; }
  action(a) { this.state.handleAction(this.playerId, a); }
  step(dt) {
    if (this.cmd) { this.state.applyCommand(this.playerId, { ...this.cmd, pressed: this.pressedAcc, wsel: this.wsel }); this.pressedAcc = 0; this.wsel = 0; }
    this.state.step(dt);
  }
}
// class NetworkSession { /* WebSocket: sendCommand/action → sunucu; step → sunucu anlık görüntüsünü uygula + istemci tahmini */ }
/* ===================== 5b. GÖREV HEDEFLERİ (harita, mini harita ve işaretçiler için) ===================== */
// Her görev adımı için "nereye gitmeliyim?" — eşya gerekiyorsa önce eşyanın yeri, sonra görevi veren kişi.
const STEP_AT = {
  hayri_cured: { need: 'antibiyotik', b: 'hastane' }, nermin_wood: { need: 'odun', n: 2 }, nermin_hope: { need: 'resim', b: 'okul' },
  kogus_temiz: { b: 'hastane', f: 2, lbl: 'Koğuş 3 · Poliklinik 3. kat' }, nadide_fed: { npc: 'nine', food: true },
  nine_done: { need: 'kalp_ilaci', b: 'eczane' }, radio_fixed: { need: 'telsiz_parcasi', b: 'karakol', f: 1 }, can_done: { need: 'saz_teli', b: 'market' },
  fadime_wood: { need: 'odun', n: 3 }, esra_done: { need: 'mama', b: 'eczane' }, ece_done: { needAny: ['ilk_yardim', 'bandaj'], b: 'hastane' },
  sabri_done: { flag: 'sabri_barricade', b: 'h5', lbl: 'Sabri\'nin kapısına ahşap barikat kur [B]' },
  riza_light: { flag: 'light_built', spot: 'riza', lbl: 'Rıza\'nın kampına aydınlatma direği kur [B]' },
  kemal_food: { food: true }, kids_food: { food: true }, deniz_boya: { need: 'boya', b: 'okul', f: 1 }, murat_list: { need: 'yolcu_listesi' },
  yusuf_key: {}, met_yusuf: {},
};
const SPOT_LBL = { tolga: 'karantina noktası, sağlık çadırının yanı', yusuf: 'HAT 7 otobüs durağı (Gül Apartmanı önü)', cemil: 'güneydoğudaki eski benzinlik kampı', bekir: 'güneybatı ormanındaki avcı kampı',
  riza: 'poliklinik yolundaki ateş varili', ismail: 'Gül Apartmanı arkasındaki ateş', orhan: 'kuzeybatıdaki radyo kulesi', ece: 'kuzeydoğudaki helikopter enkazı' };
const FOODS = ['konserve', 'kraker', 'cikolata', 'recel', 'pismis_et', 'haslama', 'sicak_corba', 'tarhana'];
Object.assign(GameState.prototype, {
  locOf(o) { return { x: o.x, z: o.z, floor: o.floor || o.fl || 0, bid: o.inside !== undefined ? o.inside : o.bid !== undefined ? o.bid : -1 }; },
  bLoc(key, f = 0) { const b = this.map.buildings[this.map.bIndex[key]]; return b ? { x: b.x, z: b.z, floor: f, bid: b.id, name: b.name } : null; },
  itemLoc(p, id) { // aranmamış kaplarda ya da yerde bekleyen eşya (en yakını)
    let best = null, bd = 1e9;
    for (const c of this.containers) { if (c.searched || !(c.items[id] > 0)) continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } }
    if (!best) return null; const b = best.bid >= 0 ? this.map.buildings[best.bid] : null;
    return { x: best.x, z: best.z, floor: best.fl || 0, bid: best.bid, name: b ? `${b.name} · ${(best.fl || 0) + 1}. KAT · ${best.label}` : best.label };
  },
  giverLoc(h) { if (!h || !h.alive || (h.hidden && !h.scav)) return null; if (h.scav) return null; return { x: h.x, z: h.z, floor: h.floor, bid: h.inside, name: h.name }; },
  questStep(p, h) { const q = h.story.quest; if (!q) return -1; return q.steps.findIndex(([f]) => !this.dlg.flagOk(p, f)); },
  questTarget(p, h) {
    const q = h.story.quest; if (!q || !h.alive) return null;
    const i = this.questStep(p, h); if (i < 0) return null;
    const [flag, text] = q.steps[i], spec = STEP_AT[flag] || {}, giver = this.giverLoc(h);
    let loc = null, hint = text;
    if (i === 0 && !h.met) loc = giver;
    else if (flag.startsWith('item:')) { const id = flag.slice(5); loc = this.itemLoc(p, id) || (spec.b ? this.bLoc(spec.b, spec.f || 0) : null) || giver; }
    else if (spec.need || spec.needAny) {
      const ids = spec.needAny || [spec.need], have = ids.some(id => (p.inv[id] || 0) >= (spec.n || 1));
      if (have) loc = giver;
      else if (spec.need === 'odun') { let bt = null, bd = 1e9; for (const t of this.trees) if (t.wood > 0) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; bt = t; } } loc = bt ? { x: bt.x, z: bt.z, floor: 0, bid: -1, name: 'AĞAÇ · BALTAYLA ODUN KES' } : giver; hint = `${spec.n} odun topla (ağaçları baltayla kes) ve ${h.name}'a götür.`; }
      else { for (const id of ids) { loc = this.itemLoc(p, id); if (loc) break; } if (!loc && spec.b) loc = this.bLoc(spec.b, spec.f || 0); if (!loc) loc = giver; if (loc !== giver) hint = `${ids.map(id => ITEMS[id].n).join(' ya da ')} bul (${loc.name}) → ${h.name}'a götür.`; }
    }
    else if (spec.food) { const have = FOODS.some(id => p.inv[id] > 0); loc = have ? (spec.npc ? this.giverLoc(this.byStory(spec.npc)) : giver) : this.bLoc('market'); if (!have) hint = 'Önce yiyecek bul (Kardeşler Market, evler, araçlar) — sonra götür.'; }
    else if (spec.flag) loc = this.flags.has(spec.flag) ? giver : spec.b ? this.bLoc(spec.b, spec.f || 0) : spec.spot ? { ...this.map.spots[spec.spot], floor: 0, bid: -1 } : giver;
    else if (spec.npc) loc = this.giverLoc(this.byStory(spec.npc));
    else if (spec.b) loc = this.bLoc(spec.b, spec.f || 0);
    else loc = giver;
    if (!loc) return null;
    if (spec.lbl && !(loc === giver)) hint = spec.lbl + ' — ' + text;
    return { ...loc, title: q.title, text: hint, step: i, total: q.steps.length, hid: h.id, giverName: h.name };
  },
  questList(p) { // aktif, söylenti, tamamlanmış
    const out = [];
    for (const h of this.humans) {
      const s = h.story, q = s.quest; if (!q || s.hidden) continue;
      const i = this.questStep(p, h), done = i < 0;
      if (!h.met) { if (!h.alive) continue; const L = s.loc || {}; const where = L.spot ? SPOT_LBL[L.spot] || 'kasabada bir yerde' : (this.map.buildings[this.map.bIndex[L.b]] || {}).name + (L.f ? ` · ${L.f + 1}. kat` : ''); out.push({ kind: 'rumor', h, title: q.title, where, loc: this.giverLoc(h) }); continue; }
      out.push({ kind: done ? 'done' : !h.alive ? 'failed' : 'active', h, title: q.title, step: i, target: done ? null : this.questTarget(p, h) });
    }
    return out;
  },
});

