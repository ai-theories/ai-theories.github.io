import { SYMBOLS } from './data.js';
import { IntentTrail } from './intent.js';
import { classifyDeterministic, classifyWithPromptApi, validatePrediction } from './classifier.js';
import { decidePolicy } from './policy.js';
import { SpeculationRuleManager } from './rules.js';
import { createTransport, chooseTransport } from './transport.js';

const $ = (id) => document.getElementById(id);
const logBox = $('log');
const log = (msg) => { logBox.textContent += `${new Date().toLocaleTimeString()} ${msg}\n`; logBox.scrollTop = logBox.scrollHeight; };

const state = {
  rows: SYMBOLS.map((s) => ({ ...s })),
  selectedSymbol: null,
  columnSet: 'Overview',
  preset: 'All',
  flags: new Map(),
  watchlist: new Set(),
  scanningUntil: 0,
  classifyToken: 0,
};
const trail = new IntentTrail();
const knownSymbols = new Set(SYMBOLS.map((s) => s.symbol));
const rules = new SpeculationRuleManager(document, {
  onEvent: (e) => log(`Speculation rule ${e.type}: ${e.url ?? ''}`),
});

const COLUMN_SETS = {
  Overview: [
    ['Symbol', null], ['Price', (r) => '$' + r.price.toFixed(2)],
    ['Change %', (r) => pct(r.changePercent)], ['Volume', (r) => fmtVol(r.volume)],
    ['Rel vol', (r) => r.relativeVolume.toFixed(1)], ['Market cap', (r) => '$' + r.marketCapB + 'B'],
    ['P/E', (r) => r.pe.toFixed(1)], ['EPS', (r) => r.eps.toFixed(2)],
    ['Div yield', (r) => r.dividendYield.toFixed(1) + '%'], ['Sector', (r) => r.sector],
    ['Rating', (r) => `<span class="rating-${r.rating.toLowerCase()}">${r.rating}</span>`],
  ],
  Performance: [
    ['Symbol', null], ['Price', (r) => '$' + r.price.toFixed(2)],
    ['Day %', (r) => pct(r.changePercent)], ['Week %', (r) => pct(r.weekChange)],
    ['Month %', (r) => pct(r.monthChange)], ['Year %', (r) => pct(r.yearChange)],
    ['Volume', (r) => fmtVol(r.volume)],
  ],
  Technicals: [
    ['Symbol', null], ['Price', (r) => '$' + r.price.toFixed(2)],
    ['Change %', (r) => pct(r.changePercent)], ['RSI', (r) => r.rsi],
    ['MACD', (r) => r.macd.toFixed(2)], ['vs SMA50 %', (r) => pct(r.sma50Distance)],
    ['Rating', (r) => `<span class="rating-${r.rating.toLowerCase()}">${r.rating}</span>`],
  ],
};
const pct = (v) => `<span class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '+' : ''}${v.toFixed(1)}%</span>`;
const fmtVol = (v) => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1e3) + 'K';

const PRESETS = {
  All: () => true,
  'Top gainers': (r) => r.changePercent >= 2.5,
  'High volume': (r) => r.volume >= 3000000,
  Technology: (r) => r.sector === 'Technology',
  'Dividend payers': (r) => r.dividendYield >= 2,
};

function detailUrl(symbol, destination) {
  return `./detail.html?symbol=${encodeURIComponent(symbol)}&destination=${destination}`;
}

async function predictAndSpeculate(event) {
  trail.record(event);
  const token = ++state.classifyToken;
  let prediction = classifyDeterministic({
    trail, selectedSymbol: state.selectedSymbol, scanning: Date.now() < state.scanningUntil,
  });
  // Medium signal: try the Prompt API, fall back to the heuristic result.
  if (event.name === 'search-narrowed') {
    const summary = 'Predict the next document from a stock screener. '
      + `Selected: ${state.selectedSymbol}. Remaining symbols: ${visibleRows().map((r) => r.symbol).join(', ')}. `
      + `Events: ${trail.recent().map((e) => `${e.name} ${e.symbol ?? ''}`).join(', ')}`;
    const modelPrediction = await classifyWithPromptApi(summary, knownSymbols);
    if (token !== state.classifyToken) return;
    if (modelPrediction) { prediction = modelPrediction; log('Prompt API prediction used.'); }
    else log('Prompt API unavailable; heuristic prediction used.');
  }
  prediction = validatePrediction(prediction, knownSymbols)
    ?? { destination: 'none', symbol: null, confidence: 0, reasonCode: 'invalid' };
  log(`Event ${event.name} ${event.symbol ?? ''} -> prediction ${JSON.stringify(prediction)}`);
  const decision = decidePolicy({
    prediction,
    predictedAt: Date.now(),
    entitlement: $('entitlement').value,
    chartRequiresPaid: $('chartRequiresPaid').checked,
    prerenderCountsAsDisplay: $('prerenderCountsAsDisplay').checked,
    realTimeDisplayAllowed: $('realTimeAllowed').checked,
    saveData: Boolean(navigator.connection?.saveData),
    effectiveType: navigator.connection?.effectiveType ?? null,
    speculationRulesSupported: Boolean(window.HTMLScriptElement?.supports?.('speculationrules')),
  });
  log(`Policy: ${decision.approved ? 'APPROVED' : 'rejected'} (${decision.reason})`);
  if (decision.approved) {
    const url = new URL(detailUrl(prediction.symbol, prediction.destination), location.href).href;
    rules.prerender(url);
  }
}

function visibleRows() {
  const query = $('search').value.trim().toLowerCase();
  const sector = $('sector').value;
  const minChange = Number($('minChange').value);
  return state.rows.filter((r) =>
    PRESETS[state.preset](r)
    && (sector === 'all' || r.sector === sector)
    && r.changePercent >= minChange
    && (!query || r.symbol.toLowerCase().includes(query) || r.name.toLowerCase().includes(query)));
}

function render() {
  const columns = COLUMN_SETS[state.columnSet];
  $('tableHead').innerHTML = '<tr>' + columns.map(([name]) => `<th>${name}</th>`).join('') + '</tr>';
  const rows = visibleRows();
  $('tableBody').innerHTML = rows.map((r) => {
    const flag = state.flags.get(r.symbol);
    const symbolCell = `<td>${flag ? `<span class="flag-dot" style="background:${flag}"></span>` : ''}`
      + `<a class="ticker" data-symbol="${r.symbol}" target="_blank" rel="noopener" `
      + `href="${detailUrl(r.symbol, 'overview')}">${r.symbol}</a>`
      + `<span class="delayed" title="Delayed quote">15m</span>`
      + `<span class="company">${r.name}${state.watchlist.has(r.symbol) ? ' ★' : ''}</span></td>`;
    const cells = columns.slice(1).map(([, fn]) => `<td>${fn(r)}</td>`).join('');
    return `<tr data-symbol="${r.symbol}" class="${r.symbol === state.selectedSymbol ? 'selected' : ''}">${symbolCell}${cells}</tr>`;
  }).join('');
  $('resultCount').textContent = `${rows.length} of ${state.rows.length} simulated symbols · quotes delayed 15 minutes`;
  bindRows();
  return rows;
}

function bindRows() {
  document.querySelectorAll('#tableBody tr').forEach((tr) => {
    const symbol = tr.dataset.symbol;
    tr.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      state.selectedSymbol = symbol;
      render();
      void predictAndSpeculate({ name: 'row-selected', symbol });
    });
    tr.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      state.selectedSymbol = symbol;
      render();
      trail.record({ name: 'context-menu-opened', symbol });
      log(`Event context-menu-opened ${symbol}`);
      openContextMenu(e.clientX, e.clientY, symbol);
    });
  });
  document.querySelectorAll('a.ticker').forEach((link) => {
    const symbol = link.dataset.symbol;
    let dwellTimer = null;
    link.addEventListener('mouseenter', () => {
      dwellTimer = setTimeout(() => void predictAndSpeculate({ name: 'ticker-link-hover', symbol }), 350);
    });
    link.addEventListener('mouseleave', () => clearTimeout(dwellTimer));
    link.addEventListener('focus', () => void predictAndSpeculate({ name: 'ticker-link-focus', symbol }));
    link.addEventListener('click', (e) => e.stopPropagation());
  });
}

function openContextMenu(x, y, symbol) {
  const menu = $('contextMenu');
  menu.innerHTML = `<div class="menu-title">${symbol}</div>
    <div class="flag-row">${['#f23645', '#e8b93e', '#089981', '#2962ff', '#9c27b0']
      .map((c) => `<button data-flag="${c}" style="background:${c}" aria-label="Flag ${c}"></button>`).join('')}</div>
    <button data-action="watchlist">${state.watchlist.has(symbol) ? 'Remove from' : 'Add to'} watchlist</button>
    <button data-action="chart">Open chart workspace</button>
    <button data-action="overview">See overview</button>`;
  menu.hidden = false;
  menu.style.left = Math.min(x, innerWidth - 240) + 'px';
  menu.style.top = Math.min(y, innerHeight - 240) + 'px';
  menu.querySelectorAll('[data-flag]').forEach((btn) => btn.addEventListener('click', () => {
    state.flags.set(symbol, btn.dataset.flag); menu.hidden = true; render();
    log(`Flagged ${symbol} (interest signal, no speculation)`);
  }));
  menu.querySelectorAll('[data-action]').forEach((btn) => {
    const action = btn.dataset.action;
    if (action !== 'watchlist') {
      btn.addEventListener('mouseenter', () =>
        void predictAndSpeculate({ name: 'context-menu-action-hover', symbol, destination: action }));
    }
    btn.addEventListener('click', () => {
      menu.hidden = true;
      if (action === 'watchlist') {
        state.watchlist.has(symbol) ? state.watchlist.delete(symbol) : state.watchlist.add(symbol);
        render(); log(`Watchlist updated for ${symbol} (interest signal, no speculation)`);
      } else {
        window.open(detailUrl(symbol, action), '_blank', 'noopener');
      }
    });
  });
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('#contextMenu')) $('contextMenu').hidden = true;
});

// Presets, sectors, tabs
for (const name of Object.keys(PRESETS)) {
  const btn = document.createElement('button');
  btn.className = 'preset' + (name === 'All' ? ' active' : '');
  btn.textContent = name;
  btn.addEventListener('click', () => {
    state.preset = name;
    document.querySelectorAll('.preset').forEach((b) => b.classList.toggle('active', b === btn));
    render();
    log(`Preset "${name}" applied (same-document change, no speculation)`);
  });
  $('presets').appendChild(btn);
}
for (const sector of [...new Set(SYMBOLS.map((s) => s.sector))]) {
  const opt = document.createElement('option'); opt.textContent = sector; $('sector').appendChild(opt);
}
for (const name of Object.keys(COLUMN_SETS)) {
  const btn = document.createElement('button');
  btn.className = 'tab' + (name === state.columnSet ? ' active' : '');
  btn.textContent = name; btn.setAttribute('role', 'tab');
  btn.addEventListener('click', () => {
    state.columnSet = name;
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    render();
    log(`Column set "${name}" (same-document change, no speculation)`);
  });
  $('columnTabs').appendChild(btn);
}

// Search with debounce; narrowing to a few symbols is a medium intent signal.
let searchTimer = null;
$('search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const rows = render();
    if (rows.length > 0 && rows.length <= 3 && $('search').value.trim()) {
      void predictAndSpeculate({ name: 'search-narrowed', symbol: rows[0].symbol, resultCount: rows.length });
    }
  }, 250);
});
$('sector').addEventListener('change', render);
$('minChange').addEventListener('input', render);

// Fast scrolling means scanning: hover confidence drops for a short window.
let lastScrollTop = 0; let lastScrollAt = 0;
$('tableWrap').addEventListener('scroll', (e) => {
  const now = performance.now();
  const velocity = Math.abs(e.target.scrollTop - lastScrollTop) / Math.max(1, now - lastScrollAt);
  lastScrollTop = e.target.scrollTop; lastScrollAt = now;
  if (velocity > 2.5 && Date.now() >= state.scanningUntil) {
    state.scanningUntil = Date.now() + 1500;
    trail.record({ name: 'fast-scroll', symbol: null });
    log('Fast scroll detected: scanning, hover confidence lowered for 1.5s');
  }
});

// Manual quote refresh through the transport (delayed screener contract).
const transport = createTransport((message) => {
  if (message.type === 'connected') {
    $('transportBadge').textContent = message.transport === 'websocket'
      ? 'transport: real WebSocket (local server)'
      : 'transport: simulated (static demo)';
    log(`Transport connected: ${message.transport}`);
  } else if (message.type === 'snapshot') {
    const row = state.rows.find((r) => r.symbol === message.snapshot.symbol);
    if (row) { row.price = message.snapshot.price; row.changePercent = message.snapshot.changePercent; }
    render();
  } else if (message.type === 'transport-error') {
    log('WebSocket error. Is `npm start` running? Add ?transport=simulated for the in-page feed.');
  }
});
transport.connect();
$('transportBadge').textContent = 'transport: ' + chooseTransport();
$('refresh').addEventListener('click', () => {
  for (const row of visibleRows().slice(0, 40)) {
    transport.send({ type: 'snapshot-request', symbol: row.symbol });
  }
  $('quoteState').textContent = 'Delayed 15 min · refreshed ' + new Date().toLocaleTimeString();
  log('Manual quote refresh requested for visible symbols.');
});

render();
log('Screener ready. Simulated symbols, delayed quotes, manual refresh.');
log('Strongest signal: right-click a row, then hover Open chart workspace or See overview.');
