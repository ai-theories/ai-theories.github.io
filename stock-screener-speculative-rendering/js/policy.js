// Policy checks run in a fixed order; the first failure stops speculation.
export const THRESHOLDS = { 'search-narrowed': 0.9, default: 0.85 };

export function decidePolicy(input) {
  const { prediction } = input;
  const reject = (reason) => ({ approved: false, reason });
  if (!prediction || prediction.destination === 'none' || !prediction.symbol) return reject('no-candidate');
  if (!input.speculationRulesSupported) return reject('browser-unsupported');
  if (input.saveData) return reject('data-saver');
  if (input.effectiveType === '2g' || input.effectiveType === 'slow-2g') return reject('slow-connection');
  if (Date.now() - input.predictedAt > (input.maxPredictionAgeMs ?? 5000)) return reject('prediction-stale');
  const threshold = THRESHOLDS[prediction.reasonCode] ?? THRESHOLDS.default;
  if (prediction.confidence < threshold) return reject(`below-threshold (${prediction.confidence.toFixed(2)} < ${threshold})`);
  if (prediction.destination === 'chart' && input.chartRequiresPaid && input.entitlement !== 'paid') {
    return reject('entitlement');
  }
  if (input.prerenderCountsAsDisplay && !input.realTimeDisplayAllowed) return reject('license-display-limit');
  return { approved: true, reason: 'approved' };
}
