export {};

declare global {

type EngineCommand = "ping" | "info" | "scan" | "exit";

interface SteamApp {
  appId: string;
  name: string;
  installDirectory: string;
  libraryPath: string;
  installPath: string;
}

interface SteamMetadata {
  available: boolean;
  type: string;
  categoryIds: number[];
  genres: string[];
}

interface SteamStoreDetails {
  appId: string;
  available: boolean;
  name?: string;
  type?: string;
  description?: string;
  detailedDescription?: string;
  headerImage?: string;
  capsuleImage?: string;
  developers?: string[];
  publishers?: string[];
  releaseDate?: string;
  categories?: {
    id: number;
    description: string;
  }[];
  genres?: {
    id: number;
    description: string;
  }[];
  metadata: SteamMetadata;
  source?: string;
  error?: string;
}

interface ClassifiedSteamApp extends SteamApp {
  classification: "Game" | "Software" | "Unknown";
  store: SteamStoreDetails | null;
  metadata: SteamMetadata;
  classificationError: string | null;
}

interface SteamScanResult {
  status: "ok" | "error";
  message?: string;
  total?: number;
  games: ClassifiedSteamApp[];
  software: ClassifiedSteamApp[];
  unknown: ClassifiedSteamApp[];
  apps: ClassifiedSteamApp[];
}

interface EngineMessage {
  id?: string | null;
  event?: string;
  status?: string;
  message?: string;
  classification?: string;
  platform?: string;
  version?: string;
  apps?: SteamApp[];
}

interface EngineError {
  message: string;
  raw?: string;
}

interface VantaAPI {
  isElectron: boolean;

  getPlatform: () => string;
  getVersion: () => string;

  startEngine: () => Promise<{ status: string }>;

  sendEngineCommand: (
    command: EngineCommand
  ) => Promise<EngineMessage>;

  stopEngine: () => Promise<{ status: string }>;

  scanSteam: () => Promise<SteamScanResult>;

  openExternal: (url: string) => Promise<{ status: string }>;

  onEngineMessage: (
    callback: (message: EngineMessage) => void
  ) => () => void;

  onEngineError: (
    callback: (error: EngineError) => void
  ) => () => void;

  onEngineClosed: (
    callback: (result: { code: number | null }) => void
  ) => () => void;
}

  interface Window {
    vanta: VantaAPI;
  }
}
