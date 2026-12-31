/* Küp Dünya — sandık, zırh, yay, tarım, tekne ve olta */
(function (KD) {
  'use strict';
  const G = KD.Game, W = KD.World, P = G.P, IN = G.IN, A = G.api;
  const BL = W.BL, IT = W.IT, DEF = W.DEF, ITEMS = W.ITEMS, SOLID = W.SOLID, CS = W.CS, H = W.H;
  const EYE = 1.62, CHEST = 104, WHEAT = [105, 106, 107, 108];
  const $ = (id) => document.getElementById(id);
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const msg = (t) => KD.UI.flashMsg(t);
  const survival = () => P.mode !== 'creative';
  const held = () => { const s = P.inv[P.sel]; return s ? s.id : 0; };
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  // ---------- Tarifler ----------
  const R = (name, out, inp) => G.RECIPES.push({ name: name, out: out, inp: inp, table: true });
  R('Sandık', [CHEST, 1], [[BL.PLANKS, 8]]);
  R('Çapa', [IT.HOE, 1], [[BL.PLANKS, 2], [IT.STICK, 2]]);
  R('Ekmek (buğdaydan)', [IT.BREAD, 1], [[IT.WHEAT, 3]]);
  R('Un (buğdaydan)', [IT.FLOUR, 1], [[IT.WHEAT, 1]]);
  R('Yay', [IT.BOW, 1], [[IT.STICK, 3], [IT.LEATHER, 1]]);
  R('Ok (6 adet)', [IT.ARROW, 6], [[IT.STICK, 1], [BL.COBBLE, 1]]);
  R('Tekne', [IT.BOAT, 1], [[BL.PLANKS, 5]]);
  R('Olta', [IT.ROD, 1], [[IT.STICK, 3], [IT.LEATHER, 1]]);
  for (const [base, mat, label] of [[IT.ARMOR_IRON, IT.IRON_INGOT, 'Demir'], [IT.ARMOR_DIA, IT.DIAMOND, 'Elmas']])
    [['Kask', 5], ['Göğüslük', 8], ['Pantolon', 7], ['Bot', 4]].forEach((p, i) => R(label + ' ' + p[0], [base + i, 1], [[mat, p[1]]]));

  // ---------- Durum ----------
  const chests = new Map();          // "x,y,z" -> 27 yuvalık dizi
  const armor = [0, 0, 0, 0];
  const boats = [], arrows = [];
  let riding = null, rideSpeed = 0, line = null, bowCool = 0, growT = 0, growQ = [], armorShown = '';

  // ---------- Sandık ----------
  function chest(k) {
    let c = chests.get(k);
    if (!c) { c = new Array(27).fill(null); chests.set(k, c); }
    return c;
  }
  function chestChanged(k) { if (KD.onChest) KD.onChest(k, chest(k)); }
  function chestRemote(k, list) {
    if (typeof k !== 'string' || !Array.isArray(list)) return;
    const c = chest(k);
    for (let i = 0; i < 27; i++) {
      const s = list[i];
      c[i] = s && (DEF[s.id] || ITEMS[s.id]) && s.n > 0 ? { id: s.id, n: Math.min(64, s.n | 0) } : null;
    }
    if (KD.UI.chestRefresh) KD.UI.chestRefresh(k);
  }

  // ---------- Zırh ----------
  const slotOf = (id) => id >= IT.ARMOR_IRON && id < IT.ARMOR_IRON + 8 ? (id - IT.ARMOR_IRON) % 4 : -1;
  function defense() {
    let n = 0;
    for (let i = 0; i < 4; i++) if (armor[i]) n += (armor[i] >= IT.ARMOR_DIA ? [3, 8, 6, 3] : [2, 6, 5, 2])[i];
    return n;
  }
  function absorb(d, cause) {
    if (cause === 'düşme' || cause === 'açlık' || cause === 'boğulma') return d;
    return Math.max(d > 0 ? 0.5 : 0, d * (1 - defense() * 0.04));
  }
  const tiers = () => armor.map(id => !id ? 0 : (id >= IT.ARMOR_DIA ? 2 : 1)).join('');

  // ---------- Tekne ----------
  function boatMesh() {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a30 }), dark = new THREE.MeshLambertMaterial({ color: 0x5e3a1e });
    const box = (w, h, d, m, x, y, z, ry) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry || 0; g.add(b); };
    box(0.95, 0.08, 1.6, dark, 0, -0.14, 0.05);
    for (const s of [-1, 1]) {
      box(0.09, 0.34, 1.6, wood, s * 0.52, 0.03, 0.05);
      box(0.09, 0.34, 0.74, wood, s * 0.27, 0.03, -1.03, s * -0.76);   // sivri burun
      box(0.05, 0.05, 1.0, dark, s * 0.78, 0.14, 0.1, s * 0.35);       // kürek
      box(0.2, 0.03, 0.34, wood, s * 0.95, 0.1, 0.58, s * 0.35);
    }
    box(1.1, 0.34, 0.09, wood, 0, 0.03, 0.85);
    box(0.95, 0.06, 0.22, wood, 0, 0.06, 0.35);
    return g;
  }
  function addBoat(x, y, z, yaw) {
    const mesh = boatMesh();
    mesh.position.set(x, y, z); mesh.rotation.y = yaw;
    A.scene().add(mesh);
    boats.push({ x: x, y: y, z: z, yaw: yaw, mesh: mesh });
  }
  function lookedBoat() {
    const d = G.lookDir();
    for (let t = 0.3; t < 4.5; t += 0.2) {
      const x = P.x + d[0] * t, y = P.y + EYE + d[1] * t, z = P.z + d[2] * t;
      const b = boats.find(o => Math.hypot(o.x - x, o.z - z) < 0.95 && Math.abs(o.y - y) < 0.55);
      if (b) return b;
    }
    return null;
  }
  function waterAhead() {
    const d = G.lookDir();
    for (let t = 0.3; t < 9; t += 0.2) {
      const x = Math.floor(P.x + d[0] * t), y = Math.floor(P.y + EYE + d[1] * t), z = Math.floor(P.z + d[2] * t);
      const id = W.blockAt(x, y, z);
      if (id === BL.WATER) return [x + 0.5, y + 0.88, z + 0.5];
      if (id !== BL.AIR) return null;
    }
    return null;
  }
  function dismount() {
    const b = riding;
    riding = null;
    if (!b) return;
    // yakında karaya çık
    for (let r = 1; r <= 3; r++) for (let k = 0; k < 8; k++) {
      const x = Math.floor(b.x + Math.round(Math.cos(k * Math.PI / 4)) * r), z = Math.floor(b.z + Math.round(Math.sin(k * Math.PI / 4)) * r);
      for (let y = Math.floor(b.y) + 2; y >= Math.floor(b.y) - 1; y--) {
        if (SOLID[W.blockAt(x, y, z)] && !SOLID[W.blockAt(x, y + 1, z)] && !SOLID[W.blockAt(x, y + 2, z)] && W.blockAt(x, y + 1, z) !== BL.WATER) {
          P.x = x + 0.5; P.y = y + 1.02; P.z = z + 0.5; P.peak = P.y; IN.jump = false; return;
        }
      }
    }
    P.y = b.y + 0.2; P.vy = 5; P.peak = P.y;
  }
  // teknedeyken hareketi tekne üstlenir
  function drive(dt) {
    if (!riding) return false;
    const b = riding;
    if (IN.jump || IN.sneak) { dismount(); return false; }
    rideSpeed += ((IN.mz > 0 ? IN.mz * 8 : IN.mz * 3) - rideSpeed) * Math.min(1, dt * 1.6);
    b.yaw += Math.atan2(Math.sin(P.yaw - b.yaw), Math.cos(P.yaw - b.yaw)) * Math.min(1, dt * 3);
    const nx = b.x - Math.sin(b.yaw) * rideSpeed * dt, nz = b.z - Math.cos(b.yaw) * rideSpeed * dt;
    const free = (x, z) => [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(o =>
      W.blockAt(Math.floor(x + o[0]), Math.floor(b.y - 0.4), Math.floor(z + o[1])) === BL.WATER && !SOLID[W.blockAt(Math.floor(x + o[0]), Math.floor(b.y + 0.3), Math.floor(z + o[1]))]);
    if (free(nx, nz)) { b.x = nx; b.z = nz; } else rideSpeed *= 0.2;
    b.mesh.position.set(b.x, b.y + Math.sin(performance.now() / 420) * 0.025, b.z);
    b.mesh.rotation.y = b.yaw;
    P.x = b.x; P.z = b.z; P.y = b.y - 0.62; P.vx = P.vy = P.vz = 0; P.onGround = false; P.peak = P.y; P.air = 10;
    return true;
  }

  // ---------- Olta ----------
  function reel(catchIt) {
    if (!line) return;
    if (catchIt && line.bite > 0) {
      const r = Math.random();
      const got = r < 0.8 ? [IT.RAW_FISH, 1] : (r < 0.93 ? [IT.LEATHER, 1] : (r < 0.98 ? [IT.IRON_INGOT, 2] : [IT.DIAMOND, 1]));
      G.addItem(got[0], got[1]);
      KD.Audio.play('pop');
      msg('Yakaladın: ' + W.itemName(got[0]));
    } else msg('Olta geri çekildi');
    A.scene().remove(line.bob); A.scene().remove(line.wire);
    line.wire.geometry.dispose();
    line = null;
  }
  function cast(at) {
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe03a30 }));
    bob.position.set(at[0], at[1], at[2]);
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xe8e8e8 }));
    wire.frustumCulled = false;
    A.scene().add(bob); A.scene().add(wire);
    line = { bob: bob, wire: wire, at: at, wait: 3 + Math.random() * 6, bite: 0, t: 0 };
    KD.Audio.play('splash');
    msg('Olta suda, balığı bekle');
  }

  // ---------- Ok ----------
  let arrowGeo = null, arrowMat = null;
  function shoot() {
    if (bowCool > 0) return;
    if (survival()) {
      if (G.countOf(IT.ARROW) < 1) { msg('Okun yok'); return; }
      A.removeItems(IT.ARROW, 1);
    }
    bowCool = 0.55;
    if (!arrowGeo) { arrowGeo = new THREE.BoxGeometry(0.05, 0.05, 0.75); arrowMat = new THREE.MeshLambertMaterial({ color: 0xc8a870 }); }
    const d = G.lookDir(), mesh = new THREE.Mesh(arrowGeo, arrowMat);
    const x = P.x + d[0] * 0.6, y = P.y + EYE - 0.1 + d[1] * 0.6, z = P.z + d[2] * 0.6;
    mesh.position.set(x, y, z);
    A.scene().add(mesh);
    arrows.push({ mesh: mesh, vx: d[0] * 30, vy: d[1] * 30 + 0.8, vz: d[2] * 30, life: 4, stuck: false });
    KD.Audio.play('attack');
  }
  function updateArrows(dt) {
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i], q = a.mesh.position;
      a.life -= dt;
      let gone = a.life <= 0;
      if (!a.stuck && !gone) {
        a.vy -= 14 * dt;
        const steps = 6;
        for (let s = 0; s < steps && !a.stuck && !gone; s++) {
          q.x += a.vx * dt / steps; q.y += a.vy * dt / steps; q.z += a.vz * dt / steps;
          const m = A.mobs.find(o => !o.dead && Math.abs(q.x - o.x) < o.w / 2 + 0.15 && Math.abs(q.z - o.z) < o.w / 2 + 0.15 && q.y > o.y && q.y < o.y + o.h + 0.1);
          if (m) { A.hitMob(m, 6, q.x - a.vx, q.z - a.vz); gone = true; }
          else if (SOLID[W.blockAt(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z))]) a.stuck = true;
        }
        a.mesh.lookAt(q.x + a.vx, q.y + a.vy, q.z + a.vz);
      }
      if (gone) { A.scene().remove(a.mesh); arrows.splice(i, 1); }
    }
  }

  // ---------- Çok oyunculu ----------
  function presence() { return { a: tiers(), bt: riding ? 1 : 0 }; }
  function peer(o, d) {
    const a = typeof d.a === 'string' && /^[012]{4}$/.test(d.a) ? d.a : '0000';
    if (o.armor !== a) { o.armor = a; KD.Models.armor(o.group, a.split('').map(Number)); }
    if (d.bt && !o.boat) { o.boat = boatMesh(); o.boat.position.y = 0.82; o.group.add(o.boat); }
    else if (!d.bt && o.boat) { o.group.remove(o.boat); o.boat = null; }
  }
  // iskeletler ok düşürür
  function killed(m) { if (m.type === 'skeleton' && survival()) A.spawnItem(IT.ARROW, rand(1, 3), m.x, m.y + 0.5, m.z); }

  // ---------- Kullanma, kırma, vurma ----------
  function use(target, targetMob) {
    const id = held();
    if (line) { if (id === IT.ROD) { reel(true); return true; } reel(false); }
    if (riding) { if (id !== IT.BOW && id !== IT.ROD) return false; }
    else if (!targetMob) {
      const b = lookedBoat();
      if (b) { riding = b; rideSpeed = 0; P.fly = false; msg('Teknedesin · İnmek için Zıpla'); return true; }
    }
    if (target && !targetMob && target.id === CHEST && !IN.sneak) { KD.UI.openChest(key(target.x, target.y, target.z)); KD.Audio.play('door'); return true; }
    if (id === IT.BOW) { shoot(); return true; }
    if (targetMob) return false;
    const slot = slotOf(id);
    if (slot >= 0) {
      const old = armor[slot];
      armor[slot] = id;
      P.inv[P.sel] = old ? { id: old, n: 1 } : null;
      KD.Audio.play('place', 'metal');
      msg(W.itemName(id) + ' giyildi · Koruma %' + defense() * 4);
      return true;
    }
    if (id === IT.ROD) { const at = waterAhead(); if (at) cast(at); else msg('Oltayı suya doğru at'); return true; }
    if (id === IT.BOAT) {
      const at = waterAhead();
      if (!at) { msg('Tekneyi suya bırak'); return true; }
      addBoat(at[0], at[1], at[2], P.yaw);
      A.consumeSel(1); KD.Audio.play('splash');
      return true;
    }
    if (!target) return false;
    const above = W.blockAt(target.x, target.y + 1, target.z);
    if (id === IT.HOE) {
      if ((target.id === BL.GRASS || target.id === BL.DIRT || target.id === BL.PATH) && above === BL.AIR) { W.setBlock(target.x, target.y, target.z, BL.FARM); KD.Audio.play('place', 'dirt'); }
      else msg('Çapayı çim ya da toprağa kullan');
      return true;
    }
    if (id === IT.SEEDS) {
      if (target.id === BL.FARM && above === BL.AIR) { W.setBlock(target.x, target.y + 1, target.z, WHEAT[0]); A.consumeSel(1); KD.Audio.play('place', 'grass'); }
      else msg('Tohumu çapalanmış tarlaya ek');
      return true;
    }
    return false;
  }
  function attack() {
    if (riding) return false;
    const b = lookedBoat();
    if (!b) return false;
    A.scene().remove(b.mesh);
    boats.splice(boats.indexOf(b), 1);
    if (survival()) G.addItem(IT.BOAT, 1);
    KD.Audio.play('break', 'wood');
    return true;
  }
  function broke(x, y, z, id) {
    const stage = WHEAT.indexOf(id);
    if (id === CHEST) {
      const k = key(x, y, z), c = chests.get(k);
      if (c) { for (const s of c) if (s) A.spawnItem(s.id, s.n, x + 0.5, y + 0.5, z + 0.5); c.fill(null); chestChanged(k); }
    }
    if (stage >= 0 && survival()) {
      if (stage === 3) A.spawnItem(IT.WHEAT, 1, x + 0.5, y + 0.3, z + 0.5);
      A.spawnItem(IT.SEEDS, stage === 3 ? rand(1, 3) : 1, x + 0.5, y + 0.3, z + 0.5);
    }
    if (id === BL.GRASS && survival() && Math.random() < 0.18) A.spawnItem(IT.SEEDS, 1, x + 0.5, y + 0.8, z + 0.5);
    if (WHEAT.includes(W.blockAt(x, y + 1, z))) { const top = W.blockAt(x, y + 1, z); W.setBlock(x, y + 1, z, BL.AIR); broke(x, y + 1, z, top); }
  }
  // ekinler: her seferinde bir chunk taranır
  function grow(dt) {
    if ((growT -= dt) > 0) return;
    growT = 0.25;
    if (!growQ.length) {
      for (const ch of W.chunks.values()) if (Math.abs(ch.cx * CS + 8 - P.x) < 48 && Math.abs(ch.cz * CS + 8 - P.z) < 48) growQ.push(ch.key);
      growT = 6;
      return;
    }
    const ch = W.chunks.get(growQ.pop());
    if (!ch) return;
    const d = ch.data, todo = [];
    for (let i = 0; i < d.length; i++) if (d[i] >= 105 && d[i] < 108 && Math.random() < 0.5) todo.push(i);
    for (const i of todo) W.setBlock(ch.cx * CS + i % CS, Math.floor(i / (CS * CS)), ch.cz * CS + Math.floor(i / CS) % CS, d[i] + 1);
  }

  // ---------- Döngü ve kayıt ----------
  function update(dt) {
    bowCool -= dt;
    updateArrows(dt);
    grow(dt);
    if (P.dead && riding) riding = null;
    if (line) {
      if (held() !== IT.ROD || Math.hypot(line.at[0] - P.x, line.at[2] - P.z) > 14) reel(false);
      else {
        line.t += dt;
        if (line.bite > 0) { line.bite -= dt; if (line.bite <= 0) { line.wait = 3 + Math.random() * 6; msg('Balık kaçtı'); } }
        else if ((line.wait -= dt) <= 0) { line.bite = 1.8; KD.Audio.play('splash'); msg('Balık vurdu! Çabuk çek'); }
        const y = line.at[1] + (line.bite > 0 ? -0.18 + Math.sin(line.t * 24) * 0.07 : Math.sin(line.t * 3) * 0.03);
        line.bob.position.y = y;
        const d = G.lookDir(), p = line.wire.geometry.attributes.position;
        p.setXYZ(0, P.x + d[0] * 0.8 + Math.cos(P.yaw) * 0.25, P.y + EYE - 0.25 + d[1] * 0.8, P.z + d[2] * 0.8 - Math.sin(P.yaw) * 0.25);
        p.setXYZ(1, line.at[0], y, line.at[2]);
        p.needsUpdate = true;
      }
    }
    const self = A.self();
    if (self) {
      const t = tiers();
      if (self.userData.armorKey !== t) { self.userData.armorKey = t; KD.Models.armor(self, t.split('').map(Number)); }
    }
    const def = defense();
    $('armor-lbl').textContent = def && survival() ? 'Zırh %' + def * 4 : '';
  }
  function clear() {
    for (const b of boats) A.scene().remove(b.mesh);
    for (const a of arrows) A.scene().remove(a.mesh);
    boats.length = 0; arrows.length = 0;
    if (line) reel(false);
    riding = null; chests.clear(); armor.fill(0); growQ = [];
  }
  function load(data) {
    if (!data) return;
    for (const k in data.chests || {}) chestRemote(k, data.chests[k]);
    for (const b of data.boats || []) addBoat(b[0], b[1], b[2], b[3]);
    (data.armor || []).forEach((id, i) => { if (i < 4 && slotOf(id) === i) armor[i] = id; });
  }
  function save() {
    const c = {};
    chests.forEach((v, k) => { if (v.some(Boolean)) c[k] = v; });
    return { chests: c, boats: boats.map(b => [b.x, b.y, b.z, b.yaw]), armor: armor.slice() };
  }

  KD.Extras = {
    chest: chest, chestChanged: chestChanged, chestRemote: chestRemote, armor: armor, slotOf: slotOf,
    absorb: absorb, drive: drive, use: use, attack: attack, broke: broke, update: update, clear: clear, load: load, save: save,
    killed: killed, presence: presence, peer: peer,
    riding: function () { return !!riding; }
  };
})(window.KD || (window.KD = {}));
