import type { Page } from "../components/layout/Sidebar";
import { WelcomeSection } from "../components/dashboard/WelcomeSection";
import { StatsGrid } from "../components/dashboard/StatsGrid";
import { EngineStatus } from "../components/dashboard/EngineStatus";
import { RecentGames } from "../components/dashboard/RecentGames";

interface DashboardProps {
  onNavigate: (page: Page) => void;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  return (
    <div className="space-y-8">
      <WelcomeSection
        onExploreLibrary={() => onNavigate("Game Library")}
      />
      <StatsGrid />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.5fr_1fr]">
        <RecentGames
          onViewLibrary={() => onNavigate("Game Library")}
        />
        <EngineStatus />
      </div>
    </div>
  );
}
