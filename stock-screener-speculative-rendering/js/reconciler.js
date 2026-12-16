// Snapshot + delta sequence reconciliation.
// Next sequence applies, duplicates drop, a gap requests a fresh snapshot.
export class DeltaReconciler {
  constructor(snapshot, { apply, requestSnapshot }) {
    this.sequence = snapshot.sequence;
    this.apply = apply;
    this.requestSnapshot = requestSnapshot;
    this.buffer = new Map();
    this.snapshotRequested = false;
    this.stats = { applied: 0, duplicates: 0, gaps: 0 };
  }
  accept(delta) {
    if (delta.sequence <= this.sequence) { this.stats.duplicates++; return 'duplicate'; }
    this.buffer.set(delta.sequence, delta);
    if (delta.sequence > this.sequence + 1) {
      this.stats.gaps++;
      if (!this.snapshotRequested) {
        this.snapshotRequested = true;
        this.requestSnapshot();
      }
      return 'gap';
    }
    this.drain();
    return 'applied';
  }
  drain() {
    let next = this.buffer.get(this.sequence + 1);
    while (next) {
      this.buffer.delete(next.sequence);
      this.sequence = next.sequence;
      this.stats.applied++;
      this.apply(next);
      next = this.buffer.get(this.sequence + 1);
    }
  }
  resetWithSnapshot(snapshot) {
    this.snapshotRequested = false;
    this.sequence = snapshot.sequence;
    for (const seq of [...this.buffer.keys()]) {
      if (seq <= this.sequence) this.buffer.delete(seq);
    }
    this.drain();
  }
}
