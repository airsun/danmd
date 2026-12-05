## Context

The current implementation has a good process-level reuse story: a per-user runtime state file points repeated `danmd` commands at one live service. The weaker point is presentation: after `/api/open` updates the live service context, the CLI still calls the platform browser open command with a timestamped URL. That can create a new tab even though the existing page would update by polling `/api/context`.

The global `danmd-open-docs` skill amplifies this because obvious document-reading requests run the router directly, and the router delegates to `danmd` without `--no-open` by default.

## Goals / Non-Goals

**Goals:**

- Preserve one reusable background service.
- Avoid automatic browser page creation when reusing an existing service.
- Let host environments, especially Codex Desktop, decide how to display or focus the reader.
- Keep direct first CLI launch convenient.
- Make generated multi-document docsets stable across repeated identical selections.

**Non-Goals:**

- Introducing multi-workspace server state.
- Solving simultaneous cold-start locking.
- Replacing the browser with a native Codex UI.
- Moving Reading List state from browser storage to the server.

## Decisions

### Browser opening happens only on service creation by default

When `danmd` starts a new detached service and `--no-open` is not set, it may invoke the platform browser open command. When a live service already exists, the CLI should update context through `/api/open`, print the service URL, and return without invoking `open`.

Rationale: a live reader page already observes context changes. Reopening the URL is presentation work and can create duplicate tabs.

### The skill defaults to no platform browser open

The router should pass `--no-open` unless the caller explicitly supplies `--open`. This makes the skill safe in Codex conversations: it starts or retargets the service but leaves page presentation to the agent/browser host.

Rationale: Codex Desktop has an in-app browser that can reuse the current page more predictably than macOS `open`.

### Generated docsets use stable roots

When several Markdown files are selected, the router creates an aggregate `README.md`. The directory name should be derived from the project root and selected file list, not the current timestamp.

Rationale: stable roots preserve the browser storage key and make repeated "open related docs" requests feel like the same reading workspace.

## Risks / Trade-offs

- [Risk] If the browser page was closed while the service stayed alive, repeated CLI opens will no longer automatically reopen it. -> Users can pass `--open`, and Codex can open the printed URL through its browser host.
- [Risk] Stable generated docsets overwrite previous generated content for the same selection. -> This is intended; the docset represents the same logical reading bundle.
- [Risk] Skill defaults change behavior for users expecting OS browser launch. -> Provide explicit `--open` and document the new default.

## Migration Plan

1. Add a small CLI open-policy helper and use it to skip platform open on live-instance reuse.
2. Update CLI verification for the open-policy helper.
3. Change the router default to no-open and add `--open`.
4. Change generated docset roots to stable hashes.
5. Update global skill instructions to describe host-aware opening.
