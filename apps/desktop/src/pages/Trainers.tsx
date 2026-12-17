import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CircleDashed,
  Gamepad2,
  Link as LinkIcon,
  RefreshCw,
  Sparkles,
  Unlink,
  Zap,
} from "lucide-react";
import { useProcessPolling } from "../hooks/useProcessPolling";
import { matchTrainerProcess } from "../lib/trainerProcesses";
import { useEngineStore } from "../stores/useEngineStore";
import { useSteamStore } from "../stores/useSteamStore";

interface MatchedTrainer {
  trainer: TrainerManifest;
  installedApp: ClassifiedSteamApp | null;
  runningProcess: ProcessInfo | null;
}

const featureTypeLabels: Record<string, string> = {
  toggle: "TOGGLE",
  value: "VALUE",
  hotkey: "HOTKEY",
};

async function fetchTrainerCatalog(): Promise<TrainerCatalogResult> {
  if (!window.vanta?.listTrainers) {
    throw new Error("VANTA API is not available.");
  }

  return window.vanta.listTrainers();
}

export function Trainers() {
  const [trainers, setTrainers] = useState<TrainerManifest[]>([]);
  const [manifestErrors, setManifestErrors] = useState<TrainerCatalogError[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const steamResult = useSteamStore((state) => state.result);
  const steamStatus = useSteamStore((state) => state.status);
  const scanSteam = useSteamStore((state) => state.scan);

  const processes = useEngineStore((state) => state.processes);
  const attachedProcess = useEngineStore((state) => state.attachedProcess);
  const attachingPid = useEngineStore((state) => state.attachingPid);
  const processError = useEngineStore((state) => state.processError);
  const attachToProcess = useEngineStore((state) => state.attach);
  const detachFromProcess = useEngineStore((state) => state.detach);
  const loadProcesses = useEngineStore((state) => state.loadProcesses);

  useProcessPolling();

  const loadTrainers = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchTrainerCatalog();

      setTrainers(result.trainers);
      setManifestErrors(result.errors ?? []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load trainer definitions.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialTrainers() {
      try {
        const result = await fetchTrainerCatalog();

        if (cancelled) return;

        setTrainers(result.trainers);
        setManifestErrors(result.errors ?? []);
      } catch (loadError) {
        if (cancelled) return;

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load trainer definitions.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInitialTrainers();

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAll = () => {
    void loadTrainers();
    void scanSteam();
    void loadProcesses();
  };

  const installedGamesById = useMemo(() => {
    const map = new Map<string, ClassifiedSteamApp>();

    for (const game of steamResult?.games ?? []) {
      map.set(String(game.appId), game);
    }

    return map;
  }, [steamResult]);

  const entries = useMemo<MatchedTrainer[]>(() => {
    return trainers
      .map((trainer) => {
        const installedApp =
          trainer.steamAppIds
            .map((appId) => installedGamesById.get(appId))
            .find((app): app is ClassifiedSteamApp => Boolean(app)) ?? null;

        return {
          trainer,
          installedApp,
          runningProcess: matchTrainerProcess(trainer, processes),
        };
      })
      .sort((left, right) => {
        const runningDifference =
          Number(Boolean(right.runningProcess)) -
          Number(Boolean(left.runningProcess));

        if (runningDifference !== 0) {
          return runningDifference;
        }

        const installedDifference =
          Number(Boolean(right.installedApp)) -
          Number(Boolean(left.installedApp));

        if (installedDifference !== 0) {
          return installedDifference;
        }

        return left.trainer.name.localeCompare(right.trainer.name);
      });
  }, [trainers, installedGamesById, processes]);

  const selectedEntry =
    entries.find((entry) => entry.trainer.id === selectedId) ?? null;

  const scanningLibrary = steamStatus === "loading";

  if (selectedEntry) {
    const { trainer, installedApp, runningProcess } = selectedEntry;
    const image = installedApp?.store?.headerImage;
    const isAttached = runningProcess
      ? attachedProcess?.pid === runningProcess.pid
      : false;
    const isAttaching = runningProcess
      ? attachingPid === runningProcess.pid
      : false;

    return (
      <section>
        <button
          onClick={() => setSelectedId(null)}
          className="mb-6 flex items-center gap-2 text-sm text-[#92979B] transition-colors hover:text-white"
        >
          <ArrowLeft size={17} />
          Back to trainers
        </button>

        <div className="relative mb-8 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#17191A]">
          <div className="absolute inset-0">
            {image ? (
              <img
                src={image}
                alt=""
                className="h-full w-full object-cover opacity-20 blur-sm"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-r from-[#B5F34D]/10 to-transparent" />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#101112] via-[#101112]/90 to-[#101112]/40" />
          </div>

          <div className="relative flex flex-col gap-6 p-8 md:flex-row md:items-center">
            {image ? (
              <img
                src={image}
                alt={`${trainer.name} cover`}
                className="w-full max-w-xs rounded-xl border border-white/10 shadow-2xl md:w-64"
              />
            ) : (
              <div className="flex h-32 w-full max-w-xs items-center justify-center rounded-xl border border-white/10 bg-[#1D2020] md:w-64">
                <Gamepad2 size={48} className="text-[#B5F34D]" />
              </div>
            )}

            <div className="flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                    installedApp
                      ? "bg-[#B5F34D]/15 text-[#B5F34D]"
                      : "bg-white/[0.06] text-[#92979B]"
                  }`}
                >
                  {installedApp ? (
                    <CheckCircle2 size={12} />
                  ) : (
                    <CircleDashed size={12} />
                  )}
                  {installedApp ? "Installed" : "Not installed"}
                </span>

                <span className="rounded-md bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#92979B]">
                  Trainer
                </span>

                {trainer.version && (
                  <span className="rounded-md bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#92979B]">
                    v{trainer.version}
                  </span>
                )}
              </div>

              <h1 className="text-3xl font-bold text-white md:text-4xl">
                {trainer.name}
              </h1>

              <p className="mt-2 text-sm text-[#92979B]">
                Steam App ID: {trainer.steamAppIds.join(", ")}
                {trainer.author ? ` · by ${trainer.author}` : ""}
              </p>

              <p className="mt-5 max-w-xl text-sm leading-6 text-[#B3B8B5]">
                Trainer definition loaded from{" "}
                <span className="font-mono text-xs text-[#92979B]">
                  trainers/{trainer.id}/trainer.json
                </span>
                . Game memory manipulation is not implemented yet.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                {runningProcess ? (
                  <>
                    <span className="inline-flex items-center gap-2 rounded-lg border border-[#B5F34D]/25 bg-[#B5F34D]/10 px-3 py-2 text-xs text-[#B5F34D]">
                      <Activity size={14} />
                      Running: {runningProcess.name} (PID{" "}
                      {runningProcess.pid})
                    </span>

                    {isAttached ? (
                      <button
                        onClick={() => void detachFromProcess()}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#B5F34D]/30 px-3 py-2 text-xs text-[#B5F34D] transition-colors hover:bg-[#B5F34D]/10"
                      >
                        <Unlink size={14} />
                        Detach
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          void attachToProcess(runningProcess.pid)
                        }
                        disabled={attachingPid !== null}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#B5F34D] px-3 py-2 text-xs font-semibold text-[#101112] transition-colors hover:bg-[#c5ff5c] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isAttaching ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          <LinkIcon size={14} />
                        )}
                        {isAttaching ? "Attaching..." : "Attach to game"}
                      </button>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] px-3 py-2 text-xs text-[#92979B]">
                    <CircleDashed size={14} />
                    Launch the game to attach
                  </span>
                )}
              </div>

              {processError && (
                <p className="mt-3 flex items-start gap-2 text-xs text-red-400">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span className="break-words">{processError}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-white/[0.06] bg-[#17191A] p-5">
            <div className="flex items-center gap-2 text-[#92979B]">
              <Sparkles size={16} />
              <span className="text-xs">Features</span>
            </div>
            <p className="mt-3 text-lg font-semibold text-white">
              {trainer.features.length}
            </p>
            <p className="mt-1 text-xs text-[#666D68]">
              Defined in manifest
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#17191A] p-5">
            <div className="flex items-center gap-2 text-[#92979B]">
              <CircleDashed size={16} />
              <span className="text-xs">Execution</span>
            </div>
            <p className="mt-3 text-lg font-semibold text-white">
              Not available
            </p>
            <p className="mt-1 text-xs text-[#666D68]">
              Memory operations come later
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#17191A] p-5">
            <div className="flex items-center gap-2 text-[#92979B]">
              <Gamepad2 size={16} />
              <span className="text-xs">Executables</span>
            </div>
            <p className="mt-3 break-all font-mono text-sm font-medium text-white">
              {[...(trainer.executables.windows ?? []), ...(trainer.executables.linux ?? [])]
                .filter((value, index, array) => array.indexOf(value) === index)
                .join(", ") || "—"}
            </p>
            <p className="mt-1 text-xs text-[#666D68]">
              Used to detect a running game
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#17191A]">
          <div className="flex items-center justify-between border-b border-white/[0.06] p-5">
            <div>
              <h2 className="font-semibold text-white">Trainer features</h2>
              <p className="mt-1 text-xs text-[#92979B]">
                Feature definitions from the manifest.
              </p>
            </div>

            <span className="rounded-md bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-[#92979B]">
              {trainer.features.length} defined
            </span>
          </div>

          {trainer.features.length > 0 ? (
            <div className="divide-y divide-white/[0.05]">
              {trainer.features.map((feature) => (
                <div
                  key={feature.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.04]">
                      <Zap size={17} className="text-[#B5F34D]" />
                    </div>

                    <div>
                      <p className="text-sm font-medium text-white">
                        {feature.name}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[#92979B]">
                        {feature.description || "No description provided."}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-md bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#92979B]">
                      {feature.type
                        ? featureTypeLabels[feature.type] ?? feature.type
                        : "FEATURE"}
                    </span>

                    <span className="rounded-md bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-[#666D68]">
                      {feature.id}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-8 text-center">
              <Zap className="mx-auto mb-3 text-[#666D68]" size={24} />
              <p className="text-sm text-[#92979B]">
                No features defined for this trainer.
              </p>
            </div>
          )}

          <div className="border-t border-white/[0.06] px-5 py-4">
            <p className="text-xs text-[#666D68]">
              Catalog only — trainer features cannot be enabled yet.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B5F34D]">
            Trainer catalog
          </p>

          <h1 className="text-3xl font-semibold text-white">Trainers</h1>

          <p className="mt-2 text-sm text-[#92979B]">
            Supported games and their available trainer definitions.
          </p>
        </div>

        <button
          onClick={refreshAll}
          disabled={loading || scanningLibrary}
          className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-4 py-2.5 text-sm text-white transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading || scanningLibrary ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.05] p-4">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-400" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-red-400">
              Failed to load trainers
            </p>
            <p className="mt-1 break-words text-xs text-[#92979B]">{error}</p>
          </div>
          <button
            onClick={() => void loadTrainers()}
            className="shrink-0 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-white transition-colors hover:bg-white/[0.06]"
          >
            Try again
          </button>
        </div>
      )}

      {manifestErrors.length > 0 && (
        <div className="mb-6 rounded-xl border border-yellow-500/20 bg-yellow-500/[0.05] p-4">
          <div className="flex items-start gap-3">
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0 text-yellow-400"
            />
            <div>
              <p className="text-sm font-medium text-yellow-300">
                Some trainer manifests could not be loaded
              </p>
              <ul className="mt-2 space-y-1 text-xs text-[#92979B]">
                {manifestErrors.map((manifestError) => (
                  <li key={`${manifestError.directory}-${manifestError.message}`}>
                    <span className="font-mono text-[#B3B8B5]">
                      {manifestError.directory}
                    </span>
                    : {manifestError.message}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {steamStatus === "error" && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-yellow-500/20 bg-yellow-500/[0.05] p-4">
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0 text-yellow-400"
          />
          <p className="text-xs text-[#92979B]">
            Steam library scan failed, so installation status may be
            incomplete. Use Refresh to try again.
          </p>
        </div>
      )}

      {processError && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.05] p-4">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-400" />
          <p className="break-words text-xs text-[#92979B]">{processError}</p>
        </div>
      )}

      {loading && trainers.length === 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-[#17191A] py-16 text-center">
          <RefreshCw
            className="mx-auto mb-4 animate-spin text-[#B5F34D]"
            size={28}
          />
          <p className="text-sm text-[#92979B]">
            Loading trainer definitions...
          </p>
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-[#17191A] py-16 text-center">
          <Sparkles className="mx-auto mb-3 text-[#666D68]" size={32} />
          <p className="text-sm text-[#92979B]">
            No trainer definitions found.
          </p>
          <p className="mt-1 text-xs text-[#666D68]">
            Add manifests under trainers/&lt;id&gt;/trainer.json.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {entries.map(({ trainer, installedApp, runningProcess }) => {
            const isAttached = runningProcess
              ? attachedProcess?.pid === runningProcess.pid
              : false;

            return (
              <article
              key={trainer.id}
              className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#17191A] transition-colors hover:border-white/[0.14]"
            >
              <div className="relative aspect-[460/215] overflow-hidden bg-[#202323]">
                {installedApp?.store?.headerImage ? (
                  <img
                    src={installedApp.store.headerImage}
                    alt={`${trainer.name} cover`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#252A27] to-[#17191A]">
                    <Gamepad2 size={44} className="text-[#B5F34D]/70" />
                  </div>
                )}

                <span
                  className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                    installedApp
                      ? "bg-[#B5F34D]/15 text-[#B5F34D]"
                      : "bg-[#101112]/80 text-[#92979B]"
                  }`}
                >
                  {installedApp ? (
                    <CheckCircle2 size={12} />
                  ) : (
                    <CircleDashed size={12} />
                  )}
                  {installedApp ? "Installed" : "Not installed"}
                </span>

                {runningProcess && (
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-[#101112]/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#B5F34D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B5F34D]" />
                    Running
                  </span>
                )}
              </div>

              <div className="p-4">
                <h2 className="font-semibold text-white">{trainer.name}</h2>

                <p className="mt-1 text-xs text-[#92979B]">
                  Steam App ID: {trainer.steamAppIds.join(", ")}
                </p>

                <div className="mt-3 flex items-center gap-2 text-xs text-[#666D68]">
                  <Sparkles size={14} className="text-[#B5F34D]" />
                  {trainer.features.length}{" "}
                  {trainer.features.length === 1 ? "feature" : "features"}
                  {trainer.version ? ` · v${trainer.version}` : ""}
                </div>

                {runningProcess && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-[#B5F34D]">
                    <Activity size={14} />
                    {runningProcess.name} · PID {runningProcess.pid}
                  </div>
                )}

                <div className="mt-5 flex items-center gap-2">
                  <button
                    onClick={() => setSelectedId(trainer.id)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#B5F34D] px-4 py-2.5 text-sm font-semibold text-[#101112] transition-colors hover:bg-[#c5ff5c]"
                  >
                    <Zap size={16} />
                    View features
                  </button>

                  <button
                    onClick={() => {
                      if (!runningProcess) {
                        return;
                      }

                      if (isAttached) {
                        void detachFromProcess();
                      } else {
                        void attachToProcess(runningProcess.pid);
                      }
                    }}
                    disabled={!runningProcess || attachingPid !== null}
                    title={
                      runningProcess
                        ? isAttached
                          ? `Detach from ${runningProcess.name}`
                          : `Attach to ${runningProcess.name} (PID ${runningProcess.pid})`
                        : "Launch the game first"
                    }
                    aria-label={isAttached ? "Detach" : "Attach"}
                    className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      isAttached
                        ? "border-[#B5F34D]/30 bg-[#B5F34D]/10 text-[#B5F34D] hover:bg-[#B5F34D]/15"
                        : "border-[#3A3E3D] text-white hover:bg-[#292D2C]"
                    }`}
                  >
                    {attachingPid === runningProcess?.pid ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : isAttached ? (
                      <Unlink size={16} />
                    ) : (
                      <LinkIcon size={16} />
                    )}
                  </button>
                </div>
              </div>
            </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
