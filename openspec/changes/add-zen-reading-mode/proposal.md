## Why

The first Zen implementation reduced the Reading rail and reading-bar emphasis, but its idle surface still reads as a compact application shell: brand, counts, document icons, title chrome, progress, and controls remain continuously visible. Zen needs a stronger boundary between document visuals, which must remain complete, and workspace chrome, whose capabilities must remain available without staying on screen.

## What Changes

- Keep the persistent Reader-level Zen preference and preserve the active document, scroll position, inline Markdown visuals, and Diagram/Table/Code Focus continuity.
- Make idle desktop Zen a true single-column reading surface: hide the reading bar and Reading rail rather than reserving layout tracks or retaining compact icons and counts.
- On desktop, retain only a 2 px reading-progress hairline and a 2 x 40 px left-edge signal as the idle workspace affordances; mobile idle retains only the progress hairline.
- Reveal the reading bar from an intentional top-edge zone and the Reading rail from an intentional left-edge zone. Keep the two overlay surfaces independent and mutually exclusive, except when the rail is explicitly pinned.
- Keep revealed chrome stable during interaction, collapse it after a 400 ms grace period, and never reflow or move document content.
- On mobile, use the progress line's accessible touch target to reveal the compact reading bar, then use its Reading control to open the existing drawer. Do not depend on hover, edge swipes, or content-wide tap interception.
- Preserve keyboard access, transient pin behavior, reduced-motion behavior, and explicit visual verification of the idle Zen contract.

## Capabilities

### New Capabilities

- `zen-reading-mode`: Reader-level Zen preference, latent workspace chrome, independent top/left intent surfaces, mobile reveal behavior, persistence, accessibility, and interaction with existing focused-reading surfaces.

### Modified Capabilities

- None.

## Impact

- Reader exposure state, persistence, rendering, keyboard handling, and intent-zone event handling in `public/app.js`.
- Desktop and mobile single-column layout, latent top/left overlays, focus visibility, and reduced-motion styling in `public/styles.css`.
- Browser verification coverage in `scripts/verify.js` for idle chrome absence, fixed geometry, independent exposure, pointer/keyboard/touch behavior, pinning, mobile access, and return from object Focus.
- No server API, CLI contract, document format, or dependency changes are expected.
