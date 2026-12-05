# Raw Learning

- For compact terminal chrome, `min-height` alone is not enough: button height plus vertical padding can still determine the rendered flex row height. Browser verification caught this at 34.26px against a 34px threshold.
- Keeping terminal styling scoped through `.focus-layer-code` avoids accidental regressions to Mermaid/Table Focus.
- Bracket command labels work best when paired with aria labels, preserving a terse visual style without losing semantic clarity.

