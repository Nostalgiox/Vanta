class SteamStoreService {
  constructor(cacheService) {
    this.cacheService = cacheService;
    this.baseUrl = "https://store.steampowered.com/api/appdetails/";
    this.countryCode = "pl";
    this.language = "polish";
  }

  async getAppDetails(appId, options = {}) {
    const normalizedAppId = String(appId);

    if (!/^\d+$/.test(normalizedAppId)) {
      throw new Error("Invalid Steam App ID");
    }

    const forceRefresh = options.forceRefresh === true;

    if (!forceRefresh) {
      const cachedData = await this.cacheService.get(normalizedAppId);

      if (cachedData) {
        return {
          ...cachedData,
          source: "cache",
        };
      }
    }

    const url = new URL(this.baseUrl);

    url.search = new URLSearchParams({
      appids: normalizedAppId,
      cc: this.countryCode,
      l: this.language,
    }).toString();

    let response;

    try {
      response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "VANTA/0.1.0",
        },
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      if (error.name === "TimeoutError") {
        throw new Error("Steam Store API request timed out");
      }

      throw new Error(`Steam Store API request failed: ${error.message}`);
    }

    if (!response.ok) {
      throw new Error(
        `Steam Store API returned HTTP ${response.status}`
      );
    }

    let responseData;

    try {
      responseData = await response.json();
    } catch {
      throw new Error("Steam Store API returned invalid JSON");
    }

    const appResult = responseData[normalizedAppId];

    if (!appResult || appResult.success !== true || !appResult.data) {
      return {
        appId: normalizedAppId,
        available: false,
        source: "steam",
        metadata: {
          available: false,
          type: "",
          categoryIds: [],
          genres: [],
        },
      };
    }

    const data = appResult.data;

    const result = {
      appId: normalizedAppId,
      available: true,

      name: data.name ?? "",
      type: data.type ?? "",

      description: data.short_description ?? "",
      detailedDescription: data.detailed_description ?? "",

      headerImage: data.header_image ?? "",
      capsuleImage: data.capsule_image ?? "",

      developers: data.developers ?? [],
      publishers: data.publishers ?? [],

      releaseDate: data.release_date?.date ?? "",

      categories: (data.categories ?? []).map((category) => ({
        id: Number(category.id),
        description: category.description ?? "",
      })),

      genres: (data.genres ?? []).map((genre) => ({
        id: Number(genre.id),
        description: genre.description ?? "",
      })),

      metadata: {
        available: true,
        type: data.type ?? "",

        categoryIds: (data.categories ?? [])
          .map((category) => Number(category.id))
          .filter(Number.isInteger),

        genres: (data.genres ?? [])
          .map((genre) => genre.description)
          .filter((genre) => typeof genre === "string"),
      },
    };

    await this.cacheService.set(normalizedAppId, result);

    return {
      ...result,
      source: "steam",
    };
  }

  async getMultipleAppDetails(appIds, options = {}) {
    const uniqueAppIds = [...new Set(appIds.map(String))];

    const results = [];

    // Ograniczamy liczbę równoległych zapytań.
    const batchSize = 3;

    for (let i = 0; i < uniqueAppIds.length; i += batchSize) {
      const batch = uniqueAppIds.slice(i, i + batchSize);

      const batchResults = await Promise.all(
        batch.map(async (appId) => {
          try {
            return await this.getAppDetails(appId, options);
          } catch (error) {
            return {
              appId,
              available: false,
              source: "error",
              error: error.message,
              metadata: {
                available: false,
                type: "",
                categoryIds: [],
                genres: [],
              },
            };
          }
        })
      );

      results.push(...batchResults);
    }

    return results;
  }
}

module.exports = SteamStoreService;
