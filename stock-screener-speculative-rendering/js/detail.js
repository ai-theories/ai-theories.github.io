import { detailSnapshot } from './data.js';
import { DeltaReconciler } from './reconciler.js';
import { createTransport, chooseTransport } from './transport.js';
import { drawChart } from './chart.js';

const $ = (id) => document.getElementById(id);
const logBox = $('log');
const log = (msg) => { logBox.textContent += `${new Date().toLocaleTimeString()} ${msg}\n`; logBox.scrollTop = logBox.scrollHeight; };

const params = new URLSearchParams(location.search);
const symbol = (params.get('symbol') ?? 'NOVA').toUpperCase();
const destination = params.get('destination') === 'chart' ? 'chart' : 'overview';

// Snapshot renders immediately, including while prerendering. In production
// this block is server-rendered; here it is generated from simulated data.
const snapshot = detailSnapshot(symbol, destination);
const snapshotRenderedAt = performance.now();
const livePrices = [];
let activatedAt = null;
let firstTickAt = null;

$('title').textContent = `${snapshot.symbol} · ${snapshot.name}`;
$('subtitle').textContent = `${snapshot.sector} · ${destination === 'chart' ? 'Chart workspace' : 'Overview'} · simulated data`;
$('price').textContent = '$' + snapshot.price.toFixed(2);
$('change').textContent = `${snapshot.changePercent >= 0 ? '+' : ''}${snapshot.changePercent.toFixed(1)}% today (delayed snapshot)`;
$('snapshotSeq').textContent = snapshot.sequence;
$('snapshotTime').textContent = new Date(snapshot.snapshotAt).toLocaleTimeString();
drawChart($('chart'), snapshot.bars, livePrices);

const transport = createTransport(onTransportMessage);
let reconciler = null;

function onTransportMessage(message) {
  if (message.type === 'connected') {
    $('transportBadge').textContent = message.transport === 'websocket'
      ? 'transport: real WebSocket (local server)'
      : 'transport: simulated (static demo)';
    log(`Transport connected: ${message.transport}`);
  } else if (message.type === 'subscribed') {
    $('feedState').textContent = 'subscribed, waiting for first tick';
    log(`Subscribed to ${message.symbol} after activation.`);
  } else if (message.type === 'delta') {
    const result = reconciler?.accept(message.delta);
    if (result === 'duplicate') log(`Duplicate delta seq ${message.delta.sequence} dropped.`);
    if (result === 'gap') log(`Sequence gap at ${message.delta.sequence}; snapshot requested.`);
    updateReconStats();
  } else if (message.type === 'snapshot') {
    reconciler?.resetWithSnapshot(message.snapshot);
    log(`Snapshot reset at sequence ${message.snapshot.sequence}.`);
    updateReconStats();
  } else if (message.type === 'transport-error') {
    $('feedState').textContent = 'WebSocket error';
    log('WebSocket error. Is `npm start` running? Add ?transport=simulated for the in-page feed.');
  }
}

function updateReconStats() {
  if (!reconciler) return;
  const s = reconciler.stats;
  $('reconStats').textContent = `${s.applied} / ${s.duplicates} / ${s.gaps}`;
}

function applyDelta(delta) {
  if (firstTickAt === null) {
    firstTickAt = performance.now();
    $('firstTick').textContent = Math.round(firstTickAt - activatedAt) + ' ms after activation';
    const label = $('delayLabel');
    label.textContent = 'Live simulated feed';
    label.classList.add('live');
    $('feedState').textContent = 'live';
    log(`First live tick applied: seq ${delta.sequence}, $${delta.price.toFixed(2)}. Delay label cleared.`);
  }
  $('price').textContent = '$' + delta.price.toFixed(2);
  $('change').textContent = `${delta.changePercent >= 0 ? '+' : ''}${delta.changePercent.toFixed(2)}% today (live simulated)`;
  livePrices.push(delta.price);
  if (livePrices.length > 60) livePrices.shift();
  drawChart($('chart'), snapshot.bars, livePrices);
}

function activate() {
  activatedAt = performance.now();
  const nav = performance.getEntriesByType('navigation')[0];
  $('docState').textContent = nav?.activationStart > 0 ? 'activated from prerender' : 'activated (ordinary load)';
  $('activationStart').textContent = nav ? Math.round(nav.activationStart) + ' ms' : 'unknown';
  $('snapshotAge').textContent = Math.round(activatedAt - snapshotRenderedAt) + ' ms';
  log('Document activated. Starting analytics and live feed subscription now.');
  reconciler = new DeltaReconciler(snapshot, {
    apply: applyDelta,
    requestSnapshot: () => transport.send({ type: 'snapshot-request', symbol }),
  });
  transport.connect();
  transport.send({ type: 'subscribe', symbol,
    base: { sequence: snapshot.sequence, price: snapshot.price } });
}

$('transportBadge').textContent = 'transport: ' + chooseTransport();
if (document.prerendering) {
  $('docState').textContent = 'prerendering (hidden)';
  $('feedState').textContent = 'deferred until activation';
  log('Document is prerendering. Snapshot rendered; WebSocket subscription deferred.');
  document.addEventListener('prerenderingchange', activate, { once: true });
} else {
  log('Document loaded without prerendering.');
  activate();
}
