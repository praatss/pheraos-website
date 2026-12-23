/* PheraOS homepage behaviour: the theme dock, the light and dark controls, and small reveals.
   Uses PheraTheme from theme.js. The app preview has its own picker; both stay in step through the 'pheratheme' event. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('ready');
  var T = window.PheraTheme;
  if (!T) return;

  var picker = document.getElementById('themes');
  var nameEl = document.getElementById('theme-name');
  var looks = document.querySelectorAll('[data-look-set]');
  var toggle = document.getElementById('look-toggle');

  // One button per theme, built from the same list the app uses.
  if (picker) {
    T.list.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.key = t.key;
      b.setAttribute('aria-label', t.name);
      b.title = t.name;
      picker.appendChild(b);
    });
  }

  function sync() {
    var look = T.look, current = T.find(T.key);
    if (picker) {
      Array.prototype.forEach.call(picker.children, function (b) {
        var t = T.find(b.dataset.key);
        b.setAttribute('aria-pressed', String(t.key === T.key));
        b.style.setProperty('--sw', t.swatch(look));
      });
    }
    if (nameEl && current) nameEl.textContent = current.name;
    Array.prototype.forEach.call(looks, function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.lookSet === look));
    });
    if (toggle) {
      var next = look === 'dark' ? 'light' : 'dark';
      toggle.dataset.next = next;
      toggle.setAttribute('aria-label', 'Switch to ' + next + ' look');
    }
  }

  if (picker) picker.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-key]');
    if (b) T.set(b.dataset.key);
  });
  Array.prototype.forEach.call(looks, function (b) {
    b.addEventListener('click', function () { T.setLook(b.dataset.lookSet); });
  });
  if (toggle) toggle.addEventListener('click', function () { T.setLook(toggle.dataset.next); });
  document.addEventListener('pheratheme', sync);
  sync();

  // Small reveals. Anything not revealed here is shown by the fallback in the head after a moment.
  var items = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    Array.prototype.forEach.call(items, function (el) { io.observe(el); });
  } else {
    Array.prototype.forEach.call(items, function (el) { el.classList.add('in'); });
  }
})();
