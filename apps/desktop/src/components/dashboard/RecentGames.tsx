import { useMemo } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Gamepad2,
  RefreshCw,
} from "lucide-react";
import { useSteamStore } from "../../stores/useSteamStore";

interface RecentGamesProps {
  onViewLibrary: () => void;
}

const MAX_RECENT_GAMES = 5;

export function RecentGames({ onViewLibrary }: RecentGamesProps) {
  const status = useSteamStore((state) => state.status);
  const result = useSteamStore((state) => state.result);
  const error = useSteamStore((state) => state.error);
  const lastScan = useSteamStore((state) => state.lastScan);
  const scan = useSteamStore((state) => state.scan);

  const loading = status === "loading";

  const games = useMemo(() => {
    if (!result) {
      return [];
    }

    return [...result.games]
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, MAX_RECENT_GAMES);
  }, [result]);

  const subtitle = lastScan
    ? `Last scan: ${new Date(lastScan).toLocaleTimeString()}`
    : "Installed Steam games";

  return (
    <section className="rounded-xl border border-white/[0.06] bg-[#17191A]">
      <div className="flex items-center justify-between border-b border-white/[0.06] p-5">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Your games
          </h2>
          <p className="mt-1 text-xs text-[#666D68]">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => void scan()}
            disabled={loading}
            title="Rescan Steam library"
            aria-label="Rescan Steam library"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] text-[#92979B] transition-colors hover:bg-white/[0.04] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={loading ? "animate-spin" : ""}
            />
          </button>

          <button
            onClick={onViewLibrary}
            className="flex items-center gap-2 text-xs text-[#B5F34D] hover:text-white"
          >
            View library
            <ArrowUpRight size={14} />
          </button>
        </div>
      </div>

      {loading && !result ? (
        <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
          <RefreshCw
            size={22}
            className="mb-3 animate-spin text-[#B5F34D]"
          />
          <p className="text-sm text-[#92979B]">
            Scanning your Steam library...
          </p>
        </div>
      ) : status === "error" && error ? (
        <div className="px-5 py-8">
          <div className="flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/[0.05] p-4">
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0 text-red-400"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-red-400">
                Steam scan failed
              </p>
              <p className="mt-1 break-words text-xs text-[#92979B]">
                {error}
              </p>
            </div>
          </div>

          <button
            onClick={() => void scan()}
            disabled={loading}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.08] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      ) : games.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
          <Gamepad2 size={28} className="mb-3 text-[#666D68]" />
          <p className="text-sm text-[#92979B]">
            No installed Steam games found.
          </p>
          <p className="mt-1 text-xs text-[#666D68]">
            Make sure your Steam library is available and rescan.
          </p>
          <button
            onClick={() => void scan()}
            disabled={loading}
            className="mt-4 flex items-center gap-2 rounded-lg border border-white/[0.08] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={14} />
            Rescan
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.04]">
          {games.map((game) => {
            const genres =
              game.store?.genres
                ?.map((genre) => genre.description)
                .slice(0, 2)
                .join(", ") || "Steam game";

            return (
              <div
                key={game.appId}
                className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.02]"
              >
                {game.store?.headerImage ? (
                  <img
                    src={game.store.headerImage}
                    alt=""
                    loading="lazy"
                    className="h-11 w-20 shrink-0 rounded-lg border border-white/[0.06] object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#252A27]">
                    <Gamepad2 size={20} className="text-[#B5F34D]" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">
                    {game.name}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#666D68]">
                    {genres}
                  </p>
                </div>

                <span className="text-[9px] font-semibold tracking-wider text-[#B5F34D]">
                  INSTALLED
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
