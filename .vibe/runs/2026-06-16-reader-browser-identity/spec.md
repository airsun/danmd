# Spec: Reader Browser Identity

## Requirements

### R1. Favicon

danmd must serve an SVG favicon from the app root and reference it from the HTML shell.

Acceptance:

- `/favicon.svg` is available as a static asset.
- `index.html` references `/favicon.svg`.
- The icon works without build tooling.
- The icon remains readable in light and dark browser themes.
- The icon uses a transparent background rather than an app-badge fill.
- The icon uses crisp pixel geometry instead of rounded vector illustration.
- The glasses should dominate the face; the dog details should stay simple enough for favicon scale.

### R2. Browser Title

danmd must update `document.title` based on the current reading state.

Acceptance:

- Active document title uses `<document title> · danmd`.
- Focus mode title uses `<Focus Kind> Focus · <document title> · danmd`.
- Empty workspace title uses `No active document · danmd`.
- Load error title uses `Could not open · danmd` or `Error · danmd`.

### R3. Reader Entry Selection

When opening workflow-like directories, danmd should prefer primary entry documents over companion documents.

Acceptance:

- A root-level `proposal.md` or `spec.md` can be selected before arbitrary alphabetic Markdown files.
- Nested companion docs such as delta specs do not accidentally become the initial active document when a better root-level entry exists.

## Constraints

- Browser tab title is plain text only; no partial styling or HTML formatting is possible.
- The in-app reading surface should remain visually unchanged except for behavior that title/focus state needs.
