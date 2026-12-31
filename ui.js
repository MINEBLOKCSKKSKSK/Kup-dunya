/* Küp Dünya — arayüz: menüler, envanter, üretim, ayarlar, kayıt ve girdi (klavye, fare, dokunmatik) */
(function (KD) {
  'use strict';

  const G = KD.Game, W = KD.World, P = G.P, IN = G.IN;
  const $ = (id) => document.getElementById(id);
  const SCREENS = ['scr-main', 'scr-worlds', 'scr-new', 'scr-settings', 'scr-pause', 'scr-time', 'scr-inv', 'scr-craft', 'scr-death', 'scr-loading', 'scr-multi', 'scr-players', 'scr-chest'];
  const OVERLAYS = ['scr-pause', 'scr-inv', 'scr-craft', 'scr-death', 'scr-settings', 'scr-players', 'scr-chest'];
  const WORLDS_KEY = 'kupdunya.worlds', SET_KEY = 'kupdunya.settings';
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

  let currentMeta = null, settingsFrom = 'scr-main', returnTo = 'play';
  let held = null, heldInf = false, lastSel = -1, lastPtr = 'mouse', lastHudT = 0;
  let mouseAtk = false, lastSpace = 0, exitLockKeep = false;
  const KEYS = {};
  const touch = { mx: 0, mz: 0, jump: false, atk: false, sprint: false };
  const slotEls = [];

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* depolama yoksa sessizce geç */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* yok say */ } }
  function loadWorlds() { try { return JSON.parse(lsGet(WORLDS_KEY) || '[]'); } catch (e) { return []; } }
  function saveWorlds(list) { lsSet(WORLDS_KEY, JSON.stringify(list)); }
  function dataKey(id) { return 'kupdunya.w.' + id; }
  function loadData(id) { try { return JSON.parse(lsGet(dataKey(id)) || 'null'); } catch (e) { return null; } }
  function btn(text, cls, fn) {
    const b = document.createElement('button');
    b.textContent = text;
    if (cls) b.className = cls;
    if (fn) b.onclick = fn;
    return b;
  }

  function show(id) {
    closePhone();
    for (const s of SCREENS) $(s).hidden = (s !== id);
    if (id === 'scr-main' && G.menuStart) G.menuStart();
  }
  const TIMES = [['Gün Doğumu', 0.262], ['Sabah', 0.32], ['Gündüz', 0.5], ['Akşam', 0.67], ['Gün Batımı', 0.735], ['Gece', 0.0]];
  const SKIES = [['Otomatik', 'auto'], ['Temiz Hava', 'clear'], ['Kapalı', 'cloudy'], ['Yağmur', 'rain'], ['Yıldırımlı Fırtına', 'storm'], ['Kar', 'snow'], ['Sis', 'fog']];
  function buildChips() {
    for (const box of document.querySelectorAll('[data-chips]')) {
      box.innerHTML = '';
      const time = box.dataset.chips === 'time';
      for (const [name, v] of time ? TIMES : SKIES) {
        const b = btn(name, 'chip' + (!time && G.forcedWeather() === v ? ' on' : ''), () => {
          const ok = time ? G.setTime(v) : G.setWeather(v);
          flashMsg(ok ? name : 'Çok oyunculuda saat ve hava herkes için ortaktır');
          buildChips();
        });
        box.append(b);
      }
    }
  }
  function shaderFellBack() {
    $('st-shader').value = 'guzel';
    flashMsg('Cihaz zorlandığı için Güzel moda geçildi');
    saveSettings();
  }
  function hideAll() { closePhone(); for (const s of SCREENS) $(s).hidden = true; }
  function overlayOpen() { return OVERLAYS.some(s => !$(s).hidden); }
  function modalOpen() { return !$('modal').hidden; }
  function playing() { return G.isRunning() && !overlayOpen() && !modalOpen(); }

  function modal(title, text) {
    $('modal-title').textContent = title;
    $('modal-text').textContent = text;
    $('modal').hidden = false;
  }
  function closeModal() { $('modal').hidden = true; }

  function flash(elId, text, ms) {
    const el = $(elId);
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), ms);
  }
  function flashMsg(text) { flash('msg', text, 1800); }

  function requestLock() {
    if (isTouch) return;
    try {
      const p = $('game').requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* kilit yoksa klavye ile devam */ }
  }
  function exitLock() { try { document.exitPointerLock(); } catch (e) { /* yok say */ } }

  // ---------- Ayarlar ----------
  function loadSettings() { try { Object.assign(G.settings, JSON.parse(lsGet(SET_KEY) || '{}')); } catch (e) { /* varsayılanlar */ }
    // eski kayıtlı ayarlar bir kez yeni görünüme geçsin
    if (G.settings.v !== 10) { G.settings.v = 10; G.settings.shader = isTouch ? 'guzel' : 'gercekci'; }
  }
  function saveSettings() { lsSet(SET_KEY, JSON.stringify(G.settings)); }
  function fillSettings() {
    const s = G.settings;
    $('st-quality').value = s.quality;
    $('st-shader').value = s.shader || 'gercekci';
    buildChips();
    $('st-radius').value = s.radius;
    $('st-radius-v').textContent = s.radius;
    $('st-fps').value = String(s.fps);
    $('st-fpsshow').checked = !!s.showFps;
    const vol = typeof s.volume === 'number' ? s.volume : 0.7;
    $('st-vol').value = vol;
    $('st-vol-v').textContent = '%' + Math.round(vol * 100);
    KD.Audio.setVolume(vol);
    const mus = typeof s.music === 'number' ? s.music : 0.6;
    $('st-mus').value = mus;
    $('st-mus-v').textContent = '%' + Math.round(mus * 100);
    KD.Audio.setMusic(mus);
    $('st-voice').checked = s.voice !== false;
    KD.Audio.setVoice(s.voice !== false);
    $('st-autojump').checked = s.autoJump !== false;
    $('st-sens').value = s.sens;
    $('st-sens-v').textContent = Number(s.sens).toFixed(1);
  }
  function openSettings(from) {
    settingsFrom = from;
    fillSettings();
    show('scr-settings');
  }
  function settingsBack() { show(settingsFrom === 'scr-pause' ? 'scr-pause' : 'scr-main'); }

  // ---------- Dünya listesi ----------
  function renderWorlds() {
    const list = $('world-list');
    list.innerHTML = '';
    const worlds = loadWorlds();
    if (!worlds.length) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Henüz dünya yok. Yeni bir dünya oluştur.';
      list.append(p);
      return;
    }
    for (const w of worlds) {
      const row = document.createElement('div');
      row.className = 'world';
      const info = document.createElement('div');
      info.className = 'winfo';
      const nm = document.createElement('b');
      nm.textContent = w.name;
      const sub = document.createElement('span');
      sub.className = 'muted';
      sub.textContent = (w.mode === 'creative' ? 'Yaratıcı Mod' : 'Hayatta Kalma') + ' · tohum: ' + w.seed;
      info.append(nm, sub);
      const play = btn('Oyna', 'primary', () => playWorld(w, loadData(w.id)));
      const del = btn('Sil', '', null);
      let armed = false;
      del.onclick = () => {
        if (!armed) {
          armed = true;
          del.textContent = 'Emin misin?';
          del.classList.add('danger');
          setTimeout(() => { armed = false; del.textContent = 'Sil'; del.classList.remove('danger'); }, 3000);
          return;
        }
        deleteWorld(w.id);
        renderWorlds();
      };
      row.append(info, play, del);
      list.append(row);
    }
  }

  function deleteWorld(id) {
    saveWorlds(loadWorlds().filter(w => w.id !== id));
    lsDel(dataKey(id));
  }

  const MODES = {
    survival: ['Hayatta Kalma', 'Kaynak ara, yarat, elde et<br>Seviyeler, sağlık ve açlık'],
    creative: ['Yaratıcı', 'Sınırsız kaynak ve uçma<br>Blokları tek dokunuşla kır']
  };
  let nwMode = 'survival', nwCheats = true;
  function worldName() {
    const worlds = loadWorlds(), typed = ($('nw-name').value || '').trim() || 'Yeni Dünya';
    const taken = (n) => worlds.some(w => w.name.toLocaleLowerCase('tr') === n.toLocaleLowerCase('tr'));
    let name = typed;
    for (let i = 2; taken(name); i++) name = typed + ' (' + i + ')';
    return name;
  }
  function drawNewWorld() {
    $('nw-save').textContent = 'Buraya kaydedilecek: ' + worldName();
    $('nw-mode').textContent = 'Oyun Modu: ' + MODES[nwMode][0];
    $('nw-desc').innerHTML = MODES[nwMode][1];
    $('nw-cheats').textContent = 'Hilelere İzin Ver: ' + (nwCheats ? 'Açık' : 'Kapalı');
    $('nw-cheatdesc').textContent = nwCheats ? 'Sohbetten komutlar ve mod değiştirme' : 'Komutlar kullanılamaz';
  }
  function openNewWorld() {
    nwMode = 'survival'; nwCheats = true;
    $('nw-name').value = 'Yeni Dünya';
    $('nw-seed').value = '';
    $('nw-more').hidden = true;
    drawNewWorld();
    show('scr-new');
  }

  function createWorld() {
    const worlds = loadWorlds();
    const name = worldName();
    let seed = ($('nw-seed').value || '').trim();
    if (!seed) seed = String(Math.floor(Math.random() * 2147483647));
    const mode = nwMode;
    const typeEl = document.querySelector('input[name="wtype"]:checked');
    const meta = { type: typeEl ? typeEl.value : 'normal', gen: 4, cheats: nwCheats, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name, seed: seed, mode: mode, created: Date.now(), last: Date.now() };
    worlds.unshift(meta);
    saveWorlds(worlds);
    playWorld(meta, null);
  }

  function enterWorld(multi) {
    hideAll();
    $('hud').hidden = false;
    $('touch').hidden = !isTouch;
    $('mode-lbl').textContent = (G.isCreative() ? 'Yaratıcı Mod' : 'Hayatta Kalma') + (multi ? ' · Çok Oyunculu' : '');
    $('p-players').hidden = !multi;
    $('p-time').hidden = multi;
    $('t-chat').hidden = false;
    $('chat').hidden = false;
    $('chat-log').textContent = '';
    if (!multi) say(cheatsOn() ? (isTouch ? 'Komutlar için Sohbet düğmesine bas, /yardim yaz.' : 'Komutlar için T ya da / tuşuna bas, /yardim yaz.') : 'Bu dünyada hileler kapalı.');
    lastSel = -1;
    G.setPaused(false);
    requestLock();
  }

  function mpStatus(text) { $('mp-status').textContent = text; }

  async function joinMulti() {
    const nick = ($('mp-name').value || '').trim().slice(0, 16) || 'Oyuncu' + Math.floor(Math.random() * 900 + 100);
    const modeEl = document.querySelector('input[name="mpmode"]:checked');
    const mode = modeEl ? modeEl.value : 'survival';
    lsSet('kupdunya.nick', nick);
    mpStatus('Bağlanıyor…');
    const joinBtn = document.querySelector('[data-act="mpjoin"]');
    joinBtn.disabled = true;
    try {
      if (!(await KD.MP.connect())) {
        mpStatus('Çok oyunculuya bağlanılamadı. Oyunu claude.ai hesabınla giriş yapıp açmalısın; herkese açık linkle girenler katılamaz.');
        return;
      }
      const info = await KD.MP.worldInfo();
      if ($('scr-multi').hidden) return;          // oyuncu vazgeçti
      currentMeta = null;                         // ortak dünya yerel kayda yazılmaz
      G.setTimeSync(true);
      G.startWorld({ seed: info.seed, mode: mode, gen: 3 }, null);
      enterWorld(true);
      await KD.MP.join(nick);
      mpStatus('');
    } catch (e) {
      console.error(e);
      mpStatus('Katılınamadı: ' + ((e && e.message) || 'bilinmeyen hata'));
    } finally {
      joinBtn.disabled = false;
    }
  }

  const cheatsOn = () => !currentMeta || currentMeta.cheats !== false;
  function say(text) { KD.MP.say('', text); }
  function updateModeLabel() {
    $('mode-lbl').textContent = (G.isCreative() ? 'Yaratıcı Mod' : 'Hayatta Kalma') + (KD.MP.isActive() ? ' · Çok Oyunculu' : '');
  }
  function setMode(m) {
    G.setMode(m);
    updateModeLabel();
    lastSel = -1;
    if (!currentMeta) return;
    currentMeta.mode = m;
    const list = loadWorlds(), i = list.findIndex(w => w.id === currentMeta.id);
    if (i >= 0) { list[i].mode = m; saveWorlds(list); }
  }
  function submitChat(text) {
    text = String(text).trim();
    if (!text) return;
    if (text[0] === '/') {
      say('> ' + text);
      for (const line of KD.Commands.run(text, { cheats: cheatsOn(), mode: setMode, seed: currentMeta && currentMeta.seed })) say(line);
    } else if (KD.MP.isActive()) KD.MP.send(text);
    else KD.MP.say('Sen', text);
  }
  function openChat(prefix) {
    if (!playing()) return;
    for (const k in KEYS) KEYS[k] = false;
    mouseAtk = false;
    refreshIN();
    $('chat-form').hidden = false;
    exitLockKeep = true;
    exitLock();
    $('chat-input').value = typeof prefix === 'string' ? prefix : '';
    $('chat-input').focus();
  }
  function closeChat(sendIt) {
    if ($('chat-form').hidden) return;
    if (sendIt) submitChat($('chat-input').value);
    $('chat-input').value = '';
    $('chat-input').blur();
    $('chat-form').hidden = true;
    exitLockKeep = false;
    requestLock();
  }

  function playWorld(meta, saved) {
    currentMeta = meta;
    G.setTimeSync(false);
    show('scr-loading');
    setTimeout(() => {
      try {
        G.startWorld(meta, saved);
      } catch (e) {
        console.error(e);
        currentMeta = null;
        hideAll();
        show('scr-main');
        modal('Hata', 'Dünya yüklenemedi: ' + (e && e.message ? e.message : 'bilinmeyen hata'));
        return;
      }
      enterWorld(false);
      const list = loadWorlds();
      const i = list.findIndex(w => w.id === meta.id);
      if (i >= 0) { list[i].last = Date.now(); saveWorlds(list); }
    }, 60);
  }

  function saveCurrent() {
    if (!currentMeta || !G.isRunning()) return;
    try {
      const data = G.saveData();
      if (data.player.hp <= 0) data.player.hp = 20;
      lsSet(dataKey(currentMeta.id), JSON.stringify(data));
    } catch (e) { /* kayıt yapılamadı, oyun devam eder */ }
  }

  // ---------- Duraklatma, envanter, üretim ----------
  function openPause() {
    KD.Audio.quiet();
    if (!G.isRunning() || overlayOpen() || modalOpen()) return;
    G.setPaused(true);
    show('scr-pause');
    $('touch').hidden = true;
    exitLock();
  }

  function resume() {
    hideAll();
    G.setPaused(false);
    $('touch').hidden = !isTouch;
    requestLock();
  }

  function returnHeld() {
    if (held && !heldInf) G.addItem(held.id, held.n);
    held = null;
    heldInf = false;
  }

  function closeOverlay() {
    returnHeld();
    if (returnTo === 'pause') { show('scr-pause'); return; }
    resume();
  }

  function openInv(from) {
    if (!G.isRunning()) return;
    returnTo = from || 'play';
    G.setPaused(true);
    $('palette-wrap').hidden = !G.isCreative();
    renderInv();
    show('scr-inv');
    $('touch').hidden = true;
    exitLock();
  }

  let trading = false;
  let oven = false, cooking = 0;
  function openTrade() { openCraft('play', true); }
  function openOven() { openCraft('play', false, true); }
  function openCraft(from, trade, isOven) {
    trading = !!trade;
    oven = !!isOven;
    if (!G.isRunning()) return;
    returnTo = from || 'play';
    G.setPaused(true);
    renderCraft();
    show('scr-craft');
    $('touch').hidden = true;
    exitLock();
  }

  function fillSlot(el, s) {
    const sw = el.querySelector('.sw');
    const cnt = el.querySelector('.cnt');
    const id = s ? String(s.id) : '';
    if (sw.dataset.id !== id) {
      sw.dataset.id = id;
      sw.style.backgroundImage = s ? 'url(' + W.iconURL(s.id) + ')' : 'none';
    }
    const text = s && s.n > 1 ? String(s.n) : '';
    if (cnt.textContent !== text) cnt.textContent = text;
    el.title = s ? W.itemName(s.id) + ' (' + s.n + ')' : '';
  }

  function buildInv() {
    const g = $('inv-grid');
    g.innerHTML = '';
    const order = [];
    for (let i = 9; i < 36; i++) order.push(i);
    for (let i = 0; i < 9; i++) order.push(i);
    for (const i of order) {
      const el = document.createElement('div');
      el.className = 'islot' + (i < 9 ? ' hb' : '');
      el.dataset.i = String(i);
      el.innerHTML = '<span class="sw"></span><span class="cnt"></span>';
      el.onclick = () => invClick(i);
      g.append(el);
    }
  }

  function buildPalette() {
    const ml = $('mob-list');
    ml.innerHTML = '';
    for (const [type, name] of G.mobList()) ml.appendChild(btn(name, 'mobbtn', () => { G.summon(type); flashMsg(name + ' çağrıldı'); }));
    const ids = [];
    for (let id = 1; id <= W.MAXID; id++) if (W.DEF[id] && id !== W.BL.BEDROCK && !W.DEF[id].hidden) ids.push(id);
    [109, 104, 300, 301, 302, 303, 304, 305, 306, 309, 310, 311, 312, 313, 314, 315, 316, 317, 103, 223, 224, 225, 209, 208, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 100, 101, 102, 110, 111, 112, 200, 201, 202, 203, 204, 205, 206, 207].forEach(id => ids.push(id));
    const g = $('palette');
    g.innerHTML = '';
    for (const id of ids) {
      const el = document.createElement('div');
      el.className = 'islot';
      el.title = W.itemName(id);
      el.innerHTML = '<span class="sw"></span>';
      el.firstChild.style.backgroundImage = 'url(' + W.iconURL(id) + ')';
      el.onclick = () => {
        if (!G.isCreative()) return;
        held = { id: id, n: W.stackOf(id) };
        heldInf = true;
        renderInv();
      };
      g.append(el);
    }
  }

  function invClick(i) {
    const s = P.inv[i];
    if (held && heldInf) {
      P.inv[i] = { id: held.id, n: W.stackOf(held.id) };
    } else if (!held) {
      if (s) { held = s; P.inv[i] = null; }
    } else if (!s) {
      P.inv[i] = held;
      held = null;
    } else if (s.id === held.id && s.n < W.stackOf(s.id)) {
      const k = Math.min(W.stackOf(s.id) - s.n, held.n);
      s.n += k;
      held.n -= k;
      if (held.n <= 0) held = null;
    } else {
      const t = s;
      P.inv[i] = held;
      held = t;
    }
    renderInv();
  }

  function renderInv() {
    for (const el of $('inv-grid').children) {
      const i = +el.dataset.i;
      fillSlot(el, P.inv[i]);
      el.classList.toggle('sel', i === P.sel);
    }
    renderArmor();
    const h = $('held');
    if (held) {
      h.hidden = false;
      h.textContent = W.itemName(held.id) + (held.n > 1 ? ' ×' + held.n : '');
    } else {
      h.hidden = true;
    }
  }

  // ---------- Zırh yuvaları ----------
  function renderArmor() {
    const row = $('armor-row');
    row.textContent = '';
    const E = KD.Extras;
    ['Kask', 'Göğüslük', 'Pantolon', 'Bot'].forEach((label, i) => {
      const el = document.createElement('div');
      el.className = 'islot';
      el.title = label;
      el.innerHTML = '<span class="sw"></span><em></em>';
      if (E.armor[i]) el.firstChild.style.backgroundImage = 'url(' + W.iconURL(E.armor[i]) + ')';
      else el.lastChild.textContent = label;
      el.onclick = () => {
        if (held && !heldInf && E.slotOf(held.id) === i) { const old = E.armor[i]; E.armor[i] = held.id; held = old ? { id: old, n: 1 } : null; }
        else if (held && heldInf && E.slotOf(held.id) === i) E.armor[i] = held.id;
        else if (!held && E.armor[i]) { held = { id: E.armor[i], n: 1 }; heldInf = false; E.armor[i] = 0; }
        renderInv();
      };
      row.append(el);
    });
  }

  // ---------- Sandık ----------
  let chestKey = null;
  function openChest(k) {
    if (!G.isRunning()) return;
    chestKey = k; returnTo = 'play';
    G.setPaused(true);
    renderChest();
    show('scr-chest');
    $('touch').hidden = true;
    exitLock();
  }
  function openPhone() {
    if (!playing()) return;
    if (phoneOpen()) { closePhone(); return; }
    KD.Phone.setPC(false);
    KD.Phone.home();
    $('scr-phone').hidden = false;
    document.body.classList.add('phone-on');
    exitLock();
  }
  // bilgisayar: aynı uygulamalar büyük ekranda masaüstü olarak
  function openComputer() {
    if (!playing()) return;
    closePhone();
    KD.Phone.setPC(true);
    KD.Phone.home();
    $('scr-phone').hidden = false;
    document.body.classList.add('phone-on', 'pc-on');
    for (const k in KEYS) KEYS[k] = false;
    exitLock();
  }
  // telefon oyunu durdurmaz: yan tarafta açılır, yürümeye devam edilir
  function phoneOpen() { return !$('scr-phone').hidden; }
  function closePhone() {
    $('scr-phone').hidden = true;
    document.body.classList.remove('phone-on', 'pc-on');
  }
  function chestRefresh(k) { if (k === chestKey && !$('scr-chest').hidden) renderChest(); }
  // bir yığını hedef diziye aktarır, sığmayanı döndürür
  function pour(stack, list, from, to) {
    let left = stack.n;
    for (let i = from; i < to && left > 0; i++) { const s = list[i]; if (s && s.id === stack.id) { const k = Math.min(W.stackOf(s.id) - s.n, left); if (k > 0) { s.n += k; left -= k; } } }
    for (let i = from; i < to && left > 0; i++) if (!list[i]) { const k = Math.min(W.stackOf(stack.id), left); list[i] = { id: stack.id, n: k }; left -= k; }
    return left;
  }
  function renderChest() {
    const box = KD.Extras.chest(chestKey);
    const fill = (grid, list, n, order, to, size) => {
      grid.textContent = '';
      for (const i of order) {
        const el = document.createElement('div');
        el.className = 'islot' + (size && i < 9 ? ' hb' : '');
        el.innerHTML = '<span class="sw"></span><span class="cnt"></span>';
        fillSlot(el, list[i]);
        el.onclick = () => {
          const s = list[i];
          if (!s) return;
          const left = pour(s, to, 0, to.length);
          if (left > 0) s.n = left; else list[i] = null;
          KD.Extras.chestChanged(chestKey);
          renderChest();
        };
        grid.append(el);
      }
    };
    const inv = [];
    for (let i = 9; i < 36; i++) inv.push(i);
    for (let i = 0; i < 9; i++) inv.push(i);
    fill($('chest-grid'), box, 27, box.map((x, i) => i), P.inv, false);
    fill($('chest-inv'), P.inv, 36, inv, box, true);
  }

  function renderCraft() {
    const near = G.nearBlock;
    $('craft-env').textContent = 'Üretim masası yakında: ' + (near(W.BL.TABLE) ? 'Evet' : 'Hayır') +
      ' · Fırın yakında: ' + (near(W.BL.FURNACE) ? 'Evet' : 'Hayır');
    document.querySelector('#scr-craft h2').textContent = trading ? 'Köylüyle Ticaret' : 'Üretim';
    if (trading) $('craft-env').textContent = 'Köylü: "Hoş geldin! Ne takas edelim?"';
    if (oven) {
      document.querySelector('#scr-craft h2').textContent = 'Fırın';
      const coal = G.P.inv.reduce((n, it) => n + (it && it.id === W.IT.COAL ? it.n : 0), 0);
      $('craft-env').textContent = G.isCreative() ? 'Yaratıcı modda kömür gerekmez.' : 'Kömürün: ' + coal + ' · Her pişirme 1 kömür yakar.';
    }
    const list = $('recipes');
    list.innerHTML = '';
    for (const r of G.RECIPES.filter(x => !!x.trade === trading && (trading || !!x.furnace === oven))) {
      const st = G.craftState(r);
      const row = document.createElement('div');
      row.className = 'recipe';
      const info = document.createElement('div');
      info.className = 'winfo';
      const nm = document.createElement('b');
      nm.textContent = r.name;
      const ing = document.createElement('span');
      ing.className = 'muted';
      ing.textContent = r.inp.map(([id, n]) => n + ' × ' + W.itemName(id)).join(' + ') +
        '  →  ' + r.out[1] + ' × ' + W.itemName(r.out[0]);
      const why = document.createElement('span');
      why.className = st.ok ? 'ok' : 'bad';
      why.textContent = st.ok ? '' : st.why;
      info.append(nm, ing, why);
      const ic = document.createElement('img');
      ic.className = 'ricon';
      ic.alt = '';
      ic.src = W.iconURL(r.out[0]);
      row.append(ic);
      const b = btn(trading ? 'Takas Et' : (oven ? 'Pişir' : 'Üret'), 'primary', () => {
        if (!oven) {
          const res = G.craft(r);
          if (!res.ok) flashMsg(res.why);
          renderCraft();
          return;
        }
        if (cooking) return;
        // pişirme 3 saniye sürer
        const bar = document.createElement('i');
        bar.className = 'cookbar';
        row.append(bar);
        for (const o of list.querySelectorAll('button')) o.disabled = true;
        cooking = setTimeout(() => {
          cooking = 0;
          const res = G.craft(r);
          flashMsg(res.ok ? W.itemName(r.out[0]) + ' pişti!' : res.why);
          if (res.ok) KD.Audio.play('place', 'stone');
          renderCraft();
        }, 3000);
      });
      b.disabled = !st.ok || !!cooking;
      row.append(info, b);
      list.append(row);
    }
  }

  // ---------- Kullanıcı arayüzü (HUD) ----------
  function buildHotbar() {
    const hb = $('hotbar');
    hb.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const el = document.createElement('div');
      el.className = 'slot';
      el.innerHTML = '<span class="sw"></span><span class="cnt"></span><span class="key">' + (i + 1) + '</span>';
      el.addEventListener('pointerdown', () => { if (!overlayOpen()) G.selectSlot(i); });
      hb.append(el);
      slotEls.push(el);
    }
  }

  const WEATHER_NAMES = { cloudy: 'Bulutlu', fog: 'Sisli', clear: 'Açık', rain: 'Yağmurlu', storm: 'Fırtına', snow: 'Karlı', nether: 'Nether' };

  function hud() {
    if (!G.isRunning()) return;
    const now = performance.now();
    const dt = lastHudT ? Math.min(0.05, (now - lastHudT) / 1000) : 0;
    lastHudT = now;
    const lx = (KEYS.arrowright ? 1 : 0) - (KEYS.arrowleft ? 1 : 0);
    const ly = (KEYS.arrowdown ? 1 : 0) - (KEYS.arrowup ? 1 : 0);
    if ((lx || ly) && playing()) G.look(lx * 900 * dt, ly * 900 * dt);

    // yaratıcı modda can, açlık ve XP çubukları yok
    const creative = G.isCreative();
    $('bars').hidden = creative;
    document.body.classList.toggle('creative', creative);
    $('t-fly').hidden = !creative;
    $('t-down').hidden = !(creative && P.fly);
    $('t-fly').classList.toggle('on', creative && P.fly);
    $('xpbar').hidden = creative;
    const hp = Math.max(0, P.hp);
    $('hp-fill').style.width = (hp / 20 * 100) + '%';
    $('hp-txt').textContent = Math.ceil(hp);
    $('food-fill').style.width = (P.hunger / 20 * 100) + '%';
    $('food-txt').textContent = P.hunger;
    $('xp-fill').style.width = (P.xp / G.xpNeed(P.lvl) * 100) + '%';
    $('lvl-txt').textContent = P.lvl;
    $('air-fill').style.width = (clamp(P.air, 0, 10) / 10 * 100) + '%';
    $('hurt').style.opacity = P.hurtFx > 0 ? String(Math.min(0.5, P.hurtFx)) : '0';

    for (let i = 0; i < 9; i++) {
      fillSlot(slotEls[i], P.inv[i]);
      slotEls[i].classList.toggle('on', i === P.sel);
    }
    if (P.sel !== lastSel) {
      lastSel = P.sel;
      const s = P.inv[P.sel];
      flash('selname', s ? W.itemName(s.id) : '', 1200);
    }

    const f = G.mineFrac();
    $('progress').hidden = f <= 0;
    $('progress-fill').style.width = (f * 100) + '%';

    const t = G.getTarget(), tm = G.getTargetMob();
    $('tname').textContent = tm
      ? G.MOBS[tm.type].name + ' · ' + Math.ceil(tm.hp) + ' can'
      : (t ? W.itemName(t.id) : '');

    const mins = Math.floor(G.timeOfDay() * 1440);
    $('clock').textContent = pad(Math.floor(mins / 60)) + ':' + pad(mins % 60) + ' · ' + (G.dayLight() > 0.4 ? 'Gündüz' : 'Gece');
    const wt = G.wetness();
    $('weather-lbl').textContent = (WEATHER_NAMES[G.weatherName()] || '') + (wt > 0.25 ? ' · Islaksın (zemin kaygan)' : '');
  }

  function onFps(n) {
    const el = $('fps');
    el.textContent = n + ' FPS';
    el.hidden = !G.settings.showFps;
  }

  function setUnder(v, lava) {
    $('under').hidden = !(v || lava);
    $('under').style.background = lava ? 'rgba(230, 80, 10, 0.75)' : '';
    $('air').hidden = !v;
  }

  function onDeath(cause) {
    $('death-cause').textContent = cause ? 'Sebep: ' + cause : '';
    G.setPaused(true);
    show('scr-death');
    $('touch').hidden = true;
    exitLock();
  }

  KD.UI = {
    openComputer: openComputer, openPhone: openPhone, flashMsg: flashMsg, openChest: openChest, chestRefresh: chestRefresh, openTrade: openTrade, openOven: openOven, shaderFellBack: shaderFellBack, hud: hud, onFps: onFps, onDeath: onDeath, openCraft: openCraft, setUnder: setUnder };

  // ---------- Girdi ----------
  function refreshIN() {
    if (!playing()) {
      IN.mx = 0; IN.mz = 0; IN.jump = false; IN.sneak = false; IN.sprint = false; IN.atk = false;
      return;
    }
    const kmx = (KEYS.d ? 1 : 0) - (KEYS.a ? 1 : 0);
    const kmz = (KEYS.w ? 1 : 0) - (KEYS.s ? 1 : 0);
    IN.mx = clamp(kmx + touch.mx, -1, 1);
    IN.mz = clamp(kmz + touch.mz, -1, 1);
    IN.jump = !!KEYS[' '] || touch.jump;
    IN.sneak = !!KEYS.shift || touch.down;
    IN.sprint = !!KEYS.control || touch.sprint;
    IN.atk = mouseAtk || touch.atk;
  }

  function onEscape() {
    if (modalOpen()) { closeModal(); return; }
    if (!$('chat-form').hidden) { closeChat(false); return; }
    if (phoneOpen()) { closePhone(); return; }
    if (!$('scr-players').hidden) { show('scr-pause'); return; }
    if (!$('scr-settings').hidden) { settingsBack(); return; }
    if (!$('scr-inv').hidden || !$('scr-craft').hidden || !$('scr-chest').hidden) { closeOverlay(); return; }
    if (!$('scr-pause').hidden) { resume(); return; }
    if (G.isRunning() && $('scr-death').hidden) openPause();
  }

  function act(name) {
    switch (name) {
      case 'single': renderWorlds(); show('scr-worlds'); break;
      case 'multi':
        $('mp-name').value = lsGet('kupdunya.nick') || '';
        mpStatus('');
        show('scr-multi');
        KD.MP.connect();
        break;
      case 'mpjoin': joinMulti(); break;
      case 'players': KD.MP.renderPlayers(); show('scr-players'); break;
      case 'players-back': show('scr-pause'); break;
      case 'time': buildChips(); show('scr-time'); break;
      case 'settings': openSettings('scr-main'); break;
      case 'quit':
        saveCurrent();
        modal('Oyundan Çık', 'Bu oyunu kapatmak için tarayıcı sekmesini kapatabilirsin. İlerlemen kaydedildi.');
        break;
      case 'newworld': openNewWorld(); break;
      case 'nw-mode': nwMode = nwMode === 'survival' ? 'creative' : 'survival'; drawNewWorld(); break;
      case 'nw-cheats': nwCheats = !nwCheats; drawNewWorld(); break;
      case 'nw-more': $('nw-more').hidden = !$('nw-more').hidden; break;
      case 'back-main': show('scr-main'); break;
      case 'back-worlds': renderWorlds(); show('scr-worlds'); break;
      case 'create': createWorld(); break;
      case 'settings-back': settingsBack(); break;
      case 'settings-ingame': openSettings('scr-pause'); break;
      case 'resume': resume(); break;
      case 'inv': openInv('pause'); break;
      case 'view': flashMsg(G.cycleView()); resume(); break;
      case 'craft': openCraft('pause'); break;
      case 'close': closeOverlay(); break;
      case 'phone-close': closePhone(); if (!isTouch) requestLock(); break;
      case 'savequit':
        saveCurrent();
        KD.MP.leave();
        G.setTimeSync(false);
        G.stopWorld();
        KD.Audio.quiet();
        currentMeta = null;
        $('hud').hidden = true;
        $('touch').hidden = true;
        $('chat').hidden = true;
        $('chat-log').textContent = '';
        show('scr-main');
        break;
      case 'respawn':
        G.respawn();
        hideAll();
        G.setPaused(false);
        $('touch').hidden = !isTouch;
        requestLock();
        break;
    }
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('[data-act]') : null;
      if (b) act(b.dataset.act);
    });
    $('modal-ok').onclick = closeModal;

    $('st-shader').onchange = (e) => { G.settings.shader = e.target.value; G.applySettings(); saveSettings(); };
    $('st-quality').onchange = (e) => { G.settings.quality = e.target.value; G.applySettings(); saveSettings(); };
    $('st-radius').oninput = (e) => {
      G.settings.radius = +e.target.value;
      $('st-radius-v').textContent = e.target.value;
      G.applySettings();
      saveSettings();
    };
    $('st-fps').onchange = (e) => { G.settings.fps = +e.target.value; saveSettings(); };
    $('st-vol').oninput = (e) => { G.settings.volume = +e.target.value; $('st-vol-v').textContent = '%' + Math.round(G.settings.volume * 100); KD.Audio.setVolume(G.settings.volume); saveSettings(); };
    $('st-mus').oninput = (e) => { G.settings.music = +e.target.value; $('st-mus-v').textContent = '%' + Math.round(G.settings.music * 100); KD.Audio.setMusic(G.settings.music); saveSettings(); };
    $('st-voice').onchange = (e) => { G.settings.voice = e.target.checked; KD.Audio.setVoice(e.target.checked); saveSettings(); };
    $('st-fpsshow').onchange = (e) => { G.settings.showFps = e.target.checked; $('fps').hidden = !e.target.checked; saveSettings(); };
    $('st-autojump').onchange = (e) => { G.settings.autoJump = e.target.checked; saveSettings(); };
    $('st-sens').oninput = (e) => {
      G.settings.sens = +e.target.value;
      $('st-sens-v').textContent = (+e.target.value).toFixed(1);
      saveSettings();
    };

    window.addEventListener('keydown', (e) => {
      const k = (e.key || '').toLowerCase();
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        if (k === 'escape') onEscape();
        return;
      }
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k) && G.isRunning()) e.preventDefault();
      if (k === 'escape') { onEscape(); return; }
      if (overlayOpen() || modalOpen()) {
        if ((k === 'e' && !$('scr-inv').hidden) || (k === 'c' && !$('scr-craft').hidden)) closeOverlay();
        return;
      }
      if (!G.isRunning()) return;
      if (k === 'v' && !e.repeat && playing()) { flashMsg(G.cycleView()); return; }
      if (k === 'f' && !e.repeat && playing() && G.isCreative()) { flashMsg(G.toggleFly() ? 'Uçuş açık' : 'Uçuş kapalı'); return; }
      if ((k === 't' || k === '/') && playing()) { e.preventDefault(); openChat(k === '/' ? '/' : ''); return; }
      KEYS[k] = true;
      if (k === ' ' && !e.repeat) {
        const now = performance.now();
        if (G.isCreative() && now - lastSpace < 320) {
          G.toggleFly();
          flashMsg(P.fly ? 'Uçuş açık' : 'Uçuş kapalı');
        }
        lastSpace = now;
      }
      if (/^[1-9]$/.test(k)) G.selectSlot(+k - 1);
      if (k === 'e' && !e.repeat) openInv('play');
      if (k === 'p' && !e.repeat) openPhone();
      if (k === 'c' && !e.repeat) openCraft('play');
      if (k === 'q' && !e.repeat) G.dropSelected();
      if (k === 'f3' && !e.repeat) {
        e.preventDefault();
        G.settings.showFps = !G.settings.showFps;
        $('fps').hidden = !G.settings.showFps;
        saveSettings();
      }
      refreshIN();
    });

    window.addEventListener('keyup', (e) => {
      const k = (e.key || '').toLowerCase();
      KEYS[k] = false;
      refreshIN();
    });

    window.addEventListener('blur', () => {
      for (const k in KEYS) KEYS[k] = false;
      mouseAtk = false;
      refreshIN();
    });

    window.addEventListener('pointerdown', (e) => { lastPtr = e.pointerType || 'mouse'; }, true);

    const cv = $('game');
    cv.addEventListener('mousedown', (e) => {
      if (lastPtr === 'touch' || !playing() || phoneOpen()) return;
      if (!document.pointerLockElement) requestLock();
      if (e.button === 0) { mouseAtk = true; IN.atkPress = true; }
      else if (e.button === 2) IN.usePress = true;
      refreshIN();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) { mouseAtk = false; refreshIN(); }
    });
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === cv && playing()) G.look(e.movementX, e.movementY);
    });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && G.isRunning() && !phoneOpen() && !overlayOpen() && !modalOpen() && !isTouch && !exitLockKeep) openPause();
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => {
      if (!playing()) return;
      G.selectSlot((P.sel + (e.deltaY > 0 ? 1 : -1) + 9) % 9);
    }, { passive: true });

    $('scr-inv').addEventListener('pointermove', (e) => {
      const h = $('held');
      h.style.left = (e.clientX + 14) + 'px';
      h.style.top = (e.clientY + 14) + 'px';
    });

    // Dokunmatik
    const joy = $('joy'), knob = $('joy-knob');
    let joyId = null, joyX = 0, joyY = 0;
    const moveJoy = (e) => {
      const R = 46;
      let dx = e.clientX - joyX, dy = e.clientY - joyY;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      touch.mx = dx / R;
      touch.mz = -dy / R;
      refreshIN();
    };
    joy.addEventListener('pointerdown', (e) => {
      joyId = e.pointerId;
      const r = joy.getBoundingClientRect();
      joyX = r.left + r.width / 2;
      joyY = r.top + r.height / 2;
      joy.setPointerCapture(e.pointerId);
      moveJoy(e);
      e.preventDefault();
    });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moveJoy(e); });
    const endJoy = (e) => {
      if (e.pointerId !== joyId) return;
      joyId = null;
      touch.mx = 0; touch.mz = 0;
      knob.style.transform = 'translate(0px,0px)';
      refreshIN();
    };
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);

    const lookZ = $('look-zone');
    let lookId = null, lkx = 0, lky = 0;
    lookZ.addEventListener('pointerdown', (e) => {
      lookId = e.pointerId;
      lkx = e.clientX; lky = e.clientY;
      lookZ.setPointerCapture(e.pointerId);
    });
    lookZ.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId || !playing()) return;
      G.look((e.clientX - lkx) * 1.6, (e.clientY - lky) * 1.6);
      lkx = e.clientX; lky = e.clientY;
    });
    const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
    lookZ.addEventListener('pointerup', endLook);
    lookZ.addEventListener('pointercancel', endLook);

    const hold = (id, onDown, onUp) => {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* yok say */ }
        onDown();
      });
      if (onUp) {
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      }
    };
    hold('t-atk', () => { touch.atk = true; IN.atkPress = true; refreshIN(); }, () => { touch.atk = false; refreshIN(); });
    hold('t-jump', () => { touch.jump = true; refreshIN(); }, () => { touch.jump = false; refreshIN(); });
    hold('t-down', () => { touch.down = true; refreshIN(); }, () => { touch.down = false; refreshIN(); });
    $('t-fly').onclick = () => { const on = G.toggleFly(); touch.down = false; flashMsg(on ? 'Uçuş açık' : 'Uçuş kapalı'); };
    hold('t-use', () => { IN.usePress = true; }, null);
    hold('t-sprint', () => {
      touch.sprint = !touch.sprint;
      $('t-sprint').classList.toggle('on', touch.sprint);
      refreshIN();
    }, null);
    // menü düğmeleri "click" ile: aynı dokunuş yeni açılan ekrana geçmesin
    $('t-view').onclick = () => flashMsg(G.cycleView());
    $('t-inv').onclick = () => openInv('play');
    $('t-phone').onclick = openPhone;
    $('t-phone-pc').onclick = openPhone;
    $('t-craft').onclick = () => openCraft('play');
    $('t-menu').onclick = () => openPause();
    $('t-chat').onclick = () => openChat();
    $('nw-name').addEventListener('input', drawNewWorld);
    $('chat-form').addEventListener('submit', (e) => { e.preventDefault(); closeChat(true); });
    $('chat-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); closeChat(true); }
    });

    window.addEventListener('resize', () => G.onResize());
    window.addEventListener('pagehide', saveCurrent);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveCurrent(); });
    setInterval(saveCurrent, 15000);
  }

  function init() {
    loadSettings();
    try {
      G.init($('game'));
    } catch (e) {
      console.error(e);
      modal('Hata', 'Tarayıcın 3D grafik (WebGL) desteğini açamadı. Başka bir tarayıcı ile dene.');
    }
    buildHotbar();
    buildInv();
    buildPalette();
    if (isTouch) document.body.classList.add('touch');
    bindEvents();
    show('scr-main');
  }

  init();
})(window.KD || (window.KD = {}));
