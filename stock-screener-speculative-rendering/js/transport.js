// One client protocol, two transports:
// - real WebSocket to the local Node server (npm start)
// - in-page simulated transport for the GitHub Pages static demo,
//   because Pages cannot host a WebSocket server. Clearly labeled in the UI.
import { QuoteSession } from './market.js';

export function chooseTransport(locationLike = globalThis.location) {
  const params = new URLSearchParams(locationLike.search ?? '');
  if (params.get('transport') === 'simulated') return 'simulated';
  if (params.get('transport') === 'websocket') return 'websocket';
  const host = locationLike.hostname ?? '';
  return host === 'localhost' || host === '127.0.0.1' ? 'websocket' : 'simulated';
}

export class SimulatedTransport {
  constructor(onMessage) {
    this.kind = 'simulated'; this.onMessage = onMessage;
    this.sessions = new Map(); this.timers = new Map();
  }
  connect() { queueMicrotask(() => this.onMessage({ type: 'connected', transport: this.kind })); }
  session(symbol, base) {
    if (!this.sessions.has(symbol)) this.sessions.set(symbol, new QuoteSession(symbol, base ?? {}));
    return this.sessions.get(symbol);
  }
  send(message) {
    if (message.type === 'subscribe') {
      const s = this.session(message.symbol, message.base);
      this.onMessage({ type: 'subscribed', symbol: message.symbol, transport: this.kind });
      if (!this.timers.has(message.symbol)) {
        const timer = setInterval(() => this.onMessage({ type: 'delta', delta: s.tick() }), 1000);
        this.timers.set(message.symbol, timer);
      }
    } else if (message.type === 'unsubscribe') {
      clearInterval(this.timers.get(message.symbol)); this.timers.delete(message.symbol);
    } else if (message.type === 'snapshot-request') {
      const s = this.session(message.symbol, message.base);
      this.onMessage({ type: 'snapshot', snapshot: s.snapshot() });
    }
  }
  close() { for (const t of this.timers.values()) clearInterval(t); this.timers.clear(); }
}

export class WebSocketTransport {
  constructor(onMessage, url = 'ws://localhost:8787') {
    this.kind = 'websocket'; this.onMessage = onMessage; this.url = url;
    this.queue = []; this.ws = null;
  }
  connect() {
    this.ws = new WebSocket(this.url);
    this.ws.addEventListener('open', () => {
      this.onMessage({ type: 'connected', transport: this.kind });
      for (const m of this.queue.splice(0)) this.ws.send(JSON.stringify(m));
    });
    this.ws.addEventListener('message', (event) => {
      try { this.onMessage(JSON.parse(event.data)); } catch { /* ignore bad frame */ }
    });
    this.ws.addEventListener('error', () => this.onMessage({ type: 'transport-error', transport: this.kind }));
    this.ws.addEventListener('close', () => this.onMessage({ type: 'transport-closed', transport: this.kind }));
  }
  send(message) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
    else this.queue.push(message);
  }
  close() { this.ws?.close(); }
}

export function createTransport(onMessage) {
  return chooseTransport() === 'websocket'
    ? new WebSocketTransport(onMessage)
    : new SimulatedTransport(onMessage);
}
