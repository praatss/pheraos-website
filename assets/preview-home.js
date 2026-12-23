/* PheraOS preview: the Today, Phera Mode and My Week pages, and the full-window Phera Mode session.
   Each page is built once; paint functions only refresh text and lists, so a field someone is typing in is never rebuilt.
   Shared numbers live in PheraPreview.state and PheraPreview.data. Changes go back through them and emit 'change'.
   Nothing is saved or sent. In the preview one second counts as one minute, for Lock In and for Phera Mode. */
(function () {
  'use strict';
  var P = window.PheraPreview, T = window.PheraTheme;
  if (!P || !P.root) return;
  var D = P.data, S = P.state, root = P.root, view = P.view, esc = P.esc, ic = P.icon;
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var PROFILES = [
    { key: 'deep', name: 'Deep Study', minutes: 50, hint: 'Long, single-subject work: reading, problem sets, revision.' },
    { key: 'research', name: 'Research', minutes: 45, hint: 'Sources and reading notes; one question at a time.' },
    { key: 'writing', name: 'Writing', minutes: 45, hint: 'Drafting an essay, report or lab write-up.' },
    { key: 'coding', name: 'Coding', minutes: 60, hint: 'Assignments and projects; the editor stays allowed.' },
    { key: 'exam', name: 'Practice Exam', minutes: 90, hint: 'Timed, closed-book conditions. Treat it like the real thing.' },
    { key: 'custom', name: 'Custom', minutes: 30, hint: 'Your own length and rules.' }
  ];
  var OUTCOMES = { completed: 'Finished', partial: 'Partly done', ended_early: 'Ended early', emergency: 'Emergency exit' };
  var XP = { task: 5, focus: 25 };   // the app's own points: a finished task, a completed focus session

  /* ── helpers ── */
  function F(name) { return root.querySelector('[data-f="' + name + '"]'); }
  function set(name, html) { var el = F(name); if (el) el.innerHTML = html; }
  function sec(name) { return view.querySelector('[data-page="' + name + '"]'); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clockStr(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function toMin(s) { var p = String(s).split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function byTime(a, b) { return toMin(a[0]) - toMin(b[0]); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function wd(d) { return (d.getDay() + 6) % 7; }
  function sameDay(a, b) { return a.toDateString() === b.toDateString(); }
  function fmtDay(d) { return d.getDate() + ' ' + d.toLocaleDateString('en-AU', { month: 'short' }); }
  function dueWords(n) { return n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : 'due in ' + n + ' days'; }
  function sevColor(n) { return n >= 3 ? '#F2735A' : n === 2 ? '#F2B545' : 'var(--accent)'; }
  function profile(k) { return PROFILES.filter(function (p) { return p.key === k; })[0] || PROFILES[0]; }
  function lockText(m) { return pad(m) + ':00'; }

  if (S.focusMin == null) S.focusMin = 50;
  if (S.reviewed == null) S.reviewed = 0;

  /* ── shared sample state for this page set ── */
  var WEEKS = {};
  function week(off) { if (!WEEKS[off]) WEEKS[off] = off === 0 ? D.week : [[], [], [], [], [], [], []]; return WEEKS[off]; }
  function monday(off) { return P.day(-wd(P.today) + off * 7); }
  function todayEvents() { return week(0)[wd(P.today)].slice().sort(byTime); }
  function nextAssessment() { return D.assessments.filter(function (a) { return a.due >= 0; }).sort(function (a, b) { return a.due - b.due; })[0]; }

  var recents = [
    { objective: 'Write up enzyme results', subject: 'Biology', profile: 'deep', planned: 45, outcome: 'completed' },
    { objective: 'Titration method notes', subject: 'Chemistry', profile: 'exam', planned: 60, outcome: 'partial' },
    { objective: 'Source analysis, first pass', subject: 'Modern History', profile: 'research', planned: 40, outcome: 'ended_early' },
    { objective: 'Problem set 3, questions 1 to 5', subject: 'Mathematics', profile: 'deep', planned: 50, outcome: 'completed' }
  ];

  /* ── Today ── */
  var gone = {}, openRadar = null;
  function radarItems() {
    var out = [];
    D.assessments.forEach(function (a, i) {
      if (a.due > 7 || gone['a' + i]) return;
      var s = D.subject(a.subject);
      out.push({ key: 'a' + i, sev: a.due <= 3 ? 3 : 2, due: a.due, title: '\u201C' + a.title + '\u201D is ' + dueWords(a.due), sub: s.name, tint: s.tint,
        why: a.title + ' is ' + a.weight + '% of ' + s.name + '. Start on it before the due date, not the night before.', records: 1, action: 'Open subject', go: 'Subjects' });
    });
    if (S.cardsDue > 0 && !gone.cards) out.push({ key: 'cards', sev: 1, due: 0, title: plural(S.cardsDue, 'flashcard') + ' due for review', sub: '',
      why: 'Reviewing on time keeps these in memory. Ten minutes clears a few.', records: 0, action: 'Continue studying', go: 'Study' });
    out.sort(function (x, y) { return y.sev - x.sev || y.due - x.due; });
    return out;
  }
  function radarRow(o) {
    var on = openRadar === o.key;
    return '<div class="pv-rr pv-line"><button type="button" class="pv-rr-btn" data-act="rr-open" data-key="' + o.key + '" aria-expanded="' + on + '">' +
      '<i class="pv-dot" style="background:' + sevColor(o.sev) + '"></i><span class="pv-rr-main"><span class="pv-rr-title">' + esc(o.title) + '</span>' +
      (o.sub ? '<span class="pv-rr-sub" style="--tint:' + o.tint + '">' + esc(o.sub) + '</span>' : '') + '</span>' + ic('chev-d').replace('class="icon"', 'class="icon pv-rr-chev"') + '</button>' +
      (on ? '<div class="pv-rr-more"><p>' + esc(o.why) + '</p><p class="pv-small">' + (o.records ? 'Based on ' + o.records + ' record you entered' : 'Based on your flashcard deck') + '</p>' +
        '<div class="pv-actions"><button type="button" class="btn pri" data-act="rr-go" data-key="' + o.key + '">' + esc(o.action) + '</button>' +
        '<button type="button" class="btn" data-act="rr-snooze" data-key="' + o.key + '">Snooze</button>' +
        '<button type="button" class="btn ghost" data-act="rr-dismiss" data-key="' + o.key + '">Dismiss</button></div></div>' : '') + '</div>';
  }
  function paintRadar() {
    var items = radarItems();
    set('radar-n', items.length ? String(items.length) : '');
    set('radar', items.length ? items.slice(0, 4).map(radarRow).join('') + (items.length > 4 ? '<p class="soft pv-small">+' + (items.length - 4) + ' more</p>' : '')
      : '<p class="soft pv-small">Nothing needs attention right now. Radar watches your assessments, topics, tasks and cards.</p>');
  }

  var lock = { total: 25, left: 25, timer: null };
  function lockTick() {
    lock.left -= 1;
    if (lock.left <= 0) {
      clearInterval(lock.timer); lock.timer = null; lock.left = lock.total;
      S.focusMin += lock.total; P.addExp(XP.focus, 'Focus session');
      return;
    }
    paintLock();
  }
  function lockToggle() {
    if (lock.timer) { clearInterval(lock.timer); lock.timer = null; } else { lock.timer = setInterval(lockTick, 1000); }
    paintLock();
  }
  function paintLock() {
    set('lock-time', lockText(lock.left));
    set('lock-min', S.focusMin + ' min today');
    var p = F('lock-p'); if (p) p.style.setProperty('--p', String(1 - lock.left / lock.total));
    var b = F('lock-btn');
    if (b) { b.innerHTML = ic(lock.timer ? 'pause' : 'play'); b.setAttribute('aria-label', lock.timer ? 'Pause Lock In' : 'Start Lock In'); }
  }

  function toggleTask(t) {
    t.done = !t.done;
    P.addExp(t.done ? XP.task : -XP.task, t.done ? 'Task done' : 'Task reopened');   // unticking takes the points back, as in the app
  }
  function addTask(el) {
    var v = el.value.trim(); if (!v) return;
    D.tasks.push({ title: v, done: false }); el.value = ''; P.emit('change');
    P.toast('Added to today\u2019s tasks');
  }
  function paintTasks() {
    var n = D.tasks.filter(function (t) { return t.done; }).length;
    set('task-n', '<span class="pv-count">' + n + '</span> <span class="soft">/ ' + D.tasks.length + '</span>');
    set('tasks', D.tasks.length ? D.tasks.map(function (t, i) {
      return '<button type="button" class="pv-task" role="checkbox" aria-checked="' + t.done + '" data-act="task" data-i="' + i + '">' + ic(t.done ? 'check-c' : 'circle') + '<span>' + esc(t.title) + '</span></button>';
    }).join('') : '<p class="soft">Nothing planned. Add the one thing that matters most.</p>');
  }
  function evRow(e) {
    return '<div class="pv-ev pv-ev-row pv-line"><i class="pv-ev-bar"></i><div><span class="pv-ev-t">' + e[0] + '</span><span class="pv-ev-n">' + esc(e[1]) + '</span></div></div>';
  }
  function paintSchedule() {
    var ev = todayEvents();
    set('sched', ev.length ? ev.slice(0, 4).map(evRow).join('') + (ev.length > 4 ? '<p class="soft pv-small">+' + (ev.length - 4) + ' more</p>' : '') : '<p class="soft">No events today.</p>');
  }
  function paintUpNext() {
    var now = new Date(), m = now.getHours() * 60 + now.getMinutes();
    var next = todayEvents().filter(function (e) { return toMin(e[0]) > m; })[0];
    if (!next) { set('next-ev', '<p class="soft">Nothing else today.</p>'); return; }
    var mins = toMin(next[0]) - m;
    var when = mins < 60 ? 'in ' + mins + ' min' : 'in ' + Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min';
    set('next-ev', '<p class="pv-next">' + when + '</p><p class="pv-next-t">' + esc(next[1]) + '</p><p class="soft pv-small">' + next[0] + '</p>');
  }
  function paintRings() {
    var td = D.tasks.filter(function (t) { return t.done; }).length, tt = D.tasks.length;
    var a = F('ring-out'), b = F('ring-in');
    if (a) a.style.setProperty('--p', String(tt ? td / tt : 0));
    if (b) b.style.setProperty('--p', String(Math.min(1, S.focusMin / 60)));
    set('legend', '<div><i class="pv-dot"></i>Tasks<b>' + td + ' / ' + tt + '</b></div><div><i class="pv-dot" style="background:var(--good)"></i>Focus<b>' + S.focusMin + ' / 60 min</b></div>');
  }
  function paintToday() {
    var now = new Date(), h = now.getHours();
    set('date', now.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }));
    set('greet', h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
    var open = D.tasks.filter(function (t) { return !t.done; }).length, ev = todayEvents().length;
    var parts = [open ? plural(open, 'open task') : 'No open tasks', ev ? plural(ev, 'event') : 'a clear calendar'];
    if (S.cardsDue > 0) parts.push(plural(S.cardsDue, 'card') + ' due');
    set('sum', parts.join(' \u00B7 '));
    var L = S.level(), pct = Math.min(100, Math.round(100 * L.into / L.span));
    set('level', '<div class="pv-lv-top"><b>Level ' + L.n + '</b><span class="soft">' + esc(L.title) + '</span><span class="pv-streak">' + ic('flame') + '<b>' + S.streak + '</b></span></div>' +
      '<div class="pv-bar" role="img" aria-label="' + L.into + ' of ' + L.span + ' EXP to the next level"><i style="width:' + pct + '%"></i></div>' +
      '<div class="pv-lv-foot"><span>' + L.into + ' / ' + L.span + ' EXP</span><b>+' + S.expToday + ' today</b></div>');
    var a = nextAssessment();
    if (a) {
      var s = D.subject(a.subject);
      set('next', '<div class="pv-na"><i class="pv-na-bar" style="background:' + s.tint + '"></i><div><b class="pv-na-t">' + esc(a.title) + '</b><span class="soft pv-small">' + esc(s.name) + ' \u00B7 ' + a.weight + '%</span></div></div>' +
        '<p class="pv-due' + (a.due <= 3 ? ' hot' : '') + '">' + esc(P.when(a.due)) + '</p>' +
        '<div class="pv-actions"><button type="button" class="btn" data-go="Subjects">' + ic('arrow-r') + ' Open subject</button></div>');
    } else set('next', '<p class="soft">No upcoming assessments with a due date.</p>');
    set('due', String(S.cardsDue));
    set('reviewed', (S.newCards == null ? 6 : S.newCards) + ' new \u00B7 ' + S.reviewed + ' reviewed today');
    set('study-label', S.cardsDue > 0 ? 'Continue studying' : 'Open Study');
    paintRadar(); paintLock(); paintTasks(); paintUpNext(); paintSchedule(); paintRings();
  }

  /* ── Phera Mode setup ── */
  var form = { subjectId: null, profile: 'deep', minutes: 50 };
  function objInput() { return root.querySelector('[data-role="ph-obj"]'); }
  function otherInput() { return root.querySelector('[data-role="ph-other"]'); }
  function doneInput() { return root.querySelector('[data-role="ph-done"]'); }
  function paintPhera() {
    set('subjects', D.subjects.map(function (s) {
      return '<button type="button" class="pv-chip sub" data-act="ph-sub" data-id="' + s.id + '" style="--tint:' + s.tint + '" aria-pressed="' + (form.subjectId === s.id) + '"><i class="pv-dot" style="background:' + s.tint + '"></i>' + esc(s.name) + '</button>';
    }).join(''));
    set('profiles', PROFILES.map(function (p) {
      return '<button type="button" class="pv-chip prof" data-act="ph-prof" data-key="' + p.key + '" aria-pressed="' + (form.profile === p.key) + '">' + esc(p.name) + '</button>';
    }).join(''));
    var pr = profile(form.profile);
    set('hint', pr.hint);
    set('allow-h', 'Allowed during ' + pr.name);
    set('len', 'Length: ' + form.minutes + ' minutes');
    enableEnter();
    set('recent', recents.slice(0, 6).map(function (r) {
      return '<div class="pv-rec pv-line"><span class="pv-rec-obj">' + esc(r.objective) + '</span><span class="pv-rec-meta">' + esc(profile(r.profile).name) + ' \u00B7 ' + r.planned + ' min</span><span class="pv-tag">' + OUTCOMES[r.outcome] + '</span></div>';
    }).join(''));
  }
  function enableEnter() {
    var en = F('enter'), o = objInput();
    if (en) en.disabled = !o || !o.value.trim();
  }

  /* ── My Week ── */
  var wkOff = 0, evDay = wd(P.today), evDur = 60;
  function paintWeek() {
    var start = monday(wkOff), now = new Date(), W = week(wkOff);
    set('range', fmtDay(start) + ' \u2013 ' + fmtDay(addDays(start, 6)));
    set('days', DAYS.map(function (n, i) {
      var d = addDays(start, i), evs = W[i].slice().sort(byTime), isToday = sameDay(d, now);
      return '<div class="pv-day' + (isToday ? ' is-today' : '') + '"><div class="pv-day-h"><span>' + n + '</span><b>' + d.getDate() + '</b></div>' +
        (evs.length ? evs.map(function (e) {
          var label = e[3] ? e[0] + '\u2013' + clockStr(toMin(e[0]) + e[3]) : e[0];
          return '<div class="pv-wk-ev' + (e[2] ? ' task' : '') + '"><b>' + label + '</b><span>' + esc(e[1]) + '</span></div>';
        }).join('') : '<p class="pv-free">Free</p>') + '</div>';
    }).join(''));
    var un = D.tasks.filter(function (t) { return !t.done && !t.scheduled; });
    set('unsched', un.length ? un.map(function (t) {
      var i = D.tasks.indexOf(t);
      return '<div class="pv-un"><span>' + esc(t.title) + '</span><select class="pv-sel" data-role="sched" data-i="' + i + '" aria-label="Schedule: ' + esc(t.title) + '">' +
        '<option value="" selected disabled>Schedule</option>' +
        DAYS.map(function (n, k) { return '<option value="' + k + '">' + n + ' ' + addDays(start, k).getDate() + ' \u00B7 09:00</option>'; }).join('') + '</select></div>';
    }).join('') : '<p class="soft">Nothing waiting.</p>');
    set('evdays', DAYS.map(function (n, k) { return '<button type="button" class="pv-chip day" data-act="ev-day" data-k="' + k + '" aria-pressed="' + (evDay === k) + '">' + n + '</button>'; }).join(''));
    set('durs', [30, 60, 90].map(function (m) { return '<button type="button" class="pv-chip dur" data-act="ev-dur" data-m="' + m + '" aria-pressed="' + (evDur === m) + '">' + m + 'm</button>'; }).join(''));
  }
  function schedule(sel) {
    var t = D.tasks[+sel.dataset.i], k = parseInt(sel.value, 10);
    if (!t || isNaN(k)) return;
    week(wkOff)[k].push(['09:00', t.title, true]); t.scheduled = true;
    P.toast('Scheduled for ' + DAYS[k] + ' at 09:00');
    P.emit('change');
  }
  function addEvent() {
    var title = root.querySelector('[data-role="ev-title"]'), time = root.querySelector('[data-role="ev-time"]'), err = F('ev-err');
    var v = title.value.trim();
    if (!v) { err.textContent = 'Give the event a title first.'; title.focus(); return; }
    var t = time.value || '09:00';
    if (!/^\d{2}:\d{2}$/.test(t)) { err.textContent = 'Pick a start time.'; return; }
    week(wkOff)[evDay].push([t, v, false, evDur]);
    title.value = ''; err.textContent = '';
    P.toast('Added to ' + DAYS[evDay] + ' at ' + t);
    P.emit('change');
  }

  /* ── Phera Mode session (full window, always dark) ── */
  var sess = null, stage = null, pid = 0;
  function darkStyle() {
    if (!T || !T.find) return '';
    var t = T.find(T.key), r = T.resolve(t, 'dark');
    var c = function (a) { return 'rgb(' + a.map(Math.round).join(',') + ')'; };
    var v = ['--ink:rgb(247,247,247)', '--ink-rgb:247,247,247', '--sub:rgba(247,247,247,' + r.subAlpha.toFixed(2) + ')',
      '--accent:' + c(r.accent), '--accent-rgb:' + r.accent.map(Math.round).join(','), '--accent-text:' + c(r.accentText), '--on-accent:' + c(r.onAccent),
      '--card:rgba(255,255,255,.075)', '--hair:rgba(255,255,255,.12)', '--rule:rgba(255,255,255,.12)', '--glass:rgba(20,22,34,.34)',
      '--glass-strong:rgba(18,20,32,.66)', '--glass-press:rgba(255,255,255,.14)', '--track:rgba(247,247,247,.14)',
      '--edge:inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 0 .6px rgba(255,255,255,.13)', '--lift:0 1px 2px rgba(0,0,0,.2),0 14px 34px -12px rgba(0,0,0,.5)',
      '--warn:#ffb35c', '--good:#6fe09a'];
    r.mesh.forEach(function (m, i) { v.push('--sm' + i + ':' + c(m)); });
    return v.join(';');
  }
  function enterSession() {
    var o = objInput(), obj = o ? o.value.trim() : '';
    if (!obj || sess) return;
    var subj = form.subjectId ? D.subject(form.subjectId).name : (otherInput().value.trim());
    sess = { objective: obj, subject: subj, profile: form.profile, planned: form.minutes, left: form.minutes, done: doneInput().value.trim(),
      paused: false, parked: [], revising: false, outcome: 'completed', timer: null };
    sess.timer = setInterval(sessTick, 1000);
    buildStage();
  }
  function sessTick() {
    if (!sess || sess.paused || sess.left <= 0) return;
    sess.left -= 1;
    if (sess.left === 0) { P.toast('Time\u2019s up. End the session when you\u2019re ready.'); paintMid(); }
    else paintClock();
  }
  function paintClock() {
    if (!sess) return;
    var done = sess.left <= 0;
    var c = F('clock'); if (c) c.textContent = done ? 'Time\u2019s up' : pad(sess.left) + ':00';
    var cs = F('clock-sub');
    if (cs) cs.textContent = sess.paused ? 'Paused' : done ? 'Nice work. End the session when you\u2019re ready.' : 'remaining';
    var p = F('sess-p'); if (p) p.style.setProperty('--p', String(done ? 1 : 1 - sess.left / sess.planned));
  }
  function paintMid() {
    if (!sess) return;
    var rev = sess.revising
      ? '<div class="pv-obj-edit"><input class="field" data-role="rev" maxlength="200" value="' + esc(sess.objective) + '" aria-label="New objective"><button type="button" class="btn pri" data-act="s-save">Save</button><button type="button" class="btn ghost" data-act="s-cancel">Cancel</button></div>'
      : '<button type="button" class="btn ghost sm" data-act="s-rev">' + ic('pencil') + ' Change objective</button>';
    var running = sess.left > 0;
    set('mid', '<h3 class="pv-sess-obj">' + esc(sess.objective) + '</h3>' + rev +
      (sess.done ? '<p class="pv-done">Done means: ' + esc(sess.done) + '</p>' : '') +
      '<div class="pv-dock"><svg class="pv-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="t" cx="50" cy="50" r="46"/><circle class="p" data-f="sess-p" cx="50" cy="50" r="46" pathLength="1"/></svg>' +
      '<div><span class="pv-clock" data-f="clock"></span><span class="pv-clock-sub" data-f="clock-sub"></span></div></div>' +
      (running ? '<button type="button" class="btn" data-act="s-pause">' + ic(sess.paused ? 'play' : 'pause') + (sess.paused ? ' Resume' : ' Pause') + '</button>' : ''));
    paintClock();
  }
  function paintPlate() {
    var tasks = D.tasks.filter(function (t) { return !t.done; }).slice(0, 5), ev = todayEvents().slice(0, 3);
    set('plate', ev.map(function (e) { return '<div class="pv-plate-row">' + ic('calendar') + '<span>' + esc(e[1]) + ' \u00B7 ' + e[0] + '</span></div>'; }).join('') +
      tasks.map(function (t) { return '<div class="pv-plate-row">' + ic('circle') + '<span>' + esc(t.title) + '</span></div>'; }).join('') ||
      '<p class="soft">Nothing else due today.</p>');
  }
  function paintParked() {
    set('parked', sess.parked.map(function (p) {
      return '<div class="pv-park-row pv-line"><span>' + esc(p.text) + '</span><button type="button" class="btn ic sm" data-act="pk-task" data-id="' + p.id + '" aria-label="Make into a task">' + ic('checklist') + '</button>' +
        '<button type="button" class="btn ic sm" data-act="pk-x" data-id="' + p.id + '" aria-label="Let it go">' + ic('xmark') + '</button></div>';
    }).join(''));
  }
  function paintStage() {
    if (!sess) return;
    set('ctx', [profile(sess.profile).name, sess.subject].filter(Boolean).join(' \u00B7 '));
    paintPlate(); paintMid(); paintParked();
  }
  function buildStage() {
    stage = document.createElement('div');
    stage.className = 'pv-stage';
    stage.setAttribute('role', 'dialog');
    stage.setAttribute('aria-label', 'Phera Mode session');
    stage.setAttribute('style', darkStyle());
    stage.innerHTML = '<div class="pv-stage-top"><span class="pv-stage-tag">' + ic('scope') + ' Phera Mode</span><span class="pv-stage-ctx" data-f="ctx"></span><span class="pv-grow"></span>' +
      '<button type="button" class="btn" data-act="s-end">End session</button><button type="button" class="btn pv-danger" data-act="s-exit">' + ic('octagon') + ' Emergency exit</button></div>' +
      '<div class="pv-stage-body"><section class="card pv-plate" aria-label="On your plate"><p class="k">' + ic('list') + ' On your plate</p><div data-f="plate"></div></section>' +
      '<div class="pv-stage-mid" data-f="mid"></div>' +
      '<section class="card pv-park" aria-label="Parking lot"><p class="k">' + ic('tray-in') + ' Parking lot</p><p class="pv-small">Park a stray thought here and get back to work.</p>' +
      '<input class="field" data-role="park" maxlength="160" placeholder="Park a thought\u2026" aria-label="Park a thought"><div data-f="parked"></div></section></div>' +
      '<p class="pv-stage-note">In this preview one second counts as one minute.<span> App guard: apps on your Lock In block list are hidden when they come to the front, after they open. Nothing is ever force-quit.</span></p>' +
      '<div class="pv-sheet" data-f="sheet" hidden></div>';
    root.appendChild(stage);
    setCovered(true);
    paintStage();
    stage.setAttribute('tabindex', '-1');
    stage.focus({ preventScroll: true });
    P.reveal();
  }
  function setCovered(on) {
    // While the session covers the window, the sidebar and pages leave the tab order and the accessibility tree.
    ['.pv-side', '.pv-main'].forEach(function (sel) {
      var el = root.querySelector(sel);
      if (el) { el.inert = on; el.setAttribute('aria-hidden', on ? 'true' : 'false'); }
    });
  }
  function endSession() {
    if (sess) clearInterval(sess.timer);
    sess = null;
    if (stage) { stage.remove(); stage = null; }
    setCovered(false);
    var back = root.querySelector('.pv-row[aria-current="page"]');
    if (back) back.focus({ preventScroll: true });
  }
  function emergency() {
    if (!sess) return;
    S.focusMin += sess.planned - sess.left;
    recents.unshift({ objective: sess.objective, subject: sess.subject, profile: sess.profile, planned: sess.planned, outcome: 'emergency' });
    endSession();
    P.emit('change');
    P.toast('Session ended. No EXP for an emergency exit.');
  }
  function openSheet() {
    if (!sess) return;
    sess.outcome = sess.left > 0 ? 'partial' : 'completed';
    var sh = F('sheet');
    sh.innerHTML = '<div class="card pv-sheet-card" role="dialog" aria-modal="true" aria-labelledby="pv-end-h"><h4 id="pv-end-h">End this session?</h4>' +
      '<div class="switch" role="group" aria-label="Outcome">' + [['completed', 'Finished'], ['partial', 'Partly done'], ['ended_early', 'Ending early']].map(function (o) {
        return '<button type="button" data-act="s-out" data-v="' + o[0] + '" aria-pressed="' + (o[0] === sess.outcome) + '">' + o[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="pv-fld" data-f="next-wrap"><label class="pv-lbl" for="pv-next">What\u2019s left? (becomes a task)</label><input id="pv-next" class="field" data-role="next" maxlength="160" placeholder="e.g. Write the conclusion"></div>' +
      '<div class="pv-fld"><label class="pv-lbl" for="pv-refl">A line for future you (optional)</label><textarea id="pv-refl" class="field" data-role="refl" rows="2" maxlength="240" placeholder="What got done, what\u2019s next\u2026"></textarea></div>' +
      '<div class="pv-actions"><button type="button" class="btn" data-act="s-back">Back to work</button><button type="button" class="btn pri lg" data-act="s-save-exit">Save and exit</button></div></div>';
    F('next-wrap').hidden = sess.outcome === 'completed';
    sh.hidden = false;
    sh.querySelector('.switch button').focus();
  }
  function closeSheet() { var sh = F('sheet'); if (sh) { sh.hidden = true; sh.innerHTML = ''; } }
  function finish() {
    var nx = root.querySelector('[data-role="next"]');
    var next = nx && !F('next-wrap').hidden ? nx.value.trim() : '';
    var outcome = sess.outcome, ran = sess.left <= 0;   // points need the full session, as in the app
    S.focusMin += sess.planned - sess.left;
    if (next) D.tasks.push({ title: next, done: false });
    recents.unshift({ objective: sess.objective, subject: sess.subject, profile: sess.profile, planned: sess.planned, outcome: outcome });
    endSession();
    form.minutes = profile(form.profile).minutes;
    paintPhera();
    var xp = ran ? XP.focus : 0;
    if (xp) P.addExp(xp, 'Focus session'); else { P.emit('change'); P.toast('Session saved'); }
  }

  /* ── actions ── */
  function act(name, b) {
    var i, t, p;
    switch (name) {
      case 'focus': P.go('Phera Mode'); if (objInput()) objInput().focus(); break;
      case 'plan': P.toast('Plan tomorrow runs in the app. It carries over open tasks and picks your first session.'); break;
      case 'edit': P.toast('In the app, you rearrange widgets and pick their sizes from the gallery.'); break;
      case 'lock-btn': lockToggle(); break;
      case 'task': t = D.tasks[+b.dataset.i]; if (t) toggleTask(t); break;
      case 'rr-open': openRadar = openRadar === b.dataset.key ? null : b.dataset.key; paintRadar(); break;
      case 'rr-go': p = radarItems().filter(function (o) { return o.key === b.dataset.key; })[0]; if (p) P.go(p.go); break;
      case 'rr-snooze': gone[b.dataset.key] = true; openRadar = null; P.toast('Snoozed for this visit'); P.emit('change'); break;
      case 'rr-dismiss': gone[b.dataset.key] = true; openRadar = null; P.toast('Dismissed'); P.emit('change'); break;
      case 'ph-sub': i = b.dataset.id; form.subjectId = form.subjectId === i ? null : i; if (form.subjectId) otherInput().value = ''; paintPhera(); break;
      case 'ph-prof': p = profile(b.dataset.key); form.profile = p.key; form.minutes = p.minutes; paintPhera(); break;
      case 'ph-up': form.minutes = Math.min(240, form.minutes + 5); paintPhera(); break;
      case 'ph-down': form.minutes = Math.max(5, form.minutes - 5); paintPhera(); break;
      case 'ph-enter': enterSession(); break;
      case 's-end': openSheet(); break;
      case 's-exit': emergency(); break;
      case 's-pause': if (sess) { sess.paused = !sess.paused; paintMid(); } break;
      case 's-rev': if (sess) { sess.revising = true; paintMid(); var rv = root.querySelector('[data-role="rev"]'); if (rv) rv.focus(); } break;
      case 's-cancel': if (sess) { sess.revising = false; paintMid(); } break;
      case 's-save': if (sess) { var v = root.querySelector('[data-role="rev"]').value.trim(); if (v) sess.objective = v; sess.revising = false; paintMid(); set('ctx', [profile(sess.profile).name, sess.subject].filter(Boolean).join(' \u00B7 ')); } break;
      case 's-out':
        if (!sess) break;
        sess.outcome = b.dataset.v;
        Array.prototype.forEach.call(F('sheet').querySelectorAll('[data-act="s-out"]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        F('next-wrap').hidden = sess.outcome === 'completed';
        break;
      case 's-back': closeSheet(); break;
      case 's-save-exit': if (sess) finish(); break;
      case 'pk-task': if (sess) { p = sess.parked.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; if (p) { D.tasks.push({ title: p.text, done: false }); sess.parked = sess.parked.filter(function (x) { return x !== p; }); paintParked(); P.emit('change'); P.toast('Added to your tasks'); } } break;
      case 'pk-x': if (sess) { sess.parked = sess.parked.filter(function (x) { return String(x.id) !== b.dataset.id; }); paintParked(); } break;
      case 'wk-prev': wkOff -= 1; paintWeek(); break;
      case 'wk-next': wkOff += 1; paintWeek(); break;
      case 'wk-today': wkOff = 0; paintWeek(); break;
      case 'wk-apple': P.toast('Apple Calendar events appear here in the app. This preview doesn\u2019t connect to it.'); break;
      case 'ev-day': evDay = +b.dataset.k; paintWeek(); break;
      case 'ev-dur': evDur = +b.dataset.m; paintWeek(); break;
      case 'ev-add': addEvent(); break;
    }
  }

  /* ── build the static markup once ── */
  var TODAY = '' +
    '<div class="pv-hero glass"><div class="pv-hero-text">' +
      '<p class="pv-date" data-f="date"></p><h3 class="pv-greet" data-f="greet"></h3><p class="pv-sum" data-f="sum"></p>' +
      '<div class="pv-actions pv-hero-acts"><button type="button" class="btn pri lg" data-act="focus">' + ic('scope') + ' Start focus</button>' +
      '<button type="button" class="btn" data-act="plan">' + ic('moon') + ' Plan tomorrow</button></div>' +
    '</div><div class="pv-level glass" data-f="level"></div></div>' +
    '<div class="pv-section-h"><p class="k">' + ic('grid') + ' Your widgets</p><button type="button" class="btn" data-act="edit">' + ic('grid') + ' Edit Widgets</button></div>' +
    '<div class="pv-grid">' +
      '<section class="card w2" aria-label="Next assessment"><p class="k">' + ic('cap') + ' Next assessment</p><div data-f="next"></div></section>' +
      '<section class="card" aria-label="Phera Mode"><p class="k">' + ic('scope') + ' Phera Mode</p><p class="soft pv-small" style="font-size:12.5px">One subject, one objective, distractions off.</p>' +
        '<div class="pv-actions"><button type="button" class="btn pri" data-go="Phera Mode">' + ic('play') + ' Start a session</button></div></section>' +
      '<section class="card" aria-label="Study"><p class="k">' + ic('book') + ' Study</p>' +
        '<p class="pv-big"><span data-f="due"></span><span class="soft">cards due</span></p><p class="soft" style="font-size:13px" data-f="reviewed"></p>' +
        '<div class="pv-actions"><button type="button" class="btn" data-go="Study">' + ic('play') + ' <span data-f="study-label">Continue studying</span></button></div></section>' +
      '<section class="card w3" aria-label="Academic Radar"><div class="pv-row-h"><p class="k">' + ic('radar') + ' Academic Radar</p><span class="pv-count" data-f="radar-n"></span></div><div data-f="radar"></div></section>' +
      '<section class="card" aria-label="Lock In"><div class="pv-row-h"><p class="k">' + ic('lock') + ' Lock In</p><span class="soft pv-small" data-f="lock-min"></span></div>' +
        '<div class="pv-lock"><div class="pv-lock-ring"><svg class="pv-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="t" cx="50" cy="50" r="46"/><circle class="p" data-f="lock-p" cx="50" cy="50" r="46" pathLength="1"/></svg><span data-f="lock-time">25:00</span></div>' +
        '<div class="pv-lock-side"><span>Classic</span><div class="pv-lock-btns"><button type="button" class="btn ic pv-play" data-act="lock-btn" data-f="lock-btn" aria-label="Start Lock In">' + ic('play') + '</button>' +
        '<button type="button" class="btn ic" data-go="Lock In" aria-label="Open Lock In">' + ic('arrow') + '</button></div></div></div>' +
        '<p class="pv-small">One second counts as one minute in this preview.</p></section>' +
      '<section class="card w3" aria-label="Today\u2019s tasks"><div class="pv-row-h"><p class="k">' + ic('checklist') + ' Today\u2019s tasks</p><span data-f="task-n"></span></div>' +
        '<div class="pv-tasks" data-f="tasks"></div><input class="field" data-role="add-task" placeholder="Add a task" aria-label="Add a task" autocomplete="off"></section>' +
      '<section class="card" aria-label="Up next"><p class="k">' + ic('clock') + ' Up next</p><div data-f="next-ev"></div></section>' +
      '<section class="card w2" aria-label="Schedule"><div class="pv-row-h"><p class="k">' + ic('calendar') + ' Schedule</p><button type="button" class="btn" data-go="My Week">My Week</button></div><div data-f="sched"></div></section>' +
      '<section class="card w2" aria-label="Day rings"><p class="k">' + ic('rings') + ' Day rings</p><div class="pv-rings"><div class="pv-rings-r">' +
        '<svg class="pv-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="t" cx="50" cy="50" r="46"/><circle class="p" data-f="ring-out" cx="50" cy="50" r="46" pathLength="1"/></svg>' +
        '<svg class="pv-ring" viewBox="0 0 100 100" aria-hidden="true" style="--ring:var(--good)"><circle class="t" cx="50" cy="50" r="46"/><circle class="p" data-f="ring-in" cx="50" cy="50" r="46" pathLength="1"/></svg>' +
      '</div><div class="pv-legend" data-f="legend"></div></div></section>' +
    '</div>';

  var PHERA = '' +
    '<div class="pv-head"><div><h3 class="pv-title pv-title-xl">Phera Mode</h3><p>Switch off distractions. Switch on your potential.</p></div></div>' +
    '<div class="card pv-contract pv-phera">' +
      '<p class="k">' + ic('signature') + ' Session contract</p>' +
      '<div class="pv-fld"><label class="pv-lbl" for="pv-obj">What will you work on?</label><input id="pv-obj" class="field" data-role="ph-obj" maxlength="200" placeholder="e.g. Finish the kinematics problem set" autocomplete="off"></div>' +
      '<div class="pv-fld"><span class="pv-lbl">Subject</span><div class="pv-chips" data-f="subjects"></div></div>' +
      '<div class="pv-two">' +
        '<div class="pv-fld"><label class="pv-lbl" for="pv-other">Or another subject</label><input id="pv-other" class="field" data-role="ph-other" maxlength="80" placeholder="e.g. Physics" autocomplete="off"></div>' +
        '<div class="pv-fld"><label class="pv-lbl" for="pv-done">Done means\u2026 (optional)</label><input id="pv-done" class="field" data-role="ph-done" maxlength="200" placeholder="e.g. Questions 1\u20135 answered" autocomplete="off"></div>' +
      '</div>' +
      '<div class="pv-fld"><span class="pv-lbl">Focus profile</span><div class="pv-chips" data-f="profiles"></div><p class="pv-hint" data-f="hint"></p></div>' +
      '<div class="pv-allow"><span class="pv-lbl" data-f="allow-h"></span><p class="pv-small">Your Lock In block list is empty, so there\u2019s nothing to approve. Add apps or sites in Lock In first.</p></div>' +
      '<div class="pv-step"><span data-f="len"></span><div class="pv-stepper">' +
        '<button type="button" data-act="ph-up" aria-label="Longer">' + ic('chev-u') + '</button><button type="button" data-act="ph-down" aria-label="Shorter">' + ic('chev-d') + '</button></div></div>' +
      '<div class="pv-enter"><button type="button" class="btn pri lg" data-act="ph-enter" data-f="enter" disabled>' + ic('scope') + ' Enter Phera Mode</button>' +
        '<small>Covers this window for a focus run. Leave any time with End session, or Emergency exit (\u21E7\u2318E). It never locks your Mac.</small></div>' +
    '</div>' +
    '<div class="card pv-phera"><p class="k">' + ic('history') + ' Recent sessions</p><div data-f="recent"></div></div>';

  var WEEK = '' +
    '<div class="pv-head"><div class="pv-title-row"><h3 class="pv-title">My Week</h3><span class="soft" data-f="range"></span></div>' +
      '<div class="pv-actions"><button type="button" class="btn ic" data-act="wk-prev" aria-label="Previous week">' + ic('chev-l') + '</button>' +
      '<button type="button" class="btn" data-act="wk-today">Today</button>' +
      '<button type="button" class="btn ic" data-act="wk-next" aria-label="Next week">' + ic('chev-r') + '</button></div></div>' +
    '<div class="card pv-cal"><div class="pv-cal-h"><p class="k">' + ic('calendar') + ' Apple Calendar</p>' +
      '<button type="button" class="btn" data-act="wk-apple">' + ic('calendar') + ' Show Apple Calendar</button></div>' +
      '<p class="soft pv-small" style="font-size:12px">See and edit your Apple Calendar events (iCloud, Google and Exchange accounts added in macOS) alongside PheraOS\u2019s own events. Events stay in Apple Calendar. Nothing is copied.</p></div>' +
    '<div class="pv-week-wrap"><div class="pv-week" data-f="days"></div></div>' +
    '<div class="pv-week-bottom">' +
      '<div class="card"><p class="pv-call">' + ic('tray') + ' Unscheduled</p><div data-f="unsched"></div></div>' +
      '<div class="card"><p class="pv-call">' + ic('plus-c') + ' New event</p>' +
        '<input class="field" data-role="ev-title" maxlength="120" placeholder="Title" aria-label="Event title" autocomplete="off">' +
        '<div class="pv-daychips" data-f="evdays"></div>' +
        '<div class="pv-evrow"><input type="time" class="field pv-time" data-role="ev-time" value="09:00" aria-label="Start time">' +
          '<div class="pv-durs" data-f="durs"></div><button type="button" class="btn pri" data-act="ev-add">Add</button></div>' +
        '<p class="pv-err" data-f="ev-err" role="status"></p></div>' +
    '</div>';

  function build() {
    sec('Today').innerHTML = TODAY;
    sec('Phera Mode').innerHTML = PHERA;
    sec('My Week').innerHTML = WEEK;
  }
  function paintAll() {
    paintToday(); paintPhera(); paintWeek();
    if (sess) paintStage();
  }

  build();
  paintAll();

  /* ── wiring ── */
  root.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    var name = b.getAttribute('data-act');
    // Repaints replace buttons; keep keyboard focus on the matching control afterwards.
    var sel = '[data-act="' + name + '"]';
    ['data-id', 'data-k', 'data-m', 'data-i', 'data-key', 'data-v'].forEach(function (a) {
      var v = b.getAttribute(a);
      if (v !== null) sel += '[' + a + '="' + v + '"]';
    });
    act(name, b);
    if (!b.isConnected) {
      var again = root.querySelector(sel);
      if (again && !again.disabled) again.focus({ preventScroll: true });
    }
  });
  // Changing the theme mid-session recolours the dark stage.
  document.addEventListener('pheratheme', function () {
    if (stage) stage.setAttribute('style', darkStyle());
  });
  root.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key === 'Escape' && sess && F('sheet') && !F('sheet').hidden) { e.preventDefault(); closeSheet(); return; }
    if (e.key !== 'Enter' || !t.matches) return;
    if (t.matches('[data-role="add-task"]')) { e.preventDefault(); addTask(t); }
    else if (t.matches('[data-role="park"]')) { e.preventDefault(); parkThought(t); }
    else if (t.matches('[data-role="ph-obj"]') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); enterSession(); }
    else if (t.matches('[data-role="ev-title"]')) { e.preventDefault(); addEvent(); }
    else if (t.matches('[data-role="rev"]')) { e.preventDefault(); act('s-save', t); }
  });
  root.addEventListener('change', function (e) {
    if (e.target.matches && e.target.matches('[data-role="sched"]')) schedule(e.target);
  });
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (!t.matches) return;
    if (t.matches('[data-role="ph-obj"]')) enableEnter();
    else if (t.matches('[data-role="ph-other"]') && form.subjectId) { form.subjectId = null; paintPhera(); }
  });
  function parkThought(el) {
    var v = el.value.trim(); if (!v || !sess) return;
    sess.parked.push({ id: ++pid, text: v }); el.value = ''; paintParked();
  }
  document.addEventListener('keydown', function (e) {
    if (!sess) return;
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); emergency(); }
  });

  // Sidebar width follows the window, as in the app: collapsed under 900pt, back open above 1000pt.
  var autoCollapsed = false;
  function setCollapsed(c) {
    root.classList.toggle('collapsed', c);
    var b = root.querySelector('[data-collapse]');
    if (b) { b.setAttribute('aria-expanded', String(!c)); b.setAttribute('aria-label', c ? 'Expand sidebar' : 'Collapse sidebar'); }
  }
  if (window.ResizeObserver) {
    new ResizeObserver(function (es) {
      var w = es[0].contentRect.width, c = root.classList.contains('collapsed');
      if (w >= 640 && w < 900 && !c) { autoCollapsed = true; setCollapsed(true); }
      else if (w > 1000 && autoCollapsed && c) { autoCollapsed = false; setCollapsed(false); }
    }).observe(root);
  }

  P.on('change', paintAll);
  P.on('page', paintAll);
  // Other preview pages (Study) change state through PheraPreview.state and emit 'change', so this covers them too.
  window.PheraHome = { paint: paintAll, radar: radarItems, lock: lock };
})();
