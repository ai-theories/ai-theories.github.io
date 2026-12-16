import { Component, computed, input, signal } from '@angular/core';
import { IntentTrail, heuristicPredict } from '../core/intent';
import type { AccountSnapshot, RouteName } from '../core/intent';
import { MeasurementLog, evaluatePolicy, speculationRulesJson } from '../core/policy';

export interface Transaction {
  id: string;
  label: string;
  category: string;
  amountCents: number;
}

@Component({
  selector: 'app-account-summary',
  standalone: true,
  template: `
    <section>
      <label>
        Category
        <select [value]="category()" (change)="onCategory($event)">
          <option value="all">All categories</option>
          <option value="dining">Dining</option>
          <option value="travel">Travel</option>
          <option value="groceries">Groceries</option>
          <option value="software">Software</option>
        </select>
      </label>
      <p>Visible total: {{ totalCents() }} cents</p>
      <ul>
        @for (item of visible(); track item.id) {
          <li>
            <button type="button" (click)="select(item.id)">{{ item.label }}</button>
          </li>
        }
      </ul>
      <nav>
        <a href="/transactions/{{ selectedId() }}"
          (mouseenter)="record('link-hover', 'transaction-detail')"
          (focus)="record('link-focus', 'transaction-detail')">Transaction detail</a>
        <a href="/accounts/summary/breakdown"
          (mouseenter)="record('link-hover', 'category-breakdown')"
          (focus)="record('link-focus', 'category-breakdown')">Category breakdown</a>
        <a href="/accounts/summary/export"
          (mouseenter)="record('link-hover', 'statement-export')"
          (focus)="record('link-focus', 'statement-export')">Statement export</a>
      </nav>
    </section>
  `,
})
export class AccountSummaryComponent {
  readonly transactions = input.required<readonly Transaction[]>();
  readonly category = signal('all');
  readonly selectedId = signal<string | null>(null);

  private readonly startedAt = Date.now();
  private readonly trail = new IntentTrail(20);
  private readonly measurement = new MeasurementLog();
  private speculationElement: HTMLScriptElement | null = null;
  private speculationUrl: string | null = null;
  private lastSpeculationAtMs = 0;

  readonly visible = computed(() =>
    this.transactions().filter(
      (item) => this.category() === 'all' || item.category === this.category(),
    ),
  );

  readonly totalCents = computed(() =>
    this.visible().reduce((sum, item) => sum + item.amountCents, 0),
  );

  onCategory(event: Event): void {
    this.category.set((event.target as HTMLSelectElement).value);
    this.record('category-change', null);
  }

  select(id: string): void {
    this.selectedId.set(id);
    this.record('selection-made', null);
  }

  record(name: string, routeName: RouteName | null): void {
    this.trail.record({
      name,
      routeName,
      atSecond: Math.round((Date.now() - this.startedAt) / 1000),
    });
    this.predict();
  }

  private snapshot(): AccountSnapshot {
    return {
      route: 'account-summary',
      category: this.category(),
      selectedId: this.selectedId(),
      summaryStatus: 'resolved',
      visibleCount: this.visible().length,
      secondsOnPage: Math.round((Date.now() - this.startedAt) / 1000),
    };
  }

  private predict(): void {
    const snapshot = this.snapshot();
    const prediction = heuristicPredict(snapshot, this.trail.list());
    this.measurement.recordPrediction();
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const result = evaluatePolicy(
      prediction,
      snapshot,
      {
        threshold: 0.7,
        saveData: Boolean(connection?.saveData),
        effectiveType: connection?.effectiveType ?? '4g',
        lastSpeculationAtMs: this.lastSpeculationAtMs,
        cooldownMs: 3000,
      },
      Date.now(),
      this.speculationUrl,
    );
    if (!result.approved) {
      return;
    }
    this.insertSpeculationRule(result.url);
  }

  private insertSpeculationRule(url: string): void {
    const supports = (
      HTMLScriptElement as typeof HTMLScriptElement & {
        supports?: (type: string) => boolean;
      }
    ).supports?.('speculationrules');
    if (!supports) {
      return;
    }
    this.speculationElement?.remove();
    const element = document.createElement('script');
    element.type = 'speculationrules';
    element.textContent = speculationRulesJson(url);
    document.head.appendChild(element);
    this.speculationElement = element;
    this.speculationUrl = url;
    this.lastSpeculationAtMs = Date.now();
    this.measurement.recordApproved();
  }
}
