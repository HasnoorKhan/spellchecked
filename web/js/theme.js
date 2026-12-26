/* Theme control: one button that cycles Auto -> Light -> Dark -> Auto.
   - Auto (default) follows the device setting and changes live when the device switches.
   - Light and Dark are saved in localStorage ('theme'); Auto stores nothing.
   - The saved choice is applied before first paint by the inline script in <head>;
     this file only wires up the button and keeps Auto in sync with the system. */
(function () {
  'use strict';
  var root = document.documentElement;
  var btn = document.getElementById('themeSwitch');
  var meta = document.querySelector('meta[name="theme-color"]');
  if (!btn) return;

  var ORDER = ['auto', 'light', 'dark'];
  var INFO = {
    auto:  { label: 'Auto',  icon: '#i-monitor', name: 'Auto (matches your device)' },
    light: { label: 'Light', icon: '#i-sun',     name: 'Light' },
    dark:  { label: 'Dark',  icon: '#i-moon',    name: 'Dark' }
  };
  var useEl = btn.querySelector('use');
  var labelEl = btn.querySelector('.theme-label');
  var query = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  var mode = ORDER.indexOf(root.dataset.themeMode) > -1 ? root.dataset.themeMode : 'auto';

  function resolve(m) {
    if (m === 'light' || m === 'dark') return m;
    return query && query.matches ? 'light' : 'dark';
  }

  function paint() {
    var theme = resolve(mode);
    var next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    root.dataset.theme = theme;
    root.dataset.themeMode = mode;
    btn.dataset.mode = mode;
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f5fc' : '#000000');
  }

  // the button's own icon, label and tooltip (changed separately so they can fade)
  function paintBtn() {
    var theme = resolve(mode);
    var next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    if (useEl) useEl.setAttribute('href', INFO[mode === 'auto' ? theme : mode].icon);
    if (labelEl) labelEl.textContent = INFO[mode].label;
    var text = 'Theme: ' + INFO[mode].name + '. Switch to ' + INFO[next].name + '.';
    btn.setAttribute('aria-label', text);
    btn.setAttribute('title', text);
  }

  // Smooth change: cross-fade the whole page (View Transitions), else fade colours with CSS.
  function smooth(fn) {
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || resolve(mode) === root.dataset.theme) { fn(); return; }
    if (document.startViewTransition) { document.startViewTransition(fn); return; }
    root.classList.add('theme-fade');
    fn();
    setTimeout(function () { root.classList.remove('theme-fade'); }, 700);
  }


  /* Particle swap: the old icon + text break into particles and scatter, the new ones
     are rebuilt from particles. Same animation on every switch. */
  var pcv = null, pctx = null, pbusy = false;
  function sample(iconId) {                      // -> Promise of {parts, w, h, ox, oy} for what the button shows now
    var b = btn.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var ic = btn.querySelector('.ic').getBoundingClientRect(), lb = labelEl.getBoundingClientRect();
    var cs = getComputedStyle(btn), lcs = getComputedStyle(labelEl);
    var c = document.createElement('canvas'); c.width = Math.ceil(b.width * dpr); c.height = Math.ceil(b.height * dpr);
    var g = c.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = lcs.color; g.font = lcs.fontWeight + ' ' + lcs.fontSize + ' ' + lcs.fontFamily; g.textBaseline = 'middle';
    g.fillText(labelEl.textContent, lb.left - b.left, lb.top - b.top + lb.height / 2 + 0.5);
    var sym = document.querySelector(iconId), svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' + cs.color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (sym ? sym.innerHTML : '') + '</svg>';
    return new Promise(function (res) {
      var img = new Image();
      img.onload = function () {
        g.drawImage(img, ic.left - b.left, ic.top - b.top, ic.width, ic.height);
        var px = g.getImageData(0, 0, c.width, c.height).data, parts = [], step = Math.max(1, Math.round(1.6 * dpr));
        for (var y = 0; y < c.height; y += step) for (var x = 0; x < c.width; x += step) {
          var a = px[(y * c.width + x) * 4 + 3];
          if (a > 90) parts.push({ x: x / dpr, y: y / dpr, a: a / 255 });
        }
        res({ parts: parts, w: b.width, h: b.height, color: lcs.color });
      };
      img.onerror = function () { res({ parts: [], w: b.width, h: b.height, color: lcs.color }); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function ensureCanvas(w, h) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!pcv) { pcv = document.createElement('canvas'); pcv.className = 'theme-particles'; pcv.setAttribute('aria-hidden', 'true'); btn.appendChild(pcv); pctx = pcv.getContext('2d'); }
    pcv.width = Math.ceil(w * dpr); pcv.height = Math.ceil(h * dpr); pcv.style.width = w + 'px'; pcv.style.height = h + 'px';
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function run(ms, draw) {
    return new Promise(function (res) {
      var t0 = performance.now();
      (function f(now) { var t = Math.min(1, (now - t0) / ms); draw(t); if (t < 1) requestAnimationFrame(f); else res(); })(t0);
    });
  }
  function particleSwap() {
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || pbusy) { paintBtn(); return; }
    pbusy = true;
    var curIcon = useEl.getAttribute('href');
    sample(curIcon).then(function (old) {
      ensureCanvas(old.w, old.h); btn.classList.add('pfx');
      old.parts.forEach(function (p) { var ang = Math.random() * 6.283, sp = 8 + Math.random() * 26; p.vx = Math.cos(ang) * sp; p.vy = Math.sin(ang) * sp - 6; p.d = Math.random() * .35; });
      return run(320, function (t) {
        pctx.clearRect(0, 0, old.w, old.h); pctx.fillStyle = old.color;
        old.parts.forEach(function (p) {
          var k = Math.max(0, (t - p.d) / (1 - p.d)), e = k * k;
          pctx.globalAlpha = p.a * (1 - k); pctx.beginPath(); pctx.arc(p.x + .8 + p.vx * e * 2, p.y + .8 + p.vy * e * 2, .9, 0, 6.2832); pctx.fill();
        });
        pctx.globalAlpha = 1;
      }).then(function () { paintBtn(); return sample(useEl.getAttribute('href')); });
    }).then(function (nw) {
      ensureCanvas(nw.w, nw.h);
      nw.parts.forEach(function (p) { var ang = Math.random() * 6.283, r = 10 + Math.random() * 30; p.sx = Math.cos(ang) * r; p.sy = Math.sin(ang) * r; p.d = Math.random() * .22; });
      return run(400, function (t) {
        pctx.clearRect(0, 0, nw.w, nw.h); pctx.fillStyle = nw.color;
        nw.parts.forEach(function (p) {
          var k = Math.max(0, Math.min(1, (t - p.d) / (1 - p.d))), e = 1 - Math.pow(1 - k, 5);
          pctx.globalAlpha = p.a * Math.min(1, k * 2.5); pctx.beginPath(); pctx.arc(p.x + .8 + p.sx * (1 - e), p.y + .8 + p.sy * (1 - e), .9, 0, 6.2832); pctx.fill();
        });
        pctx.globalAlpha = 1;
      });
    }).catch(function () { paintBtn(); }).then(function () {
      // hand over to the real icon and text with a short cross-fade (no pop)
      btn.classList.remove('pfx'); if (pcv) pcv.style.opacity = '0';
      setTimeout(function () { if (pctx) pctx.clearRect(0, 0, pcv.width, pcv.height); if (pcv) pcv.style.opacity = ''; pbusy = false; }, 200);
    });
  }

  btn.addEventListener('click', function () {
    var before = useEl && useEl.getAttribute('href');
    mode = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    smooth(paint);
    particleSwap();
    try {
      if (mode === 'auto') localStorage.removeItem('theme');
      else localStorage.setItem('theme', mode);
    } catch (err) { /* private mode: the choice just isn't remembered */ }
  });

  // follow the device while in Auto
  function onSystemChange() { if (mode === 'auto') { smooth(paint); paintBtn(); } }
  if (query) {
    if (query.addEventListener) query.addEventListener('change', onSystemChange);
    else if (query.addListener) query.addListener(onSystemChange);
  }

  paint();
  paintBtn();
})();
