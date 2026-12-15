import { useEffect, useState } from "react";

import { Sidebar, type Page } from "./Sidebar";
import { Topbar } from "./Topbar";

import { Dashboard } from "../../pages/Dashboard";
import { GameLibrary } from "../../pages/GameLibrary";
import EngineDiagnostics from "../dashboard/EngineDiagnostics";
import { useEngineStore } from "../../stores/useEngineStore";
import { useSteamStore } from "../../stores/useSteamStore";

export function AppLayout() {
  const [activePage, setActivePage] = useState<Page>("Dashboard");

  useEffect(() => {
    useEngineStore.getState().init();

    const { status, scan } = useSteamStore.getState();

    if (status === "idle") {
      void scan();
    }
  }, []);

  return (
    <div className="flex min-h-screen bg-[#101112]">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <main className="min-w-0 flex-1">
        <Topbar activePage={activePage} />

        <div className="mx-auto max-w-[1600px] p-8">
          {activePage === "Dashboard" && (
            <Dashboard onNavigate={setActivePage} />
          )}

          {activePage === "Game Library" && <GameLibrary />}

          {activePage === "Trainers" && (
            <div>
              <h1 className="text-3xl font-semibold text-white">
                Trainers
              </h1>

              <p className="mt-2 text-sm text-[#92979B]">
                Your installed game trainers will appear here.
              </p>
            </div>
          )}

          {activePage === "Engine Diagnostics" && (
            <EngineDiagnostics />
          )}

          {activePage === "Settings" && (
            <div>
              <h1 className="text-3xl font-semibold text-white">
                Settings
              </h1>

              <p className="mt-2 text-sm text-[#92979B]">
                VANTA application settings will appear here.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
