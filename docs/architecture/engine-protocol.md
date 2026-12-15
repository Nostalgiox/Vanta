# VANTA Engine Protocol

The native engine (`build/vanta-engine` on Linux, `build/vanta-engine.exe` on
Windows) communicates with the Electron main process over standard input and
standard output using newline-delimited JSON (JSON lines).

## Startup

Immediately after launch the engine writes a single unsolicited event:

```json
{"event":"engine_ready","platform":"linux","version":"0.1.0"}
```

`platform` is `linux`, `windows`, or `unknown`. The `engine_ready` event has no
`id`.

## Requests and responses

Every request is one JSON object on a single line with a unique string `id` and
a `command`:

```json
{"id":"12","command":"ping"}
```

Every response echoes the request `id`:

```json
{"id":"12","status":"ok","message":"pong"}
```

Errors use the same envelope:

```json
{"id":"12","status":"error","message":"not_attached"}
```

If the input is not valid JSON, the engine responds with `"id":null` and
`"message":"invalid_json"`. Requests without a valid command produce
`invalid_request` or `invalid_command`. Electron correlates responses by `id`,
so concurrent requests can be in flight without mixing up responses.

## Commands

### `ping`

```json
{"id":"1","command":"ping"}
{"id":"1","status":"ok","message":"pong"}
```

### `info`

Returns engine metadata and the currently attached process (or `null`).

```json
{"id":"2","command":"info"}
{"id":"2","status":"ok","platform":"linux","version":"0.1.0","attached":null}
```

When a process is attached:

```json
{"id":"3","status":"ok","platform":"linux","version":"0.1.0","attached":{"pid":8281,"name":"sleep"}}
```

### `scan`

Scans installed Steam applications using the platform Steam location
(Linux: standard Steam directories; Windows: registry and Program Files
locations) and `libraryfolders.vdf` / `appmanifest_*.acf`.

```json
{"id":"4","command":"scan"}
```

Success response:

```json
{
  "id": "4",
  "status": "ok",
  "apps": [
    {
      "appId": "431730",
      "name": "Aseprite",
      "installDirectory": "Aseprite",
      "libraryPath": "/home/user/.local/share/Steam",
      "installPath": "/home/user/.local/share/Steam/steamapps/common/Aseprite"
    }
  ]
}
```

The error `steam_not_found` is returned when no Steam library is detected.

### `classify`

Classifies a single Steam application using metadata from the Steam Store API.
`categoryIds` must be an array of integers and `genres` an array of strings.

```json
{"id":"5","command":"classify","available":true,"type":"game","categoryIds":[2,1,9],"genres":["Action","RPG"]}
{"id":"5","status":"ok","classification":"Game"}
```

Possible classifications: `Game`, `Software`, `Unknown`. Invalid arguments
produce `invalid_classify_arguments`.

### `processes`

Lists running processes sorted by name and PID. `path` may be empty when it
cannot be queried (for example due to permissions).

```json
{"id":"6","command":"processes"}
```

```json
{
  "id": "6",
  "status": "ok",
  "processes": [
    {"pid": 8281, "name": "sleep", "path": "/usr/bin/sleep"}
  ]
}
```

### `attach`

Attaches the engine to a running process. `pid` must be a positive integer.
If another process was attached, its resources are released first and the new
target replaces it.

```json
{"id":"7","command":"attach","pid":8281}
```

```json
{"id":"7","status":"ok","process":{"pid":8281,"name":"sleep","path":"/usr/bin/sleep"}}
```

Errors: `invalid_pid`, `process_not_found`, `attach_failed`,
`unsupported_platform`.

Platform notes:

- Windows: `OpenProcess` with `PROCESS_VM_READ | PROCESS_VM_WRITE |
  PROCESS_VM_OPERATION | PROCESS_QUERY_LIMITED_INFORMATION`; the handle is
  stored until `detach`, the next `attach`, or engine exit.
- Linux: validates `/proc/<pid>` and stores the target PID. Actual memory
  access (`ptrace` / `/proc/<pid>/mem`) will be implemented with memory
  operations in a later stage.

### `detach`

Releases the attached process.

```json
{"id":"8","command":"detach"}
{"id":"8","status":"ok","message":"detached"}
```

Returns `not_attached` if no process is currently attached.

### `exit`

Responds with `shutdown` and exits cleanly.

```json
{"id":"9","command":"exit"}
{"id":"9","status":"ok","message":"shutdown"}
```

## Errors summary

| Message | Meaning |
| --- | --- |
| `invalid_json` | Input line is not valid JSON |
| `invalid_request` | Request is not a JSON object |
| `invalid_command` | Missing or non-string `command` |
| `unknown_command` | Unrecognised command |
| `steam_not_found` | Steam installation was not detected |
| `invalid_classify_arguments` | Malformed classify payload |
| `invalid_pid` | PID is not a positive integer |
| `process_not_found` | Process does not exist |
| `attach_failed` | Process exists but could not be opened |
| `not_attached` | `detach` called without an attached process |
| `unsupported_platform` | Process operations are not supported on this OS |

## Electron bridge

The renderer never spawns the engine directly. `electron/main.cjs` spawns the
engine binary and exposes these IPC methods through `preload.cjs`:

- `window.vanta.sendEngineCommand(command)` — `ping`, `info`, `scan`, `exit`
- `window.vanta.listProcesses()` — `processes`
- `window.vanta.attachProcess(pid)` — `attach`
- `window.vanta.detachProcess()` — `detach`

Requests are validated in `main.cjs` before they are written to the engine.
