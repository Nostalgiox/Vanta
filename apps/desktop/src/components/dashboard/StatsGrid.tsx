import { Gamepad2, Cpu, Zap, Activity } from "lucide-react";
import { useEngineStore, type EngineStatus } from "../../stores/useEngineStore";
import { useSteamStore } from "../../stores/useSteamStore";

const engineSummary: Record<
  EngineStatus,
  { value: string; description: string }
> = {
  stopped: {
    value: "OFFLINE",
    description: "Engine is not running",
  },
  starting: {
    value: "STARTING",
    description: "Launching native engine",
  },
  running: {
    value: "READY",
    description: "Native engine initialized",
  },
  error: {
    value: "ERROR",
    description: "Native engine reported an error",
  },
};

function formatCount(count: number | undefined) {
  if (count === undefined) {
    return "—";
  }

  return String(count).padStart(2, "0");
}

export function StatsGrid() {
  const result = useSteamStore((state) => state.result);
  const engineStatus = useEngineStore((state) => state.status);
  const engine = engineSummary[engineStatus];

  const stats = [
    {
      label: "INSTALLED GAMES",
      value: formatCount(result?.games.length),
      description: "Games in your Steam library",
      icon: Gamepad2,
    },
    {
      label: "SOFTWARE & TOOLS",
      value: formatCount(result?.software.length),
      description: "Non-game Steam applications",
      icon: Cpu,
    },
    {
      label: "UNCLASSIFIED",
      value: formatCount(result?.unknown.length),
      description: "Apps without classification",
      icon: Activity,
    },
    {
      label: "ENGINE STATUS",
      value: engine.value,
      description: engine.description,
      icon: Zap,
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, value, description, icon: Icon }) => (
        <div
          key={label}
          className="rounded-xl border border-white/[0.06] bg-[#17191A] p-5 transition-colors hover:border-white/[0.12]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-[0.16em] text-[#92979B]">
              {label}
            </span>

            <Icon size={18} className="text-[#B5F34D]" />
          </div>

          <p className="mt-5 text-2xl font-semibold tracking-tight text-white">
            {value}
          </p>

          <p className="mt-1 text-xs text-[#666D68]">
            {description}
          </p>
        </div>
      ))}
    </section>
  );
}
