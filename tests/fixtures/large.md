# Large Mermaid

This fixture contains a larger diagram where full fit should not be assumed to be readable.

## Architecture Map

```mermaid
flowchart LR
  A0[Command line input] --> A1[Path resolution]
  A1 --> A2[Launch context]
  A2 --> A3[Local HTTP server]
  A3 --> A4[Browser reader shell]
  A4 --> A5[Markdown parser]
  A5 --> A6[Mermaid block detector]
  A6 --> A7[Inline figure renderer]
  A7 --> A8[Diagram Focus entry]
  A8 --> A9[Readable-first transform]
  A9 --> A10[Pan and zoom controls]
  A10 --> A11[Overview context]
  A11 --> A12[Source view]
  A12 --> A13[Return to reading]
  A13 --> A14[Scroll restoration]
  A14 --> A15[Reading continuity]
  B0[Directory launch] --> B1[Markdown discovery]
  B1 --> B2[Initial document selection]
  B2 --> B3[Document switcher]
  B3 --> B4[Recent documents]
  B4 --> B5[Local storage]
  B5 --> B6[Restored scroll]
  C0[Invalid Mermaid] --> C1[Render error]
  C1 --> C2[Source fallback]
  C2 --> C3[Document remains readable]
  A4 --> B3
  A6 --> C1
```

The focused view should prefer clear labels over forcing the whole graph to fit.
