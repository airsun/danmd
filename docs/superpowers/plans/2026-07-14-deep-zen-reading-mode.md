# Deep Zen Reading Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Zen from a compact application shell into a latent-chrome, single-column reading surface while preserving every existing reading capability and lifecycle contract.

**Architecture:** Keep the existing SPA and its single `reading-bar` and `reading-rail` DOM trees. Replace `railExpanded` with a transient `idle | top | rail` exposure state, retain `railPinned` and `mobileRailOpen` as explicit exceptions, and drive both CSS overlays and accessibility attributes from one synchronization function. Extend the existing Playwright verification in `scripts/verify.js`; do not add a second test runner or runtime dependency.

**Tech Stack:** Node.js 20+, browser-native ES modules, HTML/CSS, Playwright through the existing `scripts/verify.js` harness, OpenSpec CLI.

## Global Constraints

- Standard reading mode, Markdown rendering, Related Docs discovery, CLI/service lifecycle, and Diagram/Table/Code Focus tools must not change.
- Persist only `readingPreference`; exposure, pointer state, pin state, drawer state, and collapse timers reset on reload.
- Desktop idle Zen is one document column. It shows no reading bar, rail background, brand, counts, document icons, or controls.
- Desktop idle Zen may show only a top progress line no taller than `2px` and a left signal no larger than `2px x 40px`.
- Desktop intent zones are exactly `16px`; the exposed top bar is at most `48px` high and the rail is at most `296px` wide.
- Unpinned top and rail exposure are mutually exclusive. A pinned rail is the sole coexistence exception.
- Revealing chrome must not change the active document's left position, width, or scroll position.
- Desktop reveal/hide motion is `160ms`; interaction collapse grace is `400ms`; reduced motion uses `0ms` transitions while preserving state semantics.
- Mobile uses a top target at least `44px` high, no hover or edge-swipe dependency, and a `2000ms` inactivity timeout after bar or drawer use.
- Mobile idle, bar, and drawer states must preserve native links, text selection, scrolling, and ordinary taps below the top target.
- Escape closes Focus, menus/switcher, drawer, exposed or pinned chrome, and only then exits Zen.
- Work in the current checkout unless the existing untracked source tree is first captured in a user-approved baseline commit. A worktree created from current `HEAD` contains only the committed OpenSpec artifacts.

## File Map

- `public/app.js`: owns persisted preference, transient exposure state, ambient intent markup, pointer/focus/touch transitions, Escape priority, drawer focus, timers, and lifecycle normalization.
- `public/styles.css`: owns the Standard layout, Deep Zen single-column layout, bounded ambient signals, fixed overlays, mobile drawer/bar presentation, and reduced-motion behavior.
- `scripts/verify.js`: owns all desktop/mobile browser state, geometry, accessibility, native-interaction, screenshot, and lifecycle evidence.
- `openspec/changes/add-zen-reading-mode/tasks.md`: records completion only after the corresponding tests and implementation are green.

## Spec Coverage

- Persistent Reader preference and `Z` guard: retain existing browser assertions; Task 1 replaces only transient rail assumptions.
- Document-only desktop idle and bounded ambient signals: Task 2.
- Independent top/left exposure, grace, cancellation, navigation, and non-reflow geometry: Tasks 1 and 2.
- Transient pin, pinned coexistence, pinned Escape, reload reset: Task 4.
- Mobile top target, compact bar, drawer paths, focus return, timeout, and native document interaction: Task 3.
- Rerender/breakpoint lifecycle, Focus continuity, accessibility state, and reduced motion: Task 4.
- Durable screenshots, full verification, strict validation, and requirement-by-requirement evidence audit: Task 5.

---

### Task 1: Replace Expanded-Rail State With One Zen Exposure Model

**Files:**
- Modify: `scripts/verify.js:413-564`
- Modify: `scripts/verify.js:1781-1854`
- Modify: `public/app.js:6-77`
- Modify: `public/app.js:255-456`
- Modify: `public/app.js:1454-1580`
- Modify: `public/app.js:1800-1834`
- Modify: `public/app.js:2829-2927`
- Modify: `public/styles.css:230-242`

**Interfaces:**
- Consumes: existing `readingPreference`, delegated `pointerover`/`pointerout`/`focusin`/`focusout`, `renderReadingBar()`, `renderReadingRail()`, `renderReaderOrEmpty()`.
- Produces: `state.zenChromeExposure`, `state.zenPointerSurface`, `state.mobileRailOpen`, `setZenChromeExposure()`, `resetZenChromeState()`, `syncZenChromePresentation()`, `zenSurfaceForElement()`.

- [ ] **Step 1: Replace the compact-rail assertions with failing exposure-state assertions**

In the desktop Zen block after `await assertReadingPreference(page, "zen")`, replace assertions that require brand/count/icon signals with this state-first sequence:

```js
const idleZen = await readZenChromeState(page);
assertEqual(idleZen.exposure, "idle", "desktop Zen starts with idle chrome exposure");
assertEqual(idleZen.rootRailPinned, "false", "desktop Zen starts unpinned");
assertEqual(idleZen.mobileRailOpen, "false", "desktop Zen starts without a mobile drawer state");

await page.dispatchEvent(".zen-top-intent", "pointerover");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
assertEqual((await readZenChromeState(page)).exposure, "top", "top intent exposes only top chrome state");

await page.dispatchEvent(".zen-left-intent", "pointerover");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
const leftIntentState = await readZenChromeState(page);
assertEqual(leftIntentState.exposure, "rail", "left intent replaces top exposure with rail exposure");
assertEqual(leftIntentState.topExposed, false, "unpinned rail exposure does not retain top chrome");

await page.evaluate(() => {
  const intent = document.querySelector(".zen-left-intent");
  const body = document.querySelector(".markdown-body");
  intent.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: body }));
});
await page.waitForTimeout(240);
assertEqual((await readZenChromeState(page)).exposure, "rail", "chrome remains exposed during the 400 ms grace period");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
```

Replace `readZenRailLayout()` with this helper and leave `readMobileZenRail()` in place until Task 3:

```js
async function readZenChromeState(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const bar = document.querySelector(".reading-bar");
    const rail = document.querySelector(".reading-rail");
    const topIntent = document.querySelector(".zen-top-intent");
    const leftIntent = document.querySelector(".zen-left-intent");
    return {
      exposure: root.dataset.zenChromeExposure ?? "",
      rootRailPinned: root.dataset.railPinned ?? "false",
      mobileRailOpen: root.dataset.mobileRailOpen ?? "false",
      topExposed: bar?.classList.contains("is-exposed") ?? false,
      railExposed: rail?.classList.contains("is-expanded") ?? false,
      topIntentExpanded: topIntent?.getAttribute("aria-expanded") ?? "false",
      leftIntentExpanded: leftIntent?.getAttribute("aria-expanded") ?? "false",
      pinPressed: document.querySelector(".rail-pin-button")?.getAttribute("aria-pressed") ?? "false"
    };
  });
}
```

- [ ] **Step 2: Run browser verification and confirm the state contract fails first**

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: FAIL because `.zen-top-intent` and `data-zen-chrome-exposure` do not exist in the compact-shell implementation.

- [ ] **Step 3: Add the transient state, ambient intent markup, and centralized synchronization**

At the top of `public/app.js`, replace the rail-only constants/state with:

```js
const ZEN_CHROME_COLLAPSE_DELAY_MS = 400;
const MOBILE_ZEN_CHROME_COLLAPSE_DELAY_MS = 2000;
const ZEN_CHROME_EXPOSURES = new Set(["idle", "top", "rail"]);

// Inside state
zenChromeExposure: "idle",
zenPointerSurface: null,
railPinned: false,
mobileRailOpen: false,

// Module timers
let zenChromeCollapseTimer = 0;
let mobileZenChromeCollapseTimer = 0;
```

Replace the four delegated rail listeners with:

```js
window.addEventListener("pointerover", handleZenPointerOver);
window.addEventListener("pointerout", handleZenPointerOut);
window.addEventListener("focusin", handleZenFocusIn);
window.addEventListener("focusout", handleZenFocusOut);
```

Render the intent controls immediately before `.reader-layout` in `renderEmpty()`, `renderEmptyWorkspace()`, and `renderReader()`:

```js
function renderZenAmbientControls() {
  const topExpanded = state.zenChromeExposure === "top";
  const railExpanded = state.zenChromeExposure === "rail" || state.railPinned;
  return `
    <button class="zen-top-intent" data-action="show-zen-top" data-zen-intent="top" type="button" aria-label="Show reading tools" aria-expanded="${topExpanded ? "true" : "false"}">
      <span class="zen-progress-track" aria-hidden="true"><span class="zen-progress-fill"></span></span>
    </button>
    <button class="zen-left-intent" data-action="show-zen-rail" data-zen-intent="rail" type="button" aria-label="Show Reading workspace" aria-expanded="${railExpanded ? "true" : "false"}">
      <span class="zen-left-signal" aria-hidden="true"></span>
    </button>
  `;
}
```

Use this shell ordering in `renderReader()`:

```js
app.innerHTML = `
  <div class="reader-shell">
    ${renderZenAmbientControls()}
    <div class="reader-layout">
      ${renderReadingRail()}
      <main class="reader" tabindex="-1">
        ${renderReadingBar({ progress: 0 })}
        ${renderLoadNotice()}
        ${content}
      </main>
    </div>
    ${renderRailBackdrop()}
    ${state.switcherOpen ? renderSwitcher() : ""}
  </div>
`;
syncZenChromePresentation();
```

Use the same order in `renderEmpty()` and `renderEmptyWorkspace()`, replacing `${content}` with their existing `.empty-state` element and retaining `renderLoadNotice()`.

Update `renderReadingBar()` and `renderReadingRail()` to derive presentation from the new state:

```js
function isZenRailExposed() {
  if (state.readingPreference !== "zen") {
    return false;
  }
  if (isMobileReadingViewport()) {
    return state.mobileRailOpen;
  }
  return state.railPinned || state.zenChromeExposure === "rail";
}

// In renderReadingBar()
const mobileRailLabel = state.mobileRailOpen ? "Close Reading rail" : "Open Reading rail";

// Mobile Reading button attributes
aria-label="${mobileRailLabel}"
title="${mobileRailLabel}"
aria-expanded="${state.mobileRailOpen ? "true" : "false"}"

// At the start of renderReadingRail()
const railExposed = isZenRailExposed();
const mobileClosed = state.readingPreference === "zen" && isMobileReadingViewport() && !state.mobileRailOpen;

// On the aside
class="reading-rail ${railExposed ? "is-expanded" : ""}"
data-rail-expanded="${railExposed ? "true" : "false"}"
```

Replace `setRailExpanded()`, `resetRailExposure()`, and `syncRailPresentation()` with:

```js
function normalizeZenChromeExposure(value) {
  return ZEN_CHROME_EXPOSURES.has(value) ? value : "idle";
}

function setZenChromeExposure(value) {
  state.zenChromeExposure = normalizeZenChromeExposure(value);
  syncZenChromePresentation();
}

function cancelZenChromeCollapse() {
  if (zenChromeCollapseTimer) {
    window.clearTimeout(zenChromeCollapseTimer);
    zenChromeCollapseTimer = 0;
  }
}

function cancelMobileZenChromeCollapse() {
  if (mobileZenChromeCollapseTimer) {
    window.clearTimeout(mobileZenChromeCollapseTimer);
    mobileZenChromeCollapseTimer = 0;
  }
}

function resetZenChromeState({ clearPin = true } = {}) {
  cancelZenChromeCollapse();
  cancelMobileZenChromeCollapse();
  state.zenChromeExposure = "idle";
  state.zenPointerSurface = null;
  state.mobileRailOpen = false;
  if (clearPin) {
    state.railPinned = false;
  }
  syncZenChromePresentation();
}

function syncZenChromePresentation() {
  const zen = state.readingPreference === "zen";
  const mobile = isMobileReadingViewport();
  const topExposed = zen && state.zenChromeExposure === "top";
  const railExposed = zen && (state.railPinned || state.zenChromeExposure === "rail" || (mobile && state.mobileRailOpen));
  const bar = document.querySelector(".reading-bar");
  const rail = document.querySelector(".reading-rail");

  bar?.classList.toggle("is-exposed", topExposed);
  rail?.classList.toggle("is-expanded", railExposed);

  if (bar) {
    bar.toggleAttribute("inert", zen && mobile && !topExposed);
  }
  if (rail) {
    const mobileClosed = zen && mobile && !state.mobileRailOpen;
    rail.toggleAttribute("inert", mobileClosed);
    rail.setAttribute("aria-hidden", mobileClosed ? "true" : "false");
    rail.dataset.railExpanded = railExposed ? "true" : "false";
  }

  document.documentElement.dataset.zenChromeExposure = state.zenChromeExposure;
  document.documentElement.dataset.railPinned = state.railPinned ? "true" : "false";
  document.documentElement.dataset.mobileRailOpen = state.mobileRailOpen ? "true" : "false";

  const topIntent = document.querySelector(".zen-top-intent");
  const leftIntent = document.querySelector(".zen-left-intent");
  topIntent?.setAttribute("aria-expanded", topExposed ? "true" : "false");
  leftIntent?.setAttribute("aria-expanded", railExposed ? "true" : "false");

  const pin = rail?.querySelector(".rail-pin-button");
  pin?.setAttribute("aria-pressed", state.railPinned ? "true" : "false");
  pin?.setAttribute("aria-label", state.railPinned ? "Unpin Reading rail" : "Pin Reading rail");
  pin?.setAttribute("title", state.railPinned ? "Unpin Reading rail" : "Pin Reading rail");

  const mobileToggle = document.querySelector(".mobile-rail-button");
  mobileToggle?.setAttribute("aria-expanded", state.mobileRailOpen ? "true" : "false");
  mobileToggle?.setAttribute("aria-label", state.mobileRailOpen ? "Close Reading rail" : "Open Reading rail");
  mobileToggle?.setAttribute("title", state.mobileRailOpen ? "Close Reading rail" : "Open Reading rail");
}
```

Keep the existing mobile drawer functional on the new state before Task 3 deepens its reveal behavior:

```js
function openMobileRail() {
  cancelZenChromeCollapse();
  state.railPinned = false;
  state.mobileRailOpen = true;
  state.zenChromeExposure = "top";
  syncZenChromePresentation();
  document.querySelector(".rail-drawer-close")?.focus({ preventScroll: true });
}

function closeMobileRail() {
  state.mobileRailOpen = false;
  state.zenChromeExposure = "top";
  syncZenChromePresentation();
  document.querySelector(".mobile-rail-button")?.focus({ preventScroll: true });
}
```

Add the pointer/focus state machine:

```js
function zenSurfaceForElement(element) {
  if (!(element instanceof Element)) {
    return null;
  }
  if (element.closest(".zen-top-intent, .reading-bar")) {
    return "top";
  }
  if (element.closest(".zen-left-intent, .reading-rail")) {
    return "rail";
  }
  return null;
}

function zenSurfaceHasFocus(surface) {
  const selector = surface === "top"
    ? ".zen-top-intent, .reading-bar"
    : ".zen-left-intent, .reading-rail";
  return [...document.querySelectorAll(selector)].some((element) => element.matches(":focus-within"));
}

function exposeZenSurface(surface) {
  if (state.readingPreference !== "zen" || isMobileReadingViewport()) {
    return;
  }
  cancelZenChromeCollapse();
  state.zenPointerSurface = surface;
  setZenChromeExposure(surface);
}

function handleZenPointerOver(event) {
  const surface = zenSurfaceForElement(event.target);
  if (surface) {
    exposeZenSurface(surface);
  }
}

function handleZenPointerOut(event) {
  if (state.readingPreference !== "zen" || isMobileReadingViewport()) {
    return;
  }
  const from = zenSurfaceForElement(event.target);
  const to = zenSurfaceForElement(event.relatedTarget);
  if (!from || from === to) {
    return;
  }
  state.zenPointerSurface = to;
  if (to) {
    exposeZenSurface(to);
    return;
  }
  scheduleZenChromeCollapse(from);
}

function handleZenFocusIn(event) {
  const surface = zenSurfaceForElement(event.target);
  if (surface && state.readingPreference === "zen") {
    cancelZenChromeCollapse();
    setZenChromeExposure(surface);
  }
}

function handleZenFocusOut(event) {
  const from = zenSurfaceForElement(event.target);
  const to = zenSurfaceForElement(event.relatedTarget);
  if (from && from !== to) {
    scheduleZenChromeCollapse(from);
  }
}

function scheduleZenChromeCollapse(surface) {
  cancelZenChromeCollapse();
  if (state.readingPreference !== "zen" || isMobileReadingViewport()) {
    return;
  }
  if (surface === "rail" && state.railPinned) {
    return;
  }
  zenChromeCollapseTimer = window.setTimeout(() => {
    zenChromeCollapseTimer = 0;
    if (state.zenPointerSurface || zenSurfaceHasFocus(surface)) {
      return;
    }
    if (state.zenChromeExposure === surface) {
      setZenChromeExposure("idle");
    }
  }, ZEN_CHROME_COLLAPSE_DELAY_MS);
}
```

Update click and Escape actions:

```js
if (action === "show-zen-top" && state.readingPreference === "zen") {
  setZenChromeExposure("top");
  return;
}
if (action === "show-zen-rail" && state.readingPreference === "zen") {
  setZenChromeExposure("rail");
  return;
}
if (action === "toggle-rail-pin" && state.readingPreference === "zen" && !isMobileReadingViewport()) {
  cancelZenChromeCollapse();
  state.railPinned = !state.railPinned;
  state.zenChromeExposure = state.railPinned ? "rail" : state.zenChromeExposure;
  syncZenChromePresentation();
  if (!state.railPinned) {
    scheduleZenChromeCollapse("rail");
  }
  return;
}
if (action === "toggle-mobile-rail" && state.readingPreference === "zen") {
  if (state.mobileRailOpen) {
    closeMobileRail();
  } else {
    openMobileRail();
  }
  return;
}
```

Before the final Zen-to-Standard Escape branch, insert:

```js
if (state.readingPreference === "zen" && state.mobileRailOpen && isMobileReadingViewport()) {
  closeMobileRail();
  event.preventDefault();
  return;
}
if (state.readingPreference === "zen" && state.railPinned) {
  state.zenPointerSurface = null;
  state.railPinned = false;
  setZenChromeExposure("idle");
  document.querySelector(".reader")?.focus({ preventScroll: true });
  event.preventDefault();
  return;
}
if (state.readingPreference === "zen" && state.zenChromeExposure !== "idle") {
  state.zenPointerSurface = null;
  setZenChromeExposure("idle");
  document.querySelector(".reader")?.focus({ preventScroll: true });
  event.preventDefault();
  return;
}
```

Update `applyReadingPreferenceAttribute()` and `setReadingPreference()`:

```js
function applyReadingPreferenceAttribute() {
  document.documentElement.dataset.readingPreference = state.readingPreference;
  document.documentElement.dataset.zenChromeExposure = state.zenChromeExposure;
  document.documentElement.dataset.railPinned = state.railPinned ? "true" : "false";
  document.documentElement.dataset.mobileRailOpen = state.mobileRailOpen ? "true" : "false";
}

// In setReadingPreference(), before assigning the new preference
resetZenChromeState();
```

Replace the remaining old rail-state call sites exactly:

```js
// In loadDocument()
resetZenChromeState();

// In watchReadingViewport()
mobileReadingQuery.addEventListener("change", resetZenChromeState);

// After rerendering a closed non-active Reading entry
scheduleZenChromeCollapse("rail");
```

Keep the new intent controls out of layout until Task 2 supplies their visual geometry:

```css
.zen-top-intent,
.zen-left-intent {
  display: none;
}
```

- [ ] **Step 4: Run syntax and browser verification until the state model passes**

Run:

```bash
node --check public/app.js
rg -n "railExpanded|resetRailExposure|syncRailPresentation|scheduleRailCollapse|setRailExpanded" public/app.js
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: syntax PASS; `rg` prints no matches; exposure-state assertions PASS. Visual Deep Zen assertions are added in Task 2.

- [ ] **Step 5: Commit the state model**

```bash
git add public/app.js public/styles.css scripts/verify.js
git commit -m "feat: add deep zen chrome exposure state"
```

---

### Task 2: Make Desktop Idle Zen Visually Latent And Non-Reflowing

**Files:**
- Modify: `scripts/verify.js:470-564`
- Modify: `scripts/verify.js:1781-1816`
- Modify: `public/styles.css:73-75`
- Modify: `public/styles.css:193-255`
- Modify: `public/styles.css:441-543`
- Modify: `public/styles.css:546-721`
- Modify: `public/app.js:330-355`
- Modify: `public/app.js:2667-2676`

**Interfaces:**
- Consumes: `data-reading-preference="zen"`, `data-zen-chrome-exposure`, `.is-exposed`, `.is-expanded`, `.zen-top-intent`, `.zen-left-intent` from Task 1.
- Produces: desktop single-column layout, bounded idle signals, 48 px top overlay, 296 px rail overlay, and `readZenChromeLayout()` geometry evidence.

- [ ] **Step 1: Add failing idle/overlay geometry and visibility assertions**

Extend the desktop Zen block with:

```js
const idleLayout = await readZenChromeLayout(page);
assert(idleLayout.singleColumn, `idle Zen uses one reader column (${idleLayout.gridTemplateColumns})`);
assert(!idleLayout.barVisible, "idle Zen hides the reading bar");
assert(!idleLayout.railVisible, "idle Zen hides the Reading rail");
assert(!idleLayout.brandVisible, "idle Zen hides danmd brand chrome");
assertEqual(idleLayout.visibleCountSignals, 0, "idle Zen hides Reading and Related counts");
assertEqual(idleLayout.visibleDocSignals, 0, "idle Zen hides document icons");
assert(idleLayout.progressVisible, "idle Zen keeps a progress hairline");
assert(idleLayout.progressHeight <= 2, `progress hairline is at most 2 px (${idleLayout.progressHeight})`);
assert(idleLayout.leftSignalVisible, "idle Zen keeps a left-edge signal");
assert(idleLayout.leftSignalWidth <= 2, `left signal is at most 2 px wide (${idleLayout.leftSignalWidth})`);
assert(idleLayout.leftSignalHeight <= 40, `left signal is at most 40 px tall (${idleLayout.leftSignalHeight})`);
await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-idle.png", fullPage: false });

const baselineBody = { left: idleLayout.bodyLeft, width: idleLayout.bodyWidth, scrollY: idleLayout.scrollY };

await page.hover(".zen-top-intent");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
const topLayout = await readZenChromeLayout(page);
assert(topLayout.barVisible, "top intent reveals the reading bar");
assert(topLayout.barHeight <= 48, `Deep Zen top bar is at most 48 px (${topLayout.barHeight})`);
assert(!topLayout.railVisible, "top intent does not reveal the rail");
assertEqual(topLayout.bodyLeft, baselineBody.left, "top overlay does not move document content");
assertEqual(topLayout.bodyWidth, baselineBody.width, "top overlay does not resize document content");
assertEqual(topLayout.scrollY, baselineBody.scrollY, "top overlay preserves document scroll");
await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-top.png", fullPage: false });

await page.hover(".zen-left-intent");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
const railLayout = await readZenChromeLayout(page);
assert(railLayout.railVisible, "left intent reveals the Reading rail");
assert(railLayout.railWidth <= 296, `Deep Zen rail is at most 296 px (${railLayout.railWidth})`);
assert(!railLayout.barVisible, "left intent hides unpinned top chrome");
assertEqual(railLayout.bodyLeft, baselineBody.left, "rail overlay does not move document content");
assertEqual(railLayout.bodyWidth, baselineBody.width, "rail overlay does not resize document content");
assertEqual(railLayout.scrollY, baselineBody.scrollY, "rail overlay preserves document scroll");
await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-rail.png", fullPage: false });
```

Add this helper beside `readZenChromeState()`:

```js
async function readZenChromeLayout(page) {
  return page.evaluate(() => {
    const visible = (element) => {
      if (!element) return false;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0
        && rect.height > 0
        && rect.right > 0
        && rect.bottom > 0
        && rect.left < window.innerWidth
        && rect.top < window.innerHeight
        && style.display !== "none"
        && style.visibility !== "hidden"
        && Number.parseFloat(style.opacity || "1") > 0;
    };
    const layout = document.querySelector(".reader-layout");
    const bar = document.querySelector(".reading-bar");
    const rail = document.querySelector(".reading-rail");
    const body = document.querySelector(".markdown-body");
    const progress = document.querySelector(".zen-progress-track");
    const leftSignal = document.querySelector(".zen-left-signal");
    const barRect = bar.getBoundingClientRect();
    const railRect = rail.getBoundingClientRect();
    const bodyRect = body.getBoundingClientRect();
    const progressRect = progress.getBoundingClientRect();
    const signalRect = leftSignal.getBoundingClientRect();
    const columns = getComputedStyle(layout).gridTemplateColumns;
    return {
      gridTemplateColumns: columns,
      singleColumn: columns.trim().split(/\s+/).length === 1,
      barVisible: visible(bar),
      railVisible: visible(rail),
      brandVisible: visible(document.querySelector(".rail-brand")),
      visibleCountSignals: [...document.querySelectorAll(".rail-count")].filter(visible).length,
      visibleDocSignals: [...document.querySelectorAll(".rail-doc-icon")].filter(visible).length,
      progressVisible: visible(progress),
      progressHeight: progressRect.height,
      leftSignalVisible: visible(leftSignal),
      leftSignalWidth: signalRect.width,
      leftSignalHeight: signalRect.height,
      barHeight: barRect.height,
      railWidth: railRect.width,
      bodyLeft: Math.round(bodyRect.left),
      bodyWidth: Math.round(bodyRect.width),
      scrollY: Math.round(window.scrollY)
    };
  });
}
```

- [ ] **Step 2: Run the browser suite and confirm old compact-shell CSS fails**

Run the full browser command from Task 1.

Expected: FAIL on visible bar/brand/counts or multi-column layout before CSS changes.

- [ ] **Step 3: Replace compact Zen rail/bar CSS with latent overlays**

Replace `--zen-rail-width` with these dimensions:

```css
:root {
  --zen-intent-size: 16px;
  --zen-bar-height: 48px;
  --zen-rail-max: 296px;
}
```

Add base ambient controls after `.reader-shell` and replace the existing desktop Zen block with:

```css
.reader-shell {
  position: relative;
}

.zen-top-intent,
.zen-left-intent {
  display: none;
}

:root[data-reading-preference="zen"] .reader-layout {
  grid-template-columns: minmax(0, 1fr);
}

:root[data-reading-preference="zen"] .reader {
  padding-top: 3.5rem;
}

:root[data-reading-preference="zen"] .zen-top-intent,
:root[data-reading-preference="zen"] .zen-left-intent {
  position: fixed;
  z-index: 25;
  display: block;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--accent);
  cursor: default;
}

:root[data-reading-preference="zen"] .zen-top-intent {
  inset: 0 0 auto;
  width: 100%;
  height: var(--zen-intent-size);
}

:root[data-reading-preference="zen"] .zen-progress-track {
  position: absolute;
  inset: 0 0 auto;
  display: block;
  width: 100%;
  height: 2px;
  overflow: hidden;
  background: color-mix(in oklch, var(--bar-line) 62%, transparent);
}

:root[data-reading-preference="zen"] .zen-progress-fill {
  display: block;
  width: var(--reading-progress, 0%);
  height: 100%;
  background: var(--accent);
  transition: width 120ms ease-out;
}

:root[data-reading-preference="zen"] .zen-left-intent {
  inset: 0 auto 0 0;
  width: var(--zen-intent-size);
  height: 100vh;
}

:root[data-reading-preference="zen"] .zen-left-signal {
  position: absolute;
  top: calc(50% - 20px);
  left: 0;
  width: 2px;
  height: 40px;
  background: var(--accent);
}

:root[data-reading-preference="zen"] .reading-bar {
  position: fixed;
  z-index: 40;
  inset: 0 0 auto;
  height: var(--zen-bar-height);
  min-height: var(--zen-bar-height);
  margin: 0;
  padding-block: 0;
  transform: translateY(calc(-100% - 2px));
  opacity: 0;
  pointer-events: none;
  transition: transform 160ms ease, opacity 160ms ease;
}

:root[data-reading-preference="zen"] .reading-bar.is-exposed {
  transform: translateY(0);
  opacity: 1;
  pointer-events: auto;
}

:root[data-reading-preference="zen"] .reading-bar .reading-progress {
  display: none;
}

:root[data-reading-preference="zen"] .reading-rail {
  position: fixed;
  z-index: 50;
  inset: 0 auto 0 0;
  width: min(var(--zen-rail-max), calc(100vw - 2rem));
  height: 100vh;
  max-height: 100vh;
  overflow: auto;
  border-right: 1px solid var(--line);
  background: var(--paper);
  transform: translateX(-100%);
  pointer-events: none;
  box-shadow: none;
  transition: transform 160ms ease, box-shadow 160ms ease;
}

:root[data-reading-preference="zen"] .reading-rail.is-expanded {
  width: min(var(--zen-rail-max), calc(100vw - 2rem));
  transform: translateX(0);
  pointer-events: auto;
  box-shadow: 12px 0 32px oklch(22% 0.02 240 / 12%);
}

:root[data-reading-preference="zen"] .reading-rail.is-expanded .rail-pin-button {
  display: grid;
}

:root[data-reading-preference="zen"] .rail-brand-mark {
  display: none;
}
```

Delete all Zen selectors that format the collapsed brand mark, count bubbles, icon-only rows, reduced-opacity persistent toolbar, or `--zen-rail-width` layout track.

Move the live progress custom property to `.reader-shell` so both Standard and ambient Zen progress stay current:

```js
// In renderReadingBar(), remove the local --reading-progress declaration.
<header class="reading-bar">

function updateReadingStatus() {
  const shell = document.querySelector(".reader-shell");
  if (!shell) {
    return;
  }
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progressValue = Math.round((window.scrollY / maxScroll) * 100);
  shell.style.setProperty("--reading-progress", `${progressValue}%`);
}
```

- [ ] **Step 4: Run browser verification and inspect desktop screenshots**

Run:

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Use `view_image` on:

```text
/tmp/danmd-deep-zen-desktop-idle.png
/tmp/danmd-deep-zen-desktop-top.png
/tmp/danmd-deep-zen-desktop-rail.png
```

Expected: idle contains only document, 2 px progress, and 2 x 40 px edge signal; top and rail appear independently; content geometry does not move; no overlap or clipped text.

- [ ] **Step 5: Commit desktop Deep Zen presentation**

```bash
git add public/app.js public/styles.css scripts/verify.js
git commit -m "feat: make desktop zen chrome latent"
```

---

### Task 3: Implement Mobile Top Reveal, Drawer Handoff, And Native Reading Behavior

**Files:**
- Modify: `scripts/verify.js:1151-1254`
- Modify: `scripts/verify.js:1818-1854`
- Modify: `public/app.js:1531-1579`
- Modify: `public/app.js:1621-1642`
- Modify: `public/styles.css:1817-1940`

**Interfaces:**
- Consumes: Task 1 exposure state and ambient controls, existing `.mobile-rail-button`, `.rail-drawer-close`, and `.rail-backdrop`.
- Produces: `openMobileZenBar()`, `scheduleMobileZenChromeCollapse()`, independent `mobileRailOpen`, 44 px top touch target, 2 second inactivity return to idle.

- [ ] **Step 1: Replace old always-visible mobile-bar expectations with failing Deep Zen assertions**

After entering Zen in the mobile context, use:

```js
const mobileIdle = await readMobileZenChrome(mobile);
assert(mobileIdle.pageFits, "mobile idle Zen fits the viewport");
assert(!mobileIdle.barVisible, "mobile idle Zen hides the reading bar");
assert(!mobileIdle.railVisible, "mobile idle Zen hides the drawer");
assert(mobileIdle.progressVisible, "mobile idle Zen keeps progress visible");
assert(mobileIdle.topTargetHeight >= 44, `mobile top reveal target is at least 44 px (${mobileIdle.topTargetHeight})`);
assert(!mobileIdle.leftSignalVisible, "mobile idle Zen omits the desktop left signal");
await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-idle.png", fullPage: false });

await mobile.click(".zen-top-intent");
await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
const mobileBar = await readMobileZenChrome(mobile);
assert(mobileBar.barVisible, "top target reveals the compact mobile bar");
assert(mobileBar.toggleVisible, "revealed mobile bar exposes the Reading trigger");
assert(!mobileBar.railVisible, "revealing the mobile bar does not open the drawer");
await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-bar.png", fullPage: false });

await mobile.click(".mobile-rail-button");
await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "true");
const mobileDrawer = await readMobileZenChrome(mobile);
assert(mobileDrawer.railVisible, "Reading trigger opens the mobile drawer");
assert(mobileDrawer.backdropVisible, "open mobile drawer exposes its backdrop");
assert(!mobileDrawer.railInert, "open mobile drawer is keyboard accessible");
assertEqual(mobileDrawer.railAriaHidden, "false", "open mobile drawer enters the accessibility tree");
assertEqual(mobileDrawer.activeElementClass, "rail-drawer-close", "drawer opening focuses the close control");
await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-drawer.png", fullPage: false });

await mobile.keyboard.press("Enter");
await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "false");
assertEqual((await readMobileZenChrome(mobile)).activeElementClass, "mobile-rail-button", "drawer close restores its Reading trigger");
await mobile.evaluate(() => document.activeElement?.blur());
await mobile.waitForTimeout(2100);
assertEqual((await readMobileZenChrome(mobile)).exposure, "idle", "mobile bar returns idle after 2 seconds without interaction");

await mobile.evaluate(() => {
  window.__danmdDocumentTapCount = 0;
  document.querySelector(".markdown-body p")?.addEventListener("click", () => {
    window.__danmdDocumentTapCount += 1;
  }, { once: true });
});
await mobile.click(".markdown-body p");
assertEqual(await mobile.evaluate(() => window.__danmdDocumentTapCount), 1, "top target does not intercept ordinary document taps");
await mobile.evaluate(() => {
  const link = document.createElement("a");
  link.id = "deep-zen-link-proof";
  link.href = "#deep-zen-link-proof-target";
  link.textContent = "Deep Zen link proof";
  document.querySelector(".markdown-body p")?.append(" ", link);
});
await mobile.click("#deep-zen-link-proof");
assertEqual(await mobile.evaluate(() => window.location.hash), "#deep-zen-link-proof-target", "mobile Deep Zen preserves native link activation");
await mobile.evaluate(() => document.querySelector("#deep-zen-link-proof")?.remove());
const selectedTextLength = await mobile.evaluate(() => {
  const paragraph = document.querySelector(".markdown-body p");
  const range = document.createRange();
  range.selectNodeContents(paragraph);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  return selection.toString().length;
});
assert(selectedTextLength > 0, "mobile Deep Zen preserves native text selection");
await mobile.evaluate(() => window.getSelection()?.removeAllRanges());
await mobile.evaluate(() => window.scrollTo(0, 220));
assert(await mobile.evaluate(() => window.scrollY > 0), "mobile document still scrolls in Deep Zen");
```

Replace `readMobileZenRail()` with:

```js
async function readMobileZenChrome(page) {
  return page.evaluate(() => {
    const visible = (element) => {
      if (!element) return false;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0
        && rect.height > 0
        && rect.right > 0
        && rect.bottom > 0
        && rect.left < window.innerWidth
        && rect.top < window.innerHeight
        && style.display !== "none"
        && style.visibility !== "hidden"
        && Number.parseFloat(style.opacity || "1") > 0;
    };
    const rail = document.querySelector(".reading-rail");
    const toggle = document.querySelector(".mobile-rail-button");
    const backdrop = document.querySelector(".rail-backdrop");
    const topTarget = document.querySelector(".zen-top-intent");
    const progress = document.querySelector(".zen-progress-track");
    return {
      exposure: document.documentElement.dataset.zenChromeExposure ?? "",
      pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
      barVisible: visible(document.querySelector(".reading-bar")),
      railVisible: visible(rail),
      toggleVisible: visible(toggle),
      backdropVisible: visible(backdrop),
      progressVisible: visible(progress),
      leftSignalVisible: visible(document.querySelector(".zen-left-signal")),
      topTargetHeight: topTarget?.getBoundingClientRect().height ?? 0,
      railInert: rail?.hasAttribute("inert") ?? false,
      railAriaHidden: rail?.getAttribute("aria-hidden") ?? "false",
      activeElementClass: document.activeElement?.classList?.[0] ?? ""
    };
  });
}
```

- [ ] **Step 2: Run the mobile browser assertions and confirm the old persistent bar fails**

Run the browser command from Task 1.

Expected: FAIL because mobile Zen still shows the reading bar and has no 44 px top reveal target behavior.

- [ ] **Step 3: Implement mobile exposure and timeout logic**

Replace the current mobile open/close helpers with:

```js
function openMobileZenBar() {
  if (state.readingPreference !== "zen" || !isMobileReadingViewport()) {
    return;
  }
  cancelMobileZenChromeCollapse();
  state.zenChromeExposure = "top";
  syncZenChromePresentation();
  scheduleMobileZenChromeCollapse();
}

function scheduleMobileZenChromeCollapse() {
  cancelMobileZenChromeCollapse();
  if (state.readingPreference !== "zen" || !isMobileReadingViewport() || state.mobileRailOpen) {
    return;
  }
  mobileZenChromeCollapseTimer = window.setTimeout(() => {
    mobileZenChromeCollapseTimer = 0;
    const bar = document.querySelector(".reading-bar");
    if (bar?.matches(":focus-within") || state.themeMenuOpen || state.renderingMenuOpen || state.switcherOpen) {
      scheduleMobileZenChromeCollapse();
      return;
    }
    setZenChromeExposure("idle");
  }, MOBILE_ZEN_CHROME_COLLAPSE_DELAY_MS);
}

function openMobileRail() {
  cancelMobileZenChromeCollapse();
  state.railPinned = false;
  state.mobileRailOpen = true;
  state.zenChromeExposure = "top";
  syncZenChromePresentation();
  document.querySelector(".rail-drawer-close")?.focus({ preventScroll: true });
}

function closeMobileRail() {
  state.mobileRailOpen = false;
  state.zenChromeExposure = "top";
  syncZenChromePresentation();
  document.querySelector(".mobile-rail-button")?.focus({ preventScroll: true });
  scheduleMobileZenChromeCollapse();
}
```

Extend the shared focus handlers so keyboard focus owns the mobile timeout:

```js
function handleZenFocusIn(event) {
  const surface = zenSurfaceForElement(event.target);
  if (!surface || state.readingPreference !== "zen") {
    return;
  }
  if (isMobileReadingViewport()) {
    if (surface === "top") {
      cancelMobileZenChromeCollapse();
      setZenChromeExposure("top");
    }
    return;
  }
  cancelZenChromeCollapse();
  setZenChromeExposure(surface);
}

function handleZenFocusOut(event) {
  const from = zenSurfaceForElement(event.target);
  const to = zenSurfaceForElement(event.relatedTarget);
  if (!from || from === to) {
    return;
  }
  if (isMobileReadingViewport()) {
    if (from === "top") {
      scheduleMobileZenChromeCollapse();
    }
    return;
  }
  scheduleZenChromeCollapse(from);
}
```

At the start of `loadDocument()`, insert `returnToMobileBar` before incrementing `state.loadRun`:

```js
async function loadDocument(filePath, options = {}) {
  const returnToMobileBar = state.readingPreference === "zen"
    && isMobileReadingViewport()
    && state.mobileRailOpen;
  const loadRun = ++state.loadRun;
  saveScrollPosition();
```

Then replace the existing exposure reset and render lines with:

```js
  resetZenChromeState();
  if (returnToMobileBar) {
    state.zenChromeExposure = "top";
    state.mobileRailOpen = false;
  }
  renderReader();
  if (returnToMobileBar) {
    scheduleMobileZenChromeCollapse();
    requestAnimationFrame(() => {
      document.querySelector(".mobile-rail-button")?.focus({ preventScroll: true });
    });
  }
```

Retain direct coverage for every drawer close path using the new root dataset:

```js
await mobile.click(".zen-top-intent");
await mobile.click(".mobile-rail-button");
await mobile.click(".rail-backdrop");
await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "false");

await mobile.click(".mobile-rail-button");
await mobile.keyboard.press("Escape");
await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "false");
await assertReadingPreference(mobile, "zen");

await mobile.click(".mobile-rail-button");
await mobile.click(".rail-related[data-doc-path='architecture.md']");
await waitForDocPath(mobile, "architecture.md");
assertEqual(await mobile.evaluate(() => document.documentElement.dataset.mobileRailOpen), "false", "document selection closes the mobile drawer");
```

Update click actions:

```js
if (action === "show-zen-top" && state.readingPreference === "zen") {
  if (isMobileReadingViewport()) {
    openMobileZenBar();
  } else {
    setZenChromeExposure("top");
  }
  return;
}
if (action === "toggle-mobile-rail" && state.readingPreference === "zen") {
  if (state.mobileRailOpen) {
    closeMobileRail();
  } else {
    openMobileRail();
  }
  return;
}
```

- [ ] **Step 4: Replace mobile Zen CSS with top reveal and existing drawer handoff**

Inside `@media (max-width: 680px)`, use:

```css
:root[data-reading-preference="zen"] .reader {
  padding-top: 3rem;
}

:root[data-reading-preference="zen"] .zen-top-intent {
  height: 44px;
}

:root[data-reading-preference="zen"] .zen-left-intent {
  display: none;
}

:root[data-reading-preference="zen"] .reading-bar {
  height: auto;
  min-height: var(--bar-height);
  max-width: 100vw;
  transform: translateY(calc(-100% - 2px));
}

:root[data-reading-preference="zen"] .reading-bar.is-exposed {
  transform: translateY(0);
}

:root[data-reading-preference="zen"] .reading-rail {
  width: min(var(--zen-rail-max), 86vw);
  transform: translateX(-100%);
}

:root[data-reading-preference="zen"] .reading-rail.is-expanded {
  width: min(var(--zen-rail-max), 86vw);
  transform: translateX(0);
}

:root[data-reading-preference="zen"] .reading-rail.is-expanded .rail-pin-button {
  display: none;
}

:root[data-reading-preference="zen"] .reading-rail.is-expanded .rail-drawer-close,
:root[data-reading-preference="zen"] .reading-bar.is-exposed .mobile-rail-button {
  display: grid;
}

:root[data-reading-preference="zen"][data-mobile-rail-open="true"] .rail-backdrop {
  position: fixed;
  inset: 0 0 0 min(var(--zen-rail-max), 86vw);
  z-index: 45;
  display: block;
  width: auto;
  height: 100%;
  border: 0;
  background: var(--backdrop);
  padding: 0;
}
```

Delete the mobile selector that exposes `.mobile-rail-button` whenever Zen is active; it must appear only inside `.reading-bar.is-exposed`.

- [ ] **Step 5: Run browser verification and inspect all mobile states**

Run the full browser command, then use `view_image` on:

```text
/tmp/danmd-deep-zen-mobile-idle.png
/tmp/danmd-deep-zen-mobile-bar.png
/tmp/danmd-deep-zen-mobile-drawer.png
```

Expected: no page-level overflow; idle has no toolbar; bar and drawer states are distinct; target does not cover body content below 44 px; drawer focus/return is correct.

- [ ] **Step 6: Commit mobile Deep Zen behavior**

```bash
git add public/app.js public/styles.css scripts/verify.js
git commit -m "feat: add mobile deep zen reveal flow"
```

---

### Task 4: Close Lifecycle, Keyboard, Focus, And Reduced-Motion Contracts

**Files:**
- Modify: `scripts/verify.js:470-564`
- Modify: `scripts/verify.js:727-760`
- Modify: `scripts/verify.js:805-888`
- Modify: `scripts/verify.js:983-1086`
- Modify: `public/app.js:74-108`
- Modify: `public/app.js:296-327`
- Modify: `public/app.js:1531-1541`
- Modify: `public/app.js:1800-1834`
- Modify: `public/app.js:1841-1918`
- Modify: `public/styles.css:1999-2004`

**Interfaces:**
- Consumes: all exposure/timer functions from Tasks 1 and 3, existing Focus entry/exit functions.
- Produces: `prepareZenForFocus()`, `focusReader()`, viewport reset handler, rerender timer cancellation, Escape pin behavior, reduced-motion proof.

- [ ] **Step 1: Add failing lifecycle and accessibility assertions**

Add these desktop checks after the rail overlay test:

```js
await page.focus(".zen-mode-button");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
assert((await readZenChromeLayout(page)).barVisible, "keyboard focus reveals top chrome before use");

await page.hover(".zen-left-intent");
await page.click(".rail-pin-button");
assertEqual((await readZenChromeState(page)).pinPressed, "true", "pin state is exposed accessibly");
await page.hover(".zen-top-intent");
const pinnedCoexistence = await readZenChromeLayout(page);
assert(pinnedCoexistence.barVisible && pinnedCoexistence.railVisible, "pinned rail is the sole top/rail coexistence exception");
await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-pinned.png", fullPage: false });
await page.keyboard.press("Escape");
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
const afterPinnedEscape = await readZenChromeState(page);
assertEqual(afterPinnedEscape.pinPressed, "false", "Escape unpins the rail before exiting Zen");
await assertReadingPreference(page, "zen");
assertEqual(await page.evaluate(() => document.activeElement?.classList.contains("reader")), true, "Escape returns focus to the reader");

await page.hover(".zen-left-intent");
await page.click(".rail-pin-button");
await page.click("[data-focus-diagram='diagram-0']");
await page.waitForSelector(".focus-layer");
await page.keyboard.press("Escape");
await page.waitForSelector(".focus-layer", { state: "detached" });
assertEqual((await readZenChromeState(page)).pinPressed, "true", "object Focus preserves an explicit rail pin");
await page.keyboard.press("Escape");

await page.hover(".zen-top-intent");
await page.setViewportSize({ width: 390, height: 760 });
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
const mobileAfterResize = await readZenChromeState(page);
assertEqual(mobileAfterResize.pinPressed, "false", "crossing the mobile breakpoint clears incompatible pin state");
assertEqual(mobileAfterResize.mobileRailOpen, "false", "crossing the breakpoint closes transient drawer state");
await page.setViewportSize({ width: 1440, height: 900 });

await openDocument(page, "README.md");
await waitForDocPath(page, "README.md");
await page.hover(".zen-left-intent");
await page.click(".rail-pin-button");
await page.reload({ waitUntil: "networkidle" });
await waitForDocPath(page, "README.md");
await assertReadingPreference(page, "zen");
const reloadedDeepZen = await readZenChromeState(page);
assertEqual(reloadedDeepZen.exposure, "idle", "reload restores Zen into idle exposure");
assertEqual(reloadedDeepZen.pinPressed, "false", "reload does not persist rail pinning");
assertEqual(reloadedDeepZen.mobileRailOpen, "false", "reload does not persist drawer state");

await page.hover(".zen-left-intent");
await page.hover(".markdown-body");
await page.waitForTimeout(120);
await page.hover(".zen-top-intent");
await page.click(".theme-menu-button");
await page.waitForTimeout(450);
assertEqual(await page.getAttribute(".theme-menu-button", "aria-expanded"), "true", "rerender cancels stale rail collapse without closing the active top menu");
assertEqual((await readZenChromeState(page)).exposure, "top", "stale rail timer cannot overwrite newer top exposure");
```

In the reduced-motion mobile context, add:

```js
const reducedMotionState = await mobile.evaluate(() => ({
  barDuration: getComputedStyle(document.querySelector(".reading-bar")).transitionDuration,
  railDuration: getComputedStyle(document.querySelector(".reading-rail")).transitionDuration,
  intentDuration: getComputedStyle(document.querySelector(".zen-progress-fill")).transitionDuration
}));
for (const duration of Object.values(reducedMotionState)) {
  assert(duration.split(",").every((value) => Number.parseFloat(value) === 0), `reduced motion removes Zen transitions (${duration})`);
}
```

- [ ] **Step 2: Run browser verification and confirm lifecycle gaps fail**

Expected failures before implementation: viewport change does not normalize all state, pinned Escape exits Zen directly, and Focus does not deliberately normalize unpinned exposure.

- [ ] **Step 3: Implement lifecycle normalization and Focus preparation**

Replace the viewport listener and add Focus preparation:

```js
function handleReadingViewportChange() {
  resetZenChromeState();
  renderReaderOrEmpty();
  restoreScrollSoon();
}

function watchReadingViewport() {
  if (!mobileReadingQuery || watchReadingViewport.initialized) {
    return;
  }
  mobileReadingQuery.addEventListener("change", handleReadingViewportChange);
  watchReadingViewport.initialized = true;
}

function prepareZenForFocus() {
  cancelZenChromeCollapse();
  cancelMobileZenChromeCollapse();
  state.mobileRailOpen = false;
  if (state.readingPreference === "zen" && !state.railPinned) {
    state.zenChromeExposure = "idle";
  }
  syncZenChromePresentation();
}

function focusReader() {
  document.querySelector(".reader")?.focus({ preventScroll: true });
}
```

Call `prepareZenForFocus()` immediately before assigning `state.focus` in `openDiagramFocus()`, `openTableFocus()`, and `openCodeFocus()`.

At the start of `renderEmpty()`, `renderEmptyWorkspace()`, and `renderReader()`, cancel both timers. After assigning `app.innerHTML`, call `syncZenChromePresentation()` so the new DOM receives current state. Do not reset exposure merely because theme/rendering/menu state rerenders the shell.

Use `focusReader()` in the Escape branches that close pinned or exposed chrome. Preserve the existing Focus/menu/drawer priority before those branches.

- [ ] **Step 4: Make reduced motion remove every Deep Zen transition**

Replace the old reduced-motion block with:

```css
@media (prefers-reduced-motion: reduce) {
  :root[data-reading-preference="zen"] .reading-bar,
  :root[data-reading-preference="zen"] .reading-rail,
  :root[data-reading-preference="zen"] .zen-progress-fill {
    transition-duration: 0ms;
  }
}
```

Do not remove the `400ms` state grace or `2000ms` mobile inactivity timer; reduced motion changes animation, not interaction semantics.

- [ ] **Step 5: Run browser verification until lifecycle and accessibility checks pass**

Run:

```bash
node --check public/app.js
node --check scripts/verify.js
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Expected: all syntax and browser checks PASS, including Focus round trips, pinned Escape, breakpoint reset, and reduced motion.

- [ ] **Step 6: Commit lifecycle completion**

```bash
git add public/app.js public/styles.css scripts/verify.js
git commit -m "fix: complete deep zen lifecycle contracts"
```

---

### Task 5: Final Visual Audit, OpenSpec Evidence, And Completion

**Files:**
- Modify: `scripts/verify.js:470-564`
- Modify: `scripts/verify.js:1151-1254`
- Modify: `openspec/changes/add-zen-reading-mode/tasks.md:21-41`

**Interfaces:**
- Consumes: completed runtime and browser helpers from Tasks 1-4.
- Produces: durable screenshot evidence, full suite evidence, strict OpenSpec validity, and `18/18` task completion.

- [ ] **Step 1: Add final screenshot absence and viewport-fit guards**

Before each Deep Zen screenshot, assert state explicitly so stale transitions cannot produce misleading images:

```js
await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
const finalDesktopIdle = await readZenChromeLayout(page);
assert(!finalDesktopIdle.barVisible && !finalDesktopIdle.railVisible, "desktop idle screenshot is captured only after chrome is latent");

await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
const finalMobileIdle = await readMobileZenChrome(mobile);
assert(finalMobileIdle.pageFits && !finalMobileIdle.barVisible && !finalMobileIdle.railVisible, "mobile idle screenshot is captured only after chrome is latent and fitted");
```

Keep screenshot paths stable:

```text
/tmp/danmd-deep-zen-desktop-idle.png
/tmp/danmd-deep-zen-desktop-top.png
/tmp/danmd-deep-zen-desktop-rail.png
/tmp/danmd-deep-zen-desktop-pinned.png
/tmp/danmd-deep-zen-mobile-idle.png
/tmp/danmd-deep-zen-mobile-bar.png
/tmp/danmd-deep-zen-mobile-drawer.png
```

- [ ] **Step 2: Run the complete verification matrix**

Run:

```bash
node --check public/app.js
node --check scripts/verify.js
npm run verify
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
openspec validate add-zen-reading-mode --strict
openspec instructions apply --change add-zen-reading-mode --json
```

Expected:

```text
Both node --check commands exit 0.
npm run verify exits 0.
Browser verification exits 0 with every scenario PASS.
OpenSpec strict validation reports Change 'add-zen-reading-mode' is valid.
Before checkbox updates, OpenSpec reports 8 complete and 10 remaining.
```

- [ ] **Step 3: Inspect every Deep Zen screenshot at original resolution**

Use `view_image` for all seven paths from Step 1. Reject and fix any frame where:

```text
Idle shows title bar, toolbar buttons, brand, counts, or document icons.
The progress line exceeds 2 px or left signal exceeds 2 x 40 px.
Top or rail exposure moves/resizes the document.
Top and rail appear together without an explicit pin.
Mobile text or controls overlap, clip, or overflow horizontally.
The drawer lacks a visible close path or obscures its backdrop boundary.
```

After any fix, rerun the complete browser command and reinspect affected screenshots.

- [ ] **Step 4: Mark the refined OpenSpec tasks complete only after evidence is green**

Change tasks `5.1` through `8.2` from `[ ]` to `[x]` in `openspec/changes/add-zen-reading-mode/tasks.md`. Then rerun:

```bash
openspec validate add-zen-reading-mode --strict
openspec instructions apply --change add-zen-reading-mode --json
```

Expected JSON progress:

```json
{
  "progress": {
    "total": 18,
    "complete": 18,
    "remaining": 0
  },
  "state": "all_done"
}
```

- [ ] **Step 5: Commit verified Deep Zen completion**

```bash
git add public/app.js public/styles.css scripts/verify.js openspec/changes/add-zen-reading-mode/tasks.md
git commit -m "feat: complete deep zen reading mode"
```

- [ ] **Step 6: Perform the completion audit**

Read each requirement and scenario in `openspec/changes/add-zen-reading-mode/specs/zen-reading-mode/spec.md`. For every scenario, record the exact assertion or screenshot that proves it. If any scenario has only indirect evidence, add a direct browser assertion and repeat Steps 2-5 before reporting completion.
