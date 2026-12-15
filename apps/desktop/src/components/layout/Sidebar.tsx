
import {
  LayoutDashboard,
  Gamepad2,
  Cpu,
  Settings,
  Zap,
  Activity,
} from "lucide-react";
import { useEngineStore, type EngineStatus } from "../../stores/useEngineStore";

const engineStatusDisplay: Record<
  EngineStatus,
  { dot: string; text: string; label: string }
> = {
  stopped: {
    dot: "bg-[#92979B]",
    text: "text-[#92979B]",
    label: "Runtime stopped",
  },
  starting: {
    dot: "bg-yellow-400",
    text: "text-yellow-400",
    label: "Runtime starting...",
  },
  running: {
    dot: "bg-[#B5F34D]",
    text: "text-[#92979B]",
    label: "Runtime available",
  },
  error: {
    dot: "bg-red-400",
    text: "text-red-400",
    label: "Runtime error",
  },
};

export type Page =
  | "Dashboard"
  | "Game Library"
  | "Trainers"
  | "Engine Diagnostics"
  | "Settings";

interface SidebarProps {
  activePage: Page;
  onNavigate: (page: Page) => void;
}

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Game Library", icon: Gamepad2 },
  { label: "Trainers", icon: Cpu },
  { label: "Engine Diagnostics", icon: Activity },
] as const;

export function Sidebar({ activePage, onNavigate }: SidebarProps) {
  const engineStatus = useEngineStore((state) => state.status);
  const engineDisplay = engineStatusDisplay[engineStatus];

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-white/[0.06] bg-[#131515] px-5 py-6">
      <div className="mb-12 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B5F34D]">
          <Zap className="h-5 w-5 text-[#101112]" />
        </div>

        <span className="text-xl font-bold tracking-[0.2em] text-white">
          VANTA
        </span>
      </div>

      <p className="mb-4 px-3 text-[10px] font-semibold tracking-[0.2em] text-[#666D68]">
        WORKSPACE
      </p>

      <nav className="space-y-1">
        {navigation.map(({ label, icon: Icon }) => {
          const isActive = activePage === label;

          return (
            <button
              key={label}
              onClick={() => onNavigate(label)}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm transition-colors ${
                isActive
                  ? "bg-[#B5F34D]/10 text-[#B5F34D]"
                  : "text-[#92979B] hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon size={18} />
              {label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto">
        <button
          onClick={() => onNavigate("Settings")}
          aria-current={activePage === "Settings" ? "page" : undefined}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm transition-colors ${
            activePage === "Settings"
              ? "bg-[#B5F34D]/10 text-[#B5F34D]"
              : "text-[#92979B] hover:bg-white/[0.04] hover:text-white"
          }`}
        >
          <Settings size={18} />
          Settings
        </button>

        <div className="mt-5 border-t border-white/[0.06] pt-5">
          <p className="text-[10px] tracking-wider text-[#666D68]">
            VANTA ENGINE
          </p>

          <div className="mt-3 flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${engineDisplay.dot}`} />
            <span className={`text-xs ${engineDisplay.text}`}>
              {engineDisplay.label}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
