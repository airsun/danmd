import http from "node:http";
import { constants as fsConstants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createHttpError,
  createLaunchContext,
  listContextDocumentFiles,
  readDocumentFile,
  resolveReadableDocumentPath
} from "./files.mjs";
import { createHistoryStore } from "./history.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(PROJECT_ROOT, "public");
const HIGHLIGHT_ASSET_DIR = path.join(PROJECT_ROOT, "node_modules", "@highlightjs", "cdn-assets");
const REACT_ASSET_DIR = path.join(PROJECT_ROOT, "node_modules", "react");
const REACT_DOM_ASSET_DIR = path.join(PROJECT_ROOT, "node_modules", "react-dom");
const BABEL_STANDALONE_DIR = path.join(PROJECT_ROOT, "node_modules", "@babel", "standalone");
const HIGHLIGHT_VENDOR_ASSETS = new Set([
  "es/core.min.js",
  "es/languages/bash.min.js",
  "es/languages/css.min.js",
  "es/languages/diff.min.js",
  "es/languages/javascript.min.js",
  "es/languages/json.min.js",
  "es/languages/markdown.min.js",
  "es/languages/typescript.min.js",
  "es/languages/xml.min.js",
  "es/languages/yaml.min.js"
]);
const REACT_VENDOR_ASSETS = new Set([
  "umd/react.production.min.js"
]);
const REACT_DOM_VENDOR_ASSETS = new Set([
  "umd/react-dom.production.min.js"
]);
const BABEL_VENDOR_ASSETS = new Set([
  "babel.min.js"
]);

const STATIC_TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".json", "application/json; charset=utf-8"]
]);

export async function startServer({
  context,
  host = "127.0.0.1",
  port = 0,
  token = null,
  historyStore = createHistoryStore()
}) {
  const serverState = {
    context,
    token,
    historyStore,
    close: null
  };
  const server = http.createServer((request, response) => {
    handleRequest(request, response, serverState).catch((error) => {
      sendError(response, error);
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });

  const address = server.address();
  serverState.close = () => server.close();
  return {
    server,
    host,
    port: typeof address === "object" && address ? address.port : port,
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  };
}

async function handleRequest(request, response, serverState) {
  if (!request.url) {
    throw createHttpError(400, "Missing URL");
  }

  const url = new URL(request.url, "http://127.0.0.1");

  if (url.pathname === "/api/health") {
    return sendJson(response, {
      ok: true,
      pid: process.pid
    });
  }

  if (url.pathname === "/api/open") {
    if (request.method !== "POST") {
      throw createHttpError(405, "Only POST is supported");
    }
    requireToken(request, serverState);
    const body = await readJsonBody(request);
    if (!body.targetPath) {
      throw createHttpError(400, "Missing targetPath");
    }
    serverState.context = await createLaunchContext(body.targetPath);
    return sendJson(response, contextPayload(serverState.context));
  }

  if (url.pathname === "/api/shutdown") {
    if (request.method !== "POST") {
      throw createHttpError(405, "Only POST is supported");
    }
    requireToken(request, serverState);
    sendJson(response, { ok: true });
    setTimeout(() => {
      serverState.close?.();
      process.exit(0);
    }, 20);
    return;
  }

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
    if (typeof body?.path !== "string" || !body.path) {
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
    if (typeof body?.path !== "string" || !body.path) {
      throw createHttpError(400, "Missing path");
    }
    if (!path.isAbsolute(body.path) || !await serverState.historyStore.has(body.path)) {
      throw createHttpError(403, "History entry is not available");
    }
    try {
      const canonicalPath = await fs.realpath(body.path);
      if (canonicalPath !== body.path) {
        throw createHttpError(403, "History entry is not available");
      }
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

  if (request.method !== "GET") {
    throw createHttpError(405, "Only GET is supported");
  }

  const context = serverState.context;

  if (url.pathname === "/api/context") {
    return sendJson(response, contextPayload(context));
  }

  if (url.pathname === "/api/files") {
    return sendJson(response, {
      files: await listContextDocumentFiles(context)
    });
  }

  if (url.pathname === "/api/file") {
    const filePath = url.searchParams.get("path");
    return sendJson(response, await readDocumentFile(context.root, filePath));
  }

  if (url.pathname.startsWith("/vendor/")) {
    return serveVendor(response, url.pathname);
  }

  return servePublic(response, url.pathname);
}

function contextPayload(context) {
  return {
    mode: context.mode,
    rootName: path.basename(context.root),
    root: context.root,
    defaultDocument: context.defaultDocument,
    targetPath: context.targetPath,
    displayTarget: context.displayTarget
  };
}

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
  if (!relative
    || relative === ".."
    || relative.startsWith(`..${path.sep}`)
    || path.isAbsolute(relative)) {
    return null;
  }
  return relative.split(path.sep).join("/");
}

function requireToken(request, serverState) {
  if (!serverState.token) {
    return;
  }

  if (request.headers["x-danmd-token"] !== serverState.token) {
    throw createHttpError(403, "Invalid danmd control token");
  }
}

async function readJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) {
    return {};
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw createHttpError(400, "Invalid JSON body");
  }
}

async function servePublic(response, requestPath) {
  const normalizedPath = requestPath === "/" ? "/index.html" : requestPath;
  const relative = normalizedPath.replace(/^\/+/, "");
  const absolute = path.resolve(PUBLIC_DIR, relative);

  if (!absolute.startsWith(PUBLIC_DIR + path.sep) && absolute !== PUBLIC_DIR) {
    throw createHttpError(403, "Static path outside public directory");
  }

  return serveFile(response, absolute);
}

async function serveVendor(response, requestPath) {
  const name = decodeURIComponent(requestPath.replace("/vendor/", ""));

  if (name === "markdown-it.min.js") {
    return serveFile(response, path.join(PROJECT_ROOT, "node_modules", "markdown-it", "dist", "markdown-it.min.js"));
  }

  if (name.startsWith("highlight/")) {
    return serveHighlightVendor(response, name.replace(/^highlight\/+/, ""));
  }

  if (name.startsWith("react/")) {
    return servePackageVendor(response, {
      relativePath: name.replace(/^react\/+/, ""),
      allowedAssets: REACT_VENDOR_ASSETS,
      baseDir: REACT_ASSET_DIR,
      packageName: "React"
    });
  }

  if (name.startsWith("react-dom/")) {
    return servePackageVendor(response, {
      relativePath: name.replace(/^react-dom\/+/, ""),
      allowedAssets: REACT_DOM_VENDOR_ASSETS,
      baseDir: REACT_DOM_ASSET_DIR,
      packageName: "ReactDOM"
    });
  }

  if (name.startsWith("babel/")) {
    return servePackageVendor(response, {
      relativePath: name.replace(/^babel\/+/, ""),
      allowedAssets: BABEL_VENDOR_ASSETS,
      baseDir: BABEL_STANDALONE_DIR,
      packageName: "Babel standalone"
    });
  }

  const mermaidBase = path.join(PROJECT_ROOT, "node_modules", "mermaid", "dist");
  const mermaidAsset = path.resolve(mermaidBase, name);
  const insideMermaidDist = mermaidAsset === mermaidBase || mermaidAsset.startsWith(mermaidBase + path.sep);

  if (!insideMermaidDist) {
    throw createHttpError(403, "Vendor path outside Mermaid distribution");
  }

  return serveFile(response, mermaidAsset);
}

async function serveHighlightVendor(response, relativePath) {
  return servePackageVendor(response, {
    relativePath,
    allowedAssets: HIGHLIGHT_VENDOR_ASSETS,
    baseDir: HIGHLIGHT_ASSET_DIR,
    packageName: "Highlight"
  });
}

async function servePackageVendor(response, { relativePath, allowedAssets, baseDir, packageName }) {
  if (!allowedAssets.has(relativePath)) {
    throw createHttpError(403, `${packageName} asset is not allowed`);
  }

  const absolute = path.resolve(baseDir, relativePath);
  const insidePackage = absolute === baseDir || absolute.startsWith(baseDir + path.sep);
  if (!insidePackage) {
    throw createHttpError(403, `Vendor path outside ${packageName} assets`);
  }
  return serveFile(response, absolute);
}

async function serveFile(response, absolute) {
  const data = await fs.readFile(absolute).catch((error) => {
    if (error.code === "ENOENT") {
      throw createHttpError(404, "File not found");
    }
    throw error;
  });

  response.writeHead(200, {
    "content-type": STATIC_TYPES.get(path.extname(absolute)) ?? "application/octet-stream",
    "cache-control": "no-store"
  });
  response.end(data);
}

function sendJson(response, value, status = 200) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify(value));
}

function sendError(response, error) {
  const status = error.status ?? 500;
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify({
    error: error.message ?? "Internal Server Error"
  }));
}
