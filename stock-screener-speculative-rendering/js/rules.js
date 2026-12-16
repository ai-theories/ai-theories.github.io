// One Speculation Rules list rule for one detail document.
// A new candidate replaces the old rule; an expiry timer removes it.
export function buildRuleJson(url) {
  return {
    prerender: [{ urls: [url], eagerness: 'immediate', target_hint: '_blank' }],
  };
}

export class SpeculationRuleManager {
  constructor(doc = globalThis.document, { expiryMs = 30000, onEvent = () => {} } = {}) {
    this.doc = doc; this.expiryMs = expiryMs; this.onEvent = onEvent;
    this.script = null; this.currentUrl = null; this.timer = null;
  }
  prerender(url) {
    if (url === this.currentUrl) return false;
    this.clear('replaced');
    const script = this.doc.createElement('script');
    script.type = 'speculationrules';
    script.textContent = JSON.stringify(buildRuleJson(url));
    this.doc.head.appendChild(script);
    this.script = script; this.currentUrl = url;
    this.timer = setTimeout(() => this.clear('expired'), this.expiryMs);
    if (this.timer.unref) this.timer.unref();
    this.onEvent({ type: 'inserted', url });
    return true;
  }
  clear(reason = 'cleared') {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.script) { this.script.remove(); this.onEvent({ type: reason, url: this.currentUrl }); }
    this.script = null; this.currentUrl = null;
  }
}
