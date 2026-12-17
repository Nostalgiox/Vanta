import { useEffect } from "react";

import { useEngineStore } from "../stores/useEngineStore";

const DEFAULT_INTERVAL_MS = 3000;

/**
 * Loads the process list once and then refreshes it periodically while the
 * engine is running and the document is visible.
 */
export function useProcessPolling(intervalMs = DEFAULT_INTERVAL_MS) {
  const status = useEngineStore((state) => state.status);
  const loadProcesses = useEngineStore((state) => state.loadProcesses);

  useEffect(() => {
    let cancelled = false;

    void loadProcesses();

    if (status !== "running") {
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setInterval(() => {
      if (cancelled || document.hidden) {
        return;
      }

      void loadProcesses();
    }, intervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [status, loadProcesses, intervalMs]);
}
