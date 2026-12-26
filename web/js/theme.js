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

  btn.addEventListener('click', function () {
    var before = useEl && useEl.getAttribute('href');
    mode = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    smooth(paint);
    // fade out, swap, fade in. When Auto and the chosen theme share an icon, only the text fades.
    var sameIcon = INFO[mode === 'auto' ? resolve(mode) : mode].icon === before;
    btn.classList.add('fx'); btn.classList.toggle('fx-text', sameIcon);
    clearTimeout(btn._fx);
    btn._fx = setTimeout(function () { paintBtn(); btn.classList.remove('fx'); }, 120);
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
