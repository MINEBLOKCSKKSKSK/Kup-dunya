/* Küp Dünya — sohbet komutları ve hazır yapılar */
(function (KD) {
  'use strict';
  const W = KD.World, G = KD.Game, P = G.P, BL = W.BL, IT = W.IT, X = W.B;

  // ---------- Malzemeler ----------
  const A = BL.AIR;
  const M = {
    white: X['Beyaz Beton'], lgray: X['Açık Gri Beton'], gray: X['Gri Beton'], black: X['Siyah Beton'], red: X['Kırmızı Beton'],
    orange: X['Turuncu Beton'], yellow: X['Sarı Beton'], green: X['Yeşil Beton'], blue: X['Mavi Beton'], teal: X['Turkuaz Beton'],
    purple: X['Mor Beton'], pink: X['Pembe Beton'],
    glassW: X['Beyaz Cam'], glassR: X['Kırmızı Cam'], glassY: X['Sarı Cam'], glassB: X['Mavi Cam'], glassT: X['Turkuaz Cam'],
    plasterW: X['Beyaz Sıva'], plasterC: X['Bej Sıva'], plasterG: X['Gri Sıva'], plasterB: X['Mavi Sıva'], plasterS: X['Somon Sıva'],
    road: X['Asfalt'], line: X['Yol Çizgisi'], pave: X['Kaldırım Karosu'], pool: X['Havuz Karosu'], tileB: X['Mavi Fayans'], tileG: X['Yeşil Fayans'],
    gold: X['Altın Karo'], qbrick: X['Kuvars Tuğla'], column: X['Kuvars Sütun'], castle: X['Kale Taşı'], castle2: X['Koyu Kale Taşı'],
    roofK: X['Siyah Kiremit'], woodW: X['Beyaz Tahta'], woodG: X['Gri Tahta'], woodR: X['Kızıl Tahta'], steel: X['Çelik Panel'], steel2: X['Koyu Çelik'],
    win: X['Modern Pencere'], winW: X['Beyaz Pencere'], cross: X['Hastane Artısı'], tv: X['Televizyon'], pc: X['Bilgisayar'],
    shelf: X['Market Rafı'], fridge: X['Buzdolabı'], vent: X['Havalandırma'], signR: X['Kırmızı Tabela'], signB: X['Mavi Tabela'], clock: X['Saat'],
    neonW: X['Beyaz Neon'], neonP: X['Pembe Neon'], neonG: X['Yeşil Neon']
  };
  const FWD = [[0, -1], [-1, 0], [0, 1], [1, 0]];
  const dirOf = (x, z) => FWD.findIndex((f) => f[0] === x && f[1] === z);

  // ---------- Yapı kurucu ----------
  // u: sağa, y: yukarı, w: oyuncudan ileriye. Ön yüz (w = 0) oyuncuya bakar.
  function builder() {
    const dir = ((Math.round(P.yaw / (Math.PI / 2)) % 4) + 4) % 4;
    const f = FWD[dir], r = [-f[1], f[0]];
    const y0 = Math.max(2, Math.min(W.H - 30, Math.floor(P.y) - 1));
    const ox = Math.floor(P.x) + f[0] * 3, oz = Math.floor(P.z) + f[1] * 3;
    const cells = new Map();
    const b = {
      y0: y0,
      set(u, y, w, id) {
        const x = ox + r[0] * u + f[0] * w, z = oz + r[1] * u + f[1] * w, yy = y0 + y;
        if (yy < 1 || yy >= W.H || id === undefined) return;
        cells.set(x + ',' + yy + ',' + z, [x, yy, z, id]);
      },
      fill(u0, ya, w0, u1, yb, w1, id) {
        for (let u = u0; u <= u1; u++) for (let y = ya; y <= yb; y++) for (let w = w0; w <= w1; w++) b.set(u, y, w, id);
      },
      walls(u0, ya, w0, u1, yb, w1, id) {
        b.fill(u0, ya, w0, u1, yb, w0, id); b.fill(u0, ya, w1, u1, yb, w1, id);
        b.fill(u0, ya, w0, u0, yb, w1, id); b.fill(u1, ya, w0, u1, yb, w1, id);
      },
      // alanı temizle ve altını sağlamlaştır
      site(u0, w0, u1, w1, height, floor) {
        b.fill(u0, 1, w0, u1, height, w1, A);
        for (let u = u0; u <= u1; u++) for (let w = w0; w <= w1; w++) {
          for (let d = 1; d <= 6; d++) {
            const x = ox + r[0] * u + f[0] * w, z = oz + r[1] * u + f[1] * w;
            const cur = W.blockAt(x, y0 - d, z);
            if (cur !== A && cur !== BL.WATER) break;
            b.set(u, -d, w, BL.DIRT);
          }
          b.set(u, 0, w, floor === undefined ? BL.GRASS : floor);
        }
      },
      // face: 'f' ön, 'b' arka, 'l' sol, 'r' sağ (kapının baktığı dış yön)
      door(u, y, w, face) {
        const v = face === 'f' ? [-f[0], -f[1]] : face === 'b' ? f : face === 'l' ? [-r[0], -r[1]] : r;
        const d = dirOf(v[0], v[1]);
        b.set(u, y, w, BL.DOOR + d * 4); b.set(u, y + 1, w, BL.DOOR + d * 4 + 1);
      },
      // baş ucu: 'f','b','l','r'
      bed(u, y, w, head) {
        const lu = head === 'l' ? -1 : head === 'r' ? 1 : 0, lw = head === 'f' ? -1 : head === 'b' ? 1 : 0;
        const d = dirOf(r[0] * lu + f[0] * lw, r[1] * lu + f[1] * lw);
        b.set(u, y, w, BL.BED + d * 2); b.set(u + lu, y, w + lw, BL.BED + d * 2 + 1);
      },
      food(u, y, w, item) { b.set(u, y, w, W.PLATE_OF[item] || W.PLATE); },
      list: () => Array.from(cells.values())
    };
    return b;
  }

  // ---------- Parçalar ----------
  function tree(b, u, w, h) {
    b.fill(u, 1, w, u, h, w, BL.LOG);
    b.fill(u - 2, h - 1, w - 1, u + 2, h, w + 1, BL.LEAVES); b.fill(u - 1, h - 1, w - 2, u + 1, h, w + 2, BL.LEAVES);
    b.fill(u - 1, h + 1, w - 1, u + 1, h + 1, w + 1, BL.LEAVES); b.set(u, h + 2, w, BL.LEAVES);
    b.fill(u, h - 1, w, u, h, w, BL.LOG);
  }
  function lampPost(b, u, w) { b.fill(u, 1, w, u, 3, w, M.steel2); b.set(u, 4, w, BL.LAMP); }
  function plant(b, u, y, w) { b.set(u, y, w, X['Kızıl Terakota']); b.set(u, y + 1, w, BL.LEAVES); }
  function bench(b, u, w, len) { b.fill(u, 1, w, u + len - 1, 1, w, BL.CARPET_DUMMY || W.CARPETS[1].id); }
  function table(b, u, y, w, item) { b.set(u, y, w, BL.PALEWOOD); if (item) b.food(u, y + 1, w, item); }
  function sofa(b, u, y, w, len, id) { b.fill(u, y, w, u + len - 1, y, w, id); }
  function pane(b, u, y, w, id) { b.set(u, y, w, id); }

  // Katlı bina gövdesi: duvar, döşeme, pencereler, merdiven, giriş
  function shell(b, o) {
    const w = o.w, d = o.d, fl = o.floors || 1, fh = o.fh || 4, u0 = -Math.floor(w / 2), u1 = u0 + w - 1, w0 = o.w0 || 1, w1 = w0 + d - 1;
    const top = fl * fh;
    b.site(u0 - 2, w0 - 3, u1 + 2, w1 + 2, top + 8);
    b.fill(u0 - 1, 0, w0 - 3, u1 + 1, 0, w1 + 1, M.pave);
    for (let k = 0; k < fl; k++) {
      const y = k * fh;
      const rim = k ? 1 : 0;
      b.fill(u0 + rim, y, w0 + rim, u1 - rim, y, w1 - rim, o.floor);
      b.walls(u0, y + 1, w0, u1, y + fh, w1, o.wall);
      // pencereler
      const winTop = y + fh - (o.glassWall ? 1 : 2);
      for (let u = u0 + 1; u < u1; u++) {
        if (o.glassWall || (u - u0) % 3 !== 0) for (let yy = y + 2; yy <= winTop; yy++) { pane(b, u, yy, w0, o.glass); pane(b, u, yy, w1, o.glass); }
      }
      for (let ww = w0 + 1; ww < w1; ww++) {
        if (o.glassWall || (ww - w0) % 3 !== 0) for (let yy = y + 2; yy <= winTop; yy++) { pane(b, u0, yy, ww, o.glass); pane(b, u1, yy, ww, o.glass); }
      }
      // köşe sütunları ve kat silmesi
      for (const [cu, cw] of [[u0, w0], [u1, w0], [u0, w1], [u1, w1]]) b.fill(cu, y + 1, cw, cu, y + fh, cw, o.trim);
      b.walls(u0, y + fh, w0, u1, y + fh, w1, o.trim);
      // tavan lambaları
      for (let u = u0 + 3; u < u1 - 1; u += 5) for (let ww = w0 + 3; ww < w1 - 1; ww += 5) b.set(u, y + fh, ww, M.neonW);
    }
    // katlar arası döşeme (lambalar korunur)
    for (let k = 1; k <= fl; k++) {
      const y = k * fh;
      for (let u = u0 + 1; u < u1; u++) for (let ww = w0 + 1; ww < w1; ww++) b.set(u, y, ww, o.floor);
      for (let u = u0 + 3; u < u1 - 1; u += 5) for (let ww = w0 + 3; ww < w1 - 1; ww += 5) b.set(u, y, ww, M.neonW);
    }
    // merdiven (sağ duvar boyunca, yukarı çıkan basamaklar)
    for (let k = 0; k < fl - 1; k++) {
      const y = k * fh, odd = k % 2;
      const su = u1 - 1 - odd;
      for (let s = 0; s < fh; s++) {
        const ww = w1 - 2 - s;
        b.fill(su, y + 1, ww, su, y + s + 1, ww, o.stair || BL.PLANKS);
        for (let yy = y + s + 2; yy <= y + fh + 2; yy++) b.set(su, yy, ww, A);
      }
    }
    // çift kanatlı giriş ve saçak
    b.fill(-1, 1, w0, 0, 3, w0, A);
    b.door(-1, 1, w0, 'f'); b.door(0, 1, w0, 'f');
    b.set(-1, 3, w0, o.trim); b.set(0, 3, w0, o.trim);
    b.fill(-3, 4, w0 - 1, 2, 4, w0 - 1, o.trim);
    b.fill(-1, 0, w0 - 3, 0, 0, w0 - 1, M.qbrick);
    lampPost(b, -4, w0 - 2); lampPost(b, 3, w0 - 2);
    return { u0: u0, u1: u1, w0: w0, w1: w1, top: top, fh: fh };
  }
  function flatRoof(b, s, floor, rim) {
    b.fill(s.u0, s.top, s.w0, s.u1, s.top, s.w1, floor);
    b.walls(s.u0, s.top + 1, s.w0, s.u1, s.top + 1, s.w1, rim);
  }
  function gableRoof(b, s, id, gable) {
    const half = Math.ceil((s.u1 - s.u0 + 3) / 2);
    for (let i = 0; i < half; i++) {
      const a = s.u0 - 1 + i, z = s.u1 + 1 - i, y = s.top + 1 + i;
      if (a > z) break;
      b.fill(a, y, s.w0 - 1, a, y, s.w1 + 1, id); b.fill(z, y, s.w0 - 1, z, y, s.w1 + 1, id);
      if (a + 1 <= z - 1) { b.fill(a + 1, y, s.w0, z - 1, y, s.w0, gable); b.fill(a + 1, y, s.w1, z - 1, y, s.w1, gable); }
    }
  }
  function sign(b, y, w, half, id) { b.fill(-half, y, w, half - 1, y, w, id); }
  // odalar için: ön yarıda bölme duvarı
  function wallLine(b, u0, u1, w, y, h, id, gap) {
    b.fill(u0, y, w, u1, y + h - 1, w, id);
    if (gap !== undefined) b.fill(gap, y, w, gap, y + 1, w, A);
  }

  // ---------- Yapılar ----------
  const S = {};
  function struct(key, name, fn) { S[key] = { name: name, fn: fn }; }

  struct('ev', 'Ev', (b) => {
    const s = shell(b, { w: 11, d: 9, floor: BL.PLANKS, wall: M.plasterC, trim: BL.LOG, glass: M.winW });
    gableRoof(b, s, BL.ROOF, M.plasterC);
    b.bed(s.u0 + 1, 1, s.w1 - 2, 'b'); b.bed(s.u0 + 3, 1, s.w1 - 2, 'b');
    b.set(s.u1 - 1, 1, s.w1 - 1, BL.FURNACE); b.set(s.u1 - 2, 1, s.w1 - 1, BL.TABLE); b.set(s.u1 - 3, 1, s.w1 - 1, M.fridge); b.set(s.u1 - 3, 2, s.w1 - 1, M.fridge);
    table(b, 1, 1, 5, IT.BREAD); table(b, 2, 1, 5, IT.APPLE);
    b.fill(s.u0 + 1, 1, s.w0 + 1, s.u0 + 2, 2, s.w0 + 1, BL.BOOKSHELF);
    b.set(s.u1 - 1, 1, s.w0 + 1, M.tv); plant(b, s.u1 - 1, 1, s.w0 + 3);
    b.fill(-1, 1, 3, 0, 1, 4, W.CARPETS[1].id);
    b.fill(s.u1 - 1, s.top + 2, s.w1 - 1, s.u1 - 1, s.top + 6, s.w1 - 1, BL.BRICK);
  });
  struct('villa', 'Villa', (b) => {
    const s = shell(b, { w: 17, d: 12, floors: 2, floor: M.woodW, wall: M.plasterW, trim: M.woodR, glass: M.winW, stair: M.woodR });
    gableRoof(b, s, BL.ROOF, M.plasterW);
    // bahçe: havuz, ağaçlar, çit
    b.site(s.u1 + 3, 0, s.u1 + 11, s.w1, 6);
    b.fill(s.u1 + 4, 0, 2, s.u1 + 10, 0, 10, M.pave); b.fill(s.u1 + 5, -1, 3, s.u1 + 9, -1, 9, M.pool); b.fill(s.u1 + 5, 0, 3, s.u1 + 9, 0, 9, BL.WATER);
    sofa(b, s.u1 + 5, 1, 1, 2, W.CARPETS[0].id);
    b.site(s.u0 - 7, 0, s.u0 - 3, s.w1, 8); tree(b, s.u0 - 5, 3, 4); tree(b, s.u0 - 5, 9, 5);
    sofa(b, s.u0 + 2, 1, 4, 4, M.blue); table(b, s.u0 + 3, 1, 6, IT.CAKE); b.set(s.u0 + 3, 2, s.w0 + 1, M.tv);
    b.fill(s.u0 + 1, 1, s.w1 - 1, s.u0 + 6, 1, s.w1 - 1, M.qbrick); b.set(s.u0 + 2, 1, s.w1 - 1, BL.FURNACE); b.food(s.u0 + 4, 2, s.w1 - 1, IT.PIZZA);
    b.set(s.u0 + 7, 1, s.w1 - 1, M.fridge); b.set(s.u0 + 7, 2, s.w1 - 1, M.fridge);
    wallLine(b, s.u0 + 1, s.u1 - 3, 7, 5, 3, M.plasterC, -1);
    b.bed(s.u0 + 2, 5, s.w1 - 2, 'b'); b.bed(s.u0 + 6, 5, s.w1 - 2, 'b'); b.bed(2, 5, s.w1 - 2, 'b');
    b.fill(s.u0 + 1, 5, 2, s.u0 + 1, 6, 4, BL.BOOKSHELF); b.set(s.u0 + 3, 5, 2, BL.TABLE); b.set(s.u0 + 3, 6, 2, M.pc);
    plant(b, s.u0 + 1, 1, s.w0 + 1); plant(b, s.u1 - 1, 5, s.w0 + 1);
  });
  struct('modernev', 'Modern Ev', (b) => {
    b.site(-12, 0, 13, 17, 14);
    b.fill(-11, 0, 1, 12, 0, 16, M.pave);
    // alt kat: beyaz kutu, geniş cam cephe
    b.fill(-9, 0, 4, 5, 0, 14, M.woodG);
    b.walls(-9, 1, 4, 5, 4, 14, M.white);
    b.fill(-7, 1, 4, 3, 3, 4, M.win); b.fill(-9, 1, 6, -9, 3, 12, M.win);
    b.fill(-9, 5, 4, 5, 5, 14, M.white);
    b.door(-1, 1, 4, 'f'); b.door(0, 1, 4, 'f'); b.set(-1, 3, 4, M.black); b.set(0, 3, 4, M.black);
    // üst kat: öne taşan koyu kutu
    b.walls(-4, 6, 2, 10, 9, 12, M.gray); b.fill(-4, 5, 2, 10, 5, 12, M.woodG);
    b.fill(-2, 6, 2, 8, 8, 2, M.win); b.fill(10, 6, 4, 10, 8, 10, M.win);
    b.fill(-4, 10, 2, 10, 10, 12, M.white);
    for (const u of [8, 9]) b.fill(u, 1, 3, u, 4, 3, M.steel2);
    b.fill(-9, 6, 4, -5, 6, 4, M.glassW); b.fill(-9, 6, 4, -9, 6, 14, M.glassW);
    // merdiven
    for (let s = 0; s < 5; s++) { b.fill(3 - s, 1, 13, 3 - s, s + 1, 13, M.qbrick); for (let y = s + 2; y <= 8; y++) b.set(3 - s, y, 13, A); }
    for (let u = -7; u <= 3; u += 5) b.set(u, 5, 9, M.neonW);
    b.set(2, 10, 7, M.neonW); b.set(7, 10, 7, M.neonW);
    sofa(b, -7, 1, 9, 4, M.lgray); b.set(-6, 1, 7, M.steel); b.fill(-6, 2, 13, -4, 3, 13, M.tv);
    b.fill(1, 1, 7, 4, 1, 7, M.qbrick); b.set(4, 1, 6, M.fridge); b.set(4, 2, 6, M.fridge); b.food(2, 2, 7, IT.BURGER);
    b.bed(-1, 6, 9, 'b'); b.bed(1, 6, 9, 'b'); b.set(7, 6, 4, BL.TABLE); b.set(7, 7, 4, M.pc); plant(b, 9, 6, 11); plant(b, -3, 6, 3);
    // havuz ve bahçe
    b.fill(7, -1, 6, 11, -1, 14, M.pool); b.fill(7, 0, 6, 11, 0, 14, BL.WATER);
    plant(b, -11, 1, 2); plant(b, 12, 1, 2); lampPost(b, -3, 1); lampPost(b, 3, 1);
  });
  struct('hastane', 'Hastane', (b) => {
    const s = shell(b, { w: 25, d: 16, floors: 3, floor: M.tileB, wall: M.white, trim: M.lgray, glass: M.win, stair: M.qbrick });
    flatRoof(b, s, M.lgray, M.white);
    // kırmızı artı cephede ve tabela
    for (const [u, y] of [[-1, 10], [0, 10], [-1, 11], [0, 11], [-2, 10], [1, 10]]) b.set(u, y, s.w0, M.red);
    b.set(-1, 9, s.w0, M.red); b.set(0, 9, s.w0, M.red);
    sign(b, 5, s.w0 - 1, 4, M.signR); b.set(-5, 5, s.w0 - 1, M.cross); b.set(4, 5, s.w0 - 1, M.cross);
    // çatıda helikopter pisti ve havalandırma
    b.fill(-5, s.top, 5, 4, s.top, 13, M.gray);
    for (let w = 7; w <= 11; w++) { b.set(-3, s.top, w, M.white); b.set(2, s.top, w, M.white); }
    b.fill(-2, s.top, 9, 1, s.top, 9, M.white);
    b.fill(s.u0 + 2, s.top + 1, s.w1 - 3, s.u0 + 3, s.top + 1, s.w1 - 2, M.vent);
    // danışma ve bekleme
    b.fill(-3, 1, 8, 2, 1, 8, M.qbrick); b.set(-2, 2, 8, M.pc); b.set(1, 2, 8, M.pc);
    for (let u = s.u0 + 2; u < -3; u += 2) { b.set(u, 1, 4, W.CARPETS[2].id); b.set(u, 1, 6, W.CARPETS[2].id); }
    plant(b, s.u0 + 1, 1, s.w0 + 1); plant(b, s.u1 - 1, 1, s.w0 + 1);
    b.set(5, 1, s.w1 - 1, M.fridge); b.set(5, 2, s.w1 - 1, M.cross);
    // hasta odaları
    for (let k = 1; k < 3; k++) {
      const y = k * s.fh + 1;
      wallLine(b, s.u0 + 1, s.u1 - 3, 8, y, 3, M.white, -1);
      for (let u = s.u0 + 2; u <= s.u1 - 4; u += 4) {
        b.bed(u, y, s.w1 - 2, 'b'); b.set(u + 1, y, s.w1 - 1, M.steel); b.set(u + 1, y + 1, s.w1 - 1, M.pc);
        b.fill(u + 2, y, 11, u + 2, y + 2, s.w1 - 1, M.glassW);
        b.bed(u, y, 4, 'f'); b.set(u + 1, y, 2, M.steel); b.set(u + 1, y + 1, 2, M.neonG);
      }
    }
    // ambulans yolu
    b.fill(s.u0 - 2, 0, s.w0 - 3, -3, 0, s.w0 - 2, M.road); b.fill(2, 0, s.w0 - 3, s.u1 + 2, 0, s.w0 - 2, M.road);
  });
  struct('kale', 'Kale', (b) => {
    b.site(-19, 0, 18, 38, 24);
    const u0 = -15, u1 = 14, w0 = 4, w1 = 33;
    // hendek ve köprü
    b.fill(u0 - 3, 0, w0 - 3, u1 + 3, 0, w1 + 3, BL.WATER); b.fill(u0 - 3, -1, w0 - 3, u1 + 3, -1, w1 + 3, BL.STONE);
    b.fill(u0 - 1, 0, w0 - 1, u1 + 1, 0, w1 + 1, BL.COBBLE);
    b.fill(-2, 0, 0, 1, 0, w0, BL.DARKWOOD);
    // surlar
    b.walls(u0, 1, w0, u1, 8, w1, M.castle); b.walls(u0 + 1, 7, w0 + 1, u1 - 1, 7, w1 - 1, BL.PLANKS);
    for (let u = u0; u <= u1; u += 2) { b.set(u, 9, w0, M.castle); b.set(u, 9, w1, M.castle); }
    for (let w = w0; w <= w1; w += 2) { b.set(u0, 9, w, M.castle); b.set(u1, 9, w, M.castle); }
    b.fill(-2, 1, w0, 1, 4, w0, A); b.fill(-2, 5, w0, 1, 5, w0, M.castle2);
    // köşe kuleleri
    for (const [cu, cw] of [[u0, w0], [u1, w0], [u0, w1], [u1, w1]]) {
      b.walls(cu - 2, 1, cw - 2, cu + 2, 13, cw + 2, M.castle2);
      b.fill(cu - 1, 1, cw - 1, cu + 1, 12, cw + 1, A);
      b.fill(cu - 1, 8, cw - 1, cu + 1, 8, cw + 1, BL.PLANKS);
      b.set(cu, 10, cw - 2, BL.GLASS); b.set(cu, 10, cw + 2, BL.GLASS); b.set(cu - 2, 10, cw, BL.GLASS); b.set(cu + 2, 10, cw, BL.GLASS);
      for (let k = 0; k < 4; k++) b.fill(cu - 3 + k, 14 + k, cw - 3 + k, cu + 3 - k, 14 + k, cw + 3 - k, M.blue);
      b.fill(cu, 18, cw, cu, 19, cw, M.steel2); b.fill(cu + 1, 19, cw, cu + 2, 19, cw, BL.WOOL_RED);
      b.set(cu, 9, cw, BL.LAMP);
      // kuleye avludan giriş
      const iu = cu < 0 ? cu + 2 : cu - 2; b.fill(iu, 1, cw < 19 ? cw + 1 : cw - 1, iu, 2, cw < 19 ? cw + 1 : cw - 1, A);
    }
    // surlara çıkan merdiven
    for (let k = 0; k < 7; k++) { b.fill(u0 + 1, 1, 12 + k, u0 + 1, k + 1, 12 + k, BL.COBBLE); }
    // ana bina (taht salonu)
    b.walls(-8, 1, 18, 7, 11, 30, M.castle); b.fill(-8, 0, 18, 7, 0, 30, M.tileB);
    b.fill(-8, 12, 18, 7, 12, 30, M.castle2);
    for (let u = -8; u <= 7; u += 2) { b.set(u, 13, 18, M.castle2); b.set(u, 13, 30, M.castle2); }
    for (let u = -6; u <= 5; u += 3) for (let y = 4; y <= 7; y++) { b.set(u, y, 18, M.glassR); b.set(u, y, 30, M.glassB); }
    for (let w = 21; w <= 27; w += 3) for (let y = 4; y <= 7; y++) { b.set(-8, y, w, M.glassY); b.set(7, y, w, M.glassY); }
    b.fill(-1, 1, 18, 0, 3, 18, A); b.door(-1, 1, 18, 'f'); b.door(0, 1, 18, 'f');
    b.fill(-1, 1, 19, 0, 1, 26, W.CARPETS[1].id);
    b.fill(-3, 1, 28, 2, 1, 29, M.gold); b.fill(-1, 2, 29, 0, 4, 29, M.gold); b.fill(-1, 2, 28, 0, 2, 28, BL.WOOL_RED);
    for (const u of [-5, 4]) for (const w of [21, 25]) { b.fill(u, 1, w, u, 10, w, M.column); b.set(u, 8, w, BL.LAMP); }
    b.fill(-6, 1, 23, -6, 1, 26, BL.PALEWOOD); b.fill(5, 1, 23, 5, 1, 26, BL.PALEWOOD); b.food(-6, 2, 24, IT.CHICKEN); b.food(5, 2, 25, IT.CAKE);
    b.set(0, 6, 4, BL.LAMP); lampPost(b, -4, 1); lampPost(b, 3, 1);
  });
  struct('avm', 'AVM', (b) => {
    const s = shell(b, { w: 31, d: 20, floors: 3, fh: 5, floor: M.qbrick, wall: M.plasterW, trim: M.steel2, glass: M.win, glassWall: true, stair: M.steel });
    flatRoof(b, s, M.gray, M.steel2);
    sign(b, s.top + 1, s.w0, 5, M.signB); sign(b, s.top + 2, s.w0, 3, M.neonP);
    // ortada galeri boşluğu ve cam tavan
    for (let k = 1; k <= 2; k++) {
      b.fill(-4, k * 5, 7, 3, k * 5, 14, A);
      b.walls(-5, k * 5 + 1, 6, 4, k * 5 + 1, 15, M.glassW);
    }
    b.fill(-4, s.top, 7, 3, s.top, 14, M.glassW);
    // fıskiye ve bitkiler
    b.fill(-3, 1, 9, 2, 1, 12, M.qbrick); b.fill(-2, 1, 10, 1, 1, 11, BL.WATER); b.fill(-1, 1, 10, -1, 3, 10, M.column); b.set(-1, 4, 10, M.neonW);
    plant(b, -4, 1, 7); plant(b, 3, 1, 7); plant(b, -4, 1, 14); plant(b, 3, 1, 14);
    const colors = [M.signR, M.signB, M.neonG, M.neonP];
    for (let k = 0; k < 3; k++) {
      const y = k * 5 + 1;
      for (let i = 0; i < 4; i++) {
        const u = s.u0 + 1 + i * 8 - (i === 3 ? 1 : 0);
        // arka mağazalar
        b.fill(u, y, s.w1 - 4, u, y + 3, s.w1 - 1, M.plasterG);
        b.fill(u + 1, y + 3, s.w1 - 4, u + 4, y + 3, s.w1 - 4, colors[(i + k) % 4]);
        if (k === 0) { b.fill(u + 1, y, s.w1 - 1, u + 4, y + 1, s.w1 - 1, M.shelf); b.set(u + 4, y, s.w1 - 3, M.pc); }
        else if (k === 1) { b.set(u + 1, y, s.w1 - 2, BL.WOOL_RED); b.set(u + 2, y, s.w1 - 2, BL.WOOL_BLUE); b.set(u + 3, y, s.w1 - 2, BL.WOOL_YELLOW); b.fill(u + 1, y + 1, s.w1 - 1, u + 3, y + 1, s.w1 - 1, M.tv); }
        else { table(b, u + 1, y, s.w1 - 3, IT.BURGER); table(b, u + 3, y, s.w1 - 3, IT.PIZZA); b.set(u + 2, y, s.w1 - 1, BL.FURNACE); b.set(u + 3, y, s.w1 - 1, M.fridge); }
      }
      for (const u of [s.u0 + 2, s.u0 + 6]) { b.fill(u, y, 4, u + 1, y, 4, M.shelf); b.fill(u, y, 8, u + 1, y, 8, M.shelf); }
    }
  });
  struct('okul', 'Okul', (b) => {
    const s = shell(b, { w: 23, d: 12, floors: 2, floor: BL.PALEWOOD, wall: M.plasterS, trim: M.white, glass: M.winW });
    gableRoof(b, s, M.roofK, M.plasterS);
    b.set(-1, 7, s.w0, M.clock); b.set(0, 7, s.w0, M.clock); sign(b, 5, s.w0 - 1, 3, M.signB);
    for (let k = 0; k < 2; k++) {
      const y = k * 4 + 1;
      b.fill(s.u0 + 1, y + 1, 4, s.u0 + 1, y + 2, 9, X['Yeşil Terakota']);
      for (let u = s.u0 + 4; u < s.u1 - 3; u += 3) for (let w = 4; w <= 10; w += 3) { b.set(u, y, w, BL.PALEWOOD); b.set(u + 1, y, w, W.CARPETS[2].id); }
      b.set(s.u0 + 3, y, 7, BL.TABLE); b.set(s.u0 + 3, y + 1, 7, M.pc);
    }
    b.fill(s.u1 + 2, 1, 2, s.u1 + 2, 6, 2, M.steel); b.fill(s.u1 + 1, 5, 2, s.u1 + 1, 6, 2, BL.WOOL_RED);
  });
  struct('kutuphane', 'Kütüphane', (b) => {
    const s = shell(b, { w: 15, d: 13, floors: 2, fh: 5, floor: BL.DARKWOOD, wall: BL.BRICK, trim: M.column, glass: M.winW });
    gableRoof(b, s, M.roofK, BL.BRICK);
    for (let k = 0; k < 2; k++) {
      const y = k * 5 + 1;
      for (let w = 4; w <= s.w1 - 2; w += 3) b.fill(s.u0 + 1, y, w, -3, y + 2, w, BL.BOOKSHELF);
      b.fill(s.u0 + 1, y, s.w1 - 1, s.u1 - 3, y + 2, s.w1 - 1, BL.BOOKSHELF);
      table(b, 2, y, 5, IT.COOKIE); table(b, 2, y, 8); b.set(1, y, 5, W.CARPETS[3].id); b.set(3, y, 8, W.CARPETS[3].id);
    }
  });
  function diner(b, name, wall, trim, neon, foods) {
    const s = shell(b, { w: 15, d: 11, floor: M.tileG, wall: wall, trim: trim, glass: M.win, glassWall: true });
    flatRoof(b, s, M.gray, trim);
    sign(b, 5, s.w0, 4, neon);
    b.fill(s.u0 + 1, 1, s.w1 - 3, s.u1 - 1, 1, s.w1 - 3, M.qbrick); b.set(0, 1, s.w1 - 3, A);
    b.set(s.u0 + 2, 1, s.w1 - 1, BL.FURNACE); b.set(s.u0 + 3, 1, s.w1 - 1, BL.FURNACE); b.set(s.u0 + 4, 1, s.w1 - 1, M.fridge); b.set(s.u0 + 4, 2, s.w1 - 1, M.fridge);
    for (let i = 0; i < 4; i++) b.food(s.u0 + 2 + i * 3, 2, s.w1 - 3, foods[i % foods.length]);
    [[s.u0 + 2, 3], [s.u0 + 2, 6], [s.u1 - 2, 3], [s.u1 - 2, 6], [2, 4]].forEach(([u, w], i) => {
      table(b, u, 1, w, foods[i % foods.length]);
      b.set(u - 1, 1, w, W.CARPETS[1].id); b.set(u + 1, 1, w, W.CARPETS[1].id);
    });
    // teras
    for (const u of [s.u0, s.u1 - 1]) { table(b, u, 1, -1, foods[0]); b.fill(u - 1, 3, -2, u + 1, 3, 0, neon === M.signR ? BL.WOOL_RED : BL.WOOL_GREEN); b.set(u, 2, -2, A); }
  }
  struct('restoran', 'Restoran', (b) => diner(b, 'Restoran', BL.BRICK, M.black, M.signR, [IT.PIZZA, IT.STEAK, IT.CHICKEN, IT.KOFTE]));
  struct('kafe', 'Kafe', (b) => diner(b, 'Kafe', M.woodW, BL.DARKWOOD, M.neonG, [IT.CAKE, IT.COOKIE, IT.BREAD, IT.APPLE]));
  struct('firin', 'Fırın', (b) => {
    const s = shell(b, { w: 11, d: 9, floor: BL.PLANKS, wall: BL.BRICK, trim: M.woodR, glass: M.winW });
    gableRoof(b, s, BL.ROOF, BL.BRICK);
    for (let u = s.u0 + 1; u <= s.u0 + 4; u++) b.set(u, 1, s.w1 - 1, BL.FURNACE);
    b.fill(s.u0 + 1, 2, s.w1 - 1, s.u0 + 4, 6, s.w1 - 1, BL.BRICK);
    b.fill(1, 1, 5, s.u1 - 1, 1, 5, M.woodR); [IT.BREAD, IT.COOKIE, IT.CAKE, IT.BREAD].forEach((f, i) => b.food(1 + i, 2, 5, f));
    b.fill(s.u1 - 1, 1, 7, s.u1 - 1, 2, 8, BL.HAY);
  });
  struct('market', 'Market', (b) => {
    const s = shell(b, { w: 17, d: 13, floor: M.qbrick, wall: M.white, trim: M.green, glass: M.win, glassWall: true });
    flatRoof(b, s, M.gray, M.green); sign(b, 5, s.w0, 5, M.signR);
    for (let u = s.u0 + 2; u < s.u1 - 2; u += 3) { if (u === -1 || u === 0) continue; b.fill(u, 1, 5, u, 2, s.w1 - 3, M.shelf); }
    b.fill(s.u0 + 1, 1, s.w1 - 1, s.u1 - 1, 2, s.w1 - 1, M.fridge);
    b.fill(3, 1, 3, 5, 1, 3, M.steel); b.set(4, 2, 3, M.pc);
    b.set(s.u0 + 1, 1, 2, BL.MELON); b.set(s.u0 + 2, 1, 2, BL.PUMPKIN); b.set(s.u0 + 1, 2, 2, BL.MELON);
  });
  struct('itfaiye', 'İtfaiye', (b) => {
    const s = shell(b, { w: 17, d: 13, floors: 2, fh: 5, floor: M.gray, wall: M.red, trim: M.white, glass: M.winW });
    flatRoof(b, s, M.gray, M.red); sign(b, 5, s.w0 - 1, 4, M.signR);
    for (const u of [s.u0 + 1, s.u1 - 4]) b.fill(u, 1, s.w0, u + 3, 4, s.w0, M.steel);
    for (const u of [s.u0 + 1, s.u1 - 4]) b.fill(u, 1, s.w0, u + 3, 3, s.w0, A);
    b.fill(s.u0 + 1, 0, s.w0 - 3, s.u0 + 4, 0, s.w0 + 3, M.road); b.fill(s.u1 - 4, 0, s.w0 - 3, s.u1 - 1, 0, s.w0 + 3, M.road);
    b.fill(s.u1 + 1, 1, s.w1 - 2, s.u1 + 1, 16, s.w1 - 2, M.red); b.set(s.u1 + 1, 17, s.w1 - 2, M.signR);
    b.fill(-1, 1, s.w1 - 2, -1, 10, s.w1 - 2, M.steel);
    for (let u = s.u0 + 2; u < 0; u += 3) b.bed(u, 6, s.w1 - 2, 'b');
    table(b, 3, 6, 5, IT.KOFTE);
  });
  struct('karakol', 'Karakol', (b) => {
    const s = shell(b, { w: 17, d: 12, floors: 2, floor: M.tileB, wall: M.plasterB, trim: M.blue, glass: M.winW });
    flatRoof(b, s, M.gray, M.blue); sign(b, 5, s.w0 - 1, 4, M.signB);
    b.set(s.u0 + 1, 10, s.w0 + 1, M.neonW); b.set(s.u1 - 1, 9, s.w0, M.signB);
    b.fill(-4, 1, 6, 3, 1, 6, M.qbrick); b.set(-2, 2, 6, M.pc); b.set(2, 2, 6, M.pc); b.fill(-1, 1, 6, 0, 1, 6, A);
    for (let u = s.u0 + 1; u <= s.u0 + 9; u += 4) { b.fill(u + 3, 1, 8, u + 3, 3, s.w1 - 1, M.castle); b.fill(u, 1, 8, u + 2, 3, 8, M.steel2); b.fill(u + 1, 1, 8, u + 1, 2, 8, A); b.door(u + 1, 1, 8, 'f'); b.bed(u, 1, s.w1 - 2, 'b'); }
    for (let u = s.u0 + 3; u < s.u1 - 3; u += 4) { b.set(u, 5, 5, BL.TABLE); b.set(u, 6, 5, M.pc); }
  });
  struct('otel', 'Otel', (b) => {
    const s = shell(b, { w: 19, d: 12, floors: 5, floor: BL.DARKWOOD, wall: M.plasterC, trim: M.gold, glass: M.win });
    flatRoof(b, s, M.pave, M.gold); sign(b, s.top + 2, s.w0, 4, M.neonP); b.fill(-3, s.top + 1, s.w0, -3, s.top + 1, s.w0, M.steel); b.fill(2, s.top + 1, s.w0, 2, s.top + 1, s.w0, M.steel);
    b.fill(-3, 1, 7, 2, 1, 7, M.gold); b.set(0, 2, 7, M.pc); sofa(b, s.u0 + 2, 1, 4, 4, M.red); b.fill(-1, 1, 2, 0, 1, 5, W.CARPETS[1].id);
    for (let k = 1; k < 5; k++) {
      const y = k * 4 + 1;
      wallLine(b, s.u0 + 1, s.u1 - 3, 6, y, 3, M.plasterW);
      for (let u = s.u0 + 1; u <= s.u1 - 7; u += 5) {
        b.fill(u + 4, y, 7, u + 4, y + 2, s.w1 - 1, M.plasterW);
        b.door(u + 1, y, 6, 'f'); b.bed(u + 1, y, s.w1 - 2, 'b'); b.bed(u + 2, y, s.w1 - 2, 'b'); b.set(u + 3, y, s.w1 - 1, M.tv);
      }
    }
    b.fill(s.u1 + 2, -1, 2, s.u1 + 2, -1, 2, M.pool);
  });
  struct('apartman', 'Apartman', (b) => {
    const s = shell(b, { w: 15, d: 11, floors: 6, floor: M.woodG, wall: M.plasterS, trim: M.white, glass: M.winW });
    flatRoof(b, s, M.gray, M.plasterS);
    for (let k = 1; k < 6; k++) {
      const y = k * 4;
      for (const u of [s.u0 + 1, s.u1 - 4]) { b.fill(u, y, s.w0 - 1, u + 3, y, s.w0 - 1, M.lgray); b.set(u, y + 1, s.w0 - 1, M.glassW); b.set(u + 3, y + 1, s.w0 - 1, M.glassW); plant(b, u + 1, y + 1, s.w0 - 1); }
      b.bed(s.u0 + 2, y + 1, s.w1 - 2, 'b'); b.set(s.u0 + 5, y + 1, s.w1 - 1, M.fridge); b.set(s.u0 + 6, y + 1, s.w1 - 1, BL.FURNACE); sofa(b, -2, y + 1, 5, 3, M.teal); b.set(-1, y + 1, 2, M.tv);
    }
    b.set(s.u0 + 2, s.top + 1, s.w1 - 2, M.steel); b.set(s.u0 + 2, s.top + 2, s.w1 - 2, M.vent);
  });
  struct('gokdelen', 'Gökdelen', (b) => {
    const room = Math.max(3, Math.min(11, Math.floor((W.H - b.y0 - 10) / 4)));
    const s = shell(b, { w: 15, d: 13, floors: room, floor: M.lgray, wall: M.steel2, trim: M.steel, glass: M.glassT, glassWall: true, stair: M.steel });
    flatRoof(b, s, M.gray, M.steel);
    b.fill(-1, s.top + 1, 6, 0, s.top + 5, 7, M.steel); b.fill(-1, s.top + 6, 6, -1, s.top + 8, 6, M.steel2); b.set(-1, s.top + 9, 6, M.neonP);
  });
  struct('sinema', 'Sinema', (b) => {
    const s = shell(b, { w: 19, d: 17, fh: 9, floor: W.CARPETS && BL.DARKWOOD, wall: M.black, trim: M.gold, glass: M.black });
    flatRoof(b, s, M.gray, M.neonW); sign(b, 6, s.w0, 5, M.signR); sign(b, 7, s.w0, 4, M.neonP);
    b.fill(s.u0 + 3, 3, s.w1 - 1, s.u1 - 3, 7, s.w1 - 1, M.white);
    b.fill(s.u0 + 4, 4, s.w1 - 1, s.u1 - 4, 6, s.w1 - 1, M.tv);
    for (let i = 0; i < 4; i++) { const w = s.w1 - 6 - i * 2; b.fill(s.u0 + 2, 1, w, s.u1 - 2, i + 1, w + 1, BL.DARKWOOD); b.fill(s.u0 + 2, i + 2, w, s.u1 - 2, i + 2, w, W.CARPETS[1].id); b.fill(-1, i + 2, w, 0, i + 2, w, A); }
    b.food(-5, 1, 3, IT.COOKIE); b.set(-5, 1, 2, M.fridge);
  });
  struct('muze', 'Müze', (b) => {
    const s = shell(b, { w: 21, d: 13, fh: 6, floor: M.tileG, wall: M.qbrick, trim: M.column, glass: M.winW });
    gableRoof(b, s, M.column, M.qbrick);
    for (let u = s.u0; u <= s.u1; u += 4) { if (u > -3 && u < 2) continue; b.fill(u, 1, s.w0 - 1, u, 6, s.w0 - 1, M.column); }
    [BL.DIAMOND_ORE, M.gold, X['Siyah Terakota'], BL.NIGHTSTONE, M.neonG].forEach((id, i) => { const u = s.u0 + 3 + i * 4; b.set(u, 1, 8, M.column); b.set(u, 2, 8, id); b.walls(u - 1, 1, 7, u + 1, 1, 9, W.CARPETS[1].id); });
  });
  struct('ciftlik', 'Çiftlik', (b) => {
    b.site(-13, 0, 13, 22, 8);
    for (let u = -12; u <= 12; u++) for (let w = 1; w <= 21; w++) {
      const edge = u === -12 || u === 12 || w === 1 || w === 21;
      if (edge) { if (!(w === 1 && u >= -1 && u <= 0)) b.set(u, 1, w, BL.DARKWOOD); continue; }
      if (u < -1) { if (u % 4 === 0) { b.set(u, -1, w, BL.STONE); b.set(u, 0, w, BL.WATER); } else { b.set(u, 0, w, BL.FARM); if (w % 2) b.set(u, 1, w, (u < -6) ? BL.HAY : (w % 4 === 1 ? BL.PUMPKIN : BL.MELON)); } }
    }
    b.fill(-1, 0, 1, 0, 0, 20, BL.PATH);
    b.walls(3, 1, 12, 10, 4, 19, M.woodR); b.fill(6, 1, 12, 7, 3, 12, A); b.fill(3, 5, 12, 10, 5, 19, M.woodR); b.fill(4, 6, 13, 9, 6, 18, BL.DARKWOOD);
    b.fill(4, 1, 17, 5, 2, 18, BL.HAY); b.set(9, 1, 18, BL.TABLE);
  });
  struct('ahir', 'Ahır', (b) => {
    const s = shell(b, { w: 13, d: 11, fh: 5, floor: BL.PATH, wall: M.woodR, trim: M.white, glass: BL.GLASS });
    gableRoof(b, s, M.roofK, M.woodR);
    for (let w = 4; w <= s.w1 - 2; w += 3) { b.fill(s.u0 + 1, 1, w, s.u0 + 4, 1, w, BL.DARKWOOD); b.fill(s.u1 - 4, 1, w, s.u1 - 1, 1, w, BL.DARKWOOD); b.set(s.u0 + 1, 1, w - 1, BL.HAY); b.set(s.u1 - 1, 1, w - 1, BL.HAY); }
  });
  struct('kulube', 'Orman Kulübesi', (b) => {
    const s = shell(b, { w: 9, d: 7, floor: BL.PALEWOOD, wall: BL.LOG, trim: BL.DARKWOOD, glass: BL.GLASS });
    gableRoof(b, s, BL.DARKWOOD, BL.LOG);
    b.bed(s.u0 + 1, 1, s.w1 - 2, 'b'); b.set(s.u1 - 1, 1, s.w1 - 1, BL.FURNACE); b.set(s.u1 - 2, 1, s.w1 - 1, BL.TABLE);
    tree(b, s.u1 + 2, 3, 5);
  });
  struct('agacev', 'Ağaç Ev', (b) => {
    b.site(-8, 0, 8, 16, 22);
    b.fill(-1, 1, 8, 0, 9, 9, BL.LOG);
    b.fill(-5, 10, 4, 4, 10, 13, BL.PLANKS);
    b.walls(-4, 11, 5, 3, 13, 12, BL.PALEWOOD); b.fill(-1, 11, 5, 0, 12, 5, A); b.door(-1, 11, 5, 'f');
    for (const u of [-3, 2]) b.set(u, 12, 5, BL.GLASS);
    b.set(-4, 12, 8, BL.GLASS); b.set(3, 12, 8, BL.GLASS);
    b.fill(-5, 14, 4, 4, 15, 13, BL.LEAVES); b.fill(-3, 16, 6, 2, 17, 11, BL.LEAVES); b.fill(-4, 14, 5, 3, 14, 12, BL.PLANKS);
    b.walls(-5, 11, 4, 4, 11, 13, BL.DARKWOOD); b.fill(-1, 11, 4, 0, 11, 4, A);
    b.bed(-3, 11, 10, 'b'); b.set(2, 11, 11, BL.TABLE); b.set(0, 14, 9, BL.LAMP);
    for (let k = 1; k <= 10; k++) { const w = k - 7; b.fill(-1, 1, w + 0, 0, k, w, k === 10 ? BL.PLANKS : BL.DARKWOOD); }
  });
  struct('havuz', 'Havuz', (b) => {
    b.site(-9, 0, 9, 16, 5, M.pave);
    b.fill(-6, -3, 3, 6, -3, 13, M.pool); b.walls(-6, -2, 3, 6, 0, 13, M.pool); b.fill(-5, -2, 4, 5, 0, 12, BL.WATER);
    for (const u of [-8, 8]) for (let w = 3; w <= 13; w += 4) { b.set(u, 1, w, W.CARPETS[4].id); b.set(u, 1, w + 1, W.CARPETS[0].id); }
    plant(b, -8, 1, 1); plant(b, 8, 1, 1); lampPost(b, -8, 15); lampPost(b, 8, 15);
  });
  struct('park', 'Park', (b) => {
    b.site(-13, 0, 13, 26, 10);
    b.fill(-1, 0, 0, 0, 0, 26, M.pave); b.fill(-13, 0, 12, 13, 0, 13, M.pave);
    b.fill(-4, 0, 9, 3, 0, 16, M.pave); b.walls(-3, 1, 10, 2, 1, 15, M.qbrick); b.fill(-2, 1, 11, 1, 1, 14, BL.WATER); b.fill(-1, 1, 12, 0, 3, 13, M.column); b.set(-1, 4, 12, BL.WATER);
    for (const [u, w] of [[-9, 5], [9, 5], [-9, 20], [9, 20]]) tree(b, u, w, 5);
    for (const u of [-6, 4]) { bench(b, u, 8, 3); bench(b, u, 17, 3); }
    for (const w of [3, 22]) { lampPost(b, -3, w); lampPost(b, 2, w); }
    const fl = [BL.WOOL_RED, BL.WOOL_YELLOW, M.pink, M.purple];
    for (let i = 0; i < 24; i++) { const u = -12 + (i * 7) % 25, w = 1 + (i * 11) % 25; if (Math.abs(u) > 4 && Math.abs(w - 12) > 2) b.set(u, 1, w, W.CARPETS[[1, 4, 6, 7][i % 4]].id || fl[0]); }
  });
  struct('kule', 'Gözetleme Kulesi', (b) => {
    b.site(-6, 0, 6, 12, 24);
    b.walls(-3, 1, 2, 3, 15, 8, M.castle); b.fill(-2, 1, 3, 2, 17, 7, A);
    b.fill(0, 1, 2, 0, 2, 2, A); b.door(0, 1, 2, 'f');
    const ring = [[-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3], [2, 4], [2, 5], [2, 6], [2, 7], [1, 7], [0, 7], [-1, 7], [-2, 7], [-2, 6], [-2, 5], [-2, 4]];
    for (let k = 1; k <= 15; k++) { const [u, w] = ring[(k + 2) % 16]; b.set(u, k, w, BL.PLANKS); }
    b.fill(-4, 16, 1, 4, 16, 9, BL.PLANKS); { const [u, w] = ring[2]; b.set(u, 16, w, A); const [u2, w2] = ring[1]; b.set(u2, 16, w2, A); }
    b.walls(-4, 17, 1, 4, 17, 9, M.castle2);
    for (const [u, w] of [[-4, 1], [4, 1], [-4, 9], [4, 9]]) b.fill(u, 17, w, u, 19, w, BL.LOG);
    b.fill(-4, 20, 1, 4, 20, 9, BL.ROOF); b.fill(-2, 21, 3, 2, 21, 7, BL.ROOF); b.set(0, 19, 5, BL.LAMP);
    for (let y = 5; y <= 13; y += 4) { b.set(-3, y, 5, BL.GLASS); b.set(3, y, 5, BL.GLASS); b.set(0, y, 8, BL.GLASS); }
  });
  struct('fener', 'Deniz Feneri', (b) => {
    b.site(-6, 0, 6, 13, 26);
    for (let y = 1; y <= 18; y++) b.walls(-3, y, 3, 3, y, 9, Math.floor((y - 1) / 3) % 2 ? M.white : M.red);
    b.fill(-2, 1, 4, 2, 20, 8, A); b.fill(0, 1, 3, 0, 2, 3, A); b.door(0, 1, 3, 'f');
    b.fill(-4, 19, 2, 4, 19, 10, M.black); b.walls(-4, 20, 2, 4, 20, 10, M.steel2);
    b.walls(-2, 20, 4, 2, 22, 8, BL.GLASS); b.fill(-1, 20, 5, 1, 21, 7, BL.LAMP); b.fill(-2, 23, 4, 2, 23, 8, M.red); b.fill(-1, 24, 5, 1, 24, 7, M.red);
  });
  struct('kopru', 'Köprü', (b) => {
    for (let w = 0; w <= 40; w++) {
      const h = Math.round(Math.sin(w / 40 * Math.PI) * 4);
      b.fill(-3, h + 1, w, 3, h + 6, w, A);
      b.fill(-3, h, w, 3, h, w, BL.PLANKS); b.set(-3, h + 1, w, BL.DARKWOOD); b.set(3, h + 1, w, BL.DARKWOOD);
      if (w % 8 === 0) for (const u of [-3, 3]) { b.fill(u, -6, w, u, h + 2, w, BL.LOG); b.set(u, h + 3, w, BL.LAMP); }
    }
  });
  struct('stadyum', 'Stadyum', (b) => {
    b.site(-21, 0, 20, 44, 14);
    for (let u = -14; u <= 13; u++) for (let w = 8; w <= 36; w++) b.set(u, 0, w, Math.floor(w / 3) % 2 ? M.green : BL.GRASS);
    b.walls(-13, 0, 9, 12, 0, 35, M.white); b.fill(-13, 0, 22, 12, 0, 22, M.white); b.walls(-4, 0, 19, 3, 0, 25, M.white);
    for (const [w, k] of [[9, 1], [35, -1]]) { b.fill(-4, 1, w, -4, 3, w, M.white); b.fill(3, 1, w, 3, 3, w, M.white); b.fill(-4, 3, w, 3, 3, w, M.white); b.fill(-3, 1, w - k, 2, 2, w - k, M.glassW); }
    const seat = [M.red, M.blue, M.yellow, M.white];
    for (let i = 0; i < 5; i++) b.walls(-16 - i, 1, 6 - i, 15 + i, i + 1, 38 + i, seat[i % 4]);
    b.fill(-2, 1, 1, 1, 6, 6, A); b.fill(-2, 0, 0, 1, 0, 8, M.pave);
    for (const [u, w] of [[-20, 2], [19, 2], [-20, 42], [19, 42]]) { b.fill(u, 1, w, u, 11, w, M.steel); b.fill(u - 1, 12, w, u + 1, 13, w, M.neonW); }
  });
  struct('cesme', 'Çeşme', (b) => {
    b.site(-5, 0, 5, 11, 8, M.pave);
    b.walls(-4, 1, 1, 4, 1, 9, M.qbrick); b.fill(-3, 1, 2, 3, 1, 8, BL.WATER);
    b.fill(0, 1, 5, 0, 4, 5, M.column); b.walls(-1, 4, 4, 1, 4, 6, M.qbrick); b.set(0, 5, 5, BL.WATER);
  });
  struct('piramit', 'Piramit', (b) => {
    b.site(-14, 0, 14, 30, 18, BL.SAND);
    for (let i = 0; i < 14; i++) b.fill(-13 + i, 1 + i, 2 + i, 13 - i, 1 + i, 28 - i, BL.SANDSTONE);
    b.set(0, 14, 15, M.gold); b.fill(-1, 1, 2, 1, 3, 14, A); b.fill(-4, 1, 11, 4, 4, 19, A);
    b.set(0, 1, 15, M.gold); b.set(-3, 1, 18, BL.LAMP); b.set(3, 1, 18, BL.LAMP); b.set(-3, 1, 12, BL.LAMP); b.set(3, 1, 12, BL.LAMP);
  });
  struct('kardanadam', 'Kardan Adam', (b) => {
    b.fill(-2, 1, 3, 2, 3, 7, BL.SNOW); b.fill(-1, 4, 4, 1, 6, 6, BL.SNOW); b.fill(-1, 7, 4, 1, 9, 6, BL.SNOW);
    b.set(-1, 8, 4, M.black); b.set(1, 8, 4, M.black); b.set(0, 7, 3, M.orange); b.set(0, 4, 4, M.black); b.set(0, 6, 4, M.black);
    b.fill(-1, 10, 4, 1, 10, 6, M.black); b.fill(0, 11, 5, 0, 12, 5, M.black);
  });

  // ---------- Kurma ve geri alma ----------
  let undo = null;
  function build(key) {
    const b = builder();
    S[key].fn(b);
    const list = b.list();
    undo = W.setMany(list);
    return undo.length;
  }

  // ---------- Komutlar ----------
  const norm = (s) => String(s).toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/\s+/g, '');
  const num = (v, d, lo, hi) => { const n = parseFloat(v); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const C = [];                       // { k, help, cheat, run(args) -> mesaj }
  const BY = {};
  function cmd(k, help, run, o) {
    const c = Object.assign({ k: k, help: help, run: run, cheat: true }, o || {});
    C.push(c); BY[k] = c;
    for (const a of c.alias || []) BY[a] = c;
  }
  let ctx = null;                     // { cheats, multi, say(text), mode(m) }

  cmd('yardim', 'komut listesi (/yardim 2)', (a) => {
    const all = C.filter((c) => !c.build), per = 9, pages = Math.ceil(all.length / per), p = num(a[0], 1, 1, pages) | 0;
    return ['Komutlar ' + p + '/' + pages + ' — yapılar için /yapilar'].concat(all.slice((p - 1) * per, p * per).map((c) => '/' + c.k + ': ' + c.help));
  }, { cheat: false, alias: ['help', '?'] });
  cmd('yapilar', 'kurulabilen yapılar', () => ['Yapılar (bakış yönüne kurulur):', Object.keys(S).map((k) => '/' + k).join('  '), '/geri son yapıyı kaldırır'], { cheat: false });

  cmd('yaratici', 'yaratıcı moda geç', () => { ctx.mode('creative'); return 'Yaratıcı mod'; }, { alias: ['creative'] });
  cmd('hayatta', 'hayatta kalma moduna geç', () => { ctx.mode('survival'); return 'Hayatta kalma modu'; }, { alias: ['survival'] });
  cmd('mod', 'mod değiştir: /mod yaratici|hayatta', (a) => {
    const v = norm(a[0] || '');
    const m = v ? (/^(y|c|1)/.test(v) ? 'creative' : 'survival') : (G.isCreative() ? 'survival' : 'creative');
    ctx.mode(m); return m === 'creative' ? 'Yaratıcı mod' : 'Hayatta kalma modu';
  }, { alias: ['gamemode'] });
  cmd('uc', 'uçuşu aç/kapat (yaratıcı)', () => { const v = G.toggleFly(); return v === null ? 'Önce /yaratici yaz' : (v ? 'Uçuş açık' : 'Uçuş kapalı'); }, { alias: ['fly'] });

  const timeCmd = (k, help, v, label) => cmd(k, help, () => G.setTime(v) ? label : 'Ortak dünyada saat herkes için aynıdır');
  timeCmd('sabah', 'saati sabah yap', 0.32, 'Sabah oldu');
  timeCmd('gunduz', 'saati öğlen yap', 0.5, 'Gündüz oldu');
  timeCmd('aksam', 'saati akşam yap', 0.72, 'Gün batıyor');
  timeCmd('gece', 'saati gece yap', 0.0, 'Gece oldu');
  cmd('saat', '/saat 0-24', (a) => G.setTime(num(a[0], 12, 0, 24) % 24 / 24) ? 'Saat ayarlandı' : 'Ortak dünyada saat herkes için aynıdır');
  const skyCmd = (k, help, v, label) => cmd(k, help, () => G.setWeather(v) ? label : 'Ortak dünyada hava herkes için aynıdır');
  skyCmd('temiz', 'havayı aç', 'clear', 'Hava açtı');
  skyCmd('yagmur', 'yağmur başlat', 'rain', 'Yağmur başladı');
  skyCmd('firtina', 'yıldırımlı fırtına', 'storm', 'Fırtına başladı');
  skyCmd('kar', 'kar yağdır', 'snow', 'Kar yağıyor');
  skyCmd('sis', 'sisli hava', 'fog', 'Sis çöktü');
  skyCmd('kapali', 'bulutlu hava', 'cloudy', 'Hava kapandı');
  skyCmd('otohava', 'havayı otomatiğe al', 'auto', 'Hava otomatik');

  cmd('can', 'canını doldur', () => { G.heal(); return 'Canın doldu'; }, { alias: ['heal'] });
  cmd('doy', 'açlığını gider', () => { G.feed(); return 'Karnın tok'; });
  cmd('xp', 'seviye ekle: /xp 5', (a) => { G.addLevels(num(a[0], 5, 1, 100) | 0); return 'Seviye: ' + P.lvl; });
  cmd('olumsuz', 'hasar almayı aç/kapat', () => (G.toggleGod() ? 'Artık hasar almıyorsun' : 'Hasar yeniden açık'));
  cmd('hiz', 'yürüme hızı 1-4: /hiz 2', (a) => { P.speedK = num(a[0], 1, 0.5, 4); return 'Hız x' + P.speedK; });
  cmd('zipla', 'zıplama gücü 1-3: /zipla 2', (a) => { P.jumpK = num(a[0], 1, 1, 3); return 'Zıplama x' + P.jumpK; });
  cmd('gorus', 'gece görüşü aç/kapat', () => (G.toggleNightVision() ? 'Gece görüşü açık' : 'Gece görüşü kapalı'));
  cmd('normal', 'hız, zıplama ve güçleri sıfırla', () => { G.resetPowers(); return 'Her şey normale döndü'; });

  cmd('ver', 'eşya al: /ver beyaz beton 64', (a) => {
    let n = 64;
    if (a.length > 1 && isFinite(+a[a.length - 1])) n = num(a.pop(), 64, 1, 640) | 0;
    const q = norm(a.join(''));
    if (!q) return 'Örnek: /ver elmas 5';
    const ids = [];
    for (let id = 1; id <= W.MAXID; id++) if (W.DEF[id] && !W.DEF[id].hidden && id !== BL.BEDROCK) ids.push(id);
    for (const k in W.ITEMS) ids.push(+k);
    const id = ids.find((i) => norm(W.itemName(i)) === q) || ids.find((i) => norm(W.itemName(i)).includes(q));
    if (!id) return 'Eşya bulunamadı: ' + a.join(' ');
    G.addItem(id, n);
    return n + ' × ' + W.itemName(id) + ' verildi';
  }, { alias: ['give'] });
  cmd('aletler', 'alet ve şemsiye seti', () => { for (const id of [IT.IRON_PICK, IT.IRON_SWORD, IT.UMBRELLA, IT.BUCKET, IT.LIGHTER]) G.addItem(id, 1); G.addItem(BL.OBSIDIAN, 14); return 'Alet seti verildi'; });
  cmd('yemek', 'yemek seti', () => { for (const id of [IT.BURGER, IT.PIZZA, IT.CAKE, IT.STEAK, IT.BREAD]) G.addItem(id, 8); G.addItem(W.PLATE, 16); return 'Sofra hazır'; });
  cmd('yapiblok', 'yapı blokları seti', () => { for (const id of [M.white, M.gray, M.win, M.woodW, M.castle, M.qbrick, BL.LAMP, BL.DOOR, BL.BED]) G.addItem(id, 64); return 'Yapı blokları verildi'; });
  cmd('temizle', 'envanteri boşalt', () => { P.inv = new Array(36).fill(null); return 'Envanter boşaltıldı'; });

  const go = (x, y, z) => { G.teleport(x, y, z); };
  cmd('isinlan', '/isinlan x y z', (a) => {
    if (a.length < 2) return 'Örnek: /isinlan 100 50 -20';
    const off = G.inNether() ? W.NETHER_X : 0;
    const x = num(a[0], P.x - off, -30000, 30000) + off, z = num(a[a.length - 1], P.z, -30000, 30000);
    go(x, a.length > 2 ? num(a[1], null, 2, W.H - 3) : null, z);
    return 'Işınlandın: ' + Math.round(P.x - off) + ' ' + Math.round(P.y) + ' ' + Math.round(P.z);
  }, { alias: ['tp'] });
  cmd('yukari', 'bulunduğun yerin en üstüne çık', () => { go(P.x, null, P.z); return 'Yukarıdasın'; });
  cmd('ileri', 'ileri ışınlan: /ileri 50', (a) => { const n = num(a[0], 30, 1, 500); go(P.x - Math.sin(P.yaw) * n, null, P.z - Math.cos(P.yaw) * n); return n + ' blok ileri'; });
  cmd('koy', 'en yakın köye ışınlan', () => {
    const v = W.villagesNear(P.x, P.z, 1200).sort((a, b) => Math.hypot(a.cx - P.x, a.cz - P.z) - Math.hypot(b.cx - P.x, b.cz - P.z))[0];
    if (!v) return 'Yakında köy yok';
    go(v.cx + 0.5, null, v.cz + 16.5); return 'Köydesin';
  });
  cmd('dogum', 'doğum noktasına dön', () => { G.goSpawn(); return 'Doğum noktasındasın'; }, { alias: ['spawn'] });
  cmd('dogumayarla', 'burayı doğum noktası yap', () => G.setSpawnHere() ? 'Doğum noktası kaydedildi' : "Nether'de doğum noktası ayarlanamaz");
  cmd('zirh', 'elmas zırh, yay ve ok al', () => { for (let i = 0; i < 4; i++) G.addItem(IT.ARMOR_DIA + i, 1); G.addItem(IT.BOW, 1); G.addItem(IT.ARROW, 64); return 'Zırhı eline alıp Koy ile giy'; });
  cmd('ciftci', 'tarım ve balıkçılık seti', () => { for (const [id, n] of [[IT.HOE, 1], [IT.SEEDS, 32], [IT.ROD, 1], [IT.BOAT, 1], [104, 2]]) G.addItem(id, n); return 'Çiftçi seti verildi'; });
  cmd('nether', "Nether'e git ya da geri dön", () => { G.travel(); return G.inNether() ? "Nether'desin" : 'Yeryüzündesin'; });
  cmd('portal', 'önüne hazır Nether portalı kur', () => { G.makePortal(); return 'Portal kuruldu — içine gir'; });
  cmd('konum', 'koordinatlarını göster', () => 'Konum: ' + Math.floor(P.x - (G.inNether() ? W.NETHER_X : 0)) + ' ' + Math.floor(P.y) + ' ' + Math.floor(P.z), { cheat: false });
  cmd('tohum', 'dünya tohumunu göster', () => 'Tohum: ' + (ctx.seed || '?'), { cheat: false });

  cmd('cagir', 'yaratık çağır: /cagir inek 3', (a) => {
    let n = 1;
    if (a.length > 1 && isFinite(+a[a.length - 1])) n = num(a.pop(), 1, 1, 10) | 0;
    const q = norm(a.join(''));
    const hit = G.mobList().find(([k, name]) => norm(name) === q || k === q);
    if (!hit) return 'Yaratıklar: ' + G.mobList().map((m) => m[1]).join(', ');
    for (let i = 0; i < n; i++) G.summonAny(hit[0]);
    return n + ' × ' + hit[1] + ' geldi';
  }, { alias: ['summon'] });
  cmd('yaratiksil', 'tüm canavarları yok et', () => G.removeMobs('hostile') + ' canavar gitti');
  cmd('hayvansil', 'tüm hayvanları gönder', () => G.removeMobs('animal') + ' hayvan gitti');
  cmd('baris', 'canavarlar doğmasın (aç/kapat)', () => { const v = G.togglePeace(); if (v) G.removeMobs('hostile'); return v ? 'Barışçıl mod açık' : 'Barışçıl mod kapalı'; });

  // alan komutları
  const area = (fn) => { const b = builder(); fn(b); undo = W.setMany(b.list()); };
  cmd('duzle', 'önündeki alanı düzleştir: /duzle 20', (a) => { const n = num(a[0], 16, 4, 40) | 0, h = Math.floor(n / 2); area((b) => b.site(-h, 0, h, n, 16)); return 'Alan düzleştirildi'; });
  cmd('bosalt', 'önündeki alanı boşalt: /bosalt 8', (a) => { const n = num(a[0], 6, 2, 24) | 0, h = Math.floor(n / 2); area((b) => b.fill(-h, 1, 0, h, n, n, A)); return 'Alan boşaltıldı'; });
  cmd('platform', 'altına platform kur: /platform 7', (a) => { const h = Math.floor((num(a[0], 7, 3, 31) | 0) / 2); area((b) => b.fill(-h, 0, -3 - h, h, 0, -3 + h, BL.PLANKS)); return 'Platform kuruldu'; });
  cmd('duvar', 'önüne duvar ör: /duvar 12', (a) => { const h = Math.floor((num(a[0], 9, 3, 40) | 0) / 2); area((b) => b.fill(-h, 1, 1, h, 4, 1, M.castle)); return 'Duvar örüldü'; });
  cmd('kure', 'cam küre kur: /kure 6', (a) => {
    const R = num(a[0], 5, 3, 12) | 0;
    area((b) => { for (let u = -R; u <= R; u++) for (let y = -R; y <= R; y++) for (let w = -R; w <= R; w++) { const l = Math.hypot(u, y, w); if (l <= R + 0.3 && l > R - 0.8) b.set(u, y + R + 1, w + R + 1, BL.GLASS); } });
    return 'Küre kuruldu';
  });
  cmd('agac', 'önüne ağaç dik', () => { area((b) => tree(b, 0, 2, 4 + (Math.random() * 3 | 0))); return 'Ağaç dikildi'; });
  cmd('mesale', 'çevrene lambalar dik', () => { area((b) => { for (const [u, w] of [[-6, -3], [6, -3], [-6, 9], [6, 9], [0, 12]]) lampPost(b, u, w); }); return 'Lambalar dikildi'; });
  cmd('geri', 'son yapılan işi geri al', () => { if (!undo) return 'Geri alınacak bir şey yok'; W.setMany(undo); undo = null; return 'Geri alındı'; });

  for (const key of Object.keys(S)) {
    cmd(key, S[key].name + ' kur', () => { const n = build(key); return S[key].name + ' kuruldu (' + n + ' blok). Beğenmediysen /geri'; }, { build: true });
  }

  function run(text, context) {
    ctx = context;
    const parts = String(text).replace(/^\//, '').trim().split(/\s+/);
    let name = norm(parts.shift() || 'yardim');
    if (name === 'yap' && parts.length) name = norm(parts.shift());
    const c = BY[name];
    if (!c) return ['Bilinmeyen komut: /' + name + ' — /yardim yaz'];
    if (c.cheat && !ctx.cheats) return ['Bu dünyada hileler kapalı. Komutlar için yeni dünyada "Hilelere İzin Ver: Açık" seç.'];
    try {
      return [].concat(c.run(parts));
    } catch (e) {
      console.error(e);
      return ['Komut çalışmadı'];
    }
  }

  KD.Commands = {
    run: run,
    count: () => C.length,
    names: () => C.map((c) => c.k),
    structures: () => Object.keys(S)
  };
})(window.KD || (window.KD = {}));
