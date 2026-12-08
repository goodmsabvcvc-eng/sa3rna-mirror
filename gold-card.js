/* SA3RNA gold card v3 (user order 2026-11-30 7:40): gold sits in the USD
   slot (top, full-width); USD moves to the end of the currency grid via the
   app's own order storage (one-time per browser, then user's customize wins).
   Clean card: price + change + freshness chip, like every other card.
   No karat table / theoretical sublines displayed; the backend keeps the
   theoretical labeling and basis data in /api/gold. */
(function () {
  // ---- one-time order swap: USD to the end (gold takes its slot) ----
  // The React app mounts BEFORE this deferred script and immediately rewrites
  // the stored order, so the write must happen after its mount write: schedule
  // at +400ms, then reload once. Guard set up-front so it schedules once.
  try {
    if (!localStorage.getItem('sa3rna-order-gold-v1b')) {
      localStorage.setItem('sa3rna-order-gold-v1b', '1');
      setTimeout(function () {
        try {
          var KEY = 'sa3rna-home-v3';
          var DEF = ['USD', 'EUR', 'EGP', 'QAR', 'SAR', 'AED', 'OMR', 'KWD', 'GBP'];
          var cur = DEF;
          var raw = localStorage.getItem(KEY);
          if (raw) { var p = JSON.parse(raw); if (Array.isArray(p) && p.length) cur = p; }
          if (cur.indexOf('USD') !== -1 && cur[cur.length - 1] !== 'USD') {
            cur = cur.filter(function (c) { return c !== 'USD'; });
            cur.push('USD');
            localStorage.setItem(KEY, JSON.stringify(cur));
            location.reload();
          }
        } catch (e) {}
      }, 400);
    }
  } catch (e) {}

  var LANG = function () {
    try { var l = localStorage.getItem('sa3rna-lang'); if (l === 'en') return 'en'; if (l === 'ar') return 'ar'; } catch (e) {}
    return (document.documentElement.lang || '').slice(0, 2) === 'en' ? 'en' : 'ar';
  };
  var T = {
    ar: { title: 'الذهب', code: 'XAU', sdg: 'ج.س', live: 'مباشر', delayed: 'متأخر', stale: 'قديم', dead: 'متوقف', ago: 'قبل', min: 'د' },
    en: { title: 'Gold', code: 'XAU', sdg: 'SDG', live: 'Live', delayed: 'Delayed', stale: 'Stale', dead: 'Dead', ago: '', min: ' min ago' }
  };
  function fmt(n) { return n == null ? '-' : Math.round(n).toLocaleString('en-US'); }
  function ago(iso, t) {
    if (!iso) return '-';
    var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return t.ago ? (t.ago + ' ' + m + ' ' + t.min) : (m + t.min);
  }
  function changeLine(d, t, cur) {
    var h = d.history || [];
    if (h.length < 2) return '<span class="age">' + ago(d.freshness && d.freshness.as_of, t) + '</span>';
    var latest = h[h.length - 1];
    var target = new Date(latest.t).getTime() - 24 * 3600 * 1000;
    var old = h[0];
    for (var i = 0; i < h.length; i++) {
      if (Math.abs(new Date(h[i].t).getTime() - target) < Math.abs(new Date(old.t).getTime() - target)) old = h[i];
    }
    if (!old.usd_oz || !latest.usd_oz || old.usd_oz === latest.usd_oz) return '<span class="age">' + ago(d.freshness && d.freshness.as_of, t) + '</span>';
    var pct = (latest.usd_oz - old.usd_oz) / old.usd_oz * 100;
    var abs = Math.round(Math.abs(pct) / 100 * cur);
    var up = pct > 0;
    return '<span class="chg ' + (up ? 'up' : 'down') + '">' + (up ? '▲' : '▼') + ' ' + fmt(abs) + ' · ' + Math.abs(pct).toFixed(2) + '%</span>';
  }
  function card(d) {
    var t = T[LANG()];
    var th = d.theoretical_sdg || {}, pg = th.per_gram_sdg || {};
    var fs = (d.freshness && d.freshness.status) || 'dead';
    var big = pg['24k'] ? pg['24k'].sdg : null;
    return '<div class="x-card-top">'
      + '<svg class="flag" width="34" height="34" viewBox="0 0 340 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="xau-g" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#ffe9a8"/><stop offset="0.55" stop-color="#f0c75e"/><stop offset="1" stop-color="#b8860b"/></radialGradient></defs><rect width="340" height="340" fill="url(#xau-g)"/><text x="170" y="205" font-family="Georgia, \'Times New Roman\', serif" font-size="120" font-weight="bold" text-anchor="middle" fill="#5a4100">Au</text></svg>'
      + '<div class="x-cn"><b>' + t.title + '</b><small>' + t.code + '</small></div>'
      + '<i class="fresh-dot ' + (fs === 'live' ? 'fresh' : 'aged') + '" aria-hidden="true"></i>'
      + '<span class="fs-chip fs-' + fs + '">' + t[fs] + '</span></div>'
      + (big ? '<div class="x-price"><span class="num big">' + fmt(big) + '</span> <small>' + t.sdg + '</small></div>'
             + '<div class="x-card-f">' + changeLine(d, t, big) + '</div>'
             : '<div class="x-na">' + (LANG() === 'ar' ? 'غير متاح' : 'Unavailable') + '</div>');
  }
  function render(d) {
    var el = document.getElementById('sa3rna-gold-card');
    if (!el) return;
    el.className = 'x-card ' + ((d.freshness && d.freshness.status === 'live') ? 'fresh' : 'aged');
    el.innerHTML = card(d);
  }
  var CACHE = 'sa3rna-gold-cache-v1';
  function renderCached() {
    try {
      var raw = localStorage.getItem(CACHE);
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (d && d.ok) { render(d); return true; }
    } catch (e) {}
    return false;
  }
  var loading = false;
  function load(attempt) {
    if (loading) return;
    loading = true;
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 8000) : null;
    fetch('/api/gold', { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) {
        render(d);
        try { localStorage.setItem(CACHE, JSON.stringify(d)); } catch (e) {}
      } else { throw new Error('bad'); }
    }).catch(function () {
      // Keep the last good values on screen; retry soon, and the 60s interval keeps trying.
      if (!renderCached() && (attempt || 0) < 3) setTimeout(function () { load((attempt || 0) + 1); }, 5000);
    }).then(function () { if (timer) clearTimeout(timer); loading = false; });
  }
  function mount() {
    if (document.getElementById('sa3rna-gold-card')) { load(); return; }
    var grid = document.querySelector('.x-grid');
    if (!grid || !grid.parentElement) return;
    var el = document.createElement('article');
    el.id = 'sa3rna-gold-card';
    el.className = 'x-card aged';
    el.style.setProperty('--i', '0');
    el.style.marginBottom = '10px';
    grid.parentElement.insertBefore(el, grid);
    if (!renderCached()) {
      var t = T[LANG()];
      el.innerHTML = '<div class="x-card-top"><svg class="flag" width="34" height="34" viewBox="0 0 340 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="xau-g" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#ffe9a8"/><stop offset="0.55" stop-color="#f0c75e"/><stop offset="1" stop-color="#b8860b"/></radialGradient></defs><rect width="340" height="340" fill="url(#xau-g)"/><text x="170" y="205" font-family="Georgia, \'Times New Roman\', serif" font-size="120" font-weight="bold" text-anchor="middle" fill="#5a4100">Au</text></svg>'
        + '<div class="x-cn"><b>' + t.title + '</b><small>' + t.code + '</small></div></div>'
        + '<div class="x-na">' + (LANG() === 'ar' ? 'جار التحميل…' : 'Loading…') + '</div>';
    }
    load();
  }
  // Layout: with gold in the top slot, the grid's own first card must not
  // span full width (its :first-child rule was written for USD's old slot).
  // Keep .x-card.open (expanded card) full-width as designed.
  try {
    if (!document.getElementById('sa3rna-gold-css')) {
      var st = document.createElement('style');
      st.id = 'sa3rna-gold-css';
      st.textContent = '.x-grid > article.x-card:first-child:not(.open){grid-column:auto}';
      document.head.appendChild(st);
    }
  } catch (e) {}

  // Language toggle: re-render instantly from the cached payload in the new
  // language, like the app's own cards do via state (user order 2026-11-30).
  try {
    new MutationObserver(function () { renderCached(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}

  var fast = 0;
  var iv = setInterval(function () { fast++; mount(); if (fast > 40) { clearInterval(iv); setInterval(mount, 15000); } }, 500);
  setInterval(load, 60000);
})();
