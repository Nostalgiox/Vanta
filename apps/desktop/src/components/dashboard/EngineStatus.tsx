import { Activity, Terminal, CheckCircle2 } from "lucide-react";
import { useEngineStore, type EngineStatus as EngineState } from "../../stores/useEngineStore";

const statusDisplay: Record<
  EngineState,
  { label: string; dot: string; badge: string; text: string }
> = {
  stopped: {
    label: "OFFLINE",
    dot: "bg-[#92979B]",
    badge: "border-white/10 bg-white/[0.04]",
    text: "text-[#92979B]",
  },
  starting: {
    label: "STARTING",
    dot: "bg-yellow-400",
    badge: "border-yellow-400/20 bg-yellow-400/10",
    text: "text-yellow-400",
  },
  running: {
    label: "READY",
    dot: "bg-[#B5F34D]",
    badge: "border-[#B5F34D]/20 bg-[#B5F34D]/10",
    text: "text-[#B5F34D]",
  },
  error: {
    label: "ERROR",
    dot: "bg-red-400",
    badge: "border-red-500/20 bg-red-500/10",
    text: "text-red-400",
  },
};

function formatPlatform(platform: string) {
  if (platform === "linux") {
    return "Linux";
  }

  if (platform === "windows") {
    return "Windows";
  }

  if (platform === "—") {
    return "Not detected";
  }

  return platform;
}

export function EngineStatus() {
  const status = useEngineStore((state) => state.status);
  const platform = useEngineStore((state) => state.platform);
  const version = useEngineStore((state) => state.version);
  const error = useEngineStore((state) => state.error);

  const display = statusDisplay[status];

  return (
    <section className="rounded-xl border border-white/[0.06] bg-[#17191A] p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.18em] text-[#92979B]">
            NATIVE ENGINE
          </p>

          <h2 className="mt-2 text-lg font-semibold text-white">
            Engine overview
          </h2>
        </div>

        <div
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${display.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${display.dot}`} />
          <span className={`text-[10px] font-semibold ${display.text}`}>
            {display.label}
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-white/[0.04] p-3">
            <Activity size={18} className="text-[#B5F34D]" />
          </div>

          <div>
            <p className="text-xs text-[#666D68]">Runtime</p>
            <p className="text-sm font-medium text-white">C++20</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-white/[0.04] p-3">
            <Terminal size={18} className="text-[#B5F34D]" />
          </div>

          <div>
            <p className="text-xs text-[#666D68]">Protocol</p>
            <p className="text-sm font-medium text-white">STDIN / STDOUT</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-white/[0.04] p-3">
            <CheckCircle2 size={18} className="text-[#B5F34D]" />
          </div>

          <div>
            <p className="text-xs text-[#666D68]">Platform</p>
            <p className="text-sm font-medium text-white">
              {formatPlatform(platform)}
            </p>
            {version !== "—" && (
              <p className="text-[10px] text-[#666D68]">v{version}</p>
            )}
          </div>
        </div>
      </div>

      {status === "error" && error && (
        <p className="mt-5 break-words rounded-lg border border-red-500/20 bg-red-500/[0.05] px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {status === "stopped" && (
        <p className="mt-5 text-xs text-[#666D68]">
          The engine starts automatically when you scan your Steam library.
        </p>
      )}
    </section>
  );
}
