// Ayrıntılı malzeme dokuları: her piksel için renk, yükseklik (kabartma), parlaklık ve ışıma üretir.
// Tamamı kodla hesaplanır ve kenarları birbirine dikişsiz oturur.
(function (KD) {
  'use strict';

  function hash(x, y, s) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const lit = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  // periyodik değer gürültüsü: u,v ∈ [0,1), px/py hücre sayısı
  function vn(u, v, px, py, s) {
    const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(mod(xi, px), mod(yi, py), s), b = hash(mod(xi + 1, px), mod(yi, py), s);
    const c = hash(mod(xi, px), mod(yi + 1, py), s), d = hash(mod(xi + 1, px), mod(yi + 1, py), s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fb(u, v, px, py, s, oct) {
    let a = 0, amp = 1, n = 0;
    for (let i = 0; i < oct; i++) { a += amp * vn(u, v, px << i, py << i, s + i * 17); n += amp; amp *= 0.55; }
    return a / n;
  }
  // periyodik voronoi: en yakın iki uzaklık ve hücre kimliği
  function cells(u, v, n, s) {
    const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y);
    let d1 = 9, d2 = 9, id = 0, cx = 0, cy = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = xi + i, gy = yi + j, wx = mod(gx, n), wy = mod(gy, n);
      const px = gx + 0.15 + hash(wx, wy, s) * 0.7, py = gy + 0.15 + hash(wx, wy, s + 5) * 0.7;
      const d = Math.hypot(x - px, y - py);
      if (d < d1) { d2 = d1; d1 = d; id = hash(wx, wy, s + 9); cx = x - px; cy = y - py; } else if (d < d2) d2 = d;
    }
    return { d1: d1, d2: d2, edge: d2 - d1, id: id, cx: cx, cy: cy };
  }
  const O = (c, h, sp, em) => ({ c: c, h: h, sp: sp || 0, em: em || 0 });

  const K = {
    // genel taneli malzeme
    noise: (s, u, v, sd) => {
      const n = fb(u, v, 6, 6, sd, 4), f = vn(u, v, 32, 32, sd + 3), a = (s.a || 12) / 14;
      return O(lit(s.c, 1 + (n - 0.5) * 0.45 * a + (f - 0.5) * 0.18 * a), n * 0.6 + f * 0.4, 0.05);
    },
    stone: (s, u, v, sd) => {
      const n = fb(u, v, 4, 4, sd, 5), f = vn(u, v, 32, 32, sd + 3);
      const w = fb(u, v, 5, 5, sd + 40, 3), crack = 1 - sm(0.0, 0.035, Math.abs(w - 0.5));
      const fleck = sm(0.78, 0.9, vn(u, v, 24, 24, sd + 8));
      let c = lit(s.c, 0.78 + n * 0.42 + (f - 0.5) * 0.16);
      c = mix(c, lit(s.c, 1.45), fleck * (s.fleck === undefined ? 0.4 : s.fleck));
      return O(lit(c, 1 - crack * 0.32), n * 0.8 + f * 0.2 - crack * 0.35, s.sp || 0.12);
    },
    dirt: (s, u, v, sd) => {
      const n = fb(u, v, 5, 5, sd, 4), p = cells(u, v, 9, sd + 2), f = vn(u, v, 32, 32, sd + 4);
      const peb = p.id > 0.72 ? sm(0.42, 0.22, p.d1) : 0;
      let c = lit(s.c, 0.7 + n * 0.55 + (f - 0.5) * 0.3);
      c = mix(c, lit([156, 140, 122], 0.75 + p.id * 0.4 - p.cy * 0.3), peb * 0.85);
      return O(c, n * 0.5 + f * 0.25 + peb * 0.7, 0.03);
    },
    sand: (s, u, v, sd) => {
      const g = vn(u, v, 64, 64, sd), n = fb(u, v, 4, 4, sd + 2, 3), bend = fb(u, v, 3, 3, sd + 6, 3);
      const r = Math.pow(Math.sin((v * 4 + u + bend * 2.2) * Math.PI * 2) * 0.5 + 0.5, 1.6);
      const p = cells(u, v, 11, sd + 4), peb = p.id > 0.86 ? sm(0.24, 0.1, p.d1) : 0;
      const spark = hash(Math.floor(u * 64), Math.floor(v * 64), sd + 9) > 0.975 ? 1 : 0;
      let c = lit(s.c, 0.84 + n * 0.14 + (g - 0.5) * 0.26 + r * 0.13 + spark * 0.16 - p.cy * peb * 0.5);
      c = mix(c, lit([176, 150, 116], 0.9 - p.cy * 0.5), peb * 0.8);
      return O(c, r * 0.55 + g * 0.2 + n * 0.2 + peb * 0.5, 0.1 + spark * 0.6);
    },
    snow: (s, u, v, sd) => {
      const n = fb(u, v, 4, 4, sd, 4), g = hash(Math.floor(u * 64), Math.floor(v * 64), sd + 1) > 0.965 ? 1 : 0;
      return O(mix(lit(s.c, 0.9), [255, 255, 255], sm(0.3, 0.75, n)), n * 0.55, 0.25 + g * 0.7);
    },
    grass: (s, u, v, sd) => {
      const n = fb(u, v, 4, 4, sd, 3), f = vn(u, v, 48, 48, sd + 3);
      let c = lit(s.c, 0.56 + n * 0.3 + (f - 0.5) * 0.3), h = f * 0.2;
      // üstten görülen çim: ince, uzun, her yöne yatmış yapraklar (dört kat)
      for (let i = 0; i < 4; i++) {
        const p = cells(mod(u + i * 0.29, 1), mod(v + i * 0.53, 1), 11, sd + i * 13);
        const ang = p.id * 6.283 * 3, ax = p.cx * Math.cos(ang) + p.cy * Math.sin(ang), ay = -p.cx * Math.sin(ang) + p.cy * Math.cos(ang);
        if (Math.abs(ax) < 0.72 && Math.abs(ay) < 0.13 * (1 - Math.abs(ax))  + 0.035) {
          const k = 0.7 + i * 0.13 + mod(p.id * 7, 1) * 0.26 + ax * 0.32;
          c = lit(s.c, k);
          if (mod(p.id * 13, 1) > 0.86) c = mix(c, [178, 172, 92], 0.55);
          h = 0.3 + i * 0.2 + ax * 0.2;
        }
      }
      c = mix(c, [142, 156, 70], sm(0.6, 0.82, fb(u, v, 3, 3, sd + 7, 3)) * 0.35);
      // yumuşak ve doygun: kartların altında zemin parlamasın
      c = mix(c, lit(s.c, 0.8), 0.35);
      return O(lit(c, 0.9), h * 0.7, 0.03);
    },
    grass_side: (s, u, v, sd) => {
      const d = 0.16 + vn(u, v, 16, 1, sd + 5) * 0.2 + vn(u, v, 48, 1, sd + 6) * 0.1;
      if (v < d) { const g = K.grass(s, u, v * 2 % 1, sd); g.c = lit(g.c, 1 - v * 0.6); g.h += 0.6; return g; }
      const e = K.dirt({ c: s.c2 }, u, v, sd + 11);
      if (v < d + 0.07) e.c = lit(e.c, 0.6);
      return e;
    },
    snow_side: (s, u, v, sd) => {
      const d = 0.2 + vn(u, v, 6, 1, sd + 5) * 0.18;
      if (v < d) { const g = K.snow(s, u, v, sd); g.h += 0.7 * sm(d, d - 0.1, v); return g; }
      const e = K.dirt({ c: s.c2 }, u, v, sd + 11);
      if (v < d + 0.06) e.c = lit(e.c, 0.65);
      return e;
    },
    log_side: (s, u, v, sd) => {
      const w = fb(u, v, 4, 3, sd, 3), x = u * 9 + w * 2.2;
      const ridge = Math.abs(mod(x, 1) - 0.5) * 2;
      const groove = sm(0.62, 1, ridge) * sm(0.25, 0.55, vn(u, v, 9, 6, sd + 2));
      const f = vn(u, v, 48, 12, sd + 3);
      const c = lit(s.c, 0.82 + w * 0.3 + (f - 0.5) * 0.35 - groove * 0.5);
      return O(c, 0.8 - groove * 0.9 + f * 0.2, 0.06);
    },
    birch: (s, u, v, sd) => {
      const n = fb(u, v, 3, 8, sd, 3), mark = sm(0.66, 0.74, fb(u, v, 5, 16, sd + 2, 2));
      return O(mix(lit(s.c, 0.9 + n * 0.18 + (vn(u, v, 40, 40, sd) - 0.5) * 0.08), [52, 46, 40], mark), 0.6 - mark * 0.5 + n * 0.2, 0.1);
    },
    log_top: (s, u, v, sd) => {
      const dx = u - 0.5, dy = v - 0.5, w = fb(u, v, 5, 5, sd, 3);
      const r = Math.hypot(dx, dy) + (w - 0.5) * 0.09, ring = Math.sin(r * 62) * 0.5 + 0.5;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.42) return K.log_side({ c: s.c2 }, u, v, sd);
      const ang = Math.atan2(dy, dx), split = sm(0.94, 1, Math.sin(ang * 5 + w * 9)) * sm(0.08, 0.3, r);
      return O(lit(s.c, 0.8 + ring * 0.28 - split * 0.4 + (vn(u, v, 48, 48, sd) - 0.5) * 0.18), ring * 0.3 + 0.4 - split * 0.4, 0.08);
    },
    planks: (s, u, v, sd) => {
      const row = Math.floor(v * 4), fy = v * 4 - row;
      const off = hash(row, 3, sd), seamX = Math.abs(mod(u - off + 0.5, 1) - 0.5);
      const tone = 0.86 + hash(row, Math.floor(mod(u - off, 1) * 1), sd + 1) * 0.26;
      const w = fb(u, v, 3, 8, sd + row, 3);
      const grain = Math.sin((fy * 3.2 + w * 3.4) * Math.PI * 2) * 0.5 + 0.5;
      const fine = vn(u, v, 6, 64, sd + 4);
      const kx = mod(u - hash(row, 9, sd) + 0.5, 1) - 0.5, ky = fy - 0.5;
      const knot = sm(0.09, 0.02, Math.hypot(kx, ky * 0.26));
      const gap = Math.max(sm(0.075, 0.015, Math.min(fy, 1 - fy)), sm(0.014, 0.004, seamX));
      const nail = sm(0.022, 0.012, Math.hypot(seamX - 0.04, (fy - 0.5) * 0.25));
      let c = lit(s.c, tone * (0.86 + grain * 0.18 + (fine - 0.5) * 0.24) * (1 - knot * 0.4) * (1 - gap * 0.55));
      c = mix(c, [72, 66, 62], nail);
      return O(c, 0.75 - gap * 0.7 + grain * 0.1 + nail * 0.2, 0.14 + nail * 0.5);
    },
    cobble: (s, u, v, sd) => {
      const w = (vn(u, v, 8, 8, sd + 20) - 0.5) * 0.06;
      const p = cells(mod(u + w, 1), mod(v + w, 1), 4, sd), gap = sm(0.16, 0.03, p.edge);
      const n = fb(u, v, 8, 8, sd + 2, 3), round = clamp(p.edge * 1.7, 0, 1);
      let c = lit(s.c, 0.68 + p.id * 0.55 + (n - 0.5) * 0.45 - (p.cx + p.cy) * 0.12);
      c = mix(c, lit(s.c, 0.34), gap);
      if (s.moss) { const m = sm(0.5, 0.66, fb(u, v, 4, 4, sd + 31, 4) + gap * 0.18); c = mix(c, lit([82, 124, 52], 0.7 + vn(u, v, 32, 32, sd) * 0.6), m); }
      return O(c, Math.sqrt(round) * 0.9 + n * 0.25, 0.1 * (1 - gap));
    },
    gravel: (s, u, v, sd) => {
      const p = cells(u, v, 8, sd), n = vn(u, v, 32, 32, sd + 2);
      const tint = p.id < 0.33 ? [150, 132, 112] : (p.id < 0.66 ? s.c : [104, 104, 110]);
      return O(lit(tint, 0.8 + p.id * 0.3 + (n - 0.5) * 0.3 - p.cy * 0.35 - sm(0.14, 0.02, p.edge) * 0.45), clamp(p.edge * 1.4, 0, 1) + n * 0.15, 0.12);
    },
    brick: (s, u, v, sd) => {
      const rows = s.rows || 4, row = Math.floor(v * rows), fy = v * rows - row;
      const x = u * 2 + (row % 2) * 0.5, col = mod(Math.floor(x), 2), fx = x - Math.floor(x);
      const e = Math.min(fx / 2, (1 - fx) / 2, fy / rows, (1 - fy) / rows) + (vn(u, v, 24, 24, sd + 9) - 0.5) * 0.016;
      const mortar = sm(0.03, 0.018, e), n = fb(u, v, 8, 8, sd, 4), pit = sm(0.74, 0.86, vn(u, v, 32, 32, sd + 4));
      const tone = 0.8 + hash(col, row, sd + 1) * 0.36;
      let c = lit(s.c, tone * (0.84 + n * 0.32) - pit * 0.18);
      if (s.moss) c = mix(c, [84, 122, 54], sm(0.52, 0.68, fb(u, v, 4, 4, sd + 31, 4)) * 0.9);
      c = mix(c, lit(s.c2, 0.86 + vn(u, v, 48, 48, sd + 6) * 0.28), mortar);
      return O(c, (1 - mortar) * (0.62 + sm(0.02, 0.07, e) * 0.3 + n * 0.14 - pit * 0.2), 0.1);
    },
    ore: (s, u, v, sd) => {
      const b = K.stone({ c: s.base }, u, v, sd), w = (vn(u, v, 10, 10, sd + 5) - 0.5) * 0.12;
      const p = cells(mod(u + w, 1), mod(v + w, 1), 4, sd + 3);
      if (p.id < 0.48) return b;
      const r = 0.2 + p.id * 0.22, inside = sm(r + 0.02, r - 0.04, p.d1);
      const facet = cells(u, v, 11, sd + 7);
      const g = lit(s.c, 0.65 + facet.id * 0.7 - p.cy * 0.35);
      return O(mix(mix(b.c, lit(b.c, 0.55), sm(r + 0.13, r, p.d1)), g, inside), b.h * (1 - inside) + inside * (0.8 + facet.edge * 0.4), b.sp + inside * 0.8, inside * (s.glow || 0));
    },
    polished: (s, u, v, sd) => {
      const n = fb(u, v, 5, 5, sd, 5), speck = vn(u, v, 40, 40, sd + 2);
      const e = Math.min(u, 1 - u, v, 1 - v), bev = sm(0.0, 0.05, e);
      const c = lit(s.c, 0.86 + n * 0.3 + (speck > 0.72 ? 0.16 : speck < 0.26 ? -0.16 : 0));
      return O(lit(c, 0.72 + bev * 0.28), bev * 0.6 + n * 0.05, 0.55);
    },
    marble: (s, u, v, sd) => {
      const w = fb(u, v, 3, 3, sd, 5), w2 = fb(u, v, 5, 5, sd + 8, 4);
      const vein = Math.pow(1 - Math.abs(Math.sin((u + v + w * 2.4) * Math.PI * 2)), 8);
      const hair = Math.pow(1 - Math.abs(Math.sin((u * 2 - v + w2 * 3) * Math.PI * 2)), 16);
      let c = lit(s.c, 0.93 + w2 * 0.14);
      c = mix(c, s.v || [128, 126, 132], clamp(vein * 0.85 + hair * 0.5, 0, 1));
      return O(c, 0.5 + w * 0.04, 0.75);
    },
    metal: (s, u, v, sd) => {
      const brush = vn(u, v, 4, 64, sd) * 0.6 + vn(u, v, 8, 32, sd + 1) * 0.4;
      const e = Math.min(u, 1 - u, v, 1 - v), bev = sm(0.04, 0.1, e);
      const sheen = Math.sin((u + v) * Math.PI * 2) * 0.09;
      const rivet = sm(0.045, 0.02, Math.hypot(Math.min(Math.abs(u - 0.16), Math.abs(u - 0.84)), Math.min(Math.abs(v - 0.16), Math.abs(v - 0.84))));
      return O(lit(s.c, 0.82 + brush * 0.26 + sheen + (1 - bev) * (u + v < 1 ? 0.22 : -0.25) + rivet * 0.2), bev * 0.5 + brush * 0.08 + rivet * 0.45, 0.95);
    },
    gem: (s, u, v, sd) => {
      const p = cells(u, v, 4, sd), shade = 0.62 + p.id * 0.62 - (p.cx - p.cy) * 0.35;
      const glint = sm(0.1, 0.0, p.edge);
      return O(mix(lit(s.c, shade), [255, 255, 255], glint * 0.45), p.d1 < 0.5 ? 1 - p.d1 : 0.4, 1, s.glow || 0);
    },
    wool: (s, u, v, sd) => {
      const a = Math.sin((u * 16 + vn(u, v, 8, 8, sd) * 1.6) * Math.PI), b = Math.sin((v * 16 + vn(u, v, 8, 8, sd + 1) * 1.6) * Math.PI);
      const t = Math.abs(a * b), f = vn(u, v, 48, 48, sd + 2), n = fb(u, v, 3, 3, sd + 3, 2);
      return O(lit(s.c, 0.74 + t * 0.26 + (f - 0.5) * 0.3 + n * 0.14), t * 0.6 + f * 0.3, 0.02);
    },
    leaves: (s, u, v, sd) => {
      let c = lit(s.c, 0.34), h = 0;
      for (let i = 0; i < 3; i++) {
        const p = cells(mod(u + i * 0.31, 1), mod(v + i * 0.17, 1), 5, sd + i * 7);
        const ang = p.id * 6.28, ax = p.cx * Math.cos(ang) + p.cy * Math.sin(ang), ay = -p.cx * Math.sin(ang) + p.cy * Math.cos(ang);
        if (p.id > 0.12 && Math.hypot(ax * 0.85, ay * 1.75) < 0.55) {
          const rib = sm(0.05, 0.0, Math.abs(ay));
          c = lit(s.c, 0.6 + i * 0.22 + p.id * 0.25 + ax * 0.22 + rib * 0.2);
          if (s.bloom && hash(Math.floor(u * 16), Math.floor(v * 16), sd) > 0.82) c = mix(c, s.bloom, 0.8);
          h = 0.35 + i * 0.25 - Math.abs(ay) * 0.3;
        }
      }
      return O(c, h, 0.1);
    },
    lava: (s, u, v, sd) => {
      const w = fb(u, v, 3, 3, sd + 1, 3), n = fb(u, v, 6, 6, sd + 3, 3);
      const vein = 1 - Math.min(1, Math.abs(Math.sin((u + v + w * 2.4) * Math.PI * 2)) * 1.25);   // akan parlak damarlar
      const hot = sm(0.1, 0.95, vein * 0.75 + (n - 0.5) * 1.1 + 0.15);
      const c = mix(mix([128, 30, 6], [232, 92, 12], sm(0.05, 0.55, hot)), [255, 204, 62], sm(0.55, 0.98, hot));
      return O(c, hot * 0.5, 0.2, 0.55 + hot * 0.45);
    },
    water: (s, u, v, sd) => O(lit(s.c, 0.85 + fb(u, v, 4, 4, sd, 3) * 0.35), 0.5, 0.9),
    glass: (s, u, v) => {
      const frame = Math.min(u, 1 - u, v, 1 - v) < 0.05;
      const glint = Math.abs(u + v - 0.55) < 0.025 || Math.abs(u + v - 0.68) < 0.01;
      return O(frame ? [176, 204, 214] : (glint ? [250, 254, 255] : s.c), frame ? 0.8 : 0.3, 0.9);
    },
    stained: (s, u, v) => {
      const frame = Math.min(u, 1 - u, v, 1 - v) < 0.055, glint = Math.abs(u + v - 0.55) < 0.03 || Math.abs(u + v - 0.7) < 0.012;
      return O(frame ? lit(s.c, 0.62) : (glint ? mix(s.c, [255, 255, 255], 0.65) : s.c), frame ? 0.8 : 0.3, 0.9);
    },
    concrete: (s, u, v, sd) => {
      const n = fb(u, v, 4, 4, sd, 4), f = vn(u, v, 56, 56, sd + 2);
      return O(lit(s.c, 0.95 + (n - 0.5) * 0.12 + (f - 0.5) * 0.07), n * 0.12, 0.12);
    },
    plaster: (s, u, v, sd) => {
      const n = fb(u, v, 10, 10, sd, 4), f = vn(u, v, 40, 40, sd + 2);
      return O(lit(s.c, 0.9 + (n - 0.5) * 0.18 + (f - 0.5) * 0.14), n * 0.45 + f * 0.2, 0.05);
    },
    asphalt: (s, u, v, sd) => {
      const f = hash(Math.floor(u * 64), Math.floor(v * 64), sd), n = fb(u, v, 3, 3, sd + 1, 3);
      let c = lit(s.c, 0.82 + n * 0.3 + (f > 0.85 ? 0.5 : f < 0.12 ? -0.25 : 0));
      if (s.line && Math.abs(u - 0.5) < 0.09) c = lit(s.line, 0.85 + n * 0.25);
      return O(c, f * 0.3, 0.1);
    },
    cross: (s, u, v, sd) => {
      const a = Math.abs(u - 0.5), b = Math.abs(v - 0.5), on = (a < 0.11 && b < 0.34) || (b < 0.11 && a < 0.34);
      const n = vn(u, v, 40, 40, sd);
      return O(lit(on ? s.c2 : s.c, 0.95 + n * 0.08), on ? 0.6 : 0.2, 0.3, on ? 0.15 : 0);
    },
    screen: (s, u, v, sd) => {
      if (Math.min(u, 1 - u) < 0.07 || v < 0.1 || v > 0.82) {
        const stand = v > 0.82 && Math.abs(u - 0.5) > (v > 0.93 ? 0.24 : 0.07);
        return O(stand ? [206, 208, 212] : [28, 30, 36], 0.6, 0.6);
      }
      const hill = v > 0.6 + Math.sin(u * 7) * 0.07, sun = Math.hypot(u - 0.72, v - 0.3) < 0.09;
      const c = s.code ? (mod(v * 12, 1) < 0.45 && u < 0.2 + hash(Math.floor(v * 12), 3, sd) * 0.7 ? [110, 232, 140] : [14, 24, 34])
        : (sun ? [255, 226, 120] : hill ? [64, 158, 84] : [92, 170, 236]);
      return O(c, 0.3, 0.9, 0.55);
    },
    shelf: (s, u, v, sd) => {
      const row = Math.floor(v * 3), fy = v * 3 - row;
      if (fy > 0.84 || Math.min(u, 1 - u) < 0.05) return O(s.c, 0.8, 0.2);
      const k = Math.floor(u * 6), fx = u * 6 - k, h = 0.25 + hash(k, row, sd) * 0.35;
      if (fy < h || fx < 0.12 || fx > 0.88) return O(lit(s.c, 0.42), 0.1, 0.05);
      const goods = [[214, 72, 60], [240, 190, 60], [70, 140, 210], [90, 170, 80], [235, 232, 225], [170, 90, 170]];
      const c = goods[Math.floor(hash(k, row, sd + 4) * 6)];
      return O(lit(c, fy > 0.6 && fy < 0.72 ? 1.25 : 0.95), 0.6, 0.4);
    },
    fridge: (s, u, v) => {
      const gap = Math.abs(v - 0.38) < 0.014 || Math.min(u, 1 - u, v, 1 - v) < 0.025;
      const handle = u > 0.14 && u < 0.2 && ((v > 0.14 && v < 0.32) || (v > 0.45 && v < 0.68));
      return O(handle ? [110, 114, 122] : gap ? [140, 146, 154] : lit(s.c, 0.94 + (u > 0.7 && u < 0.78 ? 0.08 : 0)), handle ? 0.9 : gap ? 0.2 : 0.6, 0.85);
    },
    window: (s, u, v) => {
      const e = Math.min(u, 1 - u, v, 1 - v), bar = e < 0.07 || Math.abs(u - 0.5) < 0.035 || Math.abs(v - 0.5) < 0.035;
      const glint = Math.abs(u + v - 0.62) < 0.05;
      return O(bar ? s.c2 : (glint ? mix(s.c, [255, 255, 255], 0.55) : lit(s.c, 1.1 - v * 0.3)), bar ? 0.8 : 0.3, bar ? 0.3 : 0.95);
    },
    vent: (s, u, v) => {
      const slot = v > 0.2 && v < 0.8 && u > 0.12 && u < 0.88 && mod(v * 8, 1) < 0.5;
      return O(lit(s.c, slot ? 0.38 : 0.95 + mod(v * 8, 1) * 0.08), slot ? 0.1 : 0.7, 0.5);
    },
    sign: (s, u, v, sd) => {
      const frame = Math.min(u, 1 - u, v, 1 - v) < 0.07;
      const k = Math.floor(u * 7), bar = v > 0.34 && v < 0.66 && k > 0 && k < 6 && mod(u * 7, 1) < 0.66 && hash(k, Math.floor(v * 9), sd) > 0.25;
      return O(frame ? [240, 236, 220] : bar ? [255, 250, 235] : s.c, frame ? 0.8 : bar ? 0.6 : 0.3, 0.4, bar ? 0.6 : 0.2);
    },
    clock: (s, u, v) => {
      const r = Math.hypot(u - 0.5, v - 0.5), a = Math.atan2(v - 0.5, u - 0.5);
      const tick = r > 0.3 && r < 0.36 && Math.abs(mod(a / Math.PI * 6 + 0.5, 1) - 0.5) < 0.12;
      const hand = (Math.abs(u - 0.5) < 0.022 && v < 0.52 && v > 0.2) || (Math.abs(v - 0.5) < 0.028 && u > 0.48 && u < 0.7);
      return O(hand || tick ? [30, 30, 36] : r < 0.38 ? [246, 244, 236] : r < 0.43 ? [190, 150, 70] : s.c, r < 0.43 ? 0.7 : 0.3, 0.3);
    },
    ice: (s, u, v, sd) => {
      const w = fb(u, v, 3, 3, sd, 4), crack = sm(0.04, 0.0, cells(mod(u + w * 0.2, 1), v, 3, sd + 2).edge);
      return O(mix(lit(s.c, 0.86 + w * 0.28), [240, 250, 255], crack * 0.8), 0.5 - crack * 0.2, 0.85);
    },
    roof: (s, u, v, sd) => {
      const rows = 4, row = Math.floor(v * rows), fy = v * rows - row;
      const x = u * 4 + (row % 2) * 0.5, fx = x - Math.floor(x), id = hash(mod(Math.floor(x), 4), row, sd);
      const curve = Math.sin(fx * Math.PI), edge = fy > 0.8 - (1 - curve) * 0.2 ? 1 : 0;
      const n = fb(u, v, 8, 8, sd + 2, 3);
      return O(lit(s.c, (0.62 + curve * 0.42 + id * 0.18 + (n - 0.5) * 0.3) * (edge ? 0.55 : 0.8 + fy * 0.3)), curve * 0.5 + fy * 0.5 - edge * 0.4, 0.22);
    },
    tiles: (s, u, v, sd) => {
      const i = Math.floor(u * 2), j = Math.floor(v * 2), fx = u * 2 - i, fy = v * 2 - j;
      const e = Math.min(fx, 1 - fx, fy, 1 - fy), grout = sm(0.045, 0.02, e), w = fb(u, v, 4, 4, sd, 4);
      const base = (i + j) % 2 ? s.c2 : s.c;
      return O(mix(lit(base, 0.9 + w * 0.2), [110, 106, 100], grout), (1 - grout) * (0.6 + sm(0.02, 0.1, e) * 0.2), 0.6 * (1 - grout));
    },
    parquet: (s, u, v, sd) => {
      const i = Math.floor(u * 2), j = Math.floor(v * 2), flip = (i + j) % 2;
      const a = flip ? u * 8 : v * 8, k = Math.floor(a), f = a - k;
      const w = fb(flip ? u : v, flip ? v : u, 12, 3, sd + k, 3);
      const gap = Math.max(sm(0.09, 0.02, Math.min(f, 1 - f)), sm(0.02, 0.006, Math.min(mod(u, 0.5), mod(v, 0.5))));
      return O(lit(s.c, (0.8 + hash(k, i * 2 + j, sd) * 0.3 + (w - 0.5) * 0.35) * (1 - gap * 0.45)), 0.7 - gap * 0.6, 0.45);
    },
    strata: (s, u, v, sd) => {
      const w = fb(u, v, 3, 3, sd, 3), y = v * 6 + w * 0.9, band = hash(mod(Math.floor(y), 6), 1, sd), f = vn(u, v, 48, 48, sd + 2);
      const line = sm(0.12, 0.02, mod(y, 1));
      return O(lit(s.c, 0.82 + band * 0.32 + (f - 0.5) * 0.24 - line * 0.2), band * 0.4 + f * 0.25 - line * 0.3, 0.08);
    },
    columns: (s, u, v, sd) => {
      const p = cells(u, v, 3, sd), gap = sm(0.09, 0.02, p.edge), n = fb(u, v, 8, 8, sd + 2, 4);
      return O(lit(s.c, 0.75 + p.id * 0.3 + n * 0.35 - gap * 0.45), (1 - gap) * (0.6 + p.id * 0.3) + n * 0.2, 0.15);
    },
    moss: (s, u, v, sd) => {
      const p = cells(u, v, 9, sd), f = vn(u, v, 40, 40, sd + 2), n = fb(u, v, 4, 4, sd + 3, 3);
      return O(lit(s.c, 0.55 + n * 0.4 + (1 - p.d1) * 0.4 + (f - 0.5) * 0.35), (1 - p.d1) * 0.7 + f * 0.3, 0.03);
    },
    mud: (s, u, v, sd) => {
      const n = fb(u, v, 4, 4, sd, 4), wet = sm(0.55, 0.68, n);
      return O(lit(s.c, 0.85 + n * 0.3 - wet * 0.22 + (vn(u, v, 32, 32, sd) - 0.5) * 0.18), n * 0.5 * (1 - wet) + 0.2, 0.1 + wet * 0.8);
    },
    farm: (s, u, v, sd) => {
      const fur = Math.sin(u * Math.PI * 8), d = K.dirt(s, u, v, sd);
      d.c = lit(d.c, 0.82 + fur * 0.22); d.h = d.h * 0.4 + fur * 0.4 + 0.4;
      return d;
    },
    path: (s, u, v, sd) => {
      const d = K.dirt(s, u, v, sd), p = cells(u, v, 6, sd + 4);
      if (p.id > 0.74 && p.d1 < 0.3) { d.c = lit([142, 128, 108], 0.8 + p.id * 0.2 - p.cy * 0.3); d.h = 0.8; }
      return d;
    },
    cactus: (s, u, v, sd) => {
      const rib = Math.abs(Math.sin(u * Math.PI * 5)), n = fb(u, v, 8, 8, sd, 3);
      const sx = mod(u * 5 + 0.5, 1) - 0.5, sy = mod(v * 6 + Math.floor(u * 5 + 0.5) * 0.37, 1) - 0.5;
      const spine = sm(0.13, 0.05, Math.hypot(sx, sy)) * (rib < 0.5 ? 1 : 0);
      return O(mix(lit(s.c, 0.6 + rib * 0.6 + (n - 0.5) * 0.3), [232, 224, 180], spine), rib * 0.8 + spine * 0.4, 0.2);
    },
    gourd: (s, u, v, sd) => {
      const rib = Math.abs(Math.sin(u * Math.PI * 6)), n = fb(u, v, 5, 5, sd, 4);
      const stripe = s.stripe ? sm(0.45, 0.75, Math.sin((u * 6 + n * 1.2) * Math.PI * 2)) : 0;
      return O(mix(lit(s.c, 0.66 + rib * 0.42 + (n - 0.5) * 0.45), [38, 84, 32], stripe * 0.75), rib * 0.8, 0.35);
    },
    hay: (s, u, v, sd) => {
      const a = vn(u, v, 48, 5, sd), b = vn(u, v, 24, 9, sd + 2), band = Math.abs(v - 0.25) < 0.05 || Math.abs(v - 0.75) < 0.05;
      if (band) return O(lit([126, 72, 40], 0.85 + b * 0.3), 0.9, 0.08);
      return O(lit(s.c, 0.55 + a * 0.6 + b * 0.25), a, 0.12);
    },
    lamp: (s, u, v, sd) => {
      const frame = Math.min(u, 1 - u, v, 1 - v) < 0.1 || Math.abs(u - 0.5) < 0.035 || Math.abs(v - 0.5) < 0.035;
      if (frame) return O(lit([84, 62, 40], 0.8 + vn(u, v, 16, 16, sd) * 0.4), 0.9, 0.4);
      const d = Math.hypot(u - 0.5, v - 0.5);
      return O(mix([255, 246, 190], s.c, sm(0.0, 0.55, d)), 0.3, 0.3, 1);
    },
    portal: (s, u, v, sd) => {
      const n = fb(u, v, 3, 3, sd + 2, 4), swirl = Math.abs(Math.sin((Math.hypot(u - 0.5, v - 0.5) * 3 + n * 2.2 + u * 0.5) * Math.PI * 2));
      const hot = sm(0.55, 1, 1 - swirl);
      return O(mix(lit(s.c, 0.55 + n * 0.8), [232, 170, 255], hot * 0.75), 0.5, 0.2, 0.5 + hot * 0.4);
    },
    chest: (s, u, v, sd) => {
      const w = K.planks(s, u, v, sd), e = Math.min(u, 1 - u, v, 1 - v);
      if (e < 0.07) { w.c = lit(w.c, 0.45); w.h = 1; }
      else if (!s.lid) {
        if (Math.abs(v - 0.38) < 0.03) { w.c = lit(w.c, 0.4); w.h = 0.1; }
        if (Math.abs(u - 0.5) < 0.08 && Math.abs(v - 0.44) < 0.12) { w.c = [214, 190, 110]; w.h = 1; w.sp = 0.9; }
      }
      return w;
    },
    glowstone: (s, u, v, sd) => {
      const p = cells(u, v, 5, sd), core = sm(0.6, 0.1, p.d1);
      return O(mix(lit(s.c, 0.55 + p.id * 0.4), [255, 250, 205], core * 0.8), clamp(p.edge, 0, 1), 0.2, 0.55 + core * 0.45);
    },
    books: (s, u, v, sd) => {
      if (v < 0.08 || v > 0.92 || Math.abs(v - 0.5) < 0.05) return K.planks(s, u, v, sd);
      const shelf = v < 0.5 ? 0 : 1, x = u * 9, i = Math.floor(x), fx = x - i, id = hash(i, shelf, sd);
      const top = (shelf ? 0.55 : 0.08) + id * 0.09;
      if (v < top) return O([44, 30, 20], 0.05, 0);
      const col = [[140, 42, 38], [38, 70, 130], [52, 104, 52], [168, 132, 46], [96, 54, 112], [52, 48, 46]][Math.floor(hash(i, shelf, sd + 2) * 6)];
      const gold = Math.abs(v - top - 0.07) < 0.012 || Math.abs(v - top - 0.1) < 0.008;
      const curve = Math.sin(fx * Math.PI);
      return O(gold ? [214, 180, 90] : lit(col, 0.55 + curve * 0.6), 0.3 + curve * 0.6, gold ? 0.8 : 0.2);
    },
    table: (s, u, v, sd) => {
      const w = K.planks(s, u, v, sd), e = Math.min(u, 1 - u, v, 1 - v);
      if (e < 0.08) { w.c = lit(w.c, 0.55); w.h = 1; }
      else if (Math.abs(u - 0.5) < 0.012 || Math.abs(v - 0.5) < 0.012) { w.c = lit(w.c, 0.5); w.h = 0.2; }
      return w;
    },
    furnace: (s, u, v, sd) => {
      const b = K.brick({ c: s.c, c2: [70, 70, 72] }, u, v, sd);
      if (u > 0.2 && u < 0.8 && v > 0.5 && v < 0.84) {
        const f = fb(u, v, 8, 8, sd + 4, 3), heat = sm(0.62, 0.86, v) * sm(0.35, 0.7, f);
        return O(mix([26, 20, 18], [255, 150, 40], heat), 0.05, 0.05, heat);
      }
      if (u > 0.15 && u < 0.85 && v > 0.44 && v < 0.89) { b.c = [96, 92, 90]; b.h = 1; b.sp = 0.6; }
      return b;
    },
    door: (s, u, v, sd) => {
      const w = K.planks(s, v, u, sd), e = Math.min(u, 1 - u);
      const rail = e < 0.12 || (s.top ? v < 0.1 || v > 0.9 : v > 0.88 || v < 0.1);
      if (rail) { w.c = lit(w.c, 0.72); w.h = 1; }
      if (s.top && u > 0.2 && u < 0.8 && v > 0.18 && v < 0.6) {
        if (Math.abs(u - 0.5) < 0.03 || Math.abs(v - 0.39) < 0.025) return O(lit(w.c, 0.7), 0.9, 0.1);
        return O((u + v) % 0.3 < 0.04 ? [236, 248, 255] : [150, 198, 224], 0.2, 0.95);
      }
      if (!s.top && Math.hypot(u - 0.8, v - 0.14) < 0.055) return O([232, 196, 84], 1, 1);
      return w;
    },
    blanket: (s, u, v, sd) => {
      const w = K.wool(s, u, v, sd);
      if (Math.abs(u - 0.18) < 0.03 || Math.abs(u - 0.82) < 0.03) w.c = lit(w.c, 1.35);
      w.h = w.h * 0.4 + fb(u, v, 3, 3, sd + 5, 2) * 0.6;
      return w;
    },
    pillow: (s, u, v, sd) => {
      if (v > 0.55) return K.blanket(s, u, v, sd);
      const p = Math.sin(clamp((u - 0.1) / 0.8, 0, 1) * Math.PI) * Math.sin(clamp((v - 0.04) / 0.48, 0, 1) * Math.PI);
      const w = K.wool({ c: [238, 236, 228] }, u, v, sd);
      w.c = lit(w.c, 0.82 + Math.sqrt(p) * 0.22); w.h = Math.sqrt(p);
      return w;
    },
    bedside: (s, u, v, sd) => {
      if (v < 0.5) return K.wool(s, u, v, sd);
      if (v < 0.56) return K.wool({ c: [238, 236, 228] }, u, v, sd);
      return K.planks({ c: [142, 102, 62] }, u, v, sd);
    }
  };

  // yiyecek ve porselen dokuları
  Object.assign(K, {
    porcelain: (s, u, v, sd) => {
      const d = Math.hypot(u - 0.5, v - 0.5), ring = Math.abs(d - 0.4) < 0.025;
      return O(ring ? [70, 108, 176] : lit(s.c, 0.95 + fb(u, v, 4, 4, sd, 3) * 0.1), ring ? 0.7 : 0.5, 0.85);
    },
    bun: (s, u, v, sd) => {
      const n = fb(u, v, 5, 5, sd, 4), p = cells(u, v, 9, sd + 2);
      let c = lit(s.c, 0.8 + n * 0.4);
      const seed = s.seeds && p.id > 0.55 && p.d1 < 0.2;
      return O(seed ? [246, 232, 190] : c, seed ? 0.9 : n * 0.5, 0.2);
    },
    meat: (s, u, v, sd) => {
      const n = fb(u, v, 7, 7, sd, 4), p = cells(u, v, 7, sd + 3), char = sm(0.55, 0.7, fb(u, v, 3, 3, sd + 9, 3));
      return O(lit(mix(lit(s.c, 0.7 + n * 0.55 + p.id * 0.15), [52, 28, 16], char * 0.55), 1), p.edge * 0.6 + n * 0.4, 0.3);
    },
    pizza: (s, u, v, sd) => {
      const d = Math.hypot(u - 0.5, v - 0.5), n = fb(u, v, 6, 6, sd, 4);
      if (d > 0.41) return O(lit([206, 142, 66], 0.8 + n * 0.4), 0.9, 0.15);
      const p = cells(u, v, 5, sd + 4), q = cells(u, v, 8, sd + 8);
      if (p.id > 0.55 && p.d1 < 0.34) return O(lit([182, 46, 34], 0.85 + n * 0.3), 0.75, 0.5);
      if (q.id > 0.72 && q.d1 < 0.22) return O([62, 120, 50], 0.7, 0.2);
      return O(mix([236, 188, 74], [250, 224, 140], sm(0.45, 0.65, n)), n * 0.6, 0.45);
    },
    icing: (s, u, v, sd) => {
      const n = fb(u, v, 5, 5, sd, 3), p = cells(u, v, 7, sd + 2);
      if (p.id > 0.75 && p.d1 < 0.22) return O([200, 36, 56], 1, 0.9);
      return O(lit(s.c, 0.92 + n * 0.14), n * 0.6, 0.5);
    },
    sponge: (s, u, v, sd) => {
      const n = vn(u, v, 24, 24, sd), layer = Math.abs(mod(v * 3, 1) - 0.5) < 0.1;
      return O(layer ? [236, 120, 140] : lit(s.c, 0.85 + n * 0.3), n, 0.1);
    },
    cookie: (s, u, v, sd) => {
      const n = fb(u, v, 6, 6, sd, 4), p = cells(u, v, 6, sd + 5);
      if (p.id > 0.5 && p.d1 < 0.25) return O(lit([76, 44, 26], 0.8 + p.id * 0.3), 1, 0.35);
      return O(lit(s.c, 0.8 + n * 0.4), n * 0.6, 0.1);
    }
  });

  // size×size doku: c (RGB), h (yükseklik), sp (parlaklık), em (ışıma)
  function render(spec, seed, size) {
    const n = size * size;
    const col = new Float32Array(n * 3), h = new Float32Array(n), sp = new Float32Array(n), em = new Float32Array(n);
    const fn = K[spec.k] || K.noise;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const o = fn(spec, (x + 0.5) / size, (y + 0.5) / size, seed), i = y * size + x;
      col[i * 3] = o.c[0]; col[i * 3 + 1] = o.c[1]; col[i * 3 + 2] = o.c[2];
      h[i] = o.h; sp[i] = o.sp; em[i] = o.em;
    }
    return { col: col, h: h, sp: sp, em: em };
  }

  KD.Tex = { render: render };
})(window.KD || (window.KD = {}));
