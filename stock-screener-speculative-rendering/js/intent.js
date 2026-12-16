export class IntentTrail {
  constructor(limit = 20) { this.limit = limit; this.events = []; }
  record(event) {
    const entry = { at: Date.now(), destination: null, resultCount: null, ...event };
    this.events.push(entry);
    this.events = this.events.slice(-this.limit);
    return entry;
  }
  recent(windowMs = 15000, now = Date.now()) {
    return this.events.filter((e) => now - e.at <= windowMs);
  }
  last(name) { return [...this.events].reverse().find((e) => e.name === name) ?? null; }
}
