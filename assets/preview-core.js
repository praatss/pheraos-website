/* The PheraOS preview: navigation, sample data and shared state. The pages themselves are in index.html (`[data-page]`),
   with their behaviour in preview-home.js and preview-study.js. Nothing here is saved or sent anywhere; reloading the page starts again.

   PheraPreview.go('Study')                open a page by the app's own page id
   PheraPreview.data                       sample subjects, assessments, tasks, events and cards, dated from today
   PheraPreview.state                      {exp, streak, tasksDone, cardsDue}
   PheraPreview.addExp(5, 'Task done')     adds EXP and shows a small capsule
   PheraPreview.toast('text')
   PheraPreview.on('change' | 'page', fn)  'change' after state changes, 'page' with the page id after navigation
   PheraPreview.day(n) / .when(n)          a Date n days from today / 'Today', 'Tomorrow', 'In 3 days'
   PheraPreview.esc(text)                  escape text before putting it in HTML
   PheraPreview.icon('name')               <svg> markup for a symbol with id "i-name" */
(function () {
  'use strict';
  var root = document.getElementById('preview-app'); if (!root) return;
  // The same sections, pages and order as the app's sidebar (PerfNative.swift).
  var SECTIONS = [
    [['Home', 'house', [['Home', 'Today'], ['Daily', 'Daily']]], ['Phera Mode', 'scope', [['Session', 'Phera Mode'], ['Lock In', 'Lock In']]]],
    [['Planner', 'calendar', [['Week', 'My Week'], ['Goals', 'Goals']]], ['Subjects', 'cap', [['Overview', 'Subjects'], ['Learn hub', 'Learn Hub']]],
     ['Study', 'book', [['Review', 'Study'], ['Learn', 'Learn'], ['Skill Tree', 'Skill Tree'], ['Concept Map', 'Concept Map']]],
     ['Desk', 'ruler', [['Grades', 'Grades'], ['Browser', 'Focus Browser'], ['Research', 'Research'], ['Exam Season', 'Exam Season'], ['Lectures', 'Lecture Companion'], ['Tools', 'Tools']]]],
    [['Friends', 'people', [['Messages', 'Messages'], ['Groups', 'Groups'], ['Friends', 'Friends']]], ['Knowledge', 'note', [['Notes', 'Notes']]],
     ['Intelligence', 'sparkles', [['Assistant', 'Assistant'], ['Coaches', 'Coaches']]],
     ['Progress', 'chart', [['Momentum', 'Momentum'], ['Debrief', 'Weekly Debrief'], ['Reflect', 'Reflect'], ['Insights', 'Insights'], ['Me', 'Me']]]]
  ];
  // What each page not built here is for, in the app.
  var ABOUT = {
    'Daily': 'Trivia, quick maths, word power and logic, new every morning, with a weekly challenge.',
    'Lock In': 'A plain focus timer with presets, breaks and your own block list.',
    'Goals': 'Goals with milestones and progress you can see.', 'Learn Hub': 'Topics and saved material for each subject.',
    'Learn': 'Quizzes, recall and practice exams from your own material.', 'Skill Tree': 'What you know in each subject, and what to learn next.', 'Concept Map': 'How the ideas in a subject connect.',
    'Focus Browser': 'A study browser with tabs, bookmarks and find on page.', 'Research': 'Sources, quotes and notes for an assignment.', 'Exam Season': 'A plan for the weeks before your exams.', 'Lecture Companion': 'Timestamped notes alongside a recording.', 'Tools': 'Timers, word count and a scratchpad.',
    'Messages': 'Still in development, and not part of the beta.', 'Groups': 'Still in development, and not part of the beta.', 'Friends': 'Still in development, and not part of the beta.',
    'Notes': 'Notes with tags and links between them.', 'Assistant': 'Optional AI help from a provider you choose. It\'s off until you set it up.', 'Coaches': 'Optional AI coaches for planning and studying.',
    'Momentum': 'How your study is trending over time.', 'Weekly Debrief': 'A short look back at the week.', 'Reflect': 'Quick notes on what got in the way.', 'Insights': 'Patterns in when and how you study.',
    'Settings': 'Education, focus, integrations, privacy and your data.'
  };

  var DAY = 864e5, today = new Date(); today.setHours(0, 0, 0, 0);
  function day(n) { var d = new Date(today); d.setDate(d.getDate() + n); return d; }
  function when(n) { return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function icon(n) { return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }

  // Made up for the preview. `tint` colours match the subject colours used in the app.
  var data = {
    subjects: [
      { id: 'bio', name: 'Biology', code: 'BIOL101', credits: 6, tint: '#34C77B', icon: 'leaf', grade: 84, target: 80, need: 79.3, topics: '2/4', cards: 14 },
      { id: 'chem', name: 'Chemistry', code: 'CHEM102', credits: 6, tint: '#A56BFF', icon: 'flask', grade: 68, target: 72, need: 72.4, topics: '2/2', cards: 4 },
      { id: 'math', name: 'Mathematics', code: 'MATH110', credits: 6, tint: '#4C8DFF', icon: 'fx', grade: 74.6, target: 75, need: 75.2, topics: '2/2', cards: 0, trend: -6.4 },
      { id: 'hist', name: 'Modern History', code: 'HIST120', credits: 6, tint: '#FF9F45', icon: 'museum', grade: 79, target: 78, need: 77.8, topics: '1/1', cards: 0 }
    ],
    assessments: [
      { title: 'Problem set 4', subject: 'math', kind: 'Assignment', weight: 10, due: 1, status: 'In progress' },
      { title: 'Enzyme lab report', subject: 'bio', kind: 'Report', weight: 20, due: 3, status: 'In progress' },
      { title: 'Titration practical', subject: 'chem', kind: 'Practical', weight: 20, due: 5 },
      { title: 'Source analysis essay', subject: 'hist', kind: 'Essay', weight: 30, due: 8 },
      { title: 'Final exam', subject: 'bio', kind: 'Exam', weight: 45, due: 30 }
    ],
    results: [
      { title: 'Stoichiometry quiz', subject: 'chem', mark: 68 }, { title: 'Mid-session test', subject: 'math', mark: 72 }, { title: 'Tutorial presentation', subject: 'hist', mark: 79 },
      { title: 'Cell structure quiz', subject: 'bio', mark: 84 }, { title: 'Problem set 3', subject: 'math', mark: 81 }
    ],
    tasks: [
      { title: 'Read chapter 7, cell respiration', done: false }, { title: 'Problem set 4, questions 6 to 10', done: false },
      { title: 'Email tutor about essay sources', done: false }, { title: 'Finish enzyme lab graphs', done: true }
    ],
    // One list per weekday, Monday first.
    week: [
      [['09:00', 'Biology lecture'], ['14:00', 'Study group']], [['11:00', 'Mathematics tutorial']], [['10:00', 'Biology lab'], ['19:30', 'Essay planning']],
      [['09:00', 'Mathematics lecture'], ['13:00', 'Chemistry practical']], [['10:00', 'History seminar']], [['10:00', 'Revision block']], []
    ],
    cards: [
      { subject: 'bio', q: 'What does ATP synthase make?', a: 'ATP, using the flow of protons across the membrane.' },
      { subject: 'bio', q: 'What is an allosteric site?', a: 'A place on an enzyme, away from the active site, where a molecule can bind and change its shape.' },
      { subject: 'bio', q: 'Where does glycolysis happen?', a: 'In the cytoplasm.' },
      { subject: 'chem', q: 'What does a buffer do?', a: 'It resists changes in pH.' },
      { subject: 'bio', q: 'What does an enzyme do to activation energy?', a: 'It lowers it, so the reaction happens faster.' },
      { subject: 'chem', q: 'What is a mole?', a: 'The amount of a substance that contains 6.022 × 10²³ particles.' }
    ]
  };
  data.subject = function (id) { return data.subjects.filter(function (s) { return s.id === id; })[0]; };
  var state = { exp: 1155, streak: 12, expToday: 55, cardsDue: 12, reviewed: 0 };
  var LEVELS = ['Initiate', 'Builder', 'Momentum', 'Focused', 'Architect', 'Vanguard', 'Luminary', 'Paragon'];
  /* Level n starts at 100·n·(n−1)/2 EXP, as in the app. */
  state.level = function () { var n = 1; while (state.exp >= 50 * n * (n + 1)) n++; var from = 50 * n * (n - 1); return { n: n, title: LEVELS[Math.min(n, LEVELS.length) - 1], into: state.exp - from, span: 100 * n }; };

  var subs = { change: [], page: [] };
  function on(e, f) { subs[e].push(f); }
  function emit(e, v) { subs[e].forEach(function (f) { f(v); }); }
  var toastEl = root.querySelector('.pv-toast'), toastT;
  function toast(t) { if (!toastEl) return; toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200); }
  function addExp(n, why) { state.exp += n; state.expToday += n; emit('change'); toast((n < 0 ? '\u2212' : '+') + Math.abs(n) + ' EXP' + (why ? ' · ' + why : '')); }

  /* ── Sidebar, switcher and pages ── */
  var side = root.querySelector('.pv-side-list'), sw = root.querySelector('.pv-switch'), view = root.querySelector('.pv-view'), settings = root.querySelector('[data-settings]');
  var last = { Progress: 'Me' }, current = '';   // Progress opens on Me here, the page with the themes
  side.innerHTML = SECTIONS.map(function (g) { return '<div class="pv-group">' + g.map(function (s) { return '<button type="button" class="pv-row" data-section="' + s[0] + '" title="' + s[0] + '">' + icon(s[1]) + '<span>' + s[0] + '</span></button>'; }).join('') + '</div>'; }).join('');
  function sectionOf(id) { var r = null; SECTIONS.forEach(function (g) { g.forEach(function (s) { if (s[2].some(function (p) { return p[1] === id; })) r = s; }); }); return r; }
  function sectionNamed(n) { var r = null; SECTIONS.forEach(function (g) { g.forEach(function (s) { if (s[0] === n) r = s; }); }); return r; }
  function go(id) {
    if (id === current) return;
    var sec = sectionOf(id), refocus = sw.contains(document.activeElement); current = id; if (sec) last[sec[0]] = id;
    root.querySelectorAll('.pv-row').forEach(function (b) { var on = b.hasAttribute('data-settings') ? id === 'Settings' : sec && b.dataset.section === sec[0]; if (on) { b.setAttribute('aria-current', 'page'); } else b.removeAttribute('aria-current'); });
    sw.hidden = !sec || sec[2].length < 2;
    sw.innerHTML = sec ? sec[2].map(function (p) { return '<button type="button" data-id="' + p[1] + '"' + (p[1] === id ? ' aria-current="page"' : '') + '>' + p[0] + '</button>'; }).join('') : '';
    var hit = null;
    view.querySelectorAll('[data-page]').forEach(function (p) { p.hidden = p.dataset.page !== id; if (!p.hidden) hit = p; });
    var empty = view.querySelector('.pv-empty'); empty.hidden = !!hit;
    if (!hit) {
      var label = sec ? (sec[2].length > 1 ? sec[2].filter(function (p) { return p[1] === id; })[0][0] : sec[0]) : 'Settings';
      empty.innerHTML = '<div class="pv-empty-in">' + icon(sec ? sec[1] : 'gear') + '<h3>' + esc(label) + '</h3><p>' + esc(ABOUT[id] || '') + '</p><p class="soft">This page isn\'t in the website preview.</p><div class="pv-actions">' + (id === 'Settings' ? '<button type="button" class="btn pri" data-go="Me">Change the theme</button>' : '') + '<button type="button" class="btn" data-go="Today">Back to Home</button></div></div>';
    }
    root.setAttribute('data-current', id); view.scrollTop = 0; centre(sw); centre(side.parentNode);
    if (refocus) { var c = sw.querySelector('[aria-current]'); if (c) c.focus(); }
    emit('page', id);
  }
  // On narrow screens the tab bar and the switcher slide sideways. Keep the current page in view.
  function centre(box) {
    var a = box.querySelector('[aria-current]'); if (!a || box.scrollWidth <= box.clientWidth) return;
    var b = box.getBoundingClientRect(), r = a.getBoundingClientRect();
    box.scrollLeft += r.left + r.width / 2 - b.left - b.width / 2;
  }
  // On touch screens the site's top bar can cover the preview after a tap, for example when the keyboard has moved the page. Bring it back.
  function reveal() {
    if (matchMedia('(pointer:coarse)').matches && root.getBoundingClientRect().top < 70) root.scrollIntoView({ block: 'start' });
  }
  function collapse(c) {
    var b = root.querySelector('[data-collapse]'); root.classList.toggle('collapsed', c);
    if (b) { b.setAttribute('aria-expanded', String(!c)); b.setAttribute('aria-label', c ? 'Expand sidebar' : 'Collapse sidebar'); }
  }
  // As in the app, the sidebar becomes icons when the window gets narrower than 900 points. The button still opens it.
  var narrow = false;
  if (window.ResizeObserver) new ResizeObserver(function (en) { var n = en[0].contentRect.width < 900; if (n !== narrow) { narrow = n; collapse(n); } }).observe(root);
  // On touch screens a swipe scrolls the website until most of the preview is on screen, or it fills most of a short screen. After that it scrolls the preview.
  if (window.IntersectionObserver) new IntersectionObserver(function (en) {
    var e = en[en.length - 1], tall = e.rootBounds ? e.rootBounds.height : innerHeight;
    root.classList.toggle('waiting', e.intersectionRatio < .85 && e.intersectionRect.height < tall * .7);
  }, { threshold: [0, .1, .2, .3, .4, .5, .55, .6, .65, .7, .75, .8, .85, .9, 1] }).observe(root);
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    var was = current;
    if (b.dataset.section) { var s = sectionNamed(b.dataset.section); go(last[s[0]] || s[2][0][1]); }
    else if (b.dataset.id && sw.contains(b)) go(b.dataset.id);
    else if (b.dataset.go) go(b.dataset.go);
    else if (b.hasAttribute('data-settings')) go('Settings');
    else if (b.hasAttribute('data-collapse')) collapse(!root.classList.contains('collapsed'));
    if (current !== was) reveal();
  });
  // Links elsewhere on the site can open a page: <a href="#preview" data-open="Study">
  document.addEventListener('click', function (e) { var a = e.target.closest('[data-open]'); if (a) go(a.dataset.open); });

  window.PheraPreview = { go: go, reveal: reveal, data: data, state: state, addExp: addExp, toast: toast, on: on, emit: emit, day: day, when: when, today: today, esc: esc, icon: icon, root: root, view: view, get page() { return current; } };
  // Pages register first (they load after this file), then Home opens.
  document.addEventListener('DOMContentLoaded', function () { emit('change'); go('Today'); });
})();
