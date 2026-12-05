# Raw Learning: TSX Source Document Reading

- Source documents should be modeled with explicit file kinds rather than slipping new extensions into the Markdown path.
- Whole-file code reading benefits from reusing Code Focus line-row mechanics, but it needs its own document-level surface so it does not feel like an embedded code block.
- Copy assertions for TSX must avoid checking for generic `<span>` because JSX source naturally contains `<span>` tags; checking for `hljs-` markers is a better signal.
- Browser suite health matters: targeted feature smoke can prove the new behavior even when an older unrelated assertion blocks the full suite.
