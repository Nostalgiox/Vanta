import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Gamepad2,
  Play,
  RefreshCw,
  Send,
  Square,
} from "lucide-react";

type EngineStatus = "stopped" | "starting" | "running" | "error";

interface SteamApp {
  appId: string;
  name: string;
  installDirectory: string;
  libraryPath: string;
  installPath: string;
}

interface EngineMessage {
  event?: string;
  status?: string;
  message?: string;
  platform?: string;
  version?: string;
  apps?: SteamApp[];
}

export default function EngineDiagnostics() {
  const [status, setStatus] = useState<EngineStatus>("stopped");
  const [platform, setPlatform] = useState("—");
  const [version, setVersion] = useState("—");
  const [apps, setApps] = useState<SteamApp[]>([]);
  const [lastMessage, setLastMessage] = useState("Brak komunikatów");
  const [error, setError] = useState("");
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    const unsubscribeMessage = window.vanta.onEngineMessage(
      (message: EngineMessage) => {
        setLastMessage(JSON.stringify(message, null, 2));

        if (message.event === "engine_ready") {
          setStatus("running");
          setPlatform(message.platform ?? "unknown");
          setVersion(message.version ?? "unknown");
          setError("");
        }

        if (message.status === "ok" && message.message === "pong") {
          setLastMessage("Połączenie z silnikiem działa — pong");
        }

        if (message.apps) {
          setApps(message.apps);
          setIsScanning(false);
        }

        if (message.status === "error") {
          setError(message.message ?? "Nieznany błąd silnika");
          setIsScanning(false);
        }
      }
    );

    const unsubscribeError = window.vanta.onEngineError((engineError) => {
      setError(engineError.message);
      setStatus("error");
      setIsScanning(false);
    });

    const unsubscribeClosed = window.vanta.onEngineClosed(() => {
      setStatus("stopped");
      setIsScanning(false);
    });

    return () => {
      unsubscribeMessage();
      unsubscribeError();
      unsubscribeClosed();
    };
  }, []);

  const startEngine = async () => {
    setError("");
    setStatus("starting");
    setLastMessage("Uruchamianie silnika...");

    try {
      const result = await window.vanta.startEngine();

      if (result.status === "already_running") {
        setStatus("running");
        setLastMessage("Silnik jest już uruchomiony");
      }
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error ? err.message : "Nie udało się uruchomić silnika"
      );
    }
  };

  const sendCommand = async (command: "ping" | "info" | "scan") => {
    setError("");

    if (command === "scan") {
      setIsScanning(true);
    }

    try {
      await window.vanta.sendEngineCommand(command);
    } catch (err) {
      setIsScanning(false);
      setError(
        err instanceof Error ? err.message : "Nie udało się wysłać polecenia"
      );
    }
  };

  const stopEngine = async () => {
    try {
      await window.vanta.stopEngine();
      setStatus("stopped");
      setIsScanning(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Nie udało się zatrzymać silnika"
      );
    }
  };

  const statusColor = {
    stopped: "text-zinc-400",
    starting: "text-yellow-400",
    running: "text-lime-400",
    error: "text-red-400",
  }[status];

  const statusLabel = {
    stopped: "Zatrzymany",
    starting: "Uruchamianie...",
    running: "Działa",
    error: "Błąd",
  }[status];

  return (
    <section className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-[#B5F34D]" />
          <h2 className="text-xl font-semibold text-white">
            Engine Diagnostics
          </h2>
        </div>
        <p className="mt-1 text-sm text-[#92979B]">
          Diagnostyka połączenia z natywnym silnikiem VANTA.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#2A2D2C] bg-[#1D2020] p-4">
          <div className="flex items-center gap-2 text-sm text-[#92979B]">
            <Activity size={16} />
            Status silnika
          </div>
          <div className={`mt-3 flex items-center gap-2 font-semibold ${statusColor}`}>
            {status === "running" ? (
              <CheckCircle2 size={18} />
            ) : status === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <Activity size={18} />
            )}
            {statusLabel}
          </div>
        </div>

        <div className="rounded-xl border border-[#2A2D2C] bg-[#1D2020] p-4">
          <div className="text-sm text-[#92979B]">Platforma</div>
          <div className="mt-3 font-semibold text-white">{platform}</div>
        </div>

        <div className="rounded-xl border border-[#2A2D2C] bg-[#1D2020] p-4">
          <div className="text-sm text-[#92979B]">Wersja silnika</div>
          <div className="mt-3 font-semibold text-white">{version}</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#2A2D2C] bg-[#1D2020] p-5">
        <h3 className="font-semibold text-white">Sterowanie silnikiem</h3>
        <p className="mt-1 text-sm text-[#92979B]">
          Uruchom silnik i przetestuj komunikację.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={startEngine}
            disabled={status === "starting" || status === "running"}
            className="flex items-center gap-2 rounded-lg bg-[#B5F34D] px-4 py-2 text-sm font-semibold text-[#101112] transition hover:bg-[#c7ff60] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play size={16} />
            Uruchom silnik
          </button>

          <button
            onClick={() => sendCommand("ping")}
            disabled={status !== "running"}
            className="flex items-center gap-2 rounded-lg border border-[#3A3E3D] px-4 py-2 text-sm text-white transition hover:bg-[#292D2C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send size={16} />
            Ping
          </button>

          <button
            onClick={() => sendCommand("info")}
            disabled={status !== "running"}
            className="flex items-center gap-2 rounded-lg border border-[#3A3E3D] px-4 py-2 text-sm text-white transition hover:bg-[#292D2C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Cpu size={16} />
            Info
          </button>

          <button
            onClick={() => sendCommand("scan")}
            disabled={status !== "running" || isScanning}
            className="flex items-center gap-2 rounded-lg border border-[#3A3E3D] px-4 py-2 text-sm text-white transition hover:bg-[#292D2C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw size={16} className={isScanning ? "animate-spin" : ""} />
            {isScanning ? "Skanowanie..." : "Skanuj Steam"}
          </button>

          <button
            onClick={stopEngine}
            disabled={status !== "running"}
            className="flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Square size={16} />
            Zatrzymaj
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#2A2D2C] bg-[#1D2020] p-5">
        <h3 className="font-semibold text-white">Ostatni komunikat</h3>
        <pre className="mt-3 max-h-52 overflow-auto rounded-lg bg-[#101112] p-4 text-xs leading-6 text-lime-300">
          {lastMessage}
        </pre>
      </div>

      <div className="rounded-xl border border-[#2A2D2C] bg-[#1D2020] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-semibold text-white">
              <Gamepad2 size={18} className="text-[#B5F34D]" />
              Wykryte aplikacje Steam
            </h3>
            <p className="mt-1 text-sm text-[#92979B]">
              Wynik zwrócony przez natywny Steam Scanner.
            </p>
          </div>

          <span className="rounded-full bg-[#B5F34D]/10 px-3 py-1 text-sm font-semibold text-[#B5F34D]">
            {apps.length}
          </span>
        </div>

        {apps.length === 0 ? (
          <p className="mt-5 text-sm text-[#92979B]">
            Brak danych. Uruchom silnik i wybierz „Skanuj Steam”.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#2A2D2C]">
            {apps.map((app) => (
              <div
                key={app.appId}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-medium text-white">{app.name}</div>
                  <div className="text-xs text-[#92979B]">
                    App ID: {app.appId}
                  </div>
                </div>

                <div className="max-w-full truncate text-xs text-[#92979B] sm:max-w-[45%]">
                  {app.installPath}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
