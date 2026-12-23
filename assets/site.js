/* PheraOS homepage behaviour: the themes, the navigation and small reveals.
   Uses PheraTheme from theme.js. The app preview has its own picker; both stay in step through the 'pheratheme' event. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('ready');
  var T = window.PheraTheme;
  if (!T) return;

  var picker = document.getElementById('themes');
  var nameEl = document.getElementById('theme-name');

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
    centre();
  }

  // On phones the themes sit in one sliding row. Keep the chosen one in view.
  function centre() {
    var b = picker && picker.querySelector('[aria-pressed="true"]');
    if (!b || picker.scrollWidth <= picker.clientWidth) return;
    var p = picker.getBoundingClientRect(), r = b.getBoundingClientRect();
    picker.scrollLeft += r.left + r.width / 2 - p.left - p.width / 2;
  }

  if (picker) picker.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-key]');
    if (b) T.set(b.dataset.key);
  });
  document.addEventListener('pheratheme', sync);
  sync();

  // The navigation turns into a glass capsule once the page has moved.
  var nav = document.querySelector('.site-nav');
  function stick() { nav.classList.toggle('stuck', scrollY > 8); }
  if (nav) { addEventListener('scroll', stick, { passive: true }); stick(); }

  // A link to one of the questions opens its answer.
  function answer() {
    var d = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (d && d.tagName === 'DETAILS') { d.open = true; d.scrollIntoView({ block: 'start' }); }
  }
  addEventListener('hashchange', answer);
  answer();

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
