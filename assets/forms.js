/* PheraOS website: the support box and the beta tester box, on every page.
   Any link with data-form="support" or data-form="beta" opens one. So does adding #support or #beta-tester to the address,
   which is handy for sharing. Messages go to Web3Forms, which emails them to the team.
   ACCESS_KEY is public by design: it can only send mail to the inbox it was made for, and it doesn't show that address.
   Never put an email address in this file. */
(function () {
  'use strict';
  var ACCESS_KEY = 'b5b0d117-11e0-4eeb-b511-35e3fcb67c8a';
  var ENDPOINT = 'https://api.web3forms.com/submit';

  var you =
    '<div class="fm-row"><label for="{id}-name">Name</label><input id="{id}-name" name="name" type="text" autocomplete="name" maxlength="80" required></div>' +
    '<div class="fm-row fm-age"><label for="{id}-age">Age</label><input id="{id}-age" name="age" type="number" inputmode="numeric" min="13" max="120" step="1" required></div>' +
    '<div class="fm-row fm-wide"><label for="{id}-email">Email</label><input id="{id}-email" name="email" type="email" autocomplete="email" maxlength="120" required></div>';

  var FORMS = {
    support: {
      hash: '#support', title: 'Contact support', intro: 'Tell us what happened, or ask us anything. We’ll reply by email.',
      subject: 'PheraOS support', send: 'Send message',
      fields: you + '<div class="fm-row fm-wide"><label for="{id}-message">How can we help?</label><textarea id="{id}-message" name="message" rows="4" maxlength="3000" required></textarea></div>',
      done: 'Message sent', doneText: 'Thanks, {name}. We’ll reply to {email}.'
    },
    beta: {
      hash: '#beta-tester', title: 'Want to be a beta tester?', intro: 'Try PheraOS early and tell us what works and what doesn’t. We’ll email you if there’s a spot.',
      subject: 'PheraOS beta tester', send: 'Send application',
      fields: you +
        '<div class="fm-row fm-wide"><label for="{id}-country">Country</label><input id="{id}-country" name="country" type="text" autocomplete="country-name" maxlength="80" required></div>' +
        '<div class="fm-row fm-wide"><label for="{id}-why">Why do you want to beta test?</label><textarea id="{id}-why" name="why" rows="4" maxlength="3000" required></textarea></div>',
      done: 'Application sent', doneText: 'Thanks, {name}. If there’s a spot, we’ll write to {email}.'
    }
  };
  var built = {};

  function build(kind) {
    var f = FORMS[kind], id = 'fm-' + kind, d = document.createElement('dialog');
    d.className = 'fm'; d.setAttribute('aria-labelledby', id + '-title');
    d.innerHTML =
      '<button type="button" class="fm-x" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div class="fm-body"><h2 id="' + id + '-title" tabindex="-1" autofocus>' + f.title + '</h2><p class="fm-intro">' + f.intro + '</p>' +
      '<form>' + f.fields.replace(/\{id\}/g, id) +
      '<input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true" hidden>' +
      '<p class="fm-small fm-wide">Under 18? Check with a parent or carer first. We only use your answers to reply and to choose testers. <a href="/privacy.html#contact">How we handle them</a></p>' +
      '<p class="fm-error fm-wide" role="alert" hidden></p>' +
      '<button type="submit" class="btn pri lg fm-send">' + f.send + '</button></form></div>' +
      '<div class="fm-done" hidden><h2 tabindex="-1">' + f.done + '</h2><p></p><button type="button" class="btn pri lg">Close</button></div>';
    document.body.appendChild(d);

    var form = d.querySelector('form'), body = d.querySelector('.fm-body'), done = d.querySelector('.fm-done');
    d.querySelector('.fm-x').addEventListener('click', shut);
    done.querySelector('button').addEventListener('click', shut);
    // A click on the dimmed page closes the box. Anything typed is kept until the page is reloaded.
    d.addEventListener('mousedown', function (e) { if (e.target === d) shut(); });
    function shut() { d.close(); tidy(); }
    function tidy() {
      if (d.open) return;
      if (!done.hidden) { done.hidden = true; body.hidden = false; }
      if (location.hash === f.hash) history.replaceState(null, '', location.pathname + location.search);
    }
    d.addEventListener('close', tidy);   // the Esc key closes the box without a click
    // Number boxes accept letters such as "e" in some browsers.
    form.elements.age.addEventListener('beforeinput', function (e) { if (e.data && /^\D$/.test(e.data)) e.preventDefault(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); send(f, form, body, done); });
    return (built[kind] = d);
  }

  function send(f, form, body, done) {
    var btn = form.querySelector('.fm-send'), err = form.querySelector('.fm-error');
    if (btn.disabled) return;
    var v = {}; ['name', 'age', 'email', 'country', 'message', 'why'].forEach(function (k) { if (form.elements[k]) v[k] = form.elements[k].value.trim(); });
    var fail = function (text) { err.textContent = text; err.hidden = false; btn.disabled = false; btn.textContent = f.send; };
    // Spaces alone pass the browser's own check, so look again after trimming.
    for (var k in v) if (!v[k]) { fail('Please fill in every box.'); form.elements[k].focus(); return; }
    if (!ACCESS_KEY) return fail('This form isn’t connected yet, so nothing was sent.');

    var data = { access_key: ACCESS_KEY, subject: f.subject + ': ' + v.name, from_name: 'PheraOS website', name: v.name, email: v.email, age: v.age };
    if (v.country) data.country = v.country;
    if (v.why) data.why_beta_test = v.why;
    if (v.message) data.message = v.message;
    if (form.elements.botcheck.checked) data.botcheck = true;

    err.hidden = true; btn.disabled = true; btn.textContent = 'Sending…';
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 20000);
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: stop.signal })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.success) throw new Error(String(r.status)); }); })
      .then(function () {
        form.reset(); btn.disabled = false; btn.textContent = f.send;
        done.querySelector('p').textContent = f.doneText.replace('{name}', function () { return v.name; }).replace('{email}', function () { return v.email; });
        body.hidden = true; done.hidden = false; done.querySelector('h2').focus();
      })
      .catch(function (e) {
        // Stopped by our own timer: it may have arrived, so don't claim it failed.
        if (e.name === 'AbortError') return fail('This is taking too long, so we can’t tell if it was sent. Your answers are still here. Please try again.');
        fail(e.message === '429' ? 'Too many messages were sent just now. Please wait a minute and try again.' : 'That didn’t send. Check your connection and try again. Your answers are still here.');
      })
      .then(function () { clearTimeout(timer); });
  }

  function open(kind) {
    var d = built[kind] || build(kind);
    for (var k in built) if (built[k] !== d && built[k].open) built[k].close();
    if (!d.open) d.showModal();
  }
  function fromHash() { for (var k in FORMS) if (location.hash === FORMS[k].hash) open(k); }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-form]');
    if (a && FORMS[a.dataset.form]) { e.preventDefault(); open(a.dataset.form); }
  });
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
