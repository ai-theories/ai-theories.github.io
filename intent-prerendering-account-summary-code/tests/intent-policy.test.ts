import assert from 'node:assert/strict';
import test from 'node:test';
import {
  IntentTrail,
  heuristicPredict,
  parsePrediction,
} from '../src/core/intent.ts';
import type { AccountSnapshot } from '../src/core/intent.ts';
import {
  MeasurementLog,
  evaluatePolicy,
  speculationRulesJson,
} from '../src/core/policy.ts';

const snapshot: AccountSnapshot = {
  route: 'account-summary',
  category: 'dining',
  selectedId: 'tx-1001',
  summaryStatus: 'resolved',
  visibleCount: 2,
  secondsOnPage: 12,
};

const device = {
  threshold: 0.7,
  saveData: false,
  effectiveType: '4g',
  lastSpeculationAtMs: 0,
  cooldownMs: 3000,
};

test('trail keeps only the last 20 events', () => {
  const trail = new IntentTrail(20);
  for (let index = 0; index < 25; index += 1) {
    trail.record({ name: 'category-change', routeName: null, atSecond: index });
  }
  assert.equal(trail.list().length, 20);
  assert.equal(trail.list()[0]?.atSecond, 5);
});

test('selection plus detail hover predicts transaction detail', () => {
  const prediction = heuristicPredict(snapshot, [
    { name: 'selection-made', routeName: null, atSecond: 3 },
    { name: 'link-hover', routeName: 'transaction-detail', atSecond: 5 },
  ]);
  assert.deepEqual(prediction, {
    routeName: 'transaction-detail',
    confidence: 0.85,
    reasonCode: 'link-hover',
  });
});

test('model output parser rejects extra fields and unknown routes', () => {
  assert.equal(
    parsePrediction({
      routeName: 'transaction-detail',
      confidence: 0.9,
      reasonCode: 'link-hover',
      url: 'https://example.com',
    }),
    null,
  );
  assert.equal(
    parsePrediction({ routeName: 'admin', confidence: 0.9, reasonCode: 'unclear' }),
    null,
  );
  assert.deepEqual(
    parsePrediction({
      routeName: 'statement-export',
      confidence: 0.75,
      reasonCode: 'export-pattern',
    }),
    { routeName: 'statement-export', confidence: 0.75, reasonCode: 'export-pattern' },
  );
});

test('policy approves allowlisted route and encodes state', () => {
  const result = evaluatePolicy(
    { routeName: 'transaction-detail', confidence: 0.85, reasonCode: 'link-hover' },
    { ...snapshot, selectedId: 'tx 1001/x' },
    device,
    10000,
    null,
  );
  assert.deepEqual(result, { approved: true, url: '/transactions/tx%201001%2Fx' });
});

test('policy blocks data saver, low confidence, and duplicates', () => {
  const prediction = {
    routeName: 'transaction-detail' as const,
    confidence: 0.85,
    reasonCode: 'link-hover' as const,
  };
  assert.equal(
    evaluatePolicy(prediction, snapshot, { ...device, saveData: true }, 10000, null).approved,
    false,
  );
  assert.equal(
    evaluatePolicy({ ...prediction, confidence: 0.5 }, snapshot, device, 10000, null).approved,
    false,
  );
  assert.equal(
    evaluatePolicy(prediction, snapshot, device, 10000, '/transactions/tx-1001').approved,
    false,
  );
});

test('speculation rules JSON contains one prerender URL', () => {
  assert.deepEqual(JSON.parse(speculationRulesJson('/transactions/tx-1001')), {
    prerender: [{ urls: ['/transactions/tx-1001'], eagerness: 'immediate' }],
  });
});

test('measurement hit rate uses approved prerenders', () => {
  const log = new MeasurementLog();
  log.recordPrediction();
  log.recordApproved();
  log.recordApproved();
  log.recordActivation(1200);
  assert.equal(log.hitRate(), 0.5);
});
