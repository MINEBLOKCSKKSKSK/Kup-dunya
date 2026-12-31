/* Küp Dünya — telefon oyunları ve ek uygulamalar */
(function (KD) {
  'use strict';
  const G = KD.Game, A = KD.Phone, el = A.el, button = A.button;
  const phone = () => document.getElementById('scr-phone');
  const rnd = (n) => Math.floor(Math.random() * n);
  const best = {
    get: (k) => { try { return +localStorage.getItem('kupdunya.best.' + k) || 0; } catch (e) { return 0; } },
    set: (k, v) => { try { localStorage.setItem('kupdunya.best.' + k, v); } catch (e) { /* yok say */ } }
  };
  // ekran kapanınca ya da uygulama değişince kendiliğinden duran zamanlayıcı
  function every(node, ms, fn) {
    const t = setInterval(() => {
      if (!node.isConnected) { clearInterval(t); return; }
      if (!phone().hidden) fn();
    }, ms);
  }
  const canvas = (w, h) => { const c = el('canvas', 'ph-game'); c.width = w; c.height = h; return c; };
  // kaydırma ya da dokunma
  function swipe(node, onDir, onTap) {
    let s = null;
    node.onpointerdown = (e) => { s = [e.clientX, e.clientY]; node.setPointerCapture(e.pointerId); };
    node.onpointerup = (e) => {
      if (!s) return;
      const dx = e.clientX - s[0], dy = e.clientY - s[1]; s = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) { if (onTap) onTap(e); return; }
      if (onDir) onDir(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    };
  }
  function dpad(onDir) {
    const p = el('div', 'ph-dpad');
    for (const [label, d, name] of [['▲', [0, -1], 'Yukarı'], ['◀', [-1, 0], 'Sol'], ['▼', [0, 1], 'Aşağı'], ['▶', [1, 0], 'Sağ']]) {
      const b = button(label, () => onDir(d)); b.setAttribute('aria-label', name); p.append(b);
    }
    return p;
  }

  A.add('Yılan', '§', '#3a9d23', (box) => {
    const N = 12, M = 14, S = 16, cv = canvas(N * S, M * S), g = cv.getContext('2d'), info = el('p');
    let snake, dir, next, food, over, started;
    const place = () => { do food = [rnd(N), rnd(M)]; while (snake.some(p => p[0] === food[0] && p[1] === food[1])); };
    const reset = () => { snake = [[5, 7], [4, 7], [3, 7]]; dir = [1, 0]; next = dir; over = false; started = false; place(); draw(); };
    const draw = () => {
      g.fillStyle = '#10240f'; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = '#ff5a4d'; g.fillRect(food[0] * S + 2, food[1] * S + 2, S - 4, S - 4);
      snake.forEach((p, i) => { g.fillStyle = i ? '#6fd84a' : '#c4ff9e'; g.fillRect(p[0] * S + 1, p[1] * S + 1, S - 2, S - 2); });
      info.textContent = (over ? 'Yandın! Yeniden için dokun · ' : !started ? 'Başlamak için dokun · ' : '') + 'Puan ' + (snake.length - 3) + ' · En iyi ' + best.get('yilan');
    };
    const turn = (d) => { if (d[0] !== -dir[0] || d[1] !== -dir[1]) next = d; started = true; };
    swipe(cv, turn, () => { if (over) reset(); else started = true; });
    every(cv, 190, () => {
      if (over || !started) return;
      dir = next;
      const h = [snake[0][0] + dir[0], snake[0][1] + dir[1]];
      if (h[0] < 0 || h[1] < 0 || h[0] >= N || h[1] >= M || snake.some(p => p[0] === h[0] && p[1] === h[1])) { over = true; best.set('yilan', Math.max(best.get('yilan'), snake.length - 3)); }
      else { snake.unshift(h); if (h[0] === food[0] && h[1] === food[1]) { KD.Audio.play('pop'); place(); } else snake.pop(); }
      draw();
    });
    box.append(info, cv, dpad(turn));
    reset();
  });

  A.add('2048', '▣', '#e08a2e', (box) => {
    const grid = el('div', 'ph-2048'), info = el('p');
    let c, score;
    const free = () => c.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    const spawn = () => { const f = free(); if (f.length) c[f[rnd(f.length)]] = Math.random() < 0.9 ? 2 : 4; };
    const line = (i, d) => [0, 1, 2, 3].map(k => d[0] ? i * 4 + (d[0] < 0 ? k : 3 - k) : (d[1] < 0 ? k : 3 - k) * 4 + i);
    const stuck = () => !free().length && c.every((v, i) => (i % 4 === 3 || c[i + 1] !== v) && (i > 11 || c[i + 4] !== v));
    const draw = () => {
      grid.replaceChildren(...c.map(v => { const t = el('div', '', v ? String(v) : ''); if (v) t.style.background = 'hsl(' + (48 - Math.log2(v) * 9 + 360) % 360 + ',75%,52%)'; return t; }));
      info.textContent = (stuck() ? 'Oyun bitti · ' : '') + 'Puan ' + score;
    };
    const move = (d) => {
      let moved = false;
      for (let i = 0; i < 4; i++) {
        const ids = line(i, d), vals = ids.map(k => c[k]).filter(Boolean), out = [];
        for (let k = 0; k < vals.length; k++) {
          if (vals[k] === vals[k + 1]) { out.push(vals[k] * 2); score += vals[k] * 2; k++; } else out.push(vals[k]);
        }
        ids.forEach((k, j) => { const v = out[j] || 0; if (c[k] !== v) moved = true; c[k] = v; });
      }
      if (moved) { spawn(); draw(); }
    };
    const reset = () => { c = new Array(16).fill(0); score = 0; spawn(); spawn(); draw(); };
    swipe(grid, move);
    box.append(info, grid, dpad(move), button('Yeni oyun', reset));
    reset();
  });

  A.add('XOX', '✕', '#4a63d8', (box) => {
    const grid = el('div', 'ph-xox'), info = el('p');
    const W3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    let c, done;
    const won = (p) => W3.some(l => l.every(i => c[i] === p));
    const finish = () => won('X') ? 'Kazandın!' : won('O') ? 'Telefon kazandı' : c.every(Boolean) ? 'Berabere' : '';
    const draw = () => {
      grid.replaceChildren(...c.map((v, i) => button(v, () => play(i))));
      info.textContent = finish() || 'Sıra sende (X)';
      done = !!finish();
    };
    const play = (i) => {
      if (done || c[i]) return;
      c[i] = 'X';
      if (!finish()) {
        const empty = c.map((v, k) => v ? -1 : k).filter(k => k >= 0);
        const win = (p) => empty.find(k => { c[k] = p; const r = won(p); c[k] = ''; return r; });
        // arada bir dalgınlık yapsın ki yenilebilsin
        let m = win('O');
        if (m === undefined && Math.random() < 0.75) m = win('X');
        if (m === undefined) m = !c[4] && Math.random() < 0.6 ? 4 : empty[rnd(empty.length)];
        c[m] = 'O';
      }
      draw();
    };
    const reset = () => { c = new Array(9).fill(''); done = false; draw(); };
    box.append(info, grid, button('Yeni oyun', reset, 'primary'));
    reset();
  });

  A.add('Hafıza', '❖', '#a0479e', (box) => {
    const icons = ['🐑', '🐄', '🐷', '🐔', '🐺', '🐟', '🍎', '💎'], grid = el('div', 'ph-memory'), info = el('p');
    let cards, open, moves, lock;
    const draw = () => {
      grid.replaceChildren(...cards.map((c, i) => button(c.done || open.includes(i) ? c.v : '?', () => flip(i), c.done ? 'done' : '')));
      info.textContent = cards.every(c => c.done) ? moves + ' hamlede bitirdin!' : 'Eşleri bul · Hamle ' + moves;
    };
    const flip = (i) => {
      if (lock || cards[i].done || open.includes(i)) return;
      open.push(i);
      if (open.length === 2) {
        moves++;
        const [a, b] = open;
        if (cards[a].v === cards[b].v) { cards[a].done = cards[b].done = true; open = []; KD.Audio.play('pop'); }
        else { lock = true; setTimeout(() => { lock = false; open = []; draw(); }, 800); }
      }
      draw();
    };
    const reset = () => {
      cards = icons.concat(icons).map(v => ({ v: v, done: false, r: Math.random() })).sort((a, b) => a.r - b.r);
      open = []; moves = 0; lock = false; draw();
    };
    box.append(info, grid, button('Yeni oyun', reset));
    reset();
  });

  A.add('Uçan Küp', '◆', '#1e9ec4', (box) => {
    const cv = canvas(180, 270), g = cv.getContext('2d');
    let y, v, pipes, score, state;
    const reset = () => { y = 120; v = 0; pipes = [[200, 90], [320, 140]]; score = 0; state = 'hazir'; draw(); };
    const draw = () => {
      g.fillStyle = '#86d0ff'; g.fillRect(0, 0, 180, 270);
      for (const [x, gap] of pipes) { g.fillStyle = '#3f9a3a'; g.fillRect(x, 0, 30, gap - 40); g.fillRect(x, gap + 40, 30, 270); }
      g.fillStyle = '#e8a13a'; g.fillRect(40, y, 16, 16); g.fillStyle = '#111'; g.fillRect(50, y + 4, 3, 3);
      g.fillStyle = '#10283a'; g.textAlign = 'center'; g.font = 'bold 22px system-ui'; g.fillText(score, 90, 30);
      g.font = 'bold 13px system-ui';
      if (state === 'hazir') g.fillText('Uçmak için dokun', 90, 210);
      if (state === 'bitti') g.fillText('Çarptın! Dokun · En iyi ' + best.get('kup'), 90, 210);
    };
    cv.onpointerdown = () => { if (state === 'bitti') reset(); else { state = 'oyun'; v = -4.6; } };
    every(cv, 33, () => {
      if (state !== 'oyun') return;
      v += 0.42; y += v;
      for (const p of pipes) {
        p[0] -= 2.4;
        if (p[0] < -30) { p[0] += 240; p[1] = 70 + rnd(130); }
        if (p[0] + 30 < 40 && p[0] + 30 >= 37.6) { score++; KD.Audio.play('pop'); }
        if (p[0] < 56 && p[0] + 30 > 40 && (y < p[1] - 40 || y + 16 > p[1] + 40)) state = 'bitti';
      }
      if (y > 254 || y < -10) state = 'bitti';
      if (state === 'bitti') best.set('kup', Math.max(best.get('kup'), score));
      draw();
    });
    box.append(cv);
    reset();
  });

  A.add('Köstebek', '●', '#8a5a34', (box) => {
    const grid = el('div', 'ph-xox'), info = el('p');
    let at = -1, score = 0, left = 0;
    const holes = [...Array(9)].map((_, i) => {
      const b = button('', () => {});
      b.onpointerdown = () => { if (i === at && left > 0) { score++; at = -1; KD.Audio.play('pop'); draw(); } };
      grid.append(b); return b;
    });
    const draw = () => {
      holes.forEach((b, i) => { b.textContent = i === at ? '🐹' : ''; });
      info.textContent = left > 0 ? 'Puan ' + score + ' · Süre ' + Math.ceil(left) : 'Puan ' + score + ' · En iyi ' + best.get('kostebek');
    };
    every(grid, 750, () => {
      if (left <= 0) return;
      left -= 0.75;
      at = left > 0 ? (at + 1 + rnd(8) + 9) % 9 : -1;
      if (left <= 0) best.set('kostebek', Math.max(best.get('kostebek'), score));
      draw();
    });
    box.append(info, grid, button('Başla (30 saniye)', () => { score = 0; left = 30; at = rnd(9); draw(); }, 'primary'));
    draw();
  });

  A.add('Çizim', '✐', '#cf4f4f', (box) => {
    const cv = canvas(200, 260), g = cv.getContext('2d');
    let color = '#111111', last = null;
    const clear = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 260); };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 200 / r.width, (e.clientY - r.top) * 260 / r.height]; };
    cv.onpointerdown = (e) => { last = pos(e); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => {
      if (!last) return;
      const p = pos(e);
      g.strokeStyle = color; g.lineWidth = color === '#ffffff' ? 18 : 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke(); last = p;
    };
    cv.onpointerup = cv.onpointercancel = () => { last = null; };
    const row = el('div', 'ph-colors');
    for (const [c, name] of [['#111111', 'Siyah'], ['#e5322d', 'Kırmızı'], ['#2d7dd2', 'Mavi'], ['#2f9e55', 'Yeşil'], ['#f2b90f', 'Sarı'], ['#ffffff', 'Silgi']]) {
      const b = button('', () => { color = c; }); b.style.background = c; b.setAttribute('aria-label', name); b.title = name; row.append(b);
    }
    clear();
    box.append(cv, row, button('Temizle', clear));
  });

  A.add('Kronometre', '◷', '#6b7686', (box) => {
    const out = el('output', 'ph-calc', '00:00.0');
    let from = 0, sum = 0;
    const show = () => { const t = sum + (from ? performance.now() - from : 0); out.textContent = String(Math.floor(t / 60000)).padStart(2, '0') + ':' + (t % 60000 / 1000).toFixed(1).padStart(4, '0'); };
    const go = button('Başlat', () => {
      if (from) { sum += performance.now() - from; from = 0; } else from = performance.now();
      go.textContent = from ? 'Durdur' : 'Devam'; show();
    }, 'primary');
    every(out, 100, show);
    box.append(out, go, button('Sıfırla', () => { from = 0; sum = 0; go.textContent = 'Başlat'; show(); }));
  });

  A.add('Zar', '⚄', '#c0392b', (box) => {
    const face = el('div', 'ph-dice', '🎲'), info = el('p', '', 'Zar at ya da yazı tura');
    box.append(face, info,
      button('Zar at', () => { const n = rnd(6); face.textContent = '⚀⚁⚂⚃⚄⚅'[n]; info.textContent = n + 1 + ' geldi'; KD.Audio.play('pop'); }, 'primary'),
      button('Yazı tura', () => { const y = rnd(2); face.textContent = y ? '🪙' : '👑'; info.textContent = y ? 'Yazı' : 'Tura'; KD.Audio.play('pop'); }));
  });

  A.add('Mayın Tarlası', '✹', '#4b5563', (box) => {
    const N = 8, MINES = 10, grid = el('div', 'ph-mines'), info = el('p');
    let cells, over, flag = false, started;
    const near = (i) => { const r = [], x = i % N, y = i / N | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && x + a >= 0 && x + a < N && y + b >= 0 && y + b < N) r.push(i + a + b * N); return r; };
    const draw = () => {
      grid.replaceChildren(...cells.map((c, i) => button(c.open ? (c.mine ? '✹' : c.n || '') : c.flag ? '⚑' : '', () => tap(i), c.open ? 'open' : '')));
      info.textContent = over || 'Mayın: ' + (MINES - cells.filter(c => c.flag).length);
    };
    const reveal = (i) => { const c = cells[i]; if (c.open || c.flag) return; c.open = true; if (!c.mine && !c.n) near(i).forEach(reveal); };
    const tap = (i) => {
      if (over || cells[i].open) return;
      if (flag) { cells[i].flag = !cells[i].flag; draw(); return; }
      if (cells[i].flag) return;
      if (!started) {   // ilk tıklama asla mayın olmaz
        started = true;
        const safe = [i, ...near(i)];
        for (let m = 0; m < MINES;) { const k = rnd(N * N); if (!cells[k].mine && !safe.includes(k)) { cells[k].mine = true; m++; } }
        cells.forEach((c, k) => { c.n = near(k).filter(j => cells[j].mine).length; });
      }
      reveal(i);
      if (cells[i].mine) { over = 'Mayına bastın!'; cells.forEach(c => { if (c.mine) c.open = true; }); }
      else if (cells.filter(c => c.open).length === N * N - MINES) { over = 'Kazandın!'; KD.Audio.play('level'); }
      draw();
    };
    const reset = () => { cells = [...Array(N * N)].map(() => ({ mine: false, open: false, flag: false, n: 0 })); over = ''; started = false; draw(); };
    const mode = button('⚑ Bayrak: kapalı', () => { flag = !flag; mode.textContent = '⚑ Bayrak: ' + (flag ? 'açık' : 'kapalı'); });
    box.append(info, grid, mode, button('Yeni oyun', reset));
    reset();
  }, true);

  // bilgisayar bloğuna dokununca masaüstü açılır
  const E = KD.Extras, baseUse = E.use;
  E.use = function (target, targetMob) {
    if (target && !targetMob && target.id === 109 && !G.IN.sneak) { KD.UI.openComputer(); KD.Audio.play('pop'); return true; }
    return baseUse(target, targetMob);
  };
  G.RECIPES.push({ name: 'Bilgisayar', out: [109, 1], inp: [[KD.World.IT.IRON_INGOT, 3], [KD.World.BL.GLASS, 1]], table: true });

  A.add('Hava', '☀', '#3b9fe0', (box) => {
    const info = el('p'), row = el('div', 'ph-grid2');
    const names = { clear: 'Açık', cloudy: 'Bulutlu', fog: 'Sisli', rain: 'Yağmurlu', storm: 'Fırtınalı', snow: 'Karlı', nether: 'Nether' };
    const show = () => { info.textContent = 'Şu an: ' + names[G.weatherName()]; };
    for (const [label, v] of [['Açık', 'clear'], ['Bulutlu', 'cloudy'], ['Yağmur', 'rain'], ['Fırtına', 'storm'], ['Kar', 'snow'], ['Sis', 'fog'], ['Otomatik', 'auto']])
      row.append(button(label, () => { if (!G.setWeather(v)) KD.UI.flashMsg('Çok oyunculuda hava herkes için ortaktır'); show(); }));
    every(info, 1000, show);
    show();
    box.append(info, row);
  });
})(window.KD || (window.KD = {}));
