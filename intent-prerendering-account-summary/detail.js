const params = new URLSearchParams(location.search);
const page = document.body.dataset.page;
const id = params.get('id') || 'tx-1001';
const category = params.get('category') || 'all';
const labels = {
  'tx-1001': ['Blue Bottle Coffee', '-$18.40', 'Dining'],
  'tx-1002': ['United Airlines', '-$428.00', 'Travel'],
  'tx-1003': ['Whole Foods Market', '-$96.25', 'Groceries'],
  'tx-1004': ['GitHub', '-$21.00', 'Software'],
  'tx-1005': ['Sweetgreen', '-$16.75', 'Dining'],
  'tx-1006': ['Marriott Hotels', '-$289.40', 'Travel'],
  'tx-1007': ["Trader Joe's", '-$74.10', 'Groceries'],
  'tx-1008': ['Figma', '-$15.00', 'Software'],
};
const item = labels[id] || labels['tx-1001'];
const titles = {
  transaction: item[0],
  breakdown: 'Category breakdown: ' + category,
  export: 'Statement export',
  dispute: 'Dispute ' + item[0],
};
const amounts = {
  transaction: item[1],
  breakdown: category === 'all' ? '-$989.25' : 'Filtered total',
  export: 'Dec 2026 statement',
  dispute: item[1],
};
document.getElementById('title').textContent = titles[page] || 'Detail';
document.getElementById('amount').textContent = amounts[page] || '';
document.getElementById('meta').textContent =
  page === 'breakdown' ? 'Grouped spending for the selected category.' :
  page === 'export' ? 'Choose CSV or PDF in a production version. This demo keeps export disabled.' :
  item[2] + ' · ' + id + ' · simulated record';

const logBox = document.getElementById('log');
function log(message) { logBox.textContent += message + '\n'; }
function start() {
  const entry = performance.getEntriesByType('navigation')[0];
  const activationStart = entry ? Math.round(entry.activationStart) : 0;
  document.getElementById('state').textContent = activationStart > 0
    ? 'Activated from prerender'
    : 'Loaded as a normal navigation';
  log('Activated. activationStart=' + activationStart + ' ms.');
  log(activationStart > 0
    ? 'This document was prerendered before the click.'
    : 'No prerender activation was recorded for this navigation.');
  log('Freshness check: snapshot age checked on activation; production code refetches when the route age limit passes.');
  log('Analytics and polling start here, after activation.');
}
if (document.prerendering) {
  document.getElementById('state').textContent = 'Prerendered, waiting for activation';
  log('Document is prerendering. Analytics and polling are deferred.');
  document.addEventListener('prerenderingchange', start, { once: true });
} else {
  start();
}
