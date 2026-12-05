# Checkout Signal Architecture

The architecture is intentionally compact in text and dense in the diagram. This is the kind of document where a normal Markdown preview can technically render the Mermaid graph but still make it difficult to read.

## Runtime Shape

Each checkout event is treated as a signal candidate. The system keeps operator-facing output small, but the internal path is long enough that the diagram benefits from focused reading.

```mermaid
flowchart LR
  Client[Checkout client] --> Edge[Edge collector]
  Edge --> Guard[Schema guard]
  Guard --> Stream[Partitioned event stream]
  Stream --> Enrich[Context enrichment]
  Enrich --> Risk[Risk scorer]
  Risk --> Window[Rolling anomaly window]
  Window --> Policy[Policy matcher]
  Policy --> Suppress[Noise suppression]
  Suppress --> Digest[Operator digest]
  Digest --> Router[Notification router]
  Router --> Slack[Slack channel]
  Router --> Mail[Email fallback]
  Router --> Webhook[Webhook sink]

  Catalog[Route catalog] --> Enrich
  Inventory[Inventory service] --> Enrich
  Payments[Payment gateway status] --> Risk
  Flags[Feature flags] --> Policy
  Incidents[Open incidents] --> Suppress

  Slack --> Decision[Human decision]
  Mail --> Decision
  Webhook --> Decision
  Decision --> Rollback[Rollback route]
  Decision --> Observe[Keep observing]
```

## Why Focus Matters

The important reading task is not seeing that the diagram exists. The task is seeing the path clearly enough to answer:

- Where does enrichment happen?
- Which inputs affect suppression?
- What operator channels are downstream?
- Where does human decision making enter the loop?

Use Diagram Focus for that inspection, then return here and keep reading.
