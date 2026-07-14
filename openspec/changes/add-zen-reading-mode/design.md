## Context

`danmd` renders a Reading rail and reading bar around the active document. Reader state persists per root in `localStorage`, while Diagram/Table/Code Focus uses a separate full-screen layer and returns to the underlying reader. The first Zen implementation kept this application shell continuously visible in reduced form: a 3.25 rem signal rail retained brand, counts, and document icons, and the full reading bar remained sticky. This preserved capability but did not create an immersive idle reading state.

The refined boundary is content versus chrome. Markdown, diagrams, tables, code, typography, and the current document are content visuals and remain present. Reading, Related Docs, reader preferences, document controls, and their containers are workspace chrome: their capabilities remain complete, but they appear only after pointer, keyboard, or touch intent. Zen remains a Reader preference rather than a separate route or object Focus mode.

The SPA rerenders its shell after document, theme, rendering, and switcher state changes. The implementation therefore needs one persistent preference and a small, explicit transient exposure state that can be reconstructed safely after rerenders without leaking into persisted workspace state.

## Goals / Non-Goals

**Goals:**

- Provide a persistent Reader-level Zen preference that applies across documents in the current reader context.
- Make idle Zen a true single-column document surface with no persistent reading bar, rail column, document icons, counts, or controls.
- Keep Reading, Related Docs, preferences, document controls, and object Focus entry points available through intentional, non-reflowing overlays.
- Give the top reading tools and left document workspace independent, mutually exclusive intent surfaces, with an explicit pinned-rail exception.
- Keep exposure stable for pointer, keyboard, and touch users, including delayed collapse and transient pinning.
- Provide a mobile reveal path that does not rely on hover, edge swipes, or interception of ordinary document taps.
- Bound idle signals, overlay dimensions, and motion so Zen has a testable visual contract.
- Preserve scroll position and return to the same Zen state after Diagram/Table/Code Focus.

**Non-Goals:**

- Browser fullscreen, automatic Zen entry based on idle time or scroll direction, or content-wide tap-to-toggle behavior.
- Per-document Zen preferences or persistence of temporary rail expanded/pinned state.
- Changes to Markdown rendering, Related Docs discovery, CLI/service lifecycle, or object Focus tools.
- Combining Reading, Related Docs, and preferences into a new command palette or second component tree.

## Decisions

### Decision: Separate persistent reading preference from transient chrome exposure

The reader stores a normalized Zen preference beside theme and rendering preferences. It defaults to Standard and is reflected on the root document as a stable data attribute for styling and verification. Zen chrome exposure uses an in-memory state with three mutually exclusive values: `idle`, `top`, and `rail`. Rail pinning and the mobile drawer remain separate transient flags because they intentionally alter the ordinary exclusivity rule.

Reload restores the Zen preference but resets exposure, pinning, pointer presence, and mobile drawer state. Switching reading preference, rerendering the shell, or crossing the mobile breakpoint cancels pending collapse timers before normalizing transient state. A separate route or Focus-layer implementation remains rejected because it would duplicate reader state and break continuity.

### Decision: Idle Zen is a single-column document surface with bounded ambient signals

Standard mode keeps the current reader layout. Desktop Zen removes the rail track entirely and centers the document in one full-width reader column at the existing readable maximum. The active document's horizontal position, width, and scroll position are the geometry baseline; revealing or hiding chrome must not change them.

Idle Zen retains only two ambient signals: a reading-progress hairline no taller than 2 px across the top edge and a left-edge signal no wider than 2 px or taller than 40 px. The idle surface does not show the reading-bar container, rail background, brand, Reading/Related counts, document icons, paths, preference controls, or open-document control. The signal dimensions are visual limits, not pointer or touch target sizes.

### Decision: Top and left chrome reveal independently and overlay the document

Desktop Zen provides a 16 px top-edge intent zone and a 16 px left-edge intent zone. Top intent exposes the existing reading bar as an overlay no taller than 48 px. Left intent exposes the existing Reading rail as an overlay no wider than 296 px. The same bar and rail DOM used by Standard mode remain responsible for their existing functions; Zen changes state and presentation rather than creating parallel controls.

The exposure surfaces are independent and mutually exclusive: entering the top zone exposes only the reading bar, entering the left zone exposes only the rail, and the last unpinned intent wins. This prevents both chrome regions from appearing merely because the pointer passed through the upper-left corner. An explicitly pinned rail is the only exception and may remain visible while the top overlay is exposed.

Pointer exit schedules a 400 ms collapse, cancelled when pointer or focus returns. Keyboard focus entering a hidden chrome region exposes it before the focused control is used and keeps it exposed while focus remains inside. Selecting a Reading or Related document closes the unpinned rail after navigation. Closing an entry or managing preferences keeps the active surface stable while interaction remains within it.

### Decision: Mobile uses a top reveal target and the existing drawer

Mobile Zen does not use hover or edge swipes. The 2 px progress line has an invisible accessible touch target at least 44 px high. Activating that target reveals the compact reading bar; its existing Reading control opens the off-canvas Reading/Related drawer. The target is confined to the top edge and does not intercept links, text selection, scrolling, or ordinary taps in the document.

Closing the drawer by selection, close action, Escape, or backdrop returns to the revealed reading bar. After drawer completion and 2 seconds without toolbar interaction, the bar returns to idle. Re-entering the top target or focusing/interacting with a toolbar control cancels that pending collapse. The pin action remains desktop-only.

### Decision: Preserve keyboard, Escape, Focus, and reduced-motion contracts

The existing unmodified `Z` shortcut toggles Zen outside editable controls. Escape closes higher-priority surfaces in order: Diagram/Table/Code Focus, switcher or menu, mobile drawer, exposed chrome, then Zen itself. When the rail is pinned, the first applicable Escape unpins it, returns the reader to idle Zen, and moves focus back to the reader; a later Escape may exit Zen.

Desktop hidden chrome remains in the semantic tree and reveals on focus so keyboard users do not interact with invisible controls. The closed mobile drawer is `inert` and `aria-hidden`; opening it moves focus to its close control and closing it restores focus to the Reading trigger. Buttons expose their pressed or expanded state. `prefers-reduced-motion: reduce` removes the 160 ms reveal/hide transition while preserving exposure and the 400 ms interaction grace period.

Diagram/Table/Code Focus remains a higher-priority surface. Opening it from Zen preserves the current document, scroll position, preference, and explicit pin state. Closing it returns to the same document in Zen: unpinned chrome returns idle, while an explicitly pinned rail remains pinned until the user unpins it or exits Zen.

### Decision: Treat geometry and screenshots as behavioral evidence

The visual contract is not satisfied by checking only data attributes. Browser verification records the active document bounding box before and after top/left exposure and requires the same horizontal position and width. Desktop idle screenshots must show the document plus the two bounded ambient signals and must not show the reading bar, rail icons, counts, or brand. Mobile screenshots verify idle, revealed bar, and open drawer states without horizontal overflow or content interception.

The intended reveal transition is 160 ms using short translation plus opacity; collapse begins after a 400 ms grace period. Reduced-motion screenshots and state assertions verify immediate presentation changes. These dimensions and timings are upper bounds for chrome, not targets for adding decoration.

## Risks / Trade-offs

- [Risk] Hidden chrome can become undiscoverable. -> Keep bounded top/left signals, accessible labels, existing `Z` shortcut, focus-driven reveal, and a 44 px mobile top target.
- [Risk] Adjacent top/left zones can reveal both surfaces accidentally. -> Use one exposure enum and last-intent-wins exclusivity, with pinning as the sole explicit exception.
- [Risk] Overlay rail can cover document content. -> Keep exposure intentional and transient, use a clear but restrained boundary, and never move the document beneath it.
- [Risk] Invisible touch targets can intercept reading gestures. -> Confine the mobile target to the top 44 px and verify links, selection, and scrolling below it remain native.
- [Risk] Global keyboard shortcuts can interfere with typing. → Ignore `Z` when modifiers are pressed or focus is inside input, textarea, select, or editable content.
- [Risk] Rerenders or breakpoint changes can leave stale timers and inaccessible overlays. -> Centralize exposure normalization and cancel pending timers before rerendering, changing mode, or changing viewport class.

## Migration Plan

The stored Zen preference remains compatible, so no data migration is needed. Existing in-memory `railExpanded` state is replaced by normalized exposure state during boot and is never read from storage. Rollback can restore the previous compact Zen presentation without changing persisted preferences; unknown stored preference values continue to fall back to Standard.

## Open Questions

None. Deep Zen, independent reveal, mobile access, state lifecycle, geometry, motion, and verification boundaries were confirmed during exploration.
