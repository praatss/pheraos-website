/* PheraOS themes. The palettes are generated from the app's own source, so the site and the app share the same colours.
   Load this in <head>, without defer, so the page never flashes the wrong theme.

   PheraTheme.list                 [{key, name, dark[9], light[9], swatch(look)}]
   PheraTheme.key / .look          current theme key, and always 'dark': this website has no light look
   PheraTheme.set(key)
   document event 'pheratheme'     fired after every change */
(function () {
  'use strict';
  // The page may only hide things for its entrance once scripts work. If site.js hasn't started after a moment, show everything.
  // This lives here, not in the page, because the pages' security policy refuses scripts written inside them.
  var html = document.documentElement;
  html.classList.add('js');
  setTimeout(function () { if (!html.classList.contains('ready')) html.classList.add('shown'); }, 2500);

  var P = [
  ["aurora","Aurora Sapphire","0A1740 1B2F8F 4A2C9C 0E3A7A 1E8FC0 5D6FE0 0B1C4E 3D2A8A 1A6FA8","C9D8FF 9CC4F2 C7B8F5 E3ECFF 8FD3EC AFB8F4 D8E2FF BCAEF0 A6E0F0","7FD8FF","2457D6"],
  ["arctic","Arctic Prism","0B1F26 0F5A66 2B4A5E 102A33 1FA3A8 5F8AA6 0D1A20 2D6F80 6E8C99","DDF3F7 A8E2E6 D9E6EE F2FAFC 8ED6D8 C3D9E6 E6F2F5 B4DDE3 D0E0E8","6FF0E6","0F7C86"],
  ["celestial","Celestial Indigo","140E3D 2D2A9E 5B2B8F 1A1752 3F6BE8 8A6CE0 120C33 4B2E99 2B4FC0","DCD6FF B3C2FF E0CCF7 EEEBFF 9FB6FA D2C4F7 E5DEFF C7B6F2 B8C8FB","B9A8FF","4B3BD6"],
  ["titanium","Titanium","15181D 3A4352 2A3140 1B1F26 56657A 3B4658 121418 333B48 4A5466","E6E9EE C9D0DA D8DCE3 F3F5F8 B9C3D0 D0D6DF EBEEF2 C3CAD4 DADFE6","A9C7EE","3C5A82"],
  ["rose","Rose Quartz","2A0E2C 8E2F6E 5A2A86 3A1236 D0568F 9A4FB0 240B26 7A2A66 B04A88","FFD6E8 F7B3D4 E6C7F5 FFE8F2 F29CC4 DDB8F0 FFDDEB F0AED0 E9C3EE","FF9AD0","C2256E"],
  ["emerald","Emerald Forest","06201A 0F6B4F 1F4D3A 0A2E24 2FB07A 3E7D5E 051812 175C45 4C9A6E","D5F2E3 A3E0C2 CDE6D5 EEF9F2 8DD6B0 BEDCC9 E0F4E8 B0DEC4 C8E8D4","6FF0B4","0E7A52"],
  ["ember","Sunset Ember","2A0F0A A2401F 6E2347 3A140C E0782E A24A5A 200B08 8A3320 C85A3A","FFE3D2 FFC39E F5C9D6 FFF1E8 FFB07A F0BFC8 FFE8DA FBC0A6 F6D0CC","FFB07A","C2491A"],
  ["ocean","Deep Ocean","031426 0B4A80 0A2F5C 061C36 1478B8 234F8A 020E1C 0C3D6E 1C66A0","D2E7FA 9FCBF0 C2D6EE EAF3FC 86BEEA B4CCEA DCEBF9 A8C9EC C6DCF3","5CC2FF","0B5FA6"],
  ["noir","Midnight Noir","050506 1C1C22 121216 0A0A0C 2A2A33 18181D 030304 141418 222229","F4F4F6 E2E2E7 EBEBEF FAFAFB D8D8DE E6E6EA F1F1F3 DDDDE2 E9E9ED","E8E8F0","1E1E26"],
  ["lavender","Lavender Mist","1C1630 5A4A8C 3E3366 251D3D 8D7BC4 6A5A9E 171226 4A3D78 7A69B2","EDE6FF D6CBF7 E6DDF7 F7F3FF C9BBF2 DDD2F5 F0EAFF D2C6F4 E3DAF8","C9B6FF","6A4FC2"],
  ["golden","Golden Hour","241A06 8A6214 5C3E12 30230A D1A23A 8F6A2A 1A1304 735212 B8892E","FFF2D2 F7DB9C F2E0BE FFF8E6 F0CD80 EED8AE FFF4DC F5D9A2 F4E4C2","FFD36E","9A6A08"],
  ["matcha","Matcha Calm","141C0E 4A6A2A 33421F 1C2613 7FA04A 56703A 10160B 3E5822 6C8C40","EEF5DC D6E7B0 E2EBCF F7FAEE C6DE98 DAE6C2 F1F6E2 D0E3AA E4EDD0","C2E68A","4E7A1C"],
  ["crimson","Crimson Nebula","22060E 8C1430 4A1446 300A16 D02A4A 7A2A6A 18040A 6E1028 B0283E","FFD9DF F7AAB8 EAC6DE FFEDF0 F2909F E0B4D2 FFE0E5 F4A6B4 EDC2D6","FF7A92","B0122E"]
  ];
  var DEFAULT = 'aurora', root = document.documentElement;
  var list = P.map(function (p) {
    var hex = function (s) { return s.split(' ').map(function (h) { return '#' + h; }); };
    var t = { key: p[0], name: p[1], dark: hex(p[2]), light: hex(p[3]), accentDark: '#' + p[4], accentLight: '#' + p[5] };
    // The app draws each theme tile from mesh colours 1, 4 and 2.
    t.swatch = function (look) { var m = t[look]; return 'linear-gradient(135deg,' + m[1] + ',' + m[4] + ',' + m[2] + ')'; };
    return t;
  });

  /* ── Colour maths ── */
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(a, b, k) { return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
  function css(c) { return 'rgb(' + c.map(Math.round).join(',') + ')'; }
  function lum(c) { var l = c.map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  var STATUS = { warn: ['#A34A00', '#FFB35C'], good: ['#1B7A3D', '#6FE09A'], bad: ['#C02A2A', '#FF9D94'] };   // [light, dark]
  var TINTS = ['#34C77B', '#A56BFF', '#4C8DFF', '#FF9F45'];                    // the subject colours used on this site
  var WHITE = [255, 255, 255], BLACK = [0, 0, 0], INK = { light: [18, 23, 41], dark: [247, 247, 247] };

  /* Works out readable colours for one theme. Every text colour reaches 4.5:1 on the hardest part of the background,
     both directly on the mesh and on a card. */
  function resolve(t, look) {
    var dark = look === 'dark', mesh = t[look].map(rgb), ink = INK[look], cardA = dark ? .075 : .42;
    var lit = function (c) { return mix(c, WHITE, dark ? .1 : 0); };            // the soft light in the top right
    var grounds = function (m) { var g = []; m.forEach(function (c) { g.push(lit(c), mix(lit(c), WHITE, cardA)); }); return g; };
    var worst = function (fg, g) { return Math.min.apply(null, g.map(function (b) { return contrast(fg, b); })); };
    // In dark mode, only the mesh colours too bright for white text are dimmed, and only as far as it needs.
    if (dark) mesh = mesh.map(function (c) { var d = 0; while (d < .8 && worst(ink, grounds([mix(c, BLACK, d)])) < 6.5) d += .02; return mix(c, BLACK, d); });
    var g = grounds(mesh);
    var cards = g.filter(function (b, i) { return i % 2; }), wells = g.concat(cards.map(function (b) { return mix(b, ink, .07); }));   // .07: the shaded wells inside cards
    var alpha = dark ? .66 : .6;                                                // the app's secondary text strength
    var soft = function (a) { return Math.min.apply(null, wells.map(function (b) { return contrast(mix(b, ink, a), b); })); };
    while (alpha < 1 && soft(alpha) < 4.5) alpha += .01;
    var readable = function (c) { var k = 0, v = c; while (k < 1 && worst(v, g) < 4.5) { k += .02; v = mix(c, ink, k); } return v; };
    var accent = rgb(dark ? t.accentDark : t.accentLight), text = readable(accent), status = {};
    for (var n in STATUS) status[n] = readable(rgb(STATUS[n][dark ? 1 : 0]));
    // Small text on accent-tinted pills, such as the times in My Week.
    var pills = cards.map(function (b) { return mix(b, accent, .16); }), pillText = text, kp = 0;
    while (kp < 1 && worst(pillText, pills) < 4.5) { kp += .02; pillText = mix(text, ink, kp); }
    // Subject names take as much of their own colour as stays readable.
    var share = .7, tinted = function (h) { return worst(mix(ink, rgb(h), share), g) >= 4.5; };
    while (share > 0 && !TINTS.every(tinted)) share -= .02;
    var on = contrast(WHITE, accent) >= contrast(INK.light, accent) ? WHITE : INK.light;
    return { mesh: mesh, accent: accent, accentText: text, status: status, tintShare: Math.max(0, share), pillText: pillText, wells: wells, pills: pills, cards: cards, onAccent: on, subAlpha: Math.min(1, alpha), ink: ink, grounds: g, contrast: contrast, mix: mix };
  }

  /* ── Background: the app's 3×3 mesh gradient, drawn small and scaled up ── */
  var PTS = [[0, 0], [.5, 0], [1, 0], [0, .5], [.62, .4], [1, .5], [0, 1], [.45, 1], [1, 1]], cache = {};
  function draw(id, mesh, dark) {
    if (cache[id]) return cache[id];
    var W = 180, H = 120, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'); if (!x) return '';
    var im = x.createImageData(W, H), d = im.data, N = 260, sum = new Float32Array(W * H * 4), s = function (v) { return v * v * (3 - 2 * v); };
    // Walk each of the four patches finely and average what lands on every pixel.
    for (var cy = 0; cy < 2; cy++) for (var cx = 0; cx < 2; cx++) {
      var q = [cy * 3 + cx, cy * 3 + cx + 1, cy * 3 + cx + 3, cy * 3 + cx + 4], P0 = PTS[q[0]], P1 = PTS[q[1]], P2 = PTS[q[2]], P3 = PTS[q[3]], A = mesh[q[0]], B = mesh[q[1]], C = mesh[q[2]], D = mesh[q[3]];
      for (var i = 0; i <= N; i++) for (var j = 0; j <= N; j++) {
        var u = j / N, v = i / N, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, a = s(u), b = s(v), k0 = (1 - a) * (1 - b), k1 = a * (1 - b), k2 = (1 - a) * b, k3 = a * b;
        var X = Math.min(W - 1, (P0[0] * w0 + P1[0] * w1 + P2[0] * w2 + P3[0] * w3) * W | 0), Y = Math.min(H - 1, (P0[1] * w0 + P1[1] * w1 + P2[1] * w2 + P3[1] * w3) * H | 0), o = (Y * W + X) * 4;
        for (var n = 0; n < 3; n++) sum[o + n] += A[n] * k0 + B[n] * k1 + C[n] * k2 + D[n] * k3;
        sum[o + 3]++;
      }
    }
    for (var y = 0; y < H; y++) for (var z = 0; z < W; z++) {
      var t = (y * W + z) * 4, m = sum[t + 3] || 1, l = Math.max(0, 1 - Math.hypot((z / W - .78) * 1.5, y / H - .12) / .62) * (dark ? .1 : .35);
      // A little noise hides the steps between neighbouring colours.
      for (var e = 0; e < 3; e++) { var g = sum[t + e] / m; d[t + e] = g + (255 - g) * l + Math.random() - .5; }
      d[t + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return (cache[id] = 'url(' + c.toDataURL('image/png') + ')');
  }

  /* ── State ── */
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private browsing: the choice just isn't kept */ } }
  function find(k) { return list.filter(function (t) { return t.key === k; })[0]; }
  var api = { list: list, key: find(read('phera.theme')) ? read('phera.theme') : DEFAULT, look: 'dark', resolve: resolve, find: find };
  function meta(name, v) { var m = document.querySelector('meta[name="' + name + '"]'); if (m) m.setAttribute('content', v); }
  function apply() {
    var t = find(api.key), r = resolve(t, api.look), st = root.style, dark = api.look === 'dark';
    root.setAttribute('data-theme', t.key); root.setAttribute('data-look', api.look);
    r.mesh.forEach(function (c, i) { st.setProperty('--m' + i, css(c)); });
    st.setProperty('--accent', css(r.accent)); st.setProperty('--accent-rgb', r.accent.map(Math.round).join(','));
    st.setProperty('--accent-text', css(r.accentText)); st.setProperty('--on-accent', css(r.onAccent));
    st.setProperty('--sub', 'rgba(' + r.ink.join(',') + ',' + r.subAlpha.toFixed(2) + ')');
    st.setProperty('--pill-text', css(r.pillText));
    st.setProperty('--tint-share', Math.round(r.tintShare * 100) + '%');
    for (var n in r.status) st.setProperty('--' + n, css(r.status[n]));
    st.setProperty('--mesh', draw(t.key + api.look, r.mesh, dark));
    meta('theme-color', css(r.mesh[0])); meta('color-scheme', api.look);
    document.dispatchEvent(new CustomEvent('pheratheme', { detail: { key: t.key, look: api.look } }));
  }
  api.set = function (k) { if (!find(k) || k === api.key) return; api.key = k; write('phera.theme', k); apply(); };
  // The site used to have a light look. Forget that choice if an earlier visit saved one.
  try { localStorage.removeItem('phera.look'); } catch (e) { /* private browsing */ }
  window.PheraTheme = api; apply();
})();
