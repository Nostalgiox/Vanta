import { useState } from "react";
import {
  ArrowLeft,
  Gamepad2,
  Cpu,
  HardDrive,
  ShieldCheck,
  Zap,
  Play,
} from "lucide-react";

export interface Game {
  id: number;
  name: string;
  category: string;
  status: string;
  image: string;
  steamAppId: number;
  description: string;
  features: string[];
}

interface GameDetailsProps {
  game: Game;
  onBack: () => void;
}

export function GameDetails({ game, onBack }: GameDetailsProps) {
  const [enabledFeatures, setEnabledFeatures] = useState<string[]>([]);

  function toggleFeature(feature: string) {
    setEnabledFeatures((current) =>
      current.includes(feature)
        ? current.filter((item) => item !== feature)
        : [...current, feature],
    );
  }

  return (
    <section>
      <button
        onClick={onBack}
        className="mb-6 flex items-center gap-2 text-sm text-[#92979B] transition-colors hover:text-white"
      >
        <ArrowLeft size={17} />
        Back to library
      </button>

      <div className="relative mb-8 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#17191A]">
        <div className="absolute inset-0">
          <img
            src={game.image}
            alt=""
            className="h-full w-full object-cover opacity-20 blur-sm"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#101112] via-[#101112]/90 to-[#101112]/40" />
        </div>

        <div className="relative flex flex-col gap-6 p-8 md:flex-row md:items-center">
          <img
            src={game.image}
            alt={`${game.name} cover`}
            className="w-full max-w-xs rounded-xl border border-white/10 shadow-2xl md:w-64"
          />

          <div className="flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#B5F34D]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#B5F34D]">
                {game.status}
              </span>

              <span className="rounded-md bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#92979B]">
                Steam
              </span>
            </div>

            <h1 className="text-3xl font-bold text-white md:text-4xl">
              {game.name}
            </h1>

            <p className="mt-2 text-sm text-[#92979B]">{game.category}</p>

            <p className="mt-5 max-w-xl text-sm leading-6 text-[#B3B8B5]">
              {game.description}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                disabled
                title="Game launching will be implemented later"
                className="flex cursor-not-allowed items-center gap-2 rounded-lg bg-white/[0.06] px-5 py-3 text-sm font-semibold text-[#666D68]"
              >
                <Play size={16} />
                Launch game
              </button>

              <button
                onClick={() =>
                  window.open(
                    `https://store.steampowered.com/app/${game.steamAppId}/`,
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
                className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-white/[0.06]"
              >
                <Gamepad2 size={16} />
                Steam Store
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <InfoCard
          icon={ShieldCheck}
          label="Trainer status"
          value="Available"
          description="Trainer profile exists"
        />

        <InfoCard
          icon={HardDrive}
          label="Installation"
          value="Not detected"
          description="Steam detection pending"
        />

        <InfoCard
          icon={Cpu}
          label="Engine"
          value="Initialized"
          description="Native engine connected later"
        />
      </div>

      <div className="rounded-xl border border-white/[0.06] bg-[#17191A]">
        <div className="flex items-center justify-between border-b border-white/[0.06] p-5">
          <div>
            <h2 className="font-semibold text-white">Trainer features</h2>
            <p className="mt-1 text-xs text-[#92979B]">
              Select the features you want to enable.
            </p>
          </div>

          <span className="rounded-md bg-[#B5F34D]/10 px-3 py-1.5 text-xs font-medium text-[#B5F34D]">
            {enabledFeatures.length} / {game.features.length} enabled
          </span>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {game.features.map((feature) => {
            const isEnabled = enabledFeatures.includes(feature);

            return (
              <div
                key={feature}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.04]">
                    <Zap size={17} className="text-[#B5F34D]" />
                  </div>

                  <span className="text-sm font-medium text-white">
                    {feature}
                  </span>
                </div>

                <button
                  role="switch"
                  aria-checked={isEnabled}
                  onClick={() => toggleFeature(feature)}
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    isEnabled ? "bg-[#B5F34D]" : "bg-[#353A37]"
                  }`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full transition-all ${
                      isEnabled
                        ? "left-6 bg-[#101112]"
                        : "left-1 bg-[#92979B]"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="border-t border-white/[0.06] px-5 py-4">
          <p className="text-xs text-[#666D68]">
            Demo mode — feature selection does not modify the game.
          </p>
        </div>
      </div>
    </section>
  );
}

interface InfoCardProps {
  icon: typeof Cpu;
  label: string;
  value: string;
  description: string;
}

function InfoCard({
  icon: Icon,
  label,
  value,
  description,
}: InfoCardProps) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#17191A] p-5">
      <div className="flex items-center gap-2 text-[#92979B]">
        <Icon size={16} />
        <span className="text-xs">{label}</span>
      </div>

      <p className="mt-3 text-lg font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs text-[#666D68]">{description}</p>
    </div>
  );
}