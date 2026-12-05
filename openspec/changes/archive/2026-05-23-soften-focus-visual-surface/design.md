## Context

`danmd` uses a calm paper-like reading surface for normal Markdown reading. Focus mode currently switches to a near-black full-screen layer, while Mermaid diagrams, Markdown tables, minimap content, and source blocks remain bright or high-contrast. This makes Focus feel like a separate viewer rather than a deeper reading state.

The current Focus implementation is shared by Diagram Focus and Table Focus in `public/app.js`, with most visual behavior in `public/styles.css`. The change should keep that shared structure and avoid new dependencies.

## Goals / Non-Goals

**Goals:**

- Make Focus feel like a larger reading surface, not a dark theater or app switch.
- Use a unified soft surface language for Diagram Focus, Table Focus, and source view.
- Preserve object clarity through layered backgrounds, borders, spacing, and subtle shadow rather than black/white contrast.
- Keep Diagram Focus and Table Focus interactions unchanged.
- Make visual verification cover the absence of harsh dark surfaces and the continued legibility of focused objects.

**Non-Goals:**

- Reworking diagram zoom, pan, overview, or minimap behavior.
- Reworking table sticky header, sticky first column, active cell, density, source, or copy behavior.
- Introducing user-selectable themes or persistent appearance settings.
- Creating a full design system beyond the Focus surface tokens needed for this change.
- Changing Markdown rendering semantics, CLI behavior, local server behavior, or document navigation.

## Decisions

### 1. Replace the dark Focus layer with a soft reading surface

Focus should use a warm, low-contrast surface that relates to the existing reader background. The surface may be slightly deeper than the document page so the focused object still has a clear stage, but it should not use near-black as the main background.

Alternative considered: make Focus identical to the normal page background. This keeps continuity but loses the sense that the object has entered a dedicated inspection state.

Alternative considered: keep dark mode but reduce object brightness. This still makes Focus feel like a separate viewer and would make diagrams and tables less naturally readable.

### 2. Treat Focus chrome as reader chrome

The top and bottom Focus bars should use subtle translucent or paper-like styling, low-contrast borders, and normal dark text. Buttons should remain discoverable but visually secondary to the focused object.

Alternative considered: keep dark toolbars around a light stage. This creates the same "window cut into a dark app" feeling at the edges.

### 3. Keep focused objects light, but framed

Diagrams and tables should stay on light object surfaces because Mermaid SVGs and Markdown tables are authored for light reading. Their separation from the surrounding Focus surface should come from borders, shadow, stable padding, and clear object bounds.

Alternative considered: tint the diagram/table contents directly. That risks breaking Mermaid SVG readability and table active-state contrast.

### 4. Use the same source surface family

Source view should become a light code surface inside the soft Focus layer. It should not fall back to a dark code panel, because source is part of the same reading task.

Alternative considered: leave source dark because code blocks often use dark themes. In this reader, the sudden switch is more distracting than useful.

### 5. Verify visual continuity in browser checks

Browser verification should assert that Focus surfaces no longer use near-black backgrounds and that focused object surfaces remain readable. Existing functional checks for diagram scale, table sticky behavior, active cell, density, source, copy, and mobile fit should continue to pass.

Alternative considered: rely only on screenshot review. Screenshots are useful, but automated style checks catch regressions when the surface accidentally returns to black.

## Risks / Trade-offs

- [Risk] Softer backgrounds can reduce perceived focus. -> Mitigation: keep object scale, stage padding, object borders, and subtle shadows strong enough to maintain hierarchy.
- [Risk] Light source view may make code harder to scan if contrast is too low. -> Mitigation: use the existing reader ink/code palette and verify source text contrast visually and by computed color checks.
- [Risk] Minimap visibility may weaken against a light stage. -> Mitigation: give the minimap a distinct frame and viewport mark while keeping it quiet.
- [Risk] Active table highlights may blend into the softened surface. -> Mitigation: preserve table cell borders and active-cell outline independent of the Focus background.

## Migration Plan

This is an additive visual refinement with no data migration.

1. Introduce shared Focus surface variables or grouped CSS rules in `public/styles.css`.
2. Apply the soft surface to `.focus-layer`, Focus top/bottom chrome, source view, diagram SVG backing, table Focus wrap, and minimap framing.
3. Keep current Focus DOM and event behavior unchanged unless a class hook is needed for verification.
4. Extend browser verification to check computed Focus colors and capture updated desktop/mobile screenshots.
5. Run default verification and browser verification.

Rollback is straightforward: revert the Focus styling and browser expectations without touching CLI/server behavior.

## Open Questions

- Should the soft Focus surface exactly reuse the main reader background tokens, or define a slightly deeper Focus-specific token?
- Should Diagram Focus and Table Focus use the same object shadow strength, or should table surfaces stay flatter to prioritize dense scanning?
