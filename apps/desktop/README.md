# VANTA Desktop

Electron + React desktop application for VANTA, backed by the native C++ engine
in [`../../engine`](../../engine) and trainer manifests in
[`../../trainers`](../../trainers).

See the [root README](../../README.md) for full requirements, architecture and
packaging details.

## Quick start

From this directory:

```bash
npm install
npm run dev
```

`npm run dev` builds the native engine (`predev`), starts Vite on
`http://127.0.0.1:5173` and opens Electron.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Build engine, start Vite and Electron |
| `npm run build` | Type-check and build the renderer to `dist/` |
| `npm run lint` | Run ESLint |
| `npm run engine:build` | Configure and build the native engine |
| `npm run engine:test` | Build the engine and run CTest |
| `npm run package:linux` | Build Linux AppImage and `.deb` into `release/` |
| `npm run package:win` | Build Windows NSIS installer and portable `.exe` into `release/` |
| `npm run package:dir` | Build an unpacked application without installers |

Packaging scripts must be run on the target operating system, because the
native engine is compiled for the host platform.

## Layout

- `electron/` — main process, preload bridge and services (`steam/`, `trainers/`)
- `src/` — React renderer (`components/`, `pages/`, `stores/`, `types/`)
- `resources/` — application icons (`icon.svg`, `icon.png`, `icon.ico`)
- `public/` — static renderer assets (`favicon.svg`, `icon.png`)
- `electron-builder.yml` — packaging configuration (engine and trainers are
  copied to `extraResources`)

Architecture docs:

- [`../../docs/architecture/engine-protocol.md`](../../docs/architecture/engine-protocol.md)
- [`../../docs/architecture/trainers.md`](../../docs/architecture/trainers.md)
