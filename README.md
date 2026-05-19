# browser-terminal

![screenshot](./Screenshot.png)

A small Node server that exposes the [Codex CLI](https://github.com/openai/codex) (or any other command) inside a browser tab via [xterm.js](https://xtermjs.org/) and a WebSocket-backed PTY.

Open `http://localhost:3000` and you get a full-screen terminal whose input/output is wired to a real `codex` process running on the host.

## How it works

```
Browser (xterm.js)  <-- WebSocket /terminal -->  Express server  <-- node-pty -->  codex
```

- `src/server.ts` — Express app that serves the static client and upgrades `/terminal` to a WebSocket. Each connection spawns a PTY running `codex` (or `$CODEX_BROWSER_COMMAND`) and proxies `input`, `output`, `resize`, and `exit` messages.
- `public/` — Static client: `index.html`, `client.js`, `styles.css`. xterm.js and the fit addon are served straight from `node_modules` under `/vendor/`.
- `scripts/fix-node-pty-spawn-helper.js` — `postinstall` hook that restores the executable bit on `node-pty`'s `spawn-helper` on macOS (pnpm sometimes drops it).

## Requirements

- Node.js 22.13+
- pnpm 11 (declared via `packageManager`)
- A `codex` binary on `PATH`, or set `CODEX_BROWSER_COMMAND` to whatever you want to run

## Setup

```sh
pnpm install
```

## Run

Development (auto-reload via `tsx watch`):

```sh
pnpm dev
```

Production:

```sh
pnpm build
pnpm start
```

Then open `http://localhost:3000`.

## Configuration

| Env var                  | Default                        | Purpose                                  |
| ------------------------ | ------------------------------ | ---------------------------------------- |
| `PORT`                   | `3000`                         | HTTP/WebSocket listen port               |
| `CODEX_BROWSER_COMMAND`  | `codex`                        | Command to spawn inside the PTY          |
| `CODEX_BROWSER_CWD`      | `../..` from the project root  | Working directory for the spawned process |

## WebSocket protocol

Client → server:

```json
{ "type": "input", "data": "ls\r" }
{ "type": "resize", "cols": 120, "rows": 36 }
```

Server → client:

```json
{ "type": "output", "data": "..." }
{ "type": "exit", "code": 0 }
{ "type": "error", "message": "..." }
```

## Security note

The server binds to all interfaces by default and will execute the configured command for anyone who can reach the port. Run it on `localhost` only, or put it behind authentication before exposing it.
