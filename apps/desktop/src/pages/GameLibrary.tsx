import { useState } from "react";
import { Search, Gamepad2 } from "lucide-react";
import { GameDetails, type Game } from "./GameDetails";

const games: Game[] = [
  {
    id: 1,
    name: "Remnant II",
    category: "Action RPG",
    status: "Supported",
    steamAppId: 1282100,
    image:
      "https://cdn.cloudflare.steamstatic.com/steam/apps/1282100/header.jpg",
    description:
      "Fight dangerous creatures and explore mysterious worlds in this action RPG. VANTA trainer support is planned for single-player gameplay.",
    features: [
      "Infinite Health",
      "Infinite Stamina",
      "Infinite Ammo",
      "No Reload",
      "XP Multiplier",
      "Infinite Scrap",
    ],
  },
  {
    id: 2,
    name: "Elden Ring",
    category: "Action RPG",
    status: "Supported",
    steamAppId: 1245620,
    image:
      "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/header.jpg",
    description:
      "Explore the Lands Between in this open-world action RPG. This entry is currently a demonstration of the VANTA interface.",
    features: [
      "Infinite Health",
      "Infinite FP",
      "Infinite Stamina",
      "Rune Multiplier",
      "No Equipment Weight",
    ],
  },
  {
    id: 3,
    name: "Cyberpunk 2077",
    category: "Open World RPG",
    status: "Supported",
    steamAppId: 1091500,
    image:
      "https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/header.jpg",
    description:
      "Explore Night City in this open-world RPG. This entry is currently a demonstration of the VANTA interface.",
    features: [
      "Infinite Health",
      "Infinite Stamina",
      "Unlimited Money",
      "Infinite Ammo",
    ],
  },
  {
    id: 4,
    name: "Geometry Dash",
    category: "Platformer",
    status: "Coming soon",
    steamAppId: 322170,
    image:
      "https://cdn.cloudflare.steamstatic.com/steam/apps/322170/header.jpg",
    description:
      "A rhythm-based platform game featuring challenging levels and fast-paced gameplay.",
    features: [],
  },
];

export function GameLibrary() {
  const [search, setSearch] = useState("");
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);

  const filteredGames = games.filter((game) =>
    game.name.toLowerCase().includes(search.toLowerCase()),
  );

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
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B5F34D]">
          Your collection
        </p>

        <h1 className="text-3xl font-semibold text-white">Game Library</h1>

        <p className="mt-2 text-sm text-[#92979B]">
          Browse games and discover available trainers.
        </p>
      </div>

      <div className="mb-6 flex items-center justify-between gap-4">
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

        <span className="shrink-0 text-sm text-[#92979B]">
          {filteredGames.length} games
        </span>
      </div>

      {filteredGames.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredGames.map((game) => (
            <article
              key={game.id}
              className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#17191A] transition-colors hover:border-white/[0.14]"
            >
              <div className="relative aspect-[460/215] overflow-hidden bg-[#202323]">
                <img
                  src={game.image}
                  alt={`${game.name} cover`}
                  className="h-full w-full object-cover"
                />

                <span
                  className={`absolute right-3 top-3 rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                    game.status === "Supported"
                      ? "bg-[#B5F34D]/15 text-[#B5F34D]"
                      : "bg-white/10 text-[#92979B]"
                  }`}
                >
                  {game.status}
                </span>
              </div>

              <div className="p-4">
                <h2 className="font-semibold text-white">{game.name}</h2>

                <p className="mt-1 text-xs text-[#92979B]">
                  {game.category}
                </p>

                <button
                  onClick={() => setSelectedGame(game)}
                  disabled={game.status !== "Supported"}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#B5F34D] px-4 py-2.5 text-sm font-semibold text-[#101112] transition-colors hover:bg-[#c5ff5c] disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-[#666D68]"
                >
                  <Gamepad2 size={16} />
                  {game.status === "Supported"
                    ? "View game"
                    : "Coming soon"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/[0.06] bg-[#17191A] py-16 text-center">
          <Gamepad2 className="mx-auto mb-3 text-[#666D68]" size={32} />
          <p className="text-sm text-[#92979B]">No games found.</p>
        </div>
      )}
    </section>
  );
}