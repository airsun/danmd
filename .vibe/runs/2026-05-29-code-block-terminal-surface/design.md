# Design

Accepted design is maintained in:

`openspec/changes/refine-code-block-terminal-surface/design.md`

Implementation decisions used:

- Treat terminal styling as code-surface object identity, not a global reader theme.
- Add code-specific terminal tokens for panel, chrome, border, gutter, coordinate text, command controls, and syntax colors.
- Flatten Code Figure and Code Focus with hard 1px borders, low radius, and no soft card shadow.
- Use bracket command labels such as `[copy]`, `[focus]`, `[wrap:on]`, and `[esc]` while preserving button semantics and data actions.
- Format Code Focus line coordinates with padded numeric labels such as `001`.

