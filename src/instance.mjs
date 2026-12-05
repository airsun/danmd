import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export function runtimeDir() {
  if (process.env.DANMD_RUNTIME_DIR) {
    return process.env.DANMD_RUNTIME_DIR;
  }

  const userPart = typeof os.userInfo === "function" ? os.userInfo().uid : "user";
  return path.join(os.tmpdir(), `danmd-${userPart}`);
}

export function stateFilePath() {
  return path.join(runtimeDir(), "instance.json");
}

export async function readInstanceState() {
  try {
    return JSON.parse(await fs.readFile(stateFilePath(), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function writeInstanceState(state) {
  await fs.mkdir(runtimeDir(), { recursive: true });
  const target = stateFilePath();
  const temporary = `${target}.${process.pid}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(state, null, 2));
  await fs.rename(temporary, target);
}

export async function clearInstanceState(expectedPid = null) {
  const current = await readInstanceState();
  if (expectedPid && current?.pid && current.pid !== expectedPid) {
    return;
  }
  await fs.rm(stateFilePath(), { force: true });
}

export async function getLiveInstance() {
  const state = await readInstanceState();
  if (!state?.url || !state?.token) {
    return null;
  }

  const healthy = await pingInstance(state);
  if (!healthy) {
    await clearInstanceState(state.pid);
    return null;
  }

  return state;
}

export async function pingInstance(state) {
  try {
    const response = await fetch(`${state.url}api/health`, {
      headers: authHeaders(state)
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function openInInstance(state, targetPath) {
  const response = await fetch(`${state.url}api/open`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...authHeaders(state)
    },
    body: JSON.stringify({ targetPath })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error ?? "Failed to open target in danmd instance");
  }

  return payload;
}

export async function stopInstance(state) {
  const response = await fetch(`${state.url}api/shutdown`, {
    method: "POST",
    headers: authHeaders(state)
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error ?? "Failed to stop danmd instance");
  }
}

function authHeaders(state) {
  return {
    "x-danmd-token": state.token
  };
}
