# Accepted Design

The accepted technical design is maintained in:

- `openspec/changes/add-drag-to-open/design.md`

Architecture summary:

- Browser `File.text()` produces the existing document payload shape.
- A front-end transient Map owns content for the page lifetime.
- `state.files` receives temporary descriptors so existing Open/Reading interaction is reused.
- `loadDocument()` resolves transient content before `/api/file`.
- Persistence filters temporary references and preserves the last persistent active path.
- Server APIs, root selection and dependencies remain unchanged.

Design gate: pass.
