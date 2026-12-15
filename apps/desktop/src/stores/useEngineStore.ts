import { create } from "zustand";

export type EngineStatus = "stopped" | "starting" | "running" | "error";

interface EngineState {
  status: EngineStatus;
  platform: string;
  version: string;
  error: string | null;
  init: () => void;
}

let unsubscribeEngine: (() => void) | null = null;

export const useEngineStore = create<EngineState>((set) => ({
  status: "stopped",
  platform: "—",
  version: "—",
  error: null,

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
      }
    });

    const unsubscribeError = window.vanta.onEngineError((engineError) => {
      set({
        status: "error",
        error: engineError.message,
      });
    });

    const unsubscribeClosed = window.vanta.onEngineClosed(() => {
      set({ status: "stopped" });
    });

    unsubscribeEngine = () => {
      unsubscribeMessage();
      unsubscribeError();
      unsubscribeClosed();
    };
  },
}));
