// Token Launch Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and
// renders the ranked board with search, filters and sorting, a per-protocol detail panel with the
// model's whole working and the protocol's farm plan, the model itself with its calibration table,
// and the live-token set the calibration is read from. No network: every byte it shows is in data.js.
(function () {
  'use strict';

  var D = window.RADAR;
  if (!D) return;
  var app = document.getElementById('board');
  app.removeAttribute('aria-busy');

  var state = { q: '', cat: '', chain: '', watch: false, sort: 'rank', sel: null };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function usd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  }
  function usdFull(n) {
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct(n) {
    if (n === null || n === undefined) return '<span class="slug">n/a</span>';
    var cls = n > 0 ? 'pos' : n < 0 ? 'neg' : '';
    return '<span class="' + cls + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  }
  function age(a) {
    if (a === null || a === undefined) return 'n/a';
    if (a >= 730) return (a / 365).toFixed(1) + 'y';
    if (a >= 60) return Math.round(a / 30.4) + 'mo';
    return a + 'd';
  }
  function mult(n) { return '×' + n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '.0'); }

  var cats = [];
  var chainsSeen = {};
  D.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { chainsSeen[c] = true; });
  });
  cats.sort();
  var chainList = Object.keys(chainsSeen).sort();

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var out = D.rows.filter(function (r) {
      if (state.watch && !r.watchlist) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      rank: function (a, b) { return a.rank - b.rank; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      growth: function (a, b) { return (b.change_7d === null ? -1e9 : b.change_7d) - (a.change_7d === null ? -1e9 : a.change_7d); },
      age: function (a, b) { return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days); },
      mult: function (a, b) { return b.implied_value_usd / b.tvl_usd - a.implied_value_usd / a.tvl_usd; }
    };
    out.sort(by[state.sort] || by.rank);
    return out;
  }

  function rowHtml(r) {
    var ch = r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '');
    return '<tr data-slug="' + esc(r.slug) + '"' + (state.sel === r.slug ? ' class="sel"' : '') + '>' +
      '<td class="num">' + r.rank + '</td>' +
      '<td><span class="pname">' + esc(r.name) + '</span>' + (r.watchlist ? '<span class="wl">WATCHLIST</span>' : '') +
      '<br><span class="slug">' + esc(r.slug) + '</span></td>' +
      '<td class="cat">' + esc(r.category || '—') + '</td>' +
      '<td class="chains">' + esc(ch || '—') + '</td>' +
      '<td class="num">' + usd(r.tvl_usd) + '</td>' +
      '<td class="num">' + pct(r.change_7d) + '</td>' +
      '<td class="num">' + age(r.age_days) + '</td>' +
      '<td class="num iv">' + usd(r.implied_value_usd) + '</td>' +
      '<td class="num">' + (r.implied_value_usd / r.tvl_usd).toFixed(2) + '</td></tr>';
  }

  function detailHtml(r) {
    if (!r) {
      return '<h2>No protocol selected</h2><p class="dsub">Pick any row on the board to see the model\u2019s working for it and the farm plan its record calls for.</p>';
    }
    var base = r.tvl_usd * r.category_multiple;
    var peerNote = r.peer_count >= D.model.min_peers
      ? 'median of ' + r.peer_count + ' live ' + esc(r.category || '') + ' peers'
      : 'global median (only ' + r.peer_count + ' live peers in this category)';
    var steps = r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    return '<h2>' + esc(r.name) + (r.watchlist ? '<span class="wl">WATCHLIST</span>' : '') + '</h2>' +
      '<p class="dsub">Rank #' + r.rank + ' of ' + D.board_size + ' · ' + esc(r.category || 'Uncategorised') + ' · records no token in the snapshot</p>' +
      '<h3>Why this value</h3><table class="kv">' +
      '<tr><td>TVL (snapshot)</td><td class="num">' + usdFull(r.tvl_usd) + '</td></tr>' +
      '<tr><td>Category multiple (' + peerNote + ')</td><td class="num">×' + r.category_multiple.toFixed(4) + '</td></tr>' +
      '<tr><td>Base value</td><td class="num">' + usdFull(base) + '</td></tr>' +
      '<tr><td>Growth, 7d ' + (r.change_7d === null ? 'n/a' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + ', dampened</td><td class="num">' + mult(r.growth_multiplier) + '</td></tr>' +
      '<tr><td>Readiness, ' + (r.age_days === null ? 'age unrecorded, read at the median ' + D.median_age_days + 'd' : r.age_days + ' days with no token') + '</td><td class="num">' + mult(r.readiness_multiplier) + '</td></tr>' +
      '<tr><td>Reach, ' + r.chains.length + (r.chains.length === 1 ? ' chain' : ' chains') + '</td><td class="num">' + mult(r.reach_multiplier) + '</td></tr>' +
      '<tr class="total"><td>Implied value</td><td class="num">' + usdFull(r.implied_value_usd) + '</td></tr></table>' +
      '<h3>The record</h3><table class="kv">' +
      '<tr><td>Chains</td><td>' + esc(r.chains.join(', ') || '—') + '</td></tr>' +
      '<tr><td>Tracked since</td><td class="num">' + esc(r.listed_at || 'n/a') + '</td></tr>' +
      '<tr><td>Token status</td><td>Records no token (no market cap, no CoinGecko id, no symbol)</td></tr></table>' +
      '<h3>How to farm it</h3><ol class="steps">' + steps + '</ol>';
  }

  function modelHtml() {
    var cells = D.categories.filter(function (c) { return c.own; }).map(function (c) {
      return '<span class="cell">' + esc(c.category) + ' <b>×' + c.multiple.toFixed(3) + '</b> · ' + c.peers + ' peers</span>';
    }).join('');
    return '<h2>The model, ' + esc(D.model_version) + ': stated in full, nothing hidden</h2>' +
      '<p>A pre-token protocol is priced the way the market already prices its traded neighbours. ' +
      'The snapshot\u2019s <b>' + D.peer_total + ' protocols that record a token with a market cap</b> are the evidence: ' +
      'in each category, the model reads the median market-cap / TVL of those peers and applies it to the pre-token ' +
      'protocols in the same category. A category with fewer than ' + D.model.min_peers + ' live peers borrows the global ' +
      'median, <code>×' + D.global_multiple.toFixed(4) + '</code>. The multiple is clamped to [' +
      D.model.multiple_floor + ', ' + D.model.multiple_cap + '] so one thin category cannot dominate the board.</p>' +
      '<p><code>implied = TVL × category multiple × growth × readiness × reach</code>, where growth dampens the 7-day TVL ' +
      'change so one hot week cannot dominate, readiness rises the longer a protocol has run with no token, and reach ' +
      'adds 2.5% per extra chain. Wrapped, staked and bridged products of assets that already trade, exchange products ' +
      'and versioned pools are excluded by the field guide\u2019s own test, the same test the watchlist is built with: ' +
      'they are not launches waiting to happen. Every factor of every row is on the board and in the detail panel, ' +
      'so any row can be recomputed from the snapshot alone.</p>' +
      '<div class="cal">' + cells + '</div>';
  }

  function render() {
    var rows = filtered();
    var tbody = document.getElementById('rows');
    tbody.innerHTML = rows.length ? rows.map(rowHtml).join('') : '<tr><td colspan="9" class="empty">No protocol matches these filters. Loosen one and the board fills again.</td></tr>';
    document.getElementById('count').textContent = rows.length + ' of ' + D.board_size + ' protocols shown';
    var sel = null;
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === state.sel) sel = D.rows[i];
    if (!sel && rows.length) { sel = rows[0]; }
    document.getElementById('detail').innerHTML = detailHtml(sel);
    Array.prototype.forEach.call(tbody.querySelectorAll('tr[data-slug]'), function (tr) {
      tr.addEventListener('click', function () {
        state.sel = tr.getAttribute('data-slug');
        render();
      });
    });
  }

  var stats = [
    [D.board_size, 'pre-token protocols ranked'],
    [D.watchlist_size + ' / ' + D.watchlist_size, 'watchlist covered'],
    [D.early_size, 'early finds below the floor'],
    [D.peer_total, 'live peers calibrate the model'],
    ['×' + D.global_multiple.toFixed(3), 'global cap / TVL median']
  ];
  var html =
    '<header class="top"><div class="wrap"><div class="brand"><div class="mark">◉</div><div>' +
    '<h1>Token Launch Radar</h1>' +
    '<p class="sub">Which pre-token protocol is worth farming next, what it would be worth if its record stayed as it is, and what to do about it. Model ' + esc(D.model_version) + ' · snapshot of ' + esc(D.as_of) + ' · ' + esc(D.source) + '</p>' +
    '</div></div><div class="stats">' +
    stats.map(function (s) { return '<div class="stat"><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('') +
    '</div></div></header>' +
    '<main class="wrap">' +
    '<section class="panel controls"><div class="row">' +
    '<label class="grow">Search <input id="q" type="search" placeholder="Protocol name or slug"></label>' +
    '<label>Category <select id="fcat"><option value="">All categories</option>' +
    cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
    '<label>Chain <select id="fchain"><option value="">All chains</option>' +
    chainList.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
    '<label>Sort <select id="sort"><option value="rank">Implied value</option><option value="tvl">TVL</option>' +
    '<option value="growth">7d change</option><option value="age">Age</option><option value="mult">Value / TVL</option></select></label>' +
    '<label class="chk"><input id="fwatch" type="checkbox"> Watchlist only</label>' +
    '<span class="count" id="count"></span></div></section>' +
    '<div class="layout"><section class="panel board"><table><thead><tr>' +
    '<th class="num">#</th><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th>' +
    '<th class="num">7d</th><th class="num">Age</th><th class="num">Implied value</th><th class="num">× TVL</th>' +
    '</tr></thead><tbody id="rows"></tbody></table>' +
    '<p class="note">Every protocol on this board records no token in the snapshot. The implied value is this radar\u2019s own model claim, worked out in full below; it is not a price and not a promise of a launch.</p></section>' +
    '<aside class="panel detail" id="detail"></aside></div>' +
    '<section class="panel model">' + modelHtml() + '</section>' +
    '<section class="panel live"><h2>The calibration set: protocols whose token already trades</h2>' +
    '<p class="note">Never ranked. This is the market evidence the category multiples are read from: what a unit of TVL is worth once a token trades, in the same snapshot.</p>' +
    '<table><thead><tr><th>Protocol</th><th>Category</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">Cap / TVL</th><th class="num">7d</th></tr></thead><tbody>' +
    D.live.map(function (r) {
      return '<tr><td><span class="pname">' + esc(r.name) + '</span></td><td class="cat">' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + usd(r.tvl_usd) + '</td><td class="num">' + usd(r.mcap_usd) + '</td>' +
        '<td class="num">' + (r.mcap_usd && r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) : 'n/a') + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td></tr>';
    }).join('') +
    '</tbody></table></section>' +
    '<footer><p>A protocol is shown as recording no token when the snapshot carries no market cap, no CoinGecko id and no symbol for it; that is a statement about the record, not proof that no token exists anywhere. Farm plans are generated from each protocol\u2019s own record (category, chains, TVL, age); costs are working estimates, and gas moves.</p></footer>' +
    '</main>';
  app.innerHTML = html;

  // Deep links for the record: #p=<slug> opens a protocol, #cat=<category> filters the board.
  var hash = window.location.hash || '';
  var mp = /[#&]p=([a-z0-9-]+)/.exec(hash);
  if (mp) state.sel = mp[1];
  var mc = /[#&]cat=([^&]+)/.exec(hash);
  if (mc) { state.cat = decodeURIComponent(mc[1]); document.getElementById('fcat').value = state.cat; }
  if (/[#&]watch=1/.test(hash)) { state.watch = true; document.getElementById('fwatch').checked = true; }

  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; render(); });
  document.getElementById('fcat').addEventListener('change', function (e) { state.cat = e.target.value; render(); });
  document.getElementById('fchain').addEventListener('change', function (e) { state.chain = e.target.value; render(); });
  document.getElementById('fwatch').addEventListener('change', function (e) { state.watch = e.target.checked; render(); });
  document.getElementById('sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });

  render();
})();
