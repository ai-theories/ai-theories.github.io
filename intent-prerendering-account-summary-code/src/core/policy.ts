import type { AccountSnapshot, Prediction } from './intent.ts';

export interface DevicePolicy {
  threshold: number;
  saveData: boolean;
  effectiveType: string;
  lastSpeculationAtMs: number;
  cooldownMs: number;
}

export type PolicyResult =
  | { approved: true; url: string }
  | { approved: false; reason: string };

const URL_TEMPLATES: Record<string, (snapshot: AccountSnapshot) => string | null> = {
  'transaction-detail': (snapshot) =>
    snapshot.selectedId
      ? `/transactions/${encodeURIComponent(snapshot.selectedId)}`
      : null,
  'category-breakdown': (snapshot) =>
    `/accounts/summary/breakdown?category=${encodeURIComponent(snapshot.category)}`,
  'statement-export': () => '/accounts/summary/export',
  'dispute-form': (snapshot) =>
    snapshot.selectedId
      ? `/transactions/${encodeURIComponent(snapshot.selectedId)}/dispute`
      : null,
};

export function evaluatePolicy(
  prediction: Prediction,
  snapshot: AccountSnapshot,
  device: DevicePolicy,
  nowMs: number,
  currentUrl: string | null,
): PolicyResult {
  const template = URL_TEMPLATES[prediction.routeName];
  if (!template) {
    return { approved: false, reason: 'route-not-allowlisted' };
  }
  const url = template(snapshot);
  if (!url) {
    return { approved: false, reason: 'missing-required-state' };
  }
  if (prediction.confidence < device.threshold) {
    return { approved: false, reason: 'below-threshold' };
  }
  if (device.saveData) {
    return { approved: false, reason: 'data-saver' };
  }
  if (device.effectiveType === 'slow-2g' || device.effectiveType === '2g') {
    return { approved: false, reason: 'slow-connection' };
  }
  if (nowMs - device.lastSpeculationAtMs < device.cooldownMs) {
    return { approved: false, reason: 'cooldown' };
  }
  if (url === currentUrl) {
    return { approved: false, reason: 'already-speculated' };
  }
  return { approved: true, url };
}

export function speculationRulesJson(url: string): string {
  return JSON.stringify({
    prerender: [{ urls: [url], eagerness: 'immediate' }],
  });
}

export interface Measurement {
  predictions: number;
  approved: number;
  activated: number;
  wasted: number;
}

export class MeasurementLog {
  private counts: Measurement = {
    predictions: 0,
    approved: 0,
    activated: 0,
    wasted: 0,
  };

  recordPrediction(): void {
    this.counts.predictions += 1;
  }

  recordApproved(): void {
    this.counts.approved += 1;
  }

  recordActivation(activationStartMs: number): void {
    if (activationStartMs > 0) {
      this.counts.activated += 1;
    }
  }

  recordWasted(): void {
    this.counts.wasted += 1;
  }

  hitRate(): number {
    return this.counts.approved === 0
      ? 0
      : this.counts.activated / this.counts.approved;
  }

  snapshot(): Measurement {
    return { ...this.counts };
  }
}
