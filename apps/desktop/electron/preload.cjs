const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("vanta", {
  isElectron: true,

  getPlatform: () => {
    return process.platform;
  },

  getVersion: () => {
    return "0.1.0";
  },
});
