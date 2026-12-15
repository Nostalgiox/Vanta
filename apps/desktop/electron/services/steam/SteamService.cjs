class SteamService {
  constructor(storeService, engineRequest) {
    this.storeService = storeService;
    this.engineRequest = engineRequest;
  }

  async scanAndClassify() {
    // 1. Skanujemy zainstalowane aplikacje Steam.
    const scanResult = await this.engineRequest({ command: "scan" });

    if (scanResult.status !== "ok") {
      throw new Error(
        scanResult.message === "steam_not_found"
          ? "Steam installation was not found."
          : scanResult.message || "Steam scan failed."
      );
    }

    if (!Array.isArray(scanResult.apps)) {
      throw new Error("Steam scanner returned an invalid response");
    }

    const installedApps = scanResult.apps;

    if (installedApps.length === 0) {
      return {
        status: "ok",
        total: 0,
        games: [],
        software: [],
        unknown: [],
        apps: [],
      };
    }

    // 2. Pobieramy metadane ze Steam Store API.
    // SteamStoreService samodzielnie obsługuje cache.
    const details = await this.storeService.getMultipleAppDetails(
      installedApps.map((app) => app.appId)
    );

    const detailsByAppId = new Map(
      details.map((item) => [String(item.appId), item])
    );

    const classifiedApps = [];

    // 3. Klasyfikujemy aplikacje w silniku C++.
    // Robimy to sekwencyjnie, aby odpowiedzi silnika nie pomieszały się.
    for (const app of installedApps) {
      const appDetails = detailsByAppId.get(String(app.appId));

      const metadata = appDetails?.metadata ?? {
        available: false,
        type: "",
        categoryIds: [],
        genres: [],
      };

      const request = {
        command: "classify",
        available: metadata.available === true,
        type: typeof metadata.type === "string" ? metadata.type : "",
        categoryIds: metadata.categoryIds
          .map(Number)
          .filter((id) => Number.isInteger(id)),
        genres: metadata.genres.filter(
          (genre) => typeof genre === "string"
        ),
      };

      let classification = "Unknown";
      let classificationError = null;

      try {
        const result = await this.engineRequest(request);

        if (result.status === "ok") {
          classification = result.classification ?? "Unknown";
        } else {
          classificationError = result.message ?? "Classification failed";
        }
      } catch (error) {
        classificationError = error.message;
      }

      classifiedApps.push({
        ...app,
        classification,
        store: appDetails ?? null,
        metadata,
        classificationError,
      });
    }

    // 4. Rozdzielamy wyniki według klasyfikacji.
    const games = classifiedApps.filter(
      (app) => app.classification === "Game"
    );

    const software = classifiedApps.filter(
      (app) => app.classification === "Software"
    );

    const unknown = classifiedApps.filter(
      (app) => app.classification === "Unknown"
    );

    return {
      status: "ok",
      total: classifiedApps.length,
      games,
      software,
      unknown,
      apps: classifiedApps,
    };
  }
}

module.exports = SteamService;
