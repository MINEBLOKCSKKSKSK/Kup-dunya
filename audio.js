/* Küp Dünya — sesler tamamen kodla üretilir (WebAudio), dış dosya yok */
(function (KD) {
  'use strict';
  let ac = null, master, fx, echo, echoGain, noiseBuf, volume = 0.7;
  const loops = {};
  let birdT = 2, cricketT = 1, waveT = 3, dripT = 4;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = volume; master.connect(ac.destination);
    fx = ac.createGain(); fx.connect(master);
    // mağara yankısı
    echo = ac.createDelay(1); echo.delayTime.value = 0.23;
    const fb = ac.createGain(); fb.gain.value = 0.42;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    echoGain = ac.createGain(); echoGain.gain.value = 0;
    fx.connect(echoGain); echoGain.connect(echo); echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loops.wind = loop('bandpass', 380, 0.6);
    loops.rain = loop('highpass', 1400, 0.4);
    loops.water = loop('lowpass', 520, 0.8);
    initMusic();
  }
  function loop(type, freq, q) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(master); s.start(0, Math.random());
    return { g: g, f: f };
  }
  function out(node, pan) {
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(p); p.connect(fx);
    } else node.connect(fx);
  }
  function env(vol, dur, at, attack) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + (attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    return g;
  }
  function noise(o) {
    const at = ac.currentTime + (o.delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.value = o.freq; f.Q.value = o.q || 1;
    const g = env(o.vol, o.dur, at, o.attack);
    s.connect(f); f.connect(g); out(g, o.pan);
    s.start(at, Math.random()); s.stop(at + o.dur + 0.05);
  }
  function tone(o) {
    const at = ac.currentTime + (o.delay || 0);
    const s = ac.createOscillator(); s.type = o.wave || 'sine';
    s.frequency.setValueAtTime(o.freq, at);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, at + o.dur);
    const g = env(o.vol, o.dur, at, o.attack);
    let n = s;
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); n = f; }
    n.connect(g); out(g, o.pan);
    s.start(at); s.stop(at + o.dur + 0.05);
  }

  // malzeme: [filtre frekansı, Q, süre, ses, tını]
  const MAT = {
    grass: [900, 0.7, 0.11, 0.35], dirt: [480, 0.8, 0.12, 0.5], sand: [2600, 0.5, 0.14, 0.25], stone: [1900, 2.5, 0.09, 0.55, 190],
    wood: [650, 4, 0.11, 0.6, 130], leaves: [4200, 0.6, 0.13, 0.22], glass: [5200, 6, 0.16, 0.3, 2100], wool: [320, 0.6, 0.1, 0.35],
    snow: [1400, 1.2, 0.15, 0.3], water: [700, 1, 0.22, 0.35]
  };
  function hit(mat, scale, pan, low) {
    const m = MAT[mat] || MAT.stone, r = 0.85 + Math.random() * 0.3;
    noise({ freq: m[0] * r * (low || 1), q: m[1], dur: m[2], vol: m[3] * scale, pan: pan });
    if (m[4]) tone({ freq: m[4] * r * (low || 1), to: m[4] * 0.6, dur: m[2], vol: 0.18 * scale, wave: 'triangle', pan: pan });
  }

  // ---------- Adım sesleri: çimen hışırtısı, kum gıcırtısı ----------
  const STEP = {
    grass: () => {
      noise({ type: 'lowpass', freq: 260, q: 0.7, dur: 0.1, vol: 0.45 });
      for (let i = 0; i < 6; i++) noise({ freq: 2200 + Math.random() * 3200, q: 0.9, dur: 0.045 + Math.random() * 0.04, vol: 0.16 + Math.random() * 0.14, delay: Math.random() * 0.11 });
    },
    sand: () => {
      noise({ type: 'lowpass', freq: 190, q: 0.7, dur: 0.11, vol: 0.4 });
      noise({ freq: 950 + Math.random() * 300, q: 0.7, dur: 0.24, vol: 0.42, attack: 0.05 });
      for (let i = 0; i < 8; i++) noise({ type: 'highpass', freq: 3800, q: 0.6, dur: 0.025, vol: 0.05 + Math.random() * 0.07, delay: 0.02 + Math.random() * 0.17 });
    }
  };

  // ---------- Müzik: oyuna özel, her seferinde yeniden bestelenen sakin piyano ----------
  let musicVol = 0.6, musicBus = null, musicOut = null, piece = null, musicWait = 6;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function initMusic() {
    musicOut = ac.createGain(); musicOut.gain.value = musicVol; musicOut.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(musicOut);
    // yumuşak yankı
    const d = ac.createDelay(1.5); d.delayTime.value = 0.47;
    const fb = ac.createGain(); fb.gain.value = 0.38;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    musicBus.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(musicOut);
  }
  function voice(n, vel, dur, at, attack) {
    for (const [mul, v, len] of [[1, 1, 1], [2, 0.28, 0.5], [3, 0.08, 0.3], [1.003, 0.5, 0.8]]) {
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = hz(n) * mul;
      const g = env(vel * 2 * v, dur * len, at, attack || 0.012);
      o.connect(g); g.connect(musicBus);
      o.start(at); o.stop(at + dur * len + 0.05);
    }
  }
  function compose(dark) {
    const root = dark ? pick([45, 43, 48]) : pick([48, 50, 53, 55, 57]);
    const scale = dark ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    // akorlar: kök yarım sesi ve aralıkları
    const chords = dark ? [[0, 3, 7, 10], [8, 4, 7, 11], [5, 3, 7, 10], [3, 4, 7, 11]] : pick([
      [[0, 4, 7, 11], [9, 3, 7, 10], [5, 4, 7, 11], [7, 4, 7, 14]],
      [[5, 4, 7, 11], [0, 4, 7, 14], [2, 3, 7, 10], [9, 3, 7, 10]],
      [[0, 4, 7, 14], [4, 3, 7, 10], [5, 4, 7, 11], [5, 3, 7, 14]]
    ]);
    const beat = 0.72 + Math.random() * 0.3, beats = pick([3, 4]), bars = 16 + 8 * Math.floor(Math.random() * 2);
    const ev = [], notes = [];
    for (const o of [12, 24]) for (const s of scale) notes.push(root + o + s);
    // tekrar eden kısa bir ezgi fikri
    let pos = 3 + Math.floor(Math.random() * 4);
    const motif = [];
    for (let b = 0; b < beats * 2; b++) if (b === 0 || Math.random() < 0.3) { pos = Math.max(0, Math.min(notes.length - 1, pos + pick([-2, -1, -1, 1, 1, 2]))); motif.push([b / 2, pos]); }
    for (let bar = 0; bar < bars; bar++) {
      const c = chords[bar % 4], base = root + c[0] - 12, t = bar * beats * beat;
      ev.push([t, base, 0.11, beat * beats * 1.6]);
      const arp = [base + c[2], base + 12, base + 12 + c[1], base + c[2]];
      for (let b = 1; b < beats; b++) ev.push([t + b * beat + Math.random() * 0.02, arp[b - 1], 0.055 + Math.random() * 0.015, beat * 3]);
      if (bar % 8 === 0) for (const i of [c[1], c[2], c[3]]) ev.push([t, root + c[0] + i, 0.018, beat * beats * 2, 1.2]);
      if (bar < 2 || bar >= bars - 2 || bar % 8 === 7) continue;
      const shift = bar % 8 < 4 ? 0 : pick([1, 2, -1]);
      for (const [b, p] of motif) if (Math.random() < 0.85) ev.push([t + b * beat + Math.random() * 0.025, notes[Math.max(0, Math.min(notes.length - 1, p + shift + (bar % 2 ? pick([0, -1]) : 0)))], 0.085 + Math.random() * 0.035, beat * 4]);
    }
    const end = bars * beats * beat;
    ev.push([end, root, 0.09, 6], [end + 0.12, root + 7, 0.07, 6], [end + 0.24, root + 16, 0.06, 6]);
    ev.sort((x, y) => x[0] - y[0]);
    return { ev: ev, i: 0, t: 0, end: end + 6, dark: dark };
  }
  function music(dt, dark) {
    if (musicVol <= 0 || volume <= 0) { piece = null; return; }
    if (!piece) {
      if ((musicWait -= dt) > 0) return;
      piece = compose(dark);
    }
    musicBus.gain.setTargetAtTime(1, ac.currentTime, 0.3);
    piece.t += dt;
    const ev = piece.ev;
    while (piece.i < ev.length && ev[piece.i][0] <= piece.t + 0.25) {
      const e = ev[piece.i++];
      voice(e[1], e[2], e[3], ac.currentTime + Math.max(0.01, e[0] - piece.t), e[4]);
    }
    // parça bitince bir süre sessizlik
    if (piece.t > piece.end || piece.dark !== dark) { piece = null; musicWait = 50 + Math.random() * 90; }
  }

  // ---------- Köylü konuşması: kayıtlı Türkçe cümleler ----------
  let voiceOn = true, talking = null, asked = 0;
  const decoded = {};
  // dist: köylünün uzaklığı, pitch: her köylünün kendi ses tonu, urgent: sözü keser
  function speak(text, dist, pitch, urgent) {
    const clips = KD.VOICES && KD.VOICES[text];
    if (!ac || ac.state !== 'running' || !voiceOn || volume <= 0 || dist > 14 || !clips) return;
    if ((talking || asked > ac.currentTime) && !urgent) return;
    const who = pitch > 1.05 ? 1 : 0, id = who + text, mine = ac.currentTime + 1;
    asked = mine;
    const start = (buf) => {
      if (asked !== mine) return;          // bu arada daha yeni bir söz istendi
      asked = 0;
      if (talking) { talking.onended = null; talking.stop(); }
      const s = ac.createBufferSource(), g = ac.createGain();
      s.buffer = buf; s.playbackRate.value = 0.9 + (pitch - 0.7) * 0.3;
      g.gain.value = 1.7 / (1 + Math.max(0, dist - 3) * 0.18);
      s.connect(g); g.connect(master);
      s.onended = () => { talking = null; };
      talking = s; s.start();
    };
    if (decoded[id]) { start(decoded[id]); return; }
    const bin = atob(clips[who]), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    ac.decodeAudioData(bytes.buffer, (buf) => { decoded[id] = buf; start(buf); }, () => { asked = 0; });
  }
  function hushVoice() { asked = 0; if (talking) { talking.onended = null; talking.stop(); talking = null; } }

  const PLAY = {
    dig: (m) => hit(m, 0.55),
    break: (m) => { for (let i = 0; i < 4; i++) noise({ freq: (MAT[m] || MAT.stone)[0] * (0.6 + Math.random() * 0.8), q: 1.5, dur: 0.1, vol: 0.4, delay: i * 0.035 }); hit(m, 1); if (m === 'glass') for (let i = 0; i < 5; i++) tone({ freq: 2500 + Math.random() * 3000, dur: 0.2, vol: 0.08, delay: i * 0.03 }); },
    place: (m) => hit(m, 0.9, 0, 0.75),
    step: (m) => { if (STEP[m]) STEP[m](); else hit(m, 0.62); },
    jump: (m) => hit(m, 0.4, 0, 0.8),
    land: (m) => { hit(m, 0.8, 0, 0.6); tone({ freq: 90, to: 50, dur: 0.12, vol: 0.25 }); },
    splash: () => { noise({ freq: 900, q: 0.5, dur: 0.5, vol: 0.5 }); noise({ freq: 2500, q: 0.5, dur: 0.3, vol: 0.25, delay: 0.05 }); },
    swim: () => noise({ freq: 600, q: 0.8, dur: 0.35, vol: 0.22, attack: 0.08 }),
    rocket: () => { noise({ freq: 1400, q: 1.2, dur: 1.1, vol: 0.25, attack: 0.3 }); tone({ freq: 500, to: 1500, dur: 1.2, vol: 0.06, attack: 0.2 }); },
    boom: (k) => { noise({ type: 'lowpass', freq: 300, dur: 1.1, vol: 0.9 * k }); for (let i = 0; i < 14; i++) noise({ freq: 3000 + Math.random() * 3000, q: 2, dur: 0.05, vol: 0.18 * k, delay: 0.15 + Math.random() * 0.8 }); },
    pop: () => tone({ freq: 520, to: 1100, dur: 0.09, vol: 0.2 }),
    hurt: () => { tone({ freq: 260, to: 120, dur: 0.22, vol: 0.35, wave: 'sawtooth', lp: 900 }); noise({ freq: 400, dur: 0.12, vol: 0.3 }); },
    eat: () => { for (let i = 0; i < 4; i++) noise({ freq: 700 + Math.random() * 600, q: 2, dur: 0.07, vol: 0.35, delay: i * 0.13 }); },
    door: () => { tone({ freq: 210, to: 320, dur: 0.22, vol: 0.12, wave: 'sawtooth', lp: 700 }); hit('wood', 0.9); noise({ freq: 500, q: 5, dur: 0.1, vol: 0.4, delay: 0.2 }); },
    attack: () => noise({ freq: 1200, q: 0.7, dur: 0.12, vol: 0.22, attack: 0.04 }),
    level: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.25, vol: 0.15, delay: i * 0.09 })),
    crash: (k) => {
      noise({ freq: 1800, q: 0.6, dur: 0.25, vol: 0.6 * k });
      noise({ type: 'lowpass', freq: 220, dur: 0.6, vol: 0.9 * k });
      for (let i = 0; i < 6; i++) tone({ freq: 500 + Math.random() * 2500, dur: 0.12, vol: 0.07 * k, delay: Math.random() * 0.2, wave: 'square', lp: 3000 });
    },
    skid: () => { noise({ freq: 1500 + Math.random() * 300, q: 9, dur: 0.22, vol: 0.3, attack: 0.04 }); },
    thunder: (delay) => {
      noise({ freq: 2200, q: 0.4, dur: 0.18, vol: 0.5, delay: delay });
      noise({ type: 'lowpass', freq: 260, dur: 2.6, vol: 1.0, delay: delay + 0.05, attack: 0.08 });
      noise({ type: 'lowpass', freq: 120, dur: 3.4, vol: 0.8, delay: delay + 0.4, attack: 0.3 });
    }
  };
  function play(name, arg) { if (ac && ac.state === 'running' && volume > 0 && PLAY[name]) PLAY[name](arg); }

  // hayvan sesi: uzaklığa göre kısılır, yöne göre sağ/sol
  function animal(type, dist, pan) {
    if (!ac || ac.state !== 'running' || dist > 24 || volume <= 0) return;
    const v = 0.3 / (1 + dist * 0.18), p = { pan: pan };
    const say = (o) => tone(Object.assign(o, p, { vol: v * (o.k || 1) }));
    if (type === 'cow') say({ freq: 150, to: 105, dur: 0.9, wave: 'sawtooth', lp: 600, attack: 0.12 });
    else if (type === 'pig') { say({ freq: 220, to: 150, dur: 0.14, wave: 'sawtooth', lp: 900 }); say({ freq: 250, to: 140, dur: 0.16, wave: 'sawtooth', lp: 900, delay: 0.19 }); }
    else if (type === 'sheep') for (let i = 0; i < 6; i++) say({ freq: 330 - i * 6, dur: 0.11, wave: 'sawtooth', lp: 1300, delay: i * 0.09 });
    else if (type === 'chicken') for (let i = 0; i < 3; i++) say({ freq: 700, to: 950, dur: 0.07, wave: 'square', lp: 2200, delay: i * 0.14, k: 0.6 });
    else if (type === 'zombie') say({ freq: 95, to: 65, dur: 1.1, wave: 'sawtooth', lp: 420, attack: 0.3, k: 1.3 });
    else if (type === 'wolf') { say({ freq: 320, to: 480, dur: 0.5, wave: 'triangle', attack: 0.15 }); say({ freq: 480, to: 260, dur: 0.6, wave: 'triangle', delay: 0.5 }); }
    else if (type === 'rabbit') say({ freq: 900, to: 700, dur: 0.06, wave: 'triangle', k: 0.4 });
    else if (type === 'deer') say({ freq: 420, to: 250, dur: 0.3, wave: 'sawtooth', lp: 1100 });
    else if (type === 'spider') for (let i = 0; i < 5; i++) say({ freq: 1500 - i * 120, dur: 0.03, wave: 'square', lp: 2600, delay: i * 0.05, k: 0.5 });
  }

  const ramp = (p, v) => p.setTargetAtTime(v, ac.currentTime, 0.4);
  // s: {dt, day, biome, cave, underwater, rain, storm, height, nearWater}
  function ambient(s) {
    if (!ac || ac.state !== 'running') return;
    music(s.dt, !!s.nether);
    ramp(echoGain.gain, s.cave ? 0.55 : 0);
    ramp(loops.wind.g.gain, s.cave ? 0.015 : Math.min(0.22, 0.025 + Math.max(0, s.height - 34) * 0.004 + (s.storm ? 0.14 : 0)));
    loops.wind.f.frequency.setTargetAtTime(320 + 180 * Math.sin(ac.currentTime * 0.23), ac.currentTime, 0.5);
    ramp(loops.rain.g.gain, s.rain && !s.cave ? (s.storm ? 0.22 : 0.12) : 0);
    ramp(loops.water.g.gain, s.underwater ? 0.35 : (s.nearWater ? 0.03 : 0));
    if (s.underwater || volume <= 0) return;
    if (s.nearWater && (waveT -= s.dt) <= 0) { waveT = 2.5 + Math.random() * 3; noise({ freq: 420, q: 0.5, dur: 1.8, vol: 0.12, attack: 0.8 }); }
    if (s.cave) {
      if ((dripT -= s.dt) <= 0) { dripT = 2 + Math.random() * 6; tone({ freq: 1400 + Math.random() * 500, to: 700, dur: 0.08, vol: 0.12, pan: Math.random() * 2 - 1 }); }
      return;
    }
    if (s.day > 0.6 && !s.rain && s.biome !== 'desert' && s.biome !== 'snow' && (birdT -= s.dt) <= 0) {
      birdT = (s.biome === 'forest' ? 1.2 : 4) + Math.random() * 4;
      const f = 2200 + Math.random() * 1800, pan = Math.random() * 2 - 1, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) tone({ freq: f * (1 + Math.random() * 0.15), to: f * (0.8 + Math.random() * 0.5), dur: 0.08, vol: 0.06, delay: i * 0.11, pan: pan });
    }
    if (s.day < 0.25 && !s.rain && s.biome !== 'snow' && (cricketT -= s.dt) <= 0) {
      cricketT = 0.7 + Math.random() * 1.5;
      const pan = Math.random() * 2 - 1;
      for (let i = 0; i < 5; i++) tone({ freq: 4300, dur: 0.03, vol: 0.025, delay: i * 0.055, pan: pan });
      if (Math.random() < 0.06) for (let i = 0; i < 2; i++) tone({ freq: 420, to: 340, dur: 0.35, vol: 0.09, delay: i * 0.5, attack: 0.08, pan: pan });
    }
  }

  // tarayıcı sesi ancak ilk dokunuş/tıklamadan sonra açar
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, init, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });

  // araba motoru: devir arttıkça ses incelir (rpm null ise susar)
  let eng = null;
  function engine(rpm, load, hp) {
    if (!ac || ac.state !== 'running') return;
    if (!eng) {
      if (rpm === null) return;
      const a = ac.createOscillator(), b = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; g.gain.value = 0;
      a.connect(f); b.connect(f); f.connect(g); g.connect(master); a.start(); b.start();
      eng = { a: a, b: b, f: f, g: g };
    }
    const t = ac.currentTime;
    if (rpm === null) { eng.g.gain.setTargetAtTime(0, t, 0.08); return; }
    const base = (hp > 500 ? 58 : (hp > 250 ? 46 : 70)) * (1 + rpm * 2.6);
    eng.a.frequency.setTargetAtTime(base, t, 0.05);
    eng.b.frequency.setTargetAtTime(base * 0.502, t, 0.05);
    eng.f.frequency.setTargetAtTime(260 + rpm * 1100 + load * 400, t, 0.05);
    eng.g.gain.setTargetAtTime(0.05 + load * 0.05 + rpm * 0.025, t, 0.1);
  }

  KD.Audio = {
    engine: engine,
    play: play, animal: animal, ambient: ambient,
    setVolume: function (v) { volume = v; if (master) master.gain.value = v; },
    setMusic: function (v) { musicVol = v; if (musicOut) musicOut.gain.value = v; },
    playing: function () { return !!piece; },
    speak: speak,
    setVoice: function (v) { voiceOn = v; if (!v) hushVoice(); },
    playMusic: function () { if (!ac) return; piece = null; musicWait = 0; },
    stopMusic: function () { piece = null; musicWait = 600; if (musicBus) musicBus.gain.setTargetAtTime(0, ac.currentTime, 0.2); },
    quiet: function () { if (!ac) return; hushVoice(); piece = null; musicWait = 6; if (musicBus) musicBus.gain.setTargetAtTime(0, ac.currentTime, 0.15); engine(null); for (const k in loops) loops[k].g.gain.setTargetAtTime(0, ac.currentTime, 0.1); },
    state: function () { return ac ? ac.state : 'yok'; }
  };
})(window.KD || (window.KD = {}));
