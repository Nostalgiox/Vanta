
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Gamepad2,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import { GameDetails, type Game } from "./GameDetails";

// Pobieranie i przygotowanie danych z biblioteki Steam.
async function fetchSteamGames(): Promise<Game[]> {
  const result = await window.vanta.scanSteam();

  if (result.status !== "ok") {
    throw new Error(result.message || "Steam scan failed.");
  }

  return result.games.map((app) => {
    const store = app.store;

    return {
      id: Number(app.appId),
      steamAppId: Number(app.appId),

      name: app.name,

      category:
        store?.genres?.map((genre) => genre.description).join(", ") ||
        "Steam Game",

      status: "Installed",

      image:
        store?.headerImage ||
        `https://cdn.cloudflare.steamstatic.com/steam/apps/${app.appId}/header.jpg`,

      description:
        store?.description ||
        store?.detailedDescription ||
        "No description available.",

      features: [],

      installDirectory: app.installDirectory,
      installPath: app.installPath,
      libraryPath: app.libraryPath,
    };
  });
}

export function GameLibrary() {
  const [search, setSearch] = useState("");
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastScan, setLastScan] = useState<Date | null>(null);

  // Ręczne ponowne skanowanie biblioteki Steam.
  async function scanSteam() {
    setLoading(true);
    setError(null);

    try {
      const steamGames = await fetchSteamGames();

      setGames(steamGames);
      setLastScan(new Date());
    } catch (scanError) {
      setError(
        scanError instanceof Error
          ? scanError.message
          : "An unexpected error occurred while scanning Steam.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Początkowe skanowanie po otwarciu biblioteki.
  useEffect(() => {
    let cancelled = false;

    async function initialScan() {
      try {
        const steamGames = await fetchSteamGames();

        if (cancelled) return;

        setGames(steamGames);
        setLastScan(new Date());
      } catch (scanError) {
        if (cancelled) return;

        setError(
          scanError instanceof Error
            ? scanError.message
            : "An unexpected error occurred while scanning Steam.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void initialScan();

    return () => {
      cancelled = true;
    };
  }, []);

  // Filtrowanie biblioteki według nazwy gry.
  const filteredGames = useMemo(
    () =>
      games.filter((game) =>
        game.name.toLowerCase().includes(search.toLowerCase()),
      ),
    [games, search],
  );

  // Widok szczegółów wybranej gry.
  if (selectedGame) {
    return (
      <GameDetails
        game={selectedGame}
        onBack={() => setSelectedGame(null)}
      />
    );
  }

  return (
    <section>
      {/* Nagłówek */}
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B5F34D]">
          Your collection
        </p>

        <h1 className="text-3xl font-semibold text-white">
          Game Library
        </h1>

        <p className="mt-2 text-sm text-[#92979B]">
          Your installed Steam games.
        </p>
      </div>

      {/* Wyszukiwarka i przycisk skanowania */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full max-w-md">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#666D68]"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search games..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#17191A] py-3 pl-11 pr-4 text-sm text-white outline-none transition-colors placeholder:text-[#666D68] focus:border-[#B5F34D]/50"
          />
        </div>

        <div className="flex items-center gap-4">
          <span className="shrink-0 text-sm text-[#92979B]">
            {filteredGames.length} games
          </span>

          <button
            onClick={() => void scanSteam()}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-4 py-2.5 text-sm text-white transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />

            Rescan
          </button>
        </div>
      </div>

      {/* Informacja o ostatnim skanowaniu */}
      {lastScan && (
        <p className="mb-4 text-xs text-[#666D68]">
          Last scan: {lastScan.toLocaleTimeString()}
        </p>
      )}

      {/* Komunikat błędu */}
      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.05] p-4">
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0 text-red-400"
          />

          <div>
            <p className="text-sm font-medium text-red-400">
              Steam scan failed
            </p>

            <p className="mt-1 text-xs text-[#92979B]">
              {error}
            </p>
          </div>
        </div>
      )}

      {/* Ładowanie biblioteki */}
      {loading && games.length === 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-[#17191A] py-16 text-center">
          <RefreshCw
            className="mx-auto mb-4 animate-spin text-[#B5F34D]"
            size={28}
          />

          <p className="text-sm text-[#92979B]">
            Scanning your Steam library...
          </p>
        </div>
      ) : filteredGames.length > 0 ? (
        /* Lista gier */
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredGames.map((game) => (
            <article
              key={game.steamAppId}
              className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#17191A] transition-colors hover:border-white/[0.14]"
            >
              <div className="relative aspect-[460/215] overflow-hidden bg-[#202323]">
                <img
                  src={game.image}
                  alt={`${game.name} cover`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />

                <span className="absolute right-3 top-3 rounded-md bg-[#B5F34D]/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#B5F34D]">
                  Installed
                </span>
              </div>

              <div className="p-4">
                <h2 className="font-semibold text-white">
                  {game.name}
                </h2>

                <p className="mt-1 text-xs text-[#92979B]">
                  {game.category}
                </p>

                <button
                  onClick={() => setSelectedGame(game)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#B5F34D] px-4 py-2.5 text-sm font-semibold text-[#101112] transition-colors hover:bg-[#c5ff5c]"
                >
                  <Gamepad2 size={16} />
                  View game
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* Pusta biblioteka */
        <div className="rounded-xl border border-white/[0.06] bg-[#17191A] py-16 text-center">
          <Gamepad2
            className="mx-auto mb-3 text-[#666D68]"
            size={32}
          />

          <p className="text-sm text-[#92979B]">
            {loading
              ? "Scanning Steam library..."
              : search
                ? "No games found."
                : "No installed Steam games found."}
          </p>
        </div>
      )}
    </section>
  );
}
