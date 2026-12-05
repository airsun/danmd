import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import strictAssert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { shouldOpenBrowser } from "../src/cli.mjs";
import { createLaunchContext, listContextDocumentFiles, listMarkdownFiles, listDocumentFiles } from "../src/files.mjs";
import { createHistoryStore } from "../src/history.mjs";
import { startServer } from "../src/server.mjs";
import { verifyHistoryStore } from "./verify-history.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const fixtureRoot = path.join(projectRoot, "tests", "fixtures");
const demoRoot = path.join(projectRoot, "examples", "demo-workspace");
const args = new Set(process.argv.slice(2));

const results = [];

async function main() {
  if (args.has("--history-security")) {
    await verifyHistoryHttpBoundary();
  } else if (args.has("--history-receipt")) {
    await verifyHistoryReadReceipt();
    await verifyHistoryPruneReceiptRace();
  } else if (args.has("--history-browser")) {
    await verifyHistoryBrowserOnly();
  } else if (args.has("--history-api")) {
    await verifyHistoryHttpBoundary();
    await verifyHistoryReadReceipt();
    await verifyHistoryPruneReceiptRace();
    await verifyHistoryServerApi();
  } else {
    results.push(["pass", await verifyHistoryStore()]);
    await verifyServerApi();
    await verifyHistoryHttpBoundary();
    await verifyHistoryReadReceipt();
    await verifyHistoryPruneReceiptRace();
    await verifyHistoryServerApi();
    await verifyCliSingleInstance();

    if (args.has("--browser")) {
      await verifyBrowser();
    } else if (args.has("--tsx-preview")) {
      await verifyTsxPreviewBrowserSmoke();
    } else {
      results.push(["skip", "Browser verification not requested; pass --browser or --tsx-preview to run it."]);
    }
  }

  for (const [status, message] of results) {
    const label = status === "pass" ? "PASS" : status === "skip" ? "SKIP" : "FAIL";
    console.log(`${label} ${message}`);
  }
}

async function verifyHistoryBrowserOnly() {
  const playwright = await loadPlaywright();
  if (!playwright) {
    throw new Error("Playwright is required for --history-browser verification");
  }
  const browser = await playwright.chromium.launch(browserLaunchOptions());
  try {
    await verifyHistoryBrowser(browser);
  } finally {
    await browser.close();
  }
}

async function verifyCliSingleInstance() {
  assert(shouldOpenBrowser({ open: true }, true), "CLI opens browser on first launch when opening is enabled");
  assert(!shouldOpenBrowser({ open: true }, false), "CLI does not open browser when reusing an existing service");
  assert(!shouldOpenBrowser({ open: false }, true), "CLI respects --no-open on first launch");
  assert(shouldOpenBrowser({ open: true, forceOpen: true }, false), "CLI --open can force browser opening when reusing a service");

  const runtimeDir = path.join(os.tmpdir(), `danmd-verify-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const env = {
    ...process.env,
    DANMD_RUNTIME_DIR: runtimeDir
  };

  try {
    const first = await runCliCommand([demoRoot, "--no-open"], env);
    assertEqual(first.code, 0, "first CLI launch exits successfully");
    const firstUrl = extractServiceUrl(first.stdout);

    const second = await runCliCommand([path.join(demoRoot, "architecture.md"), "--no-open"], env);
    assertEqual(second.code, 0, "second CLI launch exits successfully");
    const secondUrl = extractServiceUrl(second.stdout);
    assertEqual(secondUrl, firstUrl, "CLI reuses the same service URL");

    const context = await fetchJson(`${secondUrl}api/context`);
    assertEqual(context.mode, "file", "second CLI updates service context to file mode");
    assertEqual(context.defaultDocument, "architecture.md", "second CLI updates active document");

    const third = await runCliCommand([path.join(demoRoot, "CheckoutPanel.tsx"), "--no-open"], env);
    assertEqual(third.code, 0, "third CLI TSX launch exits successfully");
    const thirdUrl = extractServiceUrl(third.stdout);
    assertEqual(thirdUrl, firstUrl, "CLI reuses the same service URL for TSX source document");
    const sourceContext = await fetchJson(`${thirdUrl}api/context`);
    assertEqual(sourceContext.mode, "file", "TSX CLI launch uses file mode");
    assertEqual(sourceContext.defaultDocument, "CheckoutPanel.tsx", "TSX CLI launch updates active document");

    const stop = await runCliCommand(["--stop"], env);
    assertEqual(stop.code, 0, "CLI stop exits successfully");

    results.push(["pass", "CLI single background instance, one-line URL output, and context handoff"]);
  } finally {
    await fs.promises.rm(runtimeDir, { recursive: true, force: true });
  }
}

async function verifyServerApi() {
  const context = await createLaunchContext(fixtureRoot);
  const server = await startVerificationServer({ context, port: 0 });
  const baseUrl = `http://${server.host}:${server.port}`;

  try {
    const contextPayload = await fetchJson(`${baseUrl}/api/context`);
    assertEqual(contextPayload.mode, "directory", "context mode");
    assertEqual(contextPayload.defaultDocument, "README.md", "directory default document");

    const filesPayload = await fetchJson(`${baseUrl}/api/files`);
    const filePaths = filesPayload.files.map((file) => file.path);
    for (const expected of ["README.md", "plain.md", "large.md", "invalid.md", "tables.md", "code.md"]) {
      assert(filePaths.includes(expected), `files API includes ${expected}`);
    }
    assert(filePaths.includes("CheckoutPanel.tsx"), "files API includes TSX source document");
    const sourceEntry = filesPayload.files.find((file) => file.path === "CheckoutPanel.tsx");
    assertEqual(sourceEntry.kind, "source", "TSX file entry is marked as source");
    assertEqual(sourceEntry.language, "tsx", "TSX file entry reports tsx language");

    const readme = await fetchJson(`${baseUrl}/api/file?path=README.md`);
    assertEqual(readme.kind, "markdown", "Markdown file payload is marked as markdown");
    assertEqual(readme.language, "markdown", "Markdown file payload reports markdown language");
    assert(readme.content.includes("```mermaid"), "file API returns Markdown content");
    assert(typeof readme.readReceipt === "string" && readme.readReceipt.length >= 16, "successful file reads return an opaque History receipt");

    const tables = await fetchJson(`${baseUrl}/api/file?path=tables.md`);
    assert(tables.content.includes("| Route | Current Status |"), "file API returns table fixture content");

    const code = await fetchJson(`${baseUrl}/api/file?path=code.md`);
    assert(code.content.includes("```js"), "file API returns code fixture content");

    const tsx = await fetchJson(`${baseUrl}/api/file?path=CheckoutPanel.tsx`);
    assertEqual(tsx.kind, "source", "TSX file payload is marked as source");
    assertEqual(tsx.language, "tsx", "TSX file payload reports tsx language");
    assert(tsx.content.includes("window.__danmdTsxExecuted"), "file API returns TSX source content");
    assertEqual(tsx.title, "CheckoutPanel.tsx", "TSX file payload title uses filename");

    const html = await fetchText(`${baseUrl}/`);
    assert(html.includes("/app.js"), "index page references app module");
    assert(html.includes("/favicon.svg"), "index page references SVG favicon");

    const favicon = await fetchText(`${baseUrl}/favicon.svg`);
    assert(favicon.includes("<svg") && favicon.includes("viewBox=\"0 0 32 32\""), "SVG favicon is served");

    const markdownIt = await fetchText(`${baseUrl}/vendor/markdown-it.min.js`);
    assert(markdownIt.includes("markdownit"), "markdown-it vendor asset is served");

    const mermaid = await fetchText(`${baseUrl}/vendor/mermaid.esm.min.mjs`);
    assert(mermaid.includes("mermaid"), "mermaid vendor asset is served");

    const highlightCore = await fetchText(`${baseUrl}/vendor/highlight/es/core.min.js`);
    assert(highlightCore.includes("registerLanguage"), "Highlight.js core vendor asset is served");

    const highlightJs = await fetchText(`${baseUrl}/vendor/highlight/es/languages/javascript.min.js`);
    assert(highlightJs.includes("javascript"), "Highlight.js language vendor asset is served");

    const highlightTs = await fetchText(`${baseUrl}/vendor/highlight/es/languages/typescript.min.js`);
    assert(highlightTs.includes("typescript"), "Highlight.js TypeScript language vendor asset is served");

    const react = await fetchText(`${baseUrl}/vendor/react/umd/react.production.min.js`);
    assert(react.length > 1000, "React preview runtime vendor asset is served");

    const reactDom = await fetchText(`${baseUrl}/vendor/react-dom/umd/react-dom.production.min.js`);
    assert(reactDom.length > 1000, "ReactDOM preview runtime vendor asset is served");

    const babelStandalone = await fetchText(`${baseUrl}/vendor/babel/babel.min.js`);
    assert(babelStandalone.includes("Babel"), "Babel standalone preview transform vendor asset is served");

    await assertHttpStatus(`${baseUrl}/vendor/react/index.js`, 403, "React vendor serving rejects non-allowlisted assets");
    await assertHttpStatus(`${baseUrl}/vendor/react-dom/index.js`, 403, "ReactDOM vendor serving rejects non-allowlisted assets");
    await assertHttpStatus(`${baseUrl}/vendor/babel/package.json`, 403, "Babel vendor serving rejects non-allowlisted assets");

    results.push(["pass", "Server API, fixture discovery, file reads, and static assets"]);
  } finally {
    await server.close();
  }

  const fileContext = await createLaunchContext(path.join(fixtureRoot, "plain.md"));
  assertEqual(fileContext.mode, "file", "file launch mode");
  assertEqual(fileContext.defaultDocument, "plain.md", "file launch default document");
  const sourceFileContext = await createLaunchContext(path.join(fixtureRoot, "CheckoutPanel.tsx"));
  assertEqual(sourceFileContext.mode, "file", "TSX file launch mode");
  assertEqual(sourceFileContext.defaultDocument, "CheckoutPanel.tsx", "TSX file launch default document");
  results.push(["pass", "Single-file launch context"]);

  const sourceOnlyContext = await createLaunchContext(path.join(fixtureRoot, "source-only"));
  assertEqual(sourceOnlyContext.mode, "directory", "TSX-only directory launch mode");
  assertEqual(sourceOnlyContext.defaultDocument, "OnlySource.tsx", "TSX-only directory default document");
  const sourceOnlyFiles = await listContextDocumentFiles(sourceOnlyContext);
  assert(sourceOnlyFiles.some((file) => file.path === "OnlySource.tsx" && file.kind === "source"), "TSX-only directory exposes source document");
  results.push(["pass", "TSX-only directory launch context"]);

  const hiddenRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-hidden-file-"));
  try {
    const hiddenFile = path.join(hiddenRoot, ".draft.md");
    await fs.promises.writeFile(hiddenFile, "# Hidden Draft\n\nExplicit hidden file target.\n");
    await fs.promises.writeFile(path.join(hiddenRoot, "visible.md"), "# Visible\n");
    const hiddenContext = await createLaunchContext(hiddenFile);
    const hiddenFiles = await listContextDocumentFiles(hiddenContext);
    assert(
      hiddenFiles.some((file) => file.path === ".draft.md"),
      "file mode exposes explicit hidden Markdown document"
    );

    const hiddenOpenSpecFile = path.join(hiddenRoot, "openspec", "changes", "hidden-companion", ".claude", "notes.md");
    await fs.promises.mkdir(path.dirname(hiddenOpenSpecFile), { recursive: true });
    await fs.promises.writeFile(hiddenOpenSpecFile, "# Hidden Notes\n\nExplicit hidden-directory target.\n");
    const hiddenOpenSpecContext = await createLaunchContext(hiddenOpenSpecFile);
    const hiddenOpenSpecFiles = await listContextDocumentFiles(hiddenOpenSpecContext);
    assert(
      hiddenOpenSpecFiles.some((file) => file.path === ".claude/notes.md"),
      "file mode exposes explicit Markdown document inside hidden directories"
    );
    results.push(["pass", "Single-file launch includes explicit hidden Markdown targets"]);
  } finally {
    await fs.promises.rm(hiddenRoot, { recursive: true, force: true });
  }

  const restrictedRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-file-mode-restricted-"));
  const restrictedFile = path.join(restrictedRoot, "target.md");
  await fs.promises.writeFile(restrictedFile, "# Restricted File\n\nOpened by explicit file path.\n");
  let restrictedServer = null;
  try {
    await fs.promises.chmod(restrictedRoot, 0o300);
    const restrictedContext = await createLaunchContext(restrictedFile);
    assertEqual(restrictedContext.mode, "file", "restricted directory file launch mode");
    restrictedServer = await startVerificationServer({ context: restrictedContext, port: 0 });
    const restrictedUrl = `http://${restrictedServer.host}:${restrictedServer.port}`;
    const restrictedFiles = await fetchJson(`${restrictedUrl}/api/files`);
    assertEqual(restrictedFiles.files.length, 1, "file mode falls back to explicit document when directory scan is denied");
    assertEqual(restrictedFiles.files[0].path, "target.md", "file mode fallback exposes the requested Markdown file");
    assertEqual(restrictedFiles.files[0].kind, "markdown", "file mode fallback includes document kind");
    const restrictedDoc = await fetchJson(`${restrictedUrl}/api/file?path=target.md`);
    assert(restrictedDoc.content.includes("Opened by explicit file path."), "file mode fallback document remains readable");
    await assertRejects(
      () => createLaunchContext(restrictedRoot),
      "Open a specific Markdown file path",
      "directory launch explains permission fallback options"
    );
    results.push(["pass", "Single-file launch survives denied sibling-directory scan"]);
  } finally {
    if (restrictedServer) {
      await restrictedServer.close();
    }
    await fs.promises.chmod(restrictedRoot, 0o700).catch(() => {});
    await fs.promises.rm(restrictedRoot, { recursive: true, force: true });
  }

    const demoContext = await createLaunchContext(demoRoot);
    assertEqual(demoContext.defaultDocument, "README.md", "demo workspace default document");
    const demoFiles = await listMarkdownFiles(demoRoot);
    assert(
      demoFiles.some((file) => file.path === "decision-matrix.md"),
      "demo workspace includes table-heavy document"
    );
    assert(
      demoFiles.some((file) => file.path === "code-runbook.md"),
      "demo workspace includes code-heavy document"
    );
    const demoDocuments = await listDocumentFiles(demoRoot);
    assert(
      demoDocuments.some((file) => file.path === "CheckoutPanel.tsx" && file.kind === "source"),
      "demo workspace includes TSX source document"
    );
    results.push(["pass", "Product demo workspace launch context"]);
}

async function verifyHistoryHttpBoundary() {
  const context = await createLaunchContext(fixtureRoot);
  let wildcardServer = null;
  try {
    wildcardServer = await startVerificationServer({ context, host: "0.0.0.0", port: 0 });
  } catch (error) {
    assert(
      /loopback/i.test(error.message),
      `non-loopback bind fails with a clear local-only error: ${error.message}`
    );
  }
  if (wildcardServer) {
    await wildcardServer.close();
    throw new Error("startServer accepted wildcard bind host 0.0.0.0");
  }

  const server = await startVerificationServer({ context, port: 0 });
  const baseUrl = `http://${server.host}:${server.port}`;

  try {
    const filePayload = await fetchJson(`${baseUrl}/api/file?path=README.md`);
    const receipt = filePayload.readReceipt ?? "missing-read-receipt";
    const sameOriginHeaders = {
      "content-type": "application/json",
      origin: baseUrl,
      "sec-fetch-site": "same-origin"
    };
    const body = JSON.stringify({ receipt });
    const canonicalReadme = await fs.promises.realpath(path.join(fixtureRoot, "README.md"));
    const openBody = JSON.stringify({ path: canonicalReadme });

    await verifyIndependentCases([
      ["hostile Host is rejected", async () => {
        const response = await rawJsonRequest(`${baseUrl}/api/health`, {
          headers: { host: `attacker.example:${server.port}` }
        });
        assertEqual(response.status, 403, "non-loopback Host is rejected before routing");
      }],
      ["localhost Host is accepted", async () => {
        const response = await rawJsonRequest(`${baseUrl}/api/health`, {
          headers: { host: `localhost:${server.port}` }
        });
        assertEqual(response.status, 200, "localhost Host remains available");
      }],
      ["127/8 Host is accepted", async () => {
        const response = await rawJsonRequest(`${baseUrl}/api/health`, {
          headers: { host: `127.42.7.9:${server.port}` }
        });
        assertEqual(response.status, 200, "127/8 Host remains available");
      }],
      ["IPv6 loopback Host is accepted", async () => {
        const response = await rawJsonRequest(`${baseUrl}/api/health`, {
          headers: { host: `[::1]:${server.port}` }
        });
        assertEqual(response.status, 200, "IPv6 loopback Host remains available");
      }],
      ["cross-site Origin is rejected", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/record`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://attacker.example",
            "sec-fetch-site": "same-origin"
          },
          body
        }, 403);
      }],
      ["cross-site fetch metadata is rejected", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/record`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "sec-fetch-site": "cross-site"
          },
          body
        }, 403);
      }],
      ["non-JSON History mutation is rejected", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/record`, {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body
        }, 415);
      }],
      ["same-origin browser History mutation succeeds", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/record`, {
          method: "POST",
          headers: sameOriginHeaders,
          body
        }, 200);
      }],
      ["trusted local caller may omit browser origin headers", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({ receipt }), 200);
      }],
      ["cross-site Origin cannot open History", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/open`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://attacker.example",
            "sec-fetch-site": "same-origin"
          },
          body: openBody
        }, 403);
      }],
      ["cross-site fetch metadata cannot open History", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/open`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "sec-fetch-site": "cross-site"
          },
          body: openBody
        }, 403);
      }],
      ["non-JSON History open is rejected", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/open`, {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: openBody
        }, 415);
      }],
      ["same-origin browser History open succeeds", async () => {
        await assertJsonStatus(`${baseUrl}/api/history/open`, {
          method: "POST",
          headers: sameOriginHeaders,
          body: openBody
        }, 200);
      }]
    ]);

    results.push(["pass", "Loopback Host and same-origin JSON History mutation boundary"]);
  } finally {
    await server.close();
  }
}

async function verifyHistoryReadReceipt() {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-history-receipt-"));
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  await fs.promises.mkdir(projectA);
  await fs.promises.mkdir(projectB);
  const projectAReadme = path.join(projectA, "README.md");
  const projectBReadme = path.join(projectB, "README.md");
  const replaceable = path.join(projectA, "replaceable.md");
  const outsideTarget = path.join(projectB, "outside.md");
  await fs.promises.writeFile(projectAReadme, "# Project A\n");
  await fs.promises.writeFile(projectBReadme, "# Project B\n");
  await fs.promises.writeFile(replaceable, "# Read Before Replacement\n");
  await fs.promises.writeFile(outsideTarget, "# Outside Target Must Not Be Read\n");

  const context = await createLaunchContext(projectA);
  const server = await startVerificationServer({ context, port: 0 });
  const baseUrl = `http://${server.host}:${server.port}`;

  try {
    const projectAFile = await fetchJson(`${baseUrl}/api/file?path=README.md`);
    assert(
      typeof projectAFile.readReceipt === "string" && projectAFile.readReceipt.length >= 16,
      "successful file read returns an opaque receipt"
    );

    const replaceableFile = await fetchJson(`${baseUrl}/api/file?path=replaceable.md`);
    const canonicalReplaceable = await fs.promises.realpath(replaceable);
    const canonicalOutsideTarget = await fs.promises.realpath(outsideTarget);
    try {
      await fs.promises.rm(replaceable);
      await fs.promises.symlink(outsideTarget, replaceable);
      const replacementRecord = await fetchJson(
        `${baseUrl}/api/history/record`,
        jsonPost({ receipt: replaceableFile.readReceipt })
      );
      strictAssert.equal(replacementRecord.entries[0].path, canonicalReplaceable);
      strictAssert.equal(
        replacementRecord.entries.some((entry) => entry.path === canonicalOutsideTarget),
        false
      );
      const replacementSequence = replacementRecord.entries[0].sequence;
      const replacementRetry = await fetchJson(
        `${baseUrl}/api/history/record`,
        jsonPost({ receipt: replaceableFile.readReceipt })
      );
      strictAssert.equal(replacementRetry.entries[0].sequence, replacementSequence);
      strictAssert.equal(
        replacementRetry.entries.filter((entry) => entry.path === canonicalReplaceable).length,
        1
      );
      await assertJsonStatus(`${baseUrl}/api/file?path=replaceable.md`, {}, 403);
      await assertJsonStatus(
        `${baseUrl}/api/history/open`,
        jsonPost({ path: canonicalReplaceable }),
        403
      );
    } catch (error) {
      if (!["EACCES", "EPERM", "ENOTSUP"].includes(error.code)) {
        throw error;
      }
    }

    await assertJsonStatus(
      `${baseUrl}/api/history/record`,
      jsonPost({ path: "README.md" }),
      400
    );
    await assertJsonStatus(
      `${baseUrl}/api/history/record`,
      jsonPost({ receipt: "unknown-read-receipt" }),
      403
    );

    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: projectB }));
    const delayedRecord = await fetchJson(
      `${baseUrl}/api/history/record`,
      jsonPost({ receipt: projectAFile.readReceipt })
    );
    const canonicalProjectAReadme = await fs.promises.realpath(projectAReadme);
    strictAssert.equal(delayedRecord.entries[0].path, canonicalProjectAReadme);
    strictAssert.equal(delayedRecord.entries[0].contextPath, null);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/context`)).root, projectB);

    const firstSequence = delayedRecord.entries[0].sequence;
    const retriedRecord = await fetchJson(
      `${baseUrl}/api/history/record`,
      jsonPost({ receipt: projectAFile.readReceipt })
    );
    strictAssert.equal(retriedRecord.entries[0].sequence, firstSequence);
    strictAssert.equal(
      retriedRecord.entries.filter((entry) => entry.path === canonicalProjectAReadme).length,
      1
    );

    const projectBFile = await fetchJson(`${baseUrl}/api/file?path=README.md`);
    strictAssert.notEqual(projectBFile.readReceipt, projectAFile.readReceipt);
    const projectBRecord = await fetchJson(
      `${baseUrl}/api/history/record`,
      jsonPost({ receipt: projectBFile.readReceipt })
    );
    strictAssert.equal(projectBRecord.entries[0].path, await fs.promises.realpath(projectBReadme));
    strictAssert.equal(projectBRecord.entries[0].contextPath, "README.md");

    results.push(["pass", "Context-bound idempotent read receipts survive delayed record after retarget"]);
  } finally {
    await server.close();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
}

async function verifyHistoryPruneReceiptRace() {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-history-prune-race-"));
  const project = path.join(root, "project");
  const stateDir = path.join(root, "state");
  const stalePath = path.join(project, "stale.md");
  await fs.promises.mkdir(project);
  await fs.promises.writeFile(stalePath, "# Stale Receipt\n");
  const canonicalStalePath = await fs.promises.realpath(stalePath);

  const baseStore = createHistoryStore({ stateDir });
  let delayNextRecord = false;
  let releaseDelayedRecord = null;
  let delayedRecordStarted = null;
  let delayedRecordRequest = null;
  const recordGate = new Promise((resolve) => {
    releaseDelayedRecord = resolve;
  });
  const recordStarted = new Promise((resolve) => {
    delayedRecordStarted = resolve;
  });
  const historyStore = {
    ...baseStore,
    recordCanonical(canonicalPath) {
      if (delayNextRecord && canonicalPath === canonicalStalePath) {
        delayNextRecord = false;
        delayedRecordStarted();
        return recordGate.then(() => baseStore.recordCanonical(canonicalPath));
      }
      return baseStore.recordCanonical(canonicalPath);
    }
  };
  const context = await createLaunchContext(project);
  const server = await startServer({ context, port: 0, historyStore });
  const baseUrl = `http://${server.host}:${server.port}`;

  try {
    const seed = await fetchJson(`${baseUrl}/api/file?path=stale.md`);
    await fetchJson(`${baseUrl}/api/history/record`, jsonPost({ receipt: seed.readReceipt }));
    const delayedReceipt = await fetchJson(`${baseUrl}/api/file?path=stale.md`);
    const afterPruneReceipt = await fetchJson(`${baseUrl}/api/file?path=stale.md`);

    delayNextRecord = true;
    delayedRecordRequest = rawJsonRequest(
      `${baseUrl}/api/history/record`,
      jsonPost({ receipt: delayedReceipt.readReceipt })
    );
    await recordStarted;
    await fs.promises.rm(stalePath);

    const prune = await assertJsonStatus(
      `${baseUrl}/api/history/open`,
      jsonPost({ path: canonicalStalePath }),
      404
    );
    strictAssert.equal(prune.historyPruned, true);
    strictAssert.equal(prune.entries.some((entry) => entry.path === canonicalStalePath), false);

    const afterPruneResponse = await rawJsonRequest(
      `${baseUrl}/api/history/record`,
      jsonPost({ receipt: afterPruneReceipt.readReceipt })
    );
    releaseDelayedRecord();
    const delayedResponse = await delayedRecordRequest;
    strictAssert.equal(afterPruneResponse.status, 403);
    strictAssert.equal(delayedResponse.status, 403);
    strictAssert.equal(
      (await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === canonicalStalePath),
      false
    );

    results.push(["pass", "History prune invalidates delayed and outstanding read receipts"]);
  } finally {
    releaseDelayedRecord?.();
    await delayedRecordRequest?.catch(() => {});
    await server.close();
    await fs.promises.rm(root, { recursive: true, force: true });
  }
}

async function verifyHistoryServerApi() {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-history-api-"));
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  const stateDir = path.join(root, "state");
  await fs.promises.mkdir(projectA);
  await fs.promises.mkdir(projectB);
  await fs.promises.writeFile(path.join(projectA, "README.md"), "# Project A\n");
  await fs.promises.writeFile(path.join(projectA, "..draft.md"), "# Dot Draft\n");
  await fs.promises.writeFile(path.join(projectA, "View.tsx"), "export default function View() { return <main>A</main>; }\n");
  await fs.promises.writeFile(path.join(projectA, "Identity.md"), "# Original Identity\n");
  await fs.promises.writeFile(path.join(projectA, "notes.txt"), "unsupported\n");
  await fs.promises.writeFile(path.join(projectB, "README.md"), "# Project B\n");

  const historyStore = createHistoryStore({ stateDir });
  const context = await createLaunchContext(projectA);
  let server = await startServer({ context, port: 0, historyStore });
  let baseUrl = `http://${server.host}:${server.port}`;
  const servicePort = server.port;
  const projectAReadme = path.join(projectA, "README.md");
  const projectAView = path.join(projectA, "View.tsx");
  const projectAIdentity = path.join(projectA, "Identity.md");
  const projectBReadme = path.join(projectB, "README.md");
  const canonicalProjectB = await fs.promises.realpath(projectB);

  try {
    strictAssert.deepEqual((await fetchJson(`${baseUrl}/api/history`)).entries, []);
    const { history: first } = await readAndRecordHistory(baseUrl, "README.md");
    strictAssert.equal(first.entries[0].name, "README.md");
    strictAssert.equal(first.entries[0].contextPath, "README.md");
    strictAssert.equal(path.isAbsolute(first.entries[0].path), true);

    const { document: dottedDocument, history: dottedHistory } = await readAndRecordHistory(baseUrl, "..draft.md");
    strictAssert.equal(dottedDocument.title, "Dot Draft");
    strictAssert.equal(dottedHistory.entries[0].contextPath, "..draft.md");

    const { history: source } = await readAndRecordHistory(baseUrl, "View.tsx");
    strictAssert.equal(source.entries[0].name, "View.tsx");
    const storedProjectAView = source.entries[0].path;
    const { history: identity } = await readAndRecordHistory(baseUrl, "Identity.md");
    const storedProjectAIdentity = identity.entries[0].path;

    const unsupportedAlias = path.join(projectA, "unsupported-alias.md");
    try {
      await fs.promises.symlink(path.join(projectA, "notes.txt"), unsupportedAlias);
      await assertJsonStatus(`${baseUrl}/api/file?path=unsupported-alias.md`, {}, 400);
    } catch (error) {
      if (!["EACCES", "EPERM", "ENOTSUP"].includes(error.code)) {
        throw error;
      }
    }

    await assertJsonStatus(`${baseUrl}/api/file?path=${encodeURIComponent(projectAReadme)}`, {}, 400);
    await assertJsonStatus(`${baseUrl}/api/file?path=${encodeURIComponent("../project-b/README.md")}`, {}, 403);
    await assertJsonStatus(`${baseUrl}/api/file?path=notes.txt`, {}, 400);
    await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({ path: "README.md" }), 400);
    await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({}), 400);
    await assertJsonStatus(`${baseUrl}/api/history/open`, jsonPost({}), 400);
    await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({ receipt: 42 }), 400);
    await assertJsonStatus(`${baseUrl}/api/history/record`, jsonPost({ receipt: "not-issued" }), 403);
    await assertJsonStatus(`${baseUrl}/api/history/open`, jsonPost({ path: { absolute: projectAReadme } }), 400);
    await assertJsonStatus(`${baseUrl}/api/history`, jsonPost({}), 405);
    await assertJsonStatus(`${baseUrl}/api/history/record`, { method: "GET" }, 405);
    await assertJsonStatus(`${baseUrl}/api/history/open`, { method: "GET" }, 405);

    const symlinkPath = path.join(projectA, "linked-project-b.md");
    try {
      await fs.promises.symlink(projectBReadme, symlinkPath);
      await assertJsonStatus(`${baseUrl}/api/file?path=linked-project-b.md`, {}, 403);
    } catch (error) {
      if (!["EACCES", "EPERM", "ENOTSUP"].includes(error.code)) {
        throw error;
      }
    }

    await fs.promises.rm(projectAIdentity);
    try {
      await fs.promises.symlink(projectBReadme, projectAIdentity);
      const contextBeforeIdentityOpen = await fetchJson(`${baseUrl}/api/context`);
      const replacedIdentity = await assertJsonStatus(
        `${baseUrl}/api/history/open`,
        jsonPost({ path: storedProjectAIdentity }),
        403
      );
      strictAssert.equal(replacedIdentity.historyPruned, undefined);
      strictAssert.equal((await fetchJson(`${baseUrl}/api/context`)).root, contextBeforeIdentityOpen.root);
      strictAssert.equal(
        (await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === storedProjectAIdentity),
        true
      );
    } catch (error) {
      if (!["EACCES", "EPERM", "ENOTSUP"].includes(error.code)) {
        throw error;
      }
    }

    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: projectB }));
    const { history: projectBHistory } = await readAndRecordHistory(baseUrl, "README.md");
    const storedProjectBPath = projectBHistory.entries[0].path;
    strictAssert.equal(storedProjectBPath, await fs.promises.realpath(projectBReadme));
    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: projectA }));

    const opened = await fetchJson(`${baseUrl}/api/history/open`, jsonPost({ path: storedProjectBPath }));
    strictAssert.equal(server.port, servicePort);
    strictAssert.equal(opened.context.root, canonicalProjectB);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/context`)).root, canonicalProjectB);
    const afterHistoryOpen = await fetchJson(`${baseUrl}/api/history`);
    strictAssert.equal(afterHistoryOpen.entries.find((entry) => entry.path === storedProjectBPath).contextPath, "README.md");

    const beforeRestart = afterHistoryOpen.entries.map((entry) => ({ path: entry.path, sequence: entry.sequence }));
    await server.close();
    server = null;
    const restartedContext = await createLaunchContext(projectB);
    server = await startServer({
      context: restartedContext,
      port: 0,
      historyStore: createHistoryStore({ stateDir })
    });
    baseUrl = `http://${server.host}:${server.port}`;
    const afterRestart = (await fetchJson(`${baseUrl}/api/history`)).entries
      .map((entry) => ({ path: entry.path, sequence: entry.sequence }));
    strictAssert.deepEqual(afterRestart, beforeRestart);

    await fs.promises.rm(projectAView);
    const staleBeforeOpen = await fetchJson(`${baseUrl}/api/history`);
    strictAssert.equal(staleBeforeOpen.entries.some((entry) => entry.path === storedProjectAView), true);
    const stale = await assertJsonStatus(
      `${baseUrl}/api/history/open`,
      jsonPost({ path: storedProjectAView }),
      404
    );
    strictAssert.equal(stale.historyPruned, true);
    strictAssert.equal(stale.entries.some((entry) => entry.path === storedProjectAView), false);

    await fs.promises.chmod(projectBReadme, 0o000);
    try {
      const denied = await assertJsonStatus(
        `${baseUrl}/api/history/open`,
        jsonPost({ path: storedProjectBPath }),
        403
      );
      strictAssert.equal(denied.historyPruned, undefined);
    } finally {
      await fs.promises.chmod(projectBReadme, 0o600);
    }
    const afterDeniedOpen = await fetchJson(`${baseUrl}/api/history`);
    strictAssert.equal(afterDeniedOpen.entries.some((entry) => entry.path === storedProjectBPath), true);

    const unrecorded = path.join(projectA, "unrecorded.md");
    await fs.promises.writeFile(unrecorded, "# Unrecorded\n");
    await assertJsonStatus(`${baseUrl}/api/history/open`, jsonPost({ path: unrecorded }), 403);

    results.push(["pass", "History HTTP API, shared readable-path boundary, persistence, pruning, and retargeting"]);
  } finally {
    await server?.close();
    await fs.promises.chmod(projectBReadme, 0o600).catch(() => {});
    await fs.promises.rm(root, { recursive: true, force: true });
  }
}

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

async function assertRejects(fn, expectedMessage, message) {
  try {
    await fn();
  } catch (error) {
    assert(String(error.message ?? error).includes(expectedMessage), message);
    return;
  }
  throw new Error(`Assertion failed: ${message}`);
}

async function verifyBrowser() {
  const playwright = await loadPlaywright();
  if (!playwright) {
    throw new Error("Playwright is required for --browser verification");
  }

  const relatedFixture = await createRelatedDocsFixture();
  const context = await createLaunchContext(demoRoot);
  const server = await startVerificationServer({ context, port: 0 });
  const baseUrl = `http://${server.host}:${server.port}`;
  const browser = await playwright.chromium.launch(browserLaunchOptions());

  try {
    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 940 },
      permissions: ["clipboard-read", "clipboard-write"],
      colorScheme: "light"
    });
    const page = await desktopContext.newPage();
    await page.goto(baseUrl, { waitUntil: "networkidle" });

    await page.evaluate((root) => {
      localStorage.setItem(`danmd:v1:${root}`, JSON.stringify({
        activePath: "architecture.md",
        openDocs: ["architecture.md"]
      }));
      window.__danmdContextReloadMarker = "before-open";
    }, context.root);
    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: path.join(demoRoot, "README.md") }),
      headers: { "content-type": "application/json" }
    });
    await page.waitForFunction(() => window.__danmdContextReloadMarker !== "before-open", null, { timeout: 5000 });
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    await waitForDocPath(page, "README.md");
    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: demoRoot }),
      headers: { "content-type": "application/json" }
    });
    await page.evaluate((root) => {
      localStorage.removeItem(`danmd:v1:${root}`);
    }, context.root);
    await page.reload({ waitUntil: "networkidle" });

    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    assertEqual(await page.title(), "Checkout Intelligence Brief · danmd", "browser title uses current document title");
    await waitForDocPath(page, "README.md");
    await expectReadingCount(page, 1);
    const initialBarState = await page.evaluate(() => {
      const bar = document.querySelector(".reading-bar");
      const line = document.querySelector(".reading-progress");
      const reader = document.querySelector(".reader");
      const rail = document.querySelector(".reading-rail");
      const railHeading = document.querySelector(".rail-heading");
      const railDoc = document.querySelector(".rail-doc");
      const docIdentity = document.querySelector(".reading-doc-identity");
      const preferences = document.querySelector(".reader-preferences");
      const zenButton = document.querySelector(".zen-mode-button");
      const renderingButton = document.querySelector(".rendering-menu-button");
      const themeButton = document.querySelector(".reader-preferences .theme-menu-button");
      const body = document.querySelector(".markdown-body");
      const barRect = bar.getBoundingClientRect();
      const lineRect = line.getBoundingClientRect();
      const readerRect = reader.getBoundingClientRect();
      const railRect = rail.getBoundingClientRect();
      const railHeadingRect = railHeading.getBoundingClientRect();
      const railDocRect = railDoc.getBoundingClientRect();
      const identityRect = docIdentity.getBoundingClientRect();
      const preferencesRect = preferences.getBoundingClientRect();
      const bodyRect = body.getBoundingClientRect();
      const bodyStyle = getComputedStyle(body);
      const bodyContentLeft = bodyRect.left + Number.parseFloat(bodyStyle.paddingLeft);
      return {
        sectionStatusCount: document.querySelectorAll("#section-status").length,
        currentDocButtonCount: document.querySelectorAll(".current-doc-button").length,
        renderingControlCount: document.querySelectorAll(".rendering-menu-button").length,
        themeControlCount: document.querySelectorAll(".reader-preferences .theme-menu-button").length,
        renderingText: renderingButton.textContent,
        themeText: themeButton.textContent,
        renderingButtonWidth: Math.round(renderingButton.getBoundingClientRect().width),
        themeButtonWidth: Math.round(themeButton.getBoundingClientRect().width),
        renderingIconCount: renderingButton.querySelectorAll("svg").length,
        themeIconCount: themeButton.querySelectorAll("svg").length,
        preferenceBorders: [zenButton, renderingButton, themeButton]
          .map((button) => getComputedStyle(button).borderTopWidth),
        preferenceRadii: [zenButton, renderingButton, themeButton]
          .map((button) => Number.parseFloat(getComputedStyle(button).borderTopLeftRadius)),
        openDocumentsControlCount: document.querySelectorAll(".open-docs-button").length,
        docIdentityText: docIdentity.textContent,
        docIdentityCursor: getComputedStyle(docIdentity).cursor,
        progressStatusCount: document.querySelectorAll("#progress-status").length,
        progressLineCount: document.querySelectorAll(".reading-progress").length,
        barBorderBottom: getComputedStyle(bar).borderBottomWidth,
        lineHeight: getComputedStyle(line).height,
        barLeft: Math.round(barRect.left),
        barRight: Math.round(barRect.right),
        barBottom: Math.round(barRect.bottom),
        lineBottom: Math.round(lineRect.bottom),
        readerLeft: Math.round(readerRect.left),
        readerRight: Math.round(readerRect.right),
        railRight: Math.round(railRect.right),
        railHeadingTop: Math.round(railHeadingRect.top),
        railDocTop: Math.round(railDocRect.top),
        identityLeft: Math.round(identityRect.left),
        identityTop: Math.round(identityRect.top),
        preferencesRight: Math.round(preferencesRect.right),
        bodyContentLeft: Math.round(bodyContentLeft),
        bodyTop: Math.round(bodyRect.top)
      };
    });
    assertEqual(initialBarState.sectionStatusCount, 0, "reading bar no longer carries section state");
    assertEqual(initialBarState.currentDocButtonCount, 0, "reading bar no longer carries hoverable document identity");
    assertEqual(initialBarState.renderingControlCount, 1, "reading bar exposes one rendering mode control");
    assertEqual(initialBarState.themeControlCount, 1, "reading bar exposes one theme preference control");
    assert(initialBarState.renderingText.includes("Standard"), "fresh reader starts in Standard rendering mode");
    assert(initialBarState.themeText.includes("System"), "theme preference is visible in the reading bar");
    assert(initialBarState.renderingButtonWidth <= 40, "rendering mode control is a compact icon button");
    assert(initialBarState.themeButtonWidth <= 40, "theme preference control is a compact icon button");
    assertEqual(initialBarState.renderingIconCount, 1, "rendering mode control uses an icon");
    assertEqual(initialBarState.themeIconCount, 1, "theme preference control uses an icon");
    assert(initialBarState.preferenceBorders.every((border) => border === "0px"), "reader preference icons have no circular outline");
    assert(initialBarState.preferenceRadii.every((radius) => radius <= 2), "reader preference icons use low-radius hit areas");
    assertEqual(initialBarState.openDocumentsControlCount, 0, "reading bar removes the duplicate Documents control");
    assert(initialBarState.docIdentityText.includes("Checkout Intelligence Brief"), "reader column line carries document name");
    assert(initialBarState.docIdentityText.includes("README.md"), "reader column line carries document path");
    assertEqual(initialBarState.docIdentityCursor, "auto", "reader column document identity is static rather than a hoverable control");
    assertEqual(initialBarState.progressStatusCount, 0, "progress percent is not rendered inside Open control");
    assertEqual(initialBarState.progressLineCount, 1, "reading bar exposes a single progress line");
    assertEqual(initialBarState.barBorderBottom, "1px", "batch4 reading bar keeps a single sticky strip boundary");
    assertEqual(initialBarState.lineHeight, "1px", "reading progress is a hairline boundary");
    assert(initialBarState.readerLeft - initialBarState.barLeft <= 32, "reading bar only uses a modest left safety bleed");
    assert(initialBarState.barRight - initialBarState.readerRight <= 32, "reading bar only uses a modest right safety bleed");
    assert(initialBarState.railRight <= initialBarState.barLeft, "reading rail remains outside the reading bar area");
    assert(Math.abs(initialBarState.barBottom - initialBarState.lineBottom) <= 1, "reading progress sits on the bottom edge of the batch4 bar");
    assert(
      initialBarState.bodyContentLeft - initialBarState.readerLeft >= 56
        && initialBarState.bodyContentLeft - initialBarState.readerLeft <= 72,
      "desktop reading content uses a compact leading gutter after the rail"
    );
    assert(
      Math.abs(initialBarState.identityLeft - initialBarState.bodyContentLeft) <= 2,
      "reading bar identity shares the document content left edge"
    );
    assert(initialBarState.identityTop < initialBarState.bodyTop, "reader column identity sits above the Markdown content");
    assert(initialBarState.preferencesRight <= initialBarState.barRight, "desktop reader preferences stay inside the reading bar");
    assert(initialBarState.railDocTop > initialBarState.railHeadingTop, "reading rail document list follows the rail section heading");
    await page.setViewportSize({ width: 681, height: 940 });
    const compactDesktopState = await page.evaluate(() => {
      const body = document.querySelector(".markdown-body");
      const identity = document.querySelector(".reading-doc-identity");
      const preferences = document.querySelector(".reader-preferences");
      const bodyRect = body.getBoundingClientRect();
      const bodyStyle = getComputedStyle(body);
      return {
        bodyContentWidth: Math.round(
          bodyRect.width
          - Number.parseFloat(bodyStyle.paddingLeft)
          - Number.parseFloat(bodyStyle.paddingRight)
        ),
        controlsGap: Math.round(preferences.getBoundingClientRect().left - identity.getBoundingClientRect().right),
        pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1
      };
    });
    assert(compactDesktopState.bodyContentWidth >= 260, "compact desktop keeps a usable prose width above the mobile breakpoint");
    assert(compactDesktopState.controlsGap >= 8, "compact desktop keeps reading controls clear of document identity");
    assert(compactDesktopState.pageFits, "compact desktop left alignment does not create page overflow");
    await page.setViewportSize({ width: 1440, height: 940 });
    const initialRailState = await page.evaluate(() => {
      const readingPaths = [...document.querySelectorAll(".rail-doc [data-doc-path]")]
        .map((node) => node.getAttribute("data-doc-path"));
      const relatedPaths = [...document.querySelectorAll(".rail-related[data-doc-path]")]
        .map((node) => node.getAttribute("data-doc-path"));
      const rail = document.querySelector(".reading-rail");
      const reader = document.querySelector(".reader");
      return {
        readingPaths,
        relatedPaths,
        railRight: Math.round(rail.getBoundingClientRect().right),
        readerLeft: Math.round(reader.getBoundingClientRect().left)
      };
    });
    assertEqual(initialRailState.readingPaths.length, 1, "reading rail starts with one active document");
    assert(initialRailState.readingPaths.includes("README.md"), "reading rail includes README as active reading document");
    assert(initialRailState.relatedPaths.includes("architecture.md"), "related docs include same-directory Markdown companion");
    assert(initialRailState.relatedPaths.includes("CheckoutPanel.tsx"), "related docs include same-directory TSX source companion");
    assert(!initialRailState.relatedPaths.includes("README.md"), "related docs exclude current Reading List document");
    assert(initialRailState.railRight <= initialRailState.readerLeft, "reading rail sits to the left of the reader");
    await assertNoTsxPreviewRuntimeSurface(page, "Markdown document");

    await assertReadingPreference(page, "standard");
    assertEqual(await page.locator(".zen-mode-button").count(), 1, "reading bar exposes one Zen mode control");
    const initialZenButtonState = await page.$eval(".zen-mode-button", (button) => ({
      label: button.getAttribute("aria-label"),
      pressed: button.getAttribute("aria-pressed"),
      iconCount: button.querySelectorAll("svg").length
    }));
    assertEqual(initialZenButtonState.label, "Enter Zen mode", "Standard mode labels the Zen entry action");
    assertEqual(initialZenButtonState.pressed, "false", "Standard mode exposes unpressed Zen state");
    assertEqual(initialZenButtonState.iconCount, 1, "Zen control uses an icon");

    const zenEntryState = await page.evaluate(() => {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, Math.min(160, maxScroll));
      return {
        activePath: document.querySelector(".rail-doc.is-current [data-doc-path]")?.getAttribute("data-doc-path") ?? "",
        scrollY: Math.round(window.scrollY)
      };
    });
    await page.click(".zen-mode-button");
    await assertReadingPreference(page, "zen");
    const afterZenEntry = await page.evaluate(() => ({
      activePath: document.querySelector(".rail-doc.is-current [data-doc-path]")?.getAttribute("data-doc-path") ?? "",
      scrollY: Math.round(window.scrollY),
      pressed: document.querySelector(".zen-mode-button")?.getAttribute("aria-pressed"),
      label: document.querySelector(".zen-mode-button")?.getAttribute("aria-label")
    }));
    assertEqual(afterZenEntry.activePath, zenEntryState.activePath, "entering Zen preserves the active document");
    assert(Math.abs(afterZenEntry.scrollY - zenEntryState.scrollY) <= 1, "entering Zen preserves document scroll position");
    assertEqual(afterZenEntry.pressed, "true", "Zen mode exposes pressed control state");
    assertEqual(afterZenEntry.label, "Exit Zen mode", "Zen mode labels the exit action");

    await openDocument(page, "architecture.md");
    await waitForDocPath(page, "architecture.md");
    await assertReadingPreference(page, "zen");
    await page.reload({ waitUntil: "networkidle" });
    await waitForDocPath(page, "architecture.md");
    await assertReadingPreference(page, "zen");
    await page.keyboard.press("z");
    await assertReadingPreference(page, "standard");
    await page.keyboard.press("Z");
    await assertReadingPreference(page, "zen");

    await page.evaluate(() => {
      const input = document.createElement("input");
      input.id = "zen-shortcut-input";
      input.setAttribute("aria-label", "Zen shortcut editing guard");
      document.body.append(input);
      input.focus();
    });
    await page.keyboard.press("Z");
    await assertReadingPreference(page, "zen");
    await page.evaluate(() => document.querySelector("#zen-shortcut-input")?.remove());
    await page.dispatchEvent(".zen-top-intent", "pointerover");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    await page.keyboard.press("Escape");
    await assertReadingPreference(page, "standard");
    await closeReadingEntry(page, "architecture.md");
    await waitForDocPath(page, "README.md");

    await page.click(".zen-mode-button");
    await assertReadingPreference(page, "zen");
    const idleZen = await readZenChromeState(page);
    assertEqual(idleZen.exposure, "idle", "desktop Zen starts with idle chrome exposure");
    assertEqual(idleZen.rootRailPinned, "false", "desktop Zen starts unpinned");
    assertEqual(idleZen.mobileRailOpen, "false", "desktop Zen starts without a mobile drawer state");

    const idleLayout = await readZenChromeLayout(page);
    assert(idleLayout.singleColumn, `idle Zen uses one reader column (${idleLayout.gridTemplateColumns})`);
    assert(!idleLayout.barVisible, "idle Zen hides the reading bar");
    assert(!idleLayout.railVisible, "idle Zen hides the Reading rail");
    assertEqual(await page.locator(".reading-rail").evaluate((rail) => getComputedStyle(rail).pointerEvents), "none", "hidden desktop Zen rail cannot receive drops");
    const readingBeforeHiddenDrop = await page.locator(".rail-doc").count();
    await dropFilesOnRail(page, [
      { name: "hidden.md", type: "text/markdown", content: "# Hidden\n" }
    ], ".reader");
    assertEqual(await page.locator(".rail-doc").count(), readingBeforeHiddenDrop, "hidden Zen rail does not act as a page-wide drop target");
    assert(!idleLayout.brandVisible, "idle Zen hides danmd brand chrome");
    assertEqual(idleLayout.visibleCountSignals, 0, "idle Zen hides Reading and Related counts");
    assertEqual(idleLayout.visibleDocSignals, 0, "idle Zen hides document icons");
    assert(idleLayout.progressVisible, "idle Zen keeps a progress hairline");
    assert(idleLayout.progressHeight <= 2, `progress hairline is at most 2 px (${idleLayout.progressHeight})`);
    assert(idleLayout.leftSignalVisible, "idle Zen keeps a left-edge signal");
    assert(idleLayout.leftSignalWidth <= 2, `left signal is at most 2 px wide (${idleLayout.leftSignalWidth})`);
    assert(idleLayout.leftSignalHeight <= 40, `left signal is at most 40 px tall (${idleLayout.leftSignalHeight})`);
    assertEqual(idleLayout.topIntentHeight, 16, "desktop top intent zone is exactly 16 px tall");
    assertEqual(idleLayout.leftIntentWidth, 16, "desktop left intent zone is exactly 16 px wide");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reducedMotionTopBar = await page.evaluate(() => getComputedStyle(document.querySelector(".reading-bar")).transitionDuration);
    assertEqual(reducedMotionTopBar, "0s", "reduced-motion Zen reading bar transition is disabled");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    const finalDesktopIdle = await readZenChromeLayout(page);
    assert(!finalDesktopIdle.barVisible && !finalDesktopIdle.railVisible, "desktop idle screenshot is captured only after chrome is latent");
    await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-idle.png", fullPage: false });

    const baselineBody = { left: idleLayout.bodyLeft, width: idleLayout.bodyWidth, scrollY: idleLayout.scrollY };

    await page.hover(".zen-top-intent");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
    await page.waitForFunction(() => document.querySelector(".reading-bar").getBoundingClientRect().top >= 0);
    const topLayout = await readZenChromeLayout(page);
    assert(topLayout.barVisible, "top intent reveals the reading bar");
    assert(topLayout.barHeight <= 48, `Deep Zen top bar is at most 48 px (${topLayout.barHeight})`);
    assert(!topLayout.railVisible, "top intent does not reveal the rail");
    assertEqual(topLayout.bodyLeft, baselineBody.left, "top overlay does not move document content");
    assertEqual(topLayout.bodyWidth, baselineBody.width, "top overlay does not resize document content");
    assertEqual(topLayout.scrollY, baselineBody.scrollY, "top overlay preserves document scroll");
    await waitForCompositorSettle(page);
    await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-top.png", fullPage: false });

    await page.hover(".zen-left-intent");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await page.waitForFunction(() => document.querySelector(".reading-rail").getBoundingClientRect().left >= 0);
    await page.waitForFunction(() => document.querySelector(".reading-bar").getBoundingClientRect().bottom <= 0);
    const railLayout = await readZenChromeLayout(page);
    assert(railLayout.railVisible, "left intent reveals the Reading rail");
    assert(railLayout.railWidth <= 296, `Deep Zen rail is at most 296 px (${railLayout.railWidth})`);
    assert(!railLayout.barVisible, "left intent hides unpinned top chrome");
    assertEqual(railLayout.bodyLeft, baselineBody.left, "rail overlay does not move document content");
    assertEqual(railLayout.bodyWidth, baselineBody.width, "rail overlay does not resize document content");
    assertEqual(railLayout.scrollY, baselineBody.scrollY, "rail overlay preserves document scroll");
    await dropFilesOnRail(page, [
      { name: "visible.md", type: "text/markdown", content: "# Visible\n" }
    ], ".reading-rail", ["dragenter", "dragover"]);
    assertEqual(await page.locator(".reading-rail.is-drop-active").count(), 1, "revealed Zen rail accepts drag intent");
    await dropFilesOnRail(page, [
      { name: "visible.md", type: "text/markdown", content: "# Visible\n" }
    ], ".reading-rail", ["dragleave"]);
    await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-rail.png", fullPage: false });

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
    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForTimeout(240);
    assertEqual((await readZenChromeState(page)).exposure, "rail", "returning during the grace period cancels the pending rail collapse");
    await page.evaluate(() => {
      const intent = document.querySelector(".zen-left-intent");
      const body = document.querySelector(".markdown-body");
      intent.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: body }));
    });
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");

    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await page.click(".rail-related[data-doc-path='architecture.md']");
    await waitForDocPath(page, "architecture.md");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    await assertReadingPreference(page, "zen");
    const architectureSavedScrollY = await page.evaluate(() => {
      window.scrollTo(0, Math.min(360, document.documentElement.scrollHeight - window.innerHeight));
      return window.scrollY;
    });
    assert(architectureSavedScrollY > 0, "Related document has a nonzero scroll position to restore");
    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await page.click(".rail-doc [data-doc-path='README.md']");
    await waitForDocPath(page, "README.md");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await page.click(".rail-doc [data-doc-path='architecture.md']");
    await waitForDocPath(page, "architecture.md");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    await assertScrollRestored(page, architectureSavedScrollY, "unpinned rail selection restores the destination document scroll");
    await assertReadingPreference(page, "zen");
    await openDocument(page, "README.md");
    await waitForDocPath(page, "README.md");
    await closeReadingEntry(page, "architecture.md");

    await page.focus(".zen-mode-button");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
    await page.waitForFunction(() => document.querySelector(".reading-bar").getBoundingClientRect().top >= 0);
    assert((await readZenChromeLayout(page)).barVisible, "keyboard focus reveals top chrome before use");

    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await page.waitForFunction(() => document.querySelector(".reading-rail").getBoundingClientRect().left >= 0);
    await page.click(".rail-pin-button");
    assertEqual((await readZenChromeState(page)).pinPressed, "true", "pin state is exposed accessibly");
    await page.dispatchEvent(".zen-top-intent", "pointerover");
    await page.waitForFunction(() => document.querySelector(".reading-bar").getBoundingClientRect().top >= 0);
    const pinnedCoexistence = await readZenChromeLayout(page);
    assert(pinnedCoexistence.barVisible && pinnedCoexistence.railVisible, "pinned rail is the sole top/rail coexistence exception");
    await waitForCompositorSettle(page);
    await page.screenshot({ path: "/tmp/danmd-deep-zen-desktop-pinned.png", fullPage: false });
    await page.click(".rail-pin-button");
    assertEqual((await readZenChromeState(page)).pinPressed, "false", "pin control returns the rail to transient behavior when deactivated");
    await waitForCompositorSettle(page);
    const unpinnedLayout = await readZenChromeLayout(page);
    assert(unpinnedLayout.barVisible && !unpinnedLayout.railVisible, "unpin restores mutually exclusive top chrome");
    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await page.click(".rail-pin-button");
    assertEqual((await readZenChromeState(page)).pinPressed, "true", "pin control can be reactivated for the Escape path");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    const afterPinnedEscape = await readZenChromeState(page);
    assertEqual(afterPinnedEscape.pinPressed, "false", "Escape unpins the rail before exiting Zen");
    await assertReadingPreference(page, "zen");
    assertEqual(await page.evaluate(() => document.activeElement?.classList.contains("reader")), true, "Escape returns focus to the reader");

    await page.dispatchEvent(".zen-top-intent", "pointerover");
    await page.locator("[data-focus-diagram='diagram-0']").scrollIntoViewIfNeeded();
    const diagramScrollBeforeFocus = await page.evaluate(() => window.scrollY);
    await page.click("[data-focus-diagram='diagram-0']");
    await page.waitForSelector(".focus-layer");
    assertEqual((await readZenChromeState(page)).exposure, "idle", "object Focus returns unpinned chrome to idle");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".focus-layer", { state: "detached" });
    await assertScrollRestored(page, diagramScrollBeforeFocus, "Diagram Focus restores the exact pre-open document scroll");
    await assertReadingPreference(page, "zen");

    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.querySelector(".reading-rail").getBoundingClientRect().left >= 0);
    await page.click(".rail-pin-button");
    await page.click("[data-focus-diagram='diagram-0']");
    await page.waitForSelector(".focus-layer");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".focus-layer", { state: "detached" });
    assertEqual((await readZenChromeState(page)).pinPressed, "true", "object Focus preserves an explicit rail pin");
    await page.keyboard.press("Escape");

    await page.dispatchEvent(".zen-top-intent", "pointerover");
    await page.setViewportSize({ width: 390, height: 760 });
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    const mobileAfterResize = await readZenChromeState(page);
    assertEqual(mobileAfterResize.pinPressed, "false", "crossing the mobile breakpoint clears incompatible pin state");
    assertEqual(mobileAfterResize.mobileRailOpen, "false", "crossing the breakpoint closes transient drawer state");
    await page.setViewportSize({ width: 1440, height: 900 });

    await openDocument(page, "README.md");
    await waitForDocPath(page, "README.md");
    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.querySelector(".reading-rail").getBoundingClientRect().left >= 0);
    await page.click(".rail-pin-button");
    await page.reload({ waitUntil: "networkidle" });
    await waitForDocPath(page, "README.md");
    await assertReadingPreference(page, "zen");
    const reloadedDeepZen = await readZenChromeState(page);
    assertEqual(reloadedDeepZen.exposure, "idle", "reload restores Zen into idle exposure");
    assertEqual(reloadedDeepZen.pinPressed, "false", "reload does not persist rail pinning");
    assertEqual(reloadedDeepZen.mobileRailOpen, "false", "reload does not persist drawer state");

    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.hover(".markdown-body");
    await page.waitForTimeout(120);
    await page.dispatchEvent(".zen-top-intent", "pointerover");
    await page.waitForFunction(() => document.querySelector(".reading-bar").getBoundingClientRect().top >= 0);
    await page.click(".theme-menu-button");
    await page.waitForTimeout(450);
    assertEqual(await page.getAttribute(".theme-menu-button", "aria-expanded"), "true", "rerender cancels stale rail collapse without closing the active top menu");
    assertEqual((await readZenChromeState(page)).exposure, "top", "stale rail timer cannot overwrite newer top exposure");

    await clickZenMode(page);
    await assertReadingPreference(page, "standard");

    await openDocument(page, "CheckoutPanel.tsx");
    await waitForDocPath(page, "CheckoutPanel.tsx");
    await waitForTsxPreview(page, {
      expectedText: "Checkout Signal Panel",
      hostMarker: "__danmdTsxExecuted",
      iframeMarkerValue: "demo tsx executed"
    });
    const sourceDocumentState = await page.evaluate(() => {
      const documentBody = document.querySelector(".markdown-body.tsx-document");
      const frame = document.querySelector(".tsx-document-frame");
      return {
        markdownBodyCount: document.querySelectorAll(".markdown-body.tsx-document").length,
        sourceDocumentCount: document.querySelectorAll(".source-document").length,
        sourceCopyCount: document.querySelectorAll("[data-copy-source]").length,
        sourceLanguage: documentBody?.dataset.sourceLanguage,
        sourceKind: documentBody?.dataset.documentKind,
        pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
        frameBorder: frame ? getComputedStyle(frame).borderTopWidth : "",
        frameHeight: frame?.getBoundingClientRect().height ?? 0,
        executedMarker: window.__danmdTsxExecuted ?? null
      };
    });
    assertEqual(sourceDocumentState.markdownBodyCount, 1, "file-level TSX renders in the same Markdown body slot");
    assertEqual(sourceDocumentState.sourceDocumentCount, 0, "file-level TSX does not render a source document panel below");
    assertEqual(sourceDocumentState.sourceCopyCount, 0, "file-level TSX does not show source copy controls by default");
    assertEqual(sourceDocumentState.sourceKind, "source", "rendered TSX document marks document kind");
    assertEqual(sourceDocumentState.sourceLanguage, "tsx", "rendered TSX document marks TSX language");
    assert(sourceDocumentState.pageFits, "rendered TSX document does not create page-level horizontal overflow");
    assertEqual(sourceDocumentState.frameBorder, "0px", "rendered TSX document iframe has no visible frame border");
    assert(sourceDocumentState.frameHeight > 240, "rendered TSX document iframe grows to the rendered content");
    assertEqual(sourceDocumentState.executedMarker, null, "opening TSX source document does not execute module code in the host reader");
    await page.screenshot({ path: "/tmp/danmd-source-tsx-desktop.png", fullPage: false });
    await closeReadingEntry(page, "CheckoutPanel.tsx");
    await waitForDocPath(page, "README.md");
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    await expectReadingCount(page, 1);

    await assertThemeState(page, { preference: "system", resolved: "light" });
    await page.waitForSelector(".markdown-body");
    await page.waitForSelector(".mermaid-figure svg", { timeout: 10000 });
    await page.screenshot({ path: "/tmp/danmd-light-desktop.png", fullPage: false });

    assertEqual(await page.locator(".open-docs-button").count(), 0, "reading bar removes the duplicate Documents entry");
    assertEqual(await page.locator(".document-switcher").count(), 0, "document switcher is removed");
    assertEqual(await page.locator(".switcher-group").count(), 0, "complete Documents catalog is removed");
    assertEqual(await page.locator(".rail-drop-feedback").count(), 1, "Reading rail owns one transient drop feedback surface");
    assertEqual(await page.locator(".rail-drop-feedback:visible").count(), 0, "drop feedback is absent at rest");
    assertEqual(await page.locator(".theme-option[data-theme-preference]").count(), 0, "theme menu options are closed by default");
    assertEqual(await page.locator(".reader-preferences .theme-menu-button").count(), 1, "compact theme menu is available in the reading bar");
    assertEqual(await page.locator(".rendering-menu-button").count(), 1, "compact rendering menu is available in the reading bar");
    const readingBarText = await page.locator(".reading-bar").innerText();
    assert(!readingBarText.includes("Outline"), "reading bar does not expose outline controls by default");
    await setRenderingPreference(page, "deluxe");
    await expectText(page, ".rendering-menu-button", "Deluxe");
    await page.waitForFunction((root) => {
      const stored = JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}");
      return stored.renderingPreference === "deluxe";
    }, context.root);
    await page.reload({ waitUntil: "networkidle" });
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    await waitForDocPath(page, "README.md");
    await expectText(page, ".rendering-menu-button", "Deluxe");
    const deluxeNoTargetState = await page.evaluate(() => ({
      contentVisible: Boolean(document.querySelector(".markdown-body h1")),
      d2Resources: performance.getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => /(?:\/|@)d2|terrastruct/i.test(name))
    }));
    assert(deluxeNoTargetState.contentVisible, "stored Deluxe preference still shows Standard-rendered content");
    assertEqual(deluxeNoTargetState.d2Resources.length, 0, "Deluxe document without D2 targets does not load D2 assets");
    await setRenderingPreference(page, "deluxe");
    await setRenderingPreference(page, "standard");
    await expectText(page, ".rendering-menu-button", "Standard");
    const standardAfterCancel = await page.evaluate(() => ({
      statusText: document.querySelector("[data-enhancement-status]")?.textContent.trim() ?? "",
      plannedTargets: document.querySelectorAll(".has-deluxe-target").length
    }));
    assertEqual(standardAfterCancel.statusText, "", "switching back to Standard clears pending enhancement status");
    assertEqual(standardAfterCancel.plannedTargets, 0, "switching back to Standard leaves no planned Deluxe targets on the document");

    const rootBeforeDrop = (await fetchJson(`${baseUrl}/api/context`)).root;
    const outsideMarkdown = {
      name: "outside.md",
      type: "text/markdown",
      content: "# Dropped Markdown\n\nOpened directly from a browser File.\n"
    };
    await dropFilesOnRail(page, [outsideMarkdown], ".reading-rail", ["dragenter", "dragover"]);
    assertEqual(await page.locator(".reading-rail.is-drop-active").count(), 1, "supported file drag visibly activates the Reading rail");
    await expectText(page, ".rail-drop-feedback", "Drop to open");
    await page.screenshot({ path: "/tmp/danmd-drop-to-open-active.png", fullPage: false });
    await dropSupportedFileOnRail(page, [
      outsideMarkdown
    ]);
    await expectText(page, ".markdown-body h1", "Dropped Markdown");
    await expectText(page, ".rail-doc.is-current .rail-doc-name", "outside.md");
    assertEqual((await fetchJson(`${baseUrl}/api/context`)).root, rootBeforeDrop, "drop-to-open keeps the server root unchanged");

    const firstDroppedPath = await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path");
    assert(firstDroppedPath, "dropped Markdown receives a session reference");
    await openDocument(page, "README.md");
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    await openDocument(page, firstDroppedPath);
    await expectText(page, ".markdown-body h1", "Dropped Markdown");
    await closeReadingEntry(page, firstDroppedPath);
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    assertEqual(await page.locator(`[data-doc-path='${firstDroppedPath}']`).count(), 0, "closing a dropped document releases its list entry");

    await dropSupportedFileOnRail(page, [
      {
        name: "reload.md",
        type: "text/markdown",
        content: "# Reload Transient\n"
      }
    ]);
    const reloadDroppedPath = await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path");
    const transientStorage = await page.evaluate((root) => JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}"), context.root);
    assert(!transientStorage.readingList?.includes(reloadDroppedPath), "temporary Reading entries are not persisted");
    assert(transientStorage.activePath !== reloadDroppedPath, "temporary active paths are not persisted");
    await page.reload({ waitUntil: "networkidle" });
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    assertEqual(await page.locator(`[data-doc-path='${reloadDroppedPath}']`).count(), 0, "reload removes dropped documents");

    for (const extension of ["markdown", "mdown", "mkd"]) {
      await dropSupportedFileOnRail(page, [
        {
          name: `alternate.${extension}`,
          type: "text/markdown",
          content: `# Alternate ${extension}\n`
        }
      ]);
      await expectText(page, ".markdown-body h1", `Alternate ${extension}`);
      const alternatePath = await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path");
      await closeReadingEntry(page, alternatePath);
    }

    await dropSupportedFileOnRail(page, [
      {
        name: "DroppedPanel.tsx",
        type: "text/typescript",
        content: "export default function DroppedPanel() { return <main><h1>Dropped TSX</h1></main>; }\n"
      }
    ]);
    await waitForTsxPreview(page, { expectedText: "Dropped TSX" });

    await dropSupportedFileOnRail(page, [
      {
        name: "duplicate.md",
        type: "text/markdown",
        content: "# Duplicate One\n"
      }
    ]);
    await dropSupportedFileOnRail(page, [
      {
        name: "duplicate.md",
        type: "text/markdown",
        content: "# Duplicate Two\n"
      }
    ]);
    await page.waitForFunction(() => [...document.querySelectorAll(".rail-doc-name")]
      .filter((node) => node.textContent.trim() === "duplicate.md").length === 2);
    const duplicateEntries = await page.locator(".rail-doc").filter({ hasText: "duplicate.md" }).count();
    assertEqual(duplicateEntries, 2, "same-name drops create independent Open entries");
    const duplicatePaths = await page.locator(".rail-doc").filter({ hasText: "duplicate.md" })
      .locator("[data-doc-path]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-doc-path")));
    const currentDuplicatePath = await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path");
    const inactiveDuplicatePath = duplicatePaths.find((filePath) => filePath !== currentDuplicatePath);
    await closeReadingEntry(page, inactiveDuplicatePath);
    assertEqual(await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"), currentDuplicatePath, "closing an inactive temporary entry preserves the current document");
    assertEqual(await page.locator(".rail-doc").filter({ hasText: "duplicate.md" }).count(), 1, "closing an inactive temporary entry releases only that entry");

    await dropFilesOnRail(page, [
      {
        name: "slow.md",
        type: "text/markdown",
        content: "# Slow Drop\n",
        readDelayMs: 180
      }
    ]);
    await dropSupportedFileOnRail(page, [
      {
        name: "fast.md",
        type: "text/markdown",
        content: "# Fast Drop\n"
      }
    ]);
    const fastDroppedPath = await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path");
    await page.waitForTimeout(240);
    await expectText(page, ".rail-doc.is-current .rail-doc-name", "fast.md");
    assertEqual(await page.locator(".rail-doc-name").filter({ hasText: "slow.md" }).count(), 0, "a stale slow drop never registers after a newer drop");
    assertEqual(await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"), fastDroppedPath, "the latest drop remains active after an older read settles");
    const activeBeforeInvalidDrop = await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path");

    await dropFilesOnRail(page, [
      { name: "one.md", type: "text/markdown", content: "# One\n" },
      { name: "two.md", type: "text/markdown", content: "# Two\n" }
    ]);
    await expectText(page, ".rail-drop-feedback", "Drop one file");
    assertEqual(await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"), activeBeforeInvalidDrop, "multiple-file rejection preserves the active document");

    await dropFilesOnRail(page, [
      { name: "notes.txt", type: "text/plain", content: "Not supported\n" }
    ]);
    await expectText(page, ".rail-drop-feedback", "Markdown or TSX only");
    assertEqual(await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"), activeBeforeInvalidDrop, "unsupported-file rejection preserves the active document");

    await dropFilesOnRail(page, [
      { name: "unreadable.md", type: "text/markdown", content: "# Unreadable\n", forceReadError: true }
    ]);
    await expectText(page, ".rail-drop-feedback", "Could not read file");
    assertEqual(await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"), activeBeforeInvalidDrop, "read failure preserves the active document");
    await page.waitForTimeout(2100);
    assertEqual(await page.locator(".rail-drop-feedback:visible").count(), 0, "drop error clears after two seconds");

    const outsideDropResult = await dropFilesOnRail(page, [
      { name: "misdrop.md", type: "text/markdown", content: "# Misdrop\n" }
    ], ".reader");
    assert(outsideDropResult.every((entry) => entry.defaultPrevented), "file drag events outside the target suppress browser navigation");
    assertEqual(await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"), activeBeforeInvalidDrop, "outside drop leaves the active document unchanged");

    await openDocument(page, "README.md");
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");

    const lightSvg = await page.locator(".mermaid-figure svg").first().evaluate((svg) => svg.outerHTML);
    await setThemePreference(page, "dark");
    await assertThemeState(page, { preference: "dark", resolved: "dark" });
    await assertThemeSurface(page, ".reading-rail", "dark Reading rail", "dark");
    await page.waitForFunction((previousSvg) => {
      const svg = document.querySelector(".mermaid-figure svg");
      return svg && svg.outerHTML !== previousSvg;
    }, lightSvg);
    await page.screenshot({ path: "/tmp/danmd-dark-desktop.png", fullPage: false });

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector(".mermaid-figure svg", { timeout: 10000 });
    await assertThemeState(page, { preference: "dark", resolved: "dark" });

    await setThemePreference(page, "system");
    await assertThemeState(page, { preference: "system", resolved: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await assertThemeState(page, { preference: "system", resolved: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    await assertThemeState(page, { preference: "system", resolved: "light" });
    await setThemePreference(page, "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await assertThemeState(page, { preference: "dark", resolved: "dark" });
    await assertThemeSurface(page, "html", "dark reader root", "dark");
    await assertThemeSurface(page, ".reading-bar", "dark reading bar", "dark");
    await assertThemeSurface(page, ".mermaid-figure", "dark inline Mermaid figure", "dark");

    await openDocument(page, "architecture.md");
    await expectReadingCount(page, 2);
    const readingAfterSecondOpen = await page.evaluate(() => [...document.querySelectorAll(".rail-doc [data-doc-path]")]
      .map((node) => node.getAttribute("data-doc-path")));
    assertEqual(readingAfterSecondOpen.length, 2, "opening another document adds one Reading List entry");
    assertEqual(readingAfterSecondOpen[0], "architecture.md", "newly opened document becomes the active Reading List entry");
    assertEqual(await page.title(), "Checkout Signal Architecture · danmd", "browser title updates after document switch");
    const savedArchitectureScroll = await page.evaluate(() => {
      const targetY = Math.min(420, Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
      window.scrollTo(0, targetY);
      return window.scrollY;
    });
    assert(savedArchitectureScroll > 40, "architecture document has enough height to verify saved scroll position");
    await page.waitForFunction(({ root, expectedY }) => {
      const stored = JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}");
      return stored.scrollPositions?.["architecture.md"] >= expectedY - 4;
    }, { root: context.root, expectedY: savedArchitectureScroll });
    await page.reload({ waitUntil: "networkidle" });
    await waitForDocPath(page, "architecture.md");
    await page.waitForFunction(() => window.scrollY > 40);
    const readingAfterReload = await page.evaluate(() => [...document.querySelectorAll(".rail-doc [data-doc-path]")]
      .map((node) => node.getAttribute("data-doc-path")));
    assertEqual(readingAfterReload.length, 2, "Reading List entries persist across reload");
    assertEqual(readingAfterReload[0], "architecture.md", "active Reading List entry persists across reload");
    await closeReadingEntry(page, "README.md");
    const readingAfterClose = await page.evaluate(() => [...document.querySelectorAll(".rail-doc [data-doc-path]")]
      .map((node) => node.getAttribute("data-doc-path")));
    assertEqual(readingAfterClose.length, 1, "closing an inactive Reading List entry removes it");
    assertEqual(readingAfterClose[0], "architecture.md", "closing inactive entry keeps active document");
    await page.waitForSelector(".mermaid-figure svg", { timeout: 10000 });
    const diagramEntryState = await page.$eval("[data-focus-diagram='diagram-0']", (button) => {
      const rect = button.getBoundingClientRect();
      const style = getComputedStyle(button);
      return {
        label: button.getAttribute("aria-label"),
        text: button.textContent.trim(),
        iconCount: button.querySelectorAll("svg").length,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        border: style.borderTopWidth,
        radius: Number.parseFloat(style.borderTopLeftRadius)
      };
    });
    assertEqual(diagramEntryState.label, "Open Diagram Focus", "diagram Focus entry has an explicit accessible label");
    assertEqual(diagramEntryState.text, "", "diagram Focus entry removes the pill label");
    assertEqual(diagramEntryState.iconCount, 1, "diagram Focus entry uses one focus icon");
    assertEqual(diagramEntryState.width, 28, "diagram Focus entry keeps a compact stable width");
    assertEqual(diagramEntryState.height, 28, "diagram Focus entry keeps a compact stable height");
    assertEqual(diagramEntryState.border, "0px", "diagram Focus entry has no circular outline");
    assert(diagramEntryState.radius <= 2, "diagram Focus entry uses pixel corners");
    await page.click(".zen-mode-button");
    await assertReadingPreference(page, "zen");
    await page.waitForSelector(".mermaid-figure svg", { timeout: 10000 });
    await page.click("[data-focus-diagram='diagram-0']");
    await page.waitForSelector(".focus-layer");
    assertEqual(await page.title(), "Diagram Focus · Checkout Signal Architecture · danmd", "browser title reflects Diagram Focus");
    await page.waitForSelector("#focus-scale");
    await assertSoftFocusSurface(page, "Diagram Focus", { theme: "dark" });
    await assertReadableSurface(page, ".focus-transform", "Diagram Focus object", { theme: "dark" });
    await assertReadableSurface(page, ".focus-transform svg", "Diagram SVG", { theme: "dark", requireSeparation: false });
    const diagramFocusControls = await page.evaluate(() => {
      const close = document.querySelector(".focus-close");
      const iconButtons = [...document.querySelectorAll(".focus-icon-button")];
      const textButtons = [...document.querySelectorAll(".focus-text-button")];
      return {
        closeLabel: close.getAttribute("aria-label"),
        closeText: close.textContent.trim(),
        closeIconCount: close.querySelectorAll("svg").length,
        iconButtonCount: iconButtons.length,
        iconBorders: iconButtons.map((button) => getComputedStyle(button).borderTopWidth),
        iconRadii: iconButtons.map((button) => Number.parseFloat(getComputedStyle(button).borderTopLeftRadius)),
        textButtonCount: textButtons.length,
        textRadii: textButtons.map((button) => Number.parseFloat(getComputedStyle(button).borderTopLeftRadius))
      };
    });
    assertEqual(diagramFocusControls.closeLabel, "Close Diagram Focus", "Diagram Focus close icon has an explicit label");
    assertEqual(diagramFocusControls.closeText, "", "Diagram Focus close action removes the Esc pill");
    assertEqual(diagramFocusControls.closeIconCount, 1, "Diagram Focus close action uses one icon");
    assertEqual(diagramFocusControls.iconButtonCount, 3, "Diagram Focus uses icon buttons for close and zoom");
    assert(diagramFocusControls.iconBorders.every((border) => border === "0px"), "Diagram Focus icon buttons have no circular outlines");
    assert(diagramFocusControls.iconRadii.every((radius) => radius <= 2), "Diagram Focus icon buttons use pixel corners");
    assertEqual(diagramFocusControls.textButtonCount, 3, "Diagram Focus keeps three explicit text modes");
    assert(diagramFocusControls.textRadii.every((radius) => radius <= 2), "Diagram Focus text modes are flat rather than pills");
    await page.screenshot({ path: "/tmp/danmd-focus-diagram-dark-desktop.png", fullPage: false });
    const readableScale = await scalePercent(page);
    assert(readableScale >= 85, "Diagram Focus starts at readable scale");

    await page.click("[data-focus-action='zoom-in']");
    const zoomedScale = await scalePercent(page);
    assert(zoomedScale > readableScale, "Diagram Focus zoom-in changes scale");

    await page.click("[data-focus-action='overview']");
    await page.waitForSelector(".minimap");
    await assertReadableSurface(page, ".minimap", "Diagram minimap", { theme: "dark" });

    await page.click("[data-focus-action='source']");
    await page.waitForSelector(".focus-source");
    await assertSourceSurface(page, "Diagram source view", { theme: "dark" });
    await expectText(page, ".focus-source", "flowchart LR");

    await page.keyboard.press("Escape");
    await page.waitForSelector(".focus-layer", { state: "detached" });
    await assertReadingPreference(page, "zen");
    assertEqual(await page.title(), "Checkout Signal Architecture · danmd", "browser title restores after closing Focus");
    await expectText(page, ".markdown-body h1", "Checkout Signal Architecture");
    await clickZenMode(page);
    await assertReadingPreference(page, "standard");

    await openDocument(page, "decision-matrix.md");
    await expectReadingCount(page, 2);
    await page.waitForSelector(".table-figure");
    await expectText(page, ".markdown-body h1", "Checkout Route Decision Matrix");
    await waitForDocPath(page, "decision-matrix.md");
    const tableEntryState = await page.$eval("[data-focus-table='table-1']", (button) => {
      const rect = button.getBoundingClientRect();
      const style = getComputedStyle(button);
      return {
        label: button.getAttribute("aria-label"),
        text: button.textContent.trim(),
        iconCount: button.querySelectorAll("svg").length,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        border: style.borderTopWidth,
        radius: Number.parseFloat(style.borderTopLeftRadius)
      };
    });
    assertEqual(tableEntryState.label, "Open Table Focus", "table Focus entry has an explicit accessible label");
    assertEqual(tableEntryState.text, "", "table Focus entry removes the pill label");
    assertEqual(tableEntryState.iconCount, 1, "table Focus entry uses one focus icon");
    assertEqual(tableEntryState.width, 28, "table Focus entry keeps a compact stable width");
    assertEqual(tableEntryState.height, 28, "table Focus entry keeps a compact stable height");
    assertEqual(tableEntryState.border, "0px", "table Focus entry has no circular outline");
    assert(tableEntryState.radius <= 2, "table Focus entry uses pixel corners");
    await assertThemeSurface(page, ".table-figure", "dark inline table figure", "dark");
    await assertThemeSurface(page, ".markdown-table td", "dark inline table cells", "dark");
    const inlineTableState = await page.evaluate(() => {
      const table = document.querySelector(".markdown-table");
      const scroll = document.querySelector(".table-scroll");
      const header = document.querySelector(".markdown-table thead th");
      const body = document.querySelector(".markdown-body");
      const figure = document.querySelector(".table-figure");
      const reader = document.querySelector(".reader");
      const bodyRect = body.getBoundingClientRect();
      const figureRect = figure.getBoundingClientRect();
      const readerRect = reader.getBoundingClientRect();
      const bodyStyle = getComputedStyle(body);
      const bodyContentLeft = bodyRect.left + Number.parseFloat(bodyStyle.paddingLeft);
      const bodyContentWidth = bodyRect.width
        - Number.parseFloat(bodyStyle.paddingLeft)
        - Number.parseFloat(bodyStyle.paddingRight);
      return {
        pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
        tableBorder: getComputedStyle(table).borderCollapse,
        scrollOverflowX: getComputedStyle(scroll).overflowX,
        headerBackground: getComputedStyle(header).backgroundColor,
        bodyWidth: Math.round(bodyRect.width),
        bodyContentWidth: Math.round(bodyContentWidth),
        figureWidth: Math.round(figureRect.width),
        figureLeftOffset: Math.round(Math.abs(figureRect.left - bodyContentLeft)),
        figureRightGutter: Math.round(readerRect.right - figureRect.right)
      };
    });
    assert(inlineTableState.pageFits, "inline tables do not create page-level horizontal overflow");
    assert(inlineTableState.bodyWidth <= 722, "wide figures preserve the readable prose measure");
    assert(
      inlineTableState.figureWidth >= inlineTableState.bodyContentWidth + 180,
      "wide tables use substantially more of the desktop reader width"
    );
    assert(inlineTableState.figureLeftOffset <= 2, "wide tables retain the prose left edge");
    assert(inlineTableState.figureRightGutter >= 24, "wide tables retain a desktop right gutter");
    assertEqual(inlineTableState.tableBorder, "separate", "inline table keeps visible cell boundaries");
    assert(inlineTableState.scrollOverflowX === "auto" || inlineTableState.scrollOverflowX === "scroll", "wide table overflow is contained");
    assert(inlineTableState.headerBackground !== "rgba(0, 0, 0, 0)", "inline table header is visually distinct");
    const tableUnderBarState = await page.evaluate(() => {
      const figure = document.querySelector(".table-figure");
      const bar = document.querySelector(".reading-bar");
      const line = document.querySelector(".reading-progress");
      const figureTop = figure.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, Math.max(0, figureTop - 48));
      const barRect = bar.getBoundingClientRect();
      const lineRect = line.getBoundingClientRect();
      const figureRect = figure.getBoundingClientRect();
      const probe = document.elementFromPoint(barRect.left + 24, barRect.bottom - 4);
      return {
        figureTop: Math.round(figureRect.top),
        barBottom: Math.round(barRect.bottom),
        progressBottomOffset: Math.abs(Math.round(barRect.bottom - lineRect.bottom)),
        probeInsideBar: Boolean(probe?.closest(".reading-bar"))
      };
    });
    assert(tableUnderBarState.figureTop < tableUnderBarState.barBottom, "wide table can pass beneath the sticky reading bar");
    assert(tableUnderBarState.probeInsideBar, "reading bar covers the table overlap zone");
    assert(tableUnderBarState.progressBottomOffset <= 1, "reading bar keeps the progress hairline on its bottom edge while overlapping wide tables");

    await page.click(".zen-mode-button");
    await assertReadingPreference(page, "zen");
    await page.locator("[data-focus-table='table-1']").scrollIntoViewIfNeeded();
    const tableScrollBeforeFocus = await page.evaluate(() => window.scrollY);
    await page.click("[data-focus-table='table-1']");
    await page.waitForSelector(".focus-layer-table");
    await assertSoftFocusSurface(page, "Table Focus", { theme: "dark" });
    await assertReadableSurface(page, ".table-focus-wrap table", "Table Focus object", { theme: "dark" });
    await expectText(page, ".focus-doc", "decision-matrix.md");
    await expectText(page, ".focus-section", "Decision Log");
    const tableFocusControls = await page.evaluate(() => {
      const close = document.querySelector(".focus-close");
      const textButtons = [...document.querySelectorAll(".focus-layer-table .focus-text-button")];
      const closeStyle = getComputedStyle(close);
      return {
        closeLabel: close.getAttribute("aria-label"),
        closeText: close.textContent.trim(),
        closeIconCount: close.querySelectorAll("svg").length,
        closeBorder: closeStyle.borderTopWidth,
        closeRadius: Number.parseFloat(closeStyle.borderTopLeftRadius),
        textButtonCount: textButtons.length,
        textRadii: textButtons.map((button) => Number.parseFloat(getComputedStyle(button).borderTopLeftRadius))
      };
    });
    assertEqual(tableFocusControls.closeLabel, "Close Table Focus", "Table Focus close icon has an explicit label");
    assertEqual(tableFocusControls.closeText, "", "Table Focus close action removes the Esc pill");
    assertEqual(tableFocusControls.closeIconCount, 1, "Table Focus close action uses one icon");
    assertEqual(tableFocusControls.closeBorder, "0px", "Table Focus close icon has no circular outline");
    assert(tableFocusControls.closeRadius <= 2, "Table Focus close icon uses pixel corners");
    assertEqual(tableFocusControls.textButtonCount, 4, "Table Focus keeps four explicit text actions");
    assert(tableFocusControls.textRadii.every((radius) => radius <= 2), "Table Focus text actions are flat rather than pills");

    const stickyState = await page.evaluate(() => {
      const wrap = document.querySelector("#table-focus-wrap");
      const header = document.querySelector(".table-focus-wrap thead th");
      const firstColumn = document.querySelector(".table-focus-wrap tbody tr td:first-child");
      wrap.scrollLeft = 320;
      wrap.scrollTop = 180;
      return {
        headerPosition: getComputedStyle(header).position,
        firstColumnPosition: getComputedStyle(firstColumn).position,
        overflowX: getComputedStyle(wrap).overflowX,
        overflowY: getComputedStyle(wrap).overflowY,
        scrollLeft: wrap.scrollLeft,
        scrollTop: wrap.scrollTop
      };
    });
    assertEqual(stickyState.headerPosition, "sticky", "Table Focus header is sticky");
    assertEqual(stickyState.firstColumnPosition, "sticky", "Table Focus first column is sticky");
    assert(stickyState.overflowX === "auto" || stickyState.overflowX === "scroll", "Table Focus supports horizontal scrolling");
    assert(stickyState.overflowY === "auto" || stickyState.overflowY === "scroll", "Table Focus supports vertical scrolling");
    assert(stickyState.scrollLeft > 0, "Table Focus horizontal scroll moves inside focus area");
    assert(stickyState.scrollTop > 0, "Table Focus vertical scroll moves inside focus area");

    await page.locator(".table-focus-wrap tbody tr").nth(4).locator("td").nth(3).click();
    const activeState = await page.evaluate(() => ({
      activeCells: document.querySelectorAll(".table-focus-wrap .is-active-cell").length,
      activeRows: document.querySelectorAll(".table-focus-wrap .is-active-row").length,
      activeColumns: document.querySelectorAll(".table-focus-wrap .is-active-column").length
    }));
    assertEqual(activeState.activeCells, 1, "Table Focus marks one active cell");
    assert(activeState.activeRows > 1, "Table Focus highlights the active row");
    assert(activeState.activeColumns > 1, "Table Focus highlights the active column");

    const focusText = await page.locator(".focus-layer-table").innerText();
    for (const banned of ["Sort", "Filter", "Search", "Columns", "Edit", "Formula", "Chart", "CSV", "Export"]) {
      assert(!focusText.includes(banned), `Table Focus omits ${banned} controls`);
    }

    const comfortablePadding = await page.$eval(".table-focus-wrap tbody td", (cell) =>
      Number.parseFloat(getComputedStyle(cell).paddingTop)
    );
    await page.click("[data-focus-action='density-compact']");
    const compactState = await page.$eval(".table-focus-wrap tbody td", (cell) => ({
      padding: Number.parseFloat(getComputedStyle(cell).paddingTop),
      border: getComputedStyle(cell).borderBottomWidth
    }));
    assert(compactState.padding < comfortablePadding, "compact density reduces table spacing");
    assert(compactState.border !== "0px", "compact density preserves cell boundaries");
    await page.click("[data-focus-action='density-comfortable']");
    const restoredPadding = await page.$eval(".table-focus-wrap tbody td", (cell) =>
      Number.parseFloat(getComputedStyle(cell).paddingTop)
    );
    assert(restoredPadding > compactState.padding, "comfortable density restores spacing");
    await page.screenshot({ path: "/tmp/danmd-focus-table-dark-desktop.png", fullPage: false });

    await page.click("[data-focus-action='source']");
    await page.waitForSelector(".focus-source");
    await assertSourceSurface(page, "Table source view", { theme: "dark" });
    await expectText(page, ".focus-source", "| Time | Decision | Trigger |");
    await page.click("[data-focus-action='copy-table']");
    await page.waitForFunction(() => document.querySelector(".copy-feedback")?.textContent.includes("Copied"));
    const copiedTable = await page.evaluate(() => navigator.clipboard.readText());
    assert(copiedTable.includes("| Time | Decision | Trigger |"), "copy action writes table Markdown source");
    await page.screenshot({ path: "/tmp/danmd-focus-source-dark-desktop.png", fullPage: false });

    await page.keyboard.press("Escape");
    await page.waitForSelector(".focus-layer", { state: "detached" });
    await assertScrollRestored(page, tableScrollBeforeFocus, "Table Focus restores the exact pre-open document scroll");
    await assertReadingPreference(page, "zen");
    await expectText(page, ".markdown-body h1", "Checkout Route Decision Matrix");
    const returnedToTable = await page.$eval("[data-table-id='table-1']", (figure) => {
      const rect = figure.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    });
    assert(returnedToTable, "Esc returns near the focused table");
    await page.screenshot({ path: "/tmp/danmd-table-desktop.png", fullPage: false });
    await clickZenMode(page);
    await assertReadingPreference(page, "standard");

    await openDocument(page, "code-runbook.md");
    await expectReadingCount(page, 3);
    await page.waitForSelector(".code-figure");
    await expectText(page, ".markdown-body h1", "Checkout Route Code Runbook");
    await waitForDocPath(page, "code-runbook.md");
    await expectText(page, "[data-code-id='code-0'] .code-language", "JS");
    await setThemePreference(page, "light");
    await assertThemeState(page, { preference: "light", resolved: "light" });
    await assertThemeSurface(page, ".code-figure", "light inline code figure", "light");
    await assertThemeSurface(page, ".code-pre", "light inline code surface", "light");
    await setThemePreference(page, "dark");
    await assertThemeState(page, { preference: "dark", resolved: "dark" });
    await assertThemeSurface(page, ".code-figure", "dark inline code figure", "dark");
    await assertThemeSurface(page, ".code-pre", "dark inline code surface", "dark");

    const inlineCodeState = await page.evaluate(() => {
      const firstCode = document.querySelector("[data-code-id='code-0']");
      const longCode = document.querySelector("[data-code-id='code-3']");
      const unsupportedCode = document.querySelector("[data-code-id='code-5']");
      const plainCode = document.querySelector("[data-code-id='code-4']");
      const firstPre = firstCode.querySelector(".code-pre");
      const firstTop = firstCode.querySelector(".code-figure-top");
      const copyButton = firstCode.querySelector("[data-copy-code]");
      const focusButton = firstCode.querySelector("[data-focus-code]");
      const longScroll = longCode.querySelector(".code-scroll");
      const figureStyle = getComputedStyle(firstCode);
      const topRect = firstTop.getBoundingClientRect();
      const copyStyle = getComputedStyle(copyButton);
      const focusStyle = getComputedStyle(focusButton);
      const copyRect = copyButton.getBoundingClientRect();
      const focusRect = focusButton.getBoundingClientRect();
      return {
        codeFigures: document.querySelectorAll(".code-figure").length,
        mermaidFigures: document.querySelectorAll(".mermaid-figure").length,
        highlightedTokens: firstCode.querySelectorAll(".hljs-keyword, .hljs-string, .hljs-title").length,
        pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
        longOverflowContained: longScroll.scrollWidth > longScroll.clientWidth,
        firstPreOverflow: getComputedStyle(firstPre).overflowX,
        figureRadius: Number.parseFloat(figureStyle.borderTopLeftRadius),
        figureShadow: figureStyle.boxShadow,
        figureBorder: figureStyle.borderTopWidth,
        topHeight: topRect.height,
        copyLabel: copyButton.textContent.trim(),
        focusLabel: focusButton.textContent.trim(),
        copyRadius: Number.parseFloat(copyStyle.borderTopLeftRadius),
        focusRadius: Number.parseFloat(focusStyle.borderTopLeftRadius),
        copyHeight: copyRect.height,
        focusHeight: focusRect.height,
        copyVisible: copyRect.width > 0 && copyRect.height > 0,
        focusVisible: focusRect.width > 0 && focusRect.height > 0,
        unsupportedEscaped: unsupportedCode.textContent.includes("route card-us-east"),
        unsupportedHasTokens: unsupportedCode.querySelectorAll(".hljs-keyword, .hljs-string, .hljs-title").length,
        plainEscaped: plainCode.textContent.includes("<operator decision> & \"route shift\"")
      };
    });
    assertEqual(inlineCodeState.codeFigures, 6, "non-Mermaid fences render as Code Figures");
    assertEqual(inlineCodeState.mermaidFigures, 0, "code-heavy demo document has no Mermaid figures");
    assert(inlineCodeState.highlightedTokens > 0, "supported code renders syntax highlighting tokens");
    assert(inlineCodeState.pageFits, "inline Code Figures do not create page-level horizontal overflow");
    assert(inlineCodeState.longOverflowContained, "long code lines scroll inside the Code Figure");
    assert(inlineCodeState.firstPreOverflow === "visible", "code scroll container owns inline overflow");
    assert(inlineCodeState.figureRadius <= 2, "inline Code Figure uses low-radius terminal corners");
    assertEqual(inlineCodeState.figureShadow, "none", "inline Code Figure drops the previous soft-card shadow");
    assert(inlineCodeState.figureBorder !== "0px", "inline Code Figure keeps a hard terminal border");
    assert(inlineCodeState.topHeight <= 34, "inline code chrome is compact");
    assertEqual(inlineCodeState.copyLabel, "[copy]", "inline Copy action uses command-style label");
    assertEqual(inlineCodeState.focusLabel, "[focus]", "inline Focus action uses command-style label");
    assert(inlineCodeState.copyRadius <= 2 && inlineCodeState.focusRadius <= 2, "inline code actions are not pill buttons");
    assert(inlineCodeState.copyHeight <= 28 && inlineCodeState.focusHeight <= 28, "inline code actions stay compact");
    assert(inlineCodeState.copyVisible && inlineCodeState.focusVisible, "inline code command controls remain visible");
    assert(inlineCodeState.unsupportedEscaped, "unsupported language code remains readable");
    assertEqual(inlineCodeState.unsupportedHasTokens, 0, "unsupported language falls back without syntax tokens");
    assert(inlineCodeState.plainEscaped, "unlabeled code remains escaped and readable");
    await setRenderingPreference(page, "deluxe");
    const codeDeluxeState = await page.evaluate(() => ({
      codeFigures: document.querySelectorAll(".code-figure").length,
      plannedTargets: document.querySelectorAll(".code-figure.has-deluxe-target").length,
      d2Resources: performance.getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => /(?:\/|@)d2|terrastruct/i.test(name))
    }));
    assertEqual(codeDeluxeState.codeFigures, 6, "Deluxe preserves code-heavy document in Standard Code Figures");
    assertEqual(codeDeluxeState.plannedTargets, 0, "unlabeled and non-D2 code fences are not planned as D2");
    assertEqual(codeDeluxeState.d2Resources.length, 0, "unlabeled ASCII does not load D2 assets");
    await setRenderingPreference(page, "standard");

    await page.click("[data-copy-code='code-0']");
    await page.waitForFunction(() => document.querySelector("[data-code-copy-feedback='code-0']")?.textContent.includes("Copied"));
    const copiedInlineCode = await page.evaluate(() => navigator.clipboard.readText());
    assert(copiedInlineCode.includes("export function chooseRoute"), "inline copy writes original code text");
    assert(!copiedInlineCode.includes("<span"), "inline copy does not write highlighted HTML");

    await page.click(".zen-mode-button");
    await assertReadingPreference(page, "zen");
    await page.locator("[data-focus-code='code-0']").scrollIntoViewIfNeeded();
    const codeScrollBeforeFocus = await page.evaluate(() => window.scrollY);
    await page.click("[data-focus-code='code-0']");
    await page.waitForSelector(".focus-layer-code");
    await assertSoftFocusSurface(page, "Code Focus", { theme: "dark" });
    await assertReadableSurface(page, ".code-focus-pre", "Code Focus object", { theme: "dark" });
    await expectText(page, ".focus-doc", "code-runbook.md");
    await expectText(page, ".focus-section", "Route Decision Helper");

    const codeFocusState = await page.evaluate(() => {
      const wrap = document.querySelector("#code-focus-wrap");
      const firstLine = document.querySelector(".code-focus-line");
      const firstNumber = document.querySelector(".code-line-number");
      const firstContent = document.querySelector(".code-line-content");
      const pre = document.querySelector(".code-focus-pre");
      const language = document.querySelector(".focus-language");
      const closeButton = document.querySelector(".focus-close");
      const commandButtons = [...document.querySelectorAll(".focus-layer-code .focus-tools button")];
      const preStyle = getComputedStyle(pre);
      const numberStyle = getComputedStyle(firstNumber);
      const commandMetrics = commandButtons.map((button) => {
        const rect = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        return {
          label: button.textContent.trim(),
          height: rect.height,
          radius: Number.parseFloat(style.borderTopLeftRadius)
        };
      });
      return {
        lineCount: document.querySelectorAll(".code-focus-line").length,
        numberText: firstNumber.textContent.trim(),
        firstLineDisplay: getComputedStyle(firstLine).display,
        numberPosition: numberStyle.position,
        numberBorderRight: numberStyle.borderRightWidth,
        contentWhiteSpace: getComputedStyle(firstContent).whiteSpace,
        highlightedTokens: wrap.querySelectorAll(".hljs-keyword, .hljs-string, .hljs-title").length,
        focusRadius: Number.parseFloat(preStyle.borderTopLeftRadius),
        focusShadow: preStyle.boxShadow,
        languageText: language.textContent.trim(),
        closeLabel: closeButton.textContent.trim(),
        commandLabels: commandMetrics.map((metric) => metric.label),
        commandMaxHeight: Math.max(...commandMetrics.map((metric) => metric.height)),
        commandMaxRadius: Math.max(...commandMetrics.map((metric) => metric.radius))
      };
    });
    assert(codeFocusState.lineCount >= 10, "Code Focus renders stable line rows");
    assertEqual(codeFocusState.numberText, "001", "Code Focus starts with padded terminal coordinates");
    assertEqual(codeFocusState.firstLineDisplay, "grid", "Code Focus aligns line numbers and content");
    assertEqual(codeFocusState.numberPosition, "sticky", "Code Focus keeps line numbers anchored during horizontal scroll");
    assert(codeFocusState.numberBorderRight !== "0px", "Code Focus coordinates keep a clear separator");
    assertEqual(codeFocusState.contentWhiteSpace, "pre", "Code Focus starts in no-wrap mode");
    assert(codeFocusState.highlightedTokens > 0, "Code Focus renders syntax highlighting tokens");
    assert(codeFocusState.focusRadius <= 2, "Code Focus code pane uses low-radius terminal corners");
    assertEqual(codeFocusState.focusShadow, "none", "Code Focus code pane drops soft-card shadow");
    assertEqual(codeFocusState.languageText, "js", "Code Focus status line includes language context");
    assertEqual(codeFocusState.closeLabel, "[esc]", "Code Focus close action uses command-style label");
    for (const label of ["[wrap:off]", "[wrap:on]", "[density:comfort]", "[density:compact]", "[copy]"]) {
      assert(codeFocusState.commandLabels.includes(label), `Code Focus includes ${label} command control`);
    }
    assert(codeFocusState.commandMaxHeight <= 28, "Code Focus command controls stay compact");
    assert(codeFocusState.commandMaxRadius <= 2, "Code Focus command controls are not pill buttons");

    await page.click("[data-focus-action='code-wrap']");
    const wrappedWhiteSpace = await page.$eval(".code-line-content", (line) => getComputedStyle(line).whiteSpace);
    assertEqual(wrappedWhiteSpace, "pre-wrap", "Code Focus wrap mode enables wrapped code lines");
    await page.click("[data-focus-action='code-nowrap']");
    const noWrapWhiteSpace = await page.$eval(".code-line-content", (line) => getComputedStyle(line).whiteSpace);
    assertEqual(noWrapWhiteSpace, "pre", "Code Focus no-wrap mode restores preformatted lines");

    const comfortableLineHeight = await page.$eval(".code-focus-code", (codeElement) =>
      Number.parseFloat(getComputedStyle(codeElement).lineHeight)
    );
    await page.click("[data-focus-action='code-density-compact']");
    const compactCodeState = await page.$eval(".code-focus-code", (codeElement) => ({
      lineHeight: Number.parseFloat(getComputedStyle(codeElement).lineHeight),
      fontSize: Number.parseFloat(getComputedStyle(codeElement).fontSize)
    }));
    assert(compactCodeState.lineHeight < comfortableLineHeight, "compact density reduces code line height");
    assert(compactCodeState.fontSize < 15, "compact density reduces code font size");
    await page.click("[data-focus-action='code-density-comfortable']");

    const codeFocusText = await page.locator(".focus-layer-code").innerText();
    for (const banned of ["Run", "Edit", "Format", "Diff", "Explain", "Search", "Fold", "Terminal", "Prompt", "Diagnostics"]) {
      assert(!codeFocusText.includes(banned), `Code Focus omits ${banned} controls`);
    }

    await page.click("[data-focus-action='copy-code']");
    await page.waitForFunction(() => document.querySelector(".copy-feedback")?.textContent.includes("Copied"));
    const copiedFocusedCode = await page.evaluate(() => navigator.clipboard.readText());
    assert(copiedFocusedCode.includes("export function chooseRoute"), "Code Focus copy writes original code text");
    assert(!copiedFocusedCode.includes("<span"), "Code Focus copy does not write highlighted HTML");
    await page.screenshot({ path: "/tmp/danmd-focus-code-dark-desktop.png", fullPage: false });

    await page.keyboard.press("Escape");
    await page.waitForSelector(".focus-layer", { state: "detached" });
    await assertScrollRestored(page, codeScrollBeforeFocus, "Code Focus restores the exact pre-open document scroll");
    await assertReadingPreference(page, "zen");
    await expectText(page, ".markdown-body h1", "Checkout Route Code Runbook");
    const returnedToCode = await page.$eval("[data-code-id='code-0']", (figure) => {
      const rect = figure.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    });
    assert(returnedToCode, "Esc returns near the focused code block");
    await clickZenMode(page);
    await assertReadingPreference(page, "standard");

    await page.click("[data-focus-code='code-3']");
    await page.waitForSelector(".focus-layer-code");
    const longFocusScrollState = await page.evaluate(() => {
      const wrap = document.querySelector("#code-focus-wrap");
      const firstNumber = document.querySelector(".code-line-number");
      const beforeLeft = firstNumber.getBoundingClientRect().left;
      wrap.scrollLeft = 220;
      const afterLeft = firstNumber.getBoundingClientRect().left;
      const scrollLeft = wrap.scrollLeft;
      wrap.scrollLeft = 0;
      return {
        beforeLeft,
        afterLeft,
        scrollLeft,
        horizontalOverflow: wrap.scrollWidth > wrap.clientWidth
      };
    });
    assert(longFocusScrollState.horizontalOverflow, "Code Focus contains horizontal overflow for long code");
    assert(longFocusScrollState.scrollLeft > 0, "Code Focus scrolls long code horizontally inside the pane");
    assert(Math.abs(longFocusScrollState.beforeLeft - longFocusScrollState.afterLeft) <= 1, "Code Focus line coordinates stay sticky during horizontal scroll");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".focus-layer", { state: "detached" });
    await page.screenshot({ path: "/tmp/danmd-code-desktop.png", fullPage: false });

    await openDocument(page, "failure-case.md");
    await page.waitForSelector(".diagram-error", { timeout: 10000 });
    await expectText(page, ".diagram-error", "Mermaid render failed");
    await expectText(page, ".markdown-body", "The text after the broken block should still be visible and readable.");
    await page.screenshot({ path: "/tmp/danmd-desktop.png", fullPage: false });
    const readingCountBeforeDedup = await page.locator(".rail-doc").count();
    await openDocument(page, "code-runbook.md");
    assertEqual(await page.locator(".rail-doc").count(), readingCountBeforeDedup, "opening an existing Reading List document does not duplicate it");
    await closeReadingEntry(page, "code-runbook.md");
    const afterClosingActive = await page.evaluate(() => ({
      readingPaths: [...document.querySelectorAll(".rail-doc [data-doc-path]")].map((node) => node.getAttribute("data-doc-path")),
      activePath: document.querySelector(".rail-doc.is-current [data-doc-path]")?.getAttribute("data-doc-path") ?? ""
    }));
    assert(!afterClosingActive.readingPaths.includes("code-runbook.md"), "closing the active Reading List entry removes it");
    assert(afterClosingActive.readingPaths.includes(afterClosingActive.activePath), "closing active entry selects a remaining Reading List entry");
    for (const filePath of afterClosingActive.readingPaths) {
      await closeReadingEntry(page, filePath);
    }
    await expectText(page, ".empty-state", "No document in Reading.");
    await expectReadingCount(page, 0);
    assertEqual(await page.title(), "No active document · danmd", "browser title clears after closing all documents");
    const emptyReadingBarState = await page.evaluate(() => ({
      identityText: document.querySelector(".reading-doc-identity")?.textContent.trim() ?? "",
      pathLineCount: document.querySelectorAll(".reading-doc-path").length,
      title: document.querySelector(".reading-doc-identity")?.getAttribute("title") ?? "",
      activeRailCount: document.querySelectorAll(".rail-doc.is-current").length
    }));
    assertEqual(emptyReadingBarState.identityText, "No active document", "empty reader bar does not show stale document identity");
    assertEqual(emptyReadingBarState.pathLineCount, 0, "empty reader bar does not show stale document path");
    assertEqual(emptyReadingBarState.title, "No active document", "empty reader bar title does not reuse launch context");
    assertEqual(emptyReadingBarState.activeRailCount, 0, "empty reader has no current rail document");
    assertEqual(await page.locator(".document-switcher").count(), 0, "empty reader does not restore a duplicate document surface");
    assertEqual(await page.locator(".rail-drop-feedback:visible").count(), 0, "empty Reading rail keeps drop feedback hidden at rest");
    const healthAfterClosingAll = await fetchJson(`${baseUrl}/api/health`);
    assert(healthAfterClosingAll.ok, "closing the final Reading List entry does not stop the service");

    const mobileContext = await browser.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, colorScheme: "dark", reducedMotion: "reduce" });
    const mobile = await mobileContext.newPage();
    await mobile.goto(baseUrl, { waitUntil: "networkidle" });
    await assertThemeState(mobile, { preference: "system", resolved: "dark" });
    await mobile.waitForSelector(".markdown-body");
    await expectReadingCount(mobile, 1);
    await expectText(mobile, ".rendering-menu-button", "Standard");
    await expectText(mobile, ".reader-preferences .theme-menu-button", "System");
    const mobileBarState = await mobile.evaluate(() => {
      const preferences = document.querySelector(".reader-preferences");
      const body = document.querySelector(".markdown-body");
      const prefsRect = preferences.getBoundingClientRect();
      const bodyRect = body.getBoundingClientRect();
      return {
        pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
        preferencesVisible: prefsRect.width > 0 && prefsRect.height > 0,
        preferencesBeforeBody: prefsRect.bottom < bodyRect.top,
        renderingButtonWidth: Math.round(document.querySelector(".rendering-menu-button").getBoundingClientRect().width),
        themeButtonWidth: Math.round(document.querySelector(".reader-preferences .theme-menu-button").getBoundingClientRect().width),
        openDocumentsControlCount: document.querySelectorAll(".open-docs-button").length
      };
    });
    assert(mobileBarState.pageFits, "mobile top-bar preferences do not create page-level horizontal overflow");
    assert(mobileBarState.preferencesVisible, "mobile top-bar preferences remain visible");
    assert(mobileBarState.preferencesBeforeBody, "mobile top-bar preferences stay above document content");
    assert(mobileBarState.renderingButtonWidth <= 96, "mobile rendering control stays compact with visible label");
    assert(mobileBarState.themeButtonWidth <= 88, "mobile theme control stays compact with visible label");
    assertEqual(mobileBarState.openDocumentsControlCount, 0, "mobile bar removes the duplicate Documents control");

    await mobile.click(".zen-mode-button");
    await assertReadingPreference(mobile, "zen");
    const mobileIdle = await readMobileZenChrome(mobile);
    assert(mobileIdle.pageFits, "mobile idle Zen fits the viewport");
    assert(!mobileIdle.barVisible, "mobile idle Zen hides the reading bar");
    assert(!mobileIdle.railVisible, "mobile idle Zen hides the drawer");
    assert(mobileIdle.progressVisible, "mobile idle Zen keeps progress visible");
    assert(mobileIdle.topTargetHeight >= 44, `mobile top reveal target is at least 44 px (${mobileIdle.topTargetHeight})`);
    assert(!mobileIdle.leftSignalVisible, "mobile idle Zen omits the desktop left signal");
    assert(mobileIdle.railInert, "mobile idle Zen drawer is removed from keyboard navigation");
    assertEqual(mobileIdle.railAriaHidden, "true", "mobile idle Zen drawer is hidden from assistive technology");
    assertEqual(await mobile.locator(".reading-rail").evaluate((rail) => getComputedStyle(rail).pointerEvents), "none", "hidden mobile Zen rail cannot receive drops");
    assertEqual(await mobile.locator(".reading-bar").evaluate((bar) => bar.hasAttribute("inert")), true, "mobile idle Zen reading bar is inert");
    const reducedMotionState = await mobile.evaluate(() => ({
      barDuration: getComputedStyle(document.querySelector(".reading-bar")).transitionDuration,
      railDuration: getComputedStyle(document.querySelector(".reading-rail")).transitionDuration,
      intentDuration: getComputedStyle(document.querySelector(".zen-progress-fill")).transitionDuration
    }));
    for (const duration of Object.values(reducedMotionState)) {
      assert(duration.split(",").every((value) => Number.parseFloat(value) === 0), `reduced motion removes Zen transitions (${duration})`);
    }
    await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    const finalMobileIdle = await readMobileZenChrome(mobile);
    assert(finalMobileIdle.pageFits && !finalMobileIdle.barVisible && !finalMobileIdle.railVisible, "mobile idle screenshot is captured only after chrome is latent and fitted");
    await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-idle.png", fullPage: false });

    await mobile.click(".zen-top-intent");
    await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
    const mobileBar = await readMobileZenChrome(mobile);
    assert(mobileBar.barVisible, "top target reveals the compact mobile bar");
    assert(mobileBar.toggleVisible, "revealed mobile bar exposes the Reading trigger");
    assert(!mobileBar.railVisible, "revealing the mobile bar does not open the drawer");
    assert(mobileBar.pageFits, "revealed mobile bar keeps the page within the viewport");
    assertEqual(await mobile.locator(".reading-bar").evaluate((bar) => bar.hasAttribute("inert")), false, "mobile top exposure restores reading bar interaction");
    await waitForCompositorSettle(mobile);
    await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-bar.png", fullPage: false });

    await mobile.click(".rendering-menu-button");
    await mobile.waitForSelector(".rendering-option[data-rendering-preference='standard']");
    await mobile.waitForTimeout(2100);
    assertEqual((await readMobileZenChrome(mobile)).exposure, "top", "an open mobile bar menu keeps the bar exposed");
    await mobile.click(".rendering-menu-button");
    await mobile.waitForTimeout(2100);
    assertEqual((await readMobileZenChrome(mobile)).exposure, "idle", "a completed mobile bar menu returns idle after its open-state timer completes");

    await mobile.click(".zen-top-intent");
    await mobile.click(".rendering-menu-button");
    await mobile.waitForSelector(".rendering-option[data-rendering-preference='standard']");
    await mobile.click(".rendering-menu-button");
    await mobile.waitForTimeout(2100);
    assertEqual((await readMobileZenChrome(mobile)).exposure, "idle", "a completed mobile bar menu action returns idle after 2 seconds without blur");

    await mobile.click(".zen-top-intent");
    await mobile.locator(".mobile-rail-button").focus();
    await mobile.waitForTimeout(2100);
    assertEqual((await readMobileZenChrome(mobile)).exposure, "top", "keyboard focus in the mobile bar keeps it exposed");
    await mobile.click(".markdown-body p");
    await mobile.waitForTimeout(2100);
    assertEqual((await readMobileZenChrome(mobile)).exposure, "idle", "mobile bar returns idle after keyboard focus leaves");

    await mobile.click(".zen-top-intent");
    await mobile.click(".mobile-rail-button");
    await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "true");
    const mobileDrawer = await readMobileZenChrome(mobile);
    assert(mobileDrawer.railVisible, "Reading trigger opens the mobile drawer");
    assert(mobileDrawer.backdropVisible, "open mobile drawer exposes its backdrop");
    assert(!mobileDrawer.railInert, "open mobile drawer is keyboard accessible");
    assertEqual(mobileDrawer.railAriaHidden, "false", "open mobile drawer enters the accessibility tree");
    assertEqual(mobileDrawer.activeElementClass, "rail-drawer-close", "drawer opening focuses the close control");
    assert(mobileDrawer.pageFits, "open mobile drawer keeps the page within the viewport");
    await dropFilesOnRail(mobile, [
      { name: "mobile-visible.md", type: "text/markdown", content: "# Mobile visible\n" }
    ], ".reading-rail", ["dragenter", "dragover"]);
    assertEqual(await mobile.locator(".reading-rail.is-drop-active").count(), 1, "open mobile Reading drawer accepts drag intent");
    await waitForCompositorSettle(mobile);
    await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-drawer.png", fullPage: false });

    await mobile.reload({ waitUntil: "networkidle" });
    await waitForDocPath(mobile, "README.md");
    await assertReadingPreference(mobile, "zen");
    const mobileReloadedZen = await readZenChromeState(mobile);
    assertEqual(mobileReloadedZen.exposure, "idle", "mobile reload clears transient exposure state");
    assertEqual(mobileReloadedZen.pinPressed, "false", "mobile reload clears transient pin state");
    assertEqual(mobileReloadedZen.mobileRailOpen, "false", "mobile reload clears transient drawer state");

    await mobile.click(".zen-top-intent");
    await mobile.click(".mobile-rail-button");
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

    await mobile.click(".zen-top-intent");
    await mobile.click(".mobile-rail-button");
    await mobile.click(".rail-backdrop");
    await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "false");
    assertEqual((await readMobileZenChrome(mobile)).activeElementClass, "mobile-rail-button", "backdrop close restores its Reading trigger");

    await mobile.click(".mobile-rail-button");
    await mobile.keyboard.press("Escape");
    await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "false");
    await assertReadingPreference(mobile, "zen");

    let releaseArchitectureResponse;
    const architectureResponseDelayed = new Promise((resolve) => {
      releaseArchitectureResponse = resolve;
    });
    let architectureRequestSeen;
    const architectureRequestStarted = new Promise((resolve) => {
      architectureRequestSeen = resolve;
    });
    await mobile.route("**/api/file?path=architecture.md", async (route) => {
      architectureRequestSeen();
      await architectureResponseDelayed;
      await route.continue();
    });
    await mobile.click(".mobile-rail-button");
    await mobile.click(".rail-related[data-doc-path='architecture.md']");
    await architectureRequestStarted;
    await mobile.setViewportSize({ width: 1440, height: 900 });
    await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    const desktopDuringDelayedMobileDrawerSelection = await readZenChromeState(mobile);
    assertEqual(desktopDuringDelayedMobileDrawerSelection.exposure, "idle", "desktop breakpoint keeps a delayed mobile drawer selection idle before a viewport return");
    assertEqual(desktopDuringDelayedMobileDrawerSelection.pinPressed, "false", "desktop breakpoint keeps a delayed mobile drawer selection unpinned before a viewport return");
    assertEqual(desktopDuringDelayedMobileDrawerSelection.mobileRailOpen, "false", "desktop breakpoint keeps a delayed mobile drawer selection drawer-closed before a viewport return");
    await mobile.setViewportSize({ width: 390, height: 760 });
    await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    releaseArchitectureResponse();
    await waitForDocPath(mobile, "architecture.md");
    await mobile.unroute("**/api/file?path=architecture.md");
    await assertReadingPreference(mobile, "zen");
    const mobileAfterViewportRoundTrip = await readZenChromeState(mobile);
    assertEqual(mobileAfterViewportRoundTrip.exposure, "idle", "mobile viewport return keeps a delayed mobile drawer selection idle");
    assertEqual(mobileAfterViewportRoundTrip.pinPressed, "false", "mobile viewport return keeps a delayed mobile drawer selection unpinned");
    assertEqual(mobileAfterViewportRoundTrip.mobileRailOpen, "false", "mobile viewport return keeps a delayed mobile drawer selection drawer-closed");
    await mobile.waitForTimeout(2100);
    assertEqual((await readZenChromeState(mobile)).exposure, "idle", "delayed mobile drawer selection cannot restore top exposure after a viewport round trip");
    await closeReadingEntry(mobile, "architecture.md");
    await waitForDocPath(mobile, "README.md");

    let releaseZenModeResponse;
    const zenModeResponseDelayed = new Promise((resolve) => {
      releaseZenModeResponse = resolve;
    });
    let zenModeRequestSeen;
    const zenModeRequestStarted = new Promise((resolve) => {
      zenModeRequestSeen = resolve;
    });
    await mobile.route("**/api/file?path=architecture.md", async (route) => {
      zenModeRequestSeen();
      await zenModeResponseDelayed;
      await route.continue();
    });
    await mobile.click(".zen-top-intent");
    await mobile.click(".mobile-rail-button");
    await mobile.click(".rail-related[data-doc-path='architecture.md']");
    await zenModeRequestStarted;
    await mobile.keyboard.press("z");
    await assertReadingPreference(mobile, "standard");
    await mobile.keyboard.press("z");
    await assertReadingPreference(mobile, "zen");
    await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    releaseZenModeResponse();
    await waitForDocPath(mobile, "architecture.md");
    await mobile.unroute("**/api/file?path=architecture.md");
    const zenModeAfterDelayedMobileDrawerSelection = await readZenChromeState(mobile);
    assertEqual(zenModeAfterDelayedMobileDrawerSelection.exposure, "idle", "Zen mode round trip keeps a delayed mobile drawer selection idle");
    assertEqual(zenModeAfterDelayedMobileDrawerSelection.pinPressed, "false", "Zen mode round trip keeps a delayed mobile drawer selection unpinned");
    assertEqual(zenModeAfterDelayedMobileDrawerSelection.mobileRailOpen, "false", "Zen mode round trip keeps a delayed mobile drawer selection drawer-closed");
    await mobile.waitForTimeout(2100);
    assertEqual((await readZenChromeState(mobile)).exposure, "idle", "Zen mode round trip cannot restore mobile top exposure later");
    await closeReadingEntry(mobile, "architecture.md");
    await waitForDocPath(mobile, "README.md");

    await mobile.waitForSelector(".mermaid-figure svg", { timeout: 10000 });
    await mobile.click("[data-focus-diagram='diagram-0']");
    await mobile.waitForSelector(".focus-layer");
    await assertReadingPreference(mobile, "zen");
    await assertSoftFocusSurface(mobile, "Mobile Diagram Focus", { theme: "dark" });
    await assertReadableSurface(mobile, ".focus-transform", "Mobile Diagram Focus object", { theme: "dark" });
    await mobile.screenshot({ path: "/tmp/danmd-dark-mobile.png", fullPage: false });
    await mobile.keyboard.press("Escape");
    await mobile.waitForSelector(".focus-layer", { state: "detached" });
    await assertReadingPreference(mobile, "zen");
    await mobile.keyboard.press("Escape");
    await assertReadingPreference(mobile, "standard");
    const mobileFits = await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    assert(mobileFits, "mobile reader does not create page-level horizontal overflow");
    await mobile.screenshot({ path: "/tmp/danmd-mobile.png", fullPage: false });
    await openDocument(mobile, "decision-matrix.md");
    await mobile.waitForSelector(".table-figure");
    const mobileTableFits = await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    assert(mobileTableFits, "mobile inline tables do not create page-level horizontal overflow");
    await mobile.screenshot({ path: "/tmp/danmd-table-mobile.png", fullPage: false });
    await openDocument(mobile, "CheckoutPanel.tsx");
    await waitForTsxPreview(mobile, {
      expectedText: "Checkout Signal Panel",
      hostMarker: "__danmdTsxExecuted",
      iframeMarkerValue: "demo tsx executed"
    });
    const mobileSourceState = await mobile.evaluate(() => {
      const frame = document.querySelector(".tsx-document-frame");
      return {
        markdownBodyCount: document.querySelectorAll(".markdown-body.tsx-document").length,
        sourceDocumentCount: document.querySelectorAll(".source-document").length,
        pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
        frameHeight: frame?.getBoundingClientRect().height ?? 0
      };
    });
    assertEqual(mobileSourceState.markdownBodyCount, 1, "mobile file-level TSX renders in the Markdown body slot");
    assertEqual(mobileSourceState.sourceDocumentCount, 0, "mobile file-level TSX omits the source document panel");
    assert(mobileSourceState.pageFits, "mobile rendered TSX document does not create page-level horizontal overflow");
    assert(mobileSourceState.frameHeight > 240, "mobile rendered TSX document iframe grows to rendered content");
    await mobile.screenshot({ path: "/tmp/danmd-source-tsx-mobile.png", fullPage: false });
    await openDocument(mobile, "code-runbook.md");
    await mobile.waitForSelector(".code-figure");
    const mobileCodeState = await mobile.evaluate(() => ({
      pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
      highlightedTokens: document.querySelector("[data-code-id='code-0']").querySelectorAll(".hljs-keyword, .hljs-string, .hljs-title").length
    }));
    assert(mobileCodeState.pageFits, "mobile inline Code Figures do not create page-level horizontal overflow");
    assert(mobileCodeState.highlightedTokens > 0, "mobile inline Code Figures preserve highlighting");
    await mobile.click("[data-focus-code='code-0']");
    await mobile.waitForSelector(".focus-layer-code");
    await assertSoftFocusSurface(mobile, "Mobile Code Focus", { theme: "dark" });
    await assertReadableSurface(mobile, ".code-focus-pre", "Mobile Code Focus object", { theme: "dark" });
    await mobile.screenshot({ path: "/tmp/danmd-code-mobile.png", fullPage: false });
    await mobile.keyboard.press("Escape");
    await mobile.waitForSelector(".focus-layer", { state: "detached" });
    await mobile.close();
    await mobileContext.close();
    await desktopContext.close();
    await captureDeepZenAuditScreenshots(browser, baseUrl);
    await verifyRelatedDocsWorkspace(browser, baseUrl, relatedFixture);
    await verifyHistoryBrowser(browser);

    results.push(["pass", "Browser reader, rendering mode, D2 deferred planning, Reading rail, Related Docs, theme preference, Soft Focus, source/copy, error fallback, and mobile fit"]);
  } finally {
    await browser.close();
    await server.close();
    await fs.promises.rm(relatedFixture.root, { recursive: true, force: true });
  }
}

async function captureDeepZenAuditScreenshots(browser, baseUrl) {
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 940 }, colorScheme: "light" });
  const desktop = await desktopContext.newPage();

  try {
    await desktop.goto(baseUrl, { waitUntil: "networkidle" });
    await desktop.click(".zen-mode-button");
    await desktop.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    await waitForCompositorSettle(desktop);
    const idle = await readZenChromeLayout(desktop);
    assert(idle.singleColumn && !idle.barVisible && !idle.railVisible, "desktop idle audit capture has only the document column");
    await desktop.screenshot({ path: "/tmp/danmd-deep-zen-desktop-idle.png", fullPage: false });

    const baseline = { left: idle.bodyLeft, width: idle.bodyWidth, scrollY: idle.scrollY };
    await desktop.hover(".zen-top-intent");
    await desktop.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
    await waitForCompositorSettle(desktop);
    const top = await readZenChromeLayout(desktop);
    assert(top.barVisible && !top.railVisible, "desktop top audit capture exposes only the reading bar");
    assertEqual(top.bodyLeft, baseline.left, "desktop top audit capture preserves document position");
    assertEqual(top.bodyWidth, baseline.width, "desktop top audit capture preserves document width");
    assertEqual(top.scrollY, baseline.scrollY, "desktop top audit capture preserves document scroll");
    assertEqual(await desktop.$eval(".reading-bar", (bar) => getComputedStyle(bar).backdropFilter), "none", "Zen reading bar disables backdrop filtering");
    assert(await desktop.$eval(".reading-bar", (bar) => getComputedStyle(bar).backgroundColor !== "rgba(0, 0, 0, 0)"), "Zen reading bar has an opaque surface");
    await waitForCompositorSettle(desktop);
    await desktop.screenshot({ path: "/tmp/danmd-deep-zen-desktop-top.png", fullPage: false });

    await desktop.hover(".zen-left-intent");
    await desktop.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await desktop.waitForFunction(() => {
      const rail = document.querySelector(".reading-rail");
      const expectedWidth = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--zen-rail-max"));
      const rect = rail?.getBoundingClientRect();
      return Boolean(rect) && Math.abs(rect.left) <= 0.5 && Math.abs(rect.width - expectedWidth) <= 0.5;
    });
    await waitForCompositorSettle(desktop);
    const rail = await readZenChromeLayout(desktop);
    assert(rail.railVisible && !rail.barVisible, "desktop rail audit capture exposes only the rail");
    assertEqual(rail.bodyLeft, baseline.left, "desktop rail audit capture preserves document position");
    assertEqual(rail.bodyWidth, baseline.width, "desktop rail audit capture preserves document width");
    await waitForCompositorSettle(desktop);
    await desktop.screenshot({ path: "/tmp/danmd-deep-zen-desktop-rail.png", fullPage: false });

    await desktop.click(".rail-pin-button");
    await desktop.hover(".zen-top-intent");
    await desktop.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
    await waitForCompositorSettle(desktop);
    const pinned = await readZenChromeLayout(desktop);
    assert(pinned.barVisible && pinned.railVisible, "desktop pinned audit capture is the explicit coexistence case");
    assertEqual(pinned.bodyLeft, baseline.left, "desktop pinned audit capture preserves document position");
    assertEqual(pinned.bodyWidth, baseline.width, "desktop pinned audit capture preserves document width");
    await waitForCompositorSettle(desktop);
    await desktop.screenshot({ path: "/tmp/danmd-deep-zen-desktop-pinned.png", fullPage: false });
  } finally {
    await desktopContext.close();
  }

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, colorScheme: "dark", reducedMotion: "reduce" });
  const mobile = await mobileContext.newPage();

  try {
    await mobile.goto(baseUrl, { waitUntil: "networkidle" });
    await mobile.click(".zen-mode-button");
    await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    const idle = await readMobileZenChrome(mobile);
    assert(idle.pageFits && !idle.barVisible && !idle.railVisible, "mobile idle audit capture is latent and fitted");
    await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-idle.png", fullPage: false });

    await mobile.click(".zen-top-intent");
    await mobile.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
    const bar = await readMobileZenChrome(mobile);
    assert(bar.pageFits && bar.barVisible && !bar.railVisible, "mobile bar audit capture is fitted without a drawer");
    assertEqual(await mobile.$eval(".reading-bar", (element) => getComputedStyle(element).backdropFilter), "none", "mobile Zen reading bar disables backdrop filtering");
    await waitForCompositorSettle(mobile);
    await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-bar.png", fullPage: false });

    await mobile.click(".mobile-rail-button");
    await mobile.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "true");
    const drawer = await readMobileZenChrome(mobile);
    assert(drawer.pageFits && drawer.railVisible && drawer.backdropVisible, "mobile drawer audit capture is fitted with a visible backdrop");
    assertEqual(drawer.activeElementClass, "rail-drawer-close", "mobile drawer audit capture exposes its close path");
    await waitForCompositorSettle(mobile);
    await mobile.screenshot({ path: "/tmp/danmd-deep-zen-mobile-drawer.png", fullPage: false });
  } finally {
    await mobileContext.close();
  }
}

async function verifyTsxPreviewBrowserSmoke() {
  const playwright = await loadPlaywright();
  if (!playwright) {
    throw new Error("Playwright is required for --tsx-preview verification");
  }

  const fallbackRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-tsx-preview-fallback-"));
  await fs.promises.writeFile(path.join(fallbackRoot, "README.md"), [
    "# TSX Code Fence",
    "",
    "A TSX code fence inside Markdown is code-reading content, not a file-level TSX document.",
    "",
    "```tsx",
    "export function InlineTsxExample() {",
    "  return <strong>Inline TSX code stays code</strong>;",
    "}",
    "```",
    ""
  ].join("\n"));
  await fs.promises.writeFile(path.join(fallbackRoot, "BrokenPreview.tsx"), [
    "import React from \"react\";",
    "import { MissingWidget } from \"./missing-widget\";",
    "",
    "export default function BrokenPreview() {",
    "  return <MissingWidget />;",
    "}",
    ""
  ].join("\n"));

  const context = await createLaunchContext(demoRoot);
  const server = await startVerificationServer({ context, port: 0 });
  const baseUrl = `http://${server.host}:${server.port}`;
  const browser = await playwright.chromium.launch(browserLaunchOptions());

  try {
    const browserContext = await browser.newContext({ viewport: { width: 1280, height: 880 }, colorScheme: "light" });
    const page = await browserContext.newPage();

    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await expectText(page, ".markdown-body h1", "Checkout Intelligence Brief");
    await assertNoTsxPreviewRuntimeSurface(page, "targeted smoke Markdown document");

    await openDocument(page, "ComplexCheckoutWorkspace.tsx");
    await waitForDocPath(page, "ComplexCheckoutWorkspace.tsx");
    await waitForTsxPreview(page, {
      expectedText: "Checkout Route Intelligence",
      hostMarker: "__danmdComplexTsxExecuted",
      iframeMarkerValue: "complex tsx source should not execute"
    });
    const complexSourceState = await page.evaluate(() => {
      const body = document.querySelector(".markdown-body.tsx-document");
      const frame = document.querySelector(".tsx-document-frame");
      return {
        sourceKind: body?.dataset.documentKind,
        sourceLanguage: body?.dataset.sourceLanguage,
        markdownBodyCount: document.querySelectorAll(".markdown-body.tsx-document").length,
        sourceDocumentCount: document.querySelectorAll(".source-document").length,
        sourceCopyCount: document.querySelectorAll("[data-copy-source]").length,
        frameCount: document.querySelectorAll(".tsx-document-frame").length,
        frameBorder: frame ? getComputedStyle(frame).borderTopWidth : "",
        frameHeight: frame?.getBoundingClientRect().height ?? 0
      };
    });
    assertEqual(complexSourceState.sourceKind, "source", "targeted smoke marks rendered TSX document kind");
    assertEqual(complexSourceState.sourceLanguage, "tsx", "targeted smoke marks rendered TSX language");
    assertEqual(complexSourceState.markdownBodyCount, 1, "targeted smoke renders TSX in the Markdown body slot");
    assertEqual(complexSourceState.sourceDocumentCount, 0, "targeted smoke omits the source document panel");
    assertEqual(complexSourceState.sourceCopyCount, 0, "targeted smoke omits source copy controls");
    assertEqual(complexSourceState.frameCount, 1, "targeted smoke renders one file-level TSX document iframe");
    assertEqual(complexSourceState.frameBorder, "0px", "targeted smoke renders TSX iframe without a visible border");
    assert(complexSourceState.frameHeight > 240, "targeted smoke expands TSX iframe height to rendered content");

    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: fallbackRoot }),
      headers: { "content-type": "application/json" }
    });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await expectText(page, ".markdown-body", "InlineTsxExample");
    await assertNoTsxPreviewRuntimeSurface(page, "Markdown TSX code fence");
    await openDocument(page, "BrokenPreview.tsx");
    await waitForDocPath(page, "BrokenPreview.tsx");
    await waitForTsxPreviewError(page, "Unsupported TSX import");
    const brokenState = await page.evaluate(() => ({
      markdownBodyCount: document.querySelectorAll(".markdown-body.tsx-document").length,
      sourceDocumentCount: document.querySelectorAll(".source-document").length,
      sourceCopyCount: document.querySelectorAll("[data-copy-source]").length
    }));
    assertEqual(brokenState.markdownBodyCount, 1, "broken TSX still uses the Markdown body slot");
    assertEqual(brokenState.sourceDocumentCount, 0, "broken TSX does not show source panel by default");
    assertEqual(brokenState.sourceCopyCount, 0, "broken TSX does not show source copy by default");

    await browserContext.close();
    results.push(["pass", "Targeted file-level TSX document render, Markdown TSX code-fence routing, lazy runtime load, sandbox confinement, and fallback smoke"]);
  } finally {
    await browser.close();
    await server.close();
    await fs.promises.rm(fallbackRoot, { recursive: true, force: true });
  }
}

async function createRelatedDocsFixture() {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-related-"));
  const openspecChange = path.join(root, "openspec", "changes", "checkout-routing");
  const openspecSpecDir = path.join(openspecChange, "specs", "reading-workspace");
  const vibeRun = path.join(root, ".vibe", "runs", "2026-05-30-checkout-routing");
  await fs.promises.mkdir(openspecSpecDir, { recursive: true });
  await fs.promises.mkdir(vibeRun, { recursive: true });

  await fs.promises.writeFile(path.join(root, "README.md"), "# Related Workspace\n\nStable default document fixture.\n");
  await fs.promises.writeFile(path.join(openspecChange, "proposal.md"), "# Proposal\n\nOpenSpec proposal fixture.\n");
  await fs.promises.writeFile(path.join(openspecChange, "design.md"), "# Design\n\nOpenSpec design fixture.\n");
  await fs.promises.writeFile(path.join(openspecChange, "tasks.md"), "# Tasks\n\n- [ ] Verify reading workspace.\n");
  await fs.promises.writeFile(path.join(openspecSpecDir, "spec.md"), "# Reading Workspace Spec\n\nSpec fixture.\n");

  await fs.promises.writeFile(path.join(vibeRun, "task-brief.md"), "# Task Brief\n\nVibe task brief fixture.\n");
  await fs.promises.writeFile(path.join(vibeRun, "spec.md"), "# Spec\n\nVibe spec fixture.\n");
  await fs.promises.writeFile(path.join(vibeRun, "design.md"), "# Design\n\nVibe design fixture.\n");
  await fs.promises.writeFile(path.join(vibeRun, "implementation-plan.md"), "# Implementation Plan\n\nVibe plan fixture.\n");
  await fs.promises.writeFile(path.join(vibeRun, "test-report.md"), "# Test Report\n\nVibe test report fixture.\n");
  const disappearingDoc = path.join(root, "disappearing.md");
  await fs.promises.writeFile(disappearingDoc, "# Disappearing\n\nThis file is deleted after the client loads the file index.\n");
  const d2Doc = path.join(root, "d2-target.md");
  await fs.promises.writeFile(d2Doc, [
    "# D2 Target",
    "",
    "```d2",
    "direction: right",
    "frontend -> api -> database",
    "```",
    "",
    "The D2 source stays readable when Deluxe renderer support is deferred.",
    ""
  ].join("\n"));

  return {
    root,
    openspecProposal: path.join(openspecChange, "proposal.md"),
    vibeRunsRoot: path.join(root, ".vibe", "runs"),
    vibeRunName: path.basename(vibeRun),
    vibeSpec: path.join(vibeRun, "spec.md"),
    disappearingDoc,
    d2Doc
  };
}

async function createHistoryBrowserFixture() {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "danmd-history-browser-"));
  const projectA = path.join(root, "project-a");
  const projectB = path.join(root, "project-b");
  await fs.promises.mkdir(projectA, { recursive: true });
  await fs.promises.mkdir(projectB, { recursive: true });

  await fs.promises.writeFile(path.join(projectA, "README.md"), "# Project A\n\nHistory fixture default.\n");
  await fs.promises.writeFile(path.join(projectA, "guide.md"), [
    "# Guide",
    "",
    "History fixture guide.",
    "",
    ...Array.from({ length: 48 }, (_, index) => `Guide paragraph ${index + 1}. This keeps scroll restoration observable in History acceptance.`),
    ""
  ].join("\n"));
  await fs.promises.writeFile(path.join(projectA, "slow.md"), "# Slow\n\nHistory fixture delayed document.\n");
  await fs.promises.writeFile(path.join(projectA, "stale.md"), "# Stale\n\nHistory fixture stale document.\n");
  await fs.promises.writeFile(path.join(projectA, "same-context-stale.md"), "# Same Context Stale\n\nHistory fixture same-context stale document.\n");
  await fs.promises.writeFile(path.join(projectA, ".history-hidden.md"), "# Hidden History\n\nHistory fixture hidden persistent document.\n");
  await fs.promises.writeFile(path.join(projectA, "View.tsx"), [
    "export default function View() {",
    "  return <main><h1>History View</h1><p>Persistent TSX fixture.</p></main>;",
    "}",
    ""
  ].join("\n"));
  await fs.promises.writeFile(path.join(projectB, "README.md"), "# Project B\n\nCross-project History fixture.\n");
  await fs.promises.writeFile(path.join(projectB, "b-notes.md"), "# Project B Notes\n\nDistinct Reading restoration fixture.\n");
  await fs.promises.writeFile(path.join(projectB, "guide.md"), "# Project B Guide\n\nSame-name retarget race fixture.\n");
  await fs.promises.writeFile(path.join(projectB, "slow.md"), "# Project B Slow\n\nSame-name delayed file fixture.\n");

  const projectALink = path.join(root, "project-a-link");
  let symlinkRoot = null;
  try {
    await fs.promises.symlink(projectA, projectALink, process.platform === "win32" ? "junction" : "dir");
    symlinkRoot = projectALink;
  } catch (error) {
    if (!["EACCES", "EPERM", "ENOTSUP"].includes(error.code)) {
      throw error;
    }
  }

  return {
    root,
    projectA: await fs.promises.realpath(projectA),
    projectAReadme: await fs.promises.realpath(path.join(projectA, "README.md")),
    projectAGuide: await fs.promises.realpath(path.join(projectA, "guide.md")),
    projectAStale: await fs.promises.realpath(path.join(projectA, "stale.md")),
    projectASameContextStale: await fs.promises.realpath(path.join(projectA, "same-context-stale.md")),
    projectAHidden: await fs.promises.realpath(path.join(projectA, ".history-hidden.md")),
    projectALink: symlinkRoot,
    projectB: await fs.promises.realpath(projectB),
    projectBReadme: await fs.promises.realpath(path.join(projectB, "README.md")),
    projectBNotes: await fs.promises.realpath(path.join(projectB, "b-notes.md")),
    projectBGuide: await fs.promises.realpath(path.join(projectB, "guide.md")),
    projectBSlow: await fs.promises.realpath(path.join(projectB, "slow.md"))
  };
}

async function verifyHistoryBrowser(browser) {
  const fixture = await createHistoryBrowserFixture();
  const context = await createLaunchContext(fixture.projectA);
  const server = await startVerificationServer({ context, port: 0 });
  const baseUrl = `http://${server.host}:${server.port}`;
  const browserContext = await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: "light" });
  const page = await browserContext.newPage();

  try {
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.waitForFunction(() => document.querySelectorAll(".rail-history").length === 1);

    let rail = await railPaths(page);
    strictAssert.deepEqual(rail.historyNames, ["README.md"]);
    strictAssert.equal(rail.historyContextPaths[0], "README.md");
    strictAssert.equal(await page.locator(".rail-history.is-current").count(), 1);

    const initialHistoryState = await page.evaluate(() => ({
      sectionOrder: [...document.querySelectorAll(".rail-scroll > .rail-section")]
        .map((section) => section.querySelector(".rail-heading-label")?.textContent.trim()),
      historyCloseButtons: document.querySelectorAll(".rail-history [data-close-reading-doc]").length,
      historyTitle: document.querySelector(".rail-history")?.getAttribute("title") ?? "",
      historyParentPath: document.querySelector(".rail-history .rail-doc-path")?.textContent.trim() ?? "",
      historyTime: document.querySelector(".rail-history-time")?.textContent.trim() ?? "",
      currentReadingPaths: [...document.querySelectorAll(".rail-doc.is-current [data-doc-path]")]
        .map((node) => node.getAttribute("data-doc-path")),
      currentHistoryPaths: [...document.querySelectorAll(".rail-history.is-current")]
        .map((node) => node.getAttribute("data-history-context-path"))
    }));
    strictAssert.deepEqual(initialHistoryState.sectionOrder, ["Reading", "Related", "History"]);
    strictAssert.equal(initialHistoryState.historyCloseButtons, 0);
    strictAssert.equal(initialHistoryState.historyTitle, fixture.projectAReadme);
    assert(initialHistoryState.historyParentPath.length > 0, "History row shows a parent path");
    assert(initialHistoryState.historyTime.length > 0, "History row shows a relative time");
    assert(initialHistoryState.currentReadingPaths.includes("README.md"), "current document remains visible in Reading");
    assert(initialHistoryState.currentHistoryPaths.includes("README.md"), "current document is visible in History simultaneously");

    await page.click(".rail-related[data-doc-path='guide.md']");
    await waitForDocPath(page, "guide.md");
    await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "guide.md");

    rail = await railPaths(page);
    strictAssert.deepEqual(rail.historyNames.slice(0, 2), ["guide.md", "README.md"]);
    strictAssert.equal(rail.readingPaths.includes("guide.md"), true);
    strictAssert.equal(await page.locator(".rail-history.is-current").count(), 1);

    await closeReadingEntry(page, "guide.md");
    strictAssert.equal(await page.locator(".rail-history").filter({ hasText: "guide.md" }).count(), 1);

    await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "README.md");
    const droppedName = "history-temporary.md";
    await dropSupportedFileOnRail(page, [{
      name: droppedName,
      type: "text/markdown",
      content: "# Temporary History Exclusion\n\nThis browser-local document must not be recorded.\n"
    }]);
    await expectText(page, ".markdown-body h1", "Temporary History Exclusion");
    const droppedPath = await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path");
    const historyAfterDrop = (await fetchJson(`${baseUrl}/api/history`)).entries;
    assert(!historyAfterDrop.some((entry) => entry.path.includes(droppedName) || entry.name.includes(droppedName)), "temporary drop never enters canonical History");
    rail = await railPaths(page);
    assert(!rail.historyNames.some((name) => name.includes(droppedName)), "temporary drop never enters displayed History names");
    assert(!rail.historyPaths.some((historyPath) => historyPath.includes(droppedName)), "temporary drop never enters displayed canonical History paths");
    await closeReadingEntry(page, droppedPath);
    await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "README.md");

    let retryRecordAttempts = 0;
    let firstAcceptedSequence = null;
    const failFirstRecord = async (route) => {
      retryRecordAttempts += 1;
      if (retryRecordAttempts === 1) {
        const upstream = await route.fetch();
        strictAssert.equal(upstream.status(), 200);
        firstAcceptedSequence = (await upstream.json()).entries[0].sequence;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Synthetic first record failure" })
        });
        return;
      }
      await route.continue();
    };
    await page.route("**/api/history/record", failFirstRecord);
    await openDocument(page, "View.tsx");
    await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "View.tsx");
    await page.unroute("**/api/history/record", failFirstRecord);
    strictAssert.equal(retryRecordAttempts, 2);
    const historyAfterRetry = (await fetchJson(`${baseUrl}/api/history`)).entries;
    strictAssert.equal(historyAfterRetry.filter((entry) => entry.name === "View.tsx").length, 1);
    strictAssert.equal(historyAfterRetry.find((entry) => entry.name === "View.tsx").sequence, firstAcceptedSequence);

    let failedRecordAttempts = 0;
    const failBothRecords = async (route) => {
      failedRecordAttempts += 1;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Synthetic persistent record failure" })
      });
    };
    await page.route("**/api/history/record", failBothRecords);
    await openDocument(page, "slow.md");
    await page.waitForFunction(() => document.querySelector(".rail-history-status")?.textContent.includes("History could not be updated"));
    strictAssert.equal(failedRecordAttempts, 2);
    await expectText(page, ".markdown-body h1", "Slow");
    assert(await page.locator(".rail-doc-main[data-doc-path='README.md']").isEnabled(), "reader navigation remains usable after History record failure");
    assert(!(await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.name === "slow.md"), "failed persistent record does not create a History entry");
    await page.unroute("**/api/history/record", failBothRecords);
    await page.click(".rail-doc-main[data-doc-path='README.md']");
    await waitForDocPath(page, "README.md");
    await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "README.md");

    const unavailableContext = await browser.newContext({ viewport: { width: 1100, height: 760 }, colorScheme: "light" });
    const unavailablePage = await unavailableContext.newPage();
    let releaseInitialRecord;
    const initialRecordGate = new Promise((resolve) => {
      releaseInitialRecord = resolve;
    });
    let initialRecordSeen;
    const initialRecordStarted = new Promise((resolve) => {
      initialRecordSeen = resolve;
    });
    const failInitialHistoryGet = async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Synthetic initial History failure" })
      });
    };
    const delayInitialRecord = async (route) => {
      initialRecordSeen();
      await initialRecordGate;
      await route.continue();
    };
    await unavailablePage.route("**/api/history", failInitialHistoryGet);
    await unavailablePage.route("**/api/history/record", delayInitialRecord);
    await unavailablePage.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await initialRecordStarted;
    await expectText(unavailablePage, ".markdown-body h1", "Project A");
    assert(await unavailablePage.locator(".rail-doc").count() > 0, "initial History GET failure leaves Reading rendered");
    assert(await unavailablePage.locator(".rail-related").count() > 0, "initial History GET failure leaves Related rendered");
    await expectText(unavailablePage, ".rail-history-status", "History unavailable: Synthetic initial History failure");
    releaseInitialRecord();
    await unavailablePage.unroute("**/api/history", failInitialHistoryGet);
    await unavailablePage.unroute("**/api/history/record", delayInitialRecord);
    await unavailablePage.reload({ waitUntil: "networkidle" });
    await unavailablePage.waitForFunction(() => document.querySelectorAll(".rail-history").length > 0);
    strictAssert.equal(await unavailablePage.locator(".rail-history-status").count(), 0);
    await unavailablePage.close();
    await unavailableContext.close();

    let releaseSlowResponse;
    const slowResponseGate = new Promise((resolve) => {
      releaseSlowResponse = resolve;
    });
    let slowRequestSeen;
    const slowRequestStarted = new Promise((resolve) => {
      slowRequestSeen = resolve;
    });
    const delaySlowDocument = async (route) => {
      slowRequestSeen();
      await slowResponseGate;
      await route.continue();
    };
    await page.route("**/api/file?path=slow.md", delaySlowDocument);
    await page.click(".rail-doc-main[data-doc-path='slow.md']");
    await slowRequestStarted;
    await page.click(".rail-related[data-doc-path='guide.md']");
    await waitForDocPath(page, "guide.md");
    await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "guide.md");
    const slowResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === "/api/file" && url.searchParams.get("path") === "slow.md";
    });
    releaseSlowResponse();
    await slowResponse;
    await page.unroute("**/api/file?path=slow.md", delaySlowDocument);
    const historyAfterLatestLoad = (await fetchJson(`${baseUrl}/api/history`)).entries;
    strictAssert.equal(historyAfterLatestLoad[0].name, "guide.md");
    assert(!historyAfterLatestLoad.some((entry) => entry.name === "slow.md"), "superseded slow load never enters History");

    let releaseTargetedRecord;
    const targetedRecordGate = new Promise((resolve) => {
      releaseTargetedRecord = resolve;
    });
    let targetedRecordSeen;
    const targetedRecordStarted = new Promise((resolve) => {
      targetedRecordSeen = resolve;
    });
    const delayTargetedRecord = async (route) => {
      targetedRecordSeen();
      await targetedRecordGate;
      await route.continue();
    };
    await page.route("**/api/history/record", delayTargetedRecord);
    await page.click(".rail-doc-main[data-doc-path='README.md']");
    await waitForDocPath(page, "README.md");
    await targetedRecordStarted;
    const renderedBody = await page.$("#markdown-body");
    assert(renderedBody, "targeted History refresh captures the rendered Markdown body");
    const chromeBeforeHistoryRefresh = await page.evaluate(() => ({
      zenChromeExposure: document.documentElement.dataset.zenChromeExposure,
      mobileRailOpen: document.documentElement.dataset.mobileRailOpen,
      railScrollTop: document.querySelector(".rail-scroll")?.scrollTop ?? 0
    }));
    releaseTargetedRecord();
    await page.waitForFunction(() => document.querySelector(".rail-history .rail-doc-name")?.textContent.trim() === "README.md");
    await page.unroute("**/api/history/record", delayTargetedRecord);
    assert(await renderedBody.evaluate((node) => node.isConnected && node === document.querySelector("#markdown-body")), "History refresh preserves the exact rendered Markdown body node");
    assert(!(await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.name === "slow.md"), "superseded slow load remains absent after the next queued record completes");
    strictAssert.deepEqual(await page.evaluate(() => ({
      zenChromeExposure: document.documentElement.dataset.zenChromeExposure,
      mobileRailOpen: document.documentElement.dataset.mobileRailOpen,
      railScrollTop: document.querySelector(".rail-scroll")?.scrollTop ?? 0
    })), chromeBeforeHistoryRefresh);

    await openDocument(page, "same-context-stale.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectASameContextStale);
    await openDocument(page, "README.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAReadme);

    let releasePrePruneHistoryResponse;
    const prePruneHistoryResponseGate = new Promise((resolve) => {
      releasePrePruneHistoryResponse = resolve;
    });
    let prePruneHistoryResponseSeen;
    const prePruneHistoryResponseStarted = new Promise((resolve) => {
      prePruneHistoryResponseSeen = resolve;
    });
    const delayPrePruneHistoryResponse = async (route) => {
      const upstream = await route.fetch();
      prePruneHistoryResponseSeen();
      await prePruneHistoryResponseGate;
      await route.fulfill({ response: upstream });
    };
    await page.route("**/api/history/record", delayPrePruneHistoryResponse);
    await openDocument(page, "README.md");
    await prePruneHistoryResponseStarted;

    await fs.promises.rm(fixture.projectASameContextStale);
    let sameContextStaleOpenRequests = 0;
    const countSameContextStaleOpen = (request) => {
      if (new URL(request.url()).pathname === "/api/history/open") {
        sameContextStaleOpenRequests += 1;
      }
    };
    page.on("request", countSameContextStaleOpen);
    await clickHistoryPath(page, fixture.projectASameContextStale);
    await page.waitForFunction(() =>
      document.querySelector(".rail-history-status")?.textContent.includes("History file no longer exists"),
    null,
    { timeout: 3000 });
    page.off("request", countSameContextStaleOpen);
    await expectText(page, ".markdown-body h1", "Project A");
    strictAssert.equal(
      await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"),
      "README.md"
    );
    strictAssert.equal(sameContextStaleOpenRequests, 1);
    strictAssert.equal((await railPaths(page)).historyPaths.includes(fixture.projectASameContextStale), false);
    strictAssert.equal(
      (await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === fixture.projectASameContextStale),
      false
    );
    strictAssert.equal((await fetchJson(`${baseUrl}/api/context`)).root, fixture.projectA);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/health`)).ok, true);

    const delayedPrePruneResponse = page.waitForResponse((response) =>
      new URL(response.url()).pathname === "/api/history/record");
    releasePrePruneHistoryResponse();
    await delayedPrePruneResponse;
    await page.waitForTimeout(60);
    await page.unroute("**/api/history/record", delayPrePruneHistoryResponse);
    strictAssert.equal(
      (await railPaths(page)).historyPaths.includes(fixture.projectASameContextStale),
      false
    );

    await page.waitForFunction(() => document.querySelectorAll(".rail-history").length >= 3);
    await page.locator("[data-rail-section='history']").scrollIntoViewIfNeeded();
    const visibleHistoryRows = await page.evaluate(() => {
      const scroll = document.querySelector(".rail-scroll").getBoundingClientRect();
      return [...document.querySelectorAll(".rail-history")]
        .filter((row) => {
          const rect = row.getBoundingClientRect();
          return rect.bottom > scroll.top && rect.top < scroll.bottom;
        }).length;
    });
    assert(visibleHistoryRows >= 3, `desktop History capture shows at least three rows (${visibleHistoryRows})`);
    await page.screenshot({ path: "/tmp/danmd-history-desktop.png", fullPage: false });

    await page.evaluate((root) => {
      const key = `danmd:v1:${root}`;
      const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(key, JSON.stringify({
        ...stored,
        readingList: ["README.md", "guide.md"],
        openDocs: ["README.md", "guide.md"],
        activePath: "README.md",
        readingPreference: "standard"
      }));
    }, fixture.projectA);

    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: fixture.projectB }));
    await page.reload({ waitUntil: "networkidle" });
    await expectText(page, ".markdown-body h1", "Project B");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectBReadme);
    strictAssert.deepEqual((await railPaths(page)).readingPaths, ["README.md"]);

    await openDocument(page, "b-notes.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectBNotes);
    strictAssert.deepEqual((await railPaths(page)).readingPaths, ["b-notes.md", "README.md"]);

    await page.evaluate((root) => {
      const key = `danmd:v1:${root}`;
      const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(key, JSON.stringify({
        ...stored,
        readingList: ["b-notes.md", "README.md"],
        openDocs: ["b-notes.md", "README.md"],
        activePath: "b-notes.md",
        readingPreference: "standard"
      }));
    }, fixture.projectB);

    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: fixture.projectA }));
    await page.reload({ waitUntil: "networkidle" });
    await expectText(page, ".markdown-body h1", "Project A");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAReadme);
    strictAssert.deepEqual((await railPaths(page)).readingPaths, ["README.md", "guide.md"]);

    await openDocument(page, "stale.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAStale);
    await openDocument(page, "README.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAReadme);
    await fs.promises.rm(fixture.projectAStale);

    let releaseRetargetRecord;
    const retargetRecordGate = new Promise((resolve) => {
      releaseRetargetRecord = resolve;
    });
    let retargetRecordSeen;
    const retargetRecordStarted = new Promise((resolve) => {
      retargetRecordSeen = resolve;
    });
    const delayRecordAcrossRetarget = async (route) => {
      const body = route.request().postDataJSON();
      assert(typeof body.receipt === "string" && !Object.hasOwn(body, "path"), "browser records History with only a read receipt");
      retargetRecordSeen();
      await retargetRecordGate;
      await route.continue();
    };
    await page.route("**/api/history/record", delayRecordAcrossRetarget);
    await openDocument(page, "guide.md");
    await retargetRecordStarted;

    let releaseRetargetFile;
    const retargetFileGate = new Promise((resolve) => {
      releaseRetargetFile = resolve;
    });
    let retargetFileSeen;
    const retargetFileStarted = new Promise((resolve) => {
      retargetFileSeen = resolve;
    });
    const delayFileAcrossRetarget = async (route) => {
      retargetFileSeen();
      await retargetFileGate;
      await route.continue();
    };
    await page.route("**/api/file?path=slow.md", delayFileAcrossRetarget);
    const slowClicked = await page.evaluate(() => {
      const button = [...document.querySelectorAll(".reading-rail [data-doc-path]")]
        .find((candidate) => candidate.dataset.docPath === "slow.md");
      button?.click();
      return Boolean(button);
    });
    assert(slowClicked, "retarget race exposes slow.md in Reading or Related");
    await retargetFileStarted;

    const projectAContextPayload = await fetchJson(`${baseUrl}/api/context`);
    const freezeOldBrowserContext = async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(projectAContextPayload)
      });
    };
    await page.route("**/api/context", freezeOldBrowserContext);

    let releaseCrossProjectOpen;
    const crossProjectOpenGate = new Promise((resolve) => {
      releaseCrossProjectOpen = resolve;
    });
    let crossProjectRetargeted;
    const crossProjectRetargetDone = new Promise((resolve) => {
      crossProjectRetargeted = resolve;
    });
    let crossProjectOpenRequests = 0;
    const delayCrossProjectOpen = async (route) => {
      crossProjectOpenRequests += 1;
      const upstream = await route.fetch();
      strictAssert.equal(upstream.status(), 200);
      crossProjectRetargeted();
      await crossProjectOpenGate;
      await route.fulfill({ response: upstream });
    };
    await page.route("**/api/history/open", delayCrossProjectOpen);
    const historyBeforeCrossProjectOpen = (await railPaths(page)).historyPaths;
    const originalUrl = page.url();
    const originalPageCount = browserContext.pages().length;
    let crossProjectReload;
    const crossProjectOpenRequest = page.waitForRequest((request) =>
      new URL(request.url()).pathname === "/api/history/open",
    { timeout: 5000 });
    await clickHistoryPath(page, fixture.projectBReadme);
    try {
      await crossProjectOpenRequest;
      await crossProjectRetargetDone;
      strictAssert.deepEqual((await railPaths(page)).historyPaths, historyBeforeCrossProjectOpen);
      strictAssert.equal((await fetchJson(`${baseUrl}/api/context`)).root, fixture.projectB);
      const historyLockState = await page.evaluate((openingPath) => ({
        readingCount: document.querySelectorAll(".rail-doc-main[data-doc-path]").length,
        closeCount: document.querySelectorAll(".rail-doc-close[data-close-reading-doc]").length,
        relatedCount: document.querySelectorAll(".rail-related[data-doc-path]").length,
        readingDisabled: [...document.querySelectorAll(".rail-doc-main[data-doc-path]")]
          .every((button) => button.disabled),
        closeDisabled: [...document.querySelectorAll(".rail-doc-close[data-close-reading-doc]")]
          .every((button) => button.disabled),
        relatedDisabled: [...document.querySelectorAll(".rail-related[data-doc-path]")]
          .every((button) => button.disabled),
        historyDisabled: [...document.querySelectorAll(".rail-history")]
          .every((button) => button.disabled),
        dropDisabled: document.querySelector(".reading-rail")?.getAttribute("aria-disabled") ?? null,
        openingBusy: [...document.querySelectorAll(".rail-history")]
          .find((button) => button.dataset.historyPath === openingPath)
          ?.getAttribute("aria-busy") ?? null
      }), fixture.projectBReadme);
      assert(historyLockState.readingCount > 0, "exclusive retarget covers a non-empty Reading list");
      assert(historyLockState.closeCount > 0, "exclusive retarget covers Reading close controls");
      assert(historyLockState.relatedCount > 0, "exclusive retarget covers a non-empty Related list");
      strictAssert.equal(historyLockState.readingDisabled, true);
      strictAssert.equal(historyLockState.closeDisabled, true);
      strictAssert.equal(historyLockState.relatedDisabled, true);
      strictAssert.equal(historyLockState.historyDisabled, true);
      strictAssert.equal(historyLockState.dropDisabled, "true");
      strictAssert.equal(historyLockState.openingBusy, "true");

      let blockedNavigationRequests = 0;
      const countBlockedNavigation = (request) => {
        const pathname = new URL(request.url()).pathname;
        if (pathname === "/api/file" || pathname === "/api/history/open") {
          blockedNavigationRequests += 1;
        }
      };
      page.on("request", countBlockedNavigation);
      await page.evaluate(() => {
        document.querySelector(".rail-doc-main[data-doc-path]")?.click();
        document.querySelector(".rail-related[data-doc-path]")?.click();
        [...document.querySelectorAll(".rail-history")]
          .find((button) => !button.hasAttribute("aria-busy"))
          ?.click();
      });
      await page.waitForTimeout(120);
      page.off("request", countBlockedNavigation);
      strictAssert.equal(crossProjectOpenRequests, 1);
      strictAssert.equal(blockedNavigationRequests, 0);
      await expectText(page, ".markdown-body h1", "Guide");

      const delayedRecordResponse = page.waitForResponse((response) =>
        new URL(response.url()).pathname === "/api/history/record" && response.status() === 200);
      releaseRetargetRecord();
      await delayedRecordResponse;
      const historyAfterDelayedRecord = (await fetchJson(`${baseUrl}/api/history`)).entries;
      assert(historyAfterDelayedRecord.some((entry) => entry.path === fixture.projectAGuide), "delayed receipt records the project A guide");
      assert(!historyAfterDelayedRecord.some((entry) => entry.path === fixture.projectBGuide), "delayed receipt is not reinterpreted as the project B guide");

      const delayedFileResponse = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.pathname === "/api/file" && url.searchParams.get("path") === "slow.md";
      });
      releaseRetargetFile();
      await delayedFileResponse;
      await expectText(page, ".markdown-body h1", "Guide");
      strictAssert.equal(
        await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"),
        "guide.md"
      );

      await page.unroute("**/api/context", freezeOldBrowserContext);
      await page.unroute("**/api/history/record", delayRecordAcrossRetarget);
      await page.unroute("**/api/file?path=slow.md", delayFileAcrossRetarget);
      crossProjectReload = page.waitForNavigation({ waitUntil: "domcontentloaded" });
    } finally {
      releaseRetargetRecord();
      releaseRetargetFile();
      releaseCrossProjectOpen();
    }
    await crossProjectReload;
    await page.waitForFunction((root) => document.querySelector(".reading-doc-path")?.textContent.includes("README.md")
      && localStorage.getItem(`danmd:v1:${root}`) !== null, fixture.projectB);
    await page.unroute("**/api/history/open", delayCrossProjectOpen);
    await expectText(page, ".markdown-body h1", "Project B");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectBReadme);
    strictAssert.equal(page.url(), originalUrl);
    strictAssert.equal(browserContext.pages().length, originalPageCount);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/context`)).root, fixture.projectB);
    strictAssert.equal(await page.locator(".rail-history.is-current").count(), 1);
    strictAssert.deepEqual((await railPaths(page)).readingPaths, ["README.md", "b-notes.md"]);
    strictAssert.deepEqual(await page.evaluate((root) =>
      JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}").readingList,
    fixture.projectB), ["README.md", "b-notes.md"]);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/history`)).entries[0].path, fixture.projectBReadme);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === fixture.projectBGuide), false);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === fixture.projectBSlow), false);
    const sameNameHistoryRows = await page.evaluate(() =>
      [...document.querySelectorAll(".rail-history")]
        .filter((row) => row.querySelector(".rail-doc-name")?.textContent.trim() === "README.md")
        .map((row) => {
          const label = row.querySelector(".rail-doc-path");
          return {
            title: row.getAttribute("title"),
            label: label?.textContent.trim() ?? "",
            labelFits: label ? label.scrollWidth <= label.clientWidth + 1 : false
          };
        })
    );
    strictAssert.equal(sameNameHistoryRows.length, 2);
    strictAssert.equal(new Set(sameNameHistoryRows.map((row) => row.label)).size, 2);
    assert(sameNameHistoryRows.every((row) => !path.isAbsolute(row.label)), "same-name History labels are concise rather than absolute paths");
    assert(sameNameHistoryRows.every((row) => row.labelFits), "same-name History labels are fully visible in the rail");
    strictAssert.equal(
      sameNameHistoryRows.find((row) => row.title === fixture.projectAReadme)?.label.endsWith("project-a"),
      true
    );
    strictAssert.equal(
      sameNameHistoryRows.find((row) => row.title === fixture.projectBReadme)?.label.endsWith("project-b"),
      true
    );

    await clickHistoryPath(page, fixture.projectAStale);
    await page.waitForFunction(() => document.querySelector(".rail-history-status")?.textContent.includes("History file no longer exists"));
    await expectText(page, ".markdown-body h1", "Project B");
    strictAssert.equal(
      await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"),
      "README.md"
    );
    strictAssert.equal((await railPaths(page)).historyPaths.includes(fixture.projectAStale), false);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === fixture.projectAStale), false);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/health`)).ok, true);
    strictAssert.equal(browserContext.pages().length, originalPageCount);

    const projectAReload = page.waitForNavigation({ waitUntil: "domcontentloaded" });
    await clickHistoryPath(page, fixture.projectAReadme);
    await projectAReload;
    await page.waitForFunction((root) => document.querySelector(".reading-doc-path")?.textContent.includes("README.md")
      && localStorage.getItem(`danmd:v1:${root}`) !== null, fixture.projectA);
    await expectText(page, ".markdown-body h1", "Project A");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAReadme);
    strictAssert.equal(page.url(), originalUrl);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/context`)).root, fixture.projectA);
    strictAssert.equal(await page.locator(".rail-history.is-current").count(), 1);
    strictAssert.deepEqual((await railPaths(page)).readingPaths, ["README.md", "guide.md"]);
    strictAssert.deepEqual(await page.evaluate((root) =>
      JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}").readingList,
    fixture.projectA), ["README.md", "guide.md"]);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/history`)).entries[0].path, fixture.projectAReadme);

    const hiddenSeed = await readAndRecordHistory(baseUrl, ".history-hidden.md");
    strictAssert.equal(hiddenSeed.history.entries[0].path, fixture.projectAHidden);
    strictAssert.equal((await railPaths(page)).readingPaths.includes(".history-hidden.md"), false);
    await openDocument(page, "README.md");
    await page.waitForFunction((historyPath) =>
      [...document.querySelectorAll(".rail-history")].some((row) => row.dataset.historyPath === historyPath),
    fixture.projectAHidden);
    await clickHistoryPath(page, fixture.projectAHidden);
    await page.waitForFunction(() =>
      document.querySelector(".markdown-body h1")?.textContent.includes("Hidden History"));
    await page.waitForFunction(() =>
      document.querySelector(".rail-doc.is-current [data-doc-path='.history-hidden.md']"),
    null,
    { timeout: 3000 });
    strictAssert.equal(
      await page.locator("[data-close-reading-doc='.history-hidden.md']").count(),
      1
    );
    strictAssert.equal(await page.evaluate((root) =>
      JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}").readingList.includes(".history-hidden.md"),
    fixture.projectA), true);
    strictAssert.equal(await page.evaluate((root) =>
      JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}").materializedFiles
        ?.some((file) => file.path === ".history-hidden.md"),
    fixture.projectA), true);

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => document.querySelector(".markdown-body h1, .empty-state"));
    const hiddenRestoreState = await page.evaluate((root) => ({
      heading: document.querySelector(".markdown-body h1")?.textContent.trim() ?? "",
      activePath: document.querySelector(".rail-doc.is-current [data-doc-path]")?.dataset.docPath ?? "",
      readingPaths: [...document.querySelectorAll(".rail-doc [data-doc-path]")]
        .map((node) => node.getAttribute("data-doc-path")),
      stored: JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}")
    }), fixture.projectA);
    strictAssert.equal(
      hiddenRestoreState.readingPaths.includes(".history-hidden.md"),
      true,
      `hidden History entry restores after reload: ${JSON.stringify(hiddenRestoreState)}`
    );
    strictAssert.equal(hiddenRestoreState.activePath, "README.md");
    strictAssert.equal(hiddenRestoreState.heading, "Project A");
    strictAssert.equal(await page.locator("[data-close-reading-doc='.history-hidden.md']").count(), 1);
    await closeReadingEntry(page, ".history-hidden.md");
    strictAssert.equal((await railPaths(page)).readingPaths.includes(".history-hidden.md"), false);
    strictAssert.equal((await railPaths(page)).historyPaths.includes(fixture.projectAHidden), true);
    strictAssert.equal(await page.evaluate((root) =>
      JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}").readingList.includes(".history-hidden.md"),
    fixture.projectA), false);

    const historyBeforeForbiddenOpen = (await railPaths(page)).historyPaths;
    const rejectForbiddenHistoryOpen = async (route) => {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ error: "Synthetic History permission denied" })
      });
    };
    await page.route("**/api/history/open", rejectForbiddenHistoryOpen);
    await clickHistoryPath(page, fixture.projectBNotes);
    await page.waitForFunction(() =>
      document.querySelector(".rail-history-status")?.textContent.includes("Synthetic History permission denied"));
    await page.unroute("**/api/history/open", rejectForbiddenHistoryOpen);
    await expectText(page, ".markdown-body h1", "Project A");
    strictAssert.equal(
      await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"),
      "README.md"
    );
    strictAssert.deepEqual((await railPaths(page)).historyPaths, historyBeforeForbiddenOpen);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === fixture.projectBNotes), true);
    strictAssert.equal(await page.locator(".rail-history:disabled").count(), 0);

    let releaseTransientHistoryOpen;
    const transientHistoryOpenGate = new Promise((resolve) => {
      releaseTransientHistoryOpen = resolve;
    });
    const rejectTransientHistoryOpen = async (route) => {
      await transientHistoryOpenGate;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Synthetic History service unavailable" })
      });
    };
    const failedRetargetBody = await page.$("#markdown-body");
    assert(failedRetargetBody, "failed retarget coherence captures the current Markdown body");
    const failedRetargetBefore = await page.evaluate((root) => ({
      activePath: document.querySelector(".rail-doc.is-current [data-doc-path]")?.dataset.docPath ?? "",
      heading: document.querySelector(".markdown-body h1")?.textContent.trim() ?? "",
      readingPaths: [...document.querySelectorAll(".rail-doc [data-doc-path]")]
        .map((node) => node.getAttribute("data-doc-path")),
      storedReadingPaths: JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}").readingList ?? []
    }), fixture.projectA);
    await page.route("**/api/history/open", rejectTransientHistoryOpen);
    let failedRetargetPendingState = null;
    let blockedDropEvents = null;
    try {
      const transientOpenRequest = page.waitForRequest((request) =>
        new URL(request.url()).pathname === "/api/history/open",
      { timeout: 5000 });
      await page.evaluate((historyPath) => {
        [...document.querySelectorAll(".rail-history")]
          .find((button) => button.dataset.historyPath === historyPath)
          ?.focus();
      }, fixture.projectBNotes);
      await clickHistoryPath(page, fixture.projectBNotes);
      await transientOpenRequest;
      failedRetargetPendingState = await page.evaluate(() => ({
        closeDisabled: [...document.querySelectorAll(".rail-doc-close[data-close-reading-doc]")]
          .every((button) => button.disabled),
        dropDisabled: document.querySelector(".reading-rail")?.getAttribute("aria-disabled") ?? null
      }));
      await page.evaluate(() => {
        [...document.querySelectorAll(".reading-rail [data-doc-path]")]
          .find((button) => button.dataset.docPath === "guide.md")
          ?.click();
        const close = [...document.querySelectorAll("[data-close-reading-doc]")]
          .find((button) => button.dataset.closeReadingDoc === "guide.md");
        if (close) {
          close.disabled = false;
          close.click();
        }
      });
      blockedDropEvents = await dropFilesOnRail(page, [{
        name: "blocked-during-history.md",
        type: "text/markdown",
        content: "# This Drop Must Stay Blocked\n"
      }]);
      await page.waitForTimeout(120);
      releaseTransientHistoryOpen();
      await page.waitForFunction(() =>
        document.querySelector(".rail-history-status")?.textContent.includes("Synthetic History service unavailable"));
      await expectText(page, ".rail-history-status", "Synthetic History service unavailable");
    } finally {
      releaseTransientHistoryOpen();
      await page.unroute("**/api/history/open", rejectTransientHistoryOpen);
    }
    const failedRetargetAfter = await page.evaluate(({ root, historyPath }) => ({
      activePath: document.querySelector(".rail-doc.is-current [data-doc-path]")?.dataset.docPath ?? "",
      heading: document.querySelector(".markdown-body h1")?.textContent.trim() ?? "",
      readingPaths: [...document.querySelectorAll(".rail-doc [data-doc-path]")]
        .map((node) => node.getAttribute("data-doc-path")),
      storedReadingPaths: JSON.parse(localStorage.getItem(`danmd:v1:${root}`) ?? "{}").readingList ?? [],
      droppedAccepted: [...document.querySelectorAll(".rail-doc-name")]
        .some((node) => node.textContent.trim() === "blocked-during-history.md"),
      focusedHistoryPath: document.activeElement?.dataset.historyPath ?? null,
      initiatingRowPresent: [...document.querySelectorAll(".rail-history")]
        .some((row) => row.dataset.historyPath === historyPath),
      currentRows: document.querySelectorAll(".rail-doc.is-current").length,
      dropDisabled: document.querySelector(".reading-rail")?.getAttribute("aria-disabled") ?? null
    }), { root: fixture.projectA, historyPath: fixture.projectBNotes });
    strictAssert.equal(failedRetargetPendingState.closeDisabled, true);
    strictAssert.equal(failedRetargetPendingState.dropDisabled, "true");
    assert(blockedDropEvents.every((event) => event.defaultPrevented), "pending retarget prevents browser file-drop navigation");
    strictAssert.deepEqual(failedRetargetAfter.readingPaths, failedRetargetBefore.readingPaths);
    strictAssert.deepEqual(failedRetargetAfter.storedReadingPaths, failedRetargetBefore.storedReadingPaths);
    strictAssert.equal(failedRetargetAfter.activePath, failedRetargetBefore.activePath);
    strictAssert.equal(failedRetargetAfter.heading, failedRetargetBefore.heading);
    strictAssert.equal(failedRetargetAfter.droppedAccepted, false);
    strictAssert.equal(failedRetargetAfter.initiatingRowPresent, true);
    strictAssert.equal(failedRetargetAfter.focusedHistoryPath, fixture.projectBNotes);
    strictAssert.equal(failedRetargetAfter.currentRows, 1);
    strictAssert.equal(failedRetargetAfter.dropDisabled, null);
    assert(
      await failedRetargetBody.evaluate((node) => node.isConnected && node === document.querySelector("#markdown-body")),
      "failed retarget preserves the exact rendered Markdown body node"
    );
    strictAssert.equal(await page.locator(".rail-doc-main:disabled, .rail-doc-close:disabled, .rail-related:disabled, .rail-history:disabled").count(), 0);
    await openDocument(page, "guide.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAGuide);
    await expectText(page, ".markdown-body h1", "Guide");
    strictAssert.equal(
      await page.locator(".rail-doc.is-current [data-doc-path]").getAttribute("data-doc-path"),
      "guide.md"
    );
    strictAssert.equal((await railPaths(page)).historyPaths.includes(fixture.projectBNotes), true);
    strictAssert.equal((await fetchJson(`${baseUrl}/api/history`)).entries.some((entry) => entry.path === fixture.projectBNotes), true);
    strictAssert.equal(await page.locator(".rail-history:disabled").count(), 0);

    await openDocument(page, "guide.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAGuide);
    const guideSavedScrollY = await page.evaluate(() => {
      window.scrollTo(0, Math.min(420, document.documentElement.scrollHeight - window.innerHeight));
      return Math.round(window.scrollY);
    });
    assert(guideSavedScrollY > 0, "History Zen acceptance has a nonzero destination scroll position");
    await openDocument(page, "README.md");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAReadme);
    await page.click(".zen-mode-button");
    await assertReadingPreference(page, "zen");
    const zenDocumentBeforeHistoryOpen = await page.evaluate(() => {
      const body = document.querySelector(".markdown-body").getBoundingClientRect();
      return { left: Math.round(body.left), width: Math.round(body.width) };
    });
    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "rail");
    await page.waitForFunction(() => document.querySelector(".reading-rail").getBoundingClientRect().left >= 0);
    const zenRailBeforeHistoryOpen = await readZenChromeLayout(page);
    assert(zenRailBeforeHistoryOpen.railVisible, "desktop Zen reveals History through the Reading rail");
    assert(!zenRailBeforeHistoryOpen.barVisible, "desktop Zen History access does not expose the top bar");
    assert(await page.locator("[data-rail-section='history']").isVisible(), "desktop Zen History section is reachable");
    let sameContextHistoryOpenRequests = 0;
    const countSameContextHistoryOpen = (request) => {
      if (new URL(request.url()).pathname === "/api/history/open") {
        sameContextHistoryOpenRequests += 1;
      }
    };
    page.on("request", countSameContextHistoryOpen);
    await clickHistoryPath(page, fixture.projectAGuide);
    await waitForDocPath(page, "guide.md");
    page.off("request", countSameContextHistoryOpen);
    strictAssert.equal(sameContextHistoryOpenRequests, 0);
    await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "idle");
    await assertScrollRestored(page, guideSavedScrollY, "same-context History preserves existing destination scroll restoration");
    const zenDocumentAfterHistoryOpen = await page.evaluate(() => {
      const body = document.querySelector(".markdown-body").getBoundingClientRect();
      return { left: Math.round(body.left), width: Math.round(body.width) };
    });
    strictAssert.deepEqual(zenDocumentAfterHistoryOpen, zenDocumentBeforeHistoryOpen);
    assert(!(await readZenChromeLayout(page)).barVisible, "same-context History load leaves the desktop Zen top bar hidden");
    await page.waitForFunction((historyPath) =>
      document.querySelector(".rail-history")?.dataset.historyPath === historyPath,
    fixture.projectAGuide);
    await page.dispatchEvent(".zen-left-intent", "pointerover");
    await page.waitForFunction(() => document.querySelector(".reading-rail").getBoundingClientRect().left >= 0);
    await page.click(".rail-pin-button");
    await page.locator("[data-rail-section='history']").scrollIntoViewIfNeeded();
    const pinnedHistoryLayout = await readZenChromeLayout(page);
    assert(pinnedHistoryLayout.railVisible, "pinned desktop Zen keeps History visible");
    assert(!pinnedHistoryLayout.barVisible, "pinned desktop Zen History does not expose the top bar");
    await waitForCompositorSettle(page);
    await page.screenshot({ path: "/tmp/danmd-history-zen.png", fullPage: false });

    const mobileHistoryContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      colorScheme: "light"
    });
    const mobileHistoryPage = await mobileHistoryContext.newPage();
    try {
      await mobileHistoryPage.goto(baseUrl, { waitUntil: "networkidle" });
      await expectText(mobileHistoryPage, ".markdown-body h1", "Project A");
      await mobileHistoryPage.waitForFunction(() => document.querySelectorAll(".rail-history").length >= 3);
      await mobileHistoryPage.click(".zen-mode-button");
      await assertReadingPreference(mobileHistoryPage, "zen");
      await mobileHistoryPage.click(".zen-top-intent");
      await mobileHistoryPage.click(".mobile-rail-button");
      await mobileHistoryPage.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "true");
      await mobileHistoryPage.locator("[data-rail-section='history']").scrollIntoViewIfNeeded();
      const mobileHistoryLayout = await mobileHistoryPage.evaluate(() => {
        const rail = document.querySelector(".reading-rail");
        const scroll = document.querySelector(".rail-scroll");
        const backdrop = document.querySelector(".rail-backdrop");
        const railRect = rail.getBoundingClientRect();
        const backdropRect = backdrop.getBoundingClientRect();
        const insideHorizontally = (element) => {
          const rect = element.getBoundingClientRect();
          return rect.left >= railRect.left - 1 && rect.right <= railRect.right + 1;
        };
        return {
          viewport: [window.innerWidth, window.innerHeight],
          headingLabels: [...document.querySelectorAll(".rail-heading-label")].map((node) => node.textContent.trim()),
          headingsFit: [...document.querySelectorAll(".rail-heading")].every(insideHorizontally),
          historyRowsFit: [...document.querySelectorAll(".rail-history")].every(insideHorizontally),
          railFits: railRect.left >= -1 && railRect.right <= window.innerWidth + 1,
          railHasNoHorizontalOverflow: scroll.scrollWidth <= scroll.clientWidth + 1,
          backdropOutsideRail: backdropRect.left >= railRect.right - 1,
          nestedScrollContainers: [...scroll.querySelectorAll("*")].filter((element) => {
            const overflowY = getComputedStyle(element).overflowY;
            return overflowY === "auto" || overflowY === "scroll";
          }).length
        };
      });
      strictAssert.deepEqual(mobileHistoryLayout.viewport, [390, 844]);
      strictAssert.deepEqual(mobileHistoryLayout.headingLabels, ["Reading", "Related", "History"]);
      assert(mobileHistoryLayout.headingsFit, "mobile Reading, Related, and History headings fit inside the drawer");
      assert(mobileHistoryLayout.historyRowsFit, "every mobile History row stays inside the drawer");
      assert(mobileHistoryLayout.railFits && mobileHistoryLayout.railHasNoHorizontalOverflow, "mobile History drawer has no horizontal overflow");
      assert(mobileHistoryLayout.backdropOutsideRail, "mobile backdrop remains outside the History drawer");
      strictAssert.equal(mobileHistoryLayout.nestedScrollContainers, 0);
      await waitForCompositorSettle(mobileHistoryPage);
      await mobileHistoryPage.screenshot({ path: "/tmp/danmd-history-mobile.png", fullPage: false });
      await clickHistoryPath(mobileHistoryPage, fixture.projectAGuide);
      await waitForDocPath(mobileHistoryPage, "guide.md");
      await mobileHistoryPage.waitForFunction(() => document.documentElement.dataset.mobileRailOpen === "false");
      await assertReadingPreference(mobileHistoryPage, "zen");
      assert(!(await readMobileZenChrome(mobileHistoryPage)).railVisible, "mobile History document load closes the drawer");
    } finally {
      await mobileHistoryPage.close();
      await mobileHistoryContext.close();
    }

    if (fixture.projectALink) {
      await verifyCanonicalStorageRoundTrip(browser, baseUrl, fixture);
      results.push(["pass", "Canonical context storage identity and symlink-root Reading migration"]);
    }

    results.push(["pass", "History rail recording, cross-project reuse, stale pruning, and Zen/mobile access"]);
  } finally {
    await page.close();
    await browserContext.close();
    await server.close();
    await fs.promises.rm(fixture.root, { recursive: true, force: true });
  }
}

async function verifyCanonicalStorageRoundTrip(browser, baseUrl, fixture) {
  const lexicalKey = `danmd:v1:${fixture.projectALink}`;
  const canonicalKey = `danmd:v1:${fixture.projectA}`;
  const symlinkContext = await browser.newContext({ viewport: { width: 1120, height: 760 }, colorScheme: "light" });
  await symlinkContext.addInitScript(({ lexicalKey: sourceKey, canonicalKey: targetKey }) => {
    if (sessionStorage.getItem("danmd-symlink-seeded")) {
      return;
    }
    sessionStorage.setItem("danmd-symlink-seeded", "true");
    localStorage.removeItem(targetKey);
    localStorage.setItem(sourceKey, JSON.stringify({
      readingList: ["guide.md", "README.md"],
      openDocs: ["guide.md", "README.md"],
      activePath: "guide.md",
      themePreference: "system",
      renderingPreference: "standard",
      readingPreference: "standard"
    }));
  }, { lexicalKey, canonicalKey });
  const page = await symlinkContext.newPage();

  try {
    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: fixture.projectALink }));
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await waitForDocPath(page, "guide.md");
    const symlinkPayload = await fetchJson(`${baseUrl}/api/context`);
    strictAssert.equal(symlinkPayload.root, fixture.projectALink);
    strictAssert.equal(symlinkPayload.canonicalRoot, fixture.projectA);
    const migrated = await page.evaluate(({ sourceKey, targetKey }) => ({
      lexical: localStorage.getItem(sourceKey),
      canonical: JSON.parse(localStorage.getItem(targetKey) ?? "{}")
    }), { sourceKey: lexicalKey, targetKey: canonicalKey });
    strictAssert.equal(migrated.lexical, null);
    strictAssert.deepEqual(migrated.canonical.readingList, ["guide.md", "README.md"]);

    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: fixture.projectB }));
    await page.reload({ waitUntil: "networkidle" });
    await waitForDocPath(page, "README.md");
    await page.waitForFunction((historyPath) =>
      [...document.querySelectorAll(".rail-history")].some((row) => row.dataset.historyPath === historyPath),
    fixture.projectAReadme);
    const canonicalReload = page.waitForNavigation({ waitUntil: "domcontentloaded" });
    await clickHistoryPath(page, fixture.projectAReadme);
    await canonicalReload;
    await waitForDocPath(page, "README.md");

    const canonicalPayload = await fetchJson(`${baseUrl}/api/context`);
    strictAssert.equal(canonicalPayload.root, fixture.projectA);
    strictAssert.equal(canonicalPayload.canonicalRoot, fixture.projectA);
    const restored = await railPaths(page);
    strictAssert.deepEqual(restored.readingPaths, ["README.md", "guide.md"]);
    strictAssert.deepEqual(await page.evaluate((key) =>
      JSON.parse(localStorage.getItem(key) ?? "{}").readingList,
    canonicalKey), ["README.md", "guide.md"]);
    strictAssert.equal(await page.evaluate((key) => localStorage.getItem(key), lexicalKey), null);
  } finally {
    await page.close();
    await symlinkContext.close();
    await fetchJson(`${baseUrl}/api/open`, jsonPost({ targetPath: fixture.projectA }));
  }
}

async function verifyRelatedDocsWorkspace(browser, baseUrl, fixture) {
  const relatedContext = await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: "light" });
  const page = await relatedContext.newPage();

  try {
    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: fixture.openspecProposal }),
      headers: { "content-type": "application/json" }
    });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await waitForDocPath(page, "proposal.md");
    const openspecRail = await railPaths(page);
    assertEqual(openspecRail.readingPaths.length, 1, "OpenSpec launch starts one Reading List entry");
    assert(openspecRail.relatedPaths.includes("design.md"), "OpenSpec Related Docs include design");
    assert(openspecRail.relatedPaths.includes("tasks.md"), "OpenSpec Related Docs include tasks");
    assert(openspecRail.relatedPaths.includes("specs/reading-workspace/spec.md"), "OpenSpec Related Docs include delta specs");
    assert(!openspecRail.relatedPaths.includes("proposal.md"), "OpenSpec Related Docs exclude active proposal");

    await page.locator(".rail-related[data-doc-path='design.md']").click();
    await waitForDocPath(page, "design.md");
    await waitForDocPath(page, "design.md");
    const afterRelatedOpen = await railPaths(page);
    assert(afterRelatedOpen.readingPaths.includes("design.md"), "opening Related Docs adds the selected entry to Reading");
    assert(afterRelatedOpen.readingPaths.includes("proposal.md"), "opening Related Docs preserves existing Reading entries");
    assert(!afterRelatedOpen.relatedPaths.includes("design.md"), "Related Docs no longer duplicates an entry already in Reading");

    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: fixture.root }),
      headers: { "content-type": "application/json" }
    });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await waitForDocPath(page, "README.md");
    const disappearingEntry = await page.$(".rail-related[data-doc-path='disappearing.md']");
    assert(disappearingEntry, "stale-file scenario captures a Related entry before deletion");
    await fs.promises.rm(fixture.disappearingDoc);
    await disappearingEntry.click();
    await expectText(page, ".reader-notice", "Could not open disappearing.md");
    const afterMissingOpen = await railPaths(page);
    assert(!afterMissingOpen.readingPaths.includes("disappearing.md"), "missing Related document does not enter Reading after failed load");

    const rootContext = await fetchJson(`${baseUrl}/api/context`);
    await page.evaluate(({ storageRoot, activePath }) => {
      localStorage.setItem(`danmd:v1:${storageRoot}`, JSON.stringify({
        readingList: [activePath],
        openDocs: [activePath],
        activePath,
        themePreference: "system",
        renderingPreference: "standard",
        readingPreference: "standard"
      }));
    }, {
      storageRoot: rootContext.canonicalRoot,
      activePath: "openspec/changes/checkout-routing/proposal.md"
    });
    await page.reload({ waitUntil: "networkidle" });
    await waitForDocPath(page, "openspec/changes/checkout-routing/proposal.md");
    const rootOpenSpecRail = await railPaths(page);
    assert(rootOpenSpecRail.relatedPaths.includes("openspec/changes/checkout-routing/design.md"), "directory OpenSpec Related Docs include design with root-relative path");
    assert(rootOpenSpecRail.relatedPaths.includes("openspec/changes/checkout-routing/tasks.md"), "directory OpenSpec Related Docs include tasks with root-relative path");
    assert(rootOpenSpecRail.relatedPaths.includes("openspec/changes/checkout-routing/specs/reading-workspace/spec.md"), "directory OpenSpec Related Docs include delta specs with root-relative path");

    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: fixture.vibeSpec }),
      headers: { "content-type": "application/json" }
    });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await waitForDocPath(page, "spec.md");
    const vibeRail = await railPaths(page);
    for (const expected of ["task-brief.md", "design.md", "implementation-plan.md", "test-report.md"]) {
      assert(vibeRail.relatedPaths.includes(expected), `Vibe Related Docs include ${expected}`);
    }
    assert(!vibeRail.relatedPaths.includes("spec.md"), "Vibe Related Docs exclude active spec");

    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: fixture.vibeRunsRoot }),
      headers: { "content-type": "application/json" }
    });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await openDocument(page, `${fixture.vibeRunName}/spec.md`);
    await waitForDocPath(page, `${fixture.vibeRunName}/spec.md`);
    const vibeDirectoryRail = await railPaths(page);
    for (const expected of ["task-brief.md", "design.md", "implementation-plan.md", "test-report.md"]) {
      assert(vibeDirectoryRail.relatedPaths.includes(`${fixture.vibeRunName}/${expected}`), `directory Vibe Related Docs include ${expected}`);
    }
    assert(!vibeDirectoryRail.relatedPaths.includes(`${fixture.vibeRunName}/spec.md`), "directory Vibe Related Docs exclude active spec");

    await fetchJson(`${baseUrl}/api/open`, {
      method: "POST",
      body: JSON.stringify({ targetPath: fixture.d2Doc }),
      headers: { "content-type": "application/json" }
    });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await waitForDocPath(page, "d2-target.md");
    await page.waitForSelector(".code-figure");
    await setRenderingPreference(page, "deluxe");
    await page.waitForFunction(() =>
      document.querySelector(".code-figure.has-deluxe-target")?.dataset.enhancementKind === "d2"
    );
    const d2State = await page.evaluate(() => ({
      codeFigures: document.querySelectorAll(".code-figure").length,
      d2Targets: document.querySelectorAll(".code-figure.has-deluxe-target[data-enhancement-kind='d2']").length,
      deferredTargets: document.querySelectorAll(".code-figure.is-deluxe-deferred[data-enhancement-status='deferred']").length,
      sourceReadable: document.querySelector(".code-figure")?.textContent.includes("frontend -> api -> database") ?? false,
      d2Resources: performance.getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => /(?:\/|@)d2|terrastruct/i.test(name))
    }));
    assertEqual(d2State.codeFigures, 1, "explicit D2 fence remains a Standard Code Figure when D2 renderer is deferred");
    assertEqual(d2State.d2Targets, 1, "explicit D2 fence is planned as a D2 Deluxe target");
    assertEqual(d2State.deferredTargets, 1, "explicit D2 target is marked with deferred fallback metadata");
    assert(d2State.sourceReadable, "deferred D2 target keeps source readable");
    assertEqual(d2State.d2Resources.length, 0, "deferred D2 target does not load eager D2 assets");
    await setRenderingPreference(page, "standard");
    const standardD2State = await page.evaluate(() => ({
      plannedTargets: document.querySelectorAll(".code-figure.has-deluxe-target").length,
      sourceReadable: document.querySelector(".code-figure")?.textContent.includes("frontend -> api -> database") ?? false
    }));
    assertEqual(standardD2State.plannedTargets, 0, "Standard mode clears D2 Deluxe planning metadata");
    assert(standardD2State.sourceReadable, "Standard mode keeps explicit D2 source readable");
  } finally {
    await page.close();
    await relatedContext.close();
  }
}

async function railPaths(page) {
  return page.evaluate(() => ({
    readingPaths: [...document.querySelectorAll(".rail-doc [data-doc-path]")]
      .map((node) => node.getAttribute("data-doc-path")),
    relatedPaths: [...document.querySelectorAll(".rail-related[data-doc-path]")]
      .map((node) => node.getAttribute("data-doc-path")),
    historyNames: [...document.querySelectorAll(".rail-history .rail-doc-name")]
      .map((node) => node.textContent.trim()),
    historyPaths: [...document.querySelectorAll(".rail-history[data-history-path]")]
      .map((node) => node.getAttribute("data-history-path")),
    historyContextPaths: [...document.querySelectorAll(".rail-history[data-history-context-path]")]
      .map((node) => node.getAttribute("data-history-context-path"))
  }));
}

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

async function assertNoTsxPreviewRuntimeSurface(page, label) {
  const state = await page.evaluate(() => ({
    documentBodies: document.querySelectorAll(".markdown-body.tsx-document").length,
    documentFrames: document.querySelectorAll(".tsx-document-frame").length,
    runtimeScripts: [...document.querySelectorAll("script[src]")]
      .map((script) => script.getAttribute("src") ?? "")
      .filter((src) => src.includes("/vendor/react/")
        || src.includes("/vendor/react-dom/")
        || src.includes("/vendor/babel/"))
  }));
  assertEqual(state.documentBodies, 0, `${label} does not render a file-level TSX document body`);
  assertEqual(state.documentFrames, 0, `${label} does not render a file-level TSX iframe`);
  assertEqual(state.runtimeScripts.length, 0, `${label} does not attach TSX render runtime scripts`);
}

async function waitForTsxPreview(page, { expectedText, hostMarker, iframeMarkerValue }) {
  const frameHandle = await page.waitForSelector(".tsx-document-frame", { timeout: 10000 });
  const frame = await frameHandle.contentFrame();
  assert(frame, "TSX document iframe is available");

  const iframeState = await page.$eval(".tsx-document-frame", (iframe) => ({
    sandbox: iframe.getAttribute("sandbox") ?? "",
    title: iframe.getAttribute("title") ?? ""
  }));
  assert(iframeState.sandbox.split(/\s+/).includes("allow-scripts"), "TSX document iframe allows scripts");
  assert(!iframeState.sandbox.split(/\s+/).includes("allow-same-origin"), "TSX document iframe does not opt into host same-origin access");
  assert(iframeState.title.includes("Rendered TSX document"), "TSX document iframe has a descriptive rendered-document title");

  try {
    await frame.locator("body").filter({ hasText: expectedText }).waitFor({ state: "visible", timeout: 10000 });
  } catch (error) {
    const diagnostics = await frame.evaluate(() => ({
      readyState: document.readyState,
      bodyText: document.body.innerText.slice(0, 600),
      scripts: [...document.querySelectorAll("script[src]")].map((script) => ({
        src: script.src,
        readyState: script.readyState ?? "unknown"
      })),
      runtime: {
        react: typeof React,
        reactDom: typeof ReactDOM,
        babel: typeof Babel
      },
      resources: performance.getEntriesByType("resource")
        .filter((entry) => /react|babel/.test(entry.name))
        .map((entry) => ({ name: entry.name, duration: Math.round(entry.duration), transferSize: entry.transferSize }))
    }));
    throw new Error(`TSX preview did not render ${expectedText}: ${JSON.stringify(diagnostics)}`, { cause: error });
  }
  const previewText = await frame.locator("body").innerText();
  assert(previewText.includes(expectedText), `TSX document iframe renders ${expectedText}`);
  assert(!previewText.includes("TSX document render unavailable"), "file-level TSX document renders without fallback error");
  const runtimeState = await frame.evaluate(() => ({
    hasReact: typeof React !== "undefined" && typeof React.createElement === "function",
    hasReactDom: typeof ReactDOM !== "undefined" && typeof ReactDOM.createRoot === "function",
    hasBabel: typeof Babel !== "undefined" && typeof Babel.transform === "function"
  }));
  assert(runtimeState.hasReact, "TSX document iframe loads React runtime");
  assert(runtimeState.hasReactDom, "TSX document iframe loads ReactDOM runtime");
  assert(runtimeState.hasBabel, "TSX document iframe loads Babel transform runtime");

  if (hostMarker) {
    const hostValue = await page.evaluate((marker) => window[marker] ?? null, hostMarker);
    assertEqual(hostValue, null, "TSX document side effects are not visible on the host reader window");

    if (iframeMarkerValue !== undefined) {
      const iframeValue = await frame.evaluate((marker) => window[marker] ?? null, hostMarker);
      assertEqual(iframeValue, iframeMarkerValue, "TSX document side effects are confined to the iframe window");
    }
  }

  return frame;
}

async function waitForTsxPreviewError(page, expectedText) {
  const frameHandle = await page.waitForSelector(".tsx-document-frame", { timeout: 10000 });
  const frame = await frameHandle.contentFrame();
  assert(frame, "TSX document error iframe is available");
  await frame.waitForSelector(".preview-error", { timeout: 10000 });
  const errorText = await frame.locator(".preview-error").innerText();
  assert(errorText.includes("TSX document render unavailable"), "unsupported TSX shows local rendered-document unavailable state");
  assert(errorText.includes(expectedText), `unsupported TSX document error includes ${expectedText}`);
}

async function waitForDocPath(page, expectedPath) {
  await page.waitForFunction((pathText) =>
    document.querySelector(".rail-doc.is-current [data-doc-path]")?.getAttribute("data-doc-path")?.includes(pathText),
  expectedPath);
}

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

async function closeReadingEntry(page, filePath) {
  await page.evaluate((targetPath) => {
    const closeButton = [...document.querySelectorAll("[data-close-reading-doc]")]
      .find((button) => button.dataset.closeReadingDoc === targetPath);
    if (!closeButton) {
      throw new Error(`Missing Reading List close control: ${targetPath}`);
    }
    closeButton.click();
  }, filePath);
  await page.waitForFunction((targetPath) => ![...document.querySelectorAll(".rail-doc [data-doc-path]")]
    .some((node) => node.getAttribute("data-doc-path") === targetPath), filePath);
}

async function dropFilesOnRail(page, files, selector = ".reading-rail", eventTypes = ["dragenter", "dragover", "drop"]) {
  return page.evaluate(({ droppedFiles, targetSelector, dispatchedEventTypes }) => {
    const target = document.querySelector(targetSelector);
    if (!target) {
      throw new Error(`Missing drop target: ${targetSelector}`);
    }

    const transfer = new DataTransfer();
    for (const file of droppedFiles) {
      const droppedFile = new File([file.content], file.name, {
        type: file.type,
        lastModified: file.lastModified ?? 1
      });
      if (file.forceReadError) {
        Object.defineProperty(droppedFile, "text", {
          configurable: true,
          value: async () => {
            throw new Error("Synthetic read failure");
          }
        });
      } else if (file.readDelayMs) {
        const readText = droppedFile.text.bind(droppedFile);
        Object.defineProperty(droppedFile, "text", {
          configurable: true,
          value: async () => {
            await new Promise((resolve) => setTimeout(resolve, file.readDelayMs));
            return readText();
          }
        });
      }
      transfer.items.add(droppedFile);
    }

    const results = [];
    for (const type of dispatchedEventTypes) {
      const event = new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer
      });
      target.dispatchEvent(event);
      results.push({ type, defaultPrevented: event.defaultPrevented });
    }

    return results;
  }, {
    droppedFiles: files,
    targetSelector: selector,
    dispatchedEventTypes: eventTypes
  });
}

async function dropSupportedFileOnRail(page, files) {
  const result = await dropFilesOnRail(page, files);
  await page.waitForFunction((expectedName) =>
    document.querySelector(".rail-doc.is-current .rail-doc-name")?.textContent.trim() === expectedName,
  files[0].name);
  return result;
}

async function clickZenMode(page) {
  await revealZenTopIfIdle(page);
  await page.click(".zen-mode-button");
}

async function revealZenTopIfIdle(page) {
  const zenIdle = await page.evaluate(() =>
    document.documentElement.dataset.readingPreference === "zen"
      && !document.querySelector(".reading-bar")?.classList.contains("is-exposed"),
  );
  if (!zenIdle) {
    return;
  }
  await page.hover(".zen-top-intent");
  await page.waitForFunction(() => document.documentElement.dataset.zenChromeExposure === "top");
  await page.waitForFunction(() => document.querySelector(".reading-bar").getBoundingClientRect().top >= 0);
}

async function setThemePreference(page, preference) {
  if (!(await page.locator(".theme-options").count())) {
    await page.click(".reader-preferences .theme-menu-button");
    await page.waitForSelector(".theme-options");
  }
  await page.click(`.theme-option[data-theme-preference='${preference}']`);
  await page.waitForFunction((expectedPreference) =>
    document.documentElement.dataset.themePreference === expectedPreference,
  preference);
}

async function setRenderingPreference(page, preference) {
  if (!(await page.locator(".rendering-options").count())) {
    await page.click(".rendering-menu-button");
    await page.waitForSelector(".rendering-options");
  }
  await page.click(`.rendering-option[data-rendering-preference='${preference}']`);
  await page.waitForFunction((expectedPreference) => {
    const label = document.querySelector(".rendering-menu-button")?.textContent ?? "";
    return label.toLowerCase().includes(expectedPreference === "deluxe" ? "deluxe" : "standard");
  }, preference);
}

function runCliCommand(args, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(projectRoot, "bin", "danmd.mjs"), ...args], {
      cwd: projectRoot,
      env,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("close", (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}

function extractServiceUrl(stdout) {
  const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
  assertEqual(lines.length, 1, "CLI prints one line");
  const match = lines[0].match(/https?:\/\/[^\s]+/);
  assert(match, "CLI output includes service URL");
  return match[0];
}

async function scalePercent(page) {
  const text = await page.locator("#focus-scale").innerText();
  return Number.parseInt(text, 10);
}

async function expectText(page, selector, expected) {
  const text = await page.locator(selector).innerText();
  assert(text.includes(expected), `${selector} includes ${expected}`);
}

async function expectReadingCount(page, expected) {
  const actual = await page.evaluate(() => [...document.querySelectorAll(".rail-heading")]
    .find((heading) => heading.querySelector(".rail-heading-label")?.textContent.trim() === "Reading")
    ?.querySelector(".rail-count")?.textContent.trim() ?? "");
  assertEqual(actual, String(expected), `Reading count is ${expected}`);
}

async function assertThemeState(page, expected) {
  await page.waitForFunction(({ preference, resolved }) =>
    document.documentElement.dataset.themePreference === preference
      && document.documentElement.dataset.theme === resolved,
  expected);
}

async function assertReadingPreference(page, expected) {
  await page.waitForFunction((preference) =>
    document.documentElement.dataset.readingPreference === preference,
  expected);
}

async function waitForCompositorSettle(page) {
  await page.evaluate(async () => {
    const chrome = document.querySelectorAll(".reading-bar, .reading-rail");
    await Promise.all([...chrome].flatMap((element) =>
      element.getAnimations().map((animation) => animation.finished.catch(() => {}))
    ));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function assertScrollRestored(page, expectedScrollY, label) {
  await page.waitForFunction((expected) => Math.abs(window.scrollY - expected) <= 1, expectedScrollY);
  const actualScrollY = await page.evaluate(() => window.scrollY);
  assert(Math.abs(actualScrollY - expectedScrollY) <= 1, `${label} (${actualScrollY} vs ${expectedScrollY})`);
}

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
    const topIntent = document.querySelector(".zen-top-intent");
    const leftIntent = document.querySelector(".zen-left-intent");
    const barRect = bar.getBoundingClientRect();
    const railRect = rail.getBoundingClientRect();
    const bodyRect = body.getBoundingClientRect();
    const progressRect = progress.getBoundingClientRect();
    const signalRect = leftSignal.getBoundingClientRect();
    const topIntentRect = topIntent.getBoundingClientRect();
    const leftIntentRect = leftIntent.getBoundingClientRect();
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
      topIntentHeight: Math.round(topIntentRect.height),
      leftIntentWidth: Math.round(leftIntentRect.width),
      barHeight: barRect.height,
      railWidth: railRect.width,
      bodyLeft: Math.round(bodyRect.left),
      bodyWidth: Math.round(bodyRect.width),
      scrollY: Math.round(window.scrollY)
    };
  });
}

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
      toggleVisible: visible(toggle),
      railVisible: visible(rail),
      railInert: rail?.hasAttribute("inert") ?? false,
      railAriaHidden: rail?.getAttribute("aria-hidden") ?? "false",
      backdropVisible: visible(backdrop),
      progressVisible: visible(progress),
      leftSignalVisible: visible(document.querySelector(".zen-left-signal")),
      topTargetHeight: topTarget?.getBoundingClientRect().height ?? 0,
      activeElementClass: document.activeElement?.classList?.[0] ?? ""
    };
  });
}

async function assertSoftFocusSurface(page, label, options = {}) {
  const { theme = "light" } = options;
  const layer = await readComputedSurface(page, ".focus-layer");
  const top = await readComputedSurface(page, ".focus-top");
  const tools = await readComputedSurface(page, ".focus-tools");

  for (const [name, surface] of [
    ["layer", layer],
    ["top chrome", top],
    ["bottom chrome", tools]
  ]) {
    assertThemeSurfaceValues(surface, `${label} ${name}`, theme);
  }

  assert(hasVisibleSeparation(top), `${label} top chrome keeps a visible boundary`);
  assert(hasVisibleSeparation(tools), `${label} bottom chrome keeps a visible boundary`);
}

async function assertReadableSurface(page, selector, label, options = {}) {
  const { requireSeparation = true, theme = "light" } = options;
  const surface = await readComputedSurface(page, selector);
  assertThemeSurfaceValues(surface, label, theme);

  if (requireSeparation) {
    assert(hasVisibleSeparation(surface), `${label} is visually separated from the Focus surface`);
  }
}

async function assertThemeSurface(page, selector, label, theme) {
  const surface = await readComputedSurface(page, selector);
  assertThemeSurfaceValues(surface, label, theme);
}

async function assertSourceSurface(page, label, options = {}) {
  const { theme = "light" } = options;
  const surface = await readComputedSurface(page, ".focus-source");
  assertThemeSurfaceValues(surface, label, theme);

  if (theme === "dark") {
    assert(surface.color.luminance > 0.55, `${label} keeps light readable source text`);
    assert(
      surface.color.luminance - surface.background.luminance > 0.42,
      `${label} has enough source text contrast`
    );
  } else {
    assert(surface.color.luminance < 0.28, `${label} keeps dark readable source text`);
    assert(
      surface.background.luminance - surface.color.luminance > 0.42,
      `${label} has enough source text contrast`
    );
  }

  assert(hasVisibleSeparation(surface), `${label} is visually separated from the Focus surface`);
}

function assertThemeSurfaceValues(surface, label, theme) {
  if (theme === "dark") {
    assert(!isNearBlack(surface.background), `${label} is soft dark rather than near-black`);
    assert(surface.background.luminance < 0.24, `${label} is not a bright light window in dark theme`);
    return;
  }

  assert(
    surface.background.luminance > 0.18,
    `${label} is light or soft rather than near-black`
  );
}

function isNearBlack(color) {
  return Math.max(...color.rgb) < 12 || color.luminance < 0.004;
}

async function readComputedSurface(page, selector) {
  return page.$eval(selector, (element) => {
    const style = getComputedStyle(element);
    const borderWidths = [
      style.borderTopWidth,
      style.borderRightWidth,
      style.borderBottomWidth,
      style.borderLeftWidth
    ];

    return {
      background: describeColor(style.backgroundColor),
      color: describeColor(style.color),
      borderWidths,
      boxShadow: style.boxShadow
    };

    function describeColor(cssColor) {
      const match = cssColor.match(/rgba?\(([^)]+)\)/);
      if (!match) {
        const oklchMatch = cssColor.match(/oklch\(\s*([\d.]+)(%)?\s+[\d.]+\s+[\d.]+(?:\s*\/\s*[\d.]+%?)?\s*\)/);
        if (oklchMatch) {
          const rawLightness = Number.parseFloat(oklchMatch[1]);
          const lightness = oklchMatch[2] ? rawLightness / 100 : rawLightness;
          const channel = Math.round(lightness * 255);
          return { css: cssColor, rgb: [channel, channel, channel], luminance: lightness };
        }
        return { css: cssColor, rgb: [255, 255, 255], luminance: 1 };
      }

      const [r, g, b] = match[1]
        .split(",")
        .slice(0, 3)
        .map((channel) => Number.parseFloat(channel.trim()));

      return {
        css: cssColor,
        rgb: [r, g, b],
        luminance: relativeLuminance(r, g, b)
      };
    }

    function relativeLuminance(r, g, b) {
      const [linearR, linearG, linearB] = [r, g, b].map((channel) => {
        const value = channel / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return (0.2126 * linearR) + (0.7152 * linearG) + (0.0722 * linearB);
    }
  });
}

function hasVisibleSeparation(surface) {
  const hasBorder = surface.borderWidths.some((width) => Number.parseFloat(width) > 0);
  return hasBorder || surface.boxShadow !== "none";
}

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const require = createRequire(import.meta.url);
    const searchRoots = (process.env.NODE_PATH ?? "")
      .split(path.delimiter)
      .filter(Boolean);

    for (const root of searchRoots) {
      try {
        return require(require.resolve("playwright", { paths: [root] }));
      } catch {
        // Try next NODE_PATH root.
      }
    }

    return null;
  }
}

function browserLaunchOptions() {
  const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (fs.existsSync(chromePath)) {
    return { headless: true, executablePath: chromePath };
  }
  return { headless: true };
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(`${url}: ${body.error ?? response.statusText}`);
  }
  return body;
}

async function verifyIndependentCases(cases) {
  const failures = [];
  for (const [name, verify] of cases) {
    try {
      await verify();
    } catch (error) {
      failures.push(`${name}: ${error.message ?? error}`);
    }
  }
  if (failures.length) {
    throw new Error(`Independent verification failures:\n- ${failures.join("\n- ")}`);
  }
}

function rawJsonRequest(url, { method = "GET", headers = {}, body = null } = {}) {
  const target = new URL(url);
  return new Promise((resolve, reject) => {
    const request = http.request({
      hostname: target.hostname,
      port: target.port,
      path: `${target.pathname}${target.search}`,
      method,
      headers
    }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf8");
        let payload = null;
        try {
          payload = raw ? JSON.parse(raw) : null;
        } catch {
          payload = raw;
        }
        resolve({ status: response.statusCode, payload });
      });
    });
    request.on("error", reject);
    if (body !== null) {
      request.write(body);
    }
    request.end();
  });
}

function jsonPost(value) {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(value)
  };
}

async function readAndRecordHistory(baseUrl, relativePath) {
  const document = await fetchJson(`${baseUrl}/api/file?path=${encodeURIComponent(relativePath)}`);
  assert(
    typeof document.readReceipt === "string" && document.readReceipt.length >= 16,
    `file read issues a History receipt for ${relativePath}`
  );
  const history = await fetchJson(
    `${baseUrl}/api/history/record`,
    jsonPost({ receipt: document.readReceipt })
  );
  return { document, history };
}

async function assertJsonStatus(url, options, expectedStatus) {
  const response = await fetch(url, options);
  const payload = await response.json();
  assertEqual(response.status, expectedStatus, `${url} returns ${expectedStatus}`);
  return payload;
}

async function fetchText(url) {
  const response = await fetch(url);
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`${url}: ${body}`);
  }
  return body;
}

async function assertHttpStatus(url, expectedStatus, message) {
  const response = await fetch(url);
  await response.text();
  assertEqual(response.status, expectedStatus, message);
}

function assert(value, message) {
  if (!value) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`Assertion failed: ${message}; expected ${expected}, got ${actual}`);
  }
}

main().catch((error) => {
  console.error(error.stack ?? error.message);
  process.exitCode = 1;
});
