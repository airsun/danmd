# Operations Flow

This document is shorter and more procedural. It checks whether document switching still feels like a reading action rather than a file-management action.

## Incident Response

```mermaid
sequenceDiagram
  participant Detector
  participant Digest
  participant Operator
  participant Router
  participant Checkout

  Detector->>Digest: summarize anomaly
  Digest->>Operator: send focused signal
  Operator->>Router: choose mitigation route
  Router->>Checkout: apply route decision
  Checkout-->>Detector: emit follow-up events
```

## Operator Checklist

1. Confirm whether the signal maps to a known incident.
2. Inspect the impacted payment route.
3. Decide between rollback, routing change, or observation.
4. Record the decision outside `danmd`; this reader does not edit docs.
