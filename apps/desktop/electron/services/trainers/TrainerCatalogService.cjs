const fs = require("node:fs/promises");
const path = require("node:path");

const SUPPORTED_SCHEMA_VERSION = 1;
const FEATURE_TYPES = new Set(["toggle", "value", "hotkey"]);
const PLATFORMS = ["windows", "linux"];

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value) {
  return (
    Array.isArray(value) &&
    value.length <= 100 &&
    value.every((item) => isNonEmptyString(item) && item.length <= 200)
  );
}

function validateManifest(manifest, directory) {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return "Manifest must be a JSON object";
  }

  if (manifest.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    return `Unsupported schemaVersion (expected ${SUPPORTED_SCHEMA_VERSION})`;
  }

  if (!isNonEmptyString(manifest.id)) {
    return "Missing id";
  }

  if (manifest.id !== directory) {
    return `Manifest id "${manifest.id}" does not match directory "${directory}"`;
  }

  if (!isNonEmptyString(manifest.name)) {
    return "Missing name";
  }

  if (manifest.version !== undefined && !isNonEmptyString(manifest.version)) {
    return "Invalid version";
  }

  if (manifest.author !== undefined && !isNonEmptyString(manifest.author)) {
    return "Invalid author";
  }

  if (
    !Array.isArray(manifest.steamAppIds) ||
    manifest.steamAppIds.length === 0 ||
    !manifest.steamAppIds.every(
      (appId) => typeof appId === "string" && /^\d+$/.test(appId)
    )
  ) {
    return "steamAppIds must be a non-empty array of numeric strings";
  }

  if (
    !manifest.executables ||
    typeof manifest.executables !== "object" ||
    Array.isArray(manifest.executables)
  ) {
    return "Missing executables object";
  }

  for (const platform of PLATFORMS) {
    const executables = manifest.executables[platform];

    if (executables !== undefined && !isStringArray(executables)) {
      return `executables.${platform} must be an array of strings`;
    }
  }

  if (!Array.isArray(manifest.features)) {
    return "features must be an array";
  }

  if (manifest.features.length > 100) {
    return "Too many features";
  }

  const featureIds = new Set();

  for (const feature of manifest.features) {
    if (!feature || typeof feature !== "object" || Array.isArray(feature)) {
      return "Invalid feature entry";
    }

    if (!isNonEmptyString(feature.id)) {
      return "Feature is missing id";
    }

    if (featureIds.has(feature.id)) {
      return `Duplicate feature id "${feature.id}"`;
    }

    featureIds.add(feature.id);

    if (!isNonEmptyString(feature.name)) {
      return `Feature "${feature.id}" is missing name`;
    }

    if (
      feature.description !== undefined &&
      typeof feature.description !== "string"
    ) {
      return `Feature "${feature.id}" has invalid description`;
    }

    if (
      feature.type !== undefined &&
      !FEATURE_TYPES.has(feature.type)
    ) {
      return `Feature "${feature.id}" has invalid type`;
    }

    if (feature.actions !== undefined && !Array.isArray(feature.actions)) {
      return `Feature "${feature.id}" has invalid actions`;
    }
  }

  return null;
}

class TrainerCatalogService {
  constructor(trainersDirectory) {
    this.trainersDirectory = trainersDirectory;
  }

  async list() {
    const trainers = [];
    const errors = [];

    let entries;

    try {
      entries = await fs.readdir(this.trainersDirectory, {
        withFileTypes: true,
      });
    } catch (error) {
      if (error.code === "ENOENT") {
        return {
          trainers,
          errors: [
            {
              directory: this.trainersDirectory,
              message: "Trainers directory not found",
            },
          ],
        };
      }

      throw error;
    }

    const directories = entries
      .filter((entry) => entry.isDirectory())
      .sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of directories) {
      const manifestPath = path.join(
        this.trainersDirectory,
        entry.name,
        "trainer.json"
      );

      try {
        const raw = await fs.readFile(manifestPath, "utf8");
        const manifest = JSON.parse(raw);
        const validationError = validateManifest(manifest, entry.name);

        if (validationError) {
          errors.push({ directory: entry.name, message: validationError });
          continue;
        }

        trainers.push(manifest);
      } catch (error) {
        errors.push({
          directory: entry.name,
          message:
            error.code === "ENOENT"
              ? "Missing trainer.json"
              : error instanceof SyntaxError
                ? "Invalid JSON"
                : error.message,
        });
      }
    }

    return { trainers, errors };
  }
}

module.exports = TrainerCatalogService;
