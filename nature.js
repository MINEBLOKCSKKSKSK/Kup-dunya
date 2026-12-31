/* Küp Dünya — ateş böcekleri, kelebekler, kayan yıldız, gökkuşağı ve havai fişek */
(function (KD) {
  'use strict';
  const G = KD.Game, W = KD.World, P = G.P, A = G.api, E = KD.Extras, IT = W.IT, BL = W.BL;
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  let root = null, flies, dot, bfs = [], star = null, starT = 8, bow = null, bowT = 0, wasRain = false, clock = 0, cool = 0;
  const rockets = [], bursts = [];

  G.RECIPES.push({ name: 'Havai Fişek (4 adet)', out: [IT.FIREWORK, 4], inp: [[IT.COAL, 1], [IT.STICK, 1]], table: true });

  function dotTex() {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }
  const points = (n, color, size) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, color: color, size: size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    p.frustumCulled = false;
    return p;
  };
  // oyuncunun çevresinde çimen üstünde bir yer
  function grassSpot(min, max) {
    const a = rnd(0, TAU), d = rnd(min, max), x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
    const y = W.surfaceY(x, z);
    return W.blockAt(x, y, z) === BL.GRASS ? [x + 0.5, y + 1, z + 0.5] : null;
  }

  function build() {
    dot = dotTex();
    root = new THREE.Group(); A.scene().add(root);
    flies = points(70, 0xd8ff5a, 0.22);
    flies.home = [];
    root.add(flies);
    const colors = [0xff9a2e, 0xffe14a, 0x5ab4ff, 0xff6fae, 0xffffff];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide });
      const wings = [-1, 1].map(s => {
        const geo = new THREE.CircleGeometry(0.09, 7); geo.rotateX(-Math.PI / 2); geo.translate(s * 0.09, 0, 0);
        const w = new THREE.Mesh(geo, m); g.add(w); return w;
      });
      g.visible = false; root.add(g);
      bfs.push({ g: g, wings: wings, a: rnd(0, TAU), t: rnd(0, 9), home: null });
    }
  }

  function updateLife(dt, calm) {
    const night = calm && G.dayLight() < 0.35, day = calm && G.dayLight() > 0.6;
    flies.visible = night;
    if (night) {
      const p = flies.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let h = flies.home[i];
        if (!h || Math.hypot(h[0] - P.x, h[2] - P.z) > 30) h = flies.home[i] = grassSpot(2, 26);
        if (!h) { p.setXYZ(i, 0, -50, 0); continue; }
        const t = clock * 0.6 + i * 7.3, on = Math.sin(clock * 2 + i * 1.7) > -0.4;
        p.setXYZ(i, h[0] + Math.sin(t) * 1.2, on ? h[1] + 0.8 + Math.sin(t * 1.7) * 0.5 : -50, h[2] + Math.cos(t * 0.8) * 1.2);
      }
      p.needsUpdate = true;
    }
    for (const b of bfs) {
      if (!day) { b.g.visible = false; b.home = null; continue; }
      if (!b.home || Math.hypot(b.home[0] - P.x, b.home[2] - P.z) > 28) { b.home = grassSpot(3, 18); b.g.visible = !!b.home; if (!b.home) continue; }
      b.t += dt; b.a += Math.sin(b.t * 1.3) * dt * 2;
      const x = b.home[0] + Math.sin(b.t * 0.5 + b.a) * 2.2, z = b.home[2] + Math.cos(b.t * 0.4) * 2.2;
      b.g.rotation.y = Math.atan2(b.g.position.x - x, b.g.position.z - z) || 0;
      b.g.position.set(x, b.home[1] + 0.7 + Math.sin(b.t * 2.6) * 0.35, z);
      const f = Math.sin(b.t * 22) * 1.1;
      b.wings[0].rotation.z = -f; b.wings[1].rotation.z = f;
    }
  }

  function updateStar(dt, calm) {
    if (star) {
      star.t += dt;
      const k = star.t / 1.1;
      star.line.position.set(P.x + star.from[0] + star.v[0] * star.t, star.from[1] + star.v[1] * star.t, P.z + star.from[2] + star.v[2] * star.t);
      star.line.material.opacity = Math.max(0, Math.sin(Math.min(1, k) * Math.PI));
      if (k >= 1) { root.remove(star.line); star.line.geometry.dispose(); star = null; }
      return;
    }
    if (!calm || G.dayLight() > 0.25 || (starT -= dt) > 0) return;
    starT = rnd(12, 35);
    const a = P.yaw + rnd(-0.8, 0.8), from = [-Math.sin(a) * 90, rnd(95, 120), -Math.cos(a) * 90];
    const v = [Math.cos(a) * 45, -22, -Math.sin(a) * 45];
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(-v[0] * 0.25, -v[1] * 0.25, -v[2] * 0.25)]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, fog: false }));
    line.frustumCulled = false; root.add(line);
    star = { line: line, from: from, v: v, t: 0 };
  }

  function rainbow() {
    if (!root) build();
    if (!bow) {
      bow = new THREE.Group();
      [0xff3b30, 0xff9500, 0xffd60a, 0x34c759, 0x32ade6, 0x3a5bd9, 0x9b51e0].forEach((c, i) => {
        const m = new THREE.Mesh(new THREE.TorusGeometry(100 - i * 2.1, 1.1, 6, 90, Math.PI),
          new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false }));
        m.frustumCulled = false; bow.add(m);
      });
      root.add(bow);
    }
    // oyuncunun baktığı yönde belirsin
    bow.position.set(P.x - Math.sin(P.yaw) * 130, W.SEA - 8, P.z - Math.cos(P.yaw) * 130);
    bow.rotation.y = P.yaw;
    bowT = 90;
  }
  function updateBow(dt) {
    if (!bow) return;
    bowT -= dt;
    const o = Math.max(0, Math.min(1, Math.min((90 - bowT) / 6, bowT / 12))) * 0.38;
    for (const m of bow.children) m.material.opacity = o;
    bow.visible = o > 0 && G.dayLight() > 0.45;
  }

  // ---------- Havai fişek ----------
  function launch(x, y, z, hue) {
    if (!root) build();
    if (rockets.length + bursts.length > 14) return;
    const p = points(1, 0xffd9a0, 0.7);
    root.add(p);
    rockets.push({ p: p, x: x, y: y, z: z, t: 0, hue: hue });
    KD.Audio.play('rocket');
  }
  function burst(x, y, z, hue) {
    const n = 180, p = points(n, new THREE.Color().setHSL(hue, 1, 0.6), 0.9), v = [];
    const pos = p.geometry.attributes.position;
    for (let i = 0; i < n; i++) {
      const u = rnd(-1, 1), a = rnd(0, TAU), r = Math.sqrt(1 - u * u), s = rnd(7, 9.5);
      v.push(r * Math.cos(a) * s, u * s, r * Math.sin(a) * s);
      pos.setXYZ(i, x, y, z);
    }
    root.add(p);
    bursts.push({ p: p, v: v, t: 0 });
    KD.Audio.play('boom', Math.min(1, 24 / (8 + Math.hypot(x - P.x, z - P.z))));
  }
  const drop = (p) => { root.remove(p); p.geometry.dispose(); p.material.dispose(); };
  function updateFireworks(dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt; r.y += 17 * dt;
      r.p.geometry.attributes.position.setXYZ(0, r.x + Math.sin(r.t * 20) * 0.08, r.y, r.z);
      r.p.geometry.attributes.position.needsUpdate = true;
      if (r.t > 1.3) { drop(r.p); rockets.splice(i, 1); burst(r.x, r.y, r.z, r.hue); }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i], pos = b.p.geometry.attributes.position, drag = Math.pow(0.25, dt);
      b.t += dt;
      for (let k = 0; k < pos.count; k++) {
        b.v[k * 3] *= drag; b.v[k * 3 + 1] = b.v[k * 3 + 1] * drag - 4 * dt; b.v[k * 3 + 2] *= drag;
        pos.setXYZ(k, pos.getX(k) + b.v[k * 3] * dt, pos.getY(k) + b.v[k * 3 + 1] * dt, pos.getZ(k) + b.v[k * 3 + 2] * dt);
      }
      pos.needsUpdate = true;
      b.p.material.opacity = Math.max(0, 1 - Math.pow(b.t / 2.4, 2));
      if (b.t > 2.4) { drop(b.p); bursts.splice(i, 1); }
    }
  }

  // ---------- Güneşe bakınca göz kamaşması ve mercek yansımaları ----------
  // [ekran merkezine göre konum, boyut (ekran oranı), renk, güç]
  const FL = [[1, 0.9, '255,236,190', 0.55], [1, 0.22, '255,255,245', 0.8], [0.45, 0.07, '150,200,255', 0.22], [-0.18, 0.12, '190,255,200', 0.14], [-0.55, 0.05, '255,190,140', 0.28], [-0.85, 0.2, '170,160,255', 0.12]];
  let flare = null, flareA = 0;
  const v3 = new THREE.Vector3();
  function updateFlare(dt) {
    const host = document.getElementById('flare');
    if (!flare) flare = FL.map(f => {
      const i = document.createElement('i');
      i.style.background = 'radial-gradient(circle, rgba(' + f[2] + ',1) 0%, rgba(' + f[2] + ',.35) 30%, rgba(' + f[2] + ',0) 70%)';
      host.append(i); return i;
    });
    const cam = A.camera(), s = A.sunDir();
    v3.set(P.x + s.x * 50, P.y + 1.62 + s.y * 50, P.z + s.z * 50);
    cam.updateMatrixWorld();
    v3.applyMatrix4(cam.matrixWorldInverse);
    const front = v3.z < 0;
    v3.applyMatrix4(cam.projectionMatrix);
    let want = 0;
    if (front && s.y > 0 && Math.abs(v3.x) < 1.15 && Math.abs(v3.y) < 1.15 && !W.raycast(cam.position.x, cam.position.y, cam.position.z, s.x, s.y, s.z, 60))
      want = A.sunVis() * Math.max(0, 1 - Math.hypot(v3.x, v3.y) * 0.45);
    flareA += (want - flareA) * Math.min(1, dt * 8);
    host.hidden = flareA < 0.02;
    if (host.hidden) return;
    const w = innerWidth, h = innerHeight, big = Math.max(w, h);
    FL.forEach((f, i) => {
      const size = f[1] * big, el = flare[i];
      el.style.width = el.style.height = size + 'px';
      el.style.opacity = (f[3] * flareA).toFixed(3);
      el.style.transform = 'translate(' + ((v3.x * f[0] * 0.5 + 0.5) * w - size / 2) + 'px,' + ((0.5 - v3.y * f[0] * 0.5) * h - size / 2) + 'px)';
    });
  }

  function update(dt) {
    if (!root) build();
    updateFlare(dt);
    clock += dt; cool -= dt;
    const nether = W.isNether(P.x), w = G.weatherName(), rain = w === 'rain' || w === 'storm';
    const calm = !nether && !rain && w !== 'snow';
    if (wasRain && !rain && !nether && G.dayLight() > 0.5) { rainbow(); KD.UI.flashMsg('Gökkuşağı çıktı!'); }
    wasRain = rain;
    root.visible = true;
    updateLife(dt, calm);
    updateStar(dt, calm);
    updateBow(dt);
    if (bow && (nether || rain)) bow.visible = false;
    updateFireworks(dt);
  }

  const baseUpdate = E.update, baseClear = E.clear, baseUse = E.use;
  E.update = function (dt) { baseUpdate(dt); update(dt); };
  E.clear = function () {
    baseClear();
    document.getElementById('flare').hidden = true; flareA = 0;
    if (!root) return;
    A.scene().remove(root);
    root = null; bfs = []; star = null; bow = null; wasRain = false; rockets.length = 0; bursts.length = 0;
  };
  E.use = function (target, targetMob) {
    const s = P.inv[P.sel];
    if (!s || s.id !== IT.FIREWORK) return baseUse(target, targetMob);
    if (cool > 0) return true;
    cool = 0.4;
    const x = P.x - Math.sin(P.yaw) * 20, z = P.z - Math.cos(P.yaw) * 20, hue = Math.random();
    launch(x, P.y + 1, z, hue);
    if (KD.MP && KD.MP.isActive()) KD.MP.firework([x, P.y + 1, z, hue]);
    if (P.mode !== 'creative') A.consumeSel(1);
    return true;
  };

  KD.Nature = { launch: launch, rainbow: rainbow, stats: () => ({ rockets: rockets.length, bursts: bursts.length, star: !!star, flies: !!(flies && flies.visible), butterflies: bfs.filter(b => b.g.visible).length, bow: !!(bow && bow.visible) }) };
})(window.KD || (window.KD = {}));
