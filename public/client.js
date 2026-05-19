const terminalElement = document.getElementById("terminal");
const term = new Terminal({
  cursorBlink: true,
  fontFamily:
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
  fontSize: 14,
  theme: {
    background: "#101216",
    foreground: "#e8eaed",
  },
});
const fitAddon = new FitAddon.FitAddon();
const protocol = location.protocol === "https:" ? "wss" : "ws";
const socket = new WebSocket(`${protocol}://${location.host}/terminal`);

term.loadAddon(fitAddon);
term.open(terminalElement);
fitAddon.fit();
term.focus();

term.writeln("Connecting to Codex CLI...");

socket.addEventListener("open", () => {
  sendResize();
});

socket.addEventListener("message", (event) => {
  const message = parseMessage(event.data);

  if (!message) {
    return;
  }

  if (message.type === "output") {
    term.write(message.data);
    return;
  }

  if (message.type === "exit") {
    term.writeln("");
    term.writeln(`[Codex process exited with code ${message.code}]`);
    return;
  }

  if (message.type === "error") {
    term.writeln("");
    term.writeln(`[Error: ${message.message}]`);
  }
});

socket.addEventListener("close", () => {
  term.writeln("");
  term.writeln("[Connection closed]");
});

term.onData((data) => {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: "input", data }));
  }
});

window.addEventListener("resize", () => {
  fitAddon.fit();
  sendResize();
});

function sendResize() {
  if (socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(
    JSON.stringify({
      type: "resize",
      cols: term.cols,
      rows: term.rows,
    })
  );
}

function parseMessage(data) {
  try {
    return JSON.parse(data);
  } catch {
    term.writeln("");
    term.writeln("[Received invalid server message]");
    return null;
  }
}
