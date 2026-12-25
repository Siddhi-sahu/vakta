// Runs the app on sample data, with no keys. Works the same on Windows, macOS and Linux.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev"], {
  stdio: "inherit",
  env: { ...process.env, VAKTA_REHEARSE: "1" },
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
