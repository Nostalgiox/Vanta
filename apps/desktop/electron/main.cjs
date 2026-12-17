const { app, BrowserWindow, ipcMain, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const readline = require("node:readline");

const SteamCacheService = require("./services/steam/SteamCacheService.cjs");
const SteamStoreService = require("./services/steam/SteamStoreService.cjs");
const SteamService = require("./services/steam/SteamService.cjs");
const TrainerCatalogService = require("./services/trainers/TrainerCatalogService.cjs");

let mainWindow = null;
let engineProcess = null;
let engineOutput = null;
let engineReadyPromise = null;
let resolveEngineReady = null;
let rejectEngineReady = null;
let engineReadyTimeout = null;

// Żądania do silnika są korelowane z odpowiedziami przez unikalne ID.
const pendingEngineRequests = new Map();
let nextRequestId = 1;

const ALLOWED_EXTERNAL_HOSTS = new Set(["store.steampowered.com"]);

const cacheService = new SteamCacheService(
  path.join(app.getPath("userData"), "steam-cache")
);

const storeService = new SteamStoreService(cacheService);

const steamService = new SteamService(
  storeService,
  engineRequest
);

function getTrainersDirectory() {
  if (process.env.VANTA_TRAINERS_DIR) {
    return path.resolve(process.env.VANTA_TRAINERS_DIR);
  }

  if (app.isPackaged) {
    return path.join(process.resourcesPath, "trainers");
  }

  return path.resolve(__dirname, "../../../trainers");
}

const trainerCatalogService = new TrainerCatalogService(
  getTrainersDirectory()
);

function getEnginePath() {
  const executable = process.platform === "win32"
    ? "vanta-engine.exe"
    : "vanta-engine";

  if (process.env.VANTA_ENGINE_PATH) {
    return path.resolve(process.env.VANTA_ENGINE_PATH);
  }

  if (app.isPackaged) {
    return path.join(process.resourcesPath, "engine", executable);
  }

  return path.resolve(__dirname, "../../../build", executable);
}

function isAllowedExternalUrl(url) {
  try {
    const parsed = new URL(url);

    return (
      parsed.protocol === "https:" &&
      ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname)
    );
  } catch {
    return false;
  }
}

async function openExternalUrl(url) {
  if (!isAllowedExternalUrl(url)) {
    throw new Error("URL is not allowed");
  }

  await shell.openExternal(url);

  return { status: "ok" };
}

function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

function handleEngineMessage(message) {
  // Poprawna obsługa komunikatu gotowości silnika.
  if (message.event === "engine_ready") {
    clearTimeout(engineReadyTimeout);
    engineReadyTimeout = null;

    if (resolveEngineReady) {
      resolveEngineReady({ status: "ready" });
      resolveEngineReady = null;
      rejectEngineReady = null;
    }

    sendToRenderer("engine:message", message);
    return;
  }

  const id = message && message.id != null ? String(message.id) : null;
  const pendingRequest = id ? pendingEngineRequests.get(id) : undefined;

  if (pendingRequest) {
    pendingEngineRequests.delete(id);
    clearTimeout(pendingRequest.timeout);
    pendingRequest.resolve(message);
  }

  sendToRenderer("engine:message", message);
}

function rejectPendingEngineRequests(error) {
  for (const pending of pendingEngineRequests.values()) {
    clearTimeout(pending.timeout);
    pending.reject(error);
  }

  pendingEngineRequests.clear();
}

function startEngine() {
  if (engineProcess && !engineProcess.killed) {
    return { status: "already_running" };
  }

  const enginePath = getEnginePath();

  engineReadyPromise = new Promise((resolve, reject) => {
    resolveEngineReady = resolve;
    rejectEngineReady = reject;
  });

  // Zapobiega nieobsłużonym odrzuceniom, gdy nikt nie czeka na gotowość.
  engineReadyPromise.catch(() => {});

  if (!fs.existsSync(enginePath)) {
    const error = new Error(
      `Engine binary not found at ${enginePath}. Run "npm run engine:build" first.`
    );

    if (rejectEngineReady) {
      rejectEngineReady(error);
      resolveEngineReady = null;
      rejectEngineReady = null;
    }

    sendToRenderer("engine:error", { message: error.message });

    return { status: "started" };
  }

  engineProcess = spawn(enginePath, [], {
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });

  engineOutput = readline.createInterface({
    input: engineProcess.stdout,
    crlfDelay: Infinity,
  });

  engineOutput.on("line", (line) => {
    try {
      const message = JSON.parse(line);
      handleEngineMessage(message);
    } catch {
      sendToRenderer("engine:error", {
        message: "Engine returned invalid JSON",
        raw: line,
      });
    }
  });

  engineProcess.stderr.on("data", (data) => {
    sendToRenderer("engine:stderr", data.toString());
  });

  engineProcess.once("error", (error) => {
    clearTimeout(engineReadyTimeout);

    if (rejectEngineReady) {
      rejectEngineReady(error);
      resolveEngineReady = null;
      rejectEngineReady = null;
    }

    rejectPendingEngineRequests(error);

    sendToRenderer("engine:error", {
      message: error.message,
    });

    engineOutput?.close();
    engineOutput = null;
    engineProcess = null;
    engineReadyPromise = null;
  });

  engineProcess.once("close", (code) => {
    clearTimeout(engineReadyTimeout);
    engineReadyTimeout = null;

    const error = new Error(
      `Engine closed before completing a request (code: ${code})`
    );

    if (rejectEngineReady) {
      rejectEngineReady(error);
      resolveEngineReady = null;
      rejectEngineReady = null;
    }

    rejectPendingEngineRequests(error);

    sendToRenderer("engine:closed", { code });

    engineOutput?.close();
    engineOutput = null;
    engineProcess = null;
    engineReadyPromise = null;
  });

  engineReadyTimeout = setTimeout(() => {
    const error = new Error("Engine startup timed out");

    if (rejectEngineReady) {
      rejectEngineReady(error);
      resolveEngineReady = null;
      rejectEngineReady = null;
    }

    engineProcess?.kill();
  }, 10000);

  return { status: "started" };
}

async function ensureEngineRunning() {
  if (!engineProcess || engineProcess.killed) {
    startEngine();
  }

  if (engineReadyPromise) {
    await engineReadyPromise;
  }
}

const MEMORY_VALUE_TYPES = new Set([
  "int32",
  "uint32",
  "int64",
  "uint64",
  "float",
  "double",
]);

function isValidAddress(address) {
  return (
    typeof address === "string" &&
    /^(0x[0-9a-fA-F]{1,16}|[0-9]{1,20})$/.test(address)
  );
}

function isMemoryValueType(type) {
  return typeof type === "string" && MEMORY_VALUE_TYPES.has(type);
}

function validateEngineRequest(request) {
  if (!request || typeof request !== "object") {
    return false;
  }

  if (["ping", "info", "scan", "exit", "processes", "detach"].includes(request.command)) {
    return true;
  }

  if (request.command === "attach") {
    return (
      Number.isInteger(request.pid) &&
      request.pid > 0 &&
      request.pid <= 2147483647
    );
  }

  if (request.command === "modules") {
    return true;
  }

  if (request.command === "read") {
    return isValidAddress(request.address) && isMemoryValueType(request.type);
  }

  if (request.command === "write") {
    const value = request.value;

    return (
      isValidAddress(request.address) &&
      isMemoryValueType(request.type) &&
      (typeof value === "string"
        ? value.length > 0 && value.length <= 64
        : typeof value === "number" && Number.isFinite(value))
    );
  }

  if (request.command === "pointer") {
    const hasModule =
      typeof request.module === "string" &&
      request.module.length > 0 &&
      request.module.length <= 512;
    const hasBase = isValidAddress(request.base);

    if (hasModule === hasBase) {
      return false;
    }

    if (
      !Array.isArray(request.offsets) ||
      request.offsets.length > 32 ||
      !request.offsets.every(
        (offset) =>
          Number.isSafeInteger(offset) &&
          offset >= -9007199254740991 &&
          offset <= 9007199254740991
      )
    ) {
      return false;
    }

    return (
      request.pointerSize === undefined ||
      request.pointerSize === 4 ||
      request.pointerSize === 8
    );
  }

  if (request.command !== "classify") {
    return false;
  }

  return (
    typeof request.available === "boolean" &&
    typeof request.type === "string" &&
    request.type.length <= 100 &&
    Array.isArray(request.categoryIds) &&
    request.categoryIds.length <= 100 &&
    request.categoryIds.every(
      (id) =>
        Number.isInteger(id) &&
        id >= -2147483648 &&
        id <= 2147483647
    ) &&
    Array.isArray(request.genres) &&
    request.genres.length <= 100 &&
    request.genres.every(
      (genre) => typeof genre === "string" && genre.length <= 200
    )
  );
}

async function engineRequest(request) {
  if (!validateEngineRequest(request)) {
    throw new Error("Invalid engine request");
  }

  await ensureEngineRunning();

  if (
    !engineProcess ||
    engineProcess.killed ||
    !engineProcess.stdin.writable
  ) {
    throw new Error("Engine is not running");
  }

  const id = String(nextRequestId++);

  return new Promise((resolve, reject) => {
    const pending = {
      resolve,
      reject,
      timeout: null,
    };

    pending.timeout = setTimeout(() => {
      if (pendingEngineRequests.delete(id)) {
        reject(new Error("Engine request timed out"));
      }
    }, 15000);

    pendingEngineRequests.set(id, pending);

    const payload = JSON.stringify({ id, ...request });

    engineProcess.stdin.write(`${payload}\n`, (error) => {
      if (error && pendingEngineRequests.delete(id)) {
        clearTimeout(pending.timeout);
        reject(error);
      }
    });
  });
}

function sendEngineCommand(command) {
  const allowedCommands = ["ping", "info", "scan", "exit"];

  if (!allowedCommands.includes(command)) {
    return Promise.reject(new Error("Unsupported engine command"));
  }

  return engineRequest({ command });
}

async function stopEngine() {
  if (!engineProcess || engineProcess.killed) {
    return { status: "not_running" };
  }

  const processToStop = engineProcess;

  try {
    await sendEngineCommand("exit");
  } catch {
    if (!processToStop.killed) {
      processToStop.kill();
    }
  }

  return { status: "stopping" };
}

function getWindowIconPath() {
  return app.isPackaged
    ? path.join(__dirname, "../dist/icon.png")
    : path.join(__dirname, "../public/icon.png");
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#101112",
    title: "VANTA",
    icon: getWindowIconPath(),
    autoHideMenuBar: true,

    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.env.NODE_ENV === "development" || !app.isPackaged) {
    mainWindow.loadURL("http://127.0.0.1:5173");
  } else {
    mainWindow.loadFile(
      path.join(__dirname, "../dist/index.html")
    );
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }

    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== mainWindow.webContents.getURL()) {
      event.preventDefault();

      if (isAllowedExternalUrl(url)) {
        shell.openExternal(url).catch(() => {});
      }
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.handle("engine:start", async () => {
  const result = startEngine();

  if (result.status === "already_running") {
    return result;
  }

  return engineReadyPromise;
});

ipcMain.handle("engine:command", (_event, command) => {
  return sendEngineCommand(command);
});

ipcMain.handle("engine:stop", () => {
  return stopEngine();
});

ipcMain.handle("shell:openExternal", (_event, url) => {
  return openExternalUrl(url);
});

ipcMain.handle("trainers:list", () => {
  return trainerCatalogService.list();
});

ipcMain.handle("processes:list", async () => {
  const result = await engineRequest({ command: "processes" });

  if (result.status !== "ok" || !Array.isArray(result.processes)) {
    throw new Error(result.message || "Failed to list processes");
  }

  return result.processes;
});

ipcMain.handle("processes:attach", async (_event, pid) => {
  if (!Number.isInteger(pid) || pid <= 0 || pid > 2147483647) {
    throw new Error("invalid_pid");
  }

  const result = await engineRequest({ command: "attach", pid });

  if (result.status !== "ok" || !result.process) {
    throw new Error(result.message || "attach_failed");
  }

  return result.process;
});

ipcMain.handle("memory:modules", async () => {
  const result = await engineRequest({ command: "modules" });

  if (
    result.status !== "ok" ||
    !Array.isArray(result.modules) ||
    !Number.isInteger(result.pointerSize)
  ) {
    throw new Error(result.message || "module_list_failed");
  }

  return { pointerSize: result.pointerSize, modules: result.modules };
});

ipcMain.handle("memory:read", async (_event, payload) => {
  const command = {
    command: "read",
    address: payload?.address,
    type: payload?.type,
  };

  const result = await engineRequest(command);

  if (result.status !== "ok") {
    throw new Error(result.message || "read_failed");
  }

  return {
    address: result.address,
    type: result.type,
    value: result.value,
  };
});

ipcMain.handle("memory:write", async (_event, payload) => {
  const command = {
    command: "write",
    address: payload?.address,
    type: payload?.type,
    value: payload?.value,
  };

  const result = await engineRequest(command);

  if (result.status !== "ok") {
    throw new Error(result.message || "write_failed");
  }

  return { address: result.address, type: result.type };
});

ipcMain.handle("memory:pointer", async (_event, payload) => {
  const command = { command: "pointer" };

  if (payload?.module !== undefined) {
    command.module = payload.module;
  } else {
    command.base = payload?.base;
  }

  command.offsets = payload?.offsets;

  if (payload?.pointerSize !== undefined) {
    command.pointerSize = payload.pointerSize;
  }

  const result = await engineRequest(command);

  if (result.status !== "ok") {
    throw new Error(result.message || "pointer_failed");
  }

  return { address: result.address };
});

ipcMain.handle("processes:detach", async () => {
  const result = await engineRequest({ command: "detach" });

  if (result.status !== "ok") {
    throw new Error(result.message || "not_attached");
  }

  return { status: "ok" };
});

ipcMain.handle("steam:scan", async () => {
  try {
    return await steamService.scanAndClassify();
  } catch (error) {
    return {
      status: "error",
      message: error.message,
      games: [],
      software: [],
      unknown: [],
      apps: [],
    };
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("before-quit", () => {
  if (engineProcess && !engineProcess.killed) {
    engineProcess.kill();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
