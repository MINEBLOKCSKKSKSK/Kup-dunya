/* Küp Dünya — çok oyunculu: ortak dünya (db), anlık oyuncu konumu ve sohbet (room), arkadaş listesi */
(function (KD) {
  'use strict';
  const G = KD.Game, W = KD.World, P = G.P;
  const $ = (id) => document.getElementById(id);
  const FRIENDS_KEY = 'kupdunya.friends';

  let room = null, db = null, myId = null, ready = null;
  let active = false, name = 'Oyuncu', friends = {}, offs = [], sendT = 0, listT = 0;
  const others = new Map();     // peer -> {group, target, name, by}
  const pending = new Map();    // chunk -> {idx: id}
  const sent = new Map();       // chunk -> {idx: id}, henüz onaylanmamış yazımlar
  let flushTimer = null, writing = false, joinedAt = 0;

  // Yetenekler yalnızca yayınlanan sayfada vardır; yoksa null döner
  function connect() {
    if (!ready) {
      ready = (async () => {
        if (!window.claude || !window.claude.use) return false;
        const [r, d, u] = await Promise.all([window.claude.use('room'), window.claude.use('db'), window.claude.use('user')]);
        room = r; db = d;
        if (u) { try { myId = await u.id(); } catch (e) { myId = null; } }
        return !!(room && db);
      })().catch(() => false);
    }
    return ready;
  }

  // ---------- Arkadaşlar ----------
  function friendsDoc() { return db && myId ? db.doc('data/users/' + myId + '/friends') : null; }
  async function loadFriends() {
    try { friends = JSON.parse(localStorage.getItem(FRIENDS_KEY) || '{}'); } catch (e) { friends = {}; }
    const doc = friendsDoc();
    if (!doc) return;
    try {
      const snap = await doc.get();
      if (snap.exists) friends = Object.assign({}, snap.data().f || {});
    } catch (e) { /* yerel listeyle devam */ }
  }
  function saveFriends() {
    try { localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends)); } catch (e) { /* yok say */ }
    const doc = friendsDoc();
    if (doc) doc.set({ f: friends }).catch(() => chatLine('', 'Arkadaş listesi buluta kaydedilemedi.'));
  }
  function toggleFriend(by, nm) {
    if (!by) return;
    if (friends[by]) delete friends[by]; else friends[by] = nm;
    saveFriends();
    renderPlayers();
  }

  function renderPlayers() {
    const list = $('player-list');
    if (!list) return;
    list.textContent = '';
    const row = (label, sub, by, nm) => {
      const el = document.createElement('div');
      el.className = 'world';
      const info = document.createElement('div');
      info.className = 'winfo';
      const b = document.createElement('b'); b.textContent = label;
      const s = document.createElement('span'); s.className = 'muted'; s.textContent = sub;
      info.append(b, s);
      el.append(info);
      if (by) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = friends[by] ? 'Arkadaşlıktan çıkar' : 'Arkadaş ekle';
        btn.onclick = () => toggleFriend(by, nm);
        el.append(btn);
      }
      list.append(el);
    };
    row(name + ' (sen)', 'Çevrimiçi', null);
    const online = new Set();
    for (const o of others.values()) {
      if (o.by) online.add(o.by);
      row((friends[o.by] ? '★ ' : '') + o.name, 'Çevrimiçi', o.by, o.name);
    }
    for (const by in friends) if (!online.has(by)) row('★ ' + friends[by], 'Çevrimdışı arkadaş', by, friends[by]);
  }

  // ---------- Sohbet ----------
  function chatLine(who, text) {
    const log = $('chat-log');
    const line = document.createElement('div');
    if (who) { const b = document.createElement('b'); b.textContent = who + ': '; line.append(b); }
    line.append(document.createTextNode(text));
    log.append(line);
    while (log.children.length > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    $('chat').classList.add('fresh');
    clearTimeout(chatLine.t);
    chatLine.t = setTimeout(() => $('chat').classList.remove('fresh'), 8000);
  }
  function send(text) {
    text = String(text).trim().slice(0, 200);
    if (!text || !active) return;
    room.emit('chat', { n: name, t: text }).catch(() => chatLine('', 'Mesaj gönderilemedi. Yazma izni için oyun seninle "katkıda bulunan" olarak paylaşılmalı.'));
  }

  // ---------- Diğer oyuncular ----------
  function nameTag(text) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 48;
    const g = cv.getContext('2d');
    g.font = 'bold 26px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(250, g.measureText(text).width + 20);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(128 - w / 2, 6, w, 36);
    g.fillStyle = '#fff';
    g.fillText(text, 128, 25, 240);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true }));
    sp.scale.set(1.9, 0.36, 1);
    sp.position.y = 2.15;
    return sp;
  }
  function makeAvatar(text, hue) {
    const g = KD.Models.make('player', [], new THREE.Color().setHSL(hue, 0.65, 0.45).getHex());
    g.add(nameTag(text));
    return g;
  }
  function removeAvatar(peer) {
    const o = others.get(peer);
    if (!o) return;
    
    G.scene().remove(o.group);
    o.group.traverse((m) => { if (m.geometry && m.type === 'Mesh') m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } });
    others.delete(peer);
  }

  const num = (v) => typeof v === 'number' && isFinite(v);
  const same = (a, b) => a.toLocaleLowerCase('tr') === b.toLocaleLowerCase('tr');
  function makeNameUnique() {
    const used = [];
    for (const p of room.peers()) if (!p.sameTab && p.presence && p.presence.n) used.push(String(p.presence.n));
    const base = name.slice(0, 13);
    let i = 2;
    while (used.some((u) => same(u, base + ' ' + i))) i++;
    name = base + ' ' + i;
    chatLine('', 'Bu ad kullanılıyor. Yeni adın: ' + name);
    renderPlayers();
  }
  function onPeers() {
    const seen = new Set();
    for (const peer of room.peers()) {
      if (peer.sameTab || peer.kind !== 'viewer') continue;
      const d = peer.presence;
      if (!d || !num(d.x) || !num(d.y) || !num(d.z)) continue;
      seen.add(peer.peer);
      const nm = String(d.n || 'Oyuncu').slice(0, 16);
      if (same(nm, name) && num(d.j) && d.j < joinedAt) makeNameUnique();
      let o = others.get(peer.peer);
      if (o && o.name !== nm) { removeAvatar(peer.peer); o = null; }
      if (!o) {
        let h = 0;
        for (const ch of peer.peer) h = (h * 31 + ch.charCodeAt(0)) % 360;
        o = { group: makeAvatar(nm, h / 360), name: nm, by: peer.by, t: null, phase: 0 };
        o.group.position.set(d.x, d.y, d.z);
        G.scene().add(o.group);
        others.set(peer.peer, o);
        chatLine('', nm + ' dünyaya katıldı.');
        renderPlayers();
      }
      o.t = { x: d.x, y: d.y, z: d.z, yaw: num(d.r) ? d.r : 0 };
      KD.Extras.peer(o, d);
    }
    for (const [id, o] of others) if (!seen.has(id)) { chatLine('', o.name + ' ayrıldı.'); removeAvatar(id); renderPlayers(); }
  }

  // ---------- Ortak dünya ----------
  const docId = (key) => 'c_' + key.replace(',', '_');

  function onLocalEdit(key, idx, id) {
    if (!pending.has(key)) pending.set(key, {});
    pending.get(key)[idx] = id;
    if (!flushTimer) flushTimer = setTimeout(flush, 350);
    room.emit('blk', { k: key, i: idx, b: id }).catch(() => {});
  }

  // sandık içeriği ortak kayda yazılır
  const chestPending = new Map();
  function onChestEdit(k, list) {
    clearTimeout(chestPending.get(k));
    const copy = list.map(s => s ? { id: s.id, n: s.n } : null);
    chestPending.set(k, setTimeout(() => {
      chestPending.delete(k);
      db.doc('mpchests/' + k.replace(/,/g, '_')).set({ k: k, s: copy }).catch(() => chatLine('', 'Sandık paylaşılamadı.'));
    }, 300));
  }

  // yapı komutları: blok blok yayınlamak yerine ortak dünya kaydına yazılır
  function onBulkEdit(edits) {
    for (const [key, idx, id] of edits) {
      if (!pending.has(key)) pending.set(key, {});
      pending.get(key)[idx] = id;
    }
    if (!flushTimer) flushTimer = setTimeout(flush, 100);
  }

  async function flush() {
    flushTimer = null;
    if (writing || !db) return;
    writing = true;
    for (const [key, m] of Array.from(pending)) {
      pending.delete(key);
      sent.set(key, m);
      const ref = db.doc('mpblocks/' + docId(key));
      try {
        const snap = await ref.get();
        if (snap.exists) await ref.update({ m: m });
        else await ref.set({ k: key, m: m });
      } catch (e) {
        chatLine('', 'Değişiklik paylaşılamadı: ' + (e && e.code === 'quota_exceeded' ? 'kayıt alanı doldu.' : 'bağlantı ya da yazma izni yok.'));
      }
      sent.delete(key);
    }
    writing = false;
    if (pending.size && !flushTimer) flushTimer = setTimeout(flush, 350);
  }

  function validEdit(key, idx, id) {
    return typeof key === 'string' && /^-?\d+,-?\d+$/.test(key) && Number.isInteger(idx) && idx >= 256 && idx < 256 * W.H &&
      Number.isInteger(id) && id >= 0 && !!W.DEF[id];
  }
  function applyRemote(key, idx, id) {
    const mine = pending.get(key) || sent.get(key);
    if (mine && idx in mine) return;
    if (validEdit(key, idx, id)) W.applyEdit(key, idx, id);
  }

  async function worldInfo() {
    const ref = db.doc('mp/world');
    let snap = await ref.get();
    if (!snap.exists) {
      const seed = String(Math.floor(Math.random() * 2147483647));
      try { await ref.set({ seed: seed }); } catch (e) { /* izin yoksa aşağıda okunur */ }
      snap = await ref.get();
    }
    if (!snap.exists) throw new Error('Ortak dünya henüz kurulmamış ve kurma iznin yok.');
    return { seed: String(snap.data().seed) };
  }

  // Dünya yüklendikten sonra çağrılır
  async function join(nick) {
    name = nick;
    joinedAt = Date.now();
    active = true;
    $('chat').hidden = false;
    $('chat-log').textContent = '';
    await loadFriends();
    if (!active) return;
    KD.onEdit = onLocalEdit;
    KD.onBulk = onBulkEdit;
    offs.push(db.collection('mpblocks').onSnapshot((q) => {
      for (const doc of q.docs) {
        const d = doc.data() || {};
        for (const i in d.m || {}) applyRemote(d.k, +i, d.m[i]);
      }
    }, () => chatLine('', 'Ortak dünya bağlantısı koptu.')));
    offs.push(room.on('blk', (m) => {
      if (m.sameTab || !m.data) return;
      const f = m.data.fw;
      if (Array.isArray(f) && f.length === 4 && f.every(num)) { if (Math.hypot(f[0] - P.x, f[2] - P.z) < 120) KD.Nature.launch(f[0], f[1], f[2], f[3]); }
      else applyRemote(m.data.k, m.data.i, m.data.b);
    }));
    KD.onChest = onChestEdit;
    offs.push(db.collection('mpchests').onSnapshot((q) => {
      for (const doc of q.docs) { const d = doc.data() || {}; if (!chestPending.has(d.k)) KD.Extras.chestRemote(d.k, d.s); }
    }, () => {}));
    offs.push(room.on('chat', (m) => {
      if (!m.data) return;
      chatLine(String(m.data.n || 'Oyuncu').slice(0, 16), String(m.data.t || '').slice(0, 200));
    }, () => chatLine('', 'Oyun odasına bağlanılamadı.')));
    offs.push(room.onPeers(onPeers));
    chatLine('', 'Ortak dünyaya hoş geldin, ' + name + (document.body.classList.contains('touch') ? '. Sohbet düğmesiyle yazabilirsin.' : '. Sohbet için T tuşu.'));
    renderPlayers();
  }

  function leave() {
    if (!active) return;
    active = false;
    KD.onEdit = null;
    KD.onBulk = null;
    KD.onChest = null;
    if (flushTimer) clearTimeout(flushTimer);
    flush();
    for (const off of offs) off();
    offs = [];
    for (const id of Array.from(others.keys())) removeAvatar(id);
    room.presence({ x: null, y: null, z: null }).catch(() => {});
    $('chat').hidden = true;
  }

  function tick(dt) {
    if (!active) return;
    sendT += dt;
    if (sendT > 0.1) {
      sendT = 0;
      const r = (v) => Math.round(v * 100) / 100;
      room.presence(Object.assign({ n: name, j: joinedAt, x: r(P.x), y: r(P.y), z: r(P.z), r: r(P.yaw) }, KD.Extras.presence())).catch(() => {});
    }
    const k = Math.min(1, dt * 10);
    for (const o of others.values()) {
      if (!o.t) continue;
      const g = o.group, dx = o.t.x - g.position.x, dz = o.t.z - g.position.z;
      const speed = Math.hypot(dx, dz);
      g.position.x += dx * k; g.position.y += (o.t.y - (o.boat ? 0.2 : 0) - g.position.y) * k;
      g.userData.sit = !!o.boat; g.position.z += dz * k;
      g.rotation.y = o.t.yaw;
      o.phase += dt * 9;
      KD.Models.animate(g, o.phase, speed > 0.05 && !o.boat ? 1 : 0, o.phase / 9);
    }
  }

  KD.MP = {
    connect: connect, worldInfo: worldInfo, join: join, leave: leave, tick: tick, send: send,
    renderPlayers: renderPlayers, say: chatLine,
    isActive: function () { return active; },
    firework: function (f) { if (room && active) room.emit('blk', { fw: f }).catch(() => {}); }
  };
})(window.KD || (window.KD = {}));
