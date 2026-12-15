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

## Technology Stack

| Component           | Technology        |
| ------------------- | ----------------- |
| Desktop application | Electron          |
| Frontend            | React, TypeScript |
| Build tool          | Vite              |
| Styling             | Tailwind CSS 4    |
| State management    | Zustand           |
| Animations          | Motion            |
| Icons               | Lucide React      |
| Native engine       | C++20             |
| Build system        | CMake             |
| Build generator     | Ninja             |

## Project Structure

```text
Vanta/
├── apps/
│   └── desktop/
│       ├── electron/
│       └── src/
│           ├── components/
│           ├── data/
│           ├── hooks/
│           ├── pages/
│           ├── stores/
│           └── types/
├── engine/
│   ├── include/
│   ├── src/
│   └── CMakeLists.txt
├── trainers/
└── docs/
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

The engine also accepts JSON lines on standard input, for example:

```json
{"id":"1","command":"ping"}
{"id":"2","command":"scan"}
```

### Tests and checks

Run from `apps/desktop`:

```bash
npm run engine:test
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

GitHub Actions runs engine tests, lint, frontend build and packaging on both
Ubuntu and Windows runners (`.github/workflows/ci.yml`).

## Roadmap

- [x] Initial project structure
- [x] Initial C++ engine
- [x] Basic engine command handling
- [x] Initial React dashboard
- [ ] Electron integration
- [ ] JSON communication protocol
- [ ] Steam game detection
- [ ] Game library
- [ ] Process monitoring
- [ ] Trainer management
- [ ] Windows platform support
- [ ] Linux platform support
- [ ] Game overlay

## Project Scope

VANTA is intended for single-player and offline use only. It is not designed to interfere with multiplayer games, anti-cheat systems, or other players' gameplay.

## License

No license has been selected yet. All rights are reserved unless stated otherwise.
