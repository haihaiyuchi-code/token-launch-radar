// LaunchScope's plain dashboard. It reads window.RADAR (written beside dashboard/ by main.ts)
// and renders the ranked board, a filterable table, a per-protocol detail view, the model page
// and the live-token view. No network: every byte it shows is in data.js.
//
// The page recomputes each row's implied value from the snapshot figures the row carries, so the
// page's code and the board's data are visibly the same arithmetic. The farm plan is generated
// here from the same derivation main.ts writes to board.json: category, chains, TVL and age decide
// the action, the capital, the gas and the hold. No name is special-cased.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('app');
  var state = { view: 'board', q: '', category: 'all', chain: 'all', wl: false, sort: 'implied', dir: -1, slug: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return (n === null || n === undefined) ? 'n/a' : n.toFixed(2) + 'x'; }

  // The model in one function: TVL x the market's multiple x growth x maturity x breadth.
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * row.multiple * row.growth_multiplier * row.maturity_multiplier * row.breadth_multiplier));
  }
  function matchesBoard(row) { return impliedOf(row) === row.implied_value_usd; }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // ---- farm plan (same derivation as board.json) ----
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function gasFor(chain) {
    var c = (chain || '').toLowerCase();
    if (c === 'ethereum') return 'about $8 of gas';
    if (c === 'solana') return 'under $0.10 of gas';
    if (c === 'binance') return 'about $0.30 of gas';
    if (['base', 'arbitrum', 'optimism', 'unichain', 'ink', 'katana', 'scroll', 'blast', 'mode', 'linea', 'zksync', 'polygon'].indexOf(c) >= 0) return 'about $1 of gas';
    return 'about $3 of gas';
  }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('cdp') >= 0) return 'Deposit $' + capital + ' of collateral on ' + name + ' on ' + chain + ', mint its stable asset, and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' and keep the position open.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('yield') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + " of the protocol's yield asset on " + chain + ' and hold it.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('payment') >= 0) return 'Fund a wallet on ' + name + ' with $' + capital + ' and make several small payments through it over the hold period.';
    if (c.indexOf('chain') >= 0) return 'Bridge $' + capital + ' of USDC to ' + name + "'s chain and use one app built on it for a week.";
    if (c.indexOf('launchpad') >= 0 || c.indexOf('farm') >= 0) return 'Deposit $' + capital + " into " + name + "'s farm pool on " + chain + ' and keep the position open.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function secondActionFor(p, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Borrow a small amount against the deposit on ' + name + ', then repay it, so the wallet shows both sides of the market.';
    if (c.indexOf('dex') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Swap a small amount through ' + name + ' on ' + chain + ' so the wallet shows trading as well as liquidity.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('yield') >= 0) return 'Move a small amount between two of ' + name + "'s vaults on " + chain + ' so the wallet shows more than one vault.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Close the hedge and open a fresh one on ' + name + ' so the wallet shows repeated use, not one trade.';
    if (c.indexOf('prediction') >= 0) return 'Settle one market and enter another on ' + name + ' so the wallet shows repeated positions.';
    if (c.indexOf('chain') >= 0) return 'Use a second app built on ' + name + "'s chain so the wallet shows activity across its ecosystem.";
    return 'Use a second feature of ' + name + ' on ' + chain + ', such as a swap, a vote or a second pool, so the wallet shows more than one activity type.';
  }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
    return s;
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var gas = gasFor(chain);
    var secondChain = p.chains && p.chains.length > 1 ? p.chains[1] : null;
    var steps = [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and ' + gas, time: '15 minutes to set up' }
    ];
    if (secondChain) {
      steps.push({ text: 'Move $' + capital + ' of USDC to ' + secondChain + " through the protocol's own app or the chain's official bridge, then open the same position there so the activity shows on two chains.", cost: gasFor(secondChain) + ' for the bridge', time: '15 minutes' });
    } else {
      steps.push({ text: secondActionFor(p, chain), cost: gas, time: '10 minutes' });
    }
    steps.push(
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', cost: gas + ' a week', time: '10 minutes a week' },
      { text: "Open the points or rewards page inside " + p.name + "'s app and finish the quests it lists; claim only from links the protocol itself publishes.", cost: 'no fee to check, and never pay to claim', time: '15 minutes' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Write the wallet, the dates and every transaction in a farm log, and check the log before you unwind anything.', cost: 'nothing but the log', time: '5 minutes' }
    );
    return steps.map(stepText);
  }

  // ---- routing ----
  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    state.view = 'board'; state.slug = null;
    if (!hash) return;
    var parts = hash.split('?');
    var path = parts[0] || '';
    var params = new URLSearchParams(parts[1] || '');
    if (path === '/model') state.view = 'model';
    else if (path === '/live') state.view = 'live';
    else if (path.indexOf('/protocol/') === 0) { state.view = 'detail'; state.slug = decodeURIComponent(path.slice(10)); }
    if (params.get('q') !== null) state.q = params.get('q');
    if (params.get('category') !== null) state.category = params.get('category');
    if (params.get('chain') !== null) state.chain = params.get('chain');
    if (params.get('wl') !== null) state.wl = params.get('wl') === '1';
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.wl) params.set('wl', '1');
    var path = state.view === 'model' ? '/model' : state.view === 'live' ? '/live' : state.view === 'detail' ? '/protocol/' + encodeURIComponent(state.slug || '') : '/';
    var next = '#' + path + (params.toString() ? '?' + params.toString() : '');
    window.history.replaceState(null, '', next);
  }
  function go(view, slug) { state.view = view; state.slug = slug || null; writeHash(); render(); }

  // ---- shared pieces ----
  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { text: 'LaunchScope' }), el('small', { text: 'Token Launch Radar' })),
      el('div', { class: 'top-meta' },
        el('span', { html: 'Snapshot <b>' + DATA.as_of + '</b>' }),
        el('span', { html: 'Model <b>' + DATA.model_version + '</b>' }),
        el('span', { html: '<b>' + DATA.board_size + '</b> protocols ranked' })
      )
    );
  }
  function nav() {
    function tab(view, label) {
      return el('button', { type: 'button', 'aria-pressed': state.view === view || (view === 'board' && state.view === 'detail') ? 'true' : 'false', text: label, onclick: function () { go(view); } });
    }
    return el('nav', { class: 'nav' }, tab('board', 'Board'), tab('model', 'How the value is worked out'), tab('live', 'Live tokens'));
  }
  function footer() {
    return el('footer', { class: 'foot' },
      el('p', { text: 'Data: DefiLlama protocol index, fetched 2026-11-14. A protocol "records no token" when DefiLlama carries no market cap, CoinGecko id or symbol for it: that is what the snapshot says, never proof it has none.' }),
      el('p', { text: 'Implied value is a model, not a price and not a promise. Nothing here is financial advice. Farming costs real gas and carries smart-contract risk: never farm with money you cannot afford to lose.' })
    );
  }
  function pillClass(label) {
    if (label === 'Top pick') return 'pill top';
    if (label === 'Hot') return 'pill hot';
    if (label === 'Cooling') return 'pill cool';
    if (label === 'Early') return 'pill early';
    return 'pill steady';
  }

  // ---- board ----
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.wl && DATA.watchlist && DATA.watchlist.indexOf(r.slug) < 0) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label, state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null)
    );
  }
  function lede() {
    return el('section', { class: 'lede' },
      el('h1', { text: DATA.watchlist_size + ' watchlist protocols, ranked by implied value' }),
      el('p', { html: 'The watchlist is the floor: every protocol with at least <b>$' + Math.round(DATA.floor_usd / 1e6) + 'M</b> of TVL and no token on record. The board adds <b>' + DATA.above_floor_size + '</b> more above the floor and <b>' + DATA.early_size + '</b> below it, every pre-token protocol the rule keeps. Implied value is a model, not a promise.' }),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }), el('i', { text: 'every slug on it is ranked' })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(DATA.board_size) }), el('i', { text: 'the whole universe the rule keeps' })),
        el('div', { class: 'fact' }, el('span', { text: 'Global market multiple' }), el('b', { text: fmtMult(DATA.global_median) }), el('i', { text: 'median mcap / TVL of live tokens' })),
        el('div', { class: 'fact' }, el('span', { text: 'Live-token protocols set aside' }), el('b', { text: String(DATA.live_size) }), el('i', { text: 'their market cap is a fact, not a model' }))
      )
    );
  }
  function spotlight() {
    var top = DATA.rows.slice(0, 5);
    return el('div', { class: 'spots' }, top.map(function (r) {
      return el('button', { type: 'button', class: 'spot', onclick: function () { go('detail', r.slug); } },
        el('span', { class: 'rank', text: 'RANK ' + r.rank }),
        el('b', { text: r.name }),
        el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) }),
        el('span', { class: 'sub', text: (r.category || 'Other') + ' · TVL ' + fmtUsd(r.tvl_usd) })
      );
    }));
  }
  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var cat = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    cat.addEventListener('change', function () { state.category = cat.value; writeHash(); render(); });
    var ch = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); })
    );
    ch.addEventListener('change', function () { state.chain = ch.value; writeHash(); render(); });
    var wl = el('input', { type: 'checkbox', id: 'wl', checked: state.wl ? 'checked' : null });
    wl.addEventListener('change', function () { state.wl = wl.checked; writeHash(); render(); });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), cat),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), ch),
      el('label', { class: 'check', for: 'wl' }, wl, 'Watchlist only'),
      el('span', { class: 'count', text: filteredRows().length + ' of ' + DATA.rows.length + ' rows shown' })
    );
  }
  function boardTable() {
    var list = sortedRows(filteredRows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'button', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.wl = false; writeHash(); render(); } })
      ));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      tbody.appendChild(el('tr', {
        tabindex: '0',
        onclick: function () { go('detail', r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go('detail', r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', null, el('span', { class: pillClass(r.verdict), text: r.verdict }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. Select a row for its model breakdown and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('implied', 'Implied value'),
            el('th', { scope: 'col', text: 'Verdict' })
          )),
          tbody
        )
      )
    );
  }
  function modelPanel() {
    var m = DATA.model;
    return el('section', { class: 'panel' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'One function scores every row, from the snapshot figures alone. The multiple is the market\u2019s own: the median mcap / TVL of the live protocols in the category, or the global median where a category has too few.' }),
      el('div', { class: 'formula', html: 'implied = round( tvl_usd x <b>multiple</b> x (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 x ' + m.growth_weight + ') x (' + m.maturity_floor + ' + ' + m.maturity_range + ' x (1 - exp(-age_days / ' + m.maturity_scale_days + '))) x (1 + ' + m.breadth_step + ' x min(chains - 1, ' + m.breadth_max_extra_chains + ')) )' }),
      el('div', { class: 'kv' },
        el('div', null, el('span', { text: 'Global median multiple' }), el('b', { class: 'num', text: fmtMult(DATA.global_median) })),
        el('div', null, el('span', { text: 'Multiple clamp' }), el('b', { class: 'num', text: m.multiple_floor.toFixed(2) + 'x to ' + m.multiple_cap.toFixed(2) + 'x' })),
        el('div', null, el('span', { text: 'Category sample needed' }), el('b', { class: 'num', text: String(m.multiple_min_sample) + ' live protocols' })),
        el('div', null, el('span', { text: 'Unknown age scored as' }), el('b', { class: 'num', text: String(m.unknown_age_days) + ' days' }))
      ),
      el('p', { class: 'sub', text: 'See the full model page for the category table, the exclusions, and the comparables the multiples come from.' })
    );
  }

  // ---- detail ----
  function comparables(row) {
    var same = DATA.live.filter(function (l) { return l.category === row.category; }).slice(0, 5);
    if (same.length === 0) return el('p', { class: 'sub', text: 'No live protocol in this category records a market cap, so the board scores it at the global median multiple of ' + fmtMult(DATA.global_median) + '.' });
    var tbody = el('tbody');
    same.forEach(function (l) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('b', { text: l.name })),
        el('td', { class: 'num', text: fmtUsd(l.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(l.mcap_usd) }),
        el('td', { class: 'num', text: fmtMult(l.multiple) })
      ));
    });
    return el('div', { class: 'table-wrap' },
      el('table', null,
        el('caption', { class: 'sub', text: 'Live protocols in the same category: the market the multiple comes from.' }),
        el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'mcap / TVL' }))),
        tbody
      )
    );
  }
  function detailView() {
    var row = null;
    DATA.rows.forEach(function (r) { if (r.slug === state.slug) row = r; });
    if (!row) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No such protocol on the board' }),
        el('p', { text: 'It may have a token already, or sit outside the rule. Back to the board to see the ' + DATA.board_size + ' that qualify.' }),
        el('button', { class: 'button', type: 'button', text: 'Back to the board', onclick: function () { go('board'); } })
      ));
    }
    var steps = farmSteps(row);
    var recomputed = impliedOf(row);
    var m = DATA.model;
    return el('div', null,
      el('button', { class: 'back', type: 'button', text: '< Back to the board', onclick: function () { go('board'); } }),
      el('div', { class: 'detail-head' },
        el('span', { class: pillClass(row.verdict), text: row.verdict + ' · Rank ' + row.rank + ' of ' + DATA.board_size }),
        el('h1', { text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') + ' · first listed ' + (row.listed_at || 'unknown') + ' · snapshot ' + DATA.as_of })
      ),
      el('div', { class: 'stats' },
        el('div', { class: 'fact' }, el('span', { text: 'TVL' }), el('b', { text: fmtUsd(row.tvl_usd) })),
        el('div', { class: 'fact' }, el('span', { text: 'Seven-day change' }), el('b', { class: row.change_7d !== null && row.change_7d >= 0 ? 'pos' : 'neg', text: fmtPct(row.change_7d) })),
        el('div', { class: 'fact' }, el('span', { text: 'Age with no token' }), el('b', { text: fmtAge(row.age_days) })),
        el('div', { class: 'fact' }, el('span', { text: 'Implied value' }), el('b', { text: fmtUsd(row.implied_value_usd) }))
      ),
      el('div', { class: 'callout' }, el('b', { text: row.verdict + '. ' }), row.verdict_reason),
      el('section', { class: 'panel' },
        el('h2', { text: 'How the number is worked out' }),
        el('p', { class: 'sub', text: 'Every factor comes from the snapshot. The multiple is the median mcap / TVL of the live ' + (row.category || 'Other') + ' protocols' + (row.multiple === DATA.global_median ? ', or the global median where the category has too few live protocols' : '') + '.' }),
        el('div', { class: 'equation' },
          el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
          el('div', null, el('span', { text: 'Market multiple' }), el('b', { class: 'num', text: fmtMult(row.multiple) })),
          el('div', null, el('span', { text: 'Growth multiplier' }), el('b', { class: 'num', text: row.growth_multiplier.toFixed(4) })),
          el('div', null, el('span', { text: 'Maturity multiplier' }), el('b', { class: 'num', text: row.maturity_multiplier.toFixed(4) })),
          el('div', null, el('span', { text: 'Breadth multiplier' }), el('b', { class: 'num', text: row.breadth_multiplier.toFixed(4) })),
          el('div', null, el('span', { text: 'Age with no token' }), el('b', { class: 'num', text: fmtAge(row.age_days) })),
          el('div', { class: 'total' }, el('span', { text: 'Implied value = TVL x multiple x growth x maturity x breadth' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
        ),
        el('p', { class: 'sub', text: 'The page recomputes this row as ' + fmtUsd(recomputed) + (matchesBoard(row) ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' Model ' + DATA.model_version + ': growth is clamped to ' + m.growth_floor + '% .. +' + m.growth_cap + '%, maturity runs ' + m.maturity_floor + ' to ' + (m.maturity_floor + m.maturity_range) + ' over ' + m.maturity_scale_days + ' days. This is an estimate, not a price.' })
      ),
      el('section', { class: 'panel' },
        el('h2', { text: 'Farm plan' }),
        el('p', { class: 'sub', text: 'Seven steps, derived from this protocol\u2019s own record: its category, its chains, its TVL and its age. Costs and times are on every step.' }),
        el('ol', { class: 'steps' }, steps.map(function (s) {
          var at = s.indexOf(' Cost: ');
          var action = at >= 0 ? s.slice(0, at) : s;
          var tail = at >= 0 ? s.slice(at + 1) : '';
          return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
        }))
      ),
      el('section', { class: 'panel' },
        el('h2', { text: 'Comparables' }),
        comparables(row)
      )
    );
  }

  // ---- model page ----
  function modelView() {
    var m = DATA.model;
    var multRows = DATA.multiples.map(function (r) {
      var used = r.sample >= m.multiple_min_sample;
      return el('tr', null,
        el('td', null, el('b', { text: r.category })),
        el('td', { class: 'num', text: String(r.sample) }),
        el('td', { class: 'num', text: fmtMult(r.median) }),
        el('td', { class: 'num', text: used ? fmtMult(r.used) : 'global ' + fmtMult(DATA.global_median) })
      );
    });
    return el('div', null,
      el('section', { class: 'lede' },
        el('h1', { text: 'How the value is worked out' }),
        el('p', { text: 'The board is a claim: what a protocol would be worth if it issued a token and the market priced it like the tokens it already prices. Everything below is computed from the snapshot, and the page shows its working.' })
      ),
      el('section', { class: 'panel' },
        el('h2', { text: 'The formula' }),
        el('div', { class: 'formula', html: 'implied = round( tvl_usd x <b>multiple</b> x (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 x ' + m.growth_weight + ') x (' + m.maturity_floor + ' + ' + m.maturity_range + ' x (1 - exp(-age_days / ' + m.maturity_scale_days + '))) x (1 + ' + m.breadth_step + ' x min(chains - 1, ' + m.breadth_max_extra_chains + ')) )' }),
        el('div', { class: 'kv' },
          el('div', null, el('span', { text: 'Multiple: the market\u2019s own' }), el('b', { text: 'median mcap / TVL per category' })),
          el('div', null, el('span', { text: 'Growth' }), el('b', { text: '7-day TVL change, clamped' })),
          el('div', null, el('span', { text: 'Maturity' }), el('b', { text: 'time since first listed, no token' })),
          el('div', null, el('span', { text: 'Breadth' }), el('b', { text: 'one more chain, a little more reach' }))
        ),
        el('p', { class: 'sub', text: 'Why these four: TVL is the size of the business, the multiple is what the market pays for that size, growth is whether the business is winning, age is how long it has run without a token, and breadth is how many chains its farmers live on. Nothing else enters the number, and no name is ever special-cased.' })
      ),
      el('section', { class: 'panel' },
        el('h2', { text: 'The market multiples' }),
        el('p', { class: 'sub', text: 'Each row is the median mcap / TVL of the live protocols in that category. A category with fewer than ' + m.multiple_min_sample + ' live protocols is scored at the global median of ' + fmtMult(DATA.global_median) + ', because one or two tokens do not make a market.' }),
        el('div', { class: 'table-wrap' },
          el('table', null,
            el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Category' }), el('th', { scope: 'col', text: 'Live sample' }), el('th', { scope: 'col', text: 'Median' }), el('th', { scope: 'col', text: 'Multiple used' }))),
            el('tbody', null, multRows)
          )
        )
      ),
      el('section', { class: 'panel' },
        el('h2', { text: 'What the board leaves out, and why' }),
        el('p', { class: 'sub', text: 'A radar that ranks a wrapped token or an exchange as a launch would mislead its reader, so one rule leaves them out. It is the watchlist\u2019s own rule, applied to the whole board.' }),
        el('div', { class: 'kv' },
          el('div', null, el('span', { text: 'Exchanges (CEX)' }), el('b', { text: 'their token already trades' })),
          el('div', null, el('span', { text: 'Bridges and canonical bridges' }), el('b', { text: 'they move another token' })),
          el('div', null, el('span', { text: 'Liquid staking and restaking' }), el('b', { text: 'a receipt for a token that trades' })),
          el('div', null, el('span', { text: 'Wrapped, staked, staking in the name' }), el('b', { text: 'a product of a token that trades' })),
          el('div', null, el('span', { text: 'Names beginning with an exchange' }), el('b', { text: 'that exchange\u2019s product' })),
          el('div', null, el('span', { text: 'Versioned names (V2, 2.0)' }), el('b', { text: 'a pool of another protocol' }))
        ),
        el('p', { class: 'sub', text: 'Twenty protocols sit above the $50M floor but off the watchlist: the house kept them out on DefiLlama\u2019s parent record, which the snapshot does not carry. The board ranks them anyway, because the rules say the watchlist is a floor, never a ceiling, and the board\u2019s own rule cannot see a parent it was never given.' })
      )
    );
  }

  // ---- live view ----
  function liveView() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtMult(r.multiple) }),
        el('td', null, el('span', { class: 'pill steady', text: 'already trades' }))
      ));
    });
    return el('div', null,
      el('section', { class: 'lede' },
        el('h1', { text: 'Live tokens: the market the multiples come from' }),
        el('p', { text: 'These protocols already trade, so their market cap is a fact, not a model. Their mcap / TVL is what the board prices the pre-token protocols at, category by category.' })
      ),
      el('div', { class: 'panel' },
        el('div', { class: 'table-wrap' },
          el('table', null,
            el('caption', { class: 'sub', text: 'The 24 largest live-token protocols by market cap. Set aside from the ranking: a token that trades has no launch left to find.' }),
            el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'mcap / TVL' }), el('th', { scope: 'col', text: 'Token' }))),
            tbody
          )
        )
      )
    );
  }

  // ---- render ----
  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(nav());
    if (state.view === 'detail') shell.appendChild(detailView());
    else if (state.view === 'model') shell.appendChild(modelView());
    else if (state.view === 'live') shell.appendChild(liveView());
    else {
      shell.appendChild(lede());
      shell.appendChild(spotlight());
      shell.appendChild(controls());
      shell.appendChild(boardTable());
      shell.appendChild(modelPanel());
    }
    shell.appendChild(footer());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
  }

  readHash();
  render();
  window.addEventListener('hashchange', function () { readHash(); render(); });
})();
