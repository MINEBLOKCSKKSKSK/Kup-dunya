/* Küp Dünya — hayvan, köylü ve oyuncu (Efe) modelleri, dokular ve yürüme hareketi */
(function (KD) {
  'use strict';
  const texCache = {};

  // Tüy/deri dokusu: benekli zemin + isteğe bağlı büyük lekeler
  function fur(color, spot, grain) {
    const key = color + ':' + spot + ':' + grain;
    if (texCache[key]) return texCache[key];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d');
    let seed = (color % 9973) + 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const paint = (c, x, y, k) => {
      const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
      g.fillStyle = 'rgb(' + f(c >> 16 & 255) + ',' + f(c >> 8 & 255) + ',' + f(c & 255) + ')';
      g.fillRect(x, y, 1, 1);
    };
    const n = grain === undefined ? 0.14 : grain;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) paint(color, x, y, 1 + (rnd() - 0.5) * n * 2);
    if (spot !== null && spot !== undefined) {
      for (let s = 0; s < 4; s++) {
        const cx = rnd() * 16, cy = rnd() * 16, r = 2 + rnd() * 3;
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          if (Math.hypot(x - cx, y - cy) + rnd() * 1.4 < r) paint(spot, x, y, 1 + (rnd() - 0.5) * n);
        }
      }
    }
    const t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    return (texCache[key] = t);
  }

  // Bir model kurar. mats: hasar parlaması ve temizlik için malzeme listesi
  function builder(mats) {
    const root = new THREE.Group(), made = {};
    const mat = (color, spot, grain) => {
      const k = color + ':' + spot;
      if (!made[k]) { made[k] = new THREE.MeshLambertMaterial({ map: fur(color, spot, grain) }); mats.push(made[k]); }
      return made[k];
    };
    const box = (parent, w, h, d, m, x, y, z) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = true;
      (parent || root).add(b);
      return b;
    };
    const joint = (parent, x, y, z) => {
      const j = new THREE.Group();
      j.position.set(x, y, z);
      (parent || root).add(j);
      return j;
    };
    root.userData = { legs: [], arms: [], knees: [], elbows: [], head: null, tail: null, wings: [] };
    const plain = (color) => { const pm = new THREE.MeshLambertMaterial({ color: color }); mats.push(pm); return pm; };
    return { root: root, plain: plain, mat: mat, box: box, joint: joint, u: root.userData };
  }

  const eyes = (b, head, dx, y, z, s) => {
    for (const sx of [-1, 1]) {
      b.box(head, s * 1.3, s, 0.02, b.mat(0xf6f6f2, null, 0), sx * dx, y, z);
      b.box(head, s * 0.65, s, 0.025, b.mat(0x141418, null, 0), sx * (dx - s * 0.2), y, z - 0.004);
    }
  };

  // Dört ayaklılar; ön taraf -z
  function quad(b, o) {
    b.box(null, o.bw, o.bh, o.bl, o.body, 0, o.leg + o.bh / 2, 0);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const j = b.joint(null, sx * (o.bw / 2 - o.lw / 2), o.leg + 0.04, sz * (o.bl / 2 - o.lw / 2 - 0.02));
      b.box(j, o.lw, o.leg, o.lw, o.limb, 0, -o.leg / 2, 0);
      b.box(j, o.lw + 0.02, 0.09, o.lw + 0.02, o.hoof, 0, -o.leg + 0.02, 0);
      b.u.legs.push({ j: j, phase: sx * sz > 0 ? 0 : Math.PI });
    }
    const head = b.joint(null, 0, o.leg + o.bh * 0.75, -o.bl / 2);
    b.u.head = head;
    return head;
  }

  // ayarlanabilir dört ayaklı: gövde, boyun, burun, kulak, boynuz, hortum, yele, desen
  function beast(b, o) {
    const coat = b.mat(o.c, o.spots ? o.d : null), dark = b.mat(o.d, null);
    const limb = o.limb ? b.mat(o.limb, null) : coat;
    const h = quad(b, { bw: o.bw, bh: o.bh, bl: o.bl, leg: o.leg, lw: o.lw, body: coat, limb: limb, hoof: dark });
    if (o.belly) b.box(null, o.bw * 0.86, 0.05, o.bl * 0.86, b.mat(o.belly, null), 0, o.leg, 0);
    if (o.patch) b.box(null, o.bw + 0.02, o.bh + 0.02, o.bl * 0.3, dark, 0, o.leg + o.bh / 2, -o.bl * 0.22);
    if (o.hump) b.box(null, o.bw * 0.7, 0.3, o.bl * 0.4, coat, 0, o.leg + o.bh + 0.12, 0.05);
    let hy = 0.06, hz = -o.hl * 0.4;
    if (o.neck) {
      const n = b.box(h, o.hw * 0.7, o.neck + 0.2, o.hw * 0.75, coat, 0, o.neck * 0.45, -o.neck * 0.16);
      n.rotation.x = -0.34;
      if (o.mane) b.box(h, 0.08, o.neck + 0.1, 0.1, dark, 0, o.neck * 0.5, -o.neck * 0.16 + o.hw * 0.42).rotation.x = -0.34;
      hy = o.neck * 0.92; hz = -o.neck * 0.34 - o.hl * 0.3;
    } else if (o.mane) b.box(null, 0.1, 0.12, o.bl * 0.8, dark, 0, o.leg + o.bh + 0.04, 0);
    if (o.ruff) b.box(h, o.hw * 1.55, o.hh * 1.6, o.hl * 0.55, dark, 0, hy, hz + o.hl * 0.3);
    b.box(h, o.hw, o.hh, o.hl, coat, 0, hy, hz);
    let front = hz - o.hl / 2;
    if (o.snout) { b.box(h, o.hw * 0.52, o.hh * 0.45, o.snout, coat, 0, hy - o.hh * 0.18, front - o.snout / 2); front -= o.snout; }
    b.box(h, o.hw * (o.snout ? 0.22 : 0.5), o.hh * 0.18, 0.04, dark, 0, hy - o.hh * (o.snout ? 0.08 : 0.26), front - 0.01);
    eyes(b, h, o.hw * 0.28, hy + o.hh * 0.14, hz - o.hl / 2 - 0.006, Math.max(0.04, o.hw * 0.13));
    if (o.patch) for (const s of [-1, 1]) b.box(h, o.hw * 0.22, o.hh * 0.3, 0.012, dark, s * o.hw * 0.29, hy + o.hh * 0.11, hz - o.hl / 2 - 0.001);
    for (const s of [-1, 1]) {
      const top = hy + o.hh / 2, ex = s * o.hw * 0.36;
      if (o.ear === 'point') b.box(h, o.hw * 0.22, o.hh * 0.45, 0.07, coat, ex, top + o.hh * 0.18, hz + o.hl * 0.1);
      else if (o.ear === 'long') b.box(h, 0.08, 0.34, 0.05, coat, ex, top + 0.15, hz + o.hl * 0.1).rotation.z = -s * 0.18;
      else if (o.ear === 'round') b.box(h, o.hw * 0.26, o.hh * 0.28, 0.09, dark, ex, top + o.hh * 0.08, hz + o.hl * 0.1);
      else if (o.ear === 'side') b.box(h, o.hw * 0.42, 0.07, 0.09, coat, s * o.hw * 0.66, hy + o.hh * 0.26, hz + o.hl * 0.1);
      else if (o.ear === 'drop') b.box(h, 0.07, o.hh * 0.8, o.hl * 0.45, dark, s * (o.hw / 2 + 0.035), hy, hz + o.hl * 0.1);
      else if (o.ear === 'fan') b.box(h, o.hw * 0.62, o.hh * 1.15, 0.07, coat, s * o.hw * 0.76, hy, hz + o.hl * 0.28).rotation.y = s * 0.35;
      if (o.horns) b.box(h, 0.07, o.horns === 2 ? 0.2 : 0.28, 0.07, o.horns === 2 ? dark : b.mat(0xb8a888, null), s * o.hw * 0.2, top + 0.11, hz + o.hl * 0.2).rotation.x = o.horns === 2 ? 0 : 0.45;
      if (o.tusks) b.box(h, 0.05, 0.14, 0.05, b.mat(0xf0ead8, null), s * o.hw * 0.3, hy - o.hh * 0.22, front + 0.04).rotation.z = -s * 0.4;
    }
    if (o.trunk) {
      for (let i = 0; i < 5; i++) b.box(h, 0.22 - i * 0.025, 0.24, 0.2 - i * 0.02, coat, 0, hy - 0.12 - i * 0.2, front - 0.08 - i * 0.015);
      for (const s of [-1, 1]) b.box(h, 0.07, 0.07, 0.42, b.mat(0xf0ead8, null), s * 0.2, hy - 0.26, front - 0.18);
    }
    if (o.beard) b.box(h, 0.08, 0.16, 0.05, dark, 0, hy - o.hh * 0.7, front + 0.08);
    const t = b.joint(null, 0, o.leg + o.bh * 0.8, o.bl / 2);
    const tw = Math.max(0.06, o.bw * 0.14);
    if (o.up) b.box(t, tw, o.tail, tw, coat, 0, o.tail * 0.4, 0.06).rotation.x = 0.35;
    else b.box(t, tw * (o.tip ? 1.6 : 1), tw * (o.tip ? 1.6 : 1), o.tail, coat, 0, -0.04, o.tail * 0.45).rotation.x = o.neck || o.trunk ? 0.9 : 0.25;
    if (o.tip) b.box(t, tw * 1.9, tw * 1.9, tw * 1.9, b.mat(o.tip, null), 0, -0.04 - Math.sin(o.neck ? 0.9 : 0.25) * o.tail * 0.9, o.tail * 0.9);
    b.u.tail = t;
  }

  const MAKE = {
    pig: (b) => {
      const skin = b.mat(0xee9fa6, null), dark = b.mat(0xc9707c, null), hoof = b.mat(0x6b4448, null);
      const h = quad(b, { bw: 0.66, bh: 0.55, bl: 0.95, leg: 0.3, lw: 0.2, body: skin, limb: skin, hoof: hoof });
      b.box(h, 0.54, 0.48, 0.42, skin, 0, 0.02, -0.17);
      b.box(h, 0.28, 0.18, 0.1, dark, 0, -0.08, -0.42);
      for (const s of [-1, 1]) {
        b.box(h, 0.05, 0.07, 0.02, hoof, s * 0.07, -0.08, -0.475);
        b.box(h, 0.14, 0.16, 0.06, dark, s * 0.2, 0.3, -0.12).rotation.z = -s * 0.45;
      }
      eyes(b, h, 0.16, 0.08, -0.385, 0.06);
      const t = b.joint(null, 0, 0.75, 0.48);
      b.box(t, 0.07, 0.07, 0.16, dark, 0, 0.02, 0.07).rotation.x = -0.6;
      b.box(t, 0.07, 0.11, 0.07, dark, 0.04, 0.1, 0.13);
      b.u.tail = t;
    },
    cow: (b) => {
      const hide = b.mat(0x5b3a22, 0xeeeae0), face = b.mat(0x5b3a22, null), white = b.mat(0xeeeae0, null);
      const pink = b.mat(0xe2a0a0, null), hoof = b.mat(0x2b221d, null), horn = b.mat(0xd9ccae, null);
      const h = quad(b, { bw: 0.74, bh: 0.7, bl: 1.2, leg: 0.55, lw: 0.21, body: hide, limb: hide, hoof: hoof });
      b.box(null, 0.36, 0.16, 0.34, pink, 0, 0.51, 0.3);
      b.box(h, 0.46, 0.48, 0.38, face, 0, 0.1, -0.18);
      b.box(h, 0.14, 0.34, 0.02, white, 0, 0.16, -0.377);
      b.box(h, 0.38, 0.2, 0.14, pink, 0, -0.08, -0.42);
      for (const s of [-1, 1]) {
        b.box(h, 0.05, 0.05, 0.02, hoof, s * 0.09, -0.07, -0.495);
        b.box(h, 0.07, 0.2, 0.07, horn, s * 0.2, 0.42, -0.13).rotation.z = -s * 0.5;
        b.box(h, 0.18, 0.1, 0.07, face, s * 0.31, 0.22, -0.08).rotation.z = -s * 0.25;
      }
      eyes(b, h, 0.15, 0.13, -0.382, 0.06);
      const t = b.joint(null, 0, 1.18, 0.6);
      b.box(t, 0.07, 0.6, 0.07, face, 0, -0.3, 0.05);
      b.box(t, 0.12, 0.18, 0.12, hoof, 0, -0.66, 0.05);
      b.u.tail = t;
    },
    sheep: (b) => {
      const wool = b.mat(0xe9e5da, null, 0.2), skin = b.mat(0xb99a86, null), hoof = b.mat(0x3b302b, null);
      const h = quad(b, { bw: 0.72, bh: 0.62, bl: 0.98, leg: 0.45, lw: 0.17, body: wool, limb: skin, hoof: hoof });
      for (const z of [-0.26, 0.26]) b.box(null, 0.8, 0.5, 0.36, wool, 0, 0.82, z);
      b.box(h, 0.36, 0.4, 0.38, skin, 0, 0.08, -0.17);
      b.box(h, 0.42, 0.18, 0.34, wool, 0, 0.3, -0.12);
      b.box(h, 0.2, 0.1, 0.02, hoof, 0, -0.05, -0.37);
      for (const s of [-1, 1]) b.box(h, 0.16, 0.08, 0.07, skin, s * 0.25, 0.14, -0.1).rotation.z = -s * 0.35;
      eyes(b, h, 0.11, 0.13, -0.37, 0.055);
      const t = b.joint(null, 0, 0.98, 0.5);
      b.box(t, 0.2, 0.24, 0.14, wool, 0, -0.08, 0.04);
      b.u.tail = t;
    },
    wolf: (b) => {
      const fur_ = b.mat(0x8d8b8a, 0xb9b6b2), dark = b.mat(0x55524f, null), nose = b.mat(0x1c1a1a, null);
      const h = quad(b, { bw: 0.42, bh: 0.42, bl: 0.82, leg: 0.4, lw: 0.14, body: fur_, limb: fur_, hoof: dark });
      b.box(null, 0.5, 0.5, 0.3, fur_, 0, 0.66, -0.26);
      b.box(h, 0.38, 0.34, 0.3, fur_, 0, 0.1, -0.1);
      b.box(h, 0.18, 0.15, 0.24, fur_, 0, 0.02, -0.36);
      b.box(h, 0.08, 0.06, 0.03, nose, 0, 0.07, -0.49);
      for (const s of [-1, 1]) b.box(h, 0.1, 0.17, 0.07, dark, s * 0.13, 0.34, -0.05);
      eyes(b, h, 0.1, 0.16, -0.255, 0.055);
      const t = b.joint(null, 0, 0.76, 0.42);
      b.box(t, 0.14, 0.14, 0.42, fur_, 0, 0.02, 0.18).rotation.x = -0.45;
      b.u.tail = t;
    },
    rabbit: (b) => {
      const coat = b.mat(0xc9b08c, null, 0.18), white = b.mat(0xf2efe8, null), pink = b.mat(0xd99a9a, null);
      const h = quad(b, { bw: 0.28, bh: 0.26, bl: 0.4, leg: 0.12, lw: 0.1, body: coat, limb: coat, hoof: white });
      b.box(h, 0.24, 0.22, 0.2, coat, 0, 0.08, -0.07);
      for (const s of [-1, 1]) { b.box(h, 0.07, 0.3, 0.04, coat, s * 0.07, 0.32, -0.04); b.box(h, 0.035, 0.22, 0.02, pink, s * 0.07, 0.32, -0.065); }
      b.box(h, 0.05, 0.04, 0.02, pink, 0, 0.05, -0.18);
      eyes(b, h, 0.07, 0.12, -0.175, 0.04);
      b.box(null, 0.13, 0.13, 0.11, white, 0, 0.34, 0.24);
    },
    deer: (b) => {
      const coat = b.mat(0x9a6a3c, null), belly = b.mat(0xd9c3a0, null), hoof = b.mat(0x35271d, null), horn = b.mat(0xbfa77e, null);
      const h = quad(b, { bw: 0.48, bh: 0.48, bl: 0.95, leg: 0.68, lw: 0.13, body: coat, limb: coat, hoof: hoof });
      b.box(null, 0.4, 0.06, 0.8, belly, 0, 0.68, 0);
      b.box(h, 0.22, 0.52, 0.24, coat, 0, 0.18, -0.08).rotation.x = -0.35;
      b.box(h, 0.3, 0.28, 0.36, coat, 0, 0.5, -0.26);
      b.box(h, 0.14, 0.1, 0.06, hoof, 0, 0.43, -0.45);
      for (const s of [-1, 1]) {
        b.box(h, 0.05, 0.42, 0.05, horn, s * 0.12, 0.82, -0.2).rotation.z = -s * 0.3;
        b.box(h, 0.05, 0.2, 0.05, horn, s * 0.24, 0.9, -0.2).rotation.z = -s * 0.9;
        b.box(h, 0.16, 0.08, 0.05, coat, s * 0.22, 0.62, -0.16).rotation.z = s * 0.3;
      }
      eyes(b, h, 0.09, 0.55, -0.445, 0.05);
      b.box(null, 0.14, 0.2, 0.06, belly, 0, 1.0, 0.49);
    },
    spider: (b) => {
      const body = b.mat(0x2e2830, 0x4a3a4a), leg = b.mat(0x1c181e, null), red = b.mat(0xd23a30, null, 0);
      b.box(null, 0.6, 0.42, 0.62, body, 0, 0.45, 0.24);
      const h = b.joint(null, 0, 0.4, -0.12);
      b.box(h, 0.42, 0.32, 0.34, body, 0, 0, -0.14);
      for (const s of [-1, 1]) { b.box(h, 0.09, 0.08, 0.02, red, s * 0.11, 0.05, -0.32); b.box(h, 0.045, 0.045, 0.02, red, s * 0.04, 0.12, -0.32); }
      b.u.head = h;
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const j = b.joint(null, s * 0.2, 0.42, -0.16 + k * 0.16);
        const out = b.joint(j, 0, 0, 0);
        out.rotation.y = -s * (k - 1.5) * 0.28;
        b.box(out, 0.42, 0.07, 0.07, leg, s * 0.2, 0.08, 0).rotation.z = s * 0.45;
        b.box(out, 0.07, 0.5, 0.07, leg, s * 0.44, -0.07, 0).rotation.z = s * 0.2;
        b.u.legs.push({ j: j, phase: (k % 2) * Math.PI + (s > 0 ? Math.PI : 0) });
      }
    },
    horse: (b) => beast(b, { c: 0x7a4a28, d: 0x2e1d12, bw: 0.56, bh: 0.6, bl: 1.15, leg: 0.72, lw: 0.17, hw: 0.3, hh: 0.34, hl: 0.52, neck: 0.55, ear: 'point', mane: 1, tail: 0.55 }),
    donkey: (b) => beast(b, { c: 0x857a70, d: 0x4a423c, belly: 0xcfc6ba, bw: 0.52, bh: 0.54, bl: 1.0, leg: 0.58, lw: 0.16, hw: 0.3, hh: 0.34, hl: 0.46, neck: 0.36, ear: 'long', mane: 1, tail: 0.4 }),
    goat: (b) => beast(b, { c: 0xd8d2c4, d: 0x8a8274, bw: 0.42, bh: 0.44, bl: 0.8, leg: 0.4, lw: 0.13, hw: 0.28, hh: 0.3, hl: 0.3, neck: 0.18, ear: 'side', horns: 1, beard: 1, tail: 0.14 }),
    fox: (b) => beast(b, { c: 0xd8732a, d: 0x33231a, belly: 0xf2ece0, bw: 0.34, bh: 0.32, bl: 0.66, leg: 0.26, lw: 0.11, hw: 0.34, hh: 0.26, hl: 0.24, snout: 0.18, ear: 'point', tail: 0.5, tip: 0xf4f0e6 }),
    bear: (b) => beast(b, { c: 0x5a3d28, d: 0x34231a, bw: 0.88, bh: 0.8, bl: 1.3, leg: 0.45, lw: 0.3, hw: 0.52, hh: 0.46, hl: 0.4, snout: 0.2, ear: 'round', tail: 0.12 }),
    polarbear: (b) => beast(b, { c: 0xeef0ea, d: 0xc8ccc6, bw: 0.9, bh: 0.8, bl: 1.35, leg: 0.48, lw: 0.3, hw: 0.48, hh: 0.42, hl: 0.42, snout: 0.22, ear: 'round', tail: 0.12 }),
    panda: (b) => beast(b, { c: 0xf0eee8, d: 0x1d1b1c, limb: 0x1d1b1c, bw: 0.82, bh: 0.74, bl: 1.1, leg: 0.38, lw: 0.28, hw: 0.58, hh: 0.5, hl: 0.38, snout: 0.12, ear: 'round', patch: 1, tail: 0.12 }),
    cat: (b) => beast(b, { c: 0xc98a48, d: 0x8a5626, belly: 0xf0e4d0, bw: 0.24, bh: 0.24, bl: 0.52, leg: 0.2, lw: 0.08, hw: 0.28, hh: 0.24, hl: 0.22, snout: 0.06, ear: 'point', tail: 0.45, up: 1 }),
    dog: (b) => beast(b, { c: 0xc9a46a, d: 0x6e4f2c, belly: 0xeee2c8, bw: 0.36, bh: 0.36, bl: 0.7, leg: 0.34, lw: 0.13, hw: 0.34, hh: 0.3, hl: 0.3, snout: 0.16, ear: 'drop', tail: 0.34, up: 1 }),
    camel: (b) => beast(b, { c: 0xcfa25e, d: 0x8f6a38, bw: 0.6, bh: 0.62, bl: 1.2, leg: 0.95, lw: 0.16, hw: 0.3, hh: 0.28, hl: 0.46, neck: 0.7, ear: 'side', hump: 1, tail: 0.3 }),
    lion: (b) => beast(b, { c: 0xd8a64e, d: 0x7a4a1e, bw: 0.58, bh: 0.56, bl: 1.1, leg: 0.48, lw: 0.2, hw: 0.44, hh: 0.4, hl: 0.34, snout: 0.14, ear: 'round', ruff: 1, tail: 0.6, tip: 0x5a3414 }),
    giraffe: (b) => beast(b, { c: 0xe8bc58, d: 0x7c4a20, spots: 1, bw: 0.58, bh: 0.66, bl: 1.0, leg: 1.2, lw: 0.16, hw: 0.3, hh: 0.3, hl: 0.46, neck: 1.35, ear: 'side', horns: 2, tail: 0.6 }),
    elephant: (b) => beast(b, { c: 0x8d8f94, d: 0x6a6c72, bw: 1.15, bh: 1.05, bl: 1.6, leg: 0.8, lw: 0.38, hw: 0.72, hh: 0.66, hl: 0.5, ear: 'fan', trunk: 1, tail: 0.5 }),
    boar: (b) => beast(b, { c: 0x4e3a2e, d: 0x2a1f19, bw: 0.6, bh: 0.55, bl: 0.95, leg: 0.3, lw: 0.17, hw: 0.44, hh: 0.4, hl: 0.34, snout: 0.16, ear: 'point', tusks: 1, mane: 1, tail: 0.14 }),
    penguin: (b) => {
      const black = b.mat(0x1c222c, null), white = b.mat(0xf2f2ee, null), orange = b.mat(0xf09a28, null);
      for (const s of [-1, 1]) { const j = b.joint(null, s * 0.11, 0.12, 0); b.box(j, 0.14, 0.06, 0.24, orange, 0, -0.09, -0.04); b.u.legs.push({ j: j, phase: s > 0 ? 0 : Math.PI }); }
      b.box(null, 0.42, 0.56, 0.32, black, 0, 0.4, 0);
      b.box(null, 0.3, 0.46, 0.04, white, 0, 0.37, -0.17);
      for (const s of [-1, 1]) b.box(null, 0.07, 0.42, 0.2, black, s * 0.245, 0.4, 0).rotation.z = s * 0.14;
      const h = b.joint(null, 0, 0.68, 0);
      b.box(h, 0.34, 0.26, 0.3, black, 0, 0.12, 0);
      b.box(h, 0.12, 0.07, 0.14, orange, 0, 0.08, -0.2);
      eyes(b, h, 0.09, 0.16, -0.155, 0.05);
      b.u.head = h;
    },
    duck: (b) => {
      const body = b.mat(0x8a6a48, 0xb89a74), head = b.mat(0x1f6a42, null), bill = b.mat(0xf2b830, null), white = b.mat(0xf0ece2, null);
      for (const s of [-1, 1]) { const j = b.joint(null, s * 0.09, 0.14, 0); b.box(j, 0.04, 0.14, 0.04, bill, 0, -0.07, 0); b.box(j, 0.1, 0.03, 0.13, bill, 0, -0.14, -0.03); b.u.legs.push({ j: j, phase: s > 0 ? 0 : Math.PI }); }
      b.box(null, 0.3, 0.24, 0.42, body, 0, 0.26, 0.02);
      b.box(null, 0.16, 0.1, 0.14, white, 0, 0.33, 0.27).rotation.x = -0.5;
      const h = b.joint(null, 0, 0.36, -0.16);
      b.box(h, 0.12, 0.14, 0.12, white, 0, 0.04, -0.02);
      b.box(h, 0.2, 0.18, 0.2, head, 0, 0.17, -0.06);
      b.box(h, 0.12, 0.05, 0.14, bill, 0, 0.13, -0.21);
      eyes(b, h, 0.07, 0.2, -0.165, 0.035);
      b.u.head = h;
    },
    frog: (b) => {
      const green = b.mat(0x55a038, 0x3c7a28), belly = b.mat(0xd8e0a0, null), black = b.mat(0x111111, null), white = b.mat(0xf4f4ec, null);
      b.box(null, 0.36, 0.2, 0.36, green, 0, 0.14, 0.03);
      b.box(null, 0.3, 0.06, 0.3, belly, 0, 0.05, 0);
      for (const s of [-1, 1]) {
        const j = b.joint(null, s * 0.2, 0.12, 0.14); b.box(j, 0.1, 0.1, 0.24, green, s * 0.02, -0.04, 0.02); b.box(j, 0.13, 0.03, 0.14, green, s * 0.03, -0.1, -0.08); b.u.legs.push({ j: j, phase: s > 0 ? 0 : Math.PI });
        b.box(null, 0.06, 0.12, 0.06, green, s * 0.14, 0.05, -0.15);
      }
      const h = b.joint(null, 0, 0.22, -0.13);
      b.box(h, 0.34, 0.15, 0.2, green, 0, 0, -0.04);
      for (const s of [-1, 1]) { b.box(h, 0.11, 0.11, 0.11, white, s * 0.11, 0.11, -0.05); b.box(h, 0.05, 0.05, 0.02, black, s * 0.11, 0.12, -0.115); }
      b.u.head = h;
    },
    turtle: (b) => {
      const shell = b.mat(0x4c6a2a, 0x7a5c28), skin = b.mat(0x8aa860, null), rim = b.mat(0xb09a58, null);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const j = b.joint(null, sx * 0.34, 0.14, sz * 0.26); b.box(j, 0.18, 0.12, 0.2, skin, 0, -0.07, 0); b.u.legs.push({ j: j, phase: sx * sz > 0 ? 0 : Math.PI }); }
      b.box(null, 0.74, 0.08, 0.82, rim, 0, 0.18, 0);
      b.box(null, 0.66, 0.18, 0.74, shell, 0, 0.3, 0);
      b.box(null, 0.46, 0.12, 0.54, shell, 0, 0.44, 0);
      const h = b.joint(null, 0, 0.22, -0.42);
      b.box(h, 0.22, 0.2, 0.26, skin, 0, 0.02, -0.1);
      eyes(b, h, 0.07, 0.07, -0.235, 0.04);
      b.u.head = h;
    },
    fish: (b) => {
      const body = b.mat(0x3c86c8, 0xf0a838), fin = b.mat(0xf08a30, null), black = b.mat(0x101010, null);
      b.box(null, 0.14, 0.22, 0.4, body, 0, 0.16, 0);
      b.box(null, 0.1, 0.14, 0.12, body, 0, 0.16, -0.25);
      b.box(null, 0.02, 0.1, 0.18, fin, 0, 0.31, 0.02);
      for (const s of [-1, 1]) b.box(null, 0.01, 0.045, 0.045, black, s * 0.052, 0.19, -0.27);
      const t = b.joint(null, 0, 0.16, 0.2);
      b.box(t, 0.03, 0.24, 0.14, fin, 0, 0, 0.08);
      b.u.tail = t;
    },
    skeleton: (b) => {
      const bone = b.mat(0xd9d6c8, null), dark = b.mat(0x2a2824, null);
      for (const s of [-1, 1]) {
        const j = b.joint(null, s * 0.11, 0.78, 0); b.box(j, 0.1, 0.78, 0.1, bone, 0, -0.39, 0); b.u.legs.push({ j: j, phase: s > 0 ? 0 : Math.PI });
        const a = b.joint(null, s * 0.3, 1.36, 0); b.box(a, 0.09, 0.66, 0.09, bone, 0, -0.3, 0); a.rotation.x = 1.3; b.u.arms.push({ j: a, phase: s > 0 ? Math.PI : 0 });
      }
      b.box(null, 0.09, 0.62, 0.09, bone, 0, 1.1, 0.04);
      for (let i = 0; i < 4; i++) b.box(null, 0.44 - i * 0.03, 0.06, 0.2, bone, 0, 1.36 - i * 0.13, 0);
      b.box(null, 0.3, 0.1, 0.16, bone, 0, 0.8, 0);
      const h = b.joint(null, 0, 1.44, 0);
      b.box(h, 0.4, 0.4, 0.4, bone, 0, 0.22, 0);
      for (const s of [-1, 1]) b.box(h, 0.1, 0.1, 0.02, dark, s * 0.09, 0.26, -0.205);
      b.box(h, 0.2, 0.04, 0.02, dark, 0, 0.11, -0.205);
      b.u.head = h;
    },
    chicken: (b) => {
      const feather = b.mat(0xf2efe6, null), wing = b.mat(0xd8d2c2, null), leg = b.mat(0xe0a032, null), red = b.mat(0xc8342c, null);
      b.box(null, 0.34, 0.32, 0.44, feather, 0, 0.4, 0.02);
      for (const s of [-1, 1]) {
        const w = b.joint(null, s * 0.19, 0.52, 0);
        b.box(w, 0.05, 0.22, 0.34, wing, 0, -0.1, 0.03);
        b.u.wings.push({ j: w, side: s });
        const j = b.joint(null, s * 0.09, 0.26, 0.04);
        b.box(j, 0.05, 0.24, 0.05, leg, 0, -0.12, 0);
        b.box(j, 0.13, 0.04, 0.16, leg, 0, -0.24, -0.04);
        b.u.legs.push({ j: j, phase: s > 0 ? 0 : Math.PI });
      }
      const h = b.joint(null, 0, 0.56, -0.18);
      b.box(h, 0.22, 0.3, 0.2, feather, 0, 0.1, -0.05);
      b.box(h, 0.12, 0.07, 0.13, leg, 0, 0.11, -0.21);
      b.box(h, 0.06, 0.1, 0.05, red, 0, 0.02, -0.17);
      b.box(h, 0.05, 0.08, 0.14, red, 0, 0.29, -0.04);
      for (const s of [-1, 1]) b.box(h, 0.02, 0.05, 0.05, b.mat(0x141418, null, 0), s * 0.112, 0.16, -0.08);
      b.u.head = h;
      b.box(null, 0.2, 0.22, 0.08, wing, 0, 0.52, 0.27).rotation.x = 0.35;
    }
  };

  // İki ayaklılar (oyuncu, zombi, köylü)
  // çizilmiş deri ve kumaş dokuları
  function paint(key, color, draw, w, hh) {
    if (texCache[key]) return texCache[key];
    const cv = document.createElement('canvas');
    cv.width = w || 128; cv.height = hh || 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#' + color.toString(16).padStart(6, '0');
    g.fillRect(0, 0, cv.width, cv.height);
    draw(g, cv.width, cv.height);
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 4;
    return (texCache[key] = t);
  }
  const speck = (g, w, hh, n, a) => {
    let s = 17;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a + ')'; g.fillRect(rnd() * w, rnd() * hh, 2, 2); }
  };
  const cloth = (color) => paint('cl' + color, color, (g, w, hh) => {
    for (let y = 0; y < hh; y += 3) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 3) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, 0, 1, hh); }
    speck(g, w, hh, 900, 0.08);
    for (let i = 0; i < 6; i++) {                       // kumaş kıvrımları
      const x = (i * 37 + 11) % w, gr = g.createLinearGradient(x - 9, 0, x + 9, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,.13)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - 9, (i % 3) * 20, 18, hh);
    }
  });
  // baş küresi: yüz dokunun u=0.75 boylamında (-z yönü)
  const faceTex = (skin, eye, hair, woman, beard) => paint(['f', skin, eye, hair, woman, beard].join(), skin, (g) => {
    speck(g, 1024, 512, 9000, 0.03);
    g.scale(2, 2);
    const cx = 384, E = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    const soft = (x, y, r, rgb, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const hx = '#' + hair.toString(16).padStart(6, '0'), ix = '#' + eye.toString(16).padStart(6, '0');
    for (const s of [-1, 1]) {
      const ex = cx + s * 25, ey = 128;
      g.save(); g.translate(ex, ey); g.scale(1.18, 1.18); g.translate(-ex, -ey);
      soft(ex, ey - 1, 18, '80,35,20', 0.28);                               // göz çukuru
      E(ex, ey, 9.6, 4.3, '#ece6de'); E(ex, ey, 4.3, 4.2, ix); E(ex, ey, 1.9, 2.1, '#110b09'); E(ex - 1.3, ey - 1.4, 1, 1, '#fff');
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(45,22,16,.9)'; g.lineWidth = woman ? 2.2 : 1.5;      // üst kirpik
      g.beginPath(); g.ellipse(ex, ey + 0.6, 10.2, 5.2, 0, Math.PI * 1.04, Math.PI * 1.96); g.stroke();
      g.strokeStyle = 'rgba(100,50,35,.45)'; g.lineWidth = 1;                    // alt kapak ve kıvrım
      g.beginPath(); g.ellipse(ex, ey - 0.4, 10, 5.2, 0, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
      g.beginPath(); g.ellipse(ex, ey - 0.5, 11, 8, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      g.restore();
      g.strokeStyle = hx; g.globalAlpha = 0.9;                                    // kaş: tek tek kıllar
      g.lineWidth = woman ? 1 : 1.3;
      for (let k = 0; k < 26; k++) { const t = k / 25, x = ex + s * (-11 + 24 * t), y = 117 - Math.sin(t * Math.PI * 0.85) * 4; g.beginPath(); g.moveTo(x, y + 1.6); g.lineTo(x + s * 2.6, y - (woman ? 0.4 : 1.6)); g.stroke(); }
      g.globalAlpha = 1;
      soft(cx + s * 36, 150, 20, '200,70,55', woman ? 0.24 : 0.13);              // yanak
      E(cx + s * 5.4, 160, 2.6, 1.5, 'rgba(60,24,16,.65)');                      // burun deliği
      g.strokeStyle = 'rgba(110,55,35,.35)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(cx + s * 5, 130); g.quadraticCurveTo(cx + s * 6, 148, cx + s * 10, 158); g.stroke();
    }
    soft(cx, 163, 16, '90,40,30', 0.2);
    const lip = woman ? '#ad4049' : '#98564b';
    g.fillStyle = lip;
    g.beginPath(); g.moveTo(cx - 15, 176); g.quadraticCurveTo(cx - 7, 170, cx, 172.5); g.quadraticCurveTo(cx + 7, 170, cx + 15, 176); g.quadraticCurveTo(cx, 177, cx - 15, 176); g.fill();
    g.beginPath(); g.moveTo(cx - 15, 176); g.quadraticCurveTo(cx, 186, cx + 15, 176); g.quadraticCurveTo(cx, 178, cx - 15, 176); g.fill();
    g.strokeStyle = 'rgba(60,18,16,.8)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(cx - 16, 175.5); g.quadraticCurveTo(cx, 178, cx + 16, 175.5); g.stroke();
    soft(cx, 182, 6, '255,220,200', 0.3);
    soft(cx, 193, 14, '90,40,30', 0.14);
    if (beard) { g.fillStyle = hx; let s = 5; for (let i = 0; i < 2600; i++) { s = (s * 16807) % 2147483647; const x = cx - 50 + (s % 101), y = 164 + ((s >> 8) % 52); if (Math.abs(x - cx) > 18 || y > 187 || (y < 170 && Math.abs(x - cx) < 18)) { g.globalAlpha = 0.5; g.fillRect(x, y, 1, 2); } } g.globalAlpha = 1; }
  }, 1024, 512);
  const hairTex = (color) => paint('h' + color, color, (g, w, hh) => {
    let s = 3;
    for (let i = 0; i < 1600; i++) {
      s = (s * 16807) % 2147483647;
      const x = s % w, y = (s >> 7) % hh;
      g.strokeStyle = i % 2 ? 'rgba(255,240,210,.16)' : 'rgba(0,0,0,.26)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y + 9, x + ((s >> 3) % 7) - 3, y + 20); g.stroke();
    }
  });

  // Yatay kesit halkalarından pürüzsüz gövde/uzuv: [y, yarıçapX, yarıçapZ, kaymaZ]
  function loft(rings, from, to) {
    const N = 28, a0 = from === undefined ? 0 : from, a1 = to === undefined ? Math.PI * 2 : to;
    // halkalar arasını yumuşat (Catmull-Rom)
    const R = [];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < 4; k++) {
      const t = k / 4, p0 = rings[Math.max(0, i - 1)], p1 = rings[i], p2 = rings[i + 1], p3 = rings[Math.min(rings.length - 1, i + 2)];
      R.push([0, 1, 2, 3].map(j => 0.5 * (2 * (p1[j] || 0) + ((p2[j] || 0) - (p0[j] || 0)) * t + (2 * (p0[j] || 0) - 5 * (p1[j] || 0) + 4 * (p2[j] || 0) - (p3[j] || 0)) * t * t + (3 * (p1[j] || 0) - (p0[j] || 0) - 3 * (p2[j] || 0) + (p3[j] || 0)) * t * t * t)));
    }
    R.push([0, 1, 2, 3].map(j => rings[rings.length - 1][j] || 0));
    const pos = [], uv = [], ix = [], y0 = R[0][0], y1 = R[R.length - 1][0];
    R.forEach((r) => {
      for (let i = 0; i <= N; i++) {
        const a = a0 + (a1 - a0) * i / N;
        pos.push(Math.sin(a) * Math.max(0, r[1]), r[0], Math.cos(a) * Math.max(0, r[2]) + r[3]);
        uv.push(i / N, (r[0] - y0) / (y1 - y0 || 1));
      }
    });
    const up = y1 > y0;
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      if (up) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    if (a1 - a0 > 6.28) {       // dikiş yerindeki normalleri birleştir
      const n = g.attributes.normal;
      for (let j = 0; j < R.length; j++) {
        const a = j * (N + 1), b = a + N;
        const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
        n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
      }
    }
    return g;
  }

  // Baş biçimi: birim yön (x,y,z) için yüzey noktası. Çene, burun, göz çukuru, dudak
  const HX = 0.092, HY = 0.128, HZ = 0.108;
  function headPoint(x, y, z, woman, plain) {
    const g = (v, s) => Math.exp(-(v * v) / (s * s));
    let px = x * HX, py = y * HY, pz = z * HZ;
    if (y < 0) {
      const t = -y;
      px *= 1 - (woman ? 0.34 : 0.22) * Math.pow(t, 2.4);
      if (z > 0) pz *= 1 - 0.34 * Math.pow(t, 1.6);       // ense
      py *= 1 - 0.04 * t;
    } else if (z > 0) pz *= 1.05;
    if (z < 0 && !plain) {
      const f = -z;
      let out = 0;
      out += 0.010 * g(x, 0.3) * g(y + 0.84, 0.13);                                  // çene ucu
      out -= 0.008 * (g(x - 0.3, 0.15) + g(x + 0.3, 0.15)) * g(y - 0.0, 0.11);       // göz çukurları
      out += 0.004 * g(y - 0.16, 0.08) * g(x, 0.55);                                  // kaş kemiği
      out += 0.004 * (g(x - 0.55, 0.2) + g(x + 0.55, 0.2)) * g(y + 0.14, 0.16);       // elmacık
      const along = Math.max(0, Math.min(1, (0.1 - y) / 0.45));                       // burun sırtı
      out += (woman ? 0.017 : 0.022) * along * g(x, 0.075 + along * 0.05) * (y > -0.34 ? 1 : g(y + 0.34, 0.055));
      out += 0.004 * g(x, 0.17) * (g(y + 0.50, 0.04) + g(y + 0.57, 0.045));          // dudaklar
      pz -= out * f;
    }
    return [px, py, pz];
  }
  function headGeo(woman) {
    const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const q = headPoint(p.getX(i), p.getY(i), p.getZ(i), woman); p.setXYZ(i, q[0], q[1], q[2]); }
    g.computeVertexNormals();
    return g;
  }
  // Saç/bere: baş yüzeyini saç çizgisine kadar saran kabuk. edge(c) → sınır yüksekliği (c: öne doğru 1, arkaya -1)
  function capGeo(woman, edge, thick) {
    const N = 64, M = 20, pos = [], uv = [], ix = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, c = -Math.cos(a);          // -z ön
      const lim = Math.acos(Math.max(-1, Math.min(1, edge(c))));
      const t = j / M * lim;
      const x = Math.sin(t) * Math.sin(a), y = Math.cos(t), z = Math.sin(t) * Math.cos(a);
      const q = headPoint(x, y, z, woman, true);
      const k = thick * (j === M ? 0.12 : Math.min(1, (M - j) / 4 + 0.3));
      pos.push(q[0] + x * k, q[1] + y * k, q[2] + z * k);
      uv.push(i / N * 3, 1 - j / M);
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      ix.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  }

  // El: avuç ve iki boğumlu parmaklar. Bilekten aşağı (-y) uzanır; s: sağ 1, sol -1
  function handParts(s, put) {
    put(loft([[0.01, 0.022, 0.029], [-0.035, 0.019, 0.040], [-0.075, 0.016, 0.041], [-0.092, 0.010, 0.034], [-0.096, 0.001, 0.001]]), 0, 0, 0, 0, 0);
    const len = [0.068, 0.078, 0.074, 0.058];
    for (let k = 0; k < 4; k++) {
      const z = -0.028 + k * 0.019, L = len[k];
      put(loft([[0, 0.0098, 0.0094], [-L * 0.45, 0.0086, 0.0084], [-L * 0.55, 0.0092, 0.0088], [-L * 0.93, 0.0074, 0.0072], [-L, 0.001, 0.001]]), -s * 0.002, -0.082, z, 0, -s * 0.14);
    }
    put(loft([[0, 0.014, 0.015], [-0.035, 0.0105, 0.011], [-0.066, 0.008, 0.008], [-0.072, 0.001, 0.001]]), -s * 0.006, -0.022, -0.031, 0.62, -s * 0.2);
  }

  // Birinci kişi kolu: dirsekten parmak uçlarına, -z yönüne uzanır (tek parça geometri)
  function armGeo() {
    const pos = [], nor = [];
    const put = (geo, x, y, z, rx, rz) => {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z);
      const g = geo.toNonIndexed(); g.applyMatrix4(m);
      pos.push.apply(pos, g.attributes.position.array); nor.push.apply(nor, g.attributes.normal.array);
    };
    put(loft([[0.27, 0.042, 0.048], [0.18, 0.046, 0.054], [0.06, 0.031, 0.037], [0, 0.022, 0.030]]), 0, 0, 0, 0, 0);
    handParts(1, (geo, x, y, z, rx, rz) => put(geo, x, y, z, rx, rz));
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.translate(0, -0.1, 0);
    out.rotateX(Math.PI / 2);      // kol ileri uzanır
    out.scale(1.15, 1.15, 1.15);
    return out;
  }

  // Gerçek insan oranlarında beden: yontulmuş baş, tek parça gövde, eklemli kol ve bacak
  function human(b, o) {
    const made = {};
    const col = (c) => made[c] || (made[c] = b.plain(c));
    const tex = (map) => { const mm = b.plain(0xffffff); mm.map = map; return mm; };
    const skin = tex(paint('sk' + o.skin, o.skin, (g, w, hh) => speck(g, w, hh, 1200, 0.035)));
    const shirt = tex(cloth(o.shirt)), pants = tex(cloth(o.pants)), shoe = col(o.shoe), hair = tex(hairTex(o.hair));
    hair.side = THREE.DoubleSide;
    const w = !!o.skirt;
    const add = (parent, geo, m, x, y, z, sx, sy, sz) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x || 0, y || 0, z || 0);
      if (sx !== undefined) mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      (parent || b.root).add(mesh);
      return mesh;
    };
    const ball = (p, r, m, x, y, z, sx, sy, sz) => add(p, new THREE.SphereGeometry(r, 20, 14), m, x, y, z, sx, sy, sz);
    const sleeveM = o.sleeves ? shirt : skin;
    for (const s of [-1, 1]) {
      const hip = b.joint(null, s * (w ? 0.084 : 0.088), 0.92, 0);
      add(hip, loft([[0.05, 0.02, 0.03], [0.0, 0.082, 0.092], [-0.12, 0.078, 0.086], [-0.28, 0.064, 0.068], [-0.42, 0.052, 0.056], [-0.455, 0.02, 0.02]]), pants);
      const knee = b.joint(hip, 0, -0.42, 0);
      add(knee, loft([[0.04, 0.02, 0.02], [0.0, 0.053, 0.056], [-0.1, 0.055, 0.064, 0.008], [-0.2, 0.049, 0.056, 0.006], [-0.34, 0.036, 0.038], [-0.42, 0.038, 0.042], [-0.43, 0.01, 0.01]]), o.shorts ? skin : pants);
      add(knee, loft([[-0.37, 0.045, 0.052], [-0.42, 0.050, 0.064, -0.008], [-0.455, 0.053, 0.108, -0.05], [-0.485, 0.052, 0.112, -0.052], [-0.488, 0.001, 0.001, -0.052]]), shoe);
      add(knee, loft([[-0.487, 0.056, 0.116, -0.052], [-0.503, 0.056, 0.116, -0.052], [-0.504, 0.001, 0.001, -0.052]]), col(0x1c140e));
      b.u.legs.push({ j: hip, phase: s > 0 ? 0 : Math.PI });
      b.u.knees.push({ j: knee, phase: s > 0 ? 0 : Math.PI });
      const sh = b.joint(null, s * (w ? 0.156 : 0.176), 1.41, 0);
      sh.rotation.z = s * 0.075;
      add(sh, loft([[0.048, 0.008, 0.008], [0.032, 0.048, 0.052], [-0.01, 0.060, 0.062], [-0.11, 0.047, 0.050], [-0.21, 0.040, 0.043], [-0.29, 0.034, 0.037], [-0.315, 0.008, 0.008]]), shirt);
      const elbow = b.joint(sh, 0, -0.29, 0);
      add(elbow, loft([[0.028, 0.008, 0.008], [0.0, 0.034, 0.037], [-0.07, 0.039, 0.041], [-0.16, 0.031, 0.032], [-0.25, 0.020, 0.028], [-0.265, 0.019, 0.027]]), sleeveM);
      if (o.sleeves) add(elbow, loft([[-0.225, 0.028, 0.034], [-0.262, 0.027, 0.033]]), shirt);
      else add(sh, loft([[-0.235, 0.043, 0.046], [-0.265, 0.042, 0.045]]), shirt);       // kıvrılmış kol
      handParts(s, (geo, x, y, z, rx, rz) => { const m = add(elbow, geo, skin, x, y - 0.262, z); m.rotation.set(rx, 0, rz); });
      b.u.arms.push({ j: sh, phase: s > 0 ? Math.PI : 0 });
      b.u.elbows.push({ j: elbow, phase: s > 0 ? Math.PI : 0 });
    }
    // gövde: bel, göğüs, omuz eğimi tek parçada
    const chest = w ? [[0.95, 0.145, 0.096], [1.06, 0.114, 0.082], [1.17, 0.132, 0.096, -0.006], [1.27, 0.150, 0.120, -0.018], [1.34, 0.158, 0.100, -0.004], [1.42, 0.170, 0.082], [1.465, 0.125, 0.066], [1.5, 0.052, 0.05]]
      : [[0.95, 0.146, 0.096], [1.06, 0.140, 0.090], [1.18, 0.158, 0.104], [1.29, 0.180, 0.118, -0.006], [1.38, 0.196, 0.108], [1.435, 0.188, 0.092], [1.48, 0.135, 0.072], [1.515, 0.058, 0.056]];
    add(null, loft(chest), shirt);
    add(null, loft([[0.80, 0.02, 0.02], [0.83, 0.11, 0.07], [0.88, w ? 0.168 : 0.156, 0.108], [0.95, w ? 0.158 : 0.150, 0.100], [0.99, w ? 0.135 : 0.146, 0.094]]), w ? shirt : pants);
    add(null, loft([[0.955, w ? 0.150 : 0.152, 0.101], [0.99, w ? 0.137 : 0.149, 0.097]]), col(0x2e241c));
    add(null, new THREE.BoxGeometry(0.046, 0.03, 0.01), col(0xc8a24a), 0, 0.972, -0.102);
    if (o.skirt) add(null, loft([[0.46, 0.235, 0.19], [0.66, 0.205, 0.155], [0.86, 0.192, 0.128], [0.95, 0.170, 0.112], [0.99, 0.128, 0.093]]), shirt);
    for (const s of [-1, 1]) add(null, new THREE.BoxGeometry(0.06, 0.022, 0.008), shirt, s * 0.038, w ? 1.468 : 1.482, -0.06).rotation.set(0.55, s * 0.35, -s * 0.6);   // yaka
    for (let k = 0; k < 4; k++) ball(null, 0.006, col(0xe8e2d0), 0, 1.37 - k * 0.09, -(w ? [0.104, 0.138, 0.106, 0.083] : [0.110, 0.123, 0.108, 0.094])[k]);
    add(null, loft([[1.47, 0.062, 0.060], [1.52, 0.046, 0.048], [1.59, 0.045, 0.047, -0.006]]), skin);
    // baş
    const h = b.joint(null, 0, 1.55, 0);
    const face = tex(faceTex(o.skin, o.eye || 0x4a2e1a, o.hair, w, !!o.beard));
    add(h, headGeo(w), face, 0, 0.115, -0.006);
    for (const s of [-1, 1]) {
      ball(h, 0.026, skin, s * 0.090, 0.11, 0.004, 0.42, 1.15, 0.8);        // kulak
      ball(h, 0.012, col(0x8a5644), s * 0.099, 0.11, -0.001, 0.25, 1.2, 0.75);
    }
    if (o.mustache) add(h, loft([[0.008, 0.001, 0.001], [0.004, 0.028, 0.008], [-0.006, 0.033, 0.009], [-0.011, 0.001, 0.001]]), hair, 0, 0.062, -0.107);
    // saç çizgisi: alında yüksek, yanlarda favori, ensede aşağı
    const edge = w ? (c) => c > 0.55 ? 0.62 : (c > 0.2 ? 0.62 - (0.55 - c) * 3.4 : -0.72) : (c) => c > 0.6 ? 0.66 - (1 - c) * 0.25 : (c > 0 ? 0.56 - (0.6 - c) * 0.85 : 0.05 + c * 0.55);
    add(h, capGeo(w, edge, w ? 0.016 : 0.011), hair, 0, 0.115, -0.006);
    if (o.long) add(h, loft([[-0.15, 0.001, 0.001, 0.052], [-0.12, 0.100, 0.030, 0.062], [0.0, 0.112, 0.050, 0.055], [0.11, 0.104, 0.070, 0.036], [0.19, 0.05, 0.05, 0.02]], Math.PI * 1.5, Math.PI * 2.5), hair);
    b.u.head = h;
    return { head: h, ball: ball, add: add, col: col, woman: w };
  }

  // Efe: Küp Dünya'nın kendi karakteri (kırmızı bere, hardal yelek, atkı)
  MAKE.player = (b, accent) => {
    const red = accent || 0xc23b32;
    const p = human(b, { skin: 0xc98d63, hair: 0x241c1a, shirt: 0xe8e2d2, pants: 0x4a5236, shoe: 0x3a281c, sleeves: false });
    const vest = p.col(0xd29a2e); vest.side = THREE.DoubleSide;
    p.add(null, loft([[0.99, 0.155, 0.102], [1.06, 0.148, 0.098], [1.18, 0.166, 0.112], [1.29, 0.188, 0.126, -0.006], [1.38, 0.201, 0.115], [1.44, 0.180, 0.098], [1.485, 0.118, 0.076]], -Math.PI + 0.42, Math.PI - 0.42), vest);
    const rm = p.col(red); rm.side = THREE.DoubleSide;
    p.add(null, new THREE.TorusGeometry(0.058, 0.022, 10, 22), rm, 0, 1.505, -0.004, 1, 1.15, 1).rotation.x = Math.PI / 2 + 0.12;
    p.add(null, loft([[1.22, 0.026, 0.008, -0.128], [1.36, 0.030, 0.012, -0.122], [1.48, 0.028, 0.016, -0.072]]), rm, 0.045, 0, 0);
    p.add(p.head, capGeo(false, (c) => c > 0 ? 0.56 + c * 0.1 : 0.5 + c * 0.2, 0.024), rm, 0, 0.12, -0.004, 1.03, 1.06, 1.03);
  };

  MAKE.zombie = (b) => {
    const p = human(b, { skin: 0x7ba362, hair: 0x34402a, shirt: 0x5b4a6b, pants: 0x4b453c, shoe: 0x25201c, eye: 0xd8d24a, sleeves: false });
    for (const s of [-1, 1]) p.ball(p.head, 0.008, p.col(0xe8e060), s * 0.028, 0.115, -0.103);
    b.u.reach = true;
  };

  // Nether yaratıkları (oyuna özgü)
  // Kor Bekçisi: kömürleşmiş bir savaşçı, göğsünde ve gözlerinde köz
  MAKE.bekci = (b) => {
    const p = human(b, { skin: 0x4a3a36, hair: 0x140c0a, shirt: 0x2c2224, pants: 0x1e1a1c, shoe: 0x0e0c0c, eye: 0xff8a20, sleeves: false, beard: true });
    const ember = p.col(0xff7a1c), iron = p.col(0x6a6c74);
    ember.emissive.setRGB(0.6, 0.25, 0);
    for (const s of [-1, 1]) {
      p.ball(p.head, 0.008, ember, s * 0.028, 0.115, -0.103);
      p.ball(null, 0.09, iron, s * 0.19, 1.43, 0, 1.1, 0.6, 1.1);
    }
    p.ball(null, 0.03, ember, 0, 1.3, -0.12, 1, 1.4, 0.5);
    p.add(p.head, loft([[0.17, 0.101, 0.118], [0.23, 0.087, 0.102], [0.262, 0.05, 0.06], [0.268, 0.001, 0.001]]), iron);
    const arm = b.u.arms[1].j;
    p.add(arm, new THREE.BoxGeometry(0.02, 0.055, 0.6), iron, 0, -0.62, -0.3);
    p.add(arm, new THREE.BoxGeometry(0.16, 0.035, 0.035), ember, 0, -0.62, -0.01);
  };
  // Kor Hayaleti: süzülen alev topağı, arkasında köz kuyrukları
  MAKE.hayalet = (b) => {
    const core = b.plain(0xff8a28), shell = b.plain(0x7a1e0c), eye = b.plain(0xfff2a0);
    core.emissive.setRGB(0.5, 0.2, 0);
    const add = (geo, m, x, y, z, parent) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); (parent || b.root).add(q); return q; };
    const flame = new THREE.SphereGeometry(0.6, 48, 36), fp = flame.attributes.position;
    for (let i = 0; i < fp.count; i++) {       // yukarı doğru yalazlanan alev biçimi
      const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i), a = Math.atan2(x, z);
      if (y > 0.1) { const t = (y - 0.1) / 0.5, k = 1 - t * t * 0.55, lick = Math.max(0, Math.sin(a * 5)) * t * t * 0.34; fp.setXYZ(i, x * k, y + t * t * 0.22 + lick, z * k); }
    }
    flame.computeVertexNormals();
    add(flame, core, 0, 1.2, 0);
    [[0.2, 0.3, 0.76], [-0.35, -0.2, 0.72]].forEach(r => {   // çevresindeki kararmış halkalar
      const ring = add(new THREE.TorusGeometry(r[2], 0.055, 10, 40), shell, 0, 1.12 + r[0] * 0.4, 0);
      ring.rotation.set(Math.PI / 2 + r[0], r[1], 0);
    });
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.09, 14, 10), eye, s * 0.22, 1.3, -0.58).scale.set(1.3, 0.55, 0.6);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, j = b.joint(null, Math.cos(a) * 0.25, 0.75, Math.sin(a) * 0.25);
      add(loft([[0.05, 0.13, 0.13], [-0.3, 0.08, 0.08], [-0.6 - (i % 2) * 0.2, 0.001, 0.001]]), core, 0, 0, 0, j);
      b.u.legs.push({ j: j, phase: a });
    }
  };

  // giyilen zırhı modele ekler / kaldırır. t: [kask, göğüslük, pantolon, bot] 0 yok, 1 demir, 2 elmas
  function armor(g, t) {
    const u = g.userData;
    for (const m of u.armorParts || []) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); }
    u.armorParts = [];
    const mats = {};
    const mat = (k) => mats[k] || (mats[k] = new THREE.MeshPhongMaterial({ color: k === 2 ? 0x4fd8dc : 0xbfc4cc, specular: 0xffffff, shininess: 60, side: THREE.DoubleSide }));
    const add = (parent, geo, k, x, y, z) => { const m = new THREE.Mesh(geo, mat(k)); m.position.set(x || 0, y || 0, z || 0); parent.add(m); u.armorParts.push(m); return m; };
    if (t[0] && u.head) add(u.head, capGeo(false, (c) => c > 0.6 ? 0.45 : -0.15, 0.026), t[0], 0, 0.12, -0.005);
    if (t[1]) {
      add(g, loft([[1.02, 0.172, 0.118], [1.18, 0.182, 0.13], [1.29, 0.202, 0.146, -0.006], [1.39, 0.215, 0.132], [1.45, 0.19, 0.11], [1.49, 0.11, 0.08]]), t[1]);
      for (const a of u.arms) add(a.j, loft([[0.07, 0.01, 0.01], [0.045, 0.062, 0.066], [-0.01, 0.076, 0.078], [-0.11, 0.058, 0.06]]), t[1]);
    }
    if (t[2]) {
      add(g, loft([[0.84, 0.15, 0.11], [0.93, 0.175, 0.122], [1.0, 0.163, 0.112]]), t[2]);
      for (const l of u.legs) add(l.j, loft([[0.0, 0.094, 0.104], [-0.2, 0.084, 0.09], [-0.38, 0.066, 0.072]]), t[2]);
    }
    if (t[3]) for (const k of u.knees) add(k.j, loft([[-0.28, 0.052, 0.056], [-0.4, 0.062, 0.076, -0.01], [-0.455, 0.066, 0.122, -0.05], [-0.49, 0.062, 0.124, -0.052]]), t[3]);
  }

  // her köylü farklı görünür
  MAKE.villager = (b) => {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const woman = Math.random() < 0.5;
    const p = human(b, {
      skin: pick([0xe8b894, 0xd2a17a, 0xb67c56, 0x8d5b3c]), hair: pick([0x1d1614, 0x4a2c18, 0x8a5a2a, 0xc9a050, 0x9a9690]),
      shirt: pick([0x8a5a34, 0x3f6a8a, 0x6a7a3a, 0x9a4a4a, 0x7a5a8a, 0xc7a056]), pants: pick([0x46403a, 0x5a4632, 0x33415a]),
      shoe: 0x35271d, sleeves: !woman, skirt: woman, long: woman, mustache: !woman && Math.random() < 0.5, beard: !woman && Math.random() < 0.3,
      eye: pick([0x3a2414, 0x2e4a6a, 0x3a5a34])
    });
    if (woman) { const ap = p.col(0xece4d0); ap.side = THREE.DoubleSide; p.add(null, loft([[0.56, 0.232, 0.19], [0.66, 0.212, 0.163], [0.86, 0.182, 0.126], [0.99, 0.135, 0.101]], Math.PI - 0.7, Math.PI + 0.7), ap); }
    else if (Math.random() < 0.55) {
      const straw = p.col(0xd4b25c);
      p.add(p.head, new THREE.CylinderGeometry(0.19, 0.19, 0.012, 32), straw, 0, 0.19, 0);
      p.add(p.head, loft([[0.19, 0.108, 0.122], [0.25, 0.096, 0.108], [0.272, 0.06, 0.07], [0.276, 0.001, 0.001]]), straw);
    }
    b.root.scale.setScalar(0.94 + Math.random() * 0.07);
  };

  function make(type, mats, accent) {
    const b = builder(mats);
    MAKE[type](b, accent);
    return b.root;
  }

  // speed: yatay hız; phase çağıran tarafça tutulur
  function animate(g, phase, speed, time) {
    const u = g.userData;
    const amp = Math.min(1, speed) * 0.65;
    for (const l of u.legs) l.j.rotation.x = Math.sin(phase + l.phase) * amp;
    for (const a of u.arms) a.j.rotation.x = u.reach ? 1.45 + Math.sin(time * 2 + a.phase) * 0.08 : Math.sin(phase + a.phase) * amp;
    for (const k of u.knees) k.j.rotation.x = -Math.max(0, Math.sin(k.phase + phase + 1.7)) * amp * 1.3;
    for (const e of u.elbows) e.j.rotation.x = u.reach ? 0.1 : 0.1 + Math.max(0, Math.sin(phase + e.phase)) * amp * 0.9;
    if (u.sit) {   // teknede oturma
      for (const l of u.legs) l.j.rotation.x = 1.45;
      for (const k of u.knees) k.j.rotation.x = -0.12;
    }
    if (u.tail) u.tail.rotation.z = Math.sin(time * 2.4) * 0.25;
    for (const w of u.wings) w.j.rotation.z = w.side * (speed > 0.2 ? Math.abs(Math.sin(phase * 1.6)) * 0.5 : 0);
  }

  KD.Models = { make: make, animate: animate, armGeo: armGeo, armor: armor };
})(window.KD || (window.KD = {}));
