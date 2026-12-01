const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");
const readline = require("node:readline");

const SteamCacheService = require("./services/steam/SteamCacheService.cjs");
const SteamStoreService = require("./services/steam/SteamStoreService.cjs");
const SteamService = require("./services/steam/SteamService.cjs");

let mainWindow = null;
let engineProcess = null;
let engineOutput = null;
let engineReadyPromise = null;
let resolveEngineReady = null;
let rejectEngineReady = null;
let engineReadyTimeout = null;

const pendingEngineRequests = [];

const cacheService = new SteamCacheService(
  path.join(app.getPath("userData"), "steam-cache")
);

const storeService = new SteamStoreService(cacheService);

const steamService = new SteamService(
  storeService,
  engineRequest
);

function getEnginePath() {
  const executable = process.platform === "win32"
    ? "vanta-engine.exe"
    : "vanta-engine";

  return path.resolve(__dirname, "../../../build", executable);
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

  // Odpowiedź przypisujemy do najstarszego oczekującego żądania.
  const pendingRequest = pendingEngineRequests.shift();

  if (pendingRequest) {
    clearTimeout(pendingRequest.timeout);
    pendingRequest.resolve(message);
  }

  sendToRenderer("engine:message", message);
}

function startEngine() {
  if (engineProcess && !engineProcess.killed) {
    return { status: "already_running" };
  }

  engineReadyPromise = new Promise((resolve, reject) => {
    resolveEngineReady = resolve;
    rejectEngineReady = reject;
  });

  const enginePath = getEnginePath();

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

    sendToRenderer("engine:error", {
      message: error.message,
    });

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

    while (pendingEngineRequests.length > 0) {
      const pending = pendingEngineRequests.shift();
      clearTimeout(pending.timeout);
      pending.reject(error);
    }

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

function validateEngineRequest(command) {
  if (command === "scan") {
    return true;
  }

  if (typeof command !== "string" || !command.startsWith("classify|")) {
    return false;
  }

  const fields = command.split("|");

  return (
    fields.length === 5 &&
    ["0", "1"].includes(fields[1]) &&
    fields[2].length <= 100 &&
    fields[3].length <= 500 &&
    fields[4].length <= 2000
  );
}

async function engineRequest(command) {
  if (!validateEngineRequest(command)) {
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

  return new Promise((resolve, reject) => {
    const pending = {
      resolve,
      reject,
      timeout: null,
    };

    pending.timeout = setTimeout(() => {
      const index = pendingEngineRequests.indexOf(pending);

      if (index !== -1) {
        pendingEngineRequests.splice(index, 1);
      }

      reject(new Error("Engine request timed out"));
    }, 15000);

    pendingEngineRequests.push(pending);

    engineProcess.stdin.write(`${command}\n`, (error) => {
      if (error) {
        const index = pendingEngineRequests.indexOf(pending);

        if (index !== -1) {
          pendingEngineRequests.splice(index, 1);
        }

        clearTimeout(pending.timeout);
        reject(error);
      }
    });
  });
}

function sendEngineCommand(command) {
  const allowedCommands = ["ping", "info", "scan", "exit"];

  if (!allowedCommands.includes(command)) {
    throw new Error("Unsupported engine command");
  }

  if (
    !engineProcess ||
    engineProcess.killed ||
    !engineProcess.stdin.writable
  ) {
    throw new Error("Engine is not running");
  }

  engineProcess.stdin.write(`${command}\n`);

  return { status: "sent", command };
}

function stopEngine() {
  if (!engineProcess || engineProcess.killed) {
    return { status: "not_running" };
  }

  try {
    sendEngineCommand("exit");
  } catch {
    engineProcess.kill();
  }

  return { status: "stopping" };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#101112",
    title: "VANTA",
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

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.handle("engine:start", () => {
  return startEngine();
});

ipcMain.handle("engine:command", (_event, command) => {
  return sendEngineCommand(command);
});

ipcMain.handle("engine:stop", () => {
  return stopEngine();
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
