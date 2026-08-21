# Global Document History Design

## Context

`danmd` already keeps a per-context `Reading` list in browser `localStorage`. That list is a persistent work set for one project root: it supports switching and closing documents, while `Related` suggests nearby workflow artifacts. It is not a user-global record of recently opened files.

The current single-instance service can retarget itself through `/api/open`, so one browser page can move between projects. However, each context has a different browser storage key and the service normally receives a new random port after a restart. A browser-only history would therefore fragment across projects, ports, and service lifetimes.

The accepted product direction is a bounded, user-global history owned by the `danmd` service. It records only documents that the reader successfully loads, remains ordered across project switches and restarts, and appears as a third section in the existing Reading rail.

## Goals

- Keep one global recent-document history from the user's perspective, across project contexts and `danmd` service restarts.
- Show at most 30 entries in most-recently-opened order.
- Deduplicate canonical file paths and move a reopened document to the top.
- Preserve History independently from each context's `Reading` list.
- Reopen same-project and cross-project history entries in the current page and background instance.
- Remove a moved or deleted file from History when an attempted reopen confirms it no longer exists.
- Include every persistent document type that `danmd` officially supports and successfully reads, not only Markdown.
- Exclude browser-dropped temporary documents from History.

## Non-Goals

- History search, grouping, pinning, manual item removal, or Clear all.
- Cloud synchronization or sharing history between operating-system users.
- Reconciliation between multiple independently forced `danmd` service instances.
- Tracking file renames or moves as identity-preserving operations.
- Replacing `Reading`, `Related`, or their existing persistence and suggestion semantics.
- Stopping the background service when the last Reading document is closed.

## Product Model

The three rail sections have distinct meanings:

- `Reading` is the current context's closeable work set.
- `Related` is a generated list of context-sensitive suggestions.
- `History` is the user's global chronological record of successfully loaded persistent documents.

A document may appear in both Reading and History. Closing it from Reading does not remove it from History. Conversely, History does not gain a close control, because that would make a bounded record look like another active-document collection.

## Interaction Design

### Rail placement

`History` is added below `Reading` and `Related` inside the existing `.rail-scroll` surface. The first two sections remain ahead of History so the global list cannot displace the current work set conceptually. The rail's existing scrolling makes all 30 entries reachable without adding a second page, modal, nested scroll area, or load-more workflow.

Each History row shows:

- the file name;
- enough parent path to distinguish same-named files from different projects;
- a compact relative representation of `openedAt`;
- the existing active treatment when the entry is the current document.

The full canonical path remains available through the row's tooltip. History rows do not render a close button.

### Opening an entry

If a History entry belongs to the current context, clicking it uses the existing `loadDocument()` path. The successfully loaded file joins or moves to the front of Reading and is recorded at the front of History.

If it belongs to another context, clicking it asks the current service to retarget to that canonical file. On success, the current browser page reloads against the new context; it does not create a tab or start another service. The new context restores its own Reading state from its existing context-specific `localStorage` key. The target enters History only after the reloaded reader successfully loads it.

If the file no longer exists, the service removes the stale History entry and returns a missing-file result. The rail shows a short inline failure message and refreshes the list. Permission failures and other temporary read errors do not remove the entry because they do not prove deletion.

### Temporary documents

Files opened through browser drag and drop remain entries in the existing `transientDocuments` map. They may appear in Reading for the current browser session, but `loadDocument()` must skip History recording whenever `isTransientDocument(filePath)` is true.

## Persistent Data Model

History is stored by default at:

```text
~/.danmd/history.json
```

`DANMD_STATE_DIR` overrides the parent directory for tests and environment isolation. Runtime discovery remains under `DANMD_RUNTIME_DIR`; durable History must not be placed in that temporary runtime directory.

The versioned snapshot has this logical shape:

```json
{
  "version": 1,
  "nextSequence": 43,
  "entries": [
    {
      "path": "/canonical/absolute/path/README.md",
      "openedAt": "2026-08-21T07:30:00.000Z",
      "sequence": 42
    }
  ]
}
```

`path` is the canonical absolute identity returned by filesystem realpath resolution. `sequence` is assigned inside the service's serialized mutation queue and is the authoritative recent-open order; `openedAt` is the corresponding wall-clock display time. This keeps order deterministic when timestamps are equal or the system clock changes. Reopening a path replaces its prior entry with a new timestamp and sequence, then the snapshot is truncated to 30 entries.

The state directory is created with user-only permissions where supported. Writes use a process-specific temporary file followed by atomic rename. A mutation never edits the live JSON file in place.

## Components

### `src/history.mjs`

This module owns durable History and exposes `createHistoryStore({ stateDir, maxEntries, now })`. Production uses the default user state directory and 30-entry limit; tests inject a temporary directory and deterministic clock. Each store exposes operations with no HTTP or UI concerns:

- read and normalize the versioned snapshot;
- list entries in authoritative recent-open order;
- canonicalize and record a validated persistent document;
- test membership for a cross-context open;
- remove a confirmed stale path;
- serialize mutations through one in-process queue;
- atomically persist the bounded snapshot.

Malformed JSON or an invalid version-1 shape is not silently overwritten. The module first renames it to `history.corrupt-<timestamp>.json`, then initializes an empty versioned snapshot. If the backup cannot be preserved, History becomes unavailable and surfaces an error rather than destroying the original file. An unknown future version is preserved in place and reported as unsupported instead of being rewritten.

### File validation

The existing file boundary remains authoritative for supported document types and root containment. `src/files.mjs` will expose a shared readable-document path resolver that validates a context-relative path, verifies the supported document kind and regular-file status, and returns its canonical absolute path without reading the contents a second time. Both file reading and History recording use this boundary. History must not duplicate extension rules or accept arbitrary current-context files.

### Server API

The local server owns one injected History store and adds three same-origin endpoints:

- `GET /api/history` returns the bounded global list. For each item it also returns a current-context relative path when direct `loadDocument()` is valid.
- `POST /api/history/record` accepts a current-context relative path. The server validates root containment and official document support, resolves the canonical path, records it, and returns the normalized list.
- `POST /api/history/open` accepts a canonical path already present in History. After membership and filesystem validation, it creates a launch context for that file, updates `serverState.context`, and returns the new context payload.

The browser does not receive the instance control token. The record endpoint cannot escape the current context, and the cross-context endpoint cannot open a path that is not already in the server-owned History. Existing `/api/open` remains the authenticated CLI handoff endpoint.

### Browser state and rendering

The browser adds History data and a small status field to its runtime state. It fetches History without delaying the initial document render. After a non-transient `loadDocument()` passes the existing `loadRun` latest-request check and renders successfully, it submits the record request.

The record response updates only the rail History section. It must not rerender the Markdown body, restart document enhancements, reset scroll position, or delay the first readable frame. A failed record is retried once; a second failure leaves reading intact and shows a restrained History status.

## Data Flow

### Successful same-context load

1. The user selects a file from Reading, Related, or a same-context History entry.
2. `loadDocument()` fetches `/api/file`.
3. The existing `loadRun` guard discards any superseded response.
4. The winning document becomes active and renders immediately.
5. If it is persistent, the browser posts its context-relative path to `/api/history/record`.
6. The service canonicalizes, deduplicates, assigns the next sequence, truncates to 30, and atomically writes the snapshot.
7. The returned list refreshes the History rail only.

### Cross-context History load

1. The user selects an entry without a valid current-context relative path.
2. The browser posts the stored canonical path to `/api/history/open`.
3. The service confirms History membership and creates a launch context for the file.
4. The current page reloads against the updated context and restores that context's Reading state.
5. The normal successful-load flow records the target as the newest History entry.

The History click itself does not move the entry. A successful reader load does. This prevents failed context handoffs from creating false recent-open events.

## Ordering and Concurrency

`loadRun` prevents an older document fetch from recording after a newer in-page choice has won. The service mutation queue prevents overlapping record and stale-removal requests from reading the same old snapshot and overwriting one another.

The queue assigns an increasing sequence only after validation succeeds. Entries are returned by descending sequence. The sequence also provides stable behavior for same-millisecond opens and clock adjustments, while `openedAt` remains the user-facing time.

The design relies on the product's existing single-service invariant. It does not add inter-process locks for manually forced parallel instances.

## Error Handling

- History loading failure leaves Reading, Related, document rendering, and CLI handoff operational.
- History recording failure never rolls back or blocks a successfully rendered document.
- The browser retries one failed record request and then exposes a lightweight History error.
- `ENOENT` during History open proves staleness, removes the entry, persists the removal, and returns a missing-file result.
- Permission and transient I/O failures preserve the History entry and return an actionable open failure.
- Malformed persistent state is preserved as a timestamped corrupt backup before an empty state is created.
- Atomic-write failure leaves the previous valid snapshot in place.

## Performance

History contains at most 30 in-memory entries. Listing History does not scan prior project directories or stat every path. Names and parent-path labels are derived from the stored canonical paths; existence is checked when an item is opened or newly recorded.

The initial History fetch does not gate document rendering, and post-load recording updates only the rail. Cross-project history opening reuses the existing context handoff and one current page instead of spawning a service or browser tab.

## Verification

### History module coverage

- `A -> B -> A` produces `A, B` with one entry per canonical path.
- More than 30 unique records retains exactly the newest 30.
- Symlink and equivalent path spellings deduplicate after canonicalization where the platform supports them.
- Concurrent record operations do not lose entries and produce deterministic sequence order.
- Malformed JSON is preserved as a corrupt backup before recovery.
- Failed atomic replacement preserves the previous valid snapshot.

### Server coverage

- Record rejects traversal, absolute input, unsupported files, and paths outside the current context.
- Two different project contexts share one state directory and one History list.
- A service restart using the same `DANMD_STATE_DIR` preserves entries and order.
- Server and browser tests inject a temporary History store and never read or write the user's default History file.
- History open accepts only a listed canonical path and retargets the existing context.
- A missing file is pruned; a permission failure is retained.
- Markdown and every other officially supported persistent document kind can be recorded.

### Browser coverage

- History renders after Reading and Related with newest-first order, path disambiguation, and active state.
- The active document can appear in both Reading and History.
- Same-context History uses the direct load path; cross-context History keeps the same browser page and service URL.
- Rapid choices record only the final load accepted by `loadRun`.
- A temporary drag-open document never appears in History.
- Record failure leaves the rendered document usable and exposes the scoped status.
- Standard, Zen, pinned/revealed rail, and mobile drawer layouts remain readable without overlap.

`npm run verify` remains the non-browser regression command. The Playwright browser suite is also required for the History interaction and layout scenarios.

## Rollback

Rollback removes the History rail section and its three endpoints, then stops new writes to the durable snapshot. Existing `~/.danmd/history.json` data is left untouched so rollback does not destroy user history and a later compatible release can reuse it.

## Accepted Decisions

- Use a server-owned bounded JSON MRU snapshot rather than browser storage or an append-only event log.
- Keep History global and Reading context-specific.
- Keep the current document visible in both sections.
- Reuse one service and one browser page for cross-project History opens.
- Keep temporary drag-open documents out of History.
- Retain at most 30 canonical paths and prune confirmed missing files on click.
- Keep the service alive when Reading becomes empty.
