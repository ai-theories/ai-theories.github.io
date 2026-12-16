# Intent-Based Prerendering Account Summary Code

Real working code for the account summary article, checked in separately from the static prototype demo.

Live prototype: https://ai-theories.github.io/intent-prerendering-account-summary/

## Layout

- `src/core/intent.ts`: snapshot and prediction types, 20-event intent trail, heuristic classifier, strict model-output parser.
- `src/core/policy.ts`: route allowlist, URL templates with encoded state, confidence and device policy, Speculation Rules JSON, measurement log.
- `src/app/account-summary.component.ts`: Angular standalone component using Signals, computed visible rows and total, intent recording, policy evaluation, and one replaced speculation rule.
- `src/app/prompt-classifier.ts`: Chrome Prompt API classification with structured output, heuristic fallback, and activation callback that waits for `prerenderingchange`.
- `tests/intent-policy.test.ts`: Node tests for the trail cap, heuristic, parser rejection, policy blocks, URL encoding, speculation JSON, and hit rate.

## Run tests

```bash
npm test
```

The core modules have no framework dependency. The Angular component expects an Angular 21 application with server-rendered document routes for transaction detail, category breakdown, statement export, and dispute form. Speculation Rules prerender documents, so a pure single-page application should use the same intent and policy layers for route preloading and data prefetching instead.

The classifier chooses a route name from a fixed list and never returns a URL. URLs come from templates in `src/core/policy.ts`. State-changing routes stay out of the allowlist because prerendering sends a real GET request and runs target page scripts.
