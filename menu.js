/* Küp Dünya — ana menü yazısı ve yeni dünya ekranının toprak arka planı */
(function (KD) {
  'use strict';
  const SPLASH = ['Senin tasarımın!', 'Kaleni kur!', '60 yeni blok!', '/hastane yaz!', 'Köyüne hoş geldin!', 'Kazmanı kap!'];
  document.getElementById('splash').textContent = SPLASH[Math.floor(Math.random() * SPLASH.length)];
  const n = 16, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  const t = KD.Tex.render({ k: 'dirt', c: [126, 88, 54] }, 5, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 3, k = 0.34 + (((x * 7 + y * 13) % 5) - 2) * 0.015;
    g.fillStyle = 'rgb(' + Math.round(t.col[i] * k) + ',' + Math.round(t.col[i + 1] * k) + ',' + Math.round(t.col[i + 2] * k) + ')';
    g.fillRect(x, y, 1, 1);
  }
  document.getElementById('scr-new').style.setProperty('--dirt', 'url(' + cv.toDataURL() + ')');
})(window.KD || (window.KD = {}));
