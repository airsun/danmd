import fs from "node:fs/promises";
import path from "node:path";

const MARKDOWN_EXTENSIONS = new Set([".md", ".markdown", ".mdown", ".mkd"]);
const SOURCE_EXTENSIONS = new Set([".tsx"]);
const IGNORED_DIRS = new Set([".git", "node_modules", ".vibe", ".codex", ".claude"]);

export async function createLaunchContext(targetPath) {
  const stat = await fs.stat(targetPath).catch(() => {
    throw new Error(`Path does not exist: ${targetPath}`);
  });

  if (stat.isFile()) {
    if (!documentKindForPath(targetPath)) {
      throw new Error(`Expected a Markdown or TSX file: ${targetPath}`);
    }

    const root = selectFileRoot(targetPath);
    const canonicalRoot = await fs.realpath(root);
    const defaultDocument = path.relative(root, targetPath).split(path.sep).join("/");
    return {
      mode: "file",
      root,
      canonicalRoot,
      targetPath,
      defaultDocument,
      displayTarget: path.relative(process.cwd(), targetPath) || targetPath
    };
  }

  if (stat.isDirectory()) {
    const root = targetPath;
    const canonicalRoot = await fs.realpath(root);
    const files = await listDocumentFiles(root).catch((error) => {
      throw createReadableFileSystemError(error, root);
    });
    return {
      mode: "directory",
      root,
      canonicalRoot,
      targetPath,
      defaultDocument: selectInitialDocument(files),
      displayTarget: path.relative(process.cwd(), targetPath) || targetPath
    };
  }

  throw new Error(`Expected a Markdown file, TSX file, or directory: ${targetPath}`);
}

function selectFileRoot(targetPath) {
  const segments = targetPath.split(path.sep);

  const openspecIndex = segments.lastIndexOf("openspec");
  if (openspecIndex !== -1 && segments[openspecIndex + 1] === "changes" && segments[openspecIndex + 2]) {
    return segments.slice(0, openspecIndex + 3).join(path.sep) || path.sep;
  }

  const vibeIndex = segments.lastIndexOf(".vibe");
  if (vibeIndex !== -1 && segments[vibeIndex + 1] === "runs" && segments[vibeIndex + 2]) {
    return segments.slice(0, vibeIndex + 3).join(path.sep) || path.sep;
  }

  return path.dirname(targetPath);
}

export async function listContextMarkdownFiles(context) {
  const files = await listContextDocumentFiles(context);
  return files.filter((file) => file.kind === "markdown");
}

export async function listContextDocumentFiles(context) {
  try {
    const files = await listDocumentFiles(context.root);
    return await includeDefaultDocument(files, context);
  } catch (error) {
    if (context.mode === "file" && context.defaultDocument && isPermissionError(error)) {
      return [await documentFileEntry(context.root, context.defaultDocument)];
    }

    throw createReadableFileSystemError(error, context.root);
  }
}

export async function listMarkdownFiles(root) {
  const files = await listDocumentFiles(root);
  return files.filter((file) => file.kind === "markdown");
}

export async function listDocumentFiles(root) {
  const files = [];

  async function visit(currentDir) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true }).catch((error) => {
      if (currentDir !== root && isPermissionError(error)) {
        return null;
      }
      throw error;
    });

    if (!entries) {
      return;
    }

    for (const entry of entries) {
      if (entry.name.startsWith(".") && entry.name !== ".") {
        continue;
      }

      const absolute = path.join(currentDir, entry.name);
      const relative = path.relative(root, absolute).split(path.sep).join("/");

      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          await visit(absolute);
        }
        continue;
      }

      if (entry.isFile() && isReadableDocumentPath(entry.name)) {
        files.push(await documentFileEntry(root, relative));
      }
    }
  }

  await visit(root);
  return sortDocumentFiles(files);
}

async function includeDefaultDocument(files, context) {
  if (context.mode !== "file" || !context.defaultDocument) {
    return files;
  }

  if (files.some((file) => file.path === context.defaultDocument)) {
    return files;
  }

  return sortDocumentFiles([
    ...files,
    await documentFileEntry(context.root, context.defaultDocument)
  ]);
}

function sortDocumentFiles(files) {
  return files.sort((left, right) => left.path.localeCompare(right.path));
}

async function documentFileEntry(root, relativePath) {
  const normalized = normalizeRelative(relativePath);
  const absolute = resolveInsideRoot(root, normalized);
  const stat = await fs.stat(absolute);
  const kind = documentKindForPath(absolute);
  if (!stat.isFile() || !kind) {
    throw createHttpError(404, "Readable document not found");
  }

  return {
    path: normalized,
    name: path.basename(normalized),
    basename: path.basename(normalized, path.extname(normalized)),
    dir: path.dirname(normalized) === "." ? "" : path.dirname(normalized).split(path.sep).join("/"),
    kind,
    language: documentLanguageForPath(absolute),
    size: stat.size,
    mtimeMs: stat.mtimeMs
  };
}

export function selectInitialDocument(files) {
  if (!files.length) {
    return null;
  }

  const preferred = [
    "README.md",
    "readme.md",
    "docs/index.md",
    "docs/README.md",
    "index.md",
    "proposal.md",
    "spec.md"
  ];

  for (const candidate of preferred) {
    const match = files.find((file) => file.kind === "markdown" && file.path.toLowerCase() === candidate.toLowerCase());
    if (match) {
      return match.path;
    }
  }

  const preferredNames = [
    "proposal.md",
    "spec.md"
  ];

  for (const candidate of preferredNames) {
    const match = files.find((file) => file.kind === "markdown" && file.name.toLowerCase() === candidate);
    if (match) {
      return match.path;
    }
  }

  const firstMarkdown = files.find((file) => file.kind === "markdown");
  if (firstMarkdown) {
    return firstMarkdown.path;
  }

  return files[0].path;
}

export async function readMarkdownFile(root, relativePath) {
  const document = await readDocumentFile(root, relativePath);
  if (document.kind !== "markdown") {
    throw createHttpError(400, "Only Markdown files can be read");
  }
  return document;
}

export async function resolveReadableDocumentPath(root, relativePath) {
  const absolute = resolveInsideRoot(root, relativePath);
  const normalized = normalizeRelative(relativePath);
  const kind = documentKindForPath(absolute);
  if (!kind) {
    throw createHttpError(400, "Only Markdown and TSX files can be read");
  }

  let stat;
  let canonicalRoot;
  let canonicalPath;
  try {
    [stat, canonicalRoot, canonicalPath] = await Promise.all([
      fs.stat(absolute),
      fs.realpath(root),
      fs.realpath(absolute)
    ]);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw createHttpError(404, "Readable document not found");
    }
    throw error;
  }

  if (!stat.isFile()) {
    throw createHttpError(404, "Readable document not found");
  }

  const canonicalRelative = path.relative(canonicalRoot, canonicalPath);
  if (isOutsideRootRelative(canonicalRelative)) {
    throw createHttpError(403, "Path is outside the opened root");
  }

  const canonicalKind = documentKindForPath(canonicalPath);
  if (!canonicalKind) {
    throw createHttpError(400, "Only Markdown and TSX files can be read");
  }

  return {
    relativePath: normalized,
    absolutePath: absolute,
    canonicalRoot,
    canonicalPath,
    kind: canonicalKind,
    stat
  };
}

export async function readDocumentFile(root, relativePath) {
  return (await readDocumentFileWithMetadata(root, relativePath)).document;
}

export async function readDocumentFileWithMetadata(root, relativePath) {
  const documentPath = await resolveReadableDocumentPath(root, relativePath);
  const content = await fs.readFile(documentPath.canonicalPath, "utf8");

  return {
    canonicalRoot: documentPath.canonicalRoot,
    canonicalPath: documentPath.canonicalPath,
    document: {
      path: documentPath.relativePath,
      kind: documentPath.kind,
      language: documentLanguageForPath(documentPath.canonicalPath),
      content,
      size: documentPath.stat.size,
      mtimeMs: documentPath.stat.mtimeMs,
      title: documentPath.kind === "markdown"
        ? extractMarkdownTitle(content, relativePath)
        : extractSourceTitle(relativePath)
    }
  };
}

export function resolveInsideRoot(root, relativePath) {
  if (!relativePath || path.isAbsolute(relativePath)) {
    throw createHttpError(400, "Expected a root-relative path");
  }

  const normalized = normalizeRelative(relativePath);
  const absolute = path.resolve(root, normalized);
  const relative = path.relative(root, absolute);

  if (isOutsideRootRelative(relative)) {
    throw createHttpError(403, "Path is outside the opened root");
  }

  return absolute;
}

export function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function createReadableFileSystemError(error, targetPath) {
  if (isPermissionError(error)) {
    return createHttpError(
      403,
      `Permission denied while scanning directory: ${targetPath}. Open a specific Markdown file path, or grant your terminal/Codex app Full Disk Access.`
    );
  }
  return error;
}

function isPermissionError(error) {
  return error?.code === "EACCES" || error?.code === "EPERM";
}

function isMarkdownPath(filePath) {
  return MARKDOWN_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function isSourcePath(filePath) {
  return SOURCE_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function isReadableDocumentPath(filePath) {
  return Boolean(documentKindForPath(filePath));
}

function documentKindForPath(filePath) {
  if (isMarkdownPath(filePath)) {
    return "markdown";
  }
  if (isSourcePath(filePath)) {
    return "source";
  }
  return null;
}

function documentLanguageForPath(filePath) {
  if (isMarkdownPath(filePath)) {
    return "markdown";
  }
  if (path.extname(filePath).toLowerCase() === ".tsx") {
    return "tsx";
  }
  return "plain";
}

function normalizeRelative(relativePath) {
  return relativePath.replaceAll("\\", "/").replace(/^\/+/, "");
}

function isOutsideRootRelative(relativePath) {
  return relativePath === ".."
    || relativePath.startsWith(`..${path.sep}`)
    || path.isAbsolute(relativePath);
}

function extractMarkdownTitle(content, fallbackPath) {
  const match = content.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : path.basename(fallbackPath);
}

function extractSourceTitle(fallbackPath) {
  return path.basename(fallbackPath);
}
