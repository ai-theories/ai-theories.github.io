export type RouteName =
  | 'transaction-detail'
  | 'category-breakdown'
  | 'statement-export'
  | 'dispute-form'
  | 'none';

export type ReasonCode =
  | 'selection-made'
  | 'link-hover'
  | 'link-focus'
  | 'filter-exploration'
  | 'export-pattern'
  | 'unclear';

export interface AccountSnapshot {
  route: 'account-summary';
  category: string;
  selectedId: string | null;
  summaryStatus: 'idle' | 'loading' | 'resolved' | 'error';
  visibleCount: number;
  secondsOnPage: number;
}

export interface IntentEvent {
  name: string;
  routeName: RouteName | null;
  atSecond: number;
}

export interface Prediction {
  routeName: RouteName;
  confidence: number;
  reasonCode: ReasonCode;
}

export class IntentTrail {
  private events: IntentEvent[] = [];
  private readonly capacity: number;

  constructor(capacity = 20) {
    this.capacity = capacity;
  }

  record(event: IntentEvent): void {
    this.events.push(event);
    if (this.events.length > this.capacity) {
      this.events.shift();
    }
  }

  list(): readonly IntentEvent[] {
    return this.events;
  }
}

export function heuristicPredict(
  snapshot: AccountSnapshot,
  trail: readonly IntentEvent[],
): Prediction {
  const hovered = (route: RouteName): boolean =>
    trail.some(
      (event) =>
        event.routeName === route &&
        (event.name === 'link-hover' || event.name === 'link-focus'),
    );
  const categoryChanges = trail.filter(
    (event) => event.name === 'category-change',
  ).length;

  if (snapshot.selectedId && hovered('transaction-detail')) {
    return { routeName: 'transaction-detail', confidence: 0.85, reasonCode: 'link-hover' };
  }
  if (snapshot.selectedId && hovered('dispute-form')) {
    return { routeName: 'dispute-form', confidence: 0.8, reasonCode: 'link-hover' };
  }
  if (categoryChanges >= 2 && hovered('statement-export')) {
    return { routeName: 'statement-export', confidence: 0.75, reasonCode: 'export-pattern' };
  }
  if (categoryChanges >= 3 && !snapshot.selectedId) {
    return { routeName: 'category-breakdown', confidence: 0.7, reasonCode: 'filter-exploration' };
  }
  if (hovered('category-breakdown')) {
    return { routeName: 'category-breakdown', confidence: 0.72, reasonCode: 'link-hover' };
  }
  if (hovered('statement-export')) {
    return { routeName: 'statement-export', confidence: 0.72, reasonCode: 'link-hover' };
  }
  return { routeName: 'none', confidence: 0, reasonCode: 'unclear' };
}

const ROUTES: readonly RouteName[] = [
  'transaction-detail',
  'category-breakdown',
  'statement-export',
  'dispute-form',
  'none',
];

const REASONS: readonly ReasonCode[] = [
  'selection-made',
  'link-hover',
  'link-focus',
  'filter-exploration',
  'export-pattern',
  'unclear',
];

export function parsePrediction(value: unknown): Prediction | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  if (keys.join(',') !== 'confidence,reasonCode,routeName') {
    return null;
  }
  if (!ROUTES.includes(record['routeName'] as RouteName)) {
    return null;
  }
  if (!REASONS.includes(record['reasonCode'] as ReasonCode)) {
    return null;
  }
  const confidence = record['confidence'];
  if (typeof confidence !== 'number' || confidence < 0 || confidence > 1) {
    return null;
  }
  return {
    routeName: record['routeName'] as RouteName,
    confidence,
    reasonCode: record['reasonCode'] as ReasonCode,
  };
}
