import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { createLaunchContext } from "../src/files.mjs";
import { startServer } from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const architecturePath = process.env.ARCHITECTURE_MD
  ?? "/Users/gunegg/Works/vibe-tech/ldap-user-sync/openspec/architecture.md";
const d2EvalRoot = process.env.D2_EVAL_ROOT ?? "/tmp/danmd-d2-eval";
const d2InputPath = path.join(projectRoot, "examples", "ldap-user-sync-architecture.d2");
const outputPath = process.env.OUTPUT_PATH ?? "/tmp/danmd-d2-startup-impact.json";

const summary = {
  architecturePath,
  d2InputPath,
  currentPage: null,
  d2Package: null,
  d2Render: null
};

summary.currentPage = await measureCurrentArchitecturePage();
summary.d2Package = await measureD2Package();
summary.d2Render = await measureD2Render();

await fs.writeFile(outputPath, `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));

async function measureCurrentArchitecturePage() {
  const { chromium } = await loadPlaywright();
  const context = await createLaunchContext(architecturePath);
  const server = await startServer({ context, port: 0 });
  const baseUrl = `http://${server.host}:${server.port}/`;
  const browser = await chromium.launch(browserLaunchOptions());
  const runs = [];

  try {
    for (let index = 0; index < 5; index += 1) {
      const browserContext = await browser.newContext({
        viewport: { width: 1440, height: 980 },
        colorScheme: "dark"
      });
      const page = await browserContext.newPage();
      const start = performance.now();

      await page.goto(`${baseUrl}?measure=${index}`, { waitUntil: "domcontentloaded" });
      const domContentLoadedMs = performance.now() - start;
      await page.waitForSelector(".markdown-body");
      const markdownVisibleMs = performance.now() - start;
      await page.waitForSelector(".code-figure");
      const codeFigureVisibleMs = performance.now() - start;
      await page.waitForLoadState("networkidle");
      const networkIdleMs = performance.now() - start;

      const browserState = await page.evaluate(() => ({
        codeFigures: document.querySelectorAll(".code-figure").length,
        mermaidFigures: document.querySelectorAll(".mermaid-figure").length,
        bodyTextLength: document.body.innerText.length,
        resources: performance.getEntriesByType("resource").map((entry) => ({
          name: entry.name,
          decodedBodySize: entry.decodedBodySize || 0,
          transferSize: entry.transferSize || 0,
          duration: entry.duration || 0
        }))
      }));

      runs.push({
        domContentLoadedMs,
        markdownVisibleMs,
        codeFigureVisibleMs,
        networkIdleMs,
        ...browserState
      });
      await browserContext.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }

  return {
    runs,
    medians: medianObject(runs, [
      "domContentLoadedMs",
      "markdownVisibleMs",
      "codeFigureVisibleMs",
      "networkIdleMs"
    ]),
    resourceSummary: runs[0].resources.map((entry) => ({
      name: entry.name.replace(baseUrl, "/"),
      decodedBodySize: entry.decodedBodySize,
      transferSize: entry.transferSize,
      duration: entry.duration
    }))
  };
}

async function measureD2Package() {
  const browserBundle = path.join(d2EvalRoot, "node_modules", "@terrastruct", "d2", "dist", "browser", "index.js");
  const packageRoot = path.join(d2EvalRoot, "node_modules", "@terrastruct", "d2");
  const nodeWasm = path.join(packageRoot, "dist", "node-esm", "d2.wasm");
  const browserBundleBytes = (await fs.stat(browserBundle)).size;
  const nodeWasmBytes = (await fs.stat(nodeWasm)).size;
  const gzipBytes = Number.parseInt(
    spawnSync("gzip", ["-c", browserBundle], { encoding: "buffer" }).stdout.length,
    10
  );
  return {
    packageRoot,
    browserBundleBytes,
    browserBundleGzipBytes: gzipBytes,
    nodeWasmBytes
  };
}

async function measureD2Render() {
  const childCode = `
    (async () => {
      const fs = await import("node:fs/promises");
      const { performance } = await import("node:perf_hooks");
      const input = await fs.readFile(process.argv[1], "utf8");
      const start = performance.now();
      const { D2 } = await import("@terrastruct/d2");
      const imported = performance.now();
      const d2 = new D2();
      const compiled = await d2.compile(input, {
        layout: process.argv[2],
        themeID: 0,
        pad: 48,
        center: true
      });
      const compileFinished = performance.now();
      const svg = await d2.render(compiled.diagram, compiled.renderOptions);
      const rendered = performance.now();
      const payload = JSON.stringify({
        layout: process.argv[2],
        importMs: imported - start,
        compileMs: compileFinished - imported,
        renderMs: rendered - compileFinished,
        totalMs: rendered - start,
        svgBytes: Buffer.byteLength(svg)
      });
      const nodeFs = await import("node:fs");
      nodeFs.writeSync(1, payload + "\\n");
      process.exit(0);
    })().catch((error) => {
      console.error(error);
      process.exit(1);
    });
  `;
  const runs = [];

  for (const layout of ["dagre", "elk"]) {
    for (let index = 0; index < 3; index += 1) {
      const child = spawnSync(
        process.execPath,
        ["-e", childCode, d2InputPath, layout],
        {
          cwd: d2EvalRoot,
          encoding: "utf8",
          timeout: 45000
        }
      );

      if (child.status !== 0) {
        throw new Error(child.stderr || child.stdout || `D2 ${layout} run failed`);
      }

      const output = child.stdout.trim();
      if (!output) {
        throw new Error(`D2 ${layout} run produced no stdout. stderr: ${child.stderr || "<empty>"}`);
      }

      runs.push(JSON.parse(output));
    }
  }

  return {
    runs,
    medians: Object.fromEntries(
      ["dagre", "elk"].map((layout) => {
        const subset = runs.filter((run) => run.layout === layout);
        return [layout, medianObject(subset, ["importMs", "compileMs", "renderMs", "totalMs", "svgBytes"])];
      })
    )
  };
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
  }

  throw new Error("Playwright is not available. Set NODE_PATH to the bundled runtime node_modules.");
}

function browserLaunchOptions() {
  const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  return {
    headless: true,
    ...(awaitableExistsSync(chromePath) ? { executablePath: chromePath } : {})
  };
}

function awaitableExistsSync(filePath) {
  try {
    return Boolean(spawnSync("test", ["-f", filePath]).status === 0);
  } catch {
    return false;
  }
}

function medianObject(items, keys) {
  return Object.fromEntries(
    keys.map((key) => {
      const values = items.map((item) => item[key]).sort((left, right) => left - right);
      return [key, values[Math.floor(values.length / 2)]];
    })
  );
}
