// Interactive PheraOS preview. Runs entirely in the page: nothing is stored or sent anywhere.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toastEl = $('#p-toast'); let toastT;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 1800); };

  // Tabs (sidebar), with arrow-key support.
  const tabs = $$('.side [role=tab]');
  const show = (id) => {
    tabs.forEach(t => { const on = t.id === 't-' + id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; const v = $('#' + t.getAttribute('aria-controls')); if (on && v.hidden) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); } v.hidden = !on; });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.id.slice(2)));
    t.addEventListener('keydown', e => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; show(n.id.slice(2)); n.focus();
    });
  });
  $$('[data-go]').forEach(b => b.addEventListener('click', () => show(b.dataset.go)));

  // Home: greeting, date and EXP.
  const now = new Date(), h = now.getHours();
  $('#p-greet').textContent = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  $('#p-date').textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  let exp = 10, level = 1;
  const titles = ['Initiate', 'Apprentice', 'Scholar', 'Adept', 'Sage'];
  const addExp = (n, why) => {
    exp += n;
    while (exp >= 100) { exp -= 100; level++; toast(`Level ${level} reached`); }
    if (n > 0 && why) toast(`+${n} EXP · ${why}`);
    if (n < 0) exp = Math.max(0, exp);
    $('#p-level').textContent = `Level ${level}`;
    $('#p-level').nextElementSibling.textContent = titles[Math.min(level - 1, titles.length - 1)];
    $('#p-bar i').style.width = exp + '%'; $('#p-bar').setAttribute('aria-valuenow', exp);
    $('#p-exp').textContent = `${exp} / 100 EXP`;
  };
  const updateSummary = () => { const left = $$('.tasks input').filter(i => !i.checked).length; $('#p-summary').textContent = left ? `${left} task${left === 1 ? '' : 's'} left today` : 'All tasks done. Nice work.'; };
  $$('.tasks input').forEach(i => i.addEventListener('change', () => { addExp(i.checked ? 10 : -10, i.checked ? 'task done' : ''); updateSummary(); }));
  updateSummary(); addExp(0);

  // Phera Mode: in the preview one second stands for one minute.
  let mins = 25, left = 25 * 60, timer = null;
  const arc = $('#p-arc'), C = 628.3, timeEl = $('#p-time'), startBtn = $('#p-start');
  const draw = () => { const m = Math.floor(left / 60), s = left % 60; timeEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; arc.style.strokeDashoffset = C * (1 - left / (mins * 60)); };
  const stop = () => { clearInterval(timer); timer = null; startBtn.textContent = 'Start session'; };
  const reset = () => { stop(); left = mins * 60; draw(); };
  $$('.seg button').forEach(b => b.addEventListener('click', () => { $$('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); mins = +b.dataset.min; reset(); }));
  startBtn.addEventListener('click', () => {
    if (timer) { stop(); startBtn.textContent = 'Resume'; return; }
    startBtn.textContent = 'Pause';
    timer = setInterval(() => {
      left = Math.max(0, left - 60); draw();
      if (left === 0) { stop(); const g = $('#p-goal').value.trim(); addExp(25, g ? `“${g}” complete` : 'session complete'); setTimeout(reset, 1200); }
    }, 1000);
  });
  $('#p-reset').addEventListener('click', reset);
  draw();

  // Study: flip and rate cards.
  const cards = [
    ["What is Avogadro's constant?", '6.022 × 10²³ particles per mole'],
    ['What does the derivative of sin x equal?', 'cos x'],
    ['Who wrote “Pride and Prejudice”?', 'Jane Austen'],
    ['What is the powerhouse of the cell?', 'The mitochondrion'],
  ];
  let ci = 0, due = 12; const card = $('#p-card');
  const flip = () => card.classList.toggle('flip');
  card.addEventListener('click', flip);
  card.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
  $$('[data-rate]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.rate === 'good') { due = Math.max(0, due - 1); $('#p-due').textContent = due; addExp(2, 'card reviewed'); }
    card.classList.remove('flip');
    setTimeout(() => { ci = (ci + 1) % cards.length; $('#p-q').textContent = cards[ci][0]; $('#p-a').textContent = cards[ci][1]; }, 250);
  }));

  // Desk: a small calculator. Only digits, brackets, a point and + − × ÷ are accepted, then evaluated safely.
  let ex = ''; const exEl = $('#c-ex'), resEl = $('#c-res');
  const calc = (s) => {
    const t = s.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    if (!/^[\d+\-*/(). ]*$/.test(t) || !t) return null;
    // Recursive-descent parser: no eval.
    let i = 0; const peek = () => t[i], eat = c => t[i] === c && ++i;
    const num = () => { let st = i; while (/[\d.]/.test(t[i] || '')) i++; const v = parseFloat(t.slice(st, i)); if (isNaN(v)) throw 0; return v; };
    const fac = () => { if (eat('-')) return -fac(); if (eat('(')) { const v = expr(); if (!eat(')')) throw 0; return v; } return num(); };
    const term = () => { let v = fac(); for (;;) { if (eat('*')) v *= fac(); else if (eat('/')) v /= fac(); else return v; } };
    const expr = () => { let v = term(); for (;;) { if (eat('+')) v += term(); else if (eat('-')) v -= term(); else return v; } };
    try { const v = expr(); if (i !== t.length || !isFinite(v)) return null; return +v.toPrecision(10); } catch { return null; }
  };
  $$('#c-keys button').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k;
    if (k === 'ac') { ex = ''; resEl.textContent = '0'; }
    else if (k === 'del') ex = ex.slice(0, -1);
    else if (k === '=') { const v = calc(ex); resEl.textContent = v === null ? 'Syntax error' : v.toLocaleString(undefined, { maximumFractionDigits: 10 }); }
    else ex += k;
    exEl.textContent = ex;
  }));

  // Page motion. Content is visible by default; these only run when motion is allowed.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nav = $('#nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const hero = $('#hero');
  if (hero) setTimeout(() => hero.classList.add('ready'), 60);
  const items = $$('[data-reveal]');
  if (calm || !('IntersectionObserver' in window)) items.forEach(e => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    items.forEach(e => io.observe(e));
  }
  // The preview window settles from a slight tilt as it scrolls into place.
  const frame = $('#frame');
  if (frame && !calm) {
    let raf = 0;
    const tilt = () => { raf = 0; const r = frame.getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * .85)));
      frame.style.transform = `perspective(1800px) rotateX(${(1 - p) * 9}deg) scale(${.94 + p * .06}) translateY(${(1 - p) * 40}px)`; };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tilt); }, { passive: true }); tilt();
  }
})();
