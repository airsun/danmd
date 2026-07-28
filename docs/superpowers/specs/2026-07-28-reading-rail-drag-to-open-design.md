# Reading Rail Drag to Open Design

## Context

`danmd` currently exposes two document-management surfaces: the persistent left Reading rail and a compact Document switcher opened from the top-right reading bar. The first drag-to-open implementation placed a permanent `Drop to open` row inside that right-side popover.

That placement duplicates the left rail's responsibility, hides the drop target behind an extra click, and preserves a top-right operation area that should be removed. The accepted product direction is to make the left Reading rail the single document surface and remove the complete Documents catalog rather than relocate it.

## Goals

- Remove the top-right Documents icon, its popover, and the complete Documents list.
- Make the existing left Reading rail the only document switching and closing surface.
- Treat the Reading rail itself as the drag-to-open target without adding a permanent row or button.
- Preserve immediate rendering, session-only temporary documents, validation, latest-drop-wins behavior, and protection against accidental browser navigation.
- Keep the document body visually primary in Standard, Zen, and mobile layouts.

## Non-Goals

- Replacing the removed Documents catalog with another full file browser.
- Adding a permanent `Drop to open` row, file-picker button, upload API, or server-side temporary-file store.
- Supporting directories, multiple files, additional file formats, persistence across reload, or disk-change watching.
- Changing CLI/root selection, Related suggestions, renderer behavior, or the Reading List persistence model beyond filtering temporary documents as today.

## Interaction Design

### One document surface

The top-right open-documents control and the entire Document switcher are removed. The reading bar keeps only reader-level controls such as Zen, rendering mode, and theme. `Reading` remains the active, closeable document list; `Related` remains contextual navigation. No `Documents` group or equivalent full-root catalog is shown elsewhere.

### The rail is the target

At rest, the Reading rail looks unchanged and shows no drag-specific row. When a filesystem transfer enters the visible rail, the rail presents a temporary, bounded overlay labeled `Drop to open`. The overlay covers the rail's list area so the destination is unambiguous while preserving the rail frame and its relationship to document navigation.

Dropping one supported file anywhere on this active rail surface opens it immediately. Leaving the rail removes the temporary prompt. Dropping a file elsewhere on the page never opens it and remains prevented from navigating the browser away from `danmd`.

On desktop Standard mode, the persistent rail is directly available. In Zen mode, drag-to-open is available when the rail has been intentionally revealed or pinned; this change does not add a second invisible page-wide target. On mobile-width layouts, the same target is available when the rail drawer is open. These boundaries keep the interaction spatially honest and avoid introducing hidden drop behavior.

### Feedback and errors

A valid file drag gives the rail a restrained active state. Invalid transfers or read failures show a short error in the same temporary overlay and leave the current document unchanged. An error remains visible for two seconds, unless a new file drag resets it sooner, and then the rail returns to its ordinary list; it does not create a persistent error row.

Supported extensions remain `.md`, `.markdown`, `.mdown`, `.mkd`, and `.tsx`. Exactly one file is accepted.

## Architecture and Data Flow

The existing transient-document model remains the source of truth:

1. Global delegated drag handlers detect filesystem transfers and always suppress the browser's default file navigation.
2. Target resolution changes from the switcher's `.drop-open-zone` to the visible Reading rail surface.
3. A supported drop reads the browser-provided `File`, increments the existing generation token, and registers only the newest completed read.
4. The transient payload enters the existing temporary-document map, active document state, renderer, and Reading List flow.
5. Closing or reloading releases the temporary entry exactly as in the current implementation; no temporary identity or content is persisted.

The visual state belongs to the Reading rail renderer and styles. The transient document loader remains independent so moving the target does not duplicate parsing or rendering logic.

## Empty, Zen, and Mobile States

- An empty workspace still renders the Reading rail, so opening the first document by drop remains possible in Standard desktop mode.
- Zen keeps its established intentional reveal and pin behavior. The drop target becomes active only while that rail surface is visible.
- Mobile keeps the existing Reading rail drawer trigger. Removing the top-right Documents control must not remove mobile access to Reading or Related.
- Removing the Document switcher must not alter theme, rendering-mode, or Zen controls already promoted to the main reading bar.

## Verification

Browser acceptance coverage will verify:

- the top-right open-documents button, Document switcher, and Documents group no longer render;
- the idle Reading rail contains no permanent drop row;
- a supported file entering the visible rail produces the temporary `Drop to open` state;
- Markdown and TSX drops open immediately and become independent session-only Reading entries;
- switching, closing, reload cleanup, same-name files, and latest-drop-wins behavior remain intact;
- multiple files, unsupported formats, and read failures fail in the rail without changing the active document;
- file drops outside the rail cannot navigate away or open a document;
- Standard desktop, Zen visible/hidden rail behavior, empty state, mobile drawer access, and dark/light visual surfaces remain coherent.

The full non-browser and browser verification suites remain required. Product demo wording and OpenSpec artifacts that still reference the removed Document switcher must be updated in the same change.

## Rollback

Rollback restores the right-side button, switcher markup, switcher styles, and switcher-targeted tests while retaining the transient-document data model. No server or persisted-data migration is involved.

## Accepted Decision

The complete Documents list is removed together with the top-right operation area. It is not moved into the Reading rail.
