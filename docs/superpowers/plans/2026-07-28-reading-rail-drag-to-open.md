# Reading Rail Drag to Open Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the top-right Documents surface and make the visible left Reading rail the only, transient drag-to-open target.

**Architecture:** Keep the existing session-only transient-document store and unified `loadDocument()` path. Remove switcher state, markup, actions, icons, and styles; add an always-hidden feedback overlay inside the Reading rail that becomes visible only for a file drag or a two-second error. Global file drag handlers continue to prevent browser navigation but resolve an open action only when the event target belongs to a visible Reading rail.

**Tech Stack:** Browser-native JavaScript, CSS, Node.js integration verification, Playwright, OpenSpec.

## Global Constraints

- The top-right Documents icon, Document switcher, and complete Documents catalog are removed rather than relocated.
- At rest, the Reading rail shows no permanent `Drop to open` row or button.
- Accept exactly one `.md`, `.markdown`, `.mdown`, `.mkd`, or `.tsx` file.
- Dropped documents remain session-only and never change the server root or persisted Reading state.
- Only the newest overlapping file read may register and open.
- A drop outside the visible Reading rail must not open a file or navigate away from `danmd`.
- Errors appear in the rail overlay for two seconds unless a later drag resets them sooner.
- Do not add dependencies or change CLI/root-selection or server APIs.

---

## File Structure

- `scripts/verify.js`: browser acceptance contract, rail navigation helper, drag-event helper, layout regression assertions.
- `public/app.js`: reading-bar/rail rendering, switcher removal, delegated file drag state, transient-document loading.
- `public/styles.css`: remove switcher chrome; make the rail list independently scrollable; style the temporary rail feedback overlay.
- `README.md`: replace product-demo instructions that still name the removed switcher.
- `openspec/changes/add-drag-to-open/proposal.md`: record the new single-surface scope and modified capabilities.
- `openspec/changes/add-drag-to-open/design.md`: replace the switcher placement decision with the rail-overlay decision.
- `openspec/changes/add-drag-to-open/specs/drag-to-open/spec.md`: specify rail target, hidden idle state, errors, and outside-drop behavior.
- `openspec/changes/add-drag-to-open/specs/mermaid-focused-reading/spec.md`: modify secondary navigation to use Reading and Related only.
- `openspec/changes/add-drag-to-open/specs/tsx-source-document-reading/spec.md`: modify mixed Markdown/TSX switching to use the Reading rail.
- `openspec/changes/add-drag-to-open/tasks.md`: reflect and close the revised implementation tasks.

---

### Task 1: Replace the document switcher with the Reading rail drop surface

**Files:**
- Modify: `scripts/verify.js:306-339,708-930,1395-1508,2164-2281`
- Modify: `public/app.js:36-70,230-365,380-520,719-919,1637-1669,1792-1910,1969-2131,2186-2212,3345-3351`
- Modify: `public/styles.css:213-243,565-691,1215-1372,1979-2011`

**Interfaces:**
- Consumes: existing `openDroppedFiles(fileList, dropRun)`, `loadDocument(reference, options)`, `state.transientDocuments`, `state.readingList`, and Zen/mobile rail visibility.
- Produces: `dropRailForTarget(target): HTMLElement | null`, `updateRailDropFeedback(rail, options): void`, `clearDropFeedback(): void`, `showDropError(message): void`, `.rail-scroll`, and `.rail-drop-feedback`.

- [ ] **Step 1: Rewrite the browser assertions around one document surface**

Replace switcher/count assertions with explicit absence and rail-count checks:

```js
assertEqual(await page.locator(".open-docs-button").count(), 0, "reading bar removes the duplicate Documents entry");
assertEqual(await page.locator(".document-switcher").count(), 0, "document switcher is removed");
assertEqual(await page.locator(".switcher-group").count(), 0, "complete Documents catalog is removed");
assertEqual(await page.locator(".rail-drop-feedback").count(), 1, "Reading rail owns one transient drop feedback surface");
assertEqual(await page.locator(".rail-drop-feedback:visible").count(), 0, "drop feedback is absent at rest");
```

Add one stable Reading-count helper and replace all `#open-doc-count` checks:

```js
async function expectReadingCount(page, expected) {
  const actual = await page.locator(".rail-section").filter({ hasText: "Reading" })
    .locator(".rail-count").innerText();
  assertEqual(actual.trim(), String(expected), `Reading count is ${expected}`);
}
```

Remove switcher placement/theme assertions. Keep theme coverage by asserting `.reading-rail` and `.reading-bar` surfaces instead.

- [ ] **Step 2: Rewrite browser navigation and drag helpers**

Make document navigation resolve only through the rail:

```js
async function openDocument(page, filePath) {
  const clicked = await page.evaluate((targetPath) => {
    const option = [...document.querySelectorAll(".reading-rail [data-doc-path]")]
      .find((element) => element.dataset.docPath === targetPath);
    if (!option) {
      return false;
    }
    option.click();
    return true;
  }, filePath);
  assert(clicked, `Reading rail exposes ${filePath}`);
  await waitForDocPath(page, filePath);
}
```

Rename `dropFilesOnSwitcher()` to `dropFilesOnRail()` and default its target to `.reading-rail`. Replace `dropSupportedFileOnSwitcher()` with:

```js
async function dropSupportedFileOnRail(page, files) {
  const result = await dropFilesOnRail(page, files);
  await page.waitForFunction((expectedName) =>
    document.querySelector(".rail-doc.is-current .rail-doc-name")?.textContent.trim() === expectedName,
  files[0].name);
  return result;
}
```

Use these exact active/error selectors in the scenarios:

```js
await dropFilesOnRail(page, [outsideMarkdown], ".reading-rail", ["dragenter", "dragover"]);
assertEqual(await page.locator(".reading-rail.is-drop-active").count(), 1, "file drag activates the visible Reading rail");
await expectText(page, ".rail-drop-feedback", "Drop to open");

await dropFilesOnRail(page, [
  { name: "one.md", type: "text/markdown", content: "# One\n" },
  { name: "two.md", type: "text/markdown", content: "# Two\n" }
]);
await expectText(page, ".rail-drop-feedback", "Drop one file");
await page.waitForTimeout(2100);
assertEqual(await page.locator(".rail-drop-feedback:visible").count(), 0, "drop error clears after two seconds");
```

Dispatch the outside-drop case against `.reader` and continue asserting every event is `defaultPrevented` and the active Reading entry is unchanged.

Add hidden/visible Zen coverage using the existing Zen helpers:

```js
await clickZenMode(page);
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
assertEqual(await page.locator(".reading-rail").evaluate((rail) => getComputedStyle(rail).pointerEvents), "none", "hidden Zen rail cannot receive drops");
const readingBeforeHiddenDrop = await page.locator(".rail-doc").count();
await dropFilesOnRail(page, [
  { name: "hidden.md", type: "text/markdown", content: "# Hidden\n" }
], ".reader");
assertEqual(await page.locator(".rail-doc").count(), readingBeforeHiddenDrop, "hidden Zen rail does not act as a page-wide drop target");
await page.hover(".zen-left-intent");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
await dropFilesOnRail(page, [
  { name: "visible.md", type: "text/markdown", content: "# Visible\n" }
], ".reading-rail", ["dragenter", "dragover"]);
assertEqual(await page.locator(".reading-rail.is-drop-active").count(), 1, "revealed Zen rail accepts drag intent");
```

In the existing mobile Zen drawer scenario, assert the hidden rail has `pointer-events: none`, open the drawer through `.mobile-rail-button`, then dispatch `dragenter`/`dragover` to `.reading-rail` and assert `.is-drop-active`. Do not open a file in that mobile layout test; the desktop lifecycle scenario already verifies content and state.

- [ ] **Step 3: Run browser verification and confirm the new contract fails**

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: FAIL because `.open-docs-button` and `.document-switcher` still exist, `.rail-drop-feedback` does not exist, and drag events still resolve `.drop-open-zone`.

- [ ] **Step 4: Remove switcher state, rendering, and actions**

In `public/app.js`:

- delete `state.switcherOpen`;
- remove conditional `renderSwitcher()` calls from empty/reader shells;
- remove the `.open-docs-button`, hidden open count, `renderOpenDocsIcon()`, `renderSwitcher()`, and `renderDocOption()`;
- delete `open-switcher`/`close-switcher` click branches, outside-switcher dismissal, Escape switcher handling, and switcher resets in preference/document loading;
- simplify mobile Zen menu-open checks to `state.themeMenuOpen || state.renderingMenuOpen`;
- leave `.mobile-rail-button` as the mobile path to Reading/Related.

After the existing `.reading-doc-identity` block, the remaining bar markup must be exactly:

```js
${renderReaderPreferences()}
<button class="mobile-rail-button icon-button" data-action="toggle-mobile-rail" type="button" aria-label="${mobileRailLabel}" title="${mobileRailLabel}" aria-expanded="${state.mobileRailOpen ? "true" : "false"}" aria-controls="reading-rail">
  ${renderRailToggleIcon()}
</button>
<div class="reading-progress" aria-hidden="true">
  <span id="reading-progress-fill"></span>
</div>
```

- [ ] **Step 5: Add a bounded rail scroll area and hidden feedback overlay**

Wrap the two existing `rail-section` elements, unchanged and in their current order, in one `<div class="rail-scroll">`. Add `has-drop-error` to the `<aside>` class expression when `state.dropError` is truthy. Append this exact feedback element after `.rail-scroll`:

```js
<div class="rail-drop-feedback" role="status" aria-live="polite">
  <span>${escapeHtml(state.dropError ?? "Drop to open")}</span>
</div>
```

Add `let dropFeedbackTimer = 0;` beside the existing UI timers.

- [ ] **Step 6: Retarget delegated drag handling to the visible rail**

Replace zone resolution/update with:

```js
function dropRailForTarget(target) {
  const rail = target instanceof Element ? target.closest(".reading-rail") : null;
  if (!rail) {
    return null;
  }
  const rect = rail.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && getComputedStyle(rail).pointerEvents !== "none" ? rail : null;
}

function updateRailDropFeedback(rail, { active = false, error = null } = {}) {
  rail.classList.toggle("is-drop-active", active);
  rail.classList.toggle("has-drop-error", Boolean(error));
  const feedback = rail.querySelector(".rail-drop-feedback span");
  if (feedback) {
    feedback.textContent = error ?? "Drop to open";
  }
}

function clearDropFeedback() {
  window.clearTimeout(dropFeedbackTimer);
  dropFeedbackTimer = 0;
  state.dropError = null;
  const rail = document.querySelector(".reading-rail");
  if (rail) {
    updateRailDropFeedback(rail);
  }
}
```

`handleFileDragEnter()` and `handleFileDragOver()` call `clearDropFeedback()` and activate the resolved rail. `handleFileDragLeave()` clears only when `event.relatedTarget` is not contained by the same rail. `handleFileDrop()` always prevents default for Files, opens only when `dropRailForTarget(event.target)` succeeds, and increments `state.dropRun` before calling `openDroppedFiles()`.

Implement two-second errors exactly:

```js
function showDropError(message) {
  window.clearTimeout(dropFeedbackTimer);
  state.dropError = message;
  const rail = document.querySelector(".reading-rail");
  if (rail) {
    updateRailDropFeedback(rail, { error: message });
  }
  dropFeedbackTimer = window.setTimeout(() => {
    if (state.dropError === message) {
      clearDropFeedback();
    }
  }, 2000);
}
```

- [ ] **Step 7: Replace switcher CSS with the rail overlay**

Make the rail own scrolling and the overlay own only the list region:

```css
.reading-rail {
  position: sticky;
  top: 0;
  height: 100vh;
  max-height: 100vh;
  overflow: hidden;
  border-right: 1px solid var(--line);
  background: var(--paper);
}

.rail-scroll {
  height: calc(100vh - var(--bar-height));
  overflow: auto;
  padding-bottom: 2rem;
}

.rail-drop-feedback {
  position: absolute;
  inset: var(--bar-height) 0 0;
  z-index: 3;
  display: grid;
  place-items: center;
  border: 1px dashed transparent;
  background: color-mix(in oklch, var(--paper) 94%, transparent);
  color: var(--muted);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

.reading-rail.is-drop-active .rail-drop-feedback,
.reading-rail.has-drop-error .rail-drop-feedback {
  opacity: 1;
  visibility: visible;
}

.reading-rail.is-drop-active .rail-drop-feedback {
  border-color: var(--accent);
  background: color-mix(in oklch, var(--paper) 86%, var(--accent-weak));
  color: var(--ink);
}

.reading-rail.has-drop-error .rail-drop-feedback {
  border-color: var(--danger);
  color: var(--danger);
}
```

Delete `.open-docs-button`, `.open-docs-count-badge`, `.document-switcher`, `.switcher-*`, `.drop-open-zone`, and `.doc-option*` rules, including mobile overrides. Change the reading bar desktop grid to `minmax(0, var(--reader-max)) auto` and keep the mobile rail trigger positioned without a third Documents column.

In the `max-width: 680px` rules, set the ordinary mobile rail to `overflow: hidden; padding: 0`, set its `.rail-scroll` to `height: auto; overflow: visible; padding-bottom: 0.5rem`, and set the Zen drawer's `.rail-scroll` to `height: calc(100vh - 2.6rem); overflow: auto`. Use `inset: 2.6rem 0 0` for the feedback overlay in that breakpoint. Change the mobile reading-bar grid to `1fr auto` so the retained `.mobile-rail-button` occupies column 2.

- [ ] **Step 8: Run focused and full browser verification**

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: PASS, including desktop, empty workspace, Zen visible/hidden rail, mobile drawer, dark/light theme, temporary-document lifecycle, latest-drop-wins, and outside-drop prevention.

- [ ] **Step 9: Commit the interaction change**

```bash
git add public/app.js public/styles.css scripts/verify.js
git commit -m "feat: move drag to open into reading rail"
```

---

### Task 2: Align product documentation and OpenSpec artifacts

**Files:**
- Modify: `README.md:20-27`
- Modify: `openspec/changes/add-drag-to-open/proposal.md`
- Modify: `openspec/changes/add-drag-to-open/design.md`
- Modify: `openspec/changes/add-drag-to-open/specs/drag-to-open/spec.md`
- Create: `openspec/changes/add-drag-to-open/specs/mermaid-focused-reading/spec.md`
- Create: `openspec/changes/add-drag-to-open/specs/tsx-source-document-reading/spec.md`
- Modify: `openspec/changes/add-drag-to-open/tasks.md`

**Interfaces:**
- Consumes: approved design `docs/superpowers/specs/2026-07-28-reading-rail-drag-to-open-design.md` and the verified selectors/behavior from Task 1.
- Produces: a strict-valid OpenSpec change whose capability deltas match the implemented single-surface navigation model.

- [ ] **Step 1: Update the product demo wording**

Replace:

```markdown
- Switch to `architecture.md` from the document switcher.
```

with:

```markdown
- Switch to `architecture.md` from the left Reading rail.
- Drag one Markdown or TSX file from Finder onto the visible Reading rail to open it for this page session.
```

- [ ] **Step 2: Rewrite the drag-to-open proposal and design placement decision**

The proposal must state:

- the Reading rail is the single document surface;
- the top-right Documents entry, popover, and complete catalog are removed;
- the drop affordance is invisible at rest and appears only on the visible rail;
- `mermaid-focused-reading` and `tsx-source-document-reading` are modified capabilities.

The design must retain the transient Map, unified loader, persistence filtering, generation token, same-name behavior, and outside-drop prevention from the existing artifact while replacing every switcher-specific placement/error statement with the approved rail-overlay behavior.

- [ ] **Step 3: Rewrite the drag-to-open delta spec**

Use these requirements and scenarios:

```markdown
## ADDED Requirements

### Requirement: Visible Reading rail is the drag-to-open target
The reader SHALL keep drag-to-open feedback hidden at rest and SHALL present `Drop to open` across the visible Reading rail when a supported filesystem transfer enters that rail.

#### Scenario: Reader is idle
- **WHEN** no filesystem transfer is over the Reading rail
- **THEN** the rail shows Reading and Related without a permanent drop row or button

#### Scenario: Supported file enters the visible rail
- **WHEN** one supported file is dragged over the visible Reading rail
- **THEN** the rail visibly indicates that dropping will open the file

#### Scenario: Rail is hidden
- **WHEN** the Reading rail is hidden in Zen or mobile layout
- **THEN** the hidden rail does not act as an invisible drop target

### Requirement: Duplicate Documents surface is removed
The reader SHALL use Reading and Related as its document navigation surface and SHALL NOT render the top-right Documents entry, Document switcher, or complete Documents catalog.
```

Retain and retarget the existing immediate-open, session-only, invalid-drop, latest-drop-wins, and outside-drop requirements from “response area” to “visible Reading rail”. Add the exact two-second error boundary.

- [ ] **Step 4: Add modified navigation capability deltas**

For `mermaid-focused-reading`, modify `Secondary document navigation` so selecting an entry from Reading or Related changes the current document without opening a parallel switcher.

For `tsx-source-document-reading`, modify `Source documents in reading workspace` so Markdown and TSX documents switch through the Reading rail, and TSX neighbors may still appear in Related.

- [ ] **Step 5: Refresh the task checklist**

Replace switcher-specific completed tasks with checked tasks covering:

```markdown
- [x] Remove the top-right Documents control, switcher state/markup/styles, and complete catalog.
- [x] Add failing browser acceptance for hidden-at-rest rail feedback, active rail drop, error timeout, hidden Zen/mobile rail, and outside-drop prevention.
- [x] Retarget drag handling and feedback to the visible Reading rail while preserving transient lifecycle and latest-drop-wins.
- [x] Update product documentation and modified navigation capability deltas.
- [x] Run complete non-browser/browser verification, strict OpenSpec validation, and a live executable smoke scenario.
```

- [ ] **Step 6: Validate the OpenSpec change strictly**

Run:

```bash
openspec validate add-drag-to-open --strict
```

Expected: PASS with the `drag-to-open`, `mermaid-focused-reading`, and `tsx-source-document-reading` deltas recognized.

- [ ] **Step 7: Commit documentation and specification alignment**

```bash
git add README.md openspec/changes/add-drag-to-open
git commit -m "docs: align drag to open with reading rail"
```

---

### Task 3: Verify the complete delivery and local executable

**Files:**
- Verify: `public/app.js`
- Verify: `public/styles.css`
- Verify: `scripts/verify.js`
- Verify: `README.md`
- Verify: `openspec/changes/add-drag-to-open/`

**Interfaces:**
- Consumes: Task 1 implementation and Task 2 OpenSpec/product documentation.
- Produces: fresh evidence that the linked `danmd` executable serves the implemented UI and the full verification suite passes.

- [ ] **Step 1: Run non-browser verification**

Run:

```bash
npm run verify
```

Expected: PASS.

- [ ] **Step 2: Run complete browser verification**

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: PASS with the rail drop screenshot written and no switcher selector remaining in the active UI contract.

- [ ] **Step 3: Revalidate OpenSpec and scan stale product references**

Run:

```bash
openspec validate add-drag-to-open --strict
rg -n "document switcher|Document switcher|open-docs-button|drop-open-zone" README.md openspec/changes/add-drag-to-open public/app.js public/styles.css scripts/verify.js
```

Expected: OpenSpec PASS. The reference scan returns no active product/test/code reference; historical rationale may remain only where explicitly describing the removed implementation.

- [ ] **Step 4: Refresh the linked executable and run a real fixture**

Run:

```bash
npm link
danmd examples/demo-workspace --no-open
danmd --status
```

Expected: the global executable resolves this checkout, the service reports healthy, and the current context is `examples/demo-workspace`.

- [ ] **Step 5: Inspect the served UI and browser console**

Open the reported loopback URL, verify the Reading rail is the only document surface, confirm no top-right Documents icon is present, drag a supported local fixture over the visible rail, and confirm the temporary overlay/open behavior. Inspect console errors and retain a screenshot of the active rail state.

- [ ] **Step 6: Commit only if verification required a scoped correction**

If verification required code or documentation fixes, rerun Steps 1-5 and commit only the explicit corrected paths:

```bash
git add public/app.js public/styles.css scripts/verify.js README.md openspec/changes/add-drag-to-open
git commit -m "fix: close reading rail drag verification gaps"
```

If no correction was needed, do not create an empty commit.
