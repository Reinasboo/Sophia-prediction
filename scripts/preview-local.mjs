import { spawn } from "node:child_process";
// Explicit local preview mode preserves .env.local and never migrates remote records.
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    process.env.PORT || "3000",
  ],
  { stdio: "inherit", env: { ...process.env, DATABASE_URL: "" } },
);
child.on("exit", (code) => process.exit(code || 0));
