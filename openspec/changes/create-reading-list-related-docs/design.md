## Context

`danmd` already runs as a reusable local service and has a transient document switcher backed by `openDocs` in browser storage. That list is doing too much: it is partly a recent-doc list, partly a switcher, partly a memory of active reading context, and partly a full-document navigation entry.

The desired product shape is a single-page reading workspace. Command-line or skill opens should add documents to the same workspace, the browser should stay on one page, and the user should see a persistent "Reading" list that represents active reading context. Contextual candidates such as same-directory Markdown files or OpenSpec companions should be suggestions, not implicit reading state.

## Goals / Non-Goals

**Goals:**

- Make one local service and one browser page the normal operating model.
- Replace `openDocs` semantics with a deduplicated, persisted Reading List.
- Add close behavior for Reading List entries.
- Keep "close the last document" separate from stopping the service.
- Introduce Related Docs as contextual suggestions derived from the active document.
- Preserve current document-first reading and Focus interactions.

**Non-Goals:**

- Building a full file manager or project explorer.
- Editing Markdown documents.
- Cross-device sync of reading state.
- Automatically stopping the local service when the last document is closed.
- Replacing `danmd --stop` as the explicit process lifecycle control.

## Decisions

### Reading List is the primary persistent workspace state

Store a list of document entries with stable identity, display metadata, active entry, and per-document scroll state. The list is deduplicated by canonical absolute path or by `{root, relativePath}` when absolute paths cannot be exposed to the browser.

Rationale: the user intent is "documents I am reading", not "files available under this root". A dedicated model prevents the current switcher from growing into both state and navigation.

Alternative considered: keep `openDocs` and add close buttons. Rejected because the name and current behavior still imply "recently open" rather than an intentional reading workspace.

### Related Docs are derived suggestions, not persisted reading state

Related Docs should be recomputed from the active document and current workspace context. Suggested sources include:

- Markdown files in the active document's directory.
- OpenSpec companions within the same change: `proposal.md`, `design.md`, `tasks.md`, and `specs/**/spec.md`.
- Vibe run phase artifacts in the same run directory.
- Local Markdown links referenced by the active document.

Related Docs exclude or visually mark entries already present in the Reading List.

Rationale: suggestions are helpful for fast expansion, but they should not pollute the user's active reading list until the user chooses them.

### Single-page updates remain the default browser behavior

When `danmd <file>` or the skill opens a document while a service exists, the server updates workspace state and the already-open page observes the change. The CLI may still call the platform browser open command to focus the existing URL, but the product contract is that a new tab/page is not required to see the new document.

Rationale: this matches the user's "reading workspace" mental model and avoids repeated page creation.

### Closing the last document does not stop the service by default

Closing the final Reading List entry leaves an empty workspace state with a clear action to open another document or stop the service.

Rationale: closing a document is a UI action; stopping the local service is a process lifecycle action. Coupling them would be surprising and could discard the page just when the user wants to open another document.

Alternative considered: auto-stop on last close. This can be reconsidered as an opt-in preference or CLI flag, but it should not be the default.

### Left rail is a compact reading surface, not a card-heavy panel

Use a restrained left rail with two sections:

- `Reading`: persisted active reading entries, with active marker and close controls.
- `Related`: ephemeral contextual suggestions for the active document.

The rail should stay visually subordinate to the document body while remaining quicker than a popover for switching.

## Risks / Trade-offs

- [Risk] Left rail could compete with document-first reading. → Mitigate with compact width, collapsible behavior, subdued styling, and mobile hiding behind a small control.
- [Risk] Related Docs heuristics may be noisy. → Start with high-confidence sources, exclude already-reading entries, and keep suggestions secondary.
- [Risk] Browser localStorage alone may not cover CLI opens across roots. → Prefer server-provided workspace state or update `/api/context` payload so the page can reconcile external opens.
- [Risk] Closing entries could accidentally remove useful reading state. → Preserve scroll state by path and make close behavior explicit with clear icon affordances.
- [Risk] Multiple existing services may still exist from old versions. → Continue preserving explicit `--stop`; the new singleton behavior should prevent future accumulation.

## Migration Plan

1. Rename frontend mental model from `openDocs` to Reading List while preserving existing `openDocs` localStorage as an import source.
2. Add close controls and active entry behavior.
3. Add left rail layout with Reading first, Related second.
4. Add Related Docs derivation for same-directory and OpenSpec companions.
5. Update verification to cover deduplication, persistence, close behavior, single-page update, and Related Docs separation.

Rollback is straightforward: retain the existing document switcher behavior until the new rail and state model are verified.
