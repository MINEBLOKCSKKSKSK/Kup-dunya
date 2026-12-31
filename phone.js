/* Küp Dünya — oyun içi telefon */
(function (KD) {
  'use strict';
  const G = KD.Game, W = KD.World, P = G.P;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const button = (label, fn, cls) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
  const photos = [];
  let torch = null, clockT = 0;

  const APPS = [['Shorts', '▶', '#e5322d'], ['Kamera', '◉', '#555c66'], ['Galeri', '▦', '#8e5bd6'], ['Harita', '⌖', '#2f9e55'],
    ['Fener', '✦', '#d99a12'], ['Müzik', '♫', '#d6457a'], ['Hesap', '±', '#2d7dd2'], ['Notlar', '✎', '#b9812f']];

  function body() { return $('ph-body'); }
  let pc = false;
  function title(t) { $('ph-title').textContent = t; $('ph-home').hidden = t === 'Telefon' || t === 'Bilgisayar'; }
  function setPC(v) {
    pc = v;
    $('scr-phone').classList.toggle('pc', v);
    $('ph-home').textContent = v ? 'Masaüstü' : 'Ana ekran';
  }
  function home() {
    title(pc ? 'Bilgisayar' : 'Telefon');
    const grid = el('div', 'ph-apps');
    for (const [name, icon, color, only] of APPS) {
      if (only && !pc) continue;
      const b = button('', () => open(name), 'ph-app');
      const i = el('i', '', icon); i.style.background = color;
      b.append(i, el('span', '', name));
      grid.append(b);
    }
    body().replaceChildren(grid);
  }
  function open(name) {
    title(name);
    const box = el('div', 'ph-page');
    body().replaceChildren(box);
    PAGES[name](box);
  }

  function torchSet(on) {
    const scene = G.api.scene();
    if (on && !torch) { torch = new THREE.PointLight(0xfff0cc, 1.6, 18, 1.4); scene.add(torch); }
    if (!on && torch) { scene.remove(torch); torch = null; }
  }

  function drawMap(cv) {
    const g = cv.getContext('2d'), R = 48, s = cv.width / (R * 2), B = W.BL;
    g.fillStyle = '#10151c'; g.fillRect(0, 0, cv.width, cv.height);
    const color = (id) => id === B.GRASS ? [86, 150, 62] : id === B.WATER ? [52, 110, 200] : id === B.SAND ? [216, 198, 140] : id === B.SNOW ? [236, 242, 248]
      : id === B.LEAVES ? [40, 100, 40] : id === B.LAVA ? [240, 110, 20] : (id === B.PLANKS || id === B.LOG || id === B.DARKWOOD) ? [150, 105, 60] : [135, 135, 140];
    for (let i = -R; i < R; i++) for (let k = -R; k < R; k++) {
      const x = Math.floor(P.x) + i, z = Math.floor(P.z) + k;
      if (!W.chunks.has(Math.floor(x / W.CS) + ',' + Math.floor(z / W.CS))) continue;
      const y = W.surfaceY(x, z), c = color(W.blockAt(x, y, z)), f = Math.max(0.65, Math.min(1.25, 1 + (y - W.SEA) * 0.012));
      g.fillStyle = 'rgb(' + c.map(v => Math.min(255, v * f) | 0).join(',') + ')';
      g.fillRect((i + R) * s, (k + R) * s, s + 0.5, s + 0.5);
    }
    g.save(); g.translate(cv.width / 2, cv.height / 2); g.rotate(-P.yaw);
    g.fillStyle = '#ff3b30'; g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  const PAGES = {
    Shorts: (box) => {
      box.append(el('p', '', 'YouTube videoları oyunun içinde oynatılamıyor. Aşağıdaki düğme gerçek YouTube Shorts’u yeni sekmede açar; bitince bu sekmeye dön.'));
      const a = el('a', 'ph-link', 'YouTube Shorts’u aç');
      a.href = 'https://www.youtube.com/shorts'; a.target = '_blank'; a.rel = 'noopener';
      box.append(a, el('p', 'muted', 'Açılmazsa adresi tarayıcına yaz:'), el('p', 'ph-url', 'youtube.com/shorts'));
    },
    Kamera: (box) => {
      // canlı vizör: oyunun her karesi ekrana aktarılır
      const wide = innerHeight < 500;
      const cv = el('canvas', 'ph-game'); cv.width = wide ? 400 : 300; cv.height = wide ? 300 : 400;
      cv.setAttribute('aria-label', 'Canlı kamera görüntüsü');
      const g = cv.getContext('2d');
      const paint = (src) => {
        if (!cv.isConnected || $('scr-phone').hidden) { KD.afterRender = null; return; }
        // ekranın ortasını vizör oranında kırp
        const k = Math.min(src.width / cv.width, src.height / cv.height), w = cv.width * k, h = cv.height * k;
        g.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, cv.width, cv.height);
      };
      KD.afterRender = paint;
      // vizörde parmağını sürükle: kamera döner
      let last = null;
      cv.onpointerdown = (e) => { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => { if (!last) return; G.look((e.clientX - last[0]) * 1.6, (e.clientY - last[1]) * 1.6); last = [e.clientX, e.clientY]; };
      cv.onpointerup = cv.onpointercancel = () => { last = null; };
      const shoot = () => {
        photos.unshift(cv.toDataURL('image/jpeg', 0.85)); if (photos.length > 12) photos.pop();
        cv.classList.add('flash'); setTimeout(() => cv.classList.remove('flash'), 140);
        KD.Audio.play('pop');
      };
      box.append(cv, button('Fotoğraf çek', shoot, 'primary'), el('p', 'muted', 'Görüntüyü sürükleyerek çevir. Fotoğraflar Galeri’de durur.'));
    },
    Galeri: (box) => {
      if (!photos.length) { box.append(el('p', '', 'Henüz fotoğraf yok. Kamera uygulamasından çek.')); return; }
      const grid = el('div', 'ph-gallery');
      for (const src of photos) {
        const img = el('img'); img.src = src; img.alt = 'Fotoğraf';
        img.onclick = () => img.classList.toggle('big');
        grid.append(img);
      }
      box.append(grid);
    },
    Harita: (box) => {
      const cv = el('canvas', 'ph-map'); cv.width = cv.height = 384;
      drawMap(cv);
      box.append(cv, el('p', 'muted', 'Konum: X ' + Math.floor(P.x) + ' · Z ' + Math.floor(P.z) + ' · Ok senin baktığın yön'));
    },
    Fener: (box) => {
      const b = button('', () => { torchSet(!torch); b.textContent = torch ? 'Feneri kapat' : 'Feneri aç'; }, 'primary');
      b.textContent = torch ? 'Feneri kapat' : 'Feneri aç';
      box.append(el('p', '', 'Gece ya da mağarada çevreni aydınlatır. Telefonu kapatsan da açık kalır.'), b);
    },
    Müzik: (box) => {
      box.append(el('p', '', 'Sakin bir piyano parçası çalar. Ses düzeyi Ayarlar’da.'),
        button('Yeni parça çal', () => { KD.Audio.playMusic(); KD.UI.flashMsg('Müzik başlıyor'); }, 'primary'),
        button('Müziği durdur', () => KD.Audio.stopMusic()));
    },
    Hesap: (box) => {
      const out = el('output', 'ph-calc', '0'), pad = el('div', 'ph-keys');
      let cur = '0', acc = null, op = null, fresh = true;
      const calc = (a, b) => op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b === 0 ? NaN : a / b;
      for (const k of ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', 'C', '0', '=', '+']) pad.append(button(k, () => {
        if (k >= '0' && k <= '9') { cur = fresh || cur === '0' ? k : (cur + k).slice(0, 12); fresh = false; }
        else if (k === 'C') { cur = '0'; acc = op = null; fresh = true; }
        else {
          if (op && !fresh) cur = String(+calc(acc, +cur).toFixed(6));
          acc = +cur; op = k === '=' ? null : k; fresh = true;
        }
        out.textContent = cur === 'NaN' ? 'Tanımsız' : cur;
      }));
      box.append(out, pad);
    },
    Notlar: (box) => {
      const t = el('textarea', 'ph-note'); t.id = 'ph-note'; t.maxLength = 2000; t.placeholder = 'Notunu yaz…';
      try { t.value = localStorage.getItem('kupdunya.note') || ''; } catch (e) { /* yok say */ }
      t.oninput = () => { try { localStorage.setItem('kupdunya.note', t.value); } catch (e) { /* yok say */ } };
      box.append(t);
    }
  };

  // fener oyuncuyu izler, telefonun saati oyunun saatidir
  const E = KD.Extras, baseUpdate = E.update, baseClear = E.clear;
  E.update = function (dt) {
    baseUpdate(dt);
    if (torch) torch.position.set(P.x, P.y + 1.8, P.z);
    if ((clockT -= dt) <= 0) {
      clockT = 1;
      const m = Math.floor(G.timeOfDay() * 1440);
      $('ph-clock').textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    }
  };
  E.clear = function () { baseClear(); torchSet(false); photos.length = 0; };

  $('ph-home').onclick = home;
  // telefon açıkken düğmeler odakta kalmasın (boşluk tuşu yeniden basmasın)
  $('scr-phone').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) b.blur(); });
  function add(name, icon, color, page, only) { APPS.push([name, icon, color, only]); PAGES[name] = page; }
  KD.Phone = { setPC: setPC, home: home, open: open, photos: photos, add: add, el: el, button: button };
})(window.KD || (window.KD = {}));
