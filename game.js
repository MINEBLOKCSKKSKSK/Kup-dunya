/* Küp Dünya — oyun motoru: sahne, oyuncu fiziği, yaratıklar, eşyalar, gökyüzü, hava durumu ve döngü */
(function (KD) {
  'use strict';

  const W = KD.World;
  const BL = W.BL, IT = W.IT, DEF = W.DEF, ITEMS = W.ITEMS, SOLID = W.SOLID;
  const CS = W.CS, H = W.H, SEA = W.SEA;
  const DAY_LEN = 900;    // gerçek saniye cinsinden bir oyun günü
  const EYE = 1.62;

  const settings = KD.settings = Object.assign({ quality: 'orta', shader: ('ontouchstart' in window) ? 'guzel' : 'gercekci', radius: 4, fps: 60, showFps: false, sens: 1, autoJump: true }, KD.settings || {});

  const RECIPES = [
    { name: 'Tahta (4 adet)', out: [BL.PLANKS, 4], inp: [[BL.LOG, 1]] },
    { name: 'Çubuk (4 adet)', out: [IT.STICK, 4], inp: [[BL.PLANKS, 2]] },
    { name: 'Üretim Masası', out: [BL.TABLE, 1], inp: [[BL.PLANKS, 4]] },
    { name: 'Fırın', out: [BL.FURNACE, 1], inp: [[BL.COBBLE, 8]], table: true },
    { name: 'Odun Kazma', out: [IT.WOOD_PICK, 1], inp: [[BL.PLANKS, 3], [IT.STICK, 2]], table: true },
    { name: 'Odun Kılıç', out: [IT.WOOD_SWORD, 1], inp: [[BL.PLANKS, 2], [IT.STICK, 1]], table: true },
    { name: 'Taş Kazma', out: [IT.STONE_PICK, 1], inp: [[BL.COBBLE, 3], [IT.STICK, 2]], table: true },
    { name: 'Taş Kılıç', out: [IT.STONE_SWORD, 1], inp: [[BL.COBBLE, 2], [IT.STICK, 1]], table: true },
    { name: 'Demir Kazma', out: [IT.IRON_PICK, 1], inp: [[IT.IRON_INGOT, 3], [IT.STICK, 2]], table: true },
    { name: 'Demir Kılıç', out: [IT.IRON_SWORD, 1], inp: [[IT.IRON_INGOT, 2], [IT.STICK, 1]], table: true },
    { name: 'Demir Külçe (eritme)', out: [IT.IRON_INGOT, 1], inp: [[BL.IRON_ORE, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Cam (eritme)', out: [BL.GLASS, 1], inp: [[BL.SAND, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Pişmiş Et (pişirme)', out: [IT.COOKED_MEAT, 1], inp: [[IT.RAW_MEAT, 1], [IT.COAL, 1]], furnace: true }
  ];

  RECIPES.push(
    { name: 'Kapı', out: [BL.DOOR, 1], inp: [[BL.PLANKS, 6]], table: true },
    { name: 'Yatak', out: [BL.BED, 1], inp: [[BL.WOOL, 3], [BL.PLANKS, 3]], table: true },
    { name: 'Kırmızı Yün', out: [BL.WOOL_RED, 1], inp: [[BL.WOOL, 1], [IT.APPLE, 1]] },
    { name: 'Mavi Yün', out: [BL.WOOL_BLUE, 1], inp: [[BL.WOOL, 1], [IT.COAL, 1]] },
    { name: 'Kumtaşı', out: [BL.SANDSTONE, 1], inp: [[BL.SAND, 4]] },
    { name: 'Taş (eritme)', out: [BL.STONE, 1], inp: [[BL.COBBLE, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Taş Tuğla (4 adet)', out: [BL.STONEBRICK, 4], inp: [[BL.STONE, 4]], table: true },
    { name: 'Kitaplık', out: [BL.BOOKSHELF, 1], inp: [[BL.PLANKS, 6]], table: true },
    { name: 'Saman Balyası', out: [BL.HAY, 1], inp: [[BL.LEAVES, 6]] },
    { name: 'Yosunlu Taş', out: [BL.MOSSY, 1], inp: [[BL.COBBLE, 1], [BL.LEAVES, 1]] }
  );

  RECIPES.push(
    { name: 'Takas: elma ver, demir al', out: [IT.IRON_INGOT, 1], inp: [[IT.APPLE, 4]], trade: true },
    { name: 'Takas: kömür ver, pişmiş et al', out: [IT.COOKED_MEAT, 3], inp: [[IT.COAL, 4]], trade: true },
    { name: 'Takas: deri ver, fener al', out: [BL.LAMP, 2], inp: [[IT.LEATHER, 3]], trade: true },
    { name: 'Takas: yün ver, elma al', out: [IT.APPLE, 3], inp: [[BL.WOOL, 2]], trade: true },
    { name: 'Takas: demir ver, elmas al', out: [IT.DIAMOND, 1], inp: [[IT.IRON_INGOT, 6]], trade: true },
    { name: 'Fener', out: [BL.LAMP, 2], inp: [[BL.GLASS, 1], [IT.COAL, 1]] },
    { name: 'Kiremit (4 adet)', out: [BL.ROOF, 4], inp: [[BL.BRICK, 4]], table: true },
    { name: 'Koyu Tahta', out: [BL.DARKWOOD, 2], inp: [[BL.PLANKS, 2], [IT.COAL, 1]] },
    { name: 'Açık Tahta', out: [BL.PALEWOOD, 2], inp: [[BL.PLANKS, 2], [BL.SAND, 1]] }
  );

  for (const n of W.NEWBLOCKS) RECIPES.push({ name: DEF[n.id].name + (n.count > 1 ? ' (' + n.count + ' adet)' : ''), out: [n.id, n.count], inp: [n.inp], table: true });

  RECIPES.push(
    { name: 'Saman Balyası', out: [BL.HAY, 1], inp: [[BL.LEAVES, 4]] },
    { name: 'Un (3 adet)', out: [IT.FLOUR, 3], inp: [[BL.HAY, 1]] },
    { name: 'Boş Kova', out: [IT.BUCKET, 1], inp: [[IT.IRON_INGOT, 3]] },
    { name: 'Lav Kovası (taş eritme)', out: [IT.LAVA_BUCKET, 1], inp: [[IT.BUCKET, 1], [BL.COBBLE, 4]], furnace: true },
    { name: 'Çiğ Köfte (2 adet)', out: [IT.RAW_KOFTE, 2], inp: [[IT.RAW_MEAT, 1]] },
    { name: 'Biftekten Köfte Harcı (2 adet)', out: [IT.RAW_KOFTE, 2], inp: [[IT.RAW_STEAK, 1]] },
    { name: 'Hamburger', out: [IT.BURGER, 1], inp: [[IT.BREAD, 1], [IT.KOFTE, 1]] },
    { name: 'Tabak (2 adet)', out: [W.PLATE, 2], inp: [[BL.PLANKS, 2]] },
    { name: 'Şemsiye', out: [IT.UMBRELLA, 1], inp: [[BL.WOOL, 3], [IT.STICK, 2]], table: true },
    { name: 'Köfte (pişirme)', out: [IT.KOFTE, 1], inp: [[IT.RAW_KOFTE, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Ekmek', out: [IT.BREAD, 1], inp: [[IT.FLOUR, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Kurabiye (4 adet)', out: [IT.COOKIE, 4], inp: [[IT.FLOUR, 2], [IT.COAL, 1]], furnace: true },
    { name: 'Pizza', out: [IT.PIZZA, 1], inp: [[IT.FLOUR, 2], [IT.APPLE, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Pasta', out: [IT.CAKE, 1], inp: [[IT.FLOUR, 3], [IT.APPLE, 2], [IT.COAL, 1]], furnace: true },
    { name: 'Pişmiş Tavuk', out: [IT.CHICKEN, 1], inp: [[IT.RAW_CHICKEN, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Pişmiş Biftek', out: [IT.STEAK, 1], inp: [[IT.RAW_STEAK, 1], [IT.COAL, 1]], furnace: true },
    { name: 'Pişmiş Balık', out: [IT.FISH, 1], inp: [[IT.RAW_FISH, 1], [IT.COAL, 1]], furnace: true }
  );
  RECIPES.push({ name: 'Çakmak', out: [IT.LIGHTER, 1], inp: [[IT.IRON_INGOT, 1], [74, 1]] });
  for (const c of W.CARPETS) RECIPES.push({ name: DEF[c.id].name + ' (3 adet)', out: [c.id, 3], inp: [[c.wool, 2]] });
  const MEATS = [IT.RAW_MEAT, IT.COOKED_MEAT, IT.RAW_CHICKEN, IT.CHICKEN, IT.RAW_STEAK, IT.STEAK, IT.RAW_FISH, IT.FISH, IT.KOFTE, IT.RAW_KOFTE];

  const MOBS = {
    pig: { name: 'Domuz', hp: 10, w: 0.8, h: 0.9, speed: 1.2, kind: 'passive', body: 0xf0a0b0, head: 0xf5b8c4, drops: [[IT.RAW_MEAT, 1, 3]], xp: [1, 3] },
    cow: { name: 'İnek', hp: 10, w: 0.9, h: 1.3, speed: 1.0, kind: 'passive', body: 0x7a5232, head: 0xf2f2f2, drops: [[IT.RAW_STEAK, 1, 3], [IT.LEATHER, 0, 2]], xp: [1, 3] },
    sheep: { name: 'Koyun', hp: 8, w: 0.8, h: 1.2, speed: 1.0, kind: 'passive', drops: [[IT.RAW_MEAT, 1, 2], [BL.WOOL, 1, 2]], xp: [1, 3] },
    chicken: { name: 'Tavuk', hp: 4, w: 0.4, h: 0.8, speed: 1.1, kind: 'passive', drops: [[IT.RAW_CHICKEN, 1, 1]], xp: [1, 2] },
    wolf: { name: 'Kurt', hp: 14, w: 0.6, h: 0.9, speed: 2.4, kind: 'wolf', dmg: 2, drops: [[IT.LEATHER, 0, 1]], xp: [2, 4] },
    rabbit: { name: 'Tavşan', hp: 4, w: 0.4, h: 0.5, speed: 2.2, kind: 'passive', drops: [[IT.RAW_MEAT, 0, 1]], xp: [1, 2] },
    deer: { name: 'Geyik', hp: 12, w: 0.8, h: 1.3, speed: 2.0, kind: 'passive', shy: true, drops: [[IT.RAW_MEAT, 1, 2], [IT.LEATHER, 0, 1]], xp: [1, 3] },
    spider: { name: 'Örümcek', hp: 14, w: 0.8, h: 0.6, speed: 2.6, kind: 'hostile', dmg: 2, drops: [], xp: [4, 6] },
    horse: { name: 'At', hp: 20, w: 0.8, h: 1.5, speed: 2.6, kind: 'passive', drops: [[IT.LEATHER, 0, 2]], xp: [1, 3] },
    donkey: { name: 'Eşek', hp: 18, w: 0.8, h: 1.3, speed: 1.8, kind: 'passive', drops: [[IT.LEATHER, 0, 2]], xp: [1, 3] },
    goat: { name: 'Keçi', hp: 10, w: 0.7, h: 1.0, speed: 2.0, kind: 'passive', drops: [[IT.RAW_MEAT, 1, 2]], xp: [1, 3] },
    fox: { name: 'Tilki', hp: 8, w: 0.6, h: 0.7, speed: 2.8, kind: 'passive', shy: true, drops: [], xp: [1, 3] },
    bear: { name: 'Ayı', hp: 30, w: 1.1, h: 1.4, speed: 1.8, kind: 'neutral', dmg: 4, drops: [[IT.LEATHER, 1, 2], [IT.RAW_MEAT, 1, 3]], xp: [3, 6] },
    polarbear: { name: 'Kutup Ayısı', hp: 32, w: 1.1, h: 1.4, speed: 1.8, kind: 'neutral', dmg: 4, drops: [[IT.RAW_MEAT, 1, 3]], xp: [3, 6] },
    panda: { name: 'Panda', hp: 22, w: 1.0, h: 1.2, speed: 1.0, kind: 'passive', drops: [], xp: [1, 3] },
    cat: { name: 'Kedi', hp: 8, w: 0.45, h: 0.55, speed: 2.4, kind: 'pet', drops: [], xp: [1, 2] },
    dog: { name: 'Köpek', hp: 12, w: 0.6, h: 0.8, speed: 2.6, kind: 'pet', drops: [], xp: [1, 2] },
    camel: { name: 'Deve', hp: 24, w: 1.0, h: 2.0, speed: 1.6, kind: 'passive', drops: [[IT.LEATHER, 1, 2]], xp: [1, 3] },
    penguin: { name: 'Penguen', hp: 8, w: 0.5, h: 0.9, speed: 1.1, kind: 'passive', drops: [], xp: [1, 2] },
    duck: { name: 'Ördek', hp: 4, w: 0.45, h: 0.6, speed: 1.3, kind: 'passive', drops: [[IT.RAW_CHICKEN, 1, 1]], xp: [1, 2] },
    frog: { name: 'Kurbağa', hp: 4, w: 0.45, h: 0.35, speed: 1.6, kind: 'passive', hop: true, drops: [], xp: [1, 2] },
    turtle: { name: 'Kaplumbağa', hp: 16, w: 0.8, h: 0.5, speed: 0.6, kind: 'passive', drops: [], xp: [1, 3] },
    fish: { name: 'Balık', hp: 3, w: 0.4, h: 0.3, speed: 1.4, kind: 'fish', drops: [[IT.RAW_FISH, 1, 1]], xp: [1, 2] },
    lion: { name: 'Aslan', hp: 24, w: 0.9, h: 1.2, speed: 2.6, kind: 'neutral', dmg: 4, drops: [[IT.LEATHER, 1, 2]], xp: [3, 6] },
    giraffe: { name: 'Zürafa', hp: 24, w: 0.9, h: 3.2, speed: 1.5, kind: 'passive', drops: [[IT.LEATHER, 1, 3]], xp: [1, 3] },
    elephant: { name: 'Fil', hp: 40, w: 1.5, h: 2.2, speed: 1.1, kind: 'passive', drops: [], xp: [2, 4] },
    boar: { name: 'Yaban Domuzu', hp: 14, w: 0.8, h: 0.9, speed: 2.2, kind: 'neutral', dmg: 2, drops: [[IT.RAW_MEAT, 1, 3]], xp: [2, 4] },
    bekci: { name: 'Kor Bekçisi', hp: 20, w: 0.6, h: 1.9, speed: 1.9, kind: 'neutral', dmg: 4, drops: [[IT.IRON_INGOT, 0, 1], [IT.COAL, 0, 2]], xp: [5, 6] },
    hayalet: { name: 'Kor Hayaleti', hp: 10, w: 1.8, h: 1.8, speed: 1.2, kind: 'ghost', dmg: 4, drops: [], xp: [5, 8] },
    skeleton: { name: 'İskelet', hp: 16, w: 0.6, h: 1.8, speed: 2.2, kind: 'hostile', dmg: 3, drops: [], xp: [4, 6] },
    zombie: { name: 'Zombi', hp: 20, w: 0.6, h: 1.9, speed: 1.7, kind: 'hostile', body: 0x2f6fb0, head: 0x5c9a5a, dmg: 3, drops: [[IT.LEATHER, 0, 1]], xp: [5, 5] },
    villager: { name: 'Köylü', hp: 20, w: 0.6, h: 1.9, speed: 0.9, kind: 'village', body: 0x7a4c2a, head: 0xc89a70, drops: [], xp: [0, 0] }
  };

  // ---------- Oyuncu durumu ----------
  const P = {
    x: 0.5, y: 40, z: 0.5, vx: 0, vy: 0, vz: 0, w: 0.6, h: 1.8,
    yaw: 0, pitch: 0, onGround: false, peak: 0, fly: false,
    hp: 20, hunger: 20, exh: 0, regen: 0, starve: 0,
    air: 10, drown: 0, hurtFx: 0, dead: false,
    lvl: 0, xp: 0, mode: 'survival',
    inv: new Array(36).fill(null), sel: 0
  };
  const IN = { mx: 0, mz: 0, jump: false, sneak: false, sprint: false, atk: false, use: false, atkPress: false, usePress: false };

  let running = false, paused = false, bedSpawn = null, peace = false, nightVision = false;
  let dayT = 0.25, dayLight = 1, weather = 'clear', wTimer = 90, precip = 'none';
  let precipAmt = 0, cloudAmt = 0, flash = 0, lightT = 6, elapsed = 0;
  const sunDir = [0, 1, 0];
  let spawn = { x: 0.5, y: 40, z: 0.5 };
  let selfMesh = null, walkPhase = 0, view = 0;
  const selfMats = [];
  let pwet = 0, forced = 'auto', fogAmt = 0, fogGrey = null, waterClip = null;
  const noClip = [];
  let menuMode = false, menuT = 0, menuSpot = null, slowT = 0;
  let swing = 0, handId = -999, shadowsOn = false, offR = -1;
  let target = null, targetMob = null;
  const mine = { key: '', t: 0, need: 1 };
  const mobs = [], drops = [], parts = [], partPool = [];
  const spawnedV = new Set();
  const offsets = [];

  // Three.js nesneleri
  let renderer, scene, camera, ambient, sun, sunTarget, sunMesh, moonMesh, stars, starMat;
  let clouds = [], cloudMat, rainMesh, rainGeo, rainArr, rainBase, rainMat;
  let snowMesh, snowGeo, snowArr, snowBase, snowMat;
  let hand, handMat, targetBox, crackMesh, crackMat, matOpaque, matTrans, matGrass, matWater, partGeo, armGeo;
  let bolt, stepDist = 0, digT = 0, wasWater = false, callT = 3, waterT = 0, nearWater = false, thunderNow = false;
  let skyDome, skyUni, timeSync = false;
  const skyCol = { r: 0.49, g: 0.78, b: 1.0 };
  const itemMats = {};

  // ---------- Yardımcılar ----------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function wrap(v, p) { return ((v % p) + p) % p; }
  function xpNeed(l) { return 10 + l * 6; }
  function rgb(c) { return new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255); }

  // ---------- Sahne kurulumu ----------
  function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7dc7ff);
    scene.fog = new THREE.Fog(0x7dc7ff, 40, 100);
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 600);
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);
    sunTarget = new THREE.Object3D();
    scene.add(sunTarget);
    sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.target = sunTarget;
    const big = !('ontouchstart' in window) ? 2048 : 1024;
    sun.shadow.mapSize.set(big, big);
    sun.shadow.radius = 2.5;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const sc = sun.shadow.camera;
    sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 260;
    sc.updateProjectionMatrix();
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    W.buildAtlas(THREE);
    matOpaque = new THREE.MeshPhongMaterial({ map: W.atlas(), vertexColors: true, specularMap: W.maps.specular, emissiveMap: W.maps.emissive, emissive: 0xffffff, shininess: 28 });
    matTrans = new THREE.MeshPhongMaterial({ map: W.atlas(), vertexColors: true, emissiveMap: W.maps.emissive, emissive: 0xaaaaaa, specular: 0x666666, shininess: 90, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    swayMaterial(matOpaque);
    matGrass = swayMaterial(new THREE.MeshLambertMaterial({ map: W.grassTexture(), vertexColors: true, alphaTest: 0.38 }));
    partGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);

    // Gökyüzü kubbesi: ufuk-tepe geçişi, güneş diski, hale ve gün batımı bantları
    skyUni = {
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
      glow: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() },
      dusk: { value: 0 }, sunVis: { value: 1 },
      cTime: { value: 0 }, cover: { value: 0.42 }, cLit: { value: new THREE.Color() }, cDark: { value: new THREE.Color() }
    };
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
      uniforms: skyUni, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 sunDir, zenith, horizon, glow, sunCol, cLit, cDark; uniform float dusk, sunVis, cTime, cover; varying vec3 vD;',
        'float h2(vec2 p){ p = fract(mod(p, 289.0) * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }',
        'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }',
        'float fbm(vec2 p){ float a = 0.5, v = 0.0; for (int i = 0; i < 5; i++) { v += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v / 0.96875; }',
        'float fbm3(vec2 p){ float a = 0.5, v = 0.0; for (int i = 0; i < 3; i++) { v += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v / 0.875; }',
        'void main(){',
        '  vec3 d = normalize(vD);',
        '  float h = max(d.y, 0.0);',
        '  vec3 col = mix(horizon, zenith, pow(h, 0.55));',
        '  float s = max(dot(d, sunDir), 0.0);',
        '  vec2 a = normalize(d.xz + vec2(1e-5)), b = normalize(sunDir.xz + vec2(1e-5));',
        '  float toSun = pow(max(dot(a, b) * 0.5 + 0.5, 0.0), 3.0);',
        '  float low = pow(1.0 - min(abs(d.y), 1.0), 5.0);',
        '  col = mix(col, glow, clamp(dusk * toSun * low * 1.25, 0.0, 1.0));',
        '  col = mix(col, vec3(0.62, 0.26, 0.45), dusk * (1.0 - toSun * 0.5) * exp(-pow((d.y - 0.22) * 6.0, 2.0)) * 0.45);',
        '  col += glow * dusk * pow(s, 8.0) * 0.55 * sunVis;',
        '  col += sunCol * (pow(s, 90.0) * 0.45 + pow(s, 600.0) * 0.5) * sunVis;',
        // güneş: gerçek boyuta yakın göz alan disk, kenar kararması ve katman katman hale
        '  float ang = acos(clamp(dot(d, sunDir), -1.0, 1.0));',
        '  col += sunCol * (exp(-ang * 38.0) * 0.55 + exp(-ang * 9.0) * 0.22 + exp(-ang * 2.6) * 0.07) * sunVis;',
        '  float r = ang / 0.028;',
        '  float disk = (1.0 - smoothstep(0.9, 1.08, r)) * sunVis;',
        '  float limb = 1.0 - 0.35 * (1.0 - sqrt(max(0.0, 1.0 - r * r)));',
        '  col = mix(col, mix(sunCol, vec3(1.0, 0.99, 0.95), 0.75 * (1.0 - dusk)) * limb * 1.6, disk);',
        // hacimli görünümlü bulutlar: güneşe doğru ikinci örnek gölgeyi verir
        '  if (d.y > 0.015) {',
        '    vec2 uv = d.xz / (d.y + 0.11) * 1.25 + vec2(cTime * 0.012, cTime * 0.004);',
        '    float warp = fbm3(uv * 2.3 - vec2(cTime * 0.01));',
        '    float n = fbm(uv + warp * 0.55);',
        '    float edge = 1.0 - cover;',
        '    float dens = smoothstep(edge - 0.02, edge + 0.24, n);',
        '    if (dens > 0.001) {',
        '      float toward = fbm3(uv + normalize(sunDir.xz + vec2(1e-4)) * 0.16 + warp * 0.55);',
        '      float lightv = clamp((n - toward) * 2.4 + 0.62 - dens * 0.28, 0.0, 1.0);',
        '      vec3 cc = mix(cDark, cLit, lightv);',
        '      cc += sunCol * pow(s, 10.0) * (1.0 - dens) * 0.9 * sunVis;',
        '      col = mix(col, cc, dens * smoothstep(0.015, 0.2, d.y) * 0.96);',
        '    }',
        '  }',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    }));
    skyDome.renderOrder = -10;
    skyDome.frustumCulled = false;
    scene.add(skyDome);
    matWater = waterMaterial();
    initGround();
    fogGrey = new THREE.Color();
    waterClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y);
    bolt = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf2f6ff, fog: false }));
    bolt.visible = false;
    bolt.frustumCulled = false;
    scene.add(bolt);

    moonMesh = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false }));
    scene.add(moonMesh);

    const sp = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const th = Math.random() * Math.PI * 2, y = 0.1 + Math.random() * 0.9, r = Math.sqrt(1 - y * y);
      sp[i * 3] = Math.cos(th) * r * 280; sp[i * 3 + 1] = y * 280; sp[i * 3 + 2] = Math.sin(th) * r * 280;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    stars = new THREE.Points(sg, starMat);
    stars.frustumCulled = false;
    scene.add(stars);

    const RN = 1400;
    rainBase = new Float32Array(RN * 3);
    rainArr = new Float32Array(RN * 6);
    for (let i = 0; i < RN; i++) { rainBase[i * 3] = (Math.random() - 0.5) * 44; rainBase[i * 3 + 1] = Math.random() * 30; rainBase[i * 3 + 2] = (Math.random() - 0.5) * 44; }
    rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
    rainMat = new THREE.LineBasicMaterial({ color: 0xaec8ff, transparent: true, opacity: 0.5 });
    rainMesh = new THREE.LineSegments(rainGeo, rainMat);
    rainMesh.frustumCulled = false; rainMesh.visible = false;
    scene.add(rainMesh);

    const SN = 1200;
    snowBase = new Float32Array(SN * 3);
    snowArr = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) { snowBase[i * 3] = (Math.random() - 0.5) * 44; snowBase[i * 3 + 1] = Math.random() * 30; snowBase[i * 3 + 2] = (Math.random() - 0.5) * 44; }
    snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowArr, 3));
    snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9 });
    snowMesh = new THREE.Points(snowGeo, snowMat);
    snowMesh.frustumCulled = false; snowMesh.visible = false;
    scene.add(snowMesh);

    handMat = new THREE.MeshLambertMaterial({ color: 0xc98d63 });
    armGeo = KD.Models.armGeo();
    hand = new THREE.Mesh(armGeo, handMat);
    hand.position.set(0.32, -0.28, -0.5);
    camera.add(hand);

    targetBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005)),
      new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 }));
    targetBox.visible = false;
    scene.add(targetBox);

    crackMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
    crackMesh = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), crackMat);
    crackMesh.visible = false;
    scene.add(crackMesh);

    applySettings();
  }

  function applySettings() {
    const sh = settings.shader;
    shadowsOn = settings.quality === 'yuksek' || sh === 'gercekci';
    if (!renderer) return;
    // klasik: düz ışık · güzel: kabartma + parlaklık · gerçekçi: gölge, güçlü kabartma, sinema tonu
    for (const mat of [matOpaque, matTrans]) {
      mat.normalMap = sh === 'klasik' ? null : W.maps.normal;
      mat.normalScale.setScalar(sh === 'gercekci' ? 1.25 : 0.75);
      mat.needsUpdate = true;
    }
    matOpaque.specular.setHex(sh === 'klasik' ? 0x000000 : (sh === 'gercekci' ? 0x6a6a6a : 0x383838));
    renderer.toneMapping = sh === 'gercekci' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.25;
    document.body.classList.toggle('sinema', sh === 'gercekci');
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    const pr = settings.quality === 'dusuk' ? 0.75 : Math.min(window.devicePixelRatio || 1, settings.quality === 'yuksek' ? 2 : 1.25);
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = shadowsOn;
    renderer.shadowMap.needsUpdate = true;
    sun.castShadow = shadowsOn;
    matOpaque.needsUpdate = true;
    for (const ch of W.chunks.values()) {
      for (const m of ch.meshes) m.castShadow = shadowsOn && m.material === matOpaque;
    }
    scene.fog.far = (settings.radius + 1) * CS * 0.95;
    scene.fog.near = scene.fog.far * 0.45;
  }

  function onResize() {
    if (!renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  // ---------- Rüzgâr ve su ----------
  const windU = { uTime: { value: 0 }, uWind: { value: 1 } };
  function swayMaterial(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windU.uTime; sh.uniforms.uWind = windU.uWind;
      sh.vertexShader = 'attribute float sway; uniform float uTime, uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;\n' +
        ' transformed.x += sway * uWind * 0.11 * sin(uTime * 1.7 + wp.x * 0.9 + wp.z * 0.6 + wp.y * 0.4);\n' +
        ' transformed.z += sway * uWind * 0.08 * cos(uTime * 1.3 + wp.z * 0.8 + wp.x * 0.3);');
    };
    return mat;
  }
  function waterMaterial() {
    const u = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    u.uTime = windU.uTime; u.sunDir = skyUni.sunDir; u.zenith = skyUni.zenith; u.horizon = skyUni.horizon;
    u.sunCol = skyUni.sunCol; u.sunVis = skyUni.sunVis; u.uLight = { value: 1 }; u.uRain = { value: 0 }; u.tRefl = { value: null }; u.texMat = { value: new THREE.Matrix4() }; u.uRefl = { value: 0 };
    return new THREE.ShaderMaterial({
      uniforms: u, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: [
        'attribute float wave; uniform float uTime; uniform mat4 texMat; varying vec3 vW; varying vec4 vR;',
        '#include <fog_pars_vertex>',
        'void main(){',
        '  vec4 w = modelMatrix * vec4(position, 1.0);',
        '  w.y += wave * (sin(w.x * 1.1 + uTime * 1.6) * 0.05 + cos(w.z * 0.8 + uTime * 1.2) * 0.05);',
        '  vW = w.xyz;',
        '  vR = texMat * w;',
        '  vec4 mvPosition = viewMatrix * w;',
        '  gl_Position = projectionMatrix * mvPosition;',
        '  #include <fog_vertex>',
        '}'].join('\n'),
      fragmentShader: [
        'uniform float uTime, uLight, sunVis, uRain, uRefl; uniform sampler2D tRefl; uniform vec3 sunDir, zenith, horizon, sunCol; varying vec3 vW; varying vec4 vR;',
        '#include <fog_pars_fragment>',
        'float h2(vec2 p){ p = fract(mod(p, 289.0) * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }',
        // yağmur damlasının büyüyen halkası
        'vec3 ripple(vec2 p, float k){ vec2 g = floor(p), f = fract(p) - 0.5; float t = fract(uTime * 1.4 + h2(g + k));',
        '  vec2 q = f - (vec2(h2(g + k + 3.1), h2(g + k + 7.7)) - 0.5) * 0.4; float l = length(q);',
        '  float ring = smoothstep(0.06, 0.0, abs(l - t * 0.42)) * (1.0 - t); return vec3(q / (l + 0.001) * ring, ring); }',
        'void main(){',
        '  vec2 p = vW.xz;',
        '  float a = cos(p.x * 1.9 + p.y * 0.7 + uTime * 1.9) * 0.07 + cos(p.x * 4.3 - p.y * 2.1 - uTime * 2.6) * 0.035;',
        '  float b = cos(p.y * 2.3 - p.x * 0.5 + uTime * 1.4) * 0.07 + cos(p.y * 5.1 + p.x * 3.0 + uTime * 3.1) * 0.03;',
        '  vec3 rp = vec3(0.0);',
        '  if (uRain > 0.01) rp = (ripple(p * 1.7, 0.0) + ripple(p * 2.3 + 0.37, 11.0) + ripple(p * 1.2 + 0.71, 23.0)) * uRain;',
        '  vec3 n = normalize(vec3(a + rp.x * 0.5, 1.0, b + rp.y * 0.5));',
        '  vec3 v = normalize(cameraPosition - vW);',
        '  float fres = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 3.0);',
        '  vec3 r = reflect(-v, n);',
        '  vec3 sky = mix(horizon, zenith, pow(clamp(abs(r.y), 0.0, 1.0), 0.5));',
        '  vec3 deep = vec3(0.04, 0.24, 0.42) * (0.18 + 0.82 * uLight);',
        '  vec3 col = mix(deep, sky, 0.15 + 0.75 * fres);',
        '  float near = uRefl * step(abs(vW.y - 28.88), 0.45);',
        '  if (near > 0.5) {',
        '    vec3 mirr = texture2D(tRefl, clamp(vR.xy / vR.w + n.xz * 0.06, 0.001, 0.999)).rgb;',
        '    col = mix(deep, mirr, clamp(0.22 + 0.9 * fres, 0.0, 0.92));',
        '  }',
        // küçük dalgacıklarda güneş pırıltısı
        '  vec2 q = p * 5.0 + vec2(uTime * 0.9, -uTime * 0.6);',
        '  float tw = sin(q.x + sin(q.y * 1.7)) * sin(q.y - sin(q.x * 1.3));',
        '  float sd = max(dot(r, sunDir), 0.0);',
        '  col += sunCol * pow(sd, 40.0) * smoothstep(0.55, 0.95, tw) * 1.6 * sunVis;',
        '  col += sunCol * (pow(sd, 220.0) * 2.4 + pow(sd, 28.0) * 0.5) * sunVis;',
        '  col += rp.z * 0.28 * (0.25 + 0.75 * uLight);',
        '  gl_FragColor = vec4(col, 0.66 + 0.3 * fres);',
        '  #include <fog_fragment>',
        '}'].join('\n')
    });
  }

  let reflRT = null, reflCam = null;
  const WATER_Y = 28.88;
  function renderReflection() {
    const u = matWater.uniforms;
    if (settings.shader !== 'gercekci' || settings.quality !== 'yuksek' || camera.position.y <= WATER_Y + 0.05) { u.uRefl.value = 0; return; }
    if (!reflRT) {
      reflRT = new THREE.WebGLRenderTarget(512, 512);
      reflCam = new THREE.PerspectiveCamera();
      reflCam.rotation.order = 'YXZ';
      u.tRefl.value = reflRT.texture;
    }
    // kamerayı su düzlemine göre aynala
    reflCam.position.set(camera.position.x, 2 * WATER_Y - camera.position.y, camera.position.z);
    reflCam.rotation.set(-camera.rotation.x, camera.rotation.y, -camera.rotation.z);
    reflCam.projectionMatrix.copy(camera.projectionMatrix);
    reflCam.updateMatrixWorld();
    u.texMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
    matWater.visible = false;
    const hv = hand.visible, uv = umbFP && umbFP.visible;
    hand.visible = false; if (umbFP) umbFP.visible = false;
    renderer.clippingPlanes = [waterClip];
    renderer.setRenderTarget(reflRT);
    renderer.render(scene, reflCam);
    renderer.setRenderTarget(null);
    renderer.clippingPlanes = noClip;
    hand.visible = hv; if (umbFP) umbFP.visible = uv;
    matWater.visible = true;
    u.uRefl.value = 1;
  }

  // ---------- Chunk meshleri ----------
  function makeGeo(b) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    if (b.w) g.setAttribute('sway', new THREE.Float32BufferAttribute(b.w, 1));
    g.setIndex(b.i);
    return g;
  }

  function freeMeshes(ch) {
    for (const m of ch.meshes) { scene.remove(m); m.geometry.dispose(); }
    ch.meshes = [];
    ch.dirty = true;
  }

  function remesh(ch) {
    freeMeshes(ch);
    const g = W.buildMesh(ch);
    const ox = ch.cx * CS, oz = ch.cz * CS;
    if (g.O.i.length) {
      const m = new THREE.Mesh(makeGeo(g.O), matOpaque);
      m.position.set(ox, 0, oz);
      m.castShadow = shadowsOn;
      m.receiveShadow = true;
      scene.add(m);
      ch.meshes.push(m);
    }
    if (g.T.i.length) {
      const m = new THREE.Mesh(makeGeo(g.T), matTrans);
      m.position.set(ox, 0, oz);
      m.renderOrder = 2;
      scene.add(m);
      ch.meshes.push(m);
    }
    if (g.G.i.length && settings.quality !== 'dusuk') {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.G.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.G.n, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(g.G.c, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.G.uv, 2));
      geo.setAttribute('sway', new THREE.Float32BufferAttribute(g.G.w, 1));
      geo.setIndex(g.G.i);
      const m = new THREE.Mesh(geo, matGrass);
      m.position.set(ox, 0, oz);
      m.receiveShadow = true;
      scene.add(m);
      ch.meshes.push(m);
    }
    if (g.R.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.R, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, matPuddle);
      m.position.set(ox, 0, oz);
      m.renderOrder = 1;
      scene.add(m);
      ch.meshes.push(m);
    }
    if (g.A.i.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.A.p, 3));
      geo.setAttribute('wave', new THREE.Float32BufferAttribute(g.A.w, 1));
      geo.setIndex(g.A.i);
      const m = new THREE.Mesh(geo, matWater);
      m.position.set(ox, 0, oz);
      m.renderOrder = 1;
      scene.add(m);
      ch.meshes.push(m);
    }
    ch.dirty = false;
  }

  function buildOffsets(R) {
    offsets.length = 0;
    for (let dx = -R - 1; dx <= R + 1; dx++) for (let dz = -R - 1; dz <= R + 1; dz++) offsets.push([dx, dz, dx * dx + dz * dz]);
    offsets.sort((a, b) => a[2] - b[2]);
    offR = R;
  }

  // genBudget/meshBudget üst sınırdır; küçük bütçelerde kare başına süre de sınırlanır
  function updateChunks(genBudget, meshBudget) {
    const pcx = Math.floor(P.x / CS), pcz = Math.floor(P.z / CS);
    const R = settings.radius;
    if (R !== offR) buildOffsets(R);
    const t0 = performance.now(), limit = genBudget > 100 ? Infinity : 6;
    let did = 0;
    const spent = () => did > 0 && performance.now() - t0 > limit;

    // önce yakındaki kirli chunk'lar yenilenir (kırılan blok hemen görünsün), sonra yeni arazi
    let msh = meshBudget, waiting = false;
    for (let i = 0; i < offsets.length && msh > 0; i++) {
      const dx = offsets[i][0], dz = offsets[i][1];
      if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
      const cx = pcx + dx, cz = pcz + dz;
      const ch = W.chunks.get(cx + ',' + cz);
      if (!ch || !ch.dirty) { if (!ch) waiting = true; continue; }
      if (!W.chunks.has((cx + 1) + ',' + cz) || !W.chunks.has((cx - 1) + ',' + cz) ||
          !W.chunks.has(cx + ',' + (cz + 1)) || !W.chunks.has(cx + ',' + (cz - 1))) { waiting = true; continue; }
      if (genBudget <= 100 && spent()) break;
      remesh(ch);
      msh--; did++;
    }

    let gen = genBudget;
    for (let i = 0; i < offsets.length && gen > 0; i++) {
      const cx = pcx + offsets[i][0], cz = pcz + offsets[i][1];
      const k = cx + ',' + cz;
      if (W.chunks.has(k)) continue;
      if (spent()) break;
      W.chunks.set(k, W.generateChunk(cx, cz)); gen--; did++;
    }
    if (genBudget > 100) {          // ilk yükleme: üretimden sonra hepsini kafesle
      for (let i = 0; i < offsets.length; i++) {
        const dx = offsets[i][0], dz = offsets[i][1];
        if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
        const ch = W.chunks.get((pcx + dx) + ',' + (pcz + dz));
        if (ch && ch.dirty) remesh(ch);
      }
    }

    for (const [k, ch] of W.chunks) {
      const d = Math.max(Math.abs(ch.cx - pcx), Math.abs(ch.cz - pcz));
      if (d > R + 3) { freeMeshes(ch); W.chunks.delete(k); }
      else if (d > R && ch.meshes.length) freeMeshes(ch);
      // uzaktaki ot kümeleri çizilmez
      else for (const m of ch.meshes) if (m.material === matGrass) m.visible = d <= 3;
    }
  }

  // ---------- Fizik ----------
  function collides(x, y, z, w, h) {
    const r = w / 2;
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r - 1e-4);
    const y0 = Math.floor(y), y1 = Math.floor(y + h - 1e-4);
    const z0 = Math.floor(z - r), z1 = Math.floor(z + r - 1e-4);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) for (let zz = z0; zz <= z1; zz++) {
      const id = W.blockAt(xx, yy, zz);
      if (!SOLID[id]) continue;
      const bs = DEF[id].boxes;
      if (!bs) return true;
      const b = bs[0];
      if (x - r < xx + b[3] && x + r > xx + b[0] && y < yy + b[4] && y + h > yy + b[1] && z - r < zz + b[5] && z + r > zz + b[2]) return true;
    }
    return false;
  }

  function moveAxis(e, ax, d) {
    if (d === 0) return false;
    const steps = Math.max(1, Math.ceil(Math.abs(d) / 0.1));
    const s = d / steps;
    for (let i = 0; i < steps; i++) {
      const old = e[ax];
      e[ax] += s;
      if (collides(e.x, e.y, e.z, e.w, e.h)) {
        e[ax] = old;
        // yüzeye tam yaklaş (yavaş cihazlarda havada asılı kalmayı önler)
        for (let k = 1, h = s / 2; k <= 4; k++, h /= 2) { e[ax] += h; if (collides(e.x, e.y, e.z, e.w, e.h)) e[ax] -= h; }
        return true;
      }
    }
    return false;
  }

  function inWater(e) {
    const id = W.blockAt(Math.floor(e.x), Math.floor(e.y + 0.8), Math.floor(e.z));
    return id === BL.WATER || id === BL.LAVA;   // lavda da batıp yüzülür
  }
  function headInWater() {
    return W.blockAt(Math.floor(P.x), Math.floor(P.y + EYE), Math.floor(P.z)) === BL.WATER;
  }

  function physics(e, dt, g) {
    if (inWater(e)) e.vy += (-4 - 1.2 * e.vy) * dt;
    else e.vy = Math.max(e.vy - g * dt, -50);
    const hx = moveAxis(e, 'x', e.vx * dt);
    const hz = moveAxis(e, 'z', e.vz * dt);
    const hy = moveAxis(e, 'y', e.vy * dt);
    if (hy) e.vy = 0;
    e.onGround = collides(e.x, e.y - 0.05, e.z, e.w, e.h);
    return { hx: hx, hz: hz, hy: hy };
  }

  // ---------- Oyuncu ----------
  function hurtPlayer(d, cause) {
    if (P.dead || P.mode === 'creative' || P.god || d <= 0) return;
    if (KD.Extras) d = KD.Extras.absorb(d, cause);
    P.hp -= d;
    P.hurtFx = 0.35;
    KD.Audio.play('hurt');
    if (P.hp <= 0) die(cause);
  }

  function die(cause) {
    P.dead = true;
    P.hp = 0;
    if (KD.UI && KD.UI.onDeath) KD.UI.onDeath(cause);
  }

  function respawn() {
    if (bedSpawn && DEF[W.blockAt(Math.floor(bedSpawn.x), Math.floor(bedSpawn.y), Math.floor(bedSpawn.z))].part !== 'bed') bedSpawn = null;
    const at = bedSpawn || spawn;
    const wasNether = inNether();
    P.x = at.x; P.z = at.z;
    if (wasNether) { for (let i = mobs.length - 1; i >= 0; i--) removeMob(i); clearFireballs(); spawnedV.clear(); }
    updateChunks(999, 999);
    portalT = 0;
    P.y = bedSpawn ? at.y : W.surfaceY(Math.floor(P.x), Math.floor(P.z)) + 1.05;
    P.vx = P.vy = P.vz = 0;
    P.hp = 20; P.hunger = 20; P.exh = 0; P.air = 10; P.dead = false; P.peak = P.y;
  }

  function updatePlayer(dt) {
    if (KD.Extras && KD.Extras.drive(dt)) return 0;
    const creative = P.mode === 'creative';
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    const rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let wx = fx * IN.mz + rx * IN.mx, wz = fz * IN.mz + rz * IN.mx;
    const ln = Math.hypot(wx, wz);
    if (ln > 1) { wx /= ln; wz /= ln; }
    const water = inWater(P);
    let speed = 4.3;
    if (IN.sprint && IN.mz > 0.5 && P.hunger > 6) speed = 5.6;
    if (IN.sneak) speed = 1.4;
    if (water) speed *= 0.6;
    speed *= P.speedK || 1;
    if (creative && P.fly) speed = 10;
    // ıslakken koşup durunca biraz kayılır
    if (pwet > 0.25 && wet > 0.2 && P.onGround && !water && !(creative && P.fly)) {
      const k = 1 - Math.exp(-dt * 3);
      P.vx += (wx * speed - P.vx) * k;
      P.vz += (wz * speed - P.vz) * k;
    } else {
      P.vx = wx * speed;
      P.vz = wz * speed;
    }

    if (creative && P.fly) {
      P.vy = (IN.jump ? 7 : 0) - (IN.sneak ? 7 : 0);
      moveAxis(P, 'x', P.vx * dt);
      moveAxis(P, 'z', P.vz * dt);
      moveAxis(P, 'y', P.vy * dt);
      P.onGround = false;
      P.peak = P.y;
      return ln;
    }

    if (IN.jump && P.onGround) { P.vy = 8.6 * Math.sqrt(P.jumpK || 1); KD.Audio.play('jump', below()); }
    // otomatik zıplama: önde bir blokluk basamak varsa ve üstü boşsa
    else if (settings.autoJump && P.onGround && !IN.sneak && ln > 0.2) {
      const ax = P.x + wx / ln * 0.3, az = P.z + wz / ln * 0.3;
      if (collides(ax, P.y + 0.05, az, P.w, P.h) && !collides(P.x, P.y + 1.15, P.z, P.w, P.h) && !collides(ax, P.y + 1.05, az, P.w, P.h)) P.vy = 8.6;
    }
    if (IN.jump && water) P.vy = Math.max(P.vy, 3.2);
    const was = P.onGround;
    physics(P, dt, 28);

    if (was && !P.onGround) P.peak = P.y;
    if (!P.onGround) P.peak = Math.max(P.peak, P.y);
    if (!was && P.onGround && P.peak - P.y > 1.6 && !water) KD.Audio.play('land', below());
    if (!was && P.onGround && !creative) {
      const fall = P.peak - P.y;
      if (fall > 3.5 && !water) hurtPlayer(Math.floor(fall - 3), 'düşme');
    }
    if (P.onGround) P.peak = P.y;
    return ln;
  }

  function material(id) {
    if (id === BL.GRASS || id === BL.HAY || id === BL.FARM) return 'grass';
    if (id === BL.DIRT || id === BL.PATH) return 'dirt';
    if (id === BL.SAND) return 'sand';
    if (id === BL.LEAVES || id === BL.CACTUS || id === BL.PUMPKIN || id === BL.MELON) return 'leaves';
    if (id === BL.SNOW) return 'snow';
    if (id === BL.GLASS || id === BL.ICE) return 'glass';
    if (id === BL.WATER) return 'water';
    if ((id >= BL.WOOL && id <= BL.WOOL_BLUE) || (id >= BL.WOOL_GREEN && id <= BL.WOOL_BLACK) || DEF[id].part === 'bed') return 'wool';
    if (id === BL.LOG || id === BL.PLANKS || id === BL.TABLE || id === BL.BOOKSHELF || id === BL.DARKWOOD || id === BL.PALEWOOD || DEF[id].part === 'door') return 'wood';
    return 'stone';
  }
  const below = () => material(W.blockAt(Math.floor(P.x), Math.floor(P.y - 0.2), Math.floor(P.z)));

  function updateSounds(dt, moving) {
    const water = inWater(P);
    if (water && !wasWater && P.vy < -3) KD.Audio.play('splash');
    wasWater = water;
    if (moving && (P.onGround || water) && !P.dead) {
      stepDist += Math.hypot(P.vx, P.vz) * dt;
      if (stepDist > (water ? 1.6 : 1.55)) { stepDist = 0; KD.Audio.play(water ? 'swim' : 'step', below()); }
    }
    const px = Math.floor(P.x), pz = Math.floor(P.z);
    if ((waterT -= dt) <= 0) {
      waterT = 1;
      nearWater = false;
      for (let dx = -8; dx <= 8 && !nearWater; dx += 4) for (let dz = -8; dz <= 8; dz += 4) if (W.blockAt(px + dx, W.SEA, pz + dz) === BL.WATER) { nearWater = true; break; }
    }
    KD.Audio.ambient({ nether: inNether(), dt: dt, day: dayLight, biome: W.colInfo(px, pz).biome, cave: inNether() || P.y + EYE < W.colInfo(px, pz).h - 3,
      underwater: headInWater(), rain: precip === 'rain', storm: weather === 'storm', height: P.y, nearWater: nearWater });
    if ((callT -= dt) <= 0 && mobs.length) {
      callT = 1.5 + Math.random() * 3.5;
      const m = mobs[Math.floor(Math.random() * mobs.length)];
      const dx = m.x - P.x, dz = m.z - P.z, dist = Math.hypot(dx, dz);
      KD.Audio.animal(m.type, dist, dist > 0.5 ? (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / dist : 0);
    }
  }

  function updateSurvival(dt, moving, sprinting) {
    if (P.mode === 'creative') { P.hp = 20; P.hunger = 20; P.air = 10; return; }
    let rate = 0.02;
    if (moving) rate = sprinting ? 0.6 : 0.1;
    P.exh += rate * dt;
    if (P.exh >= 4) { P.exh -= 4; if (P.hunger > 0) P.hunger--; }
    if (P.hunger >= 18 && P.hp < 20) {
      P.regen += dt;
      if (P.regen >= 4) { P.regen = 0; P.hp = Math.min(20, P.hp + 1); }
    } else P.regen = 0;
    if (P.hunger <= 0) {
      P.starve += dt;
      if (P.starve >= 4) { P.starve = 0; hurtPlayer(1, 'açlık'); }
    } else P.starve = 0;
    if (headInWater()) {
      P.air -= dt;
      if (P.air <= 0) {
        P.drown += dt;
        if (P.drown >= 1) { P.drown = 0; hurtPlayer(2, 'boğulma'); }
      }
    } else { P.air = Math.min(10, P.air + dt * 5); P.drown = 0; }
    if (P.hurtFx > 0) P.hurtFx -= dt;
  }

  function look(dx, dy) {
    P.yaw -= dx * 0.0025 * settings.sens;
    P.pitch = clamp(P.pitch - dy * 0.0025 * settings.sens, -1.5, 1.5);
  }

  // ---------- Envanter ----------
  function stackOf(id) { return W.stackOf(id); }

  function addItem(id, n) {
    const max = stackOf(id);
    for (let i = 0; i < 36 && n > 0; i++) {
      const s = P.inv[i];
      if (s && s.id === id && s.n < max) { const k = Math.min(max - s.n, n); s.n += k; n -= k; }
    }
    for (let i = 0; i < 36 && n > 0; i++) {
      if (!P.inv[i]) { const k = Math.min(max, n); P.inv[i] = { id: id, n: k }; n -= k; }
    }
    return n;
  }

  function consumeSel(k) {
    if (P.mode === 'creative') return;
    const s = P.inv[P.sel];
    if (!s) return;
    s.n -= k;
    if (s.n <= 0) P.inv[P.sel] = null;
  }

  function countOf(id) {
    let n = 0;
    for (const s of P.inv) if (s && s.id === id) n += s.n;
    return n;
  }

  function removeItems(id, n) {
    for (let i = 0; i < 36 && n > 0; i++) {
      const s = P.inv[i];
      if (s && s.id === id) {
        const k = Math.min(s.n, n);
        s.n -= k; n -= k;
        if (s.n <= 0) P.inv[i] = null;
      }
    }
  }

  function pickTier() {
    const s = P.inv[P.sel];
    const it = s ? ITEMS[s.id] : null;
    return (it && it.tool === 'pick') ? it.tier : 0;
  }

  function nearBlock(id) {
    const px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z);
    for (let dx = -4; dx <= 4; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -4; dz <= 4; dz++) {
      if (W.blockAt(px + dx, py + dy, pz + dz) === id) return true;
    }
    return false;
  }

  function craftState(r) {
    if (r.table && !nearBlock(BL.TABLE)) return { ok: false, why: 'Üretim masasına yakın olmalısın' };
    if (r.furnace && !nearBlock(BL.FURNACE)) return { ok: false, why: 'Fırına yakın olmalısın' };
    if (P.mode === 'survival') {
      for (const [id, n] of r.inp) if (countOf(id) < n) return { ok: false, why: 'Malzeme eksik' };
    }
    return { ok: true, why: '' };
  }

  function craft(r) {
    const st = craftState(r);
    if (!st.ok) return st;
    if (P.mode === 'survival') for (const [id, n] of r.inp) removeItems(id, n);
    const left = addItem(r.out[0], r.out[1]);
    if (left > 0) spawnItem(r.out[0], left, P.x, P.y + 1, P.z);
    return { ok: true, why: '' };
  }

  function addXp(n) {
    P.xp += n;
    while (P.xp >= xpNeed(P.lvl)) { P.xp -= xpNeed(P.lvl); P.lvl++; }
  }

  function eatSel() {
    const s = P.inv[P.sel];
    if (!s) return false;
    const it = ITEMS[s.id];
    if (!it || !it.food || P.hunger >= 20) return false;
    P.hunger = Math.min(20, P.hunger + it.food);
    KD.Audio.play('eat');
    consumeSel(1);
    return true;
  }

  function dropSelected() {
    const s = P.inv[P.sel];
    if (!s) return;
    const d = KD.Game.lookDir();
    spawnItem(s.id, 1, P.x + d[0], P.y + 1.2, P.z + d[2]);
    if (P.mode === 'survival') consumeSel(1);
  }

  function selectSlot(i) { P.sel = clamp(i, 0, 8); }

  // Yaratıcı mod: seçili kısayola sonsuz eşya koy
  function giveCreative(id) {
    if (P.mode !== 'creative') return;
    P.inv[P.sel] = { id: id, n: 64 };
  }

  // ---------- Eşya düşürme ----------
  // Bloklar dokulu küp, diğer eşyalar ikonlu ince levha olarak görünür
  const itemGeos = {};
  function itemGeo(id) {
    if (itemGeos[id]) return itemGeos[id];
    if (!W.isBlockItem(id) || DEF[id].icon) return (itemGeos[id] = new THREE.PlaneGeometry(0.42, 0.42));
    const g = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) {
      const t = W.tileUV[W.tileOf(id, f)];
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        uv.setXY(i, uv.getX(i) ? t[1] : t[0], uv.getY(i) ? t[3] : t[2]);
      }
    }
    return (itemGeos[id] = g);
  }
  function itemMat(id) {
    if (!itemMats[id]) {
      if (W.isBlockItem(id) && !DEF[id].icon) itemMats[id] = new THREE.MeshLambertMaterial({ map: W.atlas() });
      else {
        const tex = new THREE.TextureLoader().load(W.iconURL(id));
        tex.magFilter = THREE.NearestFilter;
        itemMats[id] = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
      }
    }
    return itemMats[id];
  }

  function spawnItem(id, n, x, y, z) {
    const m = new THREE.Mesh(itemGeo(id), itemMat(id));
    m.position.set(x, y, z);
    scene.add(m);
    drops.push({ id: id, n: n, x: x, y: y, z: z, vx: (Math.random() - 0.5) * 2.2, vy: 3.5, vz: (Math.random() - 0.5) * 2.2, w: 0.25, h: 0.25, onGround: false, age: 0, mesh: m });
  }

  function updateItems(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const it = drops[i];
      it.age += dt;
      physics(it, dt, 28);
      if (inLava(it)) { it.age = 1e9; }
      if (it.onGround) { it.vx *= 0.85; it.vz *= 0.85; }
      it.mesh.position.set(it.x, it.y + 0.2 + Math.sin(it.age * 3) * 0.06, it.z);
      it.mesh.rotation.y += dt * 2;
      let gone = it.age > 300;
      if (!gone && it.age > 0.6) {
        const dx = P.x - it.x, dz = P.z - it.z, dy = (P.y + 0.9) - it.y;
        if (Math.hypot(dx, dz) < 1.6 && Math.abs(dy) < 1.6 && !P.dead) {
          const left = addItem(it.id, it.n);
          if (left < it.n) KD.Audio.play('pop');
          if (left === 0) gone = true; else it.n = left;
        }
      }
      if (gone) { scene.remove(it.mesh); drops.splice(i, 1); }
    }
  }

  // ---------- Parçacıklar ----------
  function burst(x, y, z, color, id) {
    const textured = id && !DEF[id].parts && !DEF[id].icon;
    for (let i = 0; i < 16; i++) {
      let m;
      if (textured) m = new THREE.Mesh(itemGeo(id), itemMat(id));
      else {
        m = partPool.pop();
        if (!m) m = new THREE.Mesh(partGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }));
        m.material.color.copy(rgb(color));
      }
      const size = textured ? 0.2 + Math.random() * 0.5 : 0.7 + Math.random() * 0.8;
      m.scale.setScalar(size);
      m.castShadow = true;
      m.position.set(x + (Math.random() - 0.5) * 0.7, y + (Math.random() - 0.5) * 0.7, z + (Math.random() - 0.5) * 0.7);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      scene.add(m);
      parts.push({ m: m, size: size, half: size * (textured ? 0.14 : 0.06), own: !textured, vx: (Math.random() - 0.5) * 4, vy: 1.5 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, life: 3 + Math.random() * 2 });
    }
    while (parts.length > 110) dropPart(0);
  }
  function dropPart(i) {
    const p = parts[i];
    scene.remove(p.m);
    if (p.own) partPool.push(p.m);
    parts.splice(i, 1);
  }
  function updateParts(dt) {
    const solid = (x, y, z) => { const id = W.blockAt(Math.floor(x), Math.floor(y), Math.floor(z)); return SOLID[id] && !DEF[id].boxes; };
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i], q = p.m.position;
      p.vy -= 14 * dt;
      const nx = q.x + p.vx * dt, nz = q.z + p.vz * dt;
      if (solid(nx, q.y, q.z)) p.vx *= -0.3; else q.x = nx;
      if (solid(q.x, q.y, nz)) p.vz *= -0.3; else q.z = nz;
      const ny = q.y + p.vy * dt;
      if (p.vy < 0 && solid(q.x, ny - p.half, q.z)) {
        q.y = Math.floor(ny - p.half) + 1 + p.half;
        p.vy = p.vy < -2 ? -p.vy * 0.3 : 0;
        p.vx *= 0.7; p.vz *= 0.7;
        if (!p.vy) { p.m.rotation.x = 0; p.m.rotation.z = 0; }
      } else { q.y = ny; p.m.rotation.x += p.vz * dt * 3; p.m.rotation.z -= p.vx * dt * 3; }
      p.life -= dt;
      if (p.life < 0.5) p.m.scale.setScalar(p.size * Math.max(0.01, p.life * 2));
      if (p.life <= 0) dropPart(i);
    }
  }

  // ---------- Hedefleme ----------
  function lookDir() {
    const cp = Math.cos(P.pitch);
    return [-Math.sin(P.yaw) * cp, Math.sin(P.pitch), -Math.cos(P.yaw) * cp];
  }

  function rayBox(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
    let tmin = 0, tmax = Infinity;
    const o = [ox, oy, oz], d = [dx, dy, dz], mn = [x0, y0, z0], mx = [x1, y1, z1];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) {
        if (o[i] < mn[i] || o[i] > mx[i]) return -1;
      } else {
        let t1 = (mn[i] - o[i]) / d[i], t2 = (mx[i] - o[i]) / d[i];
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return -1;
      }
    }
    return tmin;
  }

  function updateTarget() {
    const d = lookDir();
    const ox = P.x, oy = P.y + EYE, oz = P.z;
    target = W.raycast(ox, oy, oz, d[0], d[1], d[2], 6);
    let best = null, bt = 4.5;
    for (const m of mobs) {
      const t = rayBox(ox, oy, oz, d[0], d[1], d[2], m.x - m.w / 2, m.y, m.z - m.w / 2, m.x + m.w / 2, m.y + m.h, m.z + m.w / 2);
      if (t >= 0 && t < bt) { bt = t; best = m; }
    }
    targetMob = (best && (!target || bt < target.t)) ? best : null;
    if (target && !targetMob) {
      targetBox.visible = true;
      // çerçeve bloğun gerçek boyutunda (halı, tabak gibi alçak bloklar)
      const bx = DEF[target.id].boxes ? DEF[target.id].boxes[0] : [0, 0, 0, 1, 1, 1];
      targetBox.scale.set(bx[3] - bx[0], bx[4] - bx[1], bx[5] - bx[2]);
      targetBox.position.set(target.x + (bx[0] + bx[3]) / 2, target.y + (bx[1] + bx[4]) / 2, target.z + (bx[2] + bx[5]) / 2);
    } else targetBox.visible = false;
  }

  function mineTime(id) {
    const d = DEF[id];
    const s = P.inv[P.sel];
    const it = s ? ITEMS[s.id] : null;
    const f = (it && it.tool === 'pick' && d.pick) ? 1 + it.tier : 1;   // kazma yalnız taş türlerini hızlandırır
    return Math.max(0.12, d.time / f);
  }

  function setCrack(p) {
    if (p <= 0 || !target) { crackMesh.visible = false; return; }
    crackMesh.visible = true;
    crackMesh.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
    crackMat.opacity = p * 0.5;
  }

  const FWD = [[0, -1], [-1, 0], [0, 1], [1, 0]];
  // kapı/yatağın öteki yarısının konumu
  function partner(x, y, z, id) {
    if (DEF[id].part === 'door') return [x, y + ((id - BL.DOOR) & 1 ? -1 : 1), z];
    if (DEF[id].part === 'bed') {
      const v = id - BL.BED, f = FWD[v >> 1], k = v & 1 ? -1 : 1;
      return [x + f[0] * k, y, z + f[1] * k];
    }
    return null;
  }
  function placePair(x, y, z, kind) {
    const dir = ((Math.round(P.yaw / (Math.PI / 2)) % 4) + 4) % 4;
    const free = (a, b, c) => { const i = W.blockAt(a, b, c); return (i === BL.AIR || i === BL.WATER) && !overlapsPlayer(a, b, c); };
    const ground = (a, b, c) => { const i = W.blockAt(a, b, c); return SOLID[i] && !DEF[i].boxes; };
    const f = FWD[dir];
    const second = kind === BL.DOOR ? [x, y + 1, z] : [x + f[0], y, z + f[1]];
    const under = kind === BL.DOOR ? [[x, y - 1, z]] : [[x, y - 1, z], [second[0], y - 1, second[2]]];
    if (y + 1 >= W.H || !free(x, y, z) || !free(second[0], second[1], second[2]) || !under.every(p => ground(p[0], p[1], p[2]))) {
      if (KD.UI && KD.UI.flashMsg) KD.UI.flashMsg(kind === BL.DOOR ? 'Kapı için 2 blok yükseklik gerekli' : 'Yatak için yan yana 2 boş blok gerekli');
      return false;
    }
    const first = kind === BL.DOOR ? BL.DOOR + dir * 4 : BL.BED + dir * 2;
    W.setBlock(x, y, z, first);
    W.setBlock(second[0], second[1], second[2], first + 1);
    KD.Audio.play('place', material(first));
    consumeSel(1);
    return true;
  }
  // kapı aç/kapat, yatakta uyu
  function interact(t) {
    const d = DEF[t.id];
    if (d.part === 'door') {
      KD.Audio.play('door');
      const other = partner(t.x, t.y, t.z, t.id);
      W.setBlock(t.x, t.y, t.z, BL.DOOR + ((t.id - BL.DOOR) ^ 2));
      const o = W.blockAt(other[0], other[1], other[2]);
      if (DEF[o].part === 'door') W.setBlock(other[0], other[1], other[2], BL.DOOR + ((o - BL.DOOR) ^ 2));
      return;
    }
    bedSpawn = { x: t.x + 0.5, y: t.y + 0.6, z: t.z + 0.5 };
    let msg = 'Doğma noktan bu yatak oldu';
    if (!timeSync && dayLight < 0.5) { dayT = 0.27; updateSky(0); msg = 'İyi uyudun. Günaydın!'; }
    else if (!timeSync) msg += '. Gece uyuyabilirsin.';
    if (KD.UI && KD.UI.flashMsg) KD.UI.flashMsg(msg);
  }

  function breakAt(x, y, z) {
    const id = W.blockAt(x, y, z);
    if (id === BL.AIR || id === BL.WATER || DEF[id].hard < 0) return;
    setTimeout(() => wakeFluids(x, y, z), 0);
    const other = partner(x, y, z, id);
    KD.Audio.play('break', material(id));
    W.setBlock(x, y, z, BL.AIR);
    if (id === BL.OBSIDIAN) quench(x, y, z);
    if (other && DEF[W.blockAt(other[0], other[1], other[2])].part === DEF[id].part) W.setBlock(other[0], other[1], other[2], BL.AIR);
    burst(x + 0.5, y + 0.5, z + 0.5, DEF[id].color, id);
    if (KD.Extras) KD.Extras.broke(x, y, z, id);
    if (P.mode === 'creative') return;
    let drop = DEF[id].drop;
    if (id === BL.LEAVES) drop = Math.random() < 0.06 ? IT.APPLE : 0;
    if (drop && DEF[id].pick > pickTier()) drop = 0;
    if (drop) spawnItem(drop, 1, x + 0.5, y + 0.5, z + 0.5);
    if (DEF[id].food) spawnItem(DEF[id].food, 1, x + 0.5, y + 0.6, z + 0.5);
    if (id === BL.COAL_ORE) addXp(1);
    else if (id === BL.IRON_ORE) addXp(2);
    else if (id === BL.DIAMOND_ORE) addXp(4);
  }

  function updateMining(dt) {
    if (P.mode === 'creative') {
      mine.cool = (mine.cool || 0) - dt;
      setCrack(0);
      if ((IN.atkPress || (IN.atk && mine.cool <= 0)) && target && !targetMob && DEF[target.id].hard >= 0) {
        breakAt(target.x, target.y, target.z);
        mine.cool = 0.25; swing = 1;
        updateTarget();
      }
      return;
    }
    if (!IN.atk || !target || targetMob || DEF[target.id].hard < 0) {
      mine.key = ''; mine.t = 0; setCrack(0); return;
    }
    const key = target.x + ',' + target.y + ',' + target.z;
    if (key !== mine.key) {
      mine.key = key; mine.t = 0;
      mine.need = P.mode === 'creative' ? 0.1 : mineTime(target.id);
    }
    mine.t += dt;
    if ((digT -= dt) <= 0) { digT = 0.24; KD.Audio.play('dig', material(target.id)); swing = 1; }
    setCrack(Math.min(1, mine.t / mine.need));
    if (mine.t >= mine.need) {
      breakAt(target.x, target.y, target.z);
      mine.key = ''; mine.t = 0;
      setCrack(0);
    }
  }

  function overlapsPlayer(x, y, z) {
    const r = P.w / 2;
    return P.x - r < x + 1 && P.x + r > x && P.y < y + 1 && P.y + P.h > y && P.z - r < z + 1 && P.z + r > z;
  }

  const pops = [];
  function popBlock(x, y, z, id) {
    const m = new THREE.Mesh(itemGeo(id), itemMat(id));
    m.position.set(x + 0.5, y + 0.5, z + 0.5);
    m.scale.setScalar(3.6);
    scene.add(m);
    pops.push({ m: m, t: 0 });
  }
  // ---------- Ayak izleri ve su birikintileri ----------
  const prints = [];
  let printSide = 1, printDist = 0, wet = 0, matPuddle, printGeo, printTex;
  function updateGround(dt) {
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t += dt;
      p.m.scale.setScalar(3.6 + Math.sin(Math.min(1, p.t / 0.14) * Math.PI) * 0.55);
      if (p.t > 0.14) { scene.remove(p.m); pops.splice(i, 1); }
    }
    wet = clamp(wet + (precip === 'rain' ? dt / 20 : -dt / 60), 0, 1);
    // oyuncu: yağmurda açıktaysa ve şemsiyesi yoksa ıslanır
    const sel = P.inv[P.sel], dry = sel && sel.id === IT.UMBRELLA;
    const open = W.surfaceY(Math.floor(P.x), Math.floor(P.z)) < P.y + 1.7;
    pwet = clamp(pwet + (inWater(P) ? dt : (precip === 'rain' && open && !dry ? dt / 6 : -dt / 14)), 0, 1);
    // ıslak zemin koyulaşır ve parlar
    const fancy = settings.shader !== 'klasik';
    matOpaque.color.setScalar(1 - wet * 0.2);
    matOpaque.shininess = 28 + wet * 55;
    matOpaque.specular.setScalar(fancy ? (settings.shader === 'gercekci' ? 0.4 : 0.22) + wet * 0.35 : 0);
    matPuddle.uniforms.uWet.value = wet;
    matPuddle.visible = wet > 0.02;
    for (let i = prints.length - 1; i >= 0; i--) {
      const f = prints[i];
      f.t += dt;
      f.m.material.opacity = 0.55 * clamp((25 - f.t) / 8, 0, 1);
      // altındaki kum/kar kırıldıysa ya da üstüne blok konduysa iz silinir
      const fx = Math.floor(f.m.position.x), fz = Math.floor(f.m.position.z), fy = Math.floor(f.m.position.y - 0.005);
      const b0 = W.blockAt(fx, fy - 0, fz), ground = b0 === BL.AIR ? W.blockAt(fx, fy - 1, fz) : b0;
      const gone = (ground !== BL.SAND && ground !== BL.SNOW) || W.blockAt(fx, Math.round(f.m.position.y - 0.012), fz) !== BL.AIR;
      if (f.t > 25 || gone) { scene.remove(f.m); f.m.material.dispose(); prints.splice(i, 1); }
    }
    const under = W.blockAt(Math.floor(P.x), Math.floor(P.y - 0.05), Math.floor(P.z));
    if (!P.onGround || (under !== BL.SAND && under !== BL.SNOW)) return;
    printDist += Math.hypot(P.vx, P.vz) * dt;
    if (printDist < 0.65) return;
    printDist = 0; printSide = -printSide;
    const m = new THREE.Mesh(printGeo, new THREE.MeshBasicMaterial({ map: printTex, transparent: true, depthWrite: false }));
    const yaw = Math.atan2(-P.vx, -P.vz);
    m.rotation.set(-Math.PI / 2, 0, yaw);
    m.position.set(P.x + Math.cos(yaw) * 0.13 * printSide, Math.floor(P.y + 0.01) + 0.012, P.z - Math.sin(yaw) * 0.13 * printSide);
    scene.add(m);
    prints.push({ m: m, t: 0 });
    if (prints.length > 48) { const f = prints.shift(); scene.remove(f.m); f.m.material.dispose(); }
  }
  function initGround() {
    matPuddle = new THREE.ShaderMaterial({
      uniforms: { uWet: { value: 0 }, uTime: windU.uTime, sunDir: skyUni.sunDir, zenith: skyUni.zenith, horizon: skyUni.horizon, sunCol: skyUni.sunCol, sunVis: skyUni.sunVis },
      transparent: true, depthWrite: false, visible: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: [
        'uniform float uWet, uTime, sunVis; uniform vec3 sunDir, zenith, horizon, sunCol; varying vec3 vW;',
        'void main(){',
        '  vec3 n = normalize(vec3(sin(vW.x * 7.0 + uTime * 1.3) * 0.03 + sin(vW.z * 11.0) * 0.02, 1.0, cos(vW.z * 8.0 - uTime) * 0.03 + sin(vW.x * 13.0) * 0.02));',
        '  vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n);',
        '  float fres = pow(1.0 - clamp(v.y, 0.0, 1.0), 2.0);',
        '  vec3 col = mix(horizon, zenith, sqrt(clamp(r.y, 0.0, 1.0)));',
        '  float s = max(dot(r, sunDir), 0.0);',
        '  vec3 glint = sunCol * (pow(s, 120.0) * 2.0 + pow(s, 12.0) * 0.25) * sunVis;',
        '  gl_FragColor = vec4(col + glint, clamp(uWet * (0.22 + 0.6 * fres) + dot(glint, vec3(0.33)) * uWet, 0.0, 0.95));',
        '}'
      ].join('\n')
    });
    printGeo = new THREE.PlaneGeometry(0.2, 0.34);
    const cv = document.createElement('canvas');
    cv.width = 8; cv.height = 14;
    const c = cv.getContext('2d');
    c.fillStyle = '#4a3418';
    c.fillRect(1, 0, 6, 8); c.fillRect(0, 2, 8, 4); c.fillRect(2, 10, 4, 4);
    printTex = new THREE.CanvasTexture(cv);
    printTex.magFilter = THREE.NearestFilter;
  }

  function placeAt(hit) {
    const s = P.inv[P.sel];
    if (!s || !W.isBlockItem(s.id)) return false;
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    const cur = W.blockAt(x, y, z);
    if (cur !== BL.AIR && cur !== BL.WATER && cur !== BL.LAVA) return false;
    if (s.id === BL.DOOR || s.id === BL.BED) return placePair(x, y, z, s.id);
    if (DEF[s.id].solid && overlapsPlayer(x, y, z)) return false;
    if (!W.setBlock(x, y, z, s.id)) return false;
    KD.Audio.play('place', material(s.id));
    if (!DEF[s.id].parts) popBlock(x, y, z, s.id);
    consumeSel(1);
    return true;
  }

  function hitMob(m, dmg, fromX, fromZ) {
    KD.Audio.play('attack');
    KD.Audio.animal(m.type, 2, 0);
    m.hp -= dmg;
    if (m.type === 'wolf') { if (!m.tame) for (const o of mobs) if (o.type === 'wolf' && !o.tame && Math.hypot(o.x - m.x, o.z - m.z) < 16) o.angry = true; }
    else if (m.d.kind === 'neutral') { m.angry = true; if (m.type === 'bekci') for (const o of mobs) if (o.type === 'bekci' && Math.hypot(o.x - m.x, o.z - m.z) < 20) o.angry = true; }
    else if (m.d.kind === 'passive') m.fearT = 5;
    const dx = m.x - fromX, dz = m.z - fromZ, dl = Math.hypot(dx, dz) || 1;
    m.vx = dx / dl * 5; m.vz = dz / dl * 5; m.vy = 4.2;
    m.hurtT = 0.35;
    if (m.type === 'villager') say(m, m.hp <= 0 ? 'die' : 'hit', true);
    if (m.hp <= 0) killMob(m);
  }

  function killMob(m) {
    m.dead = true;
    for (const [id, mn, mxn] of m.d.drops) {
      const n = mn + Math.floor(Math.random() * (mxn - mn + 1));
      if (n > 0) spawnItem(id, n, m.x, m.y + 0.5, m.z);
    }
    if (KD.Extras) KD.Extras.killed(m);
    if (m.d.xp[1] > 0) addXp(m.d.xp[0] + Math.floor(Math.random() * (m.d.xp[1] - m.d.xp[0] + 1)));
  }

  function doAttack() {
    if (P.dead) return;
    if (!targetMob) { if (KD.Extras && KD.Extras.attack()) swing = 1; return; }
    const s = P.inv[P.sel];
    const it = s ? ITEMS[s.id] : null;
    hitMob(targetMob, (it && it.dmg) || 1, P.x, P.z);
    swing = 1;
  }

  // boş tabağa yemek koy, dolu tabaktan ye
  function usePlate(t) {
    const sl = P.inv[P.sel], full = DEF[t.id].food;
    if (!full) {
      if (!sl || !W.PLATE_OF[sl.id]) return false;
      W.setBlock(t.x, t.y, t.z, W.PLATE_OF[sl.id]);
      KD.Audio.play('place', 'stone');
      consumeSel(1);
      return true;
    }
    if (P.mode === 'survival' && P.hunger >= 20) { KD.UI.flashMsg('Karnın tok'); return true; }
    P.hunger = Math.min(20, P.hunger + ITEMS[full].food);
    W.setBlock(t.x, t.y, t.z, W.PLATE);
    KD.Audio.play('eat');
    KD.UI.flashMsg(ITEMS[full].name + ' yedin. Afiyet olsun!');
    return true;
  }
  function doUse() {
    if (P.dead) return;
    swing = 1;
    if (KD.Extras && KD.Extras.use(target, targetMob)) return;
    if (!targetMob && useBucket()) return;
    const held = P.inv[P.sel];
    if (held && held.id === IT.LIGHTER && target && !targetMob) {
      if (ignite(target.x + target.nx, target.y + target.ny, target.z + target.nz)) { KD.Audio.play('place', 'glass'); KD.UI.flashMsg('Portal açıldı — içine gir'); }
      else { burst(target.x + target.nx + 0.5, target.y + target.ny + 0.3, target.z + target.nz + 0.5, [255, 170, 40], 0); KD.Audio.play('place', 'stone'); KD.UI.flashMsg('Portal için obsidyen çerçeve gerekli: 4 geniş, 5 yüksek'); }
      return;
    }
    if (targetMob && targetMob.type === 'villager') { say(targetMob, 'trade', true); if (KD.UI && KD.UI.openTrade) KD.UI.openTrade(); return; }
    if (targetMob && targetMob.type === 'wolf' && !targetMob.tame) {
      const s = P.inv[P.sel];
      if (s && MEATS.includes(s.id)) {
        consumeSel(1);
        const ok = Math.random() < 0.5;
        if (ok) { targetMob.tame = true; targetMob.angry = false; }
        KD.UI.flashMsg(ok ? 'Kurt artık senin dostun' : 'Kurt henüz sana güvenmiyor');
      } else KD.UI.flashMsg('Kurdu evcilleştirmek için elinde et olmalı');
      return;
    }
    if (targetMob && targetMob.d.kind === 'pet' && !targetMob.tame) {
      const s = P.inv[P.sel];
      if (s && MEATS.includes(s.id)) { consumeSel(1); targetMob.tame = true; KD.UI.flashMsg(targetMob.d.name + ' artık seni takip ediyor'); }
      else KD.UI.flashMsg('Sahiplenmek için elinde et olmalı');
      return;
    }
    if (target && !targetMob && DEF[target.id].plate && !IN.sneak && usePlate(target)) return;
    if (target && !targetMob && DEF[target.id].part === 'bed' && !IN.sneak && inNether()) { KD.UI.flashMsg("Nether'de uyunmaz"); return; }
    if (target && !targetMob && DEF[target.id].part && !IN.sneak) { interact(target); return; }
    if (target && !targetMob && target.id === BL.FURNACE && !IN.sneak) { KD.UI.openOven(); return; }
    if (target && !targetMob && target.id === BL.TABLE) {
      if (KD.UI && KD.UI.openCraft) KD.UI.openCraft();
      return;
    }
    if (eatSel()) return;
    if (target && !targetMob) placeAt(target);
  }

  // ---------- Nether portalı ----------
  const inNether = () => W.isNether(P.x);
  let portalT = 0, portalCool = false, portalEl = null;
  const PORTALS = [BL.PORTAL_X, BL.PORTAL_Z];
  // obsidyen çerçeve: iç boşluk en az 2 geniş, 3 yüksek
  function ignite(x, y, z) {
    for (const axis of ['x', 'z']) {
      const dx = axis === 'x' ? 1 : 0, dz = 1 - dx;
      const at = (i, j) => W.blockAt(x + dx * i, j, z + dz * i);
      if (at(0, y) !== BL.AIR) return false;
      let b = y; while (y - b < 22 && at(0, b - 1) === BL.AIR) b--;
      if (at(0, b - 1) !== BL.OBSIDIAN) continue;
      let l = 0; while (l > -22 && at(l - 1, b) === BL.AIR && at(l - 1, b - 1) === BL.OBSIDIAN) l--;
      let r = 0; while (r < 22 && at(r + 1, b) === BL.AIR && at(r + 1, b - 1) === BL.OBSIDIAN) r++;
      const wide = r - l + 1;
      let h = 0; while (h < 22 && at(l, b + h) === BL.AIR) h++;
      if (wide < 2 || wide > 21 || h < 3 || h > 21) continue;
      let ok = true;
      for (let i = l; i <= r && ok; i++) {
        if (at(i, b - 1) !== BL.OBSIDIAN || at(i, b + h) !== BL.OBSIDIAN) ok = false;
        for (let j = 0; j < h && ok; j++) if (at(i, b + j) !== BL.AIR) ok = false;
      }
      for (let j = 0; j < h && ok; j++) if (at(l - 1, b + j) !== BL.OBSIDIAN || at(r + 1, b + j) !== BL.OBSIDIAN) ok = false;
      if (!ok) continue;
      for (let i = l; i <= r; i++) for (let j = 0; j < h; j++) W.setBlock(x + dx * i, b + j, z + dz * i, axis === 'x' ? BL.PORTAL_X : BL.PORTAL_Z);
      return true;
    }
    return false;
  }
  // çerçeve kırılınca bağlı portal söner
  function quench(x, y, z) {
    const todo = [[x, y, z]];
    while (todo.length) {
      const c = todo.pop();
      for (const d of SIDES) {
        const a = c[0] + d[0], b = c[1] + d[1], e = c[2] + d[2];
        if (PORTALS.includes(W.blockAt(a, b, e))) { W.setBlock(a, b, e, BL.AIR); todo.push([a, b, e]); }
      }
    }
  }
  function findPortal(x, z) {
    let best = null, bd = 24;
    for (let cx = Math.floor((x - 20) / CS); cx <= Math.floor((x + 20) / CS); cx++) for (let cz = Math.floor((z - 20) / CS); cz <= Math.floor((z + 20) / CS); cz++) {
      const ch = W.chunks.get(cx + ',' + cz);
      if (!ch) continue;
      for (let i = 0; i < ch.data.length; i++) {
        if (ch.data[i] !== BL.PORTAL_X && ch.data[i] !== BL.PORTAL_Z) continue;
        const y = Math.floor(i / (CS * CS)), wx = cx * CS + i % CS, wz = cz * CS + Math.floor(i / CS) % CS;
        if (PORTALS.includes(W.blockAt(wx, y - 1, wz))) continue;
        const d = Math.hypot(wx - x, wz - z);
        if (d < bd) { bd = d; best = [wx, y, wz]; }
      }
    }
    return best;
  }
  // x,y,z: iç boşluğun sol alt köşesi (x ekseni boyunca 2 geniş, 3 yüksek)
  function buildPortal(x, y, z, floor) {
    const list = [];
    for (let i = -2; i <= 3; i++) for (let k = -2; k <= 2; k++) {
      if (!SOLID[W.blockAt(x + i, y - 1, z + k)]) list.push([x + i, y - 1, z + k, floor]);
      for (let j = 0; j < 5; j++) if (k !== 0 || i < -1 || i > 2) list.push([x + i, y + j, z + k, BL.AIR]);
    }
    for (let i = -1; i <= 2; i++) for (let j = -1; j <= 3; j++) {
      const frame = i === -1 || i === 2 || j === -1 || j === 3;
      list.push([x + i, y + j, z, frame ? BL.OBSIDIAN : BL.PORTAL_X]);
    }
    W.setMany(list);
  }
  function travel() {
    const to = inNether() ? -W.NETHER_X : W.NETHER_X;
    const x = Math.floor(P.x) + to, z = Math.floor(P.z);
    for (let i = mobs.length - 1; i >= 0; i--) removeMob(i);
    for (const it of drops) scene.remove(it.mesh);
    drops.length = 0;
    flows.clear(); flowFrom.clear(); flowing.clear(); spawnedV.clear(); clearFireballs();
    P.x = x + 0.5; P.z = z + 0.5;
    updateChunks(999, 999);
    let at = findPortal(x, z);
    if (!at) {
      const nether = W.isNether(x);
      let y = W.surfaceY(x, z) + 1;
      y = clamp(y, nether ? 29 : SEA + 1, nether ? 50 : H - 8);
      buildPortal(x, y, z, nether ? BL.NETHERRACK : BL.STONE);
      at = [x, y, z];
    }
    P.x = at[0] + 0.5; P.y = at[1] + 0.02; P.z = at[2] + 0.5;
    P.vx = P.vy = P.vz = 0; P.peak = P.y;
    updateChunks(999, 999);
    portalCool = true; portalT = 0;
    KD.Audio.play('splash');
    updateSky(0); updateWeather(0);
    KD.UI.flashMsg(W.isNether(P.x) ? "Nether'e hoş geldin" : 'Yeryüzüne döndün');
  }
  function updatePortal(dt) {
    const x = Math.floor(P.x), z = Math.floor(P.z);
    const inside = !P.dead && (PORTALS.includes(W.blockAt(x, Math.floor(P.y + 0.3), z)) || PORTALS.includes(W.blockAt(x, Math.floor(P.y + 1.2), z)));
    const need = P.mode === 'creative' ? 0.9 : 2.5;
    if (!inside) { portalCool = false; portalT = Math.max(0, portalT - dt * 2); }
    else if (!portalCool) { portalT += dt; if (portalT >= need) travel(); }
    if (!portalEl) { portalEl = document.createElement('div'); portalEl.id = 'portal-fx'; renderer.domElement.insertAdjacentElement('afterend', portalEl); }
    const o = Math.min(0.85, portalT / need * 0.85);
    portalEl.style.opacity = o.toFixed(2);
    portalEl.style.display = o > 0.01 ? 'block' : 'none';
  }

  // Kor Hayaleti'nin ateş topları
  const fireballs = [];
  let ballGeo = null, ballMat = null;
  function fireball(m) {
    if (!ballGeo) { ballGeo = new THREE.SphereGeometry(0.28, 14, 10); ballMat = new THREE.MeshBasicMaterial({ color: 0xff8a1e }); }
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    const dx = P.x - m.x, dy = P.y + 1 - (m.y + 0.8), dz = P.z - m.z, l = Math.hypot(dx, dy, dz) || 1;
    mesh.position.set(m.x + dx / l * 1.4, m.y + 0.8 + dy / l * 1.4, m.z + dz / l * 1.4);
    scene.add(mesh);
    fireballs.push({ mesh: mesh, vx: dx / l * 9, vy: dy / l * 9, vz: dz / l * 9, life: 4, dmg: m.d.dmg });
    KD.Audio.play('attack');
  }
  function updateFireballs(dt) {
    for (let i = fireballs.length - 1; i >= 0; i--) {
      const f = fireballs[i], q = f.mesh.position;
      q.x += f.vx * dt; q.y += f.vy * dt; q.z += f.vz * dt; f.life -= dt;
      const hit = !P.dead && Math.hypot(q.x - P.x, q.y - P.y - 1, q.z - P.z) < 0.9;
      if (hit) hurtPlayer(f.dmg, 'Kor Hayaleti');
      if (hit || f.life <= 0 || SOLID[W.blockAt(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z))]) {
        burst(q.x, q.y, q.z, [255, 140, 40], 0);
        scene.remove(f.mesh); fireballs.splice(i, 1);
      }
    }
  }
  function fire(s, dmg) {
    if (!ballGeo) { ballGeo = new THREE.SphereGeometry(0.28, 14, 10); ballMat = new THREE.MeshBasicMaterial({ color: 0xff8a1e }); }
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    mesh.position.set(s[0], s[1], s[2]);
    scene.add(mesh);
    fireballs.push({ mesh: mesh, vx: s[3], vy: s[4], vz: s[5], life: 4, dmg: dmg });
  }
  function clearFireballs() { for (const f of fireballs) scene.remove(f.mesh); fireballs.length = 0; }
  function netherSpawns() {
    let n = 0;
    for (const m of mobs) if (m.type === 'bekci' || m.type === 'hayalet' || m.type === 'skeleton') n++;
    if (n >= 8) return;
    const a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 22;
    const x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
    if (!W.chunks.has(Math.floor(x / CS) + ',' + Math.floor(z / CS))) return;
    const y = W.surfaceY(x, z);
    if (!SOLID[W.blockAt(x, y, z)] || W.blockAt(x, y + 1, z) !== BL.AIR) return;
    const r = Math.random();
    if (peace) return;
    if (r < 0.65) spawnMob('bekci', x + 0.5, y + 1, z + 0.5);
    else if (r < 0.82) spawnMob('skeleton', x + 0.5, y + 1, z + 0.5);
    else if (mobs.filter(m => m.type === 'hayalet').length < 2 && W.blockAt(x, y + 9, z) === BL.AIR) spawnMob('hayalet', x + 0.5, y + 8, z + 0.5);
  }

  // ---------- Yaratıklar ----------
  function spawnMob(type, x, y, z, home) {
    const d = MOBS[type];
    const mats = [];
    const mesh = KD.Models.make(type, mats);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    const m = {
      type: type, d: d, x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, w: d.w, h: d.h, hp: d.hp, onGround: false,
      mesh: mesh, mats: mats, wander: Math.random() * 3, dirX: 0, dirZ: 0, hurtT: 0, atkT: 0, yaw: 0, phase: 0, home: home || null, dead: false
    };
    mobs.push(m);
    return m;
  }

  function removeMob(i) {
    const m = mobs[i];
    scene.remove(m.mesh);
    hush(m);
    for (const mat of m.mats) mat.dispose();
    mobs.splice(i, 1);
  }

  function updateMobs(dt) {
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      if (m.dead) { removeMob(i); continue; }
      const dxp = P.x - m.x, dzp = P.z - m.z, dist = Math.hypot(dxp, dzp);
      if (dist > 96) { removeMob(i); continue; }
      let ax = 0, az = 0, sp = m.d.speed;
      const toward = (x, z, stop) => { const dx = x - m.x, dz = z - m.z, l = Math.hypot(dx, dz); if (l > stop) { ax = dx / l; az = dz / l; } return l; };
      const roam = () => {
        m.wander -= dt;
        if (m.wander <= 0) {
          m.wander = 2 + Math.random() * 3;
          if (Math.random() < 0.35) { m.dirX = 0; m.dirZ = 0; }
          else { const a = Math.random() * Math.PI * 2; m.dirX = Math.cos(a); m.dirZ = Math.sin(a); }
        }
        ax = m.dirX; az = m.dirZ;
      };
      m.hurtT -= dt; m.atkT -= dt; m.fearT = (m.fearT || 0) - dt;
      if (m.d.kind === 'ghost') {          // süzülür, uzaktan ateş topu atar
        roam();
        const nx = m.x + ax * sp * dt, nz = m.z + az * sp * dt;
        if (!SOLID[W.blockAt(Math.floor(nx + ax), Math.floor(m.y + 0.9), Math.floor(nz + az))]) { m.x = nx; m.z = nz; }
        const see = dist < 28 && !P.dead && P.mode !== 'creative';
        if (see && m.atkT <= 0) { m.atkT = 3.5; fireball(m); }
        m.mesh.position.set(m.x, m.y + Math.sin(elapsed * 1.3 + i) * 0.35, m.z);
        m.mesh.rotation.y = see ? Math.atan2(-dxp, -dzp) : (ax || az ? Math.atan2(-ax, -az) : m.mesh.rotation.y);
        for (const mat of m.mats) mat.emissive.setRGB(m.hurtT > 0 ? 0.6 : 0.12, 0.1, 0.1);
        KD.Models.animate(m.mesh, 0, 0, elapsed + i);
        continue;
      }
      if (m.d.kind === 'hostile' && dist < 18 && !P.dead && P.mode !== 'creative') {
        toward(P.x, P.z, 0.2);
        sp *= 1.2;
        if (dist < 1.6 && Math.abs(P.y - m.y) < 2 && m.atkT <= 0) { m.atkT = 1; hurtPlayer(m.d.dmg, m.d.name); }
      } else if (m.d.kind === 'neutral' && m.angry && !P.dead && P.mode !== 'creative' && dist < 20) {
        toward(P.x, P.z, 0.2);
        sp *= 1.2;
        if (dist < 1.9 && Math.abs(P.y - m.y) < 2 && m.atkT <= 0) { m.atkT = 1.2; hurtPlayer(m.d.dmg, m.d.name); }
      } else if (m.d.kind === 'pet' && m.tame) {
        if (dist > 3) toward(P.x, P.z, 2.5);
        if (dist > 30) { m.x = P.x + 1; m.y = P.y + 0.1; m.z = P.z + 1; }
      } else if (m.d.kind === 'wolf') {
        if (m.angry && !P.dead && dist < 20) {
          toward(P.x, P.z, 0.2);
          if (dist < 1.6 && m.atkT <= 0) { m.atkT = 1; hurtPlayer(m.d.dmg, 'kurt'); }
        } else if (m.tame) {
          if (dist > 3) toward(P.x, P.z, 2.5);
          if (dist > 30) { m.x = P.x + 1; m.y = P.y + 0.1; m.z = P.z + 1; }
        } else {
          // sürü: en yakın kurda doğru toplan
          const mate = mobs.find(o => o !== m && o.type === 'wolf' && !o.tame && Math.hypot(o.x - m.x, o.z - m.z) > 4);
          if (mate && Math.hypot(mate.x - m.x, mate.z - m.z) < 30) { toward(mate.x, mate.z, 3); sp *= 0.5; } else { roam(); sp *= 0.5; }
        }
      } else if (m.type === 'villager' && m.home) {
        sp = villagerAI(m, toward, roam, dt, dist);
      } else if (m.fearT > 0 || (m.d.shy && dist < 6 && !IN.sneak)) {
        ax = -dxp / (dist || 1); az = -dzp / (dist || 1);
        sp *= m.fearT > 0 ? 2.2 : 1.4;
      } else {
        roam();
        if (m.type === 'rabbit' || m.d.hop) { if ((ax || az) && m.onGround) m.vy = 4.5; }
        // balık sudan çıkmaz
        if (m.d.kind === 'fish') {
          const nx = Math.floor(m.x + ax * 0.7), nz = Math.floor(m.z + az * 0.7);
          if (W.blockAt(nx, Math.floor(m.y + 0.1), nz) !== BL.WATER) { ax = -ax; az = -az; m.dirX = -m.dirX; m.dirZ = -m.dirZ; }
        }
        // ot yeme: durunca başını eğer
        m.graze = !ax && !az && (m.type === 'cow' || m.type === 'sheep' || m.type === 'deer');
      }
      if (m.type === 'villager') villagerTalk(m, dt, dist);
      if (inLava(m)) { m.lavaT = (m.lavaT || 0) - dt; if (m.lavaT <= 0) { m.lavaT = 0.5; m.hurtT = 0.3; m.hp -= 4; if (m.hp <= 0) m.dead = true; } }
      m.vx = ax * sp; m.vz = az * sp;
      if (ax || az) m.yaw = Math.atan2(-ax, -az);
      const r = physics(m, dt, 28);
      if ((r.hx || r.hz) && m.onGround && (ax || az)) m.vy = 7.2;
      const fl = m.hurtT > 0 ? 0.55 : 0;
      for (const mat of m.mats) mat.emissive.setRGB(fl, 0, 0);
      m.mesh.position.set(m.x, m.y, m.z);
      m.mesh.rotation.y = m.yaw;
      const sp2 = Math.hypot(m.vx, m.vz);
      m.phase += dt * (3 + sp2 * 5);
      KD.Models.animate(m.mesh, m.phase, sp2, elapsed + i);
      // yakındaki oyuncuya başını çevirir
      const head = m.mesh.userData.head;
      if (head) {
        let turn = 0;
        if (dist < 7) turn = Math.atan2(-dxp, -dzp) - m.yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        if (Math.abs(turn) > 1.2) turn = 0;
        head.rotation.y += (turn - head.rotation.y) * Math.min(1, dt * 4);
        const down = m.graze && !(ax || az) ? -0.75 - Math.sin(elapsed * 9 + i) * 0.08 : 0;
        head.rotation.x += (down - head.rotation.x) * Math.min(1, dt * 5);
      }
    }
  }

  // Köylü: gündüz gezer, gece ve yağmurda evine girip kapıyı kapatır, zombiden kaçar
  function setDoor(house, open) {
    const [x, y, z] = house.door;
    for (let k = 0; k < 2; k++) {
      const id = W.blockAt(x, y + k, z);
      if (DEF[id].part !== 'door') return;
      const v = id - BL.DOOR;
      if (((v >> 1) & 1) !== (open ? 1 : 0)) W.setBlock(x, y + k, z, BL.DOOR + (v ^ 2));
    }
  }
  function villagerAI(m, toward, roam, dt, dist) {
    let sp = m.d.speed;
    const foe = mobs.find(o => o.type === 'zombie' && Math.hypot(o.x - m.x, o.z - m.z) < 9);
    const sleepy = dayLight < 0.45 || precip === 'rain' || !!foe;
    const hs = m.house;
    // ortaya konan yemeği görürse gidip yer
    const f = m.meal;
    if (f && !foe) {
      const l = Math.hypot(f.x + 0.5 - m.x, f.z + 0.5 - m.z);
      if (!sleepy || l < 3) { toward(f.x + 0.5, f.z + 0.5, 1.1); return l > 1.2 ? sp * 1.2 : 0; }
    }
    if (hs) {
      const dOut = Math.hypot(hs.out[0] - m.x, hs.out[1] - m.z);
      const dDoor = Math.hypot(hs.door[0] + 0.5 - m.x, hs.door[2] + 0.5 - m.z);
      if (sleepy) {
        if (m.indoors) { toward(hs.inside[0], hs.inside[1], 0.3); if (dDoor > 0.9) setDoor(hs, false); }
        else if (dOut < 1.1 || dDoor < 1.3) { setDoor(hs, true); m.through = true; toward(hs.inside[0], hs.inside[1], 0.1); }
        else toward(hs.out[0], hs.out[1], 0.2);
        if (m.through && Math.hypot(hs.inside[0] - m.x, hs.inside[1] - m.z) < 0.45) { m.indoors = true; m.through = false; }
        if (foe && !m.indoors) sp *= 2;
        return sp * 1.3;
      }
      if (m.indoors) {
        setDoor(hs, true);
        if (toward(hs.out[0], hs.out[1], 0.4) <= 0.4) { m.indoors = false; setDoor(hs, false); }
        return sp;
      }
    }
    if (dist < 2.6) return 0;                       // oyuncuyla konuşmak için durur
    roam();
    if (Math.hypot(m.home.cx - m.x, m.home.cz - m.z) > 13) toward(m.home.cx + 3, m.home.cz + 0.5, 1);
    return sp;
  }

  // ---------- Konuşma balonları ----------
  const LINES = {
    hit: ['Ahh yapma, canım acıyor!', 'Hey! Neden vuruyorsun?', 'Ay! Dur lütfen!', 'Of, çok acıdı bu!', 'Vurma bana, ben sana ne yaptım?', 'İmdat! Biri yardım etsin!', 'Yeter artık, kolum morardı!', 'Aman! Sakin ol arkadaş!', 'Bunu muhtara söyleyeceğim!', 'Ahh, belim!'],
    die: ['Ahh... köyüme iyi bak...', 'Bu kadarı fazlaydı...', 'Of... yoruldum...'],
    greet: ['Merhaba yabancı!', 'Selam! Hoş geldin.', 'Bugün nasılsın?', 'Köyümüzü beğendin mi?', 'Hayırlı günler!', 'Seni gördüğüme sevindim.', 'Yolun uzun mu?', 'Gel, biraz soluklan.'],
    idle: ['Ekinler bu yıl güzel.', 'Kuyunun suyu buz gibi.', 'Akşama çorba yapacağım.', 'Balkabakları büyümüş.', 'Çatımı onarmam lazım.', 'Dün gece garip sesler duydum.', 'Demirin varsa takas edelim.'],
    night: ['Hava karardı, eve gidiyorum.', 'İyi geceler!', 'Gece dışarısı tehlikeli.', 'Uykum geldi artık.'],
    rain: ['Yağmur bastırdı, içeri!', 'Sırılsıklam oldum!', 'Şemsiyen var mı?', 'Ekinlere iyi gelecek bu yağmur.'],
    scared: ['Zombi! Kaçın!', 'Aman, canavar geliyor!', 'Yardım edin!', 'Kapıyı kapatın, çabuk!'],
    eat: ['Mmm, çok lezzetli!', 'Eline sağlık!', 'Bayıldım buna!', 'Karnım doydu, teşekkürler.', 'Annemin yemeği gibi!', 'Bir tabak daha var mı?'],
    see: ['O yemek bana mı?', 'Mis gibi kokuyor!', 'Acıkmıştım zaten!', 'Dur, tadına bakayım.'],
    hungry: ['Elindeki güzel görünüyor!', 'Onu tabağa koyarsan yerim.', 'Karnım zil çalıyor.'],
    trade: ['Ne takas edelim?', 'En iyi mallar bende!', 'Bak bakalım, beğenirsin.', 'Sana özel fiyat!']
  };
  function hush(m) {
    if (!m.bubble) return;
    m.mesh.remove(m.bubble);
    m.bubble.material.map.dispose(); m.bubble.material.dispose();
    m.bubble = null;
  }
  function say(m, kind, force) {
    if (!force && (m.bubble || (m.quietT || 0) > 0)) return;
    // aynı cümleyi üst üste söylemesin
    const used = m.used || (m.used = {});
    let left = used[kind];
    if (!left || !left.length) left = used[kind] = LINES[kind].filter(t => t !== m.lastLine);
    const text = left.splice(Math.floor(Math.random() * left.length), 1)[0];
    m.lastLine = text;
    if (!m.pitch) m.pitch = 0.7 + Math.random() * 0.7;
    KD.Audio.speak(text, Math.hypot(m.x - P.x, m.z - P.z), m.pitch, kind === 'hit' || kind === 'die' || kind === 'trade');
    hush(m);
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 160;
    const g = cv.getContext('2d');
    g.font = '600 34px system-ui, sans-serif';
    const rows = [''];
    for (const w of text.split(' ')) {
      const t = (rows[rows.length - 1] + ' ' + w).trim();
      if (g.measureText(t).width > 440 && rows[rows.length - 1]) rows.push(w); else rows[rows.length - 1] = t;
    }
    const bw = Math.max(...rows.map(r => g.measureText(r).width)) + 44, bh = rows.length * 42 + 26, x = (512 - bw) / 2, y = 136 - bh;
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.moveTo(x + 18, y); g.arcTo(x + bw, y, x + bw, y + bh, 18); g.arcTo(x + bw, y + bh, x, y + bh, 18);
    g.lineTo(272, y + bh); g.lineTo(256, y + bh + 20); g.lineTo(240, y + bh);
    g.arcTo(x, y + bh, x, y, 18); g.arcTo(x, y, x + bw, y, 18);
    g.fill();
    g.fillStyle = '#1b1f27'; g.textAlign = 'center'; g.textBaseline = 'middle';
    rows.forEach((r, i) => g.fillText(r, 256, y + 34 + i * 42));
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    sp.scale.set(2.1, 0.66, 1);
    sp.position.set(0, 2.22, 0);
    sp.renderOrder = 20;
    m.mesh.add(sp);
    m.bubble = sp; m.sayT = 3.6; m.quietT = 7; m.said = text;
  }
  function villagerTalk(m, dt, dist) {
    m.quietT = (m.quietT || 0) - dt;
    if (m.bubble && (m.sayT -= dt) <= 0) hush(m);
    // yemek ara ve ye
    m.scanT = (m.scanT === undefined ? Math.random() : m.scanT) - dt;
    if (m.scanT <= 0) {
      m.scanT = 2.5 + Math.random();
      let best = null, bd = 9;
      const bx = Math.floor(m.x), by = Math.floor(m.y + 0.1), bz = Math.floor(m.z);
      for (let dy = -1; dy <= 2; dy++) for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) {
        const id = W.blockAt(bx + dx, by + dy, bz + dz);
        if (!DEF[id] || !DEF[id].food) continue;
        const l = Math.hypot(dx, dz);
        if (l < bd) { bd = l; best = { x: bx + dx, y: by + dy, z: bz + dz }; }
      }
      if (best && !m.meal) say(m, 'see');
      m.meal = best;
    }
    const f = m.meal;
    if (f && Math.hypot(f.x + 0.5 - m.x, f.z + 0.5 - m.z) <= 1.4) {
      const id = W.blockAt(f.x, f.y, f.z);
      m.meal = null; m.scanT = 4;
      if (DEF[id] && DEF[id].food) {
        W.setBlock(f.x, f.y, f.z, W.PLATE);
        if (dist < 14) KD.Audio.play('eat');
        say(m, 'eat', true);
      }
    }
    if (dist > 12 || P.dead) return;
    const foe = mobs.some(o => o.type === 'zombie' && Math.hypot(o.x - m.x, o.z - m.z) < 9);
    if (foe) say(m, 'scared');
    else if (dist < 4) {
      const held = P.inv[P.sel];
      if (!m.greeted || elapsed - m.greeted > 25) { m.greeted = elapsed; say(m, precip === 'rain' ? 'rain' : (dayLight < 0.45 ? 'night' : 'greet')); }
      else if (held && ITEMS[held.id] && ITEMS[held.id].food) say(m, 'hungry');
    }
    if (Math.random() < dt / 18) say(m, precip === 'rain' ? 'rain' : (dayLight < 0.45 ? 'night' : 'idle'));
  }

  // ---------- Su ve lav ----------
  const flows = new Map(), flowFrom = new Map();   // bekleyen akışlar; kaynak -> yayıldığı hücreler
  const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
  const REACH = { 12: 5, 171: 3 };
  const fkey = (x, y, z) => x + ',' + y + ',' + z;
  const isFluid = (id) => id === BL.WATER || id === BL.LAVA;
  function flowAdd(x, y, z, type, level, src) {
    if (flows.size < 500) flows.set(fkey(x, y, z), { x: x, y: y, z: z, type: type, level: level, src: src, t: type === BL.WATER ? 0.25 : 0.7 });
  }
  const flowing = new Set();     // akarak oluşan lav hücreleri (kaynak olmayanlar)
  function toStone(x, y, z, obsidian) {
    flowing.delete(fkey(x, y, z));
    W.setBlock(x, y, z, obsidian ? BL.OBSIDIAN : BL.STONE);
    KD.Audio.play('place', 'stone');
    for (let i = 0; i < 6; i++) if (Math.random() < 0.5) KD.Audio.play('splash');
    burst(x + 0.5, y + 1.1, z + 0.5, [214, 216, 220], 0);
  }
  const touches = (x, y, z, id) => SIDES.some(d => W.blockAt(x + d[0], y + d[1], z + d[2]) === id);
  // sıvıyı bir hücreye koyar; öteki sıvıya değiyorsa taş olur
  function pour(x, y, z, type, level, src, flow) {
    const other = type === BL.WATER ? BL.LAVA : BL.WATER;
    const cur = W.blockAt(x, y, z), source = (a, b, c) => !flowing.has(fkey(a, b, c));
    if (cur === other) { toStone(x, y, z, cur === BL.LAVA ? source(x, y, z) : !flow); return; }
    if (type === BL.LAVA && touches(x, y, z, BL.WATER)) { toStone(x, y, z, !flow); return; }
    W.setBlock(x, y, z, type);
    if (type === BL.LAVA) { if (flow) flowing.add(fkey(x, y, z)); else flowing.delete(fkey(x, y, z)); }
    if (type === BL.WATER) for (const d of SIDES) { const a = x + d[0], b = y + d[1], c = z + d[2]; if (W.blockAt(a, b, c) === BL.LAVA) toStone(a, b, c, source(a, b, c)); }
    if (src) { let list = flowFrom.get(src); if (!list) flowFrom.set(src, list = []); list.push([x, y, z, type]); }
    flowAdd(x, y, z, type, level, src);
  }
  function updateFluids(dt) {
    for (const [k, f] of Array.from(flows)) {
      if ((f.t -= dt) > 0) continue;
      flows.delete(k);
      if (W.blockAt(f.x, f.y, f.z) !== f.type) continue;
      const below = W.blockAt(f.x, f.y - 1, f.z);
      const open = (id) => id === BL.AIR || (isFluid(id) && id !== f.type);
      if (open(below)) { pour(f.x, f.y - 1, f.z, f.type, REACH[f.type], f.src, true); continue; }
      if (below === f.type || f.level <= 0) continue;
      for (let i = 0; i < 4; i++) {
        const x = f.x + SIDES[i][0], z = f.z + SIDES[i][2];
        if (open(W.blockAt(x, f.y, z))) pour(x, f.y, z, f.type, f.level - 1, f.src, true);
      }
    }
  }
  // bir blok kırılınca yanındaki sıvı boşluğa akar
  function wakeFluids(x, y, z) {
    for (let i = 0; i < 5; i++) {
      const d = SIDES[i], id = W.blockAt(x + d[0], y + d[1], z + d[2]);
      if (isFluid(id)) flowAdd(x + d[0], y + d[1], z + d[2], id, id === BL.WATER ? 3 : 2, null);
    }
  }
  function setSel(id) {
    if (P.mode === 'creative') return;
    const s = P.inv[P.sel];
    if (s && s.n > 1) { s.n--; if (addItem(id, 1)) spawnItem(id, 1, P.x, P.y + 1, P.z); }
    else P.inv[P.sel] = { id: id, n: 1 };
  }
  function useBucket() {
    const s = P.inv[P.sel];
    if (!s) return false;
    if (s.id === IT.BUCKET) {
      const d = lookDir();
      for (let t = 0.2; t < 5.5; t += 0.1) {
        const x = Math.floor(P.x + d[0] * t), y = Math.floor(P.y + EYE + d[1] * t), z = Math.floor(P.z + d[2] * t);
        const id = W.blockAt(x, y, z);
        if (isFluid(id)) {
          const k = fkey(x, y, z), list = flowFrom.get(k);
          W.setBlock(x, y, z, BL.AIR);
          flows.delete(k);
          if (list) {   // kaynağı alınan su/lav geri çekilir
            for (const c of list) { flows.delete(fkey(c[0], c[1], c[2])); if (W.blockAt(c[0], c[1], c[2]) === c[3]) W.setBlock(c[0], c[1], c[2], BL.AIR); }
            flowFrom.delete(k);
          } else wakeFluids(x, y, z);
          KD.Audio.play('splash');
          setSel(id === BL.WATER ? IT.WATER_BUCKET : IT.LAVA_BUCKET);
          return true;
        }
        if (id !== BL.AIR) break;
      }
      return false;
    }
    if (s.id !== IT.WATER_BUCKET && s.id !== IT.LAVA_BUCKET) return false;
    if (!target) return false;
    const type = s.id === IT.WATER_BUCKET ? BL.WATER : BL.LAVA;
    const x = target.x + target.nx, y = target.y + target.ny, z = target.z + target.nz;
    const cur = W.blockAt(x, y, z);
    if (cur !== BL.AIR && !isFluid(cur)) return false;
    if (type === BL.WATER && W.isNether(x)) {          // Nether'de su anında buharlaşır
      burst(x + 0.5, y + 0.6, z + 0.5, [230, 232, 236], 0); KD.Audio.play('splash'); setSel(IT.BUCKET);
      KD.UI.flashMsg('Su, Nether sıcağında buharlaştı'); return true;
    }
    pour(x, y, z, type, REACH[type], null);
    if (W.blockAt(x, y, z) === type) { const k = fkey(x, y, z); flowFrom.set(k, []); const f = flows.get(k); if (f) f.src = k; }
    KD.Audio.play('splash');
    setSel(IT.BUCKET);
    return true;
  }
  function inLava(e) {
    const x = Math.floor(e.x), z = Math.floor(e.z);
    return W.blockAt(x, Math.floor(e.y + 0.1), z) === BL.LAVA || W.blockAt(x, Math.floor(e.y + 0.9), z) === BL.LAVA;
  }

  function spawnFish() {
    if (mobs.filter(m => m.type === 'fish').length >= 6) return;
    const x = Math.floor(P.x + (Math.random() - 0.5) * 50), z = Math.floor(P.z + (Math.random() - 0.5) * 50);
    if (W.blockAt(x, W.SEA - 1, z) === BL.WATER) spawnMob('fish', x + 0.5, W.SEA - 0.8, z + 0.5);
  }
  // yaratıcı modda envanterden yaratık çağırma
  function summon(type) {
    if (P.mode === 'creative') summonAny(type);
  }
  function summonAny(type) {
    if (!MOBS[type]) return;
    const x = P.x - Math.sin(P.yaw) * 4, z = P.z - Math.cos(P.yaw) * 4;
    let y = Math.floor(P.y) + 4;
    while (y > 1 && !SOLID[W.blockAt(Math.floor(x), y - 1, Math.floor(z))]) y--;
    const m = spawnMob(type, x, y + (MOBS[type].kind === 'ghost' ? 3 : 0.05), z);
    if (type === 'villager') m.home = null;
  }

  let spawnT = 0, meta2 = false;
  function trySpawn(type, dmin, dmax, grassOnly) {
    const a = Math.random() * Math.PI * 2, d = dmin + Math.random() * (dmax - dmin);
    const x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
    if (!W.chunks.has(Math.floor(x / CS) + ',' + Math.floor(z / CS))) return;
    const sy = W.surfaceY(x, z);
    if (sy <= SEA) return;
    const top = W.blockAt(x, sy, z);
    if (grassOnly && top !== BL.GRASS) return;
    if (!grassOnly && top === BL.WATER) return;
    if (W.blockAt(x, sy + 1, z) !== BL.AIR) return;
    spawnMob(type, x + 0.5, sy + 1, z + 0.5, null);
  }

  function ensureVillagers() {
    if (inNether()) return;
    const near = W.villagesNear(P.x, P.z, 64);
    for (const v of near) {
      if (spawnedV.has(v.key)) continue;
      if (!W.chunks.has(Math.floor(v.cx / CS) + ',' + Math.floor(v.cz / CS))) continue;
      spawnedV.add(v.key);
      const hs = meta2 ? W.houses(v) : [null, null];
      hs.forEach((house, k) => {
        const m = spawnMob('villager', v.cx + 0.5 + (k % 2 ? 4 : -4) + (k > 1 ? 2 : 0), v.h + 1.05, v.cz + 0.5, v);
        m.house = house;
      });
    }
  }

  function updateSpawns(dt) {
    spawnT += dt;
    if (spawnT < 0.5) return;
    spawnT = 0;
    if (inNether()) { netherSpawns(); return; }
    let pass = 0, zom = 0;
    for (const m of mobs) {
      if (m.d.kind !== 'hostile' && m.d.kind !== 'village' && m.d.kind !== 'fish') pass++;
      else if (m.d.kind === 'hostile') zom++;
    }
    if (pass < 12 && dayLight > 0.5) {
      const biome = W.colInfo(Math.floor(P.x), Math.floor(P.z)).biome;
      const list = {
        forest: ['pig', 'deer', 'wolf', 'rabbit', 'fox', 'bear', 'boar', 'panda', 'frog'],
        snow: ['wolf', 'rabbit', 'sheep', 'polarbear', 'penguin', 'goat', 'fox'],
        desert: ['camel', 'camel', 'lion', 'rabbit', 'turtle'],
        ocean: ['duck', 'turtle', 'frog']
      }[biome] || ['pig', 'cow', 'sheep', 'chicken', 'rabbit', 'deer', 'horse', 'donkey', 'cat', 'dog', 'duck', 'goat', 'elephant', 'giraffe', 'lion'];
      spawnFish();
      trySpawn(list[Math.floor(Math.random() * list.length)], 14, 34, biome !== 'snow' && biome !== 'desert');
    }
    if (!peace && zom < 10 && dayLight < 0.4) trySpawn(['zombie', 'zombie', 'spider', 'skeleton'][Math.floor(Math.random() * 4)], 22, 40, false);
    ensureVillagers();
  }

  // ---------- Gökyüzü, güneş, ay ----------
  // [gece, gün, gün batımı]
  const ZEN = [[0.008, 0.012, 0.045], [0.24, 0.52, 0.92], [0.13, 0.17, 0.42]];
  const HOR = [[0.035, 0.05, 0.11], [0.68, 0.85, 1.0], [0.93, 0.55, 0.42]];

  function updateSky(dt) {
    const slow = (t) => t > 0.69 && t < 0.81;
    dayT += dt / DAY_LEN * (slow(dayT) ? 1 / 3 : 1);
    if (timeSync) {
      // herkes aynı saati görsün: yavaş dilim üç kat sürer
      const u = (Date.now() / 1000 / DAY_LEN) % 1.24;
      dayT = u < 0.69 ? u : (u < 1.05 ? 0.69 + (u - 0.69) / 3 : u - 0.24);
    }
    if (dayT >= 1) dayT -= 1;
    const a = dayT * Math.PI * 2 - Math.PI / 2;
    const sx = Math.cos(a), sy = Math.sin(a), sz = 0.22;
    const L = Math.hypot(sx, sy, sz);
    sunDir[0] = sx / L; sunDir[1] = sy / L; sunDir[2] = sz / L;
    dayLight = clamp((sunDir[1] + 0.08) * 5, 0, 1);
    const dusk = clamp(1 - Math.abs(sunDir[1] - 0.06) * 3, 0, 1);
    const overcast = precip !== 'none' ? 1 : (weather === 'fog' ? 0.6 : (weather === 'cloudy' ? 0.75 : 0));
    cloudAmt += (overcast - cloudAmt) * Math.min(1, dt * 0.5);
    const dim = 1 - cloudAmt * 0.4 - (weather === 'storm' ? 0.2 : 0);
    const f = flash;
    const blend = (set, i) => {
      let v = set[0][i] + (set[1][i] - set[0][i]) * dayLight;
      v += (set[2][i] - v) * dusk;
      const grey = (0.1 + 0.45 * dayLight) * cloudAmt * 0.7;   // kapalı havada gri
      v = v * (1 - cloudAmt * 0.7) + grey;
      return clamp(v * dim + f * 0.8, 0, 1);
    };
    const clear = 1 - cloudAmt;
    skyUni.zenith.value.setRGB(blend(ZEN, 0), blend(ZEN, 1), blend(ZEN, 2));
    skyUni.horizon.value.setRGB(blend(HOR, 0), blend(HOR, 1), blend(HOR, 2));
    skyUni.glow.value.setRGB(1.0, 0.42 + 0.2 * clamp(sunDir[1] * 4, 0, 1), 0.08);
    skyUni.sunCol.value.setRGB(1.0, 0.95 - 0.4 * dusk, 0.8 - 0.55 * dusk);
    skyUni.sunDir.value.set(sunDir[0], sunDir[1], sunDir[2]);
    skyUni.dusk.value = dusk * clear;
    skyUni.sunVis.value = clear * clamp((sunDir[1] + 0.08) * 10, 0, 1);
    skyDome.position.set(P.x, P.y + EYE, P.z);

    // sis rengi: güneşe bakınca ufkun sıcak tonuna kayar
    const look = lookDir();
    const face = Math.pow(clamp((look[0] * sunDir[0] + look[2] * sunDir[2]) * 0.5 + 0.5, 0, 1), 3) * dusk * clear;
    const hz = skyUni.horizon.value, gl = skyUni.glow.value;
    scene.fog.color.setRGB(hz.r + (gl.r - hz.r) * face * 0.7, hz.g + (gl.g - hz.g) * face * 0.7, hz.b + (gl.b - hz.b) * face * 0.7);
    scene.background.copy(scene.fog.color);

    ambient.intensity = 0.17 + 0.36 * dayLight + f * 0.8;
    const night = 1 - dayLight;
    ambient.color.setRGB(1 - 0.35 * night, 1 - 0.18 * dusk - 0.2 * night, 1 - 0.22 * dusk * dayLight);
    const real = settings.shader === 'gercekci';
    if (real) {
      ambient.intensity = 0.15 + 0.31 * dayLight + f * 0.8;
      ambient.color.r *= 1 - 0.14 * dayLight * (1 - dusk);
      ambient.color.g *= 1 - 0.05 * dayLight;
    }
    if (nightVision) { ambient.intensity = Math.max(ambient.intensity, 0.8); ambient.color.setRGB(1, 1, 1); }
    windU.uWind.value = weather === 'storm' ? 2.4 : (weather === 'rain' ? 1.5 : 1);
    windU.uTime.value = elapsed;
    matOpaque.emissive.setScalar(0.35 + 0.65 * (1 - dayLight));
    matWater.uniforms.uLight.value = dayLight;
    matWater.uniforms.uRain.value = precip === 'rain' ? precipAmt : 0;
    const isDay = sunDir[1] > 0;
    const ld = isDay ? sunDir : [-sunDir[0], -sunDir[1], -sunDir[2]];
    if (isDay) sun.color.setRGB(1.0, 0.93 - 0.36 * dusk, (real ? 0.76 : 0.84) - 0.54 * dusk);
    else sun.color.setHex(0x9fb8ff);
    sun.intensity = isDay ? (real ? 1.08 + 0.22 * dusk : 0.62) * (1 - cloudAmt * 0.5) : 0.26 * (1 - cloudAmt * 0.6);
    sunTarget.position.set(P.x, P.y, P.z);
    sun.position.set(P.x + ld[0] * 90, P.y + ld[1] * 90, P.z + ld[2] * 90);

    moonMesh.position.set(P.x - sunDir[0] * 180, P.y - sunDir[1] * 180, P.z - sunDir[2] * 180);
    moonMesh.visible = sunDir[1] < 0.1;
    starMat.opacity = clamp(-sunDir[1] * 2.5, 0, 0.95);
    stars.position.set(P.x, P.y, P.z);

    // bulut renkleri: gündüz beyaz, gün batımında turuncu-mor, gece koyu; yağmurda kurşuni
    const storm = weather === 'storm' ? 0.55 : (precip !== 'none' ? 0.75 : 1);
    const lit = skyUni.cLit.value, dark = skyUni.cDark.value;
    lit.setRGB(0.12 + 0.9 * dayLight, 0.14 + 0.88 * dayLight, 0.2 + 0.82 * dayLight);
    dark.setRGB(0.07 + 0.55 * dayLight, 0.08 + 0.6 * dayLight, 0.13 + 0.66 * dayLight);
    lit.r += (1.05 - lit.r) * dusk; lit.g += (0.62 - lit.g) * dusk; lit.b += (0.42 - lit.b) * dusk;
    dark.r += (0.5 - dark.r) * dusk; dark.g += (0.25 - dark.g) * dusk; dark.b += (0.42 - dark.b) * dusk;
    const nightDim = 1 - cloudAmt * 0.6 * (1 - dayLight);   // kapalı gecede bulutlar kararır
    lit.multiplyScalar(storm * (1 - cloudAmt * 0.18) * nightDim).addScalar(f * 0.6);
    dark.multiplyScalar(storm * (1 - cloudAmt * 0.25) * nightDim).addScalar(f * 0.4);
    skyUni.cover.value = 0.44 + cloudAmt * 0.46;
    skyUni.cTime.value = elapsed;
    const far = (settings.radius + 1) * CS * 0.95;
    scene.fog.far = far + (34 - far) * fogAmt;
    scene.fog.near = far * 0.45 + (3 - far * 0.45) * fogAmt;
    if (fogAmt > 0.01) {
      const grey = 0.12 + 0.6 * dayLight;
      scene.fog.color.lerp(fogGrey.setRGB(grey, grey * 1.02, grey * 1.06), fogAmt);
      scene.background.copy(scene.fog.color);
      skyUni.horizon.value.lerp(fogGrey, fogAmt);
      skyUni.zenith.value.lerp(fogGrey, fogAmt * 0.7);
    }
    const hell = inNether();
    skyDome.visible = !hell;
    if (hell) {
      moonMesh.visible = false; starMat.opacity = 0;
      scene.fog.color.setRGB(0.24, 0.045, 0.028);
      scene.background.copy(scene.fog.color);
      scene.fog.near = 10; scene.fog.far = Math.min(far, 68);
      ambient.intensity = nightVision ? 0.95 : 0.66; ambient.color.setRGB(1, 0.74, 0.64);
      sun.intensity = 0.18; sun.color.setRGB(1, 0.6, 0.4);
      matOpaque.emissive.setScalar(1);
    }
  }

  // ---------- Hava durumu ----------
  function strike() {
    const a = Math.random() * Math.PI * 2, dist = 25 + Math.random() * 60;
    let x = P.x + Math.cos(a) * dist, z = P.z + Math.sin(a) * dist;
    const ground = W.surfaceY(Math.floor(x), Math.floor(z)), pts = [];
    for (let y = 100; y > ground + 1; y -= 6) { pts.push(new THREE.Vector3(x, y, z)); x += (Math.random() - 0.5) * 6; z += (Math.random() - 0.5) * 6; }
    pts.push(new THREE.Vector3(x, ground + 1, z));
    bolt.geometry.setFromPoints(pts);
    KD.Audio.play('thunder', dist / 120);
  }

  function updateWeather(dt) {
    wTimer -= dt;
    if (timeSync) {
      // çok oyunculuda herkes aynı havayı görür
      const n = Math.sin(Math.floor(Date.now() / 120000) * 12.9898) * 43758.5453;
      const r = n - Math.floor(n);
      weather = r < 0.65 ? 'clear' : (r < 0.9 ? 'rain' : 'storm');
      wTimer = 60;
    }
    if (forced !== 'auto' && !timeSync) { weather = forced; wTimer = 30; }
    if (wTimer <= 0) {
      wTimer = 80 + Math.random() * 150;
      const r = Math.random();
      weather = r < 0.45 ? 'clear' : (r < 0.62 ? 'cloudy' : (r < 0.69 ? 'fog' : (r < 0.9 ? 'rain' : 'storm')));
    }
    if (inNether()) {
      precip = 'none'; precipAmt = 0; flash = 0; fogAmt = 0; cloudAmt = 0; wet = 0; pwet = 0; bolt.visible = false;
      return;
    }
    const ci = W.colInfo(Math.floor(P.x), Math.floor(P.z));
    const cold = ci.biome === 'snow';
    if (weather === 'rain' || weather === 'storm') precip = cold ? 'snow' : 'rain';
    else precip = weather === 'snow' ? 'snow' : 'none';
    fogAmt += ((weather === 'fog' ? 1 : 0) - fogAmt) * Math.min(1, dt * 0.6);
    const want = precip !== 'none' ? 1 : 0;
    precipAmt += (want - precipAmt) * Math.min(1, dt * 0.8);

    if (weather === 'storm') {
      lightT -= dt;
      if (lightT <= 0) { flash = 1; lightT = 4 + Math.random() * 8; strike(); }
    }
    flash = Math.max(0, flash - dt * 2.5);
    bolt.visible = flash > 0.55;
  }

  function updatePrecip(dt) {
    const showRain = precip === 'rain' && precipAmt > 0.05;
    const showSnow = precip === 'snow' && precipAmt > 0.05;
    rainMesh.visible = showRain;
    snowMesh.visible = showSnow;
    rainMat.opacity = 0.55 * precipAmt;
    snowMat.opacity = 0.9 * precipAmt;
    if (showRain) {
      for (let i = 0; i < rainBase.length / 3; i++) {
        let x = rainBase[i * 3], y = rainBase[i * 3 + 1] - 24 * dt, z = rainBase[i * 3 + 2];
        if (y < -8) { x = (Math.random() - 0.5) * 44; y = 30; z = (Math.random() - 0.5) * 44; }
        rainBase[i * 3] = x; rainBase[i * 3 + 1] = y; rainBase[i * 3 + 2] = z;
        const o = i * 6;
        rainArr[o] = P.x + x; rainArr[o + 1] = P.y + y; rainArr[o + 2] = P.z + z;
        rainArr[o + 3] = P.x + x - 0.12; rainArr[o + 4] = P.y + y + 0.9; rainArr[o + 5] = P.z + z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (showSnow) {
      for (let i = 0; i < snowBase.length / 3; i++) {
        let x = snowBase[i * 3] + Math.sin(elapsed * 1.3 + i) * 0.02, y = snowBase[i * 3 + 1] - 2.5 * dt, z = snowBase[i * 3 + 2];
        if (y < -8) { x = (Math.random() - 0.5) * 44; y = 30; z = (Math.random() - 0.5) * 44; }
        snowBase[i * 3] = x; snowBase[i * 3 + 1] = y; snowBase[i * 3 + 2] = z;
        snowArr[i * 3] = P.x + x; snowArr[i * 3 + 1] = P.y + y; snowArr[i * 3 + 2] = P.z + z;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
  }

  // ---------- Kamera ve el ----------
  let lastHandColor = null;
  let umbFP = null, umbTP = null;
  function makeUmbrella() {
    const g = new THREE.Group();
    const red = new THREE.MeshLambertMaterial({ color: 0xc62c3a, side: THREE.DoubleSide });
    const white = new THREE.MeshLambertMaterial({ color: 0xf4efe6, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.62, 5, 6, i * Math.PI / 4, Math.PI / 4, 0, Math.PI * 0.36), i % 2 ? white : red);
      c.position.y = 0.1;
      g.add(c);
    }
    const stick = new THREE.MeshLambertMaterial({ color: 0x5a4030 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 8), stick);
    rod.position.y = 0.25;
    const grip = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 8, 12, Math.PI), stick);
    grip.position.set(0.05, -0.23, 0); grip.rotation.z = Math.PI;
    g.add(rod, grip);
    return g;
  }
  function updateUmbrella() {
    if (!umbFP) {
      umbFP = makeUmbrella(); umbFP.position.set(0.34, 0.1, -0.75); umbFP.rotation.set(0.06, 0, 0.3); umbFP.scale.setScalar(0.72); camera.add(umbFP);
    }
    if (!umbTP && selfMesh) { umbTP = makeUmbrella(); umbTP.position.set(0.3, 1.45, -0.18); umbTP.rotation.z = 0.2; selfMesh.add(umbTP); }
    const sel = P.inv[P.sel], on = !!sel && sel.id === IT.UMBRELLA && !P.dead;
    umbFP.visible = on && view === 0;
    if (umbTP) umbTP.visible = on;
    if (on) { hand.visible = false; if (umbTP && view !== 0) selfMesh.userData.arms[1].j.rotation.x = 1.0; }
  }

  function updateView(dt) {
    const s = P.inv[P.sel];
    const hid = s ? s.id : -1;
    if (hid !== handId) {
      handId = hid;
      hand.geometry = s ? itemGeo(hid) : armGeo;
      hand.material = s ? itemMat(hid) : handMat;
      hand.rotation.y = s ? 0.7 : 0.28;
      hand.rotation.z = s ? 0 : -0.5;
      hand.scale.setScalar(s && W.isBlockItem(hid) ? 0.7 : 1);
    }
    swing = Math.max(0, swing - dt * 4);
    hand.rotation.x = (s ? 0 : 0.22) - swing * 1.1;
    const moving = Math.hypot(P.vx, P.vz) > 0.5 && P.onGround;
    const bob = moving ? Math.sin(elapsed * 9) * 0.035 : 0;
    updateCamera(dt, bob);
    updateUmbrella();
    updateGlare(dt);
    if (KD.UI && KD.UI.setUnder) KD.UI.setUnder(headInWater(), W.blockAt(Math.floor(P.x), Math.floor(P.y + EYE), Math.floor(P.z)) === BL.LAVA);
  }

  let glareEl, glareAmt = 0;
  const glareV = new THREE.Vector3();
  function updateGlare(dt) {
    if (!glareEl) {
      glareEl = document.createElement('div');
      glareEl.id = 'glare';
      glareEl.innerHTML = '<i class="wash"></i><i class="core"></i><i class="f1"></i><i class="f2"></i><i class="f3"></i>';
      renderer.domElement.insertAdjacentElement('afterend', glareEl);
    }
    const look = lookDir();
    const d = look[0] * sunDir[0] + look[1] * sunDir[1] + look[2] * sunDir[2];
    let want = 0;
    if (settings.shader !== 'klasik' && !inNether() && precip === 'none' && cloudAmt < 0.7 && fogAmt < 0.3 && sunDir[1] > -0.02 && d > 0.45 && !headInWater() &&
        !W.raycast(P.x, P.y + EYE, P.z, sunDir[0], sunDir[1], sunDir[2], 40)) want = Math.pow((d - 0.45) / 0.55, 2) * (1 - cloudAmt);
    glareAmt += (want - glareAmt) * Math.min(1, dt * 7);
    glareEl.style.display = glareAmt > 0.01 ? 'block' : 'none';
    if (glareAmt <= 0.01) return;
    camera.updateMatrixWorld();
    glareV.set(camera.position.x + sunDir[0] * 100, camera.position.y + sunDir[1] * 100, camera.position.z + sunDir[2] * 100).project(camera);
    const x = (glareV.x + 1) * 50, y = (1 - glareV.y) * 50;
    const k = glareAmt * (settings.shader === 'gercekci' ? 1 : 0.7);
    const low = clamp(1 - sunDir[1] * 2.2, 0, 1);       // ufka yakınken turuncu
    glareEl.style.setProperty('--c', '255,' + Math.round(236 - 84 * low) + ',' + Math.round(196 - 130 * low));
    glareEl.style.opacity = Math.min(1, k * 1.25).toFixed(3);
    const pos = [null, [x, y], [x + (50 - x) * 0.7, y + (50 - y) * 0.7], [x + (50 - x) * 1.35, y + (50 - y) * 1.35], [x + (50 - x) * 1.8, y + (50 - y) * 1.8]];
    for (let i = 1; i < 5; i++) { const el = glareEl.children[i]; el.style.left = pos[i][0] + '%'; el.style.top = pos[i][1] + '%'; }
    glareEl.children[0].style.background = 'radial-gradient(circle at ' + x + '% ' + y + '%, rgba(var(--c),.75), rgba(var(--c),.3) 35%, rgba(var(--c),.08) 75%)';
  }

  // view: 0 birinci kişi, 1 arkadan, 2 önden
  function updateCamera(dt, bob) {
    const ey = P.y + EYE;
    if (!selfMesh) { selfMesh = KD.Models.make('player', selfMats); scene.add(selfMesh); }
    selfMesh.visible = view !== 0 && !P.dead;
    hand.visible = view === 0;
    if (view === 0) {
      camera.position.set(P.x, ey + bob, P.z);
      camera.rotation.set(P.pitch, P.yaw, 0);
      return;
    }
    const sp = Math.hypot(P.vx, P.vz);
    walkPhase += dt * (3 + sp * 2.2);
    const sit = !!(KD.Extras && KD.Extras.riding());
    selfMesh.userData.sit = sit;
    const bk = sit ? 0.25 : 0;
    selfMesh.position.set(P.x + Math.sin(P.yaw) * bk, P.y - (sit ? 0.2 : 0), P.z + Math.cos(P.yaw) * bk);
    selfMesh.rotation.y = P.yaw;
    KD.Models.animate(selfMesh, walkPhase, sp > 0.3 ? 1 : 0, elapsed);
    selfMesh.userData.head.rotation.x = clamp(P.pitch, -0.8, 0.8);
    if (swing > 0) selfMesh.userData.arms[1].j.rotation.x = swing * 1.6;
    const dir = lookDir(), back = view === 1 ? -1 : 1;
    // duvarın içine girmeyecek kadar uzaklaş
    let dist = 0.4;
    for (let t = 0.4; t <= 4; t += 0.2) {
      const id = W.blockAt(Math.floor(P.x + dir[0] * back * t), Math.floor(ey + dir[1] * back * t), Math.floor(P.z + dir[2] * back * t));
      if (isSolid(id)) break;
      dist = t;
    }
    if (dist < 1) selfMesh.visible = false;   // yer yoksa kendi kafamızın içini gösterme
    camera.position.set(P.x + dir[0] * back * dist, ey + dir[1] * back * dist, P.z + dir[2] * back * dist);
    if (view === 1) camera.rotation.set(P.pitch, P.yaw, 0);
    else camera.rotation.set(-P.pitch, P.yaw + Math.PI, 0);
  }
  function isSolid(id) { return id !== BL.AIR && id !== BL.WATER; }
  function cycleView() {
    view = (view + 1) % 3;
    return ['İçeriden bakış', 'Arkadan bakış', 'Önden bakış'][view];
  }

  // ---------- Komutların kullandığı işlemler ----------
  function resetPowers() { P.speedK = 1; P.jumpK = 1; P.god = false; peace = false; nightVision = false; }
  function teleport(x, y, z) {
    P.x = x; P.z = z;
    updateChunks(999, 999);
    P.y = typeof y === 'number' ? y : W.surfaceY(Math.floor(x), Math.floor(z)) + 1.05;
    for (let i = 0; i < W.H && collides(P.x, P.y, P.z, P.w, P.h); i++) P.y = Math.floor(P.y) + 1.01;
    P.vx = P.vy = P.vz = 0; P.peak = P.y;
  }
  function removeMobs(kind) {
    let n = 0;
    for (let i = mobs.length - 1; i >= 0; i--) {
      const k = mobs[i].d.kind;
      if (kind === 'hostile' ? k === 'hostile' : (k !== 'hostile' && k !== 'village')) { removeMob(i); n++; }
    }
    return n;
  }

  // ---------- Dünya başlatma / kaydetme ----------
  function clearWorldObjects() {
    for (let i = mobs.length - 1; i >= 0; i--) removeMob(i);
    for (const it of drops) scene.remove(it.mesh);
    drops.length = 0;
    while (parts.length) dropPart(0);
    flows.clear(); flowFrom.clear(); flowing.clear();
    for (const ch of W.chunks.values()) freeMeshes(ch);
    spawnedV.clear();
    crackMesh.visible = false;
    targetBox.visible = false;
    if (KD.Extras) KD.Extras.clear();
    clearFireballs(); portalT = 0; portalCool = false;
    if (portalEl) portalEl.style.display = 'none';
  }

  function landRatio(x, z) {
    let ok = 0, n = 0;
    for (const r of [24, 56, 96]) for (let k = 0; k < 8; k++) {
      n++;
      if (W.colInfo(Math.round(x + Math.cos(k * Math.PI / 4) * r), Math.round(z + Math.sin(k * Math.PI / 4) * r)).h > SEA) ok++;
    }
    return ok / n;
  }
  function findSpawn() {
    // önce anakaradaki bir köyün hemen güneyi
    for (const v of W.villagesNear(0, 0, 520).sort((a, b) => Math.hypot(a.cx, a.cz) - Math.hypot(b.cx, b.cz))) {
      if (landRatio(v.cx, v.cz) >= 0.85) return { x: v.cx + 0.5, z: v.cz + 16.5 };
    }
    let best = { x: 0.5, z: 0.5 }, score = 0;
    for (let r = 0; r < 1600; r += 48) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + r * 0.07;
      const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
      const ci = W.colInfo(x, z);
      if (ci.h <= SEA + 2 || ci.biome === 'forest' || ci.village) continue;
      const l = landRatio(x, z);
      if (l >= 0.9) return { x: x + 0.5, z: z + 0.5 };
      if (l > score) { score = l; best = { x: x + 0.5, z: z + 0.5 }; }
    }
    return best;
  }

  function giveStartItems() {
    P.inv = new Array(36).fill(null);
    P.sel = 0;
    if (P.mode === 'creative') {
      [BL.GRASS, BL.DIRT, BL.STONE, BL.COBBLE, BL.PLANKS, BL.LOG, BL.GLASS, BL.OBSIDIAN, IT.LIGHTER].forEach((id, i) => { P.inv[i] = { id: id, n: W.stackOf(id) }; });
    }
  }

  // Dünyayı yükler. meta: {seed, mode}, saved: kaydedilmiş veri veya null.
  function startWorld(meta, saved) {
    menuStop();
    clearWorldObjects();
    meta2 = meta.gen >= 2;
    W.init(meta.seed, saved && saved.mods, { flat: meta.type === 'flat', gen: meta.gen });
    P.mode = meta.mode === 'creative' ? 'creative' : 'survival';
    P.fly = false;
    dayT = saved && typeof saved.time === 'number' ? saved.time : 0.25;
    weather = 'clear'; wTimer = 90; precipAmt = 0; cloudAmt = 0; pwet = 0; fogAmt = 0; forced = 'auto';
    const sp = findSpawn();
    spawn = { x: sp.x, y: 40, z: sp.z };
    P.x = sp.x; P.z = sp.z;
    updateChunks(999, 999);   // yüzey yüksekliği için önce arazi oluşsun
    P.y = W.surfaceY(Math.floor(sp.x), Math.floor(sp.z)) + 1.05;
    P.yaw = 0; P.pitch = 0;
    resetPowers();
    P.hp = 20; P.hunger = 20; P.exh = 0; P.air = 10; P.lvl = 0; P.xp = 0; P.dead = false;
    bedSpawn = (saved && saved.player && saved.player.bed) || null;
    if (KD.Extras) KD.Extras.load(saved && saved.extra);
    giveStartItems();
    if (saved && saved.player) {
      const pl = saved.player;
      if (typeof pl.x === 'number') { P.x = pl.x; P.y = pl.y; P.z = pl.z; }
      P.yaw = pl.yaw || 0; P.pitch = pl.pitch || 0;
      P.hp = typeof pl.hp === 'number' ? pl.hp : 20;
      P.hunger = typeof pl.hunger === 'number' ? pl.hunger : 20;
      P.lvl = pl.lvl || 0; P.xp = pl.xp || 0;
      if (Array.isArray(pl.inv)) P.inv = pl.inv.slice(0, 36).concat(new Array(Math.max(0, 36 - pl.inv.length)).fill(null));
      P.sel = pl.sel || 0;
      P.fly = false;
    }
    P.vx = P.vy = P.vz = 0;
    P.peak = P.y;
    handId = -999;
    mine.key = ''; mine.t = 0;
    updateChunks(999, 999);
    // yalnız bir bloğun içindeysek yukarı çık (mağara ya da ev içi kayıtları çatıya taşıma)
    for (let i = 0; i < W.H && collides(P.x, P.y, P.z, P.w, P.h); i++) P.y = Math.floor(P.y) + 1.01;
    running = true;
    paused = false;
    updateSky(0);
  }

  function stopWorld() {
    running = false;
    clearWorldObjects();
    W.chunks.clear();
  }

  function saveData() {
    return {
      player: { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch, hp: P.hp, hunger: P.hunger, lvl: P.lvl, xp: P.xp, inv: P.inv, sel: P.sel, bed: bedSpawn },
      time: dayT,
      extra: KD.Extras ? KD.Extras.save() : null,
      mods: W.serializeMods()
    };
  }

  // ---------- Ana döngü ----------
  function step(dt) {
    elapsed += dt;
    updateSky(dt);
    updateWeather(dt);
    let moving = false, sprinting = false;
    if (!P.dead) {
      const ln = updatePlayer(dt);
      moving = ln > 0.1;
      sprinting = IN.sprint && IN.mz > 0.5;
      updateSurvival(dt, moving, sprinting);
    }
    if (dt > 0.024) updateChunks(1, 1); else updateChunks(2, 2);
    updateSounds(dt, moving);
    updateGround(dt);
    updateTarget();
    updateFluids(dt);
    if (!P.dead && inLava(P)) { lavaT -= dt; if (lavaT <= 0) { lavaT = 0.5; hurtPlayer(4, 'lav'); } } else lavaT = 0;
    if (!P.dead) {
      updateMining(dt);
      if (IN.atkPress) doAttack();
      if (IN.usePress) doUse();
    } else {
      mine.key = ''; setCrack(0);
    }
    IN.atkPress = false;
    IN.usePress = false;
    updateMobs(dt);
    updateSpawns(dt);
    updatePortal(dt);
    updateFireballs(dt);
    if (KD.Extras) KD.Extras.update(dt);
    updateItems(dt);
    updateParts(dt);
    updatePrecip(dt);
    updateView(dt);
    if (KD.UI && KD.UI.hud) KD.UI.hud();
  }

  // Ana menü arkasında gerçek oyun dünyası: mavi gökyüzü, uçurum kenarında karakter ve köpeği
  let menuCast = [];
  function menuView() {
    // önünde su, ötesinde kara olan bir bakış noktası ara
    let best = null, score = -1;
    for (let r = 0; r < 500; r += 24) for (let k = 0; k < 8; k++) {
      const x = Math.round(Math.cos(k * 0.785 + r) * r), z = Math.round(Math.sin(k * 0.785 + r) * r);
      let water = 0, land = 0;
      for (const d of [14, 22, 30, 38]) if (W.colInfo(x, z - d).h < W.SEA) water++;
      for (const d of [52, 66, 80]) for (const o of [-24, 0, 24]) if (W.colInfo(x + o, z - d).h > W.SEA + 2) land++;
      const sc = water * 3 + land;
      if (sc > score) { score = sc; best = { x: x, z: z }; }
      if (sc >= 19) return best;
    }
    return best;
  }
  function menuStart() {
    if (running || menuMode || !renderer) return;
    clearWorldObjects();
    W.init('kupmenu', null, { flat: false, gen: 3 });
    const v = menuView();
    menuSpot = { x: v.x + 0.5, y: W.SEA + 17, z: v.z + 0.5 };
    P.x = menuSpot.x; P.z = menuSpot.z; P.y = menuSpot.y; P.dead = false; P.mode = 'creative';
    weather = 'clear'; precip = 'none'; precipAmt = 0; cloudAmt = 0; fogAmt = 0; wet = 0; flash = 0;
    dayT = 0.42;
    hand.visible = false; if (selfMesh) selfMesh.visible = false; if (umbFP) umbFP.visible = false;
    if (glareEl) glareEl.style.display = 'none';
    updateChunks(999, 999);
    buildMenuStage();
    menuMode = true;
  }
  function buildMenuStage() {
    for (const o of menuCast) scene.remove(o);
    menuCast = [];
    const aspect = window.innerWidth / window.innerHeight, tall = aspect < 1;
    const hw = 9 * Math.tan(37.5 * Math.PI / 180) * aspect;
    const bx = Math.floor(menuSpot.x), bz = Math.floor(menuSpot.z);
    const top = Math.floor(menuSpot.y) - (tall ? 7 : 4);          // karakterin ayak hizası
    const left = bx + Math.max(0, Math.floor(hw * (tall ? 0.05 : 0.4)));
    const list = [];
    for (let x = bx - 2; x <= bx + 24; x++) for (let z = bz - 12; z <= bz - 7; z++) {
      for (let y = top - 14; y < top + 6; y++) {
        const depth = top - 1 - y, edge = left + Math.floor(depth / 3) + ((z + y) & 1);
        const id = y >= top || x < edge ? null : depth === 0 ? BL.GRASS : depth < 3 ? BL.DIRT : BL.STONE;
        if (x >= left - 2) list.push([x, y, z, id === null ? BL.AIR : id]);
      }
    }
    W.setMany(list);
    const px = menuSpot.x + Math.max(1.3, hw * (tall ? 0.5 : 0.63));
    const hero = KD.Models.make('player', []);
    hero.position.set(px, top, menuSpot.z - 9);
    hero.rotation.y = 0.35;
    const arm = hero.userData.arms[1] && hero.userData.arms[1].j;
    if (arm) {
      const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2c }), iron = new THREE.MeshLambertMaterial({ color: 0xc9ced8 });
      const pick = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), wood);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.42), iron);
      head.position.y = 0.45;
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.16), iron), t2 = t1.clone();
      t1.position.set(0, 0.39, -0.26); t1.rotation.x = -0.55; t2.position.set(0, 0.39, 0.26); t2.rotation.x = 0.55;
      pick.add(stick, head, t1, t2);
      pick.position.set(0.05, -0.56, -0.12); pick.rotation.x = -0.9;
      arm.add(pick);
      arm.rotation.x = 0.35;
    }
    const dog = KD.Models.make('wolf', []);
    dog.position.set(px - 1.25, top, menuSpot.z - 9.3);
    dog.rotation.y = 0.9;
    for (const o of [hero, dog]) { scene.add(o); menuCast.push(o); }
    menuStage = aspect;
    updateChunks(999, 999);
  }
  let menuStage = 0;
  function menuStop() {
    if (!menuMode) return;
    menuMode = false;
    for (const o of menuCast) scene.remove(o);
    menuCast = [];
    clearWorldObjects();
    W.chunks.clear();
  }
  function menuStep(dt) {
    elapsed += dt;
    menuT += dt;
    updateSky(0);
    updateChunks(1, 2);
    if (Math.abs(window.innerWidth / window.innerHeight - menuStage) > 0.2) buildMenuStage();
    camera.position.set(menuSpot.x + Math.sin(menuT * 0.21) * 0.12, menuSpot.y + Math.sin(menuT * 0.33) * 0.08, menuSpot.z);
    camera.rotation.set(-0.06, Math.sin(menuT * 0.07) * 0.012, 0);
    skyDome.position.copy(camera.position);
    for (const o of menuCast) if (o.userData.head) o.userData.head.rotation.y = Math.sin(menuT * 0.5 + o.position.x) * 0.25;
  }

  let nextFrame = 0, frameNo = 0, lavaT = 0, lastRender = 0, fpsCount = 0, fpsTimer = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!renderer) return;
    if (settings.fps > 0) {
      const iv = 1000 / settings.fps;
      if (now < nextFrame - 2) return;
      nextFrame = Math.max(nextFrame + iv, now - iv * 0.5 + 2);
    }
    const dt = lastRender ? Math.min(0.05, (now - lastRender) / 1000) : 0.016;
    lastRender = now;
    if (running && !paused) step(dt);
    else if (running && timeSync) updateChunks(1, 1);   // menüdeyken de arkadaşların değişiklikleri görünsün
    else if (menuMode) menuStep(dt);
    if (running && KD.MP) KD.MP.tick(dt);
    frameNo++;
    if (shadowsOn && frameNo % 4 === 0) renderer.shadowMap.needsUpdate = true;
    if (frameNo % 3 === 0) renderReflection();
    // kamera açıkken eldeki eşya görüntüye girmez
    if (KD.afterRender) { hand.visible = false; if (umbFP) umbFP.visible = false; }
    renderer.render(scene, camera);
    if (KD.afterRender) KD.afterRender(renderer.domElement);
    // gerçekçi mod cihazı zorluyorsa kendiliğinden "güzel" moda geç
    if (running && !paused && settings.shader === 'gercekci') {
      slowT = dt > 0.048 ? slowT + dt : Math.max(0, slowT - dt);
      if (slowT > 8) {
        slowT = 0; settings.shader = 'guzel'; applySettings();
        if (KD.UI && KD.UI.shaderFellBack) KD.UI.shaderFellBack();
      }
    }
    fpsCount++; fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      const fps = Math.round(fpsCount / fpsTimer);
      fpsCount = 0; fpsTimer = 0;
      if (KD.UI && KD.UI.onFps) KD.UI.onFps(fps);
    }
  }

  KD.Game = {
    init: function (canvas) {
      init(canvas);
      requestAnimationFrame(frame);
    },
    api: {
      camera: function () { return camera; }, sunDir: function () { return skyUni.sunDir.value; }, sunVis: function () { return skyDome.visible ? skyUni.sunVis.value : 0; },
      snapshot: function () { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.82); },
      mobs: mobs, spawnMob: spawnMob, spawnItem: spawnItem, hitMob: hitMob, hurt: hurtPlayer, physics: physics, addXp: addXp,
      removeItems: removeItems, consumeSel: consumeSel, scene: function () { return scene; }, self: function () { return selfMesh; }
    },
    P: P, IN: IN, settings: settings, RECIPES: RECIPES, MOBS: MOBS,
    startWorld: startWorld, stopWorld: stopWorld, saveData: saveData,
    respawn: respawn, look: look, applySettings: applySettings, onResize: onResize,
    setPaused: function (v) { paused = !!v; },
    isRunning: function () { return running; },
    isPaused: function () { return paused; },
    lookDir: lookDir,
    craftState: craftState, craft: craft, countOf: countOf, nearBlock: nearBlock,
    addItem: addItem, consumeSel: consumeSel, dropSelected: dropSelected,
    selectSlot: selectSlot, giveCreative: giveCreative, eatSel: eatSel,
    breakTargetNow: function () { if (target && !targetMob) breakAt(target.x, target.y, target.z); },
    doUse: doUse, doAttack: doAttack,
    mineFrac: function () { return mine.need > 0 && mine.key ? Math.min(1, mine.t / mine.need) : 0; },
    xpNeed: xpNeed, pickTier: pickTier,
    getTarget: function () { return target; },
    getTargetMob: function () { return targetMob; },
    underwater: function () { return headInWater(); },
    dayLight: function () { return dayLight; },
    timeOfDay: function () { return dayT; },
    weatherName: function () { return inNether() ? 'nether' : precip === 'snow' ? 'snow' : (precip === 'rain' ? (weather === 'storm' ? 'storm' : 'rain') : (weather === 'cloudy' || weather === 'fog' ? weather : 'clear')); },
    setWeather: function (v) {
      forced = v;
      if (timeSync) return false;
      if (v === 'auto') { wTimer = 0.1; return true; }
      weather = v; wTimer = 30; lightT = 0.6;
      updateWeather(0);
      precipAmt = precip !== 'none' ? 1 : 0;
      cloudAmt = precip !== 'none' ? 1 : (v === 'fog' ? 0.6 : (v === 'cloudy' ? 0.75 : 0));
      fogAmt = v === 'fog' ? 1 : 0;
      if (v === 'clear') { wet = 0; pwet = 0; }
      updateSky(0);
      return true;
    },
    forcedWeather: function () { return forced; },
    setTime: function (v) { if (timeSync) return false; dayT = v; updateSky(0); return true; },
    menuStart: menuStart,
    wetness: function () { return pwet; },
    cycleView: cycleView,
    summon: summon, summonAny: summonAny, teleport: teleport, removeMobs: removeMobs, resetPowers: resetPowers,
    setMode: function (m) { P.mode = m === 'creative' ? 'creative' : 'survival'; P.fly = false; P.peak = P.y; if (P.mode === 'creative') { P.hp = 20; P.hunger = 20; P.air = 10; } },
    heal: function () { P.hp = 20; P.air = 10; },
    feed: function () { P.hunger = 20; P.exh = 0; },
    addLevels: function (n) { P.lvl += n; },
    toggleGod: function () { P.god = !P.god; return P.god; },
    togglePeace: function () { peace = !peace; return peace; },
    toggleNightVision: function () { nightVision = !nightVision; updateSky(0); return nightVision; },
    goSpawn: function () { const at = bedSpawn || spawn; teleport(at.x, bedSpawn ? at.y : null, at.z); },
    setSpawnHere: function () { if (inNether()) return false; spawn = { x: P.x, y: P.y, z: P.z }; bedSpawn = null; return true; },
    travel: travel, ignite: ignite, inNether: inNether,
    makePortal: function () {
      const x = Math.floor(P.x - Math.sin(P.yaw) * 4), z = Math.floor(P.z - Math.cos(P.yaw) * 4);
      buildPortal(x, clamp(Math.floor(P.y + 0.01), 2, H - 8), z, inNether() ? BL.NETHERRACK : BL.STONE);
    },
    mobList: function () { return Object.keys(MOBS).map(k => [k, MOBS[k].name]); },
    hasBed: function () { return !!bedSpawn; },
    toggleFly: function () {
      if (P.mode !== 'creative') return null;
      P.fly = !P.fly;
      P.vy = 0;
      if (P.fly) moveAxis(P, 'y', 0.5);
      return P.fly;
    },
    isCreative: function () { return P.mode === 'creative'; },
    scene: function () { return scene; },
    setTimeSync: function (v) { timeSync = !!v; },
    // sabah, öğle, gün batımı, gece arasında geçiş
    cycleTime: function () {
      const marks = [0.29, 0.5, 0.73, 0.0], names = ['Sabah', 'Öğle', 'Gün batımı', 'Gece'];
      let i = marks.findIndex(m => m > dayT + 0.005);
      if (i < 0) i = 3;
      dayT = marks[i];
      updateSky(0);
      return names[i];
    },
    hostileCount: function () { return mobs.filter(m => m.d.kind === 'hostile').length; }
  };
})(window.KD || (window.KD = {}));
