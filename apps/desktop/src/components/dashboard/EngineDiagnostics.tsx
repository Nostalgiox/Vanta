import { useEffect, useMemo, useState } from "react";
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
import { useProcessPolling } from "../../hooks/useProcessPolling";
import { getIpcErrorMessage } from "../../lib/ipcError";
import { useEngineStore } from "../../stores/useEngineStore";

export default function EngineDiagnostics() {
  const status = useEngineStore((state) => state.status);
  const platform = useEngineStore((state) => state.platform);
  const version = useEngineStore((state) => state.version);
  const engineError = useEngineStore((state) => state.error);
  const startEngineAction = useEngineStore((state) => state.startEngine);
  const stopEngineAction = useEngineStore((state) => state.stopEngine);

  const processes = useEngineStore((state) => state.processes);
  const processesStatus = useEngineStore((state) => state.processesStatus);
  const processesError = useEngineStore((state) => state.processesError);
  const attachedProcess = useEngineStore((state) => state.attachedProcess);
  const attachingPid = useEngineStore((state) => state.attachingPid);
  const processError = useEngineStore((state) => state.processError);
  const attachToProcess = useEngineStore((state) => state.attach);
  const detachFromProcess = useEngineStore((state) => state.detach);
  const loadProcesses = useEngineStore((state) => state.loadProcesses);

  const [apps, setApps] = useState<SteamApp[]>([]);
  const [lastMessage, setLastMessage] = useState("Brak komunikatów");
  const [error, setError] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [processSearch, setProcessSearch] = useState("");

  const processesLoading = processesStatus === "loading";

  useProcessPolling();

  const filteredProcesses = useMemo(() => {
    const query = processSearch.trim().toLowerCase();

    if (!query) {
      return processes;
    }

    return processes.filter(
      (process) =>
        process.name.toLowerCase().includes(query) ||
        String(process.pid).includes(query) ||
        process.path.toLowerCase().includes(query)
    );
  }, [processes, processSearch]);

  const visibleProcesses = useMemo(
    () => filteredProcesses.slice(0, 200),
    [filteredProcesses]
  );

  useEffect(() => {
    const unsubscribeMessage = window.vanta.onEngineMessage((message) => {
      setLastMessage(JSON.stringify(message, null, 2));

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
    });

    const unsubscribeError = window.vanta.onEngineError((engineError) => {
      setError(engineError.message);
      setIsScanning(false);
    });

    const unsubscribeClosed = window.vanta.onEngineClosed(() => {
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
    setLastMessage("Uruchamianie silnika...");

    const started = await startEngineAction();

    if (started) {
      setLastMessage("Silnik uruchomiony");
      return;
    }

    const message = useEngineStore.getState().error;

    if (message) {
      setError(message);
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
      setError(getIpcErrorMessage(err, "Nie udało się wysłać polecenia"));
    }
  };

  const stopEngine = async () => {
    const stopped = await stopEngineAction();

    if (stopped) {
      setIsScanning(false);
      return;
    }

    const message = useEngineStore.getState().error;

    if (message) {
      setError(message);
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

        {(error || engineError) && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{engineError || error}</span>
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

      <div className="rounded-xl border border-[#2A2D2C] bg-[#1D2020] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-semibold text-white">
              <Activity size={18} className="text-[#B5F34D]" />
              Procesy
            </h3>
            <p className="mt-1 text-sm text-[#92979B]">
              Lista procesów z silnika oraz podpinanie celu (attach / detach).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#B5F34D]/10 px-3 py-1 text-sm font-semibold text-[#B5F34D]">
              {filteredProcesses.length}
            </span>
            <button
              onClick={() => void loadProcesses()}
              disabled={processesLoading}
              className="flex items-center gap-2 rounded-lg border border-[#3A3E3D] px-3 py-1.5 text-xs text-white transition hover:bg-[#292D2C] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshCw
                size={14}
                className={processesLoading ? "animate-spin" : ""}
              />
              Odśwież
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={processSearch}
            onChange={(event) => setProcessSearch(event.target.value)}
            placeholder="Filtruj po nazwie, PID lub ścieżce..."
            className="w-full max-w-md rounded-lg border border-[#2A2D2C] bg-[#101112] px-3 py-2 text-sm text-white outline-none transition-colors placeholder:text-[#666D68] focus:border-[#B5F34D]/50"
          />

          {attachedProcess && (
            <div className="flex items-center gap-2 rounded-lg border border-[#B5F34D]/25 bg-[#B5F34D]/10 px-3 py-2 text-xs text-[#B5F34D]">
              <CheckCircle2 size={14} />
              <span>
                Podpięto: {attachedProcess.name} (PID {attachedProcess.pid})
              </span>
              <button
                onClick={() => void detachFromProcess()}
                className="ml-1 rounded border border-[#B5F34D]/30 px-2 py-0.5 text-[11px] transition hover:bg-[#B5F34D]/15"
              >
                Detach
              </button>
            </div>
          )}
        </div>

        {processesError && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span className="break-words">{processesError}</span>
          </div>
        )}

        {processError && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span className="break-words">{processError}</span>
          </div>
        )}

        {processes.length === 0 ? (
          <p className="mt-5 text-sm text-[#92979B]">
            {processesLoading
              ? "Pobieranie listy procesów..."
              : "Brak danych. Kliknij „Odśwież”, aby pobrać listę procesów."}
          </p>
        ) : visibleProcesses.length === 0 ? (
          <p className="mt-5 text-sm text-[#92979B]">
            Brak procesów pasujących do filtra.
          </p>
        ) : (
          <div className="mt-4 max-h-96 divide-y divide-[#2A2D2C] overflow-auto rounded-lg border border-[#2A2D2C]">
            {visibleProcesses.map((process) => {
              const isAttached = attachedProcess?.pid === process.pid;
              const isAttaching = attachingPid === process.pid;

              return (
                <div
                  key={`${process.pid}-${process.name}`}
                  className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#B5F34D]">
                        {process.pid}
                      </span>
                      <span className="truncate text-sm font-medium text-white">
                        {process.name}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#92979B]">
                      {process.path || "—"}
                    </div>
                  </div>

                  <button
                    onClick={() => void attachToProcess(process.pid)}
                    disabled={attachingPid !== null || isAttached}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isAttached
                        ? "border-[#B5F34D]/30 bg-[#B5F34D]/10 text-[#B5F34D]"
                        : "border-[#3A3E3D] text-white hover:bg-[#292D2C]"
                    }`}
                  >
                    {isAttached
                      ? "Podpięty"
                      : isAttaching
                        ? "Podpinanie..."
                        : "Attach"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {filteredProcesses.length > visibleProcesses.length && (
          <p className="mt-3 text-xs text-[#666D68]">
            Pokazano pierwsze {visibleProcesses.length} z{" "}
            {filteredProcesses.length} procesów. Użyj filtra, aby zawęzić
            wyniki.
          </p>
        )}
      </div>
    </section>
  );
}
