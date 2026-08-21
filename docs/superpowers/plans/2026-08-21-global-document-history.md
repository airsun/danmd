# Global Document History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a durable user-global list of the 30 most recently read documents to the existing Reading rail, with deterministic ordering and same-page reopening across projects.

**Architecture:** A focused `HistoryStore` owns a versioned atomic JSON snapshot under the user's state directory. The local HTTP server validates all paths, exposes bounded History APIs, and remains the only ordering authority; the browser records only successful persistent document loads and updates only the rail after History responses.

**Tech Stack:** Node.js 20 ESM, `node:fs/promises`, native Node HTTP, vanilla browser JavaScript, CSS, the existing verification harness, and Playwright.

**Spec:** `docs/superpowers/specs/2026-08-21-global-document-history-design.md`

## Global Constraints

- Default durable state path is `~/.danmd/history.json`; `DANMD_STATE_DIR` overrides the parent directory.
- Keep at most 30 entries, deduplicated by canonical absolute path and ordered by descending server-assigned sequence.
- Record only after the winning `loadDocument()` request renders successfully.
- Never record browser-dropped temporary documents.
- Keep History global and Reading context-specific; one document may appear in both.
- Cross-project History opens reuse the current service and current browser page.
- A confirmed missing file is pruned on click; permission and transient I/O failures remain in History.
- History failures must not block Reading, Related, document rendering, or CLI handoff.
- Tests must inject temporary History state and must never touch the user's default History file.
- Do not add search, grouping, pinning, manual deletion, Clear all, rename tracking, cloud sync, or service shutdown on an empty Reading list.

---

### Task 1: Durable History Store

**Files:**
- Create: `src/history.mjs`
- Create: `scripts/verify-history.mjs`
- Modify: `scripts/verify.js:1-31`

**Interfaces:**
- Produces: `createHistoryStore({ stateDir?, maxEntries?, now?, fileSystem? })`.
- Produces: `store.list(): Promise<HistoryEntry[]>`.
- Produces: `store.record(absolutePath): Promise<HistoryEntry[]>`.
- Produces: `store.has(canonicalPath): Promise<boolean>`.
- Produces: `store.remove(canonicalPath): Promise<HistoryEntry[]>`.
- `HistoryEntry` is `{ path: string, openedAt: string, sequence: number }`.
- Default `maxEntries` is `30`; default `stateDir` is `process.env.DANMD_STATE_DIR || path.join(os.homedir(), ".danmd")`.

- [ ] **Step 1: Write the failing store verification**

Create `scripts/verify-history.mjs` with a deterministic clock and temporary files. Export one runner so the existing harness remains the product verification entrypoint:

```js
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHistoryStore } from "../src/history.mjs";

export async function verifyHistoryStore() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "danmd-history-store-"));
  const stateDir = path.join(root, "state");
  const docsDir = path.join(root, "docs");
  const openedTimes = [
    new Date("2026-08-21T07:00:00.000Z"),
    new Date("2026-08-21T07:01:00.000Z"),
    new Date("2026-08-21T07:02:00.000Z")
  ];
  let clockIndex = 0;

  try {
    await fs.mkdir(docsDir);
    const a = path.join(docsDir, "A.md");
    const b = path.join(docsDir, "B.md");
    await fs.writeFile(a, "# A\n");
    await fs.writeFile(b, "# B\n");

    const store = createHistoryStore({
      stateDir,
      maxEntries: 2,
      now: () => openedTimes[clockIndex++]
    });
    await store.record(a);
    await store.record(b);
    const reopened = await store.record(a);
    assert.deepEqual(reopened.map((entry) => path.basename(entry.path)), ["A.md", "B.md"]);
    assert.deepEqual(reopened.map((entry) => entry.sequence), [3, 2]);
    assert.equal(await store.has(await fs.realpath(a)), true);

    const restarted = createHistoryStore({ stateDir, maxEntries: 2 });
    assert.deepEqual((await restarted.list()).map((entry) => entry.sequence), [3, 2]);

    await restarted.remove(await fs.realpath(a));
    assert.deepEqual((await restarted.list()).map((entry) => path.basename(entry.path)), ["B.md"]);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }

  return "Global History store ordering, persistence, corruption recovery, and atomic writes";
}
```

Extend this runner with explicit assertions for all of these cases:

- recording 32 unique files with `maxEntries: 30` retains entries 32 through 3 in descending sequence;
- a symlink and its real target produce one canonical entry when symlinks are available;
- `Promise.all()` recording distinct files yields unique monotonic sequences and loses no entries;
- invalid version-1 JSON is renamed to `history.corrupt-<timestamp>.json` before recovery returns an empty in-memory snapshot;
- version `2` is preserved in place and `list()` rejects with `Unsupported history version: 2`;
- an injected `fileSystem.rename()` failure rejects `record()` and leaves the preceding `history.json` bytes unchanged;
- the persisted snapshot contains only `version`, `nextSequence`, and bounded entry fields.
- `DANMD_STATE_DIR` is honored when `stateDir` is omitted, with the environment restored in `finally`;
- on POSIX, the created state directory is mode `0o700` and `history.json` is not readable by group or other users.

Import and run the helper near the start of `scripts/verify.js`:

```js
import { verifyHistoryStore } from "./verify-history.mjs";

async function main() {
  results.push(["pass", await verifyHistoryStore()]);
  await verifyServerApi();
  await verifyCliSingleInstance();
}
```

- [ ] **Step 2: Run verification to confirm the missing module failure**

Run: `npm run verify`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `src/history.mjs`.

- [ ] **Step 3: Implement the versioned, queued, atomic store**

Create `src/history.mjs`. Keep the state private to each store instance and set in-memory state only after a successful atomic rename:

```js
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const HISTORY_VERSION = 1;
const DEFAULT_MAX_ENTRIES = 30;

export function createHistoryStore({
  stateDir = process.env.DANMD_STATE_DIR || path.join(os.homedir(), ".danmd"),
  maxEntries = DEFAULT_MAX_ENTRIES,
  now = () => new Date(),
  fileSystem = fs
} = {}) {
  const historyPath = path.join(stateDir, "history.json");
  let snapshotPromise = null;
  let mutationQueue = Promise.resolve();

  const list = () => mutationQueue.then(async () => cloneEntries((await load()).entries));
  const has = (canonicalPath) => list().then((entries) => entries.some((entry) => entry.path === canonicalPath));
  const record = (absolutePath) => enqueue(async (snapshot) => {
    const canonicalPath = await fileSystem.realpath(absolutePath);
    const sequence = snapshot.nextSequence;
    const next = {
      version: HISTORY_VERSION,
      nextSequence: sequence + 1,
      entries: [
        { path: canonicalPath, openedAt: now().toISOString(), sequence },
        ...snapshot.entries.filter((entry) => entry.path !== canonicalPath)
      ].slice(0, maxEntries)
    };
    await persist(next);
    return next;
  });
  const remove = (canonicalPath) => enqueue(async (snapshot) => {
    const next = {
      ...snapshot,
      entries: snapshot.entries.filter((entry) => entry.path !== canonicalPath)
    };
    if (next.entries.length !== snapshot.entries.length) {
      await persist(next);
    }
    return next;
  });

  return { list, record, has, remove };
}
```

Implement the private helpers with these exact rules:

- `load()` lazily reads and validates `history.json`; `ENOENT` returns `{ version: 1, nextSequence: 1, entries: [] }` without writing.
- `validateSnapshot()` requires version 1, an integer `nextSequence >= 1`, an array, absolute string paths, parseable ISO timestamps, positive integer sequences, unique paths, descending unique sequences, and no more than `maxEntries` entries.
- Unknown versions throw without renaming or writing.
- Invalid JSON and invalid version-1 shapes call `preserveCorruptFile()` and then return an empty snapshot.
- `enqueue(mutator)` chains from `mutationQueue`, passes the last valid snapshot to `mutator`, updates `snapshotPromise` only after persistence succeeds, and keeps the queue usable after rejection.
- `persist()` creates `stateDir` with mode `0o700`, writes `${historyPath}.${process.pid}.tmp` with mode `0o600`, and renames it to `historyPath`.
- If write or rename fails, remove the temporary file with `{ force: true }` and rethrow while leaving the prior snapshot and bytes unchanged.
- Return cloned entries so callers cannot mutate store state.

- [ ] **Step 4: Run the non-browser suite**

Run: `npm run verify`

Expected: exit 0 and a `PASS Global History store ordering, persistence, corruption recovery, and atomic writes` line.

- [ ] **Step 5: Commit the store**

```bash
git add src/history.mjs scripts/verify-history.mjs scripts/verify.js
git commit -m "feat: add persistent document history store"
```

---

### Task 2: Shared Path Validation and History HTTP API

**Files:**
- Modify: `src/files.mjs:89-185`
- Modify: `src/server.mjs:1-178,285-308`
- Modify: `scripts/verify.js:1-255,2630-2655`

**Interfaces:**
- Consumes: `createHistoryStore()` and its `list`, `record`, `has`, and `remove` methods from Task 1.
- Produces: `resolveReadableDocumentPath(root, relativePath): Promise<{ relativePath, absolutePath, canonicalPath, kind, stat }>`.
- Produces: `startServer({ context, host?, port?, token?, historyStore? })` with a default production store and injectable verification store.
- Produces: `GET /api/history -> { entries: HistoryPayloadEntry[] }`.
- Produces: `POST /api/history/record` body `{ path: string }`.
- Produces: `POST /api/history/open` body `{ path: string }`.
- `HistoryPayloadEntry` is `{ path, name, parentPath, openedAt, sequence, contextPath }`; `contextPath` is a string only when the canonical entry is inside the canonical current root, otherwise `null`.

- [ ] **Step 1: Write failing server API verification**

Add `verifyHistoryServerApi()` to `scripts/verify.js` and call it after `verifyServerApi()`. Build two temporary projects and one temporary state directory:

```js
async function verifyHistoryServerApi() {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-history-api-"));
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  const stateDir = path.join(root, "state");
  await fs.promises.mkdir(projectA);
  await fs.promises.mkdir(projectB);
  await fs.promises.writeFile(path.join(projectA, "README.md"), "# Project A\n");
  await fs.promises.writeFile(path.join(projectA, "View.tsx"), "export default function View() { return <main>A</main>; }\n");
  await fs.promises.writeFile(path.join(projectA, "notes.txt"), "unsupported\n");
  await fs.promises.writeFile(path.join(projectB, "README.md"), "# Project B\n");

  const historyStore = createHistoryStore({ stateDir });
  const context = await createLaunchContext(projectA);
  let server = await startServer({ context, port: 0, historyStore });
  let baseUrl = `http://${server.host}:${server.port}`;

  try {
    assert.deepEqual((await fetchJson(`${baseUrl}/api/history`)).entries, []);
    const first = await fetchJson(`${baseUrl}/api/history/record`, jsonPost({ path: "README.md" }));
    assert.equal(first.entries[0].name, "README.md");
    assert.equal(first.entries[0].contextPath, "README.md");
    assert.equal(path.isAbsolute(first.entries[0].path), true);

    const source = await fetchJson(`${baseUrl}/api/history/record`, jsonPost({ path: "View.tsx" }));
    assert.equal(source.entries[0].name, "View.tsx");

    await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({ path: path.join(projectA, "README.md") }), 400);
    await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({ path: "../project-b/README.md" }), 403);
    await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({ path: "notes.txt" }), 400);
  } finally {
    await server.close();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
}
```

Extend the test with these exact transitions:

- use `/api/open` to retarget to project B, record its `README.md`, retarget to project A, then call `/api/history/open` with project B's stored canonical path;
- assert the service port is unchanged, `/api/context` now reports project B, and the opened entry receives `contextPath: "README.md"`;
- close and restart the server with a new `createHistoryStore({ stateDir })`, then assert entry order and sequences are unchanged;
- delete a recorded file, call `/api/history/open`, assert status 404, `historyPruned: true`, and an `entries` list without that path;
- chmod a recorded file to `0o000`, assert the open fails without `historyPruned`, restore mode `0o600`, and assert the path remains in `GET /api/history`;
- call `/api/history/open` for an existing absolute file that is not in History and assert status 403;
- create a symlink inside project A that points to project B and assert record rejects it as outside the canonical current root when symlinks are available;
- assert missing request paths and unsupported methods return 400 and 405 rather than falling through to static serving;
- after deleting a recorded file, assert `GET /api/history` still lists it before the failed open proves staleness, so listing never scans old project files;
- add `jsonPost(value)` and `assertJsonStatus(url, options, expectedStatus)` helpers that preserve the response JSON for assertions.

Use these exact helper contracts:

```js
function jsonPost(value) {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value)
  };
}

async function assertJsonStatus(url, options, expectedStatus) {
  const response = await fetch(url, options);
  const payload = await response.json();
  assertEqual(response.status, expectedStatus, `${url} returns ${expectedStatus}`);
  return payload;
}
```

- [ ] **Step 2: Run verification to confirm the API is absent**

Run: `npm run verify`

Expected: FAIL because `GET /api/history` does not return JSON History data.

- [ ] **Step 3: Extract one shared readable-path boundary**

In `src/files.mjs`, export `resolveReadableDocumentPath()` and make `readDocumentFile()` use it:

```js
export async function resolveReadableDocumentPath(root, relativePath) {
  const absolutePath = resolveInsideRoot(root, relativePath);
  const normalized = normalizeRelative(relativePath);
  const kind = documentKindForPath(absolutePath);
  if (!kind) {
    throw createHttpError(400, "Only Markdown and TSX files can be read");
  }

  const [stat, canonicalRoot, canonicalPath] = await Promise.all([
    fs.stat(absolutePath),
    fs.realpath(root),
    fs.realpath(absolutePath)
  ]);
  if (!stat.isFile()) {
    throw createHttpError(404, "Readable document not found");
  }

  const canonicalRelative = path.relative(canonicalRoot, canonicalPath);
  if (canonicalRelative.startsWith("..") || path.isAbsolute(canonicalRelative)) {
    throw createHttpError(403, "Path is outside the opened root");
  }

  return { relativePath: normalized, absolutePath, canonicalPath, kind, stat };
}
```

Translate `ENOENT` from `stat` or `realpath` to status 404 and retain `EACCES`/`EPERM` for the server error boundary. Use the returned `canonicalPath` and `stat` in `readDocumentFile()` so History and reading share support and containment rules.

- [ ] **Step 4: Add the injected History store and three endpoints**

Change the server constructor and state:

```js
import { createHistoryStore } from "./history.mjs";
import { createHttpError, createLaunchContext, listContextDocumentFiles, readDocumentFile, resolveReadableDocumentPath } from "./files.mjs";

export async function startServer({
  context,
  host = "127.0.0.1",
  port = 0,
  token = null,
  historyStore = createHistoryStore()
}) {
  const serverState = { context, token, historyStore, close: null };
}
```

Add the routes before generic GET handling. Match the pathname first and return status 405 for an unsupported method so these URLs never fall through to static-file serving:

```js
if (url.pathname === "/api/history") {
  if (request.method !== "GET") {
    throw createHttpError(405, "Only GET is supported");
  }
  return sendJson(response, await historyPayload(serverState));
}

if (url.pathname === "/api/history/record") {
  if (request.method !== "POST") {
    throw createHttpError(405, "Only POST is supported");
  }
  const body = await readJsonBody(request);
  if (!body.path) {
    throw createHttpError(400, "Missing path");
  }
  const documentPath = await resolveReadableDocumentPath(serverState.context.root, body.path);
  await serverState.historyStore.record(documentPath.canonicalPath);
  return sendJson(response, await historyPayload(serverState));
}

if (url.pathname === "/api/history/open") {
  if (request.method !== "POST") {
    throw createHttpError(405, "Only POST is supported");
  }
  const body = await readJsonBody(request);
  if (!path.isAbsolute(body.path ?? "") || !await serverState.historyStore.has(body.path)) {
    throw createHttpError(403, "History entry is not available");
  }
  try {
    const stat = await fs.stat(body.path);
    if (!stat.isFile()) {
      throw createHttpError(400, "History entry is not a readable document");
    }
    await fs.access(body.path, fsConstants.R_OK);
    serverState.context = await createLaunchContext(body.path);
    return sendJson(response, { context: contextPayload(serverState.context) });
  } catch (error) {
    if (error.code === "EACCES" || error.code === "EPERM") {
      throw createHttpError(403, `Permission denied while opening History file: ${body.path}`);
    }
    if (error.code === "ENOENT") {
      await serverState.historyStore.remove(body.path);
      return sendJson(response, {
        error: "History file no longer exists",
        historyPruned: true,
        ...(await historyPayload(serverState))
      }, 404);
    }
    throw error;
  }
}
```

Add `import { constants as fsConstants } from "node:fs";`. Implement `historyPayload(serverState)` so listing realpaths the current root once but never stats old entries:

```js
async function historyPayload(serverState) {
  const [entries, canonicalRoot] = await Promise.all([
    serverState.historyStore.list(),
    fs.realpath(serverState.context.root)
  ]);
  return {
    entries: entries.map((entry) => ({
      ...entry,
      name: path.basename(entry.path),
      parentPath: path.dirname(entry.path),
      contextPath: historyContextPath(canonicalRoot, entry.path)
    }))
  };
}

function historyContextPath(canonicalRoot, canonicalPath) {
  const relative = path.relative(canonicalRoot, canonicalPath);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    return null;
  }
  return relative.split(path.sep).join("/");
}
```

Change `sendJson(response, value, status = 200)` so the stale response can carry status 404 and the updated list.

For all direct `startServer()` calls in `scripts/verify.js`, inject a store created under a temporary directory. Add this wrapper and use its returned `close()` in every existing `finally` block; do not set `DANMD_STATE_DIR` process-wide because browser tests can overlap service lifetimes:

```js
async function startVerificationServer(options) {
  const stateDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-verify-history-"));
  try {
    const started = await startServer({
      ...options,
      historyStore: createHistoryStore({ stateDir })
    });
    return {
      ...started,
      close: async () => {
        await started.close();
        await fs.promises.rm(stateDir, { recursive: true, force: true });
      }
    };
  } catch (error) {
    await fs.promises.rm(stateDir, { recursive: true, force: true });
    throw error;
  }
}
```

- [ ] **Step 5: Run server and CLI regression verification**

Run: `npm run verify`

Expected: exit 0 with named PASS lines for the History store, History HTTP API, existing server API, and single-instance CLI handoff.

- [ ] **Step 6: Commit the API boundary**

```bash
git add src/files.mjs src/server.mjs scripts/verify.js
git commit -m "feat: expose global document history APIs"
```

---

### Task 3: History Rail and Successful-Load Recording

**Files:**
- Modify: `public/app.js:29-272,473-562,1739-1825`
- Modify: `public/styles.css:310-455,1748-1835`
- Modify: `scripts/verify.js:257-1688,2056-2063`

**Interfaces:**
- Consumes: `GET /api/history` and `POST /api/history/record` from Task 2.
- Produces: browser state fields `historyEntries`, `historyStatus`, `historySyncRun`, and `historyRecordQueue`.
- Produces: `renderHistorySection()`, `renderHistoryEntry(entry)`, `refreshHistorySection()`, `loadHistory()`, and `queueHistoryRecord(filePath)`.
- Produces: `.rail-history`, `.rail-history-meta`, `.rail-history-time`, and `.rail-history-status` UI hooks.

- [ ] **Step 1: Write failing same-context browser acceptance**

Add a focused `verifyHistoryBrowser(browser)` function rather than expanding the main reader scenario. Its fixture contains `project-a/README.md`, `project-a/guide.md`, `project-a/slow.md`, `project-a/View.tsx`, and `project-b/README.md`, plus an injected temporary History store.

Call it from `verifyBrowser()` before the browser is closed. The first acceptance block must assert:

```js
await page.goto(baseUrl, { waitUntil: "networkidle" });
await page.waitForFunction(() => document.querySelectorAll(".rail-history").length === 1);

let rail = await railPaths(page);
assert.deepEqual(rail.historyNames, ["README.md"]);
assert.equal(rail.historyContextPaths[0], "README.md");
assert.equal(await page.locator(".rail-history.is-current").count(), 1);

await page.click(".rail-related[data-doc-path='guide.md']");
await waitForDocPath(page, "guide.md");
await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "guide.md");

rail = await railPaths(page);
assert.deepEqual(rail.historyNames.slice(0, 2), ["guide.md", "README.md"]);
assert.equal(rail.readingPaths.includes("guide.md"), true);
assert.equal(await page.locator(".rail-history.is-current").count(), 1);

await closeReadingEntry(page, "guide.md");
assert.equal(await page.locator(".rail-history").filter({ hasText: "guide.md" }).count(), 1);
```

Extend `railPaths(page)` to return `historyNames`, `historyPaths`, and `historyContextPaths`. Assert the DOM section order is exactly Reading, Related, History; History has no close button; the row tooltip contains the canonical path; the parent path and relative time are non-empty; and the current document appears in Reading and History simultaneously.

- [ ] **Step 2: Run browser verification to confirm History is absent**

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: FAIL because `.rail-history` is not rendered.

- [ ] **Step 3: Add non-blocking History state and request helpers**

Add these state fields in `public/app.js`:

```js
historyEntries: [],
historyStatus: null,
historySyncRun: 0,
historyRecordQueue: Promise.resolve(),
```

Replace `fetchJson()` with a request helper that attaches response JSON to errors, and retain `fetchJson()` as the GET wrapper:

```js
async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error ?? `Request failed: ${url}`);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

function fetchJson(url) {
  return requestJson(url);
}

function postJson(url, value) {
  return requestJson(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value)
  });
}
```

After context and files initialize, call `loadHistory()` without adding it to the boot-blocking `Promise.all()`. Use this implementation so an older GET response cannot replace a newer History operation:

```js
async function loadHistory() {
  const syncRun = ++state.historySyncRun;
  try {
    const payload = await fetchJson("/api/history");
    if (syncRun !== state.historySyncRun) {
      return;
    }
    state.historyEntries = payload.entries;
    state.historyStatus = null;
  } catch (error) {
    if (syncRun !== state.historySyncRun) {
      return;
    }
    state.historyStatus = `History unavailable: ${error.message}`;
  }
  refreshHistorySection();
}
```

- [ ] **Step 4: Record only the winning persistent load, in user order**

Immediately after `renderReader()` in the winning branch of `loadDocument()`, enqueue a record unless `isTransientDocument(filePath)` is true:

```js
if (!isTransientDocument(filePath)) {
  queueHistoryRecord(filePath);
}
```

Implement `queueHistoryRecord()` by chaining onto `state.historyRecordQueue`. Each queued record attempts `POST /api/history/record` twice, with a 150 ms delay before the second attempt:

```js
function queueHistoryRecord(filePath) {
  state.historyRecordQueue = state.historyRecordQueue
    .catch(() => {})
    .then(() => recordHistoryWithRetry(filePath));
}

async function recordHistoryWithRetry(filePath) {
  const syncRun = ++state.historySyncRun;
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const payload = await postJson("/api/history/record", { path: filePath });
      if (syncRun === state.historySyncRun) {
        state.historyEntries = payload.entries;
        state.historyStatus = null;
        refreshHistorySection();
      }
      return;
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 150));
      }
    }
  }
  if (syncRun === state.historySyncRun) {
    state.historyStatus = `History could not be updated: ${lastError.message}`;
    refreshHistorySection();
  }
}
```

The queue is required: if A renders and then B renders, A's record must finish before B's record starts, so B remains newest even if the network would otherwise reorder responses. A document fetch rejected by `loadRun` never calls the queue.

- [ ] **Step 5: Render and style the third rail section**

Append `${renderHistorySection()}` after Related inside `.rail-scroll`. Use this row structure:

```js
function renderHistoryEntry(entry) {
  const isCurrent = entry.contextPath && entry.contextPath === state.activePath;
  return `
    <button class="rail-history ${isCurrent ? "is-current" : ""}" data-history-path="${escapeAttr(entry.path)}" data-history-context-path="${escapeAttr(entry.contextPath ?? "")}" type="button" title="${escapeAttr(entry.path)}">
      <span class="rail-doc-icon">${renderRailFileIcon()}</span>
      <span class="rail-doc-text">
        <span class="rail-doc-name">${escapeHtml(entry.name)}</span>
        <span class="rail-history-meta">
          <span class="rail-doc-path">${escapeHtml(entry.parentPath)}</span>
          <time class="rail-history-time" datetime="${escapeAttr(entry.openedAt)}">${escapeHtml(formatHistoryTime(entry.openedAt))}</time>
        </span>
      </span>
    </button>
  `;
}
```

Use these section, relative-time, and targeted-refresh functions:

```js
function renderHistorySection() {
  const entries = state.historyEntries;
  return `
    <section class="rail-section" data-rail-section="history">
      <div class="rail-heading">
        <span class="rail-heading-label">History</span>
        <span class="rail-count">${entries.length}</span>
      </div>
      ${state.historyStatus ? `<div class="rail-history-status" role="status">${escapeHtml(state.historyStatus)}</div>` : ""}
      <div class="rail-list">
        ${entries.length ? entries.map(renderHistoryEntry).join("") : state.historyStatus ? "" : `<div class="rail-empty">No recent documents</div>`}
      </div>
    </section>
  `;
}

function formatHistoryTime(openedAt) {
  const elapsed = Math.max(0, Date.now() - new Date(openedAt).getTime());
  if (elapsed < 60_000) return "Just now";
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)}m`;
  if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)}h`;
  if (elapsed < 604_800_000) return `${Math.floor(elapsed / 86_400_000)}d`;
  return new Date(openedAt).toISOString().slice(0, 10);
}

function refreshHistorySection() {
  const current = document.querySelector("[data-rail-section='history']");
  if (current) {
    current.outerHTML = renderHistorySection();
  }
}
```

`refreshHistorySection()` replaces only `[data-rail-section="history"]`; it must not call `renderReader()`, reset scroll, restart Mermaid/Deluxe enhancement, or alter Zen exposure.

Extend the existing shared button styles to `.rail-history`, then add the stable metadata layout:

```css
.rail-history {
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  border: 0;
  border-radius: 6px;
  background: transparent;
  padding: 0.56rem 0.72rem;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}

.rail-history.is-current {
  background: var(--accent-weak);
  box-shadow: inset 3px 0 0 var(--accent);
}

.rail-history .rail-doc-text {
  flex: 1 1 auto;
  min-width: 0;
}

.rail-history-meta {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 0.5rem;
}

.rail-history-time,
.rail-history-status {
  color: var(--muted);
  font-size: 0.68rem;
}

.rail-history-time {
  white-space: nowrap;
}

.rail-history-status {
  padding: 0 1.07rem 0.55rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
```

Add hover/focus-visible treatment matching `.rail-related`; add disabled/busy opacity without changing dimensions. Keep existing colors and rail scrolling. Add no nested scrolling and no new palette values.

- [ ] **Step 6: Verify temporary exclusion, retry, and latest-load behavior**

Extend `verifyHistoryBrowser()` with these deterministic cases:

- drop a Markdown file onto the visible rail, wait for it to render, fetch `/api/history`, and assert no canonical or displayed entry contains the dropped name;
- intercept one `/api/history/record` request with Playwright and fail it, open `View.tsx`, assert the second attempt succeeds and only one `View.tsx` entry exists;
- fail two `/api/history/record` attempts for one persistent document, assert `.rail-history-status` contains `History could not be updated`, and assert that document remains fully rendered and usable;
- fail the initial `GET /api/history` on a fresh page, assert the Markdown body, Reading, and Related render normally with a scoped History status, then remove the route and reload History successfully;
- delay `/api/file?path=slow.md`, select `slow.md`, immediately select `guide.md`, and assert `slow.md` never enters History while `guide.md` is newest;
- delay a record response, capture the rendered document body node before releasing it, then assert the same node remains connected after History refresh;
- capture `/tmp/danmd-history-desktop.png` with at least three History rows visible.

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: exit 0 with a History browser PASS message and all existing browser checks passing.

- [ ] **Step 7: Commit the same-context History rail**

```bash
git add public/app.js public/styles.css scripts/verify.js
git commit -m "feat: add global history to the reading rail"
```

---

### Task 4: Cross-Project Reopen and Stale Entry UX

**Files:**
- Modify: `public/app.js:1739-1825`
- Modify: `scripts/verify.js` in `verifyHistoryBrowser()` and its fixture helpers

**Interfaces:**
- Consumes: `POST /api/history/open` and its success or stale-file payload from Task 2.
- Produces: `openHistoryEntry(button)` and a History-specific click branch before generic `[data-doc-path]` handling.

- [ ] **Step 1: Write failing cross-project browser acceptance**

Seed both project roots through real reader loads, return to project A, and select project B from History:

```js
const originalUrl = page.url();
await clickHistoryPath(page, projectBReadme);
await page.waitForFunction((root) => document.querySelector(".reading-doc-path")?.textContent.includes("README.md")
  && localStorage.getItem(`danmd:v1:${root}`) !== null, projectB);

assert.equal(page.url(), originalUrl);
assert.equal((await fetchJson(`${baseUrl}/api/context`)).root, projectB);
assert.equal(await page.locator(".rail-history.is-current").count(), 1);
```

Add this exact test helper so absolute paths never require custom selector escaping:

```js
async function clickHistoryPath(page, targetPath) {
  await page.evaluate((historyPath) => {
    const button = [...document.querySelectorAll("[data-history-path]")]
      .find((candidate) => candidate.dataset.historyPath === historyPath);
    if (!button) {
      throw new Error(`Missing History entry: ${historyPath}`);
    }
    button.click();
  }, targetPath);
}
```

Before the History click, store distinct Reading lists for project A and project B. After switching in each direction, assert the destination context restores its own list and the current file remains newest in global History.

- [ ] **Step 2: Add failing stale-file acceptance**

Open `project-a/stale.md` through the reader so it enters History, switch back to `README.md`, delete `stale.md` from the Node test process, then click its History row. Assert:

- the current document remains `README.md`;
- `.rail-history-status` includes `History file no longer exists`;
- the stale canonical path disappears from the rail and `GET /api/history`;
- the service health endpoint still returns `{ ok: true }`.

Run the browser suite and expect failure because History clicks are not yet handled separately from `[data-doc-path]`.

- [ ] **Step 3: Implement direct and cross-context History click routing**

Add the History branch before the generic document branch in `handleClick()`:

```js
const historyButton = event.target.closest("[data-history-path]");
if (historyButton) {
  openHistoryEntry(historyButton);
  return;
}
```

Implement `openHistoryEntry()`:

```js
async function openHistoryEntry(button) {
  const contextPath = button.dataset.historyContextPath;
  if (contextPath) {
    await loadDocument(contextPath, { restoreScroll: true });
    return;
  }

  const syncRun = ++state.historySyncRun;
  state.historyStatus = null;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try {
    await postJson("/api/history/open", { path: button.dataset.historyPath });
    window.location.reload();
  } catch (error) {
    if (syncRun === state.historySyncRun && error.payload?.entries) {
      state.historyEntries = error.payload.entries;
    }
    if (syncRun === state.historySyncRun) {
      state.historyStatus = error.message;
      refreshHistorySection();
    }
    if (button.isConnected) {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }
}
```

Do not optimistically reorder the entry. On success, only the reloaded page's successful `loadDocument()` record moves it to the top.

- [ ] **Step 4: Verify Standard, Zen, and mobile History access**

Extend the focused browser scenario:

- in desktop Zen, reveal the rail, assert History is reachable without exposing the top bar, click a same-context entry, and confirm the document column position and scroll behavior remain unchanged;
- pin the Zen rail with History visible and capture `/tmp/danmd-history-zen.png`;
- at 390 x 844, open the Zen mobile drawer, assert Reading/Related/History headings fit, every History row stays inside the drawer, and the backdrop remains outside it;
- click a History entry from the mobile drawer, assert the drawer closes through the existing document-load behavior, and capture `/tmp/danmd-history-mobile.png`.

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: exit 0, cross-project and stale-file assertions pass, and no existing Zen/mobile check regresses.

- [ ] **Step 5: Commit cross-project reopening**

```bash
git add public/app.js scripts/verify.js
git commit -m "feat: reopen global history in the current reader"
```

---

### Task 5: Documentation, Full Verification, and Review Gate

**Files:**
- Modify: `README.md:1-30,82-122`
- Verify: `src/history.mjs`
- Verify: `src/files.mjs`
- Verify: `src/server.mjs`
- Verify: `public/app.js`
- Verify: `public/styles.css`
- Verify: `scripts/verify-history.mjs`
- Verify: `scripts/verify.js`

**Interfaces:**
- Consumes: the complete feature from Tasks 1-4.
- Produces: user-facing documentation and final verification evidence.

- [ ] **Step 1: Update product documentation**

Add a concise paragraph after the existing single-instance description:

```markdown
The Reading rail keeps each project's active Reading set and a user-global History of the 30 most recently opened persistent documents. History survives service restarts, reopens files from other projects in the same page, and is stored locally at `~/.danmd/history.json`.
```

Add demo bullets that open `architecture.md`, return through History, close it from Reading, and confirm it remains in History. State that drag-open temporary files are session-only and excluded from History. Do not describe unsupported search, sync, or manual history management.

- [ ] **Step 2: Run the complete non-browser verification**

Run: `npm run verify`

Expected: exit 0; History store/API PASS lines and all existing server, CLI, file, renderer, and fixture PASS lines are present.

- [ ] **Step 3: Run the complete browser verification**

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: exit 0; the History browser PASS line is present together with existing desktop, Zen, drag-to-open, source, focus, theme, Related, and mobile checks.

- [ ] **Step 4: Perform visual QA on generated History captures**

Inspect these exact files with the image viewer:

- `/tmp/danmd-history-desktop.png`
- `/tmp/danmd-history-zen.png`
- `/tmp/danmd-history-mobile.png`

Confirm filenames, parent paths, and times do not overlap; Reading and Related remain visually primary; active treatment is clear in both Reading and History; the 30-entry surface relies only on the rail's existing scroll; and no History row escapes the mobile drawer. If a capture fails any check, change only the History markup/styles and rerun the full browser suite before continuing.

- [ ] **Step 5: Verify repository scope and whitespace**

Run: `git diff --check`

Expected: no output and exit 0.

Run: `git status --short`

Expected: only files intentionally modified by Tasks 1-5 are listed; unrelated pre-existing untracked files remain untouched.

- [ ] **Step 6: Commit documentation**

```bash
git add README.md
git commit -m "docs: document global reading history"
```

- [ ] **Step 7: Request code review before integration**

Invoke `superpowers:requesting-code-review` against the commits produced by Tasks 1-5. Resolve findings through `superpowers:receiving-code-review`, rerun both verification commands after any change, and do not call the feature complete until fresh outputs show both suites passing.
