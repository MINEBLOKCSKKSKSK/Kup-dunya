/* Küp Dünya — dünya üretimi, bloklar, eşyalar, doku atlası, chunk verisi ve kafes (mesh) üretimi */
(function (KD) {
  'use strict';

  const CS = 16;      // chunk kenarı
  const H = 80;       // dünya yüksekliği
  const SEA = 28;     // deniz seviyesi
  const REG = 72;     // köy bölge boyutu

  const BL = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, LOG: 5, LEAVES: 6, PLANKS: 7, COBBLE: 8,
    COAL_ORE: 9, IRON_ORE: 10, DIAMOND_ORE: 11, WATER: 12, SNOW: 13, CACTUS: 14, GLASS: 15,
    BRICK: 16, BEDROCK: 17, TABLE: 18, FURNACE: 19, ICE: 20,
    WOOL: 21, WOOL_RED: 22, WOOL_BLUE: 23, SANDSTONE: 24, STONEBRICK: 25, BOOKSHELF: 26, PUMPKIN: 27, HAY: 28, MOSSY: 29,
    DOOR: 30,   // 30..45: yön*4 + (açık ? 2 : 0) + (üst ? 1 : 0)
    BED: 46,    // 46..53: yön*2 + (baş ? 1 : 0)
    LAMP: 54, ROOF: 55, MARBLE: 56, GRANITE: 57, DARKWOOD: 58, PALEWOOD: 59,
    WOOL_GREEN: 60, WOOL_YELLOW: 61, WOOL_BLACK: 62, MELON: 63, NIGHTSTONE: 64, PATH: 65, FARM: 66, LAVA: 171, OBSIDIAN: 72, PORTAL_X: 116, PORTAL_Z: 117, NETHERRACK: 118, SOULSAND: 119, NBRICK: 149, QUARTZ: 158, MAGMA: 159
  };
  const MAXID = 255;
  const IT = {
    WOOD_PICK: 100, STONE_PICK: 101, IRON_PICK: 102,
    WOOD_SWORD: 110, STONE_SWORD: 111, IRON_SWORD: 112,
    FLOUR: 208, UMBRELLA: 209, BREAD: 210, RAW_KOFTE: 211, KOFTE: 212, COOKIE: 213, BURGER: 214, PIZZA: 215, CAKE: 216,
    RAW_CHICKEN: 217, CHICKEN: 218, RAW_STEAK: 219, STEAK: 220, RAW_FISH: 221, FISH: 222,
    BUCKET: 223, WATER_BUCKET: 224, LAVA_BUCKET: 225,
    STICK: 200, COAL: 201, IRON_INGOT: 202, DIAMOND: 203, APPLE: 204, RAW_MEAT: 205, COOKED_MEAT: 206, LEATHER: 207
  };

  // ---------- Rastgele sayı ve gürültü ----------
  function hash3(x, y, z, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1442695041) ^ Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }
  function hash2(x, y, s) { return hash3(x, y, 0, s); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function vn2(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function vn3(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const l = (a, b, t) => a + (b - a) * t;
    const c000 = hash3(xi, yi, zi, s), c100 = hash3(xi + 1, yi, zi, s);
    const c010 = hash3(xi, yi + 1, zi, s), c110 = hash3(xi + 1, yi + 1, zi, s);
    const c001 = hash3(xi, yi, zi + 1, s), c101 = hash3(xi + 1, yi, zi + 1, s);
    const c011 = hash3(xi, yi + 1, zi + 1, s), c111 = hash3(xi + 1, yi + 1, zi + 1, s);
    return l(l(l(c000, c100, u), l(c010, c110, u), v), l(l(c001, c101, u), l(c011, c111, u), v), w);
  }
  function fbm(x, y, s, oct) {
    let a = 0, amp = 1, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      a += amp * (vn2(x * f, y * f, s + i * 31) * 2 - 1);
      norm += amp; amp *= 0.5; f *= 2;
    }
    return a / norm;
  }
  function seedFrom(str) {
    str = String(str || '').trim();
    if (/^-?\d+$/.test(str)) return parseInt(str, 10) | 0;
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h | 0;
  }

  // ---------- Bloklar ----------
  const DEF = [];
  function def(id, o) {
    DEF[id] = Object.assign({ id: id, name: '?', hard: 1, pick: 0, solid: true, tr: false, drop: id, color: [128, 128, 128], t: null }, o);
  }
  const nz = (c, a) => ({ k: 'noise', c: c, a: a });
  const all = (s) => [s, s, s];
  const GRN = [92, 160, 64], DRT = [126, 88, 54], STN = [128, 128, 128];

  def(BL.AIR, { name: 'Hava', solid: false, drop: 0, hard: 0 });
  def(BL.GRASS, { name: 'Çim', hard: 0.6, drop: BL.DIRT, color: GRN, t: [nz(GRN, 18), { k: 'grass_side', c: GRN, c2: DRT, a: 12 }, nz(DRT, 14)] });
  def(BL.DIRT, { name: 'Toprak', hard: 0.5, color: DRT, t: all(nz(DRT, 16)) });
  def(BL.STONE, { name: 'Taş', hard: 1.5, pick: 1, drop: BL.COBBLE, color: STN, t: all(nz(STN, 14)) });
  def(BL.SAND, { name: 'Kum', hard: 0.5, color: [219, 207, 140], t: all(nz([219, 207, 140], 10)) });
  def(BL.LOG, { name: 'Odun', hard: 2, color: [120, 88, 52], t: [
    { k: 'log_top', c: [170, 130, 78], c2: [128, 94, 56] }, { k: 'log_side', c: [112, 82, 48], a: 10 },
    { k: 'log_top', c: [170, 130, 78], c2: [128, 94, 56] }] });
  def(BL.LEAVES, { name: 'Yaprak', hard: 0.2, color: [60, 130, 50], t: all({ k: 'leaves', c: [60, 132, 52], a: 24 }) });
  def(BL.PLANKS, { name: 'Tahta', hard: 2, color: [176, 132, 80], t: all({ k: 'planks', c: [182, 138, 86], a: 8 }) });
  def(BL.COBBLE, { name: 'Kaldırım Taşı', hard: 2, pick: 1, color: [110, 110, 112], t: all({ k: 'cobble', c: [116, 116, 118], a: 10 }) });
  def(BL.COAL_ORE, { name: 'Kömür Cevheri', hard: 3, pick: 1, drop: IT.COAL, color: [90, 90, 90], t: all({ k: 'ore', c: [28, 28, 28], base: STN }) });
  def(BL.IRON_ORE, { name: 'Demir Cevheri', hard: 3, pick: 2, color: [170, 140, 120], t: all({ k: 'ore', c: [222, 170, 134], base: STN }) });
  def(BL.DIAMOND_ORE, { name: 'Elmas Cevheri', hard: 3, pick: 3, drop: IT.DIAMOND, color: [120, 220, 230], t: all({ k: 'ore', c: [104, 232, 240], base: STN }) });
  def(BL.WATER, { name: 'Su', hard: 0, solid: false, tr: true, drop: 0, color: [50, 100, 210], t: all({ k: 'water', c: [46, 100, 212] }) });
  def(BL.SNOW, { name: 'Kar', hard: 0.2, color: [240, 246, 250], t: [nz([246, 250, 253], 6), { k: 'snow_side', c: [246, 250, 253], c2: DRT }, nz(DRT, 14)] });
  def(BL.CACTUS, { name: 'Kaktüs', hard: 0.4, color: [46, 126, 50], t: all({ k: 'cactus', c: [46, 126, 50], a: 8 }) });
  def(BL.GLASS, { name: 'Cam', hard: 0.3, tr: true, drop: 0, color: [200, 232, 242], t: all({ k: 'glass', c: [200, 232, 242] }) });
  def(BL.BRICK, { name: 'Tuğla', hard: 2, pick: 1, color: [160, 74, 54], t: all({ k: 'brick', c: [160, 74, 54], c2: [200, 194, 180] }) });
  def(BL.BEDROCK, { name: 'Ana Kaya', hard: -1, color: [60, 60, 62], t: all(nz([60, 60, 64], 40)) });
  def(BL.TABLE, { name: 'Üretim Masası', hard: 2.5, color: [150, 110, 70], t: [
    { k: 'table', c: [180, 136, 84] }, { k: 'planks', c: [150, 110, 68], a: 6 }, { k: 'planks', c: [150, 110, 68], a: 6 }] });
  def(BL.FURNACE, { name: 'Fırın', hard: 3, pick: 1, color: [110, 110, 110], t: [nz(STN, 12), { k: 'furnace', c: [120, 120, 120] }, nz(STN, 12)] });
  def(BL.ICE, { name: 'Buz', hard: 0.5, tr: true, drop: 0, color: [170, 210, 250], t: all(nz([168, 208, 250], 6)) });

  const wool = (id, name, c) => def(id, { name: name, hard: 0.8, color: c, t: all(nz(c, 14)) });
  wool(BL.WOOL, 'Beyaz Yün', [230, 230, 224]);
  wool(BL.WOOL_RED, 'Kırmızı Yün', [184, 52, 46]);
  wool(BL.WOOL_BLUE, 'Mavi Yün', [52, 86, 176]);
  def(BL.SANDSTONE, { name: 'Kumtaşı', pick: 1, color: [208, 190, 130], t: all({ k: 'planks', c: [212, 194, 136], a: 12 }) });
  def(BL.STONEBRICK, { name: 'Taş Tuğla', pick: 1, color: [134, 134, 136], t: all({ k: 'brick', c: [134, 134, 136], c2: [90, 90, 94] }) });
  def(BL.BOOKSHELF, { name: 'Kitaplık', color: [150, 100, 70], t: [
    { k: 'planks', c: [182, 138, 86], a: 8 }, { k: 'books', c: [182, 138, 86] }, { k: 'planks', c: [182, 138, 86], a: 8 }] });
  def(BL.PUMPKIN, { name: 'Balkabağı', color: [214, 128, 34], t: [nz([180, 110, 30], 16), { k: 'log_side', c: [216, 128, 34], a: 8 }, nz([180, 110, 30], 16)] });
  def(BL.HAY, { name: 'Saman Balyası', color: [200, 168, 60], t: all({ k: 'log_side', c: [204, 172, 62], a: 30 }) });
  def(BL.MOSSY, { name: 'Yosunlu Taş', pick: 1, color: [100, 124, 90], t: all({ k: 'ore', c: [78, 128, 60], base: [116, 116, 118] }) });

  // Kapı: yön = yerleştirenin baktığı taraf (0: -z, 1: -x, 2: +z, 3: +x)
  const T = 0.1875;
  const PANEL = [[0, 0, 1 - T, 1, 1, 1], [1 - T, 0, 0, 1, 1, 1], [0, 0, 0, 1, 1, T], [0, 0, 0, T, 1, 1]];
  for (let v = 0; v < 16; v++) {
    const dir = v >> 2, open = (v >> 1) & 1, top = v & 1;
    const skin = { k: top ? 'door_top' : 'door_low', c: [168, 118, 68] };
    def(BL.DOOR + v, { name: 'Kapı', tr: true, drop: BL.DOOR, color: [168, 118, 68], hidden: v !== 0, part: 'door',
      boxes: [PANEL[open ? (dir + 1) % 4 : dir]], t: all(skin) });
  }
  for (let v = 0; v < 8; v++) {
    const head = v & 1;
    def(BL.BED + v, { name: 'Yatak', tr: true, drop: BL.BED, color: [184, 52, 46], hidden: v !== 0, part: 'bed',
      boxes: [[0, 0, 0, 1, 0.56, 1]],
      t: [{ k: head ? 'pillow' : 'blanket', c: [184, 52, 46] }, { k: 'bedside', c: [184, 52, 46] }, { k: 'planks', c: [150, 110, 68], a: 6 }] });
  }

  def(BL.LAMP, { name: 'Fener', color: [255, 216, 120], glow: true, t: all({ k: 'lamp', c: [255, 214, 110] }) });
  def(BL.ROOF, { name: 'Kiremit', pick: 1, color: [178, 82, 48], t: all({ k: 'roof', c: [178, 82, 48] }) });
  def(BL.MARBLE, { name: 'Mermer', pick: 1, color: [228, 226, 222], t: all({ k: 'marble', c: [228, 226, 222] }) });
  def(BL.GRANITE, { name: 'Granit', pick: 1, color: [164, 112, 100], t: all(nz([164, 112, 100], 34)) });
  def(BL.DARKWOOD, { name: 'Koyu Tahta', color: [104, 72, 46], t: all({ k: 'planks', c: [104, 72, 46], a: 8 }) });
  def(BL.PALEWOOD, { name: 'Açık Tahta', color: [214, 186, 134], t: all({ k: 'planks', c: [214, 186, 134], a: 7 }) });
  wool(BL.WOOL_GREEN, 'Yeşil Yün', [76, 140, 60]);
  wool(BL.WOOL_YELLOW, 'Sarı Yün', [226, 190, 50]);
  wool(BL.WOOL_BLACK, 'Siyah Yün', [40, 38, 44]);
  def(BL.MELON, { name: 'Karpuz', color: [70, 138, 52], t: [nz([92, 150, 60], 16), { k: 'log_side', c: [70, 138, 52], a: 10 }, nz([92, 150, 60], 16)] });
  def(BL.NIGHTSTONE, { name: 'Gece Taşı', pick: 2, color: [48, 36, 66], t: all({ k: 'ore', c: [122, 88, 170], base: [44, 34, 60] }) });
  def(BL.PATH, { name: 'Patika', color: [170, 140, 90], t: [nz([172, 142, 92], 20), { k: 'grass_side', c: [172, 142, 92], c2: DRT, a: 12 }, nz(DRT, 14)] });
  def(BL.FARM, { name: 'Tarla', color: [110, 76, 46], t: [{ k: 'farm', c: [104, 70, 42] }, nz(DRT, 14), nz(DRT, 14)] });

  // [ad, doku, renk, ek ayarlar, tarif girdisi, adet, kazma seviyesi]
  const C = (c) => ({ c: c });
  const NEW = [
    ['Andezit', 'stone', [136, 138, 136], null, [BL.COBBLE, 1], 1, 1],
    ['Diorit', 'stone', [196, 194, 192], { fleck: 0.9 }, [BL.COBBLE, 1], 1, 1],
    ['Bazalt', 'columns', [82, 82, 90], null, [BL.STONE, 1], 1, 1],
    ['Kayrak', 'strata', [92, 100, 112], null, [BL.STONE, 1], 1, 1],
    ['Kireçtaşı', 'stone', [204, 196, 170], null, [BL.SANDSTONE, 1], 1, 1],
    ['Obsidyen', 'gem', [38, 24, 58], null, [BL.NIGHTSTONE, 2], 1, 3],
    ['Kızıl Kumtaşı', 'strata', [178, 96, 56], null, [BL.SANDSTONE, 1], 1, 1],
    ['Çakıl', 'gravel', [132, 128, 124], null, [BL.COBBLE, 1], 2, 0],
    ['Cilalı Granit', 'polished', [170, 114, 100], null, [BL.GRANITE, 1], 1, 1],
    ['Cilalı Andezit', 'polished', [140, 142, 140], null, [67, 1], 1, 1],
    ['Cilalı Diorit', 'polished', [200, 198, 196], null, [68, 1], 1, 1],
    ['Cilalı Bazalt', 'polished', [76, 76, 84], null, [69, 1], 1, 1],
    ['Siyah Mermer', 'marble', [46, 44, 50], { v: [206, 190, 150] }, [BL.MARBLE, 1], 1, 1],
    ['Yeşil Mermer', 'marble', [52, 110, 88], { v: [206, 232, 214] }, [BL.MARBLE, 1], 1, 1],
    ['Huş Odunu', 'log', [222, 218, 204], { bark: 'birch', in: [206, 178, 122] }, [BL.LOG, 1], 1, 0],
    ['Huş Tahtası', 'planks', [208, 184, 134], null, [81, 1], 4, 0],
    ['Çam Odunu', 'log', [84, 60, 40], { in: [158, 116, 70] }, [BL.LOG, 1], 1, 0],
    ['Çam Tahtası', 'planks', [136, 98, 60], null, [83, 1], 4, 0],
    ['Ceviz Odunu', 'log', [72, 50, 36], { in: [120, 82, 54] }, [BL.LOG, 1], 1, 0],
    ['Ceviz Tahtası', 'planks', [96, 62, 42], null, [85, 1], 4, 0],
    ['Kiraz Odunu', 'log', [116, 70, 74], { in: [222, 160, 154] }, [BL.LOG, 1], 1, 0],
    ['Kiraz Tahtası', 'planks', [216, 144, 140], null, [87, 1], 4, 0],
    ['Sarı Tuğla', 'brick', [206, 164, 84], { c2: [190, 182, 164] }, [BL.BRICK, 1], 1, 1],
    ['Koyu Tuğla', 'brick', [94, 50, 46], { c2: [56, 48, 48] }, [BL.BRICK, 1], 1, 1],
    ['Beyaz Tuğla', 'brick', [216, 212, 204], { c2: [160, 156, 150] }, [BL.BRICK, 1], 1, 1],
    ['Yosunlu Tuğla', 'brick', [130, 132, 130], { c2: [88, 90, 88], moss: 1 }, [BL.STONEBRICK, 1], 1, 1],
    ['Mavi Kiremit', 'roof', [58, 98, 160], null, [BL.ROOF, 1], 1, 1],
    ['Yeşil Kiremit', 'roof', [62, 124, 86], null, [BL.ROOF, 1], 1, 1],
    ['Dama Karo', 'tiles', [226, 224, 218], { c2: [52, 52, 58] }, [BL.MARBLE, 1], 1, 1],
    ['Parke', 'parquet', [164, 112, 66], null, [BL.PLANKS, 1], 1, 0],
    ['Demir Bloğu', 'metal', [206, 208, 214], null, [IT.IRON_INGOT, 4], 1, 2],
    ['Altın Bloğu', 'metal', [240, 196, 62], null, [IT.IRON_INGOT, 6], 1, 2],
    ['Bakır Bloğu', 'metal', [196, 112, 78], null, [IT.IRON_INGOT, 3], 1, 2],
    ['Elmas Bloğu', 'gem', [106, 222, 226], null, [IT.DIAMOND, 4], 1, 3],
    ['Zümrüt Bloğu', 'gem', [44, 190, 108], null, [IT.DIAMOND, 4], 1, 3],
    ['Ametist', 'gem', [152, 98, 204], { glow: 0.25 }, [BL.GLASS, 4], 1, 1],
    ['Kuvars', 'polished', [232, 228, 220], null, [68, 2], 1, 1],
    ['Kil', 'noise', [160, 166, 178], { a: 7 }, [BL.DIRT, 2], 1, 0],
    ['Çamur', 'mud', [86, 66, 50], null, [BL.DIRT, 1], 1, 0],
    ['Kızıl Kum', 'sand', [190, 104, 54], null, [BL.SAND, 1], 1, 0],
    ['Yosun', 'moss', [84, 122, 46], null, [BL.LEAVES, 2], 1, 0],
    ['Terakota', 'noise', [152, 94, 68], { a: 7 }, [124, 1], 1, 1],
    ['Sarı Terakota', 'noise', [190, 134, 54], { a: 7 }, [124, 1], 1, 1],
    ['Sıkı Buz', 'ice', [138, 182, 240], null, [BL.ICE, 2], 1, 1],
    ['Turuncu Yün', 'wool', [222, 122, 40], null, [BL.WOOL, 1], 1, 0],
    ['Mor Yün', 'wool', [128, 68, 168], null, [BL.WOOL, 1], 1, 0],
    ['Pembe Yün', 'wool', [228, 138, 166], null, [BL.WOOL, 1], 1, 0],
    ['Turkuaz Yün', 'wool', [42, 156, 164], null, [BL.WOOL, 1], 1, 0],
    ['Kristal Fener', 'lamp', [130, 220, 255], null, [BL.LAMP, 1], 1, 0],
    ['Işık Taşı', 'glowstone', [206, 150, 66], null, [BL.LAMP, 2], 1, 0]
  ];
  const NEWBLOCKS = [];
  NEW.forEach((b, i) => {
    const id = i < 33 ? 67 + i : 120 + i - 33;
    const [name, kind, color, extra, inp, count, pick] = b;
    // tarif girdisindeki 67.. numaraları listedeki sırayla aynı bloklardır
    const spec = Object.assign({ k: kind, c: color }, extra || {});
    let t = all(spec);
    if (kind === 'log') {
      const top = { k: 'log_top', c: extra.in, c2: color };
      t = [top, { k: extra.bark || 'log_side', c: color }, top];
    }
    def(id, { name: name, color: color, pick: pick, glow: kind === 'lamp' || kind === 'glowstone', t: t });
    NEWBLOCKS.push({ id: id, inp: inp, count: count, time: pick >= 3 ? 8 : pick ? 4 : (kind === 'log' || kind === 'planks' || kind === 'parquet' ? 2.5 : 1.2) });
  });

  // yapı blokları (60): [ad, doku, renk, doku ekleri, blok ekleri]
  const BUILD = [
    ["Beyaz Beton", "concrete", [232, 234, 236], {}, {}],
    ["Açık Gri Beton", "concrete", [168, 170, 174], {}, {}],
    ["Gri Beton", "concrete", [92, 96, 102], {}, {}],
    ["Siyah Beton", "concrete", [34, 35, 40], {}, {}],
    ["Kırmızı Beton", "concrete", [176, 48, 44], {}, {}],
    ["Turuncu Beton", "concrete", [226, 116, 34], {}, {}],
    ["Sarı Beton", "concrete", [240, 188, 40], {}, {}],
    ["Yeşil Beton", "concrete", [82, 150, 56], {}, {}],
    ["Mavi Beton", "concrete", [44, 88, 176], {}, {}],
    ["Turkuaz Beton", "concrete", [34, 150, 166], {}, {}],
    ["Mor Beton", "concrete", [118, 52, 158], {}, {}],
    ["Pembe Beton", "concrete", [222, 120, 156], {}, {}],
    ["Beyaz Cam", "stained", [232, 234, 236], {}, {"tr": true, "hard": 0.3}],
    ["Kırmızı Cam", "stained", [176, 48, 44], {}, {"tr": true, "hard": 0.3}],
    ["Sarı Cam", "stained", [240, 188, 40], {}, {"tr": true, "hard": 0.3}],
    ["Yeşil Cam", "stained", [82, 150, 56], {}, {"tr": true, "hard": 0.3}],
    ["Mavi Cam", "stained", [44, 88, 176], {}, {"tr": true, "hard": 0.3}],
    ["Turkuaz Cam", "stained", [34, 150, 166], {}, {"tr": true, "hard": 0.3}],
    ["Mor Cam", "stained", [118, 52, 158], {}, {"tr": true, "hard": 0.3}],
    ["Pembe Cam", "stained", [222, 120, 156], {}, {"tr": true, "hard": 0.3}],
    ["Beyaz Terakota", "concrete", [210, 180, 164], {}, {}],
    ["Kızıl Terakota", "concrete", [146, 62, 48], {}, {}],
    ["Yeşil Terakota", "concrete", [78, 90, 48], {}, {}],
    ["Mavi Terakota", "concrete", [76, 62, 94], {}, {}],
    ["Siyah Terakota", "concrete", [46, 30, 26], {}, {}],
    ["Beyaz Sıva", "plaster", [236, 232, 222], {}, {}],
    ["Bej Sıva", "plaster", [218, 196, 158], {}, {}],
    ["Gri Sıva", "plaster", [150, 150, 150], {}, {}],
    ["Mavi Sıva", "plaster", [150, 184, 214], {}, {}],
    ["Somon Sıva", "plaster", [226, 156, 128], {}, {}],
    ["Asfalt", "asphalt", [58, 60, 66], {}, {}],
    ["Yol Çizgisi", "asphalt", [58, 60, 66], {"line": [232, 232, 224]}, {}],
    ["Kaldırım Karosu", "tiles", [172, 170, 164], {"c2": [150, 148, 144]}, {}],
    ["Havuz Karosu", "tiles", [120, 206, 232], {"c2": [84, 176, 216]}, {}],
    ["Mavi Fayans", "tiles", [236, 240, 244], {"c2": [96, 140, 200]}, {}],
    ["Yeşil Fayans", "tiles", [230, 240, 232], {"c2": [110, 180, 150]}, {}],
    ["Altın Karo", "polished", [232, 192, 80], {}, {}],
    ["Kuvars Tuğla", "brick", [238, 234, 228], {"c2": [190, 186, 180]}, {}],
    ["Kuvars Sütun", "columns", [232, 228, 220], {}, {}],
    ["Kale Taşı", "brick", [138, 134, 128], {"c2": [92, 88, 84], "rows": 3}, {}],
    ["Koyu Kale Taşı", "brick", [86, 84, 88], {"c2": [52, 50, 54], "rows": 3}, {}],
    ["Siyah Kiremit", "roof", [52, 54, 62], {}, {}],
    ["Beyaz Tahta", "planks", [226, 220, 208], {}, {}],
    ["Gri Tahta", "planks", [134, 130, 126], {}, {}],
    ["Kızıl Tahta", "planks", [150, 66, 46], {}, {}],
    ["Çelik Panel", "metal", [160, 170, 184], {}, {}],
    ["Koyu Çelik", "metal", [74, 80, 92], {}, {}],
    ["Modern Pencere", "window", [138, 196, 232], {"c2": [52, 58, 68]}, {}],
    ["Beyaz Pencere", "window", [150, 204, 236], {"c2": [238, 240, 240]}, {}],
    ["Hastane Artısı", "cross", [244, 246, 248], {"c2": [214, 40, 44]}, {}],
    ["Televizyon", "screen", [30, 32, 38], {}, {}],
    ["Bilgisayar", "screen", [30, 32, 38], {"code": 1}, {}],
    ["Market Rafı", "shelf", [176, 128, 80], {}, {}],
    ["Buzdolabı", "fridge", [228, 232, 236], {}, {}],
    ["Havalandırma", "vent", [176, 180, 188], {}, {}],
    ["Kırmızı Tabela", "sign", [190, 44, 44], {}, {"glow": true}],
    ["Mavi Tabela", "sign", [36, 84, 176], {}, {"glow": true}],
    ["Saat", "clock", [120, 88, 56], {}, {}],
    ["Beyaz Neon", "lamp", [244, 246, 255], {}, {"glow": true}],
    ["Pembe Neon", "lamp", [255, 110, 190], {}, {"glow": true}],
    ["Yeşil Neon", "lamp", [110, 255, 150], {}, {"glow": true}],
  ];
  const BUILD_IDS = [], B = {};
  for (let id = 172; id <= 199; id++) BUILD_IDS.push(id);
  for (let id = 226; id <= 255; id++) BUILD_IDS.push(id);
  for (let id = 113; id <= 119; id++) BUILD_IDS.push(id);
  BUILD.forEach(([name, kind, color, extra, o], i) => {
    const id = BUILD_IDS[i];
    B[name] = id;
    def(id, Object.assign({ name: name, color: color, pick: kind === 'planks' || kind === 'screen' ? 0 : 1, t: all(Object.assign({ k: kind, c: color }, extra)) }, o));
    const base = kind === 'stained' ? BL.GLASS : kind === 'planks' ? BL.PLANKS : kind === 'metal' ? IT.IRON_INGOT : kind === 'lamp' ? BL.LAMP : BL.STONE;
    NEWBLOCKS.push({ id: id, inp: [base, 1], count: 1, time: kind === 'stained' ? 0.5 : kind === 'planks' ? 2.5 : 2 });
  });

  // eski blokların ayrıntılı malzemeleri
  const skin = (id, specs) => { DEF[id].t = specs; };
  skin(BL.GRASS, [{ k: 'grass', c: [96, 150, 58] }, { k: 'grass_side', c: [96, 150, 58], c2: DRT }, { k: 'dirt', c: DRT }]);
  skin(BL.DIRT, all({ k: 'dirt', c: DRT }));
  skin(BL.STONE, all({ k: 'stone', c: STN }));
  skin(BL.SAND, all({ k: 'sand', c: [216, 198, 144] }));
  skin(BL.SNOW, [{ k: 'snow', c: [206, 216, 230] }, { k: 'snow_side', c: [206, 216, 230], c2: DRT }, { k: 'dirt', c: DRT }]);
  skin(BL.BEDROCK, all({ k: 'cobble', c: [62, 62, 66] }));
  skin(BL.ICE, all({ k: 'ice', c: [168, 208, 250] }));
  for (const id of [BL.WOOL, BL.WOOL_RED, BL.WOOL_BLUE, BL.WOOL_GREEN, BL.WOOL_YELLOW, BL.WOOL_BLACK]) skin(id, all({ k: 'wool', c: DEF[id].color }));
  skin(BL.SANDSTONE, all({ k: 'strata', c: [212, 188, 132] }));
  skin(BL.MOSSY, all({ k: 'cobble', c: [118, 118, 118], moss: 1 }));
  skin(BL.GRANITE, all({ k: 'stone', c: [164, 112, 100], fleck: 0.9 }));
  skin(BL.PUMPKIN, [{ k: 'gourd', c: [200, 112, 28] }, { k: 'gourd', c: [218, 126, 30] }, { k: 'gourd', c: [200, 112, 28] }]);
  skin(BL.MELON, all({ k: 'gourd', c: [94, 156, 56], stripe: 1 }));
  skin(BL.HAY, all({ k: 'hay', c: [208, 174, 70] }));
  skin(BL.PATH, [{ k: 'path', c: [138, 108, 72] }, { k: 'grass_side', c: [168, 138, 90], c2: DRT }, { k: 'dirt', c: DRT }]);
  skin(BL.FARM, [{ k: 'farm', c: [104, 70, 44] }, { k: 'dirt', c: DRT }, { k: 'dirt', c: DRT }]);
  skin(BL.FURNACE, [{ k: 'stone', c: STN }, { k: 'furnace', c: [124, 122, 120] }, { k: 'stone', c: STN }]);
  for (let v = 0; v < 16; v++) skin(BL.DOOR + v, all({ k: 'door', c: [164, 114, 66], top: v & 1 }));

  // Yiyecek malzemeleri (yalnızca şekillerin dokusu)
  const MAT = { PORCELAIN: 160, BUN: 161, BUNSEED: 162, PATTY: 163, CHEESE: 164, LETTUCE: 165, PIZZA: 166, ICING: 167, SPONGE: 168, COOKIE: 169, ROAST: 170 };
  const mat = (id, spec) => def(id, { name: '', hidden: true, color: spec.c, t: all(spec) });
  mat(MAT.PORCELAIN, { k: 'porcelain', c: [238, 240, 244] });
  mat(MAT.BUN, { k: 'bun', c: [204, 140, 66] });
  mat(MAT.BUNSEED, { k: 'bun', c: [204, 136, 62], seeds: 1 });
  mat(MAT.PATTY, { k: 'meat', c: [124, 70, 42] });
  mat(MAT.CHEESE, { k: 'noise', c: [248, 196, 52], a: 6 });
  mat(MAT.LETTUCE, { k: 'leaves', c: [116, 196, 70] });
  mat(MAT.PIZZA, { k: 'pizza', c: [230, 180, 70] });
  mat(MAT.ICING, { k: 'icing', c: [252, 236, 238] });
  mat(MAT.SPONGE, { k: 'sponge', c: [232, 190, 112] });
  mat(MAT.COOKIE, { k: 'cookie', c: [204, 148, 80] });
  mat(MAT.ROAST, { k: 'meat', c: [184, 112, 52] });

  // yuvarlak parça: ['c', x, z, yarıçap, y0, y1, doku, gölge, üstYarıçap]
  const disc = (x, z, r, y0, y1, tex, k, rt) => ['c', x, z, r, y0, y1, tex, k || 1, rt === undefined ? r : rt];
  const box = (x0, y0, z0, x1, y1, z1, tex, k) => [x0, y0, z0, x1, y1, z1, tex, k || 1];
  const plate = () => [disc(0.5, 0.5, 0.34, 0.0, 0.035, MAT.PORCELAIN, 0.9, 0.44), disc(0.5, 0.5, 0.44, 0.035, 0.06, MAT.PORCELAIN, 1)];
  const FOOD = [
    [IT.BREAD, () => [disc(0.5, 0.5, 0.25, 0.06, 0.15, MAT.BUN), disc(0.5, 0.5, 0.25, 0.15, 0.25, MAT.BUN, 1, 0.12)]],
    [IT.KOFTE, () => [[0.34, 0.42], [0.63, 0.37], [0.53, 0.66]].map(p => disc(p[0], p[1], 0.13, 0.06, 0.15, MAT.PATTY, 1, 0.1))],
    [IT.COOKIE, () => [disc(0.36, 0.4, 0.15, 0.06, 0.1, MAT.COOKIE), disc(0.63, 0.45, 0.15, 0.06, 0.1, MAT.COOKIE), disc(0.48, 0.63, 0.15, 0.09, 0.13, MAT.COOKIE)]],
    [IT.BURGER, () => [disc(0.5, 0.5, 0.24, 0.06, 0.13, MAT.BUN), disc(0.5, 0.5, 0.28, 0.13, 0.155, MAT.LETTUCE), disc(0.5, 0.5, 0.25, 0.155, 0.23, MAT.PATTY),
      box(0.27, 0.23, 0.27, 0.73, 0.248, 0.73, MAT.CHEESE), disc(0.5, 0.5, 0.25, 0.248, 0.32, MAT.BUNSEED), disc(0.5, 0.5, 0.25, 0.32, 0.4, MAT.BUNSEED, 1, 0.1)]],
    [IT.PIZZA, () => [disc(0.5, 0.5, 0.42, 0.06, 0.11, MAT.PIZZA)]],
    [IT.CAKE, () => [disc(0.5, 0.5, 0.32, 0.06, 0.28, MAT.SPONGE), disc(0.5, 0.5, 0.33, 0.28, 0.36, MAT.ICING),
      box(0.485, 0.36, 0.485, 0.515, 0.48, 0.515, BL.WOOL_BLUE), box(0.488, 0.48, 0.488, 0.512, 0.53, 0.512, MAT.CHEESE, 2)]],
    [IT.CHICKEN, () => [disc(0.46, 0.48, 0.18, 0.06, 0.2, MAT.ROAST, 1, 0.11), box(0.58, 0.09, 0.45, 0.8, 0.13, 0.51, MAT.PORCELAIN)]],
    [IT.STEAK, () => [disc(0.44, 0.5, 0.2, 0.06, 0.12, MAT.PATTY), disc(0.62, 0.5, 0.15, 0.06, 0.119, MAT.PATTY)]],
    [IT.FISH, () => [box(0.25, 0.06, 0.4, 0.68, 0.13, 0.6, MAT.ROAST), box(0.68, 0.075, 0.44, 0.76, 0.115, 0.56, MAT.ROAST), box(0.76, 0.06, 0.36, 0.84, 0.11, 0.64, MAT.ROAST)]],
    [IT.COOKED_MEAT, () => [disc(0.5, 0.5, 0.22, 0.06, 0.16, MAT.ROAST, 1, 0.16)]],
    [IT.APPLE, () => [disc(0.5, 0.5, 0.1, 0.06, 0.12, BL.WOOL_RED, 1, 0.16), disc(0.5, 0.5, 0.16, 0.12, 0.2, BL.WOOL_RED), disc(0.5, 0.5, 0.16, 0.2, 0.26, BL.WOOL_RED, 1, 0.08), box(0.49, 0.26, 0.49, 0.51, 0.32, 0.51, BL.LOG)]]
  ];
  const PLATE = 137;
  const lowBlock = (id, o) => def(id, Object.assign({ solid: false, tr: true, hard: 0.3, t: all({ k: 'porcelain', c: [238, 240, 244] }) }, o));
  lowBlock(PLATE, { name: 'Tabak', color: [236, 238, 242], icon: 'plate', plate: true, boxes: [[0.06, 0, 0.06, 0.94, 0.12, 0.94]], parts: plate() });
  const PLATE_OF = {};
  FOOD.forEach(([item, shape], i) => {
    const id = 138 + i;
    PLATE_OF[item] = id;
    lowBlock(id, { name: 'Yemek Tabağı', color: [236, 238, 242], icon: 'plate', plate: true, food: item, drop: PLATE, hidden: true,
      boxes: [[0.06, 0, 0.06, 0.94, 0.3, 0.94]], parts: plate().concat(shape()) });
  });
  const CARPETS = [['Beyaz Halı', BL.WOOL], ['Kırmızı Halı', BL.WOOL_RED], ['Mavi Halı', BL.WOOL_BLUE], ['Yeşil Halı', BL.WOOL_GREEN],
    ['Sarı Halı', BL.WOOL_YELLOW], ['Siyah Halı', BL.WOOL_BLACK], ['Turuncu Halı', 131], ['Mor Halı', 132]].map(([name, woolId], i) => {
    const id = 150 + i, c = DEF[woolId].color;
    lowBlock(id, { name: name, color: c, icon: 'carpet', t: all({ k: 'wool', c: c }), boxes: [[0, 0, 0, 1, 0.07, 1]], parts: [box(0, 0, 0, 1, 0.065, 1, id)] });
    return { id: id, wool: woolId };
  });

  def(BL.LAVA, { name: 'Lav', hard: -1, solid: false, tr: true, glow: true, hidden: true, drop: 0, color: [240, 110, 30], t: all({ k: 'lava', c: [236, 96, 20] }) });

  // Elle kırma süresi (saniye)
  const TIMES = { 1: 2, 2: 1.5, 3: 5, 4: 1, 5: 3, 6: 0.5, 7: 2.5, 8: 5, 9: 6, 10: 7, 11: 8, 13: 0.8, 14: 1, 15: 0.8, 16: 5, 18: 3, 19: 5, 20: 1.5,
    21: 1.2, 22: 1.2, 23: 1.2, 24: 4, 25: 5, 26: 2.5, 27: 2, 28: 1.5, 29: 5,
    54: 0.6, 55: 4, 56: 5, 57: 5, 58: 2.5, 59: 2.5, 60: 1.2, 61: 1.2, 62: 1.2, 63: 1.5, 64: 10, 65: 1.5, 66: 1.5 };
  NEWBLOCKS.forEach(n => { TIMES[n.id] = n.time; });
  for (let i = 1; i <= MAXID; i++) if (DEF[i]) DEF[i].time = TIMES[i] || (DEF[i].part === 'door' ? 3 : DEF[i].part === 'bed' ? 1.5 : 1);

  // ---------- Nether ----------
  const netherDef = (id, o) => { if (DEF[id]) throw new Error('blok numarası dolu: ' + id); def(id, o); };
  [[BL.PORTAL_X, 'x'], [BL.PORTAL_Z, 'z']].forEach(p => netherDef(p[0], { name: 'Nether Portalı', hard: -1, solid: false, tr: true, glow: true, hidden: true, drop: 0, portal: p[1], color: [150, 60, 220], t: all({ k: 'portal', c: [128, 40, 206] }) }));
  netherDef(BL.NETHERRACK, { name: 'Nether Taşı', hard: 0.5, pick: 1, color: [112, 46, 46], t: all({ k: 'cobble', c: [118, 48, 46], a: 14 }) });
  netherDef(BL.SOULSAND, { name: 'Ruh Kumu', hard: 0.6, color: [84, 64, 52], t: all(nz([84, 64, 52], 30)) });
  netherDef(BL.NBRICK, { name: 'Nether Tuğlası', hard: 2, pick: 1, color: [58, 26, 30], t: all({ k: 'brick', c: [66, 30, 34], c2: [30, 14, 18] }) });
  netherDef(BL.QUARTZ, { name: 'Kuvars Cevheri', hard: 3, pick: 1, color: [180, 140, 130], t: all({ k: 'ore', c: [236, 228, 218], base: [112, 46, 46] }) });
  netherDef(BL.MAGMA, { name: 'Magma', hard: 0.8, pick: 1, glow: true, color: [200, 90, 30], t: all({ k: 'ore', c: [250, 140, 36], base: [72, 30, 22], glow: 0.9 }) });
  BL.GLOW = NEWBLOCKS.map(n => n.id).find(i => DEF[i].name === 'Işık Taşı');
  const NETHER_X = 100000, isNether = (x) => x > 50000;

  // ---------- Sandık ve ekinler ----------
  {   // Bilgisayar: ekran (iki yüzü de), ayak, klavye
    const k = BL.WOOL_BLACK, b = BL.WOOL_BLUE, w = BL.WOOL;
    netherDef(109, { name: 'Bilgisayar', hard: 1, color: [60, 110, 200], solid: false, tr: true, t: all({ k: 'wool', c: [46, 50, 60] }),
      boxes: [[0.02, 0, 0.05, 0.98, 0.95, 0.95]],
      parts: [[0.06, 0.3, 0.42, 0.94, 0.94, 0.5, k, 1], [0.11, 0.35, 0.5, 0.89, 0.89, 0.515, b, 1.35], [0.11, 0.35, 0.405, 0.89, 0.89, 0.42, b, 1.35],
        [0.44, 0.05, 0.43, 0.56, 0.3, 0.49, k, 0.9], [0.3, 0, 0.34, 0.7, 0.05, 0.6, k, 1], [0.14, 0, 0.66, 0.74, 0.06, 0.92, w, 0.9], [0.8, 0, 0.72, 0.9, 0.06, 0.86, w, 0.9]] });
  }
  netherDef(104, { name: 'Sandık', hard: 2, color: [160, 110, 56], t: [{ k: 'chest', c: [166, 114, 60], lid: true }, { k: 'chest', c: [166, 114, 60] }, { k: 'chest', c: [130, 90, 48], lid: true }] });
  [0, 1, 2, 3].forEach(st => {
    const id = 105 + st, h = [0.2, 0.4, 0.62, 0.76][st], ripe = st === 3, parts = [];
    for (let i = 0; i < 9; i++) {
      const x = 0.17 + (i % 3) * 0.3 + ((i * 7) % 5 - 2) * 0.022, z = 0.17 + Math.floor(i / 3) * 0.3 + ((i * 11) % 5 - 2) * 0.022, hh = h * (0.82 + ((i * 13) % 7) * 0.045);
      parts.push([x - 0.018, 0, z - 0.018, x + 0.018, hh, z + 0.018, ripe ? BL.HAY : id, 1]);
      if (st >= 2) parts.push([x - 0.042, hh - 0.02, z - 0.042, x + 0.042, hh + 0.17, z + 0.042, ripe ? BL.HAY : id, ripe ? 1.15 : 0.9]);
    }
    netherDef(id, { name: ripe ? 'Buğday (olgun)' : 'Buğday (büyüyor)', hard: 0.05, solid: false, tr: true, hidden: true, drop: 0, color: ripe ? [216, 180, 70] : [96, 158, 52],
      t: all(nz(st < 2 ? [92, 164, 50] : [130, 160, 56], 22)), parts: parts, boxes: [[0, 0, 0, 1, h + 0.15, 1]] });
  });

  const SOLID = new Uint8Array(256);
  for (let i = 0; i <= MAXID; i++) SOLID[i] = DEF[i] && DEF[i].solid ? 1 : 0;

  // ---------- Eşyalar ----------
  const ITEMS = {};
  function defItem(id, name, color, o) {
    ITEMS[id] = Object.assign({ id: id, name: name, color: color, stack: 64, food: 0, tool: null, tier: 0, dmg: 1 }, o || {});
  }
  IT.LIGHTER = 103;
  defItem(IT.LIGHTER, 'Çakmak', [170, 176, 190], { tool: 'lighter', stack: 1 });
  Object.assign(IT, { SEEDS: 300, WHEAT: 301, HOE: 302, BOW: 303, ARROW: 304, FIREWORK: 309, BOAT: 305, ROD: 306, ARMOR_IRON: 310, ARMOR_DIA: 314 });
  defItem(IT.SEEDS, 'Buğday Tohumu', [150, 170, 80]);
  defItem(IT.WHEAT, 'Buğday', [216, 180, 70]);
  defItem(IT.HOE, 'Çapa', [176, 182, 192], { tool: 'hoe', stack: 1 });
  defItem(IT.BOW, 'Yay', [150, 100, 56], { tool: 'bow', stack: 1 });
  defItem(IT.ARROW, 'Ok', [200, 190, 170]);
  defItem(IT.FIREWORK, 'Havai Fişek', [230, 70, 60]);
  defItem(IT.BOAT, 'Tekne', [150, 100, 56], { stack: 1 });
  defItem(IT.ROD, 'Olta', [160, 120, 70], { tool: 'rod', stack: 1 });
  ['Kask', 'Göğüslük', 'Pantolon', 'Bot'].forEach((n, i) => {
    defItem(IT.ARMOR_IRON + i, 'Demir ' + n, [208, 212, 220], { stack: 1 });
    defItem(IT.ARMOR_DIA + i, 'Elmas ' + n, [90, 224, 224], { stack: 1 });
  });
  defItem(IT.WOOD_PICK, 'Odun Kazma', [150, 110, 60], { tool: 'pick', tier: 1, stack: 1 });
  defItem(IT.STONE_PICK, 'Taş Kazma', [140, 140, 140], { tool: 'pick', tier: 2, stack: 1 });
  defItem(IT.IRON_PICK, 'Demir Kazma', [222, 222, 228], { tool: 'pick', tier: 3, stack: 1 });
  defItem(IT.WOOD_SWORD, 'Odun Kılıç', [160, 120, 70], { tool: 'sword', tier: 1, dmg: 3, stack: 1 });
  defItem(IT.STONE_SWORD, 'Taş Kılıç', [150, 150, 150], { tool: 'sword', tier: 2, dmg: 4, stack: 1 });
  defItem(IT.IRON_SWORD, 'Demir Kılıç', [225, 225, 232], { tool: 'sword', tier: 3, dmg: 5, stack: 1 });
  defItem(IT.STICK, 'Çubuk', [150, 110, 70]);
  defItem(IT.FLOUR, 'Un', [238, 228, 204]);
  defItem(IT.UMBRELLA, 'Şemsiye', [200, 44, 56], { tool: 'umbrella', stack: 1 });
  defItem(IT.BREAD, 'Ekmek', [204, 140, 66], { food: 5 });
  defItem(IT.RAW_KOFTE, 'Çiğ Köfte', [196, 96, 90], { food: 2 });
  defItem(IT.KOFTE, 'Köfte', [124, 70, 42], { food: 7 });
  defItem(IT.COOKIE, 'Kurabiye', [204, 148, 80], { food: 3 });
  defItem(IT.BURGER, 'Hamburger', [204, 140, 66], { food: 10 });
  defItem(IT.PIZZA, 'Pizza', [236, 188, 74], { food: 12 });
  defItem(IT.CAKE, 'Pasta', [244, 190, 200], { food: 12 });
  defItem(IT.RAW_CHICKEN, 'Çiğ Tavuk', [240, 176, 160], { food: 2 });
  defItem(IT.CHICKEN, 'Pişmiş Tavuk', [196, 118, 52], { food: 6 });
  defItem(IT.RAW_STEAK, 'Çiğ Biftek', [200, 62, 62], { food: 2 });
  defItem(IT.STEAK, 'Pişmiş Biftek', [128, 70, 40], { food: 8 });
  defItem(IT.RAW_FISH, 'Çiğ Balık', [140, 170, 190], { food: 2 });
  defItem(IT.FISH, 'Pişmiş Balık', [196, 142, 74], { food: 6 });
  defItem(IT.BUCKET, 'Boş Kova', [176, 182, 192], { stack: 16 });
  defItem(IT.WATER_BUCKET, 'Su Kovası', [176, 182, 192], { stack: 1 });
  defItem(IT.LAVA_BUCKET, 'Lav Kovası', [176, 182, 192], { stack: 1 });
  defItem(IT.COAL, 'Kömür', [40, 40, 40]);
  defItem(IT.IRON_INGOT, 'Demir Külçe', [215, 200, 190]);
  defItem(IT.DIAMOND, 'Elmas', [110, 230, 240]);
  defItem(IT.APPLE, 'Elma', [220, 50, 50], { food: 4 });
  defItem(IT.RAW_MEAT, 'Çiğ Et', [230, 120, 120], { food: 2 });
  defItem(IT.COOKED_MEAT, 'Pişmiş Et', [170, 90, 50], { food: 6 });
  defItem(IT.LEATHER, 'Deri', [140, 90, 50]);

  function itemName(id) { return DEF[id] ? DEF[id].name : ITEMS[id].name; }
  function itemColor(id) { return DEF[id] ? DEF[id].color : ITEMS[id].color; }
  function stackOf(id) { return DEF[id] ? 64 : ITEMS[id].stack; }
  function isBlockItem(id) { return id > 0 && !!DEF[id]; }

  // ---------- Doku atlası (tamamen prosedürel, dış dosya yok) ----------
  const TILE_COLS = 16, TS = 64, PAD = 8, CELL = TS + PAD * 2;
  const tileIndex = [], tilePos = [], maps = {};
  const tileUV = [];
  let atlasTex = null;

  function shade(c, k) { return [clamp(c[0] + k, 0, 255), clamp(c[1] + k, 0, 255), clamp(c[2] + k, 0, 255)]; }

  // ---------- Eşya ikonları ----------
  const ART = {
    seeds: ['............', '....##......', '...#ll#.....', '....##..##..', '.......#ll#.', '..##....##..', '.#ll#.......', '..##..##....', '.....#ll#...', '......##....'],
    wheat: ['....#..#....', '.#..ll.ll.#.', '.ll..#..#ll.', '..#l.ll.l#..', '...#.ll.#...', '....#dd#....', '.....dd.....', '....ddd.....', '....d.d.....', '...d..d.....'],
    hoe: ['..#######...', '.########...', '......hh#...', '......hh....', '.....hh.....', '....hh......', '...hh.......', '..hh........', '.hh.........', 'hh..........'],
    bow: ['..hhhh......', '.hh...hh....', '.h.....wh...', '.....w...h..', '....w.....h.', '...w......h.', '..w.......h.', '.w.......hh.', 'w......hh...', '....hhh.....'],
    arrow: ['.......ddd..', '........dd..', '.......hd#..', '......hh....', '.....hh.....', '....hh......', '...hh.......', '.whh........', '.wwh........', '..ww........'],
    boat: ['............', '............', '............', '##........##', '###......###', '.##########.', '.#dddddddd#.', '..########..', '............'],
    rod: ['.........hh.', '........hhw.', '.......hh.w.', '......hh..w.', '.....hh...w.', '....hh....w.', '...hh.....w.', '..hh.....rr.', '.hh......ww.', 'hh..........'],
    helmet: ['............', '...######...', '..#llllll#..', '.#l######d#.', '.##########.', '.###....###.', '.##......##.', '.dd......dd.'],
    chestp: ['.##......##.', '###..##..###', '############', '##.#llll#.##', '...######...', '...######...', '...######...', '...dddddd...'],
    legs: ['..########..', '..#llll###..', '..########..', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '..ddd..ddd..'],
    boots: ['............', '..##....##..', '..##....##..', '..##....##..', '.###....###.', '####....####', 'dddd....dddd'],
    bucket: ['..dddddddd..', '.d........d.', 'dddddddddddd', 'd##########d', 'dll########d', '.dl#######d.', '.dl#######d.', '..d######d..', '..dddddddd..'],
    lighter: ['.......ll...', '......l##l..', '.....l#..#..', '....l#...#..', '....##......', '....##..dd..', '.....##d##d.', '......dd###d', '.......d###d', '........ddd.'],
    wbucket: ['..dddddddd..', '.d........d.', 'dddddddddddd', 'dbbbbwwbbbbd', 'dll########d', '.dl#######d.', '.dl#######d.', '..d######d..', '..dddddddd..'],
    lbucket: ['..dddddddd..', '.d........d.', 'dddddddddddd', 'drryyrryrrrd', 'dll########d', '.dl#######d.', '.dl#######d.', '..d######d..', '..dddddddd..'],
    pick: ['..########..', '.##########.', '##...hh...##', '#....hh....#', '.....hh.....', '.....hh.....', '.....hh.....', '.....hh.....', '.....hh.....', '.....hh.....'],
    sword: ['.........lll', '........l###', '.......l###.', '......l###..', '.....l###...', '.d..l###....', '.dd###......', '..dd#.......', '.hhdd.......', 'hhh..d......', 'hh..........'],
    stick: ['.........hh.', '........hhd.', '.......hhd..', '......hhd...', '.....hhd....', '....hhd.....', '...hhd......', '..hhd.......', '.hhd........'],
    lump: ['....dddd....', '..dd####dd..', '.d##ll####d.', 'd###l######d', 'd##########d', 'd######dd##d', '.d########d.', '..dd####dd..', '....dddd....'],
    gem: ['...dddddd...', '..dll####d..', '.dll######d.', 'dll########d', '.d########d.', '..d######d..', '...d####d...', '....d##d....', '.....dd.....'],
    ingot: ['...ddddddd..', '..dlllllll#d', '.dlllllll##d', 'd########d#d', 'd########d#d', 'd########dd.', 'ddddddddd...'],
    apple: ['......hh....', '.....hh.....', '..ddd#dddd..', '.d#ll#####d.', 'd##l#######d', 'd##########d', 'd##########d', '.d########d.', '..dd###dd...'],
    meat: ['....ddddd...', '..dd#####d..', '.d##lll###d.', 'd###ll####d.', 'd########d..', '.d#####dd...', '..ddddll....', '.......lll..', '........ll..'],
    flour: ['....hh......', '...hhhh.....', '..dd##dd....', '.d##ll##d...', 'd##llll##d..', 'd########d..', 'd###hh###d..', 'd########d..', '.dddddddd...'],
    umbrella: ['.....hh.....', '...##ww##...', '..##wwww##..', '.##wwwwww##.', '##.#w..w#.##', '.....hh.....', '.....hh.....', '.....hh.....', '.....hh.h...', '......hhh...'],
    bread: ['............', '...ddddd....', '..d#l#l#d...', '.d##l#l##d..', 'd#########d.', 'd#########d.', '.ddddddddd..'],
    patty: ['............', '....ddd.....', '...d##ld....', '..dd###dddd.', '.d#ld#d##ld.', '.d###ddd###d', '..ddd..dddd.'],
    cookie: ['...dddd.....', '..d####d....', '.d#h###hd...', 'd####h###d..', 'd#h######d..', 'd####h#h#d..', '.d#h####d...', '..d####d....', '...dddd.....'],
    burger: ['....dddd....', '..dd#l#ldd..', '.d########d.', 'gggggggggggg', '.hhhhhhhhhh.', 'yyyyyyyyyy..', '.d########d.', '..dddddddd..'],
    pizza: ['...dddddd...', '..dyyyyyyd..', '.dyrryyyyyd.', 'dyyrryygyyyd', 'dyyyyyyyrryd', 'dygyyyyyrryd', '.dyyrryyyyd.', '..dyrrygyd..', '...dddddd...'],
    cake: ['.....y......', '.....b......', '..wwwbwwww..', '.wwrwwwwrww.', '.wwwwwwwwww.', '.##########.', '.rrrrrrrrrr.', '.##########.', '..dddddddd..'],
    drum: ['...dddd.....', '..d#ll#d....', '.d#l####d...', '.d#######d..', '.d######d...', '..dd####d...', '....dddww...', '.......www..', '.......ww.w.'],
    fish: ['............', '..dddd....d.', '.d#ll#d..dd.', 'd#w#####d#d.', 'd########dd.', '.d#####d.dd.', '..dddd....d.'],
    leather: ['.dd......dd.', 'd##dddddd##d', '.d########d.', '.d##l#####d.', '.d########d.', '.d#####l##d.', 'd##dddddd##d', '.dd......dd.']
  };
  const ART_OF = { 300: 'seeds', 301: 'wheat', 302: 'hoe', 303: 'bow', 304: 'arrow', 309: 'arrow', 305: 'boat', 306: 'rod', 310: 'helmet', 311: 'chestp', 312: 'legs', 313: 'boots', 314: 'helmet', 315: 'chestp', 316: 'legs', 317: 'boots', 103: 'lighter', 100: 'pick', 101: 'pick', 102: 'pick', 110: 'sword', 111: 'sword', 112: 'sword', 200: 'stick', 201: 'lump', 202: 'ingot', 203: 'gem', 204: 'apple', 205: 'meat', 206: 'meat', 207: 'leather',
    208: 'flour', 209: 'umbrella', 210: 'bread', 211: 'patty', 212: 'patty', 213: 'cookie', 214: 'burger', 215: 'pizza', 216: 'cake', 223: 'bucket', 224: 'wbucket', 225: 'lbucket', 217: 'drum', 218: 'drum', 219: 'meat', 220: 'meat', 221: 'fish', 222: 'fish' };
  const icons = {};
  let atlasCanvas = null;

  // Blok: dokulu küp görünümü. Eşya: piksel resim.
  function iconURL(id) {
    if (icons[id]) return icons[id];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 48;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    if (id === BL.DOOR) {
      [BL.DOOR + 1, BL.DOOR].forEach((d, k) => {
        const i = tileOf(d, 4);
        g.drawImage(atlasCanvas, tilePos[i][0], tilePos[i][1], TS, TS, 12, 2 + k * 22, 24, 22);
      });
    } else if (id === BL.BED) {
      g.fillStyle = '#96683f'; g.fillRect(4, 30, 40, 6); g.fillRect(4, 36, 5, 6); g.fillRect(39, 36, 5, 6);
      g.fillStyle = '#b8342e'; g.fillRect(4, 20, 40, 11);
      g.fillStyle = '#eceae2'; g.fillRect(4, 17, 13, 9);
    } else if (DEF[id] && DEF[id].icon === 'carpet') {
      const c = DEF[id].color, P2 = (dy, k) => {
        g.fillStyle = 'rgb(' + shade(c, k).map(Math.round).join(',') + ')';
        g.beginPath(); g.moveTo(24, 12 + dy); g.lineTo(46, 24 + dy); g.lineTo(24, 36 + dy); g.lineTo(2, 24 + dy); g.fill();
      };
      P2(4, -60); P2(0, 0);
    } else if (DEF[id] && DEF[id].icon === 'plate') {
      const oval = (rx, ry, cy, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(24, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
      oval(22, 12, 29, '#9aa4b4'); oval(22, 12, 26, '#f2f4f8'); oval(16, 8, 26, '#4a70b4'); oval(14, 7, 26, '#e8ebf2');
    } else if (DEF[id]) {
      const face = (f, m, dark) => {
        const i = tileOf(id, f);
        g.setTransform(m[0] / 16, m[1] / 16, m[2] / 16, m[3] / 16, m[4], m[5]);
        g.drawImage(atlasCanvas, tilePos[i][0], tilePos[i][1], TS, TS, 0, 0, 16, 16);
        if (dark) { g.fillStyle = 'rgba(0,0,0,' + dark + ')'; g.fillRect(0, 0, 16, 16); }
      };
      face(2, [21, -11, 21, 11, 3, 13], 0);
      face(4, [21, 11, 0, 22, 3, 13], 0.22);
      face(0, [21, -11, 0, 22, 24, 24], 0.42);
    } else {
      const art = ART[ART_OF[id]], c = ITEMS[id].color;
      const col = { '#': c, l: shade(c, 60), d: shade(c, -70), h: [140, 98, 56], g: [96, 170, 60], r: [200, 48, 40], y: [246, 200, 66], w: [250, 248, 242], b: [70, 110, 200] };
      const w = art[0].length, s = 4, oy = Math.floor((48 - art.length * s) / 2);
      art.forEach((row, y) => {
        for (let x = 0; x < w; x++) {
          const k = col[row[x]];
          if (!k) continue;
          g.fillStyle = 'rgb(' + k.join(',') + ')';
          g.fillRect(x * s, oy + y * s, s, s);
        }
      });
    }
    return (icons[id] = cv.toDataURL());
  }

  // Her blok için 3 doku (üst, yan, alt). Blok id'si id ise doku indeksleri 3*(id-1)+{0,1,2}.
  function buildAtlas(T) {
    if (atlasTex) return atlasTex;
    const specs = [], seen = new Map();
    for (let id = 1; id <= MAXID; id++) {
      if (!DEF[id]) continue;
      for (let k = 0; k < 3; k++) {
        const key = JSON.stringify(DEF[id].t[k]);
        if (!seen.has(key)) { seen.set(key, specs.length); specs.push(DEF[id].t[k]); }
        tileIndex[(id - 1) * 3 + k] = seen.get(key);
      }
    }
    const rows = Math.ceil(specs.length / TILE_COLS);
    const AW = TILE_COLS * CELL, AH = rows * CELL;
    const layers = ['col', 'nrm', 'spc', 'emi'].map(() => {
      const cv = document.createElement('canvas');
      cv.width = AW; cv.height = AH;
      const ctx = cv.getContext('2d');
      return { cv: cv, ctx: ctx, img: ctx.createImageData(AW, AH) };
    });
    const [A, N, S, E] = layers.map(l => l.img.data);
    specs.forEach((spec, i) => {
      const t = KD.Tex.render(spec, i * 131 + 7, TS);
      const cx = (i % TILE_COLS) * CELL, cy = Math.floor(i / TILE_COLS) * CELL;
      const at = (x, y) => ((y + TS) % TS) * TS + ((x + TS) % TS);
      for (let yy = 0; yy < CELL; yy++) for (let xx = 0; xx < CELL; xx++) {
        const x = xx - PAD, y = yy - PAD, q = at(x, y), p = ((cy + yy) * AW + cx + xx) * 4;
        // girintiler hafif karanlık (kendi gölgesi)
        const cav = 1 + Math.max(-0.16, Math.min(0.1, (t.h[q] - (t.h[at(x - 2, y - 2)] + t.h[at(x + 2, y + 2)]) / 2) * 0.6));
        for (let c = 0; c < 3; c++) A[p + c] = t.col[q * 3 + c] * cav;
        const dx = (t.h[at(x + 1, y)] - t.h[at(x - 1, y)]) * 2.2, dy = (t.h[at(x, y + 1)] - t.h[at(x, y - 1)]) * 2.2;
        const l = Math.hypot(dx, dy, 1);
        N[p] = 128 - dx / l * 127; N[p + 1] = 128 + dy / l * 127; N[p + 2] = 128 + 127 / l;
        S[p] = S[p + 1] = S[p + 2] = t.sp[q] * 255;
        for (let c = 0; c < 3; c++) E[p + c] = t.col[q * 3 + c] * t.em[q];
        A[p + 3] = N[p + 3] = S[p + 3] = E[p + 3] = 255;
      }
      tilePos[i] = [cx + PAD, cy + PAD];
      tileUV[i] = [(cx + PAD) / AW, (cx + PAD + TS) / AW, 1 - (cy + PAD + TS) / AH, 1 - (cy + PAD) / AH];
    });
    const texes = layers.map(l => {
      l.ctx.putImageData(l.img, 0, 0);
      const tex = new T.CanvasTexture(l.cv);
      tex.magFilter = T.LinearFilter;
      tex.minFilter = T.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      return tex;
    });
    atlasTex = texes[0];
    maps.normal = texes[1]; maps.specular = texes[2]; maps.emissive = texes[3];
    atlasCanvas = layers[0].cv;
    return atlasTex;
  }
  function tileOf(id, f) { return tileIndex[(id - 1) * 3 + (f === 2 ? 0 : (f === 3 ? 2 : 1))]; }

  // ---------- Dünya üretimi ----------
  const chunks = new Map();     // "cx,cz" -> chunk
  let lastCh = null;            // son okunan chunk
  const mapDel = chunks.delete.bind(chunks), mapClear = chunks.clear.bind(chunks), mapSet = chunks.set.bind(chunks);
  chunks.delete = (k) => { lastCh = null; return mapDel(k); };
  chunks.clear = () => { lastCh = null; mapClear(); };
  chunks.set = (k, v) => { lastCh = null; return mapSet(k, v); };
  const mods = new Map();       // "cx,cz" -> Map(idx -> blokId)  (oyuncunun değişiklikleri)
  const villageCache = new Map();
  const WS = { seed: 1 };

  function rawCol(x, z) {
    const s = WS.seed;
    if (isNether(x)) return { h: Math.round(27 + fbm(x / 46, z / 46, s + 61, 3) * 17), biome: 'nether', temp: 0, hum: 0, village: null };
    if (WS.flat) return { h: SEA + 4, biome: 'plains', temp: 0, hum: 0, village: null };
    const cont = fbm(x / 340, z / 340, s + 1, 4);
    const ridge = fbm(x / 130 + 311, z / 130 - 97, s + 2, 4);
    const det = fbm(x / 36, z / 36, s + 3, 2);
    const temp = fbm(x / 400 + 50, z / 400, s + 4, 2);
    const hum = fbm(x / 400, z / 400 + 70, s + 5, 2);
    let h = SEA - 4 + cont * 13 + det * 3 + Math.max(0, ridge - 0.15) * 70;
    h = Math.round(clamp(h, 4, H - 8));
    let biome;
    if (h < SEA) biome = 'ocean';
    else if (temp < -0.22 || h > 54) biome = 'snow';
    else if (temp > 0.24 && hum < 0.02) biome = 'desert';
    else if (hum > 0.1) biome = 'forest';
    else biome = 'plains';
    return { h: h, biome: biome, temp: temp, hum: hum, village: null };
  }

  const sparse = () => WS.flat && WS.gen >= 4;
  function regSize() { return sparse() ? 100 : (WS.gen >= 3 ? 52 : REG); }
  function villageOf(rx, rz) {
    const key = rx + ',' + rz;
    if (villageCache.has(key)) return villageCache.get(key);
    const many = WS.gen >= 3, R = regSize();
    let v = null;
    if (!isNether(rx * R) && hash2(rx, rz, WS.seed + 900) < (sparse() ? 0.75 : many ? 0.96 : WS.gen >= 2 ? 0.8 : 0.42)) {
      const pad = many ? 20 : 16;
      const cx = rx * R + pad + Math.floor(hash2(rx, rz, WS.seed + 901) * (R - pad * 2));
      const cz = rz * R + pad + Math.floor(hash2(rx, rz, WS.seed + 902) * (R - pad * 2));
      const c = rawCol(cx, cz);
      if ((many ? c.biome !== 'ocean' && c.h < 58 : c.biome === 'plains' || c.biome === 'forest') && c.h >= SEA + 2) {
        v = { key: key, cx: cx, cz: cz, h: c.h, biome: c.biome };
      }
    }
    if (villageCache.size > 4000) villageCache.clear();
    villageCache.set(key, v);
    return v;
  }

  function colInfo(x, z) {
    const base = rawCol(x, z);
    const v = villageOf(Math.floor(x / regSize()), Math.floor(z / regSize()));
    if (v && Math.hypot(x - v.cx, z - v.cz) <= (WS.gen >= 2 ? 19 : 10)) {
      return { h: v.h, biome: v.biome, temp: base.temp, hum: base.hum, village: v };
    }
    return base;
  }

  function villagesNear(x, z, r) {
    const out = [];
    const rx0 = Math.floor((x - r) / regSize()), rx1 = Math.floor((x + r) / regSize());
    const rz0 = Math.floor((z - r) / regSize()), rz1 = Math.floor((z + r) / regSize());
    for (let rx = rx0; rx <= rx1; rx++) for (let rz = rz0; rz <= rz1; rz++) {
      const v = villageOf(rx, rz);
      if (v && Math.hypot(v.cx - x, v.cz - z) <= r) out.push(v);
    }
    return out;
  }

  // Nether: taban, lav denizi, sarkan tavan, ışık taşı ve tuğla köprüler
  function netherVoxel(x, y, z, ci, s) {
    if (y === 0 || y === 70) return BL.BEDROCK;
    if (y > 70) return BL.AIR;
    const bz = ((z % 80) + 80) % 80;                    // kale köprüleri
    if (bz < 5) {
      if (y === 34) return BL.NBRICK;
      if (y === 35 && (bz === 0 || bz === 4) && (x & 1)) return BL.NBRICK;
      if (y > 34 && y < 40) return BL.AIR;
      if (y < 34 && ((x % 18) + 18) % 18 < 3 && bz > 0 && bz < 4) return BL.NBRICK;
    }
    const h = ci.h, top = Math.round(58 + fbm(x / 34 + 9, z / 34, s + 62, 3) * 16);
    if (y >= top) return hash3(x, y, z, s + 63) < 0.02 ? BL.QUARTZ : BL.NETHERRACK;
    if (y >= top - 3 && vn3(x * 0.16, y * 0.3, z * 0.16, s + 64) > 0.79) return BL.GLOW;
    if (y > h) return y <= 26 ? BL.LAVA : BL.AIR;
    if (y === h) {
      const p = vn3(x * 0.07, 0, z * 0.07, s + 65);
      if (p > 0.68) return BL.SOULSAND;
      if (p < 0.2 && h <= 29) return BL.MAGMA;
      return BL.NETHERRACK;
    }
    return hash3(x, y, z, s + 66) < 0.016 ? BL.QUARTZ : BL.NETHERRACK;
  }

  function genVoxel(x, y, z, ci, s) {
    if (ci.biome === 'nether') return netherVoxel(x, y, z, ci, s);
    const h = ci.h;
    if (y === 0) return BL.BEDROCK;
    if (y > h) return y <= SEA ? BL.WATER : BL.AIR;
    if (!WS.flat && y < h - 3 && y > 2 && vn3(x * 0.07, y * 0.09, z * 0.07, s + 500) > 0.66) return BL.AIR;
    if (y === h) {
      if (h < SEA + 2 || ci.biome === 'desert') return BL.SAND;
      if (ci.biome === 'snow') return BL.SNOW;
      return BL.GRASS;
    }
    if (y >= h - 3) {
      if (h < SEA + 2 || ci.biome === 'desert') return BL.SAND;
      return BL.DIRT;
    }
    if (y < 56 && hash3(x, y, z, s + 11) < 0.016) return BL.COAL_ORE;
    if (y < 40 && hash3(x, y, z, s + 12) < 0.009) return BL.IRON_ORE;
    if (y < 16 && hash3(x, y, z, s + 13) < 0.0035) return BL.DIAMOND_ORE;
    if (WS.gen >= 3) {                       // taş çeşitleri: büyük damarlar
      const v = vn3(x * 0.11, y * 0.11, z * 0.11, s + 800);
      if (v > 0.72) return 67;               // andezit
      if (v < 0.24) return 68;               // diorit
      if (vn3(x * 0.13, y * 0.13, z * 0.13, s + 801) > 0.76) return 74; // çakıl
    }
    return BL.STONE;
  }

  function put(ch, x, y, z, id, onlyAir) {
    const lx = x - ch.cx * CS, lz = z - ch.cz * CS;
    if (lx < 0 || lz < 0 || lx >= CS || lz >= CS || y < 0 || y >= H) return;
    const i = (y * CS + lz) * CS + lx;
    if (onlyAir && ch.data[i] !== BL.AIR) return;
    ch.data[i] = id;
  }

  function oakTree(ch, x, h, z, t, rad) {
    for (let k = 1; k <= t; k++) put(ch, x, h + k, z, BL.LOG, false);
    for (let dy = t - 2; dy <= t + 1; dy++) {
      const r = dy >= t ? 1 : rad;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > r + (dy >= t ? 0 : 1)) continue;
        put(ch, x + dx, h + dy, z + dz, BL.LEAVES, true);
      }
    }
  }

  function pineTree(ch, x, h, z, t) {
    for (let k = 1; k <= t; k++) put(ch, x, h + k, z, BL.LOG, false);
    for (let dy = 2; dy <= t + 1; dy++) {
      const r = Math.min(2, Math.max(0, Math.floor((t + 1 - dy) / 2)));
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > r) continue;
        put(ch, x + dx, h + dy, z + dz, BL.LEAVES, true);
      }
    }
  }

  function placeTreesAndCacti(ch) {
    const x0 = ch.cx * CS, z0 = ch.cz * CS;
    for (let bx = x0 - 4; bx < x0 + CS + 4; bx++) {
      for (let bz = z0 - 4; bz < z0 + CS + 4; bz++) {
        const r = hash2(bx, bz, WS.seed + 7);
        if (r > (sparse() ? 0.0005 : WS.flat ? 0.004 : 0.09)) continue;
        const ci = colInfo(bx, bz);
        if (ci.village || ci.biome === 'nether' || ci.h <= SEA + 1) continue;
        const h = ci.h;
        const r2 = hash2(bx, bz, WS.seed + 8);
        if (ci.biome === 'desert') {
          if (r > 0.02) continue;
          const n = 2 + Math.floor(r2 * 2);
          for (let k = 1; k <= n; k++) put(ch, bx, h + k, bz, BL.CACTUS, false);
        } else if (ci.biome === 'forest') {
          oakTree(ch, bx, h, bz, 5 + Math.floor(r2 * 2), 2);
        } else if (ci.biome === 'plains') {
          if (r > 0.018) continue;
          oakTree(ch, bx, h, bz, 4 + Math.floor(r2 * 2), 2);
        } else if (ci.biome === 'snow') {
          if (r > 0.02) continue;
          pineTree(ch, bx, h, bz, 6 + Math.floor(r2 * 2));
        }
      }
    }
  }

  // Köy evleri: 5x5 taban, 3 kat duvar, çatı. Kapı +z tarafında.
  const HOUSES = [{ dx: -7, dz: -6 }, { dx: 2, dz: 2 }];
  function placeVillages(ch) {
    const x0 = ch.cx * CS, z0 = ch.cz * CS;
    const rx0 = Math.floor((x0 - 30) / regSize()), rx1 = Math.floor((x0 + CS + 30) / regSize());
    const rz0 = Math.floor((z0 - 30) / regSize()), rz1 = Math.floor((z0 + CS + 30) / regSize());
    for (let rx = rx0; rx <= rx1; rx++) for (let rz = rz0; rz <= rz1; rz++) {
      const v = villageOf(rx, rz);
      if (!v) continue;
      if (v.cx < x0 - 30 || v.cx > x0 + CS + 30 || v.cz < z0 - 30 || v.cz > z0 + CS + 30) continue;
      const h = v.h;
      if (WS.gen >= 2) { bigVillage(ch, v); continue; }
      // kuyu
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) put(ch, v.cx + dx, h, v.cz + dz, BL.COBBLE, false);
      put(ch, v.cx, h, v.cz, BL.WATER, false);
      for (const hs of HOUSES) {
        const ax = v.cx + hs.dx, az = v.cz + hs.dz;
        for (let x = ax; x <= ax + 4; x++) for (let z = az; z <= az + 4; z++) {
          const edgeX = (x === ax || x === ax + 4), edgeZ = (z === az || z === az + 4);
          put(ch, x, h, z, BL.PLANKS, false);
          put(ch, x, h + 4, z, BL.PLANKS, false);
          for (let y = h + 1; y <= h + 3; y++) {
            let id;
            if (edgeX && edgeZ) id = BL.COBBLE;
            else if (edgeX || edgeZ) {
              if (z === az + 4 && x === ax + 2 && y <= h + 2) id = BL.AIR;           // kapı
              else if (y === h + 2 && ((edgeX && z === az + 2) || (edgeZ && z === az && x === ax + 2))) id = BL.GLASS;
              else id = BL.BRICK;
            } else id = BL.AIR;
            put(ch, x, y, z, id, false);
          }
        }
      }
    }
  }

  // Büyük köy: patikalar, kuyu, fenerler, tarlalar ve dört farklı ev
  const PLOTS = [
    { dx: -11, dz: -11, wall: BL.PALEWOOD, roof: BL.ROOF, door: 2 },
    { dx: 6, dz: -11, wall: BL.BRICK, roof: BL.DARKWOOD, door: 2 },
    { dx: -11, dz: 6, wall: BL.STONEBRICK, roof: BL.ROOF, door: 0 },
    { dx: 6, dz: 6, wall: BL.PLANKS, roof: BL.DARKWOOD, door: 0 }
  ];
  function bigVillage(ch, v) {
    const h = v.h, X = v.cx, Z = v.cz;
    const set = (dx, dy, dz, id) => put(ch, X + dx, h + dy, Z + dz, id, false);
    for (let i = -14; i <= 14; i++) for (let j = -1; j <= 1; j++) { set(i, 0, j, BL.PATH); set(j, 0, i, BL.PATH); }
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) set(dx, 0, dz, BL.STONEBRICK);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) set(dx, 1, dz, BL.COBBLE);
    set(0, 0, 0, BL.WATER);
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { set(dx, 1, dz, BL.DARKWOOD); set(dx, 2, dz, BL.DARKWOOD); set(dx, 3, dz, BL.LAMP); }
    for (const sx of [-1, 1]) {                       // iki tarla
      for (let dz = -3; dz <= 3; dz += 1) {
        if (Math.abs(dz) < 2) continue;
        for (let k = 8; k <= 13; k++) {
          set(sx * k, 0, dz, BL.FARM);
          if ((k + dz) % 3 === 0) set(sx * k, 1, dz, dz < 0 ? BL.PUMPKIN : BL.MELON);
          else set(sx * k, 1, dz, 108);
        }
      }
    }
    set(3, 1, 9, BL.HAY); set(3, 1, 10, BL.HAY); set(3, 2, 10, BL.HAY);
    for (const p of PLOTS) {
      const front = p.door === 2 ? 5 : 0, back = 5 - front;
      for (let x = 0; x <= 5; x++) for (let z = 0; z <= 5; z++) {
        const ex = x === 0 || x === 5, ez = z === 0 || z === 5;
        set(p.dx + x, 0, p.dz + z, BL.PLANKS);
        for (let y = 1; y <= 3; y++) {
          let id = BL.AIR;
          if (ex && ez) id = BL.LOG;
          else if (ex || ez) {
            id = p.wall;
            if (y === 2 && ((ex && (z === 2 || z === 3)) || (ez && z === back && (x === 2 || x === 3)))) id = BL.GLASS;
          }
          set(p.dx + x, y, p.dz + z, id);
        }
        set(p.dx + x, 4, p.dz + z, p.roof);
        if (x > 0 && x < 5 && z > 0 && z < 5) set(p.dx + x, 5, p.dz + z, p.roof);
      }
      // kapı, yatak ve eşyalar
      set(p.dx + 2, 1, p.dz + front, BL.DOOR + p.door * 4);
      set(p.dx + 2, 2, p.dz + front, BL.DOOR + p.door * 4 + 1);
      const b0 = front === 5 ? 2 : 3, b1 = front === 5 ? 1 : 4, dir = front === 5 ? 0 : 2;
      set(p.dx + 4, 1, p.dz + b0, BL.BED + dir * 2);
      set(p.dx + 4, 1, p.dz + b1, BL.BED + dir * 2 + 1);
      set(p.dx + 1, 1, p.dz + (front === 5 ? 1 : 4), BL.TABLE);
      set(p.dx + 1, 2, p.dz + (front === 5 ? 2 : 3), BL.AIR);
      set(p.dx + 1, 1, p.dz + (front === 5 ? 2 : 3), BL.BOOKSHELF);
      set(p.dx + 3, 3, p.dz + back + (back === 0 ? 1 : -1), BL.LAMP);
    }
  }
  // köylünün evi: kapının dışı ve içi
  function houses(v) {
    return PLOTS.map(p => {
      const front = p.door === 2 ? 5 : 0, out = front === 5 ? 1.5 : -0.5, inn = front === 5 ? -0.5 : 1.5;
      return { out: [v.cx + p.dx + 2.5, v.cz + p.dz + front + out], inside: [v.cx + p.dx + 2.5, v.cz + p.dz + front + inn], door: [v.cx + p.dx + 2, v.h + 1, v.cz + p.dz + front] };
    });
  }

  function genTerrain(ch) {
    const x0 = ch.cx * CS, z0 = ch.cz * CS, s = WS.seed;
    const cols = new Array(CS * CS);
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) cols[lz * CS + lx] = colInfo(x0 + lx, z0 + lz);
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const ci = cols[lz * CS + lx];
      for (let y = 0; y < H; y++) ch.data[(y * CS + lz) * CS + lx] = genVoxel(x0 + lx, y, z0 + lz, ci, s);
    }
  }

  function applyMods(ch) {
    const m = mods.get(ch.key);
    if (!m) return;
    m.forEach((id, i) => { ch.data[i] = id; });
  }

  function generateChunk(cx, cz) {
    const ch = { cx: cx, cz: cz, key: cx + ',' + cz, data: new Uint8Array(CS * CS * H), dirty: true, meshes: [] };
    genTerrain(ch);
    placeTreesAndCacti(ch);
    placeVillages(ch);
    applyMods(ch);
    return ch;
  }

  // ---------- Dünya erişimi ----------
  function blockAt(x, y, z) {
    if (y < 0) return BL.BEDROCK;
    if (y >= H) return BL.AIR;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    let ch = lastCh;
    if (!ch || ch.cx !== cx || ch.cz !== cz) {
      ch = chunks.get(cx + ',' + cz);
      if (!ch) return BL.AIR;
      lastCh = ch;
    }
    return ch.data[(y * CS + (z - cz * CS)) * CS + (x - cx * CS)];
  }

  function markDirty(cx, cz) {
    const ch = chunks.get(cx + ',' + cz);
    if (ch) ch.dirty = true;
  }

  function setBlock(x, y, z, id) {
    if (y < 1 || y >= H) return false;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    const key = cx + ',' + cz;
    const idx = (y * CS + (z - cz * CS)) * CS + (x - cx * CS);
    applyEdit(key, idx, id);
    if (KD.onEdit) KD.onEdit(key, idx, id);
    return true;
  }

  // Yerel ya da uzaktan gelen tek bir değişikliği uygular
  function applyEdit(key, idx, id) {
    const c = key.split(',');
    const cx = +c[0], cz = +c[1];
    const lx = idx % CS, lz = Math.floor(idx / CS) % CS;
    let m = mods.get(key);
    if (!m) { m = new Map(); mods.set(key, m); }
    m.set(idx, id);
    const ch = chunks.get(key);
    if (ch && ch.data[idx] !== id) {
      ch.data[idx] = id;
      ch.dirty = true;
      if (lx === 0) markDirty(cx - 1, cz);
      if (lx === CS - 1) markDirty(cx + 1, cz);
      if (lz === 0) markDirty(cx, cz - 1);
      if (lz === CS - 1) markDirty(cx, cz + 1);
    }
  }

  // [x, y, z, id] listesini tek seferde uygular; geri almak için eski halini döndürür
  function setMany(list) {
    const prev = [], edits = [];
    for (const [x, y, z, id] of list) {
      if (y < 1 || y >= H) continue;
      const cx = Math.floor(x / CS), cz = Math.floor(z / CS), key = cx + ',' + cz;
      if (!chunks.has(key)) chunks.set(key, generateChunk(cx, cz));
      const old = blockAt(x, y, z);
      if (old === id) continue;
      const idx = (y * CS + (z - cz * CS)) * CS + (x - cx * CS);
      prev.push([x, y, z, old]);
      applyEdit(key, idx, id);
      edits.push([key, idx, id]);
    }
    if (KD.onBulk && edits.length) KD.onBulk(edits);
    return prev;
  }

  function surfaceY(x, z) {
    if (isNether(x)) {      // tavanı değil, yürünebilir zemini bul
      for (let y = 56; y > 2; y--) if (SOLID[blockAt(x, y, z)] && blockAt(x, y + 1, z) === BL.AIR && blockAt(x, y + 2, z) === BL.AIR) return y;
      return 34;
    }
    for (let y = H - 2; y > 0; y--) {
      const id = blockAt(x, y, z);
      if (id !== BL.AIR && id !== BL.WATER) return y;
    }
    return 1;
  }

  function slab(b, o, d) {
    let t0 = 0, t1 = 1e9, n = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      if (!d[a]) { if (o[a] < b[a] || o[a] > b[a + 3]) return null; continue; }
      let lo = (b[a] - o[a]) / d[a], hi = (b[a + 3] - o[a]) / d[a];
      if (lo > hi) { const s = lo; lo = hi; hi = s; }
      if (lo > t0) { t0 = lo; n = [0, 0, 0]; n[a] = d[a] > 0 ? -1 : 1; }
      t1 = Math.min(t1, hi);
      if (t0 > t1) return null;
    }
    return { t: t0, n: n };
  }

  // Işın (DDA) ile ilk katı bloğu bul. Su ve hava geçilir.
  function raycast(ox, oy, oz, dx, dy, dz, maxD) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const tdy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const tdz = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let tmx = dx !== 0 ? (dx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity;
    let tmy = dy !== 0 ? (dy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity;
    let tmz = dz !== 0 ? (dz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz2 = 0, t = 0;
    for (let g = 0; g < 80 && t <= maxD; g++) {
      const id = blockAt(x, y, z);
      if (id !== BL.AIR && id !== BL.WATER && id !== BL.LAVA && !DEF[id].portal) {
        if (!DEF[id].boxes) return { x: x, y: y, z: z, nx: nx, ny: ny, nz: nz2, id: id, t: t };
        const hit = slab(DEF[id].boxes[0], [ox - x, oy - y, oz - z], [dx, dy, dz]);
        if (hit && hit.t <= maxD) return { x: x, y: y, z: z, nx: hit.n[0], ny: hit.n[1], nz: hit.n[2], id: id, t: hit.t };
      }
      if (tmx < tmy && tmx < tmz) { t = tmx; tmx += tdx; x += sx; nx = -sx; ny = 0; nz2 = 0; }
      else if (tmy < tmz) { t = tmy; tmy += tdy; y += sy; nx = 0; ny = -sy; nz2 = 0; }
      else { t = tmz; tmz += tdz; z += sz; nx = 0; ny = 0; nz2 = -sz; }
    }
    return null;
  }

  // ---------- Kafes (mesh) üretimi ----------
  const FACE = [
    { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.8 },
    { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.8 },
    { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1.0 },
    { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.5 },
    { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.65 },
    { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.65 }
  ];
  const FUV = [[0, 0], [1, 0], [1, 1], [0, 1]];

  function addQuad(buf, F, x, y, z, ti, s, ao) {
    const b = buf.p.length / 3;
    const uv = tileUV[ti];
    for (let k = 0; k < 4; k++) {
      const v = F.v[k], fu = FUV[k];
      buf.p.push(x + v[0], y + v[1], z + v[2]);
      buf.n.push(F.n[0], F.n[1], F.n[2]);
      buf.uv.push(uv[0] + fu[0] * (uv[1] - uv[0]), uv[2] + fu[1] * (uv[3] - uv[2]));
      const l = ao ? s * AO[ao[k]] : s;
      buf.c.push(l, l, l);
    }
    if (ao && ao[0] + ao[2] < ao[1] + ao[3]) buf.i.push(b + 1, b + 2, b + 3, b + 1, b + 3, b);
    else buf.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const AO = [0.52, 0.68, 0.84, 1];

  // Köşe gölgesi: yüzün önündeki komşu bloklara bakar
  function cornerAO(F, x, y, z, occ) {
    const out = [3, 3, 3, 3];
    const axis = F.n[0] ? 0 : (F.n[1] ? 1 : 2);
    const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3;
    for (let k = 0; k < 4; k++) {
      const p = [x + F.n[0], y + F.n[1], z + F.n[2]];
      const d1 = F.v[k][a1] ? 1 : -1, d2 = F.v[k][a2] ? 1 : -1;
      const q = p.slice(); q[a1] += d1;
      const s1 = occ(q[0], q[1], q[2]);
      const r = p.slice(); r[a2] += d2;
      const s2 = occ(r[0], r[1], r[2]);
      q[a2] += d2;
      out[k] = (s1 && s2) ? 0 : 3 - s1 - s2 - occ(q[0], q[1], q[2]);
    }
    return out;
  }

  // Chunk için iki kafes: opak ve yarı saydam
  // Tam küp olmayan blok (kapı, yatak): doku kutu ölçüsüne göre kırpılır
  // kanonik (yön 0) parçayı hücre içinde döndür
  function turn(b, r) {
    const map = (x, z) => r === 1 ? [z, 1 - x] : r === 2 ? [1 - x, 1 - z] : r === 3 ? [1 - z, x] : [x, z];
    const a = map(b[0], b[2]), c = map(b[3], b[5]);
    return [Math.min(a[0], c[0]), b[1], Math.min(a[1], c[1]), Math.max(a[0], c[0]), b[4], Math.max(a[1], c[1])];
  }
  // [x0,y0,z0, x1,y1,z1, doku bloğu, parlaklık]
  function doorParts(top) {
    const Wd = BL.PLANKS, out = [];
    const add = (x0, y0, x1, y1, z0, z1, tex, k) => out.push([x0, y0, z0, x1, y1, z1, tex, k]);
    add(0, 0, 0.14, 1, 0.82, 1, Wd, 0.8); add(0.86, 0, 1, 1, 0.82, 1, Wd, 0.8);        // yan dikmeler
    add(0.14, top ? 0.86 : 0, 0.86, top ? 1 : 0.16, 0.82, 1, Wd, 0.8);                  // üst / alt başlık
    add(0.14, top ? 0 : 0.84, 0.86, top ? 0.14 : 1, 0.82, 1, Wd, 0.8);                  // orta kuşak
    if (top) {
      add(0.14, 0.14, 0.86, 0.86, 0.9, 0.93, BL.ICE, 1.1);                             // cam
      add(0.47, 0.14, 0.53, 0.86, 0.86, 0.97, Wd, 0.7); add(0.14, 0.47, 0.86, 0.53, 0.87, 0.96, Wd, 0.7);
    } else {
      add(0.14, 0.16, 0.86, 0.84, 0.89, 0.94, Wd, 0.95);
      add(0.26, 0.28, 0.74, 0.72, 0.86, 0.97, Wd, 1.12);                               // kabartma
      add(0.74, 0.86, 0.82, 0.94, 0.74, 0.82, BL.HAY, 1.2); add(0.75, 0.82, 0.81, 0.98, 0.72, 0.76, BL.HAY, 1.3); // kol
    }
    return out;
  }
  function bedParts(head) {
    const Wd = BL.PLANKS, out = [];
    const add = (x0, y0, z0, x1, y1, z1, tex, k) => out.push([x0, y0, z0, x1, y1, z1, tex, k]);
    const end = head ? 0 : 0.84;
    add(0.02, 0, end, 0.18, 0.2, end + 0.16, BL.LOG, 0.8); add(0.82, 0, end, 0.98, 0.2, end + 0.16, BL.LOG, 0.8);
    add(0.02, 0.18, 0, 0.98, 0.29, 1, Wd, 0.85);                                        // kasa
    add(0.06, 0.29, 0, 0.94, 0.47, 1, BL.WOOL, 1);                                      // şilte
    if (head) {
      add(0.01, 0.18, 0, 0.99, 0.95, 0.09, Wd, 1); add(0.0, 0.95, 0, 1.0, 1.0, 0.11, BL.LOG, 1);   // başlık
      add(0.16, 0.47, 0.14, 0.84, 0.59, 0.44, BL.WOOL, 1.08); add(0.22, 0.58, 0.19, 0.78, 0.62, 0.39, BL.WOOL, 1.12);
      add(0.035, 0.31, 0.52, 0.965, 0.52, 1, BL.WOOL_RED, 1); add(0.03, 0.47, 0.5, 0.97, 0.545, 0.64, BL.WOOL, 0.95);
    } else {
      add(0.035, 0.31, 0, 0.965, 0.52, 0.93, BL.WOOL_RED, 1);
      add(0.01, 0.18, 0.92, 0.99, 0.66, 0.995, Wd, 1);                                  // ayak ucu
    }
    return out;
  }
  for (let v = 0; v < 16; v++) {
    const dir = v >> 2, open = (v >> 1) & 1, r = open ? (dir + 1) % 4 : dir;
    DEF[BL.DOOR + v].parts = doorParts(v & 1).map(p => turn(p, r).concat(p[6], p[7]));
  }
  for (let v = 0; v < 8; v++) DEF[BL.BED + v].parts = bedParts(v & 1).map(p => turn(p, v >> 1).concat(p[6], p[7]));

  function addBox(buf, bx, x, y, z, id, tex, shadeK) {
    for (let f = 0; f < 6; f++) {
      const F = FACE[f], b = buf.p.length / 3, uv = tileUV[tileOf(tex, f === 2 || f === 3 ? 2 : 4)];
      for (let k = 0; k < 4; k++) {
        const v = F.v[k];
        const p = [v[0] ? bx[3] : bx[0], v[1] ? bx[4] : bx[1], v[2] ? bx[5] : bx[2]];
        const fu = f < 2 ? p[2] : p[0];
        const fv = (f === 2 || f === 3) ? p[2] : p[1];
        buf.p.push(x + p[0], y + p[1], z + p[2]);
        buf.n.push(F.n[0], F.n[1], F.n[2]);
        buf.uv.push(uv[0] + fu * (uv[1] - uv[0]), uv[2] + fv * (uv[3] - uv[2]));
        const l = F.s * shadeK;
        buf.c.push(l, l, l);
        if (buf.w) buf.w.push(0);
      }
      buf.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }

  function addDisc(buf, p, x, y, z) {
    const [, cx, cz, r, y0, y1, tex, k, rt] = p, N = 16;
    const top = tileUV[tileOf(tex, 2)], side = tileUV[tileOf(tex, 4)];
    const vert = (px, py, pz, nx, ny, nz, uv, fu, fv, l) => {
      buf.p.push(x + px, y + py, z + pz); buf.n.push(nx, ny, nz);
      buf.uv.push(uv[0] + fu * (uv[1] - uv[0]), uv[2] + fv * (uv[3] - uv[2]));
      buf.c.push(l, l, l);
      if (buf.w) buf.w.push(0);
    };
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      let base = buf.p.length / 3;
      // yan yüz
      vert(cx + ca * r, y0, cz + sa * r, ca, 0, sa, side, i / N, 0, k * 0.8);
      vert(cx + ca * rt, y1, cz + sa * rt, ca, 0.3, sa, side, i / N, y1 - y0 + 0.2, k * 0.95);
      vert(cx + cb * rt, y1, cz + sb * rt, cb, 0.3, sb, side, (i + 1) / N, y1 - y0 + 0.2, k * 0.95);
      vert(cx + cb * r, y0, cz + sb * r, cb, 0, sb, side, (i + 1) / N, 0, k * 0.8);
      buf.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      base = buf.p.length / 3;
      // üst yüz
      vert(cx, y1, cz, 0, 1, 0, top, 0.5, 0.5, k);
      vert(cx + cb * rt, y1, cz + sb * rt, 0, 1, 0, top, 0.5 + cb * 0.5, 0.5 - sb * 0.5, k);
      vert(cx + ca * rt, y1, cz + sa * rt, 0, 1, 0, top, 0.5 + ca * 0.5, 0.5 - sa * 0.5, k);
      buf.i.push(base, base + 1, base + 2);
    }
  }

  function puddle(R, lx, y, lz, wx, wz) {
    if (vn2(wx / 3.1, wz / 3.1, 611) < 0.6) return;
    const cx = lx + 0.5, cz = lz + 0.5, pts = [];
    for (let k = 0; k < 9; k++) {
      const a = -k / 9 * Math.PI * 2, r = 0.3 + hash2(wx * 9 + k, wz, 612) * 0.2;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    for (let k = 0; k < 9; k++) { const a = pts[k], b = pts[(k + 1) % 9]; R.push(cx, y, cz, a[0], y, a[1], b[0], y, b[1]); }
  }

  // çim bloğunun üstüne seyrek ot ve çiçek
  function pebbles(G, lx, y, lz, wx, wz) {
    if (hash2(wx, wz, 921) > 0.09) return;
    const n = 2 + Math.floor(hash2(wx, wz, 922) * 4);
    for (let k = 0; k < n; k++) {
      const s = 0.035 + hash2(wx + k, wz, 923) * 0.07, x = 0.1 + hash2(wx, wz + k, 924) * 0.75, z = 0.1 + hash2(wx - k, wz, 925) * 0.75;
      const c = hash2(wx + k, wz + k, 926) < 0.7 ? [0.82, 0.66, 0.44] : [0.55, 0.52, 0.48];
      const x0 = lx + x, x1 = x0 + s, z0 = lz + z, z1 = z0 + s * 1.2, y1 = y + s * 0.75;
      const face = (v, sh, ny) => {
        const b = G.p.length / 3;
        for (const q of v) { G.p.push(q[0], q[1], q[2]); G.n.push(0, 1, 0); G.c.push(c[0] * sh, c[1] * sh, c[2] * sh); G.w.push(0); G.uv.push(0.5, 0.95); }
        G.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      };
      face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 1.05, 1);
      face([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], 0.72, 0);
      face([[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]], 0.6, 0);
      face([[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]], 0.8, 0);
      face([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], 0.66, 0);
    }
  }

  // Gerçek çim görünümü: yüzlerce ince yaprağın çizildiği saydam dokulu, çapraz kartlar
  function tuft(G, lx, y, lz, wx, wz) {
    const r = hash2(wx, wz, 901);
    const tone = 0.86 + vn2(wx / 6, wz / 6, 907) * 0.3, dry = vn2(wx / 11, wz / 11, 912);
    const tall = 0.75 + vn2(wx / 7, wz / 7, 908) * 0.6;
    const top = [tone * (1 + Math.max(0, dry - 0.6) * 0.9), tone, tone * 0.95], bot = [top[0] * 0.78, top[1] * 0.78, top[2] * 0.78];
    const quad = (pts, uvs, cols, ws) => {
      const b = G.p.length / 3;
      for (let i = 0; i < 4; i++) {
        G.p.push(pts[i][0], pts[i][1], pts[i][2]); G.n.push(0, 1, 0); G.uv.push(uvs[i][0], uvs[i][1]);
        G.c.push(cols[i][0], cols[i][1], cols[i][2]); G.w.push(ws[i]);
      }
      // iki yönden de görünür
      G.i.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
    };
    for (let k = 0; k < 6; k++) {
      // bloğun içinde tamamen rastgele yer ve yön: sıra sıra görünmesin
      const a = hash2(wx + k * 7, wz - k, 904) * Math.PI;
      const cx = lx + 0.08 + hash2(wx + k, wz, 902) * 0.84, cz = lz + 0.08 + hash2(wx, wz + k, 903) * 0.84;
      const half = 0.2 + hash2(wx - k, wz + k, 914) * 0.1, h = (0.14 + hash2(wx, wz - k, 905) * 0.17) * tall * (r < 0.06 && k === 0 ? 1.8 : 1);
      const dx = Math.cos(a) * half, dz = Math.sin(a) * half;
      const lean = (hash2(wx - k, wz, 906) - 0.5) * 0.24, ox = -Math.sin(a) * lean, oz = Math.cos(a) * lean;
      const u0 = hash2(wx + k, wz + k, 909) < 0.5 ? 0 : 0.5, flip = hash2(wx - k, wz - k, 910) < 0.5;
      const ua = flip ? u0 + 0.498 : u0 + 0.002, ub = flip ? u0 + 0.002 : u0 + 0.498;
      quad([[cx - dx, y - 0.02, cz - dz], [cx + dx, y - 0.02, cz + dz], [cx + dx + ox, y + h, cz + dz + oz], [cx - dx + ox, y + h, cz - dz + oz]],
        [[ua, 0], [ub, 0], [ub, 0.84], [ua, 0.84]], [bot, bot, top, top], [0, 0, 0.8, 0.8]);
    }
    if (r > 0.965) {                       // tek tük çiçek
      const col = r > 0.988 ? [0.95, 0.25, 0.2] : r > 0.976 ? [0.98, 0.85, 0.2] : [0.94, 0.94, 0.98];
      const uv = [[0.5, 0.95], [0.5, 0.95], [0.5, 0.95], [0.5, 0.95]], st = [0.3, 0.5, 0.18];
      quad([[lx + 0.49, y, lz + 0.5], [lx + 0.51, y, lz + 0.5], [lx + 0.51, y + 0.36, lz + 0.5], [lx + 0.49, y + 0.36, lz + 0.5]], uv, [st, st, st, st], [0, 0, 0.8, 0.8]);
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), yy = y + 0.36;
        quad([[lx + 0.5, yy, lz + 0.5], [lx + 0.5 + c * 0.07 - n * 0.035, yy + 0.02, lz + 0.5 + n * 0.07 + c * 0.035],
          [lx + 0.5 + c * 0.1, yy + 0.025, lz + 0.5 + n * 0.1], [lx + 0.5 + c * 0.07 + n * 0.035, yy + 0.02, lz + 0.5 + n * 0.07 - c * 0.035]],
          uv, [col, col, col, col], [0.8, 0.8, 0.8, 0.8]);
      }
    }
  }

  let grassTex = null;
  function grassTexture() {
    if (grassTex) return grassTex;
    const Wd = 512, Hg = 256;
    const cv = document.createElement('canvas');
    cv.width = Wd; cv.height = Hg;
    const g = cv.getContext('2d');
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let v = 0; v < 2; v++) {
      const x0 = v * 256;
      for (let i = 0; i < 120; i++) {
        const back = i < 55;
        const x = x0 + 14 + rnd() * 228, h = (back ? 70 : 50) + rnd() * rnd() * 150 + rnd() * 30;
        const lean = (rnd() - 0.5) * 90, wd = 3.5 + rnd() * 4;
        const tx = Math.max(x0 + 3, Math.min(x0 + 253, x + lean)), ty = Hg - Math.min(212, h);
        const cxp = x + (tx - x) * 0.15, cyp = Hg - h * 0.62;
        const k = (back ? 0.78 : 1) * (0.85 + rnd() * 0.3), dryTip = rnd() < 0.14;
        const gr = g.createLinearGradient(x, Hg, tx, ty);
        const rgb = (r, gg, b) => 'rgb(' + Math.round(r * k) + ',' + Math.round(gg * k) + ',' + Math.round(b * k) + ')';
        gr.addColorStop(0, rgb(52, 92, 28)); gr.addColorStop(0.55, rgb(92, 148, 44));
        gr.addColorStop(1, dryTip ? rgb(196, 182, 94) : rgb(150, 196, 72));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(x - wd / 2, Hg);
        g.quadraticCurveTo(cxp - wd / 3, cyp, tx, ty);
        g.quadraticCurveTo(cxp + wd / 3, cyp, x + wd / 2, Hg);
        g.fill();
      }
    }
    const src = g.getImageData(0, 0, Wd, Hg).data, out = new Uint8Array(Wd * Hg * 4);
    for (let yy = 0; yy < Hg; yy++) for (let xx = 0; xx < Wd; xx++) {
      const s = ((Hg - 1 - yy) * Wd + xx) * 4, d = (yy * Wd + xx) * 4;
      if (yy >= Hg - 32) { out[d] = out[d + 1] = out[d + 2] = out[d + 3] = 255; continue; }   // düz renkli parçalar için
      const a = src[s + 3];
      // saydam piksellerde de yeşil kalsın, uzakta koyu kenar oluşmasın
      out[d] = a ? src[s] : 86; out[d + 1] = a ? src[s + 1] : 134; out[d + 2] = a ? src[s + 2] : 42; out[d + 3] = a;
    }
    grassTex = new THREE.DataTexture(out, Wd, Hg, THREE.RGBAFormat);
    grassTex.magFilter = THREE.LinearFilter;
    grassTex.minFilter = THREE.LinearMipmapLinearFilter;
    grassTex.generateMipmaps = true;
    grassTex.anisotropy = 4;
    grassTex.needsUpdate = true;
    return grassTex;
  }

  function buildMesh(ch) {
    const O = { p: [], n: [], uv: [], c: [], i: [] };
    const T = { p: [], n: [], uv: [], c: [], i: [] };
    const x0 = ch.cx * CS, z0 = ch.cz * CS, d = ch.data;
    O.w = [];                                  // yaprak köşelerinin sallanma ağırlığı
    const G = { p: [], n: [], uv: [], c: [], w: [], i: [] };   // çimen ve çiçek
    const A = { p: [], w: [], i: [] };                 // su
    const R = [];                                      // yağmur birikintileri
    const occ = (x, y, z) => {
      const id = (x >= 0 && x < CS && z >= 0 && z < CS && y >= 0 && y < H) ? d[(y * CS + z) * CS + x] : blockAt(x0 + x, y, z0 + z);
      return (id !== BL.AIR && !DEF[id].tr) ? 1 : 0;
    };
    for (let y = 0; y < H; y++) for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const id = d[(y * CS + lz) * CS + lx];
      if (id === BL.AIR) continue;
      if (DEF[id].parts) { for (const p of DEF[id].parts) { if (p[0] === 'c') addDisc(O, p, lx, y, lz); else addBox(O, p, lx, y, lz, id, p[6], p[7]); } continue; }
      if (DEF[id].portal) {          // ince, saydam, parlayan düzlem
        const ax = DEF[id].portal === 'x' ? 2 : 0;
        for (let f = 0; f < 6; f++) {
          const F = FACE[f];
          if (!F.n[ax]) continue;
          addQuad(T, F, lx, y, lz, tileOf(id, f), 1, null);
          const s0 = T.p.length - 12;
          for (let k = 0; k < 4; k++) T.p[s0 + k * 3 + ax] -= F.n[ax] * 0.42;
        }
        continue;
      }
      const buf = id === BL.WATER ? null : (id === BL.LAVA ? O : (DEF[id].tr ? T : O));
      const low = id === BL.LAVA && (y + 1 >= H || d[((y + 1) * CS + lz) * CS + lx] !== BL.LAVA);
      if (id === BL.SAND && y + 1 < H && d[((y + 1) * CS + lz) * CS + lx] === BL.AIR) pebbles(G, lx, y + 1, lz, x0 + lx, z0 + lz);
      if (id === BL.GRASS && y + 1 < H && d[((y + 1) * CS + lz) * CS + lx] === BL.AIR) tuft(G, lx, y + 1, lz, x0 + lx, z0 + lz);
      if ((id === BL.GRASS || id === BL.PATH) && y + 1 < H && d[((y + 1) * CS + lz) * CS + lx] === BL.AIR) puddle(R, lx, y + 1.012, lz, x0 + lx, z0 + lz);
      const surface = id === BL.WATER && (y + 1 >= H || d[((y + 1) * CS + lz) * CS + lx] !== BL.WATER);
      for (let f = 0; f < 6; f++) {
        const F = FACE[f];
        const nx = lx + F.n[0], ny = y + F.n[1], nzz = lz + F.n[2];
        let nb;
        if (nx >= 0 && nx < CS && nzz >= 0 && nzz < CS && ny >= 0 && ny < H) nb = d[(ny * CS + nzz) * CS + nx];
        else if (ny < 0) nb = BL.BEDROCK;
        else if (ny >= H) nb = BL.AIR;
        else nb = blockAt(x0 + nx, ny, z0 + nzz);
        if (nb === id) continue;
        if (nb !== BL.AIR && !DEF[nb].tr) continue;
        if (!buf) {
          const b = A.p.length / 3;
          for (const v of F.v) {
            const top = v[1] === 1 && surface;
            A.p.push(lx + v[0], y + (top ? 0.88 : v[1]), lz + v[2]);
            A.w.push(top ? 1 : 0);
          }
          A.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
          continue;
        }
        addQuad(buf, F, lx, y, lz, tileOf(id, f), F.s, buf === O && !DEF[id].glow ? cornerAO(F, lx, y, lz, occ) : null);
        if (low) { const s0 = buf.p.length - 12; for (let k = 0; k < 4; k++) if (F.v[k][1] === 1) buf.p[s0 + k * 3 + 1] -= 0.12; }
        if (buf === O) for (let k = 0; k < 4; k++) O.w.push(id === BL.LEAVES ? 0.35 : 0);
      }
    }
    return { O: O, T: T, G: G, A: A, R: R };
  }

  // ---------- Dışa açılan API ----------
  KD.World = {
    CS: CS, H: H, SEA: SEA, BL: BL, IT: IT, DEF: DEF, ITEMS: ITEMS, SOLID: SOLID,
    chunks: chunks, mods: mods, WS: WS,
    houses: houses,
    init: function (seedStr, savedMods, opts) {
      WS.seed = seedFrom(seedStr);
      WS.flat = !!(opts && opts.flat);
      WS.gen = (opts && opts.gen) || 1;
      chunks.clear(); mods.clear(); villageCache.clear();
      if (savedMods) {
        for (const e of savedMods) {
          let m = mods.get(e[0]);
          if (!m) { m = new Map(); mods.set(e[0], m); }
          m.set(e[1], e[2]);
        }
      }
    },
    serializeMods: function () {
      const out = [];
      mods.forEach((m, key) => m.forEach((id, idx) => out.push([key, idx, id])));
      return out;
    },
    generateChunk: generateChunk,
    blockAt: blockAt,
    setBlock: setBlock,
    applyEdit: applyEdit,
    setMany: setMany,
    iconURL: iconURL,
    tileUV: tileUV,
    tileOf: tileOf,
    surfaceY: surfaceY,
    raycast: raycast,
    colInfo: colInfo,
    villagesNear: villagesNear,
    buildAtlas: buildAtlas,
    atlas: function () { return atlasTex; },
    buildMesh: buildMesh,
    grassTexture: grassTexture,
    itemName: itemName,
    itemColor: itemColor,
    stackOf: stackOf,
    isBlockItem: isBlockItem, maps: maps,
    MAXID: MAXID, NETHER_X: NETHER_X, isNether: isNether, B: B, NEWBLOCKS: NEWBLOCKS, PLATE: PLATE, PLATE_OF: PLATE_OF, CARPETS: CARPETS
  };
})(window.KD || (window.KD = {}));
