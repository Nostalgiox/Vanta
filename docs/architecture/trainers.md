# VANTA Trainers Architecture

This document describes the trainer catalog skeleton: how trainer definitions
are stored, validated, matched to installed Steam games, and how the desktop
app connects to the native process layer.

> **Scope:** single-player / offline use only. VANTA is not intended to
> interfere with multiplayer games, anti-cheat systems, or other players.
> This stage implements catalog data, process listing, and explicit
> attach/detach. It does **not** read or write game memory.

## Components

```text
trainers/<id>/trainer.json
          │
          ▼
TrainerCatalogService (Electron main process)
          │  IPC: trainers:list
          ▼
Trainers page (React renderer) ◄── Steam library store (installed games)
          │
          │  IPC: processes:list / processes:attach / processes:detach
          ▼
Electron main process ── JSON lines ──► C++ engine (ProcessManager)
```

- **Manifests** live in `trainers/<id>/trainer.json` in the repository and
  are shipped in packaged builds under `resources/trainers/`.
- **TrainerCatalogService** reads and validates manifests without executing
  them. Invalid manifests are reported per directory and do not block valid
  ones.
- **Renderer** shows the catalog, matches `steamAppIds` against the scanned
  Steam library, and displays features. It does not execute any trainer yet.
- **Engine** owns platform-specific process access. Electron main validates
  every request and relays it to the engine.

## Trainer manifest

Location: `trainers/<id>/trainer.json`. `<id>` must match the `id` field.

```json
{
  "schemaVersion": 1,
  "id": "elden-ring",
  "name": "Elden Ring",
  "version": "0.1.0",
  "author": "VANTA",
  "steamAppIds": ["1245620"],
  "executables": {
    "windows": ["eldenring.exe"],
    "linux": ["eldenring.exe"]
  },
  "features": [
    {
      "id": "infinite-hp",
      "name": "Infinite HP",
      "description": "Keeps player health at maximum.",
      "type": "toggle",
      "actions": []
    }
  ]
}
```

### Field reference

| Field | Required | Description |
| --- | --- | --- |
| `schemaVersion` | yes | Must be `1` |
| `id` | yes | Lowercase identifier; must equal the directory name |
| `name` | yes | Display name of the game |
| `version` | no | Trainer definition version |
| `author` | no | Author of the trainer definition |
| `steamAppIds` | yes | Non-empty array of numeric Steam App ID strings |
| `executables` | yes | Object with optional `windows` and `linux` arrays of process/executable names |
| `features` | yes | Array of feature definitions (may be empty) |
| `features[].id` | yes | Unique within the manifest |
| `features[].name` | yes | Display name |
| `features[].description` | no | Short description shown in the UI |
| `features[].type` | no | `toggle`, `value`, or `hotkey` |
| `features[].actions` | no | Array reserved for future memory operations |

### Planned action schema (not implemented)

`actions` is accepted as an array so manifests can be extended later without a
schema bump, but the current engine does not execute or validate individual
actions. The planned shape is:

```json
{
  "type": "write",
  "module": "eldenring.exe",
  "offsets": ["0x1A2B3C", "0x10"],
  "valueType": "int32",
  "value": 100
}
```

Future work will define module resolution, pointer chains, value types, and
freeze/toggle semantics in a dedicated revision of this document.

## Installed game matching

The Trainers page reuses the Steam scan result already loaded by the
dashboard (`useSteamStore`). A trainer is marked **Installed** when any of its
`steamAppIds` matches an application classified as `Game` in the scanned Steam
library. Matching is currently done in the renderer; no manifest is sent to
the engine yet.

## Process layer

The engine exposes `processes`, `attach`, and `detach` (see
`docs/architecture/engine-protocol.md`). `Engine Diagnostics` includes a
process panel for listing processes, filtering them, and attaching/detaching
so the bridge can be tested end-to-end.

### Windows

- Process list: `CreateToolhelp32Snapshot` + `Process32FirstW/NextW`.
- Executable path: `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` +
  `QueryFullProcessImageNameW`.
- Attach: `OpenProcess` with `PROCESS_VM_READ | PROCESS_VM_WRITE |
  PROCESS_VM_OPERATION | PROCESS_QUERY_LIMITED_INFORMATION`, handle stored until
  detach/exit.

### Linux

- Process list: iterate `/proc/<pid>`, read `/proc/<pid>/comm`, resolve
  `/proc/<pid>/exe` when permitted.
- Attach: validate `/proc/<pid>` and remember the target PID.
- Future memory access: `/proc/<pid>/mem` for reads/writes and `ptrace` for
  attach/detach semantics; permission requirements will be documented when the
  memory layer is added.

### Other platforms

Process commands return `unsupported_platform`.

## Security and safety boundaries

- Attaching is always an explicit user action; the engine never attaches
  automatically.
- The renderer can only call the dedicated IPC methods; PIDs are validated in
  Electron main and again in the engine.
- Process names in manifests are only metadata for future matching; they do
  not grant or trigger access by themselves.
- Trainer execution will remain scoped to single-player/offline games and will
  not include anti-cheat bypass functionality.

## Next steps

1. Memory operations in the engine: module base resolution, pointer chain
   resolution, typed reads/writes, freeze tasks.
2. Manifest action validation and an `enable feature` / `disable feature`
   protocol flow.
3. Matching running processes to trainer `executables` and showing live
   running/attached state on the Trainers page.
4. Hotkey registration and per-feature toggles in the renderer, with clear
   safety confirmations.
