import { create } from "zustand";

export type SteamScanStatus = "idle" | "loading" | "success" | "error";

interface SteamState {
  status: SteamScanStatus;
  result: SteamScanResult | null;
  error: string | null;
  lastScan: number | null;
  scan: () => Promise<void>;
}

export const useSteamStore = create<SteamState>((set, get) => ({
  status: "idle",
  result: null,
  error: null,
  lastScan: null,

  scan: async () => {
    if (get().status === "loading") {
      return;
    }

    set({ status: "loading", error: null });

    try {
      if (!window.vanta?.scanSteam) {
        throw new Error("VANTA API is not available.");
      }

      const result = await window.vanta.scanSteam();

      if (result.status !== "ok") {
        throw new Error(result.message || "Steam scan failed.");
      }

      set({
        status: "success",
        result,
        error: null,
        lastScan: Date.now(),
      });
    } catch (scanError) {
      set({
        status: "error",
        error:
          scanError instanceof Error
            ? scanError.message
            : "An unexpected error occurred while scanning Steam.",
      });
    }
  },
}));
