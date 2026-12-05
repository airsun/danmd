import mermaid from "/vendor/mermaid.esm.min.mjs";

const app = document.querySelector("#app");
const focusRoot = document.querySelector("#focus-root");
const CONTEXT_POLL_INTERVAL_MS = 800;
const ZEN_CHROME_COLLAPSE_DELAY_MS = 400;
const MOBILE_ZEN_CHROME_COLLAPSE_DELAY_MS = 2000;
const ZEN_CHROME_EXPOSURES = new Set(["idle", "top", "rail"]);
const APP_TITLE = "danmd";
const READABLE_MIN_SCALE = 0.9;
const THEME_PREFERENCES = new Set(["system", "light", "dark"]);
const RENDERING_PREFERENCES = new Set(["standard", "deluxe"]);
const READING_PREFERENCES = new Set(["standard", "zen"]);
const DROPPED_MARKDOWN_EXTENSIONS = new Set([".md", ".markdown", ".mdown", ".mkd"]);
const ENHANCEMENT_STATES = new Set(["idle", "planning", "enhancing", "partial", "complete", "failed"]);
const CODE_LANGUAGES = [
  ["bash", "/vendor/highlight/es/languages/bash.min.js", ["sh", "shell", "zsh"]],
  ["css", "/vendor/highlight/es/languages/css.min.js", []],
  ["diff", "/vendor/highlight/es/languages/diff.min.js", ["patch"]],
  ["javascript", "/vendor/highlight/es/languages/javascript.min.js", ["js", "jsx", "mjs", "cjs"]],
  ["json", "/vendor/highlight/es/languages/json.min.js", ["jsonc"]],
  ["markdown", "/vendor/highlight/es/languages/markdown.min.js", ["md"]],
  ["typescript", "/vendor/highlight/es/languages/typescript.min.js", ["ts", "tsx"]],
  ["xml", "/vendor/highlight/es/languages/xml.min.js", ["html", "svg"]],
  ["yaml", "/vendor/highlight/es/languages/yaml.min.js", ["yml"]]
];
const CODE_LANGUAGE_ALIASES = new Map();
const systemThemeQuery = window.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
const mobileReadingQuery = window.matchMedia?.("(max-width: 680px)") ?? null;

const state = {
  context: null,
  contextSignature: "",
  contextPollTimer: 0,
  files: [],
  transientDocuments: new Map(),
  transientDocumentCounter: 0,
  activePath: null,
  document: null,
  diagrams: new Map(),
  tables: new Map(),
  codes: new Map(),
  readingList: [],
  historyEntries: [],
  historyStatus: null,
  historySyncRun: 0,
  historyRecordQueue: Promise.resolve(),
  historyOpenRun: 0,
  historyOpenStatus: null,
  historyOpenPending: false,
  historyOpeningPath: null,
  themeMenuOpen: false,
  renderingMenuOpen: false,
  storageKey: "danmd:v1",
  themePreference: "system",
  renderingPreference: "standard",
  readingPreference: "standard",
  zenChromeExposure: "idle",
  zenPointerSurface: null,
  railPinned: false,
  mobileRailOpen: false,
  mobileDrawerSessionGeneration: 0,
  resolvedTheme: "light",
  renderRun: 0,
  loadRun: 0,
  enhancementState: "idle",
  enhancementRun: 0,
  enhancementPlan: [],
  enhancementCache: new Map(),
  savedScrollBeforeFocus: 0,
  focus: null,
  loadError: null,
  dropError: null,
  dropRun: 0,
  scrollFrame: 0
};
let copyFeedbackTimer = 0;
let sourceCopyFeedbackTimer = 0;
let zenChromeCollapseTimer = 0;
let mobileZenChromeCollapseTimer = 0;
let dropFeedbackTimer = 0;
const inlineCodeCopyTimers = new Map();
let hljs = null;

setupCodeLanguageAliases();
configureMermaidTheme(state.resolvedTheme);

window.addEventListener("DOMContentLoaded", boot);
window.addEventListener("scroll", scheduleReadingStatusUpdate, { passive: true });
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("click", handleClick);
window.addEventListener("pointerover", handleZenPointerOver);
window.addEventListener("pointerout", handleZenPointerOut);
window.addEventListener("focusin", handleZenFocusIn);
window.addEventListener("focusout", handleZenFocusOut);
window.addEventListener("message", handleMessage);
window.addEventListener("dragenter", handleFileDragEnter);
window.addEventListener("dragover", handleFileDragOver);
window.addEventListener("dragleave", handleFileDragLeave);
window.addEventListener("drop", handleFileDrop);

async function boot() {
  try {
    const [context, filesPayload] = await Promise.all([
      fetchJson("/api/context"),
      fetchJson("/api/files")
    ]);

    state.context = context;
    state.contextSignature = contextSignature(context);
    state.files = filesPayload.files;
    const lexicalStorageKey = `danmd:v1:${context.root}`;
    const canonicalStorageKey = `danmd:v1:${context.canonicalRoot ?? context.root}`;
    state.storageKey = migrateContextStorage(lexicalStorageKey, canonicalStorageKey);
    const stored = loadStoredState();
    restoreMaterializedFiles(stored.materializedFiles);
    loadHistory();
    state.themePreference = normalizeThemePreference(stored.themePreference);
    state.renderingPreference = normalizeRenderingPreference(stored.renderingPreference);
    state.readingPreference = normalizeReadingPreference(stored.readingPreference);
    state.resolvedTheme = resolveTheme(state.themePreference);
    applyThemeAttributes();
    applyReadingPreferenceAttribute();
    configureMermaidTheme(state.resolvedTheme);
    watchSystemTheme();
    watchReadingViewport();
    await loadCodeHighlighter();
    startContextWatcher();
    app.classList.remove("boot");

    const defaultPath = pickInitialPath(stored);
    state.readingList = normalizeReadingList(stored.readingList ?? stored.openDocs ?? [], defaultPath);

    if (!defaultPath) {
      renderEmpty();
      return;
    }

    await loadDocument(defaultPath, { restoreScroll: true });
  } catch (error) {
    document.title = `Error · ${APP_TITLE}`;
    app.innerHTML = `<main class="reader"><div class="empty-state">${escapeHtml(error.message)}</div></main>`;
  }
}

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

async function openHistoryEntry(button) {
  if (state.historyOpenPending) {
    return;
  }

  state.historyOpenStatus = null;
  state.historyStatus = null;
  const contextPath = button.dataset.historyContextPath;
  if (contextPath) {
    const result = await loadDocument(contextPath, {
      restoreScroll: true,
      suppressLoadErrorStatus: 404
    });
    if (result?.error?.status !== 404) {
      return;
    }
  }

  await openHistoryOnServer(button);
}

async function openHistoryOnServer(button) {
  const historyPath = button.dataset.historyPath;
  const openRun = ++state.historyOpenRun;
  state.historyOpenPending = true;
  state.historyOpeningPath = historyPath;
  state.loadRun += 1;
  state.dropRun += 1;
  clearDropFeedback();
  refreshHistorySection();
  syncHistoryTransitionControls();
  try {
    await postJson("/api/history/open", { path: historyPath });
    if (openRun === state.historyOpenRun) {
      window.location.reload();
    }
  } catch (error) {
    if (openRun !== state.historyOpenRun) {
      return;
    }
    if (error.payload?.historyPruned) {
      state.historySyncRun += 1;
    }
    if (error.payload?.entries) {
      state.historyEntries = error.payload.entries;
    }
    state.loadError = null;
    state.historyOpenStatus = error.message;
    state.historyOpenPending = false;
    state.historyOpeningPath = null;
    refreshHistorySection();
    syncHistoryTransitionControls();
    focusHistoryEntry(historyPath);
  }
}

function queueHistoryRecord(readReceipt) {
  state.historyRecordQueue = state.historyRecordQueue
    .catch(() => {})
    .then(() => recordHistoryWithRetry(readReceipt));
}

async function recordHistoryWithRetry(readReceipt) {
  const syncRun = ++state.historySyncRun;
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const payload = await postJson("/api/history/record", { receipt: readReceipt });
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

function pickInitialPath(stored) {
  const paths = new Set(state.files.map((file) => file.path));
  if (state.context.mode === "file" && state.context.defaultDocument && paths.has(state.context.defaultDocument)) {
    return state.context.defaultDocument;
  }
  if (stored.activePath && paths.has(stored.activePath)) {
    return stored.activePath;
  }
  if (state.context.defaultDocument && paths.has(state.context.defaultDocument)) {
    return state.context.defaultDocument;
  }
  return state.files[0]?.path ?? null;
}

function startContextWatcher() {
  if (state.contextPollTimer) {
    window.clearInterval(state.contextPollTimer);
  }

  state.contextPollTimer = window.setInterval(refreshWhenContextChanges, CONTEXT_POLL_INTERVAL_MS);
  window.addEventListener("focus", refreshWhenContextChanges);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshWhenContextChanges();
    }
  });
}

async function refreshWhenContextChanges() {
  if (!state.contextSignature) {
    return;
  }

  try {
    const context = await fetchJson("/api/context");
    if (contextSignature(context) !== state.contextSignature) {
      window.location.reload();
    }
  } catch {
    // The background service can briefly restart while a new document is being opened.
  }
}

function contextSignature(context) {
  return [
    context.mode,
    context.root,
    context.canonicalRoot,
    context.targetPath,
    context.defaultDocument
  ].join("\u0000");
}

function normalizeReadingList(readingList, activePath) {
  const paths = new Set(state.files.map((file) => file.path));
  const docs = [];
  for (const filePath of readingList) {
    if (paths.has(filePath) && !docs.includes(filePath)) {
      docs.push(filePath);
    }
  }
  if (activePath && paths.has(activePath)) {
    const existingIndex = docs.indexOf(activePath);
    if (existingIndex !== -1) {
      docs.splice(existingIndex, 1);
    }
    docs.unshift(activePath);
  }
  return docs.slice(0, 12);
}

async function loadDocument(filePath, options = {}) {
  if (state.historyOpenPending) {
    return { ok: false, blocked: true };
  }
  const mobileDrawerSession = state.readingPreference === "zen"
    && isMobileReadingViewport()
    && state.mobileRailOpen
    ? state.mobileDrawerSessionGeneration
    : null;
  const loadRun = ++state.loadRun;
  saveScrollPosition();

  let documentPayload;
  try {
    documentPayload = state.transientDocuments.get(filePath)
      ?? await fetchJson(`/api/file?path=${encodeURIComponent(filePath)}`);
  } catch (error) {
    if (loadRun !== state.loadRun) {
      return { ok: false, superseded: true };
    }
    handleDocumentLoadFailure(filePath, error, {
      showLoadError: options.suppressLoadErrorStatus !== error.status
    });
    return { ok: false, error };
  }

  if (loadRun !== state.loadRun) {
    return { ok: false, superseded: true };
  }

  const restoreMobileBar = mobileDrawerSession !== null
    && mobileDrawerSession === state.mobileDrawerSessionGeneration
    && state.readingPreference === "zen"
    && isMobileReadingViewport()
    && state.mobileRailOpen;
  const transient = isTransientDocument(filePath);
  if (!transient) {
    materializePersistentFile(filePath, documentPayload);
  }
  state.activePath = filePath;
  state.document = documentPayload;
  state.readingList = normalizeReadingList(state.readingList, filePath);
  resetZenChromeState();
  if (restoreMobileBar) {
    state.zenChromeExposure = "top";
    state.mobileRailOpen = false;
  }
  state.themeMenuOpen = false;
  state.renderingMenuOpen = false;
  state.loadError = null;
  cancelEnhancementWork("idle");
  persistState();
  renderReader();
  if (!transient) {
    queueHistoryRecord(documentPayload.readReceipt);
  }
  if (restoreMobileBar) {
    scheduleMobileZenChromeCollapse();
    requestAnimationFrame(() => {
      document.querySelector(".mobile-rail-button")?.focus({ preventScroll: true });
    });
  }

  const stored = loadStoredState();
  const scrollY = options.restoreScroll ? stored.scrollPositions?.[filePath] ?? 0 : 0;
  requestAnimationFrame(() => {
    window.scrollTo(0, scrollY);
    updateReadingStatus();
  });
  return { ok: true, document: documentPayload };
}

function handleDocumentLoadFailure(filePath, error, { showLoadError = true } = {}) {
  if (error.status === 404) {
    state.readingList = state.readingList.filter((entry) => entry !== filePath);
    state.files = state.files.filter((file) => file.path !== filePath);
    if (state.activePath === filePath) {
      state.activePath = null;
      state.document = null;
    }
  }

  state.themeMenuOpen = false;
  state.renderingMenuOpen = false;
  state.loadError = showLoadError ? `Could not open ${filePath}: ${error.message}` : null;
  persistState();
  renderReaderOrEmpty();
  restoreScrollSoon();
}

function renderEmpty() {
  cancelZenChromeCollapse();
  cancelMobileZenChromeCollapse();
  cancelEnhancementWork("idle");
  updateBrowserTitle();
  app.innerHTML = `
    <div class="reader-shell">
      ${renderZenAmbientControls()}
      <div class="reader-layout">
        ${renderReadingRail()}
        <main class="reader">
          ${renderReadingBar()}
          ${renderLoadNotice()}
          <div class="empty-state">No readable documents found.</div>
        </main>
      </div>
      ${renderRailBackdrop()}
    </div>
  `;
  syncZenChromePresentation();
  resumeMobileZenChromeCollapseAfterRender();
}

function renderEmptyWorkspace() {
  cancelZenChromeCollapse();
  cancelMobileZenChromeCollapse();
  cancelEnhancementWork("idle");
  updateBrowserTitle();
  app.innerHTML = `
    <div class="reader-shell">
      ${renderZenAmbientControls()}
      <div class="reader-layout">
        ${renderReadingRail()}
        <main class="reader">
          ${renderReadingBar()}
          ${renderLoadNotice()}
          <div class="empty-state">No document in Reading.</div>
        </main>
      </div>
      ${renderRailBackdrop()}
    </div>
  `;
  syncZenChromePresentation();
  resumeMobileZenChromeCollapseAfterRender();
}

function renderReader() {
  cancelZenChromeCollapse();
  cancelMobileZenChromeCollapse();
  const kind = state.document?.kind ?? "markdown";
  const content = kind === "source"
    ? renderSourceDocument(state.document)
    : `<article id="markdown-body" class="markdown-body">${renderMarkdown(state.document.content)}</article>`;
  updateBrowserTitle();

  app.innerHTML = `
    <div class="reader-shell">
      ${renderZenAmbientControls()}
      <div class="reader-layout">
        ${renderReadingRail()}
        <main class="reader" tabindex="-1">
          ${renderReadingBar()}
          ${renderLoadNotice()}
          ${content}
        </main>
      </div>
      ${renderRailBackdrop()}
    </div>
  `;
  syncZenChromePresentation();
  resumeMobileZenChromeCollapseAfterRender();

  if (kind === "source") {
    state.diagrams = new Map();
    state.tables = new Map();
    state.codes = new Map();
    cancelEnhancementWork("idle");
  } else {
    renderDiagrams();
    scheduleDeluxeEnhancement();
  }
}

function renderReadingBar() {
  const hasActiveDocument = Boolean(state.activePath && state.document);
  const title = hasActiveDocument ? state.document.title ?? displayName(state.activePath) ?? "Untitled document" : "No active document";
  const path = hasActiveDocument ? state.activePath : "";
  const identityTitle = path || title;
  const mobileRailLabel = state.mobileRailOpen ? "Close Reading rail" : "Open Reading rail";

  return `
    <header class="reading-bar">
      <div class="reading-doc-identity ${hasActiveDocument ? "" : "is-empty"}" title="${escapeAttr(identityTitle)}">
        <span class="reading-doc-name">${escapeHtml(title)}</span>
        ${path ? `<span class="reading-doc-path">${escapeHtml(path)}</span>` : ""}
      </div>
      ${renderReaderPreferences()}
      <button class="mobile-rail-button icon-button" data-action="toggle-mobile-rail" type="button" aria-label="${mobileRailLabel}" title="${mobileRailLabel}" aria-expanded="${state.mobileRailOpen ? "true" : "false"}" aria-controls="reading-rail">
        ${renderRailToggleIcon()}
      </button>
      <div class="reading-progress" aria-hidden="true">
        <span id="reading-progress-fill"></span>
      </div>
    </header>
  `;
}

function renderZenAmbientControls() {
  const topExpanded = state.zenChromeExposure === "top";
  const railExposed = state.zenChromeExposure === "rail" || state.railPinned;
  return `
    <button class="zen-top-intent" data-action="show-zen-top" data-zen-intent="top" type="button" aria-label="Show reading tools" aria-expanded="${topExpanded ? "true" : "false"}">
      <span class="zen-progress-track" aria-hidden="true"><span class="zen-progress-fill"></span></span>
    </button>
    <button class="zen-left-intent" data-action="show-zen-rail" data-zen-intent="rail" type="button" aria-label="Show Reading workspace" aria-expanded="${railExposed ? "true" : "false"}">
      <span class="zen-left-signal" aria-hidden="true"></span>
    </button>
  `;
}

function renderLoadNotice() {
  if (!state.loadError) {
    return "";
  }

  return `<div class="reader-notice" role="status">${escapeHtml(state.loadError)}</div>`;
}

function renderRailBackdrop() {
  return `<button class="rail-backdrop" data-action="close-mobile-rail" type="button" aria-label="Close Reading rail" tabindex="-1"></button>`;
}

function renderReaderPreferences() {
  return `
    <div class="reader-preferences" aria-label="Reader preferences">
      <button
        class="reader-pref-button zen-mode-button"
        data-action="toggle-zen-mode"
        type="button"
        aria-label="${escapeAttr(zenControlLabel())}"
        title="${escapeAttr(`${zenControlLabel()} (Z)`)}"
        aria-pressed="${state.readingPreference === "zen" ? "true" : "false"}"
      >
        ${renderZenModeIcon()}
      </button>
      <div class="reader-menu rendering-menu">
        <button
          class="reader-pref-button rendering-menu-button"
          data-action="toggle-rendering-menu"
          type="button"
          aria-haspopup="true"
          aria-expanded="${state.renderingMenuOpen ? "true" : "false"}"
          aria-label="${escapeAttr(renderingControlLabel())}"
          title="${escapeAttr(renderingControlLabel())}"
        >
          ${renderRenderingModeIcon()}
          <span class="reader-pref-label visually-hidden" data-rendering-mode-label>${escapeHtml(renderingPreferenceLabel(state.renderingPreference))}</span>
          <span class="reader-pref-status visually-hidden" data-enhancement-status>${escapeHtml(enhancementStatusLabel())}</span>
          <span class="reader-pref-state-dot" data-enhancement-state-indicator aria-hidden="true"></span>
        </button>
        ${state.renderingMenuOpen ? renderRenderingOptions() : ""}
      </div>
      <div class="reader-menu theme-menu">
        <button
          class="reader-pref-button theme-menu-button"
          data-action="toggle-theme-menu"
          type="button"
          aria-haspopup="true"
          aria-expanded="${state.themeMenuOpen ? "true" : "false"}"
          aria-label="${escapeAttr(themeControlLabel())}"
          title="${escapeAttr(themeControlLabel())}"
        >
          ${renderThemePreferenceIcon()}
          <span class="reader-pref-label visually-hidden" data-theme-preference-label>${escapeHtml(themePreferenceLabel(state.themePreference))}</span>
        </button>
        ${state.themeMenuOpen ? renderThemeOptions() : ""}
      </div>
    </div>
  `;
}

function renderReadingRail() {
  const readingFiles = currentReadingFiles();
  const relatedDocs = relatedDocumentSuggestions();
  const railExposed = isZenRailExposed();
  const mobileClosed = state.readingPreference === "zen" && isMobileReadingViewport() && !state.mobileRailOpen;

  return `
    <aside id="reading-rail" class="reading-rail ${railExposed ? "is-expanded" : ""} ${state.dropError ? "has-drop-error" : ""}" aria-label="Reading workspace" aria-hidden="${mobileClosed ? "true" : "false"}" ${mobileClosed ? "inert" : ""} data-rail-expanded="${railExposed ? "true" : "false"}">
      <div class="rail-brand">
        <span class="rail-brand-full">danmd</span>
        <span class="rail-brand-mark" aria-hidden="true">d</span>
        <button class="rail-pin-button" data-action="toggle-rail-pin" type="button" aria-label="${state.railPinned ? "Unpin Reading rail" : "Pin Reading rail"}" aria-pressed="${state.railPinned ? "true" : "false"}" title="${state.railPinned ? "Unpin Reading rail" : "Pin Reading rail"}">
          ${renderPinIcon()}
        </button>
        <button class="rail-drawer-close" data-action="close-mobile-rail" type="button" aria-label="Close Reading rail" title="Close Reading rail">
          ${renderCloseIcon("rail-drawer-close-icon")}
        </button>
      </div>
      <div class="rail-scroll">
        <section class="rail-section">
          <div class="rail-heading">
            <span class="rail-heading-label">Reading</span>
            <span class="rail-count">${readingFiles.length}</span>
          </div>
          <div class="rail-list">
            ${readingFiles.length ? readingFiles.map(renderReadingEntry).join("") : `<div class="rail-empty">No active documents</div>`}
          </div>
        </section>
        <section class="rail-section">
          <div class="rail-heading">
            <span class="rail-heading-label">Related</span>
            <span class="rail-count">${relatedDocs.length}</span>
          </div>
          <div class="rail-list">
            ${relatedDocs.length ? relatedDocs.map(renderRelatedEntry).join("") : `<div class="rail-empty">No suggestions</div>`}
          </div>
        </section>
        ${renderHistorySection()}
      </div>
      <div class="rail-drop-feedback" role="status" aria-live="polite">
        <span>${escapeHtml(state.dropError ?? "Drop to open")}</span>
      </div>
    </aside>
  `;
}

function isZenRailExposed() {
  if (state.readingPreference !== "zen") {
    return false;
  }
  if (isMobileReadingViewport()) {
    return state.mobileRailOpen;
  }
  return state.railPinned || state.zenChromeExposure === "rail";
}

function currentReadingFiles() {
  return state.readingList
    .map((filePath) => state.files.find((file) => file.path === filePath))
    .filter(Boolean);
}

function renderReadingEntry(file) {
  const isCurrent = file.path === state.activePath;
  const displayPath = file.temporary ? "Temporary" : file.path;
  return `
    <div class="rail-doc ${isCurrent ? "is-current" : ""}">
      <button class="rail-doc-main" data-doc-path="${escapeAttr(file.path)}" type="button" title="${escapeAttr(displayPath)}"${state.historyOpenPending ? " disabled" : ""}>
        <span class="rail-doc-icon">${renderRailFileIcon()}</span>
        <span class="rail-doc-text">
          <span class="rail-doc-name">${escapeHtml(file.name)}</span>
          <span class="rail-doc-path">${escapeHtml(displayPath)}</span>
        </span>
      </button>
      <button class="rail-doc-close" data-close-reading-doc="${escapeAttr(file.path)}" type="button" aria-label="${escapeAttr(`Close ${file.name}`)}"${state.historyOpenPending ? " disabled" : ""}>${renderCloseIcon("rail-close-icon")}</button>
    </div>
  `;
}

function renderRelatedEntry(file) {
  return `
    <button class="rail-related" data-doc-path="${escapeAttr(file.path)}" type="button" title="${escapeAttr(file.path)}"${state.historyOpenPending ? " disabled" : ""}>
      <span class="rail-doc-icon">${renderRailFileIcon()}</span>
      <span class="rail-doc-text">
        <span class="rail-doc-name">${escapeHtml(file.name)}</span>
        <span class="rail-doc-path">${escapeHtml(file.path)}</span>
      </span>
    </button>
  `;
}

function renderHistoryEntry(entry) {
  const isCurrent = entry.contextPath && entry.contextPath === state.activePath;
  const isOpening = state.historyOpenPending && entry.path === state.historyOpeningPath;
  return `
    <button class="rail-history ${isCurrent ? "is-current" : ""}" data-history-path="${escapeAttr(entry.path)}" data-history-context-path="${escapeAttr(entry.contextPath ?? "")}" type="button" title="${escapeAttr(entry.path)}"${state.historyOpenPending ? " disabled" : ""}${isOpening ? ' aria-busy="true"' : ""}>
      <span class="rail-doc-icon">${renderRailFileIcon()}</span>
      <span class="rail-doc-text">
        <span class="rail-doc-name">${escapeHtml(entry.name)}</span>
        <span class="rail-history-meta">
          <span class="rail-doc-path">${escapeHtml(entry.parentLabel ?? entry.parentPath)}</span>
          <time class="rail-history-time" datetime="${escapeAttr(entry.openedAt)}">${escapeHtml(formatHistoryTime(entry.openedAt))}</time>
        </span>
      </span>
    </button>
  `;
}

function renderHistorySection() {
  const entries = state.historyEntries;
  const status = state.historyOpenStatus ?? state.historyStatus;
  return `
    <section class="rail-section" data-rail-section="history">
      <div class="rail-heading">
        <span class="rail-heading-label">History</span>
        <span class="rail-count">${entries.length}</span>
      </div>
      ${status ? `<div class="rail-history-status" role="status">${escapeHtml(status)}</div>` : ""}
      <div class="rail-list">
        ${entries.length ? entries.map(renderHistoryEntry).join("") : status ? "" : `<div class="rail-empty">No recent documents</div>`}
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

function syncHistoryTransitionControls() {
  for (const button of document.querySelectorAll(
    ".rail-doc-main[data-doc-path], .rail-doc-close[data-close-reading-doc], .rail-related[data-doc-path], .rail-history[data-history-path]"
  )) {
    button.disabled = state.historyOpenPending;
  }
  const rail = document.querySelector(".reading-rail");
  if (state.historyOpenPending) {
    rail?.setAttribute("aria-disabled", "true");
  } else {
    rail?.removeAttribute("aria-disabled");
  }
}

function focusHistoryEntry(historyPath) {
  const button = [...document.querySelectorAll(".rail-history[data-history-path]")]
    .find((entry) => entry.dataset.historyPath === historyPath);
  button?.focus({ preventScroll: true });
}

function relatedDocumentSuggestions() {
  if (!state.activePath) {
    return [];
  }

  const readingSet = new Set(state.readingList);
  const suggestions = [];

  const add = (file) => {
    if (!file || file.path === state.activePath || readingSet.has(file.path) || suggestions.some((item) => item.path === file.path)) {
      return;
    }
    suggestions.push(file);
  };

  for (const file of openspecCompanionFiles()) {
    add(file);
  }
  for (const file of vibeRunCompanionFiles()) {
    add(file);
  }
  for (const file of sameDirectoryMarkdownFiles()) {
    add(file);
  }

  return suggestions.slice(0, 8);
}

function sameDirectoryMarkdownFiles() {
  const activeDir = dirname(state.activePath);
  return state.files
    .filter((file) => file.dir === activeDir)
    .sort((left, right) => left.path.localeCompare(right.path));
}

function openspecCompanionFiles() {
  const prefix = openspecChangePrefix();
  if (prefix === null) {
    return [];
  }

  const order = new Map([
    ["proposal.md", 1],
    ["spec.md", 2],
    ["design.md", 3],
    ["tasks.md", 4]
  ]);

  return state.files
    .filter((file) => {
      const relativePath = relativePathWithinPrefix(file.path, prefix);
      return relativePath === "proposal.md"
        || relativePath === "design.md"
        || relativePath === "tasks.md"
        || /(^|\/)spec\.md$/.test(relativePath ?? "");
    })
    .sort((left, right) => (order.get(left.name) ?? 20) - (order.get(right.name) ?? 20) || left.path.localeCompare(right.path));
}

function vibeRunCompanionFiles() {
  const prefix = vibeRunPrefix();
  if (prefix === null) {
    return [];
  }

  const order = new Map([
    ["task-brief.md", 1],
    ["spec.md", 2],
    ["design.md", 3],
    ["implementation-plan.md", 4],
    ["implementation-report.md", 5],
    ["review-report.md", 6],
    ["test-plan.md", 7],
    ["test-report.md", 8],
    ["verification-report.md", 9],
    ["delivery-summary.md", 10],
    ["raw-learning.md", 11]
  ]);

  return state.files
    .filter((file) => {
      const relativePath = relativePathWithinPrefix(file.path, prefix);
      return prefix ? order.has(relativePath) : order.has(file.name);
    })
    .sort((left, right) => order.get(left.name) - order.get(right.name));
}

function openspecChangePrefix() {
  return contextRelativeCompanionPrefix("openspec/changes/");
}

function vibeRunPrefix() {
  return contextRelativeCompanionPrefix(".vibe/runs/");
}

function contextRelativeCompanionPrefix(marker) {
  const activePath = normalizePathFragment(state.activePath);
  const directPrefix = companionPrefixFromPath(activePath, marker);
  if (directPrefix !== null) {
    return directPrefix;
  }

  const root = normalizePathFragment(state.context?.root).replace(/\/+$/, "");
  if (!root || !activePath) {
    return null;
  }

  const absolutePrefix = companionPrefixFromPath(`${root}/${activePath}`, marker);
  if (absolutePrefix === null) {
    return null;
  }

  if (absolutePrefix === root) {
    return "";
  }

  if (absolutePrefix.startsWith(`${root}/`)) {
    return absolutePrefix.slice(root.length + 1);
  }

  return null;
}

function companionPrefixFromPath(value, marker) {
  const normalized = normalizePathFragment(value);
  const markerIndex = normalized.indexOf(marker);
  if (markerIndex === -1) {
    return null;
  }

  const itemName = normalized.slice(markerIndex + marker.length).split("/").filter(Boolean)[0];
  if (!itemName) {
    return null;
  }

  return normalized.slice(0, markerIndex + marker.length + itemName.length);
}

function relativePathWithinPrefix(filePath, prefix) {
  const normalizedPath = normalizePathFragment(filePath);
  if (!prefix) {
    return normalizedPath;
  }

  return normalizedPath.startsWith(`${prefix}/`) ? normalizedPath.slice(prefix.length + 1) : null;
}

function normalizePathFragment(value) {
  return String(value ?? "").replaceAll("\\", "/").replace(/\/+/g, "/");
}

function renderThemeOptions() {
  const options = [
    ["system", "System"],
    ["light", "Light"],
    ["dark", "Dark"]
  ];

  return `
    <div class="theme-options" role="radiogroup" aria-label="Theme preference">
      ${options.map(([value, label]) => `
        <button
          class="theme-option ${state.themePreference === value ? "is-current" : ""}"
          data-theme-preference="${value}"
          type="button"
          role="radio"
          aria-checked="${state.themePreference === value ? "true" : "false"}"
        >
          <span>${label}</span>
          ${state.themePreference === value ? `<span class="theme-option-current">Current</span>` : ""}
        </button>
      `).join("")}
    </div>
  `;
}

function renderRenderingOptions() {
  const options = [
    ["standard", "Standard"],
    ["deluxe", "Deluxe"]
  ];

  return `
    <div class="rendering-options" role="radiogroup" aria-label="Rendering mode">
      ${options.map(([value, label]) => `
        <button
          class="rendering-option ${state.renderingPreference === value ? "is-current" : ""}"
          data-rendering-preference="${value}"
          type="button"
          role="radio"
          aria-checked="${state.renderingPreference === value ? "true" : "false"}"
        >
          <span class="rendering-option-label">${label}</span>
          ${state.renderingPreference === value ? `<span class="theme-option-current">Current</span>` : ""}
        </button>
      `).join("")}
    </div>
  `;
}

function renderZenModeIcon() {
  return `
    <svg class="reader-pref-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="M3 3.2h3.2M3 3.2v3.2M13 3.2H9.8M13 3.2v3.2M3 12.8h3.2M3 12.8V9.6M13 12.8H9.8M13 12.8V9.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="8" cy="8" r="1.35" fill="currentColor"/>
    </svg>
  `;
}

function renderPinIcon() {
  return `
    <svg class="rail-pin-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="m5.1 2.5 5.8 0-.8 3 1.8 1.8v1.2H8.7v4.8L8 14l-.7-.7V8.5H4.1V7.3l1.8-1.8-.8-3Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
    </svg>
  `;
}

function renderRailToggleIcon() {
  return `
    <svg class="reader-pref-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <rect x="2.3" y="2.5" width="11.4" height="11" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.25"/>
      <path d="M6 2.8v10.4M3.8 5h.8M3.8 7.8h.8M3.8 10.6h.8" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/>
    </svg>
  `;
}

function renderRenderingModeIcon() {
  if (state.renderingPreference === "deluxe") {
    return `
      <svg class="reader-pref-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
        <path d="M8 1.8 9.2 5 12.4 6.2 9.2 7.4 8 10.6 6.8 7.4 3.6 6.2 6.8 5 8 1.8Z" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>
        <path d="M3.2 9.3 3.8 11 5.5 11.6 3.8 12.2 3.2 13.9 2.6 12.2 0.9 11.6 2.6 11 3.2 9.3Z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M12.7 10 13.2 11.4 14.6 11.9 13.2 12.4 12.7 13.8 12.2 12.4 10.8 11.9 12.2 11.4 12.7 10Z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
      </svg>
    `;
  }

  return `
    <svg class="reader-pref-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="M3 11a5.4 5.4 0 1 1 10 0" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
      <path d="M8 8.4 11 5.4" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
      <path d="M4.2 11h7.6" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
    </svg>
  `;
}

function renderThemePreferenceIcon() {
  if (state.themePreference === "light") {
    return `
      <svg class="reader-pref-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
        <circle cx="8" cy="8" r="2.7" fill="none" stroke="currentColor" stroke-width="1.35"/>
        <path d="M8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
      </svg>
    `;
  }
  if (state.themePreference === "dark") {
    return `
      <svg class="reader-pref-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
        <path d="M11.8 10.8A5.2 5.2 0 0 1 5.2 4.2a5.3 5.3 0 1 0 6.6 6.6Z" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>
      </svg>
    `;
  }

  return `
    <svg class="reader-pref-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <rect x="2.4" y="3" width="11.2" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.25"/>
      <path d="M6.2 13h3.6M8 11v2" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/>
      <path d="M4.2 5.1h7.6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>
    </svg>
  `;
}

function renderRailFileIcon() {
  return `
    <svg aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="M4 2.5h5.1L12 5.4v8.1H4Z" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>
      <path d="M9.1 2.7v2.8h2.7" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

function renderMinusIcon() {
  return `
    <svg class="focus-tool-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="M4 8h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `;
}

function renderPlusIcon() {
  return `
    <svg class="focus-tool-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="M8 4v8M4 8h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `;
}

function renderCloseIcon(className) {
  return `
    <svg class="${escapeAttr(className)}" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    </svg>
  `;
}

function renderFocusEntryIcon() {
  return `
    <svg class="focus-entry-icon" aria-hidden="true" viewBox="0 0 16 16" focusable="false">
      <path d="M6 3H3v3M10 3h3v3M3 10v3h3M13 10v3h-3" fill="none" stroke="currentColor" stroke-width="1.4"/>
    </svg>
  `;
}

function renderMarkdown(content) {
  const markdown = window.markdownit({
    html: false,
    linkify: true,
    typographer: true
  });
  const lines = content.split(/\r?\n/);
  let diagramIndex = 0;
  let tableIndex = 0;
  let codeIndex = 0;
  const tableStack = [];
  state.diagrams = new Map();
  state.tables = new Map();
  state.codes = new Map();

  markdown.renderer.rules.fence = (tokens, index, options, env, self) => {
    const token = tokens[index];
    const language = token.info.trim().split(/\s+/)[0].toLowerCase();
    if (language === "mermaid") {
      const diagramId = `diagram-${diagramIndex}`;
      diagramIndex += 1;
      state.diagrams.set(diagramId, {
        id: diagramId,
        source: token.content,
        svg: "",
        error: null
      });

      return `
        <figure class="mermaid-figure" id="figure-${diagramId}" data-diagram-id="${diagramId}" tabindex="0">
          <div class="mermaid-canvas" data-mermaid-canvas="${diagramId}">Rendering diagram...</div>
          <button class="figure-focus" data-focus-diagram="${diagramId}" type="button" aria-label="Open Diagram Focus" title="Open Diagram Focus">${renderFocusEntryIcon()}</button>
        </figure>
      `;
    }

    const codeId = `code-${codeIndex}`;
    codeIndex += 1;
    const code = createCodeBlock(codeId, token.info, token.content);
    state.codes.set(codeId, {
      ...code,
      documentPath: state.activePath
    });

    return renderCodeFigure(code);
  };

  markdown.renderer.rules.table_open = (tokens, index, options, env, self) => {
    const token = tokens[index];
    const tableId = `table-${tableIndex}`;
    tableIndex += 1;
    tableStack.push(tableId);

    const [startLine, endLine] = Array.isArray(token.map) ? token.map : [];
    const source = Number.isInteger(startLine) && Number.isInteger(endLine)
      ? lines.slice(startLine, endLine).join("\n")
      : "";

    state.tables.set(tableId, {
      id: tableId,
      source,
      html: "",
      documentPath: state.activePath
    });

    token.attrSet("data-table-render", tableId);
    token.attrJoin("class", "markdown-table");

    return `
      <figure class="table-figure" id="figure-${tableId}" data-table-id="${tableId}" tabindex="0">
        <div class="table-scroll">
          ${self.renderToken(tokens, index, options)}
    `;
  };

  markdown.renderer.rules.table_close = (tokens, index, options, env, self) => {
    const tableId = tableStack.pop();
    return `
          ${self.renderToken(tokens, index, options)}
        </div>
        <button class="figure-focus table-figure-focus" data-focus-table="${escapeAttr(tableId)}" type="button" aria-label="Open Table Focus" title="Open Table Focus">${renderFocusEntryIcon()}</button>
      </figure>
    `;
  };

  return markdown.render(content);
}

function setupCodeLanguageAliases() {
  for (const [name, , aliases] of CODE_LANGUAGES) {
    CODE_LANGUAGE_ALIASES.set(name, name);
    for (const alias of aliases) {
      CODE_LANGUAGE_ALIASES.set(alias, name);
    }
  }
}

async function loadCodeHighlighter() {
  if (hljs) {
    return;
  }

  try {
    const [{ default: highlighter }, ...languageModules] = await Promise.all([
      import("/vendor/highlight/es/core.min.js"),
      ...CODE_LANGUAGES.map(([, assetPath]) => import(assetPath))
    ]);
    hljs = highlighter;
    CODE_LANGUAGES.forEach(([name], index) => {
      hljs.registerLanguage(name, languageModules[index].default);
    });
  } catch {
    hljs = null;
  }
}

function createCodeBlock(id, info, source) {
  const language = resolveCodeLanguage(info);
  const highlighted = highlightCode(source, language.language);

  return {
    id,
    source,
    language: language.language,
    rawLanguage: language.raw,
    languageLabel: language.label,
    supported: language.supported && highlighted.supported,
    highlightedHtml: highlighted.html,
    copyStatus: ""
  };
}

function resolveCodeLanguage(info) {
  const raw = info.trim().split(/\s+/)[0].toLowerCase();
  if (!raw) {
    return {
      raw,
      language: "plaintext",
      label: "plain text",
      supported: false
    };
  }

  const normalized = CODE_LANGUAGE_ALIASES.get(raw) ?? raw;
  const supported = Boolean(hljs?.getLanguage(normalized));

  return {
    raw,
    language: supported ? normalized : "plaintext",
    label: raw,
    supported
  };
}

function highlightCode(source, language) {
  if (!language || language === "plaintext" || !hljs?.getLanguage(language)) {
    return {
      html: escapeHtml(source),
      supported: false
    };
  }

  try {
    return {
      html: hljs.highlight(source, { language, ignoreIllegals: true }).value,
      supported: true
    };
  } catch {
    return {
      html: escapeHtml(source),
      supported: false
    };
  }
}

function renderCodeFigure(code) {
  const languageClass = code.supported ? ` language-${escapeAttr(code.language)}` : "";

  return `
    <figure class="code-figure" id="figure-${code.id}" data-code-id="${code.id}" tabindex="0">
      <figcaption class="code-figure-top">
        <span class="code-language">${escapeHtml(code.languageLabel)}</span>
        <span class="code-copy-feedback" data-code-copy-feedback="${escapeAttr(code.id)}" aria-live="polite"></span>
        <button class="code-copy" data-copy-code="${escapeAttr(code.id)}" type="button" aria-label="Copy code">[copy]</button>
        <button class="code-focus" data-focus-code="${escapeAttr(code.id)}" type="button" aria-label="Open Code Focus">[focus]</button>
      </figcaption>
      <div class="code-scroll">
        <pre class="code-pre"><code class="hljs${languageClass}">${code.highlightedHtml}</code></pre>
      </div>
    </figure>
  `;
}

function renderSourceDocument(document) {
  if (document.language === "tsx") {
    return renderTsxDocument(document);
  }

  const source = document.content ?? "";
  const language = resolveCodeLanguage(document.language ?? "tsx");
  const lines = splitCodeLines(source);
  const coordinateWidth = Math.max(3, String(lines.length).length);
  const rows = lines.map((line, index) => {
    const highlighted = highlightCode(line, language.language);
    const lineHtml = language.supported && highlighted.supported ? highlighted.html : escapeHtml(line);
    const coordinate = String(index + 1).padStart(coordinateWidth, "0");
    return `
      <span class="source-line">
        <span class="source-line-number" aria-hidden="true">${coordinate}</span>
        <span class="source-line-content">${lineHtml}</span>
      </span>
    `;
  }).join("");

  return `
    <article
      id="source-document"
      class="source-document"
      data-document-kind="source"
      data-source-language="${escapeAttr(document.language ?? language.raw)}"
      style="--source-coordinate-width: ${coordinateWidth + 2}ch"
    >
      <header class="source-document-top">
        <span class="source-language">${escapeHtml(document.language ?? language.label)}</span>
        <span class="source-line-count">${lines.length} lines</span>
        <span class="source-copy-feedback" data-source-copy-feedback aria-live="polite"></span>
        <button class="source-copy" data-copy-source type="button" aria-label="Copy source">[copy]</button>
      </header>
      <div class="source-scroll">
        <pre class="source-pre"><code class="source-code hljs language-${escapeAttr(language.language)}">${rows}</code></pre>
      </div>
    </article>
  `;
}

function renderTsxDocument(document) {
  const srcdoc = buildTsxPreviewSrcdoc(document.content ?? "", document.title ?? displayName(document.path));
  return `
    <article
      id="markdown-body"
      class="markdown-body tsx-document"
      data-document-kind="source"
      data-source-language="tsx"
    >
      <iframe
        class="tsx-document-frame"
        title="${escapeAttr(`Rendered TSX document for ${document.title ?? displayName(document.path)}`)}"
        sandbox="allow-scripts"
        srcdoc="${escapeAttr(srcdoc)}"
      ></iframe>
    </article>
  `;
}

function buildTsxPreviewSrcdoc(source, title) {
  const origin = window.location.origin;
  const sourceLiteral = safeScriptJson(source);
  const titleLiteral = safeScriptJson(title);

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    :root { color-scheme: light; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #25231e; background: transparent; }
    body { margin: 0; background: transparent; }
    #tsx-root { min-height: 12rem; box-sizing: border-box; }
    .preview-error { margin: 0; border: 1px solid #9d3d31; background: #fff7f3; color: #6f241b; padding: 14px 16px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre-wrap; line-height: 1.45; }
    .checkout-workspace, .checkout-panel { display: grid; gap: 18px; }
    .workspace-header, .checkout-panel header { display: flex; justify-content: space-between; gap: 18px; align-items: start; }
    h1, h2, p { margin-top: 0; }
    .eyebrow { margin: 0 0 4px; color: #2f6f62; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .route-search { display: grid; gap: 6px; font-size: 13px; color: #6b6258; }
    input { border: 1px solid #cfc6b8; border-radius: 4px; padding: 8px 10px; font: inherit; }
    .workspace-stats, .route-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    article, .route-card { border: 1px solid #d7d0c2; border-radius: 6px; background: #f8f3e8; padding: 14px; box-shadow: 0 8px 22px rgb(37 35 30 / 8%); }
    .route-card header { display: grid; gap: 6px; }
    .risk-low { border-left: 4px solid #2f6f62; } .risk-medium { border-left: 4px solid #93642e; } .risk-high { border-left: 4px solid #9d3d31; } .risk-critical { border-left: 4px solid #601b16; }
    dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 12px 0; }
    dt { color: #767066; font-size: 12px; } dd { margin: 0; font-weight: 700; }
    ul { padding-left: 18px; }
    .signal-meter { position: relative; display: inline-grid; grid-template-columns: 90px 3ch; gap: 8px; align-items: center; margin-left: 8px; }
    .signal-meter::before { content: ""; grid-column: 1; height: 7px; border-radius: 999px; background: #e5dece; }
    .signal-meter-bar { position: absolute; left: 0; height: 7px; border-radius: 999px; background: #2f6f62; }
    .signal-meter-breach .signal-meter-bar { background: #9d3d31; }
    .signal-meter-value { grid-column: 2; font-variant-numeric: tabular-nums; }
    .event-badge { display: inline-flex; width: fit-content; border: 1px solid #cfc6b8; border-radius: 999px; padding: 3px 8px; font-size: 12px; color: #514a42; background: #fffdf8; }
  </style>
</head>
<body>
  <script>
    (async () => {
      const source = ${sourceLiteral};
      const title = ${titleLiteral};
      const rootNode = document.createElement("div");
      rootNode.id = "tsx-root";
      document.body.append(rootNode);

      const reportHeight = () => {
        const height = Math.max(
          document.documentElement.scrollHeight,
          document.body.scrollHeight,
          rootNode.scrollHeight,
          160
        );
        parent.postMessage({ type: "danmd:tsx-document-height", height }, "*");
      };

      if ("ResizeObserver" in window) {
        new ResizeObserver(reportHeight).observe(rootNode);
      }
      window.addEventListener("load", reportHeight);
      window.addEventListener("resize", reportHeight);

      const loadScript = (src) => new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = resolve;
        script.onerror = () => reject(new Error("Failed to load TSX runtime: " + src));
        document.head.append(script);
      });

      const showError = (error) => {
        rootNode.innerHTML = "";
        const pre = document.createElement("pre");
        pre.className = "preview-error";
        pre.textContent = "TSX document render unavailable for " + title + "\\n\\n" + (error && error.stack ? error.stack : String(error));
        rootNode.append(pre);
        requestAnimationFrame(reportHeight);
      };

      try {
        await loadScript("${origin}/vendor/react/umd/react.production.min.js");
        await loadScript("${origin}/vendor/react-dom/umd/react-dom.production.min.js");
        await loadScript("${origin}/vendor/babel/babel.min.js");
        if (!window.React || !window.ReactDOM || !window.Babel) {
          throw new Error("TSX runtime did not initialize.");
        }

        const output = Babel.transform(source, {
          filename: title || "preview.tsx",
          presets: [
            ["typescript", { isTSX: true, allExtensions: true }],
            ["react", { runtime: "classic" }]
          ],
          plugins: ["transform-modules-commonjs"]
        });
        const module = { exports: {} };
        const exports = module.exports;
        const require = (name) => {
          if (name === "react") return React;
          if (name === "react-dom") return ReactDOM;
          if (name === "react-dom/client") return { createRoot: ReactDOM.createRoot };
          throw new Error("Unsupported TSX import: " + name);
        };
        new Function("module", "exports", "require", "React", output.code)(module, exports, require, React);
        const exported = module.exports && module.exports.__esModule ? module.exports : { ...module.exports, default: module.exports.default };
        const candidates = [exported.default, ...Object.values(exported)].filter((value, index, list) =>
          typeof value === "function" && list.indexOf(value) === index
        );
        const Component = candidates.find((value) => /^[A-Z]/.test(value.displayName || value.name || "")) || candidates[0];
        if (!Component) {
          throw new Error("No renderable React component export found.");
        }
        ReactDOM.createRoot(rootNode).render(React.createElement(Component));
        requestAnimationFrame(reportHeight);
      } catch (error) {
        showError(error);
      }
    })();
  </script>
</body>
</html>`;
}

function safeScriptJson(value) {
  return JSON.stringify(String(value ?? ""))
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

async function renderDiagrams() {
  const run = ++state.renderRun;

  for (const diagram of state.diagrams.values()) {
    const figure = document.querySelector(`[data-diagram-id="${diagram.id}"]`);
    const canvas = document.querySelector(`[data-mermaid-canvas="${diagram.id}"]`);
    if (!figure || !canvas) {
      continue;
    }

    try {
      const result = await mermaid.render(`${diagram.id}-${run}`, diagram.source);
      if (run !== state.renderRun) {
        return;
      }
      diagram.svg = result.svg;
      diagram.error = null;
      figure.classList.remove("is-error");
      canvas.innerHTML = result.svg;
    } catch (error) {
      if (run !== state.renderRun) {
        return;
      }
      diagram.svg = "";
      diagram.error = error.message ?? String(error);
      figure.classList.add("is-error");
      canvas.innerHTML = `
        <div class="diagram-error">Mermaid render failed</div>
        <pre class="diagram-source"><code>${escapeHtml(diagram.source)}</code></pre>
      `;
    }
  }
}

function cancelEnhancementWork(nextState = "idle") {
  state.enhancementRun += 1;
  state.enhancementPlan = [];
  state.enhancementState = normalizeEnhancementState(nextState);
  updateEnhancementStatusInDom();
}

function scheduleDeluxeEnhancement() {
  if (state.renderingPreference !== "deluxe" || !state.document) {
    cancelEnhancementWork("idle");
    return;
  }

  const run = ++state.enhancementRun;
  state.enhancementPlan = [];
  setEnhancementState("planning");

  requestAnimationFrame(() => {
    runDeluxeEnhancement(run);
  });
}

async function runDeluxeEnhancement(run) {
  if (!isCurrentEnhancementRun(run)) {
    return;
  }

  try {
    const plan = planDeluxeEnhancements();
    if (!isCurrentEnhancementRun(run)) {
      return;
    }

    state.enhancementPlan = plan;
    markPlannedEnhancementTargets(plan);

    if (!plan.length) {
      setEnhancementState("complete");
      return;
    }

    setEnhancementState("enhancing");
    await Promise.resolve();

    if (!isCurrentEnhancementRun(run)) {
      return;
    }

    for (const target of plan) {
      const cacheKey = enhancementCacheKey(target);
      state.enhancementCache.set(cacheKey, {
        kind: target.kind,
        status: "deferred",
        documentPath: target.documentPath,
        sourceHash: target.sourceHash
      });
    }

    markDeferredEnhancementTargets(plan);
    setEnhancementState("partial");
  } catch {
    if (isCurrentEnhancementRun(run)) {
      setEnhancementState("failed");
    }
  }
}

function isCurrentEnhancementRun(run) {
  return run === state.enhancementRun && state.renderingPreference === "deluxe" && Boolean(state.document);
}

function planDeluxeEnhancements() {
  const targets = [];
  for (const code of state.codes.values()) {
    if (code.documentPath !== state.activePath || code.rawLanguage !== "d2") {
      continue;
    }

    targets.push({
      kind: "d2",
      status: "deferred",
      codeId: code.id,
      documentPath: state.activePath,
      sourceHash: hashString(code.source),
      cacheKey: enhancementCacheKey({
        documentPath: state.activePath,
        sourceHash: hashString(code.source)
      })
    });
  }
  return targets;
}

function markPlannedEnhancementTargets(plan) {
  for (const target of plan) {
    const figure = document.querySelector(`[data-code-id="${target.codeId}"]`);
    if (!figure) {
      continue;
    }

    figure.dataset.enhancementKind = target.kind;
    figure.dataset.enhancementStatus = "planned";
    figure.dataset.enhancementHash = target.sourceHash;
    figure.classList.add("has-deluxe-target");
  }
}

function markDeferredEnhancementTargets(plan) {
  for (const target of plan) {
    const figure = document.querySelector(`[data-code-id="${target.codeId}"]`);
    if (!figure) {
      continue;
    }

    figure.dataset.enhancementStatus = "deferred";
    figure.classList.add("is-deluxe-deferred");
  }
}

function setEnhancementState(value) {
  state.enhancementState = normalizeEnhancementState(value);
  updateEnhancementStatusInDom();
}

function normalizeEnhancementState(value) {
  return ENHANCEMENT_STATES.has(value) ? value : "idle";
}

function enhancementStatusLabel() {
  if (state.renderingPreference !== "deluxe") {
    return "";
  }
  if (state.enhancementState === "planning") {
    return "Planning";
  }
  if (state.enhancementState === "enhancing") {
    return "Enhancing";
  }
  if (state.enhancementState === "partial") {
    return "Partial";
  }
  if (state.enhancementState === "complete") {
    return "Done";
  }
  if (state.enhancementState === "failed") {
    return "Failed";
  }
  return "";
}

function updateEnhancementStatusInDom() {
  const status = document.querySelector("[data-enhancement-status]");
  const statusText = enhancementStatusLabel();
  if (status) {
    status.textContent = statusText;
  }
  const mode = document.querySelector("[data-rendering-mode-label]");
  if (mode) {
    mode.textContent = renderingPreferenceLabel(state.renderingPreference);
  }
  const indicator = document.querySelector("[data-enhancement-state-indicator]");
  if (indicator) {
    indicator.hidden = !statusText;
    indicator.dataset.enhancementState = statusText ? state.enhancementState : "";
  }
  const statusEl = document.querySelector("[data-enhancement-status]");
  if (statusEl) {
    statusEl.hidden = !statusText;
  }
  const button = document.querySelector(".rendering-menu-button");
  if (button) {
    button.setAttribute("aria-label", renderingControlLabel());
    button.setAttribute("title", renderingControlLabel());
  }
}

function enhancementCacheKey(target) {
  return `${target.documentPath ?? ""}:${target.sourceHash ?? ""}`;
}

function hashString(value) {
  let hash = 2166136261;
  const text = String(value ?? "");
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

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
  state.mobileDrawerSessionGeneration += 1;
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
  bar?.toggleAttribute("inert", zen && mobile && !topExposed);
  rail?.classList.toggle("is-expanded", railExposed);

  if (rail) {
    const mobileClosed = zen && mobile && !state.mobileRailOpen;
    rail.toggleAttribute("inert", mobileClosed);
    rail.setAttribute("aria-hidden", mobileClosed ? "true" : "false");
    rail.setAttribute("data-rail-expanded", railExposed ? "true" : "false");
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

function isMobileReadingViewport() {
  return mobileReadingQuery?.matches ?? window.innerWidth <= 680;
}

function watchReadingViewport() {
  if (!mobileReadingQuery || watchReadingViewport.initialized) {
    return;
  }
  mobileReadingQuery.addEventListener("change", handleReadingViewportChange);
  watchReadingViewport.initialized = true;
}

function handleReadingViewportChange() {
  resetZenChromeState();
  renderReaderOrEmpty();
  restoreScrollSoon();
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
    if (bar?.matches(":focus-within") || state.themeMenuOpen || state.renderingMenuOpen) {
      scheduleMobileZenChromeCollapse();
      return;
    }
    setZenChromeExposure("idle");
  }, MOBILE_ZEN_CHROME_COLLAPSE_DELAY_MS);
}

function resumeMobileZenChromeCollapseAfterRender() {
  const bar = document.querySelector(".reading-bar");
  const menuOpen = state.themeMenuOpen || state.renderingMenuOpen;
  if (state.zenChromeExposure === "top" && !menuOpen && !bar?.matches(":focus-within")) {
    scheduleMobileZenChromeCollapse();
  }
}

function openMobileRail() {
  cancelMobileZenChromeCollapse();
  state.mobileDrawerSessionGeneration += 1;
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
  if (surface && surface !== zenSurfaceForElement(event.relatedTarget)) {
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

function handleClick(event) {
  const switcherAction = event.target.closest("[data-action]");
  if (switcherAction) {
    const action = switcherAction.dataset.action;
    if (action === "toggle-theme-menu") {
      state.themeMenuOpen = !state.themeMenuOpen;
      state.renderingMenuOpen = false;
      saveScrollPosition();
      renderReaderOrEmpty();
      restoreScrollSoon();
      return;
    }
    if (action === "toggle-rendering-menu") {
      state.renderingMenuOpen = !state.renderingMenuOpen;
      state.themeMenuOpen = false;
      saveScrollPosition();
      renderReaderOrEmpty();
      restoreScrollSoon();
      return;
    }
    if (action === "toggle-zen-mode") {
      setReadingPreference(state.readingPreference === "zen" ? "standard" : "zen");
      return;
    }
    if (action === "show-zen-top" && state.readingPreference === "zen") {
      if (isMobileReadingViewport()) {
        openMobileZenBar();
      } else {
        setZenChromeExposure("top");
      }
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
    if (action === "close-mobile-rail") {
      closeMobileRail();
      return;
    }
  }

  const themeButton = event.target.closest(".theme-option[data-theme-preference]");
  if (themeButton) {
    setThemePreference(themeButton.dataset.themePreference);
    return;
  }

  const renderingButton = event.target.closest(".rendering-option[data-rendering-preference]");
  if (renderingButton) {
    setRenderingPreference(renderingButton.dataset.renderingPreference);
    return;
  }

  const closeReadingButton = event.target.closest("[data-close-reading-doc]");
  if (closeReadingButton) {
    if (!state.historyOpenPending) {
      closeReadingDocument(closeReadingButton.dataset.closeReadingDoc);
    }
    return;
  }

  const historyButton = event.target.closest("[data-history-path]");
  if (historyButton) {
    openHistoryEntry(historyButton);
    return;
  }

  const docButton = event.target.closest("[data-doc-path]");
  if (docButton) {
    loadDocument(docButton.dataset.docPath, { restoreScroll: true });
    return;
  }

  if ((state.themeMenuOpen || state.renderingMenuOpen) && !event.target.closest(".reader-preferences")) {
    state.themeMenuOpen = false;
    state.renderingMenuOpen = false;
    renderReaderOrEmpty();
    restoreScrollSoon();
    return;
  }

  const focusButton = event.target.closest("[data-focus-diagram]");
  if (focusButton) {
    openDiagramFocus(focusButton.dataset.focusDiagram);
    return;
  }

  const tableFocusButton = event.target.closest("[data-focus-table]");
  if (tableFocusButton) {
    openTableFocus(tableFocusButton.dataset.focusTable);
    return;
  }

  const codeFocusButton = event.target.closest("[data-focus-code]");
  if (codeFocusButton) {
    openCodeFocus(codeFocusButton.dataset.focusCode);
    return;
  }

  const codeCopyButton = event.target.closest("[data-copy-code]");
  if (codeCopyButton) {
    copyInlineCodeSource(codeCopyButton.dataset.copyCode);
    return;
  }

  const sourceCopyButton = event.target.closest("[data-copy-source]");
  if (sourceCopyButton) {
    copySourceDocument();
    return;
  }

  const focusAction = event.target.closest("[data-focus-action]");
  if (focusAction) {
    handleFocusAction(focusAction.dataset.focusAction);
  }
}

function handleMessage(event) {
  const data = event.data;
  if (!data || data.type !== "danmd:tsx-document-height") {
    return;
  }

  const frame = [...document.querySelectorAll(".tsx-document-frame")]
    .find((candidate) => candidate.contentWindow === event.source);
  if (!frame) {
    return;
  }

  const height = Number(data.height);
  if (!Number.isFinite(height)) {
    return;
  }

  frame.style.height = `${Math.ceil(Math.max(160, height))}px`;
}

function handleFileDragEnter(event) {
  if (!isFileTransfer(event.dataTransfer)) {
    return;
  }

  event.preventDefault();
  if (state.historyOpenPending) {
    return;
  }
  const rail = dropRailForTarget(event.target);
  if (!rail) {
    return;
  }

  clearDropFeedback();
  updateRailDropFeedback(rail, { active: true });
}

function handleFileDragOver(event) {
  if (!isFileTransfer(event.dataTransfer)) {
    return;
  }

  event.preventDefault();
  if (state.historyOpenPending) {
    return;
  }
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = "copy";
  }
  const rail = dropRailForTarget(event.target);
  if (rail) {
    clearDropFeedback();
    updateRailDropFeedback(rail, { active: true });
  }
}

function handleFileDragLeave(event) {
  if (!isFileTransfer(event.dataTransfer)) {
    return;
  }

  event.preventDefault();
  if (state.historyOpenPending) {
    return;
  }
  const rail = dropRailForTarget(event.target);
  if (rail && !(event.relatedTarget instanceof Node && rail.contains(event.relatedTarget))) {
    updateRailDropFeedback(rail);
  }
}

function handleFileDrop(event) {
  if (!isFileTransfer(event.dataTransfer)) {
    return;
  }

  event.preventDefault();
  if (state.historyOpenPending) {
    return;
  }
  const rail = dropRailForTarget(event.target);
  if (!rail) {
    return;
  }

  updateRailDropFeedback(rail);
  const dropRun = ++state.dropRun;
  openDroppedFiles(event.dataTransfer.files, dropRun);
}

function isFileTransfer(dataTransfer) {
  return Array.from(dataTransfer?.types ?? []).includes("Files");
}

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

async function openDroppedFiles(fileList, dropRun) {
  if (state.historyOpenPending || dropRun !== state.dropRun) {
    return;
  }
  const files = Array.from(fileList ?? []);
  if (files.length !== 1) {
    showDropError("Drop one file");
    return;
  }

  const file = files[0];
  const metadata = droppedDocumentMetadata(file.name);
  if (!metadata) {
    showDropError("Markdown or TSX only");
    return;
  }

  let content;
  try {
    content = await file.text();
  } catch {
    if (dropRun !== state.dropRun) {
      return;
    }
    showDropError("Could not read file");
    return;
  }

  if (dropRun !== state.dropRun) {
    return;
  }

  const filePath = createTransientDocumentReference(file.name);
  const documentPayload = {
    path: filePath,
    kind: metadata.kind,
    language: metadata.language,
    content,
    size: file.size,
    mtimeMs: file.lastModified,
    title: droppedDocumentTitle(file.name, content, metadata.kind)
  };
  const fileEntry = {
    path: filePath,
    name: file.name,
    basename: file.name.slice(0, -metadata.extension.length),
    dir: "",
    kind: metadata.kind,
    language: metadata.language,
    size: file.size,
    mtimeMs: file.lastModified,
    temporary: true
  };

  state.dropError = null;
  state.transientDocuments.set(filePath, documentPayload);
  state.files.push(fileEntry);
  await loadDocument(filePath);
}

function droppedDocumentMetadata(fileName) {
  const dotIndex = fileName.lastIndexOf(".");
  const extension = dotIndex === -1 ? "" : fileName.slice(dotIndex).toLowerCase();
  if (DROPPED_MARKDOWN_EXTENSIONS.has(extension)) {
    return { extension, kind: "markdown", language: "markdown" };
  }
  if (extension === ".tsx") {
    return { extension, kind: "source", language: "tsx" };
  }
  return null;
}

function createTransientDocumentReference(fileName) {
  state.transientDocumentCounter += 1;
  return `drop:${Date.now().toString(36)}:${state.transientDocumentCounter}:${fileName}`;
}

function droppedDocumentTitle(fileName, content, kind) {
  if (kind === "markdown") {
    const heading = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
    if (heading) {
      return heading;
    }
  }
  return fileName;
}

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

function closeReadingDocument(filePath) {
  if (state.historyOpenPending) {
    return;
  }
  const index = state.readingList.indexOf(filePath);
  if (index === -1) {
    return;
  }

  saveScrollPosition();
  const nextReadingList = state.readingList.filter((entry) => entry !== filePath);

  if (filePath !== state.activePath) {
    state.readingList = nextReadingList;
    releaseTransientDocument(filePath);
    persistState();
    renderReaderOrEmpty();
    scheduleZenChromeCollapse("rail");
    restoreScrollSoon();
    return;
  }

  state.readingList = nextReadingList;
  const nextPath = nextReadingList[index] ?? nextReadingList[index - 1] ?? nextReadingList[0] ?? null;
  state.activePath = null;
  state.document = null;
  releaseTransientDocument(filePath);

  if (nextPath) {
    loadDocument(nextPath, { restoreScroll: true });
    return;
  }

  persistState();
  renderEmptyWorkspace();
}

function releaseTransientDocument(filePath) {
  if (!isTransientDocument(filePath)) {
    return;
  }

  state.transientDocuments.delete(filePath);
  state.files = state.files.filter((file) => file.path !== filePath);
}

function renderReaderOrEmpty() {
  if (state.document && state.activePath) {
    renderReader();
  } else if (!state.files.length) {
    renderEmpty();
  } else {
    renderEmptyWorkspace();
  }
}

function handleKeyDown(event) {
  if (event.key === "Escape") {
    if (state.focus) {
      closeFocus();
      event.preventDefault();
      return;
    }
    if (state.themeMenuOpen || state.renderingMenuOpen) {
      state.themeMenuOpen = false;
      state.renderingMenuOpen = false;
      renderReaderOrEmpty();
      restoreScrollSoon();
      event.preventDefault();
      return;
    }
    if (state.readingPreference === "zen" && state.mobileRailOpen && isMobileReadingViewport()) {
      closeMobileRail();
      event.preventDefault();
      return;
    }
    if (state.readingPreference === "zen" && state.railPinned) {
      state.zenPointerSurface = null;
      state.railPinned = false;
      setZenChromeExposure("idle");
      focusReader();
      event.preventDefault();
      return;
    }
    if (state.readingPreference === "zen" && state.zenChromeExposure !== "idle") {
      state.zenPointerSurface = null;
      setZenChromeExposure("idle");
      focusReader();
      event.preventDefault();
      return;
    }
    if (state.readingPreference === "zen") {
      setReadingPreference("standard");
      event.preventDefault();
      return;
    }
  }

  if (event.key.toLowerCase() === "z"
    && !event.altKey
    && !event.ctrlKey
    && !event.metaKey
    && !event.shiftKey
    && !isEditableTarget(event.target)) {
    setReadingPreference(state.readingPreference === "zen" ? "standard" : "zen");
    event.preventDefault();
  }
}

function isEditableTarget(target) {
  return target instanceof Element
    && (target.matches("input, textarea, select") || target.isContentEditable);
}

function openDiagramFocus(diagramId) {
  const diagram = state.diagrams.get(diagramId);
  if (!diagram) {
    return;
  }

  state.savedScrollBeforeFocus = window.scrollY;
  prepareZenForFocus();
  state.focus = {
    kind: "diagram",
    diagramId,
    source: diagram.source,
    svg: diagram.svg,
    error: diagram.error,
    documentPath: state.activePath,
    section: currentSectionText(),
    mode: diagram.error ? "source" : "diagram",
    x: 0,
    y: 0,
    scale: 1,
    metrics: null,
    initialized: false,
    dragging: false
  };

  renderFocus();
}

function openTableFocus(tableId) {
  const table = state.tables.get(tableId);
  if (!table) {
    return;
  }

  const renderedTable = document.querySelector(`[data-table-render="${tableId}"]`);
  const tableSource = table.source || tableElementToMarkdown(renderedTable);

  state.savedScrollBeforeFocus = window.scrollY;
  prepareZenForFocus();
  state.focus = {
    kind: "table",
    tableId,
    source: tableSource,
    tableHtml: renderedTable?.outerHTML ?? "",
    documentPath: state.activePath,
    section: currentSectionText(),
    mode: "table",
    density: "comfortable",
    activeCell: null,
    copyStatus: ""
  };

  renderFocus();
}

function openCodeFocus(codeId) {
  const code = state.codes.get(codeId);
  if (!code) {
    return;
  }

  const sourceFigure = document.querySelector(`[data-code-id="${codeId}"]`);
  state.savedScrollBeforeFocus = window.scrollY;
  prepareZenForFocus();
  state.focus = {
    kind: "code",
    codeId,
    source: code.source,
    language: code.language,
    languageLabel: code.languageLabel,
    supported: code.supported,
    documentPath: state.activePath,
    section: sectionTextForElement(sourceFigure) || currentSectionText(),
    wrap: false,
    density: "comfortable",
    copyStatus: ""
  };

  renderFocus();
}

function renderFocus() {
  if (!state.focus) {
    focusRoot.innerHTML = "";
    updateBrowserTitle();
    return;
  }

  updateBrowserTitle();

  if (state.focus.kind === "code") {
    renderCodeFocus();
    return;
  }

  if (state.focus.kind === "table") {
    renderTableFocus();
    return;
  }

  renderDiagramFocusLayer();
}

function renderDiagramFocusLayer() {
  const focus = state.focus;
  const isSource = focus.mode === "source";
  focusRoot.innerHTML = `
    <div class="focus-layer" role="dialog" aria-modal="true">
      <header class="focus-top">
        <div class="focus-title">
          <span class="focus-doc">${escapeHtml(displayName(focus.documentPath))}</span>
          <span class="focus-section">${escapeHtml(focus.section || "Diagram")}</span>
        </div>
        <button class="focus-close focus-icon-button" data-focus-action="close" type="button" aria-label="Close Diagram Focus" title="Close Diagram Focus">${renderCloseIcon("focus-close-icon")}</button>
      </header>
      <section id="focus-stage" class="focus-stage">
        ${isSource ? renderFocusSource() : renderFocusDiagram()}
      </section>
      <footer class="focus-tools">
        <button class="focus-text-button" data-focus-action="readable" type="button">Readable</button>
        <button class="focus-icon-button" data-focus-action="zoom-out" type="button" aria-label="Zoom out" title="Zoom out">${renderMinusIcon()}</button>
        <span id="focus-scale" class="focus-scale">${Math.round(focus.scale * 100)}%</span>
        <button class="focus-icon-button" data-focus-action="zoom-in" type="button" aria-label="Zoom in" title="Zoom in">${renderPlusIcon()}</button>
        <button class="focus-text-button ${focus.mode === "overview" ? "is-active" : ""}" data-focus-action="overview" type="button">Overview</button>
        <button class="focus-text-button ${isSource ? "is-active" : ""}" data-focus-action="source" type="button">Source</button>
      </footer>
    </div>
  `;

  if (!isSource) {
    requestAnimationFrame(initFocusDiagram);
  }
}

function renderTableFocus() {
  const focus = state.focus;
  const isSource = focus.mode === "source";
  const density = focus.density === "compact" ? "compact" : "comfortable";

  focusRoot.innerHTML = `
    <div class="focus-layer focus-layer-table" role="dialog" aria-modal="true">
      <header class="focus-top">
        <div class="focus-title">
          <span class="focus-doc">${escapeHtml(displayName(focus.documentPath))}</span>
          <span class="focus-section">${escapeHtml(focus.section || "Table")}</span>
        </div>
        <button class="focus-close focus-icon-button" data-focus-action="close" type="button" aria-label="Close Table Focus" title="Close Table Focus">${renderCloseIcon("focus-close-icon")}</button>
      </header>
      <section id="focus-stage" class="focus-stage table-focus-stage">
        ${isSource ? renderFocusSource() : renderFocusTable(density)}
      </section>
      <footer class="focus-tools">
        <button class="focus-text-button ${!isSource && density === "comfortable" ? "is-active" : ""}" data-focus-action="density-comfortable" type="button">Comfort</button>
        <button class="focus-text-button ${!isSource && density === "compact" ? "is-active" : ""}" data-focus-action="density-compact" type="button">Compact</button>
        <button class="focus-text-button ${isSource ? "is-active" : ""}" data-focus-action="source" type="button">Source</button>
        <button class="focus-text-button" data-focus-action="copy-table" type="button">Copy Markdown</button>
        <span class="copy-feedback" aria-live="polite">${escapeHtml(focus.copyStatus)}</span>
      </footer>
    </div>
  `;

  if (!isSource) {
    requestAnimationFrame(initTableFocus);
  }
}

function renderCodeFocus() {
  const focus = state.focus;
  const density = focus.density === "compact" ? "compact" : "comfortable";
  const isWrapped = Boolean(focus.wrap);

  focusRoot.innerHTML = `
    <div class="focus-layer focus-layer-code" role="dialog" aria-modal="true">
      <header class="focus-top">
        <div class="focus-title">
          <span class="focus-doc">${escapeHtml(displayName(focus.documentPath))}</span>
          <span class="focus-section">${escapeHtml(focus.section || "Code")}</span>
          <span class="focus-language">${escapeHtml(focus.languageLabel)}</span>
        </div>
        <button class="focus-close" data-focus-action="close" type="button" aria-label="Close Code Focus">[esc]</button>
      </header>
      <section id="focus-stage" class="focus-stage code-focus-stage">
        ${renderFocusCode(density, isWrapped)}
      </section>
      <footer class="focus-tools">
        <button class="${isWrapped ? "" : "is-active"}" data-focus-action="code-nowrap" type="button" aria-label="Disable code wrapping">[wrap:off]</button>
        <button class="${isWrapped ? "is-active" : ""}" data-focus-action="code-wrap" type="button" aria-label="Enable code wrapping">[wrap:on]</button>
        <button class="${density === "comfortable" ? "is-active" : ""}" data-focus-action="code-density-comfortable" type="button" aria-label="Use comfortable code density">[density:comfort]</button>
        <button class="${density === "compact" ? "is-active" : ""}" data-focus-action="code-density-compact" type="button" aria-label="Use compact code density">[density:compact]</button>
        <button data-focus-action="copy-code" type="button" aria-label="Copy focused code">[copy]</button>
        <span class="copy-feedback" aria-live="polite">${escapeHtml(focus.copyStatus)}</span>
      </footer>
    </div>
  `;
}

function renderFocusDiagram() {
  if (!state.focus.svg) {
    return renderFocusSource();
  }

  return `
    <div id="focus-transform" class="focus-transform">${state.focus.svg}</div>
    <div id="minimap" class="minimap">
      <div class="mini-svg">${state.focus.svg}</div>
      <div id="mini-viewport" class="mini-viewport"></div>
    </div>
  `;
}

function renderFocusTable(density) {
  if (!state.focus.tableHtml) {
    return renderFocusSource();
  }

  return `
    <div id="table-focus-wrap" class="table-focus-wrap is-${density}" data-table-density="${density}">
      ${state.focus.tableHtml}
    </div>
  `;
}

function renderFocusCode(density, isWrapped) {
  const focus = state.focus;
  const lines = splitCodeLines(focus.source);
  const coordinateWidth = Math.max(3, String(lines.length).length);
  const rows = lines.map((line, index) => {
    const highlighted = highlightCode(line, focus.language);
    const lineHtml = focus.supported && highlighted.supported ? highlighted.html : escapeHtml(line);
    const coordinate = String(index + 1).padStart(coordinateWidth, "0");
    return `<span class="code-focus-line"><span class="code-line-number" aria-hidden="true">${coordinate}</span><span class="code-line-content">${lineHtml}</span></span>`;
  }).join("");

  return `
    <div id="code-focus-wrap" class="code-focus-wrap is-${density} ${isWrapped ? "is-wrapped" : "is-nowrap"}">
      <pre class="code-focus-pre"><code class="code-focus-code hljs">${rows}</code></pre>
    </div>
  `;
}

function renderFocusSource() {
  return `<pre class="focus-source"><code>${escapeHtml(state.focus.source)}</code></pre>`;
}

function initFocusDiagram() {
  const focus = state.focus;
  const stage = document.querySelector("#focus-stage");
  const transform = document.querySelector("#focus-transform");
  const svg = transform?.querySelector("svg");
  if (!focus || !stage || !transform || !svg) {
    return;
  }

  focus.metrics = readSvgMetrics(svg);
  svg.style.width = `${focus.metrics.width}px`;
  svg.style.height = `${focus.metrics.height}px`;

  if (!focus.initialized || focus.mode === "overview") {
    if (focus.mode === "overview") {
      setOverviewTransform();
    } else {
      setReadableTransform();
    }
    focus.initialized = true;
  } else {
    applyFocusTransform();
  }

  stage.addEventListener("pointerdown", beginFocusDrag);
  stage.addEventListener("wheel", handleFocusWheel, { passive: false });
}

function initTableFocus() {
  const focus = state.focus;
  const wrap = document.querySelector("#table-focus-wrap");
  const table = wrap?.querySelector("table");
  if (!focus || focus.kind !== "table" || !wrap || !table) {
    return;
  }

  table.classList.add("focus-table");
  [...table.rows].forEach((row, rowIndex) => {
    [...row.cells].forEach((cell, columnIndex) => {
      cell.dataset.focusCell = "true";
      cell.dataset.rowIndex = String(rowIndex);
      cell.dataset.columnIndex = String(columnIndex);
      cell.tabIndex = 0;
    });
  });

  wrap.addEventListener("click", handleTableCellActivation);
  wrap.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    const cell = event.target.closest("[data-focus-cell]");
    if (cell) {
      event.preventDefault();
      activateTableCell(cell);
    }
  });
  applyTableActiveState();
}

function handleTableCellActivation(event) {
  const cell = event.target.closest("[data-focus-cell]");
  if (cell) {
    activateTableCell(cell);
  }
}

function activateTableCell(cell) {
  if (!state.focus || state.focus.kind !== "table") {
    return;
  }

  state.focus.activeCell = {
    row: Number(cell.dataset.rowIndex),
    column: Number(cell.dataset.columnIndex)
  };
  applyTableActiveState();
}

function applyTableActiveState() {
  const focus = state.focus;
  const table = document.querySelector("#table-focus-wrap table");
  if (!focus || focus.kind !== "table" || !table) {
    return;
  }

  const active = focus.activeCell;
  for (const cell of table.querySelectorAll("[data-focus-cell]")) {
    const row = Number(cell.dataset.rowIndex);
    const column = Number(cell.dataset.columnIndex);
    const isRow = active && row === active.row;
    const isColumn = active && column === active.column;
    const isCell = Boolean(isRow && isColumn);
    cell.classList.toggle("is-active-row", Boolean(isRow));
    cell.classList.toggle("is-active-column", Boolean(isColumn));
    cell.classList.toggle("is-active-cell", isCell);
  }
}

function readSvgMetrics(svg) {
  const viewBox = svg.viewBox?.baseVal;
  const widthAttr = Number.parseFloat(svg.getAttribute("width"));
  const heightAttr = Number.parseFloat(svg.getAttribute("height"));
  return {
    width: viewBox?.width || widthAttr || 900,
    height: viewBox?.height || heightAttr || 600
  };
}

function handleFocusAction(action) {
  if (!state.focus) {
    return;
  }

  if (state.focus.kind === "code") {
    handleCodeFocusAction(action);
    return;
  }

  if (state.focus.kind === "table") {
    handleTableFocusAction(action);
    return;
  }

  if (action === "close") {
    closeFocus();
    return;
  }

  if (action === "source") {
    state.focus.mode = state.focus.mode === "source" && state.focus.svg ? "diagram" : "source";
    renderFocus();
    return;
  }

  if (!state.focus.svg) {
    state.focus.mode = "source";
    renderFocus();
    return;
  }

  if (action === "readable") {
    state.focus.mode = "diagram";
    renderFocus();
    requestAnimationFrame(setReadableTransform);
    return;
  }

  if (action === "overview") {
    state.focus.mode = "overview";
    renderFocus();
    requestAnimationFrame(setOverviewTransform);
    return;
  }

  if (action === "zoom-in") {
    zoomFocus(1.2);
    return;
  }

  if (action === "zoom-out") {
    zoomFocus(1 / 1.2);
  }
}

function handleCodeFocusAction(action) {
  if (!state.focus || state.focus.kind !== "code") {
    return;
  }

  if (action === "close") {
    closeFocus();
    return;
  }

  if (action === "code-wrap") {
    state.focus.wrap = true;
    renderFocus();
    return;
  }

  if (action === "code-nowrap") {
    state.focus.wrap = false;
    renderFocus();
    return;
  }

  if (action === "code-density-comfortable") {
    state.focus.density = "comfortable";
    renderFocus();
    return;
  }

  if (action === "code-density-compact") {
    state.focus.density = "compact";
    renderFocus();
    return;
  }

  if (action === "copy-code") {
    copyFocusedCodeSource();
  }
}

function handleTableFocusAction(action) {
  if (!state.focus || state.focus.kind !== "table") {
    return;
  }

  if (action === "close") {
    closeFocus();
    return;
  }

  if (action === "source") {
    state.focus.mode = state.focus.mode === "source" ? "table" : "source";
    renderFocus();
    return;
  }

  if (action === "density-comfortable") {
    state.focus.mode = "table";
    state.focus.density = "comfortable";
    renderFocus();
    return;
  }

  if (action === "density-compact") {
    state.focus.mode = "table";
    state.focus.density = "compact";
    renderFocus();
    return;
  }

  if (action === "copy-table") {
    copyFocusedTableSource();
  }
}

function setReadableTransform() {
  const focus = state.focus;
  const stage = document.querySelector("#focus-stage");
  if (!focus?.metrics || !stage) {
    return;
  }

  const viewportWidth = Math.max(1, stage.clientWidth - 64);
  const viewportHeight = Math.max(1, stage.clientHeight - 64);
  const fitScale = Math.min(viewportWidth / focus.metrics.width, viewportHeight / focus.metrics.height);
  focus.scale = fitScale >= READABLE_MIN_SCALE ? fitScale : READABLE_MIN_SCALE;
  focus.x = focus.metrics.width * focus.scale < stage.clientWidth
    ? (stage.clientWidth - focus.metrics.width * focus.scale) / 2
    : 32;
  focus.y = focus.metrics.height * focus.scale < stage.clientHeight
    ? (stage.clientHeight - focus.metrics.height * focus.scale) / 2
    : 32;
  focus.mode = "diagram";
  applyFocusTransform();
}

function setOverviewTransform() {
  const focus = state.focus;
  const stage = document.querySelector("#focus-stage");
  if (!focus?.metrics || !stage) {
    return;
  }

  const viewportWidth = Math.max(1, stage.clientWidth - 64);
  const viewportHeight = Math.max(1, stage.clientHeight - 64);
  focus.scale = Math.min(viewportWidth / focus.metrics.width, viewportHeight / focus.metrics.height);
  focus.x = (stage.clientWidth - focus.metrics.width * focus.scale) / 2;
  focus.y = (stage.clientHeight - focus.metrics.height * focus.scale) / 2;
  applyFocusTransform();
}

function zoomFocus(factor, anchor = null) {
  const focus = state.focus;
  const stage = document.querySelector("#focus-stage");
  if (!focus?.metrics || !stage || focus.mode === "source") {
    return;
  }

  const rect = stage.getBoundingClientRect();
  const point = anchor ?? {
    x: rect.width / 2,
    y: rect.height / 2
  };
  const oldScale = focus.scale;
  const nextScale = clamp(oldScale * factor, 0.1, 5);
  const diagramX = (point.x - focus.x) / oldScale;
  const diagramY = (point.y - focus.y) / oldScale;
  focus.scale = nextScale;
  focus.x = point.x - diagramX * nextScale;
  focus.y = point.y - diagramY * nextScale;
  focus.mode = "diagram";
  applyFocusTransform();
}

function applyFocusTransform() {
  const focus = state.focus;
  const transform = document.querySelector("#focus-transform");
  const scale = document.querySelector("#focus-scale");
  if (!focus || !transform) {
    return;
  }

  transform.style.transform = `translate(${focus.x}px, ${focus.y}px) scale(${focus.scale})`;
  if (scale) {
    scale.textContent = `${Math.round(focus.scale * 100)}%`;
  }
  updateMinimap();
}

function beginFocusDrag(event) {
  if (!state.focus || state.focus.mode === "source" || event.button !== 0) {
    return;
  }

  const stage = document.querySelector("#focus-stage");
  const start = {
    pointerX: event.clientX,
    pointerY: event.clientY,
    x: state.focus.x,
    y: state.focus.y
  };

  stage.classList.add("is-dragging");
  stage.setPointerCapture?.(event.pointerId);

  const move = (moveEvent) => {
    state.focus.x = start.x + moveEvent.clientX - start.pointerX;
    state.focus.y = start.y + moveEvent.clientY - start.pointerY;
    state.focus.mode = "diagram";
    applyFocusTransform();
  };

  const up = () => {
    stage.classList.remove("is-dragging");
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up, { once: true });
}

function handleFocusWheel(event) {
  if (!state.focus || state.focus.mode === "source") {
    return;
  }

  event.preventDefault();
  const stage = document.querySelector("#focus-stage");
  const rect = stage.getBoundingClientRect();
  zoomFocus(event.deltaY < 0 ? 1.08 : 1 / 1.08, {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  });
}

function updateMinimap() {
  const focus = state.focus;
  const stage = document.querySelector("#focus-stage");
  const minimap = document.querySelector("#minimap");
  const viewport = document.querySelector("#mini-viewport");
  if (!focus?.metrics || !stage || !minimap || !viewport) {
    return;
  }

  const mapWidth = minimap.clientWidth;
  const mapHeight = minimap.clientHeight;
  const fit = Math.min(mapWidth / focus.metrics.width, mapHeight / focus.metrics.height);
  const drawnWidth = focus.metrics.width * fit;
  const drawnHeight = focus.metrics.height * fit;
  const offsetX = (mapWidth - drawnWidth) / 2;
  const offsetY = (mapHeight - drawnHeight) / 2;

  const viewX = clamp(-focus.x / focus.scale, 0, focus.metrics.width);
  const viewY = clamp(-focus.y / focus.scale, 0, focus.metrics.height);
  const viewWidth = Math.min(stage.clientWidth / focus.scale, focus.metrics.width);
  const viewHeight = Math.min(stage.clientHeight / focus.scale, focus.metrics.height);

  viewport.style.left = `${offsetX + viewX * fit}px`;
  viewport.style.top = `${offsetY + viewY * fit}px`;
  viewport.style.width = `${Math.max(8, viewWidth * fit)}px`;
  viewport.style.height = `${Math.max(8, viewHeight * fit)}px`;
}

async function copyInlineCodeSource(codeId) {
  const code = state.codes.get(codeId);
  if (!code) {
    return;
  }

  try {
    await copyTextToClipboard(code.source);
    setInlineCodeCopyStatus(codeId, "Copied");
  } catch {
    setInlineCodeCopyStatus(codeId, "Copy unavailable");
  }
}

async function copyFocusedCodeSource() {
  const focus = state.focus;
  if (!focus || focus.kind !== "code") {
    return;
  }

  try {
    await copyTextToClipboard(focus.source);
    setCodeCopyStatus("Copied");
  } catch {
    setCodeCopyStatus("Copy unavailable");
  }
}

async function copyFocusedTableSource() {
  const focus = state.focus;
  if (!focus || focus.kind !== "table") {
    return;
  }

  try {
    await copyTextToClipboard(focus.source);
    setTableCopyStatus("Copied");
  } catch {
    setTableCopyStatus("Copy unavailable");
  }
}

async function copySourceDocument() {
  if (state.document?.kind !== "source") {
    return;
  }

  try {
    await copyTextToClipboard(state.document.content ?? "");
    setSourceCopyStatus("Copied");
  } catch {
    setSourceCopyStatus("Copy unavailable");
  }
}

function copyTextToClipboard(text) {
  if (!navigator.clipboard?.writeText) {
    throw new Error("Clipboard unavailable");
  }
  return navigator.clipboard.writeText(text);
}

function setInlineCodeCopyStatus(codeId, message) {
  window.clearTimeout(inlineCodeCopyTimers.get(codeId));

  const feedback = document.querySelector(`[data-code-copy-feedback="${codeId}"]`);
  if (feedback) {
    feedback.textContent = message;
  }

  const timer = window.setTimeout(() => {
    const nextFeedback = document.querySelector(`[data-code-copy-feedback="${codeId}"]`);
    if (nextFeedback) {
      nextFeedback.textContent = "";
    }
    inlineCodeCopyTimers.delete(codeId);
  }, 1400);
  inlineCodeCopyTimers.set(codeId, timer);
}

function setSourceCopyStatus(message) {
  window.clearTimeout(sourceCopyFeedbackTimer);

  const feedback = document.querySelector("[data-source-copy-feedback]");
  if (feedback) {
    feedback.textContent = message;
  }

  sourceCopyFeedbackTimer = window.setTimeout(() => {
    const nextFeedback = document.querySelector("[data-source-copy-feedback]");
    if (nextFeedback) {
      nextFeedback.textContent = "";
    }
  }, 1400);
}

function setCodeCopyStatus(message) {
  if (!state.focus || state.focus.kind !== "code") {
    return;
  }

  window.clearTimeout(copyFeedbackTimer);
  const codeId = state.focus.codeId;
  state.focus.copyStatus = message;
  renderFocus();
  copyFeedbackTimer = window.setTimeout(() => {
    if (state.focus?.kind === "code" && state.focus.codeId === codeId) {
      state.focus.copyStatus = "";
      renderFocus();
    }
  }, 1400);
}

function setTableCopyStatus(message) {
  if (!state.focus || state.focus.kind !== "table") {
    return;
  }

  window.clearTimeout(copyFeedbackTimer);
  const tableId = state.focus.tableId;
  state.focus.copyStatus = message;
  renderFocus();
  copyFeedbackTimer = window.setTimeout(() => {
    if (state.focus?.kind === "table" && state.focus.tableId === tableId) {
      state.focus.copyStatus = "";
      renderFocus();
    }
  }, 1400);
}

function tableElementToMarkdown(table) {
  if (!table) {
    return "";
  }

  const rows = [...table.rows].map((row) =>
    [...row.cells].map((cell) => cell.textContent.trim().replace(/\s+/g, " "))
  );
  if (!rows.length) {
    return "";
  }

  const header = rows[0];
  const separator = header.map(() => "---");
  return [
    markdownTableRow(header),
    markdownTableRow(separator),
    ...rows.slice(1).map(markdownTableRow)
  ].join("\n");
}

function markdownTableRow(cells) {
  return `| ${cells.map((cell) => cell.replaceAll("|", "\\|")).join(" | ")} |`;
}

function splitCodeLines(source) {
  const lines = source.split(/\r?\n/);
  if (lines.length > 1 && lines.at(-1) === "") {
    lines.pop();
  }
  return lines.length ? lines : [""];
}

function closeFocus() {
  const focus = state.focus;
  const returnY = state.savedScrollBeforeFocus;
  const readingPreference = state.readingPreference;
  state.focus = null;
  focusRoot.innerHTML = "";
  updateBrowserTitle();
  requestAnimationFrame(() => {
    const sourceFigure = focus?.kind === "table"
      ? document.querySelector(`#figure-${focus.tableId}`)
      : focus?.kind === "code"
        ? document.querySelector(`#figure-${focus.codeId}`)
      : null;
    if (readingPreference === "zen" || !sourceFigure) {
      window.scrollTo(0, returnY);
    } else {
      sourceFigure.scrollIntoView({ block: "center" });
    }
    updateReadingStatus();
  });
}

function scheduleReadingStatusUpdate() {
  if (state.scrollFrame) {
    return;
  }

  state.scrollFrame = requestAnimationFrame(() => {
    state.scrollFrame = 0;
    updateReadingStatus();
    saveScrollPosition();
  });
}

function updateReadingStatus() {
  const shell = document.querySelector(".reader-shell");
  if (!shell) {
    return;
  }

  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progressValue = Math.round((window.scrollY / maxScroll) * 100);
  shell.style.setProperty("--reading-progress", `${progressValue}%`);
}

function currentSectionText() {
  const headings = [...document.querySelectorAll(".markdown-body h1, .markdown-body h2, .markdown-body h3")];
  let currentHeading = null;
  let currentIndex = -1;

  for (const [index, heading] of headings.entries()) {
    if (heading.getBoundingClientRect().top <= 110) {
      currentHeading = heading;
      currentIndex = index;
    } else {
      break;
    }
  }

  if (!currentHeading) {
    return state.document?.title ?? displayName(state.activePath);
  }

  return headingPathText(currentHeading, headings, currentIndex);
}

function sectionTextForElement(element) {
  if (!element) {
    return "";
  }

  const headings = [...document.querySelectorAll(".markdown-body h1, .markdown-body h2, .markdown-body h3")];
  let currentHeading = null;
  let currentIndex = -1;

  for (const [index, heading] of headings.entries()) {
    if (heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) {
      currentHeading = heading;
      currentIndex = index;
    } else {
      break;
    }
  }

  return currentHeading ? headingPathText(currentHeading, headings, currentIndex) : "";
}

function headingPathText(currentHeading, headings, currentIndex) {
  const currentLevel = headingLevel(currentHeading);
  const parts = [currentHeading.textContent.trim()];

  for (let index = currentIndex - 1; index >= 0; index -= 1) {
    const candidate = headings[index];
    const candidateLevel = headingLevel(candidate);
    if (candidateLevel < currentLevel && candidateLevel > 1) {
      parts.unshift(candidate.textContent.trim());
      break;
    }
  }

  return parts.filter(Boolean).join(" / ");
}

function saveScrollPosition() {
  const stored = loadStoredState();
  if (state.activePath && !isTransientDocument(state.activePath)) {
    stored.scrollPositions = stored.scrollPositions ?? {};
    stored.scrollPositions[state.activePath] = window.scrollY;
    stored.activePath = state.activePath;
  }
  const readingList = persistentReadingList();
  stored.readingList = readingList;
  stored.openDocs = readingList;
  stored.themePreference = state.themePreference;
  stored.renderingPreference = state.renderingPreference;
  stored.readingPreference = state.readingPreference;
  writeStoredState(stored);
}

function persistState() {
  const stored = loadStoredState();
  if (!state.activePath || !isTransientDocument(state.activePath)) {
    stored.activePath = state.activePath;
  }
  const readingList = persistentReadingList();
  stored.readingList = readingList;
  stored.openDocs = readingList;
  stored.themePreference = state.themePreference;
  stored.renderingPreference = state.renderingPreference;
  stored.readingPreference = state.readingPreference;
  stored.materializedFiles = state.files
    .filter((file) => file.materialized && !file.temporary)
    .map((file) => ({
      path: file.path,
      kind: file.kind,
      language: file.language,
      size: file.size,
      mtimeMs: file.mtimeMs
    }));
  writeStoredState(stored);
}

function persistentReadingList() {
  return state.readingList.filter((filePath) => !isTransientDocument(filePath));
}

function isTransientDocument(filePath) {
  if (!filePath) {
    return false;
  }
  return state.transientDocuments.has(filePath)
    || state.files.some((file) => file.path === filePath && file.temporary);
}

function materializePersistentFile(filePath, documentPayload) {
  if (state.files.some((file) => file.path === filePath)) {
    return;
  }
  state.files.push(materializedFileEntry(filePath, documentPayload));
}

function restoreMaterializedFiles(storedFiles) {
  if (!Array.isArray(storedFiles)) {
    return;
  }
  for (const storedFile of storedFiles) {
    if (!storedFile
      || typeof storedFile.path !== "string"
      || !storedFile.path
      || storedFile.path.startsWith("drop:")
      || state.files.some((file) => file.path === storedFile.path)) {
      continue;
    }
    if (storedFile.kind !== "markdown" && storedFile.kind !== "source") {
      continue;
    }
    state.files.push(materializedFileEntry(storedFile.path, storedFile));
  }
}

function materializedFileEntry(filePath, metadata) {
  const name = displayName(filePath);
  const extensionIndex = name.lastIndexOf(".");
  return {
    path: filePath,
    name,
    basename: extensionIndex > 0 ? name.slice(0, extensionIndex) : name,
    dir: dirname(filePath),
    kind: metadata.kind,
    language: metadata.language,
    size: Number.isFinite(metadata.size) ? metadata.size : 0,
    mtimeMs: Number.isFinite(metadata.mtimeMs) ? metadata.mtimeMs : 0,
    materialized: true
  };
}

function loadStoredState() {
  return readStoredState(state.storageKey) ?? {};
}

function readStoredState(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null) {
      return null;
    }
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function migrateContextStorage(lexicalKey, canonicalKey) {
  if (lexicalKey === canonicalKey) {
    return canonicalKey;
  }
  const lexical = readStoredState(lexicalKey);
  if (!lexical) {
    return canonicalKey;
  }
  const canonical = readStoredState(canonicalKey);
  const migrated = canonical ? mergeStoredContextState(lexical, canonical) : lexical;
  try {
    localStorage.setItem(canonicalKey, JSON.stringify(migrated));
    localStorage.removeItem(lexicalKey);
    return canonicalKey;
  } catch {
    // Keep the lexical snapshot intact when browser storage is unavailable.
    return lexicalKey;
  }
}

function mergeStoredContextState(lexical, canonical) {
  const readingList = uniqueStrings([
    ...storedReadingList(canonical),
    ...storedReadingList(lexical)
  ]);
  const materializedFiles = uniqueStoredFiles([
    ...(Array.isArray(canonical.materializedFiles) ? canonical.materializedFiles : []),
    ...(Array.isArray(lexical.materializedFiles) ? lexical.materializedFiles : [])
  ]);
  return {
    ...lexical,
    ...canonical,
    scrollPositions: {
      ...storedObject(lexical.scrollPositions),
      ...storedObject(canonical.scrollPositions)
    },
    readingList,
    openDocs: readingList,
    materializedFiles
  };
}

function storedObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function storedReadingList(stored) {
  const value = stored.readingList ?? stored.openDocs;
  return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
}

function uniqueStrings(values) {
  return [...new Set(values)];
}

function uniqueStoredFiles(files) {
  const entries = new Map();
  for (const file of files) {
    if (file && typeof file.path === "string" && !entries.has(file.path)) {
      entries.set(file.path, file);
    }
  }
  return [...entries.values()];
}

function writeStoredState(value) {
  localStorage.setItem(state.storageKey, JSON.stringify(value));
}

function normalizeThemePreference(value) {
  return THEME_PREFERENCES.has(value) ? value : "system";
}

function normalizeRenderingPreference(value) {
  return RENDERING_PREFERENCES.has(value) ? value : "standard";
}

function normalizeReadingPreference(value) {
  return READING_PREFERENCES.has(value) ? value : "standard";
}

function themePreferenceLabel(value) {
  if (value === "light") {
    return "Light";
  }
  if (value === "dark") {
    return "Dark";
  }
  return "System";
}

function renderingPreferenceLabel(value) {
  return value === "deluxe" ? "Deluxe" : "Standard";
}

function renderingControlLabel() {
  const status = enhancementStatusLabel();
  const mode = renderingPreferenceLabel(state.renderingPreference);
  return status ? `Rendering mode: ${mode}, ${status}` : `Rendering mode: ${mode}`;
}

function themeControlLabel() {
  return `Theme preference: ${themePreferenceLabel(state.themePreference)}`;
}

function zenControlLabel() {
  return state.readingPreference === "zen" ? "Exit Zen mode" : "Enter Zen mode";
}

function resolveTheme(preference) {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  return systemThemeQuery?.matches ? "dark" : "light";
}

function applyThemeAttributes() {
  document.documentElement.dataset.theme = state.resolvedTheme;
  document.documentElement.dataset.themePreference = state.themePreference;
  document.documentElement.style.colorScheme = state.resolvedTheme;
}

function applyReadingPreferenceAttribute() {
  document.documentElement.dataset.readingPreference = state.readingPreference;
  document.documentElement.dataset.zenChromeExposure = state.zenChromeExposure;
  document.documentElement.dataset.railPinned = state.railPinned ? "true" : "false";
  document.documentElement.dataset.mobileRailOpen = state.mobileRailOpen ? "true" : "false";
}

function configureMermaidTheme(theme) {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: theme === "dark" ? "dark" : "neutral"
  });
}

function watchSystemTheme() {
  if (!systemThemeQuery || watchSystemTheme.initialized) {
    return;
  }

  systemThemeQuery.addEventListener("change", () => {
    if (state.themePreference === "system") {
      applyResolvedTheme({ persist: true, render: true });
    }
  });
  watchSystemTheme.initialized = true;
}

function setThemePreference(value) {
  const nextPreference = normalizeThemePreference(value);
  const scrollY = window.scrollY;
  if (state.themePreference === nextPreference && state.resolvedTheme === resolveTheme(nextPreference)) {
    state.themeMenuOpen = false;
    renderReaderOrEmpty();
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollY);
      updateReadingStatus();
    });
    return;
  }

  state.themePreference = nextPreference;
  state.themeMenuOpen = false;
  state.renderingMenuOpen = false;
  applyResolvedTheme({ persist: true, render: true });

  renderReaderOrEmpty();
  requestAnimationFrame(() => {
    window.scrollTo(0, scrollY);
    updateReadingStatus();
  });
}

function setRenderingPreference(value) {
  const nextPreference = normalizeRenderingPreference(value);
  const scrollY = window.scrollY;
  state.renderingMenuOpen = false;
  state.themeMenuOpen = false;

  if (state.renderingPreference === nextPreference) {
    renderReaderOrEmpty();
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollY);
      updateReadingStatus();
    });
    return;
  }

  state.renderingPreference = nextPreference;
  persistState();

  if (nextPreference === "standard") {
    cancelEnhancementWork("idle");
  }

  renderReaderOrEmpty();
  requestAnimationFrame(() => {
    window.scrollTo(0, scrollY);
    updateReadingStatus();
  });
}

function setReadingPreference(value) {
  const nextPreference = normalizeReadingPreference(value);
  const scrollY = window.scrollY;
  state.themeMenuOpen = false;
  state.renderingMenuOpen = false;

  if (state.readingPreference !== nextPreference) {
    resetZenChromeState();
    state.readingPreference = nextPreference;
    persistState();
    applyReadingPreferenceAttribute();
  }

  renderReaderOrEmpty();
  requestAnimationFrame(() => {
    window.scrollTo(0, scrollY);
    updateReadingStatus();
  });
}

function applyResolvedTheme(options = {}) {
  const { persist = false, render = false } = options;
  const nextResolvedTheme = resolveTheme(state.themePreference);
  const changed = nextResolvedTheme !== state.resolvedTheme;
  state.resolvedTheme = nextResolvedTheme;
  applyThemeAttributes();
  configureMermaidTheme(state.resolvedTheme);

  if (persist) {
    persistState();
  }

  if (render && changed) {
    renderDiagrams();
    refreshFocusedDiagramTheme();
  }
}

async function refreshFocusedDiagramTheme() {
  const focus = state.focus;
  if (!focus || focus.kind !== "diagram" || focus.error || !focus.source) {
    return;
  }

  try {
    const result = await mermaid.render(`${focus.diagramId}-focus-${state.renderRun}`, focus.source);
    if (state.focus !== focus) {
      return;
    }
    focus.svg = result.svg;
    focus.error = null;
    renderFocus();
  } catch (error) {
    if (state.focus !== focus) {
      return;
    }
    focus.svg = "";
    focus.error = error.message ?? String(error);
    focus.mode = "source";
    renderFocus();
  }
}

function restoreScrollSoon() {
  const scrollY = loadStoredState().scrollPositions?.[state.activePath] ?? window.scrollY;
  requestAnimationFrame(() => {
    window.scrollTo(0, scrollY);
    updateReadingStatus();
  });
}

function updateBrowserTitle() {
  document.title = browserTitle();
}

function browserTitle() {
  if (state.focus) {
    return `${focusBrowserTitle(state.focus.kind)} · ${activeDocumentTitle()} · ${APP_TITLE}`;
  }

  if (state.document && state.activePath) {
    return `${activeDocumentTitle()} · ${APP_TITLE}`;
  }

  if (state.loadError) {
    return `Could not open · ${APP_TITLE}`;
  }

  if (state.context && state.files.length) {
    return `No active document · ${APP_TITLE}`;
  }

  return APP_TITLE;
}

function activeDocumentTitle() {
  const title = String(state.document?.title ?? "").trim();
  return title || displayName(state.activePath) || APP_TITLE;
}

function focusBrowserTitle(kind) {
  if (kind === "table") {
    return "Table Focus";
  }
  if (kind === "code") {
    return "Code Focus";
  }
  return "Diagram Focus";
}

function displayName(filePath) {
  return filePath?.split("/").pop() ?? "danmd";
}

function dirname(filePath) {
  const parts = filePath?.split("/") ?? [];
  parts.pop();
  return parts.join("/");
}

function headingLevel(heading) {
  return Number.parseInt(heading.tagName.slice(1), 10);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}
