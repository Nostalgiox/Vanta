# VANTA

**A native game trainer platform for single-player games.**

VANTA is a desktop application designed to manage and run game trainers for supported single-player games. The project aims to provide a clean, modern interface backed by a native C++ engine.

> **Status: Early Development**  
> VANTA is currently under active development. Many planned features are not yet implemented.

## Overview

VANTA is being built with a focus on:

- A modern desktop interface.
- Native C++ engine for game process interaction.
- Automatic detection of installed Steam games.
- Management of game-specific trainers.
- Support for Windows and Linux.
- Single-player and offline gameplay.

What works today:

- Steam library scanning and classification (games / software / unknown), with desktop dashboard and game library.
- Trainer catalog loaded from JSON manifests with installed-game matching, running-game detection and attach/detach from the catalog.
- Native process listing and explicit `attach` / `detach` commands (Windows and Linux).
- Cross-platform packaging (Windows NSIS/portable, Linux AppImage/deb) and CI on both systems.

## Technology Stack

| Component           | Technology        |
| ------------------- | ----------------- |
| Desktop application | Electron          |
| Frontend            | React, TypeScript |
| Build tool          | Vite              |
| Styling             | Tailwind CSS 4    |
| State management    | Zustand           |
| Icons               | Lucide React      |
| Native engine       | C++20             |
| Build system        | CMake             |
| Build generator     | Ninja             |
| Tests               | CTest             |
| Packaging           | electron-builder  |

## Project Structure

```text
Vanta/
├── .github/
│   └── workflows/ci.yml
├── apps/
│   └── desktop/
│       ├── electron/
│       │   ├── main.cjs
│       │   ├── preload.cjs
│       │   └── services/
│       │       ├── steam/
│       │       └── trainers/
│       ├── public/
│       ├── resources/            # app icons (svg / png / ico)
│       ├── src/
│       │   ├── components/
│       │   │   ├── dashboard/
│       │   │   └── layout/
│       │   ├── hooks/
│       │   ├── lib/
│       │   ├── pages/
│       │   ├── stores/
│       │   └── types/
│       ├── electron-builder.yml
│       ├── package.json
│       └── vite.config.ts
├── engine/
│   ├── include/vanta/
│   │   ├── json/
│   │   ├── process/
│   │   └── steam/
│   ├── src/
│   │   ├── json/
│   │   ├── process/
│   │   ├── steam/
│   │   └── main.cpp
│   ├── tests/
│   └── CMakeLists.txt
├── trainers/
│   └── <id>/trainer.json
├── docs/
│   └── architecture/
│       ├── engine-protocol.md
│       └── trainers.md
├── README.md
└── steamscanner.sh
```

## Architecture

- [`docs/architecture/engine-protocol.md`](docs/architecture/engine-protocol.md) — JSON lines protocol between Electron and the native engine.
- [`docs/architecture/trainers.md`](docs/architecture/trainers.md) — trainer manifest format, catalog model and safety boundaries.

Higher-level flow:

```text
trainers/<id>/trainer.json
        │
        ▼
TrainerCatalogService (Electron main) ──IPC──► Trainers page (React)
        │
        └──IPC──► native engine (C++): Steam scan, process list, attach/detach
```

## Development

### Requirements

- Node.js 22+ and npm
- Git
- CMake 3.20+
- Ninja
- C++20 compatible compiler:
  - Linux: GCC or Clang
  - Windows: Visual Studio 2022 Build Tools (MSVC). Run the commands from a
    Developer Command Prompt (or run `vcvars64.bat`) so `cl.exe` is available
    to CMake/Ninja.

### Desktop application

```bash
cd apps/desktop
npm install
npm run dev
```

`npm run dev` builds the native engine first (`predev`), then starts Vite and
Electron.

### Native Engine

From the project root:

```bash
cmake -S engine -B build -G Ninja
cmake --build build
```

Run the engine:

```bash
./build/vanta-engine          # Linux
.\build\vanta-engine.exe      # Windows
```

The engine accepts JSON lines on standard input, for example:

```json
{"id":"1","command":"ping"}
{"id":"2","command":"scan"}
{"id":"3","command":"processes"}
```

See [`docs/architecture/engine-protocol.md`](docs/architecture/engine-protocol.md)
for all commands and error codes.

### Tests and checks

Run from `apps/desktop`:

```bash
npm run engine:test   # builds the engine and runs CTest (classifier, VDF, JSON, process manager)
npm run lint
npm run build
```

### Packaging

Run on the target operating system (the engine binary is built for the host
platform):

```bash
npm run package:linux   # AppImage + .deb in apps/desktop/release
npm run package:win     # NSIS installer + portable .exe in apps/desktop/release
npm run package:dir     # unpacked application without installers
```

The packaged application contains the engine binary under `resources/engine`
and trainer manifests under `resources/trainers`.

GitHub Actions runs engine tests, lint, frontend build and packaging on both
Ubuntu and Windows runners (`.github/workflows/ci.yml`).

## Roadmap

- [x] Initial project structure
- [x] Initial C++ engine
- [x] Basic engine command handling
- [x] JSON communication protocol
- [x] Electron integration
- [x] Steam game detection
- [x] Game library and dashboard
- [x] Windows and Linux build/packaging setup
- [x] CI on Windows and Linux
- [x] Trainer catalog and manifests
- [x] Process listing and attach/detach
- [ ] Trainer execution (memory operations)
- [ ] Process monitoring
- [ ] Game overlay

## Project Scope

VANTA is intended for single-player and offline use only. It is not designed to interfere with multiplayer games, anti-cheat systems, or other players' gameplay.

## License

No license has been selected yet. All rights are reserved unless stated otherwise.
