const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vanta", {
  isElectron: true,

  getPlatform: () => process.platform,

  getVersion: () => "0.1.0",

  startEngine: () => {
    return ipcRenderer.invoke("engine:start");
  },

  sendEngineCommand: (command) => {
    return ipcRenderer.invoke("engine:command", command);
  },

  stopEngine: () => {
    return ipcRenderer.invoke("engine:stop");
  },

  scanSteam: () => {
    return ipcRenderer.invoke("steam:scan");
  },

  openExternal: (url) => {
    return ipcRenderer.invoke("shell:openExternal", url);
  },

  listTrainers: () => {
    return ipcRenderer.invoke("trainers:list");
  },

  listProcesses: () => {
    return ipcRenderer.invoke("processes:list");
  },

  attachProcess: (pid) => {
    return ipcRenderer.invoke("processes:attach", pid);
  },

  detachProcess: () => {
    return ipcRenderer.invoke("processes:detach");
  },

  listMemoryModules: () => {
    return ipcRenderer.invoke("memory:modules");
  },

  readMemory: (address, type) => {
    return ipcRenderer.invoke("memory:read", { address, type });
  },

  writeMemory: (address, type, value) => {
    return ipcRenderer.invoke("memory:write", { address, type, value });
  },

  resolvePointer: (payload) => {
    return ipcRenderer.invoke("memory:pointer", payload);
  },

  onEngineMessage: (callback) => {
    const listener = (_event, message) => callback(message);

    ipcRenderer.on("engine:message", listener);

    return () => {
      ipcRenderer.removeListener("engine:message", listener);
    };
  },

  onEngineError: (callback) => {
    const listener = (_event, error) => callback(error);

    ipcRenderer.on("engine:error", listener);

    return () => {
      ipcRenderer.removeListener("engine:error", listener);
    };
  },

  onEngineClosed: (callback) => {
    const listener = (_event, result) => callback(result);

    ipcRenderer.on("engine:closed", listener);

    return () => {
      ipcRenderer.removeListener("engine:closed", listener);
    };
  },
});
