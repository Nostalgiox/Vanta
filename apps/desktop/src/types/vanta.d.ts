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
  attached?: { pid: number; name: string; path?: string } | null;
  processes?: ProcessInfo[];
}

interface EngineError {
  message: string;
  raw?: string;
}

interface TrainerExecutables {
  windows?: string[];
  linux?: string[];
}

interface TrainerFeature {
  id: string;
  name: string;
  description?: string;
  type?: "toggle" | "value" | "hotkey";
  actions?: unknown[];
}

interface TrainerManifest {
  schemaVersion: number;
  id: string;
  name: string;
  version?: string;
  author?: string;
  steamAppIds: string[];
  executables: TrainerExecutables;
  features: TrainerFeature[];
}

interface TrainerCatalogError {
  directory: string;
  message: string;
}

interface TrainerCatalogResult {
  trainers: TrainerManifest[];
  errors: TrainerCatalogError[];
}

interface ProcessInfo {
  pid: number;
  name: string;
  path: string;
}

type MemoryValueType =
  | "int32"
  | "uint32"
  | "int64"
  | "uint64"
  | "float"
  | "double";

interface MemoryModuleInfo {
  name: string;
  path: string;
  base: string;
  size: number;
}

interface MemoryModulesResult {
  pointerSize: number;
  modules: MemoryModuleInfo[];
}

interface MemoryReadResult {
  address: string;
  type: MemoryValueType;
  value: number | string;
}

interface MemoryWriteResult {
  address: string;
  type: MemoryValueType;
}

interface PointerResult {
  address: string;
}

interface PointerRequest {
  module?: string;
  base?: string;
  offsets: number[];
  pointerSize?: 4 | 8;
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

  listTrainers: () => Promise<TrainerCatalogResult>;

  listProcesses: () => Promise<ProcessInfo[]>;

  attachProcess: (pid: number) => Promise<ProcessInfo>;

  detachProcess: () => Promise<{ status: string }>;

  listMemoryModules: () => Promise<MemoryModulesResult>;

  readMemory: (
    address: string,
    type: MemoryValueType
  ) => Promise<MemoryReadResult>;

  writeMemory: (
    address: string,
    type: MemoryValueType,
    value: number | string
  ) => Promise<MemoryWriteResult>;

  resolvePointer: (payload: PointerRequest) => Promise<PointerResult>;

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
