## 1. Baseline And Visual Targets

- [x] 1.1 Review current Diagram Focus, Table Focus, and source view styles to identify every near-black Focus surface.
- [x] 1.2 Define soft Focus surface targets using existing reader palette values or Focus-specific CSS variables.
- [x] 1.3 Decide whether any minimal DOM class hooks are needed for verification without changing Focus behavior.

## 2. Shared Focus Surface Styling

- [x] 2.1 Replace the near-black `.focus-layer` background with a soft reading-oriented surface.
- [x] 2.2 Update Focus top and bottom chrome to use lightweight reader-style backgrounds, borders, and text colors.
- [x] 2.3 Update Focus controls, active buttons, scale text, document title, and section text to fit the soft surface.
- [x] 2.4 Ensure the Focus layer still visually separates the focused object from the underlying document.

## 3. Focused Object Surfaces

- [x] 3.1 Update Diagram Focus SVG backing and transform area so diagrams remain readable on a light object surface.
- [x] 3.2 Update Table Focus wrap, table frame, sticky headers, sticky first column, and active cell states to preserve boundaries on the soft surface.
- [x] 3.3 Update minimap framing and viewport styling so overview remains visible without dark-stage contrast.
- [x] 3.4 Verify object boundaries, spacing, and subtle depth replace harsh black-and-white contrast.

## 4. Source View Surface

- [x] 4.1 Convert Focus source view to a light readable code surface.
- [x] 4.2 Ensure Mermaid source and table source use the same source surface styling.
- [x] 4.3 Preserve source scrolling, sizing, and text readability on desktop and mobile.

## 5. Verification

- [x] 5.1 Extend browser verification to assert Focus layer and Focus chrome are not near-black.
- [x] 5.2 Extend browser verification to assert diagram, table, and source surfaces remain readable and visually separated.
- [x] 5.3 Preserve existing Diagram Focus verification for readable scale, zoom, overview, source view, and Esc return.
- [x] 5.4 Preserve existing Table Focus verification for sticky header, sticky first column, active cell, density, source, copy, and Esc return.
- [x] 5.5 Capture updated desktop and mobile screenshots that include softened Focus visual treatment.
- [x] 5.6 Run syntax checks, default verification, strict OpenSpec validation, and browser verification.
