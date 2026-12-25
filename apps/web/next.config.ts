import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

// One settings file for the whole repository. Rehearsals run without it.
const envFile = join(import.meta.dirname, "../../.env");
if (process.env.VAKTA_REHEARSE !== "1" && existsSync(envFile)) process.loadEnvFile(envFile);

const config: NextConfig = {
  transpilePackages: ["@vakta/core"],
  poweredByHeader: false,
};

export default config;
