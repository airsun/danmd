# Design: Reader Browser Identity

## Decisions

### Favicon

Use a single hand-authored transparent SVG in `public/favicon.svg`.

The visual combines:

- A pixel-retro front-facing dog avatar for memorability.
- Oversized smart glasses as the dominant reader identity.
- Warm blocky lenses and hard-edged frame pixels for tab-size recognizability.
- Small pixel circuit details in the lens for "smart" affordance.
- CSS media query colors for light and dark browser schemes.

### Browser Title

Use a small centralized title helper in `public/app.js`:

- `updateBrowserTitle()` writes `document.title`.
- `browserTitle()` maps current app state to a title string.
- Focus state prefixes the active document title with `Diagram Focus`, `Table Focus`, or `Code Focus`.

This keeps browser tab identity derived from state rather than duplicated across rendering branches.

### Entry Document Priority

Adjust `selectInitialDocument()` in `src/files.mjs` so workflow directories prefer root entry documents first, then fallback to common entry names by basename.

This prevents a companion document from becoming active before the intended reading entry.

## Trade-Offs

- The tab title remains compact and plain text because browsers do not expose rich title styling.
- The favicon is SVG-only for now; no PNG fallback is added because target browsers support SVG favicons and the app already serves static assets directly.
- Small-size readability matters more than detail density, so dog details are secondary to the strong glasses silhouette.
