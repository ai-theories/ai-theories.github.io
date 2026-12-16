// Deterministic strong-signal path, Prompt API medium path, heuristic fallback.
// Every path returns the same validated prediction shape.
export const DESTINATIONS = ['overview', 'chart', 'none'];

export function validatePrediction(value, knownSymbols) {
  if (!value || typeof value !== 'object') return null;
  if (!DESTINATIONS.includes(value.destination)) return null;
  if (value.destination !== 'none' && !knownSymbols.has(value.symbol)) return null;
  if (typeof value.confidence !== 'number' || value.confidence < 0 || value.confidence > 1) return null;
  return {
    destination: value.destination,
    symbol: value.destination === 'none' ? null : value.symbol,
    confidence: value.confidence,
    reasonCode: String(value.reasonCode ?? 'unclear'),
  };
}

export function classifyDeterministic({ trail, selectedSymbol, scanning = false }) {
  const events = trail.recent();
  const last = events[events.length - 1];
  if (!last) return { destination: 'none', symbol: null, confidence: 0, reasonCode: 'unclear' };
  const scanPenalty = scanning ? 0.25 : 0;
  switch (last.name) {
    case 'context-menu-action-hover':
      return { destination: last.destination, symbol: last.symbol,
        confidence: last.destination === 'chart' ? 0.92 : 0.90, reasonCode: last.name };
    case 'ticker-link-focus':
      return { destination: 'overview', symbol: last.symbol, confidence: 0.88, reasonCode: last.name };
    case 'ticker-link-hover':
      return { destination: 'overview', symbol: last.symbol,
        confidence: Math.max(0, 0.85 - scanPenalty), reasonCode: scanning ? 'fast-scroll-hover' : last.name };
    case 'search-narrowed': {
      // Medium signal: one remaining symbol plus a selection is stronger.
      const only = last.resultCount === 1;
      const confidence = only && selectedSymbol === last.symbol ? 0.82 : only ? 0.72 : 0.55;
      return { destination: 'overview', symbol: last.symbol, confidence, reasonCode: last.name };
    }
    case 'row-selected':
      // Interest is clear, destination is ambiguous: below every threshold.
      return { destination: 'overview', symbol: last.symbol, confidence: 0.6, reasonCode: last.name };
    default:
      return { destination: 'none', symbol: null, confidence: 0, reasonCode: 'unclear' };
  }
}

export const predictionSchema = {
  type: 'object',
  properties: {
    destination: { type: 'string', enum: DESTINATIONS },
    symbol: { type: ['string', 'null'] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    reasonCode: { type: 'string' },
  },
  required: ['destination', 'symbol', 'confidence', 'reasonCode'],
  additionalProperties: false,
};

// Prompt API path for medium signals. Returns null when unavailable so the
// caller falls back to the deterministic heuristic. Never starts a download.
export async function classifyWithPromptApi(summary, knownSymbols, languageModel = globalThis.LanguageModel) {
  if (!languageModel) return null;
  try {
    if ((await languageModel.availability()) !== 'available') return null;
    const session = await languageModel.create();
    try {
      const raw = await session.prompt(summary, { responseConstraint: predictionSchema });
      return validatePrediction(JSON.parse(raw), knownSymbols);
    } finally { session.destroy(); }
  } catch { return null; }
}
