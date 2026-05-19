import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import pty from "node-pty";

type ClientMessage =
  | { type: "input"; data: string }
  | { type: "resize"; cols: number; rows: number };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serviceRoot = path.resolve(__dirname, "..");
const publicDir = path.join(serviceRoot, "public");
const defaultCodexCwd = path.resolve(serviceRoot, "../..");
const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const codexCommand = process.env.CODEX_BROWSER_COMMAND ?? "codex";
const codexCwd = process.env.CODEX_BROWSER_CWD ?? defaultCodexCwd;

const app = express();

app.use(express.static(publicDir));
app.use(
  "/vendor/xterm",
  express.static(path.join(serviceRoot, "node_modules", "@xterm", "xterm"))
);
app.use(
  "/vendor/xterm-addon-fit",
  express.static(path.join(serviceRoot, "node_modules", "@xterm", "addon-fit"))
);

const server = createServer(app);
const terminalServer = new WebSocketServer({ server, path: "/terminal" });

terminalServer.on("connection", (socket) => {
  let terminal: pty.IPty;

  try {
    terminal = pty.spawn(codexCommand, [], {
      name: "xterm-256color",
      cols: 120,
      rows: 36,
      cwd: codexCwd,
      env: process.env,
    });
  } catch (error) {
    socket.send(
      JSON.stringify({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to start Codex",
      })
    );
    socket.close();
    return;
  }

  terminal.onData((data) => {
    if (socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify({ type: "output", data }));
    }
  });

  terminal.onExit(({ exitCode }) => {
    if (socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify({ type: "exit", code: exitCode }));
      socket.close();
    }
  });

  socket.on("message", (raw) => {
    let message: ClientMessage;

    try {
      message = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      socket.send(JSON.stringify({ type: "error", message: "Invalid message JSON" }));
      return;
    }

    if (message.type === "input" && typeof message.data === "string") {
      terminal.write(message.data);
      return;
    }

    if (message.type === "resize") {
      const cols = sanitizeDimension(message.cols);
      const rows = sanitizeDimension(message.rows);

      if (cols && rows) {
        terminal.resize(cols, rows);
      }
    }
  });

  socket.on("close", () => {
    terminal.kill();
  });
});

server.listen(port, () => {
  console.log(`Browser terminal listening at http://127.0.0.1:${port}`);
  console.log(`Starting Codex with cwd: ${codexCwd}`);
});

function sanitizeDimension(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  const dimension = Math.floor(value);

  if (dimension < 1 || dimension > 500) {
    return null;
  }

  return dimension;
}
