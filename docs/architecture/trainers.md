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

### Running game matching

The Trainers page polls `processes` while visible (every three seconds via
`useProcessPolling`) and matches each manifest's `executables.windows` and
`executables.linux` entries against the running process list. A trainer shows
a **Running** badge and its PID when a match is found, and can attach to or
detach from that process directly from the catalog card or the detail view.

Matching compares the lowercased executable basename (from the process path
when available) and the process name with the manifest entries. Platform
lists are not filtered, because Windows games running under Proton appear as
`.exe` processes on Linux. Linux exposes process names through
`/proc/<pid>/comm`, which is truncated to 15 characters, so a 15-character
process name is also compared as a prefix of the manifest executable.

The attach state is shared through `useEngineStore`, so a process attached
from the Trainers page is immediately visible in `Engine Diagnostics` and
vice versa. The store refreshes the attached process from `info` whenever the
engine reports readiness.

## Process layer

The engine exposes `processes`, `attach`, and `detach` (see
`docs/architecture/engine-protocol.md`). The Trainers page and `Engine
Diagnostics` both use the shared process state in `useEngineStore`; the
diagnostics page keeps a filterable list of all processes for testing the
bridge end-to-end.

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
- Process names in manifests are compared with running process names to
  detect a running game; they do not grant or trigger access by themselves.
- Attaching requires a running process that matches a manifest executable, or
  an explicit selection in `Engine Diagnostics`.
- Trainer execution will remain scoped to single-player/offline games and will
  not include anti-cheat bypass functionality.

## Next steps

1. Memory operations in the engine: module base resolution, pointer chain
   resolution, typed reads/writes, freeze tasks.
2. Manifest action validation and an `enable feature` / `disable feature`
   protocol flow.
3. Hotkey registration and per-feature toggles in the renderer, with clear
   safety confirmations.
