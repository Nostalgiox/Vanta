import { create } from "zustand";

import { getIpcErrorMessage } from "../lib/ipcError";

export type EngineStatus = "stopped" | "starting" | "running" | "error";

export type ProcessesStatus = "idle" | "loading" | "ready" | "error";

export interface AttachedProcess {
  pid: number;
  name: string;
  path: string;
}

interface EngineState {
  status: EngineStatus;
  platform: string;
  version: string;
  error: string | null;

  processes: ProcessInfo[];
  processesStatus: ProcessesStatus;
  processesError: string | null;

  attachedProcess: AttachedProcess | null;
  attachingPid: number | null;
  processError: string | null;

  init: () => void;
  startEngine: () => Promise<boolean>;
  stopEngine: () => Promise<boolean>;
  loadProcesses: () => Promise<void>;
  attach: (pid: number) => Promise<boolean>;
  detach: () => Promise<boolean>;
  syncAttached: () => Promise<void>;
}

let unsubscribeEngine: (() => void) | null = null;
let processesRequest: Promise<void> | null = null;

function normalizeAttached(
  attached: { pid: number; name: string; path?: string } | null | undefined,
): AttachedProcess | null {
  if (!attached) {
    return null;
  }

  return {
    pid: attached.pid,
    name: attached.name,
    path: attached.path ?? "",
  };
}

export const useEngineStore = create<EngineState>((set, get) => ({
  status: "stopped",
  platform: "—",
  version: "—",
  error: null,

  processes: [],
  processesStatus: "idle",
  processesError: null,

  attachedProcess: null,
  attachingPid: null,
  processError: null,

  init: () => {
    if (
      unsubscribeEngine ||
      typeof window === "undefined" ||
      !window.vanta
    ) {
      return;
    }

    const unsubscribeMessage = window.vanta.onEngineMessage((message) => {
      if (message.event === "engine_ready") {
        set({
          status: "running",
          platform: message.platform ?? "unknown",
          version: message.version ?? "unknown",
          error: null,
        });

        void get().syncAttached();
      }
    });

    const unsubscribeError = window.vanta.onEngineError((engineError) => {
      set({
        status: "error",
        error: engineError.message,
      });
    });

    const unsubscribeClosed = window.vanta.onEngineClosed(() => {
      set({
        status: "stopped",
        processes: [],
        processesStatus: "idle",
        processesError: null,
        attachedProcess: null,
        attachingPid: null,
        processError: null,
      });
    });

    unsubscribeEngine = () => {
      unsubscribeMessage();
      unsubscribeError();
      unsubscribeClosed();
    };
  },

  startEngine: async () => {
    if (get().status === "running" || get().status === "starting") {
      return true;
    }

    set({ status: "starting", error: null });

    try {
      const result = await window.vanta.startEngine();

      if (result.status === "already_running") {
        set({ status: "running" });
      }

      return true;
    } catch (error) {
      set({
        status: "error",
        error: getIpcErrorMessage(error, "Failed to start the engine."),
      });

      return false;
    }
  },

  stopEngine: async () => {
    try {
      await window.vanta.stopEngine();

      set({
        status: "stopped",
        attachedProcess: null,
        attachingPid: null,
      });

      return true;
    } catch (error) {
      set({
        error: getIpcErrorMessage(error, "Failed to stop the engine."),
      });

      return false;
    }
  },

  loadProcesses: async () => {
    if (processesRequest) {
      return processesRequest;
    }

    if (get().processes.length === 0) {
      set({ processesStatus: "loading" });
    }

    processesRequest = (async () => {
      try {
        const list = await window.vanta.listProcesses();

        set({
          processes: list,
          processesStatus: "ready",
          processesError: null,
        });
      } catch (error) {
        set({
          processesStatus: "error",
          processesError: getIpcErrorMessage(
            error,
            "Failed to list processes.",
          ),
        });
      } finally {
        processesRequest = null;
      }
    })();

    return processesRequest ?? Promise.resolve();
  },

  attach: async (pid) => {
    set({ attachingPid: pid, processError: null });

    try {
      const process = await window.vanta.attachProcess(pid);

      set({
        attachedProcess: normalizeAttached(process),
        processError: null,
      });

      return true;
    } catch (error) {
      set({
        processError: getIpcErrorMessage(
          error,
          "Failed to attach to the process.",
        ),
      });

      return false;
    } finally {
      set({ attachingPid: null });
    }
  },

  detach: async () => {
    set({ processError: null });

    try {
      await window.vanta.detachProcess();

      set({ attachedProcess: null });

      return true;
    } catch (error) {
      set({
        processError: getIpcErrorMessage(
          error,
          "Failed to detach from the process.",
        ),
      });

      return false;
    }
  },

  syncAttached: async () => {
    try {
      const message = await window.vanta.sendEngineCommand("info");

      if (message.status !== "ok") {
        return;
      }

      set({ attachedProcess: normalizeAttached(message.attached) });
    } catch {
      // Silnik może nie być jeszcze gotowy — stan odświeży kolejne
      // zdarzenie engine_ready.
    }
  },
}));
