// Simulated quote sessions shared by the Node WebSocket server and the
// in-page simulated transport. Same message protocol, same sequence rules.
import { bySymbol } from './data.js';

export class QuoteSession {
  constructor(symbol, { sequence = 1000, price = null } = {}) {
    const row = bySymbol.get(symbol);
    this.symbol = symbol;
    this.price = price ?? row?.price ?? 100;
    this.basePrice = row?.price ?? this.price;
    this.changePercent = row?.changePercent ?? 0;
    this.sequence = sequence;
    this.seed = (sequence * 2654435761) % 2147483648 || 1;
  }
  rand() { this.seed = (this.seed * 1103515245 + 12345) % 2147483648; return this.seed / 2147483648; }
  snapshot() {
    return { symbol: this.symbol, price: +this.price.toFixed(2),
      changePercent: +this.changePercent.toFixed(2), sequence: this.sequence,
      snapshotAt: new Date().toISOString(), quoteDelayMinutes: 0, simulated: true };
  }
  tick() {
    const move = (this.rand() - 0.485) * this.basePrice * 0.0016;
    this.price = Math.max(0.5, this.price + move);
    this.changePercent += (move / this.basePrice) * 100;
    this.sequence += 1;
    return { symbol: this.symbol, sequence: this.sequence, price: +this.price.toFixed(2),
      changePercent: +this.changePercent.toFixed(2), at: new Date().toISOString(), simulated: true };
  }
}
