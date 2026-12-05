import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "./server.mjs";
import { createLaunchContext } from "./files.mjs";
import {
  clearInstanceState,
  getLiveInstance,
  openInInstance,
  readInstanceState,
  stopInstance,
  writeInstanceState
} from "./instance.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, "..", "bin", "danmd.mjs");

export async function runCli(argv) {
  const options = parseArgs(argv);

  if (options.help) {
    printHelp();
    return;
  }

  if (options.stop) {
    await stopRunningInstance();
    return;
  }

  if (options.serve) {
    await runServerInstance(options);
    return;
  }

  const target = path.resolve(process.cwd(), options.target ?? ".");
  await createLaunchContext(target);

  let instance = await getLiveInstance();
  let startedInstance = false;
  if (instance) {
    await openInInstance(instance, target);
  } else {
    instance = await startDetachedInstance(target, options);
    startedInstance = true;
  }

  if (shouldOpenBrowser(options, startedInstance)) {
    await openBrowser(`${instance.url}?open=${Date.now()}`);
  }

  console.log(`danmd: ${instance.url}`);
}

export function parseArgs(argv) {
  const options = {
    host: "127.0.0.1",
    port: 0,
    open: true,
    forceOpen: false,
    target: undefined,
    help: false,
    serve: false,
    stop: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }

    if (arg === "--serve") {
      options.serve = true;
      continue;
    }

    if (arg === "--stop") {
      options.stop = true;
      continue;
    }

    if (arg === "--no-open") {
      options.open = false;
      options.forceOpen = false;
      continue;
    }

    if (arg === "--open") {
      options.open = true;
      options.forceOpen = true;
      continue;
    }

    if (arg === "--host") {
      options.host = requireValue(argv, index, "--host");
      index += 1;
      continue;
    }

    if (arg === "--port") {
      const value = Number(requireValue(argv, index, "--port"));
      if (!Number.isInteger(value) || value < 0 || value > 65535) {
        throw new Error("--port must be an integer from 0 to 65535");
      }
      options.port = value;
      index += 1;
      continue;
    }

    if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    }

    if (options.target) {
      throw new Error("danmd accepts one file or directory path");
    }

    options.target = arg;
  }

  return options;
}

export function shouldOpenBrowser(options, startedInstance) {
  return Boolean(options.open && (startedInstance || options.forceOpen));
}

async function runServerInstance(options) {
  const target = path.resolve(process.cwd(), options.target ?? ".");
  const context = await createLaunchContext(target);
  const token = process.env.DANMD_INSTANCE_TOKEN;
  const previousState = await readInstanceState();
  const server = await startServer({
    context,
    host: options.host,
    port: options.port,
    token
  });
  const url = `http://${server.host}:${server.port}/`;
  const state = {
    pid: process.pid,
    host: server.host,
    port: server.port,
    url,
    token,
    startedAt: new Date().toISOString()
  };

  await writeInstanceState(state);
  await stopPreviousInstance(previousState, state);

  const cleanup = async () => {
    await clearInstanceState(process.pid).catch(() => {});
  };
  process.once("SIGTERM", async () => {
    await cleanup();
    process.exit(0);
  });
  process.once("SIGINT", async () => {
    await cleanup();
    process.exit(0);
  });
  process.once("exit", () => {
    clearInstanceState(process.pid).catch(() => {});
  });
}

async function stopPreviousInstance(previousState, currentState) {
  if (!previousState?.pid || previousState.pid === currentState.pid || !previousState.url || !previousState.token) {
    return;
  }

  await stopInstance(previousState).catch(() => {});
  await clearInstanceState(previousState.pid).catch(() => {});
}

async function startDetachedInstance(target, options) {
  const token = randomUUID();
  const child = spawn(process.execPath, [
    BIN_PATH,
    "--serve",
    target,
    "--host",
    options.host,
    "--port",
    String(options.port)
  ], {
    detached: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DANMD_INSTANCE_TOKEN: token
    }
  });

  child.unref();

  try {
    return await waitForDetachedInstance(token);
  } catch (error) {
    terminateDetachedChild(child);
    await clearInstanceState(child.pid).catch(() => {});
    throw error;
  }
}

async function waitForDetachedInstance(token) {
  const deadline = Date.now() + 6000;

  while (Date.now() < deadline) {
    const state = await readInstanceState();
    if (state?.token === token) {
      const instance = await getLiveInstance();
      if (instance?.token === token) {
        return instance;
      }
    }
    await delay(80);
  }

  throw new Error("Timed out waiting for danmd service to start");
}

function terminateDetachedChild(child) {
  if (!child.pid) {
    return;
  }

  try {
    process.kill(child.pid, "SIGTERM");
  } catch {
    // The child may already have exited or failed before the timeout handler ran.
  }
}

async function stopRunningInstance() {
  const instance = await getLiveInstance();
  if (!instance) {
    console.log("danmd: no running instance");
    return;
  }

  await stopInstance(instance);
  await clearInstanceState(instance.pid);
  console.log(`danmd: stopped ${instance.url}`);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireValue(argv, index, flag) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

function printHelp() {
  console.log(`danmd

Usage:
  danmd [file-or-directory] [--open] [--no-open] [--host 127.0.0.1] [--port 0]
  danmd --stop

Examples:
  Open one Markdown file:
  danmd README.md

  Open a docs directory:
  danmd docs/

  Open the current directory:
  danmd .

  Start without opening the browser:
  danmd docs/ --no-open

  Stop the background service:
  danmd --stop

From this repository:
  npm run open -- README.md
  npm run open -- docs/
  npm run open -- .
`);
}

async function openBrowser(url) {
  const command = browserCommand(url);
  if (!command) {
    return;
  }

  await new Promise((resolve) => {
    const child = spawn(command.command, command.args, {
      detached: true,
      stdio: "ignore"
    });

    child.on("error", resolve);
    child.unref();
    resolve();
  });
}

function browserCommand(url) {
  if (process.platform === "darwin") {
    return { command: "open", args: [url] };
  }

  if (process.platform === "win32") {
    return { command: "cmd", args: ["/c", "start", "", url] };
  }

  return { command: "xdg-open", args: [url] };
}
