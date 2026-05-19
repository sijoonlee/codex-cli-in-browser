import { chmodSync, existsSync } from "node:fs";
import path from "node:path";

if (process.platform !== "darwin") {
  process.exit(0);
}

const arch = process.arch === "arm64" ? "darwin-arm64" : "darwin-x64";
const helperPath = path.join(
  process.cwd(),
  "node_modules",
  "node-pty",
  "prebuilds",
  arch,
  "spawn-helper"
);

if (existsSync(helperPath)) {
  chmodSync(helperPath, 0o755);
}
