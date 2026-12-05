## Why

`danmd` is gaining higher-quality rendering capabilities beyond basic Markdown presentation, but those capabilities have very different cost profiles. The reader needs a top-level rendering preference so users can deliberately switch between fast standard reading and a richer deluxe rendering pipeline without hiding that choice inside document navigation or tying it to a single renderer such as D2.

## What Changes

- Add a Reader-level rendering preference with two modes: `Standard` and `Deluxe`.
- Expose rendering mode as a compact, visible control in the main reader bar, visually adjacent to theme preference rather than buried inside the document switcher.
- Move theme preference into the same top-level Reader preference area so both whole-reader modes are discoverable at a glance.
- Keep `Standard` as the fast default rendering path for normal Markdown, Mermaid, tables, and code surfaces.
- Define `Deluxe` as an asynchronous enhancement pass over the current Markdown document after standard rendering is visible.
- Introduce an enhancement state model so the reader can show `enhancing`, `partial`, `complete`, or `failed` feedback without blocking reading.
- Treat D2 as the first candidate deluxe renderer for explicitly authored D2 diagrams, not as an automatic replacement for all ASCII code blocks.
- Preserve per-block fallback: if a deluxe enhancement fails or times out, the affected block remains readable in its standard rendering.
- Persist rendering preference similarly to theme preference, scoped to the local reader state.
- No breaking changes to CLI, server APIs, Markdown parsing, standard rendering, Mermaid Focus, Table Focus, Code Focus, or existing stored theme preference.

## Capabilities

### New Capabilities

- `reader-rendering-mode`: Covers Reader-level Standard/Deluxe rendering preference, top-level controls, async enhancement lifecycle, persistence, fallback, and D2-as-deluxe-renderer boundaries.

### Modified Capabilities

- `mermaid-focused-reading`: Update reader preference access requirements so whole-reader preferences such as theme and rendering mode are visible in the main reader bar rather than available only inside the transient document switcher.

## Impact

- Affects `public/app.js` for rendering preference state, storage, top-level preference controls, enhancement planning, enhancement lifecycle state, and cancellation/ignore behavior when switching modes or documents.
- Affects `public/styles.css` for compact reader preference controls in the sticky reading bar and lightweight enhancement status styling.
- Affects `src/server.mjs` only if D2 renderer assets need to be served later; the initial rendering-mode shell should not require new server APIs.
- Affects `scripts/verify.js` for browser checks around Standard/Deluxe switching, preference persistence, non-blocking standard rendering, fallback behavior, and top-level preference visibility.
- May introduce a D2 dependency in a later implementation slice, but the rendering-mode contract itself should keep D2 lazy and out of the initial startup path.

