/* PheraOS preview: Subjects, Study, Grades and Me. Loads after preview-core.js (PheraPreview) and theme.js (PheraTheme).
   Study uses the app's own FSRS weights, and Grades uses the same weighted arithmetic as the app's planner.
   Sample marks get their weights here, added to PheraPreview.data.results. Nothing is saved: reloading starts again.
   Entering a mark or rating a card changes this page only. */
(function () {
  'use strict';
  var P = window.PheraPreview, T = window.PheraTheme;
  if (!P || !T) return;
  var D = P.data, S = P.state, E = P.esc, DAY = 864e5, MIN = 6e4;
  var SEMESTER = 'Summer session';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  // The app's number format: whole numbers without decimals, otherwise one decimal.
  function num(v) { var r = Math.round(v * 10) / 10; return r === Math.round(r) ? String(Math.round(r)) : r.toFixed(1); }
  function sym(name, cls) { return '<svg class="' + (cls || 'ps-ic') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function dateLong(n) { return P.day(n).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/^(\w+), /, '$1 '); }
  function dateShort(n) { return P.day(n).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function dueText(n) { return n < -1 ? (-n) + ' days ago' : n === -1 ? 'Yesterday' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'; }
  function dueWarn(n) { return n <= 7; }
  function tintStyle(hex) { return 'style="--tint:' + hex + ';--tint-hi:' + mixHex(hex, '#ffffff', .18) + '"'; }
  function mixHex(a, b, k) {
    var p = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
    var x = p(a), y = p(b);
    return '#' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0'); }).join('');
  }
  function subjectById(id) { return D.subject(id); }
  function subName(id) { var s = subjectById(id); return s ? s.name : id; }

  /* ── Assessments and grades: the app's weighted arithmetic ── */
  // Sample marks get a weight (% of the subject) and a date. Their order matches the app's Recent results.
  var MARK_META = {
    'Stoichiometry quiz': { w: 10, due: -6, at: -1 }, 'Mid-session test': { w: 23.5, due: -4, at: -2 },
    'Tutorial presentation': { w: 15, due: -9, at: -3 }, 'Cell structure quiz': { w: 15, due: -12, at: -4 },
    'Problem set 3': { w: 9.5, due: -10, at: -5 }
  };
  D.results.forEach(function (r) { var m = MARK_META[r.title]; if (m) { r.weight = m.w; r.due = m.due; r.at = Date.now() + m.at * DAY; } });

  function assessmentsOf(sid) { return D.assessments.filter(function (a) { return a.subject === sid; }).sort(function (x, y) { return x.due - y.due; }); }
  function marksOf(sid) { return D.results.filter(function (r) { return r.subject === sid && r.weight > 0; }).sort(function (x, y) { return x.due - y.due; }); }

  function stats(sid) {
    var sub = subjectById(sid), marks = marksOf(sid), gw = 0, pts = 0, run = 0, runW = 0, trend = [];
    marks.forEach(function (m) {
      gw += m.weight; pts += m.weight * m.mark / 100; run += m.weight * m.mark; runW += m.weight;
      trend.push({ title: m.title, mark: m.mark, avg: run / runW });
    });
    var tw = gw + assessmentsOf(sid).reduce(function (s, a) { return s + (a.weight || 0); }, 0);
    /* Open weight as the app computes it: unmarked weight inside the grade, plus whatever part of the 100 has no assessment yet. */
    var avg = gw > 0 ? pts / gw * 100 : null, open = (tw - gw) + Math.max(0, 100 - tw), target = sub.target, state = 'none', required = null, best = null;
    if (target != null) {
      if (avg !== null && pts + 1e-9 >= target) state = 'secured';
      else if (open <= 1e-9) { state = 'impossible'; best = pts; }
      else { required = (target - pts) / open * 100; state = required <= 100 + 1e-9 ? 'possible' : 'impossible'; best = pts + open; }
    }
    return { sub: sub, marks: marks, gw: gw, pts: pts, avg: avg, target: target, state: state, required: required, best: best, trend: trend,
      delta: trend.length >= 2 ? trend[trend.length - 1].avg - trend[trend.length - 2].avg : null, tw: tw };
  }
  function statusText(st) {
    if (st.avg === null) {
      var nx = assessmentsOf(st.sub.id).filter(function (a) { return a.due >= 0; })[0];
      return nx ? 'Next: ' + nx.title + ', ' + dateLong(nx.due) : 'No marks yet';
    }
    if (st.target == null) return num(st.gw) + '% of the grade marked';
    if (st.state === 'secured') return 'Target of ' + num(st.target) + '% reached';
    if (st.state === 'possible') return 'Needs ' + num(st.required) + '% on the rest for ' + num(st.target) + '%';
    if (st.state === 'impossible') return num(st.target) + '% is out of reach, best is ' + num(st.best) + '%';
    return num(st.gw) + '% of the grade marked';
  }
  function overall() {
    var rows = D.subjects.map(function (s) { return stats(s.id); }), marked = rows.filter(function (r) { return r.avg !== null; });
    var cr = function (r) { return D.subjects[rows.indexOf(r)].credits; }, all = marked.reduce(function (a, r) { return a + cr(r); }, 0);
    var avg = all ? marked.reduce(function (a, r) { return a + r.avg * cr(r); }, 0) / all : null;   // weighted by credits, as in the app
    var targets = marked.filter(function (r) { return r.target != null; });
    return { rows: rows, marked: marked, avg: avg, targets: targets, met: targets.filter(function (r) { return r.avg + 1e-9 >= r.target; }) };
  }
  function sparkSvg(st) {
    var pts = st.trend, lo = Math.min.apply(null, pts.map(function (p) { return p.avg; })) - 2, hi = Math.max.apply(null, pts.map(function (p) { return p.avg; })) + 2;
    var xy = pts.map(function (p, i) { return [pts.length === 1 ? 32 : 4 + i * 56 / (pts.length - 1), 19 - (p.avg - lo) / Math.max(1, hi - lo) * 16]; });
    var d = xy.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var last = xy[xy.length - 1];
    return '<svg class="ps-spark" viewBox="0 0 64 22" aria-label="Trend: ' + E(pts.map(function (p) { return num(p.avg) + '%'; }).join(', then ')) + '" role="img"><path d="' + d + '"/><circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.2"/></svg>';
  }
  function ringSvg(frac) {
    return '<svg class="pv-ring ps-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="t" cx="50" cy="50" r="45"/><circle class="p" cx="50" cy="50" r="45" pathLength="1" style="--p:' + clamp(frac, 0, 1).toFixed(3) + '"/></svg>';
  }

  /* ── Study: FSRS scheduling, with the app's weights ── */
  var W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  var FACTOR = 19 / 81, DECAY = -0.5;
  function retrievability(el, s) { return Math.pow(1 + FACTOR * el / s, DECAY); }
  function intervalDays(s) { return Math.max(1, Math.round(s / FACTOR * (Math.pow(0.9, 1 / DECAY) - 1))); }
  function d0(g) { return clamp(W[4] - Math.exp((g - 1) * W[5]) + 1, 1, 10); }
  function fsrsNext(mem, el, g) {
    if (!mem) return { s: Math.max(0.1, W[g - 1]), d: d0(g) };
    var r = retrievability(el, mem.s), dd = -W[6] * (g - 3), d1 = mem.d + dd * (10 - mem.d) / 9;
    var d = clamp(W[7] * d0(4) + (1 - W[7]) * d1, 1, 10), s;
    if (el < 1) s = mem.s * Math.exp(W[17] * (g - 3 + W[18]));
    else if (g === 1) s = Math.min(mem.s, W[11] * Math.pow(mem.d, -W[12]) * (Math.pow(mem.s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]));
    else {
      var hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
      s = mem.s * (1 + Math.exp(W[8]) * (11 - mem.d) * Math.pow(mem.s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * hard * easy);
    }
    return { s: Math.max(0.1, s), d: d };
  }
  function ivlLabel(d) { return d === 0 ? '10 min' : d < 30 ? d + ' d' : d < 365 ? Math.round(d / 30) + ' mo' : (d / 365).toFixed(1) + ' y'; }
  function previewIntervals(c) {
    var now = Date.now(), el = c.last ? Math.max(0, (now - c.last) / DAY) : 0, mem = c.last ? { s: c.s, d: c.d } : null;
    return [1, 2, 3, 4].map(function (g) { return g === 1 ? 0 : intervalDays(fsrsNext(mem, el, g).s); });
  }

  var EXTRA = [
    { subject: 'bio', q: 'What is the role of NADH in respiration?', a: 'It carries electrons to the electron transport chain.' },
    { subject: 'bio', q: 'What is osmosis?', a: 'The movement of water across a partly permeable membrane, from low solute concentration to high.' },
    { subject: 'bio', q: 'What does a ribosome build?', a: 'Proteins, by reading the sequence of an mRNA.' },
    { subject: 'bio', q: 'Where is DNA found in a eukaryotic cell?', a: 'In the nucleus, and in mitochondria and chloroplasts.' },
    { subject: 'bio', q: 'What does the Golgi apparatus do?', a: 'It modifies, sorts and packages proteins for transport.' },
    { subject: 'bio', q: 'What is a codon?', a: 'Three bases in mRNA that code for one amino acid.' },
    { subject: 'bio', q: 'What does one turn of the Krebs cycle produce?', a: 'One ATP, three NADH and one FADH2.' },
    { subject: 'bio', q: 'What is a catalyst?', a: 'A substance that speeds up a reaction without being used up.' },
    { subject: 'bio', q: 'How do mitosis and meiosis differ?', a: 'Mitosis makes two identical diploid cells. Meiosis makes four different haploid cells.' },
    { subject: 'bio', q: 'What does chlorophyll do?', a: 'It absorbs light energy for photosynthesis.' },
    { subject: 'chem', q: 'What is an isotope?', a: 'Atoms of one element with different numbers of neutrons.' },
    { subject: 'chem', q: 'What is electronegativity?', a: 'How strongly an atom pulls on the electrons it shares in a bond.' }
  ];
  var deck = [], pending = [], practice = false, practiceList = [], filter = '', flipped = false, expGiven = false;
  (function buildDeck() {
    var now = Date.now(), base = D.cards.concat(EXTRA), id = 0;
    ['bio', 'chem'].forEach(function (sid) {
      var list = base.filter(function (c) { return c.subject === sid; }), reviewN = sid === 'bio' ? 9 : 3;
      list.forEach(function (c, i) {
        var card = { id: ++id, subject: sid, q: c.q, a: c.a, isNew: i >= reviewN, countedDue: i < reviewN, s: 0, d: 5, last: null, due: 0 };
        if (i < reviewN) {
          var ago = reviewN - i + (sid === 'chem' ? 1 : 0);   // older first, so the first card is the oldest due one
          card.s = [2, 3, 5, 8, 4, 6, 9, 3, 7][i % 9];
          card.due = now - ago * DAY; card.last = card.due - card.s * DAY;
        }
        deck.push(card);
      });
    });
    pending = deck.filter(function (c) { return c.countedDue; }).sort(function (x, y) { return x.due - y.due; })
      .concat(deck.filter(function (c) { return c.isNew; }));
  })();
  S.cardsDue = pending.filter(function (c) { return c.countedDue; }).length;

  function listNow() { return practice ? practiceList : pending; }
  function queue() { return listNow().filter(function (c) { return !filter || c.subject === filter; }); }
  function cur() { return queue()[0] || null; }
  function newLeft() { return pending.filter(function (c) { return c.isNew; }).length; }
  Object.defineProperty(S, 'newCards', { get: function () { return practice ? 0 : newLeft(); } });   // Home shows the same number
  function dueFor(sid) { return pending.filter(function (c) { return c.countedDue && (!sid || c.subject === sid); }).length; }

  function rate(g) {
    var c = cur(); if (!c || !flipped) return;
    var now = Date.now();
    if (!practice) {
      var el = c.last ? Math.max(0, (now - c.last) / DAY) : 0, n = fsrsNext(c.last ? { s: c.s, d: c.d } : null, el, g);
      c.s = n.s; c.d = n.d; c.last = now; c.due = now + (g === 1 ? 10 * MIN : intervalDays(n.s) * DAY);
      if (c.countedDue) { c.countedDue = false; S.cardsDue = Math.max(0, S.cardsDue - 1); }
      c.isNew = false; S.reviewed += 1;
      pending.splice(pending.indexOf(c), 1);
      if (g === 1) pending.push(c);
    } else {
      practiceList.splice(practiceList.indexOf(c), 1);
    }
    flipped = false;
    if (!practice && !expGiven) { expGiven = true; P.addExp(10, 'Review session'); }   // addExp emits 'change'
    else P.emit('change');
    renderStudy(true);
  }
  function restartPractice() {
    practice = true; practiceList = deck.slice(); flipped = false; renderStudy(true);
    P.toast('Practice round. These cards don\'t change your counts.');
  }

  function renderStudyStats() {
    var set = function (k, v) { var el = $('[data-stat="' + k + '"]'); if (el) el.textContent = String(v); };
    set('due', S.cardsDue); set('new', practice ? 0 : newLeft()); set('reviewed', S.reviewed);
  }
  function renderChips() {
    var box = $('.ps-study [data-chips]'); if (!box) return;
    if (!box.children.length) {
      box.innerHTML = [{ id: '', name: 'All' }].concat(D.subjects.map(function (s) { return { id: s.id, name: s.name }; }))
        .map(function (x) { return '<button type="button" class="pv-chip" data-filter="' + E(x.id) + '" aria-pressed="false">' + E(x.name) + ' <b data-count></b></button>'; }).join('');
    }
    $$('[data-filter]', box).forEach(function (b) {
      var id = b.getAttribute('data-filter'), n = id ? dueFor(id) : S.cardsDue;
      b.setAttribute('aria-pressed', String(filter === id));
      var cnt = $('[data-count]', b); cnt.textContent = n > 0 ? String(n) : '';
    });
  }
  function controlsHtml(c) {
    if (!flipped) return '<button type="button" class="btn pri" data-show>Show answer</button>';
    var iv = previewIntervals(c);
    return ['Again', 'Hard', 'Good', 'Easy'].map(function (l, k) {
      return '<button type="button" class="btn ps-rate' + (k === 2 ? ' pri' : '') + '" data-rate="' + (k + 1) + '"><b>' + l + '</b><small>' + ivlLabel(iv[k]) + '</small></button>';
    }).join('');
  }
  function renderSession() {
    var box = $('.ps-study [data-session]'); if (!box) return;
    var sec = $('.ps-study'), inDeck = deck.some(function (c) { return !filter || c.subject === filter; });
    if (filter && !inDeck) {
      box.innerHTML = '<div class="ps-done card"><h4>No cards in ' + E(subName(filter)) + ' yet</h4><p>Cards are made in the Library, which is in the app.</p></div>';
      return;
    }
    var c = cur();
    if (!c) {
      box.innerHTML = '<div class="ps-done card">' + sym('s-seal') + '<h4>All caught up</h4><p>' +
        (practice ? 'Practice round finished. Nothing here changed your counts.' : 'Nothing is due in this deck right now.') +
        '</p><button type="button" class="btn" data-restart>Study again</button></div>';
      return;
    }
    var left = queue().length;
    box.innerHTML = '<p class="ps-togo">' + left + ' to go' + (practice ? ' · practice round, not counted' : '') + '</p>' +
      '<div class="ps-stage" role="button" tabindex="0" data-stage>' +
      '<div class="ps-flip' + (flipped ? ' on' : '') + '" data-flip>' +
      '<div class="ps-face front"><span class="ps-face-k">Question</span><p class="ps-face-t">' + E(c.q) + '</p></div>' +
      '<div class="ps-face back"><span class="ps-face-k">Answer</span><p class="ps-face-t">' + E(c.a) + '</p></div>' +
      '</div></div>' +
      '<div class="ps-controls" data-controls>' + controlsHtml(c) + '</div>' +
      '<p class="ps-kbd">Space shows the answer. Then 1 to 4 rates it.</p>';
    if (sec && sec.contains(document.activeElement) && document.activeElement.hasAttribute('data-stage')) $('[data-stage]', box).focus({ preventScroll: true });
  }
  function renderStudy(refocus) {
    renderStudyStats(); renderChips(); renderSession();
    if (refocus) { var st = $('.ps-study [data-stage]'); if (st) st.focus({ preventScroll: true }); }
  }
  function flip(on) {
    var c = cur(); if (!c) return;
    flipped = on;
    var f = $('.ps-study [data-flip]'), st = $('.ps-study [data-stage]');
    if (f) f.classList.toggle('on', on);
    
    var ctl = $('.ps-study [data-controls]'); if (ctl) ctl.innerHTML = controlsHtml(c);
    if (st) st.focus({ preventScroll: true });
  }

  /* ── Subjects: list, coming up, workload and the subject detail ── */
  var openSid = null, wl = { days: 14, hours: 3 };
  var HOURS = { homework: 1, practical: 4, competency: 4, assignment: 8, exam: 12, quiz: 2, lab: 4, presentation: 6, project: 15, other: 4 };
  function kindHours(kind) { var h = HOURS[String(kind).toLowerCase()]; return h == null ? 4 : h; }
  function pressure(days) {
    var need = [], avail = [], labels = [], busyFor = [], dh = wl.hours;
    for (var i = 0; i < days; i++) {
      var wd = P.day(i).getDay(), idx = (wd + 6) % 7;
      var busy = Math.min(14, (D.week[idx] || []).length);              // one hour per listed item: the sample has start times only
      avail[i] = Math.min(dh, Math.max(0, 14 - busy)); need[i] = 0;
      labels[i] = P.day(i).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric' });
    }
    var work = [];
    D.assessments.forEach(function (a) {
      if (a.due < 0 || a.status === 'Submitted') return;
      var hours = kindHours(a.kind), left = a.due, span = clamp(left, 1, 14), start = Math.max(left - span, 0), per = hours / span;
      for (var k = start; k < start + span; k++) if (k < days) need[k] += per;
      if (left < days) work.push({ title: a.title, subject: subName(a.subject), hours: hours, due: a.due, color: subjectById(a.subject).tint });
    });
    var totalNeed = 0, totalAvail = 0, over = 0;
    for (var j = 0; j < days; j++) {
      need[j] = Math.round(need[j] * 10) / 10; totalNeed += need[j]; totalAvail += avail[j];
      if (need[j] > avail[j] + 0.05) over++;
    }
    return { need: need, avail: avail, labels: labels, totalNeed: totalNeed, totalAvail: totalAvail, over: over, work: work, dh: dh };
  }
  function workloadHtml() {
    var p = pressure(wl.days), maxV = Math.max(1, Math.max.apply(null, p.need.concat(p.avail))), dense = wl.days > 31;
    var summary = p.totalNeed === 0 ? 'No open assessments with due dates in this range, so there\'s nothing to plan around yet.'
      : p.over === 0 ? 'About ' + Math.round(p.totalNeed) + ' h of preparation fits in the ' + Math.round(p.totalAvail) + ' h you have. No day is overloaded.'
      : 'About ' + Math.round(p.totalNeed) + ' h of preparation against ' + Math.round(p.totalAvail) + ' h available. ' + p.over + ' day' + (p.over === 1 ? ' needs' : 's need') + ' more than you have; starting earlier or adjusting estimates evens it out.';
    var bars = p.need.map(function (n, i) {
      var o = n > p.avail[i] + 0.05;
      return '<div class="ps-day" title="' + E(p.labels[i]) + ': ' + num(n) + ' h needed, ' + num(p.avail[i]) + ' h available"><div class="ps-day-in"><span class="ps-day-av" style="height:' + (p.avail[i] / maxV * 100).toFixed(1) + '%"></span><span class="ps-day-need' + (o ? ' over' : '') + '" style="height:' + (n / maxV * 100).toFixed(1) + '%"></span></div>' +
        (wl.days <= 14 ? '<span class="ps-day-lab">' + P.day(i).getDate() + '</span>' : '') + '</div>';
    }).join('');
    var ranges = [[7, 'Week'], [14, '2 weeks'], [30, 'Month'], [120, 'Semester']];
    return '<section class="ps-cardbox" aria-labelledby="ps-wl"><div class="ps-wl-top"><h4 class="ps-k" id="ps-wl">' + sym('s-workload') + 'Workload</h4>' +
      '<div class="switch" role="group" aria-label="Range">' + ranges.map(function (r) { return '<button type="button" data-range="' + r[0] + '" aria-pressed="' + (wl.days === r[0]) + '">' + r[1] + '</button>'; }).join('') + '</div></div>' +
      '<p class="ps-wl-sum">' + E(summary) + '</p>' +
      '<div class="ps-bars' + (dense ? ' dense' : '') + '">' + bars + '</div>' +
      '<div class="ps-legend"><span><i style="background:var(--accent)"></i>Study needed</span><span><i style="background:rgba(var(--ink-rgb),.16)"></i>Time available</span><span><i style="background:#F2735A"></i>More than available</span></div>' +
      '<div class="ps-wl-ctl"><span>Study hours a day</span><span class="ps-step"><button type="button" class="btn" data-hours="-0.5" aria-label="Half an hour less">' + sym('s-minus') + '</button><output>' + p.dh.toFixed(1) + '</output><button type="button" class="btn" data-hours="0.5" aria-label="Half an hour more">' + sym('plus') + '</button></span>' +
      '<button type="button" class="ps-link" data-method aria-expanded="false">How is this worked out?</button></div>' +
      '<p class="ps-method" data-method-text hidden>Each open assessment\'s preparation time (a starting guess by type: assignment 8 h, exam 12 h, quiz 2 h, lab 4 h, presentation 6 h, project 15 h, anything else 4 h) is spread evenly over the 14 days before it is due. Available time each day is your study hours or the free time between 8 am and 10 pm after events, whichever is less. It\'s a planning aid, not a prediction.</p>' +
      '</section>';
  }
  function subjectCardHtml(s) {
    var st = stats(s.id), nx = assessmentsOf(s.id).filter(function (a) { return a.due >= 0 && a.status !== 'Submitted'; })[0];
    var cards = D.subjects.filter(function (x) { return x.id === s.id; })[0].cards;
    var topics = s.topics;
    return '<article class="ps-subj" ' + tintStyle(s.tint) + '>' +
      '<div class="ps-subj-top"><span class="ps-tile-ic">' + sym(s.icon) + '</span><div class="ps-subj-meta"><h4><button type="button" class="ps-subj-open" data-open-subj="' + E(s.id) + '">' + E(s.name) + '</button></h4><span class="pv-small">' + E(s.code) + ' · ' + SEMESTER + '</span></div></div>' +
      (nx ? '<div class="ps-line">' + sym(nx.kind === 'Exam' ? 's-exam' : 's-doc') + '<span>' + E(nx.title) + '</span><span class="ps-due' + (dueWarn(nx.due) ? ' ps-warn' : '') + '">' + dueText(nx.due) + '</span></div>' : '<p class="pv-small">Nothing dated coming up</p>') +
      '<div class="ps-stats">' +
      '<div class="ps-stat"><b class="pv-num">' + (st.avg === null ? 'None' : num(st.avg) + '%') + '</b><span>current</span></div>' +
      '<div class="ps-stat"><b class="pv-num">' + E(topics) + '</b><span>topics reviewed</span></div>' +
      '<div class="ps-stat"><b class="pv-num">' + cards + '</b><span>cards</span></div>' +
      '</div></article>';
  }
  function comingHtml() {
    var rows = D.assessments.slice().sort(function (x, y) { return x.due - y.due; }).map(function (a) {
      var s = subjectById(a.subject), meta = [s.name, a.kind, num(a.weight) + '%', dateLong(a.due), a.status].filter(Boolean).join(' · ');
      return '<button type="button" class="ps-arow" data-open-subj="' + E(a.subject) + '"><span class="ps-arow-bar" style="--tint:' + s.tint + '"></span>' +
        '<span class="ps-arow-txt"><b>' + E(a.title) + '</b><span>' + E(meta) + '</span></span>' +
        '<span class="ps-arow-end' + (dueWarn(a.due) ? ' ps-warn' : '') + '">' + dueText(a.due) + '</span></button>';
    }).join('');
    return '<section class="ps-cardbox" aria-labelledby="ps-up"><h4 class="ps-k" id="ps-up">' + sym('s-timeline') + 'Coming up</h4><div class="ps-list">' + (rows || '<p class="ps-empty">Nothing due yet.</p>') + '</div></section>';
  }
  function renderSubjects() {
    var sec = $('.ps-subjects'); if (!sec) return;
    var body = $('[data-body]', sec);
    if (openSid) { body.innerHTML = detailHtml(openSid); return; }
    body.innerHTML = '<div class="ps-subj-grid">' + D.subjects.map(subjectCardHtml).join('') + '</div>' + comingHtml() + workloadHtml();
  }
  function detailHtml(sid) {
    var s = subjectById(sid), st = stats(sid), list = assessmentsOf(sid), cards = deck.filter(function (c) { return c.subject === sid; });
    var rows = list.map(function (a) {
      var meta = [a.kind, num(a.weight) + '%', dateLong(a.due), a.status].filter(Boolean).join(' · ');
      return '<div class="ps-res" style="grid-template-columns:8px minmax(0,1fr) auto"><i style="background:' + s.tint + '"></i><div class="ps-res-t"><span>' + E(a.title) + '</span><small>' + E(meta) + '</small></div><span class="ps-res-p' + (dueWarn(a.due) ? ' ps-warn' : '') + '">' + dueText(a.due) + '</span></div>';
    }).join('');
    var marks = st.marks.map(function (m) { return '<li><span>' + E(m.title) + '</span><span>' + num(m.weight) + '% · ' + num(m.mark) + '%</span></li>'; }).join('');
    return '<div class="ps-detail">' +
      '<button type="button" class="btn ps-back" data-back>' + sym('s-chev-left', 'icon') + 'Subjects</button>' +
      '<div class="ps-dhead"><div class="ps-dname"><span class="ps-dic" ' + tintStyle(s.tint) + '>' + sym(s.icon) + '</span><div><h4>' + E(s.name) + '</h4><p>' + E(s.code) + ' · ' + SEMESTER + '</p></div></div>' +
      '<div class="pv-actions"><button type="button" class="btn" data-study-subj="' + E(sid) + '">Study this subject</button><button type="button" class="btn" data-go="Grades">Grades</button></div></div>' +
      '<div class="ps-dcols"><div>' +
      '<section class="ps-cardbox"><h4 class="ps-k">Assessments</h4><div class="ps-list" style="margin-top:10px">' + (rows || '<p class="ps-empty">No assessments yet.</p>') + '</div></section>' +
      '</div><div>' +
      '<section class="ps-cardbox ps-kv"><h4 class="ps-k">Grades</h4>' +
      '<p style="margin-top:10px">' + num(st.pts) + ' of ' + num(st.gw) + ' marked points secured · ' + num(st.tw) + '% of the grade has a weight</p>' +
      '<p>' + E(statusText(st)) + '</p>' +
      (marks ? '<ul class="ps-gdetail" style="padding:0;margin-top:6px">' + marks + '</ul>' : '') +
      '</section>' +
      '<section class="ps-cardbox ps-kv"><h4 class="ps-k">Topics and cards</h4><p style="margin-top:10px">' + E(s.topics) + ' topics reviewed</p><p>' + cards.length + ' cards, ' + cards.filter(function (c) { return c.countedDue; }).length + ' due</p></section>' +
      '</div></div></div>';
  }

  /* ── Grades ── */
  var openGrade = null;
  function renderGrades() {
    var sec = $('.ps-grades'); if (!sec) return;
    var body = $('[data-body]', sec), o = overall();
    var recent = D.results.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 5);
    var rows = o.rows.map(function (st) {
      var s = st.sub, open = openGrade === s.id;
      var target = st.target != null ? '<b style="left:' + clamp(st.target, 0, 100) + '%"></b>' : '';
      var delta = st.delta == null ? '' : '<span class="ps-delta' + (st.delta < 0 ? ' down' : '') + '">' + sym(st.delta < 0 ? 's-down' : 's-up', 'ps-ic') + num(Math.abs(st.delta)) + '%</span>';
      var spark = st.trend.length >= 2 ? sparkSvg(st) : '';
      var det = st.marks.length || st.target != null ?
        '<div class="ps-gdetail"' + (open ? '' : ' hidden') + '><div class="ps-tgt"><span>Target</span><span class="ps-step"><button type="button" class="btn" data-target="' + s.id + '" data-step="-1" aria-label="Lower target">' + sym('s-minus') + '</button><output>' + (st.target != null ? num(st.target) + '%' : 'none') + '</output><button type="button" class="btn" data-target="' + s.id + '" data-step="1" aria-label="Raise target">' + sym('plus') + '</button></span></div>' +
        '<ul>' + (st.marks.length ? st.marks.map(function (m) { return '<li><span>' + E(m.title) + '</span><span>' + num(m.weight) + '% · ' + num(m.mark) + '%</span></li>'; }).join('') : '<li><span>No marks yet</span></li>') + '</ul>' +
        (st.trend.length ? '<p>Running average after each mark: ' + E(st.trend.map(function (t) { return t.title + ' ' + num(t.avg) + '%'; }).join(', ')) + '</p>' : '') + '</div>' : '';
      return '<div class="ps-grow' + (open ? ' open' : '') + '" ' + tintStyle(s.tint) + '>' +
        '<button type="button" class="ps-grow-main" data-grade="' + s.id + '" aria-expanded="' + open + '">' +
        sym(s.icon) +
        '<span class="ps-gname"><b>' + E(s.name) + '</b><span>' + E(statusText(st)) + '</span></span>' +
        '<span class="ps-meter-wrap"><span class="ps-meter">' + (st.avg === null ? '' : '<i style="width:' + clamp(st.avg, 0, 100).toFixed(1) + '%"></i>') + target + '</span></span>' +
        '<span class="ps-spark-wrap">' + spark + '</span>' +
        '<span class="ps-delta-wrap">' + delta + '</span>' +
        '<span class="ps-gval">' + (st.avg === null ? 'None' : num(st.avg) + '%') + '</span>' +
        '<svg class="ps-gchev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' + det + '</div>';
    }).join('');
    var rec = recent.map(function (r) {
      var s = subjectById(r.subject);
      return '<div class="ps-res" ' + tintStyle(s.tint) + '><i></i><div class="ps-res-t"><span>' + E(r.title) + '</span><small>' + E(s.name) + '</small></div><span class="ps-res-s">' + num(r.mark) + ' / 100</span><span class="ps-res-p">' + num(r.mark) + '%</span></div>';
    }).join('');
    var pct = o.avg === null ? 0 : o.avg;
    body.innerHTML =
      '<section class="ps-cardbox"><div class="ps-ov-row">' +
      '<div class="ps-ringbox">' + ringSvg(pct / 100) + '<div class="ps-ring-t"><b' + (o.avg === null ? ' class="ps-none"' : '') + '>' + (o.avg === null ? 'None' : Math.round(o.avg)) + '</b>' + (o.avg === null ? '' : '<small>%</small>') + '</div></div>' +
      '<div class="ps-overall-txt"><h4>Overall estimate</h4><p>' + (o.marked.length ? 'Weighted by credits across ' + o.marked.length + ' of ' + D.subjects.length + ' subjects' : 'No marks yet') + '</p></div>' +
      '<div class="ps-ontrack"><b>' + o.met.length + '/' + o.targets.length + '</b><span>targets on track</span></div>' +
      '</div></section>' +
      '<section class="ps-cardbox"><div class="ps-subhead"><h4 class="ps-h">Subjects</h4><span class="ps-target-key"><i></i>target</span></div>' + rows + '</section>' +
      '<section class="ps-cardbox"><h4 class="ps-h">Recent results</h4><div style="margin-top:8px">' + (rec || '<p class="ps-empty">Estimates appear once you enter a mark.</p>') + '</div></section>' +
      '<p class="ps-note">Your school\'s own rules, such as scaling, moderation and rounding, may change a final result.</p>';
  }
  function saveMark(form) {
    var err = $('[data-mark-error]', form), f = form.elements, title = f.title.value.trim(), mark = Number(f.mark.value), weight = Number(f.weight.value), sid = f.subject.value;
    var msg = '';
    if (!title) msg = 'Give the assessment a title.';
    else if (f.mark.value === '' || !(mark >= 0 && mark <= 100)) msg = 'The mark is a percentage from 0 to 100.';
    else if (f.weight.value === '' || !(weight > 0 && weight <= 100)) msg = 'The weight is a percentage above 0, up to 100.';
    if (msg) { err.textContent = msg; (msg.indexOf('title') > -1 ? f.title : msg.indexOf('mark') > -1 ? f.mark : f.weight).focus(); return; }
    err.textContent = '';
    D.results.push({ title: title, subject: sid, mark: mark, weight: weight, due: 0, at: Date.now() });
    form.reset(); f.weight.value = '10'; form.hidden = true; setMarkToggle(false);
    P.toast('Mark saved. Estimates updated.');
    P.emit('change');
    var t = $('[data-mark-toggle]'); if (t) t.focus();
  }
  function setMarkToggle(open) { var b = $('[data-mark-toggle]'); if (b) b.setAttribute('aria-expanded', String(open)); }

  /* ── Me: level, streak, activity, achievements, appearance ── */
  var SAMPLE_GOT = { 'First Day': 1, 'One Week Strong': 1, 'First Lock In': 1, 'Ten Focus Sessions': 1, 'First Deck': 1 };
  var ACH = [
    ['First Day', 's-mountain', 'Used PheraOS on your first day', function () { return S.exp > 0; }],
    ['One Week Strong', 'flame', 'A 7-day streak', function () { return S.streak >= 7; }],
    ['30 Days of Momentum', 's-medal', 'A 30-day streak', function () { return S.streak >= 30; }],
    ['100 Days of Intentional Living', 's-sprout', '100 active days in total', function () { return false; }],
    ['First Lock In', 'lock', 'Completed a focus session', function () { return true; }],
    ['Ten Focus Sessions', 's-target', 'Completed 10 focus sessions', function () { return true; }],
    ['Ten Hours of Deep Work', 's-hourglass', '10 hours of completed focus', function () { return false; }],
    ['First Review', 's-cards', 'Reviewed your first flashcard', function () { return S.reviewed >= 1; }],
    ['100 Cards Reviewed', 's-cards', 'Reviewed 100 flashcards', function () { return S.reviewed >= 100; }],
    ['First Deck', 's-stack', 'Created 10 flashcards', function () { return true; }],
    ['First Completed Goal', 's-flag', 'Completed a goal', function () { return false; }],
    ['First Milestone', 's-pin', 'Reached a goal milestone', function () { return false; }],
    ['First Reflection', 'note', 'Wrote a journal entry', function () { return false; }],
    ['Habit Rhythm', 'leaf', 'Logged habits on 7 different days', function () { return false; }]
  ];
  var sampleDate = dateShort(0);
  function levelHtml() {
    var lv = S.level(), frac = lv.into / lv.span;
    return '<section class="ps-cardbox ps-levelcard"><div class="ps-level">' + ringSvg(frac) +
      '<div class="ps-level-c"><small>LEVEL</small><b>' + lv.n + '</b></div></div>' +
      '<div class="ps-lt"><h4>' + E(lv.title) + '</h4><div class="ps-exp"><b>' + S.exp.toLocaleString('en-AU') + '</b><span>EXP total</span></div>' +
      '<p>' + (lv.span - lv.into) + ' EXP to level ' + (lv.n + 1) + ' · ' + S.expToday + ' EXP today</p>' +
      '<p class="ps-small">EXP comes from taking part: tasks, habits, focus, reviews, daily challenges and reflections. A break or a missed day never takes any away.</p></div></section>';
  }
  function streakHtml() {
    return '<section class="ps-cardbox ps-streak"><h4 class="ps-k">' + sym('flame', 'ps-ic') + 'Daily streak</h4>' +
      '<div class="ps-big"><b>' + S.streak + '</b><span>' + (S.streak === 1 ? 'day' : 'days') + '</span></div>' +
      '<dl><div><dt>Longest</dt><dd>' + S.streak + ' days</dd></div><div><dt>Active days</dt><dd>' + S.streak + '</dd></div></dl>' +
      '<p class="pv-small">' + (S.expToday > 0 ? 'Today counts.' : 'Any deliberate action today keeps it going.') + '</p></section>';
  }
  function appearanceHtml() {
    var look = T.look;
    return '<section class="ps-cardbox" aria-labelledby="ps-app"><div class="ps-theme-row"><h4 class="ps-k" id="ps-app">' + sym('s-palette') + 'Appearance</h4>' +
      '<div class="ps-look"><div class="switch" role="group" aria-label="Preview look">' +
      '<button type="button" data-look-set="light" aria-pressed="' + (look === 'light') + '">Light</button>' +
      '<button type="button" data-look-set="dark" aria-pressed="' + (look === 'dark') + '">Dark</button></div>' +
      '<p>A preview control for this website. PheraOS follows macOS light and dark.</p></div></div>' +
      '<div class="ps-themes">' + T.list.map(function (t) {
        var on = T.key === t.key;
        return '<button type="button" class="ps-theme" data-theme-key="' + t.key + '" aria-pressed="' + on + '" aria-label="' + E(t.name) + '"><span class="ps-sw" style="background:' + t.swatch(look) + '"></span><span>' + E(t.name) + '</span></button>';
      }).join('') + '</div></section>';
  }
  function heatHtml() {
    var dow = (P.today.getDay() + 6) % 7, cells = '', active = S.streak;
    for (var c = 0; c < 26; c++) for (var r = 0; r < 7; r++) {
      var off = (c - 25) * 7 + r - dow;
      var cls = off > 0 ? 'ps-cell future' : (off > -active ? 'ps-cell on' : 'ps-cell');
      cells += '<span class="' + cls + '" aria-hidden="true"></span>';
    }
    return '<section class="ps-cardbox"><h4 class="ps-k">' + sym('grid') + 'Activity</h4><div class="ps-heat-wrap" style="margin-top:12px"><div class="ps-heat">' + cells + '</div></div><p class="pv-small" style="margin-top:10px">Days you used PheraOS deliberately, last 26 weeks.</p></section>';
  }
  function achHtml() {
    var got = 0, tiles = ACH.map(function (a) {
      var ok = !!a[3]() || !!SAMPLE_GOT[a[0]];
      if (ok) got++;
      return '<div class="ps-achi' + (ok ? ' got' : '') + '"><span class="ps-achi-ic">' + sym(a[1], 'ps-ic') + '</span><b>' + E(a[0]) + '</b><span>' + (ok ? (SAMPLE_GOT[a[0]] ? sampleDate : 'Today') : E(a[2])) + '</span></div>';
    }).join('');
    return '<section class="ps-cardbox"><div class="ps-ach-h"><h4 class="ps-k">' + sym('s-rosette') + 'Achievements</h4><span class="pv-small">' + got + ' of ' + ACH.length + '</span></div><div class="ps-ach">' + tiles + '</div></section>';
  }
  function renderMe() {
    var sec = $('.ps-me'); if (!sec) return;
    var body = $('[data-body]', sec);
    body.innerHTML = '<div class="ps-me-top">' + levelHtml() + streakHtml() + '</div>' + '<div data-appearance>' + appearanceHtml() + '</div>' + heatHtml() + achHtml();
  }
  function renderAppearance() {
    var box = $('.ps-me [data-appearance]'); if (!box) return;
    var key = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-theme-key');
    var lookBtn = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-look-set');
    box.innerHTML = appearanceHtml();
    if (key) { var b = $('[data-theme-key="' + key + '"]', box); if (b) b.focus({ preventScroll: true }); }
    if (lookBtn) { var l = $('[data-look-set="' + lookBtn + '"]', box); if (l) l.focus({ preventScroll: true }); }
  }

  /* ── Wiring ── */
  function sectionOn(name) { var s = $('[data-page="' + name + '"]'); return s && !s.hidden ? s : null; }
  function renderAll() { renderSubjects(); renderGrades(); renderMe(); renderStudyStats(); renderChips(); }

  // Subjects
  var subjSec = $('.ps-subjects');
  if (subjSec) subjSec.addEventListener('click', function (e) {
    var t = e.target.closest('[data-open-subj],[data-back],[data-range],[data-hours],[data-method],[data-study-subj],[data-go]'); if (!t) return;
    if (t.hasAttribute('data-open-subj')) { openSid = t.getAttribute('data-open-subj'); renderSubjects(); var h = $('[data-back]', subjSec); if (h) h.focus(); }
    else if (t.hasAttribute('data-back')) { openSid = null; renderSubjects(); $('.ps-subj-open') && $('.ps-subj-open').focus(); }
    else if (t.hasAttribute('data-range')) { wl.days = Number(t.getAttribute('data-range')); renderSubjects(); $('[data-range="' + wl.days + '"]', subjSec).focus(); }
    else if (t.hasAttribute('data-hours')) { wl.hours = clamp(Math.round((wl.hours + Number(t.getAttribute('data-hours'))) * 2) / 2, 0.5, 12); renderSubjects(); $('[data-hours="' + t.getAttribute('data-hours') + '"]', subjSec).focus(); }
    else if (t.hasAttribute('data-method')) { var m = $('[data-method-text]', subjSec); m.hidden = !m.hidden; t.setAttribute('aria-expanded', String(!m.hidden)); }
    else if (t.hasAttribute('data-study-subj')) { filter = t.getAttribute('data-study-subj'); flipped = false; P.go('Study'); }
    else if (t.hasAttribute('data-go')) P.go(t.getAttribute('data-go'));
  });

  // Study
  var studySec = $('.ps-study');
  if (studySec) studySec.addEventListener('click', function (e) {
    var t = e.target.closest('[data-filter],[data-show],[data-rate],[data-stage],[data-restart]'); if (!t) return;
    if (t.hasAttribute('data-filter')) { filter = t.getAttribute('data-filter'); flipped = false; renderStudy(false); $('[data-filter="' + filter + '"]', studySec).focus(); }
    else if (t.hasAttribute('data-show')) flip(true);
    else if (t.hasAttribute('data-rate')) rate(Number(t.getAttribute('data-rate')));
    else if (t.hasAttribute('data-stage')) flip(!flipped);
    else if (t.hasAttribute('data-restart')) restartPractice();
  });
  document.addEventListener('keydown', function (e) {
    var sec = $('.ps-study'); if (!sec || sec.hidden || !sec.contains(document.activeElement)) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = document.activeElement;
    if (e.key === ' ' || e.key === 'Spacebar') {
      if (t.tagName === 'BUTTON' || t.tagName === 'A' || t.tagName === 'INPUT' || t.tagName === 'SELECT') return;
      e.preventDefault(); if (!flipped && cur()) flip(true);
    } else if (e.key === 'Enter' && t.hasAttribute('data-stage')) { e.preventDefault(); flip(!flipped); }
    else if (/^[1-4]$/.test(e.key) && flipped) { e.preventDefault(); rate(Number(e.key)); }
  });

  // Grades
  var gradeSec = $('.ps-grades');
  if (gradeSec) {
    var sel = $('[data-mark-subject]', gradeSec);
    if (sel) sel.innerHTML = D.subjects.map(function (s) { return '<option value="' + E(s.id) + '">' + E(s.name) + '</option>'; }).join('');
    var form = $('[data-mark-form]', gradeSec), toggle = $('[data-mark-toggle]', gradeSec);
    toggle.addEventListener('click', function () {
      var open = form.hidden; form.hidden = !open; toggle.setAttribute('aria-expanded', String(open));
      if (open) $('input[name="title"]', form).focus();
    });
    $('[data-mark-cancel]', form).addEventListener('click', function () { form.hidden = true; setMarkToggle(false); toggle.focus(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); saveMark(form); });
    gradeSec.addEventListener('click', function (e) {
      var t = e.target.closest('[data-grade],[data-target]'); if (!t) return;
      if (t.hasAttribute('data-grade')) { var id = t.getAttribute('data-grade'); openGrade = openGrade === id ? null : id; renderGrades(); $('[data-grade="' + id + '"]', gradeSec).focus(); }
      else {
        var sid = t.getAttribute('data-target'), subj = subjectById(sid), step = Number(t.getAttribute('data-step'));
        var v = clamp((subj.target == null ? 0 : subj.target) + step, 0, 100);
        subj.target = v === 0 ? null : v; P.emit('change');
        openGrade = sid; renderGrades();
        $('[data-target="' + sid + '"][data-step="' + step + '"]', gradeSec).focus();
      }
    });
  }

  // Me
  var meSec = $('.ps-me');
  if (meSec) meSec.addEventListener('click', function (e) {
    var t = e.target.closest('[data-theme-key],[data-look-set]'); if (!t) return;
    if (t.hasAttribute('data-theme-key')) T.set(t.getAttribute('data-theme-key'));
    else T.setLook(t.getAttribute('data-look-set'));
  });
  document.addEventListener('pheratheme', function () { renderAppearance(); renderSubjects(); });

  // Toasts for buttons that aren't built in the preview
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-toast]'); if (t) P.toast(t.getAttribute('data-toast'));
  });

  P.on('change', function () { renderSubjects(); renderGrades(); renderMe(); renderStudyStats(); renderChips(); });
  P.on('page', function (id) {
    if (id === 'Subjects') renderSubjects();
    if (id === 'Grades') renderGrades();
    if (id === 'Me') renderMe();
    if (id === 'Study') { renderStudy(false); }
  });

  renderAll(); renderSession();
  // Shared with other preview pages, so any page that shows a subject's estimate uses the same arithmetic.
  P.subjectStats = stats;
})();
