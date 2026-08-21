import http from "node:http";
import { randomBytes } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import fs from "node:fs/promises";
import { isIP } from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createHttpError,
  createLaunchContext,
  listContextDocumentFiles,
  readDocumentFileWithMetadata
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
const MAX_READ_RECEIPTS = 128;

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
  requireLoopbackBindHost(host);
  const serverState = {
    context,
    token,
    historyStore,
    contextRevision: 0,
    readReceipts: new Map(),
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
  requireLoopbackHost(request);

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
    serverState.contextRevision += 1;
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
    requireHistoryMutationRequest(request);
    const body = await readJsonBody(request);
    if (typeof body?.receipt !== "string" || !body.receipt) {
      throw createHttpError(400, "Missing read receipt");
    }
    await recordReadReceipt(serverState, body.receipt);
    return sendJson(response, await historyPayload(serverState));
  }

  if (url.pathname === "/api/history/open") {
    if (request.method !== "POST") {
      throw createHttpError(405, "Only POST is supported");
    }
    requireHistoryMutationRequest(request);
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
      serverState.contextRevision += 1;
      return sendJson(response, { context: contextPayload(serverState.context) });
    } catch (error) {
      if (error.code === "EACCES" || error.code === "EPERM") {
        throw createHttpError(403, `Permission denied while opening History file: ${body.path}`);
      }
      if (error.code === "ENOENT") {
        invalidateReadReceipts(serverState, body.path);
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
  const contextRevision = serverState.contextRevision;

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
    const file = await readDocumentFileWithMetadata(context.root, filePath);
    const readReceipt = issueReadReceipt(serverState, {
      canonicalRoot: file.canonicalRoot,
      canonicalPath: file.canonicalPath,
      contextRevision
    });
    return sendJson(response, {
      ...file.document,
      readReceipt
    });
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
    canonicalRoot: context.canonicalRoot,
    defaultDocument: context.defaultDocument,
    targetPath: context.targetPath,
    displayTarget: context.displayTarget
  };
}

async function historyPayload(serverState) {
  const [entries, canonicalRoot] = await Promise.all([
    serverState.historyStore.list(),
    serverState.context.canonicalRoot
      ? Promise.resolve(serverState.context.canonicalRoot)
      : fs.realpath(serverState.context.root)
  ]);
  const parentLabels = historyParentLabels(entries);
  return {
    entries: entries.map((entry, index) => ({
      ...entry,
      name: path.basename(entry.path),
      parentPath: path.dirname(entry.path),
      parentLabel: parentLabels[index],
      contextPath: historyContextPath(canonicalRoot, entry.path)
    }))
  };
}

function historyParentLabels(entries) {
  const parents = entries.map((entry) => path.dirname(entry.path));
  const names = entries.map((entry) => path.basename(entry.path));
  return parents.map((parent, index) => {
    const peers = parents.filter((candidate, peerIndex) => peerIndex !== index && names[peerIndex] === names[index]);
    const parts = parentPathParts(parent);
    let depth = 1;
    while (depth < parts.length && peers.some((peer) => parentTailKey(peer, depth) === parentTailKey(parent, depth))) {
      depth += 1;
    }
    return formatParentLabel(parent, depth);
  });
}

function parentTailKey(parent, depth) {
  const parsed = path.parse(parent);
  const parts = parentPathParts(parent);
  return `${parsed.root}\u0000${parts.slice(-depth).join("\u0000")}`;
}

function parentPathParts(parent) {
  const parsed = path.parse(parent);
  return parent
    .slice(parsed.root.length)
    .split(path.sep)
    .filter(Boolean);
}

function formatParentLabel(parent, depth) {
  const home = os.homedir();
  const relativeToHome = path.relative(home, parent);
  const insideHome = !relativeToHome || !isOutsidePath(relativeToHome);
  if (insideHome) {
    const parts = relativeToHome ? relativeToHome.split(path.sep).filter(Boolean) : [];
    if (!parts.length) {
      return "~";
    }
    const tail = parts.slice(-depth).join("/");
    return depth >= parts.length ? `~/${tail}` : `~/.../${tail}`;
  }

  const parsed = path.parse(parent);
  const parts = parentPathParts(parent);
  if (!parts.length) {
    return parsed.root.split(path.sep).join("/") || "/";
  }
  const tail = parts.slice(-depth).join("/");
  const drive = parsed.root.replace(/[\\/]+$/, "").replaceAll("\\", "/");
  return drive && drive !== parsed.root ? `${drive}/.../${tail}` : `.../${tail}`;
}

function isOutsidePath(relativePath) {
  return relativePath === ".."
    || relativePath.startsWith(`..${path.sep}`)
    || path.isAbsolute(relativePath);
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

function requireLoopbackHost(request) {
  const host = parseRequestHost(request.headers.host);
  if (!isLoopbackHostname(host.hostname)) {
    throw createHttpError(403, "Loopback Host required");
  }
}

function requireLoopbackBindHost(host) {
  if (typeof host !== "string" || !isLoopbackHostname(host)) {
    throw new Error(`danmd server bind host must be loopback; received ${String(host)}`);
  }
}

function isLoopbackHostname(value) {
  let hostname = String(value).trim().toLowerCase();
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    hostname = hostname.slice(1, -1);
  }
  hostname = hostname.replace(/\.$/, "");
  const ipVersion = isIP(hostname);
  return hostname === "localhost"
    || (ipVersion === 4 && hostname.split(".")[0] === "127")
    || (ipVersion === 6 && hostname === "::1");
}

function parseRequestHost(hostHeader) {
  if (typeof hostHeader !== "string" || !hostHeader) {
    throw createHttpError(403, "Loopback Host required");
  }

  try {
    const host = new URL(`http://${hostHeader}`);
    if (host.username || host.password || host.pathname !== "/" || host.search || host.hash) {
      throw new Error("Invalid Host");
    }
    return host;
  } catch {
    throw createHttpError(403, "Loopback Host required");
  }
}

function requireHistoryMutationRequest(request) {
  const contentType = String(request.headers["content-type"] ?? "")
    .split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    throw createHttpError(415, "History mutations require application/json");
  }

  const fetchSite = request.headers["sec-fetch-site"];
  if (fetchSite !== undefined && String(fetchSite).trim().toLowerCase() !== "same-origin") {
    throw createHttpError(403, "Cross-site History mutation rejected");
  }

  const origin = request.headers.origin;
  if (origin === undefined) {
    return;
  }

  let originUrl;
  try {
    originUrl = new URL(String(origin));
  } catch {
    throw createHttpError(403, "Cross-site History mutation rejected");
  }
  const requestHost = parseRequestHost(request.headers.host);
  if (originUrl.protocol !== "http:" || originUrl.origin !== requestHost.origin) {
    throw createHttpError(403, "Cross-site History mutation rejected");
  }
}

function issueReadReceipt(serverState, evidence) {
  let receipt;
  do {
    receipt = randomBytes(24).toString("base64url");
  } while (serverState.readReceipts.has(receipt));

  serverState.readReceipts.set(receipt, {
    ...evidence,
    invalidated: false,
    recordPromise: null
  });
  while (serverState.readReceipts.size > MAX_READ_RECEIPTS) {
    const oldest = serverState.readReceipts.keys().next().value;
    serverState.readReceipts.delete(oldest);
  }
  return receipt;
}

async function recordReadReceipt(serverState, receipt) {
  const evidence = serverState.readReceipts.get(receipt);
  if (!evidence || evidence.invalidated) {
    throw createHttpError(403, "Read receipt is not available");
  }

  serverState.readReceipts.delete(receipt);
  serverState.readReceipts.set(receipt, evidence);
  if (!evidence.recordPromise) {
    evidence.recordPromise = serverState.historyStore.recordCanonical(evidence.canonicalPath);
  }

  const recordPromise = evidence.recordPromise;
  try {
    await recordPromise;
    if (evidence.invalidated) {
      await serverState.historyStore.remove(evidence.canonicalPath);
      throw createHttpError(403, "Read receipt is not available");
    }
  } catch (error) {
    if (evidence.recordPromise === recordPromise) {
      evidence.recordPromise = null;
    }
    throw error;
  }
}

function invalidateReadReceipts(serverState, canonicalPath) {
  for (const [receipt, evidence] of serverState.readReceipts) {
    if (evidence.canonicalPath !== canonicalPath) {
      continue;
    }
    evidence.invalidated = true;
    serverState.readReceipts.delete(receipt);
  }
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
