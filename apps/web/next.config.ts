import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

// One settings file for the whole repository. Rehearsals run without it.
const envFile = join(import.meta.dirname, "../../.env");
if (process.env.VAKTA_REHEARSE !== "1" && existsSync(envFile)) process.loadEnvFile(envFile);

const config: NextConfig = {
  transpilePackages: ["@vakta/core"],
  poweredByHeader: false,
  headers: async () => [{
    source: "/:path*",
    headers: [
      // Other sites can't show Vakta in a hidden frame and trick someone into pressing the call button.
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
    ],
  }],
};

export default config;
