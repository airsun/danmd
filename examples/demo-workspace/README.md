# Checkout Intelligence Brief

This demo workspace is a small, product-like documentation set for trying `danmd` as a reader rather than as a test harness.

The docs describe a fictional checkout monitoring service. The goal is to make the reading flow feel close to a real engineering review: skim the overview, open an architecture doc, focus a large Mermaid diagram, inspect source when needed, then return to the text.

## Reading Path

Start here, then switch documents from the document title in the top bar:

- `architecture.md` for the main system diagram.
- `decision-matrix.md` for table-heavy route reading.
- `operations.md` for an incident-response flow.
- `failure-case.md` for Mermaid error fallback.

## Service Context

The service watches checkout activity, detects degraded payment routes, and sends operators a concise signal before a queue backs up.

```mermaid
flowchart LR
  Events[Checkout events] --> Stream[Event stream]
  Stream --> Detector[Signal detector]
  Detector --> Digest[Operator digest]
  Digest --> Action[Route or rollback decision]
```

When the diagram is part of the reading flow it should stay quiet. When you need to inspect it, enter Focus and let the diagram take the room.
