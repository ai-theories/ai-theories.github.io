import { heuristicPredict, parsePrediction } from '../core/intent';
import type { AccountSnapshot, IntentEvent, Prediction } from '../core/intent';

interface LanguageModelSession {
  prompt(
    input: string,
    options?: { responseConstraint?: unknown },
  ): Promise<string>;
  destroy(): void;
}

interface LanguageModelGlobal {
  availability(): Promise<string>;
  create(): Promise<LanguageModelSession>;
}

const PREDICTION_SCHEMA = {
  type: 'object',
  properties: {
    routeName: {
      type: 'string',
      enum: [
        'transaction-detail',
        'category-breakdown',
        'statement-export',
        'dispute-form',
        'none',
      ],
    },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    reasonCode: {
      type: 'string',
      enum: [
        'selection-made',
        'link-hover',
        'link-focus',
        'filter-exploration',
        'export-pattern',
        'unclear',
      ],
    },
  },
  required: ['routeName', 'confidence', 'reasonCode'],
  additionalProperties: false,
} as const;

export async function classifyIntent(
  snapshot: AccountSnapshot,
  trail: readonly IntentEvent[],
): Promise<{ prediction: Prediction; source: string }> {
  const languageModel = (
    globalThis as { LanguageModel?: LanguageModelGlobal }
  ).LanguageModel;
  if (!languageModel) {
    return {
      prediction: heuristicPredict(snapshot, trail),
      source: 'heuristic, Prompt API unavailable',
    };
  }
  try {
    const availability = await languageModel.availability();
    if (availability !== 'available') {
      return {
        prediction: heuristicPredict(snapshot, trail),
        source: `heuristic, model ${availability}`,
      };
    }
    const session = await languageModel.create();
    try {
      const prompt =
        `Predict the next document. Category: ${snapshot.category}. ` +
        `Transaction selected: ${snapshot.selectedId ? 'yes' : 'no'}. ` +
        `Visible: ${snapshot.visibleCount}. Events: ` +
        trail
          .map((event) => event.name + (event.routeName ? ` ${event.routeName}` : ''))
          .join(', ');
      const raw = await session.prompt(prompt, {
        responseConstraint: PREDICTION_SCHEMA,
      });
      const parsed = parsePrediction(JSON.parse(raw));
      if (!parsed) {
        return {
          prediction: heuristicPredict(snapshot, trail),
          source: 'heuristic, invalid model output',
        };
      }
      return { prediction: parsed, source: 'Prompt API' };
    } finally {
      session.destroy();
    }
  } catch {
    return {
      prediction: heuristicPredict(snapshot, trail),
      source: 'heuristic fallback',
    };
  }
}

export function onActivation(callback: (activationStartMs: number) => void): void {
  const start = (): void => {
    const entry = performance.getEntriesByType('navigation')[0] as
      | (PerformanceNavigationTiming & { activationStart?: number })
      | undefined;
    callback(entry?.activationStart ?? 0);
  };
  const doc = document as Document & { prerendering?: boolean };
  if (doc.prerendering) {
    document.addEventListener('prerenderingchange', start, { once: true });
  } else {
    start();
  }
}
