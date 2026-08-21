import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHistoryStore } from "../src/history.mjs";

export async function verifyHistoryStore() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "danmd-history-store-"));

  try {
    await verifyOrderingPersistenceAndRemoval(root);
    await verifyCapacity(root);
    await verifyCanonicalSymlinkDeduplication(root);
    await verifyConcurrentRecords(root);
    await verifyCorruptSnapshotRecovery(root);
    await verifySequenceAndTimestampValidation(root);
    await verifyLoadedEntryFieldNormalization(root);
    await verifyCorruptBackupCollisionRecovery(root);
    await verifyUnsupportedVersionPreservation(root);
    await verifyAtomicRenameFailure(root);
    await verifySnapshotShapeAndCloning(root);
    await verifyEnvironmentStateDirectory(root);
    await verifyPrivatePermissions(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }

  return "Global History store ordering, persistence, corruption recovery, and atomic writes";
}

async function verifyOrderingPersistenceAndRemoval(root) {
  const stateDir = path.join(root, "ordering-state");
  const docsDir = path.join(root, "ordering-docs");
  const openedTimes = [
    new Date("2026-08-21T07:00:00.000Z"),
    new Date("2026-08-21T07:01:00.000Z"),
    new Date("2026-08-21T07:02:00.000Z")
  ];
  let clockIndex = 0;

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
}

async function verifyCapacity(root) {
  const stateDir = path.join(root, "capacity-state");
  const docsDir = path.join(root, "capacity-docs");
  await fs.mkdir(docsDir);

  const store = createHistoryStore({
    stateDir,
    maxEntries: 30,
    now: (() => {
      let index = 0;
      return () => new Date(Date.UTC(2026, 7, 21, 8, 0, index++));
    })()
  });
  for (let index = 1; index <= 32; index += 1) {
    const documentPath = path.join(docsDir, `document-${String(index).padStart(2, "0")}.md`);
    await fs.writeFile(documentPath, `# ${index}\n`);
    await store.record(documentPath);
  }

  const entries = await store.list();
  assert.equal(entries.length, 30);
  assert.deepEqual(entries.map((entry) => entry.sequence), Array.from({ length: 30 }, (_, index) => 32 - index));
  assert.deepEqual(entries.map((entry) => path.basename(entry.path)), Array.from({ length: 30 }, (_, index) => `document-${String(32 - index).padStart(2, "0")}.md`));
}

async function verifyCanonicalSymlinkDeduplication(root) {
  const stateDir = path.join(root, "symlink-state");
  const docsDir = path.join(root, "symlink-docs");
  await fs.mkdir(docsDir);
  const target = path.join(docsDir, "target.md");
  const alias = path.join(docsDir, "alias.md");
  await fs.writeFile(target, "# Target\n");

  try {
    await fs.symlink(target, alias);
  } catch (error) {
    if (["EACCES", "EPERM", "ENOTSUP"].includes(error.code)) {
      return;
    }
    throw error;
  }

  const store = createHistoryStore({ stateDir });
  await store.record(target);
  await store.record(alias);
  const entries = await store.list();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].path, await fs.realpath(target));
  assert.equal(entries[0].sequence, 2);
}

async function verifyConcurrentRecords(root) {
  const stateDir = path.join(root, "concurrent-state");
  const docsDir = path.join(root, "concurrent-docs");
  await fs.mkdir(docsDir);
  const documents = await Promise.all(Array.from({ length: 12 }, async (_, index) => {
    const documentPath = path.join(docsDir, `parallel-${index + 1}.md`);
    await fs.writeFile(documentPath, `# ${index + 1}\n`);
    return documentPath;
  }));
  let clockIndex = 0;
  const store = createHistoryStore({
    stateDir,
    now: () => new Date(Date.UTC(2026, 7, 21, 9, 0, clockIndex++))
  });

  await Promise.all(documents.map((documentPath) => store.record(documentPath)));
  const entries = await store.list();
  assert.equal(entries.length, documents.length);
  assert.deepEqual(entries.map((entry) => entry.sequence), Array.from({ length: documents.length }, (_, index) => documents.length - index));
  assert.equal(new Set(entries.map((entry) => entry.sequence)).size, documents.length);
  assert.equal(new Set(entries.map((entry) => entry.path)).size, documents.length);
}

async function verifyCorruptSnapshotRecovery(root) {
  const stateDir = path.join(root, "corrupt-state");
  const historyPath = path.join(stateDir, "history.json");
  await fs.mkdir(stateDir);
  await fs.writeFile(historyPath, "{ definitely not json");

  const store = createHistoryStore({ stateDir });
  assert.deepEqual(await store.list(), []);
  const names = await fs.readdir(stateDir);
  assert.equal(names.some((name) => /^history\.corrupt-\d+\.json$/.test(name)), true);
  await assert.rejects(fs.access(historyPath));

  const invalidShapeStateDir = path.join(root, "corrupt-shape-state");
  await fs.mkdir(invalidShapeStateDir);
  await fs.writeFile(path.join(invalidShapeStateDir, "history.json"), JSON.stringify({ version: 1, nextSequence: 0, entries: [] }));
  const invalidShapeStore = createHistoryStore({ stateDir: invalidShapeStateDir });
  assert.deepEqual(await invalidShapeStore.list(), []);
  assert.equal((await fs.readdir(invalidShapeStateDir)).some((name) => /^history\.corrupt-\d+\.json$/.test(name)), true);
}

async function verifySequenceAndTimestampValidation(root) {
  const sequenceStateDir = path.join(root, "sequence-validation-state");
  const sequenceDocsDir = path.join(root, "sequence-validation-docs");
  await fs.mkdir(sequenceStateDir);
  await fs.mkdir(sequenceDocsDir);
  const sequenceDocument = path.join(sequenceDocsDir, "sequence.md");
  await fs.writeFile(sequenceDocument, "# Sequence\n");
  await fs.writeFile(path.join(sequenceStateDir, "history.json"), JSON.stringify({
    version: 1,
    nextSequence: 2,
    entries: [{
      path: sequenceDocument,
      openedAt: "2026-08-21T07:00:00.000Z",
      sequence: 3
    }]
  }));

  assert.deepEqual(await createHistoryStore({ stateDir: sequenceStateDir }).list(), []);
  assert.equal((await fs.readdir(sequenceStateDir)).some((name) => /^history\.corrupt-\d+\.json$/.test(name)), true);

  const timestampStateDir = path.join(root, "timestamp-validation-state");
  const timestampDocsDir = path.join(root, "timestamp-validation-docs");
  await fs.mkdir(timestampStateDir);
  await fs.mkdir(timestampDocsDir);
  const timestampDocument = path.join(timestampDocsDir, "timestamp.md");
  await fs.writeFile(timestampDocument, "# Timestamp\n");
  await fs.writeFile(path.join(timestampStateDir, "history.json"), JSON.stringify({
    version: 1,
    nextSequence: 2,
    entries: [{
      path: timestampDocument,
      openedAt: "August 21, 2026 07:00:00 UTC",
      sequence: 1
    }]
  }));

  assert.deepEqual(await createHistoryStore({ stateDir: timestampStateDir }).list(), []);
  assert.equal((await fs.readdir(timestampStateDir)).some((name) => /^history\.corrupt-\d+\.json$/.test(name)), true);
}

async function verifyLoadedEntryFieldNormalization(root) {
  const stateDir = path.join(root, "normalization-state");
  const docsDir = path.join(root, "normalization-docs");
  await fs.mkdir(stateDir);
  await fs.mkdir(docsDir);
  const first = path.join(docsDir, "first.md");
  const second = path.join(docsDir, "second.md");
  await fs.writeFile(first, "# First\n");
  await fs.writeFile(second, "# Second\n");
  await fs.writeFile(path.join(stateDir, "history.json"), JSON.stringify({
    version: 1,
    nextSequence: 2,
    entries: [{
      path: first,
      openedAt: "2026-08-21T07:00:00.000Z",
      sequence: 1,
      untrusted: "must not persist"
    }]
  }));

  const store = createHistoryStore({ stateDir });
  assert.deepEqual(Object.keys((await store.list())[0]).sort(), ["openedAt", "path", "sequence"]);
  await store.record(second);
  const persisted = JSON.parse(await fs.readFile(path.join(stateDir, "history.json"), "utf8"));
  assert.equal(persisted.entries.every((entry) => Object.keys(entry).length === 3), true);
  assert.equal(persisted.entries.some((entry) => Object.hasOwn(entry, "untrusted")), false);
}

async function verifyCorruptBackupCollisionRecovery(root) {
  const stateDir = path.join(root, "collision-state");
  const historyPath = path.join(stateDir, "history.json");
  const originalDateNow = Date.now;
  await fs.mkdir(stateDir);

  try {
    Date.now = () => 1_777_777_777_777;
    await fs.writeFile(historyPath, "{ first malformed snapshot");
    assert.deepEqual(await createHistoryStore({ stateDir }).list(), []);
    await fs.writeFile(historyPath, "{ second malformed snapshot");
    assert.deepEqual(await createHistoryStore({ stateDir }).list(), []);
  } finally {
    Date.now = originalDateNow;
  }

  assert.deepEqual(
    (await fs.readdir(stateDir)).filter((name) => /^history\.corrupt-\d+\.json$/.test(name)).sort(),
    ["history.corrupt-1777777777777.json", "history.corrupt-1777777777778.json"]
  );
}

async function verifyUnsupportedVersionPreservation(root) {
  const stateDir = path.join(root, "unsupported-state");
  const historyPath = path.join(stateDir, "history.json");
  const unsupported = JSON.stringify({ version: 2, nextSequence: 1, entries: [] });
  await fs.mkdir(stateDir);
  await fs.writeFile(historyPath, unsupported);

  await assert.rejects(
    createHistoryStore({ stateDir }).list(),
    { message: "Unsupported history version: 2" }
  );
  assert.equal(await fs.readFile(historyPath, "utf8"), unsupported);
  assert.equal((await fs.readdir(stateDir)).some((name) => name.startsWith("history.corrupt-")), false);
}

async function verifyAtomicRenameFailure(root) {
  const stateDir = path.join(root, "atomic-state");
  const docsDir = path.join(root, "atomic-docs");
  await fs.mkdir(docsDir);
  const first = path.join(docsDir, "first.md");
  const second = path.join(docsDir, "second.md");
  await fs.writeFile(first, "# First\n");
  await fs.writeFile(second, "# Second\n");

  let failRename = false;
  const fileSystem = {
    ...fs,
    rename: async (...args) => {
      if (failRename) {
        throw new Error("injected rename failure");
      }
      return fs.rename(...args);
    }
  };
  const store = createHistoryStore({ stateDir, fileSystem });
  await store.record(first);
  const historyPath = path.join(stateDir, "history.json");
  const precedingBytes = await fs.readFile(historyPath);

  failRename = true;
  await assert.rejects(store.record(second), /injected rename failure/);
  assert.deepEqual(await fs.readFile(historyPath), precedingBytes);
  assert.deepEqual((await store.list()).map((entry) => path.basename(entry.path)), ["first.md"]);

  failRename = false;
  assert.deepEqual((await store.record(second)).map((entry) => path.basename(entry.path)), ["second.md", "first.md"]);
}

async function verifySnapshotShapeAndCloning(root) {
  const stateDir = path.join(root, "shape-state");
  const docsDir = path.join(root, "shape-docs");
  await fs.mkdir(docsDir);
  const documentPath = path.join(docsDir, "shape.md");
  await fs.writeFile(documentPath, "# Shape\n");

  const store = createHistoryStore({ stateDir });
  const entries = await store.record(documentPath);
  entries[0].path = "mutated-by-caller";
  assert.equal((await store.list())[0].path, await fs.realpath(documentPath));

  const snapshot = JSON.parse(await fs.readFile(path.join(stateDir, "history.json"), "utf8"));
  assert.deepEqual(Object.keys(snapshot).sort(), ["entries", "nextSequence", "version"]);
  assert.deepEqual(Object.keys(snapshot.entries[0]).sort(), ["openedAt", "path", "sequence"]);
  assert.equal(snapshot.entries.length <= 30, true);
}

async function verifyEnvironmentStateDirectory(root) {
  const stateDir = path.join(root, "environment-state");
  const docsDir = path.join(root, "environment-docs");
  await fs.mkdir(docsDir);
  const documentPath = path.join(docsDir, "environment.md");
  await fs.writeFile(documentPath, "# Environment\n");
  const previous = process.env.DANMD_STATE_DIR;

  try {
    process.env.DANMD_STATE_DIR = stateDir;
    await createHistoryStore().record(documentPath);
    assert.equal(await fs.readFile(path.join(stateDir, "history.json"), "utf8") !== "", true);
  } finally {
    if (previous === undefined) {
      delete process.env.DANMD_STATE_DIR;
    } else {
      process.env.DANMD_STATE_DIR = previous;
    }
  }
}

async function verifyPrivatePermissions(root) {
  if (process.platform === "win32") {
    return;
  }

  const stateDir = path.join(root, "permissions-state");
  const docsDir = path.join(root, "permissions-docs");
  await fs.mkdir(docsDir);
  const documentPath = path.join(docsDir, "private.md");
  await fs.writeFile(documentPath, "# Private\n");
  await createHistoryStore({ stateDir }).record(documentPath);

  const directoryMode = (await fs.stat(stateDir)).mode & 0o777;
  const fileMode = (await fs.stat(path.join(stateDir, "history.json"))).mode & 0o777;
  assert.equal(directoryMode, 0o700);
  assert.equal(fileMode & 0o077, 0);
}
