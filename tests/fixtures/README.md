# Danmd Fixture Home

This document is the default entry point for directory launch checks.

## Runtime Flow

The diagram below is intentionally simple enough to render inline.

```mermaid
flowchart LR
  CLI[CLI] --> Server[Local server]
  Server --> Browser[Browser reader]
  Browser --> Mermaid[Mermaid figure]
  Mermaid --> Focus[Diagram Focus]
```

Continue reading after the diagram to verify that Mermaid rendering stays in the document flow.

## Notes

- The current document should stay visually dominant.
- Navigation should remain secondary.
- Diagram Focus should return to this reading position.
