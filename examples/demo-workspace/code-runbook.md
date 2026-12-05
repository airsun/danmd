# Checkout Route Code Runbook

Operational notes often mix prose with small pieces of source, payloads, and commands. This page is intentionally code-heavy so `danmd` can be tested as a reader rather than a mini editor.

## Route Decision Helper

```js
export function chooseRoute(signal) {
  const degraded = signal.errorRate > 0.02 || signal.p95LatencyMs > 850;

  if (degraded && signal.fallbackHealthy) {
    return {
      action: "shift-traffic",
      percent: 20,
      reason: "primary route degraded"
    };
  }

  return {
    action: "observe",
    percent: 0,
    reason: "no customer-facing symptom yet"
  };
}
```

## Route Payload

```json
{
  "route": "card-us-east",
  "fallback": "card-us-central",
  "window": "10m",
  "signal": {
    "errorRate": 0.028,
    "p95LatencyMs": 940,
    "fallbackHealthy": true
  }
}
```

## Operator Command

```bash
danmd examples/demo-workspace/code-runbook.md --no-open
```

## Long Inspection Command

```sh
curl -sS "https://checkout.internal.example/routes/card-us-east?window=10m&include=latency,error-rate,retry-budget,operator-decision,incident-correlation,downstream-channel-health" | jq '.decision'
```

## Plain Notes

```
Plain code remains escaped: <operator decision> & "route shift" are text, not HTML.
```

## Unsupported Pseudocode

```routeplan
route card-us-east when error-rate > 2% then shift-traffic
```
