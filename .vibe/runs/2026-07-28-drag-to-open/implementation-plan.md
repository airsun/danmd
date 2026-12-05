# Drag to Open Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a user drop one supported local document into the Document switcher and read it immediately as a session-only Open entry.

**Architecture:** Browser `File` content is converted into the same payload shape returned by `/api/file` and stored in a front-end transient Map. Existing document rendering remains the single rendering path; persistence filters transient references, and no server or root context changes are introduced.

**Tech Stack:** Browser JavaScript modules, HTML Drag and Drop API, existing Markdown/TSX renderer, CSS, Node.js verification runner, Playwright browser checks.

## Global Constraints

- Accept exactly one `.md`, `.markdown`, `.mdown`, `.mkd`, or `.tsx` file.
- Keep the response area to one `Drop to open` row with only active or brief error feedback.
- Keep dropped content in page memory only; never write it or its reference to `localStorage`.
- Do not change the current root, `/api/open`, server APIs, dependencies, or supported server file types.
- Treat same-name drops as independent entries.
- Suppress browser navigation for file drops outside the response area.
- Do not create a Git commit: the current project source is an untracked user baseline and must remain untouched outside explicit task files.

---

### Task 1: Prove the drop-to-open contract with browser tests

**Files:**
- Modify: `scripts/verify.js`

**Interfaces:**
- Consumes: existing `verifyBrowser()`, `openSwitcher(page)`, `waitForDocPath(page, path)`, and the Playwright page.
- Produces: `dropFileOnSwitcher(page, file)` and assertions covering the `drag-to-open` OpenSpec scenarios.

- [ ] **Step 1: Add a browser drop helper and success scenario**

Add a helper that evaluates in the browser, creates a real `File`, places it in a `DataTransfer`, and dispatches `dragenter`, `dragover`, and `drop` on `.drop-open-zone`. The first scenario SHALL drop `outside.md` containing `# Dropped Markdown`, then assert the heading renders, a temporary Open entry exists, and `/api/context` still reports the original root.

- [ ] **Step 2: Run the browser suite and verify RED**

Run: `npm run verify -- --browser`

Expected: FAIL because `.drop-open-zone` or the transient Open entry does not exist.

- [ ] **Step 3: Extend the still-failing scenario set**

Add assertions that a dropped entry can be switched away from and reopened, disappears when closed, and does not return after page reload. Add focused scenarios for a dropped `.tsx`, two same-name drops producing two independent references, multiple-file rejection, unsupported-extension rejection, and an outside-zone drop that leaves the current page and document unchanged.

- [ ] **Step 4: Re-run and confirm the failures are feature-specific**

Run: `npm run verify -- --browser`

Expected: FAIL at the first missing drag-to-open behavior, with the pre-existing browser scenarios still reaching their earlier checkpoints.

### Task 2: Implement transient document loading and lifecycle

**Files:**
- Modify: `public/app.js`

**Interfaces:**
- Consumes: existing `state.files`, `state.readingList`, `loadDocument(filePath, options)`, `closeReadingDocument(filePath)`, `saveScrollPosition()`, and `persistState()`.
- Produces: `state.transientDocuments: Map<string, object>`, transient file descriptors with `temporary: true`, and a shared payload application path for server and transient documents.

- [ ] **Step 1: Add transient state and payload resolution**

Add `transientDocuments` and a monotonic session counter to state. Extract the post-fetch portion of `loadDocument()` into a shared helper, and resolve from the transient Map before calling `/api/file`.

- [ ] **Step 2: Filter persistence**

Add helpers that identify temporary references and return only persistent Reading paths. Update `saveScrollPosition()` and `persistState()` so temporary active paths, reading entries, and scroll positions are never written. When a temporary document is active, retain the last stored persistent `activePath`.

- [ ] **Step 3: Release closed temporary documents**

When a temporary Open entry is closed, remove its payload from the Map and its descriptor from `state.files` in addition to removing it from `state.readingList`. Preserve the existing next-document selection behavior.

### Task 3: Add the minimal response row and drag controller

**Files:**
- Modify: `public/app.js`
- Modify: `public/styles.css`

**Interfaces:**
- Consumes: `.switcher-list`, the transient document interfaces from Task 2, `renderSwitcher()`, and existing escape/render utilities.
- Produces: `.drop-open-zone`, global file-only drag protection, validation and `File.text()` ingestion.

- [ ] **Step 1: Render the response row**

Prepend one `<div class="drop-open-zone">Drop to open</div>` to `.switcher-list`. Store only a brief `dropError` string in state so re-rendered switchers can show `Drop one file`, `Markdown or TSX only`, or `Could not read file` in the same row.

- [ ] **Step 2: Add delegated drag handling**

Register `dragenter`, `dragover`, `dragleave`, and `drop` listeners on `window`. Only intercept transfers whose types contain `Files`. Prevent default navigation everywhere, but call the open routine only when `event.target.closest('.drop-open-zone')` is present.

- [ ] **Step 3: Validate and create a transient payload**

Require one file and an allowed lowercase-normalized extension. Await `file.text()`, generate a unique transient reference, derive `kind` and `language`, construct the standard document payload, append a `temporary: true` descriptor to `state.files`, store the payload, and call `loadDocument(reference)`.

- [ ] **Step 4: Add minimal styling**

Add only layout, border, muted text, active highlight, and error color rules for `.drop-open-zone`, `.is-active`, and `.has-error`. Do not add animation, secondary copy, buttons, badges, or new theme variables.

- [ ] **Step 5: Run the browser suite and verify GREEN**

Run: `npm run verify -- --browser`

Expected: every server, CLI, existing browser, and new drag-to-open scenario reports PASS.

### Task 4: Verify and refresh the local executable

**Files:**
- Modify: `openspec/changes/add-drag-to-open/tasks.md`
- Create: `.vibe/runs/2026-07-28-drag-to-open/test-report.md`
- Create: `.vibe/runs/2026-07-28-drag-to-open/verification-report.md`

**Interfaces:**
- Consumes: package `bin.danmd`, global npm prefix, resolved `danmd`, and the OpenSpec requirements.
- Produces: fresh automated evidence and a verified global executable link to this workspace.

- [ ] **Step 1: Run both verification modes**

Run: `npm run verify`

Run: `npm run verify -- --browser`

Expected: both exit 0 with no FAIL output.

- [ ] **Step 2: Refresh the executable link**

Run: `npm link`

Expected: `command -v danmd` resolves under the active Node global bin directory and the symlinked package resolves to this workspace.

- [ ] **Step 3: Run a real CLI smoke**

Start `danmd tests/fixtures/README.md --no-open` with an isolated `DANMD_RUNTIME_DIR`, parse the emitted URL, request `/api/context` and `/api/file?path=README.md`, verify the context target and Markdown content, then stop that isolated instance.

- [ ] **Step 4: Audit every OpenSpec scenario and record evidence**

Map each requirement and scenario in `specs/drag-to-open/spec.md` to the fresh browser or CLI evidence. Record gaps as incomplete; mark the change tasks complete only when every required behavior has direct evidence.
