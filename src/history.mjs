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

  const load = async () => {
    if (!snapshotPromise) {
      snapshotPromise = loadSnapshot();
    }
    return snapshotPromise;
  };

  const list = () => mutationQueue.then(async () => cloneEntries((await load()).entries));
  const has = (canonicalPath) => list().then((entries) => entries.some((entry) => entry.path === canonicalPath));
  const record = (absolutePath) => enqueue(async (snapshot) =>
    recordPath(snapshot, await fileSystem.realpath(absolutePath)));
  const recordCanonical = (canonicalPath) => {
    if (typeof canonicalPath !== "string" || !path.isAbsolute(canonicalPath)) {
      return Promise.reject(new Error("Expected an absolute canonical History path"));
    }
    return enqueue((snapshot) => recordPath(snapshot, canonicalPath));
  };
  const remove = (canonicalPath) => enqueue(async (snapshot) => {
    const entries = snapshot.entries.filter((entry) => entry.path !== canonicalPath);
    if (entries.length === snapshot.entries.length) {
      return snapshot;
    }

    const next = { ...snapshot, entries };
    await persist(next);
    return next;
  });

  return { list, record, recordCanonical, has, remove };

  async function recordPath(snapshot, canonicalPath) {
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
  }

  async function loadSnapshot() {
    let raw;
    try {
      raw = await fileSystem.readFile(historyPath, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") {
        return emptySnapshot();
      }
      throw error;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      await preserveCorruptFile();
      return emptySnapshot();
    }

    try {
      return validateSnapshot(parsed);
    } catch (error) {
      if (error instanceof UnsupportedHistoryVersionError) {
        throw error;
      }
      await preserveCorruptFile();
      return emptySnapshot();
    }
  }

  function validateSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
      throw new Error("Invalid history snapshot");
    }
    if (snapshot.version !== HISTORY_VERSION) {
      if (Object.hasOwn(snapshot, "version")) {
        throw new UnsupportedHistoryVersionError(snapshot.version);
      }
      throw new Error("Invalid history snapshot");
    }
    if (!Number.isInteger(snapshot.nextSequence) || snapshot.nextSequence < 1) {
      throw new Error("Invalid history snapshot");
    }
    if (!Array.isArray(snapshot.entries) || snapshot.entries.length > maxEntries) {
      throw new Error("Invalid history snapshot");
    }

    const paths = new Set();
    const sequences = new Set();
    let precedingSequence = Infinity;
    let highestSequence = 0;
    for (const entry of snapshot.entries) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        throw new Error("Invalid history snapshot");
      }
      if (typeof entry.path !== "string" || !path.isAbsolute(entry.path) || paths.has(entry.path)) {
        throw new Error("Invalid history snapshot");
      }
      if (!isCanonicalIsoTimestamp(entry.openedAt)) {
        throw new Error("Invalid history snapshot");
      }
      if (!Number.isInteger(entry.sequence) || entry.sequence < 1 || sequences.has(entry.sequence) || entry.sequence >= precedingSequence) {
        throw new Error("Invalid history snapshot");
      }
      paths.add(entry.path);
      sequences.add(entry.sequence);
      precedingSequence = entry.sequence;
      highestSequence = Math.max(highestSequence, entry.sequence);
    }
    if (snapshot.nextSequence <= highestSequence) {
      throw new Error("Invalid history snapshot");
    }

    return {
      version: HISTORY_VERSION,
      nextSequence: snapshot.nextSequence,
      entries: cloneEntries(snapshot.entries)
    };
  }

  function enqueue(mutator) {
    const mutation = mutationQueue.then(async () => {
      const snapshot = await load();
      const next = await mutator(snapshot);
      snapshotPromise = Promise.resolve(next);
      return next;
    });
    mutationQueue = mutation.catch(() => {});
    return mutation.then((snapshot) => cloneEntries(snapshot.entries));
  }

  async function persist(snapshot) {
    const temporaryPath = `${historyPath}.${process.pid}.tmp`;
    try {
      await fileSystem.mkdir(stateDir, { recursive: true, mode: 0o700 });
      await fileSystem.writeFile(temporaryPath, JSON.stringify(snapshot), { encoding: "utf8", mode: 0o600 });
      await fileSystem.rename(temporaryPath, historyPath);
    } catch (error) {
      await fileSystem.rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  async function preserveCorruptFile() {
    let timestamp = Date.now();
    while (true) {
      const corruptPath = path.join(stateDir, `history.corrupt-${timestamp}.json`);
      try {
        await fileSystem.access(corruptPath);
        timestamp += 1;
      } catch (error) {
        if (error.code !== "ENOENT") {
          throw error;
        }
        await fileSystem.rename(historyPath, corruptPath);
        return;
      }
    }
  }
}

function emptySnapshot() {
  return { version: HISTORY_VERSION, nextSequence: 1, entries: [] };
}

function cloneEntries(entries) {
  return entries.map((entry) => ({
    path: entry.path,
    openedAt: entry.openedAt,
    sequence: entry.sequence
  }));
}

function isCanonicalIsoTimestamp(value) {
  if (typeof value !== "string") {
    return false;
  }
  const timestamp = new Date(value);
  return !Number.isNaN(timestamp.valueOf()) && timestamp.toISOString() === value;
}

class UnsupportedHistoryVersionError extends Error {
  constructor(version) {
    super(`Unsupported history version: ${version}`);
  }
}
