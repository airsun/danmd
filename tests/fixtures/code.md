# Code Reading Fixtures

These snippets cover highlighted code, long lines, unsupported languages, unlabeled fences, and Mermaid exclusion.

## JavaScript

```js
const route = {
  id: "card-us-east",
  retryBudget: 3,
  decide(signal) {
    if (signal.errorRate > 0.02) {
      return "shift-traffic";
    }

    return "observe";
  }
};

console.log(route.decide({ errorRate: 0.031 }));
```

## JSON

```json
{
  "route": "card-us-east",
  "thresholds": {
    "errorRate": 0.02,
    "p95LatencyMs": 850
  },
  "actions": ["observe", "shift-traffic", "rollback"]
}
```

## Shell With Long Line

```sh
curl -sS "https://checkout.internal.example/routes/card-us-east?window=10m&include=latency,error-rate,retry-budget,operator-decision,incident-correlation,downstream-channel-health" | jq '.decision'
```

## Unsupported Language

```madeuplang
route card-us-east when error-rate > 2% then shift-traffic
```

## Unlabeled Fence

```
plain fallback block <must stay escaped> & readable
```

## Mermaid Exclusion

```mermaid
flowchart LR
  Code[Code fixture] --> Mermaid[Mermaid figure]
```
