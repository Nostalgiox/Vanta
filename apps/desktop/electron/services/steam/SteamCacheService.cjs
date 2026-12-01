const fs = require("node:fs/promises");
const path = require("node:path");

class SteamCacheService {
  constructor(cacheDirectory, ttlMs = 24 * 60 * 60 * 1000) {
    this.cacheDirectory = cacheDirectory;
    this.ttlMs = ttlMs;
  }

  async initialize() {
    await fs.mkdir(this.cacheDirectory, { recursive: true });
  }

  getCachePath(appId) {
    if (!/^\d+$/.test(String(appId))) {
      throw new Error("Invalid Steam App ID");
    }

    return path.join(this.cacheDirectory, `${appId}.json`);
  }

  async get(appId) {
    const cachePath = this.getCachePath(appId);

    try {
      const content = await fs.readFile(cachePath, "utf8");
      const entry = JSON.parse(content);

      if (
        !entry.cachedAt ||
        !entry.data ||
        Date.now() - entry.cachedAt > this.ttlMs
      ) {
        return null;
      }

      return entry.data;
    } catch (error) {
      if (error.code === "ENOENT") {
        return null;
      }

      if (error instanceof SyntaxError) {
        return null;
      }

      throw error;
    }
  }

  async set(appId, data) {
    const cachePath = this.getCachePath(appId);
    const temporaryPath = `${cachePath}.tmp`;

    await this.initialize();

    const entry = {
      cachedAt: Date.now(),
      data,
    };

    await fs.writeFile(
      temporaryPath,
      JSON.stringify(entry, null, 2),
      "utf8"
    );

    await fs.rename(temporaryPath, cachePath);
  }

  async remove(appId) {
    const cachePath = this.getCachePath(appId);

    try {
      await fs.unlink(cachePath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  async clear() {
    await this.initialize();

    const files = await fs.readdir(this.cacheDirectory);

    await Promise.all(
      files
        .filter((file) => file.endsWith(".json"))
        .map((file) =>
          fs.unlink(path.join(this.cacheDirectory, file))
        )
    );
  }
}

module.exports = SteamCacheService;
